import React, { useEffect, useRef } from 'react';

const LIGHT_COLORS = {
  green: '#4cc38a',
  yellow: '#eab308',
  red: '#e5484d',
};

function drawVehicle(ctx, cx, cy, scale, v, flashOn) {
  const vx = cx + v.x * scale;
  const vy = cy + v.y * scale;
  const isVertical = v.lane === 'N' || v.lane === 'S';
  const isEmerg = v.type === 'ambulance' || v.type === 'fire_truck' || v.type === 'police';

  const w = (isEmerg ? 10 : 8) * scale;
  const h = (isEmerg ? 16 : 13) * scale;
  const bw = isVertical ? w : h;
  const bh = isVertical ? h : w;

  ctx.save();
  ctx.translate(vx, vy);

  let bodyColor = '#64748b';
  if (v.type === 'ambulance') bodyColor = '#f4f4f5';
  else if (v.type === 'fire_truck') bodyColor = '#dc2626';
  else if (v.type === 'police') bodyColor = '#2563eb';
  else {
    const palette = ['#52525b', '#71717a', '#3f3f46', '#64748b'];
    bodyColor = palette[v.id % palette.length];
  }

  ctx.fillStyle = bodyColor;
  ctx.beginPath();
  ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 2.5 * scale);
  ctx.fill();

  if (isEmerg) {
    ctx.fillStyle = flashOn ? '#e5484d' : '#38bdf8';
    const barW = isVertical ? bw * 0.72 : 3 * scale;
    const barH = isVertical ? 3 * scale : bh * 0.72;
    ctx.fillRect(-barW / 2, -barH / 2, barW, barH);
  }

  ctx.restore();
}

function drawIntersection(ctx, inter, cx, cy, boxSize, isSelected, blocked, flashOn, isDark) {
  const half = boxSize / 2;
  const scale = half / 100;
  const roadHalf = 20 * scale;

  ctx.save();

  ctx.fillStyle = isDark ? '#141415' : '#e4e4e7';
  ctx.strokeStyle = isSelected ? (isDark ? '#38bdf8' : '#0284c7') : (isDark ? 'rgba(237,237,237,0.08)' : 'rgba(23,23,23,0.12)');
  ctx.lineWidth = isSelected ? 1.5 : 1;
  ctx.beginPath();
  ctx.roundRect(cx - half + 4, cy - half + 4, boxSize - 8, boxSize - 8, 12);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.roundRect(cx - half + 4, cy - half + 4, boxSize - 8, boxSize - 8, 12);
  ctx.clip();

  ctx.fillStyle = isDark ? '#1e1e21' : '#52525b';
  ctx.fillRect(cx - roadHalf, cy - half, roadHalf * 2, boxSize);
  ctx.fillRect(cx - half, cy - roadHalf, boxSize, roadHalf * 2);

  ctx.fillStyle = isDark ? '#252529' : '#3f3f46';
  ctx.fillRect(cx - roadHalf, cy - roadHalf, roadHalf * 2, roadHalf * 2);

  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 1;
  ctx.setLineDash([5 * scale, 5 * scale]);
  ctx.beginPath();
  ctx.moveTo(cx, cy - half);
  ctx.lineTo(cx, cy - roadHalf);
  ctx.moveTo(cx, cy + roadHalf);
  ctx.lineTo(cx, cy + half);
  ctx.moveTo(cx - half, cy);
  ctx.lineTo(cx - roadHalf, cy);
  ctx.moveTo(cx + roadHalf, cy);
  ctx.lineTo(cx + half, cy);
  ctx.stroke();
  ctx.setLineDash([]);

  const stop = 22 * scale;
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx - roadHalf, cy - stop);
  ctx.lineTo(cx, cy - stop);
  ctx.moveTo(cx, cy + stop);
  ctx.lineTo(cx + roadHalf, cy + stop);
  ctx.moveTo(cx - stop, cy);
  ctx.lineTo(cx - stop, cy + roadHalf);
  ctx.moveTo(cx + stop, cy - roadHalf);
  ctx.lineTo(cx + stop, cy);
  ctx.stroke();

  if (inter.preemptActive) {
    ctx.strokeStyle = 'rgba(76, 195, 138, 0.45)';
    ctx.lineWidth = 4 * scale;
    ctx.beginPath();
    if (inter.preemptLane === 'N' || inter.preemptLane === 'S') {
      const lx = inter.preemptLane === 'N' ? cx - 8 * scale : cx + 8 * scale;
      ctx.moveTo(lx, cy - half);
      ctx.lineTo(lx, cy + half);
    } else {
      const ly = inter.preemptLane === 'W' ? cy + 8 * scale : cy - 8 * scale;
      ctx.moveTo(cx - half, ly);
      ctx.lineTo(cx + half, ly);
    }
    ctx.stroke();
  }

  if (blocked && blocked.intersection === inter.id && blocked.lane >= 0) {
    ctx.fillStyle = 'rgba(229, 72, 77, 0.35)';
    const bx = blocked.lane === 1 ? cx + 32 * scale : blocked.lane === 3 ? cx - 32 * scale : cx;
    const by = blocked.lane === 0 ? cy - 32 * scale : blocked.lane === 2 ? cy + 32 * scale : cy;
    ctx.beginPath();
    ctx.arc(bx, by, 9 * scale, 0, Math.PI * 2);
    ctx.fill();
  }

  const lights = inter.lights || {};
  const lightPositions = [
    { dir: 'N', x: cx - roadHalf - 9 * scale, y: cy - stop - 4 * scale },
    { dir: 'S', x: cx + roadHalf + 9 * scale, y: cy + stop + 4 * scale },
    { dir: 'W', x: cx - stop - 4 * scale, y: cy + roadHalf + 9 * scale },
    { dir: 'E', x: cx + stop + 4 * scale, y: cy - roadHalf - 9 * scale },
  ];
  lightPositions.forEach((lp) => {
    const color = LIGHT_COLORS[lights[lp.dir] || 'red'];
    ctx.fillStyle = '#0f0f10';
    ctx.beginPath();
    ctx.arc(lp.x, lp.y, 6 * scale, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(lp.x, lp.y, 4 * scale, 0, Math.PI * 2);
    ctx.fill();
  });

  ['N', 'E', 'S', 'W'].forEach((dir) => {
    (inter.lanes?.[dir] || []).forEach((v) => drawVehicle(ctx, cx, cy, scale, v, flashOn));
  });
  (inter.emergencyPQ?.items || []).forEach((v) => drawVehicle(ctx, cx, cy, scale, v, flashOn));
  (inter.crossing || []).forEach((v) => drawVehicle(ctx, cx, cy, scale, v, flashOn));

  ctx.fillStyle = isDark ? 'rgba(15, 15, 16, 0.88)' : 'rgba(255, 255, 255, 0.9)';
  ctx.beginPath();
  ctx.roundRect(cx - half + 12, cy - half + 12, 108, 22, 6);
  ctx.fill();
  ctx.fillStyle = isSelected ? (isDark ? '#38bdf8' : '#0284c7') : (isDark ? '#ededed' : '#171717');
  ctx.font = '500 11px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`J${inter.id + 1} · ${inter.currentPhase}`, cx - half + 18, cy - half + 23);

  ctx.restore();
}

