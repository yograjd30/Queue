import { useEffect, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';

const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');

const gltfLoader = new GLTFLoader();
gltfLoader.setDRACOLoader(dracoLoader);

const modelCache = new Map();

/**
 * Normalizes any loaded GLB scene so it fits SignalSense world units:
 * - Auto-scales longest horizontal dimension to targetLength
 * - Centers X/Z at 0 and rests bottom flush at Y=0
 * - Faces +Z forward (orients from -Z if needed)
 */
export function normalizeModel(rawScene, targetLength = 2.2) {
  const root = new THREE.Group();
  const clone = rawScene.clone(true);

  const box = new THREE.Box3().setFromObject(clone);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const maxHoriz = Math.max(size.x, size.z, 0.001);
  const scale = targetLength / maxHoriz;
  clone.scale.setScalar(scale);

  // If wider along X than Z, rotate 90deg so length aligns along Z
  if (size.x > size.z * 1.15) {
    clone.rotation.y = Math.PI / 2;
  }

  // Recompute bounds after scale/rotation
  const normBox = new THREE.Box3().setFromObject(clone);
  const normCenter = new THREE.Vector3();
  normBox.getCenter(normCenter);

  clone.position.x -= normCenter.x;
  clone.position.z -= normCenter.z;
  clone.position.y -= normBox.min.y;

  clone.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });

  root.add(clone);
  return root;
}

/**
 * Safely attempts to load a GLB from /models/<name>.glb with Draco support.
 * Returns null if the file does not exist so procedural meshes are used cleanly.
 */
export function useOptionalGLB(name, targetLength = 2.4) {
  const cacheKey = `${name}:${targetLength}`;
  const [scene, setScene] = useState(() => modelCache.get(cacheKey) || null);

  useEffect(() => {
    if (modelCache.has(cacheKey)) {
      setScene(modelCache.get(cacheKey));
      return;
    }
    let cancelled = false;
    const url = `/models/${name}.glb`;

    fetch(url, { method: 'HEAD' })
      .then((res) => {
        const ct = res.headers.get('content-type') || '';
        if (!res.ok || ct.includes('text/html')) {
          modelCache.set(cacheKey, null);
          return null;
        }
        return new Promise((resolve) => {
          gltfLoader.load(
            url,
            (gltf) => resolve(normalizeModel(gltf.scene, targetLength)),
            undefined,
            () => resolve(null)
          );
        });
      })
      .then((loaded) => {
        modelCache.set(cacheKey, loaded);
        if (!cancelled && loaded) {
          setScene(loaded);
        }
      })
      .catch(() => {
        modelCache.set(cacheKey, null);
      });

    return () => {
      cancelled = true;
    };
  }, [name, targetLength, cacheKey]);

  return scene;
}
