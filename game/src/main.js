// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps, and the renderer paints what is there. Ember is the
// human side; Frost is played by the opponent in world.js. The game moves
// between title, call, aim, slide, end and match-over screens.
//
// ?seed=N fixes the random pattern. ?shot=start|play|call|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot. ?selftest=1 runs the in-page checks
// and writes their JSON into #selftest.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { autoThrow, beginThrow, chooseCall, createWorld, nextEnd, predictPath, release, startMatch, step } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createRenderer, fromScreen, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { runSelfTest } from './selftest.js';
import { PHASE_AIM, PHASE_CALL, PHASE_END, PHASE_OVER, PHASE_SLIDE, PHASE_TITLE } from './world.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const selftest = params.get('selftest');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const state = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return window.localStorage.getItem(BEST_KEY) ?? '';
  } catch {
    return '';
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, value);
  } catch {
    // Storage can be off: the best result then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, state);
  let painted = 0;
  function paint() {
    renderer.draw(state, scene.screen, scene.best, null, scene.sweeping);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runTests() {
  const report = runSelfTest(createRandom(seed));
  const pre = document.getElementById('selftest');
  pre.textContent = JSON.stringify(report, null, 2);
  window.__shotReady = true;
  window.__selftest = report;
}

function runGame() {
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let paused = false;
  let prediction = null;

  const input = createInput(
    canvas,
    (px, py) => {
      if (state.phase !== PHASE_AIM || state.turn !== 'ember') return;
      const aim = fromScreen(px, py);
      state.aim = {
        x: Math.max(24, Math.min(96, aim.x)),
        y: Math.max(0.5, Math.min(11.5, aim.y)),
      };
    },
    (delta) => {
      if (state.phase !== PHASE_AIM) return;
      state.weight = Math.max(0, Math.min(100, state.weight + delta));
    },
    (dx, dy) => {
      if (state.phase !== PHASE_AIM || state.turn !== 'ember') return;
      state.aim = {
        x: Math.max(24, Math.min(96, state.aim.x + dx)),
        y: Math.max(0.5, Math.min(11.5, state.aim.y + dy)),
      };
    },
  );
  input.onCall((name) => {
    if (state.phase === PHASE_CALL && state.turn === 'ember') chooseCall(state, name);
  });
  input.onCurl((dir) => {
    if (state.phase === PHASE_AIM) state.curlDir = dir;
  });

  function announce(message) {
    status.textContent = message;
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_RESTART && (screen === SCREEN_OVER || state.phase === PHASE_OVER)) {
      startMatch(state);
      screen = SCREEN_PLAY;
      announce('New match. Ember to throw first.');
      return;
    }
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      paused = !paused;
      announce(paused ? 'Paused.' : 'Playing.');
      return;
    }
    if (!(actions & ACTION_CONFIRM)) return;
    if (screen === SCREEN_TITLE || state.phase === PHASE_TITLE) {
      startMatch(state);
      screen = SCREEN_PLAY;
      announce(`Playing. End 1 of 8. ${state.turn === 'ember' ? 'Your throw — pick a call.' : 'Frost to throw.'}`);
    } else if (state.phase === PHASE_AIM && state.turn === 'ember') {
      release(state);
      announce('Stone away — hold SPACE to sweep.');
    } else if (state.phase === PHASE_END) {
      nextEnd(state);
      if (state.phase === PHASE_OVER) {
        screen = SCREEN_OVER;
        const result = `Ember ${state.scores.ember}–${state.scores.frost} Frost`;
        if (!best || state.scores.ember > state.scores.frost) saveBest(result);
        announce(`Match over. ${result}.`);
      } else {
        announce(`End ${state.end}. ${state.turn === 'ember' ? 'Your throw.' : 'Frost to throw.'}`);
      }
    }
  }

  function stepWorld() {
    if (paused) return;
    if (state.phase === PHASE_CALL && state.turn === 'frost') {
      state.aiTimer -= STEP;
      if (state.aiTimer <= 0) autoThrow(state, 'frost');
      return;
    }
    if (state.phase === PHASE_AIM && state.turn === 'ember') {
      prediction = predictPath(state);
      return;
    }
    prediction = null;
    const event = step(state, STEP, input.sweeping());
    if (event === 'end') screen = SCREEN_PLAY;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && !paused) {
        stepWorld();
        accumulator -= STEP;
        if (state.phase === PHASE_OVER) {
          screen = SCREEN_OVER;
          break;
        }
      }
      if (paused) accumulator = 0;
    } else {
      accumulator = 0;
    }
    renderer.draw(state, paused ? SCREEN_PAUSED : screen, best, prediction, input.sweeping());
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      paused = true;
      announce('Paused.');
    }
  });

  announce('Ember Ice. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (selftest) runTests();
else if (shot) runShot(shot);
else runGame();
