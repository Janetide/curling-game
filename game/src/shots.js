// Screenshot states: deterministic mid-match frames, never the opening
// seconds. Each shot builds a real match state from the same code the
// game plays with, then freezes it so the render is identical every time.
import { HOUSE, HACK, MARA_LINES } from './config.js';
import { makeStone } from './physics.js';
import { createMatch, evaluateCalls } from './world.js';

function place(state, team, x, y) {
  const s = makeStone(team, x, y);
  s.thrown = true;
  state.stones.push(s);
  state.stonesThrown += 1;
  state.totalThrown += 1;
  return s;
}

function setScore(state, ends) {
  state.endsDone = ends.map(([end, red, blue]) => ({ end, red, blue }));
  state.score.red = ends.reduce((a, e) => a + e[1], 0);
  state.score.blue = ends.reduce((a, e) => a + e[2], 0);
  state.end = ends.length + 1;
}

// 1-start.jpg — the cover: End 3 in progress, 3–1, stones on the sheet,
// Mara mid-call, lanterns overhead. Must read "evening lantern rink".
function shotStart(state) {
  setScore(state, [[1, 2, 0], [2, 1, 1]]);
  place(state, 'red', HOUSE.x - 20, HOUSE.y + 8);
  place(state, 'blue', HOUSE.x + 34, HOUSE.y - 22);
  place(state, 'red', HOUSE.x + 62, HOUSE.y + 30);
  place(state, 'blue', HOUSE.x - 58, HOUSE.y - 40);
  place(state, 'red', HOUSE.x - 12, 300);
  place(state, 'blue', HOUSE.x + 44, 348);
  state.turn = 'red';
  state.phase = 'aim';
  state.call = 'draw';
  state.callWeights = evaluateCalls(state);
  state.callLine = MARA_LINES.draw[0];
  state.countdown = 11;
  state.message = 'End 3 — EMBER to throw. Pick a call.';
  state.shotLog = ['Mara — guard (118 wt)', 'Ivan — draw (145 wt)', 'Mara — take-out (285 wt)'];
  state.stats.guards = 2;
  state.stats.draws = 3;
  state.stats.takeouts = 1;
}

// 2-play.jpg — a stone sliding down the sheet with the brush on it:
// brush trail, sweepers, gauges live.
function shotPlay(state) {
  setScore(state, [[1, 2, 0], [2, 1, 1], [3, 0, 1]]);
  place(state, 'red', HOUSE.x - 16, HOUSE.y + 4);
  place(state, 'blue', HOUSE.x + 40, HOUSE.y - 18);
  place(state, 'red', HOUSE.x + 58, HOUSE.y + 26);
  place(state, 'blue', HOUSE.x - 48, 296);
  place(state, 'red', HOUSE.x + 70, 310);
  place(state, 'blue', HOUSE.x - 30, 352);
  place(state, 'red', HOUSE.x + 10, 396);
  place(state, 'blue', HOUSE.x - 66, 430);
  const sliding = makeStone('red', HOUSE.x - 26, 452);
  sliding.thrown = true;
  sliding.moving = true;
  sliding.handle = 1;
  sliding.vx = 6;
  sliding.vy = -118;
  sliding.trail = [];
  for (let i = 0; i < 40; i++) {
    sliding.trail.push({ x: HOUSE.x - 26 - i * 0.4, y: 452 + i * 2.4 });
  }
  state.stones.push(sliding);
  state.pendingThrow = sliding;
  state.stonesThrown += 1;
  state.totalThrown += 1;
  state.turn = 'red';
  state.phase = 'sliding';
  state.call = 'draw';
  state.callWeights = evaluateCalls(state);
  state.callLine = MARA_LINES.draw[1];
  state.sweeping = true;
  state.countdown = 8;
  state.message = 'Sweep! Keep it straight, hold the line.';
  state.shotLog = ['Mara — draw (145 wt)', 'Ivan — guard (118 wt)', 'Mara — take-out (285 wt)'];
  state.stats.guards = 3;
  state.stats.draws = 5;
  state.stats.takeouts = 2;
  state.stats.sweeps = 14;
}

// 3-call.jpg — the decision moment: YOUR CALL strip with all four calls,
// Freeze weighed 46, Mara's freeze line on screen.
function shotCall(state) {
  setScore(state, [[1, 2, 0], [2, 1, 1], [3, 0, 1], [4, 2, 0]]);
  place(state, 'red', HOUSE.x - 14, HOUSE.y + 6); // our stone in the house
  place(state, 'blue', HOUSE.x + 38, HOUSE.y - 20); // their shot stone
  place(state, 'red', HOUSE.x + 54, HOUSE.y + 34);
  place(state, 'red', HOUSE.x - 8, 296); // our guard up front
  place(state, 'blue', HOUSE.x + 48, 340);
  place(state, 'blue', HOUSE.x - 40, 372);
  state.turn = 'red';
  state.phase = 'call';
  state.call = null;
  state.callWeights = evaluateCalls(state);
  state.callLine = MARA_LINES.freeze[0];
  state.countdown = 12;
  state.message = 'End 5 — Mara has the call. Freeze is on.';
  state.shotLog = ['Mara — freeze (138 wt)', 'Ivan — take-out (285 wt)', 'Mara — guard (118 wt)'];
  state.stats.guards = 4;
  state.stats.draws = 6;
  state.stats.takeouts = 2;
  state.stats.freezes = 1;
}

// 4-end.jpg — END SCORED card at the top of the sheet, house dense with
// stones, end tabs telling the match story.
function shotEnd(state) {
  setScore(state, [[1, 2, 0], [2, 1, 1], [3, 0, 1], [4, 2, 0], [5, 1, 0], [6, 2, 0]]);
  place(state, 'red', HOUSE.x - 12, HOUSE.y - 4);
  place(state, 'red', HOUSE.x + 18, HOUSE.y + 16);
  place(state, 'red', HOUSE.x - 34, HOUSE.y + 22);
  place(state, 'blue', HOUSE.x + 42, HOUSE.y - 24);
  place(state, 'blue', HOUSE.x - 52, HOUSE.y - 30);
  place(state, 'blue', HOUSE.x + 62, HOUSE.y + 40);
  place(state, 'red', HOUSE.x + 8, HOUSE.y + 48);
  place(state, 'blue', HOUSE.x - 18, HOUSE.y - 52);
  place(state, 'red', HOUSE.x + 74, HOUSE.y - 8);
  place(state, 'blue', HOUSE.x - 72, HOUSE.y + 44);
  state.end = 6;
  state.stonesThrown = 16;
  state.totalThrown = 16 * 6;
  state.turn = 'blue';
  state.phase = 'scoring';
  state.call = 'draw';
  state.callWeights = evaluateCalls(state);
  state.callLine = MARA_LINES.draw[0];
  state.endCard = {
    title: 'END 6 SCORED',
    line: 'EMBER +2 — two on the button.',
  };
  state.message = 'End 6 — EMBER +2.';
  state.shotLog = ['Mara — draw (145 wt)', 'Mara — freeze (138 wt)', 'Ivan — take-out (285 wt)'];
  state.stats.guards = 5;
  state.stats.draws = 9;
  state.stats.takeouts = 4;
  state.stats.freezes = 2;
}

const SHOTS = { start: shotStart, play: shotPlay, call: shotCall, end: shotEnd };

export function applyShot(state, shot) {
  const build = SHOTS[shot];
  if (!build) return false;
  build(state);
  state.frozen = true; // render this frame as-is, no clock
  state.shot = shot;
  return true;
}
