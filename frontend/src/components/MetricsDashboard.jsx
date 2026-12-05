import React from 'react';
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid
} from 'recharts';
import { Download } from 'lucide-react';

function StatCard({ label, value, sub }) {
  return (
    <div className="bg-[var(--bg-card)] border border-[var(--border-hairline)] rounded-xl p-4">
      <div className="text-[12px] text-[var(--text-secondary)]">{label}</div>
      <div className="text-[28px] leading-none font-medium font-mono text-[var(--text-primary)] mt-2">{value}</div>
      {sub && <div className="text-[12px] text-[var(--text-muted)] mt-2">{sub}</div>}
    </div>
  );
}

export default function MetricsDashboard({ state, isDark = true }) {
  const m = state?.metrics || {};
  const history = state?.metricsHistory || [];

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `signalsense-report-tick-${state?.tick || 0}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportCsv = () => {
    const header = 'tick,avgWaitSec,throughputPerMin,maxQueueLen,avgEmergencySec,activeEmergencies\n';
    const rows = history
      .map((h) => `${h.tick},${h.avgWaitSec},${h.throughputPerMin},${h.maxQueueLen},${h.avgEmergencySec},${h.activeEmergencies}`)
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `signalsense-metrics-tick-${state?.tick || 0}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const gridStroke = isDark ? 'rgba(237,237,237,0.06)' : 'rgba(23,23,23,0.08)';
  const axisColor = isDark ? '#85858b' : '#737373';
  const accentColor = isDark ? '#38bdf8' : '#0284c7';
  const secondLineColor = isDark ? '#a1a1a6' : '#525252';

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Average wait time"
          value={`${(m.avgWaitSec || 0).toFixed(2)}s`}
          sub={`${m.totalCleared || 0} vehicles cleared`}
        />
        <StatCard
          label="Emergency response"
          value={`${(m.avgEmergencyResponseSec || 0).toFixed(2)}s`}
          sub={`${m.emergencyCleared || 0} emergency cleared`}
        />
        <StatCard
          label="Throughput"
          value={`${(m.throughputPerMin || 0).toFixed(0)}/m`}
          sub={`Max queue ${m.maxQueueLength || 0}`}
        />
        <StatCard
          label="Preemptions"
          value={m.preemptionCount || 0}
          sub={`${m.starvationEvents || 0} aging boosts`}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 bg-[var(--bg-card)] border border-[var(--border-hairline)] rounded-2xl p-5">
          <div className="mb-4">
            <h3 className="text-[14px] font-medium text-[var(--text-primary)]">
              Wait time &amp; emergency response (rolling 60 ticks)
            </h3>
            <p className="text-[12px] text-[var(--text-muted)] mt-0.5">
              Sampled every second from the C11 CircularQueue metrics buffer
            </p>
          </div>
          <div className="h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={history}>
                <CartesianGrid stroke={gridStroke} vertical={false} />
                <XAxis dataKey="tick" stroke={axisColor} fontSize={11} tickLine={false} axisLine={false} />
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
                <Line type="monotone" dataKey="avgWaitSec" name="Avg wait (s)" stroke={accentColor} dot={false} strokeWidth={2} />
                <Line type="monotone" dataKey="avgEmergencySec" name="Emergency response (s)" stroke={isDark ? '#e5484d' : '#dc2626'} dot={false} strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-4 bg-[var(--bg-card)] border border-[var(--border-hairline)] rounded-2xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <h3 className="text-[14px] font-medium text-[var(--text-primary)]">Run summary</h3>
            <div className="divide-y divide-[var(--border-hairline)] text-[13px]">
              <div className="py-2 flex justify-between">
                <span className="text-[var(--text-secondary)]">Vehicles spawned</span>
                <span className="font-mono text-[var(--text-primary)]">{m.totalSpawned || 0}</span>
              </div>
              <div className="py-2 flex justify-between">
                <span className="text-[var(--text-secondary)]">Vehicles cleared</span>
                <span className="font-mono text-[var(--text-primary)]">{m.totalCleared || 0}</span>
              </div>
              <div className="py-2 flex justify-between">
                <span className="text-[var(--text-secondary)]">Max queue depth</span>
                <span className="font-mono text-[var(--text-primary)]">{m.maxQueueLength || 0}</span>
              </div>
              <div className="py-2 flex justify-between">
                <span className="text-[var(--text-secondary)]">Starvation boosts</span>
                <span className="font-mono text-[var(--text-primary)]">{m.starvationEvents || 0}</span>
              </div>
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-[var(--border-hairline)]">
            <button
              onClick={exportCsv}
              className="w-full h-9 px-3 rounded-lg text-[13px] font-medium bg-[var(--bg-raised)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] border border-[var(--border-hairline)] flex items-center justify-center gap-2 transition-colors duration-150"
            >
              <Download className="w-4 h-4 text-[var(--text-secondary)]" strokeWidth={1.5} />
              <span>Export metrics CSV</span>
            </button>
            <button
              onClick={exportJson}
              className="w-full h-9 px-3 rounded-lg text-[13px] font-medium bg-[var(--bg-page)] hover:bg-[var(--bg-raised)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-hairline)] flex items-center justify-center gap-2 transition-colors duration-150"
            >
              <Download className="w-4 h-4 text-[var(--text-muted)]" strokeWidth={1.5} />
              <span>Export snapshot JSON</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
