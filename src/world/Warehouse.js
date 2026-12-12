// Cozy stylized potato warehouse floating in deep space — polished, detailed, zero clipping
import * as THREE from 'three';
import {
  createBurlapTexture,
  createFloorTexture,
  createPosterTexture,
  createRugTexture,
  createStripeTexture,
  createWoodTexture,
} from '../textures.js';
import { mergeStaticGroup } from '../utils/PerfUtils.js';

export class Warehouse {
  constructor(scene) {
    this.group = new THREE.Group();
    this.colliders = []; // { minX, maxX, minZ, maxZ }

    this.materials = {
      floor: new THREE.MeshStandardMaterial({
        map: createFloorTexture(),
        roughness: 0.78,
        metalness: 0.15,
      }),
      wallPaint: new THREE.MeshStandardMaterial({
        color: 0x3b4454,
        roughness: 0.82,
        metalness: 0.12,
      }),
      wallWarmPanel: new THREE.MeshStandardMaterial({
        color: 0x524c48,
        roughness: 0.85,
        metalness: 0.08,
      }),
      steel: new THREE.MeshStandardMaterial({
        color: 0x2c3340,
        roughness: 0.46,
        metalness: 0.6,
      }),
      steelLight: new THREE.MeshStandardMaterial({
        color: 0x566475,
        roughness: 0.48,
        metalness: 0.52,
      }),
      brass: new THREE.MeshStandardMaterial({
        color: 0xd9a24c,
        roughness: 0.32,
        metalness: 0.7,
      }),
      copper: new THREE.MeshStandardMaterial({
        color: 0xc26c47,
        roughness: 0.38,
        metalness: 0.58,
      }),
      wood: new THREE.MeshStandardMaterial({
        map: createWoodTexture('#9e6d43', '#7a4f2d', 6),
        roughness: 0.76,
        metalness: 0.04,
      }),
      woodDark: new THREE.MeshStandardMaterial({
        map: createWoodTexture('#734d30', '#54351e', 5),
        roughness: 0.82,
        metalness: 0.04,
      }),
      burlap: new THREE.MeshStandardMaterial({
        map: createBurlapTexture(),
        roughness: 0.94,
        metalness: 0.0,
      }),
      burlapDouble: null, // shared below
      rope: new THREE.MeshStandardMaterial({ color: 0x865630, roughness: 0.92 }),
      crateSpud: new THREE.MeshStandardMaterial({ color: 0xb97f4a, roughness: 0.88 }),
      pot: new THREE.MeshStandardMaterial({ color: 0xc96f4a, roughness: 0.78 }),
      potRim: new THREE.MeshStandardMaterial({ color: 0xb55e3b, roughness: 0.78 }),
      soil: new THREE.MeshStandardMaterial({ color: 0x3b2a1e, roughness: 0.96 }),
      leaf: new THREE.MeshStandardMaterial({ color: 0x5ca167, roughness: 0.62 }),
      // Lightweight unlit transparent glass -> eliminates full-screen 5-light PBR overdraw on windows!
      glass: new THREE.MeshBasicMaterial({
        color: 0xaad8ff,
        transparent: true,
        opacity: 0.1,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
      stripe: new THREE.MeshStandardMaterial({
        map: createStripeTexture(),
        roughness: 0.65,
      }),
      warmBulb: new THREE.MeshBasicMaterial({
        color: 0xfff3d4,
      }),
      greenLed: new THREE.MeshBasicMaterial({
        color: 0x62f7c4,
      }),
    };
    this.materials.burlapDouble = this.materials.burlap.clone();
    this.materials.burlapDouble.side = THREE.DoubleSide;

    this.buildShell();
    this.buildSouthAirlockDoor();
    this.buildLighting();
    this.buildWarehouseProps();
    this.buildCustomDecorProps();
    this.buildExteriorSpaceHouse();

    // Batch static meshes by material -> cuts ~220 Warehouse draw calls down to ~18!
    const staticExclude = new Set([
      this.exteriorGroup,
      ...Object.values(this.customDecorGroups),
    ]);
    mergeStaticGroup(this.group, { exclude: staticExclude });

    // Batch each unlockable decor group internally so toggling visibility stays instant & cheap
    for (const [id, grp] of Object.entries(this.customDecorGroups)) {
      const decExclude = id === 'holo_globe' ? new Set([this.holoGlobePivot]) : new Set();
      mergeStaticGroup(grp, { exclude: decExclude });
    }

    // Batch static parts of exterior flying house (only visible during warp cinematic)
    const extExclude = new Set([
      this.roofDishPivot,
      this.underGyro,
      this.bowShieldMesh,
      ...this.solarWingPivots.map((w) => w.pivot),
      ...this.warpFlames,
    ]);
    mergeStaticGroup(this.exteriorGroup, { exclude: extExclude });

    scene.add(this.group);
  }

  applyTheme(themeDef) {
    if (!themeDef || !themeDef.colors) return;
    const c = themeDef.colors;
    this.materials.wallPaint.color.setHex(c.wallPaint);
    this.materials.wallWarmPanel.color.setHex(c.wallWarmPanel);
    this.materials.steel.color.setHex(c.steel);
    this.materials.steelLight.color.setHex(c.steelLight);
    this.materials.brass.color.setHex(c.brass);
    this.materials.wood.color.setHex(c.woodTint);
    this.materials.woodDark.color.setHex(c.woodTint);
    this.materials.floor.color.setHex(c.floorTint);
    this.materials.warmBulb.color.setHex(c.bulbColor);
    if (this.lampShadeMat) {
      this.lampShadeMat.color.setHex(c.lampShade);
    }
    if (this.ceilingPointLights) {
      for (const pt of this.ceilingPointLights) {
        pt.color.setHex(c.pointLight);
      }
    }
  }

  syncDecorVisibility(enabledMap = {}) {
    if (!this.customDecorGroups) return;
    for (const [id, grp] of Object.entries(this.customDecorGroups)) {
      grp.visible = !!enabledMap[id];
    }
  }

  update(dt) {
    if (this.holoGlobePivot && this.customDecorGroups?.holo_globe?.visible) {
      this.holoGlobePivot.rotation.y += dt * 0.95;
      this.holoGlobeRing.rotation.z += dt * 0.6;
    }
  }

  // 5 Carefully Proportioned, Zero-Clipping Unlockable 3D Interior Decorations!
  buildCustomDecorProps() {
    this.customDecorGroups = {};

    // 1. FAIRY LIGHTS — Warm cozy catenary string along North panoramic window header!
    const fairy = new THREE.Group();
    const bulbMatA = new THREE.MeshBasicMaterial({ color: 0xffe49e });
    const bulbMatB = new THREE.MeshBasicMaterial({ color: 0x8efae0 });
    const wireMat = new THREE.MeshBasicMaterial({ color: 0x262d38 });
    const bulbGeo = new THREE.SphereGeometry(0.036, 8, 6);
    const spans = [[-4.45, -2.68], [-2.52, 2.52], [2.68, 4.45]];
    let bulbIdx = 0;
    for (const [x0, x1] of spans) {
      const steps = x1 - x0 > 3 ? 12 : 6;
      const pts = [];
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const x = THREE.MathUtils.lerp(x0, x1, u);
        const sag = Math.sin(u * Math.PI) * (x1 - x0 > 3 ? 0.24 : 0.14);
        const y = 3.71 - sag;
        pts.push(new THREE.Vector3(x, y, -4.34));
        if (i > 0 && i < steps) {
          const b = new THREE.Mesh(bulbGeo, bulbIdx % 4 === 0 ? bulbMatB : bulbMatA);
          b.position.set(x, y - 0.035, -4.34);
          fairy.add(b);
          bulbIdx++;
        }
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      fairy.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 18, 0.008, 6, false), wireMat));
    }
    fairy.visible = false;
    this.group.add(fairy);
    this.customDecorGroups.fairy_lights = fairy;

