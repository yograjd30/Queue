import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import Road from './Road';
import TrafficLight from './TrafficLight';

function createChevronTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, 64, 128);
  ctx.fillStyle = 'rgba(34, 197, 94, 0.22)';
  ctx.fillRect(0, 0, 64, 128);

  ctx.strokeStyle = '#4ade80';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  [32, 96].forEach((y) => {
    ctx.beginPath();
    ctx.moveTo(14, y + 16);
    ctx.lineTo(32, y - 10);
    ctx.lineTo(50, y + 16);
    ctx.stroke();
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 10);
  return tex;
}

export default function Junction({
  inter,
  position,
  isSelected,
  onSelect,
  blocked,
  isNight,
  season = 'clear',
}) {
  const pulseRingRef = useRef();
  const chevronTex = useMemo(() => createChevronTexture(), []);

  const lights = inter?.lights || { N: 'red', E: 'red', S: 'red', W: 'red' };
  const preemptActive = inter?.preemptActive;
  const preemptLane = inter?.preemptLane;

  useFrame((state, delta) => {
    if (preemptActive) {
      // Scroll chevrons along the corridor
      const dirSign = preemptLane === 'S' || preemptLane === 'E' ? 1 : -1;
      chevronTex.offset.y += delta * 2.4 * dirSign;

      // Pulse the junction preemption ring
      if (pulseRingRef.current) {
        const s = 1 + 0.14 * Math.sin(state.clock.elapsedTime * 6);
        pulseRingRef.current.scale.set(s, s, 1);
      }
    }
  });

  return (
    <group
      position={position}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(inter.id);
      }}
    >
      <Road isNight={isNight} season={season} />

      {/* Selection Ring */}
      {isSelected && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}>
          <ringGeometry args={[6.6, 7.1, 48]} />
          <meshBasicMaterial color="#38bdf8" transparent opacity={0.85} />
        </mesh>
      )}

      {/* Pulsing Preemption Ring */}
      {preemptActive && (
        <mesh ref={pulseRingRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.045, 0]}>
          <ringGeometry args={[7.4, 8.1, 48]} />
          <meshBasicMaterial color="#22c55e" transparent opacity={0.75} />
        </mesh>
      )}

      {/* Animated Green Corridor Strip with Moving Chevrons */}
      {preemptActive && (
        <mesh
          rotation={[-Math.PI / 2, 0, preemptLane === 'E' || preemptLane === 'W' ? Math.PI / 2 : 0]}
          position={[
            preemptLane === 'N' ? -1.76 : preemptLane === 'S' ? 1.76 : 0,
            0.036,
            preemptLane === 'W' ? 1.76 : preemptLane === 'E' ? -1.76 : 0,
          ]}
        >
          <planeGeometry args={[1.6, 42]} />
          <meshStandardMaterial
            map={chevronTex}
            color="#22c55e"
            emissive="#22c55e"
            emissiveMap={chevronTex}
            emissiveIntensity={isNight ? 2.4 : 1.5}
            transparent
            opacity={0.9}
          />
        </mesh>
      )}

      {/* Blocked lane hazard cone (Accident scenario) */}
      {blocked && blocked.intersection === inter.id && blocked.lane >= 0 && (
        <mesh
          position={[
            blocked.lane === 1 ? 7.0 : blocked.lane === 3 ? -7.0 : 0,
            0.45,
            blocked.lane === 0 ? -7.0 : blocked.lane === 2 ? 7.0 : 0,
          ]}
        >
          <coneGeometry args={[0.5, 0.9, 12]} />
          <meshStandardMaterial color="#f97316" emissive="#ea580c" emissiveIntensity={0.8} />
        </mesh>
      )}

      {/* Lane-full / Spillback 3D Warning Strips */}
      {['N', 'E', 'S', 'W'].map((dir) => {
        if (!inter?.laneFull?.[dir]) return null;
        const pos =
          dir === 'N' ? [-1.76, 0.05, -20.5] :
          dir === 'S' ? [1.76, 0.05, 20.5] :
          dir === 'W' ? [-20.5, 0.05, 1.76] :
          [20.5, 0.05, -1.76];
        const rotY = dir === 'E' || dir === 'W' ? Math.PI / 2 : 0;
        return (
          <mesh key={`sb-${dir}`} position={pos} rotation={[-Math.PI / 2, 0, rotY]}>
            <planeGeometry args={[2.6, 1.1]} />
            <meshStandardMaterial
              color="#f59e0b"
              emissive="#f59e0b"
              emissiveIntensity={isNight ? 2.2 : 1.2}
              transparent
              opacity={0.85}
            />
          </mesh>
        );
      })}

      {/* 4 Signal Poles */}
      <TrafficLight position={[-4.8, 0, -5.2]} rotationY={0} state={lights.N} isNight={isNight} />
      <TrafficLight position={[4.8, 0, 5.2]} rotationY={Math.PI} state={lights.S} isNight={isNight} />
      <TrafficLight position={[-5.2, 0, 4.8]} rotationY={Math.PI / 2} state={lights.W} isNight={isNight} />
      <TrafficLight position={[5.2, 0, -4.8]} rotationY={-Math.PI / 2} state={lights.E} isNight={isNight} />

      {/* Compact Preempt Badge only when actively preempting (decluttered) */}
      {preemptActive && (
        <Html position={[0, 4.6, 0]} center distanceFactor={34} zIndexRange={[10, 0]}>
          <div
            onClick={() => onSelect(inter.id)}
            className="cursor-pointer select-none px-2 py-0.5 rounded text-[10px] font-mono border backdrop-blur-md whitespace-nowrap bg-red-950/90 border-red-500 text-red-100"
          >
            PREEMPT J{inter.id + 1} · {preemptLane}
          </div>
        </Html>
      )}
    </group>
  );
}
