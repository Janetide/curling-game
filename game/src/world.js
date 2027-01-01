// Match state: 8 ends, 16 stones an end, hammer, calls, scoring, and the
// autopilot that plays both sides in self-tests and drives the AI rival.
import {
  ENDS, STONES_PER_END, STONES_PER_TEAM, HACK, HOUSE, FAR_HOG_Y,
  WEIGHTS, CALLS, CALL_COUNTDOWN, MARA_LINES, IVAN_LINES, CHECKLIST,
} from './config.js';
import { makeRng, pick } from './random.js';
import {
  makeStone, stepWorld, anyMoving, applyLineRules, scoreEnd,
  inHouse, distanceToButton, speedForDistance,
} from './physics.js';

export function createMatch(seed) {
  const rng = makeRng(seed);
  return {
    seed,
    rng,
    end: 1,
    endsDone: [], // { end, red, blue }
    score: { red: 0, blue: 0 },
    hammer: 'red', // EMBER holds the hammer in end 1
    stones: [],
    stonesThrown: 0,
    totalThrown: 0,
    turn: 'red',
    phase: 'call', // call -> aim -> sliding -> scoring -> matchEnd
    call: null,
    callWeights: { draw: 30, takeout: 20, guard: 18, freeze: 10 },
    callLine: '',
    countdown: CALL_COUNTDOWN,
    time: 0,
    autopilot: false,
    autopilotEnds: 0,
    sweeping: false,
    aim: null, // { x, y, weight } while the player drags
    pendingThrow: null,
    stats: { guards: 0, freezes: 0, takeouts: 0, draws: 0, sweeps: 0, steals: 0 },
    shotLog: [],
    endCard: null,
    message: 'End 1 — EMBER to throw. Pick a call.',
    lastScored: null,
    frozen: false, // shot mode: render a fixed frame, no clock
  };
}

export function stonesInHouse(state, team) {
  return state.stones.filter((s) => !s.out && inHouse(s) && (!team || s.team === team));
}

export function shotStone(state) {
  const live = state.stones.filter((s) => !s.out && inHouse(s));
  if (live.length === 0) return null;
  live.sort((a, b) => distanceToButton(a) - distanceToButton(b));
  return live[0];
}

// The four calls, weighed from the real position on the sheet. Freeze is
// worth 46 only when a friendly stone is sitting in the house to freeze
// onto; take-out gains when an opponent stone sits in the house.
export function evaluateCalls(state) {
  const mine = stonesInHouse(state, state.turn);
  const theirs = stonesInHouse(state, state.turn === 'red' ? 'blue' : 'red');
  const guardUp = state.stones.some(
    (s) => !s.out && s.team === state.turn && s.y > HOUSE.y + HOUSE.r && s.y < FAR_HOG_Y,
  );
  const weights = { draw: 30, takeout: 20, guard: 18, freeze: 10 };
  if (mine.length > 0) weights.freeze += 36; // 46: a friendly stone to freeze to
  if (theirs.length > 0) weights.takeout += 4; // 24: their stone to remove
  if (mine.length === 0 && theirs.length === 0) weights.draw += 6;
  if (guardUp) weights.guard += 4;
  if (state.stonesThrown >= 12) weights.draw += 4; // late in the end: draw for shot
  return weights;
}

export function bestCall(state) {
  const w = evaluateCalls(state);
  let best = CALLS[0];
  for (const c of CALLS) if (w[c] > w[best]) best = c;
  return best;
}

export function setCall(state, call) {
  state.call = call;
  state.callWeights = evaluateCalls(state);
  const lines = state.turn === 'red' ? MARA_LINES[call] : IVAN_LINES[call];
  state.callLine = Array.isArray(lines) ? pick(state.rng, lines) : lines;
  state.phase = 'aim';
  state.countdown = CALL_COUNTDOWN;
}

// Where each call aims, and how hard. Freeze aims at the near side of a
// friendly stone in the house so the thrown stone stops touching it.
export function planThrow(state, call) {
  const target = { x: HOUSE.x, y: HOUSE.y };
  let speed = WEIGHTS.draw;
  let handle = 1;
  const mine = stonesInHouse(state, state.turn);
  const theirs = stonesInHouse(state, state.turn === 'red' ? 'blue' : 'red');
  if (call === 'draw') {
    target.x = HOUSE.x + (mine.length % 2 === 0 ? -14 : 18);
    target.y = HOUSE.y - 6;
    speed = WEIGHTS.draw;
  } else if (call === 'guard') {
    target.x = HOUSE.x + (state.stonesThrown % 2 === 0 ? -52 : 52);
    target.y = 296;
    speed = WEIGHTS.guard;
  } else if (call === 'takeout' && theirs.length > 0) {
    const t = theirs[0];
    target.x = t.x;
    target.y = t.y;
    speed = WEIGHTS.takeout;
  } else if (call === 'freeze' && mine.length > 0) {
    const t = mine[0];
    // Aim at the point 2 stone radii in front of the friendly stone,
    // on the line from the hack, so we stop nose to nose with it.
    const dx = t.x - HACK.x;
    const dy = t.y - HACK.y;
    const d = Math.hypot(dx, dy);
    const ux = dx / d;
    const uy = dy / d;
    target.x = t.x - ux * 2 * 13;
    target.y = t.y - uy * 2 * 13;
    const dist = Math.hypot(target.x - HACK.x, target.y - HACK.y);
    speed = speedForDistance(dist) * 1.01;
  }
  handle = target.x < HACK.x ? 1 : -1;
  return { target, speed, handle };
}

