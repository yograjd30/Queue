import React from 'react';
import { Html } from '@react-three/drei';
import Road from './Road';
import TrafficLight from './TrafficLight';

export default function Junction({
  inter,
  position,
  isSelected,
  onSelect,
  blocked,
  isNight,
  season = 'clear',
}) {
  const lights = inter?.lights || { N: 'red', E: 'red', S: 'red', W: 'red' };
  const preemptActive = inter?.preemptActive;
  const preemptLane = inter?.preemptLane;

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

      {/* Green Corridor Strip when Preemption Active */}
      {preemptActive && (
        <mesh
          rotation={[-Math.PI / 2, 0, preemptLane === 'E' || preemptLane === 'W' ? Math.PI / 2 : 0]}
          position={[
            preemptLane === 'N' ? -1.76 : preemptLane === 'S' ? 1.76 : 0,
            0.035,
            preemptLane === 'W' ? 1.76 : preemptLane === 'E' ? -1.76 : 0,
          ]}
        >
          <planeGeometry args={[1.4, 42]} />
          <meshStandardMaterial
            color="#22c55e"
            emissive="#22c55e"
            emissiveIntensity={isNight ? 2.2 : 1.3}
            transparent
            opacity={0.45}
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

      {/* 4 Signal Poles */}
      <TrafficLight position={[-4.8, 0, -5.2]} rotationY={0} state={lights.N} isNight={isNight} />
      <TrafficLight position={[4.8, 0, 5.2]} rotationY={Math.PI} state={lights.S} isNight={isNight} />
      <TrafficLight position={[-5.2, 0, 4.8]} rotationY={Math.PI / 2} state={lights.W} isNight={isNight} />
      <TrafficLight position={[5.2, 0, -4.8]} rotationY={-Math.PI / 2} state={lights.E} isNight={isNight} />

      {/* Floating Junction Badge / Preempt Alert */}
      <Html position={[0, 5.8, 0]} center distanceFactor={36} zIndexRange={[10, 0]}>
        <div
          onClick={() => onSelect(inter.id)}
          className={`cursor-pointer select-none px-2.5 py-1 rounded-md text-[11px] font-mono border backdrop-blur-md whitespace-nowrap ${
            preemptActive
              ? 'bg-red-950/90 border-red-500 text-red-100'
              : isSelected
              ? 'bg-zinc-900/90 border-sky-400 text-sky-200'
              : 'bg-zinc-900/75 border-white/15 text-zinc-200'
          }`}
        >
          {preemptActive ? `PREEMPT J${inter.id + 1} · ${preemptLane}` : `J${inter.id + 1} · ${inter.currentPhase}`}
        </div>
      </Html>
    </group>
  );
}
