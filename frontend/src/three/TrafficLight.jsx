import React from 'react';

const LAMP_COLORS = {
  red: '#ef4444',
  yellow: '#f59e0b',
  green: '#22c55e',
};

export default function TrafficLight({ position, rotationY = 0, state = 'red', isNight = false }) {
  const activeColor = LAMP_COLORS[state] || LAMP_COLORS.red;

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Vertical Pole */}
      <mesh position={[0, 1.9, 0]} castShadow>
        <cylinderGeometry args={[0.1, 0.13, 3.8, 8]} />
        <meshStandardMaterial color="#3f3f46" metalness={0.6} roughness={0.4} />
      </mesh>

      {/* Cantilever Arm */}
      <mesh position={[0.75, 3.65, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.07, 0.07, 1.5, 8]} />
        <meshStandardMaterial color="#3f3f46" metalness={0.6} roughness={0.4} />
      </mesh>

      {/* Signal Housing Box */}
      <mesh position={[1.25, 3.35, 0]} castShadow>
        <boxGeometry args={[0.42, 1.05, 0.36]} />
        <meshStandardMaterial color="#18181b" roughness={0.5} metalness={0.3} />
      </mesh>

      {/* Red Lamp */}
      <mesh position={[1.25, 3.66, 0.19]}>
        <sphereGeometry args={[0.11, 10, 10]} />
        <meshStandardMaterial
          color={state === 'red' ? '#ef4444' : '#3b1515'}
          emissive={state === 'red' ? '#ef4444' : '#000000'}
          emissiveIntensity={state === 'red' ? (isNight ? 3.2 : 2.0) : 0}
        />
      </mesh>

      {/* Yellow Lamp */}
      <mesh position={[1.25, 3.35, 0.19]}>
        <sphereGeometry args={[0.11, 10, 10]} />
        <meshStandardMaterial
          color={state === 'yellow' ? '#f59e0b' : '#3a2a0d'}
          emissive={state === 'yellow' ? '#f59e0b' : '#000000'}
          emissiveIntensity={state === 'yellow' ? (isNight ? 3.2 : 2.0) : 0}
        />
      </mesh>

      {/* Green Lamp */}
      <mesh position={[1.25, 3.04, 0.19]}>
        <sphereGeometry args={[0.11, 10, 10]} />
        <meshStandardMaterial
          color={state === 'green' ? '#22c55e' : '#0f2e1a'}
          emissive={state === 'green' ? '#22c55e' : '#000000'}
          emissiveIntensity={state === 'green' ? (isNight ? 3.2 : 2.0) : 0}
        />
      </mesh>

      {/* Subtle point light on active lamp */}
      <pointLight
        position={[1.25, 3.35, 0.55]}
        color={activeColor}
        intensity={isNight ? 2.2 : 0.7}
        distance={7}
        decay={2}
      />
    </group>
  );
}
