import React, { useState } from 'react';
import {
  Play, Pause, RotateCcw, StepForward, Siren, Flame, ShieldAlert,
  Car, Upload
} from 'lucide-react';
import { api } from '../api';

const SYNTHETIC_BENGALURU_PROFILE = [
  { hour: 0, rate: 0.4 }, { hour: 1, rate: 0.3 }, { hour: 2, rate: 0.25 }, { hour: 3, rate: 0.25 },
  { hour: 4, rate: 0.4 }, { hour: 5, rate: 0.8 }, { hour: 6, rate: 1.5 }, { hour: 7, rate: 2.8 },
  { hour: 8, rate: 4.5 }, { hour: 9, rate: 5.2 }, { hour: 10, rate: 4.8 }, { hour: 11, rate: 3.6 },
  { hour: 12, rate: 3.4 }, { hour: 13, rate: 3.5 }, { hour: 14, rate: 3.2 }, { hour: 15, rate: 3.3 },
  { hour: 16, rate: 3.8 }, { hour: 17, rate: 4.9 }, { hour: 18, rate: 5.5 }, { hour: 19, rate: 5.0 },
  { hour: 20, rate: 3.9 }, { hour: 21, rate: 2.7 }, { hour: 22, rate: 1.6 }, { hour: 23, rate: 0.9 },
];

