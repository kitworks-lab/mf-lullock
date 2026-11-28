import { createRng } from './random.js';

export const RING_COUNT = 5;
export const SEAM_COUNT = RING_COUNT - 1;
export const DETENTS = 24;
export const STEP = (Math.PI * 2) / DETENTS;
export const MAX_VELOCITY = 1.5;
const TAU = Math.PI * 2;
const PORTS = 5;
const STILLNESS_CURVE = [0.08, 0.3, 0.48, 0.82, 1];
const LOCK_SECONDS = 3.2;
const STILLNESS_RATE = 0.09;
const ALIGN_TOLERANCE = 0.012;
const LOCK_SPEED = 0.3;
const RING_WEIGHT = [1.35, 1.2, 1.05, 0.95, 0.85];

export const wrap = (angle) => {
  const a = (((angle + Math.PI) % TAU) + TAU) % TAU;
  return a - Math.PI;
};

const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const smooth = (x) => x * x * (3 - 2 * x);

function makePattern(rng) {
  for (let attempt = 0; attempt < 500; attempt++) {
    const set = new Set();
    while (set.size < PORTS) set.add(rng.int(0, DETENTS - 1));
    const list = [...set].sort((a, b) => a - b);
    const spaced = list.every((v, i) => ((list[(i + 1) % PORTS] - v + DETENTS) % DETENTS || DETENTS) >= 2);
    if (!spaced) continue;
    let symmetric = false;
    for (let shift = 1; shift < DETENTS && !symmetric; shift++) {
      symmetric = list.every((v) => set.has((v + shift) % DETENTS));
    }
    if (!symmetric) return list;
  }
  return [0, 2, 7, 13, 18];
}

export function createPuzzle(seed = 1) {
  const rng = createRng(`lullock:${seed}`);
  const patterns = Array.from({ length: RING_COUNT + 1 }, () => makePattern(rng));
  const solution = Array.from({ length: RING_COUNT }, () => rng.int(0, DETENTS - 1) * STEP);
  const offsets = [rng.int(0, DETENTS - 1)];
  for (let i = 1; i < RING_COUNT; i++) {
    const gap = rng.int(2, DETENTS - 2);
    offsets.push((offsets[i - 1] + gap) % DETENTS);
  }
  const rings = solution.map((sol, i) => ({
    index: i,
    solution: sol,
    angle: sol + offsets[i] * STEP,
    velocity: 0,
    outer: patterns[i].map((v) => v * STEP - sol),
    inner: patterns[i + 1].map((v) => v * STEP - sol),
  }));
  const seams = Array.from({ length: SEAM_COUNT }, () => ({ locked: false, lock: 0 }));
  return {
    seed,
    rings,
    seams,
    patterns,
    selected: 0,
    grab: null,
    drive: 0,
    assist: 0,
    stillness: STILLNESS_CURVE[0],
    complete: false,
    ticks: 0,
  };
}

export function seamError(puzzle, seam) {
  const a = puzzle.rings[seam];
  const b = puzzle.rings[seam + 1];
  return wrap(a.angle - a.solution - (b.angle - b.solution));
}

export function seamAlign(puzzle, seam) {
  const gap = Math.abs(seamError(puzzle, seam));
  const open = 1 - clamp(gap / (STEP * 2.2), 0, 1);
  return Math.max(smooth(open), puzzle.seams[seam].lock);
}

export function groupOf(puzzle, ring) {
  let lo = ring;
  let hi = ring;
  while (lo > 0 && puzzle.seams[lo - 1].locked) lo--;
  while (hi < SEAM_COUNT && puzzle.seams[hi].locked) hi++;
  return { lo, hi };
}

export function settledCount(puzzle) {
  return puzzle.rings.filter((ring) => {
    const { lo, hi } = groupOf(puzzle, ring.index);
    return hi > lo;
  }).length;
}

export function selectRing(puzzle, index) {
  puzzle.selected = ((index % RING_COUNT) + RING_COUNT) % RING_COUNT;
  return puzzle.selected;
}

export function nudgeRing(puzzle, index, direction, strength = 0.8) {
  const { lo, hi } = groupOf(puzzle, index);
  const weight = RING_WEIGHT[index] / Math.sqrt(hi - lo + 1);
  const velocity = clamp(puzzle.rings[index].velocity + direction * strength * weight, -MAX_VELOCITY, MAX_VELOCITY);
  for (let i = lo; i <= hi; i++) puzzle.rings[i].velocity = velocity;
  puzzle.selected = index;
  puzzle.drive = 0.35;
}

export function pushRing(puzzle, index, direction, dt) {
  const { lo, hi } = groupOf(puzzle, index);
  const weight = RING_WEIGHT[index] / Math.sqrt(hi - lo + 1);
  const velocity = clamp(puzzle.rings[index].velocity + direction * 3.2 * weight * dt, -MAX_VELOCITY, MAX_VELOCITY);
  for (let i = lo; i <= hi; i++) puzzle.rings[i].velocity = velocity;
  puzzle.selected = index;
  puzzle.drive = 0.35;
}

export function assistDetent(puzzle) {
  puzzle.assist = 1.6;
}

