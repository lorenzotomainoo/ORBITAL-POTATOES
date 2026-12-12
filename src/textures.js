// Procedural stylized cozy canvas textures for warehouse, props, and machines
import * as THREE from 'three';
import { formatCredits } from './state.js';

function makeCanvas(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas;
}

// Warm stylized wood planks texture (cached by parameters to avoid redundant startup work)
const woodTexCache = new Map();
export function createWoodTexture(baseColor = '#9b6b43', grainColor = '#7d5230', planks = 6) {
  const key = `${baseColor}_${grainColor}_${planks}`;
  if (woodTexCache.has(key)) return woodTexCache.get(key);

  const canvas = makeCanvas(256, 256);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 256, 256);

  const plankH = 256 / planks;
  for (let p = 0; p < planks; p++) {
    const y = p * plankH;
    ctx.fillStyle = p % 2 === 0 ? 'rgba(255,235,205,0.06)' : 'rgba(40,20,5,0.06)';
    ctx.fillRect(0, y, 256, plankH);

    ctx.strokeStyle = grainColor;
    ctx.globalAlpha = 0.25;
    for (let g = 0; g < 8; g++) {
      ctx.lineWidth = 1.2 + Math.random() * 1.5;
      ctx.beginPath();
      const gy = y + 4 + (g / 8) * (plankH - 8);
      ctx.moveTo(0, gy);
      for (let x = 0; x <= 256; x += 32) {
        ctx.lineTo(x, gy + Math.sin(x * 0.04 + p * 2.1 + g) * 2.2);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    ctx.fillStyle = 'rgba(35, 18, 8, 0.45)';
    ctx.fillRect(0, y, 256, 2);
    ctx.fillStyle = 'rgba(255, 225, 185, 0.12)';
    ctx.fillRect(0, y + 2, 256, 1.5);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  woodTexCache.set(key, tex);
  return tex;
}

// Cozy warehouse floor: warm slate-concrete deck tiles with subtle seams & scuffs
export function createFloorTexture() {
  const canvas = makeCanvas(512, 512);
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#474c57';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle tile checker tint
  const tile = 128;
  for (let gx = 0; gx < 4; gx++) {
    for (let gy = 0; gy < 4; gy++) {
      ctx.fillStyle = (gx + gy) % 2 === 0 ? '#4c515d' : '#454a55';
      ctx.fillRect(gx * tile + 2, gy * tile + 2, tile - 4, tile - 4);

      // Soft warm speckles
      for (let i = 0; i < 24; i++) {
        ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,240,220,0.04)' : 'rgba(20,22,28,0.06)';
        const rx = gx * tile + 6 + Math.random() * (tile - 12);
        const ry = gy * tile + 6 + Math.random() * (tile - 12);
        ctx.fillRect(rx, ry, 4 + Math.random() * 8, 3 + Math.random() * 6);
      }

      // Corner rivets
      ctx.fillStyle = 'rgba(25, 28, 36, 0.45)';
      const rOff = 10;
      const rivets = [
        [gx * tile + rOff, gy * tile + rOff],
        [(gx + 1) * tile - rOff, gy * tile + rOff],
        [gx * tile + rOff, (gy + 1) * tile - rOff],
        [(gx + 1) * tile - rOff, (gy + 1) * tile - rOff],
      ];
      for (const [rx, ry] of rivets) {
        ctx.beginPath();
        ctx.arc(rx, ry, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Tile grooves
  ctx.strokeStyle = '#333741';
  ctx.lineWidth = 4;
  for (let i = 0; i <= 512; i += tile) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 5);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Burlap potato sack woven cloth texture
export function createBurlapTexture() {
  const canvas = makeCanvas(256, 256);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#c5a06d';
  ctx.fillRect(0, 0, 256, 256);

  // Cross-hatch weave
  for (let y = 0; y < 256; y += 6) {
    ctx.fillStyle = y % 12 === 0 ? 'rgba(130,95,52,0.22)' : 'rgba(255,235,195,0.14)';
    ctx.fillRect(0, y, 256, 3);
  }
  for (let x = 0; x < 256; x += 6) {
    ctx.fillStyle = x % 12 === 0 ? 'rgba(110,78,40,0.2)' : 'rgba(255,235,195,0.12)';
    ctx.fillRect(x, 0, 3, 256);
  }

  // Cozy printed potato stamp in center
  ctx.save();
  ctx.translate(128, 136);
  ctx.fillStyle = 'rgba(92, 55, 28, 0.55)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 34, 24, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(92, 55, 28, 0.65)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, 48, 0, Math.PI * 2);
  ctx.stroke();
  ctx.font = 'bold 18px Fredoka, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SPUD CO.', 0, -56);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Cozy warehouse poster texture
export function createPosterTexture() {
  const canvas = makeCanvas(384, 512);
  const ctx = canvas.getContext('2d');

  // Cream vintage paper background
  ctx.fillStyle = '#f5e8cc';
  ctx.fillRect(0, 0, 384, 512);

  // Border frame
  ctx.strokeStyle = '#314559';
  ctx.lineWidth = 14;
  ctx.strokeRect(18, 18, 348, 476);

  // Cosmic circle behind potato
  const grad = ctx.createRadialGradient(192, 235, 20, 192, 235, 130);
  grad.addColorStop(0, '#5a3a82');
  grad.addColorStop(0.65, '#26214c');
  grad.addColorStop(1, '#181834');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(192, 235, 125, 0, Math.PI * 2);
  ctx.fill();

  // Stars in circle
  ctx.fillStyle = '#fff4d2';
  for (let i = 0; i < 24; i++) {
    const a = i * 1.7;
    const r = 45 + (i % 5) * 16;
    ctx.beginPath();
    ctx.arc(192 + Math.cos(a) * r, 235 + Math.sin(a) * r, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Orbit ring
  ctx.strokeStyle = '#f3b755';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.ellipse(192, 235, 112, 34, -0.32, 0, Math.PI * 2);
  ctx.stroke();

  // Hero stylized potato
  ctx.fillStyle = '#c4864b';
  ctx.beginPath();
  ctx.ellipse(192, 235, 62, 46, 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e0a96b';
  ctx.beginPath();
  ctx.ellipse(178, 222, 24, 14, 0.25, 0, Math.PI * 2);
  ctx.fill();

  // Text
  ctx.fillStyle = '#2b3949';
  ctx.font = '700 34px Fredoka, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ORBITAL SPUD', 192, 76);

  ctx.fillStyle = '#c7643b';
  ctx.font = '700 22px Nunito, sans-serif';
  ctx.fillText('PELATE A MANO', 192, 405);
  ctx.fillStyle = '#314559';
  ctx.font = '700 18px Nunito, sans-serif';
  ctx.fillText('SETTORE NEBULOSA • 100% CHILL', 192, 442);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Hazard stripe accent texture
export function createStripeTexture() {
  const canvas = makeCanvas(256, 64);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#e5a93c';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#31343d';
  for (let x = -64; x < 320; x += 42) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 20, 0);
    ctx.lineTo(x - 12, 64);
    ctx.lineTo(x - 32, 64);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Cozy braided rug texture under peeling station
export function createRugTexture() {
  const canvas = makeCanvas(512, 256);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#8b4d3b';
  ctx.fillRect(0, 0, 512, 256);

  const colors = ['#d69c5b', '#4d7373', '#c86a4b', '#e7cf9e', '#5d4a66'];
  for (let i = 0; i < 10; i++) {
    ctx.strokeStyle = colors[i % colors.length];
    ctx.lineWidth = 11;
    ctx.strokeRect(12 + i * 11, 12 + i * 11, 512 - (24 + i * 22), 256 - (24 + i * 22));
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Dynamic Order Board screen texture (updated whenever order changes)
export function createOrderBoardCanvas() {
  const canvas = makeCanvas(512, 320);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return { canvas, tex };
}

export function drawOrderBoard(canvas, tex, boardState) {
  const ctx = canvas.getContext('2d');
  const {
    orderBoard = [],
    activeOrderSlot = null,
    orderCooldowns = [0, 0, 0],
    hasUnseenOrders = false,
    pricePerPotato = 10,
    getReqLabel = () => 'Patate pelate',
  } = boardState || {};

  const hasActive =
    activeOrderSlot !== null &&
    activeOrderSlot !== undefined &&
    activeOrderSlot >= 0 &&
    !!orderBoard[activeOrderSlot];
  const maxCooldown = Math.max(0, ...orderCooldowns.map((c) => c || 0));
  const waitSec = Math.ceil(maxCooldown);

  // Deep teal-slate cozy monitor background
  ctx.fillStyle = '#111b26';
  ctx.fillRect(0, 0, 512, 320);

  // Subtle CRT scanlines
  ctx.fillStyle = 'rgba(120, 215, 225, 0.035)';
  for (let y = 0; y < 320; y += 6) {
    ctx.fillRect(0, y, 512, 2);
  }

  // Header bar
  ctx.fillStyle = '#1b3042';
  ctx.fillRect(12, 12, 488, 42);
  ctx.fillStyle = '#7ef2e6';
  ctx.font = '700 19px Fredoka, sans-serif';
  ctx.textAlign = 'left';
  const headerTitle =
    waitSec > 0
      ? '🚀 NUOVE MISSIONI IN ARRIVO'
      : hasActive
        ? '📋 MISSIONE ATTIVA'
        : '📋 SCEGLI UNA MISSIONE (3)';
  ctx.fillText(headerTitle, 24, 39);

  // Big bright Exclamation Mark (!) Alert Badge on the screen when 3 missions are waiting to be picked!
  if (hasUnseenOrders && !hasActive && waitSec <= 0) {
    ctx.fillStyle = '#ff6b4a';
    ctx.beginPath();
    ctx.arc(366, 33, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fff5d6';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 20px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('!', 366, 40);

    ctx.fillStyle = '#ffd56b';
    ctx.font = '800 15px Nunito, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('NUOVI ORDINI!', 386, 39);
  } else {
    ctx.fillStyle = '#f8c86a';
    ctx.font = '700 15px Nunito, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`₡${formatCredits(pricePerPotato)} / patata`, 488, 38);
  }

  const tierMeta = [
    { label: '⚡ RAPIDO', color: '#6be5ce', bg: 'rgba(107, 229, 206, 0.14)' },
    { label: '🌟 RARO', color: '#dda8ff', bg: 'rgba(192, 130, 255, 0.16)' },
    { label: '👑 VIP', color: '#ffd56b', bg: 'rgba(247, 201, 102, 0.15)' },
  ];

  const topY = 64;
  const cardH = 212;

  if (waitSec > 0) {
    // Post-completion cargo arrival banner (all 3 missions docking together!)
    const boxX = 36;
    const boxW = 440;
    ctx.fillStyle = '#172534';
    ctx.fillRect(boxX, topY, boxW, cardH);
    ctx.strokeStyle = '#ffd56b';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(boxX, topY, boxW, cardH);

    ctx.font = '44px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🚀', 256, topY + 66);

    ctx.fillStyle = '#ffd56b';
    ctx.font = '700 20px Fredoka, sans-serif';
    ctx.fillText('CARICO SPAZIALE IN ARRIVO', 256, topY + 104);

    ctx.fillStyle = '#b7d4e2';
    ctx.font = '700 15px Nunito, sans-serif';
    ctx.fillText(`Tutte e 3 le nuove missioni riappariranno tra ${waitSec}s...`, 256, topY + 132);

    const pct = Math.max(0, Math.min(1, 1 - maxCooldown / 6.0));
    ctx.fillStyle = '#0b141d';
    ctx.fillRect(boxX + 40, topY + 156, boxW - 80, 16);
    ctx.fillStyle = '#6be5ce';
    ctx.fillRect(boxX + 40, topY + 156, (boxW - 80) * pct, 16);

    ctx.fillStyle = '#8cb6c4';
    ctx.font = '700 13.5px Nunito, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Missione completata! Prepara altre patate per il prossimo carico', 256, 300);
  } else if (hasActive) {
    // === SINGLE LOCKED-IN ACTIVE MISSION (the other 2 disappeared!) ===
    const ord = orderBoard[activeOrderSlot];
    const meta = tierMeta[activeOrderSlot] || tierMeta[0];
    const boxX = 36;
    const boxW = 440;

    ctx.fillStyle = meta.bg;
    ctx.fillRect(boxX, topY, boxW, cardH);
    ctx.strokeStyle = meta.color;
    ctx.lineWidth = 3;
    ctx.strokeRect(boxX, topY, boxW, cardH);

    // Tier label + IN CORSO pill
    ctx.fillStyle = meta.color;
    ctx.font = '800 15px Nunito, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(meta.label, boxX + 16, topY + 26);

    ctx.fillStyle = meta.color;
    ctx.fillRect(boxX + boxW - 92, topY + 10, 76, 20);
    ctx.fillStyle = '#0e1922';
    ctx.font = '800 11.5px Nunito, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('IN CORSO', boxX + boxW - 54, topY + 24);

    // Client icon + name
    ctx.font = '34px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(ord.icon, 256, topY + 66);

    ctx.fillStyle = '#ffffff';
    ctx.font = '700 19px Fredoka, sans-serif';
    ctx.fillText(ord.client, 256, topY + 94);

    // Requirement label
    const req = getReqLabel(ord);
    ctx.fillStyle = '#b7d4e2';
    ctx.font = '700 13.5px Nunito, sans-serif';
    ctx.fillText(`Richiesta: ${req}`, 256, topY + 116);

    // Progress number
    ctx.fillStyle = '#ffd573';
    ctx.font = '700 26px Fredoka, sans-serif';
    ctx.fillText(`${ord.delivered} / ${ord.required}`, 256, topY + 148);

    // Wide progress bar
    const pct = Math.min(1, ord.delivered / Math.max(1, ord.required));
    ctx.fillStyle = '#0c1620';
    ctx.fillRect(boxX + 36, topY + 158, boxW - 72, 13);
    ctx.fillStyle = meta.color;
    ctx.fillRect(boxX + 36, topY + 158, (boxW - 72) * pct, 13);

    // Bonus reward
    ctx.fillStyle = '#f8c86a';
    ctx.font = '800 16px Fredoka, sans-serif';
    ctx.fillText(`Bonus Completamento: +₡${formatCredits(ord.bonusReward)}`, 256, topY + 196);

    // Footer
    ctx.fillStyle = '#8cb6c4';
    ctx.font = '700 13.5px Nunito, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Completa questa missione per far riapparire tutte e 3 le missioni!', 256, 300);
  } else {
    // === ALL 3 MISSIONS VISIBLE FOR SELECTION ===
    const cardW = 156;
    const startX = 12;
    const gap = 10;

    for (let i = 0; i < 3; i++) {
      const x = startX + i * (cardW + gap);
      const ord = orderBoard[i];
      const meta = tierMeta[i];

      // Card box
      ctx.fillStyle = '#172534';
      ctx.fillRect(x, topY, cardW, cardH);
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x, topY, cardW, cardH);

      // Tier label
      ctx.fillStyle = meta.color;
      ctx.font = '800 13px Nunito, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(meta.label, x + 9, topY + 21);

      if (ord) {
        // Client icon & name
        ctx.font = '28px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ord.icon, x + cardW / 2, topY + 66);

        ctx.fillStyle = '#ffffff';
        ctx.font = '700 13px Fredoka, sans-serif';
        const shortClient = ord.client.length > 18 ? `${ord.client.slice(0, 17)}…` : ord.client;
        ctx.fillText(shortClient, x + cardW / 2, topY + 90);

        // Requirement label
        const req = getReqLabel(ord);
        const shortReq = req.length > 18 ? `${req.slice(0, 17)}…` : req;
        ctx.fillStyle = '#b7d4e2';
        ctx.font = '700 11.5px Nunito, sans-serif';
        ctx.fillText(shortReq, x + cardW / 2, topY + 112);

        // Progress number
        ctx.fillStyle = '#ffd573';
        ctx.font = '700 22px Fredoka, sans-serif';
        ctx.fillText(`${ord.delivered} / ${ord.required}`, x + cardW / 2, topY + 142);

        // Progress bar
        const pct = Math.min(1, ord.delivered / Math.max(1, ord.required));
        ctx.fillStyle = '#0c1620';
        ctx.fillRect(x + 12, topY + 152, cardW - 24, 11);
        ctx.fillStyle = meta.color;
        ctx.fillRect(x + 12, topY + 152, (cardW - 24) * pct, 11);

        // Bonus reward
        ctx.fillStyle = '#f8c86a';
        ctx.font = '800 14px Fredoka, sans-serif';
        ctx.fillText(`+₡${formatCredits(ord.bonusReward)}`, x + cardW / 2, topY + 193);
      }
    }

    // Footer
    ctx.fillStyle = '#8cb6c4';
    ctx.font = '700 13.5px Nunito, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Mani vuote sulla stazione o [B]: scegli 1 missione da attivare', 256, 300);
  }

  tex.needsUpdate = true;
}
