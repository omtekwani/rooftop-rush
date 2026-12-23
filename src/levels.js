// Level definitions + Easy / Medium / Hard difficulty tuning + Daily Challenge.
// Time-based spacing floors prevent obstacles from arriving faster than jump/slide
// durations even while boosted (fixing the v1.1 Shinjuku Level 3 spike).
const RAW = [
  { district: 'Shibuya',   jp: '渋谷',   distance: 600,  time: 50, pace: 1.03, gap: 3.4, roof: [55, 85], spacing: [17, 24], zip: 0.15 },
  { district: 'Akihabara', jp: '秋葉原', distance: 850,  time: 60, pace: 0.98, gap: 4.0, roof: [50, 80], spacing: [15, 21], zip: 0.25 },
  { district: 'Shinjuku',  jp: '新宿',   distance: 1100, time: 70, pace: 0.96, gap: 4.5, roof: [45, 75], spacing: [13, 19], zip: 0.30 },
  { district: 'Ikebukuro', jp: '池袋',   distance: 1350, time: 78, pace: 0.95, gap: 5.0, roof: [45, 70], spacing: [12, 17], zip: 0.35 },
  { district: 'Roppongi',  jp: '六本木', distance: 1700, time: 88, pace: 0.94, gap: 5.5, roof: [40, 65], spacing: [11, 15], zip: 0.40 },
];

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
    desc: 'Slower pace · 1 free shield',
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
    desc: 'Balanced · 1 stumble grace',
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
    desc: '1-hit fail · 1.6× coins',
  },
};

export const LEVELS = RAW.map((l, i) => {
  const avg = (l.pace * l.distance) / l.time;
  return { ...l, id: i + 1, s0: avg * 0.86, s1: avg * 1.14 };
});

export function getLevelConfig(levelOrId, diffId = 'medium', daily = null) {
  const base = typeof levelOrId === 'number' ? LEVELS[Math.max(0, Math.min(LEVELS.length - 1, levelOrId - 1))] : levelOrId;
  const diff = DIFFICULTIES[diffId] || DIFFICULTIES.medium;
  const time = Math.round(base.time * diff.timeMult);
  const pace = Math.max(0.90, base.pace + diff.paceBonus);
  const avg = ((pace * base.distance) / time) * (diff.speedMult / 0.95);
  return {
    ...base,
    time,
    pace,
    gap: base.gap * diff.gapMult,
    s0: avg * 0.86,
    s1: avg * 1.14,
    diff,
    daily,
  };
}

// Deterministic daily challenge from YYYY-MM-DD
const DAILY_MODS = [
  { id: 'coin-rain', label: 'Coin Rain', desc: 'Extra coins & 1.5× coin bonus', coinMult: 1.5, boostBonus: 0, magnetStart: 0 },
  { id: 'boost-fever', label: 'Boost Fever', desc: 'Frequent blue speed orbs', coinMult: 1.25, boostBonus: 18, magnetStart: 0 },
  { id: 'magnet-run', label: 'Magnet Surge', desc: 'Start with a 12s Coin Magnet', coinMult: 1.3, boostBonus: 0, magnetStart: 12 },
];

export function getDailyChallenge(dateStr) {
  let h = 2166136261;
  for (let i = 0; i < dateStr.length; i++) {
    h ^= dateStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const seed = Math.abs(h);
  const levelId = (seed % LEVELS.length) + 1;
  const mod = DAILY_MODS[(seed >>> 3) % DAILY_MODS.length];
  return {
    dateStr,
    levelId,
    district: LEVELS[levelId - 1].district,
    jp: LEVELS[levelId - 1].jp,
    mod,
    bonusCoins: 100,
  };
}

// Endless, obstacle-free level used for the animated menu background.
export const DEMO = {
  id: 0, demo: true, district: 'Tokyo', jp: '東京', distance: Infinity, time: Infinity,
  gap: 3.2, roof: [40, 70], spacing: [20, 30], zip: 0, s0: 9, s1: 9,
  diff: DIFFICULTIES.medium,
};
