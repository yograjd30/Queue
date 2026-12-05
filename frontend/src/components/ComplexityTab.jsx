import React from 'react';

const ROWS = [
  { ds: 'Linked-list FIFO queue', op: 'queue_enqueue', time: 'O(1)', space: 'O(1)', role: 'Append arriving regular vehicle to lane tail' },
  { ds: 'Linked-list FIFO queue', op: 'queue_dequeue', time: 'O(1)', space: 'O(1)', role: 'Release front vehicle on green signal' },
  { ds: 'Linked-list FIFO queue', op: 'queue_peek', time: 'O(1)', space: 'O(1)', role: 'Inspect oldest vehicle wait time for aging' },
  { ds: 'Linked-list FIFO queue', op: 'queue_destroy', time: 'O(n)', space: 'O(1)', role: 'Free all nodes cleanly on reset' },

  { ds: 'Circular queue (ring buffer)', op: 'cq_enqueue / cq_overwrite', time: 'O(1)', space: 'O(1)', role: 'Log events (200) & metrics window (60)' },
  { ds: 'Circular queue (ring buffer)', op: 'cq_dequeue / cq_peek', time: 'O(1)', space: 'O(1)', role: 'Read or advance signal phase / log head' },
  { ds: 'Circular queue (ring buffer)', op: 'cq_rotate', time: 'O(1)', space: 'O(1)', role: 'Cycle NS-G → NS-Y → EW-G → EW-Y ring' },
  { ds: 'Circular queue (ring buffer)', op: 'cq_get_at', time: 'O(1)', space: 'O(1)', role: 'Direct modulo indexing for serialization' },

  { ds: 'Binary min-heap', op: 'pq_push (sift-up)', time: 'O(log n)', space: 'O(1) amort.', role: 'Insert emergency vehicle by (priority, ETA, arrival)' },
  { ds: 'Binary min-heap', op: 'pq_pop (sift-down)', time: 'O(log n)', space: 'O(1)', role: 'Remove highest-priority cleared emergency vehicle' },
  { ds: 'Binary min-heap', op: 'pq_peek', time: 'O(1)', space: 'O(1)', role: 'Inspect next emergency vehicle every tick' },
  { ds: 'Binary min-heap', op: 'pq_apply_aging (Floyd)', time: 'O(n)', space: 'O(1)', role: 'Boost aged entries & bottom-up heapify' },
];

export default function ComplexityTab() {
  return (
    <div className="bg-[var(--bg-card)] border border-[var(--border-hairline)] rounded-2xl p-5 space-y-5">
      <div>
        <h2 className="text-[16px] font-medium text-[var(--text-primary)]">
          Data structures &amp; Big-O complexity
        </h2>
        <p className="text-[13px] text-[var(--text-secondary)] mt-0.5">
          All three structures are implemented from scratch in C11 without standard library containers
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-[13px]">
        <div className="bg-[var(--bg-page)] border border-[var(--border-hairline)] rounded-xl p-4">
          <div className="font-medium text-[var(--text-primary)] mb-1">Linked-list queue</div>
          <p className="text-[var(--text-secondary)] leading-relaxed">
            Traffic lanes grow unbounded during rush hour without fixed-array limits, while guaranteeing strict O(1) FIFO enqueue and dequeue.
          </p>
        </div>
        <div className="bg-[var(--bg-page)] border border-[var(--border-hairline)] rounded-xl p-4">
          <div className="font-medium text-[var(--text-primary)] mb-1">Circular queue</div>
          <p className="text-[var(--text-secondary)] leading-relaxed">
            Fixed-memory O(1) wrap-around via modulo arithmetic fits cyclic 4-phase signals and bounded 200-event / 60-tick rolling windows.
          </p>
        </div>
        <div className="bg-[var(--bg-page)] border border-[var(--border-hairline)] rounded-xl p-4">
          <div className="font-medium text-[var(--text-primary)] mb-1">Binary min-heap</div>
          <p className="text-[var(--text-secondary)] leading-relaxed">
            Provides O(1) peek at the highest-urgency emergency vehicle (Ambulance &lt; Fire &lt; Police, then ETA) with O(log n) updates.
          </p>
        </div>
      </div>

      <div className="overflow-x-auto border border-[var(--border-hairline)] rounded-xl bg-[var(--bg-page)]">
        <table className="w-full text-left border-collapse text-[13px]">
          <thead>
            <tr className="border-b border-[var(--border-hairline)] text-[var(--text-muted)]">
              <th className="py-2.5 px-4 font-medium">Structure</th>
              <th className="py-2.5 px-4 font-medium">Operation</th>
              <th className="py-2.5 px-4 font-medium">Time</th>
              <th className="py-2.5 px-4 font-medium">Space</th>
              <th className="py-2.5 px-4 font-medium">Role in SignalSense</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-hairline)]">
            {ROWS.map((r, i) => (
              <tr key={i} className="hover:bg-[var(--bg-raised)] transition-colors duration-100">
                <td className="py-2.5 px-4 text-[var(--text-primary)]">{r.ds}</td>
                <td className="py-2.5 px-4 font-mono text-[12px] text-[var(--accent)]">{r.op}</td>
                <td className="py-2.5 px-4 font-mono text-[12px] text-[var(--positive)]">{r.time}</td>
                <td className="py-2.5 px-4 font-mono text-[12px] text-[var(--text-muted)]">{r.space}</td>
                <td className="py-2.5 px-4 text-[var(--text-secondary)]">{r.role}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
