// Game rules with no graphics or page code, so they can be tested with `npm test`.
import { DIFFICULTIES } from './levels.js';

export const LANES = [-2.5, 0, 2.5];
export const GRAVITY = 34;
export const JUMP_V = 11.5;
export const SLIDE_TIME = 0.75;

const between = (rng, a, b) => a + rng() * (b - a);
const pickFrom = (rng, arr) => arr[Math.floor(rng() * arr.length)];

// Next stretch of the course from `d`: a zip line or gap, then a roof (or the finish roof).
export function planSections(L, d, rng = Math.random) {
  const D = L.distance;
  const finish = (d0) => ({ type: 'roof', d0, len: D - d0 + 60, finish: true });
  if (D - d < 90) return [finish(d)];
  const out = [];
  if (!L.demo && rng() < L.zip && D - d > 140) {
    out.push({ type: 'zip', d0: d, len: 15 + L.id * 1.5, lane: Math.floor(rng() * 3) });
  } else {
    out.push({ type: 'gap', d0: d, len: L.gap * between(rng, 0.85, 1.05) });
  }
  const d1 = d + out[0].len;
  const len = between(rng, L.roof[0], L.roof[1]);
  out.push(D - d1 - len < 70 ? finish(d1) : { type: 'roof', d0: d1, len, finish: false });
  return out;
}

// One row of obstacles, as [lane, type] pairs.
export function planPattern(L, rng = Math.random) {
  const diff = L.diff || DIFFICULTIES.medium;
  const pool = ['single', 'single', 'single', 'pair'];
  if (L.id === 1) pool.push('rowLow');
  if (L.id >= 2) pool.push('pair', 'rowLow', 'rowHigh');
  if (L.id >= diff.mixedFrom && rng() < diff.mixedChance) pool.push('mixed', 'mixed');
  const kind = pickFrom(rng, pool);
  const lanes = [0, 1, 2].sort(() => rng() - 0.5);
  let placed;
  if (kind === 'single') placed = [[lanes[0], pickFrom(rng, ['low', 'high', 'block'])]];
  else if (kind === 'pair') placed = [[lanes[0], 'block'], [lanes[1], pickFrom(rng, ['block', 'low', 'high'])]];
  else if (kind === 'rowLow') placed = [[0, 'low'], [1, 'low'], [2, 'low']];
  else if (kind === 'rowHigh') placed = [[0, 'high'], [1, 'high'], [2, 'high']];
  else placed = [[lanes[0], 'block'], [lanes[1], 'low'], [lanes[2], 'high']];
  return { kind, placed };
}

// Metres to the next row: never less than the reaction time the difficulty promises.
export function patternStep(L, speed, boosting, rng = Math.random) {
  const diff = L.diff || DIFFICULTIES.medium;
  const estSpd = Math.max(L.s0, speed || L.s0) * (boosting ? 1.35 : 1);
  const minSec = boosting ? diff.minSpaceBoost : diff.minSpace;
  return Math.max(between(rng, L.spacing[0], L.spacing[1]), estSpd * minSec);
}

// Paris roofs can carry a mansard: run up the slates, cross the top and slide down the zinc.
// Same numbers as in art/paris/build.py.
export const RIDGE = { climb: 8, top: 2, down: 16, rise: 3.4 };
export const RIDGE_LEN = RIDGE.climb + RIDGE.top + RIDGE.down;

// Height of the ridge `t` metres after it starts.
export function ridgeHeight(t) {
  if (t <= 0 || t >= RIDGE_LEN) return 0;
  return RIDGE.rise * Math.min(1, t / RIDGE.climb, (RIDGE_LEN - t) / RIDGE.down);
}
export const onSlide = (t) => t > RIDGE.climb + RIDGE.top && t < RIDGE_LEN;

// Where on a roof the ridge starts, or null. Leaves room to land before it and to jump after it.
export function planRidge(L, len, rng = Math.random) {
  const room = len - RIDGE_LEN - 16;
  if (!L.ridge || room < 10 || rng() >= L.ridge) return null;
  return between(rng, 10, Math.min(24, room));
}

// The ridge hides what stands behind it, so that row always has a chimney for the pigeons to give away.
export function planHiddenRow(L, rng = Math.random) {
  let row;
  do row = planPattern(L, rng); while (!row.placed.some(([, type]) => type === 'block'));
  return row;
}

// How hard it is raining, 0..1. A level lists its showers as fractions of its time limit.
export function rainAt(L, elapsed) {
  let wet = 0;
  for (const [from, to] of L.rain || []) {
    wet = Math.max(wet, Math.min(1, (elapsed - from * L.time) / 2, (to * L.time - elapsed) / 2));
  }
  return wet;
}

// Landing on a wet roof skids: for a moment the runner drifts between lanes instead of snapping.
export const SKID_TIME = 0.6;
export const laneGrip = (skidT) => (skidT > 0 ? 4 : 16);

// Washing blown along its line, back and forth between `lane` and the one next to it.
export function planSwing(lane, rng = Math.random) {
  const to = lane === 1 ? (rng() < 0.5 ? 0 : 2) : 1;
  return { to, phase: rng() * Math.PI * 2 };
}
export function swingX(lane, { to, phase }, t) {
  return LANES[lane] + (LANES[to] - LANES[lane]) * (0.5 - 0.5 * Math.cos(t * 2.5 + phase));
}

const playerHeight = (p) => (p.slideT > 0 ? 0.85 : 1.75);

export function hitsObstacle(o, p) {
  return Math.abs(o.d - p.dist) <= o.depth / 2 + 0.12
    && Math.abs(o.x - p.x) <= o.halfW + 0.18
    && p.y + playerHeight(p) > o.y0 && p.y < o.y1;
}

export function isNearMiss(o, p) {
  return o.d < p.dist - 0.3 && Math.abs(o.d - p.dist) < 2.2
    && Math.abs(o.x - p.x) < o.halfW + 0.72
    && p.y + playerHeight(p) > o.y0 - 0.15 && p.y < o.y1 + 0.45;
}

export function starsFor(level, diff, timeLeft, coins, coinsTotal) {
  let stars = Math.min(diff.maxStars, 2 + (diff.id !== 'easy' ? 1 : 0));
  if (timeLeft >= level.time * 0.1) stars = Math.min(diff.maxStars, stars + 1);
  if (coinsTotal > 0 && coins / coinsTotal >= 0.45) stars = Math.min(diff.maxStars, stars + 1);
  return stars;
}
