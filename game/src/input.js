// Keyboard and mouse: drag from the hack to aim and weigh a throw,
// hold pointer or Space to sweep, 1-4 to pick a call, A for autopilot,
// N to move on after a scored end, R to restart the match.
import { HACK, CALLS, WEIGHTS } from './config.js';
import { setCall, playerThrow, nextEnd, createMatch } from './world.js';

export function attachInput(canvas, state, onRestart) {
  let dragging = false;
  let dragStart = null;

  function canvasPos(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  }

  canvas.addEventListener('pointerdown', (event) => {
    const p = canvasPos(event);
    if (state.phase === 'scoring' || state.phase === 'matchEnd') {
      nextEnd(state);
      return;
    }
    if (state.phase === 'sliding') {
      state.sweeping = true; // brush on the ice
      return;
    }
    if (state.phase === 'aim') {
      dragging = true;
      dragStart = { x: HACK.x, y: HACK.y };
      state.aim = { x: p.x, y: p.y, weight: 0 };
    }
  });

  canvas.addEventListener('pointermove', (event) => {
    if (!dragging || state.phase !== 'aim') return;
    const p = canvasPos(event);
    // Drag up the sheet: the further the drag, the heavier the throw.
    const dx = p.x - HACK.x;
    const dy = HACK.y - p.y; // positive while dragging toward the house
    const len = Math.hypot(dx, dy);
    const weight = 90 + Math.min(260, len * 0.55);
    state.aim = { x: HACK.x + dx, y: HACK.y - dy, weight };
  });

  canvas.addEventListener('pointerup', (event) => {
    if (state.sweeping) {
      state.sweeping = false;
      return;
    }
    if (!dragging) return;
    dragging = false;
    if (state.phase !== 'aim' || !state.aim) return;
    const p = canvasPos(event);
    const dx = p.x - HACK.x;
    const dy = HACK.y - p.y;
    const len = Math.hypot(dx, dy);
    if (len < 12) {
      state.aim = null; // a tap is not a throw
      return;
    }
    const weight = 90 + Math.min(260, len * 0.55);
    playerThrow(state, state.aim.x, state.aim.y, weight);
    state.aim = null;
  });

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    if (state.phase === 'call' && ['1', '2', '3', '4'].includes(key)) {
      setCall(state, CALLS[Number(key) - 1]);
    } else if (key === ' ' && state.phase === 'sliding') {
      state.sweeping = true;
      event.preventDefault();
    } else if (key === 'a') {
      state.autopilot = !state.autopilot;
      state.message = state.autopilot
        ? 'Autopilot on — Mara plays both sides.'
        : 'Autopilot off — your call, your throw.';
    } else if (key === 'n' && (state.phase === 'scoring' || state.phase === 'matchEnd')) {
      nextEnd(state);
    } else if (key === 'r') {
      const fresh = createMatch(state.seed);
      Object.keys(fresh).forEach((k) => { state[k] = fresh[k]; });
      if (onRestart) onRestart();
    }
  });

  window.addEventListener('keyup', (event) => {
    if (event.key === ' ') state.sweeping = false;
  });

  // The call strip buttons are drawn on the canvas; a click on one is a
  // call pick. Hit areas are exported for the renderer to share.
  canvas.addEventListener('click', (event) => {
    if (state.phase !== 'call') return;
    const p = canvasPos(event);
    for (const hit of state._callHits || []) {
      if (p.x >= hit.x && p.x <= hit.x + hit.w && p.y >= hit.y && p.y <= hit.y + hit.h) {
        setCall(state, hit.call);
        return;
      }
    }
  });
}

export function callWeightHint(call) {
  return WEIGHTS[call] || WEIGHTS.draw;
}
