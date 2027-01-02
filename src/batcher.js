// Draws static scenery in batches. Pieces that share a shape and a material are collected into
// one InstancedMesh, so a hundred railing posts cost one draw call. Slots are reused when a
// roof or obstacle scrolls away, so a run does not keep allocating graphics memory.
import * as THREE from 'three';

const START_CAPACITY = 32;

export function createBatcher(scene) {
  const batches = new Map();
  const childMatrix = new THREE.Matrix4();

  function makeMesh(batch, capacity) {
    const mesh = new THREE.InstancedMesh(batch.geometry, batch.material, capacity);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.matrixAutoUpdate = false;
    mesh.count = 0;
    mesh.castShadow = batch.cast;
    mesh.receiveShadow = true;
    // See-through signs draw after the sky glow but before the runner and pickup glows.
    if (batch.material.transparent) mesh.renderOrder = -0.5;
    return mesh;
  }

  function getBatch(geometry, material, cast) {
    const matKey = Array.isArray(material) ? material.map((m) => m.uuid).join() : material.uuid;
    const key = `${geometry.uuid}|${matKey}|${cast}`;
    let batch = batches.get(key);
    if (!batch) {
      batch = { geometry, material, cast, slots: [], mesh: null };
      batch.mesh = makeMesh(batch, START_CAPACITY);
      scene.add(batch.mesh);
      batches.set(key, batch);
    }
    return batch;
  }

  function grow(batch) {
    const old = batch.mesh;
    const next = makeMesh(batch, old.instanceMatrix.count * 2);
    next.instanceMatrix.array.set(old.instanceMatrix.array);
    next.count = old.count;
    scene.remove(old);
    old.dispose();
    scene.add(next);
    batch.mesh = next;
  }

  // Copies every mesh under `root` into the batches. `root` itself never joins the scene.
  // With `shadows`, solid pieces cast one unless they set userData.noShadow.
  function add(root, shadows = false) {
    root.updateMatrixWorld(true);
    const handle = [];
    root.traverse((o) => {
      if (!o.isMesh) return;
      const batch = getBatch(o.geometry, o.material, shadows && !o.material.transparent && !o.userData.noShadow);
      if (batch.slots.length === batch.mesh.instanceMatrix.count) grow(batch);
      const entry = { batch, index: batch.slots.length };
      batch.slots.push(entry);
      batch.mesh.setMatrixAt(entry.index, o.matrixWorld);
      batch.mesh.count = batch.slots.length;
      batch.mesh.visible = true;
      batch.mesh.instanceMatrix.needsUpdate = true;
      handle.push(entry);
    });
    return handle;
  }

  // Redraws pieces already added from `root`, after `root` has moved.
  function move(handle, root) {
    root.updateMatrixWorld(true);
    let i = 0;
    root.traverse((o) => {
      if (!o.isMesh) return;
      const { batch, index } = handle[i++];
      batch.mesh.setMatrixAt(index, o.matrixWorld);
      batch.mesh.instanceMatrix.needsUpdate = true;
    });
  }

  // Frees the slots by moving the last piece of each batch into the gap.
  function remove(handle) {
    for (const entry of handle) {
      const { batch, index } = entry;
      const last = batch.slots.pop();
      if (last !== entry) {
        batch.mesh.getMatrixAt(last.index, childMatrix);
        batch.mesh.setMatrixAt(index, childMatrix);
        batch.slots[index] = last;
        last.index = index;
      }
      batch.mesh.count = batch.slots.length;
      batch.mesh.visible = batch.slots.length > 0;
      batch.mesh.instanceMatrix.needsUpdate = true;
    }
    handle.length = 0;
  }

  return { add, move, remove, batches };
}
