import { arrange, createPuzzle, stepPuzzle } from './puzzle.js';
import { TOTAL_SECONDS } from './breathing.js';

const SHOTS = {
  opening: { locked: [], ring: 0, stillness: 0.08, breath: null },
  mid: { locked: [0, 1], ring: 2, stillness: 0.48, breath: null },
  dim: { locked: [0, 1, 2], ring: 3, stillness: 0.82, breath: null },
  breath: { locked: [0, 1, 2, 3], ring: 4, stillness: 1, breath: 3 },
};

export function shotName(search) {
  const name = new URLSearchParams(search).get('shot');
  return name && name in SHOTS ? name : null;
}

export function shotSeed(search) {
  const seed = Number(new URLSearchParams(search).get('seed'));
  return Number.isFinite(seed) && seed > 0 ? seed : 1;
}

export function buildShot(name, seed) {
  const spec = SHOTS[name];
  const puzzle = createPuzzle(seed);
  if (name === 'dim') {
    arrange(puzzle, spec.locked, 0, 3);
    const last = puzzle.rings[4];
    last.angle = last.solution + 0.05;
  } else {
    arrange(puzzle, spec.locked, 0, spec.ring);
  }
  if (name === 'mid') {
    puzzle.rings[3].angle = puzzle.rings[3].solution + 6.5 * (Math.PI / 12);
    puzzle.rings[4].angle = puzzle.rings[4].solution + 3.5 * (Math.PI / 12);
  }
  if (name === 'breath') {
    arrange(puzzle, [0, 1, 2, 3], 0, 4);
    puzzle.complete = true;
  }
  puzzle.stillness = spec.stillness;
  return { puzzle, breathClock: spec.breath, total: TOTAL_SECONDS };
}

export { stepPuzzle };

