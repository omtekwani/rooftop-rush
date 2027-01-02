// Persistent player state (localStorage) with per-world unlocks & 3-courier migration.
const KEY = 'rr-progress';
const VALID_CHARS = ['ren', 'champ', 'dash'];
const DEFAULT_OUTFITS = ['ren-flame', 'champ-classic', 'dash-street'];

const DEFAULTS = {
  world: 'mumbai',
  unlocked: 1,
  unlockedByWorld: { tokyo: 1, mumbai: 1, paris: 1, sf: 1 },
  stars: {},
  best: {},
  coins: 0,
  ownedChars: ['ren', 'champ', 'dash'],
  ownedOutfits: [...DEFAULT_OUTFITS],
  selectedChar: 'ren',
  selectedOutfit: 'ren-flame',
  difficulty: 'medium',
  streak: { count: 0, lastDay: '' },
  dailyDoneDay: '',
  musicMuted: false,
  quality: 'auto',
};

function sanitize(raw) {
  const s = { ...DEFAULTS, ...(raw && typeof raw === 'object' ? raw : {}) };
  if (!['tokyo', 'mumbai', 'paris', 'sf'].includes(s.world)) s.world = 'tokyo';
  const legacyTokyo = Math.max(1, Math.min(5, parseInt(s.unlocked, 10) || 1));
  const uw = s.unlockedByWorld && typeof s.unlockedByWorld === 'object' ? s.unlockedByWorld : {};
  s.unlockedByWorld = {
    tokyo: Math.max(legacyTokyo, Math.min(5, parseInt(uw.tokyo, 10) || 1)),
    mumbai: Math.max(1, Math.min(5, parseInt(uw.mumbai, 10) || 1)),
    paris: Math.max(1, Math.min(5, parseInt(uw.paris, 10) || 1)),
    sf: Math.max(1, Math.min(5, parseInt(uw.sf, 10) || 1)),
  };
  s.unlocked = s.unlockedByWorld.tokyo;
  s.coins = Math.max(0, parseInt(s.coins, 10) || 0);
  s.stars = s.stars && typeof s.stars === 'object' ? { ...s.stars } : {};
  s.best = s.best && typeof s.best === 'object' ? { ...s.best } : {};
  s.ownedChars = Array.isArray(s.ownedChars)
    ? [...new Set(['ren', 'champ', 'dash', ...s.ownedChars.filter((c) => VALID_CHARS.includes(c))])]
    : ['ren', 'champ', 'dash'];
  s.ownedOutfits = Array.isArray(s.ownedOutfits)
    ? [...new Set([...DEFAULT_OUTFITS, ...s.ownedOutfits])]
    : [...DEFAULT_OUTFITS];
  if (!['easy', 'medium', 'hard'].includes(s.difficulty)) s.difficulty = 'medium';
  if (!s.streak || typeof s.streak !== 'object') s.streak = { count: 0, lastDay: '' };
  s.streak = { count: Math.max(0, parseInt(s.streak.count, 10) || 0), lastDay: String(s.streak.lastDay || '') };
  s.dailyDoneDay = String(s.dailyDoneDay || '');
  s.musicMuted = Boolean(s.musicMuted);
  if (!['auto', 'low', 'medium', 'high'].includes(s.quality)) s.quality = 'auto';
  if (!VALID_CHARS.includes(s.selectedChar) || !s.ownedChars.includes(s.selectedChar)) s.selectedChar = 'ren';
  if (!s.ownedOutfits.includes(s.selectedOutfit)) s.selectedOutfit = 'ren-flame';
  return s;
}

export const store = {
  load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return sanitize({ world: 'tokyo' });
      return sanitize(JSON.parse(raw));
    } catch {
      return sanitize({ world: 'tokyo' });
    }
  },
  save(p) {
    try {
      localStorage.setItem(KEY, JSON.stringify(sanitize(p)));
    } catch { /* ignore storage quota errors */ }
  },
  update(fn) {
    const p = this.load();
    fn(p);
    this.save(p);
    return p;
  },
};

export function todayKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function yesterdayKey(date = new Date()) {
  const prev = new Date(date);
  prev.setDate(prev.getDate() - 1);
  return todayKey(prev);
}
