import './style.css';
import * as THREE from 'three';
import {
  CUSTOMIZATION_CATALOG,
  GameState,
  PRESTIGE_TREE,
  SECTORS,
  TROPHIES,
  UPGRADES,
  formatCredits,
} from './state.js';
import { SoundEffects } from './audio.js';
import { SPACE_EVENTS, SpaceBackdrop } from './world/SpaceBackdrop.js';
import { Warehouse } from './world/Warehouse.js';
import { Stations } from './world/Stations.js';
import { DroneFleet } from './world/Drones.js';
import { TrophyShowcase } from './world/Trophies.js';
import { PeelEffects } from './entities/PotatoFactory.js';
import { FirstPersonArms } from './player/FirstPersonArms.js';
import { PeelingController } from './systems/PeelingController.js';
import { WarpCinematic } from './systems/WarpCinematic.js';
import { HUD } from './ui/HUD.js';
import { SaveManager } from './save/SaveManager.js';

const TUTORIAL_DONE_KEY = 'patate_in_orbita_tutorial_done_v1';

class PotatoOrbitGame {
  constructor() {
    this.state = new GameState();
    this.sfx = new SoundEffects();
    this.sfx.setMuted(this.state.sfxMuted);
    this.sfx.setMasterMuted(this.state.masterMuted);
    this.sfx.setVolume(this.state.settings.sfxVolume);
    this.sfx.setMusicEnabled(this.state.settings.musicEnabled);
    this.sfx.setMusicVolume(this.state.settings.musicVolume);

    this.hasStarted = false;
    this.tutorialActive = false;
    this.tutorialStep = 0;

    // Player first-person movement state
    this.playerPos = new THREE.Vector3(0, 1.62, 1.55);
    this.playerVel = new THREE.Vector3();
    this.yaw = 0;
    this.pitch = -0.05;
    this.keys = new Set();
    this.isMouseDown = false;
    this.currentFov = this.state.settings.fov;
    this.softLookActive = false;
    this.lastSoftMouseX = null;
    this.lastSoftMouseY = null;

    // Crank, passive dividend & cosmic event timers
    this.crankProgress = 0;
    this.crankAngle = 0;
    this.isCrankingNow = false;
    this.autoCrankProgress = 0;
    this.stockExchangeTimer = 0;
    this.nextEventCountdown = 26; // First chill space event arrives after ~26s!
    this.lastEventIndex = -1;

    // Center screen raycaster & reusable movement scratch vectors (zero per-frame GC!)
    this.raycaster = new THREE.Raycaster();
    this.centerNdc = new THREE.Vector2(0, 0);
    this.hoveredInteractId = null;
    this.hoveredObject = null;
    this._moveFwd = new THREE.Vector3();
    this._moveRight = new THREE.Vector3();
    this._moveDir = new THREE.Vector3();
    this._raycastTimer = 0;
    this._lastRayX = 999;
    this._lastRayZ = 999;
    this._lastRayYaw = 999;
    this._lastRayPitch = 999;

    // Adaptive FPS Governor & Render Throttling (guarantees buttery smooth 60fps on laptops!)
    this._smoothFps = 60;
    this._autoScale = Math.min(window.devicePixelRatio || 1, 1.0);
    this._autoLowTier = false;
    this._lastGraphicsQuality = this.state.settings.graphicsQuality || 'auto';
    this._fpsLowTimer = 0;
    this._fpsHighTimer = 0;
    this._fpsUiTimer = 0;
    this._lastModalRenderTime = 0;
    this._worldEpoch = 0;
    this._pendingWorldSync = false;
    this._boundAnimate = () => this.animate();

    this.bootReady = false;
    this.saveManager = new SaveManager(this.state, {
      onBeforeExternalLoad: () => this.prepareBeforeExternalLoad(),
      onBeforeUnloadSave: () => {
        if (this.drones) this.drones.returnCarriedToInventory();
      },
      onCloudHydrated: (source) => this.syncWorldAfterExternalLoad(source),
      onAutoSaveTick: (info) => {
        if (this.hud) this.hud.flashAutoSaveBadge(info);
      },
      onStatusChange: (snap) => {
        if (this.hud) this.hud.updateSaveStatus(snap);
      },
    });
    this.state.setSaveManager(this.saveManager);

    this.initHUD();
    this.hud.syncMainMenuStats();
    this.hud.updateSaveStatus(this.saveManager.getStatusSnapshot());
    this.setupAutoFullscreen();
    this.boot();
  }

  waitBootStep(ms = 140) {
    return new Promise((resolve) => {
      requestAnimationFrame(() => setTimeout(resolve, ms));
    });
  }

  async boot() {
    this.hud.setBootProgress(12, 'Caricamento salvataggio e profilo giocatore...', 0);
    await this.saveManager.init();
    this.hud.syncMainMenuStats();
    this.hud.updateSaveStatus(this.saveManager.getStatusSnapshot());
    await this.waitBootStep(140);

    this.initRenderer();
    this.hud.setBootProgress(38, 'Generazione stelle, pianeti e nebulose...', 1);
    await this.waitBootStep(220);

    this.space = new SpaceBackdrop(this.scene, this.state.sectorIndex);
    this.warehouse = new Warehouse(this.scene);
    this.warehouse.setSectorLighting(this.state.getCurrentSector());
    this.hud.setBootProgress(64, 'Allestimento magazzino, droni e stazioni...', 2);
    await this.waitBootStep(240);

    this.stations = new Stations(this.scene, this.warehouse, this.state);
    this.peelEffects = new PeelEffects(this.scene);
    this.trophies = new TrophyShowcase(this.scene, this.stations, this.state);
    this.drones = new DroneFleet(this.scene, this.stations, this.state, this.sfx, {
      onDroneDeliver: (potato, fromPos, isPeeling) => this.handleDroneDelivery(potato, fromPos, isPeeling),
    });
    this.arms = new FirstPersonArms(this.camera);
    this.applyAllCosmetics();
    this.applyGraphicsQuality();
    this.hud.setBootProgress(86, 'Compilazione luci, shader e audio spaziale...', 3);
    await this.waitBootStep(240);

    // Pre-compile all WebGL shader programs once at startup -> ZERO first-frame/first-turn hitch!
    this.renderer.compile(this.scene, this.camera);
    this.renderer.shadowMap.needsUpdate = true;
    this.initPeelingController();
    this.initWarpCinematic();
    this.bindInputEvents();

    // React to live settings updates, trophy unlocks & first-time tutorial steps
    this.state.subscribe((event, payload) => {
      if (event === 'settings') {
        this.applySettingsLive();
      } else if (event === 'peeled') {
        this.advanceTutorialTo(3);
      } else if (event === 'delivery') {
        this.advanceTutorialTo(4);
      } else if (event === 'trophies' && Array.isArray(payload)) {
        this.trophies.syncUnlockStates(this.peelEffects);
        for (const t of payload) {
          this.sfx.playOrderComplete();
          this.hud.showToast(`🏆 Trofeo Sbloccato: ${t.name}!`, 'gold');
        }
      }
    });

    this.arms.syncCarriedPotatoes(this.state.carriedType, this.state.carriedItems);
    this.arms.setMode(this.state.carriedItems.length > 0 ? 'carrying' : 'idle');

    this.clock = new THREE.Clock();
    this.animate();

    this.hud.setBootProgress(100, "Stazione orbitale pronta all'attracco!", 4);
    await this.waitBootStep(360);

    this.bootReady = true;
    if (this._pendingWorldSync) {
      this._pendingWorldSync = false;
      this.syncWorld3DFromState();
      this.hud.syncAll();
      this.hud.syncMainMenuStats();
    }
    this.hud.setBootReady();
  }

