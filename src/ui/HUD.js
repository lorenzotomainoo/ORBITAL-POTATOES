// Clean, cozy sci-fi Italian HUD — zero station aim popups, fixed-size modals, 3-slot Galactic Orders Board, Cozy Customization, Rebirth & Prestige Skill Tree
import {
  CUSTOMIZATION_CATALOG,
  DEFAULT_SETTINGS,
  ORDER_TIERS,
  PRESTIGE_TREE,
  SECTORS,
  TROPHIES,
  UPGRADES,
  UPGRADE_CATEGORIES,
  formatCredits,
} from '../state.js';
import { BGM_TRACK } from '../audio.js';

const TUTORIAL_STEPS = [
  {
    icon: '⚙️',
    title: 'Estrai la tua prima patata',
    text: 'Avvicinati allo <strong>Spara-Patate</strong>, tieni <kbd>Click SX</kbd> sulla manovella e poi clicca sul cestino per prenderla.',
  },
  {
    icon: '💧',
    title: 'Mettila nella Vasca d’Acqua',
    text: 'Porta la patata al banco davanti alla vetrata e fai <kbd>Click SX</kbd> sulla <strong>Vasca d’Acqua</strong> a sinistra.',
  },
  {
    icon: '🔪',
    title: 'Pela la patata',
    text: 'Fai <kbd>Click SX</kbd> sul banco di pelatura: <kbd>Click SX</kbd> pela, <kbd>Click DX</kbd> ruota la patata e <kbd>E</kbd> esce.',
  },
  {
    icon: '🚀',
    title: 'Vendi & Potenzia',
    text: 'Prendi la patata dal <strong>Container Pelate</strong> a destra e consegnala alla <strong>Stazione di Vendita</strong>! (Usa <kbd>B</kbd> Missioni e <kbd>U</kbd> Potenziamenti)',
  },
];

const LOADING_TIPS = [
  '💡 Usa la rotella del mouse durante la pelatura per avvicinare o allontanare la patata!',
  '💡 Tieni d’occhio le vetrate: gli Eventi Spaziali aumentano le patate cosmiche rare!',
  '💡 Apri la bacheca Missioni con B per guadagnare grossi bonus in Crediti.',
  '💡 Puoi personalizzare colori del magazzino, orologio e decorazioni 3D premendo C.',
  '💡 Premi M in qualsiasi momento per silenziare o riattivare subito tutto l’audio.',
];

export class HUD {
  constructor(state, callbacks) {
    this.state = state;
    this.callbacks = callbacks;
    this.activeTab = 'player';
    this.shopFilter = 'all'; // 'all' | 'unlocked' | 'buyable'
    this.activeAdminTab = 'economy';
    this.activeCustomTab = 'themes';
    this.activeSettingsTab = 'audio';
    this.shopOpen = false;
    this.settingsOpen = false;
    this.adminOpen = false;
    this.pauseOpen = false;
    this.rebirthOpen = false;
    this.prestigeOpen = false;
    this.ordersOpen = false;
    this.customOpen = false;
    this.cinematicActive = false;
    this.selectedPrestigeId = 'cosmicAwakening';
    this.peelingMode = false;
    this.tutorialStep = null;
    this.gearClickCount = 0;
    this.lastGearClickTime = 0;

    this.root = document.getElementById('app');
    this.buildDOM();
    this.bindEvents();
    this.syncAll();

    this.state.subscribe((event) => this.syncAll(event));
  }

