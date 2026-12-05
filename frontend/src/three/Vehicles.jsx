import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import EmergencyVehicle from './Vehicle';

const MAX_REGULAR_INSTANCES = 300;
const CAR_PALETTE = [
  '#2563eb', // Cobalt Blue
  '#0d9488', // Teal
  '#d97706', // Amber Gold
  '#dc2626', // Crimson
  '#e2e8f0', // Pearl Silver
  '#4f46e5', // Indigo
  '#059669', // Emerald
  '#64748b', // Slate
];

export default function Vehicles({ state, vehiclesRef, isNight }) {
  const chassisRef = useRef();
  const cabinRef = useRef();
  const wheelRef = useRef();
  const headlightRef = useRef();
  const taillightRef = useRef();

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const tmpColor = useMemo(() => new THREE.Color(), []);

  const emergencyList = useMemo(() => {
    const list = [];
    for (const v of vehiclesRef.current.values()) {
      if (v.isEmergency) list.push(v);
    }
    return list;
  }, [state, vehiclesRef]);

  useFrame((_, delta) => {
    const alpha = Math.min(1, delta * 10);
    let idx = 0;
    let wIdx = 0;

    for (const v of vehiclesRef.current.values()) {
      if (v.isEmergency) continue;
      if (idx >= MAX_REGULAR_INSTANCES) break;

      v.x = THREE.MathUtils.lerp(v.x, v.tx, alpha);
      v.z = THREE.MathUtils.lerp(v.z, v.tz, alpha);

      const sinR = Math.sin(v.rotY);
      const cosR = Math.cos(v.rotY);

      // Vary vehicle silhouette slightly (sedan vs compact SUV)
      const isSuv = v.id % 4 === 0;
      const bodyLen = isSuv ? 2.05 : 1.95;
      const cabinH = isSuv ? 0.36 : 0.3;
      const cabinLen = isSuv ? 1.3 : 1.05;

      // 1. Lower chassis
      dummy.position.set(v.x, 0.36, v.z);
      dummy.rotation.set(0, v.rotY, 0);
      dummy.scale.set(1.12, 0.38, bodyLen);
      dummy.updateMatrix();
      if (chassisRef.current) {
        chassisRef.current.setMatrixAt(idx, dummy.matrix);
        tmpColor.set(CAR_PALETTE[v.id % CAR_PALETTE.length]);
        chassisRef.current.setColorAt(idx, tmpColor);
      }

      // 2. Tinted glass cabin
      dummy.position.set(v.x - sinR * 0.08, 0.66, v.z - cosR * 0.08);
      dummy.rotation.set(0, v.rotY, 0);
      dummy.scale.set(0.94, cabinH, cabinLen);
      dummy.updateMatrix();
      if (cabinRef.current) {
        cabinRef.current.setMatrixAt(idx, dummy.matrix);
      }

      // 3. Headlights (front)
      dummy.position.set(v.x + sinR * (bodyLen / 2 + 0.02), 0.36, v.z + cosR * (bodyLen / 2 + 0.02));
      dummy.rotation.set(0, v.rotY, 0);
      dummy.scale.set(0.88, 0.11, 0.05);
      dummy.updateMatrix();
      if (headlightRef.current) {
        headlightRef.current.setMatrixAt(idx, dummy.matrix);
      }

      // 4. Taillights (rear)
      dummy.position.set(v.x - sinR * (bodyLen / 2 + 0.02), 0.38, v.z - cosR * (bodyLen / 2 + 0.02));
      dummy.rotation.set(0, v.rotY, 0);
      dummy.scale.set(0.88, 0.09, 0.05);
      dummy.updateMatrix();
      if (taillightRef.current) {
        taillightRef.current.setMatrixAt(idx, dummy.matrix);
      }

      // 5. 4 Wheels per car
      if (wheelRef.current) {
        const wheelOffsets = [
          [-0.56, 0.62],
          [0.56, 0.62],
          [-0.56, -0.62],
          [0.56, -0.62],
        ];
        wheelOffsets.forEach(([lx, lz]) => {
          const wx = v.x + lx * cosR + lz * sinR;
          const wz = v.z - lx * sinR + lz * cosR;
          dummy.position.set(wx, 0.19, wz);
          dummy.rotation.set(0, v.rotY, Math.PI / 2);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          wheelRef.current.setMatrixAt(wIdx++, dummy.matrix);
        });
      }

      idx++;
    }

    if (chassisRef.current) {
      chassisRef.current.count = idx;
      chassisRef.current.instanceMatrix.needsUpdate = true;
      if (chassisRef.current.instanceColor) chassisRef.current.instanceColor.needsUpdate = true;
    }
    if (cabinRef.current) {
      cabinRef.current.count = idx;
      cabinRef.current.instanceMatrix.needsUpdate = true;
    }
    if (headlightRef.current) {
      headlightRef.current.count = idx;
      headlightRef.current.instanceMatrix.needsUpdate = true;
    }
    if (taillightRef.current) {
      taillightRef.current.count = idx;
      taillightRef.current.instanceMatrix.needsUpdate = true;
    }
    if (wheelRef.current) {
      wheelRef.current.count = wIdx;
      wheelRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group>
      {/* Instanced Car Chassis */}
      <instancedMesh ref={chassisRef} args={[null, null, MAX_REGULAR_INSTANCES]} castShadow receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial roughness={0.35} metalness={0.3} />
      </instancedMesh>

      {/* Instanced Tinted Cabins */}
      <instancedMesh ref={cabinRef} args={[null, null, MAX_REGULAR_INSTANCES]} castShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#0f172a" roughness={0.15} metalness={0.7} />
      </instancedMesh>

      {/* Instanced Wheels */}
      <instancedMesh ref={wheelRef} args={[null, null, MAX_REGULAR_INSTANCES * 4]}>
        <cylinderGeometry args={[0.19, 0.19, 0.14, 10]} />
        <meshStandardMaterial color="#18181b" roughness={0.9} />
      </instancedMesh>

      {/* Instanced Headlights */}
      <instancedMesh ref={headlightRef} args={[null, null, MAX_REGULAR_INSTANCES]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          color="#fef08a"
          emissive="#fef08a"
          emissiveIntensity={isNight ? 2.8 : 0.35}
        />
      </instancedMesh>

      {/* Instanced Taillights */}
      <instancedMesh ref={taillightRef} args={[null, null, MAX_REGULAR_INSTANCES]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          color="#ef4444"
          emissive="#ef4444"
          emissiveIntensity={isNight ? 1.8 : 0.5}
        />
      </instancedMesh>

      {/* Emergency Vehicles */}
      {emergencyList.map((ev) => (
        <EmergencyVehicle key={ev.id} data={ev} vehiclesRef={vehiclesRef} isNight={isNight} />
      ))}
    </group>
  );
}
