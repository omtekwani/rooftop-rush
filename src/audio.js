// Synthesized Web Audio SFX + gapless lazy-loaded soothing lo-fi BGM loop.
let ctx = null;
let muted = localStorage.getItem('rr-muted') === '1';
let musicMuted = false;

let bgmGain = null;
let bgmSource = null;
let bgmBuffer = null;
let bgmLoading = false;
let bgmDucked = false;

function ac() {
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    ctx = new C();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function targetBgmGain() {
  if (muted || musicMuted) return 0.0001;
  return bgmDucked ? 0.07 : 0.24; // gentle & easy on the ears
}

function applyBgmGain() {
  if (!bgmGain || !ctx) return;
  const now = ctx.currentTime;
  bgmGain.gain.cancelScheduledValues(now);
  bgmGain.gain.setTargetAtTime(targetBgmGain(), now, 0.18);
}

async function ensureBgm() {
  if (bgmSource || bgmLoading) {
    applyBgmGain();
    return;
  }
  const c = ac();
  if (!c) return;
  bgmLoading = true;
  try {
    if (!bgmBuffer) {
      const res = await fetch('/audio/tokyo-lofi.mp3');
      if (!res.ok) return;
      const buf = await res.arrayBuffer();
      bgmBuffer = await c.decodeAudioData(buf);
    }
    bgmGain = c.createGain();
    bgmGain.gain.value = 0.0001;
    bgmGain.connect(c.destination);
    bgmSource = c.createBufferSource();
    bgmSource.buffer = bgmBuffer;
    bgmSource.loop = true;
    bgmSource.connect(bgmGain);
    bgmSource.start(0);
    applyBgmGain();
  } catch {
    /* Graceful silent fallback if audio file is unavailable */
  } finally {
    bgmLoading = false;
  }
}

function tone(freq, dur, type = 'triangle', vol = 0.05, slide = 0, delay = 0) {
  if (muted) return;
  const c = ac();
  if (!c) return;
  const t0 = c.currentTime + delay;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t0 + dur);
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(c.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

export const sfx = {
  unlock() {
    ac();
    ensureBgm();
  },
  jump: () => tone(360, 0.14, 'triangle', 0.055, 280),
  slide: () => tone(230, 0.18, 'triangle', 0.04, -120),
  coin: () => { tone(988, 0.07, 'triangle', 0.042); tone(1480, 0.09, 'triangle', 0.036, 0, 0.055); },
  boost: () => tone(320, 0.36, 'sine', 0.055, 680),
  zip: () => tone(640, 0.4, 'sine', 0.045, -220),
  magnet: () => { tone(440, 0.14, 'sine', 0.045, 220); tone(660, 0.2, 'sine', 0.04, 220, 0.1); },
  doubleCoins: () => { tone(784, 0.1, 'triangle', 0.045); tone(1047, 0.14, 'triangle', 0.045, 0, 0.09); },
  shieldBreak: () => { tone(420, 0.22, 'triangle', 0.06, -240); tone(260, 0.25, 'sine', 0.05, -120, 0.08); },
  nearMiss: () => { tone(880, 0.08, 'sine', 0.035, 320); },
  purchase: () => { tone(523, 0.09, 'triangle', 0.05); tone(659, 0.09, 'triangle', 0.05, 0, 0.07); tone(784, 0.16, 'triangle', 0.05, 0, 0.14); },
  crash: () => { tone(165, 0.4, 'sawtooth', 0.05, -110); tone(88, 0.42, 'triangle', 0.045, -35); },
  tick: () => tone(580, 0.07, 'triangle', 0.035),
  go: () => tone(880, 0.22, 'triangle', 0.045),
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.2, 'triangle', 0.05, 0, i * 0.11)),
  lose: () => [392, 330, 262].forEach((f, i) => tone(f, 0.24, 'triangle', 0.04, 0, i * 0.14)),
  setMusicMuted(v) {
    musicMuted = Boolean(v);
    applyBgmGain();
  },
  setDucked(v) {
    bgmDucked = Boolean(v);
    applyBgmGain();
  },
  get muted() { return muted; },
  toggle() {
    muted = !muted;
    localStorage.setItem('rr-muted', muted ? '1' : '0');
    applyBgmGain();
    return muted;
  },
};
