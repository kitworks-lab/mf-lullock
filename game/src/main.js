import { createAudio } from './audio.js';
import { createBreathing, startBreathing, stepBreathing, breathingAt, stopBreathing } from './breathing.js';
import { attachInput } from './input.js';
import { createPuzzle, stepPuzzle, settledCount } from './puzzle.js';
import { createGrain, createMotes, layout, render } from './render.js';
import { buildShot, shotName, shotSeed } from './shots.js';

const canvas = document.getElementById('dial');
const ctx = canvas.getContext('2d');
const hint = document.getElementById('hint');
const rest = document.getElementById('rest');
const wordmark = document.getElementById('wordmark');
const status = document.getElementById('status');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const search = window.location.search;
const shot = shotName(search);
const seed = shotSeed(search);

const view = { w: 1, h: 1, dpr: 1, time: 0, puzzle: null, breath: null, grain: createGrain(seed), motes: createMotes(seed), reduced, hideFocus: false };
const breathing = createBreathing();
const audio = createAudio();
let mode = 'play';
let idle = 0;
let lastSettled = 0;

function setPuzzle(puzzle) {
  view.puzzle = puzzle;
  lastSettled = puzzle.seams.filter((seam) => seam.locked).length;
}

function resize() {
  const rect = canvas.getBoundingClientRect();
  view.dpr = Math.min(window.devicePixelRatio || 1, 2);
  view.w = rect.width;
  view.h = rect.height;
  canvas.width = Math.round(rect.width * view.dpr);
  canvas.height = Math.round(rect.height * view.dpr);
}

function announce(text) {
  status.textContent = text;
}

function restart() {
  stopBreathing(breathing);
  mode = 'play';
  view.breath = null;
  rest.hidden = true;
  hint.classList.remove('faded');
  wordmark.classList.remove('faded');
  idle = 0;
  setPuzzle(createPuzzle(Math.floor(Math.random() * 1e6) + 2));
  audio.setStillness(view.puzzle.stillness);
  announce('A fresh quiet night.');
}

const app = {
  puzzle: null,
  mode: () => mode,
  geometry: () => layout(view.w, view.h),
  wake() {
    audio.start();
    idle = 0;
    wordmark.classList.remove('faded');
    hint.classList.remove('faded');
  },
  activate() {
    if (mode === 'rest') restart();
  },
  toggleMute() {
    audio.start();
    announce(audio.toggleMute() ? 'Sound muted.' : 'Sound on.');
  },
  restart,
};

function beginBreathing() {
  mode = 'breath';
  startBreathing(breathing);
  hint.classList.add('faded');
  wordmark.classList.add('faded');
  announce('The dial is complete. Breathe in, hold gently, breathe out.');
}

function handle(events) {
  for (const event of events) {
    if (event.type === 'tick') audio.tick(event.ring, event.speed);
    else if (event.type === 'lock') {
      audio.settle(event.seam);
      announce(`Ring ${event.seam + 1} and ring ${event.seam + 2} rest together.`);
    } else if (event.type === 'complete') audio.finale();
  }
}

let previous = performance.now();
let clock = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - previous) / 1000);
  previous = now;
  clock += dt;
  view.time = clock;
  const puzzle = app.puzzle;
  if (!shot) {
    input.tick(dt);
    handle(stepPuzzle(puzzle, dt));
    audio.setStillness(puzzle.stillness);
    if (mode === 'play') {
      idle += dt;
      if (idle > 14) hint.classList.add('faded');
      if (puzzle.complete && puzzle.rings.every((ring) => Math.abs(ring.velocity) < 0.02)) beginBreathing();
    }
    if (mode === 'breath') {
      stepBreathing(breathing, dt);
      view.breath = breathingAt(breathing.clock);
      if (view.breath.finished) {
        mode = 'rest';
        rest.hidden = false;
      }
    }
    if (mode === 'rest') view.breath = breathingAt(breathing.clock);
  }
  const quiet = mode === 'breath' || mode === 'rest' || view.breath;
  hint.style.opacity = quiet ? '0' : String(0.5 * (1 - 0.85 * view.puzzle.stillness) * (hint.classList.contains('faded') ? 0.25 : 1));
  render(ctx, view);
  requestAnimationFrame(frame);
}

resize();
window.addEventListener('resize', resize);
setPuzzle(createPuzzle(shot ? seed : 7));
app.puzzle = view.puzzle;
const input = attachInput(canvas, app);
Object.defineProperty(app, 'puzzle', { get: () => view.puzzle });

if (shot) {
  const built = buildShot(shot, seed);
  setPuzzle(built.puzzle);
  view.hideFocus = false;
  if (built.breathClock !== null) view.breath = breathingAt(built.breathClock);
  if (shot !== 'opening') hint.classList.add('faded');
  if (shot === 'breath') wordmark.classList.add('faded');
}
canvas.focus();
window.__lullock = { view, app, getMode: () => mode };
requestAnimationFrame(frame);
