import { css, paletteAt, mixRgb } from './palette.js';
import { RING_COUNT, STEP, DETENTS, seamAlign, groupOf } from './puzzle.js';
import { createRng } from './random.js';
import { CYCLES } from './breathing.js';

const TAU = Math.PI * 2;
const EDGES = [1, 0.82, 0.652, 0.49, 0.335, 0.185];
const SYSTEM_SERIF = 'Georgia, "Iowan Old Style", "Palatino Linotype", Palatino, serif';

export function createMotes(seed = 1, count = 42) {
  const rng = createRng(`motes:${seed}`);
  return Array.from({ length: count }, () => ({
    x: rng.next(), y: rng.next(), r: rng.range(0.6, 1.9), speed: rng.range(0.002, 0.007),
    drift: rng.range(0, TAU), phase: rng.range(0, TAU),
  }));
}

export function createGrain(seed = 1) {
  const rng = createRng(`grain:${seed}`);
  return Array.from({ length: RING_COUNT }, () =>
    Array.from({ length: 90 }, () => ({
      t: rng.next(), a: rng.range(0, TAU), span: rng.range(0.05, 0.4), w: rng.range(0.4, 1.3), dark: rng.next() < 0.6,
    })));
}

export function layout(width, height) {
  const radius = Math.min(width * 0.5, height * 0.93) * 0.47;
  return { cx: width / 2, cy: height * 0.5, radius };
}

export function ringAt(geometry, x, y) {
  const dist = Math.hypot(x - geometry.cx, y - geometry.cy) / geometry.radius;
  for (let i = 0; i < RING_COUNT; i++) if (dist <= EDGES[i] && dist >= EDGES[i + 1] - 0.01) return i;
  return -1;
}

function annulus(ctx, outer, inner) {
  ctx.beginPath();
  ctx.arc(0, 0, outer, 0, TAU);
  ctx.arc(0, 0, inner, 0, TAU, true);
}

function motif(ctx, kind, depth, half) {
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(depth * 0.4, 0);
  ctx.stroke();
  ctx.beginPath();
  if (kind === 0) {
    ctx.moveTo(0, -half);
    ctx.quadraticCurveTo(depth * 1.25, 0, 0, half);
  } else if (kind === 1) {
    ctx.moveTo(0, -half);
    ctx.lineTo(depth * 0.45, -half);
    ctx.arc(depth * 0.45, 0, half, -Math.PI / 2, Math.PI / 2);
    ctx.lineTo(0, half);
  } else if (kind === 2) {
    ctx.moveTo(depth * 0.35, 0);
    ctx.quadraticCurveTo(depth * 0.7, -half * 1.5, depth, 0);
    ctx.quadraticCurveTo(depth * 0.7, half * 1.5, depth * 0.35, 0);
  } else if (kind === 3) {
    ctx.moveTo(depth * 0.4, -half * 0.9);
    ctx.lineTo(depth * 0.4, half * 0.9);
    ctx.moveTo(depth * 0.4, 0);
    ctx.lineTo(depth, 0);
    ctx.moveTo(depth * 0.7, -half * 0.5);
    ctx.lineTo(depth * 0.7, half * 0.5);
  } else {
    ctx.moveTo(depth * 0.4, 0);
    ctx.bezierCurveTo(depth * 0.4, -half * 1.3, depth, -half * 1.1, depth * 0.9, 0);
    ctx.bezierCurveTo(depth, half * 1.1, depth * 0.4, half * 1.3, depth * 0.4, 0);
  }
  ctx.stroke();
}

