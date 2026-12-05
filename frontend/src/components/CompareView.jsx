import React, { useState } from 'react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Legend
} from 'recharts';
import { Play } from 'lucide-react';
import { api } from '../api';

function pctImprovement(fixedVal, smartVal, lowerIsBetter = true) {
  if (!fixedVal || fixedVal === 0) return '0.0%';
  const diff = lowerIsBetter ? ((fixedVal - smartVal) / fixedVal) * 100 : ((smartVal - fixedVal) / fixedVal) * 100;
  const sign = diff >= 0 ? '+' : '';
  return `${sign}${diff.toFixed(1)}%`;
}

export default function CompareView({ isDark = true }) {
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

  const gridStroke = isDark ? 'rgba(237,237,237,0.06)' : 'rgba(23,23,23,0.08)';
  const axisColor = isDark ? '#85858b' : '#737373';
  const accentColor = isDark ? '#38bdf8' : '#0284c7';
  const fixedBarColor = isDark ? '#52525b' : '#a1a1aa';

  return (
    <div className="bg-[var(--bg-card)] border border-[var(--border-hairline)] rounded-2xl p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-[16px] font-medium text-[var(--text-primary)]">
            Fixed-timer vs smart priority controller
          </h2>
          <p className="text-[13px] text-[var(--text-secondary)] mt-0.5">
            Runs 300 deterministic ticks (60s) with the same RNG seed on both controllers
          </p>
        </div>
        <button
          onClick={runComparison}
          disabled={loading}
          className="h-9 px-4 rounded-lg text-[13px] font-medium bg-[var(--btn-primary-bg)] text-[var(--btn-primary-fg)] hover:opacity-90 disabled:opacity-50 flex items-center gap-2 transition-opacity duration-150"
        >
          <Play className="w-4 h-4" strokeWidth={1.5} />
          <span>{loading ? 'Running...' : 'Run benchmark'}</span>
        </button>
      </div>

      {data ? (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-[var(--bg-page)] border border-[var(--border-hairline)] rounded-xl p-4">
              <div className="text-[12px] text-[var(--text-secondary)]">Emergency response</div>
              <div className="text-[28px] leading-none font-medium font-mono text-[var(--positive)] mt-2">
                {pctImprovement(data.fixed.avgEmergencyResponseSec, data.smart.avgEmergencyResponseSec, true)}
              </div>
              <div className="text-[12px] text-[var(--text-muted)] font-mono mt-2">
                {data.fixed.avgEmergencyResponseSec.toFixed(2)}s fixed vs {data.smart.avgEmergencyResponseSec.toFixed(2)}s smart
              </div>
            </div>

            <div className="bg-[var(--bg-page)] border border-[var(--border-hairline)] rounded-xl p-4">
              <div className="text-[12px] text-[var(--text-secondary)]">Throughput</div>
              <div className="text-[28px] leading-none font-medium font-mono text-[var(--accent)] mt-2">
                {pctImprovement(data.fixed.throughputPerMin, data.smart.throughputPerMin, false)}
              </div>
              <div className="text-[12px] text-[var(--text-muted)] font-mono mt-2">
                {data.fixed.throughputPerMin.toFixed(0)}/m fixed vs {data.smart.throughputPerMin.toFixed(0)}/m smart
              </div>
            </div>

            <div className="bg-[var(--bg-page)] border border-[var(--border-hairline)] rounded-xl p-4">
              <div className="text-[12px] text-[var(--text-secondary)]">Preemptions &amp; aging</div>
              <div className="text-[28px] leading-none font-medium font-mono text-[var(--text-primary)] mt-2">
                {data.smart.preemptionCount} / {data.smart.starvationEvents}
              </div>
              <div className="text-[12px] text-[var(--text-muted)] font-mono mt-2">
                seed {data.seed} · cleared {data.smart.totalCleared} vs {data.fixed.totalCleared}
              </div>
            </div>
          </div>

          <div className="h-[280px] bg-[var(--bg-page)] border border-[var(--border-hairline)] rounded-xl p-4">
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
      ) : (
        <div className="h-44 flex items-center justify-center text-[13px] text-[var(--text-muted)] border border-dashed border-[var(--border-hairline)] rounded-xl bg-[var(--bg-page)]">
          Run the deterministic benchmark to compare Fixed-Timer vs Smart Priority
        </div>
      )}
    </div>
  );
}
