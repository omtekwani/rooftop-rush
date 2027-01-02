// Synthesized Web Audio SFX + per-world lazy-loaded lo-fi BGM loop switcher.
// Supports seamless switching between Tokyo lo-fi, Mumbai lo-fi, and future Google Flow/Lyria tracks!
let ctx = null;
let muted = localStorage.getItem('rr-muted') === '1';
let musicMuted = false;

let bgmGain = null;
let bgmSource = null;
let bgmLoadingTrack = null;
let activeTrackUrl = '/audio/tokyo-lofi.mp3';
let playingTrackUrl = null;
let bgmDucked = false;
const bufferCache = new Map();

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
  return bgmDucked ? 0.07 : 0.25;
}

function applyBgmGain() {
  if (!bgmGain || !ctx) return;
  const now = ctx.currentTime;
  bgmGain.gain.cancelScheduledValues(now);
  bgmGain.gain.setTargetAtTime(targetBgmGain(), now, 0.2);
}

function stopCurrentSource() {
  if (!bgmSource) return;
  try {
    bgmSource.stop();
    bgmSource.disconnect();
  } catch { /* ignore already-stopped */ }
  bgmSource = null;
  playingTrackUrl = null;
}

async function ensureBgm(url = activeTrackUrl) {
  activeTrackUrl = url;
  if (playingTrackUrl === url && bgmSource) {
    applyBgmGain();
    return;
  }
  if (bgmLoadingTrack === url) return;
  const c = ac();
  if (!c) return;
  bgmLoadingTrack = url;
  try {
    let buf = bufferCache.get(url);
    if (!buf) {
      const res = await fetch(url);
      if (!res.ok) return;
      const arr = await res.arrayBuffer();
      buf = await c.decodeAudioData(arr);
      bufferCache.set(url, buf);
    }
    // Bail if user switched worlds while decoding
    if (activeTrackUrl !== url) return;
    stopCurrentSource();
    if (!bgmGain) {
      bgmGain = c.createGain();
      bgmGain.gain.value = 0.0001;
      bgmGain.connect(c.destination);
    }
    const src = c.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.connect(bgmGain);
    src.start(0);
    bgmSource = src;
    playingTrackUrl = url;
    applyBgmGain();
  } catch {
    /* Graceful silent fallback if audio file is unavailable */
  } finally {
    if (bgmLoadingTrack === url) bgmLoadingTrack = null;
  }
}

// Rain is filtered noise, made once and looped; `setRain` only turns it up and down.
let rainGain = null, rainLevel = 0;
function applyRain() {
  if (!ctx || (!rainGain && !rainLevel)) return;
  if (!rainGain) {
    const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const soft = ctx.createBiquadFilter();
    soft.type = 'lowpass';
    soft.frequency.value = 2400;
    rainGain = ctx.createGain();
    rainGain.gain.value = 0;
    src.connect(soft).connect(rainGain).connect(ctx.destination);
    src.start();
  }
  rainGain.gain.setTargetAtTime(muted ? 0 : rainLevel * 0.07, ctx.currentTime, 0.25);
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
    ensureBgm(activeTrackUrl);
  },
  setTrack(url) {
    if (!url) return;
    activeTrackUrl = url;
    if (ctx && bgmSource) {
      ensureBgm(url);
    }
  },
  jump: () => tone(360, 0.14, 'triangle', 0.055, 280),
  slide: () => tone(230, 0.18, 'triangle', 0.04, -120),
  coin: () => { tone(988, 0.07, 'triangle', 0.042); tone(1480, 0.09, 'triangle', 0.036, 0, 0.055); },
  boost: () => tone(320, 0.36, 'sine', 0.055, 680),
  flutter: () => { for (let i = 0; i < 6; i++) tone(310 + (i % 2) * 90, 0.05, 'triangle', 0.045, -120, i * 0.07); },
  splash: () => tone(900, 0.12, 'sine', 0.03, -620),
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
  setRain(level) {
    const next = Math.round(level * 10) / 10;
    if (next === rainLevel) return;
    rainLevel = next;
    applyRain();
  },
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
    applyRain();
    return muted;
  },
};