function drawRing(ctx, view, ring, geo, pal, glowLevel) {
  const outer = EDGES[ring.index] * geo.radius - 1.5;
  const inner = EDGES[ring.index + 1] * geo.radius + 1.5;
  const body = ring.index % 2 === 0 ? pal.clay : pal.walnut;
  const edge = ring.index % 2 === 0 ? pal.clayDark : pal.walnutDark;
  const width = outer - inner;
  ctx.save();
  ctx.rotate(ring.angle);
  const grad = ctx.createRadialGradient(0, 0, inner, 0, 0, outer);
  grad.addColorStop(0, css(mixRgb(body, edge, 0.55)));
  grad.addColorStop(0.2, css(body));
  grad.addColorStop(0.8, css(mixRgb(body, pal.moon, 0.08)));
  grad.addColorStop(1, css(mixRgb(body, edge, 0.7)));
  annulus(ctx, outer, inner);
  ctx.fillStyle = grad;
  ctx.fill('evenodd');
  ctx.clip('evenodd');
  if (ctx.createConicGradient) {
    const sheen = ctx.createConicGradient(-0.9, 0, 0);
    sheen.addColorStop(0, css(pal.moon, 0.0));
    sheen.addColorStop(0.1, css(pal.lamp, 0.16 * pal.light * 6));
    sheen.addColorStop(0.25, css(pal.moon, 0));
    sheen.addColorStop(0.6, css(pal.groove, 0.2));
    sheen.addColorStop(1, css(pal.moon, 0));
    ctx.fillStyle = sheen;
    ctx.fillRect(-outer, -outer, outer * 2, outer * 2);
  }
  ctx.lineCap = 'round';
  for (const line of view.grain[ring.index]) {
    ctx.strokeStyle = css(line.dark ? pal.grain : pal.moon, line.dark ? 0.22 : 0.05);
    ctx.lineWidth = line.w;
    ctx.beginPath();
    ctx.arc(0, 0, inner + width * (0.1 + 0.8 * line.t), line.a, line.a + line.span);
    ctx.stroke();
  }
  ctx.restore();
  ctx.save();
  ctx.rotate(ring.angle);
  ctx.strokeStyle = css(pal.groove, 0.8);
  ctx.lineWidth = Math.max(1.2, width * 0.05);
  ctx.beginPath();
  ctx.arc(0, 0, (outer + inner) / 2, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = css(pal.brass, 0.5);
  for (let i = 0; i < DETENTS; i++) {
    const a = i * STEP;
    const big = i % 6 === 0;
    ctx.lineWidth = big ? 2.2 : 1;
    ctx.beginPath();
    const r0 = (outer + inner) / 2 + width * 0.06;
    const r1 = r0 + (big ? width * 0.14 : width * 0.07);
    ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
    ctx.stroke();
  }
  const depth = width * 0.56;
  const half = width * 0.22;
  const lw = Math.max(2, width * 0.065);
  const drawStubs = (ports, radius, dir, level) => {
    for (const a of ports) {
      ctx.save();
      ctx.rotate(a);
      ctx.translate(radius, 0);
      if (dir < 0) ctx.scale(-1, 1);
      ctx.lineWidth = lw * 2.4;
      ctx.strokeStyle = css(pal.groove, 0.85);
      motif(ctx, ring.index, depth, half);
      const heat = 0.5 + 0.5 * level;
      ctx.lineWidth = lw;
      ctx.strokeStyle = css(mixRgb(pal.filament, pal.filamentCore, level * 0.7), 0.62 + 0.38 * level);
      ctx.shadowColor = css(pal.glow, 0.25 + 0.65 * level);
      ctx.shadowBlur = (4 + 14 * level) * view.dpr;
      motif(ctx, ring.index, depth, half);
      ctx.shadowBlur = 0;
      ctx.lineWidth = lw * 0.35;
      ctx.strokeStyle = css(pal.filamentCore, heat * 0.8);
      motif(ctx, ring.index, depth, half);
      ctx.restore();
    }
  };
  drawStubs(ring.outer, outer, -1, ring.index === 0 ? 0.25 : glowLevel.outer);
  drawStubs(ring.inner, inner, 1, glowLevel.inner);
  ctx.restore();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = css(pal.moon, 0.1);
  ctx.beginPath();
  ctx.arc(0, 0, outer - 0.5, Math.PI * 1.05, Math.PI * 1.65);
  ctx.stroke();
  ctx.strokeStyle = css(pal.groove, 0.9);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, inner, 0, TAU);
  ctx.stroke();
}

