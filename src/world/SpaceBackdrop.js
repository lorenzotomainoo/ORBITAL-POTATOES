// Breathtaking realistic deep space backdrop + live 3D chill cosmic events
// Features: Milky Way & dust rifts sky, 5000+ stars + diffraction flares, Doppler-beamed Black Hole,
// high-res storm-banded ringed gas giant with terminator, Andromeda spiral galaxy, distant orbital station,
// and live 3D events (Meteor Shower, Cargo Freighter Convoy, Cosmic Aurora, Solar Bloom)
import * as THREE from 'three';
import { mergeStaticGroup } from '../utils/PerfUtils.js';

export const SPACE_EVENTS = [
  {
    id: 'meteor_shower',
    name: 'Pioggia di Stelle Cadenti',
    icon: '☄️',
    bonusText: '+35% Patate Cosmiche & Dorate!',
    duration: 32,
  },
  {
    id: 'cargo_fleet',
    name: 'Convoglio Cargo Galattico',
    icon: '🚀',
    bonusText: 'x1.5 Crediti su tutte le consegne!',
    duration: 32,
  },
  {
    id: 'cosmic_aurora',
    name: 'Aurora della Nebulosa',
    icon: '🌌',
    bonusText: '+28% ampiezza pelatura & manovella!',
    duration: 32,
  },
  {
    id: 'solar_bloom',
    name: 'Fioritura Solare',
    icon: '☀️',
    bonusText: 'Patate Cosmiche potenziate x1.75!',
    duration: 32,
  },
];

function createSoftStarTexture(withSpikes = false) {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 30);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.22, 'rgba(255,252,240,0.85)');
  g.addColorStop(0.55, 'rgba(210,230,255,0.22)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);

  if (withSpikes) {
    ctx.strokeStyle = 'rgba(255,250,240,0.65)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(4, 32);
    ctx.lineTo(60, 32);
    ctx.moveTo(32, 4);
    ctx.lineTo(32, 60);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  return tex;
}

function createSectorSkyTexture(sectorIdx) {
  const w = 1024;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  const palettes = [
    // 0: Black Hole Orbit (Deep Sapphire + Violet/Teal/Rose Milky Way)
    {
      top: '#040611', mid: '#070a1c',
      band: ['#563b8a', '#246680', '#8f3a60', '#b58d5e', '#3c4582'],
      knots: ['#d45a8c', '#3fb8c9', '#8b5fd6'],
      rift: '#020309',
      starTintA: '255,232,190', starTintB: '220,236,255',
    },
    // 1: Emerald Nebula (Lush Jade, Bioluminescent Teal & Gold Dust)
    {
      top: '#020d0d', mid: '#051f1e',
      band: ['#127868', '#1ca88f', '#24667a', '#63c485', '#b0a64c'],
      knots: ['#3df5c4', '#40d6f0', '#b8e86b'],
      rift: '#010708',
      starTintA: '200,255,236', starTintB: '245,255,210',
    },
    // 2: Crimson Supernova (Molten Magma, Scarlet & Deep Burgundy)
    {
      top: '#110306', mid: '#21070d',
      band: ['#99242d', '#d45128', '#6b1b4a', '#e88b35', '#7a1f2b'],
      knots: ['#ff683b', '#ffba4d', '#d93870'],
      rift: '#090103',
      starTintA: '255,215,180', starTintB: '255,185,175',
    },
    // 3: Diamond Rings (Arctic Sapphire, Frost Cyan & Pale Lavender)
    {
      top: '#030814', mid: '#081830',
      band: ['#2d6fa8', '#52b8e8', '#4c579e', '#82d8f5', '#6879c4'],
      knots: ['#99f0ff', '#c9d4ff', '#62b3ff'],
      rift: '#02050d',
      starTintA: '220,248,255', starTintB: '245,240,255',
    },
    // 4: Golden Cradle (Imperial Violet, Rose-Gold & Champagne)
    {
      top: '#0d0617', mid: '#1b0d2b',
      band: ['#8f4d9e', '#d6974b', '#b85483', '#f2cf7e', '#653896'],
      knots: ['#ffe399', '#ff99cc', '#c78cff'],
      rift: '#07020d',
      starTintA: '255,240,196', starTintB: '255,220,245',
    },
  ];
  const pal = palettes[sectorIdx % palettes.length];

  const baseGrad = ctx.createLinearGradient(0, 0, 0, h);
  baseGrad.addColorStop(0, pal.top);
  baseGrad.addColorStop(0.5, pal.mid);
  baseGrad.addColorStop(1, pal.top);
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, w, h);

  const drawCloud = (cx, cy, rx, ry, color, alpha, rot = 0) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, rx * 0.05, 0, 0, rx);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = alpha;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  for (let i = 0; i < 44; i++) {
    const t = i / 44;
    const x = t * w;
    const y = h * 0.5 + Math.sin(t * Math.PI * 2 + sectorIdx * 1.1) * h * 0.22 + (Math.random() - 0.5) * 52;
    drawCloud(
      x, y,
      70 + Math.random() * 115,
      28 + Math.random() * 54,
      pal.band[i % pal.band.length],
      0.3,
      -0.3 + sectorIdx * 0.14
    );
  }

  for (let i = 0; i < 28; i++) {
    const x = Math.random() * w;
    const y = h * 0.16 + Math.random() * h * 0.68;
    drawCloud(x, y, 45 + Math.random() * 82, 24 + Math.random() * 44, pal.knots[i % pal.knots.length], 0.24, Math.random() * 3);
  }

  for (let i = 0; i < 20; i++) {
    const t = i / 20;
    const x = t * w + (Math.random() - 0.5) * 40;
    const y = h * 0.5 + Math.sin(t * Math.PI * 2 + sectorIdx * 1.1) * h * 0.22 + (Math.random() - 0.5) * 24;
    drawCloud(x, y, 45 + Math.random() * 62, 12 + Math.random() * 18, pal.rift, 0.52, -0.28);
  }

  for (let i = 0; i < 1600; i++) {
    const sx = Math.random() * w;
    const sy = Math.random() * h;
    const a = 0.22 + Math.random() * 0.58;
    ctx.fillStyle = i % 5 === 0 ? `rgba(${pal.starTintA},${a})` : `rgba(${pal.starTintB},${a})`;
    ctx.fillRect(sx, sy, 1.25, 1.25);
  }

  const skyTex = new THREE.CanvasTexture(c);
  skyTex.colorSpace = THREE.SRGBColorSpace;
  skyTex.wrapS = THREE.RepeatWrapping;
  return skyTex;
}

export class SpaceBackdrop {
  constructor(scene, initialSector = 0) {
    this.group = new THREE.Group();
    this.time = 0;
    this.activeEventId = null;
    this.bloomStrength = 0;
    this.currentSector = 0;
    this.skyTexCache = new Map();
    this.sectorGroups = new Map();
    this.sectorAnimators = new Map();

    this.createDeepSpaceMilkyWaySky();
    this.createStarfield();
    this.createEventVisualSystems();

    // Build Sector 0 lazily/immediately via setSector
    this.setSector(initialSector);

    scene.add(this.group);
  }

  setSector(sectorIndex = 0) {
    const idx = ((sectorIndex % 5) + 5) % 5;
    this.currentSector = idx;

    if (!this.skyTexCache.has(idx)) {
      this.skyTexCache.set(idx, createSectorSkyTexture(idx));
    }
    this.skyMat.map = this.skyTexCache.get(idx);
    this.skyMat.needsUpdate = true;

    for (const [k, grp] of this.sectorGroups.entries()) {
      grp.visible = k === idx;
    }

    if (!this.sectorGroups.has(idx)) {
      const grp = new THREE.Group();
      this.sectorGroups.set(idx, grp);
      this.group.add(grp);
      if (idx === 0) this.buildSector0BlackHole(grp);
      else if (idx === 1) this.buildSector1EmeraldNebula(grp);
      else if (idx === 2) this.buildSector2CrimsonSupernova(grp);
      else if (idx === 3) this.buildSector3DiamondRings(grp);
      else this.buildSector4GoldenCradle(grp);
    }
    this.sectorGroups.get(idx).visible = true;
    if (idx === 0 && this.diskUniforms) {
      this.diskUniforms.uBloom.value = this.bloomStrength || 0;
    }
  }

  buildSector0BlackHole(container) {
    this.sector0Root = container;
    this.createBlackHole(container);
    this.createRingedGasGiant(container);
    this.createSpiralGalaxy(container);
    this.createDistantOrbitalStation(container);
    this.createDriftingAsteroids(container);
  }

