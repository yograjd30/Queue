import React, { useEffect, useRef, useState } from 'react';
import {
  ResponsiveContainer, BarChart, Bar, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, Legend
} from 'recharts';
import { Play } from 'lucide-react';
import { api } from '../api';

function HeroCountUp({ value, suffix = '%', invertSign = false }) {
  const [display, setDisplay] = useState(0);
  const rafRef = useRef(null);

  useEffect(() => {
    const endVal = Number.isFinite(value) ? value : 0;
    const duration = 650;
    const startTime = performance.now();

    const step = (now) => {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(endVal * eased);
      if (t < 1) {
        rafRef.current = requestAnimationFrame(step);
      }
    };

    rafRef.current = requestAnimationFrame(step);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [value]);

  const v = invertSign ? -display : display;
  const sign = v > 0 ? '+' : v < 0 ? '-' : '';
  return (
    <span className="font-mono tabular-nums">
      {sign}
      {Math.abs(v).toFixed(1)}
      {suffix}
    </span>
  );
}

export default function CompareView({ isDark = true, autoRunKey = 0 }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);

  const runComparison = async () => {
    setLoading(true);
    try {
      const res = await api.compareModes();
      setData(res);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (autoRunKey > 0) {
      runComparison();
    }
  }, [autoRunKey]);

  const emergPct = data?.pctChange?.emergencyResponsePct ?? 0;
  const waitPct = data?.pctChange?.avgWaitPct ?? 0;
  const throughputPct = data?.pctChange?.throughputPct ?? 0;

  const chartData = data
    ? [
        {
          metric: 'Avg wait (s)',
          Fixed: Number(data.fixed.avgWaitSec.toFixed(2)),
          Smart: Number(data.smart.avgWaitSec.toFixed(2)),
        },
        {
          metric: 'Emergency resp (s)',
          Fixed: Number(data.fixed.avgEmergencyResponseSec.toFixed(2)),
          Smart: Number(data.smart.avgEmergencyResponseSec.toFixed(2)),
        },
        {
          metric: 'Max queue',
          Fixed: data.fixed.maxQueueLength,
          Smart: data.smart.maxQueueLength,
        },
      ]
    : [];

  const rateData = data?.byArrivalRate || [];

  const gridStroke = isDark ? 'rgba(237,237,237,0.06)' : 'rgba(23,23,23,0.08)';
  const axisColor = isDark ? '#85858b' : '#737373';
  const accentColor = isDark ? '#38bdf8' : '#0284c7';
  const fixedBarColor = isDark ? '#52525b' : '#a1a1aa';

  return (
    <div className="bg-[var(--bg-card)] border border-[var(--border-hairline)] rounded-2xl p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-[16px] font-medium text-[var(--text-primary)]">
            Fixed-timer vs smart priority controller
          </h2>
          <p className="text-[13px] text-[var(--text-secondary)] mt-0.5">
            {data
              ? `Averaged over ${data.seeds?.length || 5} seeds (${(data.seeds || []).join(', ')}) · ${data.ticks || 1500} ticks each with scripted emergencies`
              : 'Runs 1500 deterministic ticks averaged over 5 seeds with scripted emergencies'}
          </p>
        </div>
        <button
          onClick={runComparison}
          disabled={loading}
          className="h-9 px-4 rounded-lg text-[13px] font-medium bg-[var(--btn-primary-bg)] text-[var(--btn-primary-fg)] hover:opacity-90 disabled:opacity-50 flex items-center gap-2 transition-opacity duration-150"
        >
          <Play className="w-4 h-4" strokeWidth={1.5} />
          <span>{loading ? 'Running 5-seed benchmark...' : 'Run benchmark'}</span>
        </button>
      </div>

      {data ? (
        <div className="space-y-6">
          {/* Side-by-side Hero Stats: Emergency Time Saved AND Regular-Traffic Impact */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-[var(--bg-page)] border border-[var(--border-hairline)] rounded-2xl p-5">
              <div className="text-[12px] font-mono text-[var(--positive)]">
                Emergency response time saved
              </div>
              <div className="text-[36px] leading-tight font-medium text-[var(--positive)] mt-1">
                <HeroCountUp value={emergPct} />
              </div>
              <p className="text-[13px] text-[var(--text-secondary)] mt-1">
                <span className="font-mono text-[var(--text-primary)]">
                  {data.fixed.avgEmergencyResponseSec.toFixed(2)}s
                </span>{' '}
                Fixed →{' '}
                <span className="font-mono text-[var(--text-primary)]">
                  {data.smart.avgEmergencyResponseSec.toFixed(2)}s
                </span>{' '}
                Smart ({data.smart.preemptionCount} preemptions)
              </p>
            </div>

            <div className="bg-[var(--bg-page)] border border-[var(--border-hairline)] rounded-2xl p-5">
              <div className="text-[12px] font-mono text-[var(--accent)]">
                Regular traffic impact
              </div>
              <div className="flex items-baseline gap-4 mt-1">
                <div className="text-[30px] leading-tight font-medium text-[var(--text-primary)]">
                  <HeroCountUp value={waitPct} />{' '}
                  <span className="text-[15px] text-[var(--text-secondary)] font-normal">avg wait</span>
                </div>
                <div className="text-[22px] leading-tight font-medium text-[var(--accent)]">
                  <HeroCountUp value={throughputPct} />{' '}
                  <span className="text-[14px] text-[var(--text-secondary)] font-normal">throughput</span>
                </div>
              </div>
              <p className="text-[13px] text-[var(--text-secondary)] mt-1">
                Wait: <span className="font-mono text-[var(--text-primary)]">{data.fixed.avgWaitSec.toFixed(2)}s</span> vs{' '}
                <span className="font-mono text-[var(--text-primary)]">{data.smart.avgWaitSec.toFixed(2)}s</span> · Throughput:{' '}
                <span className="font-mono text-[var(--text-primary)]">{data.fixed.throughputPerMin.toFixed(0)}</span> vs{' '}
                <span className="font-mono text-[var(--text-primary)]">{data.smart.throughputPerMin.toFixed(0)}/m</span>
              </p>
            </div>
          </div>

          {/* Charts: Metric Comparison + Across Arrival Rates (1, 2, 3, 4 veh/s) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="h-[290px] bg-[var(--bg-page)] border border-[var(--border-hairline)] rounded-xl p-4 flex flex-col">
              <div className="text-[12px] font-medium text-[var(--text-secondary)] mb-2">
                Aggregate comparison (5-seed mean)
              </div>
              <div className="flex-1 min-h-0">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid stroke={gridStroke} vertical={false} />
                    <XAxis dataKey="metric" stroke={axisColor} fontSize={12} tickLine={false} axisLine={false} />
                    <YAxis stroke={axisColor} fontSize={11} tickLine={false} axisLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: isDark ? '#19191b' : '#ffffff',
                        borderColor: isDark ? 'rgba(237,237,237,0.12)' : 'rgba(23,23,23,0.12)',
                        color: isDark ? '#ededed' : '#171717',
                        borderRadius: 8,
                        fontSize: 12,
                      }}
                    />
                    <Legend />
                    <Bar dataKey="Fixed" fill={fixedBarColor} radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Smart" fill={accentColor} radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="h-[290px] bg-[var(--bg-page)] border border-[var(--border-hairline)] rounded-xl p-4 flex flex-col">
              <div className="text-[12px] font-medium text-[var(--text-secondary)] mb-2">
                Emergency response across arrival rates (1–4 veh/s)
              </div>
              <div className="flex-1 min-h-0">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={rateData}>
                    <CartesianGrid stroke={gridStroke} vertical={false} />
                    <XAxis dataKey="rate" stroke={axisColor} fontSize={12} tickFormatter={(v) => `${v} veh/s`} tickLine={false} axisLine={false} />
                    <YAxis stroke={axisColor} fontSize={11} tickLine={false} axisLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: isDark ? '#19191b' : '#ffffff',
                        borderColor: isDark ? 'rgba(237,237,237,0.12)' : 'rgba(23,23,23,0.12)',
                        color: isDark ? '#ededed' : '#171717',
                        borderRadius: 8,
                        fontSize: 12,
                      }}
                    />
                    <Legend />
                    <Line type="monotone" dataKey="fixedEmerg" name="Fixed Emerg (s)" stroke={fixedBarColor} strokeWidth={2} />
                    <Line type="monotone" dataKey="smartEmerg" name="Smart Emerg (s)" stroke="#4cc38a" strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="h-44 flex items-center justify-center text-[13px] text-[var(--text-muted)] border border-dashed border-[var(--border-hairline)] rounded-xl bg-[var(--bg-page)]">
          Run the 5-seed benchmark to compare Fixed-Timer vs Smart Priority across arrival rates
        </div>
      )}
    </div>
  );
}
