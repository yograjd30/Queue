import React from 'react';
import { Terminal } from 'lucide-react';

const CATEGORY_DOT = {
  preempt: 'bg-[var(--negative)]',
  corridor: 'bg-[var(--positive)]',
  starvation: 'bg-[var(--warning)]',
  spawn: 'bg-[var(--accent)]',
  scenario: 'bg-[var(--text-secondary)]',
  signal: 'bg-[var(--text-muted)]',
};

export default function EventLog({ events, activePreemptions }) {
  const reversed = [...(events || [])].reverse();

  return (
    <div className="bg-[var(--bg-card)] border border-[var(--border-hairline)] rounded-2xl p-5 flex flex-col h-[320px]">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-[14px] font-medium text-[var(--text-primary)] flex items-center gap-2">
          <Terminal className="w-4 h-4 text-[var(--text-muted)]" strokeWidth={1.5} />
          <span>Event log ring buffer</span>
        </h3>
        <span className="text-[12px] font-mono text-[var(--text-muted)]">{reversed.length} / 200</span>
      </div>

      {activePreemptions && activePreemptions.length > 0 && (
        <div className="mb-3 px-3 py-2 rounded-lg bg-[var(--bg-raised)] border border-[var(--negative)]/40 text-[var(--text-primary)] text-[12px] flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[var(--negative)] shrink-0" />
          <span>
            Active preemption: {activePreemptions.map((i) => `J${i.id + 1} (${i.preemptLane})`).join(', ')}
          </span>
        </div>
      )}

      <div className="flex-1 overflow-y-auto space-y-1.5 pr-1 font-mono text-[11px]">
        {reversed.length === 0 ? (
          <div className="text-[var(--text-muted)] text-center py-8">No events recorded</div>
        ) : (
          reversed.slice(0, 60).map((ev, idx) => (
            <div
              key={idx}
              className="flex items-center gap-2.5 bg-[var(--bg-page)] border border-[var(--border-hairline)] rounded-lg px-2.5 py-1.5"
            >
              <span className="text-[var(--text-muted)] shrink-0 w-12">t={ev.tick}</span>
              <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${CATEGORY_DOT[ev.category] || CATEGORY_DOT.signal}`} />
              <span className="text-[var(--text-secondary)] w-16 shrink-0">{ev.category}</span>
              <span className="text-[var(--text-primary)] truncate">{ev.message}</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
