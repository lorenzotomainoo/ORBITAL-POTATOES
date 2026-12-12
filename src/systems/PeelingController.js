// Dedicated Peeling Station Mode: live camera distance setting, smooth RMB trackball rotation,
// silky anti-aliased surface peeling, scroll-wheel zoom QoL, and zero hand-clipping
import * as THREE from 'three';
import { PeelablePotato } from '../entities/PotatoFactory.js';

export class PeelingController {
  constructor({ scene, camera, stations, arms, state, sfx, peelEffects, hud }) {
    this.scene = scene;
    this.camera = camera;
    this.stations = stations;
    this.arms = arms;
    this.state = state;
    this.sfx = sfx;
    this.peelEffects = peelEffects;
    this.hud = hud;

    this.active = false;
    this.activePotato = null;
    this.potatoPhase = 'none'; // 'none' | 'entering' | 'peeling' | 'completing'
    this.phaseTimer = 0;

    this.enterStartPos = new THREE.Vector3();
    this.enterEndPos = new THREE.Vector3();

    this.raycaster = new THREE.Raycaster();
    this.pointerNdc = new THREE.Vector2(0, 0);
    this.prevPointerNdc = new THREE.Vector2(0, 0);
    this.pendingStrokeFrom = new THREE.Vector2(0, 0);
    this.pendingStrokeTo = new THREE.Vector2(0, 0);
    this.pendingStrokeSpeed = 0;
    this.hasPendingStroke = false;
    this.lastPeeledDir = new THREE.Vector3(99, 99, 99);
    this.isLeftDown = false;
    this.isRightDown = false;
    this.lastClientX = 0;
    this.lastClientY = 0;
    this.rotVelX = 0;
    this.rotVelY = 0;

    this.savedPlayerCamPos = new THREE.Vector3();
    this.savedPlayerCamQuat = new THREE.Quaternion();
    this.targetCamPos = new THREE.Vector3();
    this.targetCamQuat = new THREE.Quaternion();
    this.transitionT = 0;

    this.autoTargetDir = null;
    this.autoRetargetTimer = 0;

    // Pre-allocated scratch objects -> ZERO per-frame GC allocations while peeling!
    this._qY = new THREE.Quaternion();
    this._qX = new THREE.Quaternion();
    this._axisY = new THREE.Vector3(0, 1, 0);
    this._axisX = new THREE.Vector3(1, 0, 0);
    this._lookMat = new THREE.Matrix4();
    this._camPosScratch = new THREE.Vector3();
    this._camLookScratch = new THREE.Vector3();
    this._upVec = new THREE.Vector3(0, 1, 0);
    this._lastCamDist = -1;
    this._pt2 = new THREE.Vector2();
    this._vLocal = new THREE.Vector3();
    this._vDir = new THREE.Vector3();
    this._vHitWorld = new THREE.Vector3();
    this._vHitNorm = new THREE.Vector3();
    this._vCamCenter = new THREE.Vector3();
    this._vCamLocalPt = new THREE.Vector3();
    this._vCamLocalNorm = new THREE.Vector3(0, 0, 1);
    this._vWorldTmp = new THREE.Vector3();
    this._vCurDir = new THREE.Vector3();
    this._vDesDir = new THREE.Vector3(0, 0.06, 1).normalize();
    this._qDelta = new THREE.Quaternion();
    this._qTarget = new THREE.Quaternion();
    this._lastArmRayX = 999;
    this._lastArmRayY = 999;
    this._armHasCachedHit = false;

    this.bindEvents();
  }