export default function ControlPanel({ state, selectedInter, onRefresh, onError }) {
  const [spawnLane, setSpawnLane] = useState('W');
  const [profile, setProfile] = useState(null);
  const [profileHour, setProfileHour] = useState(9);

  const cfg = state?.config || { arrivalRate: 2.0, speed: 1.0, numIntersections: 2, mode: 'smart' };
  const running = state?.running ?? false;

  const runAction = async (fn) => {
    try {
      await fn();
      onRefresh();
    } catch (err) {
      onError?.(err.message);
    }
  };

  const handleCsvUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const lines = String(reader.result).split(/\r?\n/).filter(Boolean);
      const parsed = [];
      for (const line of lines) {
        const [hStr, rStr] = line.split(',');
        const h = parseInt(hStr, 10);
        const r = parseFloat(rStr);
        if (!Number.isNaN(h) && !Number.isNaN(r)) {
          parsed.push({ hour: h, rate: Math.min(6, Math.max(0.2, r)) });
        }
      }
      if (parsed.length > 0) {
        setProfile(parsed);
        setProfileHour(parsed[0].hour);
        runAction(() => api.updateConfig({ arrivalRate: parsed[0].rate }));
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="bg-[var(--bg-card)] border border-[var(--border-hairline)] rounded-2xl p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            onClick={() => runAction(() => (running ? api.pauseSim() : api.startSim()))}
            className="h-9 px-4 rounded-lg text-[13px] font-medium bg-[var(--btn-primary-bg)] text-[var(--btn-primary-fg)] hover:opacity-90 flex items-center gap-2 transition-opacity duration-150"
          >
            {running ? <Pause className="w-4 h-4" strokeWidth={1.5} /> : <Play className="w-4 h-4" strokeWidth={1.5} />}
            <span>{running ? 'Pause' : 'Start'}</span>
          </button>

          <button
            onClick={() => runAction(() => api.stepSim())}
            disabled={running}
            className="h-9 px-3 rounded-lg text-[13px] font-medium bg-[var(--bg-raised)] text-[var(--text-primary)] border border-[var(--border-hairline)] hover:bg-[var(--bg-hover)] disabled:opacity-40 flex items-center gap-2 transition-colors duration-150"
          >
            <StepForward className="w-4 h-4 text-[var(--text-secondary)]" strokeWidth={1.5} />
            <span>Step</span>
          </button>

          <button
            onClick={() => runAction(() => api.resetSim())}
            className="h-9 px-3 rounded-lg text-[13px] font-medium bg-[var(--bg-raised)] text-[var(--text-primary)] border border-[var(--border-hairline)] hover:bg-[var(--bg-hover)] flex items-center gap-2 transition-colors duration-150"
          >
            <RotateCcw className="w-4 h-4 text-[var(--text-secondary)]" strokeWidth={1.5} />
            <span>Reset</span>
          </button>
        </div>

        <div className="flex items-center gap-1 bg-[var(--bg-page)] p-1 rounded-lg border border-[var(--border-hairline)]">
          <button
            onClick={() => runAction(() => api.updateConfig({ mode: 'smart' }))}
            className={`h-7 px-3 rounded-md text-[12px] font-medium transition-colors duration-150 ${
              cfg.mode === 'smart'
                ? 'bg-[var(--bg-raised)] text-[var(--text-primary)] border border-[var(--border-hairline)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            Smart priority
          </button>
          <button
            onClick={() => runAction(() => api.updateConfig({ mode: 'fixed' }))}
            className={`h-7 px-3 rounded-md text-[12px] font-medium transition-colors duration-150 ${
              cfg.mode === 'fixed'
                ? 'bg-[var(--bg-raised)] text-[var(--text-primary)] border border-[var(--border-hairline)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            Fixed timer
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div>
          <div className="flex justify-between text-[12px] mb-2">
            <span className="text-[var(--text-secondary)]">Arrival rate</span>
            <span className="font-mono text-[var(--text-primary)]">{cfg.arrivalRate.toFixed(1)} veh/s</span>
          </div>
          <input
            type="range"
            min="0.2"
            max="6.0"
            step="0.2"
            value={cfg.arrivalRate}
            onChange={(e) => runAction(() => api.updateConfig({ arrivalRate: parseFloat(e.target.value) }))}
            className="w-full accent-[var(--accent)]"
          />
        </div>

        <div>
          <div className="flex justify-between text-[12px] mb-2">
            <span className="text-[var(--text-secondary)]">Playback speed</span>
            <span className="font-mono text-[var(--text-primary)]">{cfg.speed.toFixed(2)}x</span>
          </div>
          <input
            type="range"
            min="0.5"
            max="4.0"
            step="0.25"
            value={cfg.speed}
            onChange={(e) => runAction(() => api.updateConfig({ speed: parseFloat(e.target.value) }))}
            className="w-full accent-[var(--accent)]"
          />
        </div>

        <div>
          <div className="flex justify-between text-[12px] mb-2">
            <span className="text-[var(--text-secondary)]">Intersections</span>
            <span className="font-mono text-[var(--text-primary)]">{cfg.numIntersections}</span>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {[1, 2, 3, 4].map((n) => (
              <button
                key={n}
                onClick={() => runAction(() => api.updateConfig({ numIntersections: n }))}
                className={`h-8 rounded-lg text-[12px] font-mono font-medium border transition-colors duration-150 ${
                  cfg.numIntersections === n
                    ? 'bg-[var(--bg-raised)] border-[var(--accent)] text-[var(--accent)]'
                    : 'bg-[var(--bg-page)] border-[var(--border-hairline)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {n}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="border-t border-[var(--border-hairline)] pt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-[12px]">
          <span className="text-[var(--text-muted)]">Target</span>
          <span className="font-mono text-[var(--accent)]">J{selectedInter + 1}</span>
          <select
            value={spawnLane}
            onChange={(e) => setSpawnLane(e.target.value)}
            className="h-8 bg-[var(--bg-page)] border border-[var(--border-hairline)] rounded-lg px-2 text-[12px] text-[var(--text-primary)]"
          >
            <option value="N">North lane</option>
            <option value="E">East lane</option>
            <option value="S">South lane</option>
            <option value="W">West lane</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => runAction(() => api.spawnEmergency(selectedInter, spawnLane, 'ambulance'))}
            className="h-8 px-3 rounded-lg text-[12px] font-medium bg-[var(--negative)]/15 text-[var(--negative)] border border-[var(--negative)]/40 hover:bg-[var(--negative)]/25 flex items-center gap-2 transition-colors duration-150"
          >
            <Siren className="w-4 h-4" strokeWidth={1.5} />
            <span>Ambulance</span>
          </button>
          <button
            onClick={() => runAction(() => api.spawnEmergency(selectedInter, spawnLane, 'fire_truck'))}
            className="h-8 px-3 rounded-lg text-[12px] font-medium bg-[var(--warning)]/15 text-[var(--warning)] border border-[var(--warning)]/40 hover:bg-[var(--warning)]/25 flex items-center gap-2 transition-colors duration-150"
          >
            <Flame className="w-4 h-4" strokeWidth={1.5} />
            <span>Fire truck</span>
          </button>
          <button
            onClick={() => runAction(() => api.spawnEmergency(selectedInter, spawnLane, 'police'))}
            className="h-8 px-3 rounded-lg text-[12px] font-medium bg-[var(--accent)]/15 text-[var(--accent)] border border-[var(--accent)]/40 hover:bg-[var(--accent)]/25 flex items-center gap-2 transition-colors duration-150"
          >
            <ShieldAlert className="w-4 h-4" strokeWidth={1.5} />
            <span>Police</span>
          </button>
          <button
            onClick={() => runAction(() => api.spawnVehicle(selectedInter, spawnLane, 'regular'))}
            className="h-8 px-3 rounded-lg text-[12px] font-medium bg-[var(--bg-page)] text-[var(--text-secondary)] border border-[var(--border-hairline)] hover:text-[var(--text-primary)] flex items-center gap-2 transition-colors duration-150"
          >
            <Car className="w-4 h-4 text-[var(--text-muted)]" strokeWidth={1.5} />
            <span>Add car</span>
          </button>
        </div>
      </div>

      <div className="border-t border-[var(--border-hairline)] pt-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[12px] text-[var(--text-muted)] mr-1">Scenarios</span>
          {[
            { id: 'rush_hour', label: 'Rush hour' },
            { id: 'multi_ambulance', label: 'Multi-emergency' },
            { id: 'accident', label: 'Accident' },
            { id: 'night', label: 'Night' },
          ].map((sc) => (
            <button
              key={sc.id}
              onClick={() => runAction(() => api.applyScenario(sc.id))}
              className="h-7 px-2.5 rounded-md text-[12px] bg-[var(--bg-page)] hover:bg-[var(--bg-raised)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-hairline)] transition-colors duration-150"
            >
              {sc.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              setProfile(SYNTHETIC_BENGALURU_PROFILE);
              setProfileHour(9);
              runAction(() => api.updateConfig({ arrivalRate: 5.2 }));
            }}
            className="h-7 px-2.5 rounded-md text-[12px] bg-[var(--bg-page)] hover:bg-[var(--bg-raised)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-hairline)] transition-colors duration-150"
          >
            24h Bengaluru (synthetic)
          </button>
          <label className="h-7 px-2.5 rounded-md text-[12px] bg-[var(--bg-page)] hover:bg-[var(--bg-raised)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-hairline)] flex items-center gap-1.5 cursor-pointer transition-colors duration-150">
            <Upload className="w-3.5 h-3.5 text-[var(--text-muted)]" strokeWidth={1.5} />
            <span>CSV</span>
            <input type="file" accept=".csv" onChange={handleCsvUpload} className="hidden" />
          </label>
        </div>
      </div>

      {profile && (
        <div className="bg-[var(--bg-page)] border border-[var(--border-hairline)] rounded-xl px-3 py-2 flex items-center justify-between gap-3">
          <span className="text-[12px] text-[var(--text-secondary)]">
            Synthetic hourly profile ·{' '}
            <span className="font-mono text-[var(--text-primary)]">{String(profileHour).padStart(2, '0')}:00</span>
          </span>
          <input
            type="range"
            min={0}
            max={profile.length - 1}
            value={profileHour}
            onChange={(e) => {
              const idx = parseInt(e.target.value, 10);
              const entry = profile[idx];
              setProfileHour(entry.hour);
              runAction(() => api.updateConfig({ arrivalRate: entry.rate }));
            }}
            className="flex-1 accent-[var(--accent)]"
          />
          <span className="text-[12px] font-mono text-[var(--text-primary)]">
            {profile[profileHour]?.rate?.toFixed(1)} veh/s
          </span>
        </div>
      )}
    </div>
  );
}
