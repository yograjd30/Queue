import React, { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { JUNCTION_CENTERS } from './useSimState';

export default function CameraRig({
  mode = 'orbit',
  selectedInter = 0,
  numIntersections = 2,
  vehiclesRef,
}) {
  const controlsRef = useRef();
  const { camera } = useThree();
  const targetPos = useRef(new THREE.Vector3(0, 0, 0));
  const desiredCamPos = useRef(new THREE.Vector3(28, 16, 34));

  // Reset camera when switching to top-down or orbit explicitly
  useEffect(() => {
    const [cx, cz] = JUNCTION_CENTERS[selectedInter] || [0, 0];
    const centerX = numIntersections === 1 ? cx : 0;
    const centerZ = numIntersections <= 2 ? -22 : 0;

    if (mode === 'top') {
      desiredCamPos.current.set(centerX, 72, centerZ + 0.01);
      targetPos.current.set(centerX, 0, centerZ);
    } else if (mode === 'orbit') {
      desiredCamPos.current.set(centerX + 28, 16, centerZ + 34);
      targetPos.current.set(centerX, 0, centerZ);
    }
  }, [mode, numIntersections]);

  useFrame((state, delta) => {
    const controls = controlsRef.current;
    if (!controls) return;

    if (mode === 'follow') {
      // Find highest-priority (lowest priority number) emergency vehicle
      let best = null;
      for (const v of vehiclesRef.current.values()) {
        if (v.isEmergency) {
          if (!best || v.priority < best.priority) best = v;
        }
      }
      if (best) {
        targetPos.current.set(best.x, 1.0, best.z);
        desiredCamPos.current.set(best.x + 16, 22, best.z + 22);
        camera.position.lerp(desiredCamPos.current, Math.min(1, delta * 3.5));
        controls.target.lerp(targetPos.current, Math.min(1, delta * 5));
      }
    } else if (mode === 'tour') {
      const t = state.clock.elapsedTime * 0.25;
      const radius = numIntersections <= 2 ? 38 : 54;
      const centerZ = numIntersections <= 2 ? -22 : 0;
      const cx = Math.cos(t) * radius;
      const cz = centerZ + Math.sin(t) * radius;
      camera.position.lerp(new THREE.Vector3(cx, 28, cz), Math.min(1, delta * 2.5));
      controls.target.lerp(new THREE.Vector3(0, 0, centerZ), Math.min(1, delta * 2.5));
    } else if (mode === 'top') {
      camera.position.lerp(desiredCamPos.current, Math.min(1, delta * 4));
      controls.target.lerp(targetPos.current, Math.min(1, delta * 4));
    }

    controls.update();
  });

  return (
    <OrbitControls
      ref={controlsRef}
      enableDamping
      dampingFactor={0.07}
      maxPolarAngle={Math.PI / 2.15}
      minDistance={12}
      maxDistance={120}
      enabled={mode === 'orbit' || mode === 'top'}
    />
  );
}

