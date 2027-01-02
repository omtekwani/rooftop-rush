import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createBatcher } from '../src/batcher.js';
import { createQuality } from '../src/quality.js';

test('pieces share batches, and slots survive growth and out-of-order removal', () => {
  const scene = new THREE.Scene();
  const batcher = createBatcher(scene);
  const geo = new THREE.BoxGeometry();
  const mat = new THREE.MeshBasicMaterial();
  const live = new Map();
  const m = new THREE.Matrix4();
  const check = () => {
    const mesh = scene.children[0];
    const drawn = [];
    for (let i = 0; i < mesh.count; i++) { mesh.getMatrixAt(i, m); drawn.push(m.elements[12]); }
    assert.deepEqual(drawn.sort((a, b) => a - b), [...live.keys()].sort((a, b) => a - b));
  };
  for (let i = 0; i < 100; i++) {
    const g = new THREE.Group();
    g.position.x = i;
    g.add(new THREE.Mesh(geo, mat));
    live.set(i, batcher.add(g));
  }
  check();
  assert.equal(scene.children.length, 1);
  for (let i = 0; i < 100; i += 3) { batcher.remove(live.get(i)); live.delete(i); check(); }
  for (const h of live.values()) batcher.remove(h);
  live.clear();
  check();
  assert.equal(scene.children[0].visible, false);
});

test('a moving piece keeps its slots when other pieces leave', () => {
  const scene = new THREE.Scene();
  const batcher = createBatcher(scene);
  const geo = new THREE.BoxGeometry(), mat = new THREE.MeshBasicMaterial(), m = new THREE.Matrix4();
  const make = (x) => { const g = new THREE.Group(); g.position.x = x; g.add(new THREE.Mesh(geo, mat)); return g; };
  const first = batcher.add(make(1)), mover = make(2), handle = batcher.add(mover);
  batcher.remove(first);
  mover.position.x = 7;
  batcher.move(handle, mover);
  const mesh = scene.children[0];
  mesh.getMatrixAt(0, m);
  assert.equal(mesh.count, 1);
  assert.equal(m.elements[12], 7);
});

test('auto graphics steps down when slow, and a fixed choice stays put', () => {
  const changes = [];
  const run = (q, fps, secs) => { for (let i = 0; i < fps * secs; i++) q.sample(1 / fps); };
  const auto = createQuality('auto', false, (l) => changes.push(l));
  run(auto, 60, 10);
  assert.equal(auto.level, 'high');
  run(auto, 30, 20);
  assert.deepEqual(changes, ['medium', 'low']);
  const fixed = createQuality('high', true, () => assert.fail());
  run(fixed, 20, 20);
  assert.equal(fixed.level, 'high');
});
