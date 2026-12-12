// Centralized game state: Long-form rebalanced 70-upgrade economy (5 Progression Eras),
// 5 cosmic potato varieties, 8 shelf trophies, clean credits formatting, and debounced persistence

const SAVE_KEY = 'patate_in_orbita_save_v2';

export function formatCredits(n) {
  const num = Math.floor(Number(n) || 0);
  if (num >= 1_000_000_000) return `${(num / 1_000_000_000).toFixed(2)}B`;
  if (num >= 10_000_000) return `${(num / 1_000_000).toFixed(1)}M`;
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(2)}M`;
  if (num >= 100_000) return `${(num / 1_000).toFixed(1)}K`;
  if (num >= 10_000) return `${(num / 1_000).toFixed(2)}K`;
  return num.toLocaleString('it-IT');
}

export const SECTORS = [
  {
    id: 'black_hole',
    roman: 'I',
    name: 'Orbita del Buco Nero',
    subtitle: 'Orizzonte degli eventi dorato e gigante gassoso ad anelli',
    accent: '#f7c966',
    ambientSky: 0xb8c8ff,
    ambientGround: 0x6b4b38,
    dirColor: 0xc2a8ff,
    sectorCreditBonus: 1.0,
  },
  {
    id: 'emerald_nebula',
    roman: 'II',
    name: 'Nebulosa Smeraldo',
    subtitle: 'Cristalli bioluminescenti, pianeti gemelli di giada e portale antico',
    accent: '#5df5c8',
    ambientSky: 0x8ef5dc,
    ambientGround: 0x3b5c54,
    dirColor: 0x62f2c5,
    sectorCreditBonus: 1.35,
  },
  {
    id: 'crimson_supernova',
    roman: 'III',
    name: 'Supernova Cremisi',
    subtitle: 'Pulsar a raggi relativistici e mondo vulcanico incandescente',
    accent: '#ff8a5b',
    ambientSky: 0xffb399,
    ambientGround: 0x6b3a2e,
    dirColor: 0xff7b4d,
    sectorCreditBonus: 1.8,
  },
  {
    id: 'diamond_rings',
    roman: 'IV',
    name: 'Anelli di Diamante',
    subtitle: 'Gigante di ghiaccio triplo, comete gelate e anello Dyson artico',
    accent: '#8cdfff',
    ambientSky: 0xbce8ff,
    ambientGround: 0x3d556e,
    dirColor: 0x8ee2ff,
    sectorCreditBonus: 2.4,
  },
  {
    id: 'golden_cradle',
    roman: 'V',
    name: 'Culla Dorata',
    subtitle: 'Galassie gemelle in fusione e Sfera di Dyson celeste',
    accent: '#ffe082',
    ambientSky: 0xffe4b8,
    ambientGround: 0x634b3c,
    dirColor: 0xffd578,
    sectorCreditBonus: 3.2,
  },
];

// Exclusive Post-Rebirth Prestige Skill Tree (Grand 25-Node, 6-Tier Cosmic Constellation!)
export const PRESTIGE_TREE = {
  // === TIER 0: ORIGINE ===
  cosmicAwakening: {
    id: 'cosmicAwakening',
    name: 'Risveglio Cosmico',
    icon: '✦',
    branch: 'core',
    parent: null,
    x: 50,
    y: 7,
    maxLevel: 3,
    costs: [1, 2, 4],
    values: [1.0, 1.5, 2.25, 3.4],
    desc: 'Infonde energia del wormhole nel magazzino: moltiplica TUTTI i crediti permanentemente.',
    formatValue: (v) => `x${v.toFixed(2)} crediti`,
  },

  // === TIER 1: I 3 RAMI PRINCIPALI ===
  astralBlade: {
    id: 'astralBlade',
    name: 'Lama Astrale',
    icon: '🔪',
    branch: 'blade',
    parent: 'cosmicAwakening',
    x: 20,
    y: 22,
    maxLevel: 3,
    costs: [2, 4, 7],
    values: [1.0, 1.16, 1.34, 1.56],
    desc: 'Allarga permanentemente il taglio del tuo pelapatate fin dal primo secondo di ogni settore.',
    formatValue: (v) => `+${Math.round((v - 1) * 100)}% raggio`,
  },
  starMagnet: {
    id: 'starMagnet',
    name: 'Attrazione Stellare',
    icon: '🌠',
    branch: 'cosmos',
    parent: 'cosmicAwakening',
    x: 50,
    y: 22,
    maxLevel: 3,
    costs: [2, 4, 7],
    values: [0, 0.08, 0.17, 0.28],
    desc: 'Attira permanentemente più patate Lunari, Dorate, Nebulosa e Solari in ogni settore.',
    formatValue: (v) => `+${Math.round(v * 100)}% rare`,
  },
  warpBoots: {
    id: 'warpBoots',
    name: 'Stivali Gravitazionali',
    icon: '🥾',
    branch: 'empire',
    parent: 'cosmicAwakening',
    x: 80,
    y: 22,
    maxLevel: 3,
    costs: [2, 4, 7],
    values: [0, 2, 5, 9],
    desc: 'Aggiunge capacità mani permanente e +12% velocità di camminata per livello.',
    formatValue: (v, lvl) => `+${v} mani, +${lvl * 12}% vel.`,
  },

  // === TIER 2: 6 NODI DI SPECIALIZZAZIONE ===
  sixthSense: {
    id: 'sixthSense',
    name: 'Sesto Senso',
    icon: '👁️',
    branch: 'blade',
    parent: 'astralBlade',
    x: 10,
    y: 38,
    maxLevel: 3,
    costs: [3, 6, 10],
    values: [0, 2, 4, 6],
    desc: 'Riduce permanentemente la percentuale di buccia richiesta per completare ogni patata.',
    formatValue: (v) => `-${v}% soglia`,
  },
  siderealWrist: {
    id: 'siderealWrist',
    name: 'Polso Siderale',
    icon: '✨',
    branch: 'blade',
    parent: 'astralBlade',
    x: 28,
    y: 38,
    maxLevel: 3,
    costs: [3, 6, 10],
    values: [1.0, 1.35, 1.8, 2.45],
    desc: 'La tua maestria manuale rende ogni patata pelata un capolavoro: aumenta il valore di vendita.',
    formatValue: (v) => `x${v.toFixed(2)} valore`,
  },
  eventEcho: {
    id: 'eventEcho',
    name: 'Eco degli Eventi',
    icon: '🌌',
    branch: 'cosmos',
    parent: 'starMagnet',
    x: 42,
    y: 38,
    maxLevel: 3,
    costs: [3, 6, 10],
    values: [1.0, 1.35, 1.75, 2.25],
    desc: 'Potenzia durata e ricompense di tutti gli Eventi Spaziali fuori dalle vetrate.',
    formatValue: (v) => `x${v.toFixed(2)} eventi`,
  },
  primordialSeed: {
    id: 'primordialSeed',
    name: 'Seme Primordiale',
    icon: '🌱',
    branch: 'cosmos',
    parent: 'starMagnet',
    x: 58,
    y: 38,
    maxLevel: 4,
    costs: [3, 6, 11, 18],
    values: [0, 600, 3500, 18000, 80000],
    desc: 'Ti permette di iniziare ogni nuovo settore con un gruzzolo di Crediti già pronti.',
    formatValue: (v) => `₡ ${formatCredits(v)}`,
  },
  hyperCrankMastery: {
    id: 'hyperCrankMastery',
    name: 'Manovella Iper-Fluida',
    icon: '⚙️',
    branch: 'empire',
    parent: 'warpBoots',
    x: 72,
    y: 38,
    maxLevel: 3,
    costs: [3, 6, 10],
    values: [1.0, 1.45, 2.0, 2.75],
    desc: 'Accelera permanentemente la manovella manuale e il motore automatico Spara-Patate.',
    formatValue: (v) => `x${v.toFixed(2)} velocità`,
  },
  droneProtocol: {
    id: 'droneProtocol',
    name: 'Protocollo Droni',
    icon: '🛸',
    branch: 'empire',
    parent: 'warpBoots',
    x: 90,
    y: 38,
    maxLevel: 3,
    costs: [3, 6, 10],
    values: [1.0, 1.35, 1.75, 2.25],
    desc: 'Rende i tuoi Droni 3D molto più rapidi nel trasporto vasca e nelle spedizioni.',
    formatValue: (v) => `x${v.toFixed(2)} droni`,
  },

  // === TIER 3: 7 NODI AVANZATI ===
  hydroResonance: {
    id: 'hydroResonance',
    name: 'Risonanza Idrica',
    icon: '💧',
    branch: 'blade',
    parent: 'sixthSense',
    x: 8,
    y: 54,
    maxLevel: 3,
    costs: [4, 8, 13],
    values: [0, 4, 9, 15],
    desc: 'Amplia permanentemente la Vasca d’Acqua (+4/+9/+15) e ammorbidisce subito parte della buccia!',
    formatValue: (v, lvl) => `+${v} vasca, +${lvl * 8}% pre-pela`,
  },
  surgicalFlow: {
    id: 'surgicalFlow',
    name: 'Flusso Chirurgico',
    icon: '⚡',
    branch: 'blade',
    parent: 'siderealWrist',
    x: 22,
    y: 54,
    maxLevel: 3,
    costs: [4, 8, 13],
    values: [0, 0.14, 0.28, 0.45],
    desc: 'Aumenta permanentemente la probabilità di passate critiche ultra-ampie mentre peli a mano.',
    formatValue: (v) => `+${Math.round(v * 100)}% critici`,
  },
  solarAlchemy: {
    id: 'solarAlchemy',
    name: 'Alchimia Solare',
    icon: '☀️',
    branch: 'cosmos',
    parent: 'eventEcho',
    x: 36,
    y: 54,
    maxLevel: 3,
    costs: [5, 9, 15],
    values: [1.0, 1.4, 1.9, 2.6],
    desc: 'Moltiplica permanentemente il valore di tutte le patate Cosmiche (Lunari, Dorate, Nebulosa, Solari)!',
    formatValue: (v) => `x${v.toFixed(2)} rare`,
  },
  cosmicHarvest: {
    id: 'cosmicHarvest',
    name: 'Raccolto Cosmico',
    icon: '🪐',
    branch: 'cosmos',
    parent: 'eventEcho',
    x: 50,
    y: 54,
    maxLevel: 3,
    costs: [5, 9, 15],
    values: [0, 0.16, 0.34, 0.55],
    desc: 'Aggiunge probabilità permanente di estrarre 2 o 3 patate in un colpo solo dallo Spara-Patate!',
    formatValue: (v) => `+${Math.round(v * 100)}% doppie`,
  },
  wormholeVault: {
    id: 'wormholeVault',
    name: 'Caveau Wormhole',
    icon: '🏦',
    branch: 'cosmos',
    parent: 'primordialSeed',
    x: 64,
    y: 54,
    maxLevel: 3,
    costs: [5, 9, 15],
    values: [0, 45, 220, 950],
    desc: 'Genera dividendi cosmici passivi ogni 5 secondi fin dall’inizio di ogni nuovo settore!',
    formatValue: (v) => `+₡${formatCredits(v)}/5s base`,
  },
  titanReach: {
    id: 'titanReach',
    name: 'Braccia Orbitali',
    icon: '🦾',
    branch: 'empire',
    parent: 'hyperCrankMastery',
    x: 78,
    y: 54,
    maxLevel: 3,
    costs: [4, 8, 13],
    values: [0, 12, 26, 48],
    desc: 'Aumenta permanentemente la capienza di Vassoio & Container Pelate e +0.8m/liv di portata!',
    formatValue: (v, lvl) => `+${v} cap., +${(lvl * 0.8).toFixed(1)}m`,
  },
  expressConvoy: {
    id: 'expressConvoy',
    name: 'Convoglio Espresso',
    icon: '🚀',
    branch: 'empire',
    parent: 'droneProtocol',
    x: 92,
    y: 54,
    maxLevel: 3,
    costs: [5, 9, 15],
    values: [0, 0.18, 0.38, 0.65],
    desc: 'Aumenta permanentemente la probabilità e l’entità delle Mance Galattiche alle spedizioni!',
    formatValue: (v) => `+${Math.round(v * 100)}% mance`,
  },

  // === TIER 4: 5 NODI MAESTRI ===
  quantumSlice: {
    id: 'quantumSlice',
    name: 'Taglio Quantico',
    icon: '💎',
    branch: 'blade',
    parent: 'surgicalFlow',
    x: 15,
    y: 71,
    maxLevel: 3,
    costs: [7, 13, 21],
    values: [0, 0.2, 0.38, 0.6],
    desc: 'Ogni patata che peli a mano ha probabilità di sdoppiarsi magicamente nel container pelate!',
    formatValue: (v) => `${Math.round(v * 100)}% doppia`,
  },
  diamondEdge: {
    id: 'diamondEdge',
    name: 'Filo di Diamante',
    icon: '🔷',
    branch: 'cosmos',
    parent: 'solarAlchemy',
    x: 33,
    y: 71,
    maxLevel: 3,
    costs: [7, 13, 21],
    values: [0, 0.12, 0.25, 0.4],
    desc: 'Ogni patata rara ha probabilità extra permanente di brillare come Patata Diamante (x2 valore)!',
    formatValue: (v) => `+${Math.round(v * 100)}% diamante`,
  },
  starHeart: {
    id: 'starHeart',
    name: 'Cuore di Stella',
    icon: '🌟',
    branch: 'cosmos',
    parent: 'cosmicHarvest',
    x: 50,
    y: 71,
    maxLevel: 3,
    costs: [8, 15, 25],
    values: [1.0, 1.8, 3.0, 5.0],
    desc: 'Un frammento di stella pura: moltiplicatore globale Crediti permanente colossale!',
    formatValue: (v) => `x${v.toFixed(1)} globale`,
  },
  prestigeOverflow: {
    id: 'prestigeOverflow',
    name: 'Risonanza Prestigio',
    icon: '🌀',
    branch: 'cosmos',
    parent: 'wormholeVault',
    x: 67,
    y: 71,
    maxLevel: 3,
    costs: [8, 15, 24],
    values: [1.0, 1.3, 1.65, 2.1],
    desc: 'Amplifica il Nucleo Warp: ottieni fino a +110% Punti Prestigio ✦ extra in tutti i futuri Rebirth!',
    formatValue: (v) => `x${v.toFixed(2)} punti ✦`,
  },
  galacticEmpire: {
    id: 'galacticEmpire',
    name: 'Impero Galattico',
    icon: '👑',
    branch: 'empire',
    parent: 'expressConvoy',
    x: 85,
    y: 71,
    maxLevel: 3,
    costs: [7, 13, 22],
    values: [1.0, 1.6, 2.4, 3.5],
    desc: 'Moltiplica i bonus di tutti gli ordini e sconta tutti i 70 potenziamenti normali fino al -30%!',
    formatValue: (v, lvl) => `x${v.toFixed(1)} ord., -${lvl * 10}% costi`,
  },

  // === TIER 5: I 3 APICI LEGGENDARI ===
  bladeOfEternity: {
    id: 'bladeOfEternity',
    name: 'Lama dell’Eternità',
    icon: '⚔️',
    branch: 'blade',
    parent: 'quantumSlice',
    x: 20,
    y: 89,
    maxLevel: 3,
    costs: [14, 24, 38],
    values: [1.0, 1.45, 2.1, 3.0],
    desc: 'L’apice della Via della Lama: raggio taglio supremo e valore delle patate pelate a mano fino a x3.0!',
    formatValue: (v) => `x${v.toFixed(2)} maestria`,
  },
  architectOfWorlds: {
    id: 'architectOfWorlds',
    name: 'Architetto dei Mondi',
    icon: '🌠',
    branch: 'cosmos',
    parent: 'starHeart',
    x: 50,
    y: 89,
    maxLevel: 3,
    costs: [16, 28, 45],
    values: [1.0, 2.2, 4.5, 9.0],
    desc: 'Il potere supremo del Cosmo: moltiplicatore universale fino a x9.0 e durata Eventi Spaziali raddoppiata!',
    formatValue: (v) => `x${v.toFixed(1)} universale`,
  },
  sovereignOfOrbit: {
    id: 'sovereignOfOrbit',
    name: 'Sovrano dell’Orbita',
    icon: '🏆',
    branch: 'empire',
    parent: 'galacticEmpire',
    x: 80,
    y: 89,
    maxLevel: 3,
    costs: [14, 24, 38],
    values: [1.0, 1.8, 2.8, 4.2],
    desc: 'Dominio totale sull’economia galattica: ordini fino a x4.2, +15 mani extra e ulteriore -20% costi!',
    formatValue: (v, lvl) => `x${v.toFixed(1)} ord., +${lvl * 5} mani`,
  },
};

export const CUSTOMIZATION_CATALOG = {
  themes: [
    {
      id: 'warm_wood',
      name: 'Legno Caldo',
      icon: '🪵',
      cost: 0,
      desc: 'Il classico magazzino orbitale caldo in noce, ottone e lampade ambrate.',
      swatch: ['#9e6d43', '#3b4454', '#d9a24c'],
      colors: {
        wallPaint: 0x3b4454,
        wallWarmPanel: 0x524c48,
        steel: 0x2c3340,
        steelLight: 0x566475,
        brass: 0xd9a24c,
        woodTint: 0xffffff,
        floorTint: 0xffffff,
        lampShade: 0x395863,
        bulbColor: 0xfff3d4,
        bulbEmissive: 0xffc66e,
        pointLight: 0xffcf8f,
      },
    },
    {
      id: 'cyber_neon',
      name: 'Cyber-Neon',
      icon: '⚡',
      cost: 2500,
      desc: 'Scafo indaco notturno, accenti ciano-magenta e luci al neon da stazione futuristica.',
      swatch: ['#1b1e38', '#3cf2ff', '#d45bff'],
      colors: {
        wallPaint: 0x1b2038,
        wallWarmPanel: 0x241d3d,
        steel: 0x181c2b,
        steelLight: 0x323b59,
        brass: 0x4ae8ff,
        woodTint: 0x7b89ad,
        floorTint: 0x7588b8,
        lampShade: 0x2b1c47,
        bulbColor: 0xd8f8ff,
        bulbEmissive: 0x45e8ff,
        pointLight: 0x99dfff,
      },
    },
    {
      id: 'botanical',
      name: 'Serra Botanica',
      icon: '🌿',
      cost: 6500,
      desc: 'Pareti verde salvia, legno chiaro luminoso, rame caldo e atmosfera da serra nello spazio.',
      swatch: ['#3f6957', '#d8b484', '#c97851'],
      colors: {
        wallPaint: 0x36574a,
        wallWarmPanel: 0x4d6b58,
        steel: 0x2a3b34,
        steelLight: 0x5d7a6c,
        brass: 0xd68952,
        woodTint: 0xffe8c9,
        floorTint: 0xd6e8d4,
        lampShade: 0x2c5c43,
        bulbColor: 0xfff8df,
        bulbEmissive: 0xffd584,
        pointLight: 0xffe4b0,
      },
    },
    {
      id: 'lunar_minimal',
      name: 'Base Lunare',
      icon: '🌙',
      cost: 18000,
      desc: 'Pannelli bianchi ceramici, titanio argento e illuminazione pulita da laboratorio spaziale.',
      swatch: ['#dfe8f2', '#70849c', '#74d2ff'],
      colors: {
        wallPaint: 0xc8d3e0,
        wallWarmPanel: 0xb0bfcf,
        steel: 0x4b586b,
        steelLight: 0x8d9eb3,
        brass: 0xdbe6f2,
        woodTint: 0xd4dfeb,
        floorTint: 0xb8c8db,
        lampShade: 0xd8e2ec,
        bulbColor: 0xf4fbff,
        bulbEmissive: 0xb8e6ff,
        pointLight: 0xdeeeff,
      },
    },
  ],
  watches: [
    {
      id: 'retro_brass',
      name: 'Ottone Vintage',
      icon: '⌚',
      cost: 0,
      desc: 'Cinturino in pelle calda, cassa in ottone lucido e quadrante crema classico.',
      swatch: ['#4b3326', '#dca44c', '#f9f3e3'],
      colors: { strap: 0x4b3326, bezel: 0xdca44c, dial: 0xf9f3e3, hand: 0x3b2618, emissive: 0x000000, emInt: 0 },
    },
    {
      id: 'astro_chrono',
      name: 'Crono Spaziale',
      icon: '🛰️',
      cost: 450,
      desc: 'Cinturino blu notte, acciaio satinato e lancette ciano luminose al buio.',
      swatch: ['#1e3050', '#c8d6e5', '#152338'],
      colors: { strap: 0x1e3050, bezel: 0xc8d6e5, dial: 0x152338, hand: 0x6bf5ff, emissive: 0x2499b8, emInt: 0.9 },
    },
    {
      id: 'emerald_gold',
      name: 'Smeraldo & Oro',
      icon: '💚',
      cost: 2200,
      desc: 'Pelle verde foresta, ghiera in oro puro e quadrante smeraldo elegante.',
      swatch: ['#1e4d3a', '#f2c14e', '#176e52'],
      colors: { strap: 0x1e4d3a, bezel: 0xf2c14e, dial: 0x176e52, hand: 0xffe88c, emissive: 0x266b4e, emInt: 0.35 },
    },
    {
      id: 'cyber_pulse',
      name: 'Neon Pulse',
      icon: '🔮',
      cost: 6800,
      desc: 'Titanio nero opaco con quadrante olografico viola e lancette neon fluorescenti.',
      swatch: ['#1c1e26', '#8d52ff', '#120e1f'],
      colors: { strap: 0x1c1e26, bezel: 0x8d52ff, dial: 0x120e1f, hand: 0xff6be6, emissive: 0x8024c9, emInt: 1.1 },
    },
    {
      id: 'solar_crown',
      name: 'Corona Solare',
      icon: '👑',
      cost: 22000,
      desc: 'Edizione leggendaria in oro rosa, pelle bordeaux e quadrante dorato radioso.',
      swatch: ['#5c1e28', '#f5a97f', '#ffe8a8'],
      colors: { strap: 0x5c1e28, bezel: 0xf5a97f, dial: 0xffe8a8, hand: 0x7a2b14, emissive: 0xb87620, emInt: 0.45 },
    },
  ],
  sleeves: [
    {
      id: 'flannel_red',
      name: 'Flanella Rossa',
      icon: '🧣',
      cost: 0,
      desc: 'La classica camicia di flanella a quadri rossa arrotolata con polsino crema.',
      swatch: ['#a84c3c', '#2a1a1c', '#ebd8bb'],
      style: { base: '#a84c3c', stripeA: 'rgba(42,26,28,0.28)', stripeB: 'rgba(246,212,162,0.24)', cuff: 0xebd8bb },
    },
    {
      id: 'space_suit',
      name: 'Tuta Orbitale',
      icon: '👨‍🚀',
      cost: 800,
      desc: 'Manica bianca da astronauta con bande arancio-blu e polsino in titanio.',
      swatch: ['#e8eef5', '#e87638', '#2c4875'],
      style: { base: '#e4ebf2', stripeA: 'rgba(44,72,117,0.34)', stripeB: 'rgba(232,118,56,0.55)', cuff: 0x425166 },
    },
    {
      id: 'emerald_knit',
      name: 'Maglione Smeraldo',
      icon: '🧶',
      cost: 3200,
      desc: 'Morbido maglione a maglia intrecciata verde petrolio con bordi chiari.',
      swatch: ['#23665b', '#164039', '#d8f0e6'],
      style: { base: '#23665b', stripeA: 'rgba(15,48,42,0.32)', stripeB: 'rgba(180,242,224,0.22)', cuff: 0xd8f0e6 },
    },
    {
      id: 'royal_nebula',
      name: 'Giacca Nebulosa',
      icon: '✨',
      cost: 12000,
      desc: 'Uniforme da capitano spaziale viola cosmico con fili d’oro intrecciati.',
      swatch: ['#3c2263', '#f7c966', '#211338'],
      style: { base: '#3c2263', stripeA: 'rgba(25,12,48,0.42)', stripeB: 'rgba(247,201,102,0.48)', cuff: 0xdca44c },
    },
  ],
  decor: [
    {
      id: 'fairy_lights',
      name: 'Lucine Calde',
      icon: '✨',
      cost: 650,
      desc: 'Un filo di lucine calde e accoglienti appeso sopra tutta la vetrata panoramica.',
    },
    {
      id: 'window_plants',
      name: 'Piantine sul Davanzale',
      icon: '🪴',
      cost: 1400,
      desc: 'Tre nuove piantine spaziali in vasetti di terracotta e ceramica lungo il davanzale.',
    },
    {
      id: 'space_posters',
      name: 'Poster Spaziali Vintage',
      icon: '🖼️',
      cost: 2400,
      desc: 'Due poster galattici illustrati incorniciati sulle pareti laterali del magazzino.',
    },
    {
      id: 'neon_sign',
      name: 'Insegna Neon Orbitale',
      icon: '🪧',
      cost: 5500,
      desc: 'Insegna luminosa “ORBITAL SPUD BAR” montata sopra la porta stagna sud.',
    },
    {
      id: 'holo_globe',
      name: 'Ologramma Galattico',
      icon: '🪐',
      cost: 14000,
      desc: 'Un piccolo proiettore in ottone sul davanzale che fa fluttuare un pianeta olografico rotante.',
    },
  ],
};

export const ORDER_TIERS = {
  quick: { id: 'quick', label: '⚡ ORDINE RAPIDO', badgeClass: 'tier-quick', bonusMult: 1.0 },
  special: { id: 'special', label: '🌟 RICHIESTA RARA', badgeClass: 'tier-special', bonusMult: 2.75 },
  vip: { id: 'vip', label: '👑 CONTRATTO VIP', badgeClass: 'tier-vip', bonusMult: 2.25 },
};

const VIP_ORDER_CLIENTS = [
  { client: 'Ammiraglio della Flotta Stellare', icon: '👑', flavor: 'Banchetto di gala per 300 cadetti!' },
  { client: 'Gran Chef della Nebulosa', icon: '👨‍🍳', flavor: 'Servono solo patate di qualità stellare' },
  { client: 'Console di Orione', icon: '🏛️', flavor: 'Rifornimento diplomatico di alto rango' },
  { client: 'Principessa della Cometa', icon: '☄️', flavor: 'Festa orbitale con vista sulle stelle' },
  { client: 'Gilda dei Mercanti Solari', icon: '🌟', flavor: 'Carico prioritario per la capitale' },
];

const SPECIAL_ORDER_CLIENTS = [
  { client: 'Collezionista Cosmico', icon: '🔭', flavor: 'Cerca sapori rari da tutto l’universo' },
  { client: 'Bistrot Stellare 5 Stelle', icon: '✨', flavor: 'Piatto del giorno a base di patate rare' },
  { client: 'Alchimista di Saturno', icon: '⚗️', flavor: 'Ingredienti luminosi per una ricetta segreta' },
  { client: 'Osservatorio Quantico', icon: '🌌', flavor: 'Solo esemplari cosmici certificati!' },
];

export const UPGRADE_CATEGORIES = [
  { id: 'player', label: 'Giocatore', icon: '🧤' },
  { id: 'machines', label: 'Macchinari & Pelatura', icon: '⚙️' },
  { id: 'sales', label: 'Vendita & Ordini', icon: '🚀' },
];

export const DEFAULT_SETTINGS = {
  peelCamDistance: 0.74,
  lookSensitivity: 1.0,
  peelRotSensitivity: 1.0,
  invertY: false,
  fov: 64,
  sfxVolume: 0.85,
  musicEnabled: true,
  musicVolume: 0.45,
  shadows: true,
  graphicsQuality: 'auto', // 'auto' | 'low' | 'medium' | 'high'
  showFps: false,
  autoSaveIntervalMin: 2, // 1 | 2 | 5 minutes
};

// 5 Cosmic Potato Varieties (balanced rarity & payouts for long-form progression)
export const POTATO_VARIETIES = {
  normal: {
    id: 'normal',
    name: 'Patata Terrestre',
    icon: '🥔',
    mult: 1.0,
    skinHex: '#b27745',
    fleshHex: '#f7e2a4',
    sparkHex: 0xfff3b8,
  },
  lunar: {
    id: 'lunar',
    name: 'Patata Lunare',
    icon: '🌙',
    mult: 1.65,
    skinHex: '#7fa7c9',
    fleshHex: '#d6f0ff',
    sparkHex: 0x99e0ff,
  },
  golden: {
    id: 'golden',
    name: 'Patata Dorata',
    icon: '🌟',
    mult: 2.3,
    skinHex: '#d79e36',
    fleshHex: '#ffe885',
    sparkHex: 0xffe46b,
  },
  nebula: {
    id: 'nebula',
    name: 'Patata Nebulosa',
    icon: '🌌',
    mult: 3.2,
    skinHex: '#8d52b8',
    fleshHex: '#e6c2ff',
    sparkHex: 0xd999ff,
  },
  solar: {
    id: 'solar',
    name: 'Patata Solare',
    icon: '☀️',
    mult: 4.6,
    skinHex: '#db672c',
    fleshHex: '#ffd178',
    sparkHex: 0xffa64d,
  },
};

// 8 Distinct Physical 3D Shelf Trophies spanning Early -> Endgame
export const TROPHIES = [
  {
    id: 'first_peel',
    name: 'Primo Taglio',
    desc: 'Hai pelato la tua prima patata orbitale!',
    reqText: 'Pela la tua prima patata',
    progress: (s) => `${Math.min(1, s.totalPeeled)} / 1`,
    check: (s) => s.totalPeeled >= 1,
  },
  {
    id: 'first_order',
    name: 'Prima Spedizione',
    desc: 'Primo ordine galattico consegnato con successo.',
    reqText: 'Completa il tuo primo ordine galattico',
    progress: (s) => `${Math.min(1, s.ordersCompleted)} / 1`,
    check: (s) => s.ordersCompleted >= 1,
  },
  {
    id: 'cosmic_spud',
    name: 'Cacciatore Cosmico',
    desc: 'Hai pelato una rara Patata Cosmica o Dorata!',
    reqText: 'Pela una patata Lunare, Dorata, Nebulosa o Solare',
    progress: (s) => `${Math.min(1, s.totalCosmicPeeled)} / 1`,
    check: (s) => s.totalCosmicPeeled >= 1,
  },
  {
    id: 'peel_25',
    name: 'Maestro Pelatore',
    desc: 'Mani d’oro: 60 patate pelate a regola d’arte.',
    reqText: 'Pela 60 patate in totale',
    progress: (s) => `${Math.min(60, s.totalPeeled)} / 60`,
    check: (s) => s.totalPeeled >= 60,
  },
  {
    id: 'orders_10',
    name: 'Corriere Stellare',
    desc: '20 equipaggi spaziali sfamati con gusto!',
    reqText: 'Completa 20 ordini galattici',
    progress: (s) => `${Math.min(20, s.ordersCompleted)} / 20`,
    check: (s) => s.ordersCompleted >= 20,
  },
  {
    id: 'rich_1000',
    name: 'Mercante Orbitale',
    desc: 'Hai guadagnato 25.000 Crediti nella tua carriera.',
    reqText: 'Guadagna 25.000 Crediti totali',
    progress: (s) => `₡${formatCredits(Math.min(25000, s.lifetimeCredits))} / ₡25K`,
    check: (s) => s.lifetimeCredits >= 25000,
  },
  {
    id: 'upgrades_15',
    name: 'Ingegnere Spaziale',
    desc: '40 livelli di potenziamenti installati nel magazzino.',
    reqText: 'Acquista 40 livelli di potenziamenti',
    progress: (s) => `${Math.min(40, s.getTotalUpgradeLevels())} / 40`,
    check: (s) => s.getTotalUpgradeLevels() >= 40,
  },
  {
    id: 'drone_master',
    name: 'Flotta Automatizzata',
    desc: 'I tuoi droni lavorano in perfetta armonia nel magazzino!',
    reqText: 'Sblocca il Drone Trasporto Acqua o il Drone Spedizioni',
    progress: (s) =>
      s.getUpgradeLevel('autoTransfer') > 0 || s.getUpgradeLevel('autoShipDrone') > 0 ? '1 / 1' : '0 / 1',
    check: (s) => s.getUpgradeLevel('autoTransfer') > 0 || s.getUpgradeLevel('autoShipDrone') > 0,
  },
];

// =========================================================================
// REBALANCED 70-UPGRADE LONG-FORM PROGRESSION TREE (5 ERAS: ₡40 -> ₡12M)
// =========================================================================
export const UPGRADES = {
  // ======================= GIOCATORE (23 upgrades) =======================
  carryCapacity: {
    id: 'carryCapacity',
    category: 'player',
    name: 'Presa Multipla',
    icon: '🧺',
    maxLevel: 5,
    costs: [50, 160, 480, 1450, 4200],
    values: [1, 2, 3, 5, 7, 10],
    requires: null,
    desc: 'Permette di trasportare più patate contemporaneamente tra le braccia.',
    formatValue: (v) => `${v} ${v === 1 ? 'patata' : 'patate'}`,
  },
  moveSpeed: {
    id: 'moveSpeed',
    category: 'player',
    name: 'Stivali Leggeri',
    icon: '🥾',
    maxLevel: 5,
    costs: [45, 140, 420, 1250, 3600],
    values: [4.1, 4.6, 5.1, 5.7, 6.3, 7.0],
    requires: null,
    desc: 'Aumenta la velocità di camminata nel magazzino orbitale.',
    formatValue: (v) => `${Math.round((v / 4.1) * 100)}%`,
  },
  reachDistance: {
    id: 'reachDistance',
    category: 'player',
    name: 'Braccia Ergonomiche',
    icon: '🦾',
    maxLevel: 4,
    costs: [80, 260, 820, 2500],
    values: [3.2, 3.8, 4.4, 5.1, 5.9],
    requires: null,
    desc: 'Aumenta il raggio di interazione con macchine, vasca e cestelli.',
    formatValue: (v) => `${v.toFixed(1)}m`,
  },
  featherStep: {
    id: 'featherStep',
    category: 'player',
    name: 'Passo Piuma',
    icon: '🪶',
    maxLevel: 4,
    costs: [130, 410, 1300, 4100],
    values: [1.0, 1.05, 1.1, 1.16, 1.23],
    requires: { id: 'moveSpeed', level: 1 },
    desc: 'Rende partenza e arresto ultra-reattivi e aggiunge velocità extra.',
    formatValue: (v) => `+${Math.round((v - 1) * 100)}% agilità`,
  },
  quickHands: {
    id: 'quickHands',
    category: 'player',
    name: 'Mani Agili',
    icon: '⚡',
    maxLevel: 4,
    costs: [220, 700, 2200, 6800],
    values: [1.0, 1.16, 1.34, 1.56, 1.82],
    requires: { id: 'reachDistance', level: 1 },
    desc: 'Aumenta il ritmo della manovella manuale e la fluidità di raccolta.',
    formatValue: (v) => `${Math.round(v * 100)}%`,
  },
  pocketSatchel: {
    id: 'pocketSatchel',
    category: 'player',
    name: 'Borsello Orbitale',
    icon: '🎒',
    maxLevel: 4,
    costs: [340, 1050, 3300, 10200],
    values: [0, 2, 4, 7, 11],
    requires: { id: 'carryCapacity', level: 2 },
    desc: 'Una comoda tracolla spaziale che aggiunge spazio extra per le patate.',
    formatValue: (v) => `+${v} patate`,
  },
  sprintBoost: {
    id: 'sprintBoost',
    category: 'player',
    name: 'Propulsori Caviglia',
    icon: '💨',
    maxLevel: 4,
    costs: [380, 1200, 3800, 11500],
    values: [1.0, 1.25, 1.4, 1.56, 1.75],
    requires: { id: 'moveSpeed', level: 2 },
    desc: 'Tieni premuto SHIFT per scattare fluidamente tra le stazioni.',
    formatValue: (v) => (v <= 1.0 ? 'Bloccato' : `Sprint x${v.toFixed(2)}`),
  },
  wristGyro: {
    id: 'wristGyro',
    category: 'player',
    name: 'Polso Giroscopico',
    icon: '🧭',
    maxLevel: 4,
    costs: [540, 1750, 5600, 17500],
    values: [1.0, 1.07, 1.14, 1.22, 1.32],
    requires: { id: 'quickHands', level: 1 },
    desc: 'Stabilizza il polso aumentando l’ampiezza di ogni passata di pelatura.',
    formatValue: (v) => `+${Math.round((v - 1) * 100)}% taglio`,
  },
  magneticGloves: {
    id: 'magneticGloves',
    category: 'player',
    name: 'Guanti Magnetici',
    icon: '🧲',
    maxLevel: 4,
    costs: [680, 2150, 6900, 22000],
    values: [0.6, 1.2, 2.0, 3.0, 4.5],
    requires: { id: 'reachDistance', level: 2 },
    desc: 'Attira tutte le patate vicine sul pavimento quando ne raccogli una!',
    formatValue: (v) => `Raggio ${v.toFixed(1)}m`,
  },
  chefInstinct: {
    id: 'chefInstinct',
    category: 'player',
    name: 'Istinto da Chef',
    icon: '👨‍🍳',
    maxLevel: 4,
    costs: [1100, 3600, 11800, 38000],
    values: [0, 0.12, 0.24, 0.38, 0.55],
    requires: { id: 'quickHands', level: 2 },
    desc: 'Probabilità di eseguire un colpo critico di pelatura a raggio maggiorato!',
    formatValue: (v) => `${Math.round(v * 100)}% crit.`,
  },
  zenFocus: {
    id: 'zenFocus',
    category: 'player',
    name: 'Armonia Orbitale',
    icon: '🧘',
    maxLevel: 4,
    costs: [1450, 4800, 16000, 52000],
    values: [1.0, 1.1, 1.22, 1.36, 1.52],
    requires: { id: 'quickHands', level: 2 },
    desc: 'Bonus zen universale: aumenta tutti i crediti ottenuti.',
    formatValue: (v) => `+${Math.round((v - 1) * 100)}% crediti`,
  },
  gravBoots: {
    id: 'gravBoots',
    category: 'player',
    name: 'Stivali Gravitazionali',
    icon: '🪐',
    maxLevel: 4,
    costs: [1900, 6200, 20500, 66000],
    values: [1.0, 1.07, 1.14, 1.22, 1.32],
    requires: { id: 'sprintBoost', level: 1 },
    desc: 'Ammortizzazione magnetica che aumenta la velocità di camminata e sprint.',
    formatValue: (v) => `+${Math.round((v - 1) * 100)}% vel.`,
  },
  megaCarry: {
    id: 'megaCarry',
    category: 'player',
    name: 'Imbracatura Antigravità',
    icon: '🛸',
    maxLevel: 4,
    costs: [2600, 8500, 28000, 92000],
    values: [0, 4, 8, 14, 22],
    requires: { id: 'carryCapacity', level: 3 },
    desc: 'Sospende un campo antigravità sulle braccia aggiungendo capacità extra!',
    formatValue: (v) => `+${v} patate`,
  },
  ambidextrous: {
    id: 'ambidextrous',
    category: 'player',
    name: 'Ambidestro Spaziale',
    icon: '🙌',
    maxLevel: 4,
    costs: [3400, 11500, 38000, 125000],
    values: [1.0, 1.2, 1.44, 1.72, 2.05],
    requires: { id: 'wristGyro', level: 2 },
    desc: 'Coordinazione perfetta: moltiplica la velocità della manovella manuale.',
    formatValue: (v) => `x${v.toFixed(2)} manov.`,
  },
  zeroGToss: {
    id: 'zeroGToss',
    category: 'player',
    name: 'Lancio Zero-G',
    icon: '☄️',
    maxLevel: 4,
    costs: [4800, 16000, 52000, 170000],
    values: [0, 0.7, 1.4, 2.2, 3.2],
    requires: { id: 'reachDistance', level: 3 },
    desc: 'Aumenta ulteriormente il raggio di interazione in tutto il magazzino.',
    formatValue: (v) => `+${v.toFixed(1)}m`,
  },
  deepBreath: {
    id: 'deepBreath',
    category: 'player',
    name: 'Respiro Cosmico',
    icon: '🌌',
    maxLevel: 4,
    costs: [7500, 25000, 84000, 280000],
    values: [1.0, 1.12, 1.26, 1.42, 1.62],
    requires: { id: 'zenFocus', level: 2 },
    desc: 'Calma interstellare che moltiplica ancora tutti i crediti guadagnati.',
    formatValue: (v) => `+${Math.round((v - 1) * 100)}% crediti`,
  },
  chronoHands: {
    id: 'chronoHands',
    category: 'player',
    name: 'Mani Cronometriche',
    icon: '⏱️',
    maxLevel: 4,
    costs: [11000, 36000, 120000, 390000],
    values: [0.44, 0.35, 0.27, 0.2, 0.13],
    requires: { id: 'chefInstinct', level: 2 },
    desc: 'Accorcia drasticamente il tempo di arrivo della patata successiva in pelatura.',
    formatValue: (v) => `${v.toFixed(2)}s`,
  },
  quantumPockets: {
    id: 'quantumPockets',
    category: 'player',
    name: 'Tasche Quantiche',
    icon: '🌀',
    maxLevel: 4,
    costs: [18000, 62000, 210000, 680000],
    values: [0, 8, 16, 26, 40],
    requires: { id: 'megaCarry', level: 2 },
    desc: 'Micro-portali sulle maniche che moltiplicano la tua capacità di carico!',
    formatValue: (v) => `+${v} patate`,
  },
  cosmicStamina: {
    id: 'cosmicStamina',
    category: 'player',
    name: 'Riflessi Stellari',
    icon: '🌟',
    maxLevel: 3,
    costs: [28000, 98000, 340000],
    values: [1.0, 1.12, 1.25, 1.4],
    requires: { id: 'sprintBoost', level: 3 },
    desc: 'Aumenta ulteriormente velocità di movimento e precisione della pelatura.',
    formatValue: (v) => `x${v.toFixed(2)}`,
  },
  starlightAura: {
    id: 'starlightAura',
    category: 'player',
    name: 'Aura Stellare',
    icon: '💫',
    maxLevel: 4,
    costs: [45000, 155000, 520000, 1750000],
    values: [0, 0.05, 0.1, 0.16, 0.24],
    requires: { id: 'deepBreath', level: 2 },
    desc: 'La tua presenza irradia luce stellare: aumenta la chance di Patate Cosmiche rare!',
    formatValue: (v) => `+${Math.round(v * 100)}% rare`,
  },
  nebulaSprint: {
    id: 'nebulaSprint',
    category: 'player',
    name: 'Scatto Nebulosa',
    icon: '🌠',
    maxLevel: 4,
    costs: [68000, 230000, 780000, 2600000],
    values: [1.0, 1.12, 1.25, 1.4, 1.58],
    requires: { id: 'gravBoots', level: 3 },
    desc: 'Potenzia i propulsori rendendo lo sprint con SHIFT ancora più fluido.',
    formatValue: (v) => `x${v.toFixed(2)} sprint`,
  },
  titanArms: {
    id: 'titanArms',
    category: 'player',
    name: 'Braccia Titaniche',
    icon: '💪',
    maxLevel: 4,
    costs: [140000, 480000, 1650000, 5500000],
    values: [0, 15, 32, 55, 85],
    requires: { id: 'quantumPockets', level: 3 },
    desc: 'Forza orbitale assoluta: porta montagne intere di patate in un solo viaggio!',
    formatValue: (v) => `+${v} patate`,
  },
  astralMastery: {
    id: 'astralMastery',
    category: 'player',
    name: 'Maestria Astrale',
    icon: '👑',
    maxLevel: 4,
    costs: [320000, 1100000, 3800000, 12000000],
    values: [1.0, 1.2, 1.45, 1.75, 2.15],
    requires: { id: 'cosmicStamina', level: 3 },
    desc: 'Potenziamento supremo del giocatore: moltiplica crediti ed efficacia pelatura!',
    formatValue: (v) => `x${v.toFixed(2)} tutto`,
  },

  // ======================= MACCHINARI & PELATURA (24 upgrades) =======================
  peelerTier: {
    id: 'peelerTier',
    category: 'machines',
    name: 'Pelapatate Evoluto',
    icon: '🔪',
    maxLevel: 4,
    costs: [70, 290, 1150, 4800],
    values: [0.32, 0.42, 0.53, 0.66, 0.82],
    tierNames: ['Legno Classico', 'Acciaio Inox', 'Doppia Lama Oro', 'Lama Plasma Cozy', 'Sbucciatore Quantico'],
    requires: null,
    desc: 'Migliora il modello 3D del pelapatate con una lama più ampia e scorrevole.',
    formatValue: (v, lvl) => UPGRADES.peelerTier.tierNames[lvl] || `${Math.round(v * 100)}%`,
  },
  crankSpeed: {
    id: 'crankSpeed',
    category: 'machines',
    name: 'Ingranaggi Turbo',
    icon: '⚙️',
    maxLevel: 5,
    costs: [45, 145, 450, 1400, 4400],
    values: [0.54, 0.74, 0.98, 1.3, 1.72, 2.28],
    requires: null,
    desc: 'Riempie molto più in fretta la barra quando giri la manovella.',
    formatValue: (v) => `${Math.round((v / 0.54) * 100)}%`,
  },
  waterCapacity: {
    id: 'waterCapacity',
    category: 'machines',
    name: 'Vasca Espansa',
    icon: '💧',
    maxLevel: 4,
    costs: [60, 210, 720, 2400],
    values: [4, 7, 10, 14, 20],
    requires: null,
    desc: 'Aumenta quante patate possono stare contemporaneamente nella vasca d’acqua.',
    formatValue: (v) => `${v} patate`,
  },
  lubricantOil: {
    id: 'lubricantOil',
    category: 'machines',
    name: 'Olio Sintetico',
    icon: '🛢️',
    maxLevel: 4,
    costs: [140, 450, 1450, 4600],
    values: [1.0, 1.14, 1.3, 1.48, 1.7],
    requires: { id: 'crankSpeed', level: 1 },
    desc: 'Riduce l’attrito: manovella più veloce e calo barra quasi azzerato!',
    formatValue: (v) => `+${Math.round((v - 1) * 100)}% fluidità`,
  },
  autoRotate: {
    id: 'autoRotate',
    category: 'machines',
    name: 'Rotazione Automatica',
    icon: '🔄',
    maxLevel: 4,
    costs: [180, 620, 2100, 7200],
    values: [0, 1.45, 2.4, 3.6, 5.1],
    requires: { id: 'peelerTier', level: 1 },
    desc: 'Ruota dolcemente la patata verso i lati ancora con buccia mentre peli.',
    formatValue: (v) => (v === 0 ? 'Disattiva' : `Vel. ${v.toFixed(1)}x`),
  },
  ceramicEdge: {
    id: 'ceramicEdge',
    category: 'machines',
    name: 'Filo Ceramico',
    icon: '💎',
    maxLevel: 4,
    costs: [280, 920, 3100, 10400],
    values: [1.0, 1.08, 1.17, 1.27, 1.4],
    requires: { id: 'peelerTier', level: 1 },
    desc: 'Affilatura micro-ceramica che amplia il taglio effettivo del pelapatate.',
    formatValue: (v) => `+${Math.round((v - 1) * 100)}% lama`,
  },
  bubblerJets: {
    id: 'bubblerJets',
    category: 'machines',
    name: 'Getti Idromassaggio',
    icon: '🌊',
    maxLevel: 4,
    costs: [320, 1050, 3500, 11500],
    values: [0, 4, 8, 13, 20],
    requires: { id: 'waterCapacity', level: 1 },
    desc: 'Correnti circolari compattano le patate aggiungendo capienza extra alla vasca.',
    formatValue: (v) => `+${v} in vasca`,
  },
  autoCrank: {
    id: 'autoCrank',
    category: 'machines',
    name: 'Motore Automatico',
    icon: '🔋',
    maxLevel: 5,
    costs: [450, 1450, 4800, 16000, 52000],
    values: [0, 0.13, 0.26, 0.44, 0.72, 1.15],
    requires: { id: 'crankSpeed', level: 2 },
    desc: 'Installa una turbina al plasma sullo Spara-Patate che genera patate da solo.',
    formatValue: (v) => (v === 0 ? 'Manuale' : `${(1 / v).toFixed(1)}s / pat.`),
  },
  hydroSoftener: {
    id: 'hydroSoftener',
    category: 'machines',
    name: 'Acqua Ammorbidente',
    icon: '🫧',
    maxLevel: 4,
    costs: [620, 2100, 6900, 23000],
    values: [1.0, 1.1, 1.21, 1.34, 1.48],
    requires: { id: 'waterCapacity', level: 2 },
    desc: 'L’acqua minerale spaziale ammorbidisce la buccia allargando ogni passata.',
    formatValue: (v) => `+${Math.round((v - 1) * 100)}% raggio`,
  },
  easyThreshold: {
    id: 'easyThreshold',
    category: 'machines',
    name: 'Sensore Precisione',
    icon: '🎯',
    maxLevel: 4,
    costs: [950, 3200, 10800, 36000],
    values: [97, 95.5, 94, 92.5, 90.5],
    requires: { id: 'autoRotate', level: 1 },
    desc: 'Completa prima la pelatura automatica rendendo il ritmo ancora più chill.',
    formatValue: (v) => `${v}%`,
  },
  binCapacity: {
    id: 'binCapacity',
    category: 'machines',
    name: 'Cestelli Industriali XL',
    icon: '📦',
    maxLevel: 4,
    costs: [1200, 4100, 13800, 46000],
    values: [0, 6, 12, 20, 32],
    requires: { id: 'autoCrank', level: 1 },
    desc: 'Espande la capienza del vassoio spara-patate e del container pelate.',
    formatValue: (v) => `+${v} spazio`,
  },
  doubleSpud: {
    id: 'doubleSpud',
    category: 'machines',
    name: 'Doppio Estrattore',
    icon: '🥔',
    maxLevel: 4,
    costs: [1650, 5600, 19000, 64000],
    values: [0, 0.2, 0.4, 0.64, 0.88],
    requires: { id: 'crankSpeed', level: 3 },
    desc: 'Probabilità di sfornare 2 patate in un colpo solo dalla macchina!',
    formatValue: (v) => `${Math.round(v * 100)}%`,
  },
  warmBath: {
    id: 'warmBath',
    category: 'machines',
    name: 'Acqua Termale',
    icon: '♨️',
    maxLevel: 4,
    costs: [2400, 8200, 28000, 94000],
    values: [0, 1.0, 2.0, 3.2, 4.5],
    requires: { id: 'hydroSoftener', level: 2 },
    desc: 'Riscalda dolcemente la vasca riducendo ulteriormente la soglia di completamento!',
    formatValue: (v) => `-${v.toFixed(1)}% soglia`,
  },
  gyroLock: {
    id: 'gyroLock',
    category: 'machines',
    name: 'Giroscopio Avanzato',
    icon: '🛰️',
    maxLevel: 4,
    costs: [3100, 10500, 36000, 120000],
    values: [1.0, 1.25, 1.55, 1.9, 2.35],
    requires: { id: 'autoRotate', level: 2 },
    desc: 'Moltiplica la velocità e reattività della rotazione automatica in pelatura.',
    formatValue: (v) => `x${v.toFixed(2)} rot.`,
  },
  autoTransfer: {
    id: 'autoTransfer',
    category: 'machines',
    name: 'Drone Trasporto Acqua',
    icon: '🤖',
    maxLevel: 4,
    costs: [3800, 13000, 44000, 148000],
    values: [0, 4.6, 3.1, 2.0, 1.2],
    requires: { id: 'autoCrank', level: 2 },
    desc: 'Un vero drone 3D volante prende le patate dallo Spara-Patate e le tuffa nella vasca!',
    formatValue: (v) => (v === 0 ? 'Inattivo' : `Ciclo ${v.toFixed(1)}s`),
  },
  servoMotor: {
    id: 'servoMotor',
    category: 'machines',
    name: 'Servo-Motore MK-II',
    icon: '⚙️',
    maxLevel: 4,
    costs: [5200, 18000, 62000, 210000],
    values: [1.0, 1.32, 1.7, 2.15, 2.7],
    requires: { id: 'autoCrank', level: 3 },
    desc: 'Turbocompressore che moltiplica la velocità del Motore Automatico!',
    formatValue: (v) => `x${v.toFixed(2)} auto`,
  },
  hopperOverdrive: {
    id: 'hopperOverdrive',
    category: 'machines',
    name: 'Tramoggia Overdrive',
    icon: '🏗️',
    maxLevel: 4,
    costs: [6800, 23500, 80000, 270000],
    values: [0, 10, 22, 36, 55],
    requires: { id: 'binCapacity', level: 2 },
    desc: 'Aggiunge enormi riserve extra sia al vassoio raccolta sia al container pelate.',
    formatValue: (v) => `+${v} spazio`,
  },
  autoShipDrone: {
    id: 'autoShipDrone',
    category: 'machines',
    name: 'Drone Spedizioni',
    icon: '🛸',
    maxLevel: 4,
    costs: [9500, 33000, 115000, 380000],
    values: [0, 5.0, 3.3, 2.1, 1.25],
    requires: { id: 'autoTransfer', level: 1 },
    desc: 'Un drone 3D cargo prende le patate che hai pelato dal container e le spedisce agli ordini!',
    formatValue: (v) => (v === 0 ? 'Inattivo' : `Ciclo ${v.toFixed(1)}s`),
  },
  laserAssist: {
    id: 'laserAssist',
    category: 'machines',
    name: 'Micro-Laser Ausiliario',
    icon: '🔦',
    maxLevel: 4,
    costs: [14000, 48000, 165000, 560000],
    values: [1.0, 1.14, 1.3, 1.48, 1.7],
    requires: { id: 'peelerTier', level: 3 },
    desc: 'Un raggio di precisione affianca la tua lama allargando ogni passata manuale!',
    formatValue: (v) => `+${Math.round((v - 1) * 100)}% raggio`,
  },
  sonicWash: {
    id: 'sonicWash',
    category: 'machines',
    name: 'Lavaggio Sonico',
    icon: '🔊',
    maxLevel: 4,
    costs: [22000, 76000, 260000, 880000],
    values: [0, 10, 20, 32, 44],
    requires: { id: 'warmBath', level: 2 },
    desc: 'Onde ultrasoniche nella vasca puliscono parte della buccia prima della pelatura!',
    formatValue: (v) => `${v}% ammorbid.`,
  },
  tripleSpud: {
    id: 'tripleSpud',
    category: 'machines',
    name: 'Triplo Estrattore',
    icon: '💥',
    maxLevel: 4,
    costs: [34000, 118000, 410000, 1400000],
    values: [0, 0.14, 0.28, 0.45, 0.65],
    requires: { id: 'doubleSpud', level: 3 },
    desc: 'Probabilità di sparare ben 3 patate in un colpo solo dallo Spara-Patate!',
    formatValue: (v) => `${Math.round(v * 100)}%`,
  },
  quantumTank: {
    id: 'quantumTank',
    category: 'machines',
    name: 'Vasca Dimensionale',
    icon: '🧊',
    maxLevel: 4,
    costs: [52000, 180000, 620000, 2100000],
    values: [0, 12, 25, 42, 65],
    requires: { id: 'bubblerJets', level: 3 },
    desc: 'Espansione subspaziale della vasca d’acqua per accumulare decine di patate.',
    formatValue: (v) => `+${v} in vasca`,
  },
  hyperCrank: {
    id: 'hyperCrank',
    category: 'machines',
    name: 'Manovella Iper-Cinetica',
    icon: '⚡',
    maxLevel: 4,
    costs: [110000, 380000, 1300000, 4400000],
    values: [1.0, 1.35, 1.78, 2.3, 2.95],
    requires: { id: 'tripleSpud', level: 2 },
    desc: 'Moltiplica enormemente sia la manovella manuale sia il motore automatico!',
    formatValue: (v) => `x${v.toFixed(2)} tutto`,
  },
  singularityCore: {
    id: 'singularityCore',
    category: 'machines',
    name: 'Nucleo Singolarità',
    icon: '🕳️',
    maxLevel: 4,
    costs: [280000, 960000, 3300000, 11000000],
    values: [1.0, 1.3, 1.65, 2.1, 2.7],
    requires: { id: 'autoShipDrone', level: 3 },
    desc: 'Alimenta tutti i macchinari con energia di buco nero: accelera entrambi i droni e le lame!',
    formatValue: (v) => `x${v.toFixed(2)} macch.`,
  },

  // ======================= VENDITA & ORDINI (23 upgrades) =======================
  potatoPrice: {
    id: 'potatoPrice',
    category: 'sales',
    name: 'Patate Bio-Stellari',
    icon: '✨',
    maxLevel: 5,
    costs: [65, 210, 680, 2200, 7200],
    values: [12, 16, 22, 30, 42, 58],
    requires: null,
    desc: 'Aumenta il valore base pagato per ogni singola patata pelata consegnata.',
    formatValue: (v) => `₡ ${v} / cad.`,
  },
  orderBonus: {
    id: 'orderBonus',
    category: 'sales',
    name: 'Contratti VIP',
    icon: '📜',
    maxLevel: 5,
    costs: [95, 310, 980, 3100, 9800],
    values: [1.0, 1.25, 1.55, 1.9, 2.35, 2.9],
    requires: null,
    desc: 'Moltiplica il premio bonus quando completi un ordine galattico.',
    formatValue: (v) => `x${v.toFixed(2)}`,
  },
  goldenChance: {
    id: 'goldenChance',
    category: 'sales',
    name: 'Semi di Nebulosa',
    icon: '🌟',
    maxLevel: 5,
    costs: [130, 420, 1350, 4400, 14000],
    values: [0, 0.1, 0.2, 0.32, 0.45, 0.6],
    requires: null,
    desc: 'Aumenta la probabilità di estrarre Patate Cosmiche (Lunari, Dorate, Nebulosa e Solari)!',
    formatValue: (v) => `${Math.round(v * 100)}%`,
  },
  organicSeal: {
    id: 'organicSeal',
    category: 'sales',
    name: 'Sigillo Bio-ZeroG',
    icon: '🏷️',
    maxLevel: 4,
    costs: [175, 580, 1900, 6200],
    values: [0, 5, 12, 22, 36],
    requires: { id: 'potatoPrice', level: 1 },
    desc: 'Aggiunge un sovrapprezzo fisso garantito a ogni singola patata consegnata.',
    formatValue: (v) => `+₡${v} / cad.`,
  },
  loyaltyCard: {
    id: 'loyaltyCard',
    category: 'sales',
    name: 'Tessera Clienti',
    icon: '💳',
    maxLevel: 4,
    costs: [260, 860, 2850, 9400],
    values: [1.0, 1.16, 1.35, 1.58, 1.88],
    requires: { id: 'orderBonus', level: 1 },
    desc: 'Fidelizza le stazioni spaziali moltiplicando ulteriormente i bonus ordine.',
    formatValue: (v) => `x${v.toFixed(2)} bonus`,
  },
  galacticTips: {
    id: 'galacticTips',
    category: 'sales',
    name: 'Mance Equipaggio',
    icon: '🪙',
    maxLevel: 4,
    costs: [340, 1150, 3800, 12500],
    values: [0, 0.18, 0.36, 0.58, 0.85],
    requires: { id: 'orderBonus', level: 1 },
    desc: 'Possibilità di ricevere una mancia extra ad ogni patata consegnata.',
    formatValue: (v) => `${Math.round(v * 100)}%`,
  },
  stellarPolish: {
    id: 'stellarPolish',
    category: 'sales',
    name: 'Lucidatura Stellare',
    icon: '🎇',
    maxLevel: 4,
    costs: [480, 1600, 5400, 18000],
    values: [0, 0.05, 0.1, 0.16, 0.24],
    requires: { id: 'goldenChance', level: 1 },
    desc: 'Aumenta ancora la probabilità di trovare Patate Cosmiche rare (Nebulosa e Solari)!',
    formatValue: (v) => `+${Math.round(v * 100)}% rare`,
  },
  expressTube: {
    id: 'expressTube',
    category: 'sales',
    name: 'Tubo Iperspaziale',
    icon: '🚀',
    maxLevel: 4,
    costs: [780, 2600, 8800, 29000],
    values: [1.0, 1.15, 1.32, 1.52, 1.78],
    requires: { id: 'potatoPrice', level: 2 },
    desc: 'Spedizione lampo e maggiorazione extra su ordini grandi (≥ 5 patate).',
    formatValue: (v) => `+${Math.round((v - 1) * 100)}% ordini XL`,
  },
  tipJar: {
    id: 'tipJar',
    category: 'sales',
    name: 'Barattolo Olografico',
    icon: '🏺',
    maxLevel: 4,
    costs: [1100, 3700, 12400, 42000],
    values: [0.35, 0.55, 0.8, 1.1, 1.45],
    requires: { id: 'galacticTips', level: 1 },
    desc: 'Aumenta enormemente l’importo di ogni mancia ricevuta dagli equipaggi!',
    formatValue: (v) => `+${Math.round(v * 100)}% mancia`,
  },
  goldenMult: {
    id: 'goldenMult',
    category: 'sales',
    name: 'Lustro Stellare',
    icon: '💎',
    maxLevel: 4,
    costs: [1450, 4900, 16500, 56000],
    values: [1.0, 1.18, 1.4, 1.66, 2.0],
    requires: { id: 'goldenChance', level: 2 },
    desc: 'Moltiplica il valore di TUTTE le Patate Cosmiche e Dorate alla consegna!',
    formatValue: (v) => `x${v.toFixed(2)} rare`,
  },
  luxuryCrate: {
    id: 'luxuryCrate',
    category: 'sales',
    name: 'Packaging di Lusso',
    icon: '🎁',
    maxLevel: 4,
    costs: [2100, 7200, 24500, 84000],
    values: [1.0, 1.16, 1.35, 1.58, 1.88],
    requires: { id: 'organicSeal', level: 2 },
    desc: 'Capsule regalo gourmet che moltiplicano il prezzo per patata consegnata.',
    formatValue: (v) => `x${v.toFixed(2)} prezzo`,
  },
  streakBonus: {
    id: 'streakBonus',
    category: 'sales',
    name: 'Fedeltà Galattica',
    icon: '🏆',
    maxLevel: 4,
    costs: [2900, 9800, 33000, 112000],
    values: [0, 0.02, 0.04, 0.07, 0.11],
    requires: { id: 'orderBonus', level: 2 },
    desc: 'Ogni ordine completato aumenta permanentemente i tuoi ricavi!',
    formatValue: (v) => `+${Math.round(v * 100)}% / ord.`,
  },
  bulkDiscount: {
    id: 'bulkDiscount',
    category: 'sales',
    name: 'Bonus Lotto Multiplo',
    icon: '📦',
    maxLevel: 4,
    costs: [4200, 14500, 49000, 165000],
    values: [1.0, 1.14, 1.3, 1.5, 1.75],
    requires: { id: 'expressTube', level: 1 },
    desc: 'Quando consegni 3 o più patate insieme ricevi un ricco premio extra!',
    formatValue: (v) => `+${Math.round((v - 1) * 100)}% lotto`,
  },
  diamondSpuds: {
    id: 'diamondSpuds',
    category: 'sales',
    name: 'Patate Diamante',
    icon: '💠',
    maxLevel: 4,
    costs: [6500, 22500, 76000, 260000],
    values: [0, 0.12, 0.25, 0.42, 0.62],
    requires: { id: 'goldenMult', level: 2 },
    desc: 'Le Patate Cosmiche e Dorate hanno probabilità di valere un ulteriore 2x (Diamante)!',
    formatValue: (v) => `${Math.round(v * 100)}% x2`,
  },
  priorityLane: {
    id: 'priorityLane',
    category: 'sales',
    name: 'Corsia Prioritaria',
    icon: '🛸',
    maxLevel: 4,
    costs: [9200, 32000, 110000, 370000],
    values: [0, 40, 100, 220, 460],
    requires: { id: 'expressTube', level: 2 },
    desc: 'Aggiunge un gettone fisso extra in crediti ad ogni ordine completato.',
    formatValue: (v) => `+₡${v} / ord.`,
  },
  chefNetwork: {
    id: 'chefNetwork',
    category: 'sales',
    name: 'Rete Chef Galattici',
    icon: '🍽️',
    maxLevel: 4,
    costs: [14500, 50000, 175000, 590000],
    values: [1.0, 1.14, 1.3, 1.5, 1.75],
    requires: { id: 'streakBonus', level: 2 },
    desc: 'Espande il tetto Fedeltà Galattica fino a 60 ordini e aumenta tutti i prezzi.',
    formatValue: (v) => `x${v.toFixed(2)} prezzi`,
  },
  solarHarvest: {
    id: 'solarHarvest',
    category: 'sales',
    name: 'Raccolto Solare',
    icon: '☀️',
    maxLevel: 4,
    costs: [21000, 74000, 255000, 870000],
    values: [0, 0.35, 0.75, 1.3, 2.0],
    requires: { id: 'stellarPolish', level: 2 },
    desc: 'Aggiunge un enorme moltiplicatore extra al valore delle Patate Cosmiche!',
    formatValue: (v) => `+x${v.toFixed(2)} rare`,
  },
  cosmicBrand: {
    id: 'cosmicBrand',
    category: 'sales',
    name: 'Marchio Leggendario',
    icon: '⭐',
    maxLevel: 4,
    costs: [32000, 112000, 390000, 1350000],
    values: [1.0, 1.2, 1.45, 1.76, 2.15],
    requires: { id: 'potatoPrice', level: 4 },
    desc: 'Rende il tuo magazzino famoso in tutta la galassia: moltiplica TUTTI i guadagni!',
    formatValue: (v) => `x${v.toFixed(2)} totale`,
  },
  diplomaticContract: {
    id: 'diplomaticContract',
    category: 'sales',
    name: 'Contratti Diplomatici',
    icon: '🏛️',
    maxLevel: 4,
    costs: [48000, 168000, 580000, 1980000],
    values: [1.0, 1.25, 1.56, 1.95, 2.45],
    requires: { id: 'loyaltyCard', level: 3 },
    desc: 'Forniture ufficiali del Senato Galattico: moltiplicatore massiccio ai bonus ordine!',
    formatValue: (v) => `x${v.toFixed(2)} bonus`,
  },
  stockExchange: {
    id: 'stockExchange',
    category: 'sales',
    name: 'Borsa delle Patate',
    icon: '📈',
    maxLevel: 4,
    costs: [75000, 260000, 900000, 3100000],
    values: [0, 45, 130, 340, 850],
    requires: { id: 'chefNetwork', level: 2 },
    desc: 'Genera dividendi passivi ogni 5 secondi mentre lavori in pieno relax!',
    formatValue: (v) => (v === 0 ? 'Disattiva' : `+₡${v} / 5s`),
  },
  nebulaFranchise: {
    id: 'nebulaFranchise',
    category: 'sales',
    name: 'Franchising Nebulosa',
    icon: '🌌',
    maxLevel: 4,
    costs: [135000, 470000, 1650000, 5600000],
    values: [1.0, 1.25, 1.56, 1.96, 2.5],
    requires: { id: 'cosmicBrand', level: 2 },
    desc: 'Apri succursali in tutta la nebulosa moltiplicando ogni credito guadagnato!',
    formatValue: (v) => `x${v.toFixed(2)} totale`,
  },
  royalCatering: {
    id: 'royalCatering',
    category: 'sales',
    name: 'Catering Imperiale',
    icon: '👑',
    maxLevel: 4,
    costs: [240000, 840000, 2900000, 9800000],
    values: [1.0, 1.32, 1.72, 2.25, 2.95],
    requires: { id: 'diplomaticContract', level: 3 },
    desc: 'Fornisci i banchetti imperiali: bonus ordine gigantesco e mance garantite!',
    formatValue: (v) => `x${v.toFixed(2)} bonus`,
  },
  galacticMonopoly: {
    id: 'galacticMonopoly',
    category: 'sales',
    name: 'Monopolio Galattico',
    icon: '🪐',
    maxLevel: 4,
    costs: [480000, 1700000, 5900000, 18500000],
    values: [1.0, 1.4, 1.95, 2.75, 3.9],
    requires: { id: 'nebulaFranchise', level: 3 },
    desc: 'Il traguardo finale dell’impero delle patate: moltiplica TUTTI i guadagni!',
    formatValue: (v) => `x${v.toFixed(2)} finale`,
  },
};

const ORDER_CLIENTS = [
  { client: 'Mensa Stazione Luna-4', icon: '🌙', flavor: 'Purè soffice per il turno di notte' },
  { client: 'Bistrot Anelli di Saturno', icon: '🪐', flavor: 'Patatine croccanti vista anelli' },
  { client: 'Equipaggio Nebula Express', icon: '🚀', flavor: 'Razioni calde per il salto iperspaziale' },
  { client: 'Osservatorio Orizzonte Eventi', icon: '🕳️', flavor: 'Gnocchi stellari a gravità zero' },
  { client: 'Locanda della Cometa', icon: '☄️', flavor: 'Zuppa di patate per viaggiatori' },
  { client: 'Serra Orbitale Marte-7', icon: '🔴', flavor: 'Cena aziendale degli ingegneri' },
  { client: 'Caffè Via Lattea', icon: '🌌', flavor: 'Tortino dorato della casa' },
  { client: 'Avamposto Titano', icon: '🛰️', flavor: 'Scorta settimanale del comandante' },
];

export class GameState {
  constructor() {
    this.listeners = new Set();
    this.saveTimer = null;
    this.saveManager = null;
    this.savedAt = 0;
    this.settings = { ...DEFAULT_SETTINGS };
    this.activeEvent = null;
    this.admin = {
      freeShop: false,
      creditMult: 1,
      instantPeel: false,
      instantCrank: false,
      forceCosmic: false,
      superSpeed: false,
    };
    this.reset(false);
    this.load();
  }

  reset(saveNow = true) {
    this.credits = 0;
    this.runCredits = 0;
    this.lifetimeCredits = 0;
    this.ordersCompleted = 0;
    this.runOrders = 0;
    this.totalPeeled = 0;
    this.totalCosmicPeeled = 0;
    this.totalDelivered = 0;
    this.sfxMuted = false;
    this.masterMuted = false;
    this.autoRotateEnabled = true;

    // Rebirth & Prestige System
    this.rebirthCount = 0;
    this.sectorIndex = 0;
    this.prestigePoints = 0;
    this.prestigeTreeWindowOpen = false;
    this.prestigeUpgrades = {};
    for (const key of Object.keys(PRESTIGE_TREE)) {
      this.prestigeUpgrades[key] = 0;
    }

    this.upgrades = {};
    for (const key of Object.keys(UPGRADES)) {
      this.upgrades[key] = 0;
    }

    this.unlockedTrophies = {};

    // Cozy Customization State (persisted & kept forever across Rebirths!)
    this.customization = {
      theme: 'warm_wood',
      watch: 'retro_brass',
      sleeve: 'flannel_red',
      unlockedThemes: { warm_wood: true },
      unlockedWatches: { retro_brass: true },
      unlockedSleeves: { flannel_red: true },
      unlockedDecor: {},
      enabledDecor: {},
    };

    this.nextPotatoId = 1;
    this.activeEvent = null;
    this.carriedType = null;
    this.carriedItems = [];
    this.crankBasket = [];
    this.waterTub = [];
    this.peeledBin = [];
    this.droppedPotatoes = [];

    this.activeOrderSlot = null;
    this.orderBoard = this.generateOrderBoard(1);
    this.orderCooldowns = [0, 0, 0];
    this.hasUnseenOrders = true;
    this.currentOrder = null;

    if (saveNow) {
      this.save(true);
      this.emit();
    }
  }

  updateSetting(key, value) {
    if (!(key in DEFAULT_SETTINGS)) return;
    this.settings[key] = value;
    this.save();
    this.emit('settings', { key, value });
  }

  getTotalUpgradeLevels() {
    let sum = 0;
    for (const v of Object.values(this.upgrades)) sum += v || 0;
    return sum;
  }

  checkTrophies() {
    const newlyUnlocked = [];
    for (const t of TROPHIES) {
      if (!this.unlockedTrophies[t.id] && t.check(this)) {
        this.unlockedTrophies[t.id] = true;
        newlyUnlocked.push(t);
      }
    }
    if (newlyUnlocked.length > 0) {
      this.save();
      this.emit('trophies', newlyUnlocked);
    }
    return newlyUnlocked;
  }

  isTrophyUnlocked(id) {
    return !!this.unlockedTrophies[id];
  }

  // =========================================================================
  // REBIRTH, SECTORS & EXCLUSIVE PRESTIGE SKILL TREE
  // =========================================================================
  getCurrentSector() {
    const base = SECTORS[this.sectorIndex % SECTORS.length];
    const cycle = Math.floor(this.rebirthCount / SECTORS.length);
    const romanNum = this.toRoman(this.rebirthCount + 1);
    return {
      ...base,
      displayRoman: romanNum,
      cycle,
      // Sector multiplier scales steadily across every rebirth!
      creditBonus: +(base.sectorCreditBonus * Math.pow(1.45, cycle)).toFixed(2),
    };
  }

  getNextSector() {
    const nextIdx = (this.sectorIndex + 1) % SECTORS.length;
    const base = SECTORS[nextIdx];
    const nextRebirth = this.rebirthCount + 1;
    const cycle = Math.floor(nextRebirth / SECTORS.length);
    return {
      ...base,
      displayRoman: this.toRoman(nextRebirth + 1),
      cycle,
      creditBonus: +(base.sectorCreditBonus * Math.pow(1.45, cycle)).toFixed(2),
    };
  }

  toRoman(num) {
    const vals = [
      [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'],
      [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I'],
    ];
    let n = Math.max(1, Math.floor(num));
    let out = '';
    for (const [v, s] of vals) {
      while (n >= v) {
        out += s;
        n -= v;
      }
    }
    return out;
  }

  getRebirthRequirement() {
    const thresholds = [50_000, 300_000, 1_800_000, 10_000_000];
    if (this.rebirthCount < thresholds.length) {
      return thresholds[this.rebirthCount];
    }
    return Math.round(10_000_000 * Math.pow(4.2, this.rebirthCount - 3));
  }

  canRebirth() {
    return this.runCredits >= this.getRebirthRequirement();
  }

  getPendingPrestigePoints(forceMinimum = 0) {
    const req = this.getRebirthRequirement();
    if (this.runCredits < req) return forceMinimum;
    const ratio = this.runCredits / req;
    const fromCredits = Math.floor(3 + Math.pow(ratio, 0.44) * 3.2);
    const fromOrders = Math.floor((this.runOrders || 0) / 10);
    const overflowMult = this.getPrestigeValue('prestigeOverflow') || 1.0;
    return Math.max(forceMinimum, Math.round((fromCredits + fromOrders) * overflowMult));
  }

  getPrestigeLevel(id) {
    return this.prestigeUpgrades[id] || 0;
  }

  getPrestigeValue(id) {
    const def = PRESTIGE_TREE[id];
    if (!def) return 0;
    const lvl = this.getPrestigeLevel(id);
    return def.values[Math.min(lvl, def.values.length - 1)];
  }

  isPrestigeNodeUnlocked(id) {
    const def = PRESTIGE_TREE[id];
    if (!def) return false;
    if (!def.parent) return true;
    return this.getPrestigeLevel(def.parent) >= 1;
  }

  getNextPrestigeCost(id) {
    const def = PRESTIGE_TREE[id];
    if (!def) return null;
    const lvl = this.getPrestigeLevel(id);
    if (lvl >= def.maxLevel) return null;
    return def.costs[lvl];
  }

  canBuyPrestigeNode(id) {
    if (!this.isPrestigeNodeUnlocked(id)) return false;
    const cost = this.getNextPrestigeCost(id);
    if (cost === null) return false;
    return this.prestigePoints >= cost;
  }

  buyPrestigeNode(id) {
    if (!this.canBuyPrestigeNode(id)) return false;
    const cost = this.getNextPrestigeCost(id);
    this.prestigePoints -= cost;
    this.prestigeUpgrades[id] = (this.prestigeUpgrades[id] || 0) + 1;

    // Immediately reflect starting credits if user upgrades Primordial Seed while in the post-rebirth tree!
    if (id === 'primordialSeed') {
      const targetStart = this.getPrestigeValue('primordialSeed');
      if (this.credits < targetStart) {
        this.credits = targetStart;
      }
    }
    this.refreshAllOrderBonuses();

    this.save(true);
    this.emit('prestige', { id, level: this.prestigeUpgrades[id] });
    return true;
  }

  performRebirth(forceAdmin = false) {
    const earned = this.getPendingPrestigePoints(forceAdmin ? 6 : 0);
    if (!forceAdmin && earned <= 0) return { ok: false, earned: 0 };

    this.rebirthCount += 1;
    this.sectorIndex = (this.sectorIndex + 1) % SECTORS.length;
    this.prestigePoints += earned;
    this.prestigeTreeWindowOpen = true; // Opens exclusively right after rebirth!

    // Reset current run progress while keeping Trophies, Cosmetics, Prestige Tree & all-time totals!
    const startCreds = this.getPrestigeValue('primordialSeed');
    this.credits = startCreds;
    this.runCredits = 0;
    this.runOrders = 0;

    for (const key of Object.keys(UPGRADES)) {
      this.upgrades[key] = 0;
    }

    this.carriedType = null;
    this.carriedItems = [];
    this.crankBasket = [];
    this.waterTub = [];
    this.peeledBin = [];
    this.droppedPotatoes = [];
    this.activeEvent = null;

    this.activeOrderSlot = null;
    this.orderBoard = this.generateOrderBoard(1);
    this.orderCooldowns = [0, 0, 0];
    this.hasUnseenOrders = true;
    this.currentOrder = null;
    this.save(true);
    this.emit('rebirth', { earned, sector: this.getCurrentSector() });
    return { ok: true, earned, sector: this.getCurrentSector() };
  }

  closePrestigeTreeWindow() {
    this.prestigeTreeWindowOpen = false;
    // Apply final Primordial Seed starting credits & refresh order bonus cleanly
    const startCreds = this.getPrestigeValue('primordialSeed');
    if (this.credits < startCreds && this.runCredits === 0) {
      this.credits = startCreds;
    }
    this.refreshAllOrderBonuses();
    this.save(true);
    this.emit('prestige_closed');
  }

  // =========================================================================
  // COZY CUSTOMIZATION (Warehouse Themes, Wristwatch, Sleeves & 3D Decor)
  // =========================================================================
  isCosmeticUnlocked(category, id) {
    const c = this.customization;
    if (category === 'themes') return !!c.unlockedThemes[id];
    if (category === 'watches') return !!c.unlockedWatches[id];
    if (category === 'sleeves') return !!c.unlockedSleeves[id];
    if (category === 'decor') return !!c.unlockedDecor[id];
    return false;
  }

  isCosmeticEquipped(category, id) {
    const c = this.customization;
    if (category === 'themes') return c.theme === id;
    if (category === 'watches') return c.watch === id;
    if (category === 'sleeves') return c.sleeve === id;
    if (category === 'decor') return !!c.enabledDecor[id];
    return false;
  }

  buyOrToggleCosmetic(category, id) {
    const list = CUSTOMIZATION_CATALOG[category];
    if (!list) return { ok: false };
    const item = list.find((x) => x.id === id);
    if (!item) return { ok: false };

    const c = this.customization;
    const unlocked = this.isCosmeticUnlocked(category, id);

    if (!unlocked) {
      const cost = this.admin.freeShop ? 0 : item.cost;
      if (this.credits < cost) return { ok: false, reason: 'credits' };
      this.credits -= cost;
      if (category === 'themes') c.unlockedThemes[id] = true;
      else if (category === 'watches') c.unlockedWatches[id] = true;
      else if (category === 'sleeves') c.unlockedSleeves[id] = true;
      else if (category === 'decor') {
        c.unlockedDecor[id] = true;
        c.enabledDecor[id] = true;
      }
    }

    if (category === 'themes') c.theme = id;
    else if (category === 'watches') c.watch = id;
    else if (category === 'sleeves') c.sleeve = id;
    else if (category === 'decor' && unlocked) {
      c.enabledDecor[id] = !c.enabledDecor[id];
    }

    this.save(true);
    this.emit('customization', { category, id });
    return { ok: true, bought: !unlocked, item };
  }

  unlockAllCosmetics() {
    const c = this.customization;
    for (const x of CUSTOMIZATION_CATALOG.themes) c.unlockedThemes[x.id] = true;
    for (const x of CUSTOMIZATION_CATALOG.watches) c.unlockedWatches[x.id] = true;
    for (const x of CUSTOMIZATION_CATALOG.sleeves) c.unlockedSleeves[x.id] = true;
    for (const x of CUSTOMIZATION_CATALOG.decor) {
      c.unlockedDecor[x.id] = true;
      c.enabledDecor[x.id] = true;
    }
    this.save(true);
    this.emit('customization', { category: 'all' });
  }

  getEventCreditMult() {
    if (!this.activeEvent) return 1.0;
    const echo = this.getPrestigeValue('eventEcho') || 1.0;
    return this.activeEvent.id === 'cargo_fleet' ? 1.0 + 0.5 * echo : 1.0;
  }

  getEventRareBoost() {
    if (!this.activeEvent) return 0;
    const echo = this.getPrestigeValue('eventEcho') || 1.0;
    if (this.activeEvent.id === 'meteor_shower') return 0.35 * echo;
    if (this.activeEvent.id === 'solar_bloom') return 0.25 * echo;
    return 0;
  }

  getEventPeelBoost() {
    if (!this.activeEvent) return 1.0;
    const echo = this.getPrestigeValue('eventEcho') || 1.0;
    return this.activeEvent.id === 'cosmic_aurora' ? 1.0 + 0.28 * echo : 1.0;
  }

  getGlobalCreditMultiplier() {
    const sectorBonus = this.getCurrentSector().creditBonus || 1.0;
    return (
      this.getUpgradeValue('zenFocus') *
      this.getUpgradeValue('deepBreath') *
      this.getUpgradeValue('astralMastery') *
      this.getUpgradeValue('cosmicBrand') *
      this.getUpgradeValue('nebulaFranchise') *
      this.getUpgradeValue('galacticMonopoly') *
      (this.getPrestigeValue('cosmicAwakening') || 1.0) *
      (this.getPrestigeValue('starHeart') || 1.0) *
      (this.getPrestigeValue('architectOfWorlds') || 1.0) *
      sectorBonus *
      this.getEventCreditMult() *
      (this.admin.creditMult || 1)
    );
  }

  getCosmicChance() {
    if (this.admin.forceCosmic) return 1.0;
    return Math.min(
      0.95,
      0.04 +
        this.getUpgradeValue('goldenChance') +
        this.getUpgradeValue('stellarPolish') +
        this.getUpgradeValue('starlightAura') +
        this.getPrestigeValue('starMagnet') +
        this.getEventRareBoost()
    );
  }

  rollVariety(forceNormal = false) {
    if (forceNormal || Math.random() >= this.getCosmicChance()) return 'normal';
    const r = Math.random();
    const isSolarBloom = this.activeEvent && this.activeEvent.id === 'solar_bloom';
    const solarWeight = isSolarBloom ? 0.25 : 0.08 + this.getUpgradeLevel('stellarPolish') * 0.03;
    const nebulaWeight = 0.16 + this.getUpgradeLevel('goldenChance') * 0.025;
    const goldenWeight = 0.38;

    if (r < solarWeight) return 'solar';
    if (r < solarWeight + nebulaWeight) return 'nebula';
    if (r < solarWeight + nebulaWeight + goldenWeight) return 'golden';
    return 'lunar';
  }

  createPotatoData(forceNormal = false) {
    const variety = this.rollVariety(forceNormal);
    return {
      id: this.nextPotatoId++,
      seed: Math.floor(Math.random() * 100000),
      variety,
      golden: variety !== 'normal',
    };
  }

  createPotatoWithVariety(variety = 'normal') {
    const v = POTATO_VARIETIES[variety] ? variety : 'normal';
    return {
      id: this.nextPotatoId++,
      seed: Math.floor(Math.random() * 100000),
      variety: v,
      golden: v !== 'normal',
    };
  }

  computeOrderBonus(required, tierId = 'quick', requiredVariety = null) {
    const flatBonus = this.getUpgradeValue('priorityLane');
    const tierMult = (ORDER_TIERS[tierId] || ORDER_TIERS.quick).bonusMult;
    const varBonus =
      requiredVariety === 'solar'
        ? 1.5
        : requiredVariety === 'nebula'
          ? 1.35
          : requiredVariety === 'golden'
            ? 1.2
            : requiredVariety === 'lunar' || requiredVariety === 'any_cosmic'
              ? 1.1
              : 1.0;
    const mult =
      this.getUpgradeValue('orderBonus') *
      this.getUpgradeValue('loyaltyCard') *
      this.getUpgradeValue('diplomaticContract') *
      this.getUpgradeValue('royalCatering') *
      (this.getPrestigeValue('galacticEmpire') || 1.0) *
      (this.getPrestigeValue('sovereignOfOrbit') || 1.0) *
      this.getGlobalCreditMultiplier() *
      tierMult *
      varBonus;
    return Math.round((16 + required * 8 + flatBonus) * mult);
  }

  generateOrder(orderIndex, tierId = 'quick') {
    const seedPick = Math.floor(Math.random() * 100);
    if (tierId === 'special') {
      const info = SPECIAL_ORDER_CLIENTS[(orderIndex + seedPick) % SPECIAL_ORDER_CLIENTS.length];
      // Early game accepts any cosmic variety; later requests specific cosmic varieties cleanly!
      const cosmicChance = this.getCosmicChance();
      const pool =
        cosmicChance < 0.14
          ? ['any_cosmic']
          : cosmicChance < 0.28
            ? ['any_cosmic', 'lunar', 'golden']
            : ['lunar', 'golden', 'nebula', 'solar'];
      const reqVar = pool[(orderIndex + seedPick) % pool.length];
      const required = reqVar === 'solar' || reqVar === 'nebula' ? Math.min(3, 1 + Math.floor(orderIndex / 10)) : Math.min(5, 1 + Math.floor(orderIndex / 6));
      return {
        index: orderIndex,
        tier: 'special',
        requiredVariety: reqVar,
        client: info.client,
        icon: info.icon,
        flavor: info.flavor,
        required,
        delivered: 0,
        bonusReward: this.computeOrderBonus(required, 'special', reqVar),
      };
    }

    if (tierId === 'vip') {
      const info = VIP_ORDER_CLIENTS[(orderIndex + seedPick) % VIP_ORDER_CLIENTS.length];
      const required = Math.min(28, 7 + Math.floor(orderIndex * 0.65));
      return {
        index: orderIndex,
        tier: 'vip',
        requiredVariety: null,
        client: info.client,
        icon: info.icon,
        flavor: info.flavor,
        required,
        delivered: 0,
        bonusReward: this.computeOrderBonus(required, 'vip', null),
      };
    }

    // Default Slot 0: Quick Order (chill, fast, steady!)
    const info = ORDER_CLIENTS[(orderIndex - 1 + seedPick) % ORDER_CLIENTS.length];
    let required;
    if (orderIndex === 1) required = 2;
    else if (orderIndex === 2) required = 3;
    else if (orderIndex === 3) required = 4;
    else required = Math.min(8, 3 + Math.floor(orderIndex * 0.3));

    return {
      index: orderIndex,
      tier: 'quick',
      requiredVariety: null,
      client: info.client,
      icon: info.icon,
      flavor: info.flavor,
      required,
      delivered: 0,
      bonusReward: this.computeOrderBonus(required, 'quick', null),
    };
  }

  generateOrderBoard(baseIndex = 1) {
    return [
      this.generateOrder(baseIndex, 'quick'),
      this.generateOrder(baseIndex, 'special'),
      this.generateOrder(baseIndex, 'vip'),
    ];
  }

  getOrderRefreshCost() {
    if (this.admin.freeShop) return 0;
    const base = this.getBasePotatoDisplayPrice();
    return Math.max(45, Math.round(base * 3.5));
  }

  hasActiveOrder() {
    return (
      this.activeOrderSlot !== null &&
      Array.isArray(this.orderBoard) &&
      !!this.orderBoard[this.activeOrderSlot]
    );
  }

  isBoardWaiting() {
    return Array.isArray(this.orderCooldowns) && this.orderCooldowns.some((c) => (c || 0) > 0);
  }

  getBoardWaitSeconds() {
    if (!Array.isArray(this.orderCooldowns)) return 0;
    return Math.max(0, Math.ceil(Math.max(...this.orderCooldowns.map((c) => c || 0))));
  }

  canPayRefreshOrders() {
    if (this.hasActiveOrder() || this.isBoardWaiting()) return false;
    return this.credits >= this.getOrderRefreshCost();
  }

  payAndRefreshOrderBoard() {
    if (this.hasActiveOrder() || this.isBoardWaiting()) return { ok: false, locked: true, cost: 0 };
    const cost = this.getOrderRefreshCost();
    if (this.credits < cost) return { ok: false, cost };
    this.credits -= cost;
    this.refreshOrderBoardSlots();
    return { ok: true, cost };
  }

  markOrdersSeen() {
    if (!this.hasUnseenOrders) return;
    this.hasUnseenOrders = false;
    this.emit('orders_seen');
  }

  isOrderSlotWaiting(slotIdx = this.activeOrderSlot) {
    if (slotIdx === null || slotIdx === undefined) return this.isBoardWaiting();
    return (this.orderCooldowns?.[slotIdx] || 0) > 0;
  }

  getOrderSlotWaitSeconds(slotIdx = this.activeOrderSlot) {
    if (slotIdx === null || slotIdx === undefined) return this.getBoardWaitSeconds();
    return Math.max(0, Math.ceil(this.orderCooldowns?.[slotIdx] || 0));
  }

  tickOrderArrivals(dt) {
    if (!Array.isArray(this.orderCooldowns)) return { arrived: [], secChanged: false };
    const arrived = [];
    let secChanged = false;
    const tierIds = ['quick', 'special', 'vip'];

    for (let i = 0; i < 3; i++) {
      const prev = this.orderCooldowns[i] || 0;
      if (prev <= 0) continue;
      const prevSec = Math.ceil(prev);
      const next = Math.max(0, prev - dt);
      this.orderCooldowns[i] = next;
      const nextSec = Math.ceil(next);
      if (nextSec !== prevSec) secChanged = true;

      if (next <= 0) {
        const fresh = this.generateOrder((this.runOrders || 0) + 1, tierIds[i] || 'quick');
        this.orderBoard[i] = fresh;
        this.hasUnseenOrders = true;
        arrived.push({ slot: i, order: fresh });
      }
    }

    if (arrived.length > 0) {
      this.activeOrderSlot = null;
      this.currentOrder = null;
      this.save();
      this.emit('order_arrived', arrived);
    } else if (secChanged) {
      this.emit('order_wait_tick');
    }
    return { arrived, secChanged };
  }

  selectOrderSlot(slotIdx) {
    if (this.hasActiveOrder() || this.isBoardWaiting()) return false;
    if (!Array.isArray(this.orderBoard) || slotIdx < 0 || slotIdx >= this.orderBoard.length) return false;
    this.activeOrderSlot = slotIdx;
    this.currentOrder = this.orderBoard[slotIdx];
    this.hasUnseenOrders = false;
    this.refreshAllOrderBonuses();
    this.save();
    this.emit('order_changed');
    return true;
  }

  refreshOrderBoardSlots() {
    const baseIdx = (this.runOrders || 0) + 1;
    this.orderBoard = this.generateOrderBoard(baseIdx);
    this.orderCooldowns = [0, 0, 0];
    this.activeOrderSlot = null;
    this.currentOrder = null;
    this.hasUnseenOrders = false;
    this.save();
    this.emit('order_changed');
  }

  refreshAllOrderBonuses() {
    if (Array.isArray(this.orderBoard)) {
      for (const ord of this.orderBoard) {
        if (!ord) continue;
        ord.bonusReward = this.computeOrderBonus(ord.required, ord.tier || 'quick', ord.requiredVariety || null);
      }
      this.currentOrder =
        this.activeOrderSlot !== null && this.orderBoard[this.activeOrderSlot]
          ? this.orderBoard[this.activeOrderSlot]
          : null;
    } else if (this.currentOrder) {
      this.currentOrder.bonusReward = this.computeOrderBonus(
        this.currentOrder.required,
        this.currentOrder.tier || 'quick',
        this.currentOrder.requiredVariety || null
      );
    }
  }

  getOrderRequirementLabel(ord) {
    if (!ord || !ord.requiredVariety) return 'Patate pelate';
    if (ord.requiredVariety === 'any_cosmic') return 'Patate Cosmiche 🌌';
    const v = POTATO_VARIETIES[ord.requiredVariety];
    return v ? `${v.icon} ${v.name}` : 'Patate pelate';
  }

  doesPotatoMatchOrder(potatoData, ord) {
    if (!ord || !ord.requiredVariety) return true;
    const vInfo = this.getPotatoVarietyInfo(potatoData);
    if (ord.requiredVariety === 'any_cosmic') return vInfo.id !== 'normal';
    return vInfo.id === ord.requiredVariety;
  }

  getUpgradeLevel(id) {
    return this.upgrades[id] || 0;
  }

  getUpgradeValue(id) {
    const def = UPGRADES[id];
    if (!def) return 0;
    const lvl = this.getUpgradeLevel(id);
    return def.values[Math.min(lvl, def.values.length - 1)];
  }

  isUpgradeUnlocked(id) {
    const def = UPGRADES[id];
    if (!def || !def.requires) return true;
    return this.getUpgradeLevel(def.requires.id) >= def.requires.level;
  }

  getUpgradeRequirementText(id) {
    const def = UPGRADES[id];
    if (!def || !def.requires) return '';
    const reqDef = UPGRADES[def.requires.id];
    return `Richiede ${reqDef ? reqDef.name : def.requires.id} Lv.${def.requires.level}`;
  }

  getNextUpgradeCost(id) {
    const def = UPGRADES[id];
    const lvl = this.getUpgradeLevel(id);
    if (lvl >= def.maxLevel) return null;
    const discount = Math.max(
      0.45,
      1.0 - this.getPrestigeLevel('galacticEmpire') * 0.1 - this.getPrestigeLevel('sovereignOfOrbit') * 0.07
    );
    return Math.max(10, Math.round(def.costs[lvl] * discount));
  }

  canBuyUpgrade(id) {
    if (!this.isUpgradeUnlocked(id) && !this.admin.freeShop) return false;
    const cost = this.getNextUpgradeCost(id);
    if (cost === null) return false;
    return this.admin.freeShop || this.credits >= cost;
  }

  buyUpgrade(id) {
    if (!this.canBuyUpgrade(id)) return false;
    const cost = this.admin.freeShop ? 0 : this.getNextUpgradeCost(id);
    this.credits -= cost;
    this.upgrades[id] = (this.upgrades[id] || 0) + 1;

    this.refreshAllOrderBonuses();

    this.checkTrophies();
    this.save();
    this.emit('upgrade', { id, level: this.upgrades[id] });
    return true;
  }

  getCarryCapacity() {
    return (
      this.getUpgradeValue('carryCapacity') +
      this.getUpgradeValue('pocketSatchel') +
      this.getUpgradeValue('megaCarry') +
      this.getUpgradeValue('quantumPockets') +
      this.getUpgradeValue('titanArms') +
      this.getPrestigeValue('warpBoots') +
      this.getPrestigeLevel('sovereignOfOrbit') * 5
    );
  }

  getWaterCapacity() {
    return (
      this.getUpgradeValue('waterCapacity') +
      this.getUpgradeValue('bubblerJets') +
      this.getUpgradeValue('quantumTank') +
      this.getPrestigeValue('hydroResonance')
    );
  }

  getCrankBasketCapacity() {
    return (
      12 +
      this.getUpgradeValue('binCapacity') +
      this.getUpgradeValue('hopperOverdrive') +
      this.getPrestigeValue('titanReach')
    );
  }

  getPeeledBinCapacity() {
    return (
      16 +
      this.getUpgradeValue('binCapacity') +
      this.getUpgradeValue('hopperOverdrive') +
      this.getPrestigeValue('titanReach')
    );
  }

  getReachDistance() {
    return (
      this.getUpgradeValue('reachDistance') +
      this.getUpgradeValue('zeroGToss') +
      this.getPrestigeLevel('titanReach') * 0.8
    );
  }

  getPeelThreshold() {
    return Math.max(
      72,
      this.getUpgradeValue('easyThreshold') -
        this.getUpgradeValue('warmBath') -
        this.getPrestigeValue('sixthSense')
    );
  }

  getEffectiveMoveSpeed(isSprinting = false) {
    const base =
      this.getUpgradeValue('moveSpeed') *
      this.getUpgradeValue('featherStep') *
      this.getUpgradeValue('gravBoots') *
      this.getUpgradeValue('cosmicStamina') *
      (1.0 + this.getPrestigeLevel('warpBoots') * 0.12);
    const sprintMult = isSprinting
      ? this.getUpgradeValue('sprintBoost') * this.getUpgradeValue('nebulaSprint')
      : 1.0;
    return base * sprintMult * (this.admin.superSpeed ? 2.5 : 1.0);
  }

  getEffectiveCrankSpeed() {
    return (
      this.getUpgradeValue('crankSpeed') *
      this.getUpgradeValue('quickHands') *
      this.getUpgradeValue('lubricantOil') *
      this.getUpgradeValue('ambidextrous') *
      this.getUpgradeValue('hyperCrank') *
      (this.getPrestigeValue('hyperCrankMastery') || 1.0) *
      this.getEventPeelBoost() *
      (this.admin.instantCrank ? 12.0 : 1.0)
    );
  }

  getEffectiveAutoCrankRate() {
    const base = this.getUpgradeValue('autoCrank');
    if (base <= 0) return 0;
    return (
      base *
      this.getUpgradeValue('servoMotor') *
      this.getUpgradeValue('hyperCrank') *
      this.getUpgradeValue('singularityCore') *
      (this.getPrestigeValue('hyperCrankMastery') || 1.0)
    );
  }

  getEffectiveAutoRotateSpeed() {
    const base = this.getUpgradeValue('autoRotate');
    if (base <= 0) return 0;
    return base * this.getUpgradeValue('gyroLock');
  }

  getEffectivePeelBrushAngle(isCrit = false) {
    const peelerVal = this.getUpgradeValue('peelerTier');
    const base = 0.23 + peelerVal * 0.23;
    const mult =
      this.getUpgradeValue('hydroSoftener') *
      this.getUpgradeValue('ceramicEdge') *
      this.getUpgradeValue('wristGyro') *
      this.getUpgradeValue('laserAssist') *
      (this.getPrestigeValue('astralBlade') || 1.0) *
      (1.0 + this.getPrestigeLevel('bladeOfEternity') * 0.14) *
      (0.92 + this.getUpgradeValue('cosmicStamina') * 0.08) *
      (0.88 + this.getUpgradeValue('astralMastery') * 0.12) *
      (0.88 + this.getUpgradeValue('singularityCore') * 0.12) *
      this.getEventPeelBoost();
    return Math.min(1.12, base * mult * (isCrit ? 1.38 : 1.0));
  }

  getBasePotatoDisplayPrice() {
    const base =
      (this.getUpgradeValue('potatoPrice') + this.getUpgradeValue('organicSeal')) *
      this.getUpgradeValue('luxuryCrate') *
      this.getUpgradeValue('chefNetwork') *
      (this.getPrestigeValue('siderealWrist') || 1.0) *
      (this.getPrestigeValue('bladeOfEternity') || 1.0) *
      this.getGlobalCreditMultiplier();
    return Math.round(base);
  }

  getPotatoVarietyInfo(potato) {
    const vId = potato?.variety || (potato?.golden ? 'golden' : 'normal');
    return POTATO_VARIETIES[vId] || POTATO_VARIETIES.normal;
  }

  getPotatoPayout(potato, batchSize = 1) {
    const base =
      (this.getUpgradeValue('potatoPrice') + this.getUpgradeValue('organicSeal')) *
      this.getUpgradeValue('luxuryCrate') *
      this.getUpgradeValue('chefNetwork') *
      (this.getPrestigeValue('siderealWrist') || 1.0) *
      (this.getPrestigeValue('bladeOfEternity') || 1.0);

    const vInfo = this.getPotatoVarietyInfo(potato);
    const isRare = vInfo.id !== 'normal';
    const solarBloomMult =
      isRare && this.activeEvent && this.activeEvent.id === 'solar_bloom' ? 1.75 : 1.0;

    let varietyMult = isRare
      ? (vInfo.mult + this.getUpgradeValue('solarHarvest')) *
        this.getUpgradeValue('goldenMult') *
        (this.getPrestigeValue('solarAlchemy') || 1.0) *
        solarBloomMult
      : 1.0;

    let isDiamond = false;
    const diamondChance = Math.min(
      0.95,
      this.getUpgradeValue('diamondSpuds') + this.getPrestigeValue('diamondEdge')
    );
    if (isRare && Math.random() < diamondChance) {
      varietyMult *= 2.0;
      isDiamond = true;
    }

    const maxStreak = this.getUpgradeLevel('chefNetwork') > 0 ? 60 : 20;
    const streakMult = 1.0 + Math.min(maxStreak, this.ordersCompleted) * this.getUpgradeValue('streakBonus');
    const xlMult =
      this.currentOrder && this.currentOrder.required >= 5
        ? this.getUpgradeValue('expressTube')
        : 1.0;
    const bulkMult = batchSize >= 3 ? this.getUpgradeValue('bulkDiscount') : 1.0;

    let amount = base * varietyMult * streakMult * xlMult * bulkMult * this.getGlobalCreditMultiplier();

    const tipChance = Math.min(
      1.0,
      this.getUpgradeValue('galacticTips') +
        this.getPrestigeValue('expressConvoy') +
        (this.getUpgradeLevel('royalCatering') > 0 ? 0.25 : 0)
    );
    let gotTip = false;
    if (tipChance > 0 && Math.random() < tipChance) {
      amount *= 1.0 + this.getUpgradeValue('tipJar') + this.getPrestigeLevel('expressConvoy') * 0.25;
      gotTip = true;
    }

    return { payout: Math.round(amount), gotTip, isDiamond, variety: vInfo };
  }

  recordPeeledPotato(potatoData) {
    this.totalPeeled += 1;
    const vInfo = this.getPotatoVarietyInfo(potatoData);
    if (vInfo.id !== 'normal') {
      this.totalCosmicPeeled += 1;
    }
    this.checkTrophies();
    this.save();
    this.emit('peeled', potatoData);
  }

  canCarry(type) {
    if (this.carriedItems.length >= this.getCarryCapacity()) return false;
    if (this.carriedType === null || this.carriedItems.length === 0) return true;
    return this.carriedType === type;
  }

  addCarried(type, potatoData) {
    if (!this.canCarry(type)) return false;
    this.carriedType = type;
    this.carriedItems.push(potatoData);
    this.emit('inventory');
    return true;
  }

  popCarried() {
    if (this.carriedItems.length === 0) return null;
    const item = this.carriedItems.pop();
    if (this.carriedItems.length === 0) {
      this.carriedType = null;
    }
    this.emit('inventory');
    return item;
  }

  deliverPeeledPotato(potatoData, batchSize = 1) {
    const { payout, gotTip, isDiamond, variety } = this.getPotatoPayout(potatoData, batchSize);
    this.credits += payout;
    this.runCredits += payout;
    this.lifetimeCredits += payout;
    this.totalDelivered += 1;

    const hasActive = this.hasActiveOrder();
    const waiting = this.isBoardWaiting();
    const matchedOrder = hasActive && !waiting && this.doesPotatoMatchOrder(potatoData, this.currentOrder);
    if (matchedOrder) {
      this.currentOrder.delivered += 1;
    }

    let orderDone = null;
    if (hasActive && !waiting && this.currentOrder.delivered >= this.currentOrder.required) {
      const bonus = this.currentOrder.bonusReward;
      this.credits += bonus;
      this.runCredits += bonus;
      this.lifetimeCredits += bonus;
      this.ordersCompleted += 1;
      this.runOrders += 1;
      orderDone = {
        completed: { ...this.currentOrder },
        bonus,
      };
      // Clear active mission and trigger cosmic cargo arrival (~6s) so all 3 fresh missions reappear together!
      this.activeOrderSlot = null;
      this.currentOrder = null;
      this.orderCooldowns = [6.0, 6.0, 6.0];
    }

    this.checkTrophies();
    this.save();
    this.emit('delivery', { payout, gotTip, isDiamond, variety, orderDone, matchedOrder });
    return { payout, gotTip, isDiamond, variety, orderDone, matchedOrder };
  }

  addPassiveCredits(amount) {
    if (amount <= 0) return;
    const rounded = Math.round(amount);
    this.credits += rounded;
    this.runCredits += rounded;
    this.lifetimeCredits += rounded;
    this.checkTrophies();
    this.save();
    this.emit('passive');
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit(event = 'update', payload = null) {
    for (const fn of this.listeners) {
      fn(event, payload, this);
    }
  }

  save(immediate = false) {
    if (immediate) {
      if (this.saveTimer) {
        clearTimeout(this.saveTimer);
        this.saveTimer = null;
      }
      this.writeSaveNow();
      return;
    }
    if (this.saveTimer) return;
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      this.writeSaveNow();
    }, 800);
  }

  setSaveManager(mgr) {
    this.saveManager = mgr;
  }

  serialize() {
    return {
      credits: this.credits,
      runCredits: this.runCredits,
      lifetimeCredits: this.lifetimeCredits,
      ordersCompleted: this.ordersCompleted,
      runOrders: this.runOrders,
      totalPeeled: this.totalPeeled,
      totalCosmicPeeled: this.totalCosmicPeeled,
      totalDelivered: this.totalDelivered,
      sfxMuted: this.sfxMuted,
      masterMuted: this.masterMuted,
      autoRotateEnabled: this.autoRotateEnabled,
      rebirthCount: this.rebirthCount,
      sectorIndex: this.sectorIndex,
      prestigePoints: this.prestigePoints,
      prestigeTreeWindowOpen: this.prestigeTreeWindowOpen,
      prestigeUpgrades: this.prestigeUpgrades,
      settings: this.settings,
      upgrades: this.upgrades,
      unlockedTrophies: this.unlockedTrophies,
      customization: this.customization,
      nextPotatoId: this.nextPotatoId,
      carriedType: this.carriedType,
      carriedItems: this.carriedItems,
      crankBasket: this.crankBasket,
      waterTub: this.waterTub,
      peeledBin: this.peeledBin,
      droppedPotatoes: this.droppedPotatoes,
      activeOrderSlot: this.activeOrderSlot,
      orderSelectionV2: true,
      orderBoard: this.orderBoard,
      currentOrder: this.currentOrder,
      savedAt: this.savedAt || 0,
    };
  }

  writeSaveNow() {
    this.savedAt = Date.now();
    if (this.saveManager) {
      this.saveManager.saveNow({ syncCloud: false, silent: true });
      return;
    }
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.serialize()));
    } catch {
      // Ignore storage errors
    }
  }

  load() {
    const keys = [SAVE_KEY, `${SAVE_KEY}_bak`, 'patate_in_orbita_save_v1'];
    for (const k of keys) {
      try {
        const raw = localStorage.getItem(k);
        if (!raw) continue;
        const data = JSON.parse(raw);
        if (data && typeof data === 'object') {
          this.applySerializedData(data, false);
          return;
        }
      } catch {
        // Try next backup key
      }
    }
  }

  applySerializedData(data, resetFirst = true) {
    if (!data || typeof data !== 'object') return;
    if (resetFirst) {
      this.reset(false);
    }
    try {
      const finiteNum = (v) => typeof v === 'number' && Number.isFinite(v);
      const finiteInt = (v) => (finiteNum(v) ? Math.floor(v) : null);

      if (finiteNum(data.savedAt) && data.savedAt >= 0) this.savedAt = Math.floor(data.savedAt);
      if (finiteNum(data.credits)) this.credits = Math.max(0, data.credits);
      if (finiteNum(data.lifetimeCredits)) this.lifetimeCredits = Math.max(0, data.lifetimeCredits);
      else this.lifetimeCredits = this.credits;
      if (finiteNum(data.runCredits)) this.runCredits = Math.max(0, data.runCredits);
      else this.runCredits = this.lifetimeCredits;
      if (finiteInt(data.ordersCompleted) !== null) this.ordersCompleted = Math.max(0, finiteInt(data.ordersCompleted));
      if (finiteInt(data.runOrders) !== null) this.runOrders = Math.max(0, finiteInt(data.runOrders));
      else this.runOrders = this.ordersCompleted;
      if (finiteInt(data.rebirthCount) !== null) this.rebirthCount = Math.max(0, finiteInt(data.rebirthCount));
      if (finiteInt(data.sectorIndex) !== null) {
        const sIdx = finiteInt(data.sectorIndex);
        this.sectorIndex = ((sIdx % SECTORS.length) + SECTORS.length) % SECTORS.length;
      }
      if (finiteNum(data.prestigePoints)) this.prestigePoints = Math.max(0, Math.floor(data.prestigePoints));
      if (typeof data.prestigeTreeWindowOpen === 'boolean') this.prestigeTreeWindowOpen = data.prestigeTreeWindowOpen;
      if (data.prestigeUpgrades && typeof data.prestigeUpgrades === 'object') {
        for (const key of Object.keys(PRESTIGE_TREE)) {
          const lvl = finiteInt(data.prestigeUpgrades[key]);
          if (lvl !== null) {
            this.prestigeUpgrades[key] = Math.min(PRESTIGE_TREE[key].maxLevel, Math.max(0, lvl));
          }
        }
      }
      if (finiteInt(data.totalPeeled) !== null) this.totalPeeled = Math.max(0, finiteInt(data.totalPeeled));
      if (finiteInt(data.totalCosmicPeeled) !== null) this.totalCosmicPeeled = Math.max(0, finiteInt(data.totalCosmicPeeled));
      if (finiteInt(data.totalDelivered) !== null) this.totalDelivered = Math.max(0, finiteInt(data.totalDelivered));
      if (typeof data.sfxMuted === 'boolean') this.sfxMuted = data.sfxMuted;
      if (typeof data.masterMuted === 'boolean') this.masterMuted = data.masterMuted;
      if (typeof data.autoRotateEnabled === 'boolean') this.autoRotateEnabled = data.autoRotateEnabled;
      if (data.settings && typeof data.settings === 'object') {
        const nextSettings = { ...DEFAULT_SETTINGS };
        for (const [k, defVal] of Object.entries(DEFAULT_SETTINGS)) {
          const rawVal = data.settings[k];
          if (typeof defVal === 'number') {
            if (finiteNum(rawVal)) nextSettings[k] = rawVal;
          } else if (typeof defVal === 'boolean') {
            if (typeof rawVal === 'boolean') nextSettings[k] = rawVal;
          } else if (typeof defVal === 'string') {
            if (typeof rawVal === 'string' && rawVal) nextSettings[k] = rawVal;
          }
        }
        this.settings = nextSettings;
      }
      if (data.upgrades && typeof data.upgrades === 'object') {
        for (const key of Object.keys(UPGRADES)) {
          const lvl = finiteInt(data.upgrades[key]);
          if (lvl !== null) {
            this.upgrades[key] = Math.min(UPGRADES[key].maxLevel, Math.max(0, lvl));
          }
        }
      }
      if (data.unlockedTrophies && typeof data.unlockedTrophies === 'object') {
        this.unlockedTrophies = { ...data.unlockedTrophies };
      }
      if (data.customization && typeof data.customization === 'object') {
        this.customization = {
          theme: data.customization.theme || 'warm_wood',
          watch: data.customization.watch || 'retro_brass',
          sleeve: data.customization.sleeve || 'flannel_red',
          unlockedThemes: { warm_wood: true, ...(data.customization.unlockedThemes || {}) },
          unlockedWatches: { retro_brass: true, ...(data.customization.unlockedWatches || {}) },
          unlockedSleeves: { flannel_red: true, ...(data.customization.unlockedSleeves || {}) },
          unlockedDecor: { ...(data.customization.unlockedDecor || {}) },
          enabledDecor: { ...(data.customization.enabledDecor || {}) },
        };
      }
      if (finiteInt(data.nextPotatoId) !== null && finiteInt(data.nextPotatoId) > 0) {
        this.nextPotatoId = finiteInt(data.nextPotatoId);
      }
      if (Array.isArray(data.carriedItems)) {
        const validType = data.carriedType === 'raw' || data.carriedType === 'peeled' ? data.carriedType : null;
        if (validType) {
          this.carriedItems = data.carriedItems.slice(0, this.getCarryCapacity());
          this.carriedType = this.carriedItems.length > 0 ? validType : null;
        } else {
          this.carriedItems = [];
          this.carriedType = null;
        }
      }
      if (Array.isArray(data.crankBasket)) {
        this.crankBasket = data.crankBasket.slice(0, this.getCrankBasketCapacity());
      }
      if (Array.isArray(data.waterTub)) {
        this.waterTub = data.waterTub.slice(0, this.getWaterCapacity());
      }
      if (Array.isArray(data.peeledBin)) {
        this.peeledBin = data.peeledBin.slice(0, this.getPeeledBinCapacity());
      }
      if (Array.isArray(data.droppedPotatoes)) {
        this.droppedPotatoes = data.droppedPotatoes.slice(0, 40);
      }
      if (Array.isArray(data.orderBoard) && data.orderBoard.length === 3) {
        const anyCompleted = data.orderBoard.some((o) => o && o.delivered >= o.required);
        if (anyCompleted) {
          // Player reloaded during post-completion cargo arrival: spawn 3 fresh missions ready to choose!
          this.orderBoard = this.generateOrderBoard((this.runOrders || 0) + 1);
          this.activeOrderSlot = null;
          this.currentOrder = null;
          this.hasUnseenOrders = true;
        } else {
          this.orderBoard = data.orderBoard;
          if (data.orderSelectionV2) {
            if (typeof data.activeOrderSlot === 'number' && data.activeOrderSlot >= 0 && data.activeOrderSlot <= 2) {
              this.activeOrderSlot = data.activeOrderSlot;
              this.currentOrder = this.orderBoard[this.activeOrderSlot];
              this.hasUnseenOrders = false;
            } else {
              this.activeOrderSlot = null;
              this.currentOrder = null;
              this.hasUnseenOrders = true;
            }
          } else {
            // Migrate legacy save: keep active mission only if already in progress (delivered > 0)
            const legacySlot = Math.max(0, Math.min(2, data.activeOrderSlot || 0));
            const legacyOrd = this.orderBoard[legacySlot];
            if (legacyOrd && legacyOrd.delivered > 0) {
              this.activeOrderSlot = legacySlot;
              this.currentOrder = legacyOrd;
              this.hasUnseenOrders = false;
            } else {
              this.activeOrderSlot = null;
              this.currentOrder = null;
              this.hasUnseenOrders = true;
            }
          }
        }
      } else if (data.currentOrder && typeof data.currentOrder.required === 'number') {
        this.orderBoard = this.generateOrderBoard((this.runOrders || 0) + 1);
        this.orderBoard[0] = { tier: 'quick', requiredVariety: null, ...data.currentOrder };
        if (this.orderBoard[0].delivered > 0 && this.orderBoard[0].delivered < this.orderBoard[0].required) {
          this.activeOrderSlot = 0;
          this.currentOrder = this.orderBoard[0];
          this.hasUnseenOrders = false;
        } else {
          this.activeOrderSlot = null;
          this.currentOrder = null;
          this.hasUnseenOrders = true;
        }
      }
      this.refreshAllOrderBonuses();
      this.checkTrophies();
      if (resetFirst) this.emit('update');
    } catch {
      // Ignore corrupted saves
    }
  }
}