  // =========================================================================
  // SECTOR 1: NEBULOSA SMERALDO (Ancient Ring-Gate, Twin Jade Planets, Crystals)
  // =========================================================================
  buildSector1EmeraldNebula(container) {
    const anims = [];

    // 1. Colossal Ancient Golden-Emerald Ring-Gate Megastructure (North-West vista)
    const gate = new THREE.Group();
    gate.position.set(-15, 10.5, -52);
    gate.rotation.set(0.18, 0.32, -0.15);

    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xe6be63,
      roughness: 0.25,
      metalness: 0.85,
      emissive: 0x3b2a08,
      emissiveIntensity: 0.4,
    });
    const jadeGlowMat = new THREE.MeshBasicMaterial({
      color: 0x4df5c8,
      transparent: true,
      opacity: 0.85,
    });

    const outerRing = new THREE.Mesh(new THREE.TorusGeometry(11.5, 0.72, 12, 48), goldMat);
    gate.add(outerRing);
    const midRing = new THREE.Mesh(new THREE.TorusGeometry(9.2, 0.42, 10, 42), jadeGlowMat);
    gate.add(midRing);
    const innerRing = new THREE.Mesh(new THREE.TorusGeometry(7.2, 0.35, 10, 36), goldMat);
    gate.add(innerRing);

    // 8 Ancient glowing pylons around outer ring
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const pylon = new THREE.Mesh(new THREE.OctahedronGeometry(1.1, 0), jadeGlowMat);
      pylon.position.set(Math.cos(a) * 12.6, Math.sin(a) * 12.6, 0);
      gate.add(pylon);
    }

    // Shimmering portal core disc
    const portalUniforms = { uTime: { value: 0 } };
    const portalMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: portalUniforms,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          float r = length(p);
          if (r > 1.0) discard;
          float ang = atan(p.y, p.x);
          float swirl = sin(ang * 4.0 - uTime * 1.4 + r * 10.0) * 0.5 + 0.5;
          float ring = smoothstep(0.0, 0.9, r) * (1.0 - smoothstep(0.78, 1.0, r));
          vec3 col = mix(vec3(0.2, 1.0, 0.78), vec3(0.95, 0.85, 0.38), swirl * 0.45 + (1.0 - r) * 0.4);
          gl_FragColor = vec4(col, (0.28 + swirl * 0.35) * (1.0 - r * 0.65) + ring * 0.22);
        }
      `,
    });
    gate.add(new THREE.Mesh(new THREE.CircleGeometry(7.1, 40), portalMat));
    container.add(gate);

    // 2. Twin Binary Jade & Teal Worlds with Fresnel Atmosphere Halos & Glowing Tidal Stream!
    const binaryPivot = new THREE.Group();
    binaryPivot.position.set(24, 8.5, -46);
    binaryPivot.rotation.set(0.28, 0, -0.22);

    const makeFresnelAtmo = (rad, rgbVec) =>
      new THREE.Mesh(
        new THREE.SphereGeometry(rad, 28, 20),
        new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          vertexShader: `varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
          fragmentShader: `varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1.0 - max(0.0, dot(vN, vV)), 2.8); gl_FragColor = vec4(${rgbVec}, f * 0.72); }`,
        })
      );

    const jadePlanet = new THREE.Mesh(
      new THREE.SphereGeometry(6.2, 32, 24),
      new THREE.MeshStandardMaterial({
        color: 0x3ecfa6,
        roughness: 0.48,
        emissive: 0x0b4a3c,
        emissiveIntensity: 0.68,
      })
    );
    jadePlanet.position.set(-7.5, 0.8, 0);
    jadePlanet.add(makeFresnelAtmo(6.65, '0.28, 1.0, 0.78'));
    binaryPivot.add(jadePlanet);

    const jadeRing = new THREE.Mesh(
      new THREE.RingGeometry(7.8, 12.2, 64),
      new THREE.MeshBasicMaterial({ color: 0x8efae0, transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false })
    );
    jadeRing.rotation.x = Math.PI * 0.48;
    jadePlanet.add(jadeRing);

    const aquaPlanet = new THREE.Mesh(
      new THREE.SphereGeometry(4.1, 28, 20),
      new THREE.MeshStandardMaterial({
        color: 0x55d8f2,
        roughness: 0.42,
        emissive: 0x10465e,
        emissiveIntensity: 0.72,
      })
    );
    aquaPlanet.position.set(8.2, -1.2, 0);
    aquaPlanet.add(makeFresnelAtmo(4.48, '0.45, 0.92, 1.0'));
    binaryPivot.add(aquaPlanet);

    // Luminous cyan-emerald plasma tidal bridge arcing between the two binary worlds!
    const bridgeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-4.5, 1.0, 0),
      new THREE.Vector3(0.5, 2.4, 2.2),
      new THREE.Vector3(6.2, -0.8, 0),
    ]);
    const tidalBridge = new THREE.Mesh(
      new THREE.TubeGeometry(bridgeCurve, 28, 0.34, 8, false),
      new THREE.MeshBasicMaterial({
        color: 0x62ffe0,
        transparent: true,
        opacity: 0.48,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    binaryPivot.add(tidalBridge);
    container.add(binaryPivot);

    // Arching Bioluminescent Emerald Nebula Ribbon sweeping across the sky!
    const ribbonUniforms = { uTime: { value: 0 } };
    const emeraldRibbon = new THREE.Mesh(
      new THREE.PlaneGeometry(92, 18, 24, 4),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: ribbonUniforms,
        vertexShader: `uniform float uTime; varying vec2 vUv; void main(){ vUv = uv; vec3 p = position; p.y += sin(p.x * 0.08 + uTime * 0.45) * 3.2; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
        fragmentShader: `uniform float uTime; varying vec2 vUv; void main(){ float w = sin(vUv.x * 16.0 - uTime * 0.9) * 0.5 + 0.5; float v = smoothstep(0.0, 0.35, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y)); float h = smoothstep(0.0, 0.16, vUv.x) * (1.0 - smoothstep(0.84, 1.0, vUv.x)); vec3 col = mix(vec3(0.1, 0.92, 0.72), vec3(0.75, 0.95, 0.42), w * 0.55); gl_FragColor = vec4(col, v * h * (0.18 + w * 0.16)); }`,
      })
    );
    emeraldRibbon.position.set(2, 19, -58);
    container.add(emeraldRibbon);

    // 3. Floating Bioluminescent Giant Emerald Crystal Clusters all around the house!
    const crystalMat = new THREE.MeshStandardMaterial({
      color: 0x4af7c8,
      roughness: 0.2,
      metalness: 0.3,
      emissive: 0x159c78,
      emissiveIntensity: 0.85,
      flatShading: true,
    });
    const crystalMatAlt = new THREE.MeshStandardMaterial({
      color: 0x99f7ff,
      roughness: 0.22,
      metalness: 0.35,
      emissive: 0x1d7ea3,
      emissiveIntensity: 0.75,
      flatShading: true,
    });
    const crystalPositions = [
      [-26, 2.5, -22, 1.5], [10, 14, -30, 1.7], [30, -1, -18, 1.3],
      [-32, 9, -6, 1.6], [6, -3.5, -25, 1.2], [-18, -3, -32, 1.4],
      [22, 14, -24, 1.3], [-4, 6, 46, 1.8], [36, 7, 14, 1.5], [-38, 6, 20, 1.7],
    ];
    const crystals = [];
    const spireGeo = new THREE.OctahedronGeometry(1.0, 0);
    spireGeo.scale(0.55, 1.9, 0.55);
    crystalPositions.forEach(([x, y, z, sc], i) => {
      const cluster = new THREE.Group();
      const mat = i % 2 === 0 ? crystalMat : crystalMatAlt;
      const main = new THREE.Mesh(spireGeo, mat);
      cluster.add(main);
      const sideA = new THREE.Mesh(spireGeo, mat);
      sideA.scale.setScalar(0.6);
      sideA.position.set(0.65, -0.3, 0.2);
      sideA.rotation.z = -0.45;
      cluster.add(sideA);
      const sideB = new THREE.Mesh(spireGeo, mat);
      sideB.scale.setScalar(0.52);
      sideB.position.set(-0.55, -0.35, -0.25);
      sideB.rotation.z = 0.5;
      cluster.add(sideB);

      cluster.position.set(x, y, z);
      cluster.scale.setScalar(sc);
      container.add(cluster);
      crystals.push({ mesh: cluster, baseY: y, phase: i * 1.1, spd: 0.22 + (i % 4) * 0.06 });
    });

    anims.push((dt, t) => {
      portalUniforms.uTime.value = t;
      ribbonUniforms.uTime.value = t;
      outerRing.rotation.z += dt * 0.14;
      midRing.rotation.z -= dt * 0.24;
      innerRing.rotation.z += dt * 0.36;
      binaryPivot.rotation.y += dt * 0.08;
      jadePlanet.rotation.y += dt * 0.15;
      aquaPlanet.rotation.y -= dt * 0.2;
      for (const c of crystals) {
        c.mesh.rotation.y += dt * c.spd;
        c.mesh.rotation.x += dt * c.spd * 0.35;
        c.mesh.position.y = c.baseY + Math.sin(t * 0.8 + c.phase) * 0.75;
      }
    });
    this.sectorAnimators.set(1, anims);
  }

  // =========================================================================
  // SECTOR 2: SUPERNOVA CREMISI (Blazing Twin-Beam Pulsar & Volcanic Lava World)
  // =========================================================================
  buildSector2CrimsonSupernova(container) {
    const anims = [];

    // 1. Blazing Pulsar Neutron Star with Twin Sweeping Relativistic Beams!
    const pulsarGroup = new THREE.Group();
    pulsarGroup.position.set(-15, 10.5, -52);
    pulsarGroup.rotation.set(0.25, 0.1, -0.32);

    const core = new THREE.Mesh(
      new THREE.SphereGeometry(2.6, 24, 18),
      new THREE.MeshBasicMaterial({ color: 0xfff8e6 })
    );
    pulsarGroup.add(core);

    const glowShell = new THREE.Mesh(
      new THREE.SphereGeometry(4.4, 24, 18),
      new THREE.MeshBasicMaterial({
        color: 0xff7b3d,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    pulsarGroup.add(glowShell);

    const beamPivot = new THREE.Group();
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0x8ce8ff,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const beamGeo = new THREE.ConeGeometry(4.2, 34, 16, 1, true);
    const beamUp = new THREE.Mesh(beamGeo, beamMat);
    beamUp.position.y = 17.5;
    beamUp.rotation.x = Math.PI;
    beamPivot.add(beamUp);
    const beamDown = new THREE.Mesh(beamGeo, beamMat);
    beamDown.position.y = -17.5;
    beamPivot.add(beamDown);
    beamPivot.rotation.z = 0.42;
    pulsarGroup.add(beamPivot);

    // Expanding fiery supernova plasma shader accretion disk + shockwave rings!
    const pulsarDiskUniforms = { uTime: { value: 0 } };
    const pulsarDisk = new THREE.Mesh(
      new THREE.RingGeometry(4.2, 18.5, 64, 4),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: pulsarDiskUniforms,
        vertexShader: `varying vec2 vPos; void main(){ vPos = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `
          uniform float uTime;
          varying vec2 vPos;
          void main() {
            float r = length(vPos);
            float nR = clamp((r - 4.2) / 14.3, 0.0, 1.0);
            float ang = atan(vPos.y, vPos.x);
            float sw = sin(ang * 4.0 - uTime * 2.8 + nR * 22.0) * 0.5 + 0.5;
            float rings = sin(nR * 36.0 - uTime * 2.2) * 0.5 + 0.5;
            float fade = smoothstep(0.0, 0.1, nR) * pow(1.0 - smoothstep(0.25, 1.0, nR), 1.4);
            vec3 col = mix(vec3(1.0, 0.94, 0.72), vec3(1.0, 0.36, 0.14), smoothstep(0.0, 0.55, nR));
            col = mix(col, vec3(0.85, 0.16, 0.45), smoothstep(0.55, 1.0, nR));
            gl_FragColor = vec4(col, fade * (0.35 + sw * 0.45 + rings * 0.2) * 0.85);
          }
        `,
      })
    );
    pulsarDisk.rotation.x = Math.PI * 0.45;
    pulsarGroup.add(pulsarDisk);

    const shockRings = [];
    for (let i = 0; i < 3; i++) {
      const rMesh = new THREE.Mesh(
        new THREE.RingGeometry(8 + i * 4.5, 9.6 + i * 4.8, 56),
        new THREE.MeshBasicMaterial({
          color: i === 0 ? 0xffbb55 : i === 1 ? 0xff5a36 : 0xd4387a,
          transparent: true,
          opacity: 0.38 - i * 0.08,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      rMesh.rotation.set(Math.PI * 0.44 + i * 0.1, i * 0.3, 0);
      pulsarGroup.add(rMesh);
      shockRings.push(rMesh);
    }
    container.add(pulsarGroup);

    // 2. Cracked Volcanic Lava World (procedural glowing fissures canvas texture!)
    const lc = document.createElement('canvas');
    lc.width = 512;
    lc.height = 256;
    const lctx = lc.getContext('2d');
    lctx.fillStyle = '#241316';
    lctx.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 65; i++) {
      lctx.strokeStyle = i % 2 === 0 ? '#ff6a26' : '#ffd257';
      lctx.lineWidth = 1.5 + Math.random() * 4;
      lctx.beginPath();
      let px = Math.random() * 512;
      let py = Math.random() * 256;
      lctx.moveTo(px, py);
      for (let s = 0; s < 5; s++) {
        px += (Math.random() - 0.5) * 60;
        py += (Math.random() - 0.5) * 40;
        lctx.lineTo(px, py);
      }
      lctx.stroke();
    }
    const lavaTex = new THREE.CanvasTexture(lc);
    lavaTex.colorSpace = THREE.SRGBColorSpace;
    const lavaWorld = new THREE.Mesh(
      new THREE.SphereGeometry(8.8, 36, 24),
      new THREE.MeshStandardMaterial({
        map: lavaTex,
        emissiveMap: lavaTex,
        emissive: 0xff5a22,
        emissiveIntensity: 1.1,
        roughness: 0.78,
      })
    );
    lavaWorld.position.set(25, 7.2, -46);
    const lavaAtmo = new THREE.Mesh(
      new THREE.SphereGeometry(9.45, 28, 20),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexShader: `varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
        fragmentShader: `varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1.0 - max(0.0, dot(vN, vV)), 2.8); gl_FragColor = vec4(1.0, 0.45, 0.15, f * 0.72); }`,
      })
    );
    lavaWorld.add(lavaAtmo);
    container.add(lavaWorld);

    const emberRing = new THREE.Mesh(
      new THREE.RingGeometry(11.2, 18.2, 56),
      new THREE.MeshBasicMaterial({
        color: 0xff8042,
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    emberRing.rotation.set(1.32, 0.25, -0.3);
    lavaWorld.add(emberRing);

    // 3. Drifting Volcanic Basalt Shards
    const basaltMat = new THREE.MeshStandardMaterial({
      color: 0x3b2226,
      emissive: 0x6e1d0b,
      emissiveIntensity: 0.45,
      roughness: 0.9,
      flatShading: true,
    });
    const shards = [];
    const shardGeo = new THREE.DodecahedronGeometry(1.15, 0);
    const pts = [
      [-26, 2, -24], [11, 13, -32], [32, -2, -18], [-32, 8, -8],
      [4, -3.5, -26], [-18, -3, -30], [20, 15, -24], [-4, 6, 48],
    ];
    pts.forEach(([x, y, z], i) => {
      const m = new THREE.Mesh(shardGeo, basaltMat);
      m.position.set(x, y, z);
      m.scale.set(0.8 + (i % 3) * 0.35, 1.1, 0.7 + (i % 2) * 0.4);
      container.add(m);
      shards.push({ mesh: m, baseY: y, phase: i * 0.9 });
    });

    anims.push((dt, t) => {
      pulsarDiskUniforms.uTime.value = t;
      beamPivot.rotation.y += dt * 1.15;
      glowShell.scale.setScalar(1.0 + Math.sin(t * 4.5) * 0.08);
      shockRings.forEach((r, idx) => {
        r.rotation.z += dt * (0.18 + idx * 0.08);
      });
      lavaWorld.rotation.y += dt * 0.06;
      for (const s of shards) {
        s.mesh.rotation.x += dt * 0.25;
        s.mesh.rotation.y += dt * 0.35;
        s.mesh.position.y = s.baseY + Math.sin(t * 0.7 + s.phase) * 0.65;
      }
    });
    this.sectorAnimators.set(2, anims);
  }

  // =========================================================================
  // SECTOR 3: ANELLI DI DIAMANTE (Colossal Triple-Ring Ice Giant & Frozen Halo)
  // =========================================================================
  buildSector3DiamondRings(container) {
    const anims = [];

    // 1. Colossal Crystalline Ice Giant with Custom Banded Terminator Shader + Sparkling Diamond Rings!
    const iceGiant = new THREE.Group();
    iceGiant.position.set(17, 8.8, -46);
    iceGiant.rotation.set(0.32, -0.2, -0.34);

    const ic = document.createElement('canvas');
    ic.width = 512;
    ic.height = 256;
    const ictx = ic.getContext('2d');
    const iceBands = ['#c8f4ff', '#62b8e8', '#a8d8ff', '#4b7ec4', '#8ce6ff', '#7a8ee0', '#d8f8ff'];
    for (let y = 0; y < 256; y++) {
      ictx.fillStyle = iceBands[Math.floor((y / 256) * iceBands.length) % iceBands.length];
      ictx.fillRect(0, y, 512, 2);
    }
    for (let i = 0; i < 80; i++) {
      ictx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(55,100,180,0.18)';
      ictx.beginPath();
      ictx.ellipse(Math.random() * 512, Math.random() * 256, 30 + Math.random() * 70, 2 + Math.random() * 6, 0, 0, Math.PI * 2);
      ictx.fill();
    }
    const iceTex = new THREE.CanvasTexture(ic);
    iceTex.colorSpace = THREE.SRGBColorSpace;
    iceTex.wrapS = THREE.RepeatWrapping;

    const sphere = new THREE.Mesh(
      new THREE.SphereGeometry(8.5, 40, 28),
      new THREE.ShaderMaterial({
        uniforms: {
          uMap: { value: iceTex },
          uLightDir: { value: new THREE.Vector3(-0.75, 0.42, 0.5).normalize() },
        },
        vertexShader: `varying vec2 vUv; varying vec3 vNW; varying vec3 vVD; void main(){ vUv = uv; vec4 wp = modelMatrix * vec4(position,1.0); vNW = normalize(mat3(modelMatrix)*normal); vVD = normalize(cameraPosition - wp.xyz); gl_Position = projectionMatrix * viewMatrix * wp; }`,
        fragmentShader: `uniform sampler2D uMap; uniform vec3 uLightDir; varying vec2 vUv; varying vec3 vNW; varying vec3 vVD; void main(){ vec3 alb = texture2D(uMap, vUv).rgb; float ndl = dot(normalize(vNW), normalize(uLightDir)); float lit = smoothstep(-0.22, 0.58, ndl); float fres = pow(1.0 - max(0.0, dot(normalize(vNW), normalize(vVD))), 3.0); vec3 col = alb * (0.14 + 0.94 * lit) + vec3(0.55, 0.92, 1.0) * fres * (0.3 + 0.7 * lit); gl_FragColor = vec4(col, 1.0); }`,
      })
    );
    iceGiant.add(sphere);

    const iceAtmo = new THREE.Mesh(
      new THREE.SphereGeometry(9.15, 28, 20),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexShader: `varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
        fragmentShader: `varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1.0 - max(0.0, dot(vN, vV)), 3.0); gl_FragColor = vec4(0.62, 0.94, 1.0, f * 0.65); }`,
      })
    );
    iceGiant.add(iceAtmo);

    // Sparkling Triple Diamond-Ice Ring Shader (Cassini + Encke gaps + diamond shimmer!)
    const dRingUniforms = { uTime: { value: 0 } };
    const diamondRings = new THREE.Mesh(
      new THREE.RingGeometry(10.8, 25.6, 72),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: dRingUniforms,
        vertexShader: `varying vec2 vPos; void main(){ vPos = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `
          uniform float uTime;
          varying vec2 vPos;
          void main() {
            float r = length(vPos);
            float t = clamp((r - 10.8) / 14.8, 0.0, 1.0);
            float ang = atan(vPos.y, vPos.x);
            float bands = 0.55 + 0.25 * sin(t * 78.0) + 0.2 * sin(t * 170.0);
            float gap1 = 1.0 - smoothstep(0.28, 0.30, t) * (1.0 - smoothstep(0.34, 0.36, t)) * 0.92;
            float gap2 = 1.0 - smoothstep(0.66, 0.68, t) * (1.0 - smoothstep(0.72, 0.74, t)) * 0.92;
            float edge = smoothstep(0.0, 0.06, t) * (1.0 - smoothstep(0.92, 1.0, t));
            float sparkle = pow(sin(ang * 42.0 + t * 90.0 - uTime * 2.4) * 0.5 + 0.5, 10.0) * 0.55;
            vec3 col = mix(vec3(0.82, 0.97, 1.0), vec3(0.68, 0.78, 1.0), t) + vec3(1.0) * sparkle;
            gl_FragColor = vec4(col, edge * bands * gap1 * gap2 * 0.82);
          }
        `,
      })
    );
    diamondRings.rotation.x = Math.PI * 0.5;
    iceGiant.add(diamondRings);
    container.add(iceGiant);

    // 2. Frozen Dyson Halo Megastructure encircling a Frost-White Star (Left Vista)
    const haloGroup = new THREE.Group();
    haloGroup.position.set(-22, 11, -56);
    haloGroup.rotation.set(0.35, 0.4, 0.18);

    const frostStar = new THREE.Mesh(
      new THREE.SphereGeometry(3.4, 24, 18),
      new THREE.MeshBasicMaterial({ color: 0xeaf9ff })
    );
    haloGroup.add(frostStar);

    const haloMat = new THREE.MeshStandardMaterial({
      color: 0xbce6ff,
      roughness: 0.25,
      metalness: 0.72,
      emissive: 0x2a6699,
      emissiveIntensity: 0.5,
    });
    const haloRingA = new THREE.Mesh(new THREE.TorusGeometry(9.8, 0.55, 10, 48), haloMat);
    haloGroup.add(haloRingA);
    const haloRingB = new THREE.Mesh(new THREE.TorusGeometry(13.2, 0.32, 10, 48), haloMat);
    haloRingB.rotation.x = Math.PI * 0.42;
    haloGroup.add(haloRingB);
    container.add(haloGroup);

    // 3. Shimmering Floating Icebergs & Frozen Comets
    const iceMat = new THREE.MeshStandardMaterial({
      color: 0xdaf6ff,
      roughness: 0.18,
      metalness: 0.2,
      emissive: 0x3b8ec4,
      emissiveIntensity: 0.55,
      flatShading: true,
    });
    const tailMat = new THREE.MeshBasicMaterial({
      color: 0x99e8ff,
      transparent: true,
      opacity: 0.35,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const comets = [];
    const iceGeo = new THREE.IcosahedronGeometry(1.15, 0);
    const tailGeo = new THREE.ConeGeometry(0.95, 6.5, 8, 1, true);
    tailGeo.rotateZ(-Math.PI / 2);
    const pts = [
      [-26, 3, -24], [8, 14, -30], [32, 0, -20], [-30, 8, -8],
      [-14, -3, -28], [22, 15, -24], [-6, 6, 48], [36, 9, 16],
    ];
    pts.forEach(([x, y, z], i) => {
      const g = new THREE.Group();
      const rock = new THREE.Mesh(iceGeo, iceMat);
      g.add(rock);
      if (i % 2 === 0) {
        const tail = new THREE.Mesh(tailGeo, tailMat);
        tail.position.x = -3.4;
        g.add(tail);
      }
      g.position.set(x, y, z);
      g.scale.setScalar(0.85 + (i % 3) * 0.28);
      container.add(g);
      comets.push({ mesh: g, baseY: y, phase: i * 1.2 });
    });

    anims.push((dt, t) => {
      dRingUniforms.uTime.value = t;
      sphere.rotation.y += dt * 0.05;
      haloRingA.rotation.z += dt * 0.22;
      haloRingB.rotation.y += dt * 0.16;
      for (const c of comets) {
        c.mesh.rotation.y += dt * 0.15;
        c.mesh.position.y = c.baseY + Math.sin(t * 0.8 + c.phase) * 0.7;
      }
    });
    this.sectorAnimators.set(3, anims);
  }

  // =========================================================================
  // SECTOR 4: CULLA DORATA (Radiant Golden Dyson Sphere & Twin Colliding Galaxies)
  // =========================================================================
  buildSector4GoldenCradle(container) {
    const anims = [];

    // 1. Radiant Golden Dyson Sphere with Animated Incandescent Solar Granulation Shader!
    const dyson = new THREE.Group();
    dyson.position.set(-15, 10.5, -50);

    const starUniforms = { uTime: { value: 0 } };
    const star = new THREE.Mesh(
      new THREE.SphereGeometry(4.6, 32, 24),
      new THREE.ShaderMaterial({
        uniforms: starUniforms,
        vertexShader: `varying vec3 vPos; void main(){ vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `
          uniform float uTime;
          varying vec3 vPos;
          void main() {
            float g1 = sin(vPos.x * 2.4 + uTime * 1.1) * cos(vPos.y * 2.6 - uTime * 0.9) * sin(vPos.z * 2.5 + uTime * 0.8);
            float g2 = sin(vPos.x * 5.2 - uTime * 1.8) * sin(vPos.y * 5.0 + vPos.z * 4.8);
            float heat = 0.5 + 0.35 * g1 + 0.15 * g2;
            vec3 col = mix(vec3(1.0, 0.72, 0.24), vec3(1.0, 0.98, 0.88), clamp(heat, 0.0, 1.0));
            gl_FragColor = vec4(col, 1.0);
          }
        `,
      })
    );
    dyson.add(star);
    const corona = new THREE.Mesh(
      new THREE.SphereGeometry(6.4, 24, 18),
      new THREE.MeshBasicMaterial({
        color: 0xffd166,
        transparent: true,
        opacity: 0.36,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    dyson.add(corona);

    const dysonGold = new THREE.MeshStandardMaterial({
      color: 0xf7cf6d,
      roughness: 0.18,
      metalness: 0.92,
      emissive: 0x6b460e,
      emissiveIntensity: 0.62,
    });
    const nodeGlowMat = new THREE.MeshBasicMaterial({ color: 0xfff5c4 });
    const dRing1 = new THREE.Mesh(new THREE.TorusGeometry(8.8, 0.45, 10, 48), dysonGold);
    const dRing2 = new THREE.Mesh(new THREE.TorusGeometry(11.4, 0.38, 10, 48), dysonGold);
    const dRing3 = new THREE.Mesh(new THREE.TorusGeometry(14.0, 0.32, 10, 48), dysonGold);
    // Glowing solar collector nodes studded along the 3 Dyson rings!
    for (const [ring, rad] of [[dRing1, 8.8], [dRing2, 11.4], [dRing3, 14.0]]) {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const node = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 0), nodeGlowMat);
        node.position.set(Math.cos(a) * rad, Math.sin(a) * rad, 0);
        ring.add(node);
      }
    }
    dRing1.rotation.set(0.6, 0.2, 0);
    dRing2.rotation.set(-0.5, 0.9, 0.4);
    dRing3.rotation.set(1.1, -0.4, 0.8);
    dyson.add(dRing1, dRing2, dRing3);
    container.add(dyson);

    // 2. Twin Colliding Spiral Galaxies (Right Vista)
    const pairGroup = new THREE.Group();
    pairGroup.position.set(24, 9.5, -48);
    const starTex = createSoftStarTexture(false);
    const makeMiniGalaxy = (cCore, cArm, offset, tilt) => {
      const cnt = 850;
      const pos = new Float32Array(cnt * 3);
      const col = new Float32Array(cnt * 3);
      const aCol = new THREE.Color(cCore);
      const bCol = new THREE.Color(cArm);
      for (let i = 0; i < cnt; i++) {
        const arm = i % 3;
        const r = Math.pow(Math.random(), 1.35) * 14;
        const ang = (arm / 3) * Math.PI * 2 + r * 0.48 + (Math.random() - 0.5) * 0.5;
        pos[i * 3] = Math.cos(ang) * r;
        pos[i * 3 + 1] = (Math.random() - 0.5) * 1.1;
        pos[i * 3 + 2] = Math.sin(ang) * r;
        const cc = aCol.clone().lerp(bCol, r / 14);
        col[i * 3] = cc.r;
        col[i * 3 + 1] = cc.g;
        col[i * 3 + 2] = cc.b;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      const pts = new THREE.Points(
        g,
        new THREE.PointsMaterial({
          size: 0.95,
          map: starTex,
          vertexColors: true,
          transparent: true,
          opacity: 0.92,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      pts.position.set(...offset);
      pts.rotation.set(...tilt);
      return pts;
    };
    const galA = makeMiniGalaxy('#fff6d6', '#ff99cc', [-6, 2, 0], [0.95, 0.3, -0.4]);
    const galB = makeMiniGalaxy('#ffe08c', '#b37dff', [7.5, -2.5, 3], [0.75, -0.45, 0.3]);
    // Luminous arched golden star-stream bridge linking the two colliding galaxies!
    const galBridgeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-6, 2, 0),
      new THREE.Vector3(1.0, 5.2, 2.5),
      new THREE.Vector3(7.5, -2.5, 3),
    ]);
    const galBridge = new THREE.Mesh(
      new THREE.TubeGeometry(galBridgeCurve, 28, 0.45, 8, false),
      new THREE.MeshBasicMaterial({
        color: 0xffe4a3,
        transparent: true,
        opacity: 0.38,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    pairGroup.add(galA, galB, galBridge);
    container.add(pairGroup);

    // 3. Floating Gilded Monoliths & Celestial Rings
    const monoGeo = new THREE.BoxGeometry(0.9, 3.2, 0.35);
    const ringMiniGeo = new THREE.TorusGeometry(1.4, 0.08, 8, 24);
    const monos = [];
    const pts = [
      [-24, 2, -22], [10, 14, -30], [32, -1, -20], [-30, 8, -8],
      [-14, -3, -28], [20, 15, -26], [-2, 6, 48],
    ];
    pts.forEach(([x, y, z], i) => {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(monoGeo, dysonGold));
      const r = new THREE.Mesh(ringMiniGeo, dysonGold);
      r.rotation.x = Math.PI / 2;
      g.add(r);
      g.position.set(x, y, z);
      container.add(g);
      monos.push({ mesh: g, baseY: y, phase: i * 1.1 });
    });

    anims.push((dt, t) => {
      starUniforms.uTime.value = t;
      dRing1.rotation.z += dt * 0.25;
      dRing1.rotation.x += dt * 0.1;
      dRing2.rotation.y -= dt * 0.22;
      dRing3.rotation.x -= dt * 0.14;
      corona.scale.setScalar(1.0 + Math.sin(t * 2.5) * 0.06);
      galA.rotation.y += dt * 0.07;
      galB.rotation.y -= dt * 0.08;
      for (const m of monos) {
        m.mesh.rotation.y += dt * 0.24;
        m.mesh.position.y = m.baseY + Math.sin(t * 0.75 + m.phase) * 0.7;
      }
    });
    this.sectorAnimators.set(4, anims);
  }

  // 1. Pre-baked High-Speed Deep Cosmos Sky Dome (Texture swapped live per sector!)
  createDeepSpaceMilkyWaySky() {
    this.skyMat = new THREE.MeshBasicMaterial({
      map: null,
      side: THREE.BackSide,
      depthWrite: false,
      color: new THREE.Color(0xffffff),
    });
    const geo = new THREE.SphereGeometry(220, 32, 20);
    this.group.add(new THREE.Mesh(geo, this.skyMat));
  }

  // 2. Crisp Multi-Scale Twinkling Stars + Batched Diffraction-Spiked Hero Stars (2 draw calls total!)
  createStarfield() {
    const count = 1050;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);

    // Astronomical spectral star colors (O/B blue, A white, F/G cream, K gold, M coral)
    const palette = [
      new THREE.Color('#ffffff'),
      new THREE.Color('#e8f2ff'),
      new THREE.Color('#c2dcff'),
      new THREE.Color('#fff2d4'),
      new THREE.Color('#ffd9a0'),
      new THREE.Color('#ffbe99'),
    ];

    for (let i = 0; i < count; i++) {
      const u = Math.random();
      const v = Math.random();
      const theta = 2 * Math.PI * u;
      let phi = Math.acos(2 * v - 1);

      // Concentrate 40% of stars gently along the Milky Way band for realism!
      if (i % 5 < 2) {
        phi = Math.PI * 0.5 + (Math.random() - 0.5) * 0.65;
      }

      const r = 140 + Math.random() * 62;
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi);
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      const c = palette[Math.floor(Math.random() * palette.length)];
      const brightness = 0.65 + Math.random() * 0.35;
      colors[i * 3] = c.r * brightness;
      colors[i * 3 + 1] = c.g * brightness;
      colors[i * 3 + 2] = c.b * brightness;

      sizes[i] = 1.1 + Math.pow(Math.random(), 3.2) * 5.2;
      phases[i] = Math.random() * Math.PI * 2;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

    this.starUniforms = { uTime: { value: 0 } };
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: this.starUniforms,
      vertexShader: `
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aPhase;
        uniform float uTime;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vColor = aColor;
          vAlpha = 0.65 + 0.35 * sin(uTime * (1.1 + aPhase * 0.25) + aPhase * 5.0);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize * (240.0 / max(45.0, -mv.z));
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vec2 p = gl_PointCoord - vec2(0.5);
          float d2 = dot(p, p);
          if (d2 > 0.25) discard;
          float falloff = 1.0 - d2 * 4.0;
          gl_FragColor = vec4(vColor, falloff * falloff * vAlpha);
        }
      `,
    });

    this.stars = new THREE.Points(geo, mat);
    this.group.add(this.stars);

    // 32 Bright Hero Stars merged into ONE single Points draw call (was 32 separate Sprite draw calls!)
    const spikeTex = createSoftStarTexture(true);
    const heroCols = [
      new THREE.Color('#ffffff'),
      new THREE.Color('#cce6ff'),
      new THREE.Color('#ffe9ba'),
      new THREE.Color('#ffd4c2'),
    ];
    const hCount = 32;
    const hPos = new Float32Array(hCount * 3);
    const hCol = new Float32Array(hCount * 3);
    for (let i = 0; i < hCount; i++) {
      const a = (i / hCount) * Math.PI * 2 + Math.random() * 0.3;
      const elev = (Math.random() - 0.25) * 1.1;
      const dist = 128 + Math.random() * 35;
      hPos[i * 3] = Math.cos(a) * Math.cos(elev) * dist;
      hPos[i * 3 + 1] = Math.sin(elev) * dist;
      hPos[i * 3 + 2] = Math.sin(a) * Math.cos(elev) * dist;
      const hc = heroCols[i % heroCols.length];
      hCol[i * 3] = hc.r;
      hCol[i * 3 + 1] = hc.g;
      hCol[i * 3 + 2] = hc.b;
    }
    const heroGeo = new THREE.BufferGeometry();
    heroGeo.setAttribute('position', new THREE.BufferAttribute(hPos, 3));
    heroGeo.setAttribute('color', new THREE.BufferAttribute(hCol, 3));
    const heroPts = new THREE.Points(
      heroGeo,
      new THREE.PointsMaterial({
        size: 4.4,
        map: spikeTex,
        vertexColors: true,
        transparent: true,
        opacity: 0.82,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.group.add(heroPts);
  }

  // 3. Cinematic Gargantua-Style Doppler-Beamed Black Hole
  createBlackHole(target = this.group) {
    this.blackHoleGroup = new THREE.Group();
    this.blackHoleGroup.position.set(-14.5, 10.2, -58);
    this.blackHoleGroup.rotation.set(0.22, 0.16, -0.2);

    // Pure pitch-black Event Horizon shadow
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(5.6, 32, 24),
      new THREE.MeshBasicMaterial({ color: 0x010103 })
    );
    this.blackHoleGroup.add(core);

    // Razor-sharp incandescent Einstein Photon Ring Fresnel rim
    const haloMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vView;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vNormal = normalize(normalMatrix * normal);
          vView = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        varying vec3 vNormal;
        varying vec3 vView;
        void main() {
          float f = 1.0 - max(0.0, dot(vNormal, vView));
          float sharp = pow(f, 5.0);
          float soft = pow(f, 2.2) * 0.45;
          vec3 col = mix(vec3(1.0, 0.56, 0.2), vec3(1.0, 0.97, 0.85), sharp);
          gl_FragColor = vec4(col, clamp(sharp * 1.25 + soft, 0.0, 1.0));
        }
      `,
    });
    this.blackHoleGroup.add(new THREE.Mesh(new THREE.SphereGeometry(6.28, 32, 24), haloMat));

    // Doppler-Beamed Multi-Filament Accretion Disk
    const diskGeo = new THREE.RingGeometry(6.05, 20.5, 44, 1);
    this.diskUniforms = {
      uTime: { value: 0 },
      uBloom: { value: this.bloomStrength || 0 },
    };
    const diskMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: this.diskUniforms,
      vertexShader: `
        varying vec2 vPos;
        void main() {
          vPos = position.xy;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uBloom;
        varying vec2 vPos;

        void main() {
          float r = length(vPos);
          float normR = clamp((r - 6.05) / 14.45, 0.0, 1.0);
          float angle = atan(vPos.y, vPos.x);

          // Multi-frequency differential Keplerian plasma streams
          float speed = 1.65 / (0.35 + normR);
          float f1 = sin(angle * 2.0 - uTime * speed * 0.65 + normR * 18.0) * 0.5 + 0.5;
          float f2 = sin(angle * 5.0 - uTime * speed * 0.95 - normR * 29.0) * 0.5 + 0.5;
          float f3 = sin(angle * 11.0 - uTime * speed * 1.25 + normR * 44.0) * 0.5 + 0.5;
          float rings = 0.62 + 0.38 * sin(normR * 42.0 - uTime * 1.2);
          float density = (0.34 + 0.36 * f1 + 0.2 * f2 + 0.1 * f3) * rings;

          // Relativistic Doppler beaming (approaching left side shines hotter/brighter!)
          float doppler = 0.72 + 0.45 * clamp(-vPos.x / max(6.0, r), -1.0, 1.0);

          float innerFade = smoothstep(0.0, 0.08, normR);
          float outerFade = pow(1.0 - smoothstep(0.18, 1.0, normR), 1.45);
          float alpha = innerFade * outerFade * density * (1.05 + uBloom * 0.45);

          vec3 whiteHot = vec3(1.0, 0.97, 0.86);
          vec3 goldAmber = vec3(1.0, 0.62, 0.22);
          vec3 deepRust = vec3(0.74, 0.24, 0.16);
          vec3 outerViolet = vec3(0.45, 0.18, 0.55);

          vec3 col = mix(whiteHot, goldAmber, smoothstep(0.0, 0.32, normR));
          col = mix(col, deepRust, smoothstep(0.32, 0.68, normR));
          col = mix(col, outerViolet, smoothstep(0.68, 1.0, normR));
          col *= doppler * (1.0 + uBloom * 0.38);

          gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.96));
        }
      `,
    });

    const disk = new THREE.Mesh(diskGeo, diskMat);
    disk.rotation.x = Math.PI * 0.465;
    this.blackHoleGroup.add(disk);

    // Gravitational Lensing Bent Upper & Lower Disk Halos (classic Interstellar arch!)
    const archGeo = new THREE.RingGeometry(5.75, 11.6, 44, 1);
    const archMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: this.diskUniforms,
      vertexShader: `
        varying vec2 vPos;
        void main() {
          vPos = position.xy;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uBloom;
        varying vec2 vPos;
        void main() {
          float r = length(vPos);
          float normR = clamp((r - 5.75) / 5.85, 0.0, 1.0);
          float angle = atan(vPos.y, vPos.x);
          float topBottom = pow(abs(sin(angle)), 1.55);
          float doppler = 0.78 + 0.32 * (-cos(angle));
          float fade = smoothstep(0.0, 0.12, normR) * pow(1.0 - smoothstep(0.2, 1.0, normR), 1.5);
          float fil = 0.68 + 0.32 * sin(normR * 24.0 - uTime * 1.1 + angle * 3.0);
          vec3 col = mix(vec3(1.0, 0.94, 0.74), vec3(0.95, 0.44, 0.18), normR) * doppler;
          gl_FragColor = vec4(col * (1.0 + uBloom * 0.45), fade * topBottom * fil * 0.72);
        }
      `,
    });
    this.blackHoleGroup.add(new THREE.Mesh(archGeo, archMat));

    target.add(this.blackHoleGroup);
  }

  // 4. Photorealistic Storm-Banded Ringed Gas Giant + Sunlit Terminator + Moons
  createRingedGasGiant(target = this.group) {
    this.planetGroup = new THREE.Group();
    this.planetGroup.position.set(27.5, 8.2, -48);
    this.planetGroup.rotation.set(0.24, 0, -0.34);

    // High-detail 512x256 turbulent gas giant texture with swirling bands & storm oval
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    const bandPalette = [
      '#e9c498', '#d48d63', '#f4d9b4', '#b96452', '#e0a272',
      '#8f4f5c', '#edd0a6', '#cc7a5b', '#d9a477', '#a85a5e',
    ];
    for (let y = 0; y < 256; y++) {
      const fy = (y / 256) * bandPalette.length;
      const idx = Math.floor(fy) % bandPalette.length;
      ctx.fillStyle = bandPalette[idx];
      ctx.fillRect(0, y, 512, 2);
    }
    for (let i = 0; i < 120; i++) {
      ctx.fillStyle = i % 3 === 0 ? 'rgba(255,244,225,0.16)' : i % 3 === 1 ? 'rgba(115,52,48,0.15)' : 'rgba(220,152,96,0.14)';
      ctx.beginPath();
      ctx.ellipse(
        Math.random() * 512,
        Math.random() * 256,
        22 + Math.random() * 68,
        2 + Math.random() * 6,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
    const stormGrad = ctx.createRadialGradient(210, 155, 4, 210, 155, 28);
    stormGrad.addColorStop(0, 'rgba(245, 165, 102, 0.85)');
    stormGrad.addColorStop(0.55, 'rgba(196, 86, 62, 0.72)');
    stormGrad.addColorStop(1, 'rgba(196, 86, 62, 0)');
    ctx.fillStyle = stormGrad;
    ctx.beginPath();
    ctx.ellipse(210, 155, 28, 15, 0, 0, Math.PI * 2);
    ctx.fill();

    const planetTex = new THREE.CanvasTexture(canvas);
    planetTex.colorSpace = THREE.SRGBColorSpace;
    planetTex.wrapS = THREE.RepeatWrapping;

    // Custom realistic planet shader with sunlit crescent terminator & warm atmospheric limb scattering!
    const planetMat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: planetTex },
        uLightDir: { value: new THREE.Vector3(-0.78, 0.36, 0.52).normalize() },
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormalWorld;
        varying vec3 vViewDir;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vNormalWorld = normalize(mat3(modelMatrix) * normal);
          vViewDir = normalize(cameraPosition - wp.xyz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform sampler2D uMap;
        uniform vec3 uLightDir;
        varying vec2 vUv;
        varying vec3 vNormalWorld;
        varying vec3 vViewDir;
        void main() {
          vec3 albedo = texture2D(uMap, vUv).rgb;
          float ndl = dot(normalize(vNormalWorld), normalize(uLightDir));
          float lit = smoothstep(-0.22, 0.55, ndl);
          // Warm amber sunset band right along the day/night terminator!
          float term = exp(-pow((ndl + 0.04) * 5.2, 2.0));
          float fresnel = pow(1.0 - max(0.0, dot(normalize(vNormalWorld), normalize(vViewDir))), 3.4);

          vec3 col = albedo * (0.09 + 0.96 * lit);
          col += vec3(0.42, 0.18, 0.10) * term * 0.45;
          col += vec3(0.95, 0.76, 0.58) * fresnel * (0.18 + 0.75 * lit);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    this.planetMesh = new THREE.Mesh(new THREE.SphereGeometry(9.3, 28, 20), planetMat);
    this.planetGroup.add(this.planetMesh);

    // Subtle Rayleigh atmosphere outer halo
    const atmoMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vView;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vNormal = normalize(normalMatrix * normal);
          vView = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        varying vec3 vNormal;
        varying vec3 vView;
        void main() {
          float f = pow(1.0 - max(0.0, dot(vNormal, vView)), 3.2);
          gl_FragColor = vec4(1.0, 0.78, 0.58, f * 0.48);
        }
      `,
    });
    this.planetGroup.add(new THREE.Mesh(new THREE.SphereGeometry(9.9, 22, 16), atmoMat));

    // High-detail Cassini-Division Multi-Band Rings
    const ringGeo = new THREE.RingGeometry(12.0, 23.2, 48);
    const ringMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: `
        varying vec2 vPos;
        void main() {
          vPos = position.xy;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec2 vPos;
        void main() {
          float r = length(vPos);
          float t = clamp((r - 12.0) / 11.2, 0.0, 1.0);
          float micro = 0.55 + 0.28 * sin(t * 74.0) + 0.17 * sin(t * 165.0);
          // Cassini division gap + Encke micro-gap
          float cassini = 1.0 - smoothstep(0.55, 0.58, t) * (1.0 - smoothstep(0.64, 0.67, t)) * 0.92;
          float encke = 1.0 - smoothstep(0.84, 0.85, t) * (1.0 - smoothstep(0.865, 0.875, t)) * 0.72;
          float edge = smoothstep(0.0, 0.07, t) * (1.0 - smoothstep(0.9, 1.0, t));
          vec3 innerCol = vec3(0.95, 0.86, 0.72);
          vec3 midCol = vec3(0.84, 0.69, 0.62);
          vec3 outerCol = vec3(0.68, 0.62, 0.74);
          vec3 col = t < 0.55 ? mix(innerCol, midCol, t / 0.55) : mix(midCol, outerCol, (t - 0.55) / 0.45);
          // Subtle shadow behind the planet on right-back quadrant
          float planetShadow = 1.0 - smoothstep(0.35, 0.72, vPos.x / max(12.0, r)) * smoothstep(-0.3, 0.4, -vPos.y / max(12.0, r)) * 0.78;
          gl_FragColor = vec4(col * planetShadow, edge * micro * cassini * encke * 0.78);
        }
      `,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI * 0.5;
    this.planetGroup.add(ring);

    // Cratered Orbiting Moon
    this.moonPivot = new THREE.Group();
    const moonGeo = new THREE.IcosahedronGeometry(1.55, 3);
    const mPos = moonGeo.attributes.position;
    for (let i = 0; i < mPos.count; i++) {
      const vx = mPos.getX(i);
      const vy = mPos.getY(i);
      const vz = mPos.getZ(i);
      const crater = 1.0 + 0.05 * Math.sin(vx * 5.2 + vy * 4.1) * Math.cos(vz * 4.8);
      mPos.setXYZ(i, vx * crater, vy * crater, vz * crater);
    }
    moonGeo.computeVertexNormals();
    const moon = new THREE.Mesh(
      moonGeo,
      new THREE.MeshStandardMaterial({
        color: 0xd8d0c4,
        roughness: 0.94,
        emissive: 0x1b1d28,
        emissiveIntensity: 0.25,
      })
    );
    moon.position.set(17.5, 2.4, 0);
    this.moonPivot.add(moon);
    this.planetGroup.add(this.moonPivot);

    // Distant ocean-ice planet outside West/South-West window
    const icePlanet = new THREE.Mesh(
      new THREE.SphereGeometry(7.6, 36, 26),
      new THREE.MeshStandardMaterial({
        color: 0x6ec3d8,
        roughness: 0.65,
        emissive: 0x133346,
        emissiveIntensity: 0.45,
      })
    );
    icePlanet.position.set(-56, 13.5, 18);
    target.add(icePlanet);

    // Distant twilight-lavender ringed planet visible right through the transparent South Airlock Door!
    const southPlanetGroup = new THREE.Group();
    southPlanetGroup.position.set(-2.5, 6.2, 58);
    const southPlanet = new THREE.Mesh(
      new THREE.SphereGeometry(8.6, 40, 28),
      new THREE.MeshStandardMaterial({
        color: 0xa77ee0,
        roughness: 0.72,
        emissive: 0x261542,
        emissiveIntensity: 0.48,
      })
    );
    southPlanetGroup.add(southPlanet);
    const southRing = new THREE.Mesh(
      new THREE.RingGeometry(11.0, 15.8, 72),
      new THREE.MeshBasicMaterial({
        color: 0xdec2ff,
        transparent: true,
        opacity: 0.36,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    southRing.rotation.set(1.22, 0.25, -0.35);
    southPlanetGroup.add(southRing);
    target.add(southPlanetGroup);

    target.add(this.planetGroup);
  }

  // 5. Andromeda-Style Tilted Realistic Spiral Galaxy
  createSpiralGalaxy(target = this.group) {
    this.galaxyGroup = new THREE.Group();
    this.galaxyGroup.position.set(-48, 17, -30);
    this.galaxyGroup.rotation.set(0.75, 0.38, -0.44);

    const count = 800;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);

    const coreCol = new THREE.Color('#fff5d6');
    const midCol = new THREE.Color('#c892ff');
    const outerCol = new THREE.Color('#66dcff');
    const pinkKnot = new THREE.Color('#ff88c2');

    for (let i = 0; i < count; i++) {
      const arm = i % 4;
      const radius = Math.pow(Math.random(), 1.45) * 20.0;
      const spin = radius * 0.44;
      const angle = (arm / 4) * Math.PI * 2 + spin + (Math.random() - 0.5) * (0.45 + radius * 0.025);
      const spread = (Math.random() - 0.5) * (0.35 + radius * 0.12);

      positions[i * 3] = Math.cos(angle) * radius + spread;
      positions[i * 3 + 1] = (Math.random() - 0.5) * (1.35 * Math.exp(-radius * 0.09));
      positions[i * 3 + 2] = Math.sin(angle) * radius + spread;

      const t = radius / 20.0;
      const col = coreCol.clone();
      if (t < 0.38) col.lerp(midCol, t / 0.38);
      else col.copy(midCol).lerp(outerCol, (t - 0.38) / 0.62);
      if (i % 19 === 0 && t > 0.25) col.lerp(pinkKnot, 0.65);

      colors[i * 3] = col.r;
      colors[i * 3 + 1] = col.g;
      colors[i * 3 + 2] = col.b;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const starTex = createSoftStarTexture(false);
    const mat = new THREE.PointsMaterial({
      size: 0.92,
      map: starTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.galaxyPoints = new THREE.Points(geo, mat);
    this.galaxyGroup.add(this.galaxyPoints);

    // Warm Luminous Galactic Core Bulge
    const coreCanvas = document.createElement('canvas');
    coreCanvas.width = 128;
    coreCanvas.height = 128;
    const ctx = coreCanvas.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 3, 64, 64, 62);
    g.addColorStop(0, 'rgba(255, 250, 230, 0.98)');
    g.addColorStop(0.28, 'rgba(255, 218, 165, 0.55)');
    g.addColorStop(0.6, 'rgba(195, 138, 255, 0.22)');
    g.addColorStop(1, 'rgba(100, 180, 255, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: new THREE.CanvasTexture(coreCanvas),
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    sprite.scale.set(12.5, 12.5, 1);
    this.galaxyGroup.add(sprite);

    target.add(this.galaxyGroup);
  }

  // 6. Distant Silhouetted Orbital Relay Station outside North-East window
  createDistantOrbitalStation(target = this.group) {
    this.relayStation = new THREE.Group();
    this.relayStation.position.set(16.5, 2.2, -36);
    this.relayStation.rotation.set(0.18, -0.45, 0.22);

    const hullMat = new THREE.MeshStandardMaterial({ color: 0x7e8ea3, roughness: 0.45, metalness: 0.72 });
    const panelMat = new THREE.MeshStandardMaterial({
      color: 0x1d3f6b,
      roughness: 0.25,
      metalness: 0.6,
      emissive: 0x0a1e38,
      emissiveIntensity: 0.5,
    });

    // Central spine & rotating habitat torus
    const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 4.6, 12), hullMat);
    this.relayStation.add(spine);

    this.stationHabRing = new THREE.Group();
    const habTorus = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.2, 10, 28), hullMat);
    habTorus.rotation.x = Math.PI / 2;
    this.stationHabRing.add(habTorus);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 2.8), hullMat);
      spoke.rotation.y = a;
      this.stationHabRing.add(spoke);
    }
    mergeStaticGroup(this.stationHabRing, { freezeMatrices: false });
    this.relayStation.add(this.stationHabRing);

    // Twin solar wings
    for (const sx of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.04, 0.75), panelMat);
      wing.position.set(sx * 1.9, 1.6, 0);
      this.relayStation.add(wing);
    }

    // Blinking navigation beacons
    this.stationBeaconRed = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xff5a5a })
    );
    this.stationBeaconRed.position.set(0, 2.35, 0);
    this.relayStation.add(this.stationBeaconRed);

    this.stationBeaconCyan = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0x6bf5ff })
    );
    this.stationBeaconCyan.position.set(0, -2.35, 0);
    this.relayStation.add(this.stationBeaconCyan);

    mergeStaticGroup(this.relayStation, {
      exclude: new Set([this.stationHabRing, this.stationBeaconRed, this.stationBeaconCyan]),
      freezeMatrices: false,
    });

    target.add(this.relayStation);
  }

  createDriftingAsteroids(target = this.group) {
    this.asteroids = [];
    const rockMat = new THREE.MeshStandardMaterial({
      color: 0x736d7c,
      roughness: 0.92,
      flatShading: true,
    });

    const configs = [
      { pos: [-26, 2.5, -24], scale: 1.05, speed: 0.24 },
      { pos: [11, 13.5, -34], scale: 1.55, speed: 0.17 },
      { pos: [34, -1.5, -18], scale: 0.9, speed: 0.28 },
      { pos: [-32, 8.0, -8], scale: 1.25, speed: 0.2 },
      { pos: [5, -3.5, -28], scale: 0.85, speed: 0.25 },
      { pos: [-18, -2.8, -32], scale: 1.15, speed: 0.19 },
      { pos: [24, 15.2, -26], scale: 0.95, speed: 0.26 },
    ];

    for (const cfg of configs) {
      const geo = new THREE.DodecahedronGeometry(cfg.scale, 1);
      const posAttr = geo.attributes.position;
      for (let i = 0; i < posAttr.count; i++) {
        const vx = posAttr.getX(i);
        const vy = posAttr.getY(i);
        const vz = posAttr.getZ(i);
        const bump = 0.82 + 0.3 * Math.sin(vx * 3.1 + vy * 2.7 + vz * 1.9);
        posAttr.setXYZ(i, vx * bump, vy * bump, vz * bump);
      }
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, rockMat);
      mesh.position.set(...cfg.pos);
      target.add(mesh);
      this.asteroids.push({
        mesh,
        basePos: new THREE.Vector3(...cfg.pos),
        speed: cfg.speed,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  // =========================================================================
  // 7. LIVE 3D CHILL COSMIC EVENTS (Meteors, Cargo Fleet, Cosmic Aurora)
  // =========================================================================
  createEventVisualSystems() {
    // --- A. Shooting Stars / Meteor Shower Pool (Zero per-meteor material allocation!) ---
    this.meteors = [];
    this.meteorPool = [];
    this.meteorTimer = 0;
    this.meteorGroup = new THREE.Group();
    this.meteorGeo = new THREE.ConeGeometry(0.16, 5.2, 5);
    this.meteorGeo.rotateZ(-Math.PI * 0.34);
    this.meteorMats = [0x9cf7ff, 0xffe899, 0xe0b5ff, 0xffffff].map(
      (col) =>
        new THREE.MeshBasicMaterial({
          color: col,
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
    );
    this.group.add(this.meteorGroup);

    // --- B. Sleek 3D Cargo Freighter Convoy ---
    this.freighters = [];
    this.freighterGroup = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const ship = this.createCargoShipMesh(i);
      ship.visible = false;
      this.freighterGroup.add(ship);
      this.freighters.push({
        mesh: ship,
        offsetY: 3.5 + i * 2.6,
        offsetZ: -20 - i * 6.5,
        delay: i * 3.2,
        speed: 4.8 + i * 0.65,
        x: -45,
      });
    }
    this.group.add(this.freighterGroup);

    // --- C. Undulating 3D Cosmic Aurora Curtains ---
    this.auroraUniforms = {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
    };
    const auroraMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: this.auroraUniforms,
      vertexShader: `
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec3 p = position;
          p.z += sin(p.x * 0.14 + uTime * 0.85) * 2.8 + cos(p.x * 0.28 - uTime * 0.55) * 1.4;
          p.y += sin(p.x * 0.09 + uTime * 0.6) * 1.1;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uOpacity;
        varying vec2 vUv;
        void main() {
          float bands = sin(vUv.x * 26.0 + uTime * 1.3) * 0.5 + 0.5;
          float fine = sin(vUv.x * 62.0 - uTime * 2.1) * 0.5 + 0.5;
          float vert = smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.45, 1.0, vUv.y));
          float horiz = smoothstep(0.0, 0.14, vUv.x) * (1.0 - smoothstep(0.86, 1.0, vUv.x));
          vec3 col = mix(vec3(0.18, 0.95, 0.72), vec3(0.65, 0.35, 1.0), vUv.y * 0.85 + bands * 0.2);
          float a = vert * horiz * (0.45 + 0.35 * bands + 0.2 * fine) * uOpacity * 0.55;
          gl_FragColor = vec4(col, a);
        }
      `,
    });

    this.auroraGroup = new THREE.Group();
    const a1 = new THREE.Mesh(new THREE.PlaneGeometry(78, 16, 28, 4), auroraMat);
    a1.position.set(0, 12.5, -42);
    this.auroraGroup.add(a1);
    const a2 = new THREE.Mesh(new THREE.PlaneGeometry(66, 13, 24, 4), auroraMat);
    a2.position.set(-6, 15.5, -50);
    a2.rotation.y = 0.22;
    this.auroraGroup.add(a2);
    this.auroraGroup.visible = false;
    this.group.add(this.auroraGroup);
  }

  createCargoShipMesh(variant = 0) {
    const g = new THREE.Group();
    const hullMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e2, roughness: 0.38, metalness: 0.55 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x2e3746, roughness: 0.45, metalness: 0.7 });
    const engineMat = new THREE.MeshBasicMaterial({ color: 0x6bf7ff });
    const winMat = new THREE.MeshBasicMaterial({ color: 0xffe08a });

    // Main elongated freighter fuselage (flying along +X)
    const body = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.65, 0.85), hullMat);
    g.add(body);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.1, 6), hullMat);
    nose.rotation.z = -Math.PI / 2;
    nose.position.x = 2.15;
    g.add(nose);

    // Bridge tower with glowing amber windows
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.42, 0.56), darkMat);
    bridge.position.set(0.85, 0.5, 0);
    g.add(bridge);
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.14, 0.58), winMat);
    win.position.set(0.9, 0.55, 0);
    g.add(win);

    // Colorful cargo containers strapped along sides
    const podColors = [0xd97352, 0x4ca69a, 0xe8b954];
    const podMat = new THREE.MeshStandardMaterial({ color: podColors[variant % 3], roughness: 0.5 });
    for (let i = 0; i < 3; i++) {
      const pod = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.42, 1.15), podMat);
      pod.position.set(-0.9 + i * 0.75, -0.08, 0);
      g.add(pod);
    }

    // Twin glowing cyan ion engines & thruster plumes
    for (const sz of [-0.26, 0.26]) {
      const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.45, 12), darkMat);
      nozzle.rotation.z = Math.PI / 2;
      nozzle.position.set(-1.75, 0, sz);
      g.add(nozzle);

      const plume = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1.65, 10), engineMat);
      plume.rotation.z = Math.PI / 2;
      plume.position.set(-2.75, 0, sz);
      g.add(plume);
    }

    g.scale.setScalar(0.85 + variant * 0.12);
    mergeStaticGroup(g, { freezeMatrices: false });
    return g;
  }

  spawnMeteor() {
    if (this.meteors.length >= 10) return;
    const startX = (Math.random() - 0.5) * 62;
    const startY = 14 + Math.random() * 14;
    const startZ = -32 - Math.random() * 24;

    const mat = this.meteorMats[Math.floor(Math.random() * this.meteorMats.length)];
    let entry = this.meteorPool.pop();
    if (!entry) {
      const mesh = new THREE.Mesh(this.meteorGeo, mat);
      this.meteorGroup.add(mesh);
      entry = { mesh, vel: new THREE.Vector3(), life: 1.5, maxLife: 1.5 };
    } else {
      entry.mesh.material = mat;
      entry.mesh.visible = true;
    }
    entry.mesh.position.set(startX, startY, startZ);
    entry.mesh.scale.setScalar(1);
    entry.vel.set(-22 - Math.random() * 12, -13 - Math.random() * 7, 0);
    entry.life = 1.5;
    entry.maxLife = 1.5;
    this.meteors.push(entry);
  }

  setActiveEvent(eventId, immediate = false) {
    this.activeEventId = eventId;
    if (eventId === 'cargo_fleet') {
      this.freighters.forEach((f, i) => {
        f.x = -46 - i * 16;
        f.mesh.position.set(f.x, f.offsetY, f.offsetZ);
        f.mesh.visible = true;
      });
    } else if (!eventId && immediate) {
      for (const f of this.freighters) {
        f.mesh.visible = false;
      }
    }
  }

  update(dt) {
    this.time += dt;
    this.starUniforms.uTime.value = this.time;
    if (this.diskUniforms) this.diskUniforms.uTime.value = this.time;
    this.auroraUniforms.uTime.value = this.time;

    // Smooth Solar Bloom surge (skip redundant RGB writes when settled)
    const targetBloom = this.activeEventId === 'solar_bloom' ? 1.0 : 0.0;
    if (Math.abs(this.bloomStrength - targetBloom) > 0.001) {
      this.bloomStrength = THREE.MathUtils.lerp(this.bloomStrength, targetBloom, Math.min(1, dt * 1.4));
      if (Math.abs(this.bloomStrength - targetBloom) <= 0.001) this.bloomStrength = targetBloom;
      if (this.diskUniforms) this.diskUniforms.uBloom.value = this.bloomStrength;
      if (this.skyMat) {
        this.skyMat.color.setRGB(1.0 + this.bloomStrength * 0.2, 1.0 + this.bloomStrength * 0.1, 1.0);
      }
    }

    // Smooth Cosmic Aurora fade (skip drawing completely when invisible!)
    const targetAurora = this.activeEventId === 'cosmic_aurora' ? 1.0 : 0.0;
    if (Math.abs(this.auroraUniforms.uOpacity.value - targetAurora) > 0.001) {
      this.auroraUniforms.uOpacity.value = THREE.MathUtils.lerp(
        this.auroraUniforms.uOpacity.value,
        targetAurora,
        Math.min(1, dt * 1.2)
      );
      if (Math.abs(this.auroraUniforms.uOpacity.value - targetAurora) <= 0.001) {
        this.auroraUniforms.uOpacity.value = targetAurora;
      }
      this.auroraGroup.visible = this.auroraUniforms.uOpacity.value > 0.005;
    }

    this.stars.rotation.y += dt * 0.0018;

    // Sector-specific animations (only animate the active visible sector!)
    if (this.currentSector === 0 && this.planetMesh) {
      this.planetMesh.rotation.y += dt * 0.036;
      this.moonPivot.rotation.y += dt * 0.14;
      this.galaxyPoints.rotation.y += dt * 0.032;
      this.stationHabRing.rotation.y += dt * 0.35;

      const blink = Math.sin(this.time * 3.5) > 0.25;
      this.stationBeaconRed.visible = blink;
      this.stationBeaconCyan.visible = !blink;

      for (const a of this.asteroids) {
        a.mesh.rotation.x += dt * a.speed * 0.4;
        a.mesh.rotation.y += dt * a.speed * 0.6;
        a.mesh.position.y = a.basePos.y + Math.sin(this.time * a.speed + a.phase) * 0.7;
      }
    } else {
      const anims = this.sectorAnimators.get(this.currentSector);
      if (anims) {
        for (const fn of anims) fn(dt, this.time);
      }
    }

    // Meteor Shower event + occasional rare chill background shooting star!
    const meteorInterval = this.activeEventId === 'meteor_shower' ? 0.38 : 14.0;
    this.meteorTimer += dt;
    if (this.meteorTimer >= meteorInterval) {
      this.meteorTimer = 0;
      this.spawnMeteor();
    }
    for (let i = this.meteors.length - 1; i >= 0; i--) {
      const m = this.meteors[i];
      m.life -= dt;
      m.mesh.position.addScaledVector(m.vel, dt);
      const t = Math.max(0.01, m.life / m.maxLife);
      m.mesh.scale.setScalar(t);
      if (m.life <= 0) {
        m.mesh.visible = false;
        this.meteorPool.push(m);
        this.meteors.splice(i, 1);
      }
    }

    // Cargo Freighter Convoy gliding calmly across the panoramic vista
    for (const f of this.freighters) {
      if (!f.mesh.visible) continue;
      f.x += f.speed * dt;
      f.mesh.position.x = f.x;
      f.mesh.position.y = f.offsetY + Math.sin(this.time * 1.4 + f.delay) * 0.25;
      if (f.x > 54) {
        if (this.activeEventId === 'cargo_fleet') {
          f.x = -52;
        } else {
          f.mesh.visible = false;
        }
      }
    }
  }
}
