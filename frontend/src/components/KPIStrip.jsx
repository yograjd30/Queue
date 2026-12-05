import React, { useEffect, useRef, useState } from 'react';

function AnimatedNumber({ value, decimals = 0, suffix = '' }) {
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(value);
  const rafRef = useRef(null);

  useEffect(() => {
    const start = prevRef.current;
    const end = Number.isFinite(value) ? value : 0;
    if (Math.abs(end - start) < 0.001) {
      setDisplay(end);
      return;
    }

    const duration = 220;
    const startTime = performance.now();

    const step = (now) => {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const current = start + (end - start) * eased;
      setDisplay(current);
      if (t < 1) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        prevRef.current = end;
      }
    };

    rafRef.current = requestAnimationFrame(step);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      prevRef.current = end;
    };
  }, [value]);

  return (
    <span className="font-mono tabular-nums">
      {display.toFixed(decimals)}
      {suffix}
    </span>
  );
}

export default function KPIStrip({ state }) {
  const m = state?.metrics || {};
  const activeEmergencies = (state?.intersections || []).reduce(
    (sum, inter) => sum + (inter.emergencyPQ?.size || 0),
    0
  );

  const items = [
    {
      label: 'Avg wait',
      value: m.avgWaitSec || 0,
      decimals: 2,
      suffix: 's',
      accent: false,
    },
    {
      label: 'Throughput',
      value: m.throughputPerMin || 0,
      decimals: 0,
      suffix: '/min',
      accent: false,
    },
    {
      label: 'Active emergencies',
      value: activeEmergencies,
      decimals: 0,
      suffix: '',
      highlight: activeEmergencies > 0 ? 'text-[var(--negative)]' : 'text-[var(--text-primary)]',
    },
    {
      label: 'Preemptions',
      value: m.preemptionCount || 0,
      decimals: 0,
      suffix: '',
      accent: false,
    },
    {
      label: 'Emergency response',
      value: m.avgEmergencyResponseSec || 0,
      decimals: 2,
      suffix: 's',
      highlight: 'text-[var(--accent)]',
    },
    {
      label: 'Spillbacks',
      value: m.spillbackEvents || 0,
      decimals: 0,
      suffix: '',
      highlight: (m.spillbackEvents || 0) > 0 ? 'text-[var(--warning)]' : 'text-[var(--text-primary)]',
    },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
      {items.map((item) => (
        <div
          key={item.label}
          className="bg-[var(--bg-card)] border border-[var(--border-hairline)] rounded-xl px-4 py-3 transition-colors duration-150"
        >
          <div className="text-[12px] text-[var(--text-secondary)]">{item.label}</div>
          <div className={`text-[22px] leading-tight font-medium mt-1 ${item.highlight || 'text-[var(--text-primary)]'}`}>
            <AnimatedNumber value={item.value} decimals={item.decimals} suffix={item.suffix} />
          </div>
        </div>
      ))}
    </div>
  );
}
