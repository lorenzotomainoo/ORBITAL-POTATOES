// Realistic anatomical stylized first-person arms, sculpted multi-jointed hands with fingernails,
// upgradable 3D peeler, and strictly collision-free peeling hand positioning
import * as THREE from 'three';
import { createWorldPotatoMesh } from '../entities/PotatoFactory.js';
import { mergeStaticGroup } from '../utils/PerfUtils.js';

function createSkinTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  // Warm realistic skin gradient with subtle undertones
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#efc09c');
  g.addColorStop(0.5, '#e8b38d');
  g.addColorStop(1, '#dfa47e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle organic skin mottling & fine pore warmth
  for (let i = 0; i < 320; i++) {
    ctx.fillStyle =
      i % 2 === 0 ? 'rgba(255, 224, 200, 0.08)' : 'rgba(180, 108, 78, 0.06)';
    ctx.beginPath();
    ctx.arc(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 7, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSleeveTexture(base = '#a84c3c', stripeA = 'rgba(42, 26, 28, 0.28)', stripeB = 'rgba(246, 212, 162, 0.22)') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = stripeA;
  for (let i = 0; i < 256; i += 32) {
    ctx.fillRect(i, 0, 10, 256);
    ctx.fillRect(0, i, 256, 10);
  }
  ctx.fillStyle = stripeB;
  for (let i = 14; i < 256; i += 32) {
    ctx.fillRect(i, 0, 3, 256);
    ctx.fillRect(0, i, 256, 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Anatomical sculpted palm mesh (zero blocky boxes!)
function createAnatomicalPalmGeometry(side) {
  const geo = new THREE.SphereGeometry(0.044, 24, 18);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    // Normalize coordinates (-1..+1)
    const nx = v.x / 0.044;
    const ny = v.y / 0.044;
    const nz = v.z / 0.044; // -1 = toward knuckles, +1 = toward wrist

    // Flatten vertically into realistic palm thickness
    let x = v.x * 0.96;
    let y = v.y * 0.38;
    let z = v.z * 1.18;

    // Wider near knuckles (nz < 0), narrower cleanly toward wrist (nz > 0)
    const widthProfile = 1.0 - Math.max(0, nz) * 0.24 + Math.max(0, -nz) * 0.08;
    x *= widthProfile;

    // Natural gentle palmar concavity & dorsal arch
    y += (1.0 - nx * nx) * 0.0045;
    if (ny < 0 && Math.abs(nx) < 0.55 && Math.abs(nz) < 0.55) {
      y += 0.003; // Soft palm hollow
    }

    // Fleshy thenar thumb pad on the inner-bottom side (-side in X, +Z)
    const innerDir = -side;
    if (nx * innerDir > 0.25 && nz > -0.15) {
      const pad = Math.max(0, nx * innerDir - 0.25) * Math.max(0, 1.0 - Math.abs(nz - 0.35));
      x += innerDir * pad * 0.011;
      y -= pad * 0.006;
    }

    pos.setXYZ(i, x, y, z);
  }

  geo.computeVertexNormals();
  return geo;
}

// Anatomical tapered forearm LatheGeometry
function createForearmGeometry() {
  // Profile along local Y (from wrist y=0 to elbow y=0.25), then rotated along Z
  const pts = [
    new THREE.Vector2(0.029, 0.0),
    new THREE.Vector2(0.031, 0.03),
    new THREE.Vector2(0.036, 0.09),
    new THREE.Vector2(0.044, 0.17),
    new THREE.Vector2(0.049, 0.24),
    new THREE.Vector2(0.048, 0.26),
  ];
  const geo = new THREE.LatheGeometry(pts, 20);
  geo.rotateX(Math.PI / 2); // wrist at z=0, elbow at z=+0.26
  geo.scale(1.06, 0.84, 1.0); // Real forearms are slightly wider than tall
  geo.computeVertexNormals();
  return geo;
}

export class FirstPersonArms {
  constructor(camera) {
    this.camera = camera;
    this.root = new THREE.Group();
    this.camera.add(this.root);

    this.time = 0;
    this.walkPhase = 0;
    this.mode = 'idle'; // 'idle' | 'carrying' | 'cranking' | 'peeling'
    this.crankAngle = 0;
    this.tossTimer = 0;
    this.peelerTier = -1;

    // Peeling tracking targets (all in camera space!)
    this.potatoCamCenter = new THREE.Vector3(0, -0.1, -0.74);
    this.potatoRadius = 0.2;
    this.peelCursorTarget = new THREE.Vector3(0.08, -0.06, -0.56);
    this.peelNormalTarget = new THREE.Vector3(0, 0, 1);
    this.peelHasHit = false;
    this.isPressingPeel = false;
    this.isRotatingPotato = false;
    this.rotateVel = new THREE.Vector2();

    // Pre-allocated scratch vectors/eulers -> ZERO per-frame garbage collection!
    this._lPos = new THREE.Vector3();
    this._rPos = new THREE.Vector3();
    this._lRot = new THREE.Euler();
    this._rRot = new THREE.Euler();
    this._bladeGoal = new THREE.Vector3();
    this._palmApprox = new THREE.Vector3();
    this._toPalm = new THREE.Vector3();
    this._leftPalmApprox = new THREE.Vector3();
    this._toLeftPalm = new THREE.Vector3();
    this._carryTarget = new THREE.Vector3();

    // Shared refined realistic cozy materials
    const skinTex = createSkinTexture();
    this.mats = {
      skin: new THREE.MeshStandardMaterial({
        map: skinTex,
        roughness: 0.62,
        metalness: 0.02,
      }),
      nail: new THREE.MeshStandardMaterial({
        color: 0xf7d8cc,
        roughness: 0.28,
        metalness: 0.04,
      }),
      sleeve: new THREE.MeshStandardMaterial({
        map: createSleeveTexture(),
        roughness: 0.88,
      }),
      cuff: new THREE.MeshStandardMaterial({
        color: 0xebd8bb,
        roughness: 0.84,
      }),
      brass: new THREE.MeshStandardMaterial({
        color: 0xdca44c,
        roughness: 0.26,
        metalness: 0.78,
      }),
      watchStrap: new THREE.MeshStandardMaterial({
        color: 0x4b3326,
        roughness: 0.55,
      }),
      watchBezel: new THREE.MeshStandardMaterial({
        color: 0xdca44c,
        roughness: 0.24,
        metalness: 0.82,
      }),
      watchFace: new THREE.MeshStandardMaterial({
        color: 0xf9f3e3,
        roughness: 0.32,
        emissive: new THREE.Color(0x000000),
        emissiveIntensity: 0,
      }),
      watchHand: new THREE.MeshStandardMaterial({
        color: 0x3b2618,
        roughness: 0.35,
        emissive: new THREE.Color(0x000000),
        emissiveIntensity: 0,
      }),
    };
    this.sleeveTexCache = new Map();
    if (this.mats.sleeve.map) {
      this.sleeveTexCache.set('flannel_red', this.mats.sleeve.map);
    }

    this.forearmGeo = createForearmGeometry();

    this.leftArm = this.buildArm(-1);
    this.rightArm = this.buildArm(1);
    this.root.add(this.leftArm.group);
    this.root.add(this.rightArm.group);

    // Carried potatoes group cradled between hands
    this.carryGroup = new THREE.Group();
    this.carryGroup.position.set(0, -0.26, -0.52);
    this.root.add(this.carryGroup);

    // Peeler socket cleanly inside the curled right fingers & palm!
    this.peelerSocket = new THREE.Group();
    this.peelerSocket.position.set(-0.018, -0.008, -0.052);
    this.rightArm.hand.add(this.peelerSocket);
    this.setPeelerTier(0);
    this.peelerSocket.visible = false;
  }

  buildFinger(length, radius, withNail = true) {
    // 3 realistic articulated phalanges (proximal -> middle -> distal + fingernail), merged per phalanx!
    const base = new THREE.Group();

    // Knuckle joint rounding + Proximal phalanx (merged into 1 mesh!)
    const knuckle = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.12, 7, 6), this.mats.skin);
    base.add(knuckle);

    const l1 = length * 0.44;
    const p1 = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.9, radius * 1.04, l1, 7),
      this.mats.skin
    );
    p1.rotation.x = Math.PI / 2;
    p1.position.z = -l1 * 0.5;
    base.add(p1);
    mergeStaticGroup(base, { freezeMatrices: false });

    // Middle joint pivot (merged into 1 mesh!)
    const mid = new THREE.Group();
    mid.position.z = -l1;
    base.add(mid);

    const pipJoint = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.92, 7, 6), this.mats.skin);
    mid.add(pipJoint);

    const l2 = length * 0.32;
    const p2 = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.8, radius * 0.9, l2, 7),
      this.mats.skin
    );
    p2.rotation.x = Math.PI / 2;
    p2.position.z = -l2 * 0.5;
    mid.add(p2);
    mergeStaticGroup(mid, { freezeMatrices: false });

    // Distal fingertip pivot
    const tip = new THREE.Group();
    tip.position.z = -l2;
    mid.add(tip);

    const l3 = length * 0.24;
    const p3 = new THREE.Mesh(
      new THREE.CapsuleGeometry(radius * 0.74, l3 * 0.5, 4, 7),
      this.mats.skin
    );
    p3.rotation.x = Math.PI / 2;
    p3.position.z = -l3 * 0.45;
    tip.add(p3);

    // Delicate anatomical fingernail plate on top of fingertip
    if (withNail) {
      const nail = new THREE.Mesh(
        new THREE.SphereGeometry(radius * 0.62, 6, 5),
        this.mats.nail
      );
      nail.scale.set(0.95, 0.26, 1.35);
      nail.position.set(0, radius * 0.62, -l3 * 0.55);
      tip.add(nail);
    }

    return { base, mid, tip };
  }

  buildArm(side) {
    // side = -1 (left), +1 (right)
    const group = new THREE.Group();
    group.position.set(side * 0.34, -0.34, -0.36);

    // Cozy cuffed sleeve extending right up behind the wristwatch (always clearly visible in every mode!)
    const sleeve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.062, 0.041, 0.38, 18),
      this.mats.sleeve
    );
    sleeve.rotation.x = Math.PI / 2;
    sleeve.scale.set(1.08, 1.0, 0.88);
    sleeve.position.set(0, 0, 0.265);
    group.add(sleeve);

    // Layered rolled cuff collar seated cleanly just behind the wristwatch
    const cuff = new THREE.Mesh(
      new THREE.TorusGeometry(0.041, 0.011, 12, 22),
      this.mats.cuff
    );
    cuff.scale.set(1.08, 0.88, 1.25);
    cuff.position.set(0, 0, 0.078);
    group.add(cuff);

    // Sculpted anatomical tapered forearm (wrist at z = 0, elbow at z = +0.26)
    const forearm = new THREE.Mesh(this.forearmGeo, this.mats.skin);
    forearm.position.set(0, 0, -0.02);
    group.add(forearm);

    // Cleanly mounted retro wristwatch on LEFT wrist (zero clipping!)
    if (side === -1) {
      const watchGroup = new THREE.Group();
      watchGroup.position.set(0, 0, 0.022);

      // Elliptical leather strap hugging the wrist snugly
      const strap = new THREE.Mesh(
        new THREE.TorusGeometry(0.032, 0.0055, 10, 24),
        this.mats.watchStrap
      );
      strap.scale.set(1.08, 0.87, 1.75);
      watchGroup.add(strap);

      // Watch bezel sitting cleanly ON TOP of wrist
      const bezel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0175, 0.0185, 0.008, 20),
        this.mats.watchBezel
      );
      bezel.position.set(0, 0.031, 0);
      watchGroup.add(bezel);

      // Recessed dial
      const dial = new THREE.Mesh(
        new THREE.CircleGeometry(0.0145, 20),
        this.mats.watchFace
      );
      dial.rotation.x = -Math.PI / 2;
      dial.position.set(0, 0.0354, 0);
      watchGroup.add(dial);

      // Tiny watch hands
      const hHand = new THREE.Mesh(
        new THREE.BoxGeometry(0.002, 0.001, 0.008),
        this.mats.watchHand
      );
      hHand.position.set(0, 0.0358, -0.0025);
      watchGroup.add(hHand);
      const mHand = new THREE.Mesh(
        new THREE.BoxGeometry(0.01, 0.001, 0.0018),
        this.mats.watchHand
      );
      mHand.position.set(0.0035, 0.0359, 0);
      watchGroup.add(mHand);
      mergeStaticGroup(watchGroup, { freezeMatrices: false });

      group.add(watchGroup);
    }

    // Wrist joint pivot at z = -0.02
    const hand = new THREE.Group();
    hand.position.set(0, 0, -0.02);
    group.add(hand);

    // Smooth wrist transition bridge
    const wristBridge = new THREE.Mesh(
      new THREE.SphereGeometry(0.03, 14, 10),
      this.mats.skin
    );
    wristBridge.scale.set(1.04, 0.72, 0.9);
    hand.add(wristBridge);

    // Sculpted anatomical palm
    const palm = new THREE.Mesh(createAnatomicalPalmGeometry(side), this.mats.skin);
    palm.position.set(0, -0.001, -0.046);
    hand.add(palm);

    // 4 realistic multi-jointed fingers fanned naturally along the knuckle arch!
    // Ordered inner (index) -> outer (pinky)
    const fingerSpecs = [
      { x: -0.028, y: 0.003, z: -0.088, len: 0.068, rad: 0.0076, splay: 0.06 },  // Index
      { x: -0.009, y: 0.005, z: -0.094, len: 0.075, rad: 0.0078, splay: 0.01 },  // Middle
      { x: 0.011,  y: 0.004, z: -0.090, len: 0.070, rad: 0.0074, splay: -0.04 }, // Ring
      { x: 0.029,  y: 0.000, z: -0.080, len: 0.056, rad: 0.0066, splay: -0.10 }, // Pinky
    ];

    const fingers = [];
    for (const sp of fingerSpecs) {
      const f = this.buildFinger(sp.len, sp.rad, true);
      f.base.position.set(sp.x * side, sp.y, sp.z);
      f.base.rotation.y = sp.splay * side;
      hand.add(f.base);
      fingers.push(f);
    }

    // Realistic opposable 2-segment thumb emerging from inner fleshy thumb pad
    const thumbPivot = new THREE.Group();
    thumbPivot.position.set(-side * 0.036, -0.005, -0.034);
    thumbPivot.rotation.set(-0.18, side * 0.62, side * 0.35);

    const tMeta = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.0105, 0.022, 8, 10),
      this.mats.skin
    );
    tMeta.rotation.x = Math.PI / 2;
    tMeta.position.z = -0.016;
    thumbPivot.add(tMeta);

    const thumbTip = new THREE.Group();
    thumbTip.position.z = -0.032;
    thumbPivot.add(thumbTip);

    const tDistal = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.0088, 0.018, 8, 10),
      this.mats.skin
    );
    tDistal.rotation.x = Math.PI / 2;
    tDistal.position.z = -0.013;
    thumbTip.add(tDistal);

    const tNail = new THREE.Mesh(new THREE.SphereGeometry(0.006, 8, 6), this.mats.nail);
    tNail.scale.set(0.95, 0.26, 1.3);
    tNail.position.set(0, 0.0062, -0.017);
    thumbTip.add(tNail);

    hand.add(thumbPivot);

    return { group, hand, fingers, thumb: { base: thumbPivot, tip: thumbTip } };
  }

  applyWatchStyle(watchDef) {
    if (!watchDef || !watchDef.colors) return;
    const c = watchDef.colors;
    this.mats.watchStrap.color.setHex(c.strap);
    this.mats.watchBezel.color.setHex(c.bezel);
    this.mats.watchFace.color.setHex(c.dial);
    this.mats.watchFace.emissive.setHex(c.emissive || 0x000000);
    this.mats.watchFace.emissiveIntensity = (c.emInt || 0) * 0.35;
    this.mats.watchHand.color.setHex(c.hand);
    this.mats.watchHand.emissive.setHex(c.emissive || 0x000000);
    this.mats.watchHand.emissiveIntensity = c.emInt || 0;
  }

  applySleeveStyle(sleeveDef) {
    if (!sleeveDef || !sleeveDef.style) return;
    const s = sleeveDef.style;
    if (!this.sleeveTexCache.has(sleeveDef.id)) {
      this.sleeveTexCache.set(sleeveDef.id, createSleeveTexture(s.base, s.stripeA, s.stripeB));
    }
    this.mats.sleeve.map = this.sleeveTexCache.get(sleeveDef.id);
    this.mats.sleeve.needsUpdate = true;
    this.mats.cuff.color.setHex(s.cuff);
  }

  // Detailed 3D Potato Peeler held cleanly in right hand with blade extending well ahead of fingers
  setPeelerTier(tier) {
    if (this.peelerTier === tier) return;
    this.peelerTier = tier;

    while (this.peelerSocket.children.length > 0) {
      const old = this.peelerSocket.children[0];
      old.traverse((obj) => {
        if (!obj.isMesh) return;
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material && obj.material !== this.mats.brass) {
          obj.material.dispose();
        }
      });
      this.peelerSocket.remove(old);
    }

    const g = new THREE.Group();
    // Point peeler forward & slightly inward so the blade is super visible and clear of the fingers!
    g.rotation.set(0.14, 0.42, 0.25);

    const handleColors = [0x9e633b, 0x3b4958, 0x613928, 0x263445, 0xf2ece1];
    const accentColors = [0xd6dde5, 0xedf4fa, 0xf5c44d, 0x5df2e2, 0xc899ff];

    const handleMat = new THREE.MeshStandardMaterial({
      color: handleColors[tier] || 0x9e633b,
      roughness: tier >= 3 ? 0.28 : 0.62,
      metalness: tier >= 1 ? 0.35 : 0.05,
    });
    const metalMat = new THREE.MeshStandardMaterial({
      color: accentColors[tier] || 0xdbe2e8,
      roughness: 0.2,
      metalness: 0.86,
      emissive: tier >= 3 ? new THREE.Color(tier === 3 ? '#1e8a8a' : '#6c38cc') : new THREE.Color('#000000'),
      emissiveIntensity: tier >= 3 ? 0.8 : 0,
    });

    // Ergonomic sculpted grip handle seated right inside palm (z = +0.02 .. -0.09)
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.0115, 0.014, 0.13, 14), handleMat);
    handle.rotation.x = Math.PI / 2;
    handle.position.z = -0.025;
    g.add(handle);

    // Brass bolster collar
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.012, 0.014, 14), this.mats.brass);
    collar.rotation.x = Math.PI / 2;
    collar.position.z = -0.092;
    g.add(collar);

    // Extended neck shaft so the Y-blade sits clearly ahead of the fingertips!
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.008, 0.055, 10), metalMat);
    neck.rotation.x = Math.PI / 2;
    neck.position.z = -0.125;
    g.add(neck);

    // Y-Peeler fork prongs
    const forkWidth = 0.036 + tier * 0.006;
    for (const sx of [-1, 1]) {
      const prong = new THREE.Mesh(new THREE.BoxGeometry(0.0055, 0.0055, 0.058), metalMat);
      prong.position.set(sx * (forkWidth * 0.45), 0, -0.172);
      prong.rotation.y = -sx * 0.24;
      g.add(prong);
    }

    // Swivel cutting blade bar at z = -0.20 (well ahead of hand!)
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(forkWidth * 1.15, 0.0032, 0.012),
      metalMat
    );
    blade.position.set(0, 0, -0.202);
    g.add(blade);

    if (tier >= 2) {
      const secondBlade = new THREE.Mesh(
        new THREE.BoxGeometry(forkWidth * 1.1, 0.0026, 0.008),
        metalMat
      );
      secondBlade.position.set(0, 0.004, -0.188);
      g.add(secondBlade);
    }
    if (tier >= 3) {
      const glowBar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0034, 0.0034, forkWidth * 1.25, 10),
        new THREE.MeshBasicMaterial({ color: tier === 3 ? 0x7ef9ff : 0xf4c4ff })
      );
      glowBar.rotation.z = Math.PI / 2;
      glowBar.position.set(0, -0.002, -0.206);
      g.add(glowBar);
    }

    mergeStaticGroup(g, { freezeMatrices: false });
    this.peelerSocket.add(g);
  }

  syncCarriedPotatoes(type, items) {
    while (this.carryGroup.children.length > 0) {
      this.carryGroup.remove(this.carryGroup.children[0]);
    }
    if (!type || items.length === 0) return;

    const slots = [
      [0, 0, 0],
      [-0.085, 0.015, 0.02],
      [0.085, 0.015, 0.02],
      [0, 0.085, 0.01],
      [-0.065, 0.095, -0.03],
      [0.065, 0.095, -0.03],
      [0, 0.16, -0.01],
      [-0.11, 0.065, -0.04],
      [0.11, 0.065, -0.04],
      [0, 0.04, -0.075],
    ];

    const visibleCount = Math.min(items.length, 16);
    for (let idx = 0; idx < visibleCount; idx++) {
      const item = items[idx];
      const mesh = createWorldPotatoMesh(item, type, 0.064);
      const sl = slots[idx % slots.length];
      mesh.position.set(sl[0], sl[1] + Math.floor(idx / 10) * 0.075, sl[2]);
      mesh.rotation.set(idx * 0.9, idx * 1.3, idx * 0.5);
      this.carryGroup.add(mesh);
    }
  }

  triggerToss() {
    this.tossTimer = 0.24;
  }

  setMode(mode) {
    this.mode = mode;
    this.peelerSocket.visible = mode === 'peeling';
    this.carryGroup.visible = mode === 'carrying';
  }

  setPeelingHandTarget(
    camLocalPoint,
    camLocalNormal,
    pressing,
    rotating,
    rotVelX = 0,
    rotVelY = 0,
    potatoCamCenter = null,
    hasHit = false
  ) {
    if (camLocalPoint) this.peelCursorTarget.copy(camLocalPoint);
    if (camLocalNormal) this.peelNormalTarget.copy(camLocalNormal);
    if (potatoCamCenter) this.potatoCamCenter.copy(potatoCamCenter);
    this.peelHasHit = hasHit;
    this.isPressingPeel = pressing;
    this.isRotatingPotato = rotating;
    this.rotateVel.set(rotVelX, rotVelY);
  }

  applyFingerPose(arm, curl, thumbCurl = 0.35, lerpAmt = 0.2) {
    arm.fingers.forEach((f, idx) => {
      const offset = idx * 0.06;
      const c1 = -(curl + offset);
      const c2 = -(curl * 1.15 + offset * 0.8);
      const c3 = -(curl * 0.72 + offset * 0.5);
      f.base.rotation.x = THREE.MathUtils.lerp(f.base.rotation.x, c1, lerpAmt);
      f.mid.rotation.x = THREE.MathUtils.lerp(f.mid.rotation.x, c2, lerpAmt);
      f.tip.rotation.x = THREE.MathUtils.lerp(f.tip.rotation.x, c3, lerpAmt);
    });
    arm.thumb.tip.rotation.x = THREE.MathUtils.lerp(arm.thumb.tip.rotation.x, -thumbCurl, lerpAmt);
  }

  update(dt, moveSpeedNorm = 0) {
    this.time += dt;
    if (moveSpeedNorm > 0.05 && this.mode !== 'peeling') {
      this.walkPhase += dt * (7.2 + moveSpeedNorm * 2.5);
    } else {
      this.walkPhase += dt * 1.5;
    }

    if (this.tossTimer > 0) this.tossTimer = Math.max(0, this.tossTimer - dt);
    const tossPulse = Math.sin((this.tossTimer / 0.24) * Math.PI);

    const bobX = Math.cos(this.walkPhase) * 0.013 * moveSpeedNorm;
    const bobY = Math.abs(Math.sin(this.walkPhase)) * 0.017 * moveSpeedNorm;
    const breathY = Math.sin(this.time * 1.85) * 0.005;

    const lPos = this._lPos;
    const lRot = this._lRot;
    const rPos = this._rPos;
    const rRot = this._rRot;
    let curlL = 0.24;
    let curlR = 0.24;
    let thumbL = 0.25;
    let thumbR = 0.25;

    if (this.mode === 'peeling') {
      // === LEFT HAND: Supports the potato gently from lower-left OUTSIDE the potato sphere ===
      const rotWiggleX = this.isRotatingPotato ? Math.sin(this.time * 15) * 0.01 : 0;
      const rotWiggleY = this.isRotatingPotato ? Math.cos(this.time * 13) * 0.01 : 0;

      // Anchor relative to potatoCamCenter so it adapts automatically to camera distance setting!
      const pc = this.potatoCamCenter;
      lPos.set(
        pc.x - 0.24 + rotWiggleX,
        pc.y - 0.165 + breathY + rotWiggleY,
        pc.z + 0.18
      );
      lRot.set(
        0.24 + THREE.MathUtils.clamp(this.rotateVel.y * 0.12, -0.25, 0.25),
        -0.52 + THREE.MathUtils.clamp(this.rotateVel.x * 0.12, -0.25, 0.25),
        -0.58
      );
      curlL = this.isRotatingPotato ? 0.56 : 0.36;
      thumbL = this.isRotatingPotato ? 0.5 : 0.32;

      // === RIGHT HAND: Grips peeler cleanly OUTSIDE potato so ONLY blade touches the skin! ===
      // Blade sits ~0.27m forward-left of the right wrist pivot in camera space.
      const standOff = this.isPressingPeel && this.peelHasHit ? 0.012 : 0.042;
      const scrapeJitter = this.isPressingPeel && this.peelHasHit ? Math.sin(this.time * 36) * 0.003 : 0;

      // Target surface contact point + outward normal clearance
      const bladeGoal = this._bladeGoal
        .copy(this.peelCursorTarget)
        .addScaledVector(this.peelNormalTarget, standOff);

      // Offset wrist cleanly back-right-down from the blade tip!
      rPos.set(
        bladeGoal.x + 0.165,
        bladeGoal.y - 0.075 + scrapeJitter,
        bladeGoal.z + 0.245
      );

      // === STRICT SPHERE CLEARANCE GUARD: Right hand can NEVER clip into potato! ===
      const palmApprox = this._palmApprox.set(rPos.x - 0.025, rPos.y + 0.01, rPos.z - 0.065);
      const toPalm = this._toPalm.copy(palmApprox).sub(pc);
      const palmDist = toPalm.length();
      const minPalmClearance = 0.305; // Potato max radius ~0.20 + 10.5cm margin for fingers!
      if (palmDist < minPalmClearance) {
        if (palmDist < 0.0001) toPalm.set(0.7, 0, 0.7);
        else toPalm.divideScalar(palmDist);
        const push = minPalmClearance - palmDist;
        rPos.x += Math.max(0.18, toPalm.x) * push;
        rPos.y += toPalm.y * push * 0.55;
        rPos.z += Math.max(0.35, toPalm.z) * push;
      }

      // Also guard Left hand distance outside potato radius!
      const leftPalmApprox = this._leftPalmApprox.set(lPos.x + 0.03, lPos.y + 0.02, lPos.z - 0.06);
      const toLeftPalm = this._toLeftPalm.copy(leftPalmApprox).sub(pc);
      const leftDist = toLeftPalm.length();
      if (leftDist < 0.275) {
        if (leftDist < 0.0001) toLeftPalm.set(-0.7, -0.4, 0.5);
        else toLeftPalm.divideScalar(leftDist);
        const lPush = 0.275 - leftDist;
        lPos.addScaledVector(toLeftPalm, lPush);
      }

      // Also clamp Z so right hand stays comfortably in front of camera
      rPos.z = THREE.MathUtils.clamp(rPos.z, Math.min(pc.z + 0.16, -0.14), -0.14);
      rPos.x = THREE.MathUtils.clamp(rPos.x, Math.min(pc.x + 0.09, 0.55), 0.55);
      rPos.y = THREE.MathUtils.clamp(rPos.y, -0.36, 0.14);

      rRot.set(
        0.16 + (this.isPressingPeel ? -0.1 : 0.05) + this.peelNormalTarget.y * 0.14,
        0.34 - (bladeGoal.x - pc.x) * 0.45,
        0.24 - this.peelNormalTarget.x * 0.16
      );
      curlR = 0.78;
      thumbR = 0.62;
    } else if (this.mode === 'cranking') {
      const cx = Math.cos(this.crankAngle) * 0.082;
      const cy = Math.sin(this.crankAngle) * 0.082;
      rPos.set(0.22 + cx * 0.55, -0.15 + cy, -0.44 - cx * 0.4);
      rRot.set(0.18 + cy * 1.1, 0.18, -0.14);
      curlR = 0.92;
      thumbR = 0.7;

      lPos.set(-0.29, -0.2 + breathY, -0.44);
      lRot.set(0.16, -0.26, -0.16);
      curlL = 0.42;
    } else if (this.mode === 'carrying') {
      lPos.set(-0.22 + bobX, -0.2 - bobY + breathY + tossPulse * 0.055, -0.43 - tossPulse * 0.07);
      lRot.set(0.26 + tossPulse * 0.22, -0.44, -0.62);
      rPos.set(0.22 + bobX, -0.2 - bobY + breathY + tossPulse * 0.055, -0.43 - tossPulse * 0.07);
      rRot.set(0.26 + tossPulse * 0.22, 0.44, 0.62);
      curlL = 0.44;
      curlR = 0.44;
      thumbL = 0.35;
      thumbR = 0.35;

      this._carryTarget.set(bobX * 1.1, -0.19 - bobY + breathY + tossPulse * 0.07, -0.58 - tossPulse * 0.08);
      this.carryGroup.position.lerp(this._carryTarget, Math.min(1, dt * 14));
    } else {
      // Idle / walking: hands, wristwatch, rolled cuff & custom sleeves ALWAYS clearly visible!
      lPos.set(-0.31 + bobX, -0.22 - bobY + breathY, -0.46);
      lRot.set(0.16 + tossPulse * 0.32, -0.26, -0.15);
      rPos.set(0.31 + bobX, -0.22 - bobY + breathY + tossPulse * 0.06, -0.46 - tossPulse * 0.1);
      rRot.set(0.16 + tossPulse * 0.38, 0.26, 0.15);
      curlL = 0.26;
      curlR = 0.26;
    }

    const lerpAmt = Math.min(1, dt * (this.mode === 'peeling' ? 18 : 12));
    this.leftArm.group.position.lerp(lPos, lerpAmt);
    this.rightArm.group.position.lerp(rPos, lerpAmt);

    this.leftArm.group.rotation.x = THREE.MathUtils.lerp(this.leftArm.group.rotation.x, lRot.x, lerpAmt);
    this.leftArm.group.rotation.y = THREE.MathUtils.lerp(this.leftArm.group.rotation.y, lRot.y, lerpAmt);
    this.leftArm.group.rotation.z = THREE.MathUtils.lerp(this.leftArm.group.rotation.z, lRot.z, lerpAmt);

    this.rightArm.group.rotation.x = THREE.MathUtils.lerp(this.rightArm.group.rotation.x, rRot.x, lerpAmt);
    this.rightArm.group.rotation.y = THREE.MathUtils.lerp(this.rightArm.group.rotation.y, rRot.y, lerpAmt);
    this.rightArm.group.rotation.z = THREE.MathUtils.lerp(this.rightArm.group.rotation.z, rRot.z, lerpAmt);

    this.applyFingerPose(this.leftArm, curlL, thumbL, lerpAmt);
    this.applyFingerPose(this.rightArm, curlR, thumbR, lerpAmt);
  }
}
