import type { ServiceVisual } from '../content/services';

/* ════════════════════════════════════════════════════════════════════
   Six live drawings, one per capability. Plain 2D canvas: crisp at any
   density, a few kilobytes each, and paused whenever they are off screen.
   ════════════════════════════════════════════════════════════════════ */

export interface Frame {
  ctx: CanvasRenderingContext2D;
  /** CSS pixels. */
  w: number;
  h: number;
  /** Seconds since start. */
  t: number;
  dt: number;
  /** Pointer in CSS pixels, valid when `pointer` is true. */
  px: number;
  py: number;
  pointer: boolean;
}

export interface Visual {
  draw(f: Frame): void;
}

const C = {
  hair: 'rgba(231,233,236,0.08)',
  line: 'rgba(231,233,236,0.16)',
  strong: 'rgba(231,233,236,0.42)',
  platinum: '#e7e9ec',
  silver: '#b6bcc4',
  titanium: '#8a919b',
  graphite: '#121418',
  blue: '#3b7bff',
  blueHi: '#8fb3ff',
};
const MONO = '500 9px "Martian Mono Variable", "Martian Mono", ui-monospace, monospace';

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ease = (v: number) => (v < 0.5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2);
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const smooth = (v: number) => v * v * (3 - 2 * v);

function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function label(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, color = C.titanium, align: CanvasTextAlign = 'left') {
  ctx.font = MONO;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text.toUpperCase(), x, y);
}

function crop(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, size = 8, gap = 4) {
  ctx.beginPath();
  const corners: [number, number, number, number][] = [
    [x, y, -1, -1],
    [x + w, y, 1, -1],
    [x, y + h, -1, 1],
    [x + w, y + h, 1, 1],
  ];
  for (const [cx, cy, sx, sy] of corners) {
    ctx.moveTo(cx + sx * gap, cy);
    ctx.lineTo(cx + sx * (gap + size), cy);
    ctx.moveTo(cx, cy + sy * gap);
    ctx.lineTo(cx, cy + sy * (gap + size));
  }
  ctx.stroke();
}

/* ── 01 Websites: one page, three breakpoints ─────────────────────── */

type Kind = 'nav' | 'head' | 'img' | 'text' | 'btn' | 'card';
type Block = [c: number, s: number, r: number, h: number];
const KINDS: Kind[] = ['nav', 'head', 'img', 'text', 'btn', 'card', 'card', 'card'];
const LAYOUTS: { cols: number; width: number; name: string; blocks: Block[] }[] = [
  {
    cols: 12,
    width: 1,
    name: '1440 — 12 col',
    blocks: [
      [0, 12, 0, 1],
      [0, 7, 1, 3],
      [7, 5, 1, 4],
      [0, 6, 4, 2],
      [0, 2, 6, 1],
      [0, 4, 7, 2],
      [4, 4, 7, 2],
      [8, 4, 7, 2],
    ],
  },
  {
    cols: 8,
    width: 0.62,
    name: '768 — 8 col',
    blocks: [
      [0, 8, 0, 1],
      [0, 8, 1, 2],
      [0, 8, 3, 3],
      [0, 5, 6, 1],
      [5, 3, 6, 1],
      [0, 4, 7, 2],
      [4, 4, 7, 2],
      [0, 8, 9, 0],
    ],
  },
  {
    cols: 4,
    width: 0.34,
    name: '390 — 4 col',
    blocks: [
      [0, 4, 0, 1],
      [0, 4, 1, 2],
      [0, 4, 3, 2],
      [0, 4, 5, 2],
      [0, 4, 7, 1],
      [0, 4, 8, 1],
      [0, 4, 9, 0],
      [0, 4, 9, 0],
    ],
  },
];