export default function TrafficCanvas({ state, selectedInter, onSelectInter, isDark = true }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !state) return;
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    if (canvas.width !== Math.floor(rect.width * dpr) || canvas.height !== Math.floor(rect.height * dpr)) {
      canvas.width = Math.floor(rect.width * dpr);
      canvas.height = Math.floor(rect.height * dpr);
    }

    ctx.save();
    ctx.scale(dpr, dpr);
    const W = rect.width;
    const H = rect.height;

    ctx.fillStyle = isDark ? '#19191b' : '#f4f4f5';
    ctx.fillRect(0, 0, W, H);

    const list = state.intersections || [];
    const n = list.length;
    const cols = n === 1 ? 1 : 2;
    const rows = n <= 2 ? 1 : 2;
    const boxSize = Math.min(W / cols, H / rows);
    const offsetX = (W - cols * boxSize) / 2;
    const offsetY = (H - rows * boxSize) / 2;
    const flashOn = Math.floor(state.tick / 2) % 2 === 0;

    list.forEach((inter, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const cx = offsetX + col * boxSize + boxSize / 2;
      const cy = offsetY + row * boxSize + boxSize / 2;
      drawIntersection(ctx, inter, cx, cy, boxSize, idx === selectedInter, state.blocked, flashOn, isDark);
    });

    ctx.restore();
  }, [state, selectedInter, isDark]);

  const handleClick = (e) => {
    if (!state || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const n = (state.intersections || []).length;
    const cols = n === 1 ? 1 : 2;
    const rows = n <= 2 ? 1 : 2;
    const boxSize = Math.min(rect.width / cols, rect.height / rows);
    const offsetX = (rect.width - cols * boxSize) / 2;
    const offsetY = (rect.height - rows * boxSize) / 2;

    const col = Math.floor((x - offsetX) / boxSize);
    const row = Math.floor((y - offsetY) / boxSize);
    const idx = row * cols + col;
    if (col >= 0 && col < cols && row >= 0 && row < rows && idx < n) {
      onSelectInter(idx);
    }
  };

  return (
    <div className="bg-[var(--bg-card)] border border-[var(--border-hairline)] rounded-2xl p-2">
      <div className="relative w-full h-[420px] lg:h-[480px] rounded-xl overflow-hidden bg-[var(--bg-page)]">
        <canvas
          ref={canvasRef}
          onClick={handleClick}
          className="w-full h-full cursor-pointer block"
        />
      </div>
      <div className="px-2 pt-2 pb-1 flex flex-wrap items-center justify-between gap-3 text-[12px] text-[var(--text-muted)]">
        <div className="flex flex-wrap items-center gap-4">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#64748b] inline-block" /> Regular
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#f4f4f5] border border-[#dc2626] inline-block" /> Ambulance (P0)
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#dc2626] inline-block" /> Fire truck (P1)
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#2563eb] inline-block" /> Police (P2)
          </span>
        </div>
        <span>Click a junction to inspect its queues</span>
      </div>
    </div>
  );
}
