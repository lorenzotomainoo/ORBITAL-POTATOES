// Blockbuster Rebirth Warp Cinematic Sequence (~11.0s):
// Letterbox black bars + live telemetry -> Indoor Warp Core shockwaves -> Exterior Flying Space Cottage
// -> Solar wings fold back + Bow Shield ignites + 3D Wormhole Portal rips open ahead
// -> Dual-layer Relativistic Wormhole Tunnel + 240 multicolor light-speed streaks + 12 warp gates + 70 thruster embers
// -> Explosive Emergence Shockwave into a completely new Sector!
import * as THREE from 'three';

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export class WarpCinematic {
  constructor({ scene, camera, warehouse, stations, space, arms, hud, sfx, renderer }) {
    this.scene = scene;
    this.camera = camera;
    this.warehouse = warehouse;
    this.stations = stations;
    this.space = space;
    this.arms = arms;
    this.hud = hud;
    this.sfx = sfx;
    this.renderer = renderer;

    this.active = false;
    this.elapsed = 0;
    this.duration = 11.1;
    this.targetSector = null;
    this.targetSectorIndex = 0;
    this.swappedSector = false;
    this.jumpedBoom = false;
    this.arrivalChimed = false;
    this.titleShown = false;
    this.lastTelemetry = '';
    this.onMidpointSwap = null;
    this.onComplete = null;

    this._camPos = new THREE.Vector3();
    this._lookAt = new THREE.Vector3();
    this._dummy = new THREE.Object3D();

    this.buildWormholeVFX();
  }

  buildWormholeVFX() {
    this.root = new THREE.Group();
    this.root.visible = false;

    // 1. Indoor Warp Core Ignition Shockwave Ring (expands from Warp Console at 2.92, 1.48, -3.32)
    this.consoleShockRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.4, 0.045, 10, 32),
      new THREE.MeshBasicMaterial({
        color: 0xa6f2ff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.consoleShockRing.position.set(2.92, 1.48, -3.32);
    this.consoleShockRing.visible = false;
    this.root.add(this.consoleShockRing);

    // 2. 3D Swirling Wormhole Portal Vortex ripping open in deep space ahead (Z = -48) and closing behind!
    this.portalUniforms = {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uAccent: { value: new THREE.Color('#ffd470') },
    };
    const portalMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: this.portalUniforms,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uOpacity;
        uniform vec3 uAccent;
        varying vec2 vUv;
        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          float r = length(p);
          if (r > 1.0) discard;
          float ang = atan(p.y, p.x);
          float spiral1 = sin(ang * 5.0 - uTime * 7.5 + r * 16.0) * 0.5 + 0.5;
          float spiral2 = sin(ang * 9.0 + uTime * 5.0 - r * 22.0) * 0.5 + 0.5;
          float rim = exp(-pow((r - 0.68) * 7.5, 2.0));
          float core = exp(-r * r * 7.0);
          float fade = 1.0 - smoothstep(0.75, 1.0, r);
          vec3 col = mix(vec3(0.45, 0.22, 1.0), vec3(0.25, 0.95, 1.0), spiral1);
          col = mix(col, uAccent, rim * 0.75 + spiral2 * 0.25);
          col += vec3(1.0, 0.98, 0.92) * core * 1.4;
          float alpha = clamp((core * 1.1 + rim * 1.05 + spiral1 * 0.55) * fade * uOpacity, 0.0, 1.0);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    this.portalDisc = new THREE.Mesh(new THREE.PlaneGeometry(46, 46), portalMat);
    this.portalDisc.position.set(0, 2.4, -48);
    this.portalDisc.visible = false;
    this.root.add(this.portalDisc);

    // 3. DUAL-LAYER RELATIVISTIC 3D WORMHOLE TUNNEL
    // Layer A: Colossal Outer Swirling Plasma Vortex
    const outerGeo = new THREE.CylinderGeometry(22.0, 22.0, 240, 48, 20, true);
    outerGeo.rotateX(Math.PI / 2);

    this.tunnelUniforms = {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uColorA: { value: new THREE.Color('#2ef2ff') },
      uColorB: { value: new THREE.Color('#8e3dff') },
      uColorC: { value: new THREE.Color('#ffd470') },
    };

    const outerMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      uniforms: this.tunnelUniforms,
      vertexShader: `
        varying vec2 vUv;
        uniform float uTime;
        void main() {
          vUv = uv;
          vec3 p = position;
          float zNorm = (p.z + 120.0) / 240.0;
          // Organic relativistic gravitational lensing curve!
          p.x += sin(zNorm * 6.283 + uTime * 2.4) * 2.2;
          p.y += cos(zNorm * 6.283 + uTime * 2.0) * 1.6;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uOpacity;
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        uniform vec3 uColorC;
        varying vec2 vUv;
        void main() {
          float ang = vUv.x * 6.2831853;
          float z = vUv.y;

          float s1 = sin(ang * 5.0 - z * 28.0 + uTime * 15.0) * 0.5 + 0.5;
          float s2 = sin(ang * 12.0 + z * 46.0 - uTime * 21.0) * 0.5 + 0.5;
          float rings = sin(z * 64.0 - uTime * 28.0) * 0.5 + 0.5;
          float veins = pow(s1 * 0.62 + s2 * 0.38, 1.5);
          float arcs = pow(s1 * s2, 3.2);

          vec3 col = mix(uColorB, uColorA, veins);
          col = mix(col, uColorC, pow(rings * s1, 2.4) * 0.85 + arcs * 0.7);

          float endFade = smoothstep(0.0, 0.14, z) * (1.0 - smoothstep(0.86, 1.0, z));
          float exitGlow = smoothstep(0.32, 0.02, z) * 0.9;
          col += vec3(0.95, 0.98, 1.0) * exitGlow;

          float alpha = clamp((0.36 + veins * 0.62 + rings * 0.28 + arcs * 0.45) * endFade * uOpacity, 0.0, 0.98);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });

    this.outerTunnel = new THREE.Mesh(outerGeo, outerMat);
    this.outerTunnel.position.set(0, 2.2, -16);
    this.root.add(this.outerTunnel);

    // Layer B: Close-Pass Inner Translucent Lightning/Plasma Ribbon Sleeve racing past the solar wings!
    const innerGeo = new THREE.CylinderGeometry(14.6, 14.6, 200, 36, 12, true);
    innerGeo.rotateX(Math.PI / 2);
    const innerMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      uniforms: this.tunnelUniforms,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uOpacity;
        uniform vec3 uColorA;
        uniform vec3 uColorC;
        varying vec2 vUv;
        void main() {
          float ang = vUv.x * 6.2831853;
          float z = vUv.y;
          float ribbon = pow(sin(ang * 7.0 + z * 20.0 - uTime * 22.0) * 0.5 + 0.5, 6.0);
          float pulse = sin(z * 48.0 - uTime * 34.0) * 0.5 + 0.5;
          float fade = smoothstep(0.0, 0.18, z) * (1.0 - smoothstep(0.82, 1.0, z));
          vec3 col = mix(uColorA, uColorC, pulse);
          gl_FragColor = vec4(col, ribbon * fade * uOpacity * 0.62);
        }
      `,
    });
    this.innerTunnel = new THREE.Mesh(innerGeo, innerMat);
    this.innerTunnel.position.set(0, 2.2, -12);
    this.root.add(this.innerTunnel);

    // 4. Radiant Exit Singularity Star growing ahead inside the Wormhole!
    this.exitStar = new THREE.Mesh(
      new THREE.CircleGeometry(21, 32),
      new THREE.MeshBasicMaterial({
        color: 0xfff8e6,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.exitStar.position.set(0, 2.2, -128);
    this.root.add(this.exitStar);

    // 5. 240 Multicolor Light-Speed Star Streaks (Single InstancedMesh -> 1 draw call!)
    const streakCount = 240;
    const streakGeo = new THREE.BoxGeometry(0.11, 0.11, 1.0);
    const streakMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.94,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.streakMesh = new THREE.InstancedMesh(streakGeo, streakMat, streakCount);
    const streakColors = [
      new THREE.Color('#ffffff'),
      new THREE.Color('#6bf5ff'),
      new THREE.Color('#d299ff'),
      new THREE.Color('#ffe080'),
      new THREE.Color('#80ffda'),
    ];
    this.streakData = [];
    for (let i = 0; i < streakCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const rad = 7.4 + Math.random() * 17.5;
      this.streakData.push({
        x: Math.cos(ang) * rad,
        y: 2.2 + Math.sin(ang) * rad,
        z: -120 + Math.random() * 185,
        speed: 105 + Math.random() * 105,
        len: 4.5 + Math.random() * 11.5,
      });
      this.streakMesh.setColorAt(i, streakColors[i % streakColors.length]);
    }
    if (this.streakMesh.instanceColor) this.streakMesh.instanceColor.needsUpdate = true;
    this.root.add(this.streakMesh);

    // 6. 70 Blazing Thruster Plasma Embers streaming backward from the Quad Engines!
    const emberCount = 70;
    const emberGeo = new THREE.OctahedronGeometry(0.18, 0);
    const emberMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.emberMesh = new THREE.InstancedMesh(emberGeo, emberMat, emberCount);
    const engineOrigins = [
      [-4.4, 2.3, 6.8],
      [4.4, 2.3, 6.8],
      [-1.45, 0.45, 6.6],
      [1.45, 0.45, 6.6],
    ];
    this.emberData = [];
    for (let i = 0; i < emberCount; i++) {
      const orig = engineOrigins[i % engineOrigins.length];
      this.emberData.push({
        ox: orig[0],
        oy: orig[1],
        oz: orig[2],
        dx: (Math.random() - 0.5) * 1.4,
        dy: (Math.random() - 0.5) * 1.4,
        zOff: Math.random() * 28,
        speed: 28 + Math.random() * 34,
        scale: 0.4 + Math.random() * 0.9,
      });
      this.emberMesh.setColorAt(i, i % 3 === 0 ? new THREE.Color('#fff5c2') : i % 3 === 1 ? new THREE.Color('#5ef5ff') : new THREE.Color('#c785ff'));
    }
    if (this.emberMesh.instanceColor) this.emberMesh.instanceColor.needsUpdate = true;
    this.root.add(this.emberMesh);

    // 7. 12 Concentric Pulsing Wormhole Energy Gate Rings rushing past!
    this.warpRings = [];
    const ringGeo = new THREE.TorusGeometry(14.5, 0.22, 8, 40);
    for (let i = 0; i < 12; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 3 === 0 ? 0x5cf5ff : i % 3 === 1 ? 0xd285ff : 0xffe280,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const r = new THREE.Mesh(ringGeo, mat);
      r.position.set(0, 2.2, -128 + i * 16);
      this.root.add(r);
      this.warpRings.push(r);
    }

    // 8. Explosive Emergence Sonic Shockwave Ring bursting outward when exiting the Wormhole!
    this.exitShockwave = new THREE.Mesh(
      new THREE.TorusGeometry(9.0, 0.55, 10, 48),
      new THREE.MeshBasicMaterial({
        color: 0x9cf7ff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.exitShockwave.position.set(0, 2.2, 6);
    this.exitShockwave.visible = false;
    this.root.add(this.exitShockwave);

    this.scene.add(this.root);
  }

  setTelemetry(msg) {
    if (this.lastTelemetry === msg) return;
    this.lastTelemetry = msg;
    this.hud.setCinematicTelemetry(msg);
  }

  start({ targetSector, targetSectorIndex, onMidpointSwap, onComplete }) {
    if (this.active) return;
    this.active = true;
    this.elapsed = 0;
    this.savedFov = this.camera.fov || 64;
    this.savedCamPos = this.camera.position.clone();
    this.savedCamQuat = this.camera.quaternion.clone();
    this.targetSector = targetSector;
    this.targetSectorIndex = targetSectorIndex;
    this.swappedSector = false;
    this.jumpedBoom = false;
    this.arrivalChimed = false;
    this.titleShown = false;
    this.lastTelemetry = '';
    this.onMidpointSwap = onMidpointSwap;
    this.onComplete = onComplete;

    const acc = new THREE.Color(targetSector?.accent || '#5cf5ff');
    this.tunnelUniforms.uColorC.value.copy(acc);
    this.portalUniforms.uAccent.value.copy(acc);
    this.exitShockwave.material.color.copy(acc);

    this.arms.root.visible = false;
    this.hud.setCinematicMode(true);
    this.hud.hideCinematicTitle();
    this.hud.setWarpFlash(0);
    this.hud.setWarpVignette(0);
    this.setTelemetry('ACCENSIONE NUCLEO A CURVATURA • PREPARAZIONE SALTO');

    this.root.visible = true;
    this.outerTunnel.visible = false;
    this.innerTunnel.visible = false;
    this.exitStar.visible = false;
    this.portalDisc.visible = false;
    this.exitShockwave.visible = false;
    this.consoleShockRing.visible = false;
    this.streakMesh.visible = false;
    this.emberMesh.visible = false;
    this.warpRings.forEach((r, i) => {
      r.visible = false;
      r.position.set(0, 2.2, -128 + i * 16);
    });

    this.sfx.playWarpIgnition();
  }

  update(dt) {
    if (!this.active) return false;
    this.elapsed += dt;
    const t = this.elapsed;
    this.tunnelUniforms.uTime.value = t;
    this.portalUniforms.uTime.value = t;

    let camRoll = 0;
    let camPitch = 0;
    let thrustPower = 0.0;
    let wingSweep = 0.0;
    let shieldStrength = 0.0;
    let streakIntensity = 0.0;
    let emberIntensity = 0.0;
    let vignette = 0.0;
    let fov = 64;

    // =====================================================================
    // PHASE 1 (0.0s - 1.7s): Cabin Ignition — Lever Slams & Shockwave Pulse!
    // =====================================================================
    if (t < 1.7) {
      const p = smoothstep(0, 1.7, t);
      this.stations.setWarpLeverPulled(smoothstep(0.05, 0.72, t));
      this.setTelemetry('CARICA REATTORE WARP • 100% — SGANCIO ANCORE ORBITALI');

      // Expanding glowing cyan shockwave ring bursting from Warp Core inside the cabin!
      if (t > 0.55) {
        const sp = (t - 0.55) / 1.15;
        this.consoleShockRing.visible = true;
        const sc = 0.6 + sp * 14.0;
        this.consoleShockRing.scale.set(sc, sc, sc);
        this.consoleShockRing.rotation.x = Math.PI * 0.5;
        this.consoleShockRing.material.opacity = (1.0 - sp) * 0.85;
      }

      const rumble = Math.sin(t * 52) * 0.022 * p;
      this._camPos.set(
        THREE.MathUtils.lerp(1.65, 2.15, p) + rumble,
        THREE.MathUtils.lerp(1.5, 2.05, p) + rumble * 0.6,
        THREE.MathUtils.lerp(-1.9, -0.2, p)
      );
      this._lookAt.set(2.92, 1.48, -3.32);
      this.warehouse.setExteriorWarpMode(false, 0, 0, 0, t);
      fov = THREE.MathUtils.lerp(62, 70, p);
      vignette = p * 0.25;
    }
    // =====================================================================
    // PHASE 2 (1.7s - 3.5s): Exterior Hero Shot + Wings Fold + Wormhole Tears Open Ahead!
    // =====================================================================
    else if (t < 3.5) {
      const p = smoothstep(1.7, 3.5, t);
      this.consoleShockRing.visible = false;
      this.stations.setWarpLeverPulled(1.0);
      this.setTelemetry(`APERTURA SINGOLARITÀ WORMHOLE • VELOCITÀ ${(0.12 + p * 0.86).toFixed(2)}c`);

      thrustPower = 0.35 + p * 1.65;
      wingSweep = smoothstep(1.85, 3.1, t);
      shieldStrength = smoothstep(2.25, 3.35, t);
      this.warehouse.setExteriorWarpMode(true, thrustPower, wingSweep, shieldStrength, t);

      // Wormhole Portal rips open in space right ahead of the panoramic window!
      this.portalDisc.visible = true;
      this.portalDisc.position.set(0, 2.4, THREE.MathUtils.lerp(-58, -28, p * p));
      const pScale = 0.08 + smoothstep(1.75, 3.35, t) * 1.25;
      this.portalDisc.scale.setScalar(pScale);
      this.portalUniforms.uOpacity.value = smoothstep(1.75, 2.4, t);

      // Dramatic exterior low-to-high sweep framing the entire Space Cottage & the opening wormhole ahead!
      this._camPos.set(
        THREE.MathUtils.lerp(11.5, 14.5, p),
        THREE.MathUtils.lerp(2.6, 5.4, p),
        THREE.MathUtils.lerp(12.2, 17.8, p)
      );
      this._lookAt.set(0, 2.3, THREE.MathUtils.lerp(-1.0, -14.0, p));

      const vib = Math.sin(t * 62) * 0.055 * p;
      this._camPos.x += vib;
      this._camPos.y += vib * 0.6;
      camRoll = Math.sin(t * 2.8) * 0.04 * p;
      streakIntensity = p * 0.85;
      emberIntensity = 0.35 + p * 0.65;
      vignette = 0.25 + p * 0.45;
      fov = THREE.MathUtils.lerp(70, 96, p * p);

      if (t >= 3.3 && !this.jumpedBoom) {
        this.jumpedBoom = true;
        this.sfx.playWarpJumpBoom();
      }
      if (t >= 3.22) {
        this.hud.setWarpFlash(smoothstep(3.22, 3.5, t));
      }
    }
    // =====================================================================
    // PHASE 3 (3.5s - 7.8s): Full-Throttle Light-Speed Inside the Dual-Layer Wormhole!
    // =====================================================================
    else if (t < 7.8) {
      const p = (t - 3.5) / 4.3;
      this.portalDisc.visible = false;
      this.setTelemetry('TRANSITO IPERSPAZIALE • 99.98c • SCUDO ANTERIORE ATTIVO');

      thrustPower = 2.05 + Math.sin(t * 26) * 0.22;
      wingSweep = 1.0;
      shieldStrength = 0.92 + Math.sin(t * 18) * 0.1;
      this.warehouse.setExteriorWarpMode(true, thrustPower, wingSweep, shieldStrength, t);

      this.outerTunnel.visible = true;
      this.innerTunnel.visible = true;
      this.exitStar.visible = true;
      this.warpRings.forEach((r) => (r.visible = true));

      const fadeIn = smoothstep(3.5, 3.85, t);
      const fadeOut = 1.0 - smoothstep(7.55, 7.8, t);
      const op = Math.min(fadeIn, fadeOut);
      this.tunnelUniforms.uOpacity.value = op * 0.98;
      // Exit singularity star grows brighter & larger as the house approaches the exit!
      const exitApproach = smoothstep(5.4, 7.75, t);
      this.exitStar.material.opacity = op * (0.45 + exitApproach * 0.55);
      this.exitStar.scale.setScalar(0.65 + exitApproach * 2.1);

      if (t < 3.95) {
        this.hud.setWarpFlash(1.0 - smoothstep(3.5, 3.95, t));
      } else if (t > 7.45) {
        this.hud.setWarpFlash(smoothstep(7.45, 7.8, t));
      } else {
        this.hud.setWarpFlash(0);
      }

      // Secret Zero-Hitch Sector Swap halfway inside the wormhole!
      if (t >= 5.6 && !this.swappedSector) {
        this.swappedSector = true;
        if (this.onMidpointSwap) this.onMidpointSwap();
        this.space.setSector(this.targetSectorIndex);
        if (this.targetSector) this.warehouse.setSectorLighting(this.targetSector);
        this.renderer.compile(this.scene, this.camera);
      }

      // Dramatic multi-beat cinematic camera choreography inside the wormhole!
      let angle, radius, camY, lookZ;
      if (p < 0.55) {
        // Beat A: Sweeping low heroic orbit from rear-right across the blazing quad engines to rear-left!
        const bp = smoothstep(0, 0.55, p);
        angle = THREE.MathUtils.lerp(0.75, -0.82, bp);
        radius = THREE.MathUtils.lerp(18.2, 15.6, Math.sin(bp * Math.PI));
        camY = THREE.MathUtils.lerp(4.4, 2.4, bp) + Math.sin(bp * Math.PI) * 1.4;
        lookZ = -3.0;
      } else {
        // Beat B: Dynamic close-pass banking behind the folded solar wings looking straight toward the growing exit star!
        const bp = smoothstep(0.55, 1.0, p);
        angle = THREE.MathUtils.lerp(-0.82, 0.14, bp);
        radius = THREE.MathUtils.lerp(15.6, 17.5, bp);
        camY = THREE.MathUtils.lerp(2.4, 5.2, bp);
        lookZ = THREE.MathUtils.lerp(-3.0, -18.0, bp);
      }

      const shakeX = Math.sin(t * 58) * 0.095;
      const shakeY = Math.cos(t * 51) * 0.07;
      this._camPos.set(Math.sin(angle) * radius + shakeX, camY + shakeY, Math.cos(angle) * radius + 2.0);
      this._lookAt.set(0, 2.3, lookZ);

      camRoll = Math.sin(t * 2.2) * 0.13;
      camPitch = Math.sin(t * 1.7) * 0.035;
      streakIntensity = 1.0;
      emberIntensity = 1.0;
      vignette = 0.78 + Math.sin(t * 9.0) * 0.12;
      fov = 95 + Math.sin(t * 4.5) * 2.0 + exitApproach * 4.0;
    }
    // =====================================================================
    // PHASE 4 (7.8s - 10.35s): Explosive Emergence Shockwave & Breathtaking Sector Reveal!
    // =====================================================================
    else if (t < 10.35) {
      const p = smoothstep(7.8, 10.35, t);
      this.outerTunnel.visible = false;
      this.innerTunnel.visible = false;
      this.exitStar.visible = false;
      this.warpRings.forEach((r) => (r.visible = false));

      if (!this.arrivalChimed) {
        this.arrivalChimed = true;
        this.sfx.playWarpArrival();
      }
      if (this.targetSector) {
        this.setTelemetry(`DESTINAZIONE RAGGIUNTA • SETTORE ${this.targetSector.displayRoman} — ${this.targetSector.name.toUpperCase()}`);
      }
      if (t >= 8.08 && !this.titleShown && this.targetSector) {
        this.titleShown = true;
        this.hud.showCinematicTitle(
          `SETTORE ${this.targetSector.displayRoman}`,
          this.targetSector.name,
          this.targetSector.subtitle,
          this.targetSector.accent
        );
      }

      // Prismatic exit flash fading out cleanly
      this.hud.setWarpFlash(Math.max(0, 1.0 - smoothstep(7.8, 8.48, t)));

      // Expanding 3D sonic emergence shockwave ring + collapsing rear wormhole portal!
      const shockP = smoothstep(7.8, 9.1, t);
      this.exitShockwave.visible = shockP < 0.99;
      if (this.exitShockwave.visible) {
        this.exitShockwave.scale.setScalar(0.6 + shockP * 5.2);
        this.exitShockwave.position.z = 5 + shockP * 18;
        this.exitShockwave.material.opacity = (1.0 - shockP) * 0.92;
      }

      const closeP = smoothstep(7.8, 8.9, t);
      this.portalDisc.visible = closeP < 0.98;
      if (this.portalDisc.visible) {
        this.portalDisc.position.set(0, 2.4, 24);
        this.portalDisc.scale.setScalar(Math.max(0.01, (1.0 - closeP) * 1.15));
        this.portalUniforms.uOpacity.value = (1.0 - closeP) * 0.9;
      }

      // Solar wings gracefully unfold back to cruise position, bow shield dissolves, engines cool down!
      thrustPower = Math.max(0.06, (1.0 - p) * 1.05);
      wingSweep = Math.max(0, 1.0 - smoothstep(8.0, 9.5, t));
      shieldStrength = Math.max(0, (1.0 - smoothstep(7.8, 8.75, t)) * 0.9);
      this.warehouse.setExteriorWarpMode(true, thrustPower, wingSweep, shieldStrength, t);

      // Majestic wide crane-reveal orbit showcasing BOTH the Space Cottage & the brand-new cosmic horizon!
      const sweep = smoothstep(0, 1, p);
      this._camPos.set(
        THREE.MathUtils.lerp(-14.5, 5.2, sweep),
        THREE.MathUtils.lerp(4.2, 6.2, sweep),
        THREE.MathUtils.lerp(15.5, 20.5, sweep)
      );
      this._lookAt.set(0, 3.2, -10.0);

      camRoll = THREE.MathUtils.lerp(0.06, 0, sweep);
      streakIntensity = Math.max(0, 1.0 - p * 3.2);
      emberIntensity = Math.max(0, 1.0 - p * 1.8);
      vignette = Math.max(0, (1.0 - p * 2.0) * 0.55);
      fov = THREE.MathUtils.lerp(88, this.savedFov || 64, sweep);
    }
    // =====================================================================
    // PHASE 5 (10.35s - 11.1s): Smooth Glide Back Inside First-Person View!
    // =====================================================================
    else if (t < this.duration) {
      const p = smoothstep(10.35, this.duration, t);
      this.hud.hideCinematicTitle();
      this.exitShockwave.visible = false;
      this.portalDisc.visible = false;
      this.hud.setWarpFlash(Math.sin(p * Math.PI) * 0.5);
      vignette = 0;

      if (p >= 0.48) {
        this.warehouse.setExteriorWarpMode(false, 0, 0, 0, t);
        this.stations.setWarpLeverPulled(0);
        this._camPos.set(0, 1.62, 1.55);
        this._lookAt.set(0, 1.55, -6.0);
      } else {
        this.warehouse.setExteriorWarpMode(true, Math.max(0.02, 0.06 * (1 - p * 2)), 0, 0, t);
        this._camPos.set(
          THREE.MathUtils.lerp(5.2, 0, p * 2),
          THREE.MathUtils.lerp(6.2, 2.0, p * 2),
          THREE.MathUtils.lerp(20.5, 5.0, p * 2)
        );
        this._lookAt.set(0, 2.0, -8.0);
      }
      fov = this.savedFov || 64;
    } else {
      this.finish();
      return false;
    }

    this.hud.setWarpVignette(vignette);

    // Animate 240 Multicolor Light-Speed Streaks
    this.streakMesh.visible = streakIntensity > 0.02;
    if (this.streakMesh.visible) {
      this.streakMesh.material.opacity = streakIntensity * 0.94;
      const spdMult = 0.45 + streakIntensity * 1.45;
      for (let i = 0; i < this.streakData.length; i++) {
        const s = this.streakData[i];
        s.z += s.speed * spdMult * dt;
        if (s.z > 65) s.z = -122 - Math.random() * 20;
        this._dummy.position.set(s.x, s.y, s.z);
        this._dummy.scale.set(1, 1, s.len * (0.3 + streakIntensity * 1.8));
        this._dummy.rotation.set(0, 0, 0);
        this._dummy.updateMatrix();
        this.streakMesh.setMatrixAt(i, this._dummy.matrix);
      }
      this.streakMesh.instanceMatrix.needsUpdate = true;
    }

    // Animate 70 Blazing Quad-Thruster Plasma Embers!
    this.emberMesh.visible = emberIntensity > 0.02;
    if (this.emberMesh.visible) {
      this.emberMesh.material.opacity = emberIntensity * 0.92;
      for (let i = 0; i < this.emberData.length; i++) {
        const e = this.emberData[i];
        e.zOff += e.speed * (0.6 + emberIntensity) * dt;
        if (e.zOff > 30) e.zOff = 0;
        const spread = 0.25 + (e.zOff / 30) * 1.4;
        const lifeSc = Math.max(0.05, (1.0 - e.zOff / 30) * e.scale * emberIntensity);
        this._dummy.position.set(e.ox + e.dx * spread, e.oy + e.dy * spread, e.oz + e.zOff);
        this._dummy.scale.set(lifeSc, lifeSc, lifeSc * 2.8);
        this._dummy.rotation.set(t * 6 + i, t * 4, 0);
        this._dummy.updateMatrix();
        this.emberMesh.setMatrixAt(i, this._dummy.matrix);
      }
      this.emberMesh.instanceMatrix.needsUpdate = true;
    }

    // Animate 12 Concentric Rushing Wormhole Gate Rings
    if (this.warpRings[0].visible) {
      for (let i = 0; i < this.warpRings.length; i++) {
        const r = this.warpRings[i];
        r.position.z += 88 * dt;
        r.rotation.z += (i % 2 === 0 ? 1.8 : -1.8) * dt;
        if (r.position.z > 64) r.position.z -= 192;
      }
    }

    // Camera transform (house & stations stay 100% locked together; camera banks cinematically!)
    this.camera.position.copy(this._camPos);
    this.camera.lookAt(this._lookAt);
    if (camRoll !== 0) this.camera.rotateZ(camRoll);
    if (camPitch !== 0) this.camera.rotateX(camPitch);
    if (Math.abs(this.camera.fov - fov) > 0.05) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }

    return true;
  }

  cleanupState() {
    this.active = false;
    this.root.visible = false;
    this.warehouse.setExteriorWarpMode(false, 0, 0, 0, 0);
    this.stations.setWarpLeverPulled(0);
    this.arms.root.visible = true;
    this.hud.setWarpFlash(0);
    this.hud.setWarpVignette(0);
    this.hud.setCinematicTelemetry('');
    this.hud.hideCinematicTitle();
    this.hud.setCinematicMode(false);
    if (this.savedCamPos) this.camera.position.copy(this.savedCamPos);
    if (this.savedCamQuat) this.camera.quaternion.copy(this.savedCamQuat);
    if (this.savedFov) {
      this.camera.fov = this.savedFov;
      this.camera.updateProjectionMatrix();
    }
  }

  abort() {
    if (!this.active) return;
    this.onMidpointSwap = null;
    this.onComplete = null;
    this.targetSector = null;
    this.cleanupState();
  }

  finish() {
    const cb = this.onComplete;
    this.onMidpointSwap = null;
    this.onComplete = null;
    this.targetSector = null;
    this.cleanupState();
    if (cb) cb();
  }
}
