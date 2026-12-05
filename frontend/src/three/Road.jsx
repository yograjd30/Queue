import React, { useMemo } from 'react';

const TILE_SIZE = 44;
const ROAD_W = 8.4;
const HALF_TILE = TILE_SIZE / 2;
const HALF_ROAD = ROAD_W / 2;
const STOP_OFFSET = 4.84;

function BusStop({ position, rotationY = 0, isNight }) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Shelter posts */}
      <mesh position={[-1.1, 0.95, 0]} castShadow>
        <boxGeometry args={[0.08, 1.9, 0.08]} />
        <meshStandardMaterial color="#3f3f46" metalness={0.6} roughness={0.3} />
      </mesh>
      <mesh position={[1.1, 0.95, 0]} castShadow>
        <boxGeometry args={[0.08, 1.9, 0.08]} />
        <meshStandardMaterial color="#3f3f46" metalness={0.6} roughness={0.3} />
      </mesh>
      {/* Roof canopy */}
      <mesh position={[0, 1.92, 0.25]} castShadow>
        <boxGeometry args={[2.5, 0.08, 1.1]} />
        <meshStandardMaterial color="#0284c7" roughness={0.3} metalness={0.4} />
      </mesh>
      {/* Glass back panel */}
      <mesh position={[0, 1.0, -0.1]}>
        <boxGeometry args={[2.2, 1.5, 0.04]} />
        <meshStandardMaterial
          color="#bae6fd"
          transparent
          opacity={0.35}
          emissive={isNight ? '#38bdf8' : '#000000'}
          emissiveIntensity={isNight ? 0.25 : 0}
        />
      </mesh>
      {/* Bench */}
      <mesh position={[0, 0.42, 0.15]} castShadow>
        <boxGeometry args={[1.6, 0.08, 0.42]} />
        <meshStandardMaterial color="#92400e" roughness={0.8} />
      </mesh>
    </group>
  );
}

