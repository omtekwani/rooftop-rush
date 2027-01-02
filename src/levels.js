// Multi-world level definitions (Tokyo & Mumbai Vada Pav!) + Difficulty + Daily Challenge.

export const WORLDS = {
  tokyo: {
    id: 'tokyo',
    name: 'Tokyo',
    native: '東京',
    kicker: '屋上ラッシュ · TOKYO',
    bgm: '/audio/tokyo-lofi.mp3',
    tagline: 'Dash across bilingual neon Tokyo rooftops with lo-fi sunset beats. Deliver the package before the city goes dark.',
    landmark: 'tokyo-tower',
    roofColor: '#3f3954',
    edgeA: 0x3ff0ff,
    edgeB: 0xff3d8b,
    tankColor: 0xdfe6f0,
    tankBandColor: 0x3a7bd5,
    boostHex: 0x39f3ff,
    boostRgba: 'rgba(57,243,255,0.95)',
    skyKeys: [
      [0.0, '#3d3a8f', '#ff9a5c', '#ffcf8a'],
      [0.45, '#2b2266', '#ff5c7a', '#9a3a6e'],
      [0.75, '#140f3a', '#6a2c7a', '#2c1645'],
      [1.0, '#05061a', '#1c1442', '#0b0920'],
    ],
    signs: [
      ['ラーメン', 'RAMEN', '#ff3d8b'],
      ['配達', 'DELIVERY', '#3ff0ff'],
      ['カラオケ', 'KARAOKE', '#ffe14d'],
      ['ゲーム', 'ARCADE', '#ff8a3d'],
      ['寿司', 'SUSHI', '#9dff5a'],
      ['東京', 'TOKYO', '#b18cff'],
      ['カフェ', 'CAFE', '#3ff0ff'],
      ['24H', 'OPEN 24H', '#ffe14d'],
      ['居酒屋', 'IZAKAYA', '#ff3d8b'],
      ['ネオン', 'NEON', '#b18cff'],
    ],
    banners: [
      ['ラーメン', 'RAMEN', '#ff3d8b'],
      ['カラオケ', 'KARAOKE', '#3ff0ff'],
      ['セール', 'SALE', '#ffe14d'],
      ['ゲーム', 'ARCADE', '#9dff5a'],
    ],
    finish: ['配達', 'DELIVERY', '#ffe14d'],
    districts: [
      { district: 'Shibuya',   jp: '渋谷',   distance: 600,  time: 50, pace: 1.03, gap: 3.4, roof: [55, 85], spacing: [17, 24], zip: 0.15 },
      { district: 'Akihabara', jp: '秋葉原', distance: 850,  time: 60, pace: 0.98, gap: 4.0, roof: [50, 80], spacing: [15, 21], zip: 0.25 },
      { district: 'Shinjuku',  jp: '新宿',   distance: 1100, time: 70, pace: 0.96, gap: 4.5, roof: [45, 75], spacing: [13, 19], zip: 0.30 },
      { district: 'Ikebukuro', jp: '池袋',   distance: 1350, time: 78, pace: 0.95, gap: 5.0, roof: [45, 70], spacing: [12, 17], zip: 0.35 },
      { district: 'Roppongi',  jp: '六本木', distance: 1700, time: 88, pace: 0.94, gap: 5.5, roof: [40, 65], spacing: [11, 15], zip: 0.40 },
    ],
  },
  mumbai: {
    id: 'mumbai',
    name: 'Mumbai',
    native: 'मुंबई',
    kicker: 'वडा पाव एक्सप्रेस · MUMBAI',
    bgm: '/audio/mumbai-lofi.mp3',
    tagline: 'Sprint across golden-hour Mumbai chawls, Sintex tanks & laundry lines! Deliver piping-hot Vada Pav before dusk falls.',
    landmark: 'sea-link',
    roofColor: '#8b6f5c',
    edgeA: 0xd99b52,
    edgeB: 0xc25438,
    tankColor: 0x181a20,
    tankBandColor: 0xfacc15,
    boostHex: 0x39ff88,
    boostRgba: 'rgba(57,255,136,0.95)',
    skyKeys: [
      [0.0, '#7888a8', '#e6a672', '#f7cf9c'],
      [0.45, '#594f78', '#de8656', '#c96f55'],
      [0.75, '#2b2448', '#8c4c57', '#422c3c'],
      [1.0, '#0d1024', '#2c223c', '#141122'],
    ],
    signs: [
      ['वडा पाव', 'VADA PAV', '#ff8a1f'],
      ['चाय', 'CHAI', '#ffe14d'],
      ['डिलीवरी', 'DELIVERY', '#39ff88'],
      ['सिनेमा', 'CINEMA', '#ff2e7a'],
      ['मसाला', 'MASALA', '#ff5a36'],
      ['मुंबई', 'MUMBAI', '#3ff0ff'],
      ['बाज़ार', 'BAZAAR', '#ffd23a'],
      ['गरम', 'HOT PAV', '#ff3d8b'],
      ['एक्सप्रेस', 'EXPRESS', '#39ff88'],
      ['24H', 'OPEN 24H', '#ffaa2b'],
    ],
    banners: [
      ['वडा पाव', 'VADA PAV', '#ff8a1f'],
      ['कटिंग चाय', 'CUTTING CHAI', '#ffe14d'],
      ['बाज़ार', 'BAZAAR', '#ff2e7a'],
      ['गरमा गरम', 'HOT & SPICY', '#39ff88'],
    ],
    finish: ['गरमा गरम', 'VADA PAV DROP', '#ffaa2b'],
    // rain: showers, as fractions of the time limit. swing: how many clotheslines move.
    districts: [
      { district: 'Dadar',        jp: 'दादर',        distance: 600,  time: 50, pace: 1.03, gap: 3.4, roof: [55, 85], spacing: [17, 24], zip: 0.16, rain: [[0.5, 0.8]] },
      { district: 'Bandra',       jp: 'बांद्रा',      distance: 850,  time: 60, pace: 0.99, gap: 3.9, roof: [50, 80], spacing: [15, 21], zip: 0.25, rain: [[0.35, 0.7]], swing: 0.5 },
      { district: 'Lower Parel',  jp: 'लोअर परेल',   distance: 1100, time: 70, pace: 0.96, gap: 4.4, roof: [45, 75], spacing: [13, 19], zip: 0.30, rain: [[0.3, 0.7]], swing: 0.6 },
      { district: 'Marine Drive', jp: 'मरीन ड्राइव', distance: 1350, time: 78, pace: 0.95, gap: 4.9, roof: [45, 70], spacing: [12, 17], zip: 0.35, rain: [[0.15, 0.4], [0.6, 0.9]], swing: 0.7 },
      { district: 'Colaba',       jp: 'कोलाबा',      distance: 1700, time: 88, pace: 0.94, gap: 5.4, roof: [40, 65], spacing: [11, 15], zip: 0.40, rain: [[0.1, 0.45], [0.6, 0.95]], swing: 0.8 },
    ],
  },
  paris: {
    id: 'paris',
    name: 'Paris',
    native: 'Paris',
    kicker: 'CROISSANT EXPRESS · PARIS',
    bgm: '/audio/paris-lofi.mp3',
    tagline: 'Vault across Haussmann zinc rooftops, bistro cafés & chimneys! Deliver warm croissants before twilight falls over the Eiffel Tower.',
    landmark: 'eiffel-tower',
    roofColor: '#4c596b',
    edgeA: 0xe6c17a,
    edgeB: 0xa32428,
    tankColor: 0x3b4859,
    tankBandColor: 0xd9cdb8,
    boostHex: 0xffd26a,
    boostRgba: 'rgba(255,210,106,0.95)',
    skyKeys: [
      [0.0, '#3e467a', '#e5939b', '#f7cca8'],
      [0.45, '#2b2d5c', '#b86182', '#70446b'],
      [0.75, '#17163c', '#5c3168', '#2c1b42'],
      [1.0, '#0b0d24', '#1d183b', '#0d0c21'],
    ],
    signs: [
      ['BOULANGERIE', 'BAKERY', '#ffd26a'],
      ['CAFÉ', 'ESPRESSO', '#e86a7c'],
      ['CROISSANT', 'HOT', '#ffbe55'],
      ['PÂTISSERIE', 'SWEETS', '#ff9ec2'],
      ['MÉTRO', 'TRANSIT', '#5ce6a0'],
      ['PARIS', 'CITY', '#7ad9ff'],
      ['BAGUETTE', 'FRESH', '#ffd26a'],
      ['CRÊPES', 'WARM', '#ff8c66'],
      ['24H', 'OPEN 24H', '#ffe17a'],
      ['BISTRO', 'DINING', '#e86a7c'],
    ],
    banners: [
      ['BOULANGERIE', 'FRESH CROISSANTS', '#ffd26a'],
      ['CAFÉ DE PARIS', 'ESPRESSO', '#e86a7c'],
      ['PÂTISSERIE', 'MACARONS', '#ff9ec2'],
      ['CRÊPERIE', 'HOT CRÊPES', '#7ad9ff'],
    ],
    finish: ['BON APPÉTIT', 'CROISSANT DROP', '#ffd26a'],
    // ridge: how many roofs long enough for it carry a mansard to slide down.
    districts: [
      { district: 'Montmartre',     jp: '18e', distance: 600,  time: 50, pace: 1.03, gap: 3.4, roof: [55, 85], spacing: [17, 24], zip: 0.16, ridge: 0.55 },
      { district: 'Le Marais',      jp: '4e',  distance: 850,  time: 60, pace: 0.99, gap: 3.9, roof: [50, 80], spacing: [15, 21], zip: 0.25, ridge: 0.5 },
      { district: 'Champs-Élysées', jp: '8e',  distance: 1100, time: 70, pace: 0.96, gap: 4.4, roof: [45, 75], spacing: [13, 19], zip: 0.30, ridge: 0.6 },
      { district: 'Saint-Germain',  jp: '6e',  distance: 1350, time: 78, pace: 0.95, gap: 4.9, roof: [45, 70], spacing: [12, 17], zip: 0.35, ridge: 0.7 },
      { district: 'Trocadéro',      jp: '16e', distance: 1700, time: 88, pace: 0.94, gap: 5.4, roof: [40, 65], spacing: [11, 15], zip: 0.40, ridge: 0.8 },
    ],
  },
  sf: {
    id: 'sf',
    name: 'San Francisco',
    native: 'SF',
    kicker: 'MOBILE EXPRESS · SAN FRANCISCO',
    bgm: '/audio/sf-lofi.mp3',
    tagline: 'Race across Painted Ladies bay windows, cable-car wires & redwood water towers! Deliver flagship phones before coastal fog settles.',
    landmark: 'golden-gate',
    roofColor: '#474c54',
    edgeA: 0xe04f26,
    edgeB: 0x38e8ff,
    tankColor: 0x703826,
    tankBandColor: 0x242a33,
    boostHex: 0x38e8ff,
    boostRgba: 'rgba(56,232,255,0.95)',
    skyKeys: [
      [0.0, '#3a6ea5', '#f0b98a', '#d9e2ec'],
      [0.45, '#2b4f82', '#e08962', '#8fa3bd'],
      [0.75, '#192a54', '#7a4966', '#333d5c'],
      [1.0, '#0b1024', '#1e2442', '#101526'],
    ],
    signs: [
      ['5G HUB', 'NETWORK', '#38e8ff'],
      ['MOBILE', 'EXPRESS', '#e04f26'],
      ['BAY TECH', 'PHONES', '#67e8f9'],
      ['CABLE CAR', 'TRANSIT', '#ffd26a'],
      ['SOMA', 'STARTUP', '#a5b4fc'],
      ['AI LAB', 'CHIPSET', '#38e8ff'],
      ['SF BAY', 'CITY', '#ff8c66'],
      ['SMARTPHONE', 'NEW', '#39ff88'],
      ['24H', 'OPEN 24H', '#ffe17a'],
      ['GOLDEN GATE', 'BRIDGE', '#e04f26'],
    ],
    banners: [
      ['5G MOBILE', 'DELIVERY', '#38e8ff'],
      ['BAY TECH', 'FLAGSHIP DROP', '#e04f26'],
      ['CABLE CAR', 'SF EXPRESS', '#ffd26a'],
      ['AI HUB', 'PROTOTYPE', '#67e8f9'],
    ],
    finish: ['MOBILE DROP', '5G EXPRESS', '#38e8ff'],
    districts: [
      { district: 'Alamo Square',      jp: 'Painted Ladies', distance: 600,  time: 50, pace: 1.03, gap: 3.4, roof: [55, 85], spacing: [17, 24], zip: 0.16 },
      { district: 'Chinatown',         jp: 'Grant Ave',      distance: 850,  time: 60, pace: 0.99, gap: 3.9, roof: [50, 80], spacing: [15, 21], zip: 0.25 },
      { district: 'Nob Hill',          jp: 'Cable Car',      distance: 1100, time: 70, pace: 0.96, gap: 4.4, roof: [45, 75], spacing: [13, 19], zip: 0.30 },
      { district: 'SoMa',              jp: 'Tech Hub',       distance: 1350, time: 78, pace: 0.95, gap: 4.9, roof: [45, 70], spacing: [12, 17], zip: 0.35 },
      { district: "Fisherman's Wharf", jp: 'Bayfront',       distance: 1700, time: 88, pace: 0.94, gap: 5.4, roof: [40, 65], spacing: [11, 15], zip: 0.40 },
    ],
  },
};

