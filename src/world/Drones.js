// Physical 3D Animated Automation Drones:
// 1. Water Transport Drone (Spara-Patate Catch Tray -> Water Basin)
// 2. Shipping Delivery Drone (Peeled Container -> Sales Pneumatic Tube)
// Note: NO auto-peel drone — peeling is always performed by the player!
import * as THREE from 'three';
import { createWorldPotatoMesh } from '../entities/PotatoFactory.js';
import { mergeStaticGroup } from '../utils/PerfUtils.js';

class HoverDrone {
  constructor(scene, accentHex, bodyHex, homePos) {
    this.scene = scene;
    this.homePos = homePos.clone();
    this.pos = homePos.clone();
    this.targetPos = homePos.clone();
    this.state = 'idle'; // 'idle' | 'to_pickup' | 'to_dropoff' | 'returning'
    this.cooldown = 0;
    this.carriedData = null;
    this.carriedMesh = null;
    this.time = Math.random() * 10;

    this.group = new THREE.Group();
    this.group.position.copy(this.pos);
    this.group.visible = false;

    const bodyMat = new THREE.MeshStandardMaterial({
      color: bodyHex,
      roughness: 0.28,
      metalness: 0.45,
    });
    const darkMat = new THREE.MeshStandardMaterial({
      color: 0x252d3b,
      roughness: 0.36,
      metalness: 0.72,
    });
    const glowMat = new THREE.MeshStandardMaterial({
      color: accentHex,
      emissive: accentHex,
      emissiveIntensity: 1.7,
    });

    // Sleek spherical-domed sci-fi drone chassis
    const hull = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 10), bodyMat);
    hull.scale.set(1.12, 0.78, 1.18);
    hull.castShadow = false;
    this.group.add(hull);

    // Waist titanium collar
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.02, 10, 22), darkMat);
    collar.rotation.x = Math.PI / 2;
    this.group.add(collar);

    // Expressive front visor + glowing optic eye
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.068, 0.05), darkMat);
    visor.position.set(0, 0.015, 0.165);
    this.group.add(visor);

    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.026, 12, 10), glowMat);
    eye.scale.set(1.4, 0.85, 0.6);
    eye.position.set(0, 0.015, 0.19);
    this.group.add(eye);

    // Top telemetry antenna with glowing tip
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.008, 0.12, 8), darkMat);
    ant.position.set(0, 0.17, -0.04);
    this.group.add(ant);
    const antTip = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 8), glowMat);
    antTip.position.set(0, 0.235, -0.04);
    this.group.add(antTip);

    // 4 Side micro-thruster pods with glowing hover rings
    this.thrusters = [];
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.025, 0.03), darkMat);
        arm.position.set(sx * 0.19, 0.01, sz * 0.12);
        arm.rotation.y = sx * sz * -0.45;
        this.group.add(arm);

        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.01, 8, 16), glowMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.set(sx * 0.25, -0.005, sz * 0.16);
        this.group.add(ring);
        this.thrusters.push(ring);
      }
    }

    // Articulated dual magnetic claw arms underneath
    this.clawGroup = new THREE.Group();
    this.clawGroup.position.set(0, -0.14, 0);
    for (const sx of [-1, 1]) {
      const prong = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.12, 0.028), darkMat);
      prong.position.set(sx * 0.075, -0.04, 0);
      prong.rotation.z = sx * 0.22;
      this.clawGroup.add(prong);
    }
    this.clawSocket = new THREE.Group();
    this.clawSocket.position.set(0, -0.095, 0);
    this.clawGroup.add(this.clawSocket);
    this.group.add(this.clawGroup);

    // Batch static drone hull/collar/visor/arms/prongs by material -> cuts 17 draw calls to 3!
    mergeStaticGroup(this.group, {
      exclude: new Set([...this.thrusters, this.clawSocket]),
      freezeMatrices: false,
    });

    this._deltaScratch = new THREE.Vector3();
    scene.add(this.group);
  }

  attachPotato(potatoData, type) {
    this.clearPotato();
    this.carriedData = potatoData;
    this.carriedMesh = createWorldPotatoMesh(potatoData, type, 0.08);
    this.clawSocket.add(this.carriedMesh);
  }

  clearPotato() {
    if (this.carriedMesh) {
      this.clawSocket.remove(this.carriedMesh);
      this.carriedMesh = null;
    }
    this.carriedData = null;
  }

  moveTowards(target, speed, dt) {
    const delta = this._deltaScratch.copy(target).sub(this.pos);
    const dist = delta.length();
    if (dist <= speed * dt + 0.04) {
      this.pos.copy(target);
      return true;
    }
    delta.normalize();
    this.pos.addScaledVector(delta, speed * dt);

    // Smoothly face flight direction & bank slightly forward!
    const desiredYaw = Math.atan2(delta.x, delta.z);
    let diff = desiredYaw - this.group.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.group.rotation.y += diff * Math.min(1, dt * 8);
    this.group.rotation.x = THREE.MathUtils.lerp(this.group.rotation.x, 0.18, Math.min(1, dt * 6));
    return false;
  }

  updateVisualHover(dt) {
    this.time += dt;
    const bob = Math.sin(this.time * 3.4) * 0.055;
    this.group.position.set(this.pos.x, this.pos.y + bob, this.pos.z);
    if (this.state === 'idle') {
      this.group.rotation.x = THREE.MathUtils.lerp(this.group.rotation.x, 0, Math.min(1, dt * 5));
      this.group.rotation.y += Math.sin(this.time * 0.7) * dt * 0.3;
    }
    for (const r of this.thrusters) {
      r.scale.setScalar(0.95 + Math.sin(this.time * 16) * 0.06);
    }
  }
}

