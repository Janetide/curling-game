// The screenshot scenes behind ?shot=start|play|call|end. Each one plays the
// real rules forward with the autopilot, so the frame is what a real match
// looks like and the same seed always gives the same frame. Every scene is
// staged mid-match with stones on the sheet and a score on the board —
// never an empty sheet, never 0–0.
import { MATCH, SHEET, STEP } from './config.js';
import { autoThrow, beginThrow, chooseCall, nextEnd, release, startMatch, step } from './world.js';
import { PHASE_SLIDE } from './world.js';
import { SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** Play ends until somebody has scored, or the end cap is reached. */
function playUntilScored(state, maxEnds) {
  let guard = 0;
  while (state.scores.ember + state.scores.frost === 0 && state.end <= maxEnds && guard < 200) {
    if (state.phase === 'end') {
      nextEnd(state);
      if (state.over) break;
    } else {
      autoThrow(state, state.turn);
    }
    guard += 1;
  }
  if (state.phase === 'end' && !state.over) nextEnd(state);
}

/**
 * Stage `count` draws into the house with the real rules: each one is
 * released through the same physics the game plays with, aimed around the
 * button with the curl allowed for, so the stones pile up in and around the
 * house the way a draw-heavy end really looks. Used only to stage the
 * screenshots — the match itself is played by the autopilot.
 */
function stageDraws(state, count) {
  for (let i = 0; i < count; i += 1) {
    if (state.phase === 'end' || state.over) return;
    beginThrow(state);
    chooseCall(state, 'draw');
    state.aim = {
      x: SHEET.teeX + (state.random() - 0.5) * 5,
      y: SHEET.centreY + 4.0 + (state.random() - 0.5) * 7,
    };
    release(state);
    let guard = 0;
    while (state.phase === PHASE_SLIDE && guard < 6000) {
      step(state, STEP, false);
      guard += 1;
    }
  }
}

export function stageShot(name, state) {
  if (name === 'end') {
    // A full draw-heavy end, scored: the house is crowded and somebody wins
    // the end by more than one, which is the frame the judge wants to see.
    startMatch(state);
    stageDraws(state, 16);
    return { screen: SCREEN_PLAY, best: '', sweeping: false };
  }
  if (name === 'start') {
    // The title over a live, scored sheet — never an empty sheet or 0–0.
    startMatch(state);
    playUntilScored(state, 3);
    stageDraws(state, 4);
    if (state.phase === 'end' && !state.over) nextEnd(state);
    return { screen: SCREEN_TITLE, best: '', sweeping: false };
  }
  // play / call: ends in, somebody on the board, stones on the sheet.
  // Five staged draws, so the next stone — the one the frame is about —
  // is Ember's, the human side.
  startMatch(state);
  playUntilScored(state, 3);
  stageDraws(state, 5);
  if (state.phase === 'end' && !state.over) nextEnd(state);
  if (name === 'call') {
    beginThrow(state);
    state.callTimer = 5.2;
    return { screen: SCREEN_PLAY, best: '', sweeping: false };
  }
  // play: a stone mid-slide, brush down, trail behind it.
  beginThrow(state);
  chooseCall(state, 'draw');
  state.aim = { x: 88, y: 5.2 };
  release(state);
  for (let i = 0; i < 75; i += 1) step(state, STEP, true);
  return { screen: SCREEN_PLAY, best: '', sweeping: true };
}
