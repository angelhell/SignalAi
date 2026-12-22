import type { CuratedStory, VisualMotif } from '../types/briefing';

export interface VisualPalette {
  surface: string;
  surfaceAlt: string;
  border: string;
  ink: string;
  muted: string;
  accent: string;
}

export interface VisualRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function drawStoryVisualPanel(
  ctx: CanvasRenderingContext2D,
  rect: VisualRect,
  motif: VisualMotif,
  story: CuratedStory,
  segmentProgress: number,
  timeSec: number,
  isPlaying: boolean,
  palette: VisualPalette,
  customImage?: HTMLImageElement | null
) {
  ctx.save();

  // Panel container
  ctx.fillStyle = palette.surface;
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 12);
  ctx.fill();
  ctx.stroke();

  // Clip interior
  ctx.beginPath();
  ctx.roundRect(rect.x + 1, rect.y + 1, rect.w - 2, rect.h - 2, 11);
  ctx.clip();

  if (customImage && customImage.complete && customImage.naturalWidth > 0) {
    const imgRatio = customImage.naturalWidth / customImage.naturalHeight;
    const boxRatio = rect.w / rect.h;
    let drawW = rect.w;
    let drawH = rect.h;
    let drawX = rect.x;
    let drawY = rect.y;
    if (imgRatio > boxRatio) {
      drawW = rect.h * imgRatio;
      drawX = rect.x - (drawW - rect.w) / 2;
    } else {
      drawH = rect.w / imgRatio;
      drawY = rect.y - (drawH - rect.h) / 2;
    }
    ctx.drawImage(customImage, drawX, drawY, drawW, drawH);
    ctx.restore();
    return;
  }

  const pad = 22;
  const innerX = rect.x + pad;
  const innerY = rect.y + pad;
  const innerW = rect.w - pad * 2;
  const innerH = rect.h - pad * 2;

  // Header label inside visual panel
  ctx.font = '500 13px "IBM Plex Mono", monospace';
  ctx.fillStyle = palette.muted;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(`FIG 0${story.rank} · ${story.category.toUpperCase()}`, innerX, innerY + 12);

  const chartTop = innerY + 34;
  const chartH = innerH - 38;
  const ease = Math.min(1, 0.25 + segmentProgress * 0.9);

  if (motif === 'throughput-bars') {
    const rows = [
      { label: 'Previous Baseline', ratio: 0.42, highlight: false },
      { label: 'Current Release', ratio: 0.92 * ease, highlight: true },
      { label: 'Memory Overhead', ratio: 0.34, highlight: false },
    ];
    const rowStep = chartH / rows.length;
    rows.forEach((row, i) => {
      const ry = chartTop + i * rowStep;
      ctx.font = '500 14px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = row.highlight ? palette.ink : palette.muted;
      ctx.fillText(row.label, innerX, ry + 14);

      const barY = ry + 24;
      const barH = Math.min(18, Math.max(10, rowStep * 0.28));
      ctx.fillStyle = palette.surfaceAlt;
      ctx.beginPath();
      ctx.roundRect(innerX, barY, innerW, barH, 4);
      ctx.fill();

      ctx.fillStyle = row.highlight ? palette.accent : palette.border;
      ctx.beginPath();
      ctx.roundRect(innerX, barY, Math.max(10, innerW * row.ratio), barH, 4);
      ctx.fill();
    });
  } else if (motif === 'sandbox-graph') {
    const cy = chartTop + chartH * 0.5;
    const nodes = [
      { x: innerX + innerW * 0.16, y: cy, label: 'Client' },
      { x: innerX + innerW * 0.5, y: cy - chartH * 0.18, label: 'Policy' },
      { x: innerX + innerW * 0.84, y: cy, label: 'Tools' },
      { x: innerX + innerW * 0.5, y: cy + chartH * 0.24, label: 'Audit' },
    ];
    const edges: Array<[number, number, boolean]> = [
      [0, 1, true],
      [1, 2, true],
      [0, 3, false],
      [3, 2, false],
    ];
    edges.forEach(([a, b, active]) => {
      ctx.strokeStyle = active ? palette.accent : palette.border;
      ctx.lineWidth = active ? 2.5 : 1.5;
      ctx.beginPath();
      ctx.moveTo(nodes[a].x, nodes[a].y);
      ctx.lineTo(nodes[b].x, nodes[b].y);
      ctx.stroke();
    });
    nodes.forEach((n, idx) => {
      const active = idx <= Math.floor(segmentProgress * 3) + 1;
      ctx.fillStyle = active ? palette.accent : palette.surfaceAlt;
      ctx.strokeStyle = palette.surface;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(n.x, n.y, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.font = '500 12px "IBM Plex Mono", monospace';
      ctx.fillStyle = palette.ink;
      const lw = ctx.measureText(n.label).width;
      ctx.fillText(n.label, n.x - lw / 2, n.y + 34);
    });
  } else if (motif === 'audio-spectrum') {
    const bars = 20;
    const step = innerW / bars;
    const barW = Math.max(4, step * 0.52);
    const midY = chartTop + chartH * 0.54;
    for (let i = 0; i < bars; i += 1) {
      const env = Math.sin((i / (bars - 1)) * Math.PI);
      const wave = isPlaying
        ? Math.abs(Math.sin(timeSec * 5.2 + i * 0.45) * Math.cos(timeSec * 2.1 + i * 0.2))
        : 0.45 + 0.35 * Math.sin(i * 0.7);
      const h = Math.max(10, chartH * 0.72 * env * (0.3 + 0.7 * wave));
      ctx.fillStyle = i / bars <= segmentProgress ? palette.accent : palette.border;
      ctx.beginPath();
      ctx.roundRect(innerX + i * step, midY - h / 2, barW, h, 3);
      ctx.fill();
    }
  } else if (motif === 'horizon-curve') {
    const left = innerX + 12;
    const right = innerX + innerW - 12;
    const top = chartTop + 16;
    const bottom = chartTop + chartH - 22;

    // Hairline axes
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(left, top);
    ctx.lineTo(left, bottom);
    ctx.lineTo(right, bottom);
    ctx.stroke();

    // Curve points
    const pts = 14;
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    const visiblePts = Math.max(2, Math.round(pts * ease));
    for (let i = 0; i < visiblePts; i += 1) {
      const t = i / (pts - 1);
      const px = left + t * (right - left);
      const decay = 0.92 - 0.55 * Math.pow(t, 1.8);
      const py = bottom - decay * (bottom - top);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    ctx.font = '500 12px "IBM Plex Mono", monospace';
    ctx.fillStyle = palette.muted;
    ctx.fillText('Single-Turn 91%', left + 8, top + 12);
    ctx.fillText('12+ Steps', right - 70, bottom + 16);
  } else {
    // schema-grid
    const cols = 3;
    const rows = 3;
    const gap = 10;
    const cellW = (innerW - gap * (cols - 1)) / cols;
    const cellH = (chartH - gap * (rows - 1)) / rows;
    const activeCells = Math.max(2, Math.round(cols * rows * ease));
    let count = 0;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        count += 1;
        const cx = innerX + c * (cellW + gap);
        const cy = chartTop + r * (cellH + gap);
        const active = count <= activeCells;
        ctx.fillStyle = active ? palette.surfaceAlt : palette.surface;
        ctx.strokeStyle = active ? palette.accent : palette.border;
        ctx.lineWidth = active ? 1.8 : 1;
        ctx.beginPath();
        ctx.roundRect(cx, cy, cellW, cellH, 6);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = active ? palette.accent : palette.border;
        ctx.fillRect(cx + 10, cy + cellH * 0.45, cellW * 0.55, 4);
      }
    }
  }

  ctx.restore();
}
