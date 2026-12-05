import React from 'react';
import { Siren, Flame, ShieldAlert, Volume2, VolumeX } from 'lucide-react';

const LANE_NAMES = {
  N: 'North lane',
  E: 'East lane',
  S: 'South lane',
  W: 'West lane',
};

function getVehicleMeta(type) {
  if (type === 'ambulance') {
    return {
      label: 'AMBULANCE',
      Icon: Siren,
      badge: 'bg-red-500/20 text-red-400 border-red-500/40',
      border: 'border-red-500/40',
      iconColor: 'text-red-500',
    };
  }
  if (type === 'fire_truck') {
    return {
      label: 'FIRE TRUCK',
      Icon: Flame,
      badge: 'bg-amber-500/20 text-amber-400 border-amber-500/40',
      border: 'border-amber-500/40',
      iconColor: 'text-amber-500',
    };
  }
  return {
    label: 'POLICE',
    Icon: ShieldAlert,
    badge: 'bg-sky-500/20 text-sky-400 border-sky-500/40',
    border: 'border-sky-500/40',
    iconColor: 'text-sky-500',
  };
}

export default function EmergencyBanner({ state, muted, onToggleMute }) {
  const intersections = state?.intersections || [];
  const alerts = [];

  intersections.forEach((inter) => {
    (inter.emergencyPQ?.items || []).forEach((it) => {
      alerts.push({
        id: it.id,
        type: it.type,
        priority: it.effectivePriority ?? it.priority ?? 0,
        etaSec: Math.max(0, Math.round((it.etaTicks || 0) / 5)),
        interId: inter.id,
        lane: it.lane,
        preempting: inter.preemptActive && inter.preemptEmergencyId === it.id,
      });
    });
  });

  if (alerts.length === 0) return null;

  // Sort by priority (P0 < P1 < P2), then ETA
  alerts.sort((a, b) => a.priority - b.priority || a.etaSec - b.etaSec);

  return (
    <div className="space-y-2">
      {alerts.slice(0, 3).map((a, idx) => {
        const meta = getVehicleMeta(a.type);
        const Icon = meta.Icon;
        return (
          <div
            key={a.id}
            className={`bg-[var(--bg-card)] border ${meta.border} rounded-xl px-4 py-2.5 flex items-center justify-between gap-3 transition-all duration-150`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className={`w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 ${meta.badge}`}>
                <Icon className={`w-4 h-4 ${meta.iconColor}`} strokeWidth={1.5} />
              </div>
              <div className="text-[13px] truncate">
                <span className="font-mono font-medium text-[var(--text-primary)]">
                  {meta.label} (P{a.priority})
                </span>{' '}
                <span className="text-[var(--text-secondary)]">
                  {a.preempting ? 'preempting' : 'approaching'} J{a.interId + 1} ·{' '}
                  {LANE_NAMES[a.lane] || a.lane} · ETA{' '}
                  <span className="font-mono text-[var(--text-primary)]">{a.etaSec}s</span>
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {a.preempting && (
                <span className="px-2 py-0.5 rounded text-[11px] font-mono bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                  Green corridor
                </span>
              )}
              {idx === 0 && onToggleMute && (
                <button
                  onClick={onToggleMute}
                  className="h-7 px-2.5 rounded-lg text-[11px] font-medium bg-[var(--bg-raised)] border border-[var(--border-hairline)] hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center gap-1.5 transition-colors duration-150"
                  title={muted ? 'Enable siren audio' : 'Mute siren audio'}
                >
                  {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5 text-red-400" />}
                  <span>{muted ? 'Siren off' : 'Siren on'}</span>
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
