import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { useOptionalGLB } from './models/glbLoader';

function Wheel({ position }) {
  return (
    <group position={position} rotation={[0, 0, Math.PI / 2]}>
      <mesh castShadow>
        <cylinderGeometry args={[0.23, 0.23, 0.16, 12]} />
        <meshStandardMaterial color="#18181b" roughness={0.9} />
      </mesh>
      <mesh>
        <cylinderGeometry args={[0.13, 0.13, 0.17, 10]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.7} roughness={0.25} />
      </mesh>
    </group>
  );
}

function ProceduralEmergencyMesh({ type, isNight }) {
  const isFire = type === 'fire_truck';
  const isAmb = type === 'ambulance';
  const length = isFire ? 3.2 : isAmb ? 2.65 : 2.3;

  return (
    <group>
      {isAmb && (
        <>
          {/* Front van hood */}
          <mesh position={[0, 0.44, 0.95]} castShadow>
            <boxGeometry args={[1.22, 0.46, 0.72]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.3} metalness={0.15} />
          </mesh>
          {/* Windshield */}
          <mesh position={[0, 0.78, 0.68]} rotation={[-0.35, 0, 0]}>
            <boxGeometry args={[1.12, 0.38, 0.12]} />
            <meshStandardMaterial color="#0f172a" roughness={0.15} metalness={0.7} />
          </mesh>
          {/* Medical rear box */}
          <mesh position={[0, 0.74, -0.32]} castShadow>
            <boxGeometry args={[1.3, 0.92, 1.95]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.3} metalness={0.1} />
          </mesh>
          {/* Red livery stripe */}
          <mesh position={[0, 0.62, -0.32]}>
            <boxGeometry args={[1.32, 0.16, 1.96]} />
            <meshStandardMaterial color="#dc2626" roughness={0.4} />
          </mesh>
          {/* Roof red cross */}
          <mesh position={[0, 1.21, -0.35]}>
            <boxGeometry args={[0.55, 0.02, 0.18]} />
            <meshStandardMaterial color="#dc2626" emissive="#dc2626" emissiveIntensity={0.3} />
          </mesh>
          <mesh position={[0, 1.21, -0.35]}>
            <boxGeometry args={[0.18, 0.02, 0.55]} />
            <meshStandardMaterial color="#dc2626" emissive="#dc2626" emissiveIntensity={0.3} />
          </mesh>
        </>
      )}

      {isFire && (
        <>
          {/* Forward cab */}
          <mesh position={[0, 0.68, 0.98]} castShadow>
            <boxGeometry args={[1.34, 0.92, 1.05]} />
            <meshStandardMaterial color="#dc2626" roughness={0.3} metalness={0.2} />
          </mesh>
          {/* Cab windshield */}
          <mesh position={[0, 0.85, 1.51]}>
            <boxGeometry args={[1.2, 0.38, 0.05]} />
            <meshStandardMaterial color="#0f172a" roughness={0.15} metalness={0.7} />
          </mesh>
          {/* Rear equipment body */}
          <mesh position={[0, 0.68, -0.58]} castShadow>
            <boxGeometry args={[1.36, 0.92, 2.05]} />
            <meshStandardMaterial color="#b91c1c" roughness={0.35} metalness={0.2} />
          </mesh>
          {/* Metallic roll-up shutters */}
          <mesh position={[0, 0.66, -0.58]}>
            <boxGeometry args={[1.38, 0.56, 1.65]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.6} roughness={0.35} />
          </mesh>
          {/* Roof ladder */}
          <mesh position={[0, 1.18, -0.45]}>
            <boxGeometry args={[0.52, 0.08, 2.1]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.75} roughness={0.25} />
          </mesh>
        </>
      )}

      {!isAmb && !isFire && (
        <>
          {/* Police Sedan Lower Body */}
          <mesh position={[0, 0.4, 0]} castShadow>
            <boxGeometry args={[1.2, 0.4, length]} />
            <meshStandardMaterial color="#1e293b" roughness={0.3} metalness={0.35} />
          </mesh>
          {/* White police doors */}
          <mesh position={[0, 0.41, 0.02]}>
            <boxGeometry args={[1.22, 0.36, 1.05]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.3} />
          </mesh>
          {/* Sedan Cabin */}
          <mesh position={[0, 0.72, -0.08]} castShadow>
            <boxGeometry args={[1.04, 0.34, 1.12]} />
            <meshStandardMaterial color="#0f172a" roughness={0.15} metalness={0.6} />
          </mesh>
          <mesh position={[0, 0.9, -0.08]}>
            <boxGeometry args={[1.0, 0.04, 0.96]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.3} />
          </mesh>
          {/* Push bumper */}
          <mesh position={[0, 0.36, length / 2 + 0.05]}>
            <boxGeometry args={[0.9, 0.22, 0.08]} />
            <meshStandardMaterial color="#09090b" metalness={0.5} roughness={0.4} />
          </mesh>
        </>
      )}

      {/* Wheels */}
      <Wheel position={[-0.64, 0.23, length * 0.32]} />
      <Wheel position={[0.64, 0.23, length * 0.32]} />
      <Wheel position={[-0.64, 0.23, -length * 0.32]} />
      <Wheel position={[0.64, 0.23, -length * 0.32]} />
      {isFire && (
        <>
          <Wheel position={[-0.64, 0.23, -0.1]} />
          <Wheel position={[0.64, 0.23, -0.1]} />
        </>
      )}

      {/* Headlights */}
      {[-0.4, 0.4].map((hx, i) => (
        <mesh key={`hl-${i}`} position={[hx, 0.42, length / 2 + 0.02]}>
          <boxGeometry args={[0.22, 0.12, 0.04]} />
          <meshStandardMaterial
            color="#fef08a"
            emissive="#fef08a"
            emissiveIntensity={isNight ? 3.2 : 0.8}
          />
        </mesh>
      ))}

      {/* Taillights */}
      {[-0.4, 0.4].map((tx, i) => (
        <mesh key={`tl-${i}`} position={[tx, 0.42, -length / 2 - 0.02]}>
          <boxGeometry args={[0.24, 0.1, 0.04]} />
          <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={1.6} />
        </mesh>
      ))}
    </group>
  );
}