export default function Road({ isNight, season = 'clear' }) {
  const isMonsoon = season === 'monsoon';
  const isWinter = season === 'winter';
  const isWet = isMonsoon || isNight;

  const asphaltColor = isNight ? '#1f232c' : isMonsoon ? '#1e293b' : '#32363f';
  const sidewalkColor = isNight ? '#323642' : isWinter ? '#cbd5e1' : '#9ca3af';
  const kerbColor = isNight ? '#464b5b' : '#cbd5e1';

  const roadRoughness = isMonsoon ? 0.14 : isNight ? 0.28 : 0.85;
  const roadMetalness = isMonsoon ? 0.55 : isNight ? 0.32 : 0.08;
  const envMapIntensity = isWet ? 1.45 : 0.4;

  const dashPositions = useMemo(() => [-17, -13, -9, 9, 13, 17], []);
  const crosswalkStripes = useMemo(() => [-3.0, -1.8, -0.6, 0.6, 1.8, 3.0], []);
  const cornerSize = HALF_TILE - HALF_ROAD;
  const cornerOffset = HALF_ROAD + cornerSize / 2;

  return (
    <group>
      {/* Asphalt cross-roads */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]} receiveShadow>
        <planeGeometry args={[ROAD_W, TILE_SIZE]} />
        <meshStandardMaterial
          color={asphaltColor}
          roughness={roadRoughness}
          metalness={roadMetalness}
          envMapIntensity={envMapIntensity}
        />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]} receiveShadow>
        <planeGeometry args={[TILE_SIZE, ROAD_W]} />
        <meshStandardMaterial
          color={asphaltColor}
          roughness={roadRoughness}
          metalness={roadMetalness}
          envMapIntensity={envMapIntensity}
        />
      </mesh>

      {/* Subtle tire wear tracks */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-1.76, 0.014, 0]}>
        <planeGeometry args={[1.1, TILE_SIZE]} />
        <meshBasicMaterial color="#000000" transparent opacity={0.12} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[1.76, 0.014, 0]}>
        <planeGeometry args={[1.1, TILE_SIZE]} />
        <meshBasicMaterial color="#000000" transparent opacity={0.12} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, Math.PI / 2]} position={[0, 0.014, 1.76]}>
        <planeGeometry args={[1.1, TILE_SIZE]} />
        <meshBasicMaterial color="#000000" transparent opacity={0.12} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, Math.PI / 2]} position={[0, 0.014, -1.76]}>
        <planeGeometry args={[1.1, TILE_SIZE]} />
        <meshBasicMaterial color="#000000" transparent opacity={0.12} />
      </mesh>

      {/* 4 Sidewalk quadrants + raised kerbs */}
      {[
        [-cornerOffset, -cornerOffset],
        [cornerOffset, -cornerOffset],
        [-cornerOffset, cornerOffset],
        [cornerOffset, cornerOffset],
      ].map(([x, z], idx) => (
        <group key={idx} position={[x, 0.08, z]}>
          <mesh receiveShadow>
            <boxGeometry args={[cornerSize, 0.16, cornerSize]} />
            <meshStandardMaterial color={sidewalkColor} roughness={0.85} />
          </mesh>
          <mesh position={[0, 0.02, 0]}>
            <boxGeometry args={[cornerSize + 0.14, 0.14, cornerSize + 0.14]} />
            <meshStandardMaterial color={kerbColor} roughness={0.8} />
          </mesh>
        </group>
      ))}

      {/* Bus Stops on two opposite corners */}
      <BusStop position={[-5.4, 0.16, -12.5]} rotationY={Math.PI / 2} isNight={isNight} />
      <BusStop position={[12.5, 0.16, 5.4]} rotationY={Math.PI} isNight={isNight} />

      {/* Center dashed lane dividers */}
      {dashPositions.map((d, i) => (
        <React.Fragment key={i}>
          <mesh position={[0, 0.02, d]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.16, 2.0]} />
            <meshBasicMaterial color="#e5e7eb" transparent opacity={0.55} />
          </mesh>
          <mesh position={[d, 0.02, 0]} rotation={[-Math.PI / 2, 0, Math.PI / 2]}>
            <planeGeometry args={[0.16, 2.0]} />
            <meshBasicMaterial color="#e5e7eb" transparent opacity={0.55} />
          </mesh>
        </React.Fragment>
      ))}

      {/* Stop lines */}
      <mesh position={[-HALF_ROAD / 2, 0.022, -STOP_OFFSET]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[HALF_ROAD - 0.4, 0.25]} />
        <meshBasicMaterial color="#f8fafc" transparent opacity={0.85} />
      </mesh>
      <mesh position={[HALF_ROAD / 2, 0.022, STOP_OFFSET]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[HALF_ROAD - 0.4, 0.25]} />
        <meshBasicMaterial color="#f8fafc" transparent opacity={0.85} />
      </mesh>
      <mesh position={[-STOP_OFFSET, 0.022, HALF_ROAD / 2]} rotation={[-Math.PI / 2, 0, Math.PI / 2]}>
        <planeGeometry args={[HALF_ROAD - 0.4, 0.25]} />
        <meshBasicMaterial color="#f8fafc" transparent opacity={0.85} />
      </mesh>
      <mesh position={[STOP_OFFSET, 0.022, -HALF_ROAD / 2]} rotation={[-Math.PI / 2, 0, Math.PI / 2]}>
        <planeGeometry args={[HALF_ROAD - 0.4, 0.25]} />
        <meshBasicMaterial color="#f8fafc" transparent opacity={0.85} />
      </mesh>

      {/* Crosswalks */}
      {crosswalkStripes.map((s, idx) => (
        <React.Fragment key={`cw-${idx}`}>
          <mesh position={[s, 0.021, -HALF_ROAD - 0.9]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.45, 1.4]} />
            <meshBasicMaterial color="#e2e8f0" transparent opacity={0.45} />
          </mesh>
          <mesh position={[s, 0.021, HALF_ROAD + 0.9]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.45, 1.4]} />
            <meshBasicMaterial color="#e2e8f0" transparent opacity={0.45} />
          </mesh>
          <mesh position={[-HALF_ROAD - 0.9, 0.021, s]} rotation={[-Math.PI / 2, 0, Math.PI / 2]}>
            <planeGeometry args={[0.45, 1.4]} />
            <meshBasicMaterial color="#e2e8f0" transparent opacity={0.45} />
          </mesh>
          <mesh position={[HALF_ROAD + 0.9, 0.021, s]} rotation={[-Math.PI / 2, 0, Math.PI / 2]}>
            <planeGeometry args={[0.45, 1.4]} />
            <meshBasicMaterial color="#e2e8f0" transparent opacity={0.45} />
          </mesh>
        </React.Fragment>
      ))}
    </group>
  );
}
