export const PHASES = [
  { id: 'in', label: 'Breathe in', seconds: 4 },
  { id: 'hold', label: 'Hold gently', seconds: 2 },
  { id: 'out', label: 'Breathe out', seconds: 6 },
];
export const CYCLES = 3;
export const CYCLE_SECONDS = PHASES.reduce((sum, phase) => sum + phase.seconds, 0);
export const TOTAL_SECONDS = CYCLE_SECONDS * CYCLES;
export const FADE_IN_SECONDS = 3;

export const ease = (x) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

export const easeSine = (x) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, x)));

export function createBreathing() {
  return { clock: 0, running: false };
}

export function startBreathing(state) {
  state.clock = 0;
  state.running = true;
}

export function stopBreathing(state) {
  state.clock = 0;
  state.running = false;
}

export function stepBreathing(state, dt) {
  if (state.running) state.clock = Math.min(state.clock + Math.min(dt, 0.1), TOTAL_SECONDS + 0.001);
}

export function breathingAt(clock) {
  const finished = clock >= TOTAL_SECONDS;
  const t = Math.min(clock, TOTAL_SECONDS - 1e-6);
  const cycle = Math.floor(t / CYCLE_SECONDS);
  let local = t - cycle * CYCLE_SECONDS;
  let phaseIndex = 0;
  while (phaseIndex < PHASES.length - 1 && local >= PHASES[phaseIndex].seconds) {
    local -= PHASES[phaseIndex].seconds;
    phaseIndex++;
  }
  const phase = PHASES[phaseIndex];
  const progress = local / phase.seconds;
  let size;
  if (phase.id === 'in') size = easeSine(progress);
  else if (phase.id === 'hold') size = 1;
  else size = 1 - easeSine(progress);
  if (finished) size = 0;
  const arc = (phaseIndex === 0 ? 0 : phaseIndex === 1 ? 1 : 1) * 1;
  const arcFill = phase.id === 'in' ? progress : phase.id === 'hold' ? 1 : 1 - progress;
  return {
    finished,
    cycle: finished ? CYCLES : cycle,
    phase: phase.id,
    label: finished ? 'Rest well' : phase.label,
    progress,
    size,
    arc: finished ? 0 : arcFill * arc,
    dots: finished ? CYCLES : cycle,
    dotFill: finished ? 0 : phase.id === 'out' ? progress : 0,
    fadeIn: ease(clock / FADE_IN_SECONDS),
  };
}
