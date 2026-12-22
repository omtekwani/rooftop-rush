// Level design. Speeds are derived so that running the whole level without
// boosts covers `pace` × distance before dark. pace < 1 means you need some
// blue boost orbs (or zip lines) to make it in time.
const RAW = [
  { district: 'Shibuya',   jp: '渋谷',   distance: 600,  time: 50, pace: 1.03, gap: 3.4, roof: [55, 85], spacing: [17, 24], zip: 0.15 },
  { district: 'Akihabara', jp: '秋葉原', distance: 850,  time: 60, pace: 0.98, gap: 4.0, roof: [50, 80], spacing: [15, 21], zip: 0.25 },
  { district: 'Shinjuku',  jp: '新宿',   distance: 1100, time: 70, pace: 0.96, gap: 4.5, roof: [45, 75], spacing: [13, 19], zip: 0.3 },
  { district: 'Ikebukuro', jp: '池袋',   distance: 1350, time: 78, pace: 0.95, gap: 5.0, roof: [45, 70], spacing: [12, 17], zip: 0.35 },
  { district: 'Roppongi',  jp: '六本木', distance: 1700, time: 88, pace: 0.94, gap: 5.5, roof: [40, 65], spacing: [11, 15], zip: 0.4 },
];

export const LEVELS = RAW.map((l, i) => {
  const avg = (l.pace * l.distance) / l.time;
  return { ...l, id: i + 1, s0: avg * 0.86, s1: avg * 1.14 };
});

// Endless, obstacle-free level used for the animated menu background.
export const DEMO = {
  id: 0, demo: true, district: 'Tokyo', jp: '東京', distance: Infinity, time: Infinity,
  gap: 3.2, roof: [40, 70], spacing: [20, 30], zip: 0, s0: 9, s1: 9,
};
