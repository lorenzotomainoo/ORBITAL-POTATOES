# ☁️ Attivazione Salvataggio Cloud Gratuito (Firebase Spark Plan)

Il gioco include già il salvataggio automatico locale blindato (`IndexedDB` + `localStorage` + backup) e il modulo **Cloud Save automatico** pronto all'uso con **Firebase (Piano Spark: 0€, nessuna carta di credito, non va mai in pausa)**.

Per attivare il login giocatore (**Google** ed **Email/Password**) e la sincronizzazione automatica tra dispositivi bastano 3 minuti:

## 1. Crea un progetto Firebase gratuito
1. Vai su [console.firebase.google.com](https://console.firebase.google.com/) e clicca **Crea un progetto** (piano **Spark / Gratuito**).
2. Nella home del progetto clicca sull'icona **Web (`</>`)** per registrare l'app web e copia i 6 valori di `firebaseConfig`.

## 2. Attiva Authentication (Account Giocatore)
1. Dal menu laterale vai in **Build → Authentication → Inizia**.
2. Nella tab **Sign-in method** attiva:
   - **Google** (accesso con 1 click)
   - **Email/Password** (registrazione/accesso classico)

## 3. Attiva Firestore Database (Salvataggi)
1. Dal menu laterale vai in **Build → Firestore Database → Crea database** (scegli regione Europa es. `eur3`, modalità produzione).
2. Nella tab **Regole (Rules)** incolla queste regole così ogni giocatore può leggere e scrivere **solo il proprio salvataggio**:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId}/saves/{saveId} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
  }
}
```

3. Clicca **Pubblica**.

## 4. Incolla le chiavi nel file `.env`
1. Duplica `.env.example` in `.env` nella cartella principale del progetto.
2. Compila i 6 campi `VITE_FIREBASE_*` con i valori copiati al punto 1.
3. Riavvia `npm run dev` (o rifai `npm run build`).

Da quel momento apparirà automaticamente **☁️ Collega Account** nel Menù Principale e nella tab **💾 Salvataggio**, e la partita si sincronizzerà da sola a ogni salvataggio automatico periodico, Rebirth e chiusura della pagina!