  buildDOM() {
    this.ui = document.createElement('div');
    this.ui.id = 'hud-root';
    this.ui.innerHTML = `
      <!-- Top Bar -->
      <div class="hud-top">
        <div class="hud-left-stack">
          <div class="pill credits-pill" id="credits-pill">
            <span class="pill-icon">₡</span>
            <span class="pill-value" id="credits-val">0</span>
            <span class="pill-label">Crediti</span>
          </div>

          <button class="icon-btn hud-action-btn missions-hud-btn" id="btn-open-orders" title="Apri Missioni (B)">
            <span>📋 Missioni</span>
            <kbd>B</kbd>
            <span class="order-alert-excl hidden" id="order-alert-excl" title="Nuove missioni disponibili!">!</span>
          </button>

          <div class="order-card compact-order-card hidden" id="order-card">
            <div class="order-header">
              <span class="order-badge" id="order-num">⚡ ORDINE #1</span>
              <span class="order-bonus" id="order-bonus">+₡36</span>
            </div>
            <div class="order-client" id="order-client">🌙 Mensa Stazione Luna-4</div>
            <div class="order-progress-row">
              <span id="order-req-label">Patate pelate</span>
              <strong id="order-count">0 / 2</strong>
            </div>
            <div class="progress-track">
              <div class="progress-fill" id="order-fill" style="width: 0%"></div>
            </div>
          </div>
        </div>

        <div class="hud-right-stack">
          <button class="icon-btn hud-action-btn" id="btn-open-settings" title="Impostazioni (O)">
            <span>⚙️ Impostazioni</span>
            <kbd>O</kbd>
          </button>
          <button class="icon-btn hud-action-btn" id="btn-open-shop" title="Apri Potenziamenti (U)">
            <span>🛠️ Potenziamenti</span>
            <kbd>U</kbd>
          </button>
          <button class="icon-btn hud-action-btn" id="btn-open-custom" title="Personalizza Magazzino & Orologio (C)">
            <span>🎨 Personalizza</span>
            <kbd>C</kbd>
          </button>
          <div class="sector-pill hidden" id="sector-pill">
            <span id="sector-pill-text">🌌 Settore I</span>
          </div>
          <div class="fps-pill hidden" id="fps-pill">60 FPS</div>
        </div>
      </div>

      <!-- Bottom-Left Carried Inventory Pill -->
      <div class="pill carry-pill carry-bottom" id="carry-pill">
        <span class="pill-icon" id="carry-icon">🤲</span>
        <span class="pill-value" id="carry-val">0 / 1</span>
        <span class="pill-label" id="carry-label">Mani vuote</span>
      </div>

      <!-- Minimal First-Person Crosshair (Trophy-ONLY hover tooltip; zero station popups!) -->
      <div class="crosshair-wrap" id="crosshair-wrap">
        <div class="crosshair-dot" id="crosshair-dot"></div>
        <div class="trophy-tooltip hidden" id="trophy-tooltip">
          <div class="trophy-tip-title" id="trophy-tip-title"></div>
          <div class="trophy-tip-desc" id="trophy-tip-desc"></div>
        </div>
      </div>

      <!-- Active Cosmic Space Event Chill Banner -->
      <div class="event-banner hidden" id="event-banner">
        <span class="event-icon" id="event-icon">☄️</span>
        <div class="event-text">
          <strong id="event-name">Pioggia di Stelle Cadenti</strong>
          <span id="event-bonus">+35% Patate Cosmiche & Dorate!</span>
        </div>
        <span class="event-timer" id="event-timer">30s</span>
      </div>

      <!-- Crank Progress Bar (shown only while cranking) -->
      <div class="crank-bar-wrap hidden" id="crank-bar-wrap">
        <div class="crank-bar-title">
          <span>⚙️ Estrazione Patata</span>
          <span id="crank-pct">0%</span>
        </div>
        <div class="progress-track crank-track">
          <div class="progress-fill crank-fill" id="crank-fill" style="width: 0%"></div>
        </div>
      </div>

      <!-- Peeling Mode Dedicated HUD (LEFT: Vasca Acqua, RIGHT: Pelate, NO 97% text!) -->
      <div class="peeling-hud hidden" id="peeling-hud">
        <div class="peel-top-panel">
          <div class="peel-station-side">
            <span class="side-label">In Vasca d'Acqua</span>
            <strong id="peel-water-count">0 / 4</strong>
          </div>

          <div class="peel-progress-card">
            <div class="peel-progress-head">
              <span id="peel-title">🥔 Pelatura</span>
              <strong id="peel-pct-text">0%</strong>
            </div>
            <div class="peel-track">
              <div class="peel-fill" id="peel-fill" style="width: 0%"></div>
            </div>
          </div>

          <div class="peel-station-side">
            <span class="side-label">Container Pelate</span>
            <strong id="peel-bin-count">0</strong>
          </div>
        </div>

        <div class="peel-empty-banner hidden" id="peel-empty-banner">
          💧 Vasca d'acqua vuota! Torna nel magazzino per portare altre patate.
        </div>

        <div class="peel-bottom-controls">
          <div class="control-chip"><kbd>Click SX</kbd> Pela</div>
          <div class="control-chip"><kbd>Click DX</kbd> Ruota</div>
          <div class="control-chip"><kbd>Rotella</kbd> Zoom</div>
          <button class="auto-rot-btn hidden" id="btn-auto-rot">🔄 Auto-Rotazione: ON</button>
          <button class="exit-peel-btn" id="btn-exit-peel">Esci <kbd>E</kbd></button>
        </div>
      </div>

      <!-- Fixed-Size Upgrades Shop Modal -->
      <div class="modal-backdrop hidden" id="shop-modal">
        <div class="shop-panel">
          <div class="shop-header">
            <div>
              <h2>🛠️ Terminale Potenziamenti</h2>
              <p class="shop-sub">Sblocca nuovi potenziamenti avanzati migliorando quelli base</p>
            </div>
            <div class="shop-header-right">
              <div class="shop-credits">₡ <span id="shop-credits-val">0</span></div>
              <button class="close-btn" id="btn-close-shop">✕</button>
            </div>
          </div>

          <div class="shop-toolbar">
            <div class="shop-tabs" id="shop-tabs"></div>
            <div class="shop-filters" id="shop-filters"></div>
          </div>
          <div class="shop-grid" id="shop-grid"></div>
        </div>
      </div>

      <!-- Settings Modal (Organized into Dedicated Tabs) -->
      <div class="modal-backdrop hidden" id="settings-modal">
        <div class="settings-panel">
          <div class="shop-header">
            <div>
              <h2><span id="settings-secret-gear" class="secret-gear">⚙️</span> Impostazioni</h2>
              <p class="shop-sub">Personalizza audio, musica, comandi, telecamera e grafica</p>
            </div>
            <button class="close-btn" id="btn-close-settings">✕</button>
          </div>

          <div class="shop-tabs settings-tabs" id="settings-tabs" role="tablist">
            <button class="shop-tab active" data-stab="audio" role="tab">🔊 Audio</button>
            <button class="shop-tab" data-stab="controls" role="tab">🎮 Comandi</button>
            <button class="shop-tab" data-stab="video" role="tab">🖥️ Video & Grafica</button>
            <button class="shop-tab" data-stab="system" role="tab">💾 Salvataggio</button>
          </div>

          <div class="settings-body">
            <!-- TAB 1: AUDIO -->
            <div class="settings-list settings-tab-pane" data-spane="audio">
              <div class="setting-row">
                <div class="setting-info">
                  <label>Audio Generale</label>
                  <span class="setting-desc">Attiva o silenzia tutto l'audio del gioco in un colpo solo (tasto rapido M)</span>
                </div>
                <div class="setting-control">
                  <button class="toggle-btn" id="btn-toggle-master-audio">🔊 Attivo</button>
                </div>
              </div>

              <div class="setting-row">
                <div class="setting-info">
                  <label>Musica di Sottofondo</label>
                  <span class="setting-desc">Musica chill spaziale no-copyright in loop continuo nel magazzino</span>
                </div>
                <div class="setting-control">
                  <button class="toggle-btn" id="btn-toggle-music">🎵 Attiva</button>
                </div>
              </div>

              <div class="setting-row">
                <div class="setting-info">
                  <label for="set-music-vol">Volume Musica</label>
                  <span class="setting-desc">Regola il volume della colonna sonora di sottofondo</span>
                </div>
                <div class="setting-control">
                  <input type="range" id="set-music-vol" min="0" max="1" step="0.01" />
                  <strong id="val-music-vol">45%</strong>
                </div>
              </div>

              <div class="setting-row">
                <div class="setting-info">
                  <label>Effetti Sonori (SFX)</label>
                  <span class="setting-desc">Attiva o silenzia i suoni tattili (manovella, acqua, pelatura, consegne)</span>
                </div>
                <div class="setting-control">
                  <button class="toggle-btn" id="btn-toggle-audio">🔊 Attivi</button>
                </div>
              </div>

              <div class="setting-row">
                <div class="setting-info">
                  <label for="set-sfx-vol">Volume Effetti Sonori</label>
                  <span class="setting-desc">Regola l'intensità degli effetti sonori di gioco</span>
                </div>
                <div class="setting-control">
                  <input type="range" id="set-sfx-vol" min="0" max="1" step="0.01" />
                  <strong id="val-sfx-vol">85%</strong>
                </div>
              </div>

              <div class="music-credit-card" id="music-credit-card">
                <div class="music-credit-left">
                  <span class="music-note-badge">🎵</span>
                  <div class="music-credit-text">
                    <strong>${BGM_TRACK.title} — ${BGM_TRACK.artist}</strong>
                    <span>${BGM_TRACK.source} • ${BGM_TRACK.license}</span>
                  </div>
                </div>
                <span class="music-status-pill" id="music-status-pill">▶ Attiva</span>
              </div>
            </div>

            <!-- TAB 2: COMANDI -->
            <div class="settings-list settings-tab-pane hidden" data-spane="controls">
              <div class="setting-row">
                <div class="setting-info">
                  <label for="set-look-sens">Sensibilità Visuale (Prima Persona)</label>
                  <span class="setting-desc">Velocità di rotazione della visuale mentre esplori il magazzino</span>
                </div>
                <div class="setting-control">
                  <input type="range" id="set-look-sens" min="0.4" max="2.5" step="0.01" />
                  <strong id="val-look-sens">100%</strong>
                </div>
              </div>

              <div class="setting-row">
                <div class="setting-info">
                  <label for="set-rot-sens">Sensibilità Mouse Pelatura (Click DX)</label>
                  <span class="setting-desc">Velocità con cui gira la patata 3D quando trascini col tasto destro</span>
                </div>
                <div class="setting-control">
                  <input type="range" id="set-rot-sens" min="0.4" max="2.5" step="0.01" />
                  <strong id="val-rot-sens">100%</strong>
                </div>
              </div>

              <div class="setting-row">
                <div class="setting-info">
                  <label>Inverti Asse Y (Visuale)</label>
                  <span class="setting-desc">Inverte il movimento verticale del mouse in prima persona</span>
                </div>
                <div class="setting-control">
                  <button class="toggle-btn off" id="btn-toggle-invert-y">Spento</button>
                </div>
              </div>

              <div class="settings-controls-card">
                <div class="settings-section-title">⌨️ Riepilogo Comandi & Scorciatoie</div>
                <div class="settings-keybind-grid">
                  <div class="keybind-item"><span>Muoviti / Sprint</span><div><kbd>W A S D</kbd> + <kbd>Shift</kbd></div></div>
                  <div class="keybind-item"><span>Raccogli & Deposita</span><div><kbd>Click SX</kbd></div></div>
                  <div class="keybind-item"><span>Manovella / Pela</span><div><kbd>Tieni SX</kbd></div></div>
                  <div class="keybind-item"><span>Ruota Patata 3D</span><div><kbd>Tieni DX</kbd></div></div>
                  <div class="keybind-item"><span>Zoom Pelatura</span><div><kbd>Rotella</kbd></div></div>
                  <div class="keybind-item"><span>Interagisci / Esci</span><div><kbd>E</kbd></div></div>
                  <div class="keybind-item"><span>Lascia Patate</span><div><kbd>Q</kbd> / <kbd>Shift+Q</kbd></div></div>
                  <div class="keybind-item"><span>Silenzia Audio</span><div><kbd>M</kbd></div></div>
                  <div class="keybind-item"><span>Potenziamenti / Missioni</span><div><kbd>U</kbd> / <kbd>B</kbd></div></div>
                  <div class="keybind-item"><span>Personalizza / Impostazioni</span><div><kbd>C</kbd> / <kbd>O</kbd></div></div>
                </div>
              </div>
            </div>

            <!-- TAB 3: VIDEO & GRAFICA -->
            <div class="settings-list settings-tab-pane hidden" data-spane="video">
              <div class="setting-row">
                <div class="setting-info">
                  <label>Schermo Intero (Fullscreen)</label>
                  <span class="setting-desc">Espandi il gioco a tutto schermo per la massima immersione</span>
                </div>
                <div class="setting-control">
                  <button class="toggle-btn off" id="btn-toggle-fullscreen">⛶ Disattivo</button>
                </div>
              </div>

              <div class="setting-row">
                <div class="setting-info">
                  <label for="set-fov">Campo Visivo (FOV)</label>
                  <span class="setting-desc">Ampiezza dell'inquadratura nel magazzino spaziale</span>
                </div>
                <div class="setting-control">
                  <input type="range" id="set-fov" min="55" max="85" step="1" />
                  <strong id="val-fov">64°</strong>
                </div>
              </div>

              <div class="setting-row">
                <div class="setting-info">
                  <label for="set-peel-dist">Distanza Telecamera Pelatura</label>
                  <span class="setting-desc">Regola quanto sei vicino o lontano dalla patata durante la pelatura (anche con la rotella)</span>
                </div>
                <div class="setting-control">
                  <input type="range" id="set-peel-dist" min="0.48" max="1.05" step="0.01" />
                  <strong id="val-peel-dist">0.74m</strong>
                </div>
              </div>

              <div class="setting-row">
                <div class="setting-info">
                  <label>Qualità Grafica & Prestazioni</label>
                  <span class="setting-desc">Auto regola la risoluzione automaticamente per mantenere 60 FPS fluidi</span>
                </div>
                <div class="setting-control">
                  <button class="toggle-btn" id="btn-cycle-quality">⚡ Auto</button>
                </div>
              </div>

              <div class="setting-row">
                <div class="setting-info">
                  <label>Ombre Statiche</label>
                  <span class="setting-desc">Disattiva su dispositivi più leggeri per ottenere ancora più FPS</span>
                </div>
                <div class="setting-control">
                  <button class="toggle-btn" id="btn-toggle-shadows">Attive</button>
                </div>
              </div>

              <div class="setting-row">
                <div class="setting-info">
                  <label>Contatore FPS</label>
                  <span class="setting-desc">Mostra gli FPS attuali e la scala di risoluzione in alto a destra</span>
                </div>
                <div class="setting-control">
                  <button class="toggle-btn off" id="btn-toggle-fps">Spento</button>
                </div>
              </div>
            </div>

            <!-- TAB 4: SALVATAGGIO -->
            <div class="settings-list settings-tab-pane hidden" data-spane="system">
              <div class="save-account-card" id="save-account-card"></div>

              <div class="setting-row">
                <div class="setting-info">
                  <label>Salvataggio Automatico Periodico</label>
                  <span class="setting-desc" id="autosave-status-desc">
                    La partita si salva da sola senza fare nulla (Locale Blindato IndexedDB + Cloud)
                  </span>
                </div>
                <div class="setting-control">
                  <button class="toggle-btn" id="btn-cycle-autosave">⏱️ Ogni 2 min</button>
                </div>
              </div>

              <div class="settings-save-summary">
                <div class="save-stat-box">
                  <strong id="set-stat-sector">Settore I</strong>
                  <span>Settore Attuale</span>
                </div>
                <div class="save-stat-box">
                  <strong id="set-stat-peeled">0</strong>
                  <span>Patate Pelate</span>
                </div>
                <div class="save-stat-box">
                  <strong id="set-stat-orders">0</strong>
                  <span>Ordini Completati</span>
                </div>
                <div class="save-stat-box">
                  <strong id="set-stat-trophies">0 / 8</strong>
                  <span>Trofei Sbloccati</span>
                </div>
              </div>

              <div class="setting-row">
                <div class="setting-info">
                  <label>Ripristina Impostazioni Predefinite</label>
                  <span class="setting-desc">Riporta audio, comandi, telecamera e grafica ai valori iniziali (non cancella i progressi)</span>
                </div>
                <div class="setting-control">
                  <button class="secondary-btn" id="btn-reset-settings">Ripristina</button>
                </div>
              </div>

              <div class="setting-row setting-row-danger">
                <div class="setting-info">
                  <label>Azzera Salvataggio Completo</label>
                  <span class="setting-desc">Cancella definitivamente crediti, potenziamenti, ordini, trofei e settori</span>
                </div>
                <div class="setting-control">
                  <button class="danger-btn" id="btn-reset-save">Azzera Tutto</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Secret Admin Panel (Unlocked by clicking 5x on the Settings ⚙️ gear!) -->
      <div class="modal-backdrop hidden" id="admin-modal">
        <div class="admin-panel">
          <div class="shop-header">
            <div>
              <h2>🛡️ Pannello Admin</h2>
              <p class="shop-sub">Controllo totale su crediti, patate cosmiche, potenziamenti, droni, eventi e trofei</p>
            </div>
            <div class="shop-header-right">
              <div class="admin-badge-pill">GOD ACCESS</div>
              <button class="close-btn" id="btn-close-admin">✕</button>
            </div>
          </div>

          <div class="admin-tabs" id="admin-tabs"></div>
          <div class="admin-body" id="admin-body"></div>
        </div>
      </div>

      <!-- Cozy Decorated Pause Menu (ESC) -->
      <div class="modal-backdrop hidden" id="pause-modal">
        <div class="pause-card">
          <div class="pause-stars" aria-hidden="true">
            <span class="pstar s1">✦</span>
            <span class="pstar s2">✧</span>
            <span class="pstar s3">✦</span>
            <span class="pstar s4">✧</span>
          </div>
          <div class="pause-emblem">
            <div class="pause-orbit-ring"></div>
            <span class="pause-potato">🥔</span>
          </div>
          <div class="pause-kicker">🌌 STAZIONE IN PAUSA</div>
          <h2>PAUSA</h2>
          <p class="pause-sub">Prenditi un attimo per ammirare le stelle, le tue patate ti aspettano.</p>

          <div class="pause-stats-row">
            <div class="pause-stat">
              <strong id="pause-stat-peeled">0</strong>
              <span>Pelate</span>
            </div>
            <div class="pause-stat">
              <strong id="pause-stat-orders">0</strong>
              <span>Ordini</span>
            </div>
            <div class="pause-stat">
              <strong id="pause-stat-trophies">0 / 8</strong>
              <span>Trofei</span>
            </div>
          </div>

          <button class="primary-btn pause-resume-btn" id="btn-pause-resume">▶ CONTINUA</button>

          <div class="pause-secondary-row">
            <button class="secondary-btn" id="btn-pause-shop">🛠️ Potenziamenti</button>
            <button class="secondary-btn" id="btn-pause-settings">⚙️ Impostazioni</button>
          </div>
        </div>
      </div>

      <!-- Galactic 3-Slot Orders Board Modal -->
      <div class="modal-backdrop hidden" id="orders-modal">
        <div class="orders-panel">
          <div class="shop-header">
            <div>
              <h2>📋 Bacheca Contratti Galattici</h2>
              <p class="shop-sub" id="orders-subtitle">Scegli una missione: le altre scompariranno finché non l'avrai completata!</p>
            </div>
            <div class="shop-header-right">
              <button class="secondary-btn refresh-orders-btn" id="btn-refresh-orders">🔄 Nuovi Clienti • ₡ 45</button>
              <button class="close-btn" id="btn-close-orders">✕</button>
            </div>
          </div>
          <div class="orders-grid" id="orders-grid"></div>
        </div>
      </div>

      <!-- Cozy Warehouse, Watch, Sleeves & 3D Decor Customization Modal -->
      <div class="modal-backdrop hidden" id="custom-modal">
        <div class="custom-panel">
          <div class="shop-header">
            <div>
              <h2>🎨 Personalizzazione Magazzino & Stile</h2>
              <p class="shop-sub">Sblocca temi, orologi da polso, maniche e decorazioni 3D — restano tuoi per sempre anche dopo il Rebirth!</p>
            </div>
            <div class="shop-header-right">
              <div class="shop-credits">₡ <span id="custom-credits-val">0</span></div>
              <button class="close-btn" id="btn-close-custom">✕</button>
            </div>
          </div>
          <div class="shop-tabs" id="custom-tabs"></div>
          <div class="custom-grid" id="custom-grid"></div>
        </div>
      </div>

      <!-- Rebirth / Warp Drive Console Modal -->
      <div class="modal-backdrop hidden" id="rebirth-modal">
        <div class="rebirth-card">
          <div class="shop-header">
            <div>
              <h2>🌀 Motore a Curvatura (Rebirth)</h2>
              <p class="shop-sub">Salta attraverso un wormhole verso un nuovo settore dello spazio!</p>
            </div>
            <button class="close-btn" id="btn-close-rebirth">✕</button>
          </div>

          <div class="rebirth-route">
            <div class="rebirth-sector-box">
              <span class="rebirth-tag">SETTORE ATTUALE</span>
              <strong id="reb-curr-name">Settore I — Orbita del Buco Nero</strong>
              <span class="rebirth-mult" id="reb-curr-mult">Bonus Settore x1.00</span>
            </div>
            <div class="rebirth-arrow">➜</div>
            <div class="rebirth-sector-box next">
              <span class="rebirth-tag">PROSSIMA DESTINAZIONE</span>
              <strong id="reb-next-name">Settore II — Nebulosa Smeraldo</strong>
              <span class="rebirth-mult" id="reb-next-mult">Bonus Settore x1.35</span>
              <span class="rebirth-desc" id="reb-next-sub"></span>
            </div>
          </div>

          <div class="rebirth-progress-box">
            <div class="rebirth-prog-row">
              <span>Carica del Nucleo Warp (Crediti di questa run)</span>
              <strong id="reb-prog-text">₡ 0 / ₡ 50K</strong>
            </div>
            <div class="progress-track">
              <div class="progress-fill" id="reb-prog-fill" style="width: 0%"></div>
            </div>
            <div class="rebirth-reward-row">
              <span>Ricompensa Salto:</span>
              <strong id="reb-points-earn">+0 ✦ Punti Prestigio</strong>
            </div>
          </div>

          <div class="rebirth-rules-grid">
            <div class="rebirth-rule keep">
              <strong>✓ MANTIENI PER SEMPRE</strong>
              <p>Trofei 3D, Albero del Prestigio, Punti Prestigio ✦ e Bonus del Nuovo Settore.</p>
            </div>
            <div class="rebirth-rule reset">
              <strong>↻ SI AZZERA NEL SALTO</strong>
              <p>Crediti attuali, i 70 potenziamenti normali, patate nei contenitori e ordine corrente.</p>
            </div>
          </div>

          <div class="rebirth-footer">
            <p class="rebirth-warning">✨ Subito dopo l'arrivo nel nuovo settore si aprirà l'<strong>Albero del Prestigio</strong> esclusivo!</p>
            <button class="primary-btn warp-launch-btn" id="btn-launch-rebirth">🌀 AVVIA SALTO IPERSPAZIALE</button>
          </div>
        </div>
      </div>

      <!-- Exclusive Post-Rebirth Prestige Skill Tree Modal (Locks away until NEXT Rebirth!) -->
      <div class="modal-backdrop hidden" id="prestige-modal">
        <div class="prestige-panel">
          <div class="shop-header">
            <div>
              <h2>✦ Albero del Prestigio Cosmico</h2>
              <p class="shop-sub" id="prestige-sub-banner">
                ⚠️ Accesso esclusivo post-Rebirth: quando entri nel settore, quest'albero si chiuderà fino al prossimo Salto!
              </p>
            </div>
            <div class="shop-header-right">
              <div class="prestige-points-pill">✦ <span id="prestige-points-val">0</span> Punti</div>
            </div>
          </div>

          <div class="prestige-workspace">
            <div class="prestige-tree-canvas" id="prestige-tree-canvas">
              <div class="prestige-board" id="prestige-board">
                <svg class="prestige-svg" id="prestige-svg" viewBox="0 0 1120 860" preserveAspectRatio="none"></svg>
                <div class="prestige-branch-labels">
                  <span class="pbranch-lbl b-blade">🔪 Via della Lama</span>
                  <span class="pbranch-lbl b-cosmos">🌠 Via del Cosmo</span>
                  <span class="pbranch-lbl b-empire">👑 Via dell'Impero</span>
                </div>
                <div class="prestige-nodes-layer" id="prestige-nodes-layer"></div>
              </div>
            </div>

            <div class="prestige-inspector" id="prestige-inspector"></div>
          </div>

          <div class="prestige-footer">
            <span class="prestige-footer-note" id="prestige-footer-note">
              I punti non spesi restano salvati per il prossimo Rebirth.
            </span>
            <button class="primary-btn prestige-confirm-btn" id="btn-confirm-prestige">
              🚀 CONFERMA ED ENTRA NEL SETTORE
            </button>
          </div>
        </div>
      </div>

      <!-- Cinematic Letterbox Black Bars, Warp Vignette, Warp Flash & Sector Title Card -->
      <div class="letterbox-bar letterbox-top" id="letterbox-top"></div>
      <div class="letterbox-bar letterbox-bottom" id="letterbox-bottom">
        <span class="cine-telemetry" id="cine-telemetry"></span>
      </div>
      <div class="warp-vignette" id="warp-vignette"></div>
      <div class="warp-flash" id="warp-flash"></div>
      <div class="cinematic-title hidden" id="cinematic-title">
        <span class="cine-kicker" id="cine-kicker">SETTORE II</span>
        <div class="cine-divider"></div>
        <h2 id="cine-name">NEBULOSA SMERALDO</h2>
        <p id="cine-sub">Cristalli bioluminescenti e pianeti gemelli</p>
      </div>

      <!-- Decorated Cosmic Initial Loading Screen & Main Menu (shown ONLY once on launch!) -->
      <div class="start-overlay is-loading" id="start-overlay">
        <!-- Rich Multi-Layer Space Decorations -->
        <div class="menu-bg-decor" aria-hidden="true">
          <div class="menu-nebula neb-1"></div>
          <div class="menu-nebula neb-2"></div>
          <div class="menu-nebula neb-3"></div>

          <!-- Subtle SVG Constellation Web -->
          <svg class="menu-constellation" viewBox="0 0 1200 720" preserveAspectRatio="xMidYMid slice">
            <g stroke="rgba(247, 201, 102, 0.16)" stroke-width="1.2" fill="none">
              <polyline points="90,140 190,110 275,180 215,260 120,235 90,140" />
              <polyline points="930,110 1030,165 1110,120 1070,235 975,215" />
              <polyline points="150,550 245,590 330,525" />
              <polyline points="880,560 980,520 1085,575 1035,645" />
            </g>
            <g fill="rgba(255, 240, 200, 0.65)">
              <circle cx="90" cy="140" r="2.6" /><circle cx="190" cy="110" r="3" />
              <circle cx="275" cy="180" r="2.2" /><circle cx="215" cy="260" r="2.6" />
              <circle cx="120" cy="235" r="2" /><circle cx="930" cy="110" r="2.4" />
              <circle cx="1030" cy="165" r="3.2" /><circle cx="1110" cy="120" r="2.2" />
              <circle cx="1070" cy="235" r="2.6" /><circle cx="975" cy="215" r="2" />
              <circle cx="150" cy="550" r="2.5" /><circle cx="245" cy="590" r="3" />
              <circle cx="330" cy="525" r="2.2" /><circle cx="880" cy="560" r="2.6" />
              <circle cx="980" cy="520" r="3.2" /><circle cx="1085" cy="575" r="2.4" />
              <circle cx="1035" cy="645" r="2.2" />
            </g>
          </svg>

          <!-- Twinkling Stars -->
          <span class="mstar ms-1">✦</span>
          <span class="mstar ms-2">✧</span>
          <span class="mstar ms-3">✦</span>
          <span class="mstar ms-4">•</span>
          <span class="mstar ms-5">✧</span>
          <span class="mstar ms-6">✦</span>
          <span class="mstar ms-7">•</span>
          <span class="mstar ms-8">✧</span>
          <span class="mstar ms-9">✦</span>
          <span class="mstar ms-10">•</span>
          <span class="mstar ms-11">✧</span>
          <span class="mstar ms-12">✦</span>

          <!-- Shooting Stars / Meteors -->
          <div class="menu-meteor met-1"></div>
          <div class="menu-meteor met-2"></div>
          <div class="menu-meteor met-3"></div>

          <!-- Decorative Ringed Planet (Left) & Crystal Moon (Right) -->
          <div class="menu-planet menu-planet-left">
            <div class="planet-body"></div>
            <div class="planet-ring"></div>
          </div>
          <div class="menu-planet menu-planet-right">
            <div class="moon-body"></div>
            <div class="moon-halo"></div>
          </div>

          <!-- Floating Zero-G Space Props -->
          <span class="menu-floater mf-1">🥔</span>
          <span class="menu-floater mf-2">🛸</span>
          <span class="menu-floater mf-3">🌟</span>
          <span class="menu-floater mf-4">🪐</span>
          <span class="menu-floater mf-5">🥔</span>
          <span class="menu-floater mf-6">☄️</span>
        </div>

        <!-- Corner Sci-Fi Station HUD Frames -->
        <div class="menu-corner mc-tl">
          <span class="menu-live-dot"></span>
          <span>STAZIONE ORBITALE #04 • ONLINE</span>
        </div>
        <div class="menu-corner mc-tr" id="menu-corner-sector">
          🌌 SETTORE I — ORBITA DEL BUCO NERO
        </div>
        <div class="menu-corner mc-bl">
          🎵 ${BGM_TRACK.title} — ${BGM_TRACK.artist}
        </div>
        <div class="menu-corner mc-br">
          CHILL EDITION • 3D WEBGL
        </div>

        <!-- Centerpiece Main Menu Card -->
        <div class="start-card menu-hero-card">
          <div class="menu-emblem" aria-hidden="true">
            <div class="emblem-ring ring-outer"><span class="orbit-spark">✦</span></div>
            <div class="emblem-ring ring-inner"><span class="orbit-dot"></span></div>
            <div class="emblem-core">
              <span class="emblem-potato">🥔</span>
            </div>
          </div>

          <div class="start-badge">🌌 MAGAZZINO ORBITALE • CHILL EDITION</div>
          <h1>ORBITAL POTATOES</h1>
          <p class="start-desc">
            Gira la manovella, immergi le patate nella vasca, pelale guardando le nebulose fuori dalla vetrata e costruisci il tuo impero galattico.
          </p>

          <!-- Phase 1: Animated Loading Bar -->
          <div class="menu-loading-box" id="menu-loading-box">
            <div class="menu-load-head">
              <span id="menu-load-label">Inizializzazione stazione orbitale...</span>
              <strong id="menu-load-pct">0%</strong>
            </div>
            <div class="menu-load-track">
              <div class="menu-load-fill" id="menu-load-fill" style="width: 4%">
                <span class="menu-load-rider">🚀</span>
              </div>
            </div>
            <p class="menu-load-tip" id="menu-load-tip">${LOADING_TIPS[0]}</p>
          </div>

          <!-- Phase 2: Ready Main Menu (smoothly revealed when loading hits 100%) -->
          <div class="menu-ready-box hidden" id="menu-ready-box">
            <div class="menu-account-bar" id="menu-account-bar"></div>
            <div class="menu-career-strip" id="menu-career-strip"></div>

            <div class="start-actions menu-actions-col">
              <button class="primary-btn menu-play-btn" id="btn-play">▶ INIZIA A PELARE</button>
              <div class="menu-secondary-row">
                <button class="secondary-btn menu-sec-btn" id="btn-menu-settings">⚙️ Impostazioni</button>
                <button class="secondary-btn menu-sec-btn" id="btn-menu-fullscreen">⛶ Schermo Intero</button>
              </div>
            </div>

            <div class="menu-controls-strip">
              <span><kbd>WASD</kbd> Muoviti</span>
              <span><kbd>Click SX</kbd> Manovella / Pela</span>
              <span><kbd>Click DX</kbd> Ruota</span>
              <span><kbd>U</kbd> Potenziamenti</span>
              <span><kbd>B</kbd> Missioni</span>
              <span><kbd>O</kbd> Impostazioni</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Mini First-Time Tutorial Card (shown ONLY on first entry, auto-advances live!) -->
      <div class="tutorial-card hidden" id="tutorial-card">
        <div class="tutorial-top">
          <div class="tutorial-meta">
            <span class="tutorial-badge" id="tutorial-badge">✨ MINI TUTORIAL • 1/4</span>
            <div class="tutorial-dots" id="tutorial-dots"></div>
          </div>
          <button class="tutorial-skip-btn" id="btn-skip-tutorial" title="Salta tutorial (X)">
            Salta <kbd>X</kbd>
          </button>
        </div>
        <div class="tutorial-content">
          <div class="tutorial-icon" id="tutorial-icon">⚙️</div>
          <div class="tutorial-text-col">
            <div class="tutorial-title" id="tutorial-title">Estrai la tua prima patata</div>
            <div class="tutorial-desc" id="tutorial-desc"></div>
          </div>
        </div>
      </div>

      <!-- Subtle Automatic Save Indicator Pill (bottom-right) -->
      <div class="autosave-pill" id="autosave-pill">💾 Salvataggio automatico</div>

      <!-- Toast Container -->
      <div class="toast-container" id="toast-container"></div>
    `;

    this.root.appendChild(this.ui);

    this.el = {
      creditsVal: this.ui.querySelector('#credits-val'),
      carryPill: this.ui.querySelector('#carry-pill'),
      carryIcon: this.ui.querySelector('#carry-icon'),
      carryVal: this.ui.querySelector('#carry-val'),
      carryLabel: this.ui.querySelector('#carry-label'),
      btnToggleMasterAudio: this.ui.querySelector('#btn-toggle-master-audio'),
      btnToggleMusic: this.ui.querySelector('#btn-toggle-music'),
      setMusicVol: this.ui.querySelector('#set-music-vol'),
      valMusicVol: this.ui.querySelector('#val-music-vol'),
      musicStatusPill: this.ui.querySelector('#music-status-pill'),
      btnToggleAudio: this.ui.querySelector('#btn-toggle-audio'),
      btnToggleInvertY: this.ui.querySelector('#btn-toggle-invert-y'),
      settingsTabs: this.ui.querySelector('#settings-tabs'),
      settingsPanes: this.ui.querySelectorAll('.settings-tab-pane'),
      setStatSector: this.ui.querySelector('#set-stat-sector'),
      setStatPeeled: this.ui.querySelector('#set-stat-peeled'),
      setStatOrders: this.ui.querySelector('#set-stat-orders'),
      setStatTrophies: this.ui.querySelector('#set-stat-trophies'),
      saveAccountCard: this.ui.querySelector('#save-account-card'),
      btnCycleAutosave: this.ui.querySelector('#btn-cycle-autosave'),
      autosaveStatusDesc: this.ui.querySelector('#autosave-status-desc'),
      menuAccountBar: this.ui.querySelector('#menu-account-bar'),
      autosavePill: this.ui.querySelector('#autosave-pill'),
      btnOpenShop: this.ui.querySelector('#btn-open-shop'),
      btnOpenSettings: this.ui.querySelector('#btn-open-settings'),
      btnOpenCustom: this.ui.querySelector('#btn-open-custom'),
      btnOpenOrders: this.ui.querySelector('#btn-open-orders'),
      orderCard: this.ui.querySelector('#order-card'),
      orderAlertExcl: this.ui.querySelector('#order-alert-excl'),
      orderReqLabel: this.ui.querySelector('#order-req-label'),
      ordersModal: this.ui.querySelector('#orders-modal'),
      ordersSubtitle: this.ui.querySelector('#orders-subtitle'),
      ordersGrid: this.ui.querySelector('#orders-grid'),
      btnCloseOrders: this.ui.querySelector('#btn-close-orders'),
      btnRefreshOrders: this.ui.querySelector('#btn-refresh-orders'),
      customModal: this.ui.querySelector('#custom-modal'),
      customCreditsVal: this.ui.querySelector('#custom-credits-val'),
      customTabs: this.ui.querySelector('#custom-tabs'),
      customGrid: this.ui.querySelector('#custom-grid'),
      btnCloseCustom: this.ui.querySelector('#btn-close-custom'),
      sectorPill: this.ui.querySelector('#sector-pill'),
      sectorPillText: this.ui.querySelector('#sector-pill-text'),
      fpsPill: this.ui.querySelector('#fps-pill'),
      hudTop: this.ui.querySelector('.hud-top'),
      orderNum: this.ui.querySelector('#order-num'),
      orderBonus: this.ui.querySelector('#order-bonus'),
      orderClient: this.ui.querySelector('#order-client'),
      orderCount: this.ui.querySelector('#order-count'),
      orderFill: this.ui.querySelector('#order-fill'),
      crosshairWrap: this.ui.querySelector('#crosshair-wrap'),
      crosshairDot: this.ui.querySelector('#crosshair-dot'),
      trophyTooltip: this.ui.querySelector('#trophy-tooltip'),
      trophyTipTitle: this.ui.querySelector('#trophy-tip-title'),
      trophyTipDesc: this.ui.querySelector('#trophy-tip-desc'),
      eventBanner: this.ui.querySelector('#event-banner'),
      eventIcon: this.ui.querySelector('#event-icon'),
      eventName: this.ui.querySelector('#event-name'),
      eventBonus: this.ui.querySelector('#event-bonus'),
      eventTimer: this.ui.querySelector('#event-timer'),
      crankBarWrap: this.ui.querySelector('#crank-bar-wrap'),
      crankPct: this.ui.querySelector('#crank-pct'),
      crankFill: this.ui.querySelector('#crank-fill'),
      peelingHud: this.ui.querySelector('#peeling-hud'),
      peelBinCount: this.ui.querySelector('#peel-bin-count'),
      peelWaterCount: this.ui.querySelector('#peel-water-count'),
      peelTitle: this.ui.querySelector('#peel-title'),
      peelPctText: this.ui.querySelector('#peel-pct-text'),
      peelFill: this.ui.querySelector('#peel-fill'),
      peelEmptyBanner: this.ui.querySelector('#peel-empty-banner'),
      btnAutoRot: this.ui.querySelector('#btn-auto-rot'),
      btnExitPeel: this.ui.querySelector('#btn-exit-peel'),
      shopModal: this.ui.querySelector('#shop-modal'),
      shopCreditsVal: this.ui.querySelector('#shop-credits-val'),
      shopTabs: this.ui.querySelector('#shop-tabs'),
      shopFilters: this.ui.querySelector('#shop-filters'),
      shopGrid: this.ui.querySelector('#shop-grid'),
      btnCloseShop: this.ui.querySelector('#btn-close-shop'),
      settingsModal: this.ui.querySelector('#settings-modal'),
      secretGear: this.ui.querySelector('#settings-secret-gear'),
      btnCloseSettings: this.ui.querySelector('#btn-close-settings'),
      adminModal: this.ui.querySelector('#admin-modal'),
      adminTabs: this.ui.querySelector('#admin-tabs'),
      adminBody: this.ui.querySelector('#admin-body'),
      btnCloseAdmin: this.ui.querySelector('#btn-close-admin'),
      pauseModal: this.ui.querySelector('#pause-modal'),
      btnPauseResume: this.ui.querySelector('#btn-pause-resume'),
      btnPauseShop: this.ui.querySelector('#btn-pause-shop'),
      btnPauseSettings: this.ui.querySelector('#btn-pause-settings'),
      pauseStatPeeled: this.ui.querySelector('#pause-stat-peeled'),
      pauseStatOrders: this.ui.querySelector('#pause-stat-orders'),
      pauseStatTrophies: this.ui.querySelector('#pause-stat-trophies'),
      rebirthModal: this.ui.querySelector('#rebirth-modal'),
      btnCloseRebirth: this.ui.querySelector('#btn-close-rebirth'),
      btnLaunchRebirth: this.ui.querySelector('#btn-launch-rebirth'),
      rebCurrName: this.ui.querySelector('#reb-curr-name'),
      rebCurrMult: this.ui.querySelector('#reb-curr-mult'),
      rebNextName: this.ui.querySelector('#reb-next-name'),
      rebNextMult: this.ui.querySelector('#reb-next-mult'),
      rebNextSub: this.ui.querySelector('#reb-next-sub'),
      rebProgText: this.ui.querySelector('#reb-prog-text'),
      rebProgFill: this.ui.querySelector('#reb-prog-fill'),
      rebPointsEarn: this.ui.querySelector('#reb-points-earn'),
      prestigeModal: this.ui.querySelector('#prestige-modal'),
      prestigeTreeCanvas: this.ui.querySelector('#prestige-tree-canvas'),
      prestigePointsVal: this.ui.querySelector('#prestige-points-val'),
      prestigeSvg: this.ui.querySelector('#prestige-svg'),
      prestigeNodesLayer: this.ui.querySelector('#prestige-nodes-layer'),
      prestigeInspector: this.ui.querySelector('#prestige-inspector'),
      prestigeFooterNote: this.ui.querySelector('#prestige-footer-note'),
      btnConfirmPrestige: this.ui.querySelector('#btn-confirm-prestige'),
      letterboxTop: this.ui.querySelector('#letterbox-top'),
      letterboxBottom: this.ui.querySelector('#letterbox-bottom'),
      cineTelemetry: this.ui.querySelector('#cine-telemetry'),
      warpVignette: this.ui.querySelector('#warp-vignette'),
      warpFlash: this.ui.querySelector('#warp-flash'),
      cinematicTitle: this.ui.querySelector('#cinematic-title'),
      cineKicker: this.ui.querySelector('#cine-kicker'),
      cineName: this.ui.querySelector('#cine-name'),
      cineSub: this.ui.querySelector('#cine-sub'),
      setPeelDist: this.ui.querySelector('#set-peel-dist'),
      valPeelDist: this.ui.querySelector('#val-peel-dist'),
      setLookSens: this.ui.querySelector('#set-look-sens'),
      valLookSens: this.ui.querySelector('#val-look-sens'),
      setRotSens: this.ui.querySelector('#set-rot-sens'),
      valRotSens: this.ui.querySelector('#val-rot-sens'),
      setFov: this.ui.querySelector('#set-fov'),
      valFov: this.ui.querySelector('#val-fov'),
      setSfxVol: this.ui.querySelector('#set-sfx-vol'),
      valSfxVol: this.ui.querySelector('#val-sfx-vol'),
      btnCycleQuality: this.ui.querySelector('#btn-cycle-quality'),
      btnToggleFullscreen: this.ui.querySelector('#btn-toggle-fullscreen'),
      btnToggleShadows: this.ui.querySelector('#btn-toggle-shadows'),
      btnToggleFps: this.ui.querySelector('#btn-toggle-fps'),
      btnResetSettings: this.ui.querySelector('#btn-reset-settings'),
      btnResetSave: this.ui.querySelector('#btn-reset-save'),
      startOverlay: this.ui.querySelector('#start-overlay'),
      menuCornerSector: this.ui.querySelector('#menu-corner-sector'),
      menuLoadingBox: this.ui.querySelector('#menu-loading-box'),
      menuLoadLabel: this.ui.querySelector('#menu-load-label'),
      menuLoadPct: this.ui.querySelector('#menu-load-pct'),
      menuLoadFill: this.ui.querySelector('#menu-load-fill'),
      menuLoadTip: this.ui.querySelector('#menu-load-tip'),
      menuReadyBox: this.ui.querySelector('#menu-ready-box'),
      menuCareerStrip: this.ui.querySelector('#menu-career-strip'),
      btnPlay: this.ui.querySelector('#btn-play'),
      btnMenuSettings: this.ui.querySelector('#btn-menu-settings'),
      btnMenuFullscreen: this.ui.querySelector('#btn-menu-fullscreen'),
      tutorialCard: this.ui.querySelector('#tutorial-card'),
      tutorialBadge: this.ui.querySelector('#tutorial-badge'),
      tutorialDots: this.ui.querySelector('#tutorial-dots'),
      tutorialIcon: this.ui.querySelector('#tutorial-icon'),
      tutorialTitle: this.ui.querySelector('#tutorial-title'),
      tutorialDesc: this.ui.querySelector('#tutorial-desc'),
      btnSkipTutorial: this.ui.querySelector('#btn-skip-tutorial'),
      toastContainer: this.ui.querySelector('#toast-container'),
    };
  }