    // 2. WINDOW PLANTS — 3 varied cozy potted space plants cleanly spaced on North window sill!
    const plants = new THREE.Group();
    const plantSpots = [
      { x: -2.05, sc: 0.94, rot: 0.4 },
      { x: 1.85, sc: 0.86, rot: -0.6 },
      { x: 4.18, sc: 0.92, rot: 1.1 },
    ];
    for (const sp of plantSpots) {
      const p = this.createCozyPlant();
      p.position.set(sp.x, 0.965, -4.33);
      p.scale.setScalar(sp.sc);
      p.rotation.y = sp.rot;
      plants.add(p);
    }
    plants.visible = false;
    this.group.add(plants);
    this.customDecorGroups.window_plants = plants;

    // 3. SPACE POSTERS — 2 crisp illustrated retro galactic posters on West & East walls!
    const posters = new THREE.Group();
    const makeCustomPoster = (title, sub, bgTop, bgBot, accent, circleCol) => {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 340;
      const ctx = c.getContext('2d');
      const g = ctx.createLinearGradient(0, 0, 0, 340);
      g.addColorStop(0, bgTop);
      g.addColorStop(1, bgBot);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 256, 340);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 8;
      ctx.strokeRect(10, 10, 236, 320);

      // Stylized ringed planet art
      ctx.fillStyle = circleCol;
      ctx.beginPath();
      ctx.arc(128, 165, 56, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.ellipse(128, 168, 92, 22, -0.22, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#fff8e8';
      ctx.font = '700 24px Fredoka, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(title, 128, 56);
      ctx.fillStyle = accent;
      ctx.font = '700 16px Nunito, sans-serif';
      ctx.fillText(sub, 128, 294);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    };

    const pWest = new THREE.Mesh(
      new THREE.PlaneGeometry(1.05, 1.4),
      new THREE.MeshStandardMaterial({
        map: makeCustomPoster('SATURN RINGS', 'ORBITAL TOUR • 3026', '#16243d', '#2b1b42', '#f7c966', '#e89c5e'),
        roughness: 0.65,
      })
    );
    pWest.position.set(-5.35, 2.38, 2.65);
    pWest.rotation.y = Math.PI / 2;
    posters.add(pWest);

    const pEast = new THREE.Mesh(
      new THREE.PlaneGeometry(1.05, 1.4),
      new THREE.MeshStandardMaterial({
        map: makeCustomPoster('COSMIC SPUD', 'PELATE CON CALMA', '#103038', '#1b2442', '#6be5ce', '#5ec8f2'),
        roughness: 0.65,
      })
    );
    pEast.position.set(5.35, 2.38, 2.65);
    pEast.rotation.y = -Math.PI / 2;
    posters.add(pEast);

    posters.visible = false;
    this.group.add(posters);
    this.customDecorGroups.space_posters = posters;

    // 4. NEON SIGN — Glowing "ORBITAL SPUD BAR" plaque cleanly above South Airlock Door!
    const neon = new THREE.Group();
    const nc = document.createElement('canvas');
    nc.width = 512;
    nc.height = 128;
    const nctx = nc.getContext('2d');
    nctx.fillStyle = '#121826';
    nctx.fillRect(0, 0, 512, 128);
    nctx.strokeStyle = '#6be5ce';
    nctx.lineWidth = 8;
    nctx.strokeRect(8, 8, 496, 112);
    nctx.shadowColor = '#ff8c66';
    nctx.shadowBlur = 18;
    nctx.fillStyle = '#ffd573';
    nctx.font = '700 44px Fredoka, sans-serif';
    nctx.textAlign = 'center';
    nctx.textBaseline = 'middle';
    nctx.fillText('✦ ORBITAL SPUD BAR ✦', 256, 66);
    const neonTex = new THREE.CanvasTexture(nc);
    neonTex.colorSpace = THREE.SRGBColorSpace;

    const neonFrame = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.42, 0.05), this.materials.steel);
    neonFrame.position.set(-0.2, 3.66, 4.33);
    neon.add(neonFrame);
    const neonFace = new THREE.Mesh(
      new THREE.PlaneGeometry(1.58, 0.36),
      new THREE.MeshBasicMaterial({ map: neonTex })
    );
    neonFace.position.set(-0.2, 3.66, 4.3);
    neonFace.rotation.y = Math.PI;
    neon.add(neonFace);
    neon.visible = false;
    this.group.add(neon);
    this.customDecorGroups.neon_sign = neon;

    // 5. HOLO GLOBE — Rotating golden-cyan holographic ringed planet projector on left panoramic sill!
    const holo = new THREE.Group();
    holo.position.set(-3.95, 0.965, -4.33);
    const holoBase = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.06, 16), this.materials.brass);
    holoBase.position.y = 0.03;
    holo.add(holoBase);
    const holoBeam = new THREE.Mesh(
      new THREE.ConeGeometry(0.16, 0.28, 14, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0x6bf5ff,
        transparent: true,
        opacity: 0.24,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    holoBeam.position.y = 0.2;
    holoBeam.rotation.x = Math.PI;
    holo.add(holoBeam);

    this.holoGlobePivot = new THREE.Group();
    this.holoGlobePivot.position.y = 0.34;
    const holoPlanet = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 16, 12),
      new THREE.MeshBasicMaterial({
        color: 0x7ef7ff,
        wireframe: true,
        transparent: true,
        opacity: 0.82,
      })
    );
    this.holoGlobePivot.add(holoPlanet);
    this.holoGlobeRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.19, 0.012, 8, 28),
      new THREE.MeshBasicMaterial({
        color: 0xffd56b,
        transparent: true,
        opacity: 0.9,
      })
    );
    this.holoGlobeRing.rotation.set(1.2, 0.3, 0);
    this.holoGlobePivot.add(this.holoGlobeRing);
    holo.add(this.holoGlobePivot);

    holo.visible = false;
    this.group.add(holo);
    this.customDecorGroups.holo_globe = holo;
  }

  setSectorLighting(sector) {
    if (!sector) return;
    if (this.hemiLight) {
      this.hemiLight.color.setHex(sector.ambientSky || 0xb8c8ff);
      this.hemiLight.groundColor.setHex(sector.ambientGround || 0x6b4b38);
    }
    if (this.spaceLight) {
      this.spaceLight.color.setHex(sector.dirColor || 0xc2a8ff);
    }
  }

  // Ultra-Detailed Cozy-Sci-Fi Flying Space Cottage Exterior (visible ONLY during Warp Cinematic -> 0 indoor GPU cost!)
  buildExteriorSpaceHouse() {
    const ext = new THREE.Group();
    ext.visible = false;
    this.exteriorGroup = ext;
    this.warpFlames = [];
    this.solarWingPivots = [];

    // Procedural terracotta space-shingle roof texture
    const rc = document.createElement('canvas');
    rc.width = 256;
    rc.height = 256;
    const rctx = rc.getContext('2d');
    rctx.fillStyle = '#a64d3a';
    rctx.fillRect(0, 0, 256, 256);
    for (let row = 0; row < 8; row++) {
      const y = row * 32;
      rctx.fillStyle = row % 2 === 0 ? '#b85a44' : '#964231';
      rctx.fillRect(0, y, 256, 29);
      rctx.fillStyle = 'rgba(28, 12, 10, 0.38)';
      rctx.fillRect(0, y + 29, 256, 3);
      for (let col = 0; col < 8; col++) {
        const x = col * 32 + (row % 2) * 16;
        rctx.fillRect(x, y, 2, 32);
      }
    }
    const roofTex = new THREE.CanvasTexture(rc);
    roofTex.wrapS = THREE.RepeatWrapping;
    roofTex.wrapT = THREE.RepeatWrapping;
    roofTex.repeat.set(3, 3);
    roofTex.colorSpace = THREE.SRGBColorSpace;

    // Procedural photovoltaic solar panel cell-grid texture
    const sc = document.createElement('canvas');
    sc.width = 256;
    sc.height = 128;
    const sctx = sc.getContext('2d');
    sctx.fillStyle = '#122f59';
    sctx.fillRect(0, 0, 256, 128);
    sctx.strokeStyle = '#48a6e8';
    sctx.lineWidth = 2;
    for (let x = 0; x <= 256; x += 32) {
      sctx.beginPath();
      sctx.moveTo(x, 0);
      sctx.lineTo(x, 128);
      sctx.stroke();
    }
    for (let y = 0; y <= 128; y += 32) {
      sctx.beginPath();
      sctx.moveTo(0, y);
      sctx.lineTo(256, y);
      sctx.stroke();
    }
    sctx.fillStyle = 'rgba(130, 225, 255, 0.14)';
    sctx.fillRect(4, 4, 248, 52);
    const solarTex = new THREE.CanvasTexture(sc);
    solarTex.colorSpace = THREE.SRGBColorSpace;

    const hullMat = new THREE.MeshStandardMaterial({
      color: 0x39475c,
      roughness: 0.38,
      metalness: 0.62,
    });
    const hullTrimMat = new THREE.MeshStandardMaterial({
      color: 0x5c6d85,
      roughness: 0.34,
      metalness: 0.72,
    });
    const roofMat = new THREE.MeshStandardMaterial({
      map: roofTex,
      roughness: 0.56,
      metalness: 0.18,
    });
    const solarMat = new THREE.MeshStandardMaterial({
      map: solarTex,
      roughness: 0.2,
      metalness: 0.65,
      emissive: 0x0f2d59,
      emissiveIntensity: 0.65,
    });
    const cyanGlowMat = new THREE.MeshBasicMaterial({
      color: 0x6df6ff,
      transparent: true,
      opacity: 0.94,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const violetGlowMat = new THREE.MeshBasicMaterial({
      color: 0xc27cff,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const coreFlameMat = new THREE.MeshBasicMaterial({
      color: 0xfff8dc,
      transparent: true,
      opacity: 0.98,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const lanternMat = new THREE.MeshBasicMaterial({ color: 0xffe49c });

    // 1. Cozy Pitched Shingled Space-Cottage Roof + Brass Gable Framing
    const roofLeft = new THREE.Mesh(new THREE.BoxGeometry(6.55, 0.24, 9.8), roofMat);
    roofLeft.position.set(-3.0, 5.26, 0);
    roofLeft.rotation.z = 0.28;
    ext.add(roofLeft);

    const roofRight = new THREE.Mesh(new THREE.BoxGeometry(6.55, 0.24, 9.8), roofMat);
    roofRight.position.set(3.0, 5.26, 0);
    roofRight.rotation.z = -0.28;
    ext.add(roofRight);

    const ridgeBeam = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.38, 10.0), this.materials.brass);
    ridgeBeam.position.set(0, 6.16, 0);
    ext.add(ridgeBeam);

    // Glowing brass ridge beacon strip along top crest
    const ridgeGlow = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 9.4), this.materials.warmBulb);
    ridgeGlow.position.set(0, 6.36, 0);
    ext.add(ridgeGlow);

    // Front & back gable ends with glowing circular attic porthole window!
    const gableGeo = new THREE.ConeGeometry(5.65, 1.82, 4);
    gableGeo.rotateY(Math.PI / 4);
    gableGeo.scale(1.0, 1.0, 0.08);
    for (const gz of [-4.58, 4.58]) {
      const gbl = new THREE.Mesh(gableGeo, hullMat);
      gbl.position.set(0, 5.22, gz);
      ext.add(gbl);

      const portRim = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.08, 10, 24), this.materials.brass);
      portRim.position.set(0, 5.15, gz + (gz < 0 ? -0.14 : 0.14));
      ext.add(portRim);

      const portGlass = new THREE.Mesh(new THREE.CircleGeometry(0.56, 20), lanternMat);
      portGlass.position.set(0, 5.15, gz + (gz < 0 ? -0.15 : 0.15));
      if (gz < 0) portGlass.rotation.y = Math.PI;
      ext.add(portGlass);
    }

    // 2. Roof Observatory Skylight Dome + Copper Chimney + Spinning Radar Dish!
    const cupolaBase = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.32, 0.45, 18), this.materials.brass);
    cupolaBase.position.set(0, 6.22, -1.2);
    ext.add(cupolaBase);
    const cupolaDome = new THREE.Mesh(
      new THREE.SphereGeometry(1.12, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.52),
      new THREE.MeshStandardMaterial({
        color: 0xffe49e,
        emissive: 0xffa842,
        emissiveIntensity: 0.75,
        roughness: 0.18,
      })
    );
    cupolaDome.position.set(0, 6.38, -1.2);
    ext.add(cupolaDome);

    // Copper thermal chimney with glowing heat-sink rings
    const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.4, 1.65, 14), this.materials.copper);
    chimney.position.set(-2.65, 6.2, -2.0);
    ext.add(chimney);
    for (let i = 0; i < 3; i++) {
      const fin = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.055, 8, 16), this.materials.brass);
      fin.rotation.x = Math.PI / 2;
      fin.position.set(-2.65, 6.45 + i * 0.24, -2.0);
      ext.add(fin);
    }
    const chimneyGlow = new THREE.Mesh(new THREE.CircleGeometry(0.28, 14), cyanGlowMat);
    chimneyGlow.rotation.x = -Math.PI / 2;
    chimneyGlow.position.set(-2.65, 7.03, -2.0);
    ext.add(chimneyGlow);

    // Spinning Deep-Space Comms Dish on right-rear roof!
    this.roofDishPivot = new THREE.Group();
    this.roofDishPivot.position.set(2.4, 6.05, 1.8);
    const dishMast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 0.9, 10), hullTrimMat);
    dishMast.position.y = 0.45;
    this.roofDishPivot.add(dishMast);
    const dishBowl = new THREE.Mesh(
      new THREE.SphereGeometry(0.95, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.42),
      new THREE.MeshStandardMaterial({ color: 0xe6eef6, roughness: 0.3, metalness: 0.5, side: THREE.DoubleSide })
    );
    dishBowl.position.set(0, 1.05, 0);
    dishBowl.rotation.x = -0.9;
    this.roofDishPivot.add(dishBowl);
    const dishTip = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), cyanGlowMat);
    dishTip.position.set(0, 1.48, -0.52);
    this.roofDishPivot.add(dishTip);
    ext.add(this.roofDishPivot);

    // 3. Cozy Front Panoramic Orbital Porch / Balcony with Brass Railings & Warm Lanterns (Z = -5.15)
    const porchDeck = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.22, 1.15), this.materials.woodDark);
    porchDeck.position.set(0, 0.02, -5.12);
    ext.add(porchDeck);
    const porchRail = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.08, 0.08), this.materials.brass);
    porchRail.position.set(0, 0.92, -5.62);
    ext.add(porchRail);
    for (let px = -4.5; px <= 4.5; px += 1.5) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.92, 8), this.materials.brass);
      post.position.set(px, 0.46, -5.62);
      ext.add(post);
    }
    for (const lx of [-4.5, 4.5]) {
      const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 10), lanternMat);
      lantern.position.set(lx, 1.12, -5.62);
      ext.add(lantern);
    }

    // 4. Armored Hull Ribs, Exterior Window Glow Trim & Under-Hull Anti-Grav Gyro Reactor
    for (const sy of [0.06, 4.36]) {
      const railN = new THREE.Mesh(new THREE.BoxGeometry(11.45, 0.22, 0.28), this.materials.brass);
      railN.position.set(0, sy, -4.68);
      ext.add(railN);
      const railS = new THREE.Mesh(new THREE.BoxGeometry(11.45, 0.22, 0.28), this.materials.brass);
      railS.position.set(0, sy, 4.68);
      ext.add(railS);
    }
    for (const sx of [-5.64, 5.64]) {
      for (const sz of [-3.6, 0, 3.6]) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.28, 4.4, 0.34), hullTrimMat);
        rib.position.set(sx, 2.2, sz);
        ext.add(rib);
      }
    }

    const underHull = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.65, 8.8), hullMat);
    underHull.position.set(0, -0.58, 0);
    ext.add(underHull);

    // Spinning Anti-Grav Ring Core underneath keel!
    this.underGyro = new THREE.Mesh(new THREE.TorusGeometry(2.5, 0.16, 10, 32), cyanGlowMat);
    this.underGyro.rotation.x = Math.PI / 2;
    this.underGyro.position.set(0, -1.02, 0);
    ext.add(this.underGyro);

    // Twin copper plasma fuel tanks & heavy landing skids underneath
    for (const sx of [-4.15, 4.15]) {
      const skid = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.34, 9.6), this.materials.steel);
      skid.position.set(sx, -1.12, 0);
      ext.add(skid);

      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 5.4, 14), this.materials.copper);
      tank.rotation.x = Math.PI / 2;
      tank.position.set(sx * 0.72, -0.95, 0.4);
      ext.add(tank);

      const tankGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.24, 14), cyanGlowMat);
      tankGlow.rotation.x = Math.PI / 2;
      tankGlow.position.set(sx * 0.72, -0.95, 0.4);
      ext.add(tankGlow);
    }

    // 5. Articulated Dual Solar-Sail Wing Arrays (Fold back into Warp Flight Mode!)
    for (const sx of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(sx * 5.6, 2.85, 0.5);

      const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.75, 14), this.materials.brass);
      pivot.add(hinge);

      const strutA = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 5.6, 10), hullTrimMat);
      strutA.rotation.z = Math.PI / 2;
      strutA.position.set(sx * 2.8, 0, -0.55);
      pivot.add(strutA);

      const strutB = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 5.6, 10), hullTrimMat);
      strutB.rotation.z = Math.PI / 2;
      strutB.position.set(sx * 2.8, 0, 0.55);
      pivot.add(strutB);

      // Dual-tier high-detail solar wing panels
      const wingMain = new THREE.Mesh(new THREE.BoxGeometry(5.1, 0.09, 2.6), solarMat);
      wingMain.position.set(sx * 3.15, 0, 0);
      wingMain.rotation.x = 0.22;
      pivot.add(wingMain);

      const wingEdge = new THREE.Mesh(new THREE.BoxGeometry(5.22, 0.13, 0.14), this.materials.brass);
      wingEdge.position.set(sx * 3.15, 0.28, -1.28);
      pivot.add(wingEdge);

      // Glowing wingtip warp stabilizer crystal beacon
      const tipBeacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), cyanGlowMat);
      tipBeacon.position.set(sx * 5.85, 0, 0);
      pivot.add(tipBeacon);

      ext.add(pivot);
      this.solarWingPivots.push({ pivot, side: sx });
    }

    // 6. MASSIVE QUAD-CLUSTER REAR WARP ENGINES (2 Colossal Side Nacelles + 2 Central Overdrives)
    const thrusterSpecs = [
      { x: -4.4, y: 2.3, z: 4.4, r: 1.08, len: 3.4, flameScale: 1.25, isNacelle: true },
      { x: 4.4, y: 2.3, z: 4.4, r: 1.08, len: 3.4, flameScale: 1.25, isNacelle: true },
      { x: -1.45, y: 0.45, z: 5.05, r: 0.84, len: 2.0, flameScale: 1.0, isNacelle: false },
      { x: 1.45, y: 0.45, z: 5.05, r: 0.84, len: 2.0, flameScale: 1.0, isNacelle: false },
    ];
    for (const sp of thrusterSpecs) {
      const pod = new THREE.Group();
      pod.position.set(sp.x, sp.y, sp.z);

      const housing = new THREE.Mesh(new THREE.CylinderGeometry(sp.r * 0.92, sp.r, sp.len, 20), hullMat);
      housing.rotation.x = Math.PI / 2;
      pod.add(housing);

      // Glowing warp field plasma coils wrapping along each nacelle!
      if (sp.isNacelle) {
        const intakeRing = new THREE.Mesh(new THREE.TorusGeometry(sp.r * 0.85, 0.1, 10, 22), cyanGlowMat);
        intakeRing.position.z = -sp.len * 0.5;
        pod.add(intakeRing);
        for (let c = -1; c <= 1; c++) {
          const coil = new THREE.Mesh(new THREE.TorusGeometry(sp.r * 1.01, 0.065, 8, 22), cyanGlowMat);
          coil.position.z = c * 0.72;
          pod.add(coil);
        }
      }

      const brassCollar = new THREE.Mesh(new THREE.CylinderGeometry(sp.r * 1.05, sp.r * 1.05, 0.24, 20), this.materials.brass);
      brassCollar.rotation.x = Math.PI / 2;
      brassCollar.position.z = sp.len * 0.5 - 0.15;
      pod.add(brassCollar);

      const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(sp.r * 0.74, sp.r * 1.02, 0.72, 20), this.materials.steel);
      nozzle.rotation.x = Math.PI / 2;
      nozzle.position.z = sp.len * 0.5 + 0.34;
      pod.add(nozzle);

      const glowRing = new THREE.Mesh(new THREE.TorusGeometry(sp.r * 0.92, 0.1, 10, 24), cyanGlowMat);
      glowRing.position.z = sp.len * 0.5 + 0.68;
      pod.add(glowRing);

      // 3-Layer Blazing Mach-Diamond Plasma Exhaust Plume!
      const flamePivot = new THREE.Group();
      flamePivot.position.z = sp.len * 0.5 + 0.65;

      const violetHalo = new THREE.Mesh(
        new THREE.ConeGeometry(sp.r * 1.08, 6.4 * sp.flameScale, 16, 1, true),
        violetGlowMat
      );
      violetHalo.rotation.x = Math.PI / 2;
      violetHalo.position.z = 3.2 * sp.flameScale;
      flamePivot.add(violetHalo);

      const outerFlame = new THREE.Mesh(
        new THREE.ConeGeometry(sp.r * 0.8, 5.2 * sp.flameScale, 16, 1, true),
        cyanGlowMat
      );
      outerFlame.rotation.x = Math.PI / 2;
      outerFlame.position.z = 2.6 * sp.flameScale;
      flamePivot.add(outerFlame);

      const innerFlame = new THREE.Mesh(
        new THREE.ConeGeometry(sp.r * 0.44, 3.1 * sp.flameScale, 14, 1, true),
        coreFlameMat
      );
      innerFlame.rotation.x = Math.PI / 2;
      innerFlame.position.z = 1.55 * sp.flameScale;
      flamePivot.add(innerFlame);

      // Glowing Mach shock-diamond rings pulsing down the jet stream!
      for (let d = 1; d <= 3; d++) {
        const diamond = new THREE.Mesh(
          new THREE.TorusGeometry(sp.r * (0.62 - d * 0.13), 0.065, 8, 16),
          coreFlameMat
        );
        diamond.position.z = d * 1.15 * sp.flameScale;
        flamePivot.add(diamond);
      }

      pod.add(flamePivot);
      ext.add(pod);
      this.warpFlames.push(flamePivot);
    }

    // 7. Protective Translucent Hex-Fresnel Warp Bow Shield wrapping the front of the house!
    this.bowShieldUniforms = {
      uTime: { value: 0 },
      uStrength: { value: 0 },
    };
    const shieldMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: this.bowShieldUniforms,
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vView;
        varying vec3 vLocal;
        void main() {
          vLocal = position;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vNormal = normalize(normalMatrix * normal);
          vView = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uStrength;
        varying vec3 vNormal;
        varying vec3 vView;
        varying vec3 vLocal;
        void main() {
          float fres = pow(1.0 - abs(dot(vNormal, vView)), 2.1);
          float ripple = sin(vLocal.z * 2.2 + uTime * 16.0) * 0.5 + 0.5;
          float hexGrid = sin(vLocal.x * 3.8 + vLocal.y * 2.2) * sin(vLocal.y * 4.2 - vLocal.z * 2.4);
          float lines = smoothstep(0.65, 0.95, abs(hexGrid));
          vec3 col = mix(vec3(0.32, 0.94, 1.0), vec3(1.0, 0.85, 0.45), ripple * 0.45 + lines * 0.45);
          float bowMask = smoothstep(2.5, -6.5, vLocal.z);
          float alpha = (fres * 0.85 + lines * 0.25 + ripple * 0.14) * bowMask * uStrength * 0.72;
          gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.85));
        }
      `,
    });
    const shieldGeo = new THREE.SphereGeometry(8.6, 32, 22);
    shieldGeo.scale(1.18, 0.72, 1.12);
    this.bowShieldMesh = new THREE.Mesh(shieldGeo, shieldMat);
    this.bowShieldMesh.position.set(0, 2.35, -1.2);
    this.bowShieldMesh.visible = false;
    ext.add(this.bowShieldMesh);

    // Warm exterior nav beacons on roof corners
    for (const sx of [-5.3, 5.3]) {
      for (const sz of [-4.5, 4.5]) {
        const nav = new THREE.Mesh(
          new THREE.SphereGeometry(0.2, 10, 8),
          sx < 0 ? this.materials.warmBulb : this.materials.greenLed
        );
        nav.position.set(sx, 4.58, sz);
        ext.add(nav);
      }
    }

    this.group.add(ext);
  }

  setExteriorWarpMode(active, thrustPower = 1.0, wingSweep = 0.0, shieldStrength = 0.0, time = 0) {
    if (!this.exteriorGroup) return;
    this.exteriorGroup.visible = !!active;
    if (!active) return;

    for (const f of this.warpFlames) {
      const flicker = 0.92 + Math.sin(time * 48 + f.id) * 0.08 + Math.random() * 0.14;
      f.scale.set(
        0.65 + thrustPower * 0.48,
        0.65 + thrustPower * 0.48,
        Math.max(0.06, thrustPower * 2.55 * flicker)
      );
    }
    // Sweep solar wings smoothly back into aerodynamic hyperspace flight stance!
    for (const w of this.solarWingPivots) {
      w.pivot.rotation.y = w.side * wingSweep * 0.58;
      w.pivot.rotation.z = -w.side * wingSweep * 0.12;
    }
    if (this.roofDishPivot) this.roofDishPivot.rotation.y = time * 1.4;
    if (this.underGyro) this.underGyro.rotation.z = time * (2.0 + thrustPower * 4.5);

    if (this.bowShieldMesh && this.bowShieldUniforms) {
      this.bowShieldUniforms.uTime.value = time;
      this.bowShieldUniforms.uStrength.value = shieldStrength;
      this.bowShieldMesh.visible = shieldStrength > 0.02;
    }
  }

  buildShell() {
    const W = 11.0; // X: -5.5 .. +5.5
    const D = 9.0;  // Z: -4.5 .. +4.5
    const H = 4.3;

    // Floor
    const floor = new THREE.Mesh(new THREE.BoxGeometry(W, 0.25, D), this.materials.floor);
    floor.position.set(0, -0.125, 0);
    floor.receiveShadow = true;
    this.group.add(floor);

    // Safety stripe threshold at South airlock door
    const doorStripe = new THREE.Mesh(new THREE.PlaneGeometry(2.05, 0.22), this.materials.stripe);
    doorStripe.rotation.x = -Math.PI / 2;
    doorStripe.position.set(-0.2, 0.004, 4.02);
    this.group.add(doorStripe);

    // Cozy braided rug right in front of the Peeling Station
    const rugTex = createRugTexture();
    const rug = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 1.5),
      new THREE.MeshStandardMaterial({ map: rugTex, roughness: 0.95 })
    );
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(0, 0.007, -1.55);
    rug.receiveShadow = true;
    this.group.add(rug);

    // Ceiling + wooden rafters + overhead industrial copper pipes
    const ceiling = new THREE.Mesh(new THREE.BoxGeometry(W, 0.25, D), this.materials.steel);
    ceiling.position.set(0, H + 0.125, 0);
    this.group.add(ceiling);

    for (let z = -3.6; z <= 3.6; z += 2.4) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(W - 0.3, 0.2, 0.22), this.materials.woodDark);
      beam.position.set(0, H - 0.1, z);
      this.group.add(beam);
    }

    // Overhead copper utility pipes along sides
    for (const sx of [-4.75, 4.75]) {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, D - 0.5, 12), this.materials.copper);
      pipe.rotation.x = Math.PI / 2;
      pipe.position.set(sx, H - 0.28, 0);
      this.group.add(pipe);
    }

    // === NORTH WALL (Z = -4.5): HUGE PANORAMIC SPACE WINDOW (Zero overlapping segments!) ===
    // Lower knee wall between piers (X: -4.6 .. +4.6, Y: 0 .. 0.90)
    this.addWallSegment(0, 0.45, -4.5, 9.2, 0.9, 0.26, this.materials.wallPaint);
    // Upper header between piers (X: -4.6 .. +4.6, Y: 3.74 .. 4.30)
    this.addWallSegment(0, 4.02, -4.5, 9.2, 0.56, 0.26, this.materials.wallPaint);
    // Left and right full-height piers (X: -5.5..-4.6 and +4.6..+5.5)
    this.addWallSegment(-5.05, H / 2, -4.5, 0.9, H, 0.3, this.materials.steel);
    this.addWallSegment(5.05, H / 2, -4.5, 0.9, H, 0.3, this.materials.steel);
    // Window mullions cleanly spanning Y: 0.90 .. 3.74 (height 2.84, cy 2.32)
    this.addWallSegment(-2.6, 2.32, -4.48, 0.14, 2.84, 0.22, this.materials.steel);
    this.addWallSegment(2.6, 2.32, -4.48, 0.14, 2.84, 0.22, this.materials.steel);

    // Wooden cozy window sill
    const sill = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.09, 0.38), this.materials.wood);
    sill.position.set(0, 0.92, -4.36);
    this.group.add(sill);

    const northGlass = new THREE.Mesh(new THREE.PlaneGeometry(9.18, 2.82), this.materials.glass);
    northGlass.position.set(0, 2.32, -4.5);
    this.group.add(northGlass);

    // === WEST WALL (X = -5.5): Panoramic side window (Exact non-overlapping math!) ===
    // Lower wall Y: 0 .. 1.10, Z: -4.36 .. +4.36 (len 8.72)
    this.addWallSegment(-5.5, 0.55, 0, 0.26, 1.1, 8.72, this.materials.wallPaint);
    // Upper wall Y: 3.60 .. 4.30, Z: -4.36 .. +4.36 (len 8.72)
    this.addWallSegment(-5.5, 3.95, 0, 0.26, 0.7, 8.72, this.materials.wallPaint);
    // Middle brown panels strictly between Y=1.10..3.60 (h=2.50, cy=2.35) & outside window Z=-2.50..+1.30!
    this.addWallSegment(-5.5, 2.35, 2.83, 0.26, 2.5, 3.06, this.materials.wallWarmPanel);
    this.addWallSegment(-5.5, 2.35, -3.43, 0.26, 2.5, 1.86, this.materials.wallWarmPanel);
    // Clean steel window frame trim around West window
    this.addWallSegment(-5.46, 2.35, -0.6, 0.12, 2.5, 0.12, this.materials.steel);
    this.addWallSegment(-5.44, 2.35, 1.3, 0.08, 2.5, 0.08, this.materials.steel);
    this.addWallSegment(-5.44, 2.35, -2.5, 0.08, 2.5, 0.08, this.materials.steel);
    this.addWallSegment(-5.44, 1.11, -0.6, 0.1, 0.06, 3.88, this.materials.steel);
    this.addWallSegment(-5.44, 3.59, -0.6, 0.1, 0.06, 3.88, this.materials.steel);
    const westGlass = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 2.5), this.materials.glass);
    westGlass.rotation.y = Math.PI / 2;
    westGlass.position.set(-5.5, 2.35, -0.6);
    this.group.add(westGlass);

    // === EAST WALL (X = +5.5): Side window (Exact non-overlapping math!) ===
    this.addWallSegment(5.5, 0.55, 0, 0.26, 1.1, 8.72, this.materials.wallPaint);
    this.addWallSegment(5.5, 3.95, 0, 0.26, 0.7, 8.72, this.materials.wallPaint);
    this.addWallSegment(5.5, 2.35, 2.83, 0.26, 2.5, 3.06, this.materials.wallWarmPanel);
    this.addWallSegment(5.5, 2.35, -3.43, 0.26, 2.5, 1.86, this.materials.wallWarmPanel);
    this.addWallSegment(5.46, 2.35, -0.6, 0.12, 2.5, 0.12, this.materials.steel);
    this.addWallSegment(5.44, 2.35, 1.3, 0.08, 2.5, 0.08, this.materials.steel);
    this.addWallSegment(5.44, 2.35, -2.5, 0.08, 2.5, 0.08, this.materials.steel);
    this.addWallSegment(5.44, 1.11, -0.6, 0.1, 0.06, 3.88, this.materials.steel);
    this.addWallSegment(5.44, 3.59, -0.6, 0.1, 0.06, 3.88, this.materials.steel);
    const eastGlass = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 2.5), this.materials.glass);
    eastGlass.rotation.y = -Math.PI / 2;
    eastGlass.position.set(5.5, 2.35, -0.6);
    this.group.add(eastGlass);

    // === SOUTH WALL (Z = +4.5): CUT OUT CLEANLY AROUND AIRLOCK DOOR (X: -1.15 .. +0.75, Y: 0 .. 2.95) ===
    // Left section (-5.5 .. -1.15 -> width 4.35, center -3.325)
    this.addWallSegment(-3.325, H / 2, 4.5, 4.35, H, 0.28, this.materials.wallWarmPanel);
    // Right section (+0.75 .. +5.5 -> width 4.75, center +3.125)
    this.addWallSegment(3.125, H / 2, 4.5, 4.75, H, 0.28, this.materials.wallWarmPanel);
    // Header above door (X: -1.15 .. +0.75 -> width 1.9, Y: 2.95 .. 4.3 -> height 1.35, center 3.625)
    this.addWallSegment(-0.2, 3.625, 4.5, 1.9, 1.35, 0.28, this.materials.wallWarmPanel);

    // Corner structural steel columns
    const corners = [
      [-5.25, -4.25],
      [5.25, -4.25],
      [-5.25, 4.25],
      [5.25, 4.25],
    ];
    for (const [cx, cz] of corners) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.38, H, 0.38), this.materials.steel);
      col.position.set(cx, H / 2, cz);
      col.castShadow = true;
      col.receiveShadow = true;
      this.group.add(col);
    }

    // Vintage "ORBITAL SPUD" poster on south-east wall
    const posterTex = createPosterTexture();
    const poster = new THREE.Mesh(
      new THREE.PlaneGeometry(1.05, 1.4),
      new THREE.MeshStandardMaterial({ map: posterTex, roughness: 0.7 })
    );
    poster.position.set(1.92, 2.25, 4.35);
    poster.rotation.y = Math.PI;
    this.group.add(poster);
  }

  // Detailed Sci-Fi Warehouse Airlock Door with REAL TRANSPARENT SPACE WINDOW!
  buildSouthAirlockDoor() {
    const doorGroup = new THREE.Group();
    doorGroup.position.set(-0.2, 0, 4.46);

    // Heavy outer steel jambs & lintel framing the real cutout (inner opening 1.90m x 2.95m)
    const leftJamb = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.98, 0.36), this.materials.steel);
    leftJamb.position.set(-0.95, 1.49, 0);
    doorGroup.add(leftJamb);

    const rightJamb = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.98, 0.36), this.materials.steel);
    rightJamb.position.set(0.95, 1.49, 0);
    doorGroup.add(rightJamb);

    const topLintel = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.18, 0.38), this.materials.steel);
    topLintel.position.set(0, 2.98, 0);
    doorGroup.add(topLintel);

    const threshold = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.06, 0.36), this.materials.steel);
    threshold.position.set(0, 0.03, 0);
    doorGroup.add(threshold);

    // === DOOR LEAF BUILT FROM 4 SOLID SECTIONS AROUND A REAL HOLLOW WINDOW OPENING ===
    // Inner leaf bounds: X: -0.87 .. +0.87 (width 1.74), Y: 0.06 .. 2.89 (height 2.83)
    // Transparent window cutout: X: -0.44 .. +0.44 (width 0.88), Y: 1.56 .. 2.42 (height 0.86)
    const leafThick = 0.14;

    // Lower solid door panel (Y: 0.06 .. 1.56 -> h=1.50, cy=0.81)
    const lowerPanel = new THREE.Mesh(new THREE.BoxGeometry(1.74, 1.5, leafThick), this.materials.steelLight);
    lowerPanel.position.set(0, 0.81, 0);
    lowerPanel.receiveShadow = true;
    doorGroup.add(lowerPanel);

    // Upper solid door panel (Y: 2.42 .. 2.89 -> h=0.47, cy=2.655)
    const upperPanel = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.47, leafThick), this.materials.steelLight);
    upperPanel.position.set(0, 2.655, 0);
    doorGroup.add(upperPanel);

    // Left pillar next to window (X: -0.87 .. -0.44 -> w=0.43, cx=-0.655, Y: 1.56..2.42)
    const leftStile = new THREE.Mesh(new THREE.BoxGeometry(0.43, 0.86, leafThick), this.materials.steelLight);
    leftStile.position.set(-0.655, 1.99, 0);
    doorGroup.add(leftStile);

    // Right pillar next to window (X: +0.44 .. +0.87 -> w=0.43, cx=+0.655)
    const rightStile = new THREE.Mesh(new THREE.BoxGeometry(0.43, 0.86, leafThick), this.materials.steelLight);
    rightStile.position.set(0.655, 1.99, 0);
    doorGroup.add(rightStile);

    // Recessed decorative lower bulkhead reinforcement ribs
    const kickPlate = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.42, 0.03), this.materials.steel);
    kickPlate.position.set(0, 0.34, -0.075);
    doorGroup.add(kickPlate);

    // === REAL TRANSPARENT AIRLOCK GLASS WINDOW (Looking right out into Space!) ===
    const windowGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(0.88, 0.86),
      this.materials.glass
    );
    windowGlass.position.set(0, 1.99, 0);
    doorGroup.add(windowGlass);

    // Brass bolted window bezel framing the transparent cutout (4 crisp perimeter bars!)
    const bezelSpecs = [
      [0, 2.43, 0, 0.96, 0.06, 0.18],
      [0, 1.55, 0, 0.96, 0.06, 0.18],
      [-0.45, 1.99, 0, 0.06, 0.92, 0.18],
      [0.45, 1.99, 0, 0.06, 0.92, 0.18],
    ];
    for (const [x, y, z, w, h, d] of bezelSpecs) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), this.materials.brass);
      bar.position.set(x, y, z);
      doorGroup.add(bar);
    }

    // Corner rivets on brass window bezel
    for (const sx of [-0.42, 0.42]) {
      for (const sy of [1.58, 2.4]) {
        const rivet = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.2, 10), this.materials.steel);
        rivet.rotation.x = Math.PI / 2;
        rivet.position.set(sx, sy, 0);
        doorGroup.add(rivet);
      }
    }

    // Heavy bulkhead locking lever handle on right side of door
    const lockPlate = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, 0.04), this.materials.steel);
    lockPlate.position.set(0.68, 1.18, -0.085);
    doorGroup.add(lockPlate);
    const leverStem = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.08, 10), this.materials.brass);
    leverStem.rotation.x = Math.PI / 2;
    leverStem.position.set(0.68, 1.18, -0.12);
    doorGroup.add(leverStem);
    const leverBar = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.22, 6, 10), this.materials.brass);
    leverBar.rotation.z = Math.PI / 2;
    leverBar.position.set(0.57, 1.18, -0.155);
    doorGroup.add(leverBar);

    // Hydraulic heavy hinges on left side
    for (const hy of [0.65, 2.35]) {
      const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.24, 12), this.materials.steel);
      hinge.position.set(-0.85, hy, -0.09);
      doorGroup.add(hinge);
    }

    // Glowing green airlock pressure status pad on the right jamb!
    const statusBox = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.26, 0.05), this.materials.steel);
    statusBox.position.set(1.14, 1.48, -0.14);
    doorGroup.add(statusBox);
    const statusLed = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.045, 0.02), this.materials.greenLed);
    statusLed.position.set(1.14, 1.54, -0.165);
    doorGroup.add(statusLed);

    // Overhead amber airlock beacon bar
    const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.06, 0.08), this.materials.warmBulb);
    beacon.position.set(0, 3.12, -0.17);
    doorGroup.add(beacon);

    this.group.add(doorGroup);
  }

  addWallSegment(x, y, z, w, h, d, mat) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    this.group.add(mesh);
    return mesh;
  }

  buildLighting() {
    this.hemiLight = new THREE.HemisphereLight(0xb8c8ff, 0x6b4b38, 1.05);
    this.group.add(this.hemiLight);

    // Single 1-pass downward DirectionalLight shadow caster (replaces 6-pass PointLight cubemap -> 6x faster!)
    this.spaceLight = new THREE.DirectionalLight(0xffe6c4, 0.92);
    this.spaceLight.position.set(-2.5, 7.5, -3.5);
    this.spaceLight.castShadow = true;
    this.spaceLight.shadow.mapSize.set(512, 512);
    this.spaceLight.shadow.camera.near = 1.0;
    this.spaceLight.shadow.camera.far = 16.0;
    this.spaceLight.shadow.camera.left = -6.0;
    this.spaceLight.shadow.camera.right = 6.0;
    this.spaceLight.shadow.camera.top = 5.5;
    this.spaceLight.shadow.camera.bottom = -5.5;
    this.spaceLight.shadow.bias = -0.0015;
    this.group.add(this.spaceLight);

    const lampPositions = [
      [0, 3.65, -2.2],
      [-3.1, 3.65, 0.3],
      [3.1, 3.65, 0.3],
      [0, 3.65, 2.1],
    ];

    this.lampShadeMat = new THREE.MeshStandardMaterial({
      color: 0x395863,
      roughness: 0.44,
      metalness: 0.42,
      side: THREE.DoubleSide,
    });
    this.ceilingPointLights = [];

    lampPositions.forEach(([x, y, z], idx) => {
      const fixture = new THREE.Group();
      fixture.position.set(x, y, z);

      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.68, 6), this.materials.steel);
      cord.position.y = 0.34;
      fixture.add(cord);

      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.09, 0.09, 10), this.materials.brass);
      cap.position.y = 0.11;
      fixture.add(cap);

      const shade = new THREE.Mesh(
        new THREE.ConeGeometry(0.36, 0.24, 14, 1, true),
        this.lampShadeMat
      );
      shade.position.y = -0.02;
      fixture.add(shade);

      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.018, 6, 16), this.materials.brass);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = -0.14;
      fixture.add(rim);

      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), this.materials.warmBulb);
      bulb.position.y = -0.09;
      fixture.add(bulb);

      this.group.add(fixture);

      // Zero-shadow warm ceiling PointLights (clean cozy bounce without 6-face shadow cubemap overhead!)
      if (idx === 0 || idx === 3) {
        const pt = new THREE.PointLight(0xffcf8f, idx === 0 ? 4.8 : 4.6, 15, 1.35);
        pt.position.set(x, y - 0.24, z);
        this.ceilingPointLights.push(pt);
        this.group.add(pt);
      }
    });
  }

  setQualityTier(tier = 'medium') {
    if (!this.ceilingPointLights || this.ceilingPointLights.length < 2) return;
    if (tier === 'low') {
      // Single central light mode for ultra-fast fragment shaders on low-power laptops!
      this.ceilingPointLights[0].position.set(0, 3.4, -0.3);
      this.ceilingPointLights[0].intensity = 6.2;
      this.ceilingPointLights[0].distance = 18;
      this.ceilingPointLights[1].visible = false;
      this.hemiLight.intensity = 1.25;
    } else {
      this.ceilingPointLights[0].position.set(0, 3.41, -2.2);
      this.ceilingPointLights[0].intensity = 4.8;
      this.ceilingPointLights[0].distance = 15;
      this.ceilingPointLights[1].visible = true;
      this.hemiLight.intensity = 1.05;
    }
  }

  buildWarehouseProps() {
    // 1. Stacked Burlap Potato Sacks cleanly in South-West corner (1m+ clear of storage shelf!)
    const sackPositions = [
      [-4.45, 0, 3.45, 0.22, 1.0],
      [-3.58, 0, 3.52, -0.3, 0.96],
      [-4.48, 0, 2.52, 0.48, 0.94],
      [-4.02, 0.72, 3.38, 0.14, 0.86], // Resting naturally on top of the 2 back sacks!
    ];
    for (const [x, y, z, ry, s] of sackPositions) {
      const sack = this.createPotatoSack();
      sack.position.set(x, y, z);
      sack.rotation.y = ry;
      sack.scale.setScalar(s);
      this.group.add(sack);
    }
    this.colliders.push({ minX: -5.1, maxX: -3.05, minZ: 2.0, maxZ: 4.25 });

    // 2. Industrial Warehouse Storage Shelf cleanly spaced to the right of the sacks (X: -2.45 .. -1.05)
    const shelf = this.createStorageShelf();
    shelf.position.set(-1.82, 0, 3.92);
    this.group.add(shelf);
    this.colliders.push({ minX: -2.65, maxX: -0.98, minZ: 3.48, maxZ: 4.35 });

    // 3. Detailed Wooden Potato Crates in North-West & North-East corners
    const crate1 = this.createPotatoCrate(true);
    crate1.position.set(-4.35, 0, -3.55);
    crate1.rotation.y = 0.25;
    this.group.add(crate1);

    const crate2 = this.createPotatoCrate(true);
    crate2.position.set(-4.42, 0.625, -3.52);
    crate2.rotation.y = -0.14;
    crate2.scale.setScalar(0.92);
    this.group.add(crate2);
    this.colliders.push({ minX: -5.1, maxX: -3.6, minZ: -4.2, maxZ: -2.9 });

    const crate3 = this.createPotatoCrate(true);
    crate3.position.set(4.32, 0, -3.55);
    crate3.rotation.y = -0.28;
    this.group.add(crate3);
    this.colliders.push({ minX: 3.6, maxX: 5.1, minZ: -4.2, maxZ: -2.9 });

    // 4. Potted cozy space-herb plant on the panoramic window sill
    const plant = this.createCozyPlant();
    plant.position.set(3.5, 0.965, -4.33);
    this.group.add(plant);
  }

  // Sculpted organic burlap potato sack with ruffled cloth top & cinched rope (zero blocky cones!)
  createPotatoSack() {
    const g = new THREE.Group();
    const bodyGeo = new THREE.SphereGeometry(0.4, 24, 18);
    bodyGeo.scale(1.0, 1.24, 0.88);
    const pos = bodyGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i);
      let y = pos.getY(i);
      let z = pos.getZ(i);
      const angle = Math.atan2(z, x);

      // Flat sturdy resting bottom
      if (y < -0.28) y = -0.34;
      // Organic cloth sagging belly & pinched neck
      let bulge = y < -0.05 ? 1.12 : y > 0.26 ? 0.56 : 0.92;
      // Subtle vertical cloth pleats near neck
      const pleats = y > 0.15 ? 1.0 + Math.sin(angle * 7.0) * 0.06 * ((y - 0.15) / 0.35) : 1.0;

      pos.setXYZ(i, x * bulge * pleats, y + 0.34, z * bulge * pleats);
    }
    bodyGeo.computeVertexNormals();
    const body = new THREE.Mesh(bodyGeo, this.materials.burlap);
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    // Double-wrapped hemp rope tie (shared material for clean batching)
    for (const ry of [0.74, 0.78]) {
      const rope = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.022, 7, 14), this.materials.rope);
      rope.rotation.x = Math.PI / 2;
      rope.position.y = ry;
      g.add(rope);
    }

    // Gathered ruffled burlap collar (hollow ruffled open top!)
    const collarGeo = new THREE.CylinderGeometry(0.21, 0.11, 0.16, 14, 2, true);
    const cPos = collarGeo.attributes.position;
    for (let i = 0; i < cPos.count; i++) {
      const cx = cPos.getX(i);
      const cy = cPos.getY(i);
      const cz = cPos.getZ(i);
      const a = Math.atan2(cz, cx);
      const wave = 1.0 + Math.sin(a * 6.0) * 0.14 * ((cy + 0.08) / 0.16);
      cPos.setXYZ(i, cx * wave, cy, cz * wave);
    }
    collarGeo.computeVertexNormals();
    const collar = new THREE.Mesh(collarGeo, this.materials.burlapDouble);
    collar.position.y = 0.84;
    g.add(collar);

    return g;
  }

  createPotatoCrate(withPotatoes = true) {
    const g = new THREE.Group();
    const w = 0.94;
    const h = 0.62;
    const d = 0.7;

    const base = new THREE.Mesh(new THREE.BoxGeometry(w - 0.04, 0.05, d - 0.04), this.materials.woodDark);
    base.position.y = 0.025;
    base.receiveShadow = true;
    g.add(base);

    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.065, h, 0.065), this.materials.woodDark);
        post.position.set(sx * (w / 2 - 0.035), h / 2, sz * (d / 2 - 0.035));
        post.castShadow = true;
        g.add(post);

        // Metal corner bracket accents
        const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, 0.08), this.materials.steel);
        bracket.position.set(sx * (w / 2 - 0.03), h - 0.04, sz * (d / 2 - 0.03));
        g.add(bracket);
      }
    }

    for (let row = 0; row < 3; row++) {
      const sy = 0.14 + row * 0.19;
      for (const sz of [-1, 1]) {
        const slat = new THREE.Mesh(new THREE.BoxGeometry(w, 0.125, 0.03), this.materials.wood);
        slat.position.set(0, sy, sz * (d / 2 - 0.015));
        slat.castShadow = true;
        g.add(slat);
      }
      for (const sx of [-1, 1]) {
        const slat = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.125, d), this.materials.wood);
        slat.position.set(sx * (w / 2 - 0.015), sy, 0);
        slat.castShadow = true;
        g.add(slat);
      }
    }

    if (withPotatoes) {
      const spudGeo = new THREE.SphereGeometry(0.105, 8, 6);
      spudGeo.scale(1.25, 0.85, 0.95);
      for (let i = 0; i < 12; i++) {
        const spud = new THREE.Mesh(spudGeo, this.materials.crateSpud);
        spud.position.set(
          (Math.random() - 0.5) * (w - 0.3),
          0.42 + (i > 6 ? 0.11 : 0) + Math.random() * 0.04,
          (Math.random() - 0.5) * (d - 0.26)
        );
        spud.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
        g.add(spud);
      }
    }

    return g;
  }

  createStorageShelf() {
    const g = new THREE.Group();
    const w = 1.54;
    const h = 2.35;
    const d = 0.52;

    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.055, h, 0.055), this.materials.steel);
        leg.position.set(sx * (w / 2 - 0.03), h / 2, sz * (d / 2 - 0.03));
        leg.castShadow = true;
        g.add(leg);
      }
    }

    const shelfHeights = [0.22, 0.95, 1.68, 2.28];
    for (const y of shelfHeights) {
      const board = new THREE.Mesh(new THREE.BoxGeometry(w - 0.02, 0.048, d - 0.02), this.materials.wood);
      board.position.y = y;
      board.receiveShadow = true;
      g.add(board);
    }

    // === DETAILED SPACE HELMET ON MIDDLE SHELF (Zero visor clipping!) ===
    const helmet = new THREE.Group();
    helmet.position.set(-0.34, 1.155, -0.02);
    helmet.rotation.y = 0.22; // Facing cozy into the room

    // Neck gasket collar ring resting cleanly on the wooden board
    const neckRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.14, 0.024, 12, 24),
      this.materials.steel
    );
    neckRing.rotation.x = Math.PI / 2;
    neckRing.position.y = -0.155;
    helmet.add(neckRing);

    // Outer white composite helmet dome
    const shellMat = new THREE.MeshStandardMaterial({ color: 0xf0e9dc, roughness: 0.34, metalness: 0.14 });
    const shell = new THREE.Mesh(new THREE.SphereGeometry(0.175, 22, 18), shellMat);
    helmet.add(shell);

    // Dark recessed visor bezel ring framing the front (-Z faces into room since shelf is on South wall!)
    const visorRim = new THREE.Mesh(new THREE.TorusGeometry(0.122, 0.014, 12, 24), this.materials.steel);
    visorRim.position.set(0, 0.015, -0.13);
    helmet.add(visorRim);

    // Protruding golden reflective visor dome sitting cleanly IN FRONT of the shell (zero z-fight/clipping!)
    const visor = new THREE.Mesh(
      new THREE.SphereGeometry(0.125, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.52),
      new THREE.MeshStandardMaterial({
        color: 0xeeb03c,
        roughness: 0.1,
        metalness: 0.9,
        emissive: 0x3b2404,
        emissiveIntensity: 0.25,
      })
    );
    visor.rotation.x = -Math.PI / 2;
    visor.position.set(0, 0.015, -0.085);
    helmet.add(visor);

    // Side comm ear-pods
    for (const sx of [-1, 1]) {
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.045, 0.035, 14), this.materials.brass);
      pod.rotation.z = Math.PI / 2;
      pod.position.set(sx * 0.178, 0.0, 0);
      helmet.add(pod);
    }
    g.add(helmet);

    // Neat wooden storage box on bottom shelf (upper two tiers cleanly hold the 8 3D Trophies!)
    const miniBox = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.34, 0.38), this.materials.woodDark);
    miniBox.position.set(0.28, 0.415, 0);
    g.add(miniBox);

    return g;
  }

  createCozyPlant() {
    const g = new THREE.Group();
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.095, 0.19, 12), this.materials.pot);
    pot.position.y = 0.095;
    g.add(pot);

    const potRim = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.018, 7, 14), this.materials.potRim);
    potRim.rotation.x = Math.PI / 2;
    potRim.position.y = 0.185;
    g.add(potRim);

    const soil = new THREE.Mesh(new THREE.CircleGeometry(0.118, 10), this.materials.soil);
    soil.rotation.x = -Math.PI / 2;
    soil.position.y = 0.18;
    g.add(soil);

    const leafGeo = new THREE.SphereGeometry(0.085, 8, 6);
    for (let i = 0; i < 7; i++) {
      const angle = (i / 7) * Math.PI * 2;
      const leaf = new THREE.Mesh(leafGeo, this.materials.leaf);
      leaf.scale.set(0.65, 1.65, 0.32);
      leaf.position.set(Math.cos(angle) * 0.075, 0.27, Math.sin(angle) * 0.075);
      leaf.rotation.z = -Math.cos(angle) * 0.42;
      leaf.rotation.x = Math.sin(angle) * 0.42;
      g.add(leaf);
    }
    return g;
  }

  resolveCollision(pos, radius = 0.42) {
    const minRoomX = -5.15 + radius;
    const maxRoomX = 5.15 - radius;
    const minRoomZ = -4.15 + radius;
    const maxRoomZ = 4.15 - radius;

    pos.x = Math.max(minRoomX, Math.min(maxRoomX, pos.x));
    pos.z = Math.max(minRoomZ, Math.min(maxRoomZ, pos.z));

    for (let iter = 0; iter < 3; iter++) {
      let pushed = false;
      for (const box of this.colliders) {
        const closestX = Math.max(box.minX, Math.min(pos.x, box.maxX));
        const closestZ = Math.max(box.minZ, Math.min(pos.z, box.maxZ));
        const dx = pos.x - closestX;
        const dz = pos.z - closestZ;
        const distSq = dx * dx + dz * dz;

        if (distSq < radius * radius) {
          pushed = true;
          if (distSq > 0.00001) {
            const dist = Math.sqrt(distSq);
            const push = radius - dist;
            pos.x += (dx / dist) * push;
            pos.z += (dz / dist) * push;
          } else {
            const candidates = [
              { axis: 'x', target: box.minX - radius, pen: Math.abs(pos.x - box.minX), valid: box.minX - radius >= minRoomX },
              { axis: 'x', target: box.maxX + radius, pen: Math.abs(box.maxX - pos.x), valid: box.maxX + radius <= maxRoomX },
              { axis: 'z', target: box.minZ - radius, pen: Math.abs(pos.z - box.minZ), valid: box.minZ - radius >= minRoomZ },
              { axis: 'z', target: box.maxZ + radius, pen: Math.abs(box.maxZ - pos.z), valid: box.maxZ + radius <= maxRoomZ },
            ];
            const validCands = candidates.filter((c) => c.valid);
            const pool = validCands.length > 0 ? validCands : candidates;
            pool.sort((a, b) => a.pen - b.pen);
            const best = pool[0];
            if (best.axis === 'x') pos.x = best.target;
            else pos.z = best.target;
          }
        }
      }

      pos.x = Math.max(minRoomX, Math.min(maxRoomX, pos.x));
      pos.z = Math.max(minRoomZ, Math.min(maxRoomZ, pos.z));
      if (!pushed) break;
    }
  }
}