export const DIFFICULTIES = {
  easy: {
    id: 'easy',
    label: 'Easy',
    tag: 'Chill Courier',
    speedMult: 0.85,
    paceBonus: 0.11,
    timeMult: 1.15,
    gapMult: 0.80,
    minSpace: 1.25,
    minSpaceBoost: 1.00,
    mixedFrom: 5,
    mixedChance: 0.10,
    zipLead: 16,
    zipGrab: 1.25,
    freeShield: 1,
    stumbleBuffer: 0,
    coinMult: 1.0,
    maxStars: 3,
  },
  medium: {
    id: 'medium',
    label: 'Medium',
    tag: 'Rush Hour',
    speedMult: 0.95,
    paceBonus: 0.03,
    timeMult: 1.05,
    gapMult: 0.92,
    minSpace: 1.00,
    minSpaceBoost: 0.80,
    mixedFrom: 4,
    mixedChance: 0.12,
    zipLead: 14,
    zipGrab: 1.10,
    freeShield: 0,
    stumbleBuffer: 1,
    coinMult: 1.25,
    maxStars: 4,
  },
  hard: {
    id: 'hard',
    label: 'Hard',
    tag: 'Sunset Pro',
    speedMult: 1.05,
    paceBonus: -0.02,
    timeMult: 1.00,
    gapMult: 1.00,
    minSpace: 0.82,
    minSpaceBoost: 0.68,
    mixedFrom: 3,
    mixedChance: 0.18,
    zipLead: 12,
    zipGrab: 0.95,
    freeShield: 0,
    stumbleBuffer: 0,
    coinMult: 1.6,
    maxStars: 5,
  },
};

