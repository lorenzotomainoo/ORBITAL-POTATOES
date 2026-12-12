// High-performance static geometry batching & matrix-freezing helpers for WebGL / Three.js
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Merges static single-material meshes inside `rootGroup` by (material, castShadow, receiveShadow),
 * dramatically reducing WebGL draw calls while keeping theme/material updates 100% live!
 */
export function mergeStaticGroup(rootGroup, { exclude = new Set(), freezeMatrices = true } = {}) {
  rootGroup.updateMatrixWorld(true);
  const invRoot = new THREE.Matrix4().copy(rootGroup.matrixWorld).invert();
  const relMatrix = new THREE.Matrix4();

  const isExcluded = (obj) => {
    let cur = obj;
    while (cur && cur !== rootGroup) {
      if (exclude.has(cur) || cur.visible === false || cur.userData?.noMerge || cur.userData?.interactId) return true;
      cur = cur.parent;
    }
    return false;
  };

  const buckets = new Map();

  rootGroup.traverse((obj) => {
    if (!obj.isMesh) return;
    if (isExcluded(obj)) return;
    if (!obj.geometry || !obj.material || Array.isArray(obj.material)) return;
    if (obj.material.visible === false || obj.visible === false) return;

    const g = obj.geometry.index ? obj.geometry.toNonIndexed() : obj.geometry.clone();
    relMatrix.multiplyMatrices(invRoot, obj.matrixWorld);
    g.applyMatrix4(relMatrix);

    if (!g.attributes.normal) {
      g.computeVertexNormals();
    }
    if (!g.attributes.uv) {
      const count = g.attributes.position.count;
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    for (const attrName of Object.keys(g.attributes)) {
      if (attrName !== 'position' && attrName !== 'normal' && attrName !== 'uv') {
        g.deleteAttribute(attrName);
      }
    }

    const key = `${obj.material.uuid}|${obj.castShadow ? 1 : 0}|${obj.receiveShadow ? 1 : 0}`;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {
        material: obj.material,
        castShadow: !!obj.castShadow,
        receiveShadow: !!obj.receiveShadow,
        geos: [],
        meshes: [],
      };
      buckets.set(key, bucket);
    }
    bucket.geos.push(g);
    bucket.meshes.push(obj);
  });

  if (buckets.size === 0) return;

  for (const b of buckets.values()) {
    if (b.geos.length === 0) continue;
    const mergedGeo = b.geos.length === 1 ? b.geos[0] : mergeGeometries(b.geos, false);
    if (!mergedGeo) {
      for (const g of b.geos) g.dispose();
      continue;
    }
    for (const m of b.meshes) {
      if (m.parent) m.parent.remove(m);
    }
    for (const g of b.geos) {
      if (g !== mergedGeo) g.dispose();
    }
    mergedGeo.computeBoundingSphere();

    const mesh = new THREE.Mesh(mergedGeo, b.material);
    mesh.castShadow = b.castShadow;
    mesh.receiveShadow = b.receiveShadow;
    if (freezeMatrices) {
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
    }
    rootGroup.add(mesh);
  }
}
