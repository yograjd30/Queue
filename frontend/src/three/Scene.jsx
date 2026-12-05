import React, { Suspense, useEffect, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { useProgress } from '@react-three/drei';
import { EffectComposer, Bloom, Vignette, SMAA } from '@react-three/postprocessing';
import * as THREE from 'three';
import { Camera, Moon, Sun, Volume2, VolumeX, Gauge, CloudRain } from 'lucide-react';

import Environment from './Environment';
import Junction from './Junction';
import Vehicles from './Vehicles';
import CameraRig from './CameraRig';
import { useSirenAudio } from './EmergencyEffects';
import { JUNCTION_CENTERS, useVehicleInterpolation } from './useSimState';

function LoadingOverlay() {
  const { active, progress } = useProgress();
  if (!active) return null;
  return (
    <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#141415]/90 backdrop-blur-sm">
      <div className="text-[13px] font-mono text-[#ededed] mb-2">Loading 3D scene · {Math.round(progress)}%</div>
      <div className="w-48 h-1.5 bg-[#232325] rounded-full overflow-hidden">
        <div className="h-full bg-[#38bdf8] transition-all duration-150" style={{ width: `${progress}%` }} />
      </div>
    </div>
  );
}

function FpsMonitor({ onFpsUpdate, onLowFps }) {
  const frames = useRef(0);
  const elapsed = useRef(0);
  const lowStreak = useRef(0);

  useFrame((_, delta) => {
    frames.current++;
    elapsed.current += delta;
    if (elapsed.current >= 1.0) {
      const fps = Math.round(frames.current / elapsed.current);
      onFpsUpdate(fps);
      if (fps < 30) {
        lowStreak.current++;
        if (lowStreak.current >= 3) onLowFps();
      } else {
        lowStreak.current = 0;
      }
      frames.current = 0;
      elapsed.current = 0;
    }
  });

  return null;
}

function Minimap({ intersections, selectedInter, onSelectInter }) {
  return (
    <div className="grid grid-cols-2 gap-1 p-1.5 rounded-lg bg-black/55 backdrop-blur-md border border-white/10">
      {[0, 1, 2, 3].map((idx) => {
        const inter = intersections[idx];
        if (!inter) {
          return <div key={idx} className="w-6 h-6 rounded bg-white/5 opacity-30" />;
        }
        const active = idx === selectedInter;
        const preempt = inter.preemptActive;
        return (
          <button
            key={idx}
            onClick={() => onSelectInter(idx)}
            className={`w-6 h-6 rounded text-[9px] font-mono flex items-center justify-center border transition-colors ${
              preempt
                ? 'bg-red-500/80 border-red-300 text-white'
                : active
                ? 'bg-sky-500/80 border-sky-300 text-white'
                : 'bg-zinc-800/80 border-white/15 text-zinc-300 hover:bg-zinc-700'
            }`}
            title={`Junction ${idx + 1}`}
          >
            J{idx + 1}
          </button>
        );
      })}
    </div>
  );
}

export default function Scene3D({ state, selectedInter, onSelectInter, isDark }) {
  const [cameraMode, setCameraMode] = useState('orbit');
  const [isNight, setIsNight] = useState(isDark);
  const [season, setSeason] = useState('clear');
  const [muted, setMuted] = useState(true);
  const [showFps, setShowFps] = useState(false);
  const [fps, setFps] = useState(60);
  const [highQuality, setHighQuality] = useState(true);

  useEffect(() => {
    setIsNight(isDark);
  }, [isDark]);

  const vehiclesRef = useVehicleInterpolation(state);
  const intersections = state?.intersections || [];
  const hasActiveEmergency = intersections.some(
    (i) => i.preemptActive || (i.emergencyPQ?.items?.length || 0) > 0
  );

  useSirenAudio(hasActiveEmergency, muted);

  return (
    <div className="bg-[var(--bg-card)] border border-[var(--border-hairline)] rounded-2xl p-2">
      <div className="relative w-full h-[440px] lg:h-[500px] rounded-xl overflow-hidden bg-[#0f0f10]">
        <LoadingOverlay />

        <Canvas
          shadows={highQuality}
          dpr={[1, 1.5]}
          camera={{ position: [26, 36, 36], fov: 45, near: 0.5, far: 250 }}
          gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.0 }}
        >
          <Suspense fallback={null}>
            <Environment
              numIntersections={intersections.length}
              isNight={isNight}
              season={season}
              shadows={highQuality}
            />

            {intersections.map((inter) => (
              <Junction
                key={inter.id}
                inter={inter}
                position={[JUNCTION_CENTERS[inter.id][0], 0, JUNCTION_CENTERS[inter.id][1]]}
                isSelected={inter.id === selectedInter}
                onSelect={onSelectInter}
                blocked={state?.blocked}
                isNight={isNight}
                season={season}
              />
            ))}

            <Vehicles state={state} vehiclesRef={vehiclesRef} isNight={isNight} />

            <CameraRig
              mode={cameraMode}
              selectedInter={selectedInter}
              numIntersections={intersections.length}
              vehiclesRef={vehiclesRef}
            />

            <FpsMonitor
              onFpsUpdate={setFps}
              onLowFps={() => setHighQuality(false)}
            />

            {highQuality && (
              <EffectComposer multisampling={0}>
                <Bloom
                  intensity={isNight ? 0.55 : 0.25}
                  luminanceThreshold={0.9}
                  luminanceSmoothing={0.2}
                  mipmapBlur
                />
                <Vignette eskil={false} offset={0.25} darkness={0.4} />
                <SMAA />
              </EffectComposer>
            )}
          </Suspense>
        </Canvas>

        {/* Top-Left HUD: Telemetry */}
        <div className="absolute top-3 left-3 z-10 flex items-center gap-2 px-3 py-1.5 rounded-lg bg-black/55 backdrop-blur-md border border-white/10 text-[11px] font-mono text-zinc-200">
          <span>t={state?.tick ?? 0}</span>
          <span className="text-zinc-500">·</span>
          <span>{state?.config?.speed?.toFixed(2) ?? '1.00'}x</span>
          <span className="text-zinc-500">·</span>
          <span className="capitalize">{state?.config?.mode ?? 'smart'}</span>
          {showFps && (
            <>
              <span className="text-zinc-500">·</span>
              <span className={fps < 30 ? 'text-amber-400' : 'text-emerald-400'}>
                {fps} fps {!highQuality ? '(eco)' : ''}
              </span>
            </>
          )}
        </div>

        {/* Top-Right HUD: Minimap & Quick Toggles */}
        <div className="absolute top-3 right-3 z-10 flex items-start gap-2">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-black/55 backdrop-blur-md border border-white/10">
            <button
              onClick={() => setIsNight((v) => !v)}
              className="w-7 h-7 rounded flex items-center justify-center text-zinc-200 hover:bg-white/10 transition-colors"
              title={isNight ? 'Switch to day lighting' : 'Switch to night lighting'}
            >
              {isNight ? <Sun className="w-4 h-4" strokeWidth={1.5} /> : <Moon className="w-4 h-4" strokeWidth={1.5} />}
            </button>
            <button
              onClick={() => setMuted((v) => !v)}
              className={`w-7 h-7 rounded flex items-center justify-center transition-colors ${
                !muted ? 'text-red-400 bg-red-500/15' : 'text-zinc-300 hover:bg-white/10'
              }`}
              title={muted ? 'Enable emergency siren audio' : 'Mute siren audio'}
            >
              {muted ? <VolumeX className="w-4 h-4" strokeWidth={1.5} /> : <Volume2 className="w-4 h-4" strokeWidth={1.5} />}
            </button>
            <button
              onClick={() => setShowFps((v) => !v)}
              className={`w-7 h-7 rounded flex items-center justify-center transition-colors ${
                showFps ? 'text-sky-400 bg-sky-500/15' : 'text-zinc-300 hover:bg-white/10'
              }`}
              title="Toggle FPS monitor"
            >
              <Gauge className="w-4 h-4" strokeWidth={1.5} />
            </button>
          </div>
          <Minimap
            intersections={intersections}
            selectedInter={selectedInter}
            onSelectInter={onSelectInter}
          />
        </div>

        {/* Bottom-Left HUD: Camera Mode & Season Switcher */}
        <div className="absolute bottom-3 left-3 right-3 z-10 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
          <div className="pointer-events-auto flex items-center gap-1 p-1 rounded-lg bg-black/55 backdrop-blur-md border border-white/10 text-[11px]">
            <Camera className="w-3.5 h-3.5 text-zinc-400 ml-1.5 mr-1" strokeWidth={1.5} />
            {[
              { id: 'orbit', label: 'Orbit' },
              { id: 'top', label: 'Top-down' },
              { id: 'follow', label: 'Follow emergency' },
              { id: 'tour', label: 'Auto-tour' },
            ].map((m) => (
              <button
                key={m.id}
                onClick={() => setCameraMode(m.id)}
                className={`px-2.5 py-1 rounded font-medium transition-colors ${
                  cameraMode === m.id
                    ? 'bg-sky-500 text-zinc-950'
                    : 'text-zinc-300 hover:bg-white/10'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="pointer-events-auto flex items-center gap-1 p-1 rounded-lg bg-black/55 backdrop-blur-md border border-white/10 text-[11px]">
            <CloudRain className="w-3.5 h-3.5 text-sky-400 ml-1.5 mr-1" strokeWidth={1.5} />
            {[
              { id: 'clear', label: 'Clear' },
              { id: 'monsoon', label: 'Monsoon' },
              { id: 'autumn', label: 'Autumn' },
              { id: 'winter', label: 'Winter' },
              { id: 'summer', label: 'Summer' },
            ].map((s) => (
              <button
                key={s.id}
                onClick={() => setSeason(s.id)}
                className={`px-2 py-1 rounded font-medium transition-colors ${
                  season === s.id
                    ? 'bg-emerald-500 text-zinc-950'
                    : 'text-zinc-300 hover:bg-white/10'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Footer Legend */}
      <div className="px-2 pt-2 pb-1 flex flex-wrap items-center justify-between gap-3 text-[12px] text-[var(--text-muted)]">
        <div className="flex flex-wrap items-center gap-4">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#64748b] inline-block" /> Regular
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#f4f4f5] border border-[#dc2626] inline-block" /> Ambulance (P0)
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#dc2626] inline-block" /> Fire truck (P1)
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#2563eb] inline-block" /> Police (P2)
          </span>
        </div>
        <span>Drag to orbit · scroll to zoom · click junction to inspect</span>
      </div>
    </div>
  );
}

