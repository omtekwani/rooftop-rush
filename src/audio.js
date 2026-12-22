// Tiny synth sound effects with the Web Audio API (no audio files needed).
let ctx = null;
let muted = localStorage.getItem('rr-muted') === '1';

function ac() {
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    ctx = new C();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'square', vol = 0.06, slide = 0, delay = 0) {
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
  unlock: () => ac(),
  jump: () => tone(380, 0.16, 'square', 0.045, 320),
  slide: () => tone(240, 0.2, 'sawtooth', 0.035, -140),
  coin: () => { tone(988, 0.07, 'triangle', 0.05); tone(1480, 0.09, 'triangle', 0.045, 0, 0.06); },
  boost: () => tone(300, 0.4, 'sawtooth', 0.045, 800),
  zip: () => tone(700, 0.45, 'sine', 0.05, -250),
  crash: () => { tone(170, 0.45, 'sawtooth', 0.08, -120); tone(90, 0.5, 'square', 0.05, -40); },
  tick: () => tone(660, 0.08, 'square', 0.04),
  go: () => tone(990, 0.25, 'square', 0.05),
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.2, 'triangle', 0.06, 0, i * 0.11)),
  lose: () => [392, 330, 262].forEach((f, i) => tone(f, 0.25, 'triangle', 0.05, 0, i * 0.14)),
  get muted() { return muted; },
  toggle() {
    muted = !muted;
    localStorage.setItem('rr-muted', muted ? '1' : '0');
    return muted;
  },
};