  bindEvents() {
    window.addEventListener('contextmenu', (e) => {
      if (this.active) e.preventDefault();
    });

    // QoL: Mouse wheel zooms peeling camera distance smoothly in real time!
    window.addEventListener(
      'wheel',
      (e) => {
        if (!this.active || this.hud.hasBlockingModal()) return;
        const delta = Math.sign(e.deltaY) * 0.04;
        const nextDist = THREE.MathUtils.clamp(
          this.state.settings.peelCamDistance + delta,
          0.48,
          1.05
        );
        this.state.updateSetting('peelCamDistance', Number(nextDist.toFixed(2)));
      },
      { passive: true }
    );

    window.addEventListener('mousedown', (e) => {
      if (!this.active || this.hud.hasBlockingModal()) return;
      if (e.target.closest('button') || e.target.closest('.modal-backdrop')) return;

      this.updatePointerNdc(e.clientX, e.clientY);
      this.prevPointerNdc.copy(this.pointerNdc);
      this.lastClientX = e.clientX;
      this.lastClientY = e.clientY;

      if (e.button === 0) {
        this.isLeftDown = true;
        this.lastPeeledDir.set(99, 99, 99);
        if (this.activePotato && this.potatoPhase === 'peeling') {
          this.queueStroke(this.pointerNdc, this.pointerNdc, 0.8);
        }
      } else if (e.button === 2) {
        this.isRightDown = true;
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.isLeftDown = false;
      if (e.button === 2) this.isRightDown = false;
    });

    window.addEventListener('blur', () => {
      this.isLeftDown = false;
      this.isRightDown = false;
      this.hasPendingStroke = false;
      this.rotVelX = 0;
      this.rotVelY = 0;
    });

    window.addEventListener('mousemove', (e) => {
      if (!this.active || this.hud.hasBlockingModal()) return;

      if (this.isLeftDown && (e.buttons & 1) === 0) this.isLeftDown = false;
      if (this.isRightDown && (e.buttons & 2) === 0) this.isRightDown = false;

      const dx = e.clientX - this.lastClientX;
      const dy = e.clientY - this.lastClientY;
      this.lastClientX = e.clientX;
      this.lastClientY = e.clientY;

      this.prevPointerNdc.copy(this.pointerNdc);
      this.updatePointerNdc(e.clientX, e.clientY);

      if (this.isRightDown && this.activePotato && this.potatoPhase === 'peeling') {
        const sens = 0.0082 * this.state.settings.peelRotSensitivity;
        this.applyWorldRotation(dx * sens, dy * sens);
        this.rotVelX = dx * sens * 0.55;
        this.rotVelY = dy * sens * 0.55;
      }

      // Queue peeling stroke to run cleanly ONCE per animation frame (zero 500Hz mousemove lag!)
      if (this.isLeftDown && this.activePotato && this.potatoPhase === 'peeling') {
        const speed = Math.hypot(dx, dy) / 14;
        this.queueStroke(this.prevPointerNdc, this.pointerNdc, speed);
      }
    });
  }

  queueStroke(fromNdc, toNdc, speed) {
    if (!this.hasPendingStroke) {
      this.pendingStrokeFrom.copy(fromNdc);
      this.pendingStrokeTo.copy(toNdc);
      this.pendingStrokeSpeed = speed;
      this.hasPendingStroke = true;
    } else {
      this.pendingStrokeTo.copy(toNdc);
      this.pendingStrokeSpeed = Math.max(this.pendingStrokeSpeed, speed);
    }
  }

  updatePointerNdc(clientX, clientY) {
    this.pointerNdc.x = (clientX / window.innerWidth) * 2 - 1;
    this.pointerNdc.y = -(clientY / window.innerHeight) * 2 + 1;
  }

  applyWorldRotation(rotY, rotX) {
    if (!this.activePotato) return;
    const mesh = this.activePotato.mesh;
    this._qY.setFromAxisAngle(this._axisY, rotY);
    this._qX.setFromAxisAngle(this._axisX, rotX);
    mesh.quaternion.premultiply(this._qY);
    mesh.quaternion.premultiply(this._qX);
    mesh.quaternion.normalize();
  }

  computeTargetCameraPose() {
    const dist = this.state.settings.peelCamDistance;
    if (dist === this._lastCamDist) return;
    this._lastCamDist = dist;
    this.stations.getPeelingCameraPose(dist, this._camPosScratch, this._camLookScratch);
    this.targetCamPos.copy(this._camPosScratch);
    this._lookMat.lookAt(this._camPosScratch, this._camLookScratch, this._upVec);
    this.targetCamQuat.setFromRotationMatrix(this._lookMat);
  }

  enter() {
    if (this.active) return;
    this.active = true;
    this.isLeftDown = false;
    this.isRightDown = false;
    this.rotVelX = 0;
    this.rotVelY = 0;

    if (document.pointerLockElement) {
      document.exitPointerLock();
    }

    this.savedPlayerCamPos.copy(this.camera.position);
    this.savedPlayerCamQuat.copy(this.camera.quaternion);
    this.transitionT = 0;
    this.computeTargetCameraPose();

    this.arms.setPeelerTier(this.state.getUpgradeLevel('peelerTier'));
    this.arms.setMode('peeling');

    this.hud.setPeelingMode(true);
    this.loadNextFromWater();
  }

  commitCompletedPotato(finishedData, animateVisual = true) {
    this.state.recordPeeledPotato(finishedData);
    const qChance = this.state.getPrestigeValue('quantumSlice') || 0;
    const doubled = qChance > 0 && Math.random() < qChance;

    const binCap = this.state.getPeeledBinCapacity();
    let placedInBin = false;
    if (this.state.peeledBin.length < binCap) {
      this.state.peeledBin.push(finishedData);
      placedInBin = true;
    } else {
      const dropPos = this.stations.peeledBinWorldPos.clone().add(new THREE.Vector3(0, 0.25, 0.5));
      const dropped = this.stations.dropPotatoToWorld(
        finishedData,
        'peeled',
        dropPos,
        new THREE.Vector3(0, 0, 1),
        () => this.sfx.playWoodBounce()
      );
      if (dropped) {
        this.hud.showToast('Container pelate pieno! Patata posata a terra.');
      }
    }

    if (doubled && this.state.peeledBin.length < binCap) {
      const clone = { ...finishedData, id: this.state.nextPotatoId++ };
      this.state.peeledBin.push(clone);
      this.hud.showToast('💎 Taglio Quantico! Patata pelata raddoppiata!', 'gold');
    }

    this.state.save();
    this.state.emit('inventory');

    if (animateVisual && placedInBin) {
      this.stations.animatePeeledToBin(finishedData, () => {
        this.stations.syncPeeledBinVisuals();
        this.sfx.playWoodBounce();
      });
    } else {
      this.stations.syncPeeledBinVisuals();
    }
  }

  // Abort peeling cleanly without writing the old local potato back into a freshly loaded/reset state!
  abort() {
    if (!this.active) return;
    this.active = false;
    this.isLeftDown = false;
    this.isRightDown = false;
    this.hasPendingStroke = false;
    this.rotVelX = 0;
    this.rotVelY = 0;

    if (this.activePotato) {
      this.scene.remove(this.activePotato.mesh);
      this.activePotato.dispose();
      this.activePotato = null;
      this.potatoPhase = 'none';
    }

    this.camera.position.copy(this.savedPlayerCamPos);
    this.camera.quaternion.copy(this.savedPlayerCamQuat);
    this.hud.setPeelingMode(false);
    this.arms.setMode(this.state.carriedItems.length > 0 ? 'carrying' : 'idle');
  }

  exit(onExited) {
    if (!this.active) return;
    this.active = false;
    this.isLeftDown = false;
    this.isRightDown = false;
    this.hasPendingStroke = false;
    this.rotVelX = 0;
    this.rotVelY = 0;

    if (this.activePotato) {
      const data = this.activePotato.data;
      const wasCompleting = this.potatoPhase === 'completing';
      this.scene.remove(this.activePotato.mesh);
      this.activePotato.dispose();
      this.activePotato = null;
      this.potatoPhase = 'none';

      if (wasCompleting) {
        // Never lose a potato that already hit completion threshold when exiting mid-celebration!
        this.commitCompletedPotato(data, false);
      } else {
        if (this.state.waterTub.length < this.state.getWaterCapacity()) {
          this.state.waterTub.unshift(data);
          this.stations.syncWaterTubVisuals();
        } else if (this.state.crankBasket.length < this.state.getCrankBasketCapacity()) {
          this.state.crankBasket.push(data);
          this.stations.syncCrankBasketVisuals();
        } else {
          const dropPos = this.stations.waterTubWorldPos.clone().add(new THREE.Vector3(0, 0.25, 0.65));
          this.stations.dropPotatoToWorld(data, 'raw', dropPos, new THREE.Vector3(0, 0, 1));
        }
        this.state.save();
        this.state.emit('inventory');
      }
    }

    this.camera.position.copy(this.savedPlayerCamPos);
    this.camera.quaternion.copy(this.savedPlayerCamQuat);
    this.hud.setPeelingMode(false);
    this.arms.setMode(this.state.carriedItems.length > 0 ? 'carrying' : 'idle');

    if (onExited) onExited();
  }

  loadNextFromWater() {
    if (this.activePotato) {
      this.scene.remove(this.activePotato.mesh);
      this.activePotato.dispose();
      this.activePotato = null;
    }

    if (this.state.waterTub.length === 0) {
      this.potatoPhase = 'none';
      this.hud.updatePeelProgress(0, null, true);
      return;
    }

    const nextData = this.state.waterTub.shift();
    this.stations.syncWaterTubVisuals();
    this.state.save();

    this.activePotato = new PeelablePotato(nextData);

    // Sonic Wash + Hydro Resonance prestige pre-peel right out of the water!
    const prePeelPct = Math.min(
      62,
      this.state.getUpgradeValue('sonicWash') + this.state.getPrestigeLevel('hydroResonance') * 8
    );
    if (prePeelPct > 0) {
      const dirs = [
        new THREE.Vector3(0, 0, 1),
        new THREE.Vector3(0.7, 0.3, 0.6),
        new THREE.Vector3(-0.7, -0.2, 0.65),
        new THREE.Vector3(0, 0.85, 0.45),
        new THREE.Vector3(0, -0.85, 0.45),
      ];
      let dIdx = 0;
      while (this.activePotato.getPeelPercent() < prePeelPct && dIdx < dirs.length) {
        this.activePotato.peelAtLocalPoint(dirs[dIdx], 0.56);
        dIdx++;
      }
      this.activePotato.flushTexture();
    }

    this.enterStartPos.copy(this.stations.waterTubWorldPos);
    this.enterEndPos.copy(this.stations.peelingAnchorWorld);
    this.activePotato.mesh.position.copy(this.enterStartPos);
    this.activePotato.mesh.scale.setScalar(0.55);
    this.scene.add(this.activePotato.mesh);

    this.potatoPhase = 'entering';
    this.phaseTimer = 0;
    this.rotVelX = 0;
    this.rotVelY = 0;
    this.autoTargetDir = null;
    this.hasPendingStroke = false;
    this.lastPeeledDir.set(99, 99, 99);
    this.sfx.playWaterSplash();
    this.hud.updatePeelProgress(
      this.activePotato.getPeelPercent(),
      this.state.getPotatoVarietyInfo(nextData),
      false
    );
  }

  tryPeelStroke(fromNdc, toNdc, speed = 1) {
    if (!this.activePotato || this.potatoPhase !== 'peeling') return;

    const critChance = Math.min(
      0.95,
      this.state.getUpgradeValue('chefInstinct') + this.state.getPrestigeValue('surgicalFlow')
    );
    const isCrit = critChance > 0 && Math.random() < critChance;
    const brushAngleRad = this.state.getEffectivePeelBrushAngle(isCrit);

    // Cap sub-steps cleanly to 3 per frame and skip overlapping stamps for huge high-level brushes!
    const dist = fromNdc.distanceTo(toNdc);
    const steps = Math.max(1, Math.min(3, Math.ceil(dist / 0.045)));
    const pt = this._pt2;
    const minDirStep = Math.min(0.28, brushAngleRad * 0.35);
    let totalNewlyPeeled = 0;
    let hasLastHit = false;

    for (let s = 1; s <= steps; s++) {
      pt.lerpVectors(fromNdc, toNdc, s / steps);
      this.raycaster.setFromCamera(pt, this.camera);
      const hits = this.raycaster.intersectObject(this.activePotato.mesh, false);
      if (hits.length > 0) {
        const hit = hits[0];
        this._vLocal.copy(hit.point);
        this.activePotato.mesh.worldToLocal(this._vLocal);
        this._vDir.copy(this._vLocal).normalize();
        if (this._vDir.distanceTo(this.lastPeeledDir) < minDirStep) continue;
        this.lastPeeledDir.copy(this._vDir);

        const peeled = this.activePotato.peelAtLocalPoint(this._vLocal, brushAngleRad);
        if (peeled > 0) {
          totalNewlyPeeled += peeled;
          hasLastHit = true;
          this._vHitWorld.copy(hit.point);
          if (hit.face) {
            this._vHitNorm
              .copy(hit.face.normal)
              .transformDirection(this.activePotato.mesh.matrixWorld)
              .normalize();
          } else {
            this._vHitNorm.set(0, 0, 1);
          }
        }
      }
    }

    if (totalNewlyPeeled > 0) {
      if (this.state.admin.instantPeel) {
        this.completeCurrentPotato();
        return;
      }

      this.activePotato.flushTexture();
      this.sfx.playPeelScrape(speed);

      if (hasLastHit && Math.random() < Math.min(0.85, 0.32 + totalNewlyPeeled * 0.04)) {
        this.peelEffects.spawnShaving(this._vHitWorld, this._vHitNorm, this.activePotato.varietyId);
      }

      const pct = this.activePotato.getPeelPercent();
      this.hud.updatePeelProgress(pct, this.state.getPotatoVarietyInfo(this.activePotato.data), false);

      if (pct >= this.state.getPeelThreshold()) {
        this.completeCurrentPotato();
      }
    } else if (this.activePotato) {
      this.activePotato.flushTexture();
    }
  }

  completeCurrentPotato() {
    if (!this.activePotato || this.potatoPhase === 'completing') return;
    this.potatoPhase = 'completing';
    this.phaseTimer = 0;
    this.rotVelX = 0;
    this.rotVelY = 0;

    const vInfo = this.state.getPotatoVarietyInfo(this.activePotato.data);
    this.activePotato.snapComplete();
    this.hud.updatePeelProgress(100, vInfo, false);
    this.sfx.playPeelComplete(vInfo.id !== 'normal');
    this.peelEffects.spawnBurst(
      this.activePotato.mesh.position,
      vInfo.sparkHex,
      vInfo.id !== 'normal' ? 28 : 16
    );
  }

  updateArmCursorFollow() {
    if (!this.active) return;

    this.camera.updateMatrixWorld();
    const potatoWorldCenter = this.activePotato
      ? this.activePotato.mesh.position
      : this.stations.peelingAnchorWorld;
    this._vCamCenter.copy(potatoWorldCenter);
    this.camera.worldToLocal(this._vCamCenter);

    const moved =
      Math.abs(this.pointerNdc.x - this._lastArmRayX) > 0.002 ||
      Math.abs(this.pointerNdc.y - this._lastArmRayY) > 0.002 ||
      this.isLeftDown ||
      this.isRightDown ||
      this.transitionT < 1;

    if (moved) {
      this._lastArmRayX = this.pointerNdc.x;
      this._lastArmRayY = this.pointerNdc.y;
      this.raycaster.setFromCamera(this.pointerNdc, this.camera);
      this._vCamLocalNorm.set(0, 0, 1);
      this._armHasCachedHit = false;

      if (this.activePotato && this.potatoPhase === 'peeling') {
        const hits = this.raycaster.intersectObject(this.activePotato.mesh, false);
        if (hits.length > 0) {
          this._armHasCachedHit = true;
          this._vCamLocalPt.copy(hits[0].point);
          this.camera.worldToLocal(this._vCamLocalPt);
          if (hits[0].face) {
            this._vWorldTmp
              .copy(hits[0].face.normal)
              .transformDirection(this.activePotato.mesh.matrixWorld)
              .normalize();
            this._vCamLocalNorm
              .copy(this._vWorldTmp)
              .transformDirection(this.camera.matrixWorldInverse)
              .normalize();
          }
        }
      }

      if (!this._armHasCachedHit) {
        const hoverDist = Math.max(0.32, Math.abs(this._vCamCenter.z) - 0.18);
        this._vCamLocalPt
          .copy(this.raycaster.ray.origin)
          .addScaledVector(this.raycaster.ray.direction, hoverDist);
        this.camera.worldToLocal(this._vCamLocalPt);
      }
    }

    this.arms.setPeelingHandTarget(
      this._vCamLocalPt,
      this._vCamLocalNorm,
      this.isLeftDown,
      this.isRightDown,
      this.rotVelX * 14,
      this.rotVelY * 14,
      this._vCamCenter,
      this._armHasCachedHit
    );
  }

  update(dt) {
    if (!this.active) return;

    // Continuously honor live camera distance setting!
    this.computeTargetCameraPose();

    if (this.transitionT < 1) {
      this.transitionT = Math.min(1, this.transitionT + dt * 5.2);
      const ease = 1 - Math.pow(1 - this.transitionT, 3);
      this.camera.position.lerpVectors(this.savedPlayerCamPos, this.targetCamPos, ease);
      this.camera.quaternion.slerpQuaternions(this.savedPlayerCamQuat, this.targetCamQuat, ease);
    } else {
      const smooth = Math.min(1, dt * 10);
      this.camera.position.lerp(this.targetCamPos, smooth);
      this.camera.quaternion.slerp(this.targetCamQuat, smooth);
    }

    if (this.isRightDown) {
      // Decay velocity while RMB is held stationary so releasing later doesn't replay an old flick
      const holdDecay = Math.pow(0.0005, dt);
      this.rotVelX *= holdDecay;
      this.rotVelY *= holdDecay;
    } else {
      if (Math.abs(this.rotVelX) > 0.0002 || Math.abs(this.rotVelY) > 0.0002) {
        const frameScale = Math.min(2.5, dt * 60);
        this.applyWorldRotation(this.rotVelX * frameScale, this.rotVelY * frameScale);
        this.rotVelX *= Math.pow(0.08, dt);
        this.rotVelY *= Math.pow(0.08, dt);
      }
    }

    if (this.potatoPhase === 'entering' && this.activePotato) {
      this.phaseTimer += dt;
      const enterDur = Math.max(0.1, this.state.getUpgradeValue('chronoHands') || 0.44);
      const t = Math.min(1, this.phaseTimer / enterDur);
      const e = 1 - Math.pow(1 - t, 3);
      this.activePotato.mesh.position.lerpVectors(this.enterStartPos, this.enterEndPos, e);
      this.activePotato.mesh.position.y += Math.sin(t * Math.PI) * 0.24;
      this.activePotato.mesh.scale.setScalar(0.55 + e * 0.45);
      this.activePotato.mesh.rotation.y += dt * 4.2;

      if (t >= 1) {
        this.potatoPhase = 'peeling';
        this.hasPendingStroke = false;
        this.activePotato.mesh.position.copy(this.enterEndPos);
        this.activePotato.mesh.scale.setScalar(1.0);
      }
    } else if (this.potatoPhase === 'peeling' && this.activePotato) {
      this.activePotato.mesh.position.y =
        this.stations.peelingAnchorWorld.y + Math.sin(performance.now() * 0.0028) * 0.005;

      const autoSpeed = this.state.getEffectiveAutoRotateSpeed();
      if (autoSpeed > 0 && this.state.autoRotateEnabled && !this.isRightDown) {
        this.autoRetargetTimer -= dt;
        if (this.autoRetargetTimer <= 0 || !this.autoTargetDir) {
          this.autoTargetDir = this.activePotato.getUnpeeledTargetDirection();
          this.autoRetargetTimer = 0.26;
        }
        if (this.autoTargetDir) {
          this._vCurDir
            .copy(this.autoTargetDir)
            .applyQuaternion(this.activePotato.mesh.quaternion)
            .normalize();
          if (this._vCurDir.dot(this._vDesDir) < 0.992) {
            this._qDelta.setFromUnitVectors(this._vCurDir, this._vDesDir);
            this._qTarget.copy(this._qDelta).multiply(this.activePotato.mesh.quaternion).normalize();
            this.activePotato.mesh.quaternion.slerp(this._qTarget, Math.min(1, dt * autoSpeed * 1.4));
          }
        }
      }

      // Flush batched peeling stroke cleanly ONCE per frame!
      if (this.hasPendingStroke) {
        this.hasPendingStroke = false;
        this.tryPeelStroke(this.pendingStrokeFrom, this.pendingStrokeTo, this.pendingStrokeSpeed);
      } else if (this.isLeftDown && autoSpeed > 0 && this.state.autoRotateEnabled) {
        this.lastPeeledDir.set(99, 99, 99);
        this.tryPeelStroke(this.pointerNdc, this.pointerNdc, 0.7);
      }
    } else if (this.potatoPhase === 'completing' && this.activePotato) {
      this.phaseTimer += dt;
      const s = 1.0 + Math.sin(Math.min(1, this.phaseTimer / 0.26) * Math.PI) * 0.14;
      this.activePotato.mesh.scale.setScalar(s);
      this.activePotato.mesh.rotation.y += dt * 7.5;

      if (this.phaseTimer >= 0.28) {
        const finishedData = this.activePotato.data;
        this.scene.remove(this.activePotato.mesh);
        this.activePotato.dispose();
        this.activePotato = null;

        this.commitCompletedPotato(finishedData, true);
        this.loadNextFromWater();
      }
    } else if (this.potatoPhase === 'none' && !this.activePotato && this.state.waterTub.length > 0) {
      // Automatically pull the next potato if the Water Drone (or Admin) refilled the tub while waiting!
      this.loadNextFromWater();
    }

    this.updateArmCursorFollow();
  }
}
