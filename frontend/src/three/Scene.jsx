import React, { Suspense, useEffect, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { useProgress } from '@react-three/drei';
import { EffectComposer, Bloom, Vignette, SMAA, DepthOfField } from '@react-three/postprocessing';
import * as THREE from 'three';
import { Settings, Sun, Moon, Volume2, VolumeX, Gauge, Sparkles } from 'lucide-react';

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
    <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#141415]/95 backdrop-blur-sm">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-8 h-8 rounded-lg bg-[#19191b] border border-white/10 flex flex-col items-center justify-center gap-[3px] py-1">
          <span className="w-1.5 h-1.5 rounded-full bg-[#e5484d]" />
          <span className="w-1.5 h-1.5 rounded-full bg-[#eab308]" />
          <span className="w-1.5 h-1.5 rounded-full bg-[#4cc38a]" />
        </div>
        <span className="text-[18px] font-medium tracking-tight text-[#ededed]">SignalSense</span>
      </div>
      <div className="text-[12px] font-mono text-[#a1a1a6] mb-2">
        Loading 3D control center · {Math.round(progress)}%
      </div>
      <div className="w-52 h-1.5 bg-[#232325] rounded-full overflow-hidden">
        <div className="h-full bg-[#38bdf8] transition-all duration-150" style={{ width: `${progress}%` }} />
      </div>
    </div>
  );
}

function FpsMonitor({ onFpsUpdate, onLowFps, onHighFps }) {
  const frames = useRef(0);
  const elapsed = useRef(0);
  const lowStreak = useRef(0);
  const highStreak = useRef(0);

  useFrame((_, delta) => {
    frames.current++;
    elapsed.current += delta;
    if (elapsed.current >= 1.0) {
      const fps = Math.round(frames.current / elapsed.current);
      onFpsUpdate(fps);
      if (fps < 30) {
        lowStreak.current++;
        highStreak.current = 0;
        if (lowStreak.current >= 3) onLowFps();
      } else if (fps > 50) {
        highStreak.current++;
        lowStreak.current = 0;
        if (highStreak.current >= 10) onHighFps();
      } else {
        lowStreak.current = 0;
        highStreak.current = 0;
      }
      frames.current = 0;
      elapsed.current = 0;
    }
  });

  return null;
}