export function getWorldLevels(worldId = 'tokyo') {
  const w = WORLDS[worldId] || WORLDS.tokyo;
  return w.districts.map((l, i) => {
    const avg = (l.pace * l.distance) / l.time;
    return { ...l, id: i + 1, world: w.id, s0: avg * 0.86, s1: avg * 1.14 };
  });
}

export const LEVELS = getWorldLevels('tokyo');

export function getLevelConfig(levelObj, diffId = 'medium', daily = null) {
  const diff = DIFFICULTIES[diffId] || DIFFICULTIES.medium;
  const time = Math.round(levelObj.time * diff.timeMult);
  const pace = Math.max(0.90, levelObj.pace + diff.paceBonus);
  const avg = ((pace * levelObj.distance) / time) * (diff.speedMult / 0.95);
  return {
    ...levelObj,
    time,
    pace,
    gap: levelObj.gap * diff.gapMult,
    s0: avg * 0.86,
    s1: avg * 1.14,
    diff,
    daily,
  };
}

const DAILY_MODS = [
  { id: 'coin-rain', label: 'Coin Rain', desc: 'Extra coins & 1.5× coin bonus', coinMult: 1.5, boostBonus: 0, magnetStart: 0 },
  { id: 'boost-fever', label: 'Boost Fever', desc: 'Frequent speed orbs', coinMult: 1.25, boostBonus: 18, magnetStart: 0 },
  { id: 'magnet-run', label: 'Magnet Surge', desc: 'Start with a 12s Coin Magnet', coinMult: 1.3, boostBonus: 0, magnetStart: 12 },
];

export function getDailyChallenge(dateStr, worldId = 'tokyo') {
  const lvls = getWorldLevels(worldId);
  let h = 2166136261;
  const key = `${dateStr}:${worldId}`;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const seed = Math.abs(h);
  const levelId = (seed % lvls.length) + 1;
  const mod = DAILY_MODS[(seed >>> 3) % DAILY_MODS.length];
  return {
    dateStr,
    world: worldId,
    levelId,
    district: lvls[levelId - 1].district,
    jp: lvls[levelId - 1].jp,
    mod,
    bonusCoins: 100,
  };
}

export const DEMO = {
  id: 0, demo: true, world: 'tokyo', district: 'Tokyo', jp: '東京', distance: Infinity, time: Infinity,
  gap: 3.2, roof: [40, 70], spacing: [20, 30], zip: 0, s0: 9, s1: 9,
  diff: DIFFICULTIES.medium,
};
