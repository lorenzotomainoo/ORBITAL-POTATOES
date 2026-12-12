// Permanent Free Save System:
// 1. Dual-layer Local Persistence (localStorage + IndexedDB + rolling backup + storage.persist())
// 2. Automatic Periodic Auto-Save (every N minutes + milestones + tab hide/close — zero user action!)
// 3. Free Firebase Spark Cloud Save (lazy-loaded Auth + Firestore Lite -> tiny bundle & zero cost when offline!)

export const LOCAL_SAVE_KEY = 'patate_in_orbita_save_v2';
const LOCAL_BACKUP_KEY = 'patate_in_orbita_save_v2_bak';
const LOCAL_PROFILE_KEY = 'patate_in_orbita_profile_v1';
const IDB_NAME = 'patate_in_orbita_db';
const IDB_STORE = 'saves';
const IDB_VERSION = 1;

function getFirebaseConfig() {
  const apiKey = import.meta.env.VITE_FIREBASE_API_KEY?.trim();
  const authDomain = import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim();
  const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim();
  const storageBucket = import.meta.env.VITE_FIREBASE_STORAGE_BUCKET?.trim();
  const messagingSenderId = import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim();
  const appId = import.meta.env.VITE_FIREBASE_APP_ID?.trim();
  if (!apiKey || !projectId) return null;
  return { apiKey, authDomain, projectId, storageBucket, messagingSenderId, appId };
}

function generateLocalPlayerId() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let partA = '';
  let partB = '';
  for (let i = 0; i < 4; i++) {
    partA += chars[Math.floor(Math.random() * chars.length)];
    partB += chars[Math.floor(Math.random() * chars.length)];
  }
  return `SPUD-${partA}-${partB}`;
}

export function computeProgressScore(data) {
  if (!data || typeof data !== 'object') return 0;
  const rebirths = Number(data.rebirthCount) || 0;
  const lifetime = Number(data.lifetimeCredits) || 0;
  const peeled = Number(data.totalPeeled) || 0;
  const orders = Number(data.ordersCompleted) || 0;
  const prestigePts = Number(data.prestigePoints) || 0;
  let upgradeLvls = 0;
  if (data.upgrades && typeof data.upgrades === 'object') {
    for (const v of Object.values(data.upgrades)) upgradeLvls += Math.max(0, Number(v) || 0);
  }
  let prestigeLvls = 0;
  if (data.prestigeUpgrades && typeof data.prestigeUpgrades === 'object') {
    for (const v of Object.values(data.prestigeUpgrades)) prestigeLvls += Math.max(0, Number(v) || 0);
  }
  let cosmetics = 0;
  const c = data.customization;
  if (c && typeof c === 'object') {
    for (const map of [c.unlockedThemes, c.unlockedWatches, c.unlockedSleeves, c.unlockedDecor]) {
      if (map && typeof map === 'object') {
        for (const v of Object.values(map)) if (v) cosmetics++;
      }
    }
  }
  return (
    rebirths * 1e9 +
    lifetime +
    peeled * 25 +
    orders * 150 +
    upgradeLvls * 50 +
    (prestigePts + prestigeLvls * 5) * 2000 +
    Math.max(0, cosmetics - 3) * 100
  );
}

