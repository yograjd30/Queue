import React, { useEffect, useRef, useState } from 'react';
import { GitBranch, RotateCw, Layers } from 'lucide-react';

function HeapTreeSVG({ items, flashIdx, isDark }) {
  if (!items || items.length === 0) {
    return (
      <div className="h-32 flex items-center justify-center text-[12px] text-[var(--text-muted)] border border-dashed border-[var(--border-hairline)] rounded-xl bg-[var(--bg-page)]">
        Min-heap is empty — no approaching emergency vehicles
      </div>
    );
  }

  const maxNodes = Math.min(items.length, 7);
  const width = 420;
  const height = 148;

  const getPos = (idx) => {
    const level = Math.floor(Math.log2(idx + 1));
    const levelStart = Math.pow(2, level) - 1;
    const posInLevel = idx - levelStart;
    const nodesInLevel = Math.pow(2, level);
    const x = ((posInLevel + 0.5) / nodesInLevel) * width;
    const y = 26 + level * 46;
    return { x, y };
  };

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-36 bg-[var(--bg-page)] rounded-xl border border-[var(--border-hairline)]">
      {items.slice(0, maxNodes).map((_, idx) => {
        if (idx === 0) return null;
        const parent = Math.floor((idx - 1) / 2);
        const p1 = getPos(parent);
        const p2 = getPos(idx);
        return (
          <line
            key={`e-${idx}`}
            x1={p1.x}
            y1={p1.y}
            x2={p2.x}
            y2={p2.y}
            stroke={isDark ? 'rgba(237,237,237,0.14)' : 'rgba(23,23,23,0.16)'}
            strokeWidth="1.25"
          />
        );
      })}

      {items.slice(0, maxNodes).map((it, idx) => {
        const { x, y } = getPos(idx);
        const isAffected = idx === flashIdx;
        const isRoot = idx === 0;
        const fill = isAffected
          ? isDark ? '#0c4a6e' : '#bae6fd'
          : isRoot
          ? isDark ? '#2c1618' : '#fee2e2'
          : isDark ? '#19191b' : '#ffffff';
        const stroke = isAffected
          ? isDark ? '#38bdf8' : '#0284c7'
          : isRoot
          ? isDark ? '#e5484d' : '#dc2626'
          : isDark ? 'rgba(237,237,237,0.18)' : 'rgba(23,23,23,0.2)';
        const shortType = it.type === 'ambulance' ? 'AMB' : it.type === 'fire_truck' ? 'FIR' : 'POL';

        return (
          <g key={`n-${it.id}`} style={{ transition: 'transform 200ms ease-out' }}>
            <circle
              cx={x}
              cy={y}
              r={isAffected ? 20 : 18}
              fill={fill}
              stroke={stroke}
              strokeWidth={isAffected ? 2.5 : 1.25}
            />
            <text
              x={x}
              y={y - 3}
              textAnchor="middle"
              fill={isDark ? '#ededed' : '#171717'}
              fontSize="8.5"
              fontWeight="500"
              fontFamily="JetBrains Mono, monospace"
            >
              {shortType}#{it.id}
            </text>
            <text
              x={x}
              y={y + 8}
              textAnchor="middle"
              fill={isDark ? '#a1a1a6' : '#525252'}
              fontSize="7.5"
              fontFamily="JetBrains Mono, monospace"
            >
              P{it.effectivePriority}·{it.etaTicks.toFixed(0)}t
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export default function DSAVisualizer({ state, selectedInter, isDark = true, pulseHeap = false }) {
  const inter = state?.intersections?.[selectedInter];
  const pq = inter?.emergencyPQ || { items: [], lastOp: 'none', lastAffectedIdx: -1, size: 0 };
  const ring = inter?.phaseRing || { head: 0, tail: 0, count: 4, capacity: 4, items: [] };

  // Animate sift-up / sift-down swap highlights (200ms per step) and pointer movement
  const [flashIdx, setFlashIdx] = useState(-1);
  const [pointerMoved, setPointerMoved] = useState(false);
  const prevHeapSig = useRef('');
  const prevRingHead = useRef(ring.head);

  useEffect(() => {
    const sig = (pq.items || []).map((it) => `${it.id}:${it.effectivePriority}`).join(',');
    if (sig && sig !== prevHeapSig.current) {
      prevHeapSig.current = sig;
      const target = pq.lastAffectedIdx >= 0 ? pq.lastAffectedIdx : 0;
      const parent = target > 0 ? Math.floor((target - 1) / 2) : -1;
      setFlashIdx(target);
      const t1 = setTimeout(() => {
        if (parent >= 0) setFlashIdx(parent);
      }, 200);
      const t2 = setTimeout(() => {
        setFlashIdx(-1);
      }, 450);
      return () => {
        clearTimeout(t1);
        clearTimeout(t2);
      };
    } else if (!sig) {
      prevHeapSig.current = '';
    }
  }, [pq.items, pq.lastAffectedIdx]);

  useEffect(() => {
    if (ring.head !== prevRingHead.current) {
      prevRingHead.current = ring.head;
      setPointerMoved(true);
      const t = setTimeout(() => setPointerMoved(false), 350);
      return () => clearTimeout(t);
    }
  }, [ring.head]);

  if (!inter) return null;

  return (
    <div className="bg-[var(--bg-card)]/90 backdrop-blur-md border border-[var(--border-hairline)] rounded-2xl p-4 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[14px] font-medium text-[var(--text-primary)] flex items-center gap-2 whitespace-nowrap truncate">
          <Layers className="w-4 h-4 text-[var(--text-muted)] shrink-0" strokeWidth={1.5} />
          <span className="truncate">DSA Inspector · J{inter.id + 1}</span>
        </h2>
        <span className="text-[11px] font-mono text-[var(--text-muted)] whitespace-nowrap shrink-0">
          op: <span className="text-[var(--text-primary)]">{inter.lastQueueOp}</span>
          {inter.lastQueueLane >= 0 ? ` (${['N', 'E', 'S', 'W'][inter.lastQueueLane]})` : ''}
        </span>
      </div>

      {/* "Why?" Signal Decision Panel */}
      <div className="bg-[var(--bg-page)] border border-[var(--border-hairline)] rounded-xl px-3 py-2">
        <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] mb-0.5">
          <span className="font-medium text-[var(--accent)]">Why? Signal decision</span>
          <span className="font-mono">{inter.currentPhase}</span>
        </div>
        <div className="text-[12px] font-mono text-[var(--text-primary)] leading-snug">
          {inter.decision || 'Normal phase timing'}
        </div>
      </div>

      {/* Circular Queue */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2 text-[12px]">
          <span className="font-medium text-[var(--text-secondary)] flex items-center gap-1.5 whitespace-nowrap">
            <RotateCw
              className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
                pointerMoved ? 'text-[var(--accent)] rotate-90' : 'text-[var(--text-muted)]'
              }`}
              strokeWidth={1.5}
            />
            <span>Circular queue</span>
            <span className="px-1.5 py-0.2 rounded bg-[var(--bg-page)] border border-[var(--border-hairline)] font-mono text-[10px] text-[var(--positive)]">
              O(1)
            </span>
          </span>
          <span className="font-mono text-[11px] text-[var(--text-muted)] whitespace-nowrap">
            head <span className={pointerMoved ? 'text-[var(--accent)]' : 'text-[var(--text-primary)]'}>{ring.head}</span> · tail{' '}
            <span className={pointerMoved ? 'text-[var(--accent)]' : 'text-[var(--text-primary)]'}>{ring.tail}</span> · cap {ring.capacity}
          </span>
        </div>
        <div className="grid grid-cols-4 gap-2">
          {(ring.items || []).map((phase, idx) => {
            const isHead = idx === ring.head;
            const isTail = idx === ring.tail;
            const isCurrent = phase === inter.currentPhase;
            return (
              <div
                key={idx}
                className={`p-2 rounded-lg border font-mono text-[11px] text-center transition-colors duration-200 ${
                  isCurrent
                    ? 'bg-[var(--bg-raised)] border-[var(--accent)] text-[var(--text-primary)]'
                    : 'bg-[var(--bg-page)] border-[var(--border-hairline)] text-[var(--text-muted)]'
                }`}
              >
                <div className="text-[10px] text-[var(--text-muted)]">[{idx}]</div>
                <div className="font-medium truncate mt-0.5">{phase}</div>
                <div className="mt-1 flex justify-center gap-1 text-[10px]">
                  {isHead && <span className="text-[var(--positive)]">head</span>}
                  {isTail && <span className="text-[var(--warning)]">tail</span>}
                  {!isHead && !isTail && <span className="text-transparent">·</span>}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Binary Min-Heap */}
      <div
        className={`space-y-2 border-t border-[var(--border-hairline)] pt-4 rounded-xl transition-all duration-200 ${
          pulseHeap ? 'ring-2 ring-[var(--accent)] bg-[var(--accent)]/5 p-2' : ''
        }`}
      >
        <div className="flex items-center justify-between gap-2 text-[12px]">
          <span className="font-medium text-[var(--text-secondary)] flex items-center gap-1.5 whitespace-nowrap">
            <GitBranch className="w-4 h-4 text-[var(--text-muted)] shrink-0" strokeWidth={1.5} />
            <span>Binary min-heap</span>
            <span className="px-1.5 py-0.2 rounded bg-[var(--bg-page)] border border-[var(--border-hairline)] font-mono text-[10px] text-[var(--accent)]">
              O(log n)
            </span>
          </span>
          <span className="font-mono text-[11px] text-[var(--text-muted)] whitespace-nowrap">
            n={pq.size} · {pq.lastOp} · {pq.comparisons ?? 0} cmp · {pq.swaps ?? 0} swp
          </span>
        </div>

        <HeapTreeSVG items={pq.items} flashIdx={flashIdx >= 0 ? flashIdx : pq.lastAffectedIdx} isDark={isDark} />

        {pq.items && pq.items.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {pq.items.map((it, idx) => (
              <div
                key={it.id}
                className={`px-2 py-1 rounded-md border text-[11px] font-mono transition-colors duration-200 ${
                  idx === flashIdx || idx === pq.lastAffectedIdx
                    ? 'bg-[var(--accent)]/20 border-[var(--accent)] text-[var(--text-primary)]'
                    : idx === 0
                    ? 'bg-[var(--bg-raised)] border-[var(--negative)]/50 text-[var(--text-primary)]'
                    : 'bg-[var(--bg-page)] border-[var(--border-hairline)] text-[var(--text-secondary)]'
                }`}
              >
                [{idx}] {it.type.slice(0, 3).toUpperCase()}#{it.id} P{it.effectivePriority} ({it.etaTicks.toFixed(1)}t)
              </div>
            ))}
          </div>
        )}
      </div>

      {/* FIFO Linked-List Queues */}
      <div className="space-y-2 border-t border-[var(--border-hairline)] pt-4">
        <div className="flex items-center justify-between text-[12px]">
          <span className="font-medium text-[var(--text-secondary)] flex items-center gap-1.5 whitespace-nowrap">
            <span>Linked-list FIFO queues</span>
            <span className="px-1.5 py-0.2 rounded bg-[var(--bg-page)] border border-[var(--border-hairline)] font-mono text-[10px] text-[var(--positive)]">
              O(1)
            </span>
          </span>
          <span className="font-mono text-[11px] text-[var(--text-muted)]">
            cap {inter.laneCapacity ?? 12}/lane
          </span>
        </div>
        <div className="space-y-1.5">
          {['N', 'E', 'S', 'W'].map((dir, laneIdx) => {
            const q = inter.lanes?.[dir] || [];
            const light = inter.lights?.[dir] || 'red';
            const isFull = inter.laneFull?.[dir];
            const isActiveOp = inter.lastQueueLane === laneIdx;
            const lightDot =
              light === 'green' ? 'bg-[var(--positive)]' : light === 'yellow' ? 'bg-[var(--warning)]' : 'bg-[var(--negative)]';
            return (
              <div
                key={dir}
                className={`min-h-8 flex items-center gap-2 px-2.5 py-1 rounded-lg border text-[12px] transition-colors duration-150 ${
                  isFull
                    ? 'bg-[var(--warning)]/10 border-[var(--warning)]/50'
                    : isActiveOp
                    ? 'bg-[var(--bg-raised)] border-[var(--accent)]/50'
                    : 'bg-[var(--bg-page)] border-[var(--border-hairline)]'
                }`}
              >
                <div className="w-16 shrink-0 flex items-center gap-1.5 font-mono">
                  <span className={`w-2 h-2 rounded-full ${lightDot}`} />
                  <span className="text-[var(--text-primary)]">{dir}</span>
                  <span className={isFull ? 'text-[var(--warning)] font-medium' : 'text-[var(--text-muted)]'}>
                    {q.length}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1 font-mono text-[11px]">
                  <span className="text-[var(--text-muted)] shrink-0">head →</span>
                  {q.length === 0 ? (
                    <span className="text-[var(--text-muted)]">null</span>
                  ) : (
                    <>
                      {q.slice(0, 5).map((v) => (
                        <span
                          key={v.id}
                          className="px-1.5 py-0.5 rounded bg-[var(--bg-card)] border border-[var(--border-hairline)] text-[var(--text-primary)] shrink-0"
                        >
                          #{v.id}
                        </span>
                      ))}
                      {q.length > 5 && (
                        <span className="px-1.5 py-0.5 rounded bg-[var(--accent)]/15 text-[var(--accent)] border border-[var(--accent)]/30 shrink-0">
                          +{q.length - 5} more
                        </span>
                      )}
                      {isFull && (
                        <span className="px-1.5 py-0.5 rounded bg-[var(--warning)]/20 text-[var(--warning)] text-[10px] shrink-0">
                          FULL
                        </span>
                      )}
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