  initRenderer() {
    const app = document.getElementById('app');
    this.scene = new THREE.Scene();

    this.camera = new THREE.PerspectiveCamera(
      this.state.settings.fov,
      window.innerWidth / window.innerHeight,
      0.04,
      360
    );
    this.camera.rotation.order = 'YXZ';
    this.camera.position.copy(this.playerPos);
    this.camera.rotation.set(this.pitch, this.yaw, 0);
    this.scene.add(this.camera);

    // Disable expensive 4x MSAA & stencil buffer -> huge GPU fill-rate boost on laptop integrated GPUs!
    this.renderer = new THREE.WebGLRenderer({
      antialias: false,
      stencil: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(this._autoScale);
    this.renderer.shadowMap.enabled = !!this.state.settings.shadows;
    this.renderer.shadowMap.type = THREE.BasicShadowMap;
    // Bake static warehouse shadows ONCE instead of re-rendering shadow maps every frame (0ms/frame!)
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.domElement.tabIndex = 0;
    this.renderer.domElement.style.outline = 'none';

    app.appendChild(this.renderer.domElement);

    const handleViewportResize = () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
      this.applyGraphicsQuality();
    };
    window.addEventListener('resize', handleViewportResize);
    document.addEventListener('fullscreenchange', handleViewportResize);
    document.addEventListener('webkitfullscreenchange', handleViewportResize);
  }

  applyGraphicsQuality() {
    const q = this.state.settings.graphicsQuality || 'auto';
    const dpr = window.devicePixelRatio || 1;

    if (q === 'low') {
      this._autoScale = 0.72;
      this._autoLowTier = true;
    } else if (q === 'medium') {
      this._autoScale = Math.min(dpr, 1.0);
      this._autoLowTier = false;
    } else if (q === 'high') {
      this._autoScale = Math.min(dpr, 1.35);
      this._autoLowTier = false;
    } else {
      // 'auto': reset low-tier lock when switching back from another preset, then clamp safely
      if (this._lastGraphicsQuality !== 'auto') {
        this._autoLowTier = false;
        this._autoScale = Math.min(dpr, 1.0);
        this._fpsLowTimer = 0;
        this._fpsHighTimer = 0;
      }
      this._autoScale = Math.max(0.62, Math.min(Math.min(dpr, 1.0), this._autoScale));
    }
    this._lastGraphicsQuality = q;

    this.renderer.setPixelRatio(this._autoScale);
    const allowShadows = !!this.state.settings.shadows && q !== 'low' && !this._autoLowTier;
    this.renderer.shadowMap.enabled = allowShadows;
    this.renderer.shadowMap.needsUpdate = true;

    if (this.warehouse) {
      this.warehouse.setQualityTier(q === 'low' || this._autoLowTier ? 'low' : 'medium');
    }
  }

  applySettingsLive() {
    this.sfx.setVolume(this.state.settings.sfxVolume);
    this.sfx.setMusicEnabled(this.state.settings.musicEnabled);
    this.sfx.setMusicVolume(this.state.settings.musicVolume);
    if (this.saveManager) this.saveManager.restartAutoSaveTimer();
    if (this.renderer) this.applyGraphicsQuality();
  }

  prepareBeforeExternalLoad() {
    this._worldEpoch++;
    if (this.warpCinematic?.active) this.warpCinematic.abort();
    if (this.peeling?.active) this.peeling.abort();
    if (this.drones) this.drones.reset();
    if (this.stations) this.stations.clearFlyingPotatoes();
  }

  syncWorld3DFromState() {
    if (!this.space || !this.warehouse || !this.stations || !this.arms) return;
    this.space.setSector(this.state.sectorIndex);
    this.space.setActiveEvent(null, true);
    this.warehouse.setSectorLighting(this.state.getCurrentSector());
    this.applyAllCosmetics();
    this.stations.clearFlyingPotatoes();
    this.stations.syncAllInventories();
    this.stations.refreshOrderBoard();
    this.stations.refreshUpgradeVisuals();
    if (this.drones) this.drones.reset();
    if (this.trophies) this.trophies.syncUnlockStates();
    this.arms.setPeelerTier(this.state.getUpgradeLevel('peelerTier'));
    this.arms.syncCarriedPotatoes(this.state.carriedType, this.state.carriedItems);
    this.arms.setMode(this.state.carriedItems.length > 0 ? 'carrying' : 'idle');
  }

  syncWorldAfterExternalLoad(source = 'cloud_loaded') {
    this._worldEpoch++;
    this.crankProgress = 0;
    this.autoCrankProgress = 0;
    this.isCrankingNow = false;
    this.stockExchangeTimer = 0;
    this.nextEventCountdown = 26;
    this.playerVel.set(0, 0, 0);

    this.sfx.setMuted(this.state.sfxMuted);
    this.sfx.setMasterMuted(this.state.masterMuted);
    this.applySettingsLive();

    if (this.bootReady && this.space && this.warehouse && this.stations && this.arms) {
      if (this.warpCinematic?.active) this.warpCinematic.abort();
      if (this.peeling?.active) this.peeling.abort();
      this.syncWorld3DFromState();
    } else {
      this._pendingWorldSync = true;
    }
    this.hud.updateSpaceEvent(null);
    this.hud.syncAll();
    this.hud.syncMainMenuStats();
    if (this.hasStarted && this.state.prestigeTreeWindowOpen && !this.hud.prestigeOpen) {
      this.openPrestigeTree();
    }
    if (source === 'cloud_loaded') {
      this.hud.showToast('☁️ Partita sincronizzata automaticamente dal Cloud!', 'gold');
    } else if (source === 'local_recovery') {
      this.hud.showToast('💾 Salvataggio ripristinato automaticamente dal backup locale!', 'mint');
    }
  }

  async handleSignOut() {
    await this.saveManager.signOutUser();
    this.hud.showToast('Disconnesso dall’account Cloud (salvataggio locale attivo).', 'mint');
  }

  applyAllCosmetics() {
    const c = this.state.customization;
    if (!c) return;
    const themeDef = CUSTOMIZATION_CATALOG.themes.find((x) => x.id === c.theme) || CUSTOMIZATION_CATALOG.themes[0];
    const watchDef = CUSTOMIZATION_CATALOG.watches.find((x) => x.id === c.watch) || CUSTOMIZATION_CATALOG.watches[0];
    const sleeveDef = CUSTOMIZATION_CATALOG.sleeves.find((x) => x.id === c.sleeve) || CUSTOMIZATION_CATALOG.sleeves[0];
    this.warehouse.applyTheme(themeDef);
    this.warehouse.syncDecorVisibility(c.enabledDecor || {});
    this.arms.applyWatchStyle(watchDef);
    this.arms.applySleeveStyle(sleeveDef);
  }

  initHUD() {
    this.hud = new HUD(this.state, {
      onStartPlay: () => this.startPlay(),
      onSkipTutorial: () => this.skipTutorial(),
      onToggleFullscreen: () => this.toggleFullscreen(),
      onResetSave: () => this.resetGame(),
      onSignInGoogle: () => this.saveManager.signInWithGoogle(),
      onSignInEmail: (email, pass) => this.saveManager.signInWithEmail(email, pass),
      onRegisterEmail: (email, pass, name) => this.saveManager.registerWithEmail(email, pass, name),
      onSignOut: () => this.handleSignOut(),
      onSetPlayerName: (name) => this.saveManager.setPlayerName(name),
      onToggleMute: (muted) => this.sfx.setMuted(muted),
      onToggleMasterMute: (muted) => this.sfx.setMasterMuted(muted),
      onOpenShop: () => this.openShop(),
      onCloseShop: () => this.closeShop(),
      onOpenSettings: () => this.openSettings(),
      onCloseSettings: () => this.closeSettings(),
      onOpenAdmin: () => this.openAdmin(),
      onCloseAdmin: () => this.closeAdmin(),
      onClosePause: () => this.closePause(),
      onOpenOrders: () => this.openOrders(),
      onCloseOrders: () => this.closeOrders(),
      onSelectOrderSlot: (idx) => this.selectOrderSlot(idx),
      onRefreshOrders: () => this.refreshOrderBoardChoices(),
      onOpenCustom: () => this.openCustom(),
      onCloseCustom: () => this.closeCustom(),
      onCosmeticAction: (cat, id) => this.handleCosmeticAction(cat, id),
      onOpenRebirth: () => this.openRebirth(),
      onCloseRebirth: () => this.closeRebirth(),
      onTriggerRebirth: (forceAdmin) => this.triggerRebirth(forceAdmin),
      onBuyPrestigeNode: (id) => this.buyPrestigeNode(id),
      onClosePrestigeTree: () => this.closePrestigeTree(),
      onAdminAction: (act, val) => this.handleAdminAction(act, val),
      onExitPeeling: () => this.exitPeelingMode(),
      onBuyUpgrade: (id) => this.buyUpgrade(id),
    });
  }

  initWarpCinematic() {
    this.warpCinematic = new WarpCinematic({
      scene: this.scene,
      camera: this.camera,
      warehouse: this.warehouse,
      stations: this.stations,
      space: this.space,
      arms: this.arms,
      hud: this.hud,
      sfx: this.sfx,
      renderer: this.renderer,
    });
  }

  initPeelingController() {
    this.peeling = new PeelingController({
      scene: this.scene,
      camera: this.camera,
      stations: this.stations,
      arms: this.arms,
      state: this.state,
      sfx: this.sfx,
      peelEffects: this.peelEffects,
      hud: this.hud,
    });
  }

  bindInputEvents() {
    // Open cozy Pause Menu if ESC unlocks PointerLock while walking in-window!
    document.addEventListener('pointerlockchange', () => {
      const locked = document.pointerLockElement === this.renderer.domElement;
      if (locked) {
        if (this.peeling.active || this.warpCinematic.active || this.hud.hasBlockingModal()) {
          document.exitPointerLock();
          return;
        }
        this.softLookActive = false;
        this.lastSoftMouseX = null;
        this.lastSoftMouseY = null;
        this.renderer.domElement.style.cursor = 'none';
      } else {
        this.isMouseDown = false;
        this.keys.clear();
        if (!this.softLookActive) {
          this.renderer.domElement.style.cursor = '';
        }
        if (
          this.hasStarted &&
          document.hasFocus() &&
          !this.peeling.active &&
          !this.warpCinematic.active &&
          !this.hud.hasBlockingModal()
        ) {
          this.openPause();
        }
      }
    });

    window.addEventListener('blur', () => {
      this.isMouseDown = false;
      this.keys.clear();
      this.playerVel.set(0, 0, 0);
      if (this.peeling) {
        this.peeling.isLeftDown = false;
        this.peeling.isRightDown = false;
      }
      this.softLookActive = false;
      this.lastSoftMouseX = null;
      this.lastSoftMouseY = null;
      this.renderer.domElement.style.cursor = '';
      this.state.save(true);
    });

    window.addEventListener('beforeunload', () => {
      if (this.drones) this.drones.returnCarriedToInventory();
      this.state.save(true);
    });

    // Mouse look in First-Person mode (works seamlessly via PointerLock AND soft-look fallback!)
    window.addEventListener('mousemove', (e) => {
      if (!this.hasStarted || this.peeling.active || this.warpCinematic.active || this.hud.hasBlockingModal()) {
        this.lastSoftMouseX = e.clientX;
        this.lastSoftMouseY = e.clientY;
        return;
      }

      const sens = 0.0021 * this.state.settings.lookSensitivity;
      const ySign = this.state.settings.invertY ? -1 : 1;
      if (document.pointerLockElement === this.renderer.domElement) {
        this.yaw -= e.movementX * sens;
        this.pitch = THREE.MathUtils.clamp(this.pitch - e.movementY * sens * ySign, -1.26, 1.26);
        return;
      }

      if (this.softLookActive) {
        if (this.lastSoftMouseX !== null && this.lastSoftMouseY !== null) {
          const dx = THREE.MathUtils.clamp(e.clientX - this.lastSoftMouseX, -90, 90);
          const dy = THREE.MathUtils.clamp(e.clientY - this.lastSoftMouseY, -90, 90);
          this.yaw -= dx * sens * 1.15;
          this.pitch = THREE.MathUtils.clamp(this.pitch - dy * sens * 1.15 * ySign, -1.26, 1.26);
        }
        this.lastSoftMouseX = e.clientX;
        this.lastSoftMouseY = e.clientY;
      }
    });

    // Keyboard movement & clean shortcuts
    window.addEventListener('keydown', (e) => {
      const code = e.code;
      const inInput =
        e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA');

      if (this.warpCinematic.active) return;

      if (code === 'Escape') {
        // Never accidentally close the exclusive Post-Rebirth Prestige Tree with ESC!
        if (this.hud.prestigeOpen) return;
        if (this.hud.ordersOpen) {
          this.closeOrders();
          return;
        }
        if (this.hud.customOpen) {
          this.closeCustom();
          return;
        }
        if (this.hud.rebirthOpen) {
          this.closeRebirth();
          return;
        }
        if (this.hud.adminOpen) {
          this.closeAdmin();
          return;
        }
        if (this.hud.settingsOpen) {
          this.closeSettings();
          return;
        }
        if (this.hud.shopOpen) {
          this.closeShop();
          return;
        }
        if (this.hud.pauseOpen) {
          this.closePause();
          return;
        }
        if (this.hasStarted) {
          this.openPause();
        }
        return;
      }

      if (!this.hasStarted || inInput || this.hud.pauseOpen || this.hud.prestigeOpen) return;
      this.sfx.init();

      if (code === 'KeyU' && !this.hud.rebirthOpen) {
        if (this.hud.shopOpen) this.closeShop();
        else this.openShop();
        return;
      }

      if (code === 'KeyO' && !this.hud.rebirthOpen) {
        if (this.hud.settingsOpen) this.closeSettings();
        else this.openSettings();
        return;
      }

      if (code === 'KeyB' && !this.hud.rebirthOpen) {
        if (this.hud.ordersOpen) this.closeOrders();
        else this.openOrders();
        return;
      }

      if (code === 'KeyC' && !this.hud.rebirthOpen) {
        if (this.hud.customOpen) this.closeCustom();
        else this.openCustom();
        return;
      }

      if (code === 'KeyM') {
        this.state.masterMuted = !this.state.masterMuted;
        this.state.save();
        this.sfx.setMasterMuted(this.state.masterMuted);
        this.hud.syncAll();
        this.hud.showToast(this.state.masterMuted ? '🔇 Audio silenziato' : '🔊 Audio riattivato', 'mint');
        return;
      }

      if (code === 'KeyX' && this.tutorialActive && !this.hud.hasBlockingModal()) {
        this.skipTutorial();
        return;
      }

      if (code === 'KeyQ' && !this.peeling.active && !this.hud.hasBlockingModal()) {
        this.dropCarriedPotatoes(e.shiftKey);
        return;
      }

      if (code === 'KeyE' && !this.hud.hasBlockingModal()) {
        if (this.peeling.active) {
          this.exitPeelingMode();
        } else if (this.hoveredInteractId) {
          this.triggerClickInteraction(this.hoveredInteractId, this.hoveredObject);
        }
        return;
      }

      if (!this.peeling.active && !this.hud.hasBlockingModal()) {
        this.keys.add(code);
        // Silently re-engage hardware PointerLock on any gameplay key!
        if (
          document.pointerLockElement !== this.renderer.domElement &&
          ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyE', 'KeyQ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)
        ) {
          this.requestPointerLockSafe();
        }
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    // Click interactions in First-Person walking mode (NEVER eats the first click!)
    window.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      if (!this.hasStarted || this.peeling.active || this.warpCinematic.active || this.hud.hasBlockingModal()) return;
      if (e.target.closest('#hud-root button') || e.target.closest('.modal-backdrop')) return;

      this.sfx.init();
      const wasUnlocked = document.pointerLockElement !== this.renderer.domElement;

      this.isMouseDown = true;
      if (this.hoveredInteractId && this.hoveredInteractId !== 'crank') {
        this.triggerClickInteraction(this.hoveredInteractId, this.hoveredObject);
      }

      if (
        wasUnlocked &&
        !this.peeling.active &&
        !this.warpCinematic.active &&
        !this.hud.hasBlockingModal()
      ) {
        this.requestPointerLockSafe();
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.isMouseDown = false;
    });
  }

  isFullscreen() {
    return !!(document.fullscreenElement || document.webkitFullscreenElement);
  }

  requestFullscreenSafe() {
    if (this.isFullscreen()) return;
    try {
      const el = document.documentElement;
      const req = el.requestFullscreen || el.webkitRequestFullscreen;
      if (!req) return;
      const p = req.call(el);
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } catch {
      // Ignore browser fullscreen policy restriction
    }
  }

  exitFullscreenSafe() {
    if (!this.isFullscreen()) return;
    try {
      const exit = document.exitFullscreen || document.webkitExitFullscreen;
      if (!exit) return;
      const p = exit.call(document);
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } catch {
      // Ignore fullscreen exit errors
    }
  }

  toggleFullscreen() {
    this.autoFullscreenDone = true;
    if (this.isFullscreen()) {
      this.exitFullscreenSafe();
    } else {
      this.requestFullscreenSafe();
    }
  }

  setupAutoFullscreen() {
    this.autoFullscreenDone = false;
    // Attempt immediately on load (succeeds in kiosk/app environments that allow it)
    this.requestFullscreenSafe();

    // Standard browsers require a user gesture to enter fullscreen: trigger on the very first click/key
    const onFirstGesture = () => {
      window.removeEventListener('pointerdown', onFirstGesture, true);
      window.removeEventListener('keydown', onFirstGesture, true);
      if (!this.autoFullscreenDone && !this.isFullscreen()) {
        this.autoFullscreenDone = true;
        this.requestFullscreenSafe();
      }
    };
    window.addEventListener('pointerdown', onFirstGesture, { capture: true });
    window.addEventListener('keydown', onFirstGesture, { capture: true });
  }

  requestPointerLockSafe() {
    try {
      if (document.activeElement && document.activeElement !== this.renderer.domElement) {
        document.activeElement.blur();
      }
      this.renderer.domElement.focus({ preventScroll: true });
      const p = this.renderer.domElement.requestPointerLock?.();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } catch {
      // Ignore browser pointer lock rejection
    }
  }

  startPlay() {
    if (!this.bootReady) return;
    this.sfx.init();
    this.hasStarted = true;
    this.hud.hideStartOverlay();
    // Trigger the concise mini tutorial ONLY on the user's very first entry (and never again!)
    if (!this.isTutorialDone()) {
      this.tutorialActive = true;
      this.tutorialStep = 0;
      this.hud.setTutorialStep(0);
      try {
        localStorage.setItem(TUTORIAL_DONE_KEY, '1');
      } catch {
        // Ignore storage errors
      }
    }
    // If player refreshed right after a rebirth before closing the exclusive Prestige Tree, reopen it cleanly!
    if (this.state.prestigeTreeWindowOpen) {
      this.openPrestigeTree();
    } else {
      this.requestPointerLockSafe();
    }
  }

  isTutorialDone() {
    try {
      return localStorage.getItem(TUTORIAL_DONE_KEY) === '1';
    } catch {
      return false;
    }
  }

  markTutorialDone() {
    this.tutorialActive = false;
    this.hud.setTutorialStep(null);
    try {
      localStorage.setItem(TUTORIAL_DONE_KEY, '1');
    } catch {
      // Ignore storage errors
    }
  }

  advanceTutorialTo(nextStep) {
    if (!this.tutorialActive || nextStep <= this.tutorialStep) return;
    this.tutorialStep = nextStep;
    if (nextStep >= 4) {
      this.markTutorialDone();
      this.hud.showToast('🎉 Tutorial completato! Buon lavoro nel magazzino spaziale!', 'gold');
    } else {
      this.hud.setTutorialStep(nextStep);
    }
  }

  skipTutorial() {
    if (!this.tutorialActive) return;
    this.markTutorialDone();
    this.hud.showToast('Tutorial chiuso.', 'mint');
  }

  resetGame() {
    this._worldEpoch++;
    if (this.warpCinematic?.active) this.warpCinematic.abort();
    if (this.peeling?.active) this.peeling.abort();
    this.state.reset(true);
    this.sfx.setMuted(this.state.sfxMuted);
    this.sfx.setMasterMuted(this.state.masterMuted);
    this.space.setSector(0);
    this.space.setActiveEvent(null, true);
    this.hud.updateSpaceEvent(null);
    this.warehouse.setSectorLighting(this.state.getCurrentSector());
    this.applyAllCosmetics();
    this.stations.clearFlyingPotatoes();
    this.stations.syncAllInventories();
    this.stations.refreshOrderBoard();
    this.stations.refreshUpgradeVisuals();
    this.drones.reset();
    this.trophies.syncUnlockStates();
    this.arms.setPeelerTier(0);
    this.arms.syncCarriedPotatoes(null, []);
    this.arms.setMode('idle');
    this.crankProgress = 0;
    this.autoCrankProgress = 0;
    this.isCrankingNow = false;
    this.stockExchangeTimer = 0;
    this.nextEventCountdown = 26;
    this.lastEventIndex = -1;
    this.playerVel.set(0, 0, 0);
    if (this.saveManager) {
      this.saveManager.saveNow({ syncCloud: true, forceOverwrite: true, silent: true });
    }
    this.hud.syncMainMenuStats();
    this.hud.showToast('Salvataggio azzerato!', 'mint');
  }

  prepareForModal(exitPeeling = false) {
    if (exitPeeling && this.peeling?.active) this.peeling.exit();
    this.isMouseDown = false;
    this.playerVel.set(0, 0, 0);
    if (this.peeling) {
      this.peeling.isLeftDown = false;
      this.peeling.isRightDown = false;
    }
    this.softLookActive = false;
    if (this.renderer) this.renderer.domElement.style.cursor = '';
    this.keys.clear();
    if (document.pointerLockElement) document.exitPointerLock();
  }

  resumePointerIfFree() {
    if (this.hasStarted && !this.peeling?.active && !this.hud.hasBlockingModal()) {
      this.softLookActive = true;
      this.lastSoftMouseX = null;
      this.lastSoftMouseY = null;
      if (this.renderer) this.renderer.domElement.style.cursor = 'none';
      this.requestPointerLockSafe();
    }
  }

  openShop() {
    this.prepareForModal(true);
    this.hud.openShop();
  }

  closeShop() {
    this.hud.closeShop();
    this.resumePointerIfFree();
  }

  openSettings() {
    this.prepareForModal(false);
    this.hud.openSettings();
  }

  closeSettings() {
    this.hud.closeSettings();
    this.resumePointerIfFree();
  }

  openAdmin() {
    this.prepareForModal(false);
    this.sfx.playUpgradeBuy();
    this.hud.openAdmin();
    this.hud.showToast('🛡️ Pannello Admin aperto!', 'gold');
  }

  closeAdmin() {
    this.hud.closeAdmin();
    this.resumePointerIfFree();
  }

  openPause() {
    this.prepareForModal(false);
    this.hud.openPause();
  }

  closePause() {
    this.hud.closePause();
    this.resumePointerIfFree();
  }

  openOrders() {
    this.prepareForModal(true);
    this.state.markOrdersSeen();
    this.stations.refreshOrderBoard();
    this.hud.openOrders();
  }

  closeOrders() {
    this.hud.closeOrders();
    this.resumePointerIfFree();
  }

  selectOrderSlot(idx) {
    if (this.state.selectOrderSlot(idx)) {
      this.sfx.playPickup(1.2);
      this.stations.refreshOrderBoard();
      this.hud.showToast(`📋 Missione accettata: ${this.state.currentOrder.client}!`, 'mint');
    }
  }

  refreshOrderBoardChoices() {
    const res = this.state.payAndRefreshOrderBoard();
    if (!res.ok) {
      if (res.locked) {
        this.hud.showToast('Completa prima la missione attiva!');
      } else {
        this.hud.showToast(`Servono ₡ ${formatCredits(res.cost)} per chiamare nuovi clienti!`);
      }
      return;
    }
    this.stations.refreshOrderBoard();
    this.sfx.playUpgradeBuy();
    this.hud.showToast(
      res.cost > 0
        ? `🔄 3 nuove missioni galattiche arrivate! (-₡ ${formatCredits(res.cost)})`
        : '🔄 3 nuove missioni galattiche arrivate!',
      'mint'
    );
  }

  openCustom() {
    this.prepareForModal(true);
    this.hud.openCustom();
  }

  closeCustom() {
    this.hud.closeCustom();
    this.resumePointerIfFree();
  }

  handleCosmeticAction(cat, id) {
    const res = this.state.buyOrToggleCosmetic(cat, id);
    if (!res.ok) return;
    this.applyAllCosmetics();
    if (res.bought) {
      this.sfx.playUpgradeBuy();
      this.hud.showToast(`🎨 Sbloccato e applicato: ${res.item.name}!`, 'gold');
    } else {
      this.sfx.playPickup(1.1);
      this.hud.showToast(`✨ Stile aggiornato: ${res.item.name}`, 'mint');
    }
  }

  openRebirth() {
    this.prepareForModal(true);
    this.hud.openRebirth();
  }

  closeRebirth() {
    this.hud.closeRebirth();
    this.resumePointerIfFree();
  }

  openPrestigeTree() {
    this.prepareForModal(false);
    this.hud.openPrestigeTree();
  }

  buyPrestigeNode(id) {
    if (this.state.buyPrestigeNode(id)) {
      const def = PRESTIGE_TREE[id];
      this.sfx.playPrestigeUnlock();
      this.stations.refreshOrderBoard();
      this.hud.showToast(`✦ ${def.name} potenziato (Lv.${this.state.getPrestigeLevel(id)})!`, 'gold');
    }
  }

  closePrestigeTree() {
    this.state.closePrestigeTreeWindow();
    if (this.saveManager) {
      this.saveManager.saveNow({ syncCloud: true, silent: true });
    }
    this.hud.closePrestigeTree();
    this.stations.refreshOrderBoard();
    this.hud.syncAll();
    const sec = this.state.getCurrentSector();
    this.hud.showToast(`🌌 Benvenuto nel Settore ${sec.displayRoman}: ${sec.name}!`, 'gold');
    this.resumePointerIfFree();
  }

  triggerRebirth(forceAdmin = false) {
    if (this.warpCinematic.active) return;
    if (!forceAdmin && !this.state.canRebirth()) return;
    if (!this.hasStarted) {
      this.startPlay();
    }

    this.prepareForModal(true);
    this.hud.closeAllModals();
    this.renderer.domElement.style.cursor = 'none';

    const nextSector = this.state.getNextSector();
    const nextSectorIndex = (this.state.sectorIndex + 1) % SECTORS.length;
    let rebirthResult = null;

    this.warpCinematic.start({
      targetSector: nextSector,
      targetSectorIndex: nextSectorIndex,
      onMidpointSwap: () => {
        this._worldEpoch++;
        rebirthResult = this.state.performRebirth(forceAdmin);
        this.space.setActiveEvent(null, true);
        this.hud.updateSpaceEvent(null);
        this.stations.clearFlyingPotatoes();
        this.stations.syncAllInventories();
        this.stations.refreshOrderBoard();
        this.stations.refreshUpgradeVisuals();
        this.drones.reset();
        this.arms.setPeelerTier(0);
        this.arms.syncCarriedPotatoes(null, []);
        this.arms.setMode('idle');
        this.crankProgress = 0;
        this.autoCrankProgress = 0;
        this.isCrankingNow = false;
        this.stockExchangeTimer = 0;
        this.nextEventCountdown = 26;
      },
      onComplete: () => {
        this.playerPos.set(0, 1.62, 1.55);
        this.playerVel.set(0, 0, 0);
        this.yaw = 0;
        this.pitch = -0.05;
        this.camera.position.copy(this.playerPos);
        this.camera.rotation.set(this.pitch, this.yaw, 0);
        this.currentFov = this.state.settings.fov;
        this.camera.fov = this.currentFov;
        this.camera.updateProjectionMatrix();

        // Open the exclusive Post-Rebirth Prestige Skill Tree immediately after arrival!
        this.openPrestigeTree();
        if (rebirthResult && rebirthResult.earned > 0) {
          this.hud.showToast(
            `✦ Salto Completato! +${rebirthResult.earned} Punti Prestigio guadagnati!`,
            'gold'
          );
        }
      },
    });
  }

  handleAdminAction(act, val) {
    const s = this.state;

    if (act === 'add_credits') {
      const amt = Math.max(0, parseInt(val, 10) || 0);
      s.credits += amt;
      s.runCredits += amt;
      s.lifetimeCredits += amt;
      s.checkTrophies();
      s.save();
      s.emit();
      this.sfx.playUpgradeBuy();
      return;
    }
    if (act === 'set_credits') {
      const amt = Math.max(0, parseInt(val, 10) || 0);
      s.credits = amt;
      if (amt > s.runCredits) s.runCredits = amt;
      if (amt > s.lifetimeCredits) s.lifetimeCredits = amt;
      s.checkTrophies();
      s.save();
      s.emit();
      return;
    }
    if (act === 'set_mult') {
      s.admin.creditMult = Math.max(1, parseInt(val, 10) || 1);
      s.refreshAllOrderBonuses();
      this.stations.refreshOrderBoard();
      s.emit();
      return;
    }
    if (act === 'toggle_admin') {
      if (val in s.admin) {
        s.admin[val] = !s.admin[val];
        s.emit();
      }
      return;
    }

    // === POTATOES & STATIONS ===
    if (act === 'spawn_water' || act === 'fill_water') {
      const cap = s.getWaterCapacity();
      const count = act === 'fill_water' ? Math.max(0, cap - s.waterTub.length) : 3;
      const varieties = ['normal', 'lunar', 'golden', 'nebula', 'solar'];
      for (let i = 0; i < count && s.waterTub.length < cap; i++) {
        const v = act === 'fill_water' ? varieties[i % varieties.length] : val;
        s.waterTub.push(s.createPotatoWithVariety(v));
      }
      this.stations.syncWaterTubVisuals();
      this.sfx.playWaterSplash();
      s.save();
      s.emit('inventory');
      return;
    }
    if (act === 'spawn_peeled' || act === 'fill_peeled') {
      const cap = s.getPeeledBinCapacity();
      const count = act === 'fill_peeled' ? Math.max(0, cap - s.peeledBin.length) : 5;
      const varieties = ['normal', 'lunar', 'golden', 'nebula', 'solar'];
      for (let i = 0; i < count && s.peeledBin.length < cap; i++) {
        const v = act === 'fill_peeled' ? varieties[i % varieties.length] : val;
        s.peeledBin.push(s.createPotatoWithVariety(v));
      }
      this.stations.syncPeeledBinVisuals();
      this.sfx.playPickup(1.5);
      s.save();
      s.emit('inventory');
      return;
    }
    if (act === 'fill_crank') {
      const cap = s.getCrankBasketCapacity();
      while (s.crankBasket.length < cap) {
        s.crankBasket.push(s.createPotatoData());
      }
      this.stations.syncCrankBasketVisuals();
      this.sfx.playPotatoPop(true);
      s.save();
      s.emit('inventory');
      return;
    }
    if (act === 'spawn_floor') {
      const item = s.createPotatoWithVariety(val || 'solar');
      const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      const origin = this.playerPos.clone().addScaledVector(forward, 0.55);
      origin.y = 1.2;
      this.warehouse.resolveCollision(origin, 0.16);
      const ok = this.stations.dropPotatoToWorld(item, 'raw', origin, forward, () => this.sfx.playWoodBounce());
      if (!ok) {
        this.hud.showToast('Pavimento pieno (max 40 patate a terra)!', 'mint');
        return;
      }
      s.save();
      return;
    }
    if (act === 'clear_hands') {
      s.carriedItems = [];
      s.carriedType = null;
      this.arms.syncCarriedPotatoes(null, []);
      this.arms.setMode('idle');
      s.save();
      s.emit('inventory');
      return;
    }
    if (act === 'clear_water') {
      s.waterTub = [];
      this.stations.syncWaterTubVisuals();
      s.save();
      s.emit('inventory');
      return;
    }
    if (act === 'clear_peeled') {
      s.peeledBin = [];
      this.stations.syncPeeledBinVisuals();
      s.save();
      s.emit('inventory');
      return;
    }
    if (act === 'clear_floor') {
      s.droppedPotatoes = [];
      this.stations.syncDroppedFromState();
      s.save();
      return;
    }

    // === UPGRADES & TROPHIES ===
    if (act === 'max_all_upgrades' || act === 'max_cat') {
      for (const u of Object.values(UPGRADES)) {
        if (act === 'max_all_upgrades' || u.category === val) {
          s.upgrades[u.id] = u.maxLevel;
        }
      }
      this.syncAfterAdminUpgrades();
      this.sfx.playOrderComplete();
      this.hud.showToast('★ Potenziamenti al massimo!', 'gold');
      return;
    }
    if (act === 'unlock_drones') {
      s.upgrades.crankSpeed = Math.max(s.upgrades.crankSpeed, 2);
      s.upgrades.autoCrank = Math.max(s.upgrades.autoCrank, 2);
      s.upgrades.autoTransfer = UPGRADES.autoTransfer.maxLevel;
      s.upgrades.autoShipDrone = UPGRADES.autoShipDrone.maxLevel;
      this.syncAfterAdminUpgrades();
      this.sfx.playUpgradeBuy();
      this.hud.showToast('🤖 Entrambi i Droni 3D attivati!', 'mint');
      return;
    }
    if (act === 'reset_upgrades') {
      for (const k of Object.keys(UPGRADES)) s.upgrades[k] = 0;
      this.syncAfterAdminUpgrades();
      return;
    }
    if (act === 'set_peeler') {
      const tier = Math.max(0, Math.min(4, parseInt(val, 10) || 0));
      s.upgrades.peelerTier = tier;
      this.arms.setPeelerTier(tier);
      s.save();
      s.emit();
      return;
    }
    if (act === 'unlock_trophies') {
      for (const t of TROPHIES) s.unlockedTrophies[t.id] = true;
      this.trophies.syncUnlockStates(this.peelEffects);
      this.sfx.playOrderComplete();
      s.save();
      this.hud.showToast('🏆 Tutti gli 8 Trofei 3D sbloccati!', 'gold');
      return;
    }
    if (act === 'unlock_cosmetics') {
      s.unlockAllCosmetics();
      this.applyAllCosmetics();
      this.sfx.playOrderComplete();
      this.hud.showToast('🎨 Tutti i Temi, Orologi, Maniche & Decorazioni sbloccati!', 'gold');
      return;
    }
    if (act === 'lock_trophies') {
      s.unlockedTrophies = {};
      this.trophies.syncUnlockStates();
      s.save();
      return;
    }

    // === SPACE EVENTS & ORDERS ===
    if (act === 'start_event') {
      const ev = SPACE_EVENTS.find((e) => e.id === val);
      if (ev) {
        s.activeEvent = { ...ev, remaining: ev.duration };
        s.refreshAllOrderBonuses();
        this.space.setActiveEvent(ev.id);
        this.hud.updateSpaceEvent(s.activeEvent);
        this.stations.refreshOrderBoard();
        this.hud.showToast(`${ev.icon} Evento avviato: ${ev.name}!`, 'gold');
      }
      return;
    }
    if (act === 'stop_event') {
      s.activeEvent = null;
      s.refreshAllOrderBonuses();
      this.space.setActiveEvent(null, true);
      this.hud.updateSpaceEvent(null);
      this.stations.refreshOrderBoard();
      this.nextEventCountdown = 55;
      return;
    }
    if (act === 'complete_order') {
      if (!s.hasActiveOrder() || !s.currentOrder) {
        this.hud.showToast('Seleziona prima una missione dalla Bacheca Ordini!');
        return;
      }
      const bonus = s.currentOrder.bonusReward;
      s.credits += bonus;
      s.runCredits += bonus;
      s.lifetimeCredits += bonus;
      s.ordersCompleted += 1;
      s.runOrders += 1;
      const doneIdx = s.currentOrder.index;
      s.currentOrder.delivered = s.currentOrder.required;
      s.activeOrderSlot = null;
      s.currentOrder = null;
      s.orderCooldowns = [6.0, 6.0, 6.0];
      s.checkTrophies();
      s.save();
      this.stations.refreshOrderBoard();
      this.sfx.playOrderComplete();
      this.hud.showToast(`🎉 Missione #${doneIdx} completata! +₡${formatCredits(bonus)} • 3 nuove missioni in arrivo...`, 'gold');
      s.emit();
      return;
    }
    if (act === 'skip_order') {
      s.refreshOrderBoardSlots();
      this.stations.refreshOrderBoard();
      s.save();
      s.emit();
      return;
    }
    if (act === 'add_orders') {
      const n = parseInt(val, 10) || 10;
      s.ordersCompleted += n;
      s.runOrders += n;
      s.refreshOrderBoardSlots();
      s.checkTrophies();
      this.stations.refreshOrderBoard();
      s.save();
      s.emit();
      return;
    }

    // === REBIRTH & PRESTIGE (Admin Testing!) ===
    if (act === 'force_rebirth') {
      this.triggerRebirth(true);
      return;
    }
    if (act === 'open_prestige_admin') {
      this.openPrestigeTree();
      return;
    }
    if (act === 'add_prestige') {
      const amt = Math.max(0, parseInt(val, 10) || 0);
      s.prestigePoints += amt;
      s.save();
      s.emit();
      this.sfx.playPrestigeUnlock();
      return;
    }
    if (act === 'reset_prestige') {
      for (const k of Object.keys(PRESTIGE_TREE)) s.prestigeUpgrades[k] = 0;
      s.prestigePoints = 0;
      s.refreshAllOrderBonuses();
      this.stations.refreshOrderBoard();
      s.save();
      s.emit();
      return;
    }
    if (act === 'set_sector') {
      const idx = Math.max(0, Math.min(SECTORS.length - 1, parseInt(val, 10) || 0));
      s.sectorIndex = idx;
      s.refreshAllOrderBonuses();
      this.space.setSector(idx);
      this.warehouse.setSectorLighting(s.getCurrentSector());
      this.stations.refreshOrderBoard();
      s.save();
      s.emit();
      this.hud.showToast(`🌌 Teletrasportato in ${SECTORS[idx].name}!`, 'gold');
      return;
    }

    // === TELEPORT ===
    if (act === 'teleport') {
      const spots = {
        peel: { pos: [0, 1.62, -1.55], yaw: 0, pitch: -0.14 },
        crank: { pos: [-1.75, 1.62, 0.25], yaw: Math.PI / 2, pitch: -0.08 },
        sales: { pos: [1.9, 1.62, 0.25], yaw: -Math.PI / 2, pitch: -0.06 },
        trophies: { pos: [-1.82, 1.62, 2.35], yaw: Math.PI, pitch: 0.08 },
        center: { pos: [0, 1.62, 1.4], yaw: 0, pitch: -0.05 },
      };
      const sp = spots[val];
      if (sp) {
        if (this.peeling.active) this.peeling.exit();
        this.playerPos.set(...sp.pos);
        this.playerVel.set(0, 0, 0);
        this.yaw = sp.yaw;
        this.pitch = sp.pitch;
        this.camera.position.copy(this.playerPos);
        this.camera.rotation.set(this.pitch, this.yaw, 0);
        this.closeAdmin();
      }
    }
  }

  syncAfterAdminUpgrades() {
    this.state.refreshAllOrderBonuses();
    this.state.checkTrophies();
    this.state.save();
    this.stations.refreshUpgradeVisuals();
    this.stations.refreshOrderBoard();
    this.drones.refreshVisibility();
    this.arms.setPeelerTier(this.state.getUpgradeLevel('peelerTier'));
    this.state.emit();
  }

  exitPeelingMode() {
    this.peeling.exit(() => {
      this.playerPos.set(0, 1.62, -1.65);
      this.playerVel.set(0, 0, 0);
      this.yaw = 0;
      this.pitch = -0.18;
      this.camera.position.copy(this.playerPos);
      this.camera.rotation.set(this.pitch, this.yaw, 0);
      if (this.hasStarted && !this.hud.hasBlockingModal() && !this.warpCinematic.active) {
        // Activate instant zero-click soft-look fallback AND attempt immediate hardware PointerLock!
        this.softLookActive = true;
        this.lastSoftMouseX = null;
        this.lastSoftMouseY = null;
        this.renderer.domElement.style.cursor = 'none';
        this.requestPointerLockSafe();
      }
    });
  }

  buyUpgrade(id) {
    // Check which upgrades were locked right before purchase so we can celebrate newly unlocked ones!
    const lockedBefore = Object.keys(UPGRADES).filter((k) => !this.state.isUpgradeUnlocked(k));

    if (this.state.buyUpgrade(id)) {
      const def = UPGRADES[id];
      this.sfx.playUpgradeBuy();
      this.stations.refreshUpgradeVisuals();
      this.stations.refreshOrderBoard();
      this.drones.refreshVisibility();
      this.arms.setPeelerTier(this.state.getUpgradeLevel('peelerTier'));
      this.hud.showToast(`${def.icon} ${def.name} potenziato!`, 'gold');

      const newlyUnlocked = lockedBefore.filter((k) => this.state.isUpgradeUnlocked(k));
      if (newlyUnlocked.length > 0) {
        const names = newlyUnlocked.map((k) => UPGRADES[k].name).join(', ');
        setTimeout(() => {
          this.hud.showToast(`🔓 Sbloccato: ${names}!`, 'mint');
        }, 350);
      }
    }
  }

  // =========================================================================
  // INTERACTIONS
  // =========================================================================
  triggerClickInteraction(id, hitObject = null) {
    if (id === 'crank_basket') this.interactCrankBasket();
    else if (id === 'water_tub') this.interactWaterTub();
    else if (id === 'peel_zone') this.interactPeelZone();
    else if (id === 'peeled_bin') this.interactPeeledBin();
    else if (id === 'sales_station') this.interactSalesStation();
    else if (id === 'upgrade_terminal') this.openShop();
    else if (id === 'warp_console') this.openRebirth();
    else if (id === 'dropped_potato') this.interactDroppedPotato(hitObject);
  }

  dropCarriedPotatoes(dropAll = false) {
    if (this.state.carriedItems.length === 0 || !this.state.carriedType) return;

    const dropType = this.state.carriedType;
    const count = dropAll ? this.state.carriedItems.length : 1;

    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
    const handOrigin = this.camera.position
      .clone()
      .addScaledVector(forward, 0.42)
      .add(new THREE.Vector3(0, -0.22, 0));
    this.warehouse.resolveCollision(handOrigin, 0.16);

    const maxFloor = 40;
    const roomOnFloor = Math.max(0, maxFloor - this.state.droppedPotatoes.length);
    if (roomOnFloor === 0) {
      this.hud.showToast('Pavimento pieno (max 40 patate a terra)! Raccogline qualcuna prima.', 'mint');
      return;
    }

    const toDrop = Math.min(count, roomOnFloor);
    let droppedCount = 0;
    for (let i = 0; i < toDrop; i++) {
      const item = this.state.popCarried();
      if (!item) break;
      const ok = this.stations.dropPotatoToWorld(item, dropType, handOrigin, forward, () => {
        this.sfx.playWoodBounce();
      });
      if (!ok) {
        this.state.addCarried(dropType, item);
        break;
      }
      droppedCount++;
    }

    if (droppedCount === 0) return;
    if (droppedCount < count) {
      this.hud.showToast(`Posate ${droppedCount} patate (limite pavimento 40 raggiunto).`, 'mint');
    }

    this.sfx.playPickup(-1.2);
    this.arms.triggerToss();
    this.arms.syncCarriedPotatoes(this.state.carriedType, this.state.carriedItems);
    this.arms.setMode(this.state.carriedItems.length > 0 ? 'carrying' : 'idle');
    this.state.save();
  }

  interactDroppedPotato(hitObject) {
    const uid = hitObject?.userData?.droppedUid;
    if (!uid) return;
    const target = this.stations.droppedEntities.find((e) => e.uid === uid);
    if (!target) return;

    const type = target.entry.type;
    if (this.state.carriedItems.length > 0 && this.state.carriedType !== type) {
      this.hud.showToast(
        type === 'raw'
          ? 'Hai già patate pelate in mano! Premi Q per lasciarle o consegnale.'
          : 'Hai già patate grezze in mano! Premi Q per lasciarle.'
      );
      return;
    }

    if (!this.state.canCarry(type)) {
      this.hud.showToast('Mani piene!');
      return;
    }

    // Pick up the clicked potato + nearby same-type dropped potatoes within Magnetic Gloves radius!
    const originPos = target.mesh.position.clone();
    const magnetRadius = this.state.getUpgradeValue('magneticGloves') || 0.6;
    const candidates = [
      target,
      ...this.stations.findNearbyDropped(originPos, type, magnetRadius).filter((e) => e.uid !== uid),
    ];

    let picked = 0;
    for (const ent of candidates) {
      if (!this.state.canCarry(type)) break;
      const removed = this.stations.removeDroppedEntity(ent.uid);
      if (removed) {
        this.state.addCarried(type, removed.entry.data);
        picked++;
      }
    }

    if (picked > 0) {
      this.sfx.playPickup(0.8 + picked * 0.4);
      this.arms.syncCarriedPotatoes(this.state.carriedType, this.state.carriedItems);
      this.arms.setMode('carrying');
      this.state.save();
      if (type === 'raw') this.advanceTutorialTo(1);
    }
  }

  interactCrankBasket() {
    if (this.state.crankBasket.length === 0) return;
    if (this.state.carriedType === 'peeled' && this.state.carriedItems.length > 0) {
      this.hud.showToast('Consegna prima le patate pelate che hai in mano!');
      return;
    }

    let picked = 0;
    while (this.state.crankBasket.length > 0 && this.state.canCarry('raw')) {
      const item = this.state.crankBasket.pop();
      this.state.addCarried('raw', item);
      picked++;
    }

    if (picked > 0) {
      this.sfx.playPickup(picked * 0.5);
      this.stations.syncCrankBasketVisuals();
      this.arms.syncCarriedPotatoes(this.state.carriedType, this.state.carriedItems);
      this.arms.setMode('carrying');
      this.state.save();
      this.advanceTutorialTo(1);
    }
  }

  interactWaterTub() {
    if (this.state.carriedType === 'raw' && this.state.carriedItems.length > 0) {
      const maxWater = this.state.getWaterCapacity();
      let dropped = 0;

      const handOrigin = this.camera.position
        .clone()
        .add(new THREE.Vector3(0, -0.22, -0.45).applyQuaternion(this.camera.quaternion));

      const epoch = this._worldEpoch;
      while (this.state.carriedItems.length > 0 && this.state.waterTub.length < maxWater) {
        const item = this.state.popCarried();
        this.state.waterTub.push(item);
        const delayIdx = dropped;
        if (delayIdx < 12) {
          setTimeout(() => {
            if (this._worldEpoch !== epoch) return;
            this.stations.animateDropIntoWater(item, handOrigin, () => {
              this.sfx.playWaterSplash();
            });
          }, delayIdx * 55);
        }
        dropped++;
      }

      if (dropped > 0) {
        if (dropped > 12) this.stations.syncWaterTubVisuals();
        this.arms.triggerToss();
        this.arms.syncCarriedPotatoes(this.state.carriedType, this.state.carriedItems);
        this.arms.setMode(this.state.carriedItems.length > 0 ? 'carrying' : 'idle');
        this.state.save();
        this.advanceTutorialTo(2);
      } else {
        this.hud.showToast(`Vasca d'acqua piena (${maxWater}/${maxWater})!`);
      }
      return;
    }

    if (this.state.carriedType === 'peeled' && this.state.carriedItems.length > 0) {
      this.hud.showToast('Queste sono già pelate! Portale alla stazione di vendita.');
      return;
    }

    if (this.state.waterTub.length > 0) {
      this.softLookActive = false;
      this.renderer.domElement.style.cursor = '';
      this.advanceTutorialTo(2);
      this.peeling.enter();
    }
  }

  interactPeelZone() {
    if (this.state.carriedType === 'raw' && this.state.carriedItems.length > 0) {
      const maxWater = this.state.getWaterCapacity();
      let moved = 0;
      while (this.state.carriedItems.length > 0 && this.state.waterTub.length < maxWater) {
        const item = this.state.popCarried();
        this.state.waterTub.push(item);
        moved++;
      }
      if (moved > 0) {
        this.sfx.playWaterSplash();
        this.stations.syncWaterTubVisuals();
        this.arms.syncCarriedPotatoes(this.state.carriedType, this.state.carriedItems);
        this.state.save();
      }
    }

    if (this.state.waterTub.length === 0) {
      this.hud.showToast("Metti prima almeno una patata nella vasca d'acqua a sinistra!");
      return;
    }

    this.softLookActive = false;
    this.renderer.domElement.style.cursor = '';
    this.advanceTutorialTo(2);
    this.peeling.enter();
  }

  interactPeeledBin() {
    if (this.state.peeledBin.length === 0) return;
    if (this.state.carriedType === 'raw' && this.state.carriedItems.length > 0) {
      this.hud.showToast("Metti prima le patate grezze nella vasca d'acqua!");
      return;
    }

    let picked = 0;
    while (this.state.peeledBin.length > 0 && this.state.canCarry('peeled')) {
      const item = this.state.peeledBin.pop();
      this.state.addCarried('peeled', item);
      picked++;
    }

    if (picked > 0) {
      this.sfx.playPickup(1.5 + picked * 0.4);
      this.stations.syncPeeledBinVisuals();
      this.arms.syncCarriedPotatoes(this.state.carriedType, this.state.carriedItems);
      this.arms.setMode('carrying');
      this.state.save();
    }
  }

  interactSalesStation() {
    if (this.state.carriedType !== 'peeled' || this.state.carriedItems.length === 0) {
      // With empty hands (or raw potatoes), open the 3-slot Galactic Orders Board!
      this.openOrders();
      return;
    }

    const handOrigin = this.camera.position
      .clone()
      .add(new THREE.Vector3(0, -0.2, -0.45).applyQuaternion(this.camera.quaternion));

    const toDeliver = [];
    while (this.state.carriedItems.length > 0) {
      toDeliver.push(this.state.popCarried());
    }

    this.arms.triggerToss();
    this.arms.syncCarriedPotatoes(null, []);
    this.arms.setMode('idle');

    let totalCreditsEarned = 0;
    let goldenCount = 0;
    let diamondCount = 0;
    let tipsCount = 0;
    let completedOrderInfo = null;
    const batchSize = toDeliver.length;

    const epoch = this._worldEpoch;
    const visualLimit = Math.min(batchSize, 12);
    const staggerMs = visualLimit > 1 ? Math.min(75, Math.floor(650 / visualLimit)) : 0;

    toDeliver.forEach((potato, idx) => {
      const { payout, gotTip, isDiamond, orderDone } = this.state.deliverPeeledPotato(potato, batchSize);
      totalCreditsEarned += payout;
      if (potato.golden) goldenCount++;
      if (isDiamond) diamondCount++;
      if (gotTip) tipsCount++;
      if (orderDone) completedOrderInfo = orderDone;

      if (idx < visualLimit) {
        setTimeout(() => {
          if (this._worldEpoch !== epoch) return;
          this.stations.animateSalesLaunch(potato, handOrigin);
          this.sfx.playSalesTube();
          this.peelEffects.spawnBurst(
            this.stations.salesHopperWorld,
            isDiamond ? 0x99f6ff : potato.golden ? 0xffe46b : 0x74f2e8,
            isDiamond ? 16 : 10
          );
        }, idx * staggerMs);
      }
    });

    this.stations.refreshOrderBoard();

    const extraTag = tipsCount > 0 ? ' + Mancia!' : '';
    if (diamondCount > 0) {
      this.hud.showToast(
        `💠 Consegnate ${batchSize} (${diamondCount} Diamante!)${extraTag} • +₡${formatCredits(totalCreditsEarned)}`,
        'gold'
      );
    } else if (goldenCount > 0) {
      this.hud.showToast(
        `🌟 Consegnate ${batchSize} (${goldenCount} Cosmiche)${extraTag} • +₡${formatCredits(totalCreditsEarned)}`,
        'gold'
      );
    } else {
      this.hud.showToast(
        `🚀 Consegnate ${batchSize}${extraTag} • +₡${formatCredits(totalCreditsEarned)}`,
        'mint'
      );
    }

    if (completedOrderInfo) {
      const celebrateDelay = Math.min(750, visualLimit * staggerMs) + 160;
      setTimeout(() => {
        if (this._worldEpoch !== epoch) return;
        this.sfx.playOrderComplete();
        this.hud.showToast(
          `🎉 Missione completata! Bonus +₡${formatCredits(completedOrderInfo.bonus)} • 3 nuove missioni in arrivo...`,
          'gold'
        );
      }, celebrateDelay);
    }
  }

  // =========================================================================
  // MAIN FRAME UPDATE
  // =========================================================================
  updateMovement(dt) {
    if (!this.hasStarted || this.peeling.active || this.warpCinematic.active || this.hud.hasBlockingModal()) {
      // Still smoothly sync base FOV setting (skip during Warp Cinematic!)
      if (!this.warpCinematic.active) {
        const targetFov = this.state.settings.fov;
        if (Math.abs(this.currentFov - targetFov) > 0.05) {
          this.currentFov = THREE.MathUtils.lerp(this.currentFov, targetFov, Math.min(1, dt * 10));
          this.camera.fov = this.currentFov;
          this.camera.updateProjectionMatrix();
        }
      }
      return 0;
    }

    const forward = this._moveFwd.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = this._moveRight.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

    const moveDir = this._moveDir.set(0, 0, 0);
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveDir.add(forward);
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveDir.sub(forward);
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveDir.add(right);
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveDir.sub(right);

    const canSprint = this.state.getUpgradeLevel('sprintBoost') > 0;
    const isSprinting =
      canSprint && (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) && moveDir.lengthSq() > 0;

    const speed = this.state.getEffectiveMoveSpeed(isSprinting);
    if (moveDir.lengthSq() > 0) {
      moveDir.normalize().multiplyScalar(speed);
    }

    const damp = Math.min(1, dt * (11 * this.state.getUpgradeValue('featherStep')));
    this.playerVel.lerp(moveDir, damp);

    this.playerPos.x += this.playerVel.x * dt;
    this.playerPos.z += this.playerVel.z * dt;
    this.warehouse.resolveCollision(this.playerPos, 0.44);

    const speedNorm = Math.min(1.4, this.playerVel.length() / Math.max(1, this.state.getEffectiveMoveSpeed(false)));
    if (speedNorm > 0.3) this.sfx.playFootstep();

    // Subtle smooth FOV kick when sprinting (respects base FOV setting!)
    const targetFov = this.state.settings.fov + (isSprinting ? 5 : 0);
    if (Math.abs(this.currentFov - targetFov) > 0.05) {
      this.currentFov = THREE.MathUtils.lerp(this.currentFov, targetFov, Math.min(1, dt * 10));
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }

    const headBob = speedNorm > 0.08 ? Math.sin(performance.now() * 0.01) * 0.02 * Math.min(1, speedNorm) : 0;
    this.camera.position.set(this.playerPos.x, this.playerPos.y + headBob, this.playerPos.z);
    this.camera.rotation.set(this.pitch, this.yaw, 0);

    return Math.min(1, speedNorm);
  }

  updateRaycastHighlight(dt = 0.016) {
    if (!this.hasStarted || this.peeling.active || this.warpCinematic.active || this.hud.hasBlockingModal()) {
      this.hoveredInteractId = null;
      this.hoveredObject = null;
      this.hud.setCrosshairHighlight(false);
      this.hud.setTrophyTooltip(null);
      return;
    }

    // Only raycast when camera actually moved/turned OR every 65ms (~15Hz) -> saves CPU!
    this._raycastTimer += dt;
    const camMoved =
      Math.abs(this.playerPos.x - this._lastRayX) > 0.008 ||
      Math.abs(this.playerPos.z - this._lastRayZ) > 0.008 ||
      Math.abs(this.yaw - this._lastRayYaw) > 0.004 ||
      Math.abs(this.pitch - this._lastRayPitch) > 0.004;
    if (!camMoved && this._raycastTimer < 0.065) return;

    this._raycastTimer = 0;
    this._lastRayX = this.playerPos.x;
    this._lastRayZ = this.playerPos.z;
    this._lastRayYaw = this.yaw;
    this._lastRayPitch = this.pitch;

    this.raycaster.setFromCamera(this.centerNdc, this.camera);
    this.raycaster.far = this.state.getReachDistance();

    const hits = this.raycaster.intersectObjects(this.stations.interactables, false);
    if (hits.length === 0) {
      this.hoveredInteractId = null;
      this.hoveredObject = null;
      this.hud.setCrosshairHighlight(false);
      this.hud.setTrophyTooltip(null);
      return;
    }

    this.hoveredObject = hits[0].object;
    this.hoveredInteractId = hits[0].object.userData.interactId;
    this.hud.setCrosshairHighlight(true);

    // Show clean museum tooltip ONLY when aiming at one of the 8 3D trophies on the shelf!
    if (this.hoveredInteractId === 'trophy') {
      const info = this.trophies.getTrophyHoverInfo(this.hoveredObject.userData.trophyId);
      this.hud.setTrophyTooltip(info);
    } else {
      this.hud.setTrophyTooltip(null);
    }
  }

  updateCrankMachine(dt) {
    const maxBasket = this.state.getCrankBasketCapacity();
    const basketFull = this.state.crankBasket.length >= maxBasket;

    const activelyCranking =
      this.hasStarted &&
      !this.peeling.active &&
      !this.warpCinematic.active &&
      !this.hud.hasBlockingModal() &&
      this.isMouseDown &&
      this.hoveredInteractId === 'crank' &&
      !basketFull;

    if (activelyCranking) {
      const crankRate = this.state.getEffectiveCrankSpeed();
      this.crankProgress += crankRate * dt;
      this.crankAngle += (4.5 + crankRate * 4.0) * dt;
      this.arms.crankAngle = this.crankAngle;
      this.arms.setMode('cranking');
      this.sfx.playCrankTick(this.crankProgress);
      this.hud.setCrankProgress(true, this.crankProgress);
      this.stations.setCrankVisuals(this.crankAngle, this.crankProgress, 1.0);

      if (this.crankProgress >= 1.0) {
        this.crankProgress = 0;
        this.spitNewPotato(false);
      }
      this.isCrankingNow = true;
    } else {
      if (this.isCrankingNow) {
        this.isCrankingNow = false;
        if (!this.peeling.active) {
          this.arms.setMode(this.state.carriedItems.length > 0 ? 'carrying' : 'idle');
        }
      }

      if (this.crankProgress > 0) {
        const lub = this.state.getUpgradeValue('lubricantOil');
        const decayRate = this.state.getUpgradeLevel('lubricantOil') >= 4 ? 0 : 0.22 / (lub * lub);
        this.crankProgress = Math.max(0, this.crankProgress - dt * decayRate);
      }

      const autoRate = this.state.getEffectiveAutoCrankRate();
      if (autoRate > 0 && !basketFull && this.hasStarted) {
        this.autoCrankProgress += autoRate * dt;
        this.crankAngle += (1.8 + autoRate * 4.5) * dt;
        this.stations.setCrankVisuals(
          this.crankAngle,
          Math.max(this.crankProgress, this.autoCrankProgress),
          0.25
        );

        if (this.autoCrankProgress >= 1.0) {
          this.autoCrankProgress = 0;
          this.spitNewPotato(true);
        }
      } else {
        this.stations.setCrankVisuals(this.crankAngle, this.crankProgress, 0);
      }

      this.hud.setCrankProgress(
        this.hoveredInteractId === 'crank' && this.crankProgress > 0.02,
        this.crankProgress
      );
    }
  }

  // Shipping Drone automatic delivery handler (delivers peeled potatoes you peeled!)
  handleDroneDelivery(potato, fromPos, isPeeling) {
    const { payout, orderDone, variety } = this.state.deliverPeeledPotato(potato, 1);
    this.stations.animateSalesLaunch(potato, fromPos);
    this.stations.refreshOrderBoard();
    if (!isPeeling) {
      this.sfx.playSalesTube();
    }
    this.peelEffects.spawnBurst(
      this.stations.salesHopperWorld,
      variety ? variety.sparkHex : 0x74f2e8,
      10
    );

    if (orderDone) {
      if (!isPeeling) this.sfx.playOrderComplete();
      this.hud.showToast(
        `🛸 Drone: Missione completata! Bonus +₡${formatCredits(orderDone.bonus)} • 3 nuove missioni in arrivo...`,
        'gold'
      );
    } else if (!isPeeling) {
      this.hud.showToast(`🛸 Drone consegnata ${variety.icon} +₡${formatCredits(payout)}`, 'mint');
    }
  }

  // Passive Stock Exchange dividends + Chill Space Events outside the panoramic windows
  updateAutomations(dt) {
    if (!this.hasStarted || this.warpCinematic.active) return;

    // 0. Cosmic Cargo Shipment Arrival Countdown (after completing an order!)
    const { arrived, secChanged } = this.state.tickOrderArrivals(dt);
    if (secChanged || arrived.length > 0) {
      this.stations.refreshOrderBoard();
    }
    if (arrived.length > 0) {
      this.sfx.playPickup(2.2);
      this.hud.showToast('📡 Nuovo carico spaziale attraccato! Tutte e 3 le missioni sono disponibili (!)', 'gold');
    }

    // 1. Borsa delle Patate + Caveau Wormhole Prestige: passive dividends every 5s
    const divBase = this.state.getUpgradeValue('stockExchange') + this.state.getPrestigeValue('wormholeVault');
    if (divBase > 0) {
      this.stockExchangeTimer += dt;
      if (this.stockExchangeTimer >= 5.0) {
        this.stockExchangeTimer = 0;
        const payout = Math.round(divBase * this.state.getGlobalCreditMultiplier());
        this.state.addPassiveCredits(payout);
      }
    }

    // 2. Chill Space Events Scheduler
    if (this.state.activeEvent) {
      this.state.activeEvent.remaining -= dt;
      if (this.state.activeEvent.remaining <= 0) {
        this.state.activeEvent = null;
        this.state.refreshAllOrderBonuses();
        this.space.setActiveEvent(null);
        this.hud.updateSpaceEvent(null);
        this.stations.refreshOrderBoard();
        this.nextEventCountdown = 48 + Math.random() * 28;
      } else {
        this.hud.updateSpaceEvent(this.state.activeEvent);
      }
    } else {
      this.nextEventCountdown -= dt;
      if (this.nextEventCountdown <= 0) {
        let idx = Math.floor(Math.random() * SPACE_EVENTS.length);
        if (idx === this.lastEventIndex) idx = (idx + 1) % SPACE_EVENTS.length;
        this.lastEventIndex = idx;
        const ev = SPACE_EVENTS[idx];
        const echoMult =
          (this.state.getPrestigeValue('eventEcho') || 1.0) *
          (this.state.getPrestigeLevel('architectOfWorlds') > 0 ? 2.0 : 1.0);
        this.state.activeEvent = { ...ev, remaining: Math.round(ev.duration * echoMult) };
        this.state.refreshAllOrderBonuses();
        this.space.setActiveEvent(ev.id);
        this.hud.updateSpaceEvent(this.state.activeEvent);
        this.stations.refreshOrderBoard();
        this.hud.showToast(`${ev.icon} Evento Spaziale: ${ev.name}!`, 'gold');
      }
    }
  }

  spitNewPotato(isAuto = false) {
    const maxBasket = this.state.getCrankBasketCapacity();
    if (this.state.crankBasket.length >= maxBasket) return;

    const harvestBonus = this.state.getPrestigeValue('cosmicHarvest') || 0;
    const tripleChance = Math.min(0.85, this.state.getUpgradeValue('tripleSpud') + harvestBonus * 0.45);
    const doubleChance = Math.min(0.95, this.state.getUpgradeValue('doubleSpud') + harvestBonus);
    let count = 1;
    if (tripleChance > 0 && Math.random() < tripleChance) count = 3;
    else if (doubleChance > 0 && Math.random() < doubleChance) count = 2;
    count = Math.min(count, maxBasket - this.state.crankBasket.length);

    const epoch = this._worldEpoch;
    for (let i = 0; i < count; i++) {
      const potato = this.state.createPotatoData();
      const vInfo = this.state.getPotatoVarietyInfo(potato);
      this.state.crankBasket.push(potato);
      const delay = i * 110;

      setTimeout(() => {
        if (this._worldEpoch !== epoch) return;
        if (!isAuto || !this.peeling.active) {
          this.sfx.playPotatoPop(vInfo.id !== 'normal');
        }
        this.stations.animateCrankSpit(potato, () => {
          if (this._worldEpoch !== epoch) return;
          if (!isAuto || !this.peeling.active) {
            this.sfx.playWoodBounce();
          }
          this.stations.syncCrankBasketVisuals();
        });
        if (vInfo.id !== 'normal' && !isAuto) {
          this.hud.showToast(`${vInfo.icon} ${vInfo.name} sfornata!`, 'gold');
        }
      }, delay);
    }

    this.state.save();
  }

  updateAdaptivePerformance(rawDt) {
    if (rawDt <= 0.0005 || rawDt > 0.25) return;
    const instFps = 1 / rawDt;
    this._smoothFps = this._smoothFps * 0.9 + instFps * 0.1;

    // Update optional FPS HUD pill 2x per second
    this._fpsUiTimer += rawDt;
    if (this._fpsUiTimer >= 0.45) {
      this._fpsUiTimer = 0;
      if (this.state.settings.showFps) {
        this.hud.updateFps(Math.round(this._smoothFps), this._autoScale);
      }
    }

    // Adaptive Auto-Resolution Governor: keeps laptop locked smoothly near 60 FPS!
    if ((this.state.settings.graphicsQuality || 'auto') !== 'auto') return;
    if (this.hud.hasBlockingModal() || !this.hasStarted) return;

    if (this._smoothFps < 46) {
      this._fpsHighTimer = 0;
      this._fpsLowTimer += rawDt;
      if (this._fpsLowTimer >= 1.1) {
        this._fpsLowTimer = 0;
        if (!this._autoLowTier) {
          this._autoLowTier = true;
          this.applyGraphicsQuality();
        } else if (this._autoScale > 0.64) {
          this._autoScale = Math.max(0.62, +(this._autoScale - 0.1).toFixed(2));
          this.applyGraphicsQuality();
        }
      }
    } else if (this._smoothFps >= 57) {
      this._fpsLowTimer = 0;
      this._fpsHighTimer += rawDt;
      const maxAuto = Math.min(window.devicePixelRatio || 1, 1.0);
      if (this._fpsHighTimer >= 3.5) {
        if (this._autoScale < maxAuto - 0.04) {
          this._fpsHighTimer = 0;
          this._autoScale = Math.min(maxAuto, +(this._autoScale + 0.08).toFixed(2));
          this.applyGraphicsQuality();
        } else if (this._autoLowTier) {
          this._fpsHighTimer = 0;
          this._autoLowTier = false;
          this.applyGraphicsQuality();
        }
      }
    } else {
      this._fpsLowTimer = Math.max(0, this._fpsLowTimer - rawDt * 0.5);
    }
  }

  animate() {
    requestAnimationFrame(this._boundAnimate);
    if (document.hidden) {
      this.clock.getDelta();
      return;
    }

    const rawDt = this.clock.getDelta();
    const dt = Math.min(0.05, rawDt);

    // Throttle 3D background rendering while on Main Menu or fullscreen UI modal (~20-24fps -> cool & snappy!)
    const modalOpen = this.hud.hasBlockingModal() && !this.warpCinematic.active;
    if (!this.hasStarted || modalOpen) {
      const now = performance.now();
      const pausedSimulation = this.hud.pauseOpen || this.hud.prestigeOpen;
      if (this.hasStarted && !pausedSimulation) {
        this.updateAutomations(dt);
        this.drones.update(dt, this.peeling.active);
        this.stations.update(dt);
        this.peelEffects.update(dt);
      } else if (!this.hasStarted) {
        this.space.update(dt);
      }
      if (now - this._lastModalRenderTime < 45) return;
      this._lastModalRenderTime = now;
      this.renderer.render(this.scene, this.camera);
      return;
    }

    this.updateAdaptivePerformance(rawDt);

    this.space.update(dt);
    this.warehouse.update(dt);
    this.stations.update(dt);
    this.trophies.update(dt);
    this.peelEffects.update(dt);

    if (this.warpCinematic.active) {
      this.warpCinematic.update(dt);
    } else {
      this.drones.update(dt, this.peeling.active);
      const speedNorm = this.updateMovement(dt);
      this.updateRaycastHighlight(dt);
      this.updateCrankMachine(dt);
      this.updateAutomations(dt);
      this.peeling.update(dt);
      this.arms.update(dt, speedNorm);
    }

    this.renderer.render(this.scene, this.camera);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.__potatoGame = new PotatoOrbitGame();
});
