import test from 'node:test';
import assert from 'node:assert/strict';
import { WORLDS, DIFFICULTIES, getWorldLevels, getLevelConfig } from '../src/levels.js';
import {
  LANES, GRAVITY, JUMP_V, SLIDE_TIME,
  planSections, planPattern, patternStep, hitsObstacle, RIDGE, RIDGE_LEN, ridgeHeight, onSlide, planRidge, planHiddenRow, SKID_TIME, laneGrip, rainAt, planSwing, swingX, isNearMiss, starsFor,
} from '../src/rules.js';

function seeded(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const configs = Object.keys(WORLDS).flatMap((w) => getWorldLevels(w).flatMap((l) =>
  Object.keys(DIFFICULTIES).map((d) => getLevelConfig(l, d))));
const name = (L) => `${L.world} ${L.id} ${L.diff.id}`;
const AIR_TIME = (2 * JUMP_V) / GRAVITY;

// Largest hitboxes used by any city.
const BOX = {
  low: { y0: 0, y1: 1.02, depth: 1.15, halfW: 0.88 },
  high: { y0: 1.2, y1: 3.1, depth: 0.4, halfW: 1.15 },
  block: { y0: 0, y1: 3.6, depth: 2.0, halfW: 1.0 },
};
const obstacle = (type, lane = 1, d = 50) => ({ ...BOX[type], type, d, x: LANES[lane] });
const player = (extra = {}) => ({ dist: 50, x: 0, y: 0, slideT: 0, ...extra });

test('all 60 courses are covered', () => assert.equal(configs.length, 60));

test('course sections join up and always end in one finish roof', () => {
  for (const L of configs) for (let seed = 1; seed <= 40; seed++) {
    const rng = seeded(seed);
    let d = 45;
    let done = false;
    for (let guard = 0; !done; guard++) {
      assert.ok(guard < 200, `${name(L)} never finishes`);
      for (const s of planSections(L, d, rng)) {
        assert.ok(!done && s.len > 0 && Math.abs(s.d0 - d) < 1e-9, name(L));
        d = s.d0 + s.len;
        if (s.finish) { done = true; assert.ok(s.d0 < L.distance && d > L.distance, name(L)); }
      }
    }
  }
});

test('every gap can be jumped at the slowest running speed', () => {
  for (const L of configs) assert.ok(L.s0 * AIR_TIME > L.gap * 1.05 + 1, name(L));
});

test('every obstacle row leaves a way through', () => {
  for (const L of configs) for (let seed = 1; seed <= 200; seed++) {
    const { placed } = planPattern(L, seeded(seed));
    const blocked = placed.filter(([, type]) => type === 'block').length;
    assert.ok(new Set(placed.map(([lane]) => lane)).size === placed.length && blocked < 3, name(L));
  }
});

test('rows are far enough apart to land one jump before the next', () => {
  for (const L of configs) for (const boost of [false, true]) for (let seed = 1; seed <= 40; seed++) {
    const speed = L.s1;
    const actual = boost ? speed * 1.35 : speed;
    assert.ok(patternStep(L, speed, boost, seeded(seed)) / actual > AIR_TIME, name(L));
  }
});

test('a jump clears a low obstacle at every speed, even at 30 fps', () => {
  const o = obstacle('low');
  for (const L of configs) for (const v of [L.s0, L.s1]) for (const dt of [1 / 60, 0.033]) {
    const clears = (lead) => {
      const p = player({ dist: o.d - lead });
      let vy = JUMP_V;
      do {
        p.dist += v * dt; vy -= GRAVITY * dt; p.y += vy * dt;
        if (hitsObstacle(o, { ...p, y: Math.max(0, p.y) })) return false;
      } while (p.y > 0);
      return p.dist > o.d;
    };
    const leads = Array.from({ length: 80 }, (_, i) => 0.8 + i * 0.1).filter(clears);
    assert.ok(leads.length * 0.1 / v > 0.15, `${name(L)}: jump timing window too small at ${v.toFixed(1)} m/s`);
  }
});

test('hits depend on lane, jumping and sliding', () => {
  assert.ok(hitsObstacle(obstacle('low'), player()));
  assert.ok(!hitsObstacle(obstacle('low'), player({ y: 1.1 })));
  assert.ok(hitsObstacle(obstacle('high'), player()));
  assert.ok(!hitsObstacle(obstacle('high'), player({ slideT: SLIDE_TIME })));
  assert.ok(hitsObstacle(obstacle('block'), player({ y: 1.5 })));
  for (const type of Object.keys(BOX)) assert.ok(!hitsObstacle(obstacle(type, 0), player()), type);
});

test('a near miss needs to be close and already passed', () => {
  const o = obstacle('block');
  assert.ok(isNearMiss(o, player({ dist: 51.5, x: 1.4 })));
  assert.ok(!isNearMiss(o, player({ dist: 49, x: 1.4 })));
  assert.ok(!isNearMiss(o, player({ dist: 51.5, x: 2.5 })));
});

test('stars reward time and coins up to the difficulty limit', () => {
  const L = { time: 50 };
  const { easy, medium, hard } = DIFFICULTIES;
  assert.equal(starsFor(L, easy, 0, 0, 100), 2);
  assert.equal(starsFor(L, easy, 20, 100, 100), 3);
  assert.equal(starsFor(L, medium, 0, 0, 100), 3);
  assert.equal(starsFor(L, medium, 20, 100, 100), 4);
  assert.equal(starsFor(L, hard, 20, 0, 100), 4);
  assert.equal(starsFor(L, hard, 20, 45, 100), 5);
});

test('showers fade in and out inside their window, and only where a level has them', () => {
  const L = { time: 100, rain: [[0.4, 0.6]] };
  assert.equal(rainAt(L, 39), 0);
  assert.ok(rainAt(L, 41) > 0 && rainAt(L, 41) < 1);
  assert.equal(rainAt(L, 50), 1);
  assert.equal(rainAt(L, 61), 0);
  assert.equal(rainAt({ time: 100 }, 50), 0);
});

test('a slippery landing is slower to steer but still leaves time to dodge', () => {
  const dodge = (skid) => {
    let x = 0, t = 0;
    while (LANES[2] - x > LANES[2] - BOX.block.halfW - 0.18 && t < 2) { // until clear of the block's lane
      x += (LANES[2] - x) * Math.min(1, laneGrip(skid - t) / 60);
      t += 1 / 60;
    }
    return t;
  };
  assert.ok(dodge(SKID_TIME) > dodge(0) * 2);
  for (const diff of Object.values(DIFFICULTIES)) assert.ok(dodge(SKID_TIME) < diff.minSpaceBoost / 2, diff.id);
});

test('moving washing stays between two neighbouring lanes and can always be slid under', () => {
  for (let lane = 0; lane < 3; lane++) {
    const swing = planSwing(lane, () => 0.3);
    assert.equal(Math.abs(swing.to - lane), 1);
    let lo = 9, hi = -9;
    for (let t = 0; t < 10; t += 0.05) { const x = swingX(lane, swing, t); lo = Math.min(lo, x); hi = Math.max(hi, x); }
    assert.ok(Math.abs(lo - Math.min(LANES[lane], LANES[swing.to])) < 0.05);
    assert.ok(Math.abs(hi - Math.max(LANES[lane], LANES[swing.to])) < 0.05);
  }
});

test('a ridge starts and ends level with the roof, with room to land and to jump', () => {
  assert.equal(ridgeHeight(0), 0);
  assert.equal(ridgeHeight(RIDGE.climb + 1), RIDGE.rise);
  assert.equal(ridgeHeight(RIDGE_LEN), 0);
  assert.ok(!onSlide(RIDGE.climb) && onSlide(RIDGE_LEN - 1) && !onSlide(RIDGE_LEN));
  const rng = seeded(7);
  let built = 0;
  for (let len = 40; len < 90; len++) {
    for (let k = 0; k < 20; k++) {
      const at = planRidge({ ridge: 0.6 }, len, rng);
      if (at === null) continue;
      built++;
      assert.ok(at >= 10 && len - at - RIDGE_LEN >= 16, `${len}: ${at}`);
    }
  }
  assert.ok(built > 100);
  assert.equal(planRidge({}, 85, rng), null);
});

test('the row behind a ridge has a chimney and a way through', () => {
  const rng = seeded(8);
  for (const L of configs.filter((c) => c.ridge)) {
    for (let k = 0; k < 50; k++) {
      const { placed } = planHiddenRow(L, rng);
      const blocks = placed.filter(([, type]) => type === 'block').length;
      assert.ok(blocks >= 1 && blocks <= 2);
    }
  }
});