function drawSeam(ctx, view, seam, geo, pal, time) {
  const align = seamAlign(view.puzzle, seam);
  if (align < 0.02) return;
  const radius = EDGES[seam + 1] * geo.radius;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineWidth = Math.max(1.5, geo.radius * 0.007);
  ctx.strokeStyle = css(pal.filament, 0.3 * align * (0.7 + 0.3 * pal.light * 6));
  ctx.shadowColor = css(pal.glow, 0.6 * align);
  ctx.shadowBlur = 10 * view.dpr * align;
  ctx.setLineDash([geo.radius * 0.05, geo.radius * 0.09]);
  ctx.lineDashOffset = view.reduced ? 0 : -time * geo.radius * 0.035 * (seam % 2 ? -1 : 1);
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, TAU);
  ctx.stroke();
  ctx.restore();
  drawBridges(ctx, view, seam, geo, pal, radius);
}

function drawBridges(ctx, view, seam, geo, pal, radius) {
  const upper = view.puzzle.rings[seam];
  const lower = view.puzzle.rings[seam + 1];
  const reach = (EDGES[seam] - EDGES[seam + 2]) * geo.radius * 0.17;
  const wrap = (x) => ((x + Math.PI) % TAU + TAU) % TAU - Math.PI;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(1.6, geo.radius * 0.009);
  for (const a of upper.inner) {
    const from = upper.angle + a;
    let best = null;
    for (const b of lower.outer) {
      const to = lower.angle + b;
      const gap = wrap(to - from);
      if (!best || Math.abs(gap) < Math.abs(best.gap)) best = { gap, to };
    }
    if (!best) continue;
    const close = 1 - Math.min(1, Math.abs(best.gap) / (STEP * 1.1));
    if (close < 0.05) continue;
    const power = close * close * (3 - 2 * close);
    ctx.strokeStyle = css(pal.bridge, 0.2 + 0.55 * power);
    ctx.shadowColor = css(pal.bridge, 0.5 + 0.4 * power);
    ctx.shadowBlur = (5 + 9 * power) * view.dpr;
    ctx.beginPath();
    ctx.moveTo(Math.cos(from) * (radius - reach), Math.sin(from) * (radius - reach));
    ctx.quadraticCurveTo(Math.cos(from + best.gap * 0.5) * radius, Math.sin(from + best.gap * 0.5) * radius,
      Math.cos(best.to) * (radius + reach), Math.sin(best.to) * (radius + reach));
    ctx.stroke();
  }
  ctx.restore();
}

function drawFocus(ctx, view, geo, pal, time) {
  const index = view.puzzle.grab ? view.puzzle.grab.ring : view.puzzle.selected;
  const outer = EDGES[index] * geo.radius;
  const inner = EDGES[index + 1] * geo.radius;
  const pulse = view.reduced ? 0.7 : 0.6 + 0.4 * Math.sin(time * 0.9);
  ctx.save();
  ctx.strokeStyle = css(pal.filamentCore, 0.2 + 0.22 * pulse);
  ctx.lineWidth = 1.6;
  ctx.shadowColor = css(pal.glow, 0.8);
  ctx.shadowBlur = 12 * view.dpr;
  ctx.beginPath();
  ctx.arc(0, 0, outer - 3, 0, TAU);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, inner + 3, 0, TAU);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.globalCompositeOperation = 'lighter';
  const rim = ctx.createRadialGradient(0, 0, outer - (outer - inner) * 0.28, 0, 0, outer);
  rim.addColorStop(0, css(pal.bridge, 0));
  rim.addColorStop(1, css(pal.bridge, 0.1 + 0.06 * pulse));
  ctx.fillStyle = rim;
  annulus(ctx, outer - 1, inner + 1);
  ctx.fill('evenodd');
  ctx.globalCompositeOperation = 'source-over';
  const ring = view.puzzle.rings[index];
  const pipRadius = outer - (outer - inner) * 0.2;
  const pipSize = Math.max(2.4, (outer - inner) * 0.085);
  for (const side of [-1, 1]) {
    const a = ring.angle - Math.PI / 2 + side * 0.05 * (geo.radius / outer);
    const x = Math.cos(a) * pipRadius;
    const y = Math.sin(a) * pipRadius;
    const pip = ctx.createRadialGradient(x - pipSize * 0.3, y - pipSize * 0.3, 0, x, y, pipSize);
    pip.addColorStop(0, css(pal.filamentCore, 0.95));
    pip.addColorStop(1, css(pal.brass, 0.85));
    ctx.fillStyle = pip;
    ctx.shadowColor = css(pal.glow, 0.5);
    ctx.shadowBlur = 5 * view.dpr;
    ctx.beginPath();
    ctx.arc(x, y, pipSize, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function drawCore(ctx, geo, pal, amount) {
  const r = EDGES[RING_COUNT] * geo.radius;
  const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
  grad.addColorStop(0, css(pal.lamp, 0.22 + 0.3 * amount));
  grad.addColorStop(0.6, css(pal.walnutDark, 0.95));
  grad.addColorStop(1, css(pal.groove, 1));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, r - 1, 0, TAU);
  ctx.fill();
  ctx.fillStyle = css(pal.filamentCore, 0.35 + 0.5 * amount);
  ctx.shadowColor = css(pal.glow, 0.9);
  ctx.shadowBlur = 16 * amount;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.32, 0, TAU);
  ctx.arc(r * 0.14, -r * 0.06, r * 0.27, 0, TAU, true);
  ctx.fill('evenodd');
  ctx.shadowBlur = 0;
}

