import React, { useMemo } from 'react';

const TILE_SIZE = 44;
const ROAD_W = 8.4;
const HALF_TILE = TILE_SIZE / 2;
const HALF_ROAD = ROAD_W / 2;
const STOP_OFFSET = 4.84; // 22 * 0.22

export default function Road({ isNight, season = 'clear' }) {
  const isMonsoon = season === 'monsoon';
  const isWinter = season === 'winter';
  const asphaltColor = isNight ? '#262932' : isMonsoon ? '#1f2937' : '#333740';
  const sidewalkColor = isNight ? '#343844' : isWinter ? '#cbd5e1' : '#9ca3af';
  const kerbColor = isNight ? '#454a59' : '#cbd5e1';

  const roadRoughness = isMonsoon ? 0.18 : 0.85;
  const roadMetalness = isMonsoon ? 0.45 : 0.08;

  const dashPositions = useMemo(() => [-17, -13, -9, 9, 13, 17], []);
  const crosswalkStripes = useMemo(() => [-3.0, -1.8, -0.6, 0.6, 1.8, 3.0], []);
  const cornerSize = HALF_TILE - HALF_ROAD;
  const cornerOffset = HALF_ROAD + cornerSize / 2;

  return (
    <group>
      {/* Asphalt cross-roads */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]} receiveShadow>
        <planeGeometry args={[ROAD_W, TILE_SIZE]} />
        <meshStandardMaterial color={asphaltColor} roughness={roadRoughness} metalness={roadMetalness} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]} receiveShadow>
        <planeGeometry args={[TILE_SIZE, ROAD_W]} />
        <meshStandardMaterial color={asphaltColor} roughness={roadRoughness} metalness={roadMetalness} />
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
            <boxGeometry args={[cornerSize + 0.12, 0.14, cornerSize + 0.12]} />
            <meshStandardMaterial color={kerbColor} roughness={0.8} />
          </mesh>
        </group>
      ))}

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