// Lightweight Promise wrapper over IndexedDB (works offline, survives aggressive cache sweeps)
function openSaveDB() {
  return new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') {
      resolve(null);
      return;
    }
    try {
      const req = indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbGet(db, key) {
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbSet(db, key, value) {
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(value, key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export class SaveManager {
  constructor(state, callbacks = {}) {
    this.state = state;
    this.callbacks = callbacks; // { onCloudHydrated, onAutoSaveTick, onStatusChange }

    this.db = null;
    this.cloudConfigured = false;
    this.auth = null;
    this.authMod = null;
    this.firestore = null;
    this.fsMod = null;
    this.user = null;
    this.cloudStatus = 'idle'; // 'idle' | 'syncing' | 'synced' | 'offline' | 'error'
    this.cloudError = '';
    this.lastLocalSaveAt = 0;
    this.lastCloudSaveAt = 0;
    this.autoSaveTimer = null;
    this._autoSaveIntervalMs = 0;
    this.cloudDebounceTimer = null;
    this.initialCloudSyncDone = false;
    this.syncedUid = null;
    this.isPersistentStorage = false;
    this.listeners = new Set();
    this.profile = this.loadLocalProfile();
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  notifyStatus() {
    if (!this.profile) return;
    const snap = this.getStatusSnapshot();
    if (this.listeners) {
      for (const fn of this.listeners) fn(snap);
    }
    if (this.callbacks.onStatusChange) this.callbacks.onStatusChange(snap);
  }

  loadLocalProfile() {
    try {
      const raw = localStorage.getItem(LOCAL_PROFILE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.playerId) return parsed;
      }
    } catch {
      // Ignore parse errors
    }
    const fresh = {
      playerId: generateLocalPlayerId(),
      playerName: 'Astronauta',
      createdAt: Date.now(),
    };
    this.saveLocalProfile(fresh, false);
    return fresh;
  }

  saveLocalProfile(profile, shouldNotify = true) {
    this.profile = { ...(this.profile || {}), ...profile };
    try {
      localStorage.setItem(LOCAL_PROFILE_KEY, JSON.stringify(this.profile));
    } catch {
      // Ignore storage errors
    }
    if (shouldNotify) this.notifyStatus();
  }

  setPlayerName(name) {
    const clean = (name || '').trim().slice(0, 24) || 'Astronauta';
    this.saveLocalProfile({ playerName: clean });
    this.saveNow({ syncCloud: true, silent: true });
  }

  async init() {
    // 1. Open IndexedDB and request browser persistent storage permission (no popup in Chrome/Edge)
    this.db = await openSaveDB();
    if (navigator.storage && typeof navigator.storage.persist === 'function') {
      try {
        this.isPersistentStorage = await navigator.storage.persist();
      } catch {
        this.isPersistentStorage = false;
      }
    }

    // 2. Recover from IndexedDB if localStorage was wiped or behind IndexedDB
    await this.recoverFromIndexedDBIfBetter();

    // 3. Lazy-load Firebase Auth + Firestore Lite ONLY if configured in .env (0 KB overhead otherwise!)
    const fbConfig = getFirebaseConfig();
    if (fbConfig) {
      try {
        const [{ initializeApp }, authMod, fsMod] = await Promise.all([
          import('firebase/app'),
          import('firebase/auth'),
          import('firebase/firestore/lite'),
        ]);
        const app = initializeApp(fbConfig);
        this.authMod = authMod;
        this.fsMod = fsMod;
        this.auth = authMod.getAuth(app);
        this.firestore = fsMod.getFirestore(app);
        this.cloudConfigured = true;
        await authMod.setPersistence(this.auth, authMod.browserLocalPersistence).catch(() => {});

        authMod.onAuthStateChanged(this.auth, async (user) => {
          this.clearCloudDebounce();
          this.initialCloudSyncDone = false;
          this.syncedUid = null;
          this.user = user || null;
          if (user) {
            if (user.displayName && this.profile.playerName === 'Astronauta') {
              this.saveLocalProfile({ playerName: user.displayName.slice(0, 24) });
            }
            this.notifyStatus();
            await this.syncOnSignIn();
          } else {
            this.cloudStatus = 'idle';
            this.cloudError = '';
            this.notifyStatus();
          }
        });
      } catch (err) {
        this.cloudConfigured = false;
        this.cloudStatus = 'error';
        this.cloudError = err?.message || 'Errore inizializzazione Firebase';
      }
    }

    // 4. Start periodic automatic save timer (default 2 minutes, zero user action!)
    this.restartAutoSaveTimer();

    // 5. Automatic save when user leaves tab / closes browser
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        if (this.callbacks.onBeforeUnloadSave) this.callbacks.onBeforeUnloadSave();
        this.saveNow({ syncCloud: true, silent: true });
      }
    });
    window.addEventListener('pagehide', () => {
      if (this.callbacks.onBeforeUnloadSave) this.callbacks.onBeforeUnloadSave();
      this.saveNow({ syncCloud: true, silent: true });
    });

    this.notifyStatus();
  }

  clearCloudDebounce() {
    if (this.cloudDebounceTimer) {
      clearTimeout(this.cloudDebounceTimer);
      this.cloudDebounceTimer = null;
    }
  }

  getAutoSaveMinutes() {
    const mins = Number(this.state.settings.autoSaveIntervalMin);
    if (mins === 1 || mins === 2 || mins === 5) return mins;
    return 2;
  }

  restartAutoSaveTimer() {
    const intervalMs = this.getAutoSaveMinutes() * 60 * 1000;
    if (this.autoSaveTimer && this._autoSaveIntervalMs === intervalMs) {
      return;
    }
    if (this.autoSaveTimer) {
      clearInterval(this.autoSaveTimer);
      this.autoSaveTimer = null;
    }
    this._autoSaveIntervalMs = intervalMs;
    this.autoSaveTimer = setInterval(() => {
      this.performPeriodicAutoSave();
    }, intervalMs);
  }

  async performPeriodicAutoSave() {
    const ok = await this.saveNow({ syncCloud: true, silent: false, isPeriodic: true });
    if (ok && this.callbacks.onAutoSaveTick) {
      this.callbacks.onAutoSaveTick({
        cloudSynced: !!(this.user && this.cloudStatus === 'synced'),
        savedAt: this.lastLocalSaveAt,
      });
    }
  }

  async recoverFromIndexedDBIfBetter() {
    if (!this.db) return false;
    const idbMain = await idbGet(this.db, 'main');
    const idbBak = await idbGet(this.db, 'backup');
    const candidates = [idbMain, idbBak].filter((c) => c && typeof c === 'object');
    if (candidates.length === 0) return false;

    candidates.sort((a, b) => {
      const scoreDiff = computeProgressScore(b) - computeProgressScore(a);
      if (scoreDiff !== 0) return scoreDiff;
      return (Number(b.savedAt) || 0) - (Number(a.savedAt) || 0);
    });
    const candidate = candidates[0];

    const currentData = this.state.serialize();
    const localScore = computeProgressScore(currentData);
    const idbScore = computeProgressScore(candidate);
    const localTs = Number(currentData.savedAt) || 0;
    const idbTs = Number(candidate.savedAt) || 0;

    // Restore from IndexedDB if localStorage was wiped or has strictly older/lower data
    if ((localScore === 0 && idbScore > 0) || (idbScore > localScore && idbTs >= localTs)) {
      if (this.callbacks.onBeforeExternalLoad) {
        this.callbacks.onBeforeExternalLoad('local_recovery');
      }
      this.state.applySerializedData(candidate);
      this.writeLocalMirrors(candidate);
      if (this.callbacks.onCloudHydrated) {
        this.callbacks.onCloudHydrated('local_recovery');
      }
      return true;
    }
    return false;
  }

  writeLocalMirrors(data) {
    const now = Date.now();
    const payload = {
      ...data,
      savedAt: now,
      playerId: this.profile.playerId,
      playerName: this.user?.displayName || this.profile.playerName,
    };
    this.state.savedAt = now;
    const json = JSON.stringify(payload);
    try {
      const prev = localStorage.getItem(LOCAL_SAVE_KEY);
      if (prev && prev.length > 40) {
        localStorage.setItem(LOCAL_BACKUP_KEY, prev);
      }
      localStorage.setItem(LOCAL_SAVE_KEY, json);
    } catch {
      // Ignore storage quota errors
    }

    this.lastLocalSaveAt = payload.savedAt;

    if (this.db) {
      idbGet(this.db, 'main')
        .then((prevMain) => {
          if (prevMain && typeof prevMain === 'object') {
            return idbSet(this.db, 'backup', prevMain);
          }
          return true;
        })
        .finally(() => {
          idbSet(this.db, 'main', payload);
        });
    }
    return payload;
  }

  // Called by GameState whenever debounced local saves run, and by periodic auto-save!
  async saveNow({ syncCloud = false, forceOverwrite = false, silent = true, isPeriodic = false } = {}) {
    const data = this.state.serialize();
    const payload = this.writeLocalMirrors(data);
    this.notifyStatus();

    const canSyncCloud = this.cloudConfigured && this.user && this.firestore && this.initialCloudSyncDone;
    if (syncCloud && canSyncCloud) {
      await this.pushToCloud(payload, { forceOverwrite, isPeriodic });
    } else if (!syncCloud && canSyncCloud) {
      // Gentle throttled background cloud sync after gameplay changes (max once every 45s)
      this.scheduleThrottledCloudSync();
    }

    if (!silent) this.notifyStatus();
    return true;
  }

  scheduleThrottledCloudSync() {
    if (this.cloudDebounceTimer || !this.user || !this.firestore || !this.initialCloudSyncDone) return;
    const sinceLast = Date.now() - this.lastCloudSaveAt;
    const waitMs = Math.max(8000, 45000 - sinceLast);
    this.cloudDebounceTimer = setTimeout(() => {
      this.cloudDebounceTimer = null;
      if (this.user && this.firestore && this.initialCloudSyncDone) {
        const payload = this.writeLocalMirrors(this.state.serialize());
        this.pushToCloud(payload, { forceOverwrite: false });
      }
    }, waitMs);
  }

  getUserSaveDocRef(uid) {
    return this.fsMod.doc(this.firestore, 'users', uid, 'saves', 'main');
  }

  async pushToCloud(payload, { forceOverwrite = false, allowInitialPush = false } = {}) {
    if (!this.user || !this.firestore || !this.fsMod) return false;
    if (!allowInitialPush && !this.initialCloudSyncDone) return false;
    this.clearCloudDebounce();
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      this.cloudStatus = 'offline';
      this.notifyStatus();
      return false;
    }

    this.cloudStatus = 'syncing';
    this.cloudError = '';
    this.notifyStatus();

    try {
      const ref = this.getUserSaveDocRef(this.user.uid);
      const localScore = computeProgressScore(payload);

      // Guard: never accidentally overwrite a richer cloud save with an empty browser unless explicitly reset!
      if (!forceOverwrite && localScore === 0) {
        const existing = await this.fsMod.getDoc(ref);
        if (existing.exists()) {
          const remote = existing.data();
          if (computeProgressScore(remote?.saveData) > 0) {
            this.cloudStatus = 'synced';
            this.notifyStatus();
            return false;
          }
        }
      }

      await this.fsMod.setDoc(
        ref,
        {
          saveData: payload,
          updatedAt: payload.savedAt || Date.now(),
          progressScore: localScore,
          playerName: this.user.displayName || this.profile.playerName || 'Astronauta',
          email: this.user.email || '',
          schemaVersion: 2,
        },
        { merge: false }
      );

      this.lastCloudSaveAt = Date.now();
      this.cloudStatus = 'synced';
      this.cloudError = '';
      this.notifyStatus();
      return true;
    } catch (err) {
      this.cloudStatus = 'error';
      this.cloudError = err?.code || err?.message || 'Errore sync cloud';
      this.notifyStatus();
      return false;
    }
  }

  async syncOnSignIn() {
    if (!this.user || !this.firestore || !this.fsMod) return;
    const activeUid = this.user.uid;
    this.clearCloudDebounce();
    this.cloudStatus = 'syncing';
    this.cloudError = '';
    this.notifyStatus();

    try {
      const ref = this.getUserSaveDocRef(activeUid);
      const snap = await this.fsMod.getDoc(ref);
      // Bail if user signed out or switched accounts mid-fetch
      if (!this.user || this.user.uid !== activeUid) return;

      const localData = this.state.serialize();
      const localScore = computeProgressScore(localData);
      const localTs = Number(localData.savedAt) || 0;

      if (snap.exists()) {
        const remoteDoc = snap.data();
        const remoteData = remoteDoc?.saveData;
        const remoteScore = computeProgressScore(remoteData);
        const remoteTs = Number(remoteDoc?.updatedAt) || Number(remoteData?.savedAt) || 0;

        // Pick whichever save has higher progress (or is newer if tied) so player NEVER loses work!
        const cloudIsBetter =
          remoteData &&
          (remoteScore > localScore || (remoteScore === localScore && remoteTs > localTs));

        if (cloudIsBetter) {
          if (this.callbacks.onBeforeExternalLoad) {
            this.callbacks.onBeforeExternalLoad('cloud_loaded');
          }
          this.state.applySerializedData(remoteData);
          this.writeLocalMirrors(remoteData);
          this.lastCloudSaveAt = remoteTs || Date.now();
          this.initialCloudSyncDone = true;
          this.syncedUid = activeUid;
          this.cloudStatus = 'synced';
          this.notifyStatus();
          if (this.callbacks.onCloudHydrated) {
            this.callbacks.onCloudHydrated('cloud_loaded');
          }
          return;
        }
      }

      // Otherwise upload current local save to tie it to this player's account immediately!
      const payload = this.writeLocalMirrors(localData);
      const pushed = await this.pushToCloud(payload, { forceOverwrite: false, allowInitialPush: true });
      if (this.user && this.user.uid === activeUid && pushed) {
        this.initialCloudSyncDone = true;
        this.syncedUid = activeUid;
      }
    } catch (err) {
      this.cloudStatus = 'error';
      this.cloudError = err?.code || err?.message || 'Impossibile contattare il cloud';
      this.notifyStatus();
    }
  }

  async signInWithGoogle() {
    if (!this.cloudConfigured || !this.auth || !this.authMod) {
      return { ok: false, error: 'Cloud Firebase non ancora configurato (.env).' };
    }
    try {
      const provider = new this.authMod.GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      await this.authMod.signInWithPopup(this.auth, provider);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: this.formatAuthError(err) };
    }
  }

  async signInWithEmail(email, password) {
    if (!this.cloudConfigured || !this.auth || !this.authMod) {
      return { ok: false, error: 'Cloud Firebase non ancora configurato (.env).' };
    }
    try {
      await this.authMod.signInWithEmailAndPassword(this.auth, email.trim(), password);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: this.formatAuthError(err) };
    }
  }

  async registerWithEmail(email, password, playerName = '') {
    if (!this.cloudConfigured || !this.auth || !this.authMod) {
      return { ok: false, error: 'Cloud Firebase non ancora configurato (.env).' };
    }
    try {
      const cleanName = (playerName || '').trim().slice(0, 24);
      if (cleanName) {
        this.saveLocalProfile({ playerName: cleanName }, false);
      }
      const cred = await this.authMod.createUserWithEmailAndPassword(this.auth, email.trim(), password);
      if (cleanName) {
        await this.authMod.updateProfile(cred.user, { displayName: cleanName }).catch(() => {});
        this.saveLocalProfile({ playerName: cleanName }, true);
        if (this.initialCloudSyncDone) {
          this.saveNow({ syncCloud: true, silent: true });
        }
      }
      return { ok: true };
    } catch (err) {
      return { ok: false, error: this.formatAuthError(err) };
    }
  }

  async signOutUser() {
    if (!this.auth || !this.authMod || !this.user) return;
    this.clearCloudDebounce();
    // Always push latest save to cloud before signing out (if initial cloud sync succeeded)!
    if (this.initialCloudSyncDone) {
      const payload = this.writeLocalMirrors(this.state.serialize());
      await this.pushToCloud(payload, { forceOverwrite: false });
    }
    this.initialCloudSyncDone = false;
    this.syncedUid = null;
    await this.authMod.signOut(this.auth);
  }

  formatAuthError(err) {
    const code = err?.code || '';
    if (code === 'auth/invalid-email') return 'Indirizzo email non valido.';
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
      return 'Email o password non corretti.';
    }
    if (code === 'auth/email-already-in-use') return 'Questa email è già registrata. Prova ad accedere!';
    if (code === 'auth/weak-password') return 'La password deve avere almeno 6 caratteri.';
    if (code === 'auth/popup-closed-by-user') return 'Accesso annullato.';
    if (code === 'auth/network-request-failed') return 'Nessuna connessione internet.';
    return err?.message || 'Errore durante l’accesso.';
  }

  getStatusSnapshot() {
    return {
      playerId: this.profile.playerId,
      playerName: this.user?.displayName || this.profile.playerName || 'Astronauta',
      cloudConfigured: this.cloudConfigured,
      signedIn: !!this.user,
      email: this.user?.email || '',
      uid: this.user?.uid || '',
      cloudStatus: this.cloudStatus,
      cloudError: this.cloudError,
      lastLocalSaveAt: this.lastLocalSaveAt,
      lastCloudSaveAt: this.lastCloudSaveAt,
      autoSaveMinutes: this.getAutoSaveMinutes(),
      isPersistentStorage: this.isPersistentStorage,
    };
  }
}