// Simulate a throw in a sandbox copy of the stones and report where the
// delivered stone stops. The autopilot tries a few aim offsets and keeps
// the one that lands closest to its target — the aim is earned from the
// same physics the game plays with.
export function simulateThrow(state, plan, aimOffsetX) {
  const stones = state.stones.map((s) => ({ ...s, trail: [] }));
  const stone = makeStone(state.turn, HACK.x, HACK.y);
  stone.thrown = true;
  stone.handle = plan.handle;
  const tx = plan.target.x + aimOffsetX;
  const ty = plan.target.y;
  const dx = tx - HACK.x;
  const dy = ty - HACK.y;
  const d = Math.hypot(dx, dy);
  stone.vx = (dx / d) * plan.speed;
  stone.vy = (dy / d) * plan.speed;
  stone.moving = true;
  stones.push(stone);
  const dt = 1 / 120;
  for (let step = 0; step < 1200 && anyMoving(stones); step++) {
    stepWorld(stones, dt, null);
  }
  for (const s of stones) if (s.thrown) applyLineRules(s);
  return { stone, stones };
}

export function autopilotThrow(state) {
  const call = state.call || bestCall(state);
  if (!state.call) setCall(state, call);
  const plan = planThrow(state, call);
  let best = null;
  for (const off of [-60, -45, -30, -15, 0, 15, 30, 45, 60]) {
    const sim = simulateThrow(state, plan, off);
    if (sim.stone.out) continue;
    const err = Math.hypot(sim.stone.x - plan.target.x, sim.stone.y - plan.target.y);
    if (!best || err < best.err) best = { err, off };
  }
  // Refine around the best coarse offset: aim within a few pixels.
  if (best) {
    for (const off of [best.off - 7, best.off + 7]) {
      const sim = simulateThrow(state, plan, off);
      if (sim.stone.out) continue;
      const err = Math.hypot(sim.stone.x - plan.target.x, sim.stone.y - plan.target.y);
      if (err < best.err) best = { err, off };
    }
  }
  const aimOffsetX = best ? best.off : 0;
  const stone = makeStone(state.turn, HACK.x, HACK.y);
  stone.thrown = true;
  stone.handle = plan.handle;
  const tx = plan.target.x + aimOffsetX;
  const ty = plan.target.y;
  const dx = tx - HACK.x;
  const dy = ty - HACK.y;
  const d = Math.hypot(dx, dy);
  stone.vx = (dx / d) * plan.speed;
  stone.vy = (dy / d) * plan.speed;
  stone.moving = true;
  state.stones.push(stone);
  state.pendingThrow = stone;
  state.phase = 'sliding';
  state.stonesThrown += 1;
  state.totalThrown += 1;
  state.stats[call === 'takeout' ? 'takeouts' : call === 'guard' ? 'guards' : call === 'freeze' ? 'freezes' : 'draws'] += 1;
  const skip = state.turn === 'red' ? 'Mara' : 'Ivan';
  state.shotLog.unshift(`${skip} — ${call} (${Math.round(plan.speed)} wt)`);
  if (state.shotLog.length > 4) state.shotLog.pop();
  return stone;
}

// The player throws by dragging from the hack: drag direction is the aim,
// drag length is the weight. Release delivers the stone.
export function playerThrow(state, aimX, aimY, weight) {
  const call = state.call || 'draw';
  const stone = makeStone(state.turn, HACK.x, HACK.y);
  stone.thrown = true;
  stone.handle = aimX < HACK.x ? 1 : -1;
  const dx = aimX - HACK.x;
  const dy = aimY - HACK.y;
  const d = Math.hypot(dx, dy) || 1;
  stone.vx = (dx / d) * weight;
  stone.vy = (dy / d) * weight;
  stone.moving = true;
  state.stones.push(stone);
  state.pendingThrow = stone;
  state.phase = 'sliding';
  state.stonesThrown += 1;
  state.totalThrown += 1;
  state.stats[call === 'takeout' ? 'takeouts' : call === 'guard' ? 'guards' : call === 'freeze' ? 'freezes' : 'draws'] += 1;
  state.shotLog.unshift(`Mara — ${call} (${Math.round(weight)} wt)`);
  if (state.shotLog.length > 4) state.shotLog.pop();
  return stone;
}

