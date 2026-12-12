// All 4 detailed interactive stations — zero clipping, swapped Peeling tubs (Water LEFT, Peeled RIGHT)
import * as THREE from 'three';
import { createWorldPotatoMesh } from '../entities/PotatoFactory.js';
import { createOrderBoardCanvas, createWoodTexture, drawOrderBoard } from '../textures.js';
import { mergeStaticGroup } from '../utils/PerfUtils.js';

export class Stations {
  constructor(scene, warehouse, state) {
    this.scene = scene;
    this.warehouse = warehouse;
    this.state = state;
    this.time = 0;

    this.interactables = [];
    this.flyingPotatoes = [];
    this.droppedEntities = []; // Physical potatoes dropped on warehouse floor with Q

    this.mats = {
      wood: new THREE.MeshStandardMaterial({
        map: createWoodTexture('#a67448', '#7b502c', 6),
        roughness: 0.72,
      }),
      woodDark: new THREE.MeshStandardMaterial({
        map: createWoodTexture('#6f4a2e', '#4c301c', 5),
        roughness: 0.8,
      }),
      sageMetal: new THREE.MeshStandardMaterial({
        color: 0x4c7c72,
        roughness: 0.45,
        metalness: 0.35,
      }),
      creamMetal: new THREE.MeshStandardMaterial({
        color: 0xe6dcc8,
        roughness: 0.42,
        metalness: 0.2,
      }),
      steel: new THREE.MeshStandardMaterial({
        color: 0x3a4352,
        roughness: 0.42,
        metalness: 0.65,
      }),
      brass: new THREE.MeshStandardMaterial({
        color: 0xdca54a,
        roughness: 0.3,
        metalness: 0.74,
      }),
      copper: new THREE.MeshStandardMaterial({
        color: 0xc86c48,
        roughness: 0.36,
        metalness: 0.58,
      }),
      tubMetal: new THREE.MeshStandardMaterial({
        color: 0x8998a6,
        roughness: 0.34,
        metalness: 0.65,
      }),
      linen: new THREE.MeshStandardMaterial({
        color: 0xefe3cb,
        roughness: 0.92,
      }),
      cyanGlow: new THREE.MeshBasicMaterial({
        color: 0x6ef7ec,
      }),
      amberGlow: new THREE.MeshBasicMaterial({
        color: 0xffd26b,
      }),
      ceramicWhite: new THREE.MeshStandardMaterial({
        color: 0xe9eef4,
        roughness: 0.28,
        metalness: 0.18,
      }),
      titaniumDark: new THREE.MeshStandardMaterial({
        color: 0x262f3d,
        roughness: 0.34,
        metalness: 0.78,
      }),
      titaniumMid: new THREE.MeshStandardMaterial({
        color: 0x4b596e,
        roughness: 0.3,
        metalness: 0.72,
      }),
      chrome: new THREE.MeshStandardMaterial({
        color: 0xdce6f0,
        roughness: 0.14,
        metalness: 0.92,
      }),
      acrylicGlass: new THREE.MeshBasicMaterial({
        color: 0xbef2ff,
        transparent: true,
        opacity: 0.2,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
      warmBulb: new THREE.MeshBasicMaterial({
        color: 0xfff5db,
      }),
    };

    // Shared invisible hitbox geometry & material for dropped potatoes (zero per-drop allocation!)
    // Compensate for createWorldPotatoMesh(0.095) parent scale so world pickup radius is genuinely 0.19m!
    this._droppedHitGeo = new THREE.SphereGeometry(0.19 / 0.095, 6, 5);
    this._droppedHitMat = new THREE.MeshBasicMaterial({ visible: false });

    this.buildCrankMachine();
    this.buildPeelingStation();
    this.buildSalesStation();
    this.buildUpgradeTerminal();
    this.buildWarpConsole();
    this.buildStationPlaques();

    // Batch static geometry inside every station -> cuts ~210 draw calls down to ~35!
    this.batchAllStations();

    this.syncAllInventories();
    this.refreshOrderBoard();
    this.refreshUpgradeVisuals();
  }

  batchAllStations() {
    mergeStaticGroup(this.gear1, { freezeMatrices: false });
    mergeStaticGroup(this.gear2, { freezeMatrices: false });
    mergeStaticGroup(this.crankPivot, { freezeMatrices: false });
    mergeStaticGroup(this.autoMotorGroup, { freezeMatrices: false });
    mergeStaticGroup(this.crankGroup, {
      exclude: new Set([
        this.autoMotorGroup,
        this.crankPivot,
        this.gear1,
        this.gear2,
        this.gaugeNeedle,
        this.energyBarMesh,
        this.crankBasketVisuals,
      ]),
    });

    mergeStaticGroup(this.peelStationGroup, {
      exclude: new Set([this.waterMesh, this.waterTubVisuals, this.peeledBinVisuals]),
    });

    mergeStaticGroup(this.orderAlertBeacon, { freezeMatrices: false });
    mergeStaticGroup(this.salesGroup, {
      exclude: new Set([...this.salesTubeRings, this.orderAlertBeacon]),
    });

    mergeStaticGroup(this.upgradeTerminalGroup);

    mergeStaticGroup(this.warpGroup, {
      exclude: new Set([this.warpCoreGroup, this.warpLeverPivot]),
    });
  }

  registerInteractable(mesh, interactId) {
    mesh.userData.interactId = interactId;
    this.interactables.push(mesh);
    return mesh;
  }

  createPlaqueMesh(text, bg = '#243140', fg = '#f7d586', width = 0.72, height = 0.16) {
    const c = document.createElement('canvas');
    c.width = 384;
    c.height = 96;
    const ctx = c.getContext('2d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 384, 96);
    ctx.strokeStyle = fg;
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, 372, 84);
    ctx.fillStyle = fg;
    ctx.font = '700 34px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 192, 50);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const plaque = new THREE.Group();
    const back = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.022), this.mats.brass);
    plaque.add(back);
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(width - 0.014, height - 0.014),
      new THREE.MeshBasicMaterial({ map: tex })
    );
    face.position.z = 0.012;
    plaque.add(face);
    return plaque;
  }

  buildStationPlaques() {
    // 1. Futuristic Crank Machine holographic header plaque
    const crankSign = this.createPlaqueMesh('SPARA-PATATE MK-IV', '#122230', '#7ef5eb', 0.88, 0.15);
    crankSign.position.set(0, 1.86, 0.53);
    this.crankGroup.add(crankSign);

    // 2. Peeling Station 3 zone plaques (LEFT = VASCA ACQUA, CENTER = PELATURA, RIGHT = PELATE)
    const leftSign = this.createPlaqueMesh('VASCA ACQUA', '#122c38', '#7ff5ef', 0.64, 0.13);
    leftSign.position.set(-0.96, 0.8, 0.525);
    this.peelStationGroup.add(leftSign);

    const midSign = this.createPlaqueMesh('PELATURA', '#3c2e26', '#ffd782', 0.6, 0.13);
    midSign.position.set(0, 0.8, 0.525);
    this.peelStationGroup.add(midSign);

    const rightSign = this.createPlaqueMesh('PELATE', '#26342e', '#ffe482', 0.56, 0.13);
    rightSign.position.set(0.96, 0.8, 0.525);
    this.peelStationGroup.add(rightSign);

    // 3. Sales Station plaque cleanly below hopper on left side of counter
    const salesSign = this.createPlaqueMesh('SPEDIZIONI', '#1d3247', '#7ef2e6', 0.82, 0.17);
    salesSign.position.set(-0.76, 0.72, 0.565);
    this.salesGroup.add(salesSign);

    // 4. Warp Drive Console plaque
    const warpSign = this.createPlaqueMesh('MOTORE WARP', '#1e1233', '#d4a3ff', 0.74, 0.15);
    warpSign.position.set(0, 1.0, 0.42);
    this.warpGroup.add(warpSign);
  }

  // =========================================================================
  // 1. FUTURISTIC SPARA-PATATE (Orbital Spud Extractor MK-IV) — West X=-4.05, Z=0.25
  // =========================================================================
  buildCrankMachine() {
    const g = new THREE.Group();
    g.position.set(-4.05, 0, 0.25);
    g.rotation.y = Math.PI / 2;
    this.crankGroup = g;

    // --- 4 Angled Sci-Fi Stabilizer Legs with Glowing Pads ---
    for (const sx of [-0.56, 0.56]) {
      for (const sz of [-0.42, 0.42]) {
        const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.04, 12), this.mats.titaniumDark);
        pad.position.set(sx, 0.02, sz);
        g.add(pad);

        const padGlow = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.012, 8, 18), this.mats.cyanGlow);
        padGlow.rotation.x = Math.PI / 2;
        padGlow.position.set(sx, 0.042, sz);
        g.add(padGlow);

        const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.068, 0.22, 10), this.mats.titaniumMid);
        strut.position.set(sx * 0.92, 0.13, sz * 0.92);
        strut.rotation.z = sx > 0 ? 0.22 : -0.22;
        strut.rotation.x = sz > 0 ? -0.18 : 0.18;
        g.add(strut);
      }
    }

    // --- Lower Chamfered Octagonal Sci-Fi Core Chassis ---
    const lowerCore = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.74, 0.82, 8), this.mats.titaniumDark);
    lowerCore.rotation.y = Math.PI / 8;
    lowerCore.position.y = 0.62;
    lowerCore.castShadow = true;
    lowerCore.receiveShadow = true;
    g.add(lowerCore);

    // Side ceramic-white armor cowlings with cooling vent ribs
    for (const sx of [-1, 1]) {
      const cowl = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.62, 0.64), this.mats.ceramicWhite);
      cowl.position.set(sx * 0.64, 0.64, 0);
      cowl.castShadow = true;
      g.add(cowl);

      for (let v = 0; v < 4; v++) {
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.032, 0.46), this.mats.titaniumDark);
        fin.position.set(sx * 0.645, 0.46 + v * 0.11, 0);
        g.add(fin);
      }
    }

    // Glowing cyan energy belt around chassis waist
    const waistRing = new THREE.Mesh(new THREE.CylinderGeometry(0.71, 0.71, 0.045, 8), this.mats.cyanGlow);
    waistRing.rotation.y = Math.PI / 8;
    waistRing.position.y = 1.04;
    g.add(waistRing);

    // --- Sculpted Ceramic-White Upper Console Pod ---
    const upperPod = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.66, 0.72, 8), this.mats.ceramicWhite);
    upperPod.rotation.y = Math.PI / 8;
    upperPod.position.y = 1.42;
    upperPod.castShadow = true;
    g.add(upperPod);

    // Front recessed dark glass instrumentation face plate (cleanly framed inside upperPod!)
    const faceBezel = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.5, 0.12), this.mats.titaniumDark);
    faceBezel.position.set(0, 1.43, 0.6);
    g.add(faceBezel);

    // Subtle dark screen backing inside bezel
    const faceInner = new THREE.Mesh(
      new THREE.PlaneGeometry(0.82, 0.42),
      new THREE.MeshStandardMaterial({ color: 0x0f1a24, roughness: 0.25, metalness: 0.4 })
    );
    faceInner.position.set(0, 1.43, 0.662);
    g.add(faceInner);

    // --- Vertical Glowing Energy Pressure Column (far left of instrument bay) ---
    const tubeBack = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.32, 14), this.mats.acrylicGlass);
    tubeBack.position.set(-0.34, 1.43, 0.678);
    g.add(tubeBack);

    for (const cy of [1.26, 1.6]) {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.028, 14), this.mats.chrome);
      cap.position.set(-0.34, cy, 0.678);
      g.add(cap);
    }

    this.energyBarMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 0.3, 12),
      this.mats.cyanGlow
    );
    this.energyBarMesh.position.set(-0.34, 1.28, 0.678);
    this.energyBarMesh.scale.y = 0.04;
    g.add(this.energyBarMesh);

    // --- Futuristic Holographic Pressure Dial (center-left, wide clearance from gears!) ---
    const dialRim = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.014, 10, 26), this.mats.chrome);
    dialRim.position.set(-0.1, 1.43, 0.676);
    g.add(dialRim);

    const dialFace = new THREE.Mesh(
      new THREE.CircleGeometry(0.108, 24),
      new THREE.MeshBasicMaterial({ color: 0x102533 })
    );
    dialFace.position.set(-0.1, 1.43, 0.67);
    g.add(dialFace);

    const dialArc = new THREE.Mesh(
      new THREE.RingGeometry(0.08, 0.095, 24, 1, -0.35, Math.PI * 1.22),
      new THREE.MeshBasicMaterial({ color: 0x5ff0e5, side: THREE.DoubleSide })
    );
    dialArc.position.set(-0.1, 1.43, 0.674);
    g.add(dialArc);

    this.gaugeNeedle = new THREE.Group();
    this.gaugeNeedle.position.set(-0.1, 1.43, 0.682);
    const needleBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.013, 0.086, 0.008),
      this.mats.amberGlow
    );
    needleBar.position.y = 0.035;
    this.gaugeNeedle.add(needleBar);
    const needleHub = new THREE.Mesh(new THREE.CircleGeometry(0.017, 12), this.mats.chrome);
    needleHub.position.z = 0.005;
    this.gaugeNeedle.add(needleHub);
    this.gaugeNeedle.rotation.z = 1.9;
    g.add(this.gaugeNeedle);

    // --- Precision Metallic Drive Gears inside Instrument Bay (exact meshing spacing + zero Z-fighting!) ---
    this.gear1 = this.createGearMesh(0.098, 10, this.mats.chrome);
    this.gear1.position.set(0.155, 1.365, 0.682);
    g.add(this.gear1);

    this.gear2 = this.createGearMesh(0.068, 8, this.mats.cyanGlow);
    this.gear2.position.set(0.302, 1.512, 0.687);
    g.add(this.gear2);

    // --- Transparent Glass Stasis Hopper Chamber on Top! ---
    const hopperNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.52, 0.12, 20), this.mats.titaniumDark);
    hopperNeck.position.y = 1.84;
    g.add(hopperNeck);

    // Glowing bottom ring of glass chamber
    const hopperBaseGlow = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.02, 10, 28), this.mats.cyanGlow);
    hopperBaseGlow.rotation.x = Math.PI / 2;
    hopperBaseGlow.position.y = 1.9;
    g.add(hopperBaseGlow);

    // Clear pressurized glass containment cylinder
    const hopperGlass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.54, 0.46, 0.56, 26, 1, true),
      this.mats.acrylicGlass
    );
    hopperGlass.position.y = 2.18;
    g.add(hopperGlass);

    // Top sleek chrome intake crown ring
    const hopperCrown = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.032, 12, 28), this.mats.chrome);
    hopperCrown.rotation.x = Math.PI / 2;
    hopperCrown.position.y = 2.46;
    g.add(hopperCrown);

    // 4 Sleek titanium vertical containment struts framing the glass hopper
    for (let s = 0; s < 4; s++) {
      const a = (s / 4) * Math.PI * 2 + Math.PI / 4;
      const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.58, 8), this.mats.titaniumMid);
      rib.position.set(Math.cos(a) * 0.51, 2.18, Math.sin(a) * 0.51);
      rib.rotation.z = -Math.cos(a) * 0.13;
      rib.rotation.x = Math.sin(a) * 0.13;
      g.add(rib);
    }

    // Raw potatoes visible cleanly INSIDE the illuminated glass hopper chamber!
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const r = i < 6 ? 0.25 : 0.12;
      const sp = createWorldPotatoMesh({ seed: 910 + i, golden: false }, 'raw', 0.095);
      sp.position.set(Math.cos(a) * r, 2.02 + (i >= 6 ? 0.16 : 0) + (i % 2) * 0.04, Math.sin(a) * r);
      sp.rotation.set(i * 0.9, i * 1.4, i * 0.5);
      g.add(sp);
    }

    // --- Auto-Crank Upgrade Futuristic Plasma Turbine Pod (Left side) ---
    this.autoMotorGroup = new THREE.Group();
    this.autoMotorGroup.position.set(-0.76, 1.42, 0);
    const podHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.34, 18), this.mats.titaniumDark);
    podHousing.rotation.z = Math.PI / 2;
    this.autoMotorGroup.add(podHousing);
    const podCore = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.14, 18), this.mats.cyanGlow);
    podCore.rotation.z = Math.PI / 2;
    this.autoMotorGroup.add(podCore);
    for (const dx of [-0.12, 0.12]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.016, 8, 20), this.mats.chrome);
      ring.rotation.y = Math.PI / 2;
      ring.position.x = dx;
      this.autoMotorGroup.add(ring);
    }
    this.autoMotorGroup.visible = false;
    g.add(this.autoMotorGroup);

    // --- Futuristic Ergonomic Side Crank Assembly (Cleanly clear of front instrument bezel!) ---
    const crankHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.125, 0.2, 16), this.mats.titaniumDark);
    crankHousing.rotation.x = Math.PI / 2;
    crankHousing.position.set(0.68, 1.26, 0.44);
    g.add(crankHousing);

    const crankRingGlow = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.013, 8, 20), this.mats.cyanGlow);
    crankRingGlow.position.set(0.68, 1.26, 0.54);
    g.add(crankRingGlow);

    this.crankPivot = new THREE.Group();
    this.crankPivot.position.set(0.68, 1.26, 0.55);

    const crankHub = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.078, 0.09, 16), this.mats.chrome);
    crankHub.rotation.x = Math.PI / 2;
    this.crankPivot.add(crankHub);

    const crankArm = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.32, 0.036), this.mats.titaniumMid);
    crankArm.position.set(0, 0.14, 0.055);
    this.crankPivot.add(crankArm);

    const crankStripe = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.24, 0.04), this.mats.cyanGlow);
    crankStripe.position.set(0, 0.14, 0.055);
    this.crankPivot.add(crankStripe);

    const crankGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.04, 0.22, 16), this.mats.titaniumDark);
    crankGrip.rotation.x = Math.PI / 2;
    crankGrip.position.set(0, 0.28, 0.17);
    this.crankPivot.add(crankGrip);

    const crankTipRing = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.01, 8, 16), this.mats.amberGlow);
    crankTipRing.position.set(0, 0.28, 0.27);
    this.crankPivot.add(crankTipRing);
    g.add(this.crankPivot);

    const crankHit = new THREE.Mesh(
      new THREE.BoxGeometry(0.72, 0.76, 0.62),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    crankHit.position.set(0.58, 1.26, 0.62);
    this.registerInteractable(crankHit, 'crank');
    g.add(crankHit);

    // --- TRUE HOLLOW FUTURISTIC ACCELERATOR LAUNCHER CHUTE (Zero closed solid cap!) ---
    const chuteGroup = new THREE.Group();
    chuteGroup.position.set(0, 0.78, 0.68);
    chuteGroup.rotation.x = Math.PI * 0.36; // Angled smoothly downward into catch tray!

    // Outer open-ended brushed titanium barrel
    const outerBarrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.155, 0.195, 0.44, 20, 1, true),
      this.mats.titaniumMid
    );
    chuteGroup.add(outerBarrel);

    // Dark recessed inner bore (open-ended, BackSide so inside looks hollow & deep!)
    const innerBore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.135, 0.175, 0.44, 20, 1, true),
      new THREE.MeshStandardMaterial({ color: 0x0b1017, roughness: 0.6, side: THREE.BackSide })
    );
    chuteGroup.add(innerBore);

    // Front open muzzle lip ring (clean hollow opening!)
    const muzzleLip = new THREE.Mesh(new THREE.TorusGeometry(0.148, 0.02, 10, 24), this.mats.chrome);
    muzzleLip.rotation.x = Math.PI / 2;
    muzzleLip.position.y = 0.215;
    chuteGroup.add(muzzleLip);

    // 2 Glowing electromagnetic accelerator rings wrapped cleanly around the barrel
    for (const ry of [-0.06, 0.1]) {
      const coil = new THREE.Mesh(new THREE.TorusGeometry(0.185 - ry * 0.08, 0.015, 10, 24), this.mats.cyanGlow);
      coil.rotation.x = Math.PI / 2;
      coil.position.y = ry;
      chuteGroup.add(coil);
    }

    g.add(chuteGroup);
    this.chuteExitLocal = new THREE.Vector3(0, 0.69, 0.88);

    // --- FUTURISTIC LOW-PROFILE CATCH TRAY UNDER THE LAUNCHER ---
    const basketGroup = new THREE.Group();
    basketGroup.position.set(0, 0, 1.12);

    const trayW = 0.88;
    const trayD = 0.66;
    const trayH = 0.22;

    // Sleek titanium platform base + glowing stasis pad floor
    const bFloor = new THREE.Mesh(new THREE.BoxGeometry(trayW, 0.05, trayD), this.mats.titaniumDark);
    bFloor.position.y = 0.025;
    bFloor.receiveShadow = true;
    basketGroup.add(bFloor);

    const bPad = new THREE.Mesh(
      new THREE.PlaneGeometry(trayW - 0.1, trayD - 0.1),
      new THREE.MeshStandardMaterial({
        color: 0x162b38,
        emissive: 0x124652,
        emissiveIntensity: 0.45,
        roughness: 0.35,
      })
    );
    bPad.rotation.x = -Math.PI / 2;
    bPad.position.y = 0.052;
    basketGroup.add(bPad);

    // Clear acrylic side walls so you see all extracted potatoes inside!
    const trayGlassWalls = [
      [0, 0.05 + trayH / 2, trayD / 2 - 0.015, trayW - 0.06, trayH, 0.022],
      [0, 0.05 + trayH / 2, -trayD / 2 + 0.015, trayW - 0.06, trayH, 0.022],
      [-trayW / 2 + 0.015, 0.05 + trayH / 2, 0, 0.022, trayH, trayD - 0.06],
      [trayW / 2 - 0.015, 0.05 + trayH / 2, 0, 0.022, trayH, trayD - 0.06],
    ];
    for (const [x, y, z, w, h, d] of trayGlassWalls) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), this.mats.acrylicGlass);
      m.position.set(x, y, z);
      basketGroup.add(m);
    }

    // 4 Sleek titanium corner pylons with amber LED caps
    for (const sx of [-trayW / 2 + 0.025, trayW / 2 - 0.025]) {
      for (const sz of [-trayD / 2 + 0.025, trayD / 2 - 0.025]) {
        const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.055, trayH + 0.05, 0.055), this.mats.titaniumMid);
        pylon.position.set(sx, (trayH + 0.05) / 2, sz);
        basketGroup.add(pylon);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.022, 0.06), this.mats.amberGlow);
        cap.position.set(sx, trayH + 0.058, sz);
        basketGroup.add(cap);
      }
    }

    // Clean top perimeter chrome rail
    const railSpecs = [
      [0, trayH + 0.05, trayD / 2 - 0.018, trayW - 0.04, 0.02, 0.028],
      [0, trayH + 0.05, -trayD / 2 + 0.018, trayW - 0.04, 0.02, 0.028],
      [-trayW / 2 + 0.018, trayH + 0.05, 0, 0.028, 0.02, trayD - 0.04],
      [trayW / 2 - 0.018, trayH + 0.05, 0, 0.028, 0.02, trayD - 0.04],
    ];
    for (const [x, y, z, w, h, d] of railSpecs) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), this.mats.chrome);
      rail.position.set(x, y, z);
      basketGroup.add(rail);
    }

    this.crankBasketVisuals = new THREE.Group();
    basketGroup.add(this.crankBasketVisuals);

    const basketHit = new THREE.Mesh(
      new THREE.BoxGeometry(1.0, 0.58, 0.8),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    basketHit.position.y = 0.28;
    this.registerInteractable(basketHit, 'crank_basket');
    basketGroup.add(basketHit);

    g.add(basketGroup);
    this.scene.add(g);

    this.warehouse.colliders.push({ minX: -4.74, maxX: -2.52, minZ: -0.65, maxZ: 1.15 });
  }

  createGearMesh(radius, teeth, mat) {
    const g = new THREE.Group();
    const thickness = 0.024;
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, thickness, 24), mat);
    disc.rotation.x = Math.PI / 2;
    g.add(disc);
    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.36, radius * 0.36, thickness + 0.014, 16),
      this.mats.titaniumDark
    );
    hub.rotation.x = Math.PI / 2;
    g.add(hub);
    const toothW = (Math.PI * 2 * radius) / (teeth * 2.35);
    const toothLen = radius * 0.28;
    for (let i = 0; i < teeth; i++) {
      const a = (i / teeth) * Math.PI * 2;
      const tooth = new THREE.Mesh(new THREE.BoxGeometry(toothW, toothLen, thickness - 0.002), mat);
      tooth.position.set(Math.cos(a) * (radius + toothLen * 0.36), Math.sin(a) * (radius + toothLen * 0.36), 0);
      tooth.rotation.z = a + Math.PI / 2;
      g.add(tooth);
    }
    return g;
  }

  // =========================================================================
  // 2. STAZIONE DI SBUCCIATURA — Center-North X=0, Z=-2.95
  //    LEFT (-0.96): Vasca d'Acqua | CENTER (0): Pelatura | RIGHT (+0.96): Container Pelate
  // =========================================================================
  buildPeelingStation() {
    const g = new THREE.Group();
    g.position.set(0, 0, -2.95);
    this.peelStationGroup = g;

    // Wide sturdy wooden workbench top (top surface at Y = 0.97)
    const tableTop = new THREE.Mesh(new THREE.BoxGeometry(2.98, 0.1, 1.02), this.mats.wood);
    tableTop.position.y = 0.92;
    tableTop.castShadow = true;
    tableTop.receiveShadow = true;
    g.add(tableTop);

    // Front wooden apron strip beneath tabletop for neat plaque mounting
    const frontApron = new THREE.Mesh(new THREE.BoxGeometry(2.74, 0.14, 0.04), this.mats.woodDark);
    frontApron.position.set(0, 0.81, 0.49);
    g.add(frontApron);

    // Lower storage shelf
    const lowerShelf = new THREE.Mesh(new THREE.BoxGeometry(2.74, 0.06, 0.82), this.mats.woodDark);
    lowerShelf.position.y = 0.26;
    g.add(lowerShelf);

    // 4 steel table legs with brass foot caps
    for (const sx of [-1.38, 1.38]) {
      for (const sz of [-0.42, 0.42]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.88, 0.08), this.mats.steel);
        leg.position.set(sx, 0.44, sz);
        leg.castShadow = true;
        g.add(leg);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.04, 0.1), this.mats.brass);
        cap.position.set(sx, 0.02, sz);
        g.add(cap);
      }
    }

    // === LEFT SIDE (X = -0.96): FUTURISTIC LOW-PROFILE VASCA D'ACQUA (Hydro-Basin) ===
    const tubGroup = new THREE.Group();
    tubGroup.position.set(-0.96, 0.975, 0.02);

    const tubW = 0.86;
    const tubD = 0.72;
    const tubH = 0.145; // Sleek low-profile height!

    // Brushed titanium base deck with glowing submerged purifier ring
    const tubBottom = new THREE.Mesh(new THREE.BoxGeometry(tubW, 0.026, tubD), this.mats.titaniumDark);
    tubBottom.position.y = 0.013;
    tubGroup.add(tubBottom);

    const purifierRing = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.012, 8, 26), this.mats.cyanGlow);
    purifierRing.rotation.x = Math.PI / 2;
    purifierRing.position.y = 0.03;
    tubGroup.add(purifierRing);

    // Clear beveled acrylic glass walls so you see the glowing turquoise water from the sides!
    const tubWallSpecs = [
      [0, 0.026 + (tubH - 0.026) / 2, tubD / 2 - 0.014, tubW - 0.06, tubH - 0.026, 0.024],
      [0, 0.026 + (tubH - 0.026) / 2, -tubD / 2 + 0.014, tubW - 0.06, tubH - 0.026, 0.024],
      [-tubW / 2 + 0.014, 0.026 + (tubH - 0.026) / 2, 0, 0.024, tubH - 0.026, tubD - 0.06],
      [tubW / 2 - 0.014, 0.026 + (tubH - 0.026) / 2, 0, 0.024, tubH - 0.026, tubD - 0.06],
    ];
    for (const [x, y, z, w, h, d] of tubWallSpecs) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), this.mats.acrylicGlass);
      m.position.set(x, y, z);
      tubGroup.add(m);
    }

    // 4 Ceramic-white & titanium sculpted corner posts
    for (const sx of [-tubW / 2 + 0.024, tubW / 2 - 0.024]) {
      for (const sz of [-tubD / 2 + 0.024, tubD / 2 - 0.024]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.052, tubH, 0.052), this.mats.ceramicWhite);
        post.position.set(sx, tubH / 2, sz);
        tubGroup.add(post);
      }
    }

    // Sleek 4-sided chrome + glowing cyan LED perimeter lip (open top!)
    const rimSpecs = [
      [0, tubH + 0.01, tubD / 2 - 0.016, tubW + 0.01, 0.022, 0.036],
      [0, tubH + 0.01, -tubD / 2 + 0.016, tubW + 0.01, 0.022, 0.036],
      [-tubW / 2 + 0.016, tubH + 0.01, 0, 0.036, 0.022, tubD - 0.04],
      [tubW / 2 - 0.016, tubH + 0.01, 0, 0.036, 0.022, tubD - 0.04],
    ];
    for (const [x, y, z, w, h, d] of rimSpecs) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), this.mats.titaniumMid);
      bar.position.set(x, y, z);
      tubGroup.add(bar);
    }
    const ledSpecs = [
      [0, tubH + 0.022, tubD / 2 - 0.016, tubW - 0.04, 0.008, 0.012],
      [0, tubH + 0.022, -tubD / 2 + 0.016, tubW - 0.04, 0.008, 0.012],
      [-tubW / 2 + 0.016, tubH + 0.022, 0, 0.012, 0.008, tubD - 0.05],
      [tubW / 2 - 0.016, tubH + 0.022, 0, 0.012, 0.008, tubD - 0.05],
    ];
    for (const [x, y, z, w, h, d] of ledSpecs) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), this.mats.cyanGlow);
      strip.position.set(x, y, z);
      tubGroup.add(strip);
    }

    // Sleek futuristic chrome arc sensor faucet with glowing cyan nozzle ring
    const faucetBase = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.046, 0.032, 16), this.mats.titaniumDark);
    faucetBase.position.set(-0.2, tubH + 0.028, -tubD / 2 + 0.016);
    tubGroup.add(faucetBase);

    const faucetCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.2, tubH + 0.035, -tubD / 2 + 0.016),
      new THREE.Vector3(-0.2, tubH + 0.22, -tubD / 2 + 0.02),
      new THREE.Vector3(-0.2, tubH + 0.27, -tubD / 2 + 0.12),
      new THREE.Vector3(-0.2, tubH + 0.19, -tubD / 2 + 0.19),
    ]);
    const faucetTube = new THREE.Mesh(new THREE.TubeGeometry(faucetCurve, 18, 0.014, 12, false), this.mats.chrome);
    tubGroup.add(faucetTube);

    const sensorTip = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.005, 8, 16), this.mats.cyanGlow);
    sensorTip.rotation.x = Math.PI / 2;
    sensorTip.position.set(-0.2, tubH + 0.185, -tubD / 2 + 0.19);
    tubGroup.add(sensorTip);

    // Rippling luminous turquoise water shader (low-profile, 10x10 mesh -> 5x fewer triangles!)
    this.waterUniforms = { uTime: { value: 0 }, uSplash: { value: 0 } };
    const waterGeo = new THREE.PlaneGeometry(tubW - 0.06, tubD - 0.06, 10, 10);
    waterGeo.rotateX(-Math.PI / 2);
    const waterMat = new THREE.ShaderMaterial({
      transparent: true,
      uniforms: this.waterUniforms,
      vertexShader: `
        uniform float uTime;
        uniform float uSplash;
        varying vec2 vUv;
        varying float vWave;
        void main() {
          vUv = uv;
          vec3 p = position;
          float d = length(p.xz);
          float w = sin(p.x * 12.0 + uTime * 2.4) * 0.005
                  + cos(p.z * 14.0 - uTime * 2.0) * 0.005
                  + sin(d * 28.0 - uTime * 9.0) * 0.016 * uSplash;
          p.y += w;
          vWave = w;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uSplash;
        varying vec2 vUv;
        varying float vWave;
        void main() {
          vec3 deepCol = vec3(0.14, 0.62, 0.74);
          vec3 lightCol = vec3(0.58, 0.96, 0.98);
          float caustic = sin(vUv.x * 20.0 + uTime * 2.2) * cos(vUv.y * 18.0 - uTime * 1.8);
          float foam = smoothstep(0.006, 0.016, vWave) + uSplash * 0.28;
          vec3 col = mix(deepCol, lightCol, 0.45 + caustic * 0.15 + foam * 0.55);
          gl_FragColor = vec4(col, 0.78);
        }
      `,
    });
    const waterMesh = new THREE.Mesh(waterGeo, waterMat);
    waterMesh.position.y = 0.105;
    this.waterMesh = waterMesh;
    tubGroup.add(waterMesh);

    this.waterTubVisuals = new THREE.Group();
    this.waterTubVisuals.position.y = 0.088;
    tubGroup.add(this.waterTubVisuals);

    const waterHit = new THREE.Mesh(
      new THREE.BoxGeometry(0.94, 0.42, 0.84),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    waterHit.position.y = 0.18;
    this.registerInteractable(waterHit, 'water_tub');
    tubGroup.add(waterHit);

    g.add(tubGroup);
    this.waterTubWorldPos = new THREE.Vector3(-0.96, 1.12, -2.93);

    // === CENTER (X = 0): PEELING AREA (Zona Pelatura) ===
    const centerGroup = new THREE.Group();
    centerGroup.position.set(0, 0.975, 0.04);

    // Butcher-block cutting board with cleanly inset center surface (zero Z-fighting!)
    const boardBase = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.036, 0.56),
      new THREE.MeshStandardMaterial({ color: 0xdab078, roughness: 0.68 })
    );
    boardBase.position.y = 0.018;
    boardBase.receiveShadow = true;
    centerGroup.add(boardBase);

    const boardTopInset = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.008, 0.48),
      new THREE.MeshStandardMaterial({ color: 0xc99a62, roughness: 0.72 })
    );
    boardTopInset.position.y = 0.039;
    boardTopInset.receiveShadow = true;
    centerGroup.add(boardTopInset);

    // Detailed hollow ceramic bowl for peel curls on right-back of cutting board
    const bowlMat = new THREE.MeshStandardMaterial({ color: 0xc96c52, roughness: 0.45, side: THREE.DoubleSide });
    const bowlOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.062, 0.075, 18, 1, true), bowlMat);
    bowlOuter.position.set(0.28, 0.08, -0.18);
    centerGroup.add(bowlOuter);
    const bowlBase = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.012, 16), bowlMat);
    bowlBase.position.set(0.28, 0.046, -0.18);
    centerGroup.add(bowlBase);
    const bowlRim = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.008, 8, 20), bowlMat);
    bowlRim.rotation.x = Math.PI / 2;
    bowlRim.position.set(0.28, 0.118, -0.18);
    centerGroup.add(bowlRim);

    // Cleanly engineered curved gooseneck task lamp (zero arm poking through lampshade!)
    const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.095, 0.035, 18), this.mats.brass);
    lampBase.position.set(-0.34, 0.0175, -0.37);
    centerGroup.add(lampBase);

    const lampNeckCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.34, 0.035, -0.37),
      new THREE.Vector3(-0.34, 0.48, -0.37),
      new THREE.Vector3(-0.28, 0.72, -0.33),
      new THREE.Vector3(-0.14, 0.76, -0.22),
      new THREE.Vector3(-0.08, 0.71, -0.17),
    ]);
    const lampNeck = new THREE.Mesh(new THREE.TubeGeometry(lampNeckCurve, 22, 0.014, 10, false), this.mats.brass);
    centerGroup.add(lampNeck);

    // Lamp socket & enamel cone shade mounted neatly at the exact tip of the curved gooseneck
    const shadeGroup = new THREE.Group();
    shadeGroup.position.set(-0.08, 0.71, -0.17);
    shadeGroup.rotation.set(0.32, 0, -0.22);

    const shadeCap = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.034, 0.055, 14), this.mats.brass);
    shadeCap.position.y = 0.02;
    shadeGroup.add(shadeCap);

    const shadeCone = new THREE.Mesh(
      new THREE.ConeGeometry(0.1, 0.125, 20, 1, true),
      new THREE.MeshStandardMaterial({
        color: 0x4b7e72,
        roughness: 0.4,
        metalness: 0.35,
        side: THREE.DoubleSide,
      })
    );
    shadeCone.position.y = -0.055;
    shadeGroup.add(shadeCone);

    const shadeBulb = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 10), this.mats.warmBulb);
    shadeBulb.position.y = -0.075;
    shadeGroup.add(shadeBulb);

    centerGroup.add(shadeGroup);

    const peelHit = new THREE.Mesh(
      new THREE.BoxGeometry(0.84, 0.62, 0.76),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    peelHit.position.y = 0.3;
    this.registerInteractable(peelHit, 'peel_zone');
    centerGroup.add(peelHit);

    g.add(centerGroup);

    // Anchor for Peeling Mode hero potato
    this.peelingAnchorWorld = new THREE.Vector3(0, 1.38, -2.92);

    // === RIGHT SIDE (X = +0.96): FUTURISTIC LOW-PROFILE STASIS TRAY FOR PEELED POTATOES ===
    const binGroup = new THREE.Group();
    binGroup.position.set(0.96, 0.975, 0.02);

    const binW = 0.86;
    const binD = 0.72;
    const binH = 0.135; // Sleek low-profile matching the water basin!

    // Brushed titanium tray deck + glowing warm freshness pad
    const binFloor = new THREE.Mesh(new THREE.BoxGeometry(binW, 0.026, binD), this.mats.titaniumDark);
    binFloor.position.y = 0.013;
    binGroup.add(binFloor);

    const stasisPad = new THREE.Mesh(
      new THREE.PlaneGeometry(binW - 0.12, binD - 0.12),
      new THREE.MeshStandardMaterial({
        color: 0x262936,
        emissive: 0x5c4215,
        emissiveIntensity: 0.4,
        roughness: 0.32,
      })
    );
    stasisPad.rotation.x = -Math.PI / 2;
    stasisPad.position.y = 0.028;
    binGroup.add(stasisPad);

    // Clear beveled acrylic glass walls (open top, gleaming golden potatoes clearly visible!)
    const binWalls = [
      [0, 0.026 + (binH - 0.026) / 2, binD / 2 - 0.014, binW - 0.06, binH - 0.026, 0.024],
      [0, 0.026 + (binH - 0.026) / 2, -binD / 2 + 0.014, binW - 0.06, binH - 0.026, 0.024],
      [-binW / 2 + 0.014, 0.026 + (binH - 0.026) / 2, 0, 0.024, binH - 0.026, binD - 0.06],
      [binW / 2 - 0.014, 0.026 + (binH - 0.026) / 2, 0, 0.024, binH - 0.026, binD - 0.06],
    ];
    for (const [x, y, z, w, h, d] of binWalls) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), this.mats.acrylicGlass);
      m.position.set(x, y, z);
      binGroup.add(m);
    }

    // 4 Sleek ceramic-white corner pylons
    for (const sx of [-binW / 2 + 0.024, binW / 2 - 0.024]) {
      for (const sz of [-binD / 2 + 0.024, binD / 2 - 0.024]) {
        const corner = new THREE.Mesh(new THREE.BoxGeometry(0.052, binH, 0.052), this.mats.ceramicWhite);
        corner.position.set(sx, binH / 2, sz);
        binGroup.add(corner);
      }
    }

    // Sleek open-top titanium perimeter rim + warm golden-amber freshness LED strip
    const lipSpecs = [
      [0, binH + 0.01, binD / 2 - 0.016, binW + 0.01, 0.022, 0.036],
      [0, binH + 0.01, -binD / 2 + 0.016, binW + 0.01, 0.022, 0.036],
      [-binW / 2 + 0.016, binH + 0.01, 0, 0.036, 0.022, binD - 0.04],
      [binW / 2 - 0.016, binH + 0.01, 0, 0.036, 0.022, binD - 0.04],
    ];
    for (const [x, y, z, w, h, d] of lipSpecs) {
      const lip = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), this.mats.titaniumMid);
      lip.position.set(x, y, z);
      binGroup.add(lip);
    }
    const goldLedSpecs = [
      [0, binH + 0.022, binD / 2 - 0.016, binW - 0.04, 0.008, 0.012],
      [0, binH + 0.022, -binD / 2 + 0.016, binW - 0.04, 0.008, 0.012],
      [-binW / 2 + 0.016, binH + 0.022, 0, 0.012, 0.008, binD - 0.05],
      [binW / 2 - 0.016, binH + 0.022, 0, 0.012, 0.008, binD - 0.05],
    ];
    for (const [x, y, z, w, h, d] of goldLedSpecs) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), this.mats.amberGlow);
      strip.position.set(x, y, z);
      binGroup.add(strip);
    }

    this.peeledBinVisuals = new THREE.Group();
    this.peeledBinVisuals.position.y = 0.072;
    binGroup.add(this.peeledBinVisuals);

    const binHit = new THREE.Mesh(
      new THREE.BoxGeometry(0.94, 0.42, 0.84),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    binHit.position.y = 0.18;
    this.registerInteractable(binHit, 'peeled_bin');
    binGroup.add(binHit);

    g.add(binGroup);
    this.peeledBinWorldPos = new THREE.Vector3(0.96, 1.1, -2.93);

    this.scene.add(g);
    this.warehouse.colliders.push({ minX: -1.62, maxX: 1.62, minZ: -3.6, maxZ: -2.35 });
  }

  // =========================================================================
  // 3. STAZIONE DI VENDITA & ORDINI — East side X=+4.05, Z=0.25 (Zero Clipping!)
  // =========================================================================
  buildSalesStation() {
    const g = new THREE.Group();
    g.position.set(4.05, 0, 0.25);
    g.rotation.y = -Math.PI / 2;
    this.salesGroup = g;

    // Widened industrial counter (width 2.42m) so Tube & Monitor sit completely separated!
    const counter = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.96, 1.06), this.mats.steel);
    counter.position.y = 0.48;
    counter.castShadow = true;
    counter.receiveShadow = true;
    g.add(counter);

    const topPlate = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.075, 1.14), this.mats.brass);
    topPlate.position.y = 0.99;
    g.add(topPlate);

    // === LEFT SIDE (x = -0.76): Brass Deposit Hopper + Glass Pneumatic Tube ===
    const tubeX = -0.76;
    const tubeZ = 0.08;

    const hopperFlange = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.07, 20), this.mats.steel);
    hopperFlange.position.set(tubeX, 1.06, tubeZ);
    g.add(hopperFlange);

    const hopper = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.22, 0.32, 20), this.mats.brass);
    hopper.position.set(tubeX, 1.24, tubeZ);
    hopper.castShadow = true;
    g.add(hopper);

    const hopperGlow = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.022, 10, 26), this.mats.cyanGlow);
    hopperGlow.rotation.x = Math.PI / 2;
    hopperGlow.position.set(tubeX, 1.4, tubeZ);
    g.add(hopperGlow);

    // Clear glass pneumatic dispatch tube going straight into ceiling airlock collar
    const tubeGlass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.21, 0.21, 2.9, 20, 1, true),
      this.mats.acrylicGlass
    );
    tubeGlass.position.set(tubeX, 2.84, tubeZ);
    g.add(tubeGlass);

    // Ceiling airlock flange collar
    const ceilingCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.27, 0.14, 20), this.mats.steel);
    ceilingCollar.position.set(tubeX, 4.24, tubeZ);
    g.add(ceilingCollar);

    this.salesTubeRings = [];
    for (let i = 0; i < 4; i++) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.23, 0.024, 10, 24),
        i === 0 ? this.mats.cyanGlow : this.mats.steel
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.set(tubeX, 1.72 + i * 0.72, tubeZ);
      g.add(ring);
      this.salesTubeRings.push(ring);
    }

    // === RIGHT SIDE (x = +0.46): Low-Profile Desk-Level Live ORDER DISPLAY BOARD ===
    const monX = 0.46;
    const standBase = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.045, 0.32), this.mats.steel);
    standBase.position.set(monX, 1.05, -0.1);
    g.add(standBase);

    const boardStand = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.14, 14), this.mats.steel);
    boardStand.position.set(monX, 1.12, -0.1);
    g.add(boardStand);

    const monitorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.86, 0.1), this.mats.steel);
    monitorFrame.position.set(monX, 1.56, -0.06);
    monitorFrame.castShadow = true;
    g.add(monitorFrame);

    // Brass accent top monitor trim
    const topTrim = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.038, 0.12), this.mats.brass);
    topTrim.position.set(monX, 2.0, -0.06);
    g.add(topTrim);

    const { canvas, tex } = createOrderBoardCanvas();
    this.orderBoardCanvas = canvas;
    this.orderBoardTex = tex;

    const screenMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.2, 0.75),
      new THREE.MeshBasicMaterial({ map: tex })
    );
    screenMesh.position.set(monX, 1.56, -0.006);
    g.add(screenMesh);

    // Floating 3D Exclamation Mark (!) Alert Icon hovering above the Sales Monitor when new orders arrive!
    this.orderAlertBeacon = new THREE.Group();
    this.orderAlertBeacon.position.set(monX, 2.26, -0.02);
    const alertMat = new THREE.MeshBasicMaterial({ color: 0xffd56b });
    const alertBgMat = new THREE.MeshBasicMaterial({ color: 0xff6b4a });
    const alertDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.032, 20), alertBgMat);
    alertDisc.rotation.x = Math.PI / 2;
    this.orderAlertBeacon.add(alertDisc);
    const alertRim = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.016, 8, 24), alertMat);
    this.orderAlertBeacon.add(alertRim);
    const exclBar = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.125, 0.044), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    exclBar.position.set(0, 0.032, 0);
    this.orderAlertBeacon.add(exclBar);
    const exclDot = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.044, 0.044), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    exclDot.position.set(0, -0.068, 0);
    this.orderAlertBeacon.add(exclDot);
    g.add(this.orderAlertBeacon);

    // Compute exact world position of hopper opening
    g.updateMatrixWorld(true);
    this.salesHopperWorld = new THREE.Vector3(tubeX, 1.38, tubeZ).applyMatrix4(g.matrixWorld);

    const salesHit = new THREE.Mesh(
      new THREE.BoxGeometry(2.45, 2.1, 1.25),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    salesHit.position.set(0, 1.3, 0.1);
    this.registerInteractable(salesHit, 'sales_station');
    g.add(salesHit);

    this.scene.add(g);
    this.warehouse.colliders.push({ minX: 3.3, maxX: 4.85, minZ: -1.1, maxZ: 1.6 });
  }

  // =========================================================================
  // 4. TERMINALE POTENZIAMENTI (Upgrades Desk) — South-East X=+3.25, Z=+3.15
  // =========================================================================
  buildUpgradeTerminal() {
    const g = new THREE.Group();
    g.position.set(3.25, 0, 3.15);
    g.rotation.y = -Math.PI * 0.72;
    this.upgradeTerminalGroup = g;

    // Desk top with beveled front brass edge
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.08, 0.84), this.mats.wood);
    top.position.y = 0.84;
    top.castShadow = true;
    top.receiveShadow = true;
    g.add(top);

    for (const sx of [-0.64, 0.64]) {
      for (const sz of [-0.34, 0.34]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.8, 0.068), this.mats.steel);
        leg.position.set(sx, 0.4, sz);
        g.add(leg);
      }
    }

    // Retro-futuristic CRT monitor on pedestal swivel base
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 0.09, 16), this.mats.steel);
    ped.position.set(0, 0.925, -0.1);
    g.add(ped);

    const monitorBox = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.56, 0.42), this.mats.creamMetal);
    monitorBox.position.set(0, 1.24, -0.1);
    monitorBox.castShadow = true;
    g.add(monitorBox);

    // Bezel frame around screen
    const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.48, 0.03), this.mats.steel);
    bezel.position.set(0, 1.24, 0.11);
    g.add(bezel);

    const scCanvas = document.createElement('canvas');
    scCanvas.width = 256;
    scCanvas.height = 192;
    const ctx = scCanvas.getContext('2d');
    ctx.fillStyle = '#142330';
    ctx.fillRect(0, 0, 256, 192);
    ctx.strokeStyle = '#6fe3d0';
    ctx.lineWidth = 4;
    ctx.strokeRect(10, 10, 236, 172);
    ctx.fillStyle = '#ffd573';
    ctx.font = '700 22px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('POTENZIAMENTI', 128, 56);
    ctx.fillStyle = '#8be8dc';
    ctx.font = '700 15px Nunito, sans-serif';
    ctx.fillText('• Giocatore', 128, 95);
    ctx.fillText('• Macchinari & Pelatura', 128, 122);
    ctx.fillText('• Vendita Galattica', 128, 149);
    const scTex = new THREE.CanvasTexture(scCanvas);
    scTex.colorSpace = THREE.SRGBColorSpace;

    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.64, 0.43),
      new THREE.MeshBasicMaterial({ map: scTex })
    );
    screen.position.set(0, 1.24, 0.128);
    g.add(screen);

    // Detailed mechanical keyboard + mouse + mousepad
    const kb = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.036, 0.19), this.mats.steel);
    kb.position.set(-0.06, 0.898, 0.22);
    kb.rotation.x = 0.07;
    g.add(kb);

    for (let r = 0; r < 3; r++) {
      const keyRow = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.014, 0.035), this.mats.creamMetal);
      keyRow.position.set(-0.06, 0.92, 0.17 + r * 0.048);
      keyRow.rotation.x = 0.07;
      g.add(keyRow);
    }

    const pad = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.008, 0.22),
      new THREE.MeshStandardMaterial({ color: 0x2c3c4c, roughness: 0.9 })
    );
    pad.position.set(0.36, 0.884, 0.22);
    g.add(pad);

    const mouse = new THREE.Mesh(new THREE.SphereGeometry(0.038, 12, 10), this.mats.creamMetal);
    mouse.scale.set(0.85, 0.55, 1.35);
    mouse.position.set(0.36, 0.902, 0.22);
    g.add(mouse);

    // Detailed hollow ceramic coffee mug with handle & coffee surface!
    const mugGroup = new THREE.Group();
    mugGroup.position.set(0.52, 0.882, -0.04);
    const mugMat = new THREE.MeshStandardMaterial({ color: 0xd97352, roughness: 0.38, side: THREE.DoubleSide });
    const mugWall = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.048, 0.105, 16, 1, true), mugMat);
    mugWall.position.y = 0.052;
    mugGroup.add(mugWall);
    const mugFloor = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.01, 14), mugMat);
    mugFloor.position.y = 0.005;
    mugGroup.add(mugFloor);
    const coffee = new THREE.Mesh(
      new THREE.CircleGeometry(0.047, 14),
      new THREE.MeshStandardMaterial({ color: 0x3b2214, roughness: 0.22 })
    );
    coffee.rotation.x = -Math.PI / 2;
    coffee.position.y = 0.088;
    mugGroup.add(coffee);
    const mugHandle = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.008, 8, 14, Math.PI), mugMat);
    mugHandle.rotation.z = -Math.PI / 2;
    mugHandle.position.set(0.05, 0.055, 0);
    mugGroup.add(mugHandle);
    g.add(mugGroup);

    const hit = new THREE.Mesh(
      new THREE.BoxGeometry(1.52, 1.4, 1.0),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hit.position.y = 1.05;
    this.registerInteractable(hit, 'upgrade_terminal');
    g.add(hit);

    this.scene.add(g);
    this.warehouse.colliders.push({ minX: 2.35, maxX: 4.15, minZ: 2.25, maxZ: 4.05 });
  }

  // =========================================================================
  // 5. CONSOLE MOTORE WARP (Rebirth & Hyperspace Jump Pedestal) — North-East X=+2.92, Z=-3.32
  // =========================================================================
  buildWarpConsole() {
    const g = new THREE.Group();
    g.position.set(2.92, 0, -3.32);
    g.rotation.y = -0.34;
    this.warpGroup = g;

    // Octagonal titanium & brass floor base
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.56, 0.12, 8), this.mats.titaniumDark);
    base.position.y = 0.06;
    base.receiveShadow = true;
    g.add(base);

    const baseRing = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.02, 8, 24), this.mats.cyanGlow);
    baseRing.rotation.x = Math.PI / 2;
    baseRing.position.y = 0.125;
    g.add(baseRing);

    // Tapered sci-fi reactor pedestal
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.44, 0.96, 8), this.mats.steel);
    body.position.y = 0.6;
    body.castShadow = true;
    g.add(body);

    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.39, 0.08, 8), this.mats.brass);
    collar.position.y = 1.1;
    g.add(collar);

    // Floating Spinning Warp Core Gyroscope Orb!
    this.warpCoreGroup = new THREE.Group();
    this.warpCoreGroup.position.set(0, 1.48, -0.02);

    this.warpOrbMat = new THREE.MeshStandardMaterial({
      color: 0xc299ff,
      emissive: 0x7b3fe4,
      emissiveIntensity: 1.4,
      roughness: 0.15,
      metalness: 0.25,
    });
    this.warpOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.145, 1), this.warpOrbMat);
    this.warpCoreGroup.add(this.warpOrb);

    this.warpRingA = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.018, 8, 28), this.mats.brass);
    this.warpCoreGroup.add(this.warpRingA);

    this.warpRingB = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.014, 8, 28), this.mats.cyanGlow);
    this.warpRingB.rotation.x = Math.PI / 2;
    this.warpCoreGroup.add(this.warpRingB);
    g.add(this.warpCoreGroup);

    // Interactive Chunky Warp Pull-Lever mounted on right front side of console!
    const leverMount = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.18), this.mats.titaniumDark);
    leverMount.position.set(0.26, 1.14, 0.22);
    g.add(leverMount);

    this.warpLeverPivot = new THREE.Group();
    this.warpLeverPivot.position.set(0.26, 1.18, 0.22);
    this.warpLeverPivot.rotation.x = -0.35; // Ready upright position

    const leverRod = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.26, 10), this.mats.chrome);
    leverRod.position.y = 0.13;
    this.warpLeverPivot.add(leverRod);

    const leverHandle = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.026, 0.09, 6, 10),
      new THREE.MeshStandardMaterial({
        color: 0xff6b52,
        emissive: 0xaa2814,
        emissiveIntensity: 0.75,
        roughness: 0.3,
      })
    );
    leverHandle.rotation.z = Math.PI / 2;
    leverHandle.position.y = 0.26;
    this.warpLeverPivot.add(leverHandle);
    g.add(this.warpLeverPivot);

    // Invisible generous click hitbox
    const warpHit = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 1.85, 1.15),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    warpHit.position.y = 0.95;
    this.registerInteractable(warpHit, 'warp_console');
    g.add(warpHit);

    this.scene.add(g);
    this.warehouse.colliders.push({ minX: 2.38, maxX: 3.46, minZ: -3.86, maxZ: -2.78 });
  }

  setWarpLeverPulled(pulledRatio = 0) {
    if (this.warpLeverPivot) {
      this.warpLeverPivot.rotation.x = THREE.MathUtils.lerp(-0.35, 0.65, pulledRatio);
    }
  }

  // =========================================================================
  // DYNAMIC PEELING CAMERA HELPER (respects user's Settings distance!)
  // =========================================================================
  getPeelingCameraPose(distance = 0.74, outPos = null, outLook = null) {
    const d = THREE.MathUtils.clamp(distance, 0.48, 1.05);
    const pos = outPos ? outPos.set(0, 1.38 + d * 0.16, -2.92 + d) : new THREE.Vector3(0, 1.38 + d * 0.16, -2.92 + d);
    const look = outLook ? outLook.set(0, 1.37, -2.94) : new THREE.Vector3(0, 1.37, -2.94);
    return { pos, look };
  }

  // =========================================================================
  // VISUAL SYNC & FLYING ANIMATIONS
  // =========================================================================
  refreshOrderBoard() {
    drawOrderBoard(this.orderBoardCanvas, this.orderBoardTex, {
      orderBoard: this.state.orderBoard || [],
      activeOrderSlot: this.state.activeOrderSlot,
      orderCooldowns: this.state.orderCooldowns || [0, 0, 0],
      hasUnseenOrders: !!this.state.hasUnseenOrders,
      pricePerPotato: this.state.getBasePotatoDisplayPrice(),
      getReqLabel: (ord) => this.state.getOrderRequirementLabel(ord),
    });
    if (this.orderAlertBeacon) {
      this.orderAlertBeacon.visible = !!this.state.hasUnseenOrders;
    }
  }

  getCrankBasketWorldPos() {
    if (!this._basketWorldScratch) this._basketWorldScratch = new THREE.Vector3();
    return this._basketWorldScratch.set(0, 0.22, 1.12).applyMatrix4(this.crankGroup.matrixWorld);
  }

  clearFlyingPotatoes() {
    for (const fp of this.flyingPotatoes) {
      this.scene.remove(fp.mesh);
    }
    this.flyingPotatoes.length = 0;
  }

  refreshUpgradeVisuals() {
    this.autoMotorGroup.visible = this.state.getUpgradeLevel('autoCrank') > 0;
  }

  syncAllInventories() {
    this.syncCrankBasketVisuals();
    this.syncWaterTubVisuals();
    this.syncPeeledBinVisuals();
    this.syncDroppedFromState();
  }

  // Restore any saved dropped potatoes cleanly on the warehouse floor
  syncDroppedFromState() {
    for (const ent of this.droppedEntities) {
      this.scene.remove(ent.mesh);
      const idx = this.interactables.indexOf(ent.hitMesh);
      if (idx !== -1) this.interactables.splice(idx, 1);
    }
    this.droppedEntities = [];

    for (const entry of this.state.droppedPotatoes) {
      this.createDroppedEntity(entry, new THREE.Vector3(0, 0, 0), true);
    }
  }

  // Toss a carried potato onto the warehouse floor with smooth physics & bounce!
  dropPotatoToWorld(potatoData, type, startPos, forwardDir, onBounce) {
    if (this.state.droppedPotatoes.length >= 40) return false;
    const entry = {
      uid: `${potatoData.id}_${Math.random().toString(36).slice(2, 7)}`,
      data: potatoData,
      type,
      x: startPos.x,
      y: Math.max(0.25, startPos.y),
      z: startPos.z,
    };
    this.state.droppedPotatoes.push(entry);

    const vel = forwardDir
      .clone()
      .multiplyScalar(2.15 + Math.random() * 0.4)
      .add(new THREE.Vector3((Math.random() - 0.5) * 0.45, 1.05 + Math.random() * 0.25, (Math.random() - 0.5) * 0.45));

    this.createDroppedEntity(entry, vel, false, onBounce);
    return true;
  }

  createDroppedEntity(entry, initVel, resting = false, onBounce = null) {
    const mesh = createWorldPotatoMesh(entry.data, entry.type, 0.095);
    const sx = Number.isFinite(entry.x) ? entry.x : 0;
    const sy = resting ? 0.088 : Number.isFinite(entry.y) ? entry.y : 0.4;
    const sz = Number.isFinite(entry.z) ? entry.z : 0;
    mesh.position.set(sx, sy, sz);
    if (resting) {
      this.warehouse.resolveCollision(mesh.position, 0.14);
      entry.x = mesh.position.x;
      entry.y = 0.088;
      entry.z = mesh.position.z;
    }
    mesh.rotation.set(Math.random() * 4, Math.random() * 6, Math.random() * 4);

    // Slightly generous invisible pickup sphere (shared geo & mat -> zero leaks!)
    const hitMesh = new THREE.Mesh(this._droppedHitGeo, this._droppedHitMat);
    hitMesh.userData.interactId = 'dropped_potato';
    hitMesh.userData.droppedUid = entry.uid;
    mesh.add(hitMesh);

    this.scene.add(mesh);
    this.interactables.push(hitMesh);

    this.droppedEntities.push({
      uid: entry.uid,
      entry,
      mesh,
      hitMesh,
      vel: initVel.clone(),
      rotVel: new THREE.Vector3(
        (Math.random() - 0.5) * 8,
        (Math.random() - 0.5) * 8,
        (Math.random() - 0.5) * 8
      ),
      resting,
      bounced: false,
      onBounce,
    });
  }

  removeDroppedEntity(uid) {
    const idx = this.droppedEntities.findIndex((e) => e.uid === uid);
    if (idx === -1) return null;
    const ent = this.droppedEntities[idx];
    this.droppedEntities.splice(idx, 1);

    this.scene.remove(ent.mesh);
    const hitIdx = this.interactables.indexOf(ent.hitMesh);
    if (hitIdx !== -1) this.interactables.splice(hitIdx, 1);

    const sIdx = this.state.droppedPotatoes.findIndex((d) => d.uid === uid);
    if (sIdx !== -1) this.state.droppedPotatoes.splice(sIdx, 1);

    return ent;
  }

  findNearbyDropped(originPos, type, maxDist = 0.65) {
    return this.droppedEntities
      .filter((e) => e.entry.type === type && e.mesh.position.distanceTo(originPos) <= maxDist)
      .sort((a, b) => a.mesh.position.distanceTo(originPos) - b.mesh.position.distanceTo(originPos));
  }

  syncCrankBasketVisuals() {
    while (this.crankBasketVisuals.children.length > 0) {
      this.crankBasketVisuals.remove(this.crankBasketVisuals.children[0]);
    }
    const visible = this.state.crankBasket.slice(0, 18);
    visible.forEach((p, idx) => {
      const mesh = createWorldPotatoMesh(p, 'raw', 0.082);
      const col = idx % 3;
      const row = Math.floor(idx / 3) % 2;
      const layer = Math.floor(idx / 6);
      mesh.position.set(
        (col - 1) * 0.21 + ((idx * 37) % 10 - 5) * 0.005,
        0.12 + layer * 0.11,
        (row - 0.5) * 0.2
      );
      mesh.rotation.set(idx * 1.1, idx * 0.7, idx * 0.4);
      this.crankBasketVisuals.add(mesh);
    });
  }

  syncWaterTubVisuals() {
    while (this.waterTubVisuals.children.length > 0) {
      this.waterTubVisuals.remove(this.waterTubVisuals.children[0]);
    }
    const visible = this.state.waterTub.slice(0, 18);
    visible.forEach((p, idx) => {
      const mesh = createWorldPotatoMesh(p, 'raw', 0.078);
      const cols = 4;
      const col = idx % cols;
      const row = Math.floor(idx / cols) % 3;
      const layer = Math.floor(idx / 12);
      mesh.position.set(
        (col - 1.5) * 0.165,
        layer * 0.055,
        (row - 1.0) * 0.17
      );
      mesh.userData.bobPhase = idx * 1.37;
      mesh.userData.baseY = mesh.position.y;
      this.waterTubVisuals.add(mesh);
    });
  }

  syncPeeledBinVisuals() {
    while (this.peeledBinVisuals.children.length > 0) {
      this.peeledBinVisuals.remove(this.peeledBinVisuals.children[0]);
    }
    const visible = this.state.peeledBin.slice(0, 18);
    visible.forEach((p, idx) => {
      const mesh = createWorldPotatoMesh(p, 'peeled', 0.078);
      const col = idx % 3;
      const row = Math.floor(idx / 3) % 2;
      const layer = Math.floor(idx / 6);
      mesh.position.set(
        (col - 1) * 0.2,
        layer * 0.095,
        (row - 0.5) * 0.2
      );
      mesh.rotation.set(idx * 0.8, idx * 1.4, idx * 0.3);
      this.peeledBinVisuals.add(mesh);
    });
  }

  animateCrankSpit(potatoData, onLand) {
    this.crankGroup.updateMatrixWorld(true);
    const start = this.chuteExitLocal.clone().applyMatrix4(this.crankGroup.matrixWorld);
    const end = new THREE.Vector3(0, 0.16, 1.12).applyMatrix4(this.crankGroup.matrixWorld);
    end.x += (Math.random() - 0.5) * 0.2;
    end.z += (Math.random() - 0.5) * 0.22;

    this.spawnFlyingPotato(potatoData, 'raw', start, end, 0.36, 0.3, () => {
      if (onLand) onLand();
      this.syncCrankBasketVisuals();
    });
  }

  animateDropIntoWater(potatoData, fromWorldPos, onSplash) {
    const target = this.waterTubWorldPos.clone();
    target.x += (Math.random() - 0.5) * 0.26;
    target.z += (Math.random() - 0.5) * 0.22;

    this.spawnFlyingPotato(potatoData, 'raw', fromWorldPos, target, 0.32, 0.34, () => {
      this.waterUniforms.uSplash.value = 1.0;
      if (onSplash) onSplash();
      this.syncWaterTubVisuals();
    });
  }

  animatePeeledToBin(potatoData, onLand) {
    const start = this.peelingAnchorWorld.clone();
    const end = this.peeledBinWorldPos.clone();
    end.x += (Math.random() - 0.5) * 0.18;
    end.z += (Math.random() - 0.5) * 0.16;

    this.spawnFlyingPotato(potatoData, 'peeled', start, end, 0.4, 0.36, () => {
      if (onLand) onLand();
      this.syncPeeledBinVisuals();
    });
  }

  animateSalesLaunch(potatoData, fromWorldPos) {
    const tubeEntry = this.salesHopperWorld.clone();
    const tubeTop = tubeEntry.clone().add(new THREE.Vector3(0, 2.95, 0));

    this.spawnFlyingPotato(potatoData, 'peeled', fromWorldPos, tubeEntry, 0.2, 0.2, () => {
      this.spawnFlyingPotato(potatoData, 'peeled', tubeEntry, tubeTop, 0.35, 0.0, null);
    });
  }

  spawnFlyingPotato(potatoData, type, start, end, duration, arcHeight, onDone) {
    const mesh = createWorldPotatoMesh(potatoData, type, 0.088);
    mesh.position.copy(start);
    this.scene.add(mesh);

    this.flyingPotatoes.push({
      mesh,
      start: start.clone(),
      end: end.clone(),
      elapsed: 0,
      duration,
      arcHeight,
      onDone,
    });
  }

  setCrankVisuals(angle, progress, wobble = 0) {
    this.crankPivot.rotation.z = -angle;
    this.gear1.rotation.z = angle * 0.7;
    this.gear2.rotation.z = -angle * 1.0;
    this.gaugeNeedle.rotation.z = 1.9 - progress * 3.8;
    if (this.energyBarMesh) {
      const p = Math.max(0.04, Math.min(1, progress));
      this.energyBarMesh.scale.y = p;
      this.energyBarMesh.position.y = 1.28 + p * 0.15;
    }
    this.crankGroup.position.x = -4.05 + Math.sin(this.time * 42) * wobble * 0.009;
  }

  update(dt) {
    this.time += dt;
    this.waterUniforms.uTime.value = this.time;
    this.waterUniforms.uSplash.value = Math.max(0, this.waterUniforms.uSplash.value - dt * 1.8);

    for (const child of this.waterTubVisuals.children) {
      const ph = child.userData.bobPhase || 0;
      child.position.y = (child.userData.baseY || 0) + Math.sin(this.time * 2.3 + ph) * 0.014;
      child.rotation.z = Math.sin(this.time * 1.6 + ph) * 0.14;
      child.rotation.x = Math.cos(this.time * 1.3 + ph) * 0.12;
    }

    this.salesTubeRings.forEach((ring, idx) => {
      const pulse = Math.sin(this.time * 3.2 - idx * 1.1) * 0.5 + 0.5;
      ring.scale.setScalar(1.0 + pulse * 0.028);
    });

    if (this.orderAlertBeacon && this.orderAlertBeacon.visible) {
      this.orderAlertBeacon.position.y = 2.26 + Math.sin(this.time * 4.2) * 0.045;
      const sc = 1.0 + Math.sin(this.time * 5.5) * 0.08;
      this.orderAlertBeacon.scale.setScalar(sc);
    }

    // Animate Warp Console gyroscope orb (spins faster & pulses golden when Rebirth is ready!)
    if (this.warpCoreGroup) {
      const ready = this.state.canRebirth();
      const spd = ready ? 2.4 : 0.9;
      this.warpOrb.rotation.y += dt * spd;
      this.warpOrb.rotation.x += dt * spd * 0.65;
      this.warpRingA.rotation.z += dt * spd * 1.1;
      this.warpRingA.rotation.x = Math.sin(this.time * 1.1) * 0.5;
      this.warpRingB.rotation.y -= dt * spd * 1.35;
      this.warpCoreGroup.position.y = 1.48 + Math.sin(this.time * 2.4) * 0.032;
      if (this.warpOrbMat) {
        if (this._lastWarpReady !== ready) {
          this._lastWarpReady = ready;
          this.warpOrbMat.emissive.setHex(ready ? 0xffb838 : 0x7b3fe4);
        }
        this.warpOrbMat.emissiveIntensity = ready ? 1.8 + Math.sin(this.time * 5.0) * 0.45 : 1.25;
      }
    }

    for (let i = this.flyingPotatoes.length - 1; i >= 0; i--) {
      const fp = this.flyingPotatoes[i];
      fp.elapsed += dt;
      const t = Math.min(1, fp.elapsed / fp.duration);
      const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

      fp.mesh.position.lerpVectors(fp.start, fp.end, ease);
      fp.mesh.position.y += Math.sin(t * Math.PI) * fp.arcHeight;
      fp.mesh.rotation.x += dt * 7.5;
      fp.mesh.rotation.y += dt * 5.2;

      if (t >= 1) {
        this.scene.remove(fp.mesh);
        this.flyingPotatoes.splice(i, 1);
        if (fp.onDone) fp.onDone();
      }
    }

    // Update physical dropped potatoes (gravity, floor bounce, wall/furniture collision clamping)
    for (const ent of this.droppedEntities) {
      if (ent.resting) continue;

      ent.vel.y -= 9.2 * dt;
      ent.mesh.position.addScaledVector(ent.vel, dt);
      this.warehouse.resolveCollision(ent.mesh.position, 0.14);

      ent.mesh.rotation.x += ent.rotVel.x * dt;
      ent.mesh.rotation.y += ent.rotVel.y * dt;
      ent.mesh.rotation.z += ent.rotVel.z * dt;

      if (ent.mesh.position.y <= 0.088) {
        ent.mesh.position.y = 0.088;
        if (!ent.bounced && ent.onBounce) {
          ent.bounced = true;
          ent.onBounce();
        }
        if (Math.abs(ent.vel.y) > 0.75) {
          ent.vel.y = -ent.vel.y * 0.34;
          ent.vel.x *= 0.62;
          ent.vel.z *= 0.62;
          ent.rotVel.multiplyScalar(0.55);
          ent.entry.x = ent.mesh.position.x;
          ent.entry.y = ent.mesh.position.y;
          ent.entry.z = ent.mesh.position.z;
        } else {
          ent.vel.set(0, 0, 0);
          ent.rotVel.set(0, 0, 0);
          ent.resting = true;
          ent.entry.x = ent.mesh.position.x;
          ent.entry.y = ent.mesh.position.y;
          ent.entry.z = ent.mesh.position.z;
          this.state.save();
        }
      } else {
        ent.entry.x = ent.mesh.position.x;
        ent.entry.y = ent.mesh.position.y;
        ent.entry.z = ent.mesh.position.z;
      }
    }
  }
}
