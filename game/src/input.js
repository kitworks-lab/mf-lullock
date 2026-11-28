import { ringAt } from './render.js';
import { dragRing, grabRing, nudgeRing, pushRing, releaseRing, selectRing, assistDetent, RING_COUNT } from './puzzle.js';

const HELD = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 };

export function attachInput(canvas, app) {
  const held = new Set();
  const pointerAngle = (event, geo) => {
    const rect = canvas.getBoundingClientRect();
    return Math.atan2(event.clientY - rect.top - geo.cy, event.clientX - rect.left - geo.cx);
  };
  const local = (event) => {
    const rect = canvas.getBoundingClientRect();
    return [event.clientX - rect.left, event.clientY - rect.top];
  };

  canvas.addEventListener('pointerdown', (event) => {
    if (app.mode() !== 'play') return app.activate();
    app.wake();
    const geo = app.geometry();
    const [x, y] = local(event);
    const ring = ringAt(geo, x, y);
    if (ring < 0) return;
    canvas.setPointerCapture(event.pointerId);
    grabRing(app.puzzle, ring, pointerAngle(event, geo));
  });
  canvas.addEventListener('pointermove', (event) => {
    if (app.puzzle.grab) dragRing(app.puzzle, pointerAngle(event, app.geometry()));
    else if (app.mode() === 'play') {
      const [x, y] = local(event);
      canvas.style.cursor = ringAt(app.geometry(), x, y) >= 0 ? 'grab' : 'default';
    }
  });
  const release = () => releaseRing(app.puzzle);
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    if (app.mode() !== 'play') return;
    app.wake();
    const geo = app.geometry();
    const [x, y] = local(event);
    const hit = ringAt(geo, x, y);
    const ring = hit >= 0 ? hit : app.puzzle.selected;
    nudgeRing(app.puzzle, ring, Math.sign(event.deltaY || event.deltaX) * -1, 0.35);
  }, { passive: false });

  window.addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const code = event.code;
    if (code === 'KeyM') {
      app.toggleMute();
      return;
    }
    if (code === 'KeyR') {
      app.restart();
      return;
    }
    if (app.mode() !== 'play') {
      if (code === 'Space' || code === 'Enter') {
        event.preventDefault();
        app.activate();
      }
      return;
    }
    app.wake();
    const puzzle = app.puzzle;
    if (code in HELD) {
      event.preventDefault();
      if (!held.has(code)) nudgeRing(puzzle, puzzle.selected, HELD[code], 0.5);
      held.add(code);
    } else if (code === 'ArrowUp' || code === 'KeyW') {
      event.preventDefault();
      selectRing(puzzle, puzzle.selected - 1);
    } else if (code === 'ArrowDown' || code === 'KeyS') {
      event.preventDefault();
      selectRing(puzzle, puzzle.selected + 1);
    } else if (code === 'Tab') {
      event.preventDefault();
      selectRing(puzzle, puzzle.selected + (event.shiftKey ? RING_COUNT - 1 : 1));
    } else if (code === 'Space') {
      event.preventDefault();
      assistDetent(puzzle);
    }
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => held.clear());

  return {
    tick(dt) {
      if (app.mode() !== 'play') return;
      for (const code of held) pushRing(app.puzzle, app.puzzle.selected, HELD[code], dt);
    },
  };
}
