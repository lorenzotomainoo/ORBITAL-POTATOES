// 8 Completely Unique 3D Physical Shelf Trophies:
// Locked = dark matte 3D silhouette (only shape visible!)
// Unlocked = gleaming gold/crystal/brass/emissive sculpture with subtle motion + hover tooltip!
import * as THREE from 'three';
import { TROPHIES } from '../state.js';
import { createOrganicPotatoGeometry } from '../entities/PotatoFactory.js';
import { mergeStaticGroup } from '../utils/PerfUtils.js';

export class TrophyShowcase {
  constructor(scene, stations, state) {
    this.scene = scene;
    this.stations = stations;
    this.state = state;
    this.time = 0;

    this.group = new THREE.Group();
    this.entries = new Map(); // id -> { root, meshes, animPart, worldPos, unlocked }

    // Dark matte silhouette material for locked trophies
    this.lockedMat = new THREE.MeshStandardMaterial({
      color: 0x0d1018,
      roughness: 0.95,
      metalness: 0.05,
    });

    // Shared gleaming unlocked trophy materials
    this.mats = {
      gold: new THREE.MeshStandardMaterial({
        color: 0xf6c44e,
        roughness: 0.22,
        metalness: 0.85,
        emissive: 0x3b2604,
        emissiveIntensity: 0.28,
      }),
      brass: new THREE.MeshStandardMaterial({
        color: 0xd59b42,
        roughness: 0.3,
        metalness: 0.78,
      }),
      silver: new THREE.MeshStandardMaterial({
        color: 0xe3ecf5,
        roughness: 0.2,
        metalness: 0.88,
      }),
      marble: new THREE.MeshStandardMaterial({
        color: 0x262d3c,
        roughness: 0.38,
        metalness: 0.25,
      }),
      velvet: new THREE.MeshStandardMaterial({
        color: 0x8f293c,
        roughness: 0.9,
      }),
      crystal: new THREE.MeshStandardMaterial({
        color: 0x9cf0ff,
        roughness: 0.12,
        metalness: 0.3,
        emissive: 0x3298c4,
        emissiveIntensity: 0.8,
      }),
      rocketRed: new THREE.MeshStandardMaterial({
        color: 0xd95744,
        roughness: 0.35,
        metalness: 0.3,
      }),
      planetCoral: new THREE.MeshStandardMaterial({
        color: 0xe29768,
        roughness: 0.55,
      }),
      voidBlack: new THREE.MeshBasicMaterial({ color: 0x030206 }),
      amberGlow: new THREE.MeshStandardMaterial({
        color: 0xffda78,
        emissive: 0xffa833,
        emissiveIntensity: 1.5,
      }),
      glassDome: new THREE.MeshStandardMaterial({
        color: 0xd4f4ff,
        transparent: true,
        opacity: 0.2,
        roughness: 0.08,
        metalness: 0.2,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    };

    this.buildAllTrophies();
    this.syncUnlockStates();

    scene.add(this.group);
  }

  buildAllTrophies() {
    // Positioned cleanly on the two spacious upper tiers of the Storage Shelf (X: -1.82, Z: 3.92, facing -Z)
    // Top tier: y = 2.305, Mid-upper tier: y = 1.705
    const slots = [
      // Mid-upper shelf (comfortable eye level!)
      { id: 'first_peel', pos: [-2.35, 1.705, 3.9] },
      { id: 'first_order', pos: [-2.0, 1.705, 3.9] },
      { id: 'cosmic_spud', pos: [-1.65, 1.705, 3.9] },
      { id: 'peel_25', pos: [-1.3, 1.705, 3.9] },
      // Top shelf
      { id: 'orders_10', pos: [-2.35, 2.305, 3.9] },
      { id: 'rich_1000', pos: [-2.0, 2.305, 3.9] },
      { id: 'upgrades_15', pos: [-1.65, 2.305, 3.9] },
      { id: 'drone_master', pos: [-1.3, 2.305, 3.9] },
    ];

    for (const slot of slots) {
      const root = new THREE.Group();
      root.position.set(...slot.pos);
      root.rotation.y = Math.PI; // Face toward player inside warehouse (-Z)!

      const built = this.sculptTrophyById(slot.id);
      // Batch static trophy sub-meshes by material (keeps locked/unlocked silhouette swapping 100% intact!)
      const exclude = built.animPart ? new Set([built.animPart]) : new Set();
      mergeStaticGroup(built.sculpture, { exclude, freezeMatrices: false });
      if (built.animPart && slot.id !== 'upgrades_15') {
        mergeStaticGroup(built.animPart, { freezeMatrices: false });
      }
      root.add(built.sculpture);

      // Collect all visual meshes to toggle silhouette vs unlocked material cleanly
      const meshes = [];
      built.sculpture.traverse((obj) => {
        if (obj.isMesh) {
          obj.userData.unlockedMaterial = obj.material;
          meshes.push(obj);
        }
      });

      // Invisible hover hitbox registered with stations.interactables for museum tooltip!
      const hit = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.36, 0.28),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hit.position.y = 0.17;
      hit.userData.interactId = 'trophy';
      hit.userData.trophyId = slot.id;
      root.add(hit);
      this.stations.interactables.push(hit);

      this.group.add(root);
      this.entries.set(slot.id, {
        id: slot.id,
        root,
        meshes,
        animPart: built.animPart || null,
        worldPos: new THREE.Vector3(slot.pos[0], slot.pos[1] + 0.16, slot.pos[2]),
        unlocked: false,
      });
    }
  }

  addBasePedestal(g, radius = 0.085, sides = 8) {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.88, radius, 0.04, sides), this.mats.marble);
    base.position.y = 0.02;
    g.add(base);
    const trim = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.9, radius * 0.9, 0.01, sides), this.mats.brass);
    trim.position.y = 0.045;
    g.add(trim);
  }

  sculptTrophyById(id) {
    const g = new THREE.Group();
    let animPart = null;

    if (id === 'first_peel') {
      // 1. GOLDEN Y-PEELER UPRIGHT STATUE
      this.addBasePedestal(g, 0.08, 16);
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, 0.14, 12), this.mats.gold);
      handle.position.y = 0.12;
      g.add(handle);
      for (const sx of [-1, 1]) {
        const prong = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.085, 0.012), this.mats.silver);
        prong.position.set(sx * 0.035, 0.22, 0);
        prong.rotation.z = -sx * 0.34;
        g.add(prong);
      }
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.014, 0.01), this.mats.gold);
      blade.position.y = 0.265;
      g.add(blade);
    } else if (id === 'first_order') {
      // 2. RETRO SPACE ROCKET TAKING OFF FROM CLOUDS
      this.addBasePedestal(g, 0.085, 12);
      // Swirling exhaust puffs
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        const puff = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), this.mats.silver);
        puff.position.set(Math.cos(a) * 0.035, 0.068, Math.sin(a) * 0.035);
        g.add(puff);
      }
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.042, 0.14, 14), this.mats.silver);
      body.position.y = 0.16;
      g.add(body);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.08, 14), this.mats.rocketRed);
      cone.position.y = 0.27;
      g.add(cone);
      const windowPort = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.02, 12), this.mats.crystal);
      windowPort.rotation.x = Math.PI / 2;
      windowPort.position.set(0, 0.18, 0.034);
      g.add(windowPort);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.065, 0.042), this.mats.rocketRed);
        fin.position.set(Math.cos(a) * 0.048, 0.11, Math.sin(a) * 0.048);
        fin.rotation.y = -a + Math.PI / 2;
        g.add(fin);
      }
    } else if (id === 'cosmic_spud') {
      // 3. FLOATING COSMIC STAR GEM INSIDE GLASS CLOCHE DOME
      this.addBasePedestal(g, 0.09, 18);
      const gemGroup = new THREE.Group();
      gemGroup.position.y = 0.16;
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.056, 0), this.mats.crystal);
      gem.scale.set(0.85, 1.25, 0.85);
      gemGroup.add(gem);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.006, 8, 20), this.mats.gold);
      ring.rotation.x = 1.1;
      gemGroup.add(ring);
      g.add(gemGroup);
      animPart = gemGroup;

      const dome = new THREE.Mesh(
        new THREE.CylinderGeometry(0.082, 0.082, 0.18, 20, 1, true),
        this.mats.glassDome
      );
      dome.position.y = 0.14;
      g.add(dome);
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.082, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2),
        this.mats.glassDome
      );
      cap.position.y = 0.23;
      g.add(cap);
    } else if (id === 'peel_25') {
      // 4. CROWNED ROYAL GOLDEN POTATO ON VELVET CUSHION
      this.addBasePedestal(g, 0.09, 6);
      const cushion = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.078, 0.032, 16), this.mats.velvet);
      cushion.position.y = 0.066;
      g.add(cushion);
      const spud = new THREE.Mesh(createOrganicPotatoGeometry(0.062, 14, 12, 2025), this.mats.gold);
      spud.position.y = 0.135;
      g.add(spud);
      // Tiny spiked royal crown sitting on top of the potato!
      const crownRing = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.03, 0.03, 12), this.mats.amberGlow);
      crownRing.position.y = 0.205;
      g.add(crownRing);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.009, 0.028, 6), this.mats.gold);
        spike.position.set(Math.cos(a) * 0.032, 0.23, Math.sin(a) * 0.032);
        g.add(spike);
      }
    } else if (id === 'orders_10') {
      // 5. MINIATURE RINGED PLANET ORRERY
      this.addBasePedestal(g, 0.085, 16);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.014, 0.13, 10), this.mats.brass);
      stem.position.y = 0.11;
      g.add(stem);
      const orrery = new THREE.Group();
      orrery.position.y = 0.2;
      orrery.rotation.set(0.35, 0, -0.35);
      const planet = new THREE.Mesh(new THREE.SphereGeometry(0.055, 16, 14), this.mats.planetCoral);
      orrery.add(planet);
      const ringMat = this.mats.gold.clone();
      ringMat.side = THREE.DoubleSide;
      const rings = new THREE.Mesh(new THREE.RingGeometry(0.072, 0.118, 28), ringMat);
      rings.rotation.x = Math.PI / 2;
      orrery.add(rings);
      const miniMoon = new THREE.Mesh(new THREE.SphereGeometry(0.015, 10, 8), this.mats.silver);
      miniMoon.position.set(0.11, 0.025, 0);
      orrery.add(miniMoon);
      g.add(orrery);
      animPart = orrery;
    } else if (id === 'rich_1000') {
      // 6. CLASSIC GOLDEN CHALICE CUP + STACKS OF GALACTIC COINS
      this.addBasePedestal(g, 0.095, 8);
      const cupStem = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.024, 0.08, 12), this.mats.gold);
      cupStem.position.set(-0.015, 0.09, 0);
      g.add(cupStem);
      const cupBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.03, 0.11, 16), this.mats.gold);
      cupBowl.position.set(-0.015, 0.18, 0);
      g.add(cupBowl);
      for (const sx of [-1, 1]) {
        const handle = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.007, 8, 14, Math.PI), this.mats.gold);
        handle.rotation.z = sx > 0 ? -Math.PI / 2 : Math.PI / 2;
        handle.position.set(-0.015 + sx * 0.052, 0.185, 0);
        g.add(handle);
      }
      // Coin stacks beside chalice
      for (let c = 0; c < 5; c++) {
        const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.011, 14), this.mats.amberGlow);
        coin.position.set(0.056, 0.056 + c * 0.013, 0.025);
        g.add(coin);
      }
    } else if (id === 'upgrades_15') {
      // 7. TWIN INTERLOCKING INDUSTRIAL BRASS GEARS ON ARCH
      this.addBasePedestal(g, 0.09, 4);
      const pillarL = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.18, 0.022), this.mats.marble);
      pillarL.position.set(-0.065, 0.135, 0);
      g.add(pillarL);
      const pillarR = pillarL.clone();
      pillarR.position.x = 0.065;
      g.add(pillarR);

      const gearGroup = new THREE.Group();
      gearGroup.position.y = 0.165;
      const g1 = this.createTinyGear(0.048, 8, this.mats.gold);
      g1.position.set(-0.026, -0.02, 0);
      gearGroup.add(g1);
      const g2 = this.createTinyGear(0.036, 7, this.mats.silver);
      g2.position.set(0.036, 0.036, 0.004);
      gearGroup.add(g2);
      g.add(gearGroup);
      animPart = gearGroup;
    } else if (id === 'drone_master') {
      // 8. MINIATURE BLACK HOLE GYROSCOPE IN TWIN BRASS GIMBAL RINGS
      this.addBasePedestal(g, 0.09, 16);
      const cradle = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.016, 0.06, 10), this.mats.brass);
      cradle.position.y = 0.075;
      g.add(cradle);

      const gyro = new THREE.Group();
      gyro.position.y = 0.19;
      const hole = new THREE.Mesh(new THREE.SphereGeometry(0.042, 16, 14), this.mats.voidBlack);
      gyro.add(hole);
      const photon = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.007, 8, 22), this.mats.amberGlow);
      photon.rotation.x = Math.PI * 0.42;
      gyro.add(photon);
      const ringA = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.007, 8, 24), this.mats.brass);
      gyro.add(ringA);
      const ringB = new THREE.Mesh(new THREE.TorusGeometry(0.102, 0.007, 8, 24), this.mats.gold);
      ringB.rotation.y = Math.PI / 2;
      gyro.add(ringB);
      g.add(gyro);
      animPart = gyro;
    }

    return { sculpture: g, animPart };
  }

  createTinyGear(r, teeth, mat) {
    const g = new THREE.Group();
    const d = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.016, 16), mat);
    d.rotation.x = Math.PI / 2;
    g.add(d);
    for (let i = 0; i < teeth; i++) {
      const a = (i / teeth) * Math.PI * 2;
      const t = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.02, 0.015), mat);
      t.position.set(Math.cos(a) * (r + 0.007), Math.sin(a) * (r + 0.007), 0);
      t.rotation.z = a + Math.PI / 2;
      g.add(t);
    }
    mergeStaticGroup(g, { freezeMatrices: false });
    return g;
  }

  syncUnlockStates(peelEffects = null) {
    for (const def of TROPHIES) {
      const entry = this.entries.get(def.id);
      if (!entry) continue;
      const nowUnlocked = this.state.isTrophyUnlocked(def.id);
      const justUnlocked = nowUnlocked && !entry.unlocked;
      entry.unlocked = nowUnlocked;

      for (const m of entry.meshes) {
        m.material = nowUnlocked ? m.userData.unlockedMaterial : this.lockedMat;
      }

      if (justUnlocked && peelEffects) {
        peelEffects.spawnBurst(entry.worldPos, 0xffe46b, 20);
      }
    }
  }

  getTrophyHoverInfo(id) {
    const def = TROPHIES.find((t) => t.id === id);
    if (!def) return null;
    const unlocked = this.state.isTrophyUnlocked(id);
    return {
      unlocked,
      name: unlocked ? def.name : 'Trofeo Bloccato',
      detail: unlocked ? def.desc : `${def.reqText} (${def.progress(this.state)})`,
    };
  }

  update(dt) {
    this.time += dt;
    for (const entry of this.entries.values()) {
      if (!entry.unlocked || !entry.animPart) continue;
      if (entry.id === 'cosmic_spud') {
        entry.animPart.rotation.y += dt * 1.1;
        entry.animPart.position.y = 0.16 + Math.sin(this.time * 2.4) * 0.01;
      } else if (entry.id === 'orders_10') {
        entry.animPart.rotation.y += dt * 0.7;
      } else if (entry.id === 'drone_master') {
        entry.animPart.rotation.y += dt * 0.9;
        entry.animPart.rotation.x = Math.sin(this.time * 0.8) * 0.35;
      } else if (entry.id === 'upgrades_15') {
        if (entry.animPart.children[0]) entry.animPart.children[0].rotation.z += dt * 1.2;
        if (entry.animPart.children[1]) entry.animPart.children[1].rotation.z -= dt * 1.37;
      }
    }
  }
}
