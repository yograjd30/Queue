import React, { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Sky, Environment as DreiEnvironment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import { JUNCTION_CENTERS } from './useSimState';

const BUILDING_COLORS_DAY = ['#475569', '#64748b', '#52525b', '#3b82f6', '#0f766e'];
const BUILDING_COLORS_NIGHT = ['#334155', '#3f3f46', '#1e3a8a', '#134e4a', '#475569'];

const RAIN_COUNT = 600;
const CLOUD_COUNT = 10;

function createWindowTextures() {
  const w = 128;
  const h = 256;

  const baseCanvas = document.createElement('canvas');
  baseCanvas.width = w;
  baseCanvas.height = h;
  const bCtx = baseCanvas.getContext('2d');

  const emitCanvas = document.createElement('canvas');
  emitCanvas.width = w;
  emitCanvas.height = h;
  const eCtx = emitCanvas.getContext('2d');

  bCtx.fillStyle = '#d4d4d8';
  bCtx.fillRect(0, 0, w, h);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, w, h);

  const cols = 4;
  const rows = 10;
  const padX = 8;
  const padY = 8;
  const cellW = w / cols;
  const cellH = h / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * cellW + padX * 0.5;
      const y = r * cellH + padY * 0.5;
      const ww = cellW - padX;
      const wh = cellH - padY;

      bCtx.fillStyle = '#1e293b';
      bCtx.fillRect(x, y, ww, wh);

      // Deterministic lit windows (~55%)
      const hash = ((r * 31 + c * 17) % 10);
      if (hash < 6) {
        eCtx.fillStyle = hash % 2 === 0 ? '#fde68a' : '#bae6fd';
        eCtx.fillRect(x + 1, y + 1, ww - 2, wh - 2);
      }
    }
  }

  const map = new THREE.CanvasTexture(baseCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;

  const emissiveMap = new THREE.CanvasTexture(emitCanvas);
  emissiveMap.wrapS = THREE.RepeatWrapping;
  emissiveMap.wrapT = THREE.RepeatWrapping;

  return { map, emissiveMap };
}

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