  bindEvents() {
    this.el.btnPlay.addEventListener('click', () => this.callbacks.onStartPlay());
    this.el.btnMenuSettings.addEventListener('click', () => this.callbacks.onOpenSettings());
    this.el.btnMenuFullscreen.addEventListener('click', () => {
      if (this.callbacks.onToggleFullscreen) this.callbacks.onToggleFullscreen();
    });
    this.el.btnSkipTutorial.addEventListener('click', () => {
      if (this.callbacks.onSkipTutorial) this.callbacks.onSkipTutorial();
    });

    this.el.btnToggleMasterAudio.addEventListener('click', () => {
      this.state.masterMuted = !this.state.masterMuted;
      this.state.save();
      this.callbacks.onToggleMasterMute(this.state.masterMuted);
      this.syncSettingsUI();
    });

    this.el.btnToggleMusic.addEventListener('click', () => {
      this.state.updateSetting('musicEnabled', !this.state.settings.musicEnabled);
    });

    this.el.setMusicVol.addEventListener('input', (e) => {
      this.state.updateSetting('musicVolume', parseFloat(e.target.value));
    });

    this.el.btnToggleAudio.addEventListener('click', () => {
      this.state.sfxMuted = !this.state.sfxMuted;
      this.state.save();
      this.callbacks.onToggleMute(this.state.sfxMuted);
      this.syncSettingsUI();
    });

    this.el.btnToggleInvertY.addEventListener('click', () => {
      this.state.updateSetting('invertY', !this.state.settings.invertY);
    });

    this.el.settingsTabs.querySelectorAll('.shop-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.switchSettingsTab(btn.dataset.stab);
      });
    });

    this.el.btnOpenShop.addEventListener('click', () => this.callbacks.onOpenShop());
    this.el.btnCloseShop.addEventListener('click', () => this.callbacks.onCloseShop());
    this.el.shopModal.addEventListener('click', (e) => {
      if (e.target === this.el.shopModal) this.callbacks.onCloseShop();
    });

    this.el.btnOpenOrders.addEventListener('click', () => this.callbacks.onOpenOrders());
    this.el.btnCloseOrders.addEventListener('click', () => this.callbacks.onCloseOrders());
    this.el.ordersModal.addEventListener('click', (e) => {
      if (e.target === this.el.ordersModal) this.callbacks.onCloseOrders();
    });
    this.el.btnRefreshOrders.addEventListener('click', () => this.callbacks.onRefreshOrders());

    this.el.btnOpenCustom.addEventListener('click', () => this.callbacks.onOpenCustom());
    this.el.btnCloseCustom.addEventListener('click', () => this.callbacks.onCloseCustom());
    this.el.customModal.addEventListener('click', (e) => {
      if (e.target === this.el.customModal) this.callbacks.onCloseCustom();
    });

    this.el.btnOpenSettings.addEventListener('click', () => this.callbacks.onOpenSettings());
    this.el.btnCloseSettings.addEventListener('click', () => this.callbacks.onCloseSettings());
    this.el.settingsModal.addEventListener('click', (e) => {
      if (e.target === this.el.settingsModal) this.callbacks.onCloseSettings();
    });

    // Secret 5-click trigger on the Settings ⚙️ gear icon -> opens Admin Panel!
    this.el.secretGear.addEventListener('click', (e) => {
      e.stopPropagation();
      const now = performance.now();
      if (now - this.lastGearClickTime > 2500) {
        this.gearClickCount = 0;
      }
      this.lastGearClickTime = now;
      this.gearClickCount += 1;

      this.el.secretGear.classList.remove('gear-pop');
      void this.el.secretGear.offsetWidth;
      this.el.secretGear.classList.add('gear-pop');

      if (this.gearClickCount >= 5) {
        this.gearClickCount = 0;
        this.callbacks.onOpenAdmin();
      }
    });

    this.el.btnCloseAdmin.addEventListener('click', () => this.callbacks.onCloseAdmin());
    this.el.adminModal.addEventListener('click', (e) => {
      if (e.target === this.el.adminModal) this.callbacks.onCloseAdmin();
    });

    this.el.btnPauseResume.addEventListener('click', () => this.callbacks.onClosePause());
    this.el.btnPauseShop.addEventListener('click', () => this.callbacks.onOpenShop());
    this.el.btnPauseSettings.addEventListener('click', () => this.callbacks.onOpenSettings());

    this.el.btnCloseRebirth.addEventListener('click', () => this.callbacks.onCloseRebirth());
    this.el.rebirthModal.addEventListener('click', (e) => {
      if (e.target === this.el.rebirthModal) this.callbacks.onCloseRebirth();
    });
    this.el.btnLaunchRebirth.addEventListener('click', () => this.callbacks.onTriggerRebirth(false));

    this.el.btnConfirmPrestige.addEventListener('click', () => this.callbacks.onClosePrestigeTree());

    // Smooth click-and-drag panning on the grand Prestige Constellation Tree canvas!
    let panDragging = false;
    let panStartX = 0;
    let panStartY = 0;
    let panScrollLeft = 0;
    let panScrollTop = 0;
    this._stopPrestigePan = () => {
      if (!panDragging) return;
      panDragging = false;
      this.el.prestigeTreeCanvas.classList.remove('dragging');
    };
    this.el.prestigeTreeCanvas.addEventListener('mousedown', (e) => {
      if (e.button !== 0 || e.target.closest('.pnode')) return;
      panDragging = true;
      panStartX = e.clientX;
      panStartY = e.clientY;
      panScrollLeft = this.el.prestigeTreeCanvas.scrollLeft;
      panScrollTop = this.el.prestigeTreeCanvas.scrollTop;
      this.el.prestigeTreeCanvas.classList.add('dragging');
    });
    window.addEventListener('mousemove', (e) => {
      if (!panDragging) return;
      if ((e.buttons & 1) === 0) {
        this._stopPrestigePan();
        return;
      }
      this.el.prestigeTreeCanvas.scrollLeft = panScrollLeft - (e.clientX - panStartX);
      this.el.prestigeTreeCanvas.scrollTop = panScrollTop - (e.clientY - panStartY);
    });
    window.addEventListener('mouseup', () => this._stopPrestigePan());
    window.addEventListener('blur', () => this._stopPrestigePan());

    this.el.btnExitPeel.addEventListener('click', () => this.callbacks.onExitPeeling());

    this.el.btnAutoRot.addEventListener('click', () => {
      this.state.autoRotateEnabled = !this.state.autoRotateEnabled;
      this.state.save();
      this.syncPeelingCounters();
    });

    // Settings sliders live bindings
    this.el.setPeelDist.addEventListener('input', (e) => {
      this.state.updateSetting('peelCamDistance', parseFloat(e.target.value));
    });
    this.el.setLookSens.addEventListener('input', (e) => {
      this.state.updateSetting('lookSensitivity', parseFloat(e.target.value));
    });
    this.el.setRotSens.addEventListener('input', (e) => {
      this.state.updateSetting('peelRotSensitivity', parseFloat(e.target.value));
    });
    this.el.setFov.addEventListener('input', (e) => {
      this.state.updateSetting('fov', parseInt(e.target.value, 10));
    });
    this.el.setSfxVol.addEventListener('input', (e) => {
      this.state.updateSetting('sfxVolume', parseFloat(e.target.value));
    });
    this.el.btnToggleFullscreen.addEventListener('click', () => {
      if (this.callbacks.onToggleFullscreen) this.callbacks.onToggleFullscreen();
    });
    document.addEventListener('fullscreenchange', () => this.syncFullscreenUI());
    document.addEventListener('webkitfullscreenchange', () => this.syncFullscreenUI());

    this.el.btnCycleQuality.addEventListener('click', () => {
      const order = ['auto', 'low', 'medium', 'high'];
      const curr = this.state.settings.graphicsQuality || 'auto';
      const next = order[(order.indexOf(curr) + 1) % order.length];
      this.state.updateSetting('graphicsQuality', next);
    });
    this.el.btnToggleShadows.addEventListener('click', () => {
      this.state.updateSetting('shadows', !this.state.settings.shadows);
    });
    this.el.btnToggleFps.addEventListener('click', () => {
      this.state.updateSetting('showFps', !this.state.settings.showFps);
    });
    this.el.btnCycleAutosave.addEventListener('click', () => {
      const order = [1, 2, 5];
      const curr = this.state.settings.autoSaveIntervalMin || 2;
      const next = order[(order.indexOf(curr) + 1) % order.length];
      this.state.updateSetting('autoSaveIntervalMin', next);
    });
    this.el.btnResetSettings.addEventListener('click', () => {
      this.state.sfxMuted = false;
      this.state.masterMuted = false;
      this.callbacks.onToggleMute(false);
      this.callbacks.onToggleMasterMute(false);
      for (const [k, v] of Object.entries(DEFAULT_SETTINGS)) {
        this.state.updateSetting(k, v);
      }
      this.syncSettingsUI();
      this.showToast('Impostazioni ripristinate!', 'mint');
    });
    this.el.btnResetSave.addEventListener('click', () => {
      if (window.confirm('Vuoi azzerare tutti i crediti, gli ordini e i potenziamenti?')) {
        this.callbacks.onCloseSettings();
        this.callbacks.onResetSave();
      }
    });
  }

  setBootProgress(percent, label, tipIndex = null) {
    const p = Math.max(0, Math.min(100, Math.round(percent)));
    if (this.el.menuLoadPct) this.el.menuLoadPct.textContent = `${p}%`;
    if (this.el.menuLoadFill) this.el.menuLoadFill.style.width = `${Math.max(4, p)}%`;
    if (this.el.menuLoadLabel && label) this.el.menuLoadLabel.textContent = label;
    if (this.el.menuLoadTip && tipIndex !== null) {
      this.el.menuLoadTip.textContent = LOADING_TIPS[tipIndex % LOADING_TIPS.length];
    }
  }

  setBootReady() {
    this.syncMainMenuStats();
    this.syncFullscreenUI();
    this.el.startOverlay.classList.remove('is-loading');
    this.el.startOverlay.classList.add('is-ready');
    this.el.menuLoadingBox.classList.add('hidden');
    this.el.menuReadyBox.classList.remove('hidden');
  }

  syncMainMenuStats() {
    const sec = this.state.getCurrentSector();
    if (this.el.menuCornerSector) {
      this.el.menuCornerSector.textContent = `🌌 SETTORE ${sec.displayRoman} — ${sec.name.toUpperCase()}`;
    }
    const returning =
      this.state.totalPeeled > 0 ||
      this.state.lifetimeCredits > 0 ||
      this.state.ordersCompleted > 0 ||
      this.state.rebirthCount > 0;
    if (this.el.btnPlay) {
      this.el.btnPlay.textContent = returning ? '▶ CONTINUA PARTITA' : '▶ INIZIA A PELARE';
    }
    if (this.el.menuCareerStrip) {
      if (returning) {
        const unlocked = TROPHIES.filter((t) => this.state.isTrophyUnlocked(t.id)).length;
        this.el.menuCareerStrip.innerHTML = `
          <div class="mstat"><strong>₡ ${formatCredits(this.state.credits)}</strong><span>Crediti</span></div>
          <div class="mstat"><strong>${this.state.totalPeeled}</strong><span>Pelate</span></div>
          <div class="mstat"><strong>${this.state.ordersCompleted}</strong><span>Ordini</span></div>
          <div class="mstat"><strong>${unlocked} / ${TROPHIES.length}</strong><span>Trofei</span></div>
        `;
      } else {
        this.el.menuCareerStrip.innerHTML = `
          <div class="mstat-welcome">✨ Nuova Avventura Orbitale • <strong>Settore I — Orbita del Buco Nero</strong></div>
        `;
      }
    }
  }

  hideStartOverlay() {
    this.el.startOverlay.classList.add('fade-out');
    setTimeout(() => {
      this.el.startOverlay.classList.add('hidden');
    }, 420);
  }

  setPeelingMode(active) {
    this.peelingMode = active;
    this.el.peelingHud.classList.toggle('hidden', !active);
    this.el.carryPill.classList.toggle('hidden', active || this.cinematicActive);
    this.el.eventBanner.classList.toggle('in-peeling', active);
    this.setTrophyTooltip(null);
    this.setCrankProgress(false);
    this.el.crosshairWrap.classList.toggle('hidden', active || this.cinematicActive || this.hasBlockingModal());
    this.syncTutorialVisibility();
    if (active) this.syncPeelingCounters();
  }

  setTutorialStep(stepIndex) {
    if (stepIndex === null || stepIndex === undefined || stepIndex < 0 || stepIndex >= TUTORIAL_STEPS.length) {
      this.tutorialStep = null;
      this.el.tutorialCard.classList.add('hidden');
      return;
    }
    const changed = this.tutorialStep !== stepIndex;
    this.tutorialStep = stepIndex;
    const step = TUTORIAL_STEPS[stepIndex];

    this.el.tutorialBadge.textContent = `✨ MINI TUTORIAL • ${stepIndex + 1}/${TUTORIAL_STEPS.length}`;
    this.el.tutorialIcon.textContent = step.icon;
    this.el.tutorialTitle.textContent = step.title;
    this.el.tutorialDesc.innerHTML = step.text;
    this.el.tutorialDots.innerHTML = TUTORIAL_STEPS.map(
      (_, idx) =>
        `<span class="tdot ${idx < stepIndex ? 'done' : idx === stepIndex ? 'active' : ''}"></span>`
    ).join('');

    this.syncTutorialVisibility();

    if (changed) {
      this.el.tutorialCard.classList.remove('step-pop');
      void this.el.tutorialCard.offsetWidth;
      this.el.tutorialCard.classList.add('step-pop');
    }
  }

  syncTutorialVisibility() {
    if (!this.el?.tutorialCard) return;
    const show = this.tutorialStep !== null && !this.cinematicActive;
    this.el.tutorialCard.classList.toggle('hidden', !show);
    this.el.tutorialCard.classList.toggle('in-peeling', !!this.peelingMode);
  }

  updatePeelProgress(percent, varietyInfo = null, isEmpty = false) {
    const p = Math.min(100, Math.max(0, percent));
    const vId = varietyInfo?.id || 'normal';
    this.el.peelPctText.textContent = `${Math.floor(p)}%`;
    this.el.peelFill.style.width = `${p}%`;
    this.el.peelFill.className = `peel-fill variety-${vId}`;
    this.el.peelTitle.textContent =
      varietyInfo && vId !== 'normal'
        ? `${varietyInfo.icon} ${varietyInfo.name}`
        : '🥔 Pelatura';
    this.el.peelEmptyBanner.classList.toggle('hidden', !isEmpty);
    this.syncPeelingCounters();
  }

  // Trophy-ONLY tooltip when aiming at a 3D trophy on the shelf (null hides it immediately!)
  setTrophyTooltip(info) {
    if (!info || this.peelingMode || this.cinematicActive || this.hasBlockingModal()) {
      if (this._lastTrophyKey !== null) {
        this._lastTrophyKey = null;
        this.el.trophyTooltip.classList.add('hidden');
      }
      return;
    }
    const key = `${info.unlocked ? '1' : '0'}|${info.name}|${info.detail}`;
    if (this._lastTrophyKey === key) return;
    this._lastTrophyKey = key;
    this.el.trophyTipTitle.textContent = info.unlocked ? `🏆 ${info.name} ✓` : `🔒 ${info.name}`;
    this.el.trophyTipDesc.textContent = info.detail;
    this.el.trophyTooltip.classList.toggle('unlocked', info.unlocked);
    this.el.trophyTooltip.classList.remove('hidden');
  }

  updateSpaceEvent(activeEvent) {
    if (!activeEvent) {
      if (this._lastEventKey !== null) {
        this._lastEventKey = null;
        this.el.eventBanner.classList.add('hidden');
      }
      return;
    }
    const sec = Math.ceil(activeEvent.remaining);
    const key = `${activeEvent.id}|${sec}`;
    if (this._lastEventKey === key) return;
    this._lastEventKey = key;
    this.el.eventIcon.textContent = activeEvent.icon;
    this.el.eventName.textContent = activeEvent.name;
    this.el.eventBonus.textContent = activeEvent.bonusText;
    this.el.eventTimer.textContent = `${sec}s`;
    this.el.eventBanner.classList.remove('hidden');
  }

  syncPeelingCounters() {
    this.el.peelWaterCount.textContent = `${this.state.waterTub.length} / ${this.state.getWaterCapacity()}`;
    this.el.peelBinCount.textContent = `${this.state.peeledBin.length} / ${this.state.getPeeledBinCapacity()}`;

    const hasAuto = this.state.getUpgradeLevel('autoRotate') > 0;
    this.el.btnAutoRot.classList.toggle('hidden', !hasAuto);
    this.el.btnAutoRot.textContent = `🔄 Auto-Rotazione: ${this.state.autoRotateEnabled ? 'ON' : 'OFF'}`;
    this.el.btnAutoRot.classList.toggle('off', !this.state.autoRotateEnabled);
  }

  // Only highlights the clean crosshair dot (zero text popups, memoized!)
  setCrosshairHighlight(activeHover) {
    const val = !!activeHover;
    if (this._lastCrosshair === val) return;
    this._lastCrosshair = val;
    this.el.crosshairDot.classList.toggle('active', val);
  }

  setCrankProgress(visible, progress = 0) {
    const pct = visible ? Math.min(100, Math.round(progress * 100)) : -1;
    if (this._lastCrankPct === pct) return;
    this._lastCrankPct = pct;
    this.el.crankBarWrap.classList.toggle('hidden', !visible);
    if (visible) {
      this.el.crankPct.textContent = `${pct}%`;
      this.el.crankFill.style.width = `${pct}%`;
    }
  }

  closeAllModals(except = null) {
    if (except !== null) {
      this.setCrankProgress(false);
      this.setTrophyTooltip(null);
    }
    if (except !== 'shop' && this.shopOpen) {
      this.shopOpen = false;
      this.el.shopModal.classList.add('hidden');
    }
    if (except !== 'settings' && this.settingsOpen) {
      this.settingsOpen = false;
      this.el.settingsModal.classList.add('hidden');
    }
    if (except !== 'admin' && this.adminOpen) {
      this.adminOpen = false;
      this.el.adminModal.classList.add('hidden');
    }
    if (except !== 'pause' && this.pauseOpen) {
      this.pauseOpen = false;
      this.el.pauseModal.classList.add('hidden');
    }
    if (except !== 'rebirth' && this.rebirthOpen) {
      this.rebirthOpen = false;
      this.el.rebirthModal.classList.add('hidden');
    }
    if (except !== 'orders' && this.ordersOpen) {
      this.ordersOpen = false;
      this.el.ordersModal.classList.add('hidden');
    }
    if (except !== 'custom' && this.customOpen) {
      this.customOpen = false;
      this.el.customModal.classList.add('hidden');
    }
  }

  openShop() {
    this.closeAllModals('shop');
    this.shopOpen = true;
    this.el.shopModal.classList.remove('hidden');
    this.el.crosshairWrap.classList.add('hidden');
    this.renderShop();
  }

  closeShop() {
    this.shopOpen = false;
    this.el.shopModal.classList.add('hidden');
    this.restoreCrosshairIfFree();
  }

  openSettings() {
    this.closeAllModals('settings');
    this.settingsOpen = true;
    this.gearClickCount = 0;
    this.el.settingsModal.classList.remove('hidden');
    this.el.crosshairWrap.classList.add('hidden');
    this.switchSettingsTab(this.activeSettingsTab);
    this.syncSettingsUI();
    this.syncSaveStats();
  }

  closeSettings() {
    this.settingsOpen = false;
    this.el.settingsModal.classList.add('hidden');
    this.restoreCrosshairIfFree();
  }

  openAdmin() {
    this.closeAllModals('admin');
    this.adminOpen = true;
    this.el.adminModal.classList.remove('hidden');
    this.el.crosshairWrap.classList.add('hidden');
    this.renderAdmin();
  }

  closeAdmin() {
    this.adminOpen = false;
    this.el.adminModal.classList.add('hidden');
    this.restoreCrosshairIfFree();
  }

  openPause() {
    this.closeAllModals('pause');
    this.pauseOpen = true;
    this.syncPauseStats();
    this.el.pauseModal.classList.remove('hidden');
    this.el.crosshairWrap.classList.add('hidden');
  }

  closePause() {
    this.pauseOpen = false;
    this.el.pauseModal.classList.add('hidden');
    this.restoreCrosshairIfFree();
  }

  openOrders() {
    this.closeAllModals('orders');
    this.ordersOpen = true;
    this.renderOrdersBoard();
    this.el.ordersModal.classList.remove('hidden');
    this.el.crosshairWrap.classList.add('hidden');
  }

  closeOrders() {
    this.ordersOpen = false;
    this.el.ordersModal.classList.add('hidden');
    this.restoreCrosshairIfFree();
  }

  openCustom() {
    this.closeAllModals('custom');
    this.customOpen = true;
    this.renderCustomization();
    this.el.customModal.classList.remove('hidden');
    this.el.crosshairWrap.classList.add('hidden');
  }

  closeCustom() {
    this.customOpen = false;
    this.el.customModal.classList.add('hidden');
    this.restoreCrosshairIfFree();
  }

  openRebirth() {
    this.closeAllModals('rebirth');
    this.rebirthOpen = true;
    this.renderRebirthModal();
    this.el.rebirthModal.classList.remove('hidden');
    this.el.crosshairWrap.classList.add('hidden');
  }

  closeRebirth() {
    this.rebirthOpen = false;
    this.el.rebirthModal.classList.add('hidden');
    this.restoreCrosshairIfFree();
  }

  openPrestigeTree() {
    this.closeAllModals('prestige');
    this.prestigeOpen = true;
    this.renderPrestigeTree();
    this.el.prestigeModal.classList.remove('hidden');
    this.el.crosshairWrap.classList.add('hidden');
    // Center the grand star-map horizontally on open
    requestAnimationFrame(() => {
      const c = this.el.prestigeTreeCanvas;
      if (c) {
        c.scrollLeft = Math.max(0, (c.scrollWidth - c.clientWidth) / 2);
        c.scrollTop = 0;
      }
    });
  }

  closePrestigeTree() {
    this.prestigeOpen = false;
    if (this._stopPrestigePan) this._stopPrestigePan();
    this.el.prestigeModal.classList.add('hidden');
    this.restoreCrosshairIfFree();
  }

  restoreCrosshairIfFree() {
    if (
      !this.peelingMode &&
      !this.shopOpen &&
      !this.settingsOpen &&
      !this.adminOpen &&
      !this.pauseOpen &&
      !this.rebirthOpen &&
      !this.prestigeOpen &&
      !this.ordersOpen &&
      !this.customOpen &&
      !this.cinematicActive
    ) {
      this.el.crosshairWrap.classList.remove('hidden');
    }
  }

  hasBlockingModal() {
    return (
      this.shopOpen ||
      this.settingsOpen ||
      this.adminOpen ||
      this.pauseOpen ||
      this.rebirthOpen ||
      this.prestigeOpen ||
      this.ordersOpen ||
      this.customOpen ||
      this.cinematicActive
    );
  }

  renderOrdersBoard() {
    const hasActive = this.state.hasActiveOrder();
    const isWaiting = this.state.isBoardWaiting();
    const cost = this.state.getOrderRefreshCost();
    const canPay = this.state.canPayRefreshOrders();

    // Hide "Nuovi Clienti" when a mission is already active or cargo is arriving
    this.el.btnRefreshOrders.classList.toggle('hidden', hasActive || isWaiting);
    this.el.btnRefreshOrders.textContent =
      cost <= 0 ? '🔄 Nuovi Clienti • GRATIS' : `🔄 Nuovi Clienti • ₡ ${formatCredits(cost)}`;
    this.el.btnRefreshOrders.disabled = !canPay;
    this.el.btnRefreshOrders.classList.toggle('locked', !canPay);

    const board = this.state.orderBoard || [];
    const cooldowns = this.state.orderCooldowns || [0, 0, 0];

    if (isWaiting) {
      this.el.ordersSubtitle.textContent =
        'Missione completata! Il carico spaziale sta portando tutte e 3 le nuove missioni...';
      this.el.ordersGrid.classList.remove('single-mission');
      this.el.ordersGrid.innerHTML = [0, 1, 2]
        .map((idx) => {
          const tierId = idx === 0 ? 'quick' : idx === 1 ? 'special' : 'vip';
          const tier = ORDER_TIERS[tierId];
          const waitSec = Math.max(0, Math.ceil(cooldowns[idx] || 0));
          const waitPct = Math.max(0, Math.min(100, (1 - (cooldowns[idx] || 0) / 6.0) * 100));
          return `
            <div class="contract-card ${tier.badgeClass} is-waiting">
              <div class="contract-top">
                <span class="contract-tier ${tier.badgeClass}">${tier.label}</span>
              </div>
              <div class="contract-avatar waiting-rocket">🚀</div>
              <h3 class="contract-client">Carico Spaziale in Arrivo</h3>
              <p class="contract-flavor">Una nuova missione sta attraccando al magazzino...</p>
              <div class="contract-req-box">
                <div class="contract-req-row">
                  <span>Arrivo previsto</span>
                  <strong>${waitSec}s</strong>
                </div>
                <div class="progress-track">
                  <div class="progress-fill" style="width: ${waitPct}%"></div>
                </div>
              </div>
              <button class="buy-btn contract-select-btn locked" disabled>
                ⏳ In arrivo tra ${waitSec}s...
              </button>
            </div>
          `;
        })
        .join('');
      return;
    }

    if (hasActive) {
      // ONLY show the 1 selected mission — the other 2 disappeared until completion!
      const idx = this.state.activeOrderSlot;
      const ord = board[idx];
      const tier = ORDER_TIERS[ord.tier] || ORDER_TIERS.quick;
      const pct = Math.min(100, (ord.delivered / Math.max(1, ord.required)) * 100);
      const reqLabel = this.state.getOrderRequirementLabel(ord);

      this.el.ordersSubtitle.textContent =
        'Missione in corso! Completa questo contratto per far riapparire tutte e 3 le missioni.';
      this.el.ordersGrid.classList.add('single-mission');
      this.el.ordersGrid.innerHTML = `
        <div class="contract-card ${tier.badgeClass} is-active">
          <div class="contract-top">
            <span class="contract-tier ${tier.badgeClass}">${tier.label}</span>
            <span class="contract-active-pill">IN CORSO</span>
          </div>
          <div class="contract-avatar">${ord.icon}</div>
          <h3 class="contract-client">${ord.client}</h3>
          <p class="contract-flavor">“${ord.flavor}”</p>
          <div class="contract-req-box">
            <div class="contract-req-row">
              <span>Richiesta</span>
              <strong>${reqLabel}</strong>
            </div>
            <div class="contract-req-row">
              <span>Progresso</span>
              <strong>${ord.delivered} / ${ord.required}</strong>
            </div>
            <div class="progress-track">
              <div class="progress-fill" style="width: ${pct}%"></div>
            </div>
          </div>
          <div class="contract-reward">
            <span>Bonus Completamento</span>
            <strong>+₡ ${formatCredits(ord.bonusReward)}</strong>
          </div>
          <button class="buy-btn contract-select-btn maxed" disabled>
            ✓ Missione Attiva (Completa per sbloccare nuove missioni)
          </button>
        </div>
      `;
      return;
    }

    // All 3 missions visible so the player can choose 1 (the other 2 will disappear!)
    this.el.ordersSubtitle.textContent =
      'Scegli una missione da accettare: le altre 2 scompariranno finché non la completi!';
    this.el.ordersGrid.classList.remove('single-mission');
    this.el.ordersGrid.innerHTML = board
      .map((ord, idx) => {
        const tier = ORDER_TIERS[ord.tier] || ORDER_TIERS.quick;
        const pct = Math.min(100, (ord.delivered / Math.max(1, ord.required)) * 100);
        const reqLabel = this.state.getOrderRequirementLabel(ord);

        return `
          <div class="contract-card ${tier.badgeClass}">
            <div class="contract-top">
              <span class="contract-tier ${tier.badgeClass}">${tier.label}</span>
            </div>
            <div class="contract-avatar">${ord.icon}</div>
            <h3 class="contract-client">${ord.client}</h3>
            <p class="contract-flavor">“${ord.flavor}”</p>
            <div class="contract-req-box">
              <div class="contract-req-row">
                <span>Richiesta</span>
                <strong>${reqLabel}</strong>
              </div>
              <div class="contract-req-row">
                <span>Progresso</span>
                <strong>${ord.delivered} / ${ord.required}</strong>
              </div>
              <div class="progress-track">
                <div class="progress-fill" style="width: ${pct}%"></div>
              </div>
            </div>
            <div class="contract-reward">
              <span>Bonus Completamento</span>
              <strong>+₡ ${formatCredits(ord.bonusReward)}</strong>
            </div>
            <button class="buy-btn contract-select-btn affordable" data-slot="${idx}">
              Accetta Missione
            </button>
          </div>
        `;
      })
      .join('');

    this.el.ordersGrid.querySelectorAll('.contract-select-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.dataset.slot, 10);
        this.callbacks.onSelectOrderSlot(idx);
        this.callbacks.onCloseOrders();
      });
    });
  }

  renderCustomization() {
    const prevScroll = this.el.customGrid?.scrollTop || 0;
    this.el.customCreditsVal.textContent = formatCredits(this.state.credits);
    const tabs = [
      { id: 'themes', label: '🏠 Magazzino' },
      { id: 'watches', label: '⌚ Orologio' },
      { id: 'sleeves', label: '👕 Maniche' },
      { id: 'decor', label: '🪴 Decorazioni 3D' },
    ];
    this.el.customTabs.innerHTML = tabs
      .map(
        (t) =>
          `<button class="shop-tab ${t.id === this.activeCustomTab ? 'active' : ''}" data-ctab="${t.id}">${t.label}</button>`
      )
      .join('');
    this.el.customTabs.querySelectorAll('.shop-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.activeCustomTab = btn.dataset.ctab;
        this.el.customGrid.scrollTop = 0;
        this.renderCustomization();
      });
    });

    const cat = this.activeCustomTab;
    const list = CUSTOMIZATION_CATALOG[cat] || [];
    this.el.customGrid.innerHTML = list
      .map((item) => {
        const unlocked = this.state.isCosmeticUnlocked(cat, item.id);
        const equipped = this.state.isCosmeticEquipped(cat, item.id);
        const canAfford = this.state.admin.freeShop || this.state.credits >= item.cost;
        const swatches = Array.isArray(item.swatch)
          ? `<div class="cosmetic-swatches">${item.swatch.map((col) => `<span class="swatch-dot" style="background:${col}"></span>`).join('')}</div>`
          : '';

        let btnText = '';
        let btnCls = '';
        let disabled = false;
        if (cat === 'decor') {
          if (!unlocked) {
            btnText = this.state.admin.freeShop ? 'Sblocca GRATIS' : `Sblocca • ₡ ${formatCredits(item.cost)}`;
            btnCls = canAfford ? 'affordable' : 'locked';
            disabled = !canAfford;
          } else {
            btnText = equipped ? '✓ Visibile (Nascondi)' : 'Mostra nel Magazzino';
            btnCls = equipped ? 'maxed' : 'affordable';
          }
        } else {
          if (!unlocked) {
            btnText = this.state.admin.freeShop ? 'Sblocca GRATIS' : `Sblocca • ₡ ${formatCredits(item.cost)}`;
            btnCls = canAfford ? 'affordable' : 'locked';
            disabled = !canAfford;
          } else if (equipped) {
            btnText = '✓ In Uso';
            btnCls = 'maxed';
            disabled = true;
          } else {
            btnText = 'Applica Stile';
            btnCls = 'affordable';
          }
        }

        return `
          <div class="cosmetic-card ${equipped ? 'equipped' : ''}">
            <div class="cosmetic-head">
              <div class="cosmetic-icon">${item.icon}</div>
              <div>
                <div class="cosmetic-name">${item.name}</div>
                ${swatches}
              </div>
            </div>
            <p class="cosmetic-desc">${item.desc}</p>
            <button class="buy-btn ${btnCls}" data-cat="${cat}" data-cid="${item.id}" ${disabled ? 'disabled' : ''}>
              ${btnText}
            </button>
          </div>
        `;
      })
      .join('');

    this.el.customGrid.querySelectorAll('.buy-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.callbacks.onCosmeticAction(btn.dataset.cat, btn.dataset.cid);
        this.renderCustomization();
      });
    });
    this.el.customGrid.scrollTop = prevScroll;
  }

  // Cinematic Letterbox & Sector Reveal Helpers
  setCinematicMode(active) {
    this.cinematicActive = !!active;
    this.el.letterboxTop.classList.toggle('active', this.cinematicActive);
    this.el.letterboxBottom.classList.toggle('active', this.cinematicActive);
    this.el.hudTop.classList.toggle('hidden', this.cinematicActive);
    this.el.carryPill.classList.toggle('hidden', this.cinematicActive || this.peelingMode);
    this.el.crosshairWrap.classList.toggle('hidden', this.cinematicActive || this.peelingMode || this.hasBlockingModal());
    this.setCrankProgress(false);
    if (this.cinematicActive) {
      this._lastEventKey = null;
      this.el.eventBanner.classList.add('hidden');
      this.setTrophyTooltip(null);
    }
    this.syncTutorialVisibility();
  }

  setWarpFlash(opacity = 0) {
    this.el.warpFlash.style.opacity = `${Math.max(0, Math.min(1, opacity))}`;
  }

  setWarpVignette(opacity = 0) {
    this.el.warpVignette.style.opacity = `${Math.max(0, Math.min(1, opacity))}`;
  }

  setCinematicTelemetry(text = '') {
    this.el.cineTelemetry.textContent = text;
  }

  showCinematicTitle(kicker, name, subtitle, accent = '#f7c966') {
    this.el.cineKicker.textContent = kicker;
    this.el.cineName.textContent = name;
    this.el.cineName.style.color = accent;
    this.el.cineSub.textContent = subtitle;
    this.el.cinematicTitle.classList.remove('hidden');
    requestAnimationFrame(() => this.el.cinematicTitle.classList.add('show'));
  }

  hideCinematicTitle() {
    this.el.cinematicTitle.classList.remove('show');
    this.el.cinematicTitle.classList.add('hidden');
  }

  renderRebirthModal() {
    const curr = this.state.getCurrentSector();
    const next = this.state.getNextSector();
    const req = this.state.getRebirthRequirement();
    const runCreds = this.state.runCredits || 0;
    const pct = Math.min(100, (runCreds / Math.max(1, req)) * 100);
    const ready = this.state.canRebirth();
    const earned = this.state.getPendingPrestigePoints();

    this.el.rebCurrName.textContent = `Settore ${curr.displayRoman} — ${curr.name}`;
    this.el.rebCurrMult.textContent = `Bonus Settore x${curr.creditBonus.toFixed(2)}`;
    this.el.rebNextName.textContent = `Settore ${next.displayRoman} — ${next.name}`;
    this.el.rebNextName.style.color = next.accent;
    this.el.rebNextMult.textContent = `Bonus Settore x${next.creditBonus.toFixed(2)}`;
    this.el.rebNextSub.textContent = next.subtitle;

    this.el.rebProgText.textContent = `₡ ${formatCredits(runCreds)} / ₡ ${formatCredits(req)}`;
    this.el.rebProgFill.style.width = `${pct}%`;
    const minEarn = Math.round(6 * (this.state.getPrestigeValue('prestigeOverflow') || 1.0));
    this.el.rebPointsEarn.textContent = ready
      ? `+${earned} ✦ Punti Prestigio`
      : `Raggiungi ₡ ${formatCredits(req)} per sbloccare (+${minEarn} ✦ min.)`;

    this.el.btnLaunchRebirth.disabled = !ready;
    this.el.btnLaunchRebirth.classList.toggle('disabled', !ready);
    this.el.btnLaunchRebirth.textContent = ready
      ? `🌀 AVVIA SALTO IPERSPAZIALE (+${earned} ✦)`
      : `🔒 Nucleo Warp in Carica (${Math.floor(pct)}%)`;
  }

  renderPrestigeTree() {
    this.el.prestigePointsVal.textContent = `${this.state.prestigePoints}`;
    const prevLeft = this.el.prestigeTreeCanvas?.scrollLeft || 0;
    const prevTop = this.el.prestigeTreeCanvas?.scrollTop || 0;

    // 1. Draw glowing SVG constellation lines between parent -> child nodes on grand 1120x860 board
    const nodes = Object.values(PRESTIGE_TREE);
    const lines = [];
    for (const n of nodes) {
      if (!n.parent || !PRESTIGE_TREE[n.parent]) continue;
      const p = PRESTIGE_TREE[n.parent];
      const pLvl = this.state.getPrestigeLevel(p.id);
      const nLvl = this.state.getPrestigeLevel(n.id);
      const cls = nLvl > 0 ? 'pline active' : pLvl > 0 ? 'pline reachable' : 'pline locked';
      lines.push(
        `<line class="${cls}" x1="${p.x * 11.2}" y1="${p.y * 8.6}" x2="${n.x * 11.2}" y2="${n.y * 8.6}" />`
      );
    }
    this.el.prestigeSvg.innerHTML = lines.join('');

    // 2. Render interactive positioned skill nodes with crisp labels underneath
    this.el.prestigeNodesLayer.innerHTML = nodes
      .map((n) => {
        const lvl = this.state.getPrestigeLevel(n.id);
        const unlocked = this.state.isPrestigeNodeUnlocked(n.id);
        const canBuy = this.state.canBuyPrestigeNode(n.id);
        const isMax = lvl >= n.maxLevel;
        const cost = this.state.getNextPrestigeCost(n.id);
        const selected = this.selectedPrestigeId === n.id;

        const stateCls = isMax
          ? 'maxed'
          : lvl > 0
            ? 'owned'
            : canBuy
              ? 'affordable'
              : unlocked
                ? 'unlocked'
                : 'locked';

        return `
          <button
            class="pnode branch-${n.branch} ${stateCls} ${selected ? 'selected' : ''}"
            style="left: ${n.x}%; top: ${n.y}%;"
            data-pnode="${n.id}"
            title="${n.name}"
          >
            <span class="pnode-icon">${unlocked || lvl > 0 ? n.icon : '🔒'}</span>
            <span class="pnode-rank">${lvl}/${n.maxLevel}</span>
            ${!isMax && unlocked ? `<span class="pnode-cost">${cost}✦</span>` : ''}
            <span class="pnode-name">${n.name}</span>
          </button>
        `;
      })
      .join('');

    if (this.el.prestigeTreeCanvas) {
      this.el.prestigeTreeCanvas.scrollLeft = prevLeft;
      this.el.prestigeTreeCanvas.scrollTop = prevTop;
    }

    this.el.prestigeNodesLayer.querySelectorAll('.pnode').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.pnode;
        if (this.selectedPrestigeId === id && this.state.canBuyPrestigeNode(id)) {
          this.callbacks.onBuyPrestigeNode(id);
          this.renderPrestigeTree();
        } else {
          this.selectedPrestigeId = id;
          this.renderPrestigeTree();
        }
      });
    });

    // 3. Render Right-Side Inspector Panel for selected node
    const sel = PRESTIGE_TREE[this.selectedPrestigeId] || PRESTIGE_TREE.cosmicAwakening;
    const lvl = this.state.getPrestigeLevel(sel.id);
    const unlocked = this.state.isPrestigeNodeUnlocked(sel.id);
    const canBuy = this.state.canBuyPrestigeNode(sel.id);
    const isMax = lvl >= sel.maxLevel;
    const cost = this.state.getNextPrestigeCost(sel.id);
    const currVal = sel.formatValue(sel.values[lvl], lvl);
    const nextVal = !isMax ? sel.formatValue(sel.values[lvl + 1], lvl + 1) : 'MASSIMO';
    const branchNames = {
      core: '✦ Nucleo Cosmico',
      blade: '🔪 Via della Lama',
      cosmos: '🌠 Via del Cosmo',
      empire: '👑 Via dell’Impero',
    };
    const parentName = sel.parent && PRESTIGE_TREE[sel.parent] ? PRESTIGE_TREE[sel.parent].name : '';

    this.el.prestigeInspector.innerHTML = `
      <div class="pinsp-branch branch-${sel.branch}">${branchNames[sel.branch] || 'Prestigio'}</div>
      <div class="pinsp-head">
        <div class="pinsp-icon">${sel.icon}</div>
        <div>
          <h3>${sel.name}</h3>
          <div class="pinsp-lvl">Livello ${lvl} / ${sel.maxLevel}</div>
        </div>
      </div>
      <p class="pinsp-desc">${sel.desc}</p>
      <div class="pinsp-stats">
        <div><span>Attuale</span><strong>${currVal}</strong></div>
        ${!isMax ? `<div><span>Prossimo</span><strong class="next-val">${nextVal}</strong></div>` : ''}
      </div>
      ${
        !unlocked
          ? `<div class="pinsp-req">🔒 Richiede <strong>${parentName}</strong> (Lv. 1)</div>`
          : ''
      }
      <button
        class="buy-btn pinsp-buy ${isMax ? 'maxed' : canBuy ? 'affordable' : 'locked'}"
        id="btn-buy-selected-prestige"
        ${!canBuy || isMax ? 'disabled' : ''}
      >
        ${
          isMax
            ? '✓ NODO AL MASSIMO'
            : !unlocked
              ? '🔒 Bloccato'
              : `✦ Sblocca / Potenzia (${cost} ✦)`
        }
      </button>
      <p class="pinsp-hint">Suggerimento: clicca un nodo per ispezionarlo, cliccalo di nuovo per potenziarlo subito.</p>
    `;

    const buyBtn = this.el.prestigeInspector.querySelector('#btn-buy-selected-prestige');
    if (buyBtn) {
      buyBtn.addEventListener('click', () => {
        this.callbacks.onBuyPrestigeNode(sel.id);
        this.renderPrestigeTree();
      });
    }

    const anyBuyable = nodes.some((n) => this.state.canBuyPrestigeNode(n.id));
    this.el.prestigeFooterNote.textContent = anyBuyable
      ? `⚡ Hai ancora ${this.state.prestigePoints} ✦ spendibili ora! Una volta entrato nel settore, l'albero si richiude fino al prossimo Rebirth.`
      : `✨ Tutto pronto! I punti rimasti (${this.state.prestigePoints} ✦) restano salvati per il prossimo Rebirth.`;
  }

  syncPauseStats() {
    this.el.pauseStatPeeled.textContent = `${this.state.totalPeeled}`;
    this.el.pauseStatOrders.textContent = `${this.state.ordersCompleted}`;
    const unlocked = TROPHIES.filter((t) => this.state.isTrophyUnlocked(t.id)).length;
    this.el.pauseStatTrophies.textContent = `${unlocked} / ${TROPHIES.length}`;
  }

  renderAdmin(forceRebuild = false) {
    const existingInput = this.el.adminBody?.querySelector('#adm-custom-credits');
    if (existingInput) {
      this._admCustomCreditsVal = existingInput.value;
      if (!forceRebuild && document.activeElement === existingInput) {
        const liveHead = this.el.adminBody.querySelector('#adm-credits-live');
        if (liveHead) liveHead.textContent = formatCredits(this.state.credits);
        return;
      }
    }
    const prevScroll = this.el.adminBody?.scrollTop || 0;
    const savedCustomVal = this._admCustomCreditsVal ?? '5000';

    const tabs = [
      { id: 'economy', label: '💰 Economia' },
      { id: 'potatoes', label: '🥔 Patate & Stazioni' },
      { id: 'upgrades', label: '🛠️ Potenziamenti & Trofei' },
      { id: 'world', label: '🌌 Spazio & Ordini' },
      { id: 'rebirth', label: '🌀 Rebirth & Prestigio' },
      { id: 'godmode', label: '⚡ God Mode' },
    ];

    this.el.adminTabs.innerHTML = tabs
      .map(
        (t) =>
          `<button class="admin-tab ${t.id === this.activeAdminTab ? 'active' : ''}" data-atab="${t.id}">${t.label}</button>`
      )
      .join('');

    this.el.adminTabs.querySelectorAll('.admin-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.activeAdminTab = btn.dataset.atab;
        this.el.adminBody.scrollTop = 0;
        this.renderAdmin(true);
      });
    });

    const a = this.state.admin;
    let html = '';

    if (this.activeAdminTab === 'economy') {
      html = `
        <div class="admin-section">
          <h3>Crediti Rapidi (Attuali: ₡ <span id="adm-credits-live">${formatCredits(this.state.credits)}</span>)</h3>
          <div class="admin-btn-row">
            <button class="adm-btn gold" data-act="add_credits" data-val="100">+₡ 100</button>
            <button class="adm-btn gold" data-act="add_credits" data-val="1000">+₡ 1.000</button>
            <button class="adm-btn gold" data-act="add_credits" data-val="10000">+₡ 10.000</button>
            <button class="adm-btn gold" data-act="add_credits" data-val="100000">+₡ 100.000</button>
            <button class="adm-btn gold" data-act="add_credits" data-val="10000000">+₡ 10M</button>
            <button class="adm-btn danger" data-act="set_credits" data-val="0">Azzera ₡</button>
          </div>
        </div>
        <div class="admin-section">
          <h3>Importo Personalizzato</h3>
          <div class="admin-input-row">
            <input type="number" id="adm-custom-credits" class="adm-input" value="${this.escapeHtml(savedCustomVal)}" min="0" />
            <button class="adm-btn mint" id="adm-btn-add-custom">Aggiungi</button>
            <button class="adm-btn" id="adm-btn-set-custom">Imposta Esatto</button>
          </div>
        </div>
        <div class="admin-section">
          <h3>Moltiplicatore Guadagni Admin (Attuale: x${a.creditMult})</h3>
          <div class="admin-btn-row">
            ${[1, 5, 25, 100, 1000]
              .map(
                (m) =>
                  `<button class="adm-btn ${a.creditMult === m ? 'active-on' : ''}" data-act="set_mult" data-val="${m}">x${m}</button>`
              )
              .join('')}
          </div>
        </div>
        <div class="admin-section">
          <h3>Negozio Gratuito (Compra e sblocca qualsiasi upgrade a ₡ 0)</h3>
          <div class="admin-btn-row">
            <button class="adm-btn ${a.freeShop ? 'active-on' : ''}" data-act="toggle_admin" data-val="freeShop">
              Free Shop: ${a.freeShop ? 'ATTIVO ✓' : 'Disattivo'}
            </button>
          </div>
        </div>
      `;
    } else if (this.activeAdminTab === 'potatoes') {
      html = `
        <div class="admin-section">
          <h3>💧 Aggiungi Patate nella Vasca d'Acqua (${this.state.waterTub.length}/${this.state.getWaterCapacity()})</h3>
          <div class="admin-btn-row">
            <button class="adm-btn" data-act="spawn_water" data-val="normal">+3 🥔 Terrestri</button>
            <button class="adm-btn" data-act="spawn_water" data-val="lunar">+3 🌙 Lunari</button>
            <button class="adm-btn gold" data-act="spawn_water" data-val="golden">+3 🌟 Dorate</button>
            <button class="adm-btn" data-act="spawn_water" data-val="nebula">+3 🌌 Nebulosa</button>
            <button class="adm-btn gold" data-act="spawn_water" data-val="solar">+3 ☀️ Solari</button>
            <button class="adm-btn mint" data-act="fill_water">Riempi Vasca</button>
          </div>
        </div>
        <div class="admin-section">
          <h3>✨ Aggiungi nel Container Pelate (${this.state.peeledBin.length}/${this.state.getPeeledBinCapacity()})</h3>
          <div class="admin-btn-row">
            <button class="adm-btn" data-act="spawn_peeled" data-val="normal">+5 🥔 Pelate</button>
            <button class="adm-btn gold" data-act="spawn_peeled" data-val="golden">+5 🌟 Dorate</button>
            <button class="adm-btn" data-act="spawn_peeled" data-val="nebula">+5 🌌 Nebulosa</button>
            <button class="adm-btn gold" data-act="spawn_peeled" data-val="solar">+5 ☀️ Solari</button>
            <button class="adm-btn mint" data-act="fill_peeled">Riempi Pelate</button>
          </div>
        </div>
        <div class="admin-section">
          <h3>⚙️ Vassoio Spara-Patate & Pulizia Magazzino</h3>
          <div class="admin-btn-row">
            <button class="adm-btn mint" data-act="fill_crank">Riempi Vassoio Spara-Patate</button>
            <button class="adm-btn" data-act="spawn_floor" data-val="solar">Lascia ☀️ Solare a terra</button>
            <button class="adm-btn danger" data-act="clear_hands">Svuota Mani</button>
            <button class="adm-btn danger" data-act="clear_water">Svuota Vasca</button>
            <button class="adm-btn danger" data-act="clear_peeled">Svuota Pelate</button>
            <button class="adm-btn danger" data-act="clear_floor">Pulisci Pavimento</button>
          </div>
        </div>
      `;
    } else if (this.activeAdminTab === 'upgrades') {
      html = `
        <div class="admin-section">
          <h3>🛠️ Potenziamenti (70 Totali)</h3>
          <div class="admin-btn-row">
            <button class="adm-btn gold" data-act="max_all_upgrades">★ MAX TUTTI I 70 POTENZIAMENTI</button>
            <button class="adm-btn mint" data-act="max_cat" data-val="player">Max Giocatore</button>
            <button class="adm-btn mint" data-act="max_cat" data-val="machines">Max Macchinari</button>
            <button class="adm-btn mint" data-act="max_cat" data-val="sales">Max Vendita</button>
            <button class="adm-btn" data-act="unlock_drones">🤖 Attiva Entrambi i Droni 3D</button>
            <button class="adm-btn danger" data-act="reset_upgrades">Azzera Potenziamenti</button>
          </div>
        </div>
        <div class="admin-section">
          <h3>🔪 Prova Modello 3D Pelapatate</h3>
          <div class="admin-btn-row">
            ${[0, 1, 2, 3, 4]
              .map(
                (t) =>
                  `<button class="adm-btn ${this.state.getUpgradeLevel('peelerTier') === t ? 'active-on' : ''}" data-act="set_peeler" data-val="${t}">Tier ${t} (${UPGRADES.peelerTier.tierNames[t]})</button>`
              )
              .join('')}
          </div>
        </div>
        <div class="admin-section">
          <h3>🏆 Scaffale Trofei 3D & Cosmetici</h3>
          <div class="admin-btn-row">
            <button class="adm-btn gold" data-act="unlock_trophies">🏆 Sblocca TUTTI gli 8 Trofei</button>
            <button class="adm-btn mint" data-act="unlock_cosmetics">🎨 Sblocca TUTTI i Temi, Orologi & Decorazioni</button>
            <button class="adm-btn danger" data-act="lock_trophies">🔒 Oscura Tutti i Trofei</button>
          </div>
        </div>
      `;
    } else if (this.activeAdminTab === 'world') {
      html = `
        <div class="admin-section">
          <h3>🌌 Forza Evento Spaziale Fuori dalle Finestre</h3>
          <div class="admin-btn-row">
            <button class="adm-btn mint" data-act="start_event" data-val="meteor_shower">☄️ Pioggia di Stelle</button>
            <button class="adm-btn mint" data-act="start_event" data-val="cargo_fleet">🚀 Convoglio Cargo 3D</button>
            <button class="adm-btn mint" data-act="start_event" data-val="cosmic_aurora">🌌 Aurora Nebulosa</button>
            <button class="adm-btn gold" data-act="start_event" data-val="solar_bloom">☀️ Fioritura Solare</button>
            <button class="adm-btn danger" data-act="stop_event">⏹️ Ferma Evento</button>
          </div>
        </div>
        <div class="admin-section">
          <h3>📜 Controllo Ordini Galattici (${this.state.currentOrder ? `Ordine #${this.state.currentOrder.index}` : 'Nessuna missione attiva'})</h3>
          <div class="admin-btn-row">
            <button class="adm-btn gold" data-act="complete_order">✓ Completa Ordine Attuale</button>
            <button class="adm-btn" data-act="skip_order">⏭️ Genera 3 Nuove Missioni</button>
            <button class="adm-btn mint" data-act="add_orders" data-val="10">+10 Ordini Completati</button>
          </div>
        </div>
      `;
    } else if (this.activeAdminTab === 'rebirth') {
      const currSec = this.state.getCurrentSector();
      html = `
        <div class="admin-section">
          <h3>🌀 Salto Iperspaziale & Cinematic (Rebirth fatti: ${this.state.rebirthCount} • ${currSec.name})</h3>
          <div class="admin-btn-row">
            <button class="adm-btn gold" data-act="force_rebirth">🎬 AVVIA REBIRTH + CINEMATIC WORMHOLE ORA!</button>
            <button class="adm-btn mint" data-act="open_prestige_admin">🌳 Apri Albero Prestigio (Admin)</button>
          </div>
        </div>
        <div class="admin-section">
          <h3>✦ Punti Prestigio (Attuali: ${this.state.prestigePoints} ✦)</h3>
          <div class="admin-btn-row">
            <button class="adm-btn gold" data-act="add_prestige" data-val="5">+5 ✦</button>
            <button class="adm-btn gold" data-act="add_prestige" data-val="20">+20 ✦</button>
            <button class="adm-btn gold" data-act="add_prestige" data-val="100">+100 ✦</button>
            <button class="adm-btn danger" data-act="reset_prestige">Azzera Albero Prestigio</button>
          </div>
        </div>
        <div class="admin-section">
          <h3>🪐 Anteprima Istantanea Settori Spaziali</h3>
          <div class="admin-btn-row">
            ${SECTORS.map(
              (sec, idx) =>
                `<button class="adm-btn ${this.state.sectorIndex === idx ? 'active-on' : ''}" data-act="set_sector" data-val="${idx}">${sec.roman}. ${sec.name}</button>`
            ).join('')}
          </div>
        </div>
      `;
    } else if (this.activeAdminTab === 'godmode') {
      html = `
        <div class="admin-section">
          <h3>⚡ Poteri God Mode</h3>
          <div class="admin-btn-row">
            <button class="adm-btn ${a.instantPeel ? 'active-on' : ''}" data-act="toggle_admin" data-val="instantPeel">
              🔪 Pelatura Istantanea (1 Click): ${a.instantPeel ? 'ON' : 'OFF'}
            </button>
            <button class="adm-btn ${a.instantCrank ? 'active-on' : ''}" data-act="toggle_admin" data-val="instantCrank">
              ⚙️ Manovella Turbo x12: ${a.instantCrank ? 'ON' : 'OFF'}
            </button>
            <button class="adm-btn ${a.forceCosmic ? 'active-on' : ''}" data-act="toggle_admin" data-val="forceCosmic">
              🌌 100% Patate Cosmiche Rare: ${a.forceCosmic ? 'ON' : 'OFF'}
            </button>
            <button class="adm-btn ${a.superSpeed ? 'active-on' : ''}" data-act="toggle_admin" data-val="superSpeed">
              💨 Super Velocità x2.5: ${a.superSpeed ? 'ON' : 'OFF'}
            </button>
          </div>
        </div>
        <div class="admin-section">
          <h3>📍 Teletrasporto Rapido nel Magazzino</h3>
          <div class="admin-btn-row">
            <button class="adm-btn mint" data-act="teleport" data-val="peel">🥔 Stazione Pelatura</button>
            <button class="adm-btn mint" data-act="teleport" data-val="crank">⚙️ Spara-Patate</button>
            <button class="adm-btn mint" data-act="teleport" data-val="sales">🚀 Stazione Vendita</button>
            <button class="adm-btn mint" data-act="teleport" data-val="trophies">🏆 Scaffale Trofei</button>
            <button class="adm-btn" data-act="teleport" data-val="center">🏠 Centro Stanza</button>
          </div>
        </div>
      `;
    }

    this.el.adminBody.innerHTML = html;

    // Wire action buttons
    this.el.adminBody.querySelectorAll('[data-act]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.callbacks.onAdminAction(btn.dataset.act, btn.dataset.val);
        this.renderAdmin();
      });
    });

    const addCustom = this.el.adminBody.querySelector('#adm-btn-add-custom');
    const setCustom = this.el.adminBody.querySelector('#adm-btn-set-custom');
    const customInput = this.el.adminBody.querySelector('#adm-custom-credits');
    if (addCustom && customInput) {
      addCustom.addEventListener('click', () => {
        this._admCustomCreditsVal = customInput.value;
        this.callbacks.onAdminAction('add_credits', customInput.value);
        this.renderAdmin(true);
      });
    }
    if (setCustom && customInput) {
      setCustom.addEventListener('click', () => {
        this._admCustomCreditsVal = customInput.value;
        this.callbacks.onAdminAction('set_credits', customInput.value);
        this.renderAdmin(true);
      });
    }
    this.el.adminBody.scrollTop = prevScroll;
  }

  switchSettingsTab(tabId) {
    this.activeSettingsTab = tabId || 'audio';
    this.el.settingsTabs.querySelectorAll('.shop-tab').forEach((btn) => {
      const active = btn.dataset.stab === this.activeSettingsTab;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    this.el.settingsPanes.forEach((pane) => {
      pane.classList.toggle('hidden', pane.dataset.spane !== this.activeSettingsTab);
    });
    if (this.activeSettingsTab === 'system') this.syncSaveStats();
  }

  syncSaveStats() {
    const sec = this.state.getCurrentSector();
    const unlockedTrophies = TROPHIES.filter((t) => this.state.isTrophyUnlocked(t.id)).length;
    this.el.setStatSector.textContent = `Settore ${sec.displayRoman}`;
    this.el.setStatPeeled.textContent = `${this.state.totalPeeled}`;
    this.el.setStatOrders.textContent = `${this.state.ordersCompleted}`;
    this.el.setStatTrophies.textContent = `${unlockedTrophies} / ${TROPHIES.length}`;
  }

  syncSettingsUI() {
    const s = this.state.settings;

    this.el.setPeelDist.value = s.peelCamDistance;
    this.el.valPeelDist.textContent = `${s.peelCamDistance.toFixed(2)}m`;

    this.el.setLookSens.value = s.lookSensitivity;
    this.el.valLookSens.textContent = `${Math.round(s.lookSensitivity * 100)}%`;

    this.el.setRotSens.value = s.peelRotSensitivity;
    this.el.valRotSens.textContent = `${Math.round(s.peelRotSensitivity * 100)}%`;

    this.el.btnToggleInvertY.textContent = s.invertY ? 'Attivo' : 'Spento';
    this.el.btnToggleInvertY.classList.toggle('off', !s.invertY);

    this.el.setFov.value = s.fov;
    this.el.valFov.textContent = `${s.fov}°`;

    this.el.btnToggleMasterAudio.textContent = this.state.masterMuted ? '🔇 Tutto Muto' : '🔊 Attivo';
    this.el.btnToggleMasterAudio.classList.toggle('off', this.state.masterMuted);

    const musicOn = !!s.musicEnabled && !this.state.masterMuted;
    this.el.btnToggleMusic.textContent = s.musicEnabled ? '🎵 Attiva' : '🔇 Spenta';
    this.el.btnToggleMusic.classList.toggle('off', !s.musicEnabled);

    this.el.setMusicVol.value = s.musicVolume;
    this.el.valMusicVol.textContent = `${Math.round(s.musicVolume * 100)}%`;

    const musicAudible = musicOn && s.musicVolume > 0;
    this.el.musicStatusPill.textContent = this.state.masterMuted
      ? '🔇 Audio Muto'
      : musicAudible
        ? '▶ In Riproduzione'
        : '⏸ In Pausa';
    this.el.musicStatusPill.classList.toggle('paused', !musicAudible);

    this.el.setSfxVol.value = s.sfxVolume;
    this.el.valSfxVol.textContent = `${Math.round(s.sfxVolume * 100)}%`;

    this.el.btnToggleAudio.textContent = this.state.sfxMuted ? '🔇 Spenti' : '🔊 Attivi';
    this.el.btnToggleAudio.classList.toggle('off', this.state.sfxMuted);

    this.el.btnToggleShadows.textContent = s.shadows ? 'Attive' : 'Disattive';
    this.el.btnToggleShadows.classList.toggle('off', !s.shadows);
    this.syncFullscreenUI();

    const qLabels = {
      auto: '⚡ Auto',
      low: '🚀 Ultra Fluida',
      medium: '⚖️ Bilanciata',
      high: '✨ Alta',
    };
    const q = s.graphicsQuality || 'auto';
    this.el.btnCycleQuality.textContent = qLabels[q] || '⚡ Auto';

    this.el.btnToggleFps.textContent = s.showFps ? 'Attivo' : 'Spento';
    this.el.btnToggleFps.classList.toggle('off', !s.showFps);
    this.el.fpsPill.classList.toggle('hidden', !s.showFps);

    const mins = s.autoSaveIntervalMin || 2;
    if (this.el.btnCycleAutosave) {
      this.el.btnCycleAutosave.textContent = `⏱️ Ogni ${mins} min`;
    }
  }

  flashAutoSaveBadge(info = {}) {
    if (!this.el?.autosavePill) return;
    this.el.autosavePill.textContent = info.cloudSynced
      ? '☁️ Salvato automaticamente in Cloud'
      : '💾 Salvato automaticamente';
    this.el.autosavePill.classList.add('show');
    if (this._autosaveBadgeTimer) clearTimeout(this._autosaveBadgeTimer);
    this._autosaveBadgeTimer = setTimeout(() => {
      this.el.autosavePill.classList.remove('show');
    }, 2600);
  }

  updateSaveStatus(snap) {
    this._saveSnap = snap;
    this.renderMenuAccountBar();
    this.renderSaveAccountCard();
    if (this.el.autosaveStatusDesc && snap) {
      const lastTs = snap.lastCloudSaveAt || snap.lastLocalSaveAt;
      const timeStr = lastTs
        ? new Date(lastTs).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
        : 'attivo';
      const storageTxt = snap.signedIn
        ? 'Cloud Account + IndexedDB locale'
        : snap.isPersistentStorage
          ? 'Locale Permanente (IndexedDB)'
          : 'Locale Automatico (IndexedDB)';
      this.el.autosaveStatusDesc.textContent = `Automatico ogni ${snap.autoSaveMinutes} min • Ultimo: ${timeStr} • ${storageTxt}`;
    }
  }

  renderMenuAccountBar() {
    if (!this.el?.menuAccountBar || !this._saveSnap) return;
    const s = this._saveSnap;
    if (s.signedIn) {
      const statusTxt = s.cloudStatus === 'syncing' ? 'Sincronizzazione...' : 'Cloud Auto-Save attivo';
      this.el.menuAccountBar.innerHTML = `
        <div class="menu-acc-info">
          <span class="acc-dot online"></span>
          <span>☁️ <strong>${this.escapeHtml(s.playerName)}</strong> • ${statusTxt}</span>
        </div>
        <button class="menu-acc-btn" id="btn-menu-account-open">Account</button>
      `;
    } else if (s.cloudConfigured) {
      this.el.menuAccountBar.innerHTML = `
        <div class="menu-acc-info">
          <span class="acc-dot guest"></span>
          <span>👤 Ospite (<strong>${this.escapeHtml(s.playerId)}</strong>) • Solo su questo dispositivo</span>
        </div>
        <button class="menu-acc-btn highlight" id="btn-menu-account-open">☁️ Collega Account</button>
      `;
    } else {
      this.el.menuAccountBar.innerHTML = `
        <div class="menu-acc-info">
          <span class="acc-dot online"></span>
          <span>💾 <strong>${this.escapeHtml(s.playerName)}</strong> (${this.escapeHtml(s.playerId)}) • Auto-Save ogni ${s.autoSaveMinutes} min</span>
        </div>
        <button class="menu-acc-btn" id="btn-menu-account-open">Profilo</button>
      `;
    }

    const openBtn = this.el.menuAccountBar.querySelector('#btn-menu-account-open');
    if (openBtn) {
      openBtn.addEventListener('click', () => {
        this.activeSettingsTab = 'system';
        this.callbacks.onOpenSettings();
      });
    }
  }

  renderSaveAccountCard() {
    if (!this.el?.saveAccountCard || !this._saveSnap) return;
    const s = this._saveSnap;
    const modeKey = s.signedIn
      ? `signedIn:${s.uid}`
      : s.cloudConfigured
        ? 'cloud_form'
        : 'local_profile';

    if (s.signedIn) {
      const syncLabel =
        s.cloudStatus === 'syncing'
          ? '🔄 Sincronizzazione in corso...'
          : s.cloudStatus === 'offline'
            ? '📡 Offline (verrà sincronizzato appena torna internet)'
            : s.cloudStatus === 'error'
              ? `⚠️ Errore Cloud: ${s.cloudError || 'Errore sconosciuto'}`
              : '✓ Salvataggio legato al tuo account e sincronizzato in automatico';

      // Patch status & name in-place without destroying button state during sign-out / background saves!
      if (this._saveCardModeKey === modeKey) {
        const nameEl = this.el.saveAccountCard.querySelector('#save-signed-name');
        const emailEl = this.el.saveAccountCard.querySelector('#save-signed-email');
        const statusEl = this.el.saveAccountCard.querySelector('.save-acc-status');
        if (nameEl) nameEl.textContent = s.playerName || 'Astronauta';
        if (emailEl) emailEl.textContent = s.email || s.uid || '';
        if (statusEl) {
          statusEl.textContent = syncLabel;
          statusEl.className = `save-acc-status ${s.cloudStatus === 'error' ? 'err' : 'ok'}`;
        }
        return;
      }

      this._saveCardModeKey = modeKey;
      this._authBusy = false;
      this.el.saveAccountCard.innerHTML = `
        <div class="save-acc-head">
          <div class="save-acc-user">
            <span class="save-acc-avatar">☁️</span>
            <div>
              <strong id="save-signed-name">${this.escapeHtml(s.playerName)}</strong>
              <span id="save-signed-email">${this.escapeHtml(s.email || s.uid)}</span>
            </div>
          </div>
          <button class="secondary-btn" id="btn-cloud-signout">Disconnetti</button>
        </div>
        <div class="save-acc-status ${s.cloudStatus === 'error' ? 'err' : 'ok'}">${this.escapeHtml(syncLabel)}</div>
      `;
      const outBtn = this.el.saveAccountCard.querySelector('#btn-cloud-signout');
      if (outBtn) {
        outBtn.addEventListener('click', async () => {
          if (this._authBusy) return;
          this._authBusy = true;
          outBtn.disabled = true;
          try {
            await this.callbacks.onSignOut();
          } catch {
            this.showToast('Errore durante la disconnessione.', 'normal');
          } finally {
            this._authBusy = false;
            if (outBtn.isConnected) outBtn.disabled = false;
          }
        });
      }
      return;
    }

    if (s.cloudConfigured) {
      // Never wipe active email/password inputs, validation messages, or in-flight auth locks on background saves!
      if (this._saveCardModeKey === modeKey) return;
      this._saveCardModeKey = modeKey;
      this._authBusy = false;

      this.el.saveAccountCard.innerHTML = `
        <div class="save-acc-head">
          <div class="save-acc-user">
            <span class="save-acc-avatar">👤</span>
            <div>
              <strong>Collega il tuo Account Giocatore (Gratis)</strong>
              <span>Lega per sempre questo salvataggio al tuo account e continua da qualsiasi PC in automatico</span>
            </div>
          </div>
        </div>
        <div class="save-auth-actions">
          <button class="primary-btn save-google-btn" id="btn-cloud-google">☁️ Accedi con Google</button>
          <div class="save-auth-divider">oppure con Email & Password</div>
          <div class="save-email-form">
            <input type="text" id="auth-name-input" class="save-input" placeholder="Nome giocatore (opzionale per nuovo account)" maxlength="24" />
            <div class="save-email-row">
              <input type="email" id="auth-email-input" class="save-input" placeholder="Email" autocomplete="email" />
              <input type="password" id="auth-pass-input" class="save-input" placeholder="Password (min. 6)" autocomplete="current-password" />
            </div>
            <div class="save-email-btns">
              <button class="secondary-btn" id="btn-cloud-login">Accedi</button>
              <button class="toggle-btn" id="btn-cloud-register">Crea Nuovo Account</button>
            </div>
            <div class="save-auth-msg hidden" id="save-auth-msg"></div>
          </div>
        </div>
      `;

      const showMsg = (msg, isErr = true) => {
        const el = this.el.saveAccountCard.querySelector('#save-auth-msg');
        if (!el) return;
        el.textContent = msg;
        el.classList.toggle('err', isErr);
        el.classList.remove('hidden');
      };

      const gBtn = this.el.saveAccountCard.querySelector('#btn-cloud-google');
      const emailInput = this.el.saveAccountCard.querySelector('#auth-email-input');
      const passInput = this.el.saveAccountCard.querySelector('#auth-pass-input');
      const nameInput = this.el.saveAccountCard.querySelector('#auth-name-input');
      const loginBtn = this.el.saveAccountCard.querySelector('#btn-cloud-login');
      const regBtn = this.el.saveAccountCard.querySelector('#btn-cloud-register');

      const setAuthBusy = (busy) => {
        this._authBusy = busy;
        if (gBtn) gBtn.disabled = busy;
        if (loginBtn) loginBtn.disabled = busy;
        if (regBtn) regBtn.disabled = busy;
      };

      if (gBtn) {
        gBtn.addEventListener('click', async () => {
          if (this._authBusy) return;
          setAuthBusy(true);
          try {
            const res = await this.callbacks.onSignInGoogle();
            if (!res?.ok) {
              setAuthBusy(false);
              if (res?.error) showMsg(res.error, true);
            }
          } catch {
            setAuthBusy(false);
            showMsg('Errore durante l’accesso con Google.', true);
          }
        });
      }

      if (loginBtn) {
        loginBtn.addEventListener('click', async () => {
          if (this._authBusy) return;
          const em = (emailInput?.value || '').trim();
          const pw = passInput?.value || '';
          if (!em || !pw) return showMsg('Inserisci email e password.', true);
          setAuthBusy(true);
          try {
            const res = await this.callbacks.onSignInEmail(em, pw);
            if (!res?.ok) {
              setAuthBusy(false);
              showMsg(res?.error || 'Errore accesso.', true);
            }
          } catch {
            setAuthBusy(false);
            showMsg('Errore accesso.', true);
          }
        });
      }
      if (regBtn) {
        regBtn.addEventListener('click', async () => {
          if (this._authBusy) return;
          const em = (emailInput?.value || '').trim();
          const pw = passInput?.value || '';
          const nm = (nameInput?.value || '').trim();
          if (!em || pw.length < 6) return showMsg('Inserisci email valida e password di almeno 6 caratteri.', true);
          setAuthBusy(true);
          try {
            const res = await this.callbacks.onRegisterEmail(em, pw, nm);
            if (!res?.ok) {
              setAuthBusy(false);
              showMsg(res?.error || 'Errore registrazione.', true);
            }
          } catch {
            setAuthBusy(false);
            showMsg('Errore registrazione.', true);
          }
        });
      }
      return;
    }

    // Cloud not yet configured -> show clean Local Player Profile (no developer .env hints!)
    if (this._saveCardModeKey === modeKey) {
      const titleEl = this.el.saveAccountCard.querySelector('#save-local-title');
      const nameInp = this.el.saveAccountCard.querySelector('#local-player-name');
      if (titleEl) titleEl.textContent = `Profilo Giocatore: ${s.playerName}`;
      if (nameInp && document.activeElement !== nameInp) nameInp.value = s.playerName;
      return;
    }

    this._saveCardModeKey = modeKey;
    this.el.saveAccountCard.innerHTML = `
      <div class="save-acc-head">
        <div class="save-acc-user">
          <span class="save-acc-avatar">🧑‍🚀</span>
          <div>
            <strong id="save-local-title">Profilo Giocatore: ${this.escapeHtml(s.playerName)}</strong>
            <span>ID Locale: <code>${this.escapeHtml(s.playerId)}</code> • Salvato automaticamente su questo dispositivo</span>
          </div>
        </div>
      </div>
      <div class="save-local-name-row">
        <input type="text" id="local-player-name" class="save-input" value="${this.escapeHtml(s.playerName)}" maxlength="24" placeholder="Il tuo nome astronauta..." />
        <button class="secondary-btn" id="btn-save-local-name">Aggiorna Nome</button>
      </div>
    `;

    const nameInp = this.el.saveAccountCard.querySelector('#local-player-name');
    const nameBtn = this.el.saveAccountCard.querySelector('#btn-save-local-name');
    if (nameInp && nameBtn) {
      nameBtn.addEventListener('click', () => {
        this.callbacks.onSetPlayerName(nameInp.value);
        this.showToast('Nome giocatore aggiornato!', 'mint');
      });
    }
  }

  escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  syncFullscreenUI() {
    const isFs = !!(document.fullscreenElement || document.webkitFullscreenElement);
    if (this.el?.btnToggleFullscreen) {
      this.el.btnToggleFullscreen.textContent = isFs ? '⛶ Attivo' : '⛶ Disattivo';
      this.el.btnToggleFullscreen.classList.toggle('off', !isFs);
    }
    if (this.el?.btnMenuFullscreen) {
      this.el.btnMenuFullscreen.textContent = isFs ? '⛶ Esci da Fullscreen' : '⛶ Schermo Intero';
    }
  }

  updateFps(fps, scale = 1) {
    if (!this.el.fpsPill) return;
    this.el.fpsPill.textContent = `${fps} FPS • ${Math.round(scale * 100)}%`;
  }

  renderShop() {
    const prevScroll = this.el.shopGrid.scrollTop;
    this.el.shopCreditsVal.textContent = formatCredits(this.state.credits);

    const isUnlocked = (id) => this.state.isUpgradeUnlocked(id) || this.state.admin.freeShop;

    this.el.shopTabs.innerHTML = UPGRADE_CATEGORIES.map((cat) => {
      const catUpgrades = Object.values(UPGRADES).filter((u) => u.category === cat.id);
      const unlockedCount = catUpgrades.filter((u) => isUnlocked(u.id)).length;
      const buyableCount = catUpgrades.filter((u) => this.state.canBuyUpgrade(u.id)).length;
      const badge = buyableCount > 0 ? `<span class="tab-dot">${buyableCount}</span>` : '';
      return `
        <button class="shop-tab ${cat.id === this.activeTab ? 'active' : ''}" data-cat="${cat.id}">
          <span>${cat.icon}</span> ${cat.label}
          <span class="tab-count">${unlockedCount}/${catUpgrades.length}</span>
          ${badge}
        </button>
      `;
    }).join('');

    this.el.shopTabs.querySelectorAll('.shop-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.activeTab = btn.dataset.cat;
        this.el.shopGrid.scrollTop = 0;
        this.renderShop();
      });
    });

    const filters = [
      { id: 'all', label: 'Tutti' },
      { id: 'unlocked', label: 'Sbloccati' },
      { id: 'buyable', label: 'Acquistabili' },
    ];
    this.el.shopFilters.innerHTML = filters
      .map(
        (f) =>
          `<button class="filter-chip ${this.shopFilter === f.id ? 'active' : ''}" data-filter="${f.id}">${f.label}</button>`
      )
      .join('');
    this.el.shopFilters.querySelectorAll('.filter-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.shopFilter = btn.dataset.filter;
        this.el.shopGrid.scrollTop = 0;
        this.renderShop();
      });
    });

    // Sort: Unlocked non-max first (affordable first!) -> Maxed -> Locked
    let list = Object.values(UPGRADES)
      .filter((u) => u.category === this.activeTab)
      .sort((a, b) => {
        const rank = (u) => {
          if (!isUnlocked(u.id)) return 3;
          if (this.state.getUpgradeLevel(u.id) >= u.maxLevel) return 2;
          if (this.state.canBuyUpgrade(u.id)) return 0;
          return 1;
        };
        return rank(a) - rank(b);
      });

    if (this.shopFilter === 'unlocked') {
      list = list.filter((u) => isUnlocked(u.id));
    } else if (this.shopFilter === 'buyable') {
      list = list.filter((u) => this.state.canBuyUpgrade(u.id));
    }

    if (list.length === 0) {
      this.el.shopGrid.innerHTML = `<div class="shop-empty">Nessun potenziamento in questo filtro per ora.</div>`;
      return;
    }

    this.el.shopGrid.innerHTML = list
      .map((u) => {
        const unlocked = this.state.isUpgradeUnlocked(u.id) || this.state.admin.freeShop;
        const lvl = this.state.getUpgradeLevel(u.id);
        const isMax = lvl >= u.maxLevel;
        const cost = this.state.getNextUpgradeCost(u.id);
        const canBuy = this.state.canBuyUpgrade(u.id);
        const currVal = u.formatValue(u.values[lvl], lvl);
        const nextVal = !isMax ? u.formatValue(u.values[lvl + 1], lvl + 1) : 'MAX';
        const reqText = !unlocked ? this.state.getUpgradeRequirementText(u.id) : '';
        const buyLabel = !unlocked
          ? 'Bloccato'
          : isMax
            ? '✓ MASSIMO'
            : this.state.admin.freeShop
              ? 'GRATIS (Admin)'
              : `Potenzia • ₡ ${formatCredits(cost)}`;

        const pips = Array.from({ length: u.maxLevel }, (_, i) =>
          `<span class="pip ${i < lvl ? 'filled' : ''}"></span>`
        ).join('');

        return `
          <div class="upgrade-card ${isMax ? 'maxed' : ''} ${!unlocked ? 'locked-card' : ''}">
            <div class="upgrade-top">
              <div class="upgrade-icon">${unlocked ? u.icon : '🔒'}</div>
              <div class="upgrade-meta">
                <div class="upgrade-name">${u.name}</div>
                <div class="upgrade-pips">${pips}</div>
              </div>
            </div>
            <p class="upgrade-desc">${u.desc}</p>
            ${
              unlocked
                ? `<div class="upgrade-stats">
                     <span>Attuale: <strong>${currVal}</strong></span>
                     ${!isMax ? `<span class="arrow">→</span> <strong class="next-val">${nextVal}</strong>` : ''}
                   </div>`
                : `<div class="upgrade-req">🔒 ${reqText}</div>`
            }
            <button
              class="buy-btn ${!unlocked ? 'locked' : isMax ? 'maxed' : canBuy ? 'affordable' : 'locked'}"
              data-upgrade="${u.id}"
              ${!unlocked || isMax || !canBuy ? 'disabled' : ''}
            >
              ${buyLabel}
            </button>
          </div>
        `;
      })
      .join('');

    this.el.shopGrid.scrollTop = prevScroll;

    this.el.shopGrid.querySelectorAll('.buy-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.upgrade;
        this.callbacks.onBuyUpgrade(id);
        this.renderShop();
      });
    });
  }

  syncCarryPill() {
    const cap = this.state.getCarryCapacity();
    const count = this.state.carriedItems.length;
    this.el.carryVal.textContent = `${count} / ${cap}`;

    if (count === 0) {
      this.el.carryIcon.textContent = '🤲';
      this.el.carryLabel.textContent = 'Mani vuote';
      return;
    }

    let topRare = null;
    const priority = { solar: 4, nebula: 3, golden: 2, lunar: 1 };
    let topPrio = 0;
    for (const p of this.state.carriedItems) {
      const v = this.state.getPotatoVarietyInfo(p);
      const pr = priority[v.id] || 0;
      if (pr > topPrio) {
        topPrio = pr;
        topRare = v;
        if (pr === 4) break;
      }
    }

    if (this.state.carriedType === 'raw') {
      this.el.carryIcon.textContent = topRare ? topRare.icon : '🥔';
      this.el.carryLabel.textContent = topRare ? `Grezze (${topRare.name}!)` : 'Patate grezze';
    } else {
      this.el.carryIcon.textContent = topRare ? topRare.icon : '✨';
      this.el.carryLabel.textContent = topRare ? `Pelate (${topRare.name}!)` : 'Patate pelate';
    }
  }

  syncAll(event = 'update') {
    // Fast-path lightweight events so 1Hz ticks & slider drags NEVER rebuild 70-card Shop DOM!
    if (event === 'settings') {
      if (this.settingsOpen) this.syncSettingsUI();
      this.el.fpsPill.classList.toggle('hidden', !this.state.settings.showFps);
      return;
    }

    if (event === 'inventory') {
      this.syncCarryPill();
      if (this.peelingMode) this.syncPeelingCounters();
      return;
    }

    this.el.creditsVal.textContent = formatCredits(this.state.credits);
    this.el.fpsPill.classList.toggle('hidden', !this.state.settings.showFps);
    this.syncCarryPill();

    const ord = this.state.currentOrder;
    const hasActive = this.state.hasActiveOrder();
    const isWaiting = this.state.isBoardWaiting();

    // When no mission is active: show ONLY the sleek "📋 Missioni [B]" button (with moving "!" attention indicator when missions are ready!)
    // As soon as a mission is accepted: hide the button and show the compact active mission card on the left!
    this.el.btnOpenOrders.classList.toggle('hidden', hasActive);
    this.el.orderCard.classList.toggle('hidden', !hasActive);

    const hasReadyMissions = !hasActive && !isWaiting;
    this.el.orderAlertExcl.classList.toggle('hidden', !hasReadyMissions);
    this.el.btnOpenOrders.classList.toggle('has-new-missions', hasReadyMissions);

    if (hasActive && ord) {
      const tier = ORDER_TIERS[ord.tier] || ORDER_TIERS.quick;
      this.el.orderNum.textContent =
        ord.tier === 'quick' ? `⚡ ORDINE #${ord.index}` : tier.label;
      this.el.orderNum.className = `order-badge ${tier.badgeClass}`;
      this.el.orderBonus.textContent = `+₡${formatCredits(ord.bonusReward)}`;
      this.el.orderClient.textContent = `${ord.icon} ${ord.client}`;
      this.el.orderReqLabel.textContent = this.state.getOrderRequirementLabel(ord);
      this.el.orderCount.textContent = `${ord.delivered} / ${ord.required}`;
      const pct = Math.min(100, (ord.delivered / Math.max(1, ord.required)) * 100);
      this.el.orderFill.style.width = `${pct}%`;
    }

    if (event !== 'order_wait_tick' && event !== 'orders_seen') {
      const anyAffordable = Object.keys(UPGRADES).some((id) => this.state.canBuyUpgrade(id));
      this.el.btnOpenShop.classList.toggle('has-upgrade', anyAffordable);
    }

    // Subtle sector indicator pill once player has rebirthed at least once
    const showSector = this.state.rebirthCount > 0;
    this.el.sectorPill.classList.toggle('hidden', !showSector);
    if (showSector) {
      const sec = this.state.getCurrentSector();
      this.el.sectorPillText.textContent = `🌀 Settore ${sec.displayRoman} • x${sec.creditBonus.toFixed(2)}`;
      this.el.sectorPill.style.borderColor = sec.accent;
    }

    if (this.peelingMode) this.syncPeelingCounters();
    if (event === 'order_wait_tick') {
      if (this.ordersOpen) this.renderOrdersBoard();
      return;
    }
    if (this.shopOpen) this.renderShop();
    if (this.settingsOpen) {
      this.syncSettingsUI();
      if (this.activeSettingsTab === 'system') this.syncSaveStats();
    }
    if (this.pauseOpen) this.syncPauseStats();
    if (this.adminOpen) this.renderAdmin();
    if (this.rebirthOpen) this.renderRebirthModal();
    if (this.prestigeOpen) this.renderPrestigeTree();
    if (this.ordersOpen) this.renderOrdersBoard();
    if (this.customOpen) this.renderCustomization();
  }

  showToast(message, variant = 'normal') {
    const toast = document.createElement('div');
    toast.className = `toast toast-${variant}`;
    toast.textContent = message;
    this.el.toastContainer.appendChild(toast);

    requestAnimationFrame(() => toast.classList.add('show'));
    setTimeout(() => {
      toast.classList.remove('show');
      setTimeout(() => toast.remove(), 350);
    }, 2800);
  }
}