export function finishEnd(state) {
  const result = scoreEnd(state.stones);
  state.score.red += result.red;
  state.score.blue += result.blue;
  state.endsDone.push({ end: state.end, red: result.red, blue: result.blue });
  state.lastScored = result;
  // A steal: the team without the hammer scores.
  if (result.winner && result.winner !== state.hammer) state.stats.steals += 1;
  state.endCard = {
    title: `END ${state.end} SCORED`,
    line:
      result.red + result.blue === 0
        ? 'Blank end — no score, hammer stays.'
        : result.winner === 'red'
          ? `EMBER +${result.red} — ${result.red === 1 ? 'one' : result.red} on the button.`
          : `FROST +${result.blue} — ${result.blue === 1 ? 'one' : result.blue} on the button.`,
  };
  // Hammer goes to the team that did not score; on a blank it stays.
  if (result.winner) state.hammer = result.winner === 'red' ? 'blue' : 'red';
  state.phase = 'scoring';
  state.message = state.endCard.line;
}

export function nextEnd(state) {
  if (state.end >= ENDS) {
    state.phase = 'matchEnd';
    const winner = state.score.red === state.score.blue ? null : state.score.red > state.score.blue ? 'red' : 'blue';
    state.endCard = {
      title: 'MATCH OVER',
      line: winner
        ? `${winner === 'red' ? 'EMBER' : 'FROST'} wins ${state.score.red}–${state.score.blue} under the lanterns.`
        : `Dead level ${state.score.red}–${state.score.blue} — an extra end under the lanterns.`,
    };
    state.message = state.endCard.line;
    return;
  }
  state.end += 1;
  state.stones = [];
  state.stonesThrown = 0;
  state.turn = state.hammer;
  state.phase = 'call';
  state.call = null;
  state.callLine = '';
  state.countdown = CALL_COUNTDOWN;
  state.endCard = null;
  state.message = `End ${state.end} — ${state.turn === 'red' ? 'EMBER' : 'FROST'} holds the hammer. Pick a call.`;
}

// Advance one turn after the sliding stone has come to rest.
export function afterSlide(state) {
  for (const s of state.stones) applyLineRules(s);
  if (state.stonesThrown >= STONES_PER_END) {
    finishEnd(state);
    return;
  }
  state.turn = state.turn === 'red' ? 'blue' : 'red';
  state.phase = 'call';
  state.call = null;
  state.callLine = '';
  state.countdown = CALL_COUNTDOWN;
  state.message = `End ${state.end} — ${state.turn === 'red' ? 'EMBER' : 'FROST'} to throw. Pick a call.`;
}

// One tick of the match clock. Returns nothing; the loop in main.js calls
// this, then renders.
export function tick(state, dt) {
  state.time += dt;
  if (state.phase === 'call') {
    state.countdown -= dt;
    if (state.countdown <= 0) {
      // Out of time: the skip decides for you.
      setCall(state, bestCall(state));
    }
  }
  if (state.phase === 'sliding') {
    const stone = state.pendingThrow;
    stepWorld(state.stones, dt, state.sweeping && stone ? stone : null);
    if (state.sweeping) state.stats.sweeps += 1;
    if (!anyMoving(state.stones)) afterSlide(state);
  }
  // After a scored end the match waits for a keypress — unless the
  // autopilot is playing, in which case it moves on by itself.
  if (state.phase === 'scoring' && state.autopilot) {
    state._scoreWait = (state._scoreWait || 0) + dt;
    if (state._scoreWait > 1.2) {
      state._scoreWait = 0;
      nextEnd(state);
    }
  }
  // The AI rival and the autopilot throw on their own, shortly after the
  // call phase opens for them.
  if (state.phase === 'call' && (state.turn === 'blue' || state.autopilot)) {
    state._aiWait = (state._aiWait || 0) + dt;
    if (state._aiWait > 0.9) {
      state._aiWait = 0;
      autopilotThrow(state);
    }
  }
}

// Checklist state, computed from the real match: every tick is earned.
export function checklistState(state) {
  const done = {
    'first-blood': state.score.red + state.score.blue > 0,
    guard: state.stats.guards > 0,
    freeze: state.stats.freezes > 0,
    takeout: state.stats.takeouts > 0,
    steal: state.stats.steals > 0,
    finish: state.phase === 'matchEnd',
  };
  return CHECKLIST.map((item) => ({ ...item, done: !!done[item.id] }));
}
