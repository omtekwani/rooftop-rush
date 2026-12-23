// Persistent player state (localStorage) with backwards-compatible v1.1 migration.
const KEY = 'rr-progress';

const DEFAULTS = {
  unlocked: 1,
  stars: {},
  best: {},
  coins: 0,
  ownedChars: ['ren'],
  ownedOutfits: ['ren-flame', 'aarav-dabba', 'maya-fog', 'chloe-cafe'],
  selectedChar: 'ren',
  selectedOutfit: 'ren-flame',
  difficulty: 'medium',
  streak: { count: 0, lastDay: '' },
  dailyDoneDay: '',
  musicMuted: false,
};

function sanitize(raw) {
  const s = { ...DEFAULTS, ...(raw && typeof raw === 'object' ? raw : {}) };
  s.unlocked = Math.max(1, Math.min(5, parseInt(s.unlocked, 10) || 1));
  s.coins = Math.max(0, parseInt(s.coins, 10) || 0);
  s.stars = s.stars && typeof s.stars === 'object' ? { ...s.stars } : {};
  s.best = s.best && typeof s.best === 'object' ? { ...s.best } : {};
  s.ownedChars = Array.isArray(s.ownedChars) && s.ownedChars.length ? [...new Set(['ren', ...s.ownedChars])] : ['ren'];
  s.ownedOutfits = Array.isArray(s.ownedOutfits) && s.ownedOutfits.length
    ? [...new Set([...DEFAULTS.ownedOutfits, ...s.ownedOutfits])]
    : [...DEFAULTS.ownedOutfits];
  if (!['easy', 'medium', 'hard'].includes(s.difficulty)) s.difficulty = 'medium';
  if (!s.streak || typeof s.streak !== 'object') s.streak = { count: 0, lastDay: '' };
  s.streak = { count: Math.max(0, parseInt(s.streak.count, 10) || 0), lastDay: String(s.streak.lastDay || '') };
  s.dailyDoneDay = String(s.dailyDoneDay || '');
  s.musicMuted = Boolean(s.musicMuted);
  if (!s.ownedChars.includes(s.selectedChar)) s.selectedChar = 'ren';
  if (!s.ownedOutfits.includes(s.selectedOutfit)) s.selectedOutfit = 'ren-flame';
  return s;
}

export const store = {
  load() {
    try {
      return sanitize(JSON.parse(localStorage.getItem(KEY) || '{}'));
    } catch {
      return sanitize({});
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