function gridVisual(): Visual {
  const HOLD = 3.2;
  const MORPH = 1.4;
  return {
    draw({ ctx, w, h, t, px, py, pointer }) {
      const cycle = HOLD + MORPH;
      const step = Math.floor(t / cycle);
      const local = t - step * cycle;
      const a = LAYOUTS[step % 3];
      const b = LAYOUTS[(step + 1) % 3];
      const k = ease(clamp01((local - HOLD) / MORPH));

      const rows = 9;
      const fullW = w * 0.86;
      const frameW = fullW * lerp(a.width, b.width, k);
      const frameH = h * 0.74;
      const fx = (w - frameW) / 2;
      const fy = h * 0.15;
      const gutter = Math.max(4, w * 0.008);

      const rectOf = (L: (typeof LAYOUTS)[number], blk: Block) => {
        const fw = fullW * L.width;
        const x0 = (w - fw) / 2;
        const colW = (fw - gutter * (L.cols - 1)) / L.cols;
        const rowH = (frameH - gutter * (rows - 1)) / rows;
        const [c, s, r, hh] = blk;
        return {
          x: x0 + c * (colW + gutter),
          y: fy + r * (rowH + gutter),
          w: s * colW + (s - 1) * gutter,
          h: Math.max(0, hh * rowH + (hh - 1) * gutter),
        };
      };

      // Column guides of both layouts, cross-faded.
      const guides = (L: (typeof LAYOUTS)[number], alpha: number) => {
        if (alpha <= 0.01) return;
        const fw = fullW * L.width;
        const x0 = (w - fw) / 2;
        const colW = (fw - gutter * (L.cols - 1)) / L.cols;
        ctx.fillStyle = `rgba(59,123,255,${0.06 * alpha})`;
        for (let i = 0; i < L.cols; i++) ctx.fillRect(x0 + i * (colW + gutter), fy, colW, frameH);
      };
      guides(a, 1 - k);
      guides(b, k);

      // Device frame.
      ctx.strokeStyle = C.line;
      ctx.lineWidth = 1;
      ctx.strokeRect(fx - 10.5, fy - 22.5, frameW + 21, frameH + 33);
      ctx.fillStyle = C.line;
      for (let i = 0; i < 3; i++) ctx.fillRect(fx - 4 + i * 8, fy - 15, 4, 4);
      label(ctx, a.name, fx - 10, fy - 32, `rgba(138,145,155,${1 - k})`);
      label(ctx, b.name, fx - 10, fy - 32, `rgba(138,145,155,${k})`);

      // Blocks morph from one layout to the next.
      KINDS.forEach((kind, i) => {
        const ra = rectOf(a, a.blocks[i]);
        const rb = rectOf(b, b.blocks[i]);
        const x = lerp(ra.x, rb.x, k);
        const y = lerp(ra.y, rb.y, k);
        const bw = lerp(ra.w, rb.w, k);
        const bh = lerp(ra.h, rb.h, k);
        if (bh < 1 || bw < 1) return;
        ctx.save();
        ctx.beginPath();
        ctx.rect(x, y, bw, bh);
        ctx.clip();
        drawBlock(ctx, kind, x, y, bw, bh, t + i);
        ctx.restore();
        ctx.strokeStyle = kind === 'btn' ? 'rgba(143,179,255,0.7)' : C.line;
        ctx.strokeRect(x + 0.5, y + 0.5, bw - 1, bh - 1);
      });

      // Pointer: the module under the cursor.
      if (pointer && px > fx && px < fx + frameW && py > fy && py < fy + frameH) {
        const L = k < 0.5 ? a : b;
        const colW = (frameW - gutter * (L.cols - 1)) / L.cols;
        const rowH = (frameH - gutter * (rows - 1)) / rows;
        const ci = Math.min(L.cols - 1, Math.floor((px - fx) / (colW + gutter)));
        const ri = Math.min(rows - 1, Math.floor((py - fy) / (rowH + gutter)));
        const cx = fx + ci * (colW + gutter);
        const cy = fy + ri * (rowH + gutter);
        ctx.strokeStyle = C.blueHi;
        ctx.strokeRect(cx + 0.5, cy + 0.5, colW - 1, rowH - 1);
        ctx.fillStyle = 'rgba(59,123,255,0.12)';
        ctx.fillRect(cx, cy, colW, rowH);
        label(ctx, `C${String(ci + 1).padStart(2, '0')} · R${String(ri + 1).padStart(2, '0')}`, fx + frameW + 10, fy + frameH + 24, C.blueHi, 'right');
      }
    },
  };
}