function AmbientClouds({ isNight, isMonsoon }) {
  const cloudsRef = useRef();
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const clouds = useMemo(() => {
    const arr = [];
    for (let i = 0; i < CLOUD_COUNT; i++) {
      arr.push({
        x: -75 + i * 16,
        y: 34 + (i % 3) * 4,
        z: -55 + ((i * 29) % 100),
        sx: 7 + (i % 4) * 2.5,
        sz: 4 + (i % 3) * 1.5,
        speed: 0.9 + (i % 3) * 0.35,
      });
    }
    return arr;
  }, []);

  useFrame((_, delta) => {
    if (!cloudsRef.current) return;
    for (let i = 0; i < CLOUD_COUNT; i++) {
      const c = clouds[i];
      c.x += c.speed * delta;
      if (c.x > 85) c.x = -85;
      dummy.position.set(c.x, c.y, c.z);
      dummy.scale.set(c.sx, 1.1, c.sz);
      dummy.updateMatrix();
      cloudsRef.current.setMatrixAt(i, dummy.matrix);
    }
    cloudsRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={cloudsRef} args={[null, null, CLOUD_COUNT]}>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial
        color={isMonsoon ? '#64748b' : isNight ? '#334155' : '#f8fafc'}
        transparent
        opacity={isNight ? 0.35 : 0.72}
        roughness={1}
      />
    </instancedMesh>
  );
}

export default function Environment({
  numIntersections = 2,
  isNight = false,
  season = 'clear',
  shadows = true,
}) {
  const towerBaseRef = useRef();
  const towerUpperRef = useRef();
  const rooftopRef = useRef();
  const trunksRef = useRef();
  const foliageRef = useRef();
  const lampsRef = useRef();
  const lampBulbsRef = useRef();
  const parkBenchRef = useRef();

  const isMonsoon = season === 'monsoon';
  const isAutumn = season === 'autumn';
  const isWinter = season === 'winter';
  const isSummer = season === 'summer';

  const { map: winMap, emissiveMap: winEmitMap } = useMemo(() => createWindowTextures(), []);

  const {
    buildingData,
    treeData,
    lampData,
    parkPatches,
    parkingLots,
    benches,
    billboards,
  } = useMemo(() => {
    const bList = [];
    const tList = [];
    const lList = [];
    const pList = [];
    const lotList = [];
    const benchList = [];
    const bbList = [];

    for (let j = 0; j < 4; j++) {
      const [cx, cz] = JUNCTION_CENTERS[j];
      const corners = [
        [-13.2, -13.2],
        [13.2, -13.2],
        [-13.2, 13.2],
        [13.2, 13.2],
      ];
      corners.forEach(([ox, oz], cIdx) => {
        const seed = (j * 17 + cIdx * 31) % 100;
        const kind = (j + cIdx) % 3; // 0: stepped, 1: slab, 2: podium+tower

        if (j === 1 && cIdx === 2) {
          // City Park corner
          pList.push({ x: cx + ox, z: cz + oz });
          benchList.push({ x: cx + ox - 2.2, z: cz + oz + 1.5, rot: 0 });
          benchList.push({ x: cx + ox + 2.2, z: cz + oz - 1.5, rot: Math.PI / 2 });
        } else if (j === 2 && cIdx === 1) {
          // Parking lot corner
          lotList.push({ x: cx + ox, z: cz + oz });
        } else {
          const h = 5.0 + (seed % 8) * 1.4;
          const w = 5.4 + (seed % 3) * 1.0;
          bList.push({
            x: cx + ox,
            z: cz + oz,
            sx: w,
            sy: h,
            sz: kind === 1 ? w * 0.72 : w,
            kind,
            colorIdx: (j + cIdx) % 5,
          });
        }

        // More trees along sidewalks
        const tx = cx + (ox > 0 ? 7.2 : -7.2);
        const tz = cz + (oz > 0 ? 7.2 : -7.2);
        tList.push({ x: tx, z: tz });
        tList.push({ x: cx + (ox > 0 ? 15.5 : -15.5), z: cz + (oz > 0 ? 7.4 : -7.4) });

        // Street lamp
        const lx = cx + (ox > 0 ? 5.6 : -5.6);
        const lz = cz + (oz > 0 ? 9.5 : -9.5);
        lList.push({ x: lx, z: lz });
      });

      // Illuminated billboard near two junctions
      if (j === 0 || j === 3) {
        bbList.push({
          x: cx + (j === 0 ? 7.5 : -7.5),
          z: cz + (j === 0 ? -7.5 : 7.5),
          rot: j === 0 ? -Math.PI / 4 : (3 * Math.PI) / 4,
        });
      }
    }
    return {
      buildingData: bList,
      treeData: tList,
      lampData: lList,
      parkPatches: pList,
      parkingLots: lotList,
      benches: benchList,
      billboards: bbList,
    };
  }, []);

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    const palette = isNight ? BUILDING_COLORS_NIGHT : BUILDING_COLORS_DAY;

    if (towerBaseRef.current && towerUpperRef.current && rooftopRef.current) {
      buildingData.forEach((b, i) => {
        const baseH = b.kind === 2 ? b.sy * 0.38 : b.kind === 0 ? b.sy * 0.65 : b.sy;
        dummy.position.set(b.x, baseH / 2 + 0.16, b.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(b.sx, baseH, b.sz);
        dummy.updateMatrix();
        towerBaseRef.current.setMatrixAt(i, dummy.matrix);
        color.set(palette[b.colorIdx]);
        towerBaseRef.current.setColorAt(i, color);

        // Upper tier for stepped / podium+tower
        const upperH = b.kind === 2 ? b.sy * 0.72 : b.kind === 0 ? b.sy * 0.42 : 0.01;
        const upperScale = b.kind === 2 ? 0.64 : b.kind === 0 ? 0.74 : 0.01;
        const upperY = b.kind === 1 ? -10 : baseH + upperH / 2 + 0.16;
        dummy.position.set(b.x, upperY, b.z);
        dummy.scale.set(b.sx * upperScale, upperH, b.sz * upperScale);
        dummy.updateMatrix();
        towerUpperRef.current.setMatrixAt(i, dummy.matrix);
        towerUpperRef.current.setColorAt(i, color);

        // Rooftop HVAC / mechanical penthouse
        const topY = (b.kind === 1 ? baseH : baseH + upperH) + 0.16 + 0.35;
        dummy.position.set(b.x + 0.4, topY, b.z - 0.3);
        dummy.scale.set(b.sx * 0.28, 0.7, b.sz * 0.28);
        dummy.updateMatrix();
        rooftopRef.current.setMatrixAt(i, dummy.matrix);
      });
      towerBaseRef.current.instanceMatrix.needsUpdate = true;
      towerUpperRef.current.instanceMatrix.needsUpdate = true;
      rooftopRef.current.instanceMatrix.needsUpdate = true;
      if (towerBaseRef.current.instanceColor) towerBaseRef.current.instanceColor.needsUpdate = true;
      if (towerUpperRef.current.instanceColor) towerUpperRef.current.instanceColor.needsUpdate = true;
    }

    if (trunksRef.current && foliageRef.current) {
      const autumnColors = ['#d97706', '#ea580c', '#ca8a04', '#b45309'];
      treeData.forEach((t, i) => {
        dummy.position.set(t.x, 0.9, t.z);
        dummy.rotation.set(0, 0, 0);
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
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        lampsRef.current.setMatrixAt(i, dummy.matrix);

        dummy.position.set(l.x, 4.25, l.z);
        dummy.updateMatrix();
        lampBulbsRef.current.setMatrixAt(i, dummy.matrix);
      });
      lampsRef.current.instanceMatrix.needsUpdate = true;
      lampBulbsRef.current.instanceMatrix.needsUpdate = true;
    }

    if (parkBenchRef.current) {
      benches.forEach((b, i) => {
        dummy.position.set(b.x, 0.38, b.z);
        dummy.rotation.set(0, b.rot, 0);
        dummy.scale.set(1.4, 0.2, 0.5);
        dummy.updateMatrix();
        parkBenchRef.current.setMatrixAt(i, dummy.matrix);
      });
      parkBenchRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [buildingData, treeData, lampData, benches, isNight, season, numIntersections, isAutumn, isWinter, isMonsoon]);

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
      {/* Procedural Environment Map for wet road & glass reflections */}
      <DreiEnvironment resolution={128}>
        <Lightformer
          form="rect"
          intensity={isNight ? 1.5 : 2.5}
          color={isNight ? '#38bdf8' : '#ffffff'}
          scale={[40, 10, 1]}
          position={[0, 25, -20]}
          rotation={[Math.PI / 3, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={isNight ? 1.2 : 1.5}
          color={isNight ? '#fde68a' : '#e0f2fe'}
          scale={[30, 8, 1]}
          position={[20, 18, 20]}
          rotation={[-Math.PI / 4, Math.PI / 4, 0]}
        />
      </DreiEnvironment>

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

      {/* Lighting */}
      <hemisphereLight
        skyColor={isNight ? '#60a5fa' : '#e0f2fe'}
        groundColor={isNight ? '#1e293b' : '#71717a'}
        intensity={isNight ? 0.78 : 0.65}
      />
      <ambientLight intensity={isNight ? 0.6 : 0.75} color={isNight ? '#cbd5e1' : '#ffffff'} />
      <directionalLight
        position={[45, 65, 35]}
        intensity={isNight ? 1.0 : isMonsoon ? 0.95 : 1.6}
        color={isNight ? '#93c5fd' : isAutumn ? '#fde68a' : '#fffbeb'}
        castShadow={shadows}
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-55}
        shadow-camera-right={55}
        shadow-camera-top={55}
        shadow-camera-bottom={-55}
      />

      {isMonsoon && <MonsoonRain />}
      <AmbientClouds isNight={isNight} isMonsoon={isMonsoon} />

      {/* Ground Plane */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[240, 240]} />
        <meshStandardMaterial
          color={groundColor}
          roughness={isMonsoon ? 0.35 : 0.95}
          metalness={isMonsoon ? 0.2 : 0}
        />
      </mesh>

      {/* City Parks */}
      {parkPatches.map((p, i) => (
        <mesh key={`pk-${i}`} rotation={[-Math.PI / 2, 0, 0]} position={[p.x, 0.17, p.z]} receiveShadow>
          <planeGeometry args={[11, 11]} />
          <meshStandardMaterial color={isWinter ? '#cbd5e1' : isNight ? '#14532d' : '#22c55e'} roughness={0.9} />
        </mesh>
      ))}

      {/* Parking Lots */}
      {parkingLots.map((lot, i) => (
        <group key={`lot-${i}`} position={[lot.x, 0.17, lot.z]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[11, 11]} />
            <meshStandardMaterial color="#27272a" roughness={0.85} />
          </mesh>
          {[-3.2, -1.0, 1.2, 3.4].map((sx, sIdx) => (
            <mesh key={sIdx} rotation={[-Math.PI / 2, 0, 0]} position={[sx, 0.01, 0]}>
              <planeGeometry args={[0.12, 8.5]} />
              <meshBasicMaterial color="#e4e4e7" transparent opacity={0.4} />
            </mesh>
          ))}
        </group>
      ))}

      {/* Park Benches */}
      {benches.length > 0 && (
        <instancedMesh ref={parkBenchRef} args={[null, null, benches.length]} castShadow>
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color="#92400e" roughness={0.8} />
        </instancedMesh>
      )}

      {/* Billboards */}
      {billboards.map((bb, i) => (
        <group key={`bb-${i}`} position={[bb.x, 0.16, bb.z]} rotation={[0, bb.rot, 0]}>
          <mesh position={[0, 1.6, 0]}>
            <cylinderGeometry args={[0.12, 0.14, 3.2, 6]} />
            <meshStandardMaterial color="#52525b" metalness={0.5} />
          </mesh>
          <mesh position={[0, 3.2, 0]}>
            <boxGeometry args={[3.6, 1.6, 0.16]} />
            <meshStandardMaterial
              color="#0f172a"
              emissive={isNight ? '#38bdf8' : '#0284c7'}
              emissiveIntensity={isNight ? 0.7 : 0.15}
            />
          </mesh>
        </group>
      ))}

      {/* Instanced Varied Towers (Base, Upper Tier, Rooftop HVAC) */}
      <instancedMesh
        ref={towerBaseRef}
        args={[null, null, buildingData.length]}
        castShadow={shadows}
        receiveShadow
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          map={winMap}
          emissive="#ffffff"
          emissiveMap={winEmitMap}
          emissiveIntensity={isNight ? 1.15 : 0.05}
          roughness={0.6}
          metalness={0.2}
        />
      </instancedMesh>

      <instancedMesh
        ref={towerUpperRef}
        args={[null, null, buildingData.length]}
        castShadow={shadows}
        receiveShadow
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          map={winMap}
          emissive="#ffffff"
          emissiveMap={winEmitMap}
          emissiveIntensity={isNight ? 1.15 : 0.05}
          roughness={0.6}
          metalness={0.2}
        />
      </instancedMesh>

      <instancedMesh ref={rooftopRef} args={[null, null, buildingData.length]} castShadow={shadows}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#3f3f46" roughness={0.7} metalness={0.4} />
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
