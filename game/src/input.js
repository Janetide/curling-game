// Keyboard and pointer input. The mouse aims (its position on the sheet is the
// target), the wheel or Up/Down sets the weight, Space or a click throws and
// then sweeps while it is held, 1/2/3/4 pick the call, P pauses, R restarts.
// One-shot presses are queued as bit flags and taken once by the loop.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_SWEEP = 8;

const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const RESTART = new Set(['KeyR']);
const CALL_KEYS = { Digit1: 'draw', Digit2: 'takeout', Digit3: 'guard', Digit4: 'freeze' };
const CURL_KEYS = { KeyQ: -1, KeyE: 1 };

export function createInput(canvas, onAim, onWeight, onAimNudge) {
  let actions = 0;
  let sweepHeld = false;

  window.addEventListener('keydown', (event) => {
    if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
      sweepHeld = true;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (RESTART.has(event.code)) {
      if (!event.repeat) actions |= ACTION_RESTART;
    } else if (CALL_KEYS[event.code]) {
      actions |= 16;
      onCallKey(CALL_KEYS[event.code]);
    } else if (CURL_KEYS[event.code] !== undefined) {
      onCurlKey(CURL_KEYS[event.code]);
    } else if (event.code === 'ArrowUp') {
      onWeight(2);
    } else if (event.code === 'ArrowDown') {
      onWeight(-2);
    } else if (event.code === 'ArrowLeft') {
      onAimNudge(-0.4, 0);
    } else if (event.code === 'ArrowRight') {
      onAimNudge(0.4, 0);
    } else {
      return;
    }
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (CONFIRM.has(event.code)) sweepHeld = false;
  });
  window.addEventListener('blur', () => {
    sweepHeld = false;
  });

  let callHandler = null;
  let curlHandler = null;
  function onCallKey(name) {
    if (callHandler) callHandler(name);
  }
  function onCurlKey(dir) {
    if (curlHandler) curlHandler(dir);
  }

  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    onAim((event.clientX - rect.left) * (canvas.width / rect.width), (event.clientY - rect.top) * (canvas.height / rect.height));
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    onAim((event.clientX - rect.left) * (canvas.width / rect.width), (event.clientY - rect.top) * (canvas.height / rect.height));
    actions |= ACTION_CONFIRM;
    sweepHeld = true;
  });
  canvas.addEventListener('pointerup', () => {
    sweepHeld = false;
  });
  canvas.addEventListener('wheel', (event) => {
    onWeight(event.deltaY < 0 ? 3 : -3);
    event.preventDefault();
  }, { passive: false });

  return {
    direction() {
      return 0;
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    sweeping() {
      return sweepHeld;
    },
    onCall(handler) {
      callHandler = handler;
    },
    onCurl(handler) {
      curlHandler = handler;
    },
  };
}
