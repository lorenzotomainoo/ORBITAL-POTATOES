# 🥔🌌 ORBITAL POTATOES

**ORBITAL POTATOES** è un gioco 3D *cozy/chill* in prima persona ambientato in un magazzino spaziale in orbita, costruito con **Three.js** e **Vite**.

Gira la manovella dello Spara-Patate, immergi le patate nella vasca d'acqua, pelale con calma in tempo reale guardando buchi neri e nebulose fuori dalle vetrate panoramiche, completa contratti galattici e costruisci il tuo impero interstellare.

---

## ✨ Caratteristiche Principali

- **Gameplay tattile in prima persona**: estrazione a manovella, vasca d'acqua con fisica, pelatura 3D anti-aliased in tempo reale con rotazione libera e zoom a rotella, consegna tramite tubo pneumatico.
- **5 Varietà di Patate Cosmiche**: Terrestre, Lunare, Dorata, Nebulosa e Solare.
- **Progressione & Automazione**: 70 potenziamenti divisi in 3 categorie, **Droni 3D** autonomi (trasporto acqua e spedizioni), bacheca con 3 missioni galattiche ed **Eventi Spaziali** dinamici fuori dalle finestre.
- **Rebirth, Settori & Prestigio**: 5 settori spaziali unici con sequenza cinematica di salto iperspaziale e un **Albero del Prestigio Cosmico** da 25 nodi.
- **Personalizzazione & Trofei**: temi del magazzino, orologi da polso, maniche, decorazioni 3D e 8 trofei fisici da esporre sullo scaffale.
- **UI & Comfort**: schermata di caricamento decorata in stile Menù Principale, mini tutorial guidato al primo ingresso, impostazioni organizzate in 4 tab (*Audio*, *Comandi*, *Video & Grafica*, *Salvataggio*), supporto Fullscreen e governor FPS adattivo.
- **Audio & Musica**: effetti sonori procedurali via Web Audio API + colonna sonora chill no-copyright in loop.
- **Salvataggio Permanente Gratuito e Automatico**:
  - Salvataggio automatico periodico (ogni 1 / 2 / 5 minuti) + salvataggio su eventi e chiusura pagina.
  - Doppio salvataggio locale blindato (**IndexedDB** + **`localStorage`** + backup anti-corruzione).
  - **Cloud Save opzionale gratuito** tramite **Firebase Auth** (Google / Email & Password) + **Firestore Lite**.

---

## 🎮 Comandi Principali

| Tasto / Azione | Funzione |
| :--- | :--- |
| `W A S D` + `Shift` | Muoviti / Sprint nel magazzino |
| `Mouse` | Visuale in prima persona |
| `Click SX` | Raccogli, deposita o interagisci |
| `Tieni Click SX` | Gira la manovella / Pela la patata |
| `Tieni Click DX` | Ruota la patata 3D in pelatura |
| `Rotella Mouse` | Zoom telecamera pelatura |
| `E` | Interagisci / Esci dalla pelatura |
| `Q` / `Shift + Q` | Lascia 1 patata / Lascia tutte le patate |
| `U` | Terminale Potenziamenti |
| `B` | Bacheca Missioni Galattiche |
| `C` | Personalizzazione Magazzino & Stile |
| `O` | Impostazioni |
| `M` | Silenzia / Riattiva Audio |
| `ESC` | Menu di Pausa / Chiudi finestra |

---

## 🛠️ Tecnologie Utilizzate

- **Three.js** — motore grafico 3D WebGL, shader personalizzati, geometrie procedurali e batching statico.
- **Vite** — dev server istantaneo e build di produzione ottimizzata con code-splitting.
- **Web Audio API** — sintesi di effetti sonori tattili in tempo reale.
- **IndexedDB & Firebase (Auth + Firestore Lite)** — persistenza locale e sincronizzazione Cloud opzionale a costo 0€.

---

## 📁 Struttura del Progetto

```text
.
├── .github/workflows/deploy.yml   # Deploy automatico su GitHub Pages
├── public/
│   ├── audio/space-jazz.mp3       # Colonna sonora no-copyright
│   ├── favicon.svg                # Icona vettoriale del browser
│   └── _headers                   # Header sicurezza/cache per Cloudflare Pages
├── src/
│   ├── entities/PotatoFactory.js  # Patate 3D procedurali, pelatura e particelle
│   ├── player/FirstPersonArms.js  # Braccia, mani, orologio e pelapatate 3D
│   ├── save/SaveManager.js        # IndexedDB, auto-save periodico e Cloud Firebase
│   ├── systems/                   # PeelingController & WarpCinematic
│   ├── ui/HUD.js                  # Menù Principale, HUD, Tutorial e Modali
│   ├── utils/PerfUtils.js         # Batching geometrie statiche
│   ├── world/                     # Warehouse, Stations, SpaceBackdrop, Drones, Trophies
│   ├── audio.js                   # Effetti sonori Web Audio + gestione musica
│   ├── state.js                   # Stato centralizzato, economia, salvataggio
│   ├── style.css                  # Stili UI e animazioni
│   ├── textures.js                # Texture procedurali Canvas2D
│   └── main.js                    # Loop principale, input e boot asincrono
├── .env.example                   # Template variabili Firebase
├── FIREBASE_SETUP.md              # Guida rapida attivazione Cloud Save gratuito
├── index.html
├── package.json
└── vite.config.js
```

---

## 🚀 Guida all'Installazione e Avvio Locale

### Prerequisiti
- **Node.js** versione `18+` (consigliata `20 LTS`) e **npm**.

### 1. Clona la repository
```bash
git clone https://github.com/lorenzotomainoo/ORBITAL-POTATOES.git
cd ORBITAL-POTATOES
```

### 2. Installa le dipendenze
```bash
npm install
```

### 3. (Opzionale) Configura il Cloud Save Firebase
Il gioco funziona subito anche **senza configurazione**, usando il salvataggio automatico locale (IndexedDB + `localStorage`).  
Se vuoi attivare anche il **Login Google / Email & Password** e la sincronizzazione Cloud tra dispositivi:
1. Copia `.env.example` in `.env`.
2. Compila le 6 variabili `VITE_FIREBASE_*` seguendo la guida passo-passo in [`FIREBASE_SETUP.md`](./FIREBASE_SETUP.md).

### 4. Avvia in modalità sviluppo
```bash
npm run dev
```
Apri nel browser l'indirizzo mostrato nel terminale (di default `http://localhost:5173`).

### 5. Build di produzione e anteprima
```bash
npm run build
npm run preview
```
La versione pronta per il deploy viene generata nella cartella `dist/`.

---

## 🌐 Deploy

- **GitHub Pages (automatico)**: ad ogni `git push` su `main`, il workflow `.github/workflows/deploy.yml` esegue automaticamente `npm ci`, `npm run build` e pubblica il sito. Per abilitare il Cloud Save anche online, imposta i 6 valori di `.env` in **Settings → Secrets and variables → Actions** e autorizza il dominio `*.github.io` nella Console Firebase.
- **Cloudflare Pages**: puoi caricare direttamente la cartella `dist/` oppure collegare questa repository (`npm run build`, output `dist`, con le variabili `VITE_FIREBASE_*` nelle Environment Variables).

---

## 🎵 Crediti Audio

- **"Space Jazz"** — Kevin MacLeod (`incompetech.com`)  
  Rilasciato sotto licenza [Creative Commons: By Attribution 4.0 License](https://creativecommons.org/licenses/by/4.0/).