export default function EmergencyVehicle({ data, vehiclesRef, isNight }) {
  const groupRef = useRef();
  const redBarRef = useRef();
  const blueBarRef = useRef();
  const pointRef = useRef();
  const labelRef = useRef();
  const targetLen = data.type === 'fire_truck' ? 3.2 : data.type === 'ambulance' ? 2.65 : 2.3;
  const glbScene = useOptionalGLB(data.type, targetLen);

  const clonedGlb = useMemo(() => (glbScene ? glbScene.clone() : null), [glbScene]);

  useFrame((state, delta) => {
    const entry = vehiclesRef.current.get(data.id);
    if (!entry || !groupRef.current) return;

    const alpha = Math.min(1, delta * 10);
    entry.x = THREE.MathUtils.lerp(entry.x, entry.tx, alpha);
    entry.z = THREE.MathUtils.lerp(entry.z, entry.tz, alpha);

    groupRef.current.position.set(entry.x, 0, entry.z);
    groupRef.current.rotation.y = entry.rotY;

    // Distance-based label fade so far vehicles stay decluttered
    if (labelRef.current) {
      const dist = state.camera.position.distanceTo(groupRef.current.position);
      const op = dist > 75 ? 0 : dist < 35 ? 1 : 1 - (dist - 35) / 40;
      labelRef.current.style.opacity = String(op.toFixed(2));
    }

    const flash = Math.sin(state.clock.elapsedTime * 14) > 0;
    if (redBarRef.current) {
      redBarRef.current.material.emissiveIntensity = flash ? 4.5 : 0.2;
    }
    if (blueBarRef.current) {
      blueBarRef.current.material.emissiveIntensity = flash ? 0.2 : 4.5;
    }
    if (pointRef.current) {
      pointRef.current.color.set(flash ? '#ef4444' : '#3b82f6');
      pointRef.current.intensity = isNight ? 4.5 : 2.2;
    }
  });

  const labelText =
    data.type === 'ambulance'
      ? `AMBULANCE P${data.priority} #${data.id}`
      : data.type === 'fire_truck'
      ? `FIRE P${data.priority} #${data.id}`
      : `POLICE P${data.priority} #${data.id}`;

  const barY = data.type === 'police' ? 0.98 : 1.26;
  const barZ = data.type === 'fire_truck' ? 0.95 : 0.35;
  const labelY = 2.35 + (data.id % 3) * 0.7;

  return (
    <group ref={groupRef} position={[data.x, 0, data.z]}>
      {clonedGlb ? (
        <primitive object={clonedGlb} scale={1} />
      ) : (
        <ProceduralEmergencyMesh type={data.type} isNight={isNight} />
      )}

      <mesh ref={redBarRef} position={[-0.25, barY, barZ]}>
        <boxGeometry args={[0.38, 0.13, 0.22]} />
        <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={3} />
      </mesh>
      <mesh ref={blueBarRef} position={[0.25, barY, barZ]}>
        <boxGeometry args={[0.38, 0.13, 0.22]} />
        <meshStandardMaterial color="#3b82f6" emissive="#3b82f6" emissiveIntensity={3} />
      </mesh>
      <pointLight ref={pointRef} position={[0, barY + 0.4, barZ]} distance={10} decay={2} />

      <Html position={[0, labelY, 0]} center distanceFactor={26} zIndexRange={[10, 0]}>
        <div
          ref={labelRef}
          className="px-2 py-0.5 rounded text-[10px] font-mono bg-red-950/90 text-red-100 border border-red-400/60 whitespace-nowrap select-none transition-opacity duration-150"
        >
          {labelText}
        </div>
      </Html>
    </group>
  );
}