function drawBackground(ctx, view, geo, pal) {
  const { w, h } = view;
  const bg = ctx.createRadialGradient(geo.cx, geo.cy * 0.9, geo.radius * 0.2, geo.cx, geo.cy, Math.max(w, h) * 0.75);
  bg.addColorStop(0, css(pal.bgInner));
  bg.addColorStop(1, css(pal.bgOuter));
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.globalAlpha = 0.5;
  ctx.strokeStyle = css(pal.moon, 0.025);
  ctx.lineWidth = 1;
  for (let y = 0; y < h; y += 5) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  ctx.restore();
  const lamp = ctx.createRadialGradient(geo.cx, geo.cy, geo.radius * 0.6, geo.cx, geo.cy, geo.radius * 1.9);
  lamp.addColorStop(0, css(pal.lamp, pal.lampAlpha));
  lamp.addColorStop(1, css(pal.lamp, 0));
  ctx.fillStyle = lamp;
  ctx.fillRect(0, 0, w, h);
  const tray = ctx.createRadialGradient(geo.cx, geo.cy, geo.radius, geo.cx, geo.cy, geo.radius * 1.12);
  tray.addColorStop(0, css(pal.groove, 0.95));
  tray.addColorStop(1, css(pal.tray, 0.0));
  ctx.fillStyle = tray;
  ctx.beginPath();
  ctx.arc(geo.cx, geo.cy, geo.radius * 1.12, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = css(pal.brass, 0.55);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(geo.cx, geo.cy - geo.radius * 1.06, 2.4, 0, TAU);
  ctx.fillStyle = css(pal.brass, 0.8);
  ctx.fill();
}

function drawMotes(ctx, view, pal, time) {
  ctx.save();
  for (const mote of view.motes) {
    const t = view.reduced ? 0 : time;
    const x = ((mote.x + Math.cos(mote.drift) * mote.speed * t) % 1 + 1) % 1;
    const y = ((mote.y - mote.speed * 0.6 * t) % 1 + 1) % 1;
    const twinkle = 0.6 + 0.4 * Math.sin(mote.phase + t * 0.3);
    ctx.fillStyle = css(pal.lamp, pal.mote * twinkle * 0.5);
    ctx.beginPath();
    ctx.arc(x * view.w, y * view.h, mote.r, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function drawBreath(ctx, view, geo, pal) {
  const b = view.breath;
  const fade = b.fadeIn;
  const base = geo.radius * 0.5;
  const size = base * (0.7 + 0.5 * b.size);
  ctx.save();
  ctx.translate(geo.cx, geo.cy);
  ctx.globalAlpha = fade;
  const disc = ctx.createRadialGradient(0, 0, size * 0.5, 0, 0, size * 1.7);
  disc.addColorStop(0, css(pal.bgOuter, 0.92));
  disc.addColorStop(1, css(pal.bgOuter, 0));
  ctx.fillStyle = disc;
  ctx.beginPath();
  ctx.arc(0, 0, size * 1.7, 0, TAU);
  ctx.fill();
  const halo = ctx.createRadialGradient(0, 0, size * 0.1, 0, 0, size * 2.4);
  halo.addColorStop(0, css(pal.moon, 0.2));
  halo.addColorStop(0.4, css(pal.bridge, 0.2 + 0.14 * b.size));
  halo.addColorStop(1, css(pal.lamp, 0));
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, size * 2.4, 0, TAU);
  ctx.fill();
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = css(pal.bridge, 0.32 + 0.25 * b.size);
  ctx.lineWidth = 2.2;
  ctx.shadowColor = css(pal.glow, 0.7);
  ctx.shadowBlur = 14 * view.dpr;
  ctx.beginPath();
  ctx.arc(0, 0, size * (1 + 0.1 * b.size), 0, TAU);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = css(pal.moon, 0.14 * (0.4 + 0.6 * b.size));
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, size * (1 + 0.3 * b.size), 0, TAU);
  ctx.stroke();
  ctx.restore();
  const arcRadius = base * 1.55;
  ctx.strokeStyle = css(pal.moon, 0.16);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, arcRadius, 0, TAU);
  ctx.stroke();
  if (!b.finished) {
    ctx.strokeStyle = css(pal.filamentCore, 0.85);
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.shadowColor = css(pal.glow, 0.8);
    ctx.shadowBlur = 10 * view.dpr;
    ctx.beginPath();
    ctx.arc(0, 0, arcRadius, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0.002, b.arc));
    ctx.stroke();
    ctx.shadowBlur = 0;
  }
  ctx.fillStyle = css(pal.text, 1);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `400 ${Math.round(geo.radius * 0.19)}px ${SYSTEM_SERIF}`;
  ctx.shadowColor = css(pal.bgOuter, 0.95);
  ctx.shadowBlur = 12;
  ctx.fillText(b.label, 0, -geo.radius * 0.03);
  ctx.shadowBlur = 0;
  if (!b.finished) {
    ctx.font = `italic 400 ${Math.round(geo.radius * 0.07)}px ${SYSTEM_SERIF}`;
    ctx.fillStyle = css(pal.text, 0.62);
    ctx.fillText('slowly in \u00b7 hold \u00b7 slowly out', 0, geo.radius * 0.13);
  }
  for (let i = 0; i < CYCLES; i++) {
    const done = i < b.dots;
    const live = i === b.dots && !b.finished;
    ctx.fillStyle = css(pal.filament, done ? 0.95 : live ? 0.35 + 0.5 * (b.phase === 'out' ? b.progress : 0.3) : 0.2);
    ctx.beginPath();
    ctx.arc((i - 1) * geo.radius * 0.09, geo.radius * 0.26, 4.2, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

export function render(ctx, view) {
  const geo = layout(view.w, view.h);
  const puzzle = view.puzzle;
  const pal = paletteAt(puzzle.stillness);
  const time = view.time;
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  drawBackground(ctx, view, geo, pal);
  drawMotes(ctx, view, pal, time);
  const fade = view.breath ? view.breath.fadeIn : 0;
  ctx.save();
  ctx.translate(geo.cx, geo.cy);
  ctx.globalAlpha = 1 - 0.86 * fade;
  for (let i = 0; i < RING_COUNT; i++) {
    const ring = puzzle.rings[i];
    const outerLevel = i > 0 ? seamAlign(puzzle, i - 1) : 0.25;
    const innerLevel = i < RING_COUNT - 1 ? seamAlign(puzzle, i) : 0.3 + 0.7 * (puzzle.complete ? 1 : 0);
    drawRing(ctx, view, ring, geo, pal, { outer: outerLevel, inner: innerLevel });
  }
  for (let s = 0; s < RING_COUNT - 1; s++) drawSeam(ctx, view, s, geo, pal, time);
  drawCore(ctx, geo, pal, puzzle.complete ? 1 : seamAlign(puzzle, RING_COUNT - 2));
  if (!view.breath && !view.hideFocus) drawFocus(ctx, view, geo, pal, time);
  ctx.restore();
  if (view.breath) drawBreath(ctx, view, geo, pal);
  return { geo, pal, groupOf };
}


