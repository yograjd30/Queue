import { useEffect, useState } from 'react';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';

const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');

const gltfLoader = new GLTFLoader();
gltfLoader.setDRACOLoader(dracoLoader);

const modelCache = new Map();

/**
 * Safely attempts to load a GLB from /models/<name>.glb with Draco support.
 * Returns null if the file does not exist so procedural meshes are used cleanly.
 */
export function useOptionalGLB(name) {
  const [scene, setScene] = useState(() => modelCache.get(name) || null);

  useEffect(() => {
    if (modelCache.has(name)) {
      setScene(modelCache.get(name));
      return;
    }
    let cancelled = false;
    const url = `/models/${name}.glb`;

    fetch(url, { method: 'HEAD' })
      .then((res) => {
        const ct = res.headers.get('content-type') || '';
        if (!res.ok || ct.includes('text/html')) {
          modelCache.set(name, null);
          return null;
        }
        return new Promise((resolve) => {
          gltfLoader.load(
            url,
            (gltf) => resolve(gltf.scene),
            undefined,
            () => resolve(null)
          );
        });
      })
      .then((loaded) => {
        modelCache.set(name, loaded);
        if (!cancelled && loaded) {
          setScene(loaded);
        }
      })
      .catch(() => {
        modelCache.set(name, null);
      });

    return () => {
      cancelled = true;
    };
  }, [name]);

  return scene;
}
