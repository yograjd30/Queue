import React, { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Sky } from '@react-three/drei';
import * as THREE from 'three';
import { JUNCTION_CENTERS } from './useSimState';

const BUILDING_COLORS_DAY = ['#475569', '#64748b', '#52525b', '#3b82f6', '#0f766e'];
const BUILDING_COLORS_NIGHT = ['#334155', '#3f3f46', '#1e3a8a', '#134e4a', '#475569'];

const RAIN_COUNT = 600;

function MonsoonRain() {
  const rainRef = useRef();
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const drops = useMemo(() => {
    const arr = [];
    for (let i = 0; i < RAIN_COUNT; i++) {
      arr.push({
        x: (Math.random() - 0.5) * 110,
        y: Math.random() * 36,
        z: (Math.random() - 0.5) * 110,
        speed: 26 + Math.random() * 14,
      });
    }
    return arr;
  }, []);

  useFrame((_, delta) => {
    if (!rainRef.current) return;
    for (let i = 0; i < RAIN_COUNT; i++) {
      const d = drops[i];
      d.y -= d.speed * delta;
      if (d.y < 0) d.y = 36;
      dummy.position.set(d.x, d.y, d.z);
      dummy.rotation.set(0, 0, 0.08);
      dummy.updateMatrix();
      rainRef.current.setMatrixAt(i, dummy.matrix);
    }
    rainRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={rainRef} args={[null, null, RAIN_COUNT]}>
      <boxGeometry args={[0.04, 1.15, 0.04]} />
      <meshBasicMaterial color="#93c5fd" transparent opacity={0.45} />
    </instancedMesh>
  );
}

export default function Environment({
  numIntersections = 2,
  isNight = false,
  season = 'clear',
  shadows = true,
}) {
  const buildingsRef = useRef();
  const trunksRef = useRef();
  const foliageRef = useRef();
  const lampsRef = useRef();
  const lampBulbsRef = useRef();

  const isMonsoon = season === 'monsoon';
  const isAutumn = season === 'autumn';
  const isWinter = season === 'winter';
  const isSummer = season === 'summer';

  const { buildingData, treeData, lampData } = useMemo(() => {
    const bList = [];
    const tList = [];
    const lList = [];

    for (let j = 0; j < 4; j++) {
      const [cx, cz] = JUNCTION_CENTERS[j];
      const corners = [
        [-13, -13],
        [13, -13],
        [-13, 13],
        [13, 13],
      ];
      corners.forEach(([ox, oz], cIdx) => {
        const seed = (j * 17 + cIdx * 31) % 100;
        const h = 4.5 + (seed % 9) * 1.3;
        const w = 5.5 + (seed % 3) * 1.1;
        bList.push({
          x: cx + ox,
          y: h / 2 + 0.16,
          z: cz + oz,
          sx: w,
          sy: h,
          sz: w,
          colorIdx: (j + cIdx) % 5,
        });

        const tx = cx + (ox > 0 ? 7.2 : -7.2);
        const tz = cz + (oz > 0 ? 7.2 : -7.2);
        tList.push({ x: tx, z: tz, idx: j * 4 + cIdx });

        const lx = cx + (ox > 0 ? 5.6 : -5.6);
        const lz = cz + (oz > 0 ? 9.5 : -9.5);
        lList.push({ x: lx, z: lz });
      });
    }
    return { buildingData: bList, treeData: tList, lampData: lList };
  }, []);

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    const palette = isNight ? BUILDING_COLORS_NIGHT : BUILDING_COLORS_DAY;

    if (buildingsRef.current) {
      buildingData.forEach((b, i) => {
        dummy.position.set(b.x, b.y, b.z);
        dummy.scale.set(b.sx, b.sy, b.sz);
        dummy.updateMatrix();
        buildingsRef.current.setMatrixAt(i, dummy.matrix);
        color.set(palette[b.colorIdx]);
        buildingsRef.current.setColorAt(i, color);
      });
      buildingsRef.current.instanceMatrix.needsUpdate = true;
      if (buildingsRef.current.instanceColor) buildingsRef.current.instanceColor.needsUpdate = true;
    }

    if (trunksRef.current && foliageRef.current) {
      const autumnColors = ['#d97706', '#ea580c', '#ca8a04', '#b45309'];
      treeData.forEach((t, i) => {
        dummy.position.set(t.x, 0.9, t.z);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        trunksRef.current.setMatrixAt(i, dummy.matrix);

        dummy.position.set(t.x, 2.3, t.z);
        dummy.scale.set(1, 1.15, 1);
        dummy.updateMatrix();
        foliageRef.current.setMatrixAt(i, dummy.matrix);

        if (isAutumn) color.set(autumnColors[i % autumnColors.length]);
        else if (isWinter) color.set(isNight ? '#64748b' : '#cbd5e1');
        else if (isMonsoon) color.set(isNight ? '#15803d' : '#166534');
        else color.set(isNight ? '#16a34a' : '#22c55e');
        foliageRef.current.setColorAt(i, color);
      });
      trunksRef.current.instanceMatrix.needsUpdate = true;
      foliageRef.current.instanceMatrix.needsUpdate = true;
      if (foliageRef.current.instanceColor) foliageRef.current.instanceColor.needsUpdate = true;
    }

    if (lampsRef.current && lampBulbsRef.current) {
      lampData.forEach((l, i) => {
        dummy.position.set(l.x, 2.1, l.z);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        lampsRef.current.setMatrixAt(i, dummy.matrix);

        dummy.position.set(l.x, 4.25, l.z);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        lampBulbsRef.current.setMatrixAt(i, dummy.matrix);
      });
      lampsRef.current.instanceMatrix.needsUpdate = true;
      lampBulbsRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [buildingData, treeData, lampData, isNight, season, numIntersections, isAutumn, isWinter, isMonsoon]);

  const fogColor = isNight
    ? isMonsoon
      ? '#162032'
      : '#161b26'
    : isMonsoon
    ? '#94a3b8'
    : isWinter
    ? '#e2e8f0'
    : isAutumn
    ? '#fef3c7'
    : '#dbeafe';

  const groundColor = isNight
    ? isWinter
      ? '#334155'
      : '#1c212b'
    : isWinter
    ? '#e2e8f0'
    : isAutumn
    ? '#d6d3d1'
    : '#d4d4d8';

  return (
    <group>
      {/* Sky & Fog */}
      {!isNight && !isMonsoon ? (
        <Sky
          sunPosition={isSummer ? [50, 65, 25] : isAutumn ? [70, 22, 40] : [60, 45, 30]}
          turbidity={isAutumn ? 8 : 4}
          rayleigh={isAutumn ? 2.0 : 1.2}
        />
      ) : (
        <color attach="background" args={[fogColor]} />
      )}
      <fog attach="fog" args={[fogColor, isMonsoon ? 45 : 70, isMonsoon ? 135 : 185]} />

      {/* Balanced Day & Bright Night Lighting */}
      <hemisphereLight
        skyColor={isNight ? '#60a5fa' : '#e0f2fe'}
        groundColor={isNight ? '#1e293b' : '#71717a'}
        intensity={isNight ? 0.8 : 0.65}
      />
      <ambientLight intensity={isNight ? 0.65 : 0.75} color={isNight ? '#cbd5e1' : '#ffffff'} />
      <directionalLight
        position={[45, 65, 35]}
        intensity={isNight ? 1.05 : isMonsoon ? 0.95 : 1.6}
        color={isNight ? '#93c5fd' : isAutumn ? '#fde68a' : '#fffbeb'}
        castShadow={shadows}
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-55}
        shadow-camera-right={55}
        shadow-camera-top={55}
        shadow-camera-bottom={-55}
      />

      {/* Monsoon 3D Rain */}
      {isMonsoon && <MonsoonRain />}

      {/* Ground Plane */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[240, 240]} />
        <meshStandardMaterial
          color={groundColor}
          roughness={isMonsoon ? 0.35 : 0.95}
          metalness={isMonsoon ? 0.2 : 0}
        />
      </mesh>

      {/* Instanced Buildings */}
      <instancedMesh
        ref={buildingsRef}
        args={[null, null, buildingData.length]}
        castShadow={shadows}
        receiveShadow
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial roughness={0.65} metalness={0.2} />
      </instancedMesh>

      {/* Instanced Trees */}
      <instancedMesh ref={trunksRef} args={[null, null, treeData.length]} castShadow={shadows}>
        <cylinderGeometry args={[0.18, 0.24, 1.5, 6]} />
        <meshStandardMaterial color="#78350f" roughness={0.9} />
      </instancedMesh>
      <instancedMesh ref={foliageRef} args={[null, null, treeData.length]} castShadow={shadows}>
        <coneGeometry args={[1.15, 2.2, 7]} />
        <meshStandardMaterial roughness={0.85} />
      </instancedMesh>

      {/* Instanced Street Lamps + Glowing Bulbs */}
      <instancedMesh ref={lampsRef} args={[null, null, lampData.length]}>
        <cylinderGeometry args={[0.07, 0.09, 4.2, 6]} />
        <meshStandardMaterial color="#52525b" metalness={0.5} roughness={0.4} />
      </instancedMesh>
      <instancedMesh ref={lampBulbsRef} args={[null, null, lampData.length]}>
        <sphereGeometry args={[0.24, 8, 8]} />
        <meshStandardMaterial
          color="#fef3c7"
          emissive="#fde68a"
          emissiveIntensity={isNight || isMonsoon ? 2.6 : 0.2}
        />
      </instancedMesh>
    </group>
  );
}