function drawBlock(ctx: CanvasRenderingContext2D, kind: Kind, x: number, y: number, w: number, h: number, seed: number) {
  const pad = Math.min(10, w * 0.08, h * 0.2);
  switch (kind) {
    case 'nav': {
      ctx.fillStyle = C.strong;
      ctx.fillRect(x + pad, y + h / 2 - 2, Math.min(42, w * 0.25), 4);
      const n = w > 160 ? 4 : 1;
      for (let i = 0; i < n; i++) ctx.fillRect(x + w - pad - 10 - i * 22, y + h / 2 - 1, 12, 2);
      break;
    }
    case 'head': {
      ctx.fillStyle = 'rgba(231,233,236,0.82)';
      const lineH = Math.max(5, Math.min(14, h * 0.17));
      const widths = [0.92, 0.74, 0.5];
      widths.forEach((ww, i) => {
        const yy = y + pad + i * (lineH * 1.7);
        if (yy + lineH < y + h) ctx.fillRect(x + pad, yy, (w - pad * 2) * ww, lineH);
      });
      break;
    }
    case 'img': {
      const g = ctx.createLinearGradient(x, y, x + w, y + h);
      g.addColorStop(0, '#0d1424');
      g.addColorStop(1, '#1a2f66');
      ctx.fillStyle = g;
      ctx.fillRect(x, y, w, h);
      const sweep = (Math.sin(seed * 0.7) * 0.5 + 0.5) * w;
      const s = ctx.createLinearGradient(x + sweep - 60, y, x + sweep + 60, y + h);
      s.addColorStop(0, 'rgba(143,179,255,0)');
      s.addColorStop(0.5, 'rgba(143,179,255,0.22)');
      s.addColorStop(1, 'rgba(143,179,255,0)');
      ctx.fillStyle = s;
      ctx.fillRect(x, y, w, h);
      ctx.beginPath();
      ctx.arc(x + w * 0.72, y + h * 0.36, Math.min(w, h) * 0.12, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(231,233,236,0.5)';
      ctx.fill();
      break;
    }
    case 'text': {
      ctx.fillStyle = 'rgba(182,188,196,0.38)';
      for (let i = 0; i < 6; i++) {
        const yy = y + pad + i * 8;
        if (yy + 3 > y + h - pad) break;
        ctx.fillRect(x + pad, yy, (w - pad * 2) * (i === 5 ? 0.6 : 0.9 + 0.1 * Math.sin(i * 3.1)), 3);
      }
      break;
    }
    case 'btn': {
      ctx.fillStyle = 'rgba(59,123,255,0.85)';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.fillRect(x + pad, y + h / 2 - 1.5, Math.min(48, w * 0.5), 3);
      break;
    }
    case 'card': {
      ctx.fillStyle = 'rgba(231,233,236,0.04)';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = 'rgba(59,123,255,0.18)';
      ctx.fillRect(x + pad, y + pad, w - pad * 2, h * 0.42);
      ctx.fillStyle = 'rgba(182,188,196,0.42)';
      ctx.fillRect(x + pad, y + pad + h * 0.42 + 8, (w - pad * 2) * 0.7, 3);
      ctx.fillRect(x + pad, y + pad + h * 0.42 + 16, (w - pad * 2) * 0.45, 3);
      break;
    }
  }
}

/* ── 02 Commerce: catalogue to confirmation ───────────────────────── */

const STATIONS = ['Catalogue', 'Product', 'Cart', 'Checkout', 'Confirmed'];

function commerceVisual(): Visual {
  const trail: { x: number; y: number }[] = [];
  const RUN = 5.2;
  const REST = 1.4;
  return {
    draw({ ctx, w, h, t, px, py, pointer }) {
      const n = STATIONS.length;
      const bw = Math.min(w * 0.14, 130);
      const bh = bw * 1.18;
      const pts = STATIONS.map((_, i) => ({
        x: w * 0.1 + (i / (n - 1)) * w * 0.8,
        y: h * 0.5 + (i % 2 === 0 ? -1 : 1) * h * 0.12,
      }));

      // Track: a smooth path through every station.
      const path = new Path2D();
      path.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < n; i++) {
        const p0 = pts[i - 1];
        const p1 = pts[i];
        const mx = (p0.x + p1.x) / 2;
        path.bezierCurveTo(mx, p0.y, mx, p1.y, p1.x, p1.y);
      }
      ctx.setLineDash([2, 5]);
      ctx.strokeStyle = C.line;
      ctx.lineWidth = 1;
      ctx.stroke(path);
      ctx.setLineDash([]);

      // Packet position along the path.
      const cycle = RUN + REST;
      const local = (t % cycle) / RUN;
      const progress = clamp01(local);
      const seg = Math.min(n - 2, Math.floor(progress * (n - 1)));
      const sk = ease(progress * (n - 1) - seg);
      const p0 = pts[seg];
      const p1 = pts[seg + 1];
      const mx = (p0.x + p1.x) / 2;
      const bez = (a: number, b: number, c: number, d: number, k: number) =>
        (1 - k) ** 3 * a + 3 * (1 - k) ** 2 * k * b + 3 * (1 - k) * k * k * c + k ** 3 * d;
      const pos = { x: bez(p0.x, mx, mx, p1.x, sk), y: bez(p0.y, p0.y, p1.y, p1.y, sk) };
      const reached = progress * (n - 1);

      trail.push(pos);
      if (trail.length > 26) trail.shift();
      trail.forEach((p, i) => {
        const a = i / trail.length;
        ctx.fillStyle = `rgba(59,123,255,${a * 0.5})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 1 + a * 2.2, 0, Math.PI * 2);
        ctx.fill();
      });

      pts.forEach((p, i) => {
        const x = p.x - bw / 2;
        const y = p.y - bh / 2;
        const hot = Math.max(0, 1 - Math.abs(reached - i) * 1.6);
        const done = reached >= i - 0.02;
        const hover = pointer && Math.abs(px - p.x) < bw / 2 + 6 && Math.abs(py - p.y) < bh / 2 + 6;

        ctx.fillStyle = `rgba(18,20,24,0.92)`;
        ctx.fillRect(x, y, bw, bh);
        ctx.strokeStyle = hover || hot > 0.3 ? `rgba(143,179,255,${0.5 + hot * 0.5})` : done ? C.strong : C.line;
        ctx.strokeRect(x + 0.5, y + 0.5, bw - 1, bh - 1);
        if (hot > 0) {
          ctx.shadowColor = 'rgba(59,123,255,0.7)';
          ctx.shadowBlur = 24 * hot;
          ctx.strokeRect(x + 0.5, y + 0.5, bw - 1, bh - 1);
          ctx.shadowBlur = 0;
        }
        station(ctx, i, x, y, bw, bh, done, clamp01(reached - i + 1), t);
        label(ctx, `${String(i + 1).padStart(2, '0')} ${STATIONS[i]}`, p.x, y + bh + 18, hover || hot > 0.3 ? C.platinum : C.titanium, 'center');
      });

      // Packet.
      if (local <= 1) {
        ctx.shadowColor = 'rgba(59,123,255,0.9)';
        ctx.shadowBlur = 18;
        ctx.fillStyle = C.blueHi;
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      }
    },
  };
}

function station(ctx: CanvasRenderingContext2D, i: number, x: number, y: number, w: number, h: number, done: boolean, k: number, t: number) {
  const pad = w * 0.14;
  const iw = w - pad * 2;
  ctx.lineWidth = 1;
  switch (i) {
    case 0: {
      const cell = (iw - 8) / 3;
      for (let r = 0; r < 3; r++)
        for (let c = 0; c < 3; c++) {
          const pick = r === 1 && c === 2;
          ctx.fillStyle = pick && done ? 'rgba(59,123,255,0.8)' : 'rgba(231,233,236,0.12)';
          ctx.fillRect(x + pad + c * (cell + 4), y + pad + r * (cell + 4), cell, cell);
        }
      break;
    }
    case 1: {
      ctx.fillStyle = done ? 'rgba(59,123,255,0.35)' : 'rgba(231,233,236,0.1)';
      ctx.fillRect(x + pad, y + pad, iw, h * 0.42);
      ctx.fillStyle = 'rgba(231,233,236,0.55)';
      ctx.fillRect(x + pad, y + pad + h * 0.42 + 10, iw * 0.72, 3);
      ctx.fillStyle = 'rgba(182,188,196,0.35)';
      ctx.fillRect(x + pad, y + pad + h * 0.42 + 18, iw * 0.4, 3);
      ctx.fillStyle = done ? C.blueHi : 'rgba(231,233,236,0.25)';
      ctx.fillRect(x + pad, y + h - pad - 10, iw, 10);
      break;
    }
    case 2: {
      const cx = x + w / 2;
      const cy = y + h * 0.52;
      const s = iw * 0.5;
      ctx.strokeStyle = done ? C.platinum : C.strong;
      ctx.strokeRect(cx - s / 2, cy - s / 2.4, s, s * 0.84);
      ctx.beginPath();
      ctx.arc(cx, cy - s / 2.4, s * 0.24, Math.PI, 0);
      ctx.stroke();
      ctx.fillStyle = done ? C.blue : 'rgba(231,233,236,0.2)';
      ctx.beginPath();
      ctx.arc(cx + s / 2, cy - s / 2.4, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = MONO;
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.fillText(done ? '1' : '0', cx + s / 2, cy - s / 2.4 + 3.2);
      break;
    }
    case 3: {
      for (let r = 0; r < 3; r++) {
        const yy = y + pad + r * (h * 0.2);
        ctx.strokeStyle = C.line;
        ctx.strokeRect(x + pad + 0.5, yy + 0.5, iw - 1, h * 0.13);
        const fill = clamp01(k * 3 - r);
        ctx.fillStyle = 'rgba(231,233,236,0.5)';
        ctx.fillRect(x + pad + 5, yy + h * 0.065 - 1.5, (iw - 10) * 0.6 * (done ? fill : 0), 3);
      }
      ctx.fillStyle = done && k > 0.9 ? C.blue : 'rgba(231,233,236,0.18)';
      ctx.fillRect(x + pad, y + h - pad - 10, iw, 10);
      break;
    }
    case 4: {
      const cx = x + w / 2;
      const cy = y + h * 0.48;
      const r = iw * 0.32;
      ctx.strokeStyle = done ? C.blueHi : C.line;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (done ? clamp01(k * 1.2) : 0.0001));
      ctx.stroke();
      if (done && k > 0.6) {
        const c = clamp01((k - 0.6) / 0.4);
        ctx.beginPath();
        ctx.moveTo(cx - r * 0.42, cy + r * 0.02);
        const midX = cx - r * 0.1;
        const midY = cy + r * 0.32;
        if (c < 0.5) ctx.lineTo(lerp(cx - r * 0.42, midX, c * 2), lerp(cy + r * 0.02, midY, c * 2));
        else {
          ctx.lineTo(midX, midY);
          ctx.lineTo(lerp(midX, cx + r * 0.45, (c - 0.5) * 2), lerp(midY, cy - r * 0.34, (c - 0.5) * 2));
        }
        ctx.strokeStyle = C.platinum;
        ctx.stroke();
      }
      ctx.lineWidth = 1;
      void t;
      break;
    }
  }
}

/* ── 03 AI: signals through a network ─────────────────────────────── */

function neuralVisual(): Visual {
  const random = rng(7);
  const shape = [4, 7, 7, 5, 2];
  const inputs = ['Docs', 'Inbox', 'CRM', 'Calendar'];
  const outputs = ['Answer', 'Action'];
  const weights = shape.slice(0, -1).map((n, l) => Array.from({ length: n }, () => Array.from({ length: shape[l + 1] }, () => random())));
  const act = shape.map((n) => new Float32Array(n));
  type Pulse = { l: number; from: number; to: number; k: number; speed: number };
  let pulses: Pulse[] = [];
  let spawnClock = 0;
  let lastPointerNode = -1;

  const fire = (l: number, node: number) => {
    act[l][node] = 1;
    if (l >= shape.length - 1) return;
    weights[l][node].forEach((wgt, to) => {
      if (pulses.length < 90 && random() < wgt * 0.85) pulses.push({ l, from: node, to, k: 0, speed: 0.9 + random() * 0.8 });
    });
  };

  return {
    draw({ ctx, w, h, dt, px, py, pointer }) {
      const nodeAt = (l: number, i: number) => {
        const n = shape[l];
        const x = w * 0.14 + (l / (shape.length - 1)) * w * 0.72;
        const span = h * (0.14 + n * 0.08);
        const y = h / 2 + (n === 1 ? 0 : (i / (n - 1) - 0.5) * Math.min(span, h * 0.72));
        return { x, y };
      };

      // Inputs arrive on their own — or wherever the pointer is.
      spawnClock -= dt;
      if (pointer) {
        let best = -1;
        let bestD = Infinity;
        for (let i = 0; i < shape[0]; i++) {
          const p = nodeAt(0, i);
          const d = Math.hypot(px - p.x, py - p.y);
          if (d < bestD) {
            bestD = d;
            best = i;
          }
        }
        if (best !== lastPointerNode || spawnClock <= -0.2) {
          fire(0, best);
          spawnClock = 0.35;
        }
        lastPointerNode = best;
      } else if (spawnClock <= 0) {
        fire(0, Math.floor(random() * shape[0]));
        spawnClock = 0.75 + random() * 0.5;
        lastPointerNode = -1;
      }

      // Edges.
      for (let l = 0; l < shape.length - 1; l++)
        for (let i = 0; i < shape[l]; i++)
          for (let j = 0; j < shape[l + 1]; j++) {
            const a = nodeAt(l, i);
            const b = nodeAt(l + 1, j);
            ctx.strokeStyle = `rgba(231,233,236,${0.025 + weights[l][i][j] * 0.09})`;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }

      // Pulses travel, and fire the node they reach.
      const next: Pulse[] = [];
      for (const p of pulses) {
        p.k += dt * p.speed;
        const a = nodeAt(p.l, p.from);
        const b = nodeAt(p.l + 1, p.to);
        if (p.k >= 1) {
          fire(p.l + 1, p.to);
          continue;
        }
        const x = lerp(a.x, b.x, p.k);
        const y = lerp(a.y, b.y, p.k);
        const tail = Math.max(0, p.k - 0.12);
        const g = ctx.createLinearGradient(lerp(a.x, b.x, tail), lerp(a.y, b.y, tail), x, y);
        g.addColorStop(0, 'rgba(59,123,255,0)');
        g.addColorStop(1, 'rgba(143,179,255,0.9)');
        ctx.strokeStyle = g;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(lerp(a.x, b.x, tail), lerp(a.y, b.y, tail));
        ctx.lineTo(x, y);
        ctx.stroke();
        ctx.lineWidth = 1;
        next.push(p);
      }
      pulses = next;

      // Nodes.
      for (let l = 0; l < shape.length; l++)
        for (let i = 0; i < shape[l]; i++) {
          const { x, y } = nodeAt(l, i);
          const a = act[l][i];
          act[l][i] = Math.max(0, a - dt * 1.4);
          const r = l === 0 || l === shape.length - 1 ? 5 : 3.5;
          if (a > 0.02) {
            ctx.shadowColor = 'rgba(59,123,255,0.9)';
            ctx.shadowBlur = 16 * a;
          }
          ctx.fillStyle = a > 0.02 ? `rgba(143,179,255,${0.35 + a * 0.65})` : C.graphite;
          ctx.strokeStyle = a > 0.02 ? C.blueHi : C.strong;
          ctx.beginPath();
          ctx.arc(x, y, r + a * 2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.shadowBlur = 0;
          if (l === 0) label(ctx, inputs[i], x - 14, y + 3, a > 0.1 ? C.platinum : C.titanium, 'right');
          if (l === shape.length - 1) label(ctx, outputs[i], x + 14, y + 3, a > 0.1 ? C.platinum : C.titanium, 'left');
        }
    },
  };
}

/* ── 04 Strategy: scattered vectors find a direction ──────────────── */

function vectorVisual(): Visual {
  let focusX = -1;
  let focusY = -1;
  let coherence = 0;
  return {
    draw({ ctx, w, h, t, dt, px, py, pointer }) {
      const homeX = w * 0.78;
      const homeY = h * 0.42 + Math.sin(t * 0.25) * h * 0.08;
      if (focusX < 0) {
        focusX = homeX;
        focusY = homeY;
      }
      const k = 1 - Math.exp(-dt * (pointer ? 6 : 1.5));
      focusX = lerp(focusX, pointer ? px : homeX, k);
      focusY = lerp(focusY, pointer ? py : homeY, k);

      // Scatter → align → hold → scatter, on a slow cycle (aligned while pointing).
      const phase = (t % 11) / 11;
      const cycle = smooth(clamp01((phase - 0.08) / 0.35)) * (1 - smooth(clamp01((phase - 0.82) / 0.18)));
      coherence = lerp(coherence, pointer ? 1 : cycle, 1 - Math.exp(-dt * 3));

      const step = Math.max(26, Math.min(w, h) / 13);
      const cols = Math.floor(w / step);
      const rows = Math.floor(h / step);
      const ox = (w - (cols - 1) * step) / 2;
      const oy = (h - (rows - 1) * step) / 2;
      const len = step * 0.42;
      const maxD = Math.hypot(w, h);

      for (let i = 0; i < cols; i++)
        for (let j = 0; j < rows; j++) {
          const x = ox + i * step;
          const y = oy + j * step;
          const noise = Math.sin(x * 0.021 + t * 0.35) * 1.7 + Math.cos(y * 0.027 - t * 0.28) * 1.5 + Math.sin((x + y) * 0.011 + t * 0.2);
          const target = Math.atan2(focusY - y, focusX - x);
          const d = Math.hypot(focusX - x, focusY - y) / maxD;
          const kk = coherence * (1 - d * 0.35);
          const vx = lerp(Math.cos(noise), Math.cos(target), kk);
          const vy = lerp(Math.sin(noise), Math.sin(target), kk);
          const ang = Math.atan2(vy, vx);
          const a = 0.18 + kk * 0.62;
          const blue = kk > 0.6 && d < 0.35;
          ctx.strokeStyle = blue ? `rgba(143,179,255,${a})` : `rgba(231,233,236,${a * 0.8})`;
          ctx.beginPath();
          ctx.moveTo(x - (Math.cos(ang) * len) / 2, y - (Math.sin(ang) * len) / 2);
          ctx.lineTo(x + (Math.cos(ang) * len) / 2, y + (Math.sin(ang) * len) / 2);
          ctx.stroke();
          ctx.fillStyle = `rgba(231,233,236,${a})`;
          ctx.fillRect(x + (Math.cos(ang) * len) / 2 - 1, y + (Math.sin(ang) * len) / 2 - 1, 2, 2);
        }

      // The objective.
      ctx.strokeStyle = C.blueHi;
      ctx.beginPath();
      ctx.arc(focusX, focusY, 10 + coherence * 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(focusX - 22, focusY);
      ctx.lineTo(focusX - 6, focusY);
      ctx.moveTo(focusX + 6, focusY);
      ctx.lineTo(focusX + 22, focusY);
      ctx.moveTo(focusX, focusY - 22);
      ctx.lineTo(focusX, focusY - 6);
      ctx.moveTo(focusX, focusY + 6);
      ctx.lineTo(focusX, focusY + 22);
      ctx.stroke();
      label(ctx, `Direction ${Math.round(coherence * 100)
        .toString()
        .padStart(3, '0')}`, focusX + 28, focusY - 12, C.blueHi);
    },
  };
}

/* ── 05 Creative direction: the light table ───────────────────────── */

type Comp = { a: number[]; b: number[]; type: number[]; sw: number[] };
const COMPS: Comp[] = [
  { a: [0.08, 0.14, 0.46, 0.7], b: [0.6, 0.5, 0.3, 0.34], type: [0.6, 0.16, 0.2], sw: [0.6, 0.88] },
  { a: [0.36, 0.1, 0.56, 0.5], b: [0.08, 0.56, 0.24, 0.32], type: [0.08, 0.14, 0.24], sw: [0.36, 0.7] },
  { a: [0.2, 0.22, 0.6, 0.42], b: [0.66, 0.1, 0.24, 0.3], type: [0.08, 0.72, 0.16], sw: [0.36, 0.8] },
];

function compositionVisual(): Visual {
  const HOLD = 2.8;
  const MORPH = 1.5;
  return {
    draw({ ctx, w, h, t, px, py, pointer }) {
      const cycle = HOLD + MORPH;
      const step = Math.floor(t / cycle);
      const k = ease(clamp01((t - step * cycle - HOLD) / MORPH));
      const A = COMPS[step % COMPS.length];
      const B = COMPS[(step + 1) % COMPS.length];
      const mix = (p: number[], q: number[]) => p.map((v, i) => lerp(v, q[i], k));

      // Thirds.
      ctx.strokeStyle = C.hair;
      ctx.beginPath();
      for (let i = 1; i < 3; i++) {
        ctx.moveTo((w * i) / 3, 0);
        ctx.lineTo((w * i) / 3, h);
        ctx.moveTo(0, (h * i) / 3);
        ctx.lineTo(w, (h * i) / 3);
      }
      ctx.stroke();

      const [ax, ay, aw, ah] = mix(A.a, B.a);
      const rx = ax * w;
      const ry = ay * h;
      const rw = aw * w;
      const rh = ah * h;
      const ga = ctx.createLinearGradient(rx, ry, rx + rw, ry + rh);
      ga.addColorStop(0, '#0b1020');
      ga.addColorStop(0.55, '#1b3a8a');
      ga.addColorStop(1, '#8fb3ff');
      ctx.fillStyle = ga;
      ctx.fillRect(rx, ry, rw, rh);

      // Golden section inside the hero crop.
      ctx.save();
      ctx.beginPath();
      ctx.rect(rx, ry, rw, rh);
      ctx.clip();
      ctx.strokeStyle = 'rgba(231,233,236,0.35)';
      let gx = rx;
      let gy = ry;
      let gw = rw;
      let gh = rh;
      const phi = 0.618;
      for (let i = 0; i < 7; i++) {
        const dir = i % 4;
        ctx.beginPath();
        if (dir === 0) {
          const s = gw * phi;
          ctx.moveTo(gx + s, gy);
          ctx.lineTo(gx + s, gy + gh);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(gx + s, gy + gh, Math.min(s, gh), Math.PI, Math.PI * 1.5);
          gx += s;
          gw -= s;
        } else if (dir === 1) {
          const s = gh * phi;
          ctx.moveTo(gx, gy + s);
          ctx.lineTo(gx + gw, gy + s);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(gx, gy + s, Math.min(gw, s), Math.PI * 1.5, Math.PI * 2);
          gy += s;
          gh -= s;
        } else if (dir === 2) {
          const s = gw * phi;
          ctx.moveTo(gx + gw - s, gy);
          ctx.lineTo(gx + gw - s, gy + gh);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(gx + gw - s, gy, Math.min(s, gh), 0, Math.PI * 0.5);
          gw -= s;
        } else {
          const s = gh * phi;
          ctx.moveTo(gx, gy + gh - s);
          ctx.lineTo(gx + gw, gy + gh - s);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(gx + gw, gy + gh - s, Math.min(gw, s), Math.PI * 0.5, Math.PI);
          gh -= s;
        }
        ctx.stroke();
      }
      ctx.restore();
      ctx.strokeStyle = C.strong;
      crop(ctx, rx, ry, rw, rh);
      label(ctx, `${(rw / rh).toFixed(2)} : 1`, rx, ry + rh + 22);

      const [bx, by, bw2, bh2] = mix(A.b, B.b);
      const sx = bx * w;
      const sy = by * h;
      const sw = bw2 * w;
      const sh = bh2 * h;
      const gb = ctx.createLinearGradient(sx, sy, sx, sy + sh);
      gb.addColorStop(0, '#e7e9ec');
      gb.addColorStop(1, '#5d646e');
      ctx.fillStyle = gb;
      ctx.fillRect(sx, sy, sw, sh);
      ctx.strokeStyle = C.strong;
      crop(ctx, sx, sy, sw, sh, 6, 3);

      // Typographic specimen.
      const [tx, ty, ts] = mix(A.type, B.type);
      const size = ts * h;
      ctx.font = `760 ${size}px "Mona Sans Variable", "Mona Sans", sans-serif`;
      ctx.fillStyle = C.platinum;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText('Aa', tx * w, ty * h);
      ctx.textBaseline = 'alphabetic';
      label(ctx, 'Display / 760', tx * w, ty * h + size * 1.05 + 12);

      // Palette.
      const [swx, swy] = mix(A.sw, B.sw);
      const chips = ['#e7e9ec', '#8a919b', '#23272d', '#3b7bff'];
      const cs = Math.min(w, h) * 0.06;
      chips.forEach((c, i) => {
        ctx.fillStyle = c;
        ctx.fillRect(swx * w + i * (cs + 6), swy * h, cs, cs);
      });
      ctx.strokeStyle = C.line;
      ctx.strokeRect(swx * w + 2 * (cs + 6) + 0.5, swy * h + 0.5, cs - 1, cs - 1);

      // Loupe.
      if (pointer) {
        ctx.strokeStyle = C.blueHi;
        ctx.beginPath();
        ctx.arc(px, py, 26, 0, Math.PI * 2);
        ctx.stroke();
        label(ctx, `${Math.round(px)} × ${Math.round(py)}`, px + 34, py + 4, C.blueHi);
      }
    },
  };
}

/* ── 06 Interactive: a surface in perspective ─────────────────────── */

function terrainVisual(): Visual {
  const NX = 46;
  const NZ = 30;
  const ripples: { x: number; z: number; t0: number }[] = [];
  let lastSpawn = 0;
  return {
    draw({ ctx, w, h, t, px, py, pointer }) {
      const f = w * 0.62;
      const horizon = h * 0.3;
      const cameraY = 0.62;
      const project = (x: number, y: number, z: number) => {
        const depth = 1.1 + z * 3.4;
        return { sx: w / 2 + (x * 1.9 * f) / depth, sy: horizon + ((cameraY - y) * f) / depth, depth };
      };

      // Pointer → a point on the surface (inverse of the projection at y≈0).
      if (pointer && py > horizon + 4) {
        const depth = (cameraY * f) / (py - horizon);
        const z = (depth - 1.1) / 3.4;
        const x = ((px - w / 2) * depth) / (1.9 * f);
        if (z >= 0 && z <= 1 && t - lastSpawn > 0.12) {
          ripples.push({ x, z, t0: t });
          lastSpawn = t;
          if (ripples.length > 14) ripples.shift();
        }
      } else if (!pointer && t - lastSpawn > 2.4) {
        ripples.push({ x: Math.sin(t * 1.7) * 0.6, z: 0.35 + Math.cos(t * 1.3) * 0.25, t0: t });
        lastSpawn = t;
        if (ripples.length > 14) ripples.shift();
      }

      const height = (x: number, z: number) => {
        let y = 0.05 * Math.sin(x * 3.2 + t * 0.7) * Math.cos(z * 4.1 - t * 0.5) + 0.03 * Math.sin(x * 7 - z * 5 + t * 1.1);
        for (const r of ripples) {
          const age = t - r.t0;
          if (age > 3.2) continue;
          const d = Math.hypot((x - r.x) * 1.2, (z - r.z) * 2.2);
          const front = age * 0.55;
          y += 0.11 * Math.exp(-((d - front) ** 2) / 0.006) * (1 - age / 3.2);
        }
        return y;
      };

      // Rows, far to near.
      for (let j = NZ - 1; j >= 0; j--) {
        const z = j / (NZ - 1);
        const alpha = 0.08 + (1 - z) * 0.5;
        ctx.beginPath();
        for (let i = 0; i < NX; i++) {
          const x = (i / (NX - 1)) * 2 - 1;
          const y = height(x, z);
          const p = project(x, y, z);
          if (i === 0) ctx.moveTo(p.sx, p.sy);
          else ctx.lineTo(p.sx, p.sy);
        }
        ctx.strokeStyle = `rgba(231,233,236,${alpha})`;
        ctx.stroke();
      }
      // Crests catch the light.
      for (let j = 0; j < NZ; j += 1) {
        const z = j / (NZ - 1);
        for (let i = 0; i < NX; i += 1) {
          const x = (i / (NX - 1)) * 2 - 1;
          const y = height(x, z);
          if (y < 0.06) continue;
          const p = project(x, y, z);
          const a = clamp01((y - 0.06) * 12) * (1 - z * 0.6);
          ctx.fillStyle = `rgba(143,179,255,${a})`;
          ctx.fillRect(p.sx - 1, p.sy - 1, 2.2, 2.2);
        }
      }
      label(ctx, 'Surface — 46 × 30', 16, h - 16);
    },
  };
}

const FACTORIES: Record<ServiceVisual, () => Visual> = {
  grid: gridVisual,
  commerce: commerceVisual,
  neural: neuralVisual,
  vector: vectorVisual,
  composition: compositionVisual,
  terrain: terrainVisual,
};

export const createVisual = (kind: ServiceVisual): Visual => FACTORIES[kind]();