export function grabRing(puzzle, index, pointerAngle) {
  puzzle.grab = { ring: index, target: puzzle.rings[index].angle, last: pointerAngle };
  puzzle.selected = index;
}

export function dragRing(puzzle, pointerAngle) {
  if (!puzzle.grab) return;
  puzzle.grab.target += wrap(pointerAngle - puzzle.grab.last);
  puzzle.grab.last = pointerAngle;
  puzzle.drive = 0.35;
}

export function releaseRing(puzzle) {
  puzzle.grab = null;
}

export function lockSeam(puzzle, seam) {
  puzzle.seams[seam].locked = true;
}

export function stillnessTarget(puzzle) {
  const total = puzzle.seams.reduce((sum, seam) => sum + seam.lock, 0);
  const base = Math.min(SEAM_COUNT - 1, Math.floor(total));
  const frac = total - base;
  return STILLNESS_CURVE[base] + (STILLNESS_CURVE[base + 1] - STILLNESS_CURVE[base]) * smooth(clamp(frac, 0, 1));
}

function detentIndex(angle) {
  return Math.round(angle / STEP);
}

function activeGroup(puzzle) {
  const index = puzzle.grab ? puzzle.grab.ring : puzzle.selected;
  return groupOf(puzzle, index);
}

export function stepPuzzle(puzzle, dt) {
  const events = [];
  const step = Math.min(dt, 0.05);
  puzzle.drive = Math.max(0, puzzle.drive - step);
  puzzle.assist = Math.max(0, puzzle.assist - step);
  const driven = puzzle.grab !== null || puzzle.drive > 0;
  const seen = new Set();
  for (const ring of puzzle.rings) {
    if (seen.has(ring.index)) continue;
    const { lo, hi } = groupOf(puzzle, ring.index);
    for (let i = lo; i <= hi; i++) seen.add(i);
    const lead = puzzle.rings[lo];
    const before = detentIndex(lead.angle);
    let velocity = lead.velocity;
    const grabbed = puzzle.grab && puzzle.grab.ring >= lo && puzzle.grab.ring <= hi;
    const weight = RING_WEIGHT[puzzle.grab?.ring ?? lo] / Math.sqrt(hi - lo + 1);
    if (grabbed) {
      const pull = wrap(puzzle.grab.target - puzzle.rings[puzzle.grab.ring].angle) + 0;
      velocity += (pull * 38 * weight - velocity * 9) * step;
    } else {
      velocity *= Math.exp(-(driven ? 1.5 : 2.6) * step);
      const speed = Math.abs(velocity);
      const pull = puzzle.assist > 0 ? 1 : 1 - smooth(clamp(speed / 0.7, 0, 1));
      if (pull > 0) {
        const target = detentIndex(lead.angle) * STEP;
        velocity += ((target - lead.angle) * 46 - velocity * 9.5) * pull * step;
      }
    }
    velocity = clamp(velocity, -MAX_VELOCITY, MAX_VELOCITY);
    for (let i = lo; i <= hi; i++) {
      puzzle.rings[i].angle += velocity * step;
      puzzle.rings[i].velocity = velocity;
    }
    if (detentIndex(lead.angle) !== before) {
      puzzle.ticks++;
      events.push({ type: 'tick', ring: lo, speed: Math.abs(velocity) });
    }
  }
  for (let s = 0; s < SEAM_COUNT; s++) {
    const seam = puzzle.seams[s];
    if (!seam.locked) {
      const speed = Math.max(Math.abs(puzzle.rings[s].velocity), Math.abs(puzzle.rings[s + 1].velocity));
      const grabbing = puzzle.grab !== null;
      if (Math.abs(seamError(puzzle, s)) < ALIGN_TOLERANCE && speed < LOCK_SPEED && !grabbing) {
        seam.locked = true;
        events.push({ type: 'lock', seam: s });
      }
    }
    if (seam.locked && seam.lock < 1) seam.lock = Math.min(1, seam.lock + step / LOCK_SECONDS);
  }
  const target = stillnessTarget(puzzle);
  puzzle.stillness = Math.max(puzzle.stillness, Math.min(target, puzzle.stillness + STILLNESS_RATE * step));
  if (!puzzle.complete && puzzle.seams.every((seam) => seam.locked)) {
    puzzle.complete = true;
    events.push({ type: 'complete' });
  }
  return events;
}

export function arrange(puzzle, lockedSeams, offsetSteps = 0, activeRing = SEAM_COUNT) {
  const locked = new Set(lockedSeams);
  puzzle.seams.forEach((seam, i) => {
    seam.locked = locked.has(i);
    seam.lock = seam.locked ? 1 : 0;
  });
  let base = 0;
  puzzle.rings.forEach((ring, i) => {
    if (i > 0 && !locked.has(i - 1)) base += offsetSteps || 7 + i;
    ring.angle = ring.solution + base * STEP;
    ring.velocity = 0;
  });
  puzzle.selected = activeRing;
  puzzle.complete = puzzle.seams.every((seam) => seam.locked);
  puzzle.stillness = stillnessTarget(puzzle);
  puzzle.grab = null;
  return puzzle;
}

export { activeGroup };