export class DroneFleet {
  constructor(scene, stations, state, sfx, callbacks) {
    this.scene = scene;
    this.stations = stations;
    this.state = state;
    this.sfx = sfx;
    this.callbacks = callbacks; // { onDroneDeliver(potatoData) }

    // Drone 1: Cyan Water-Transport Drone (Crank Tray -> Water Tub)
    this.waterDrone = new HoverDrone(
      scene,
      0x5ff5e8,
      0xe8eef5,
      new THREE.Vector3(-2.15, 2.05, -1.25)
    );

    // Drone 2: Golden-Amber Shipping Drone (Peeled Bin -> Sales Tube)
    this.shipDrone = new HoverDrone(
      scene,
      0xffca57,
      0x343f52,
      new THREE.Vector3(2.15, 2.05, -1.25)
    );

    this._dropOrigin = new THREE.Vector3();
    this.refreshVisibility();
  }

  parkDrone(d) {
    d.clearPotato();
    d.state = 'idle';
    d.cooldown = 0;
    d.pos.copy(d.homePos);
    d.group.position.copy(d.homePos);
    d.group.rotation.set(0, 0, 0);
  }

  // Safely return any mid-flight carried potatoes back to station containers (e.g. before tab unload or downgrade)
  returnCarriedToInventory() {
    let returned = false;
    if (this.waterDrone.carriedData) {
      this.state.crankBasket.push(this.waterDrone.carriedData);
      this.parkDrone(this.waterDrone);
      this.stations.syncCrankBasketVisuals();
      returned = true;
    }
    if (this.shipDrone.carriedData) {
      this.state.peeledBin.push(this.shipDrone.carriedData);
      this.parkDrone(this.shipDrone);
      this.stations.syncPeeledBinVisuals();
      returned = true;
    }
    if (returned) {
      this.state.emit('inventory');
    }
    return returned;
  }

  refreshVisibility() {
    const hasWaterDrone = this.state.getUpgradeLevel('autoTransfer') > 0;
    const hasShipDrone = this.state.getUpgradeLevel('autoShipDrone') > 0;

    this.waterDrone.group.visible = hasWaterDrone;
    if (!hasWaterDrone) {
      if (this.waterDrone.carriedData) {
        this.state.crankBasket.push(this.waterDrone.carriedData);
        this.stations.syncCrankBasketVisuals();
      }
      this.parkDrone(this.waterDrone);
    }

    this.shipDrone.group.visible = hasShipDrone;
    if (!hasShipDrone) {
      if (this.shipDrone.carriedData) {
        this.state.peeledBin.push(this.shipDrone.carriedData);
        this.stations.syncPeeledBinVisuals();
      }
      this.parkDrone(this.shipDrone);
    }
  }

  reset() {
    this.parkDrone(this.waterDrone);
    this.parkDrone(this.shipDrone);

    this._dropOrigin = new THREE.Vector3();
    this.refreshVisibility();
  }

  update(dt, isPeelingActive = false) {
    const coreMult = this.state.getUpgradeValue('singularityCore') || 1.0;
    const droneProto = this.state.getPrestigeValue('droneProtocol') || 1.0;
    const effMult = coreMult * droneProto;
    this.updateWaterDrone(dt, effMult, isPeelingActive);
    this.updateShipDrone(dt, effMult, isPeelingActive);
  }