function Minimap({ intersections, selectedInter, onSelectInter, hudClass }) {
  return (
    <div className={`grid grid-cols-2 gap-1 p-1 rounded-lg border backdrop-blur-md ${hudClass}`}>
      {[0, 1, 2, 3].map((idx) => {
        const inter = intersections[idx];
        if (!inter) {
          return <div key={idx} className="w-5 h-5 rounded bg-current opacity-10" />;
        }
        const active = idx === selectedInter;
        const preempt = inter.preemptActive;
        return (
          <button
            key={idx}
            onClick={() => onSelectInter(idx)}
            className={`w-5 h-5 rounded text-[9px] font-mono flex items-center justify-center border transition-colors duration-150 ${
              preempt
                ? 'bg-red-500 text-white border-red-400'
                : active
                ? 'bg-sky-500 text-white border-sky-400'
                : 'bg-black/20 border-current/15 opacity-80 hover:opacity-100'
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

export default function Scene3D({
  state,
  selectedInter,
  onSelectInter,
  isDark,
  muted,
  onToggleMute,
  cameraMode: controlledCameraMode,
  onCameraModeChange,
  demoState,
  onStopDemo,
}) {
  const [internalCameraMode, setInternalCameraMode] = useState('orbit');
  const cameraMode = controlledCameraMode ?? internalCameraMode;
  const setCameraMode = (m) => {
    setInternalCameraMode(m);
    onCameraModeChange?.(m);
  };
  const [isNight, setIsNight] = useState(isDark);
  const [season, setSeason] = useState('clear');
  const [showFps, setShowFps] = useState(false);
  const [fps, setFps] = useState(60);
  const [highQuality, setHighQuality] = useState(true);
  const [gearOpen, setGearOpen] = useState(false);

  useEffect(() => {
    setIsNight(isDark);
  }, [isDark]);

  const vehiclesRef = useVehicleInterpolation(state);
  const intersections = state?.intersections || [];
  const hasActiveEmergency = intersections.some(
    (i) => i.preemptActive || (i.emergencyPQ?.items?.length || 0) > 0
  );

  useSirenAudio(hasActiveEmergency, muted);

  // Theme-adaptive glass HUD surface
  const hudClass = isDark
    ? 'bg-zinc-950/75 border-white/10 text-zinc-100'
    : 'bg-white/80 border-black/10 text-zinc-900';

  return (
    <div
      className={`relative w-full h-[65vh] min-h-[460px] rounded-2xl overflow-hidden border transition-colors duration-150 ${
        isDark
          ? 'border-white/[0.08] bg-[#0f0f10] shadow-[0_0_40px_-15px_rgba(56,189,248,0.18)]'
          : 'border-black/10 bg-[#e4e4e7] shadow-sm'
      }`}
    >
      <LoadingOverlay />

      <Canvas
        shadows={highQuality}
        dpr={[1, 1.5]}
        camera={{ position: [28, 16, 34], fov: 45, near: 0.5, far: 250 }}
        gl={{
          antialias: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: isNight ? 1.15 : 0.98,
        }}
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
            onHighFps={() => setHighQuality(true)}
          />

          {highQuality && (
            <EffectComposer multisampling={0}>
              <Bloom
                intensity={isNight ? 0.55 : 0.25}
                luminanceThreshold={0.9}
                luminanceSmoothing={0.2}
                mipmapBlur
              />
              {cameraMode === 'tour' && (
                <DepthOfField focusDistance={0.02} focalLength={0.04} bokehScale={1.8} />
              )}
              <Vignette eskil={false} offset={0.25} darkness={0.4} />
              <SMAA />
            </EffectComposer>
          )}
        </Suspense>
      </Canvas>

      {/* Top-Left HUD: Telemetry */}
      <div
        className={`absolute top-4 left-4 z-10 flex items-center gap-2 px-3 py-1.5 rounded-lg border backdrop-blur-md text-[12px] font-mono tabular-nums ${hudClass}`}
      >
        <span>t={state?.tick ?? 0}</span>
        <span className="opacity-40">·</span>
        <span>{state?.config?.speed?.toFixed(2) ?? '1.00'}x</span>
        <span className="opacity-40">·</span>
        <span className="capitalize">{state?.config?.mode ?? 'smart'}</span>
        {showFps && (
          <>
            <span className="opacity-40">·</span>
            <span className={fps < 30 ? 'text-amber-500' : 'text-emerald-500'}>
              {fps} fps
            </span>
          </>
        )}
        <span className="opacity-40">·</span>
        <button
          onClick={() => setHighQuality((q) => !q)}
          className={`px-1.5 py-0.5 rounded text-[10px] border transition-colors ${
            !highQuality
              ? 'bg-amber-500/20 text-amber-400 border-amber-500/30'
              : 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30 opacity-80 hover:opacity-100'
          }`}
          title="Toggle High / Eco quality (auto-switches on FPS)"
        >
          {highQuality ? 'HQ' : 'Eco mode'}
        </button>
      </div>

      {/* Top-Center Judge Demo Caption Bar inside 3D Viewport */}
      {demoState?.active && (
        <div
          className={`absolute top-14 left-1/2 -translate-x-1/2 z-10 w-[90%] max-w-xl rounded-xl border backdrop-blur-md px-3.5 py-2 flex items-center justify-between gap-3 text-[12px] ${hudClass}`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-400 font-mono text-[10px] shrink-0">
              DEMO {demoState.step}/6
            </span>
            <span className="truncate">{demoState.caption}</span>
          </div>
          <button
            onClick={onStopDemo}
            className="px-2 py-0.5 rounded bg-black/20 hover:bg-black/30 text-[10px] font-mono shrink-0"
          >
            ESC · Skip
          </button>
        </div>
      )}

      {/* Top-Right HUD: Weather Dropdown, Gear Popover & Small Minimap */}
      <div className="absolute top-4 right-4 z-10 flex items-start gap-2">
        <select
          value={season}
          onChange={(e) => setSeason(e.target.value)}
          aria-label="Weather and season"
          className={`h-8 px-2.5 rounded-lg border backdrop-blur-md text-[12px] font-medium outline-none cursor-pointer transition-colors duration-150 ${hudClass}`}
        >
          <option value="clear">Clear</option>
          <option value="monsoon">Monsoon</option>
          <option value="autumn">Autumn</option>
          <option value="winter">Winter</option>
          <option value="summer">Summer</option>
        </select>

        {/* Gear Popover */}
        <div className="relative">
          <button
            onClick={() => setGearOpen((v) => !v)}
            className={`w-8 h-8 rounded-lg border backdrop-blur-md flex items-center justify-center transition-colors duration-150 ${hudClass}`}
            title="3D scene settings"
          >
            <Settings className="w-4 h-4" strokeWidth={1.5} />
          </button>

          {gearOpen && (
            <div
              className={`absolute right-0 mt-2 w-48 rounded-xl border backdrop-blur-md p-2 space-y-1 shadow-lg text-[12px] ${hudClass}`}
            >
              <button
                onClick={() => setIsNight((v) => !v)}
                className="w-full h-8 px-2.5 rounded-lg flex items-center justify-between hover:bg-black/10 dark:hover:bg-white/10 transition-colors duration-150"
              >
                <span className="flex items-center gap-2">
                  {isNight ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
                  Lighting
                </span>
                <span className="font-mono opacity-75">{isNight ? 'Night' : 'Day'}</span>
              </button>

              <button
                onClick={onToggleMute}
                className="w-full h-8 px-2.5 rounded-lg flex items-center justify-between hover:bg-black/10 dark:hover:bg-white/10 transition-colors duration-150"
              >
                <span className="flex items-center gap-2">
                  {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5 text-red-500" />}
                  Siren audio
                </span>
                <span className="font-mono opacity-75">{muted ? 'Muted' : 'On'}</span>
              </button>

              <button
                onClick={() => setShowFps((v) => !v)}
                className="w-full h-8 px-2.5 rounded-lg flex items-center justify-between hover:bg-black/10 dark:hover:bg-white/10 transition-colors duration-150"
              >
                <span className="flex items-center gap-2">
                  <Gauge className="w-3.5 h-3.5" />
                  FPS counter
                </span>
                <span className="font-mono opacity-75">{showFps ? 'On' : 'Off'}</span>
              </button>

              <button
                onClick={() => setHighQuality((v) => !v)}
                className="w-full h-8 px-2.5 rounded-lg flex items-center justify-between hover:bg-black/10 dark:hover:bg-white/10 transition-colors duration-150"
              >
                <span className="flex items-center gap-2">
                  <Sparkles className="w-3.5 h-3.5" />
                  Quality
                </span>
                <span className="font-mono opacity-75">{highQuality ? 'High' : 'Eco'}</span>
              </button>
            </div>
          )}
        </div>

        <Minimap
          intersections={intersections}
          selectedInter={selectedInter}
          onSelectInter={onSelectInter}
          hudClass={hudClass}
        />
      </div>

      {/* Bottom-Left HUD: Single Segmented Camera Control */}
      <div
        className={`absolute bottom-4 left-4 z-10 flex items-center gap-1 p-1 rounded-lg border backdrop-blur-md text-[12px] ${hudClass}`}
      >
        {[
          { id: 'orbit', label: 'Orbit' },
          { id: 'top', label: 'Top-down' },
          { id: 'follow', label: 'Follow' },
          { id: 'tour', label: 'Tour' },
        ].map((m) => (
          <button
            key={m.id}
            onClick={() => setCameraMode(m.id)}
            className={`px-2.5 py-1 rounded-md font-medium transition-colors duration-150 ${
              cameraMode === m.id
                ? 'bg-sky-500 text-white'
                : 'opacity-75 hover:opacity-100'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>
    </div>
  );
}
