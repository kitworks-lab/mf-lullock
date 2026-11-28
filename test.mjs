import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createPuzzle, stepPuzzle, nudgeRing, MAX_VELOCITY, seamError, wrap, arrange } from './game/src/puzzle.js';
import { paletteAt, luma } from './game/src/palette.js';
import { breathingAt, TOTAL_SECONDS } from './game/src/breathing.js';

const a = createPuzzle(1), b = createPuzzle(1);
assert.deepEqual(a.rings.map((r) => r.angle), b.rings.map((r) => r.angle));
assert.notDeepEqual(a.rings.map((r) => r.angle), createPuzzle(2).rings.map((r) => r.angle));

for (let i = 0; i < 40; i++) nudgeRing(a, 0, 1, 2);
assert.ok(Math.abs(a.rings[0].velocity) <= MAX_VELOCITY + 1e-9);

const p = createPuzzle(3);
let last = p.stillness;
for (let seam = 0; seam < 4; seam++) {
  const target = p.rings[seam].angle - p.rings[seam].solution + p.rings[seam + 1].solution;
  p.rings[seam + 1].angle = target;
  for (let i = 0; i < 400; i++) {
    stepPuzzle(p, 1 / 60);
    assert.ok(p.stillness >= last - 1e-12);
    last = p.stillness;
  }
  assert.ok(p.seams[seam].locked, `seam ${seam} locks`);
}
assert.ok(p.complete);
for (let i = 0; i < 60 * 50; i++) { stepPuzzle(p, 1 / 60); assert.ok(p.stillness >= last - 1e-12); last = p.stillness; }
assert.ok(p.stillness > 0.99, `stillness ${p.stillness}`);

let prev = Infinity;
for (let s = 0; s <= 1.0001; s += 0.01) { const l = luma(paletteAt(s).bgInner); assert.ok(l <= prev + 1e-9); prev = l; }

assert.equal(breathingAt(0).label, 'Breathe in');
assert.equal(breathingAt(4.5).label, 'Hold gently');
assert.equal(breathingAt(7).label, 'Breathe out');
assert.equal(breathingAt(TOTAL_SECONDS).finished, true);
assert.equal(TOTAL_SECONDS, 36);

const walk = (dir) => readdirSync(dir).flatMap((n) => { const f = join(dir, n); return statSync(f).isDirectory() ? walk(f) : [f]; });
for (const f of walk('game')) assert.ok(!/https?:\/\//.test(readFileSync(f, 'utf8')), f);
console.log('all tests passed');