  updateWaterDrone(dt, coreMult, isPeelingActive) {
    const d = this.waterDrone;
    const cycle = this.state.getUpgradeValue('autoTransfer');
    if (cycle <= 0) return;

    const flightSpeed = 2.6 + (4.5 - Math.min(4.0, cycle)) * 0.75 * coreMult;

    if (d.state === 'idle') {
      d.cooldown -= dt * coreMult;
      if (
        d.cooldown <= 0 &&
        this.state.crankBasket.length > 0 &&
        this.state.waterTub.length < this.state.getWaterCapacity()
      ) {
        d.targetPos.copy(this.stations.getCrankBasketWorldPos());
        d.targetPos.y += 0.52;
        d.state = 'to_pickup';
      }
    } else if (d.state === 'to_pickup') {
      if (d.moveTowards(d.targetPos, flightSpeed, dt)) {
        if (
          this.state.crankBasket.length > 0 &&
          this.state.waterTub.length < this.state.getWaterCapacity()
        ) {
          const item = this.state.crankBasket.pop();
          this.stations.syncCrankBasketVisuals();
          d.attachPotato(item, 'raw');
          d.targetPos.copy(this.stations.waterTubWorldPos);
          d.targetPos.y += 0.56;
          d.state = 'to_dropoff';
          this.state.save();
          this.state.emit('inventory');
        } else {
          d.state = 'returning';
        }
      }
    } else if (d.state === 'to_dropoff') {
      if (d.moveTowards(d.targetPos, flightSpeed, dt)) {
        const item = d.carriedData;
        this._dropOrigin.set(d.pos.x, d.pos.y - 0.22, d.pos.z);
        d.clearPotato();

        if (item) {
          if (this.state.waterTub.length < this.state.getWaterCapacity()) {
            this.state.waterTub.push(item);
            this.stations.animateDropIntoWater(item, this._dropOrigin, () => {
              if (!isPeelingActive) this.sfx.playWaterSplash();
            });
          } else {
            // Water got filled by player while flying -> return safely to crank basket
            this.state.crankBasket.push(item);
            this.stations.syncCrankBasketVisuals();
          }
          this.state.save();
          this.state.emit('inventory');
        }
        d.cooldown = Math.max(0.35, cycle * 0.42);
        d.state = 'returning';
      }
    } else if (d.state === 'returning') {
      if (d.moveTowards(d.homePos, flightSpeed * 0.9, dt)) {
        d.state = 'idle';
      }
    }

    d.updateVisualHover(dt);
  }

  updateShipDrone(dt, coreMult, isPeelingActive) {
    const d = this.shipDrone;
    const cycle = this.state.getUpgradeValue('autoShipDrone');
    if (cycle <= 0) return;

    const flightSpeed = 2.6 + (4.8 - Math.min(4.3, cycle)) * 0.75 * coreMult;

    if (d.state === 'idle') {
      d.cooldown -= dt * coreMult;
      if (d.cooldown <= 0 && this.state.peeledBin.length > 0) {
        d.targetPos.copy(this.stations.peeledBinWorldPos);
        d.targetPos.y += 0.52;
        d.state = 'to_pickup';
      }
    } else if (d.state === 'to_pickup') {
      if (d.moveTowards(d.targetPos, flightSpeed, dt)) {
        if (this.state.peeledBin.length > 0) {
          const item = this.state.peeledBin.pop();
          this.stations.syncPeeledBinVisuals();
          d.attachPotato(item, 'peeled');
          d.targetPos.copy(this.stations.salesHopperWorld);
          d.targetPos.y += 0.52;
          d.state = 'to_dropoff';
          this.state.save();
          this.state.emit('inventory');
        } else {
          d.state = 'returning';
        }
      }
    } else if (d.state === 'to_dropoff') {
      if (d.moveTowards(d.targetPos, flightSpeed, dt)) {
        const item = d.carriedData;
        this._dropOrigin.set(d.pos.x, d.pos.y - 0.22, d.pos.z);
        d.clearPotato();
        if (item && this.callbacks.onDroneDeliver) {
          this.callbacks.onDroneDeliver(item, this._dropOrigin, isPeelingActive);
        }
        d.cooldown = Math.max(0.35, cycle * 0.42);
        d.state = 'returning';
      }
    } else if (d.state === 'returning') {
      if (d.moveTowards(d.homePos, flightSpeed * 0.9, dt)) {
        d.state = 'idle';
      }
    }

    d.updateVisualHover(dt);
  }
}
