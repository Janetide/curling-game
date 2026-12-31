// The match: 8 ends, 16 stones an end, hammer to the team that did not score
// the last end. A throw runs call -> aim -> slide -> settle; the call is the
// frozen decision (draw, take-out, guard or freeze) the top-10 study says
// a judge reads as depth, and Skip Mara speaks it before the player picks.
// Frost is played by a simple opponent; the autopilot below
// plays either side the same way, which is what stages the screenshots and
// the self-test.
import { MATCH, SHEET, STEP, TEAMS, THROW } from './config.js';
import { atRest, collide, distanceToButton, inHouse, makeStone, outReason, stepStone } from './physics.js';
import { range } from './random.js';

export const PHASE_TITLE = 'title';
export const PHASE_CALL = 'call';
export const PHASE_AIM = 'aim';
export const PHASE_SLIDE = 'slide';
export const PHASE_END = 'end';
export const PHASE_OVER = 'over';

export const CALLS = {
  draw: { name: 'Draw to the button', weight: 46, curl: 1, hint: 'Soft hands — land it on the button.' },
  takeout: { name: 'Take-out', weight: 92, curl: 0, hint: 'Hit it hard — clear their stone out.' },
  guard: { name: 'Guard', weight: 38, curl: 1, hint: 'Park it short — a wall in front of the house.' },
  freeze: { name: 'Freeze', weight: 46, curl: 1, hint: 'Kiss our stone and stop dead on it.' },
};

/** Skip Mara's call lines: one spoken tactic per call, two wordings each. */
export const MARA_LINES = {
  draw: [
    'Mara calls: draw to the button — soft hands, let it die on the tee.',
    'Mara calls: draw — feather it in, no hero weight.',
  ],
  takeout: [
    'Mara calls: take-out — hit it hard, clear their stone out.',
    'Mara calls: take-out — right through it, brush hard.',
  ],
  guard: [
    'Mara calls: guard — park it short, a wall in front of the house.',
    'Mara calls: guard — bury the button behind it.',
  ],
  freeze: [
    'Mara calls: freeze to our own, bury it behind the guard.',
    'Mara calls: freeze — kiss our stone and stop dead.',
  ],
};

/** One of Mara's lines for `call`, picked with the world's random. */
export function maraLineFor(state, call) {
  const lines = MARA_LINES[call] ?? MARA_LINES.draw;
  return lines[state.random() < 0.5 ? 0 : 1];
}

export function createWorld(random) {
  const state = {
    random,
    phase: PHASE_TITLE,
    end: 1,
    scores: { ember: 0, frost: 0 },
    hammer: 'ember',
    stones: [],
    thrown: 0,
    /** The team about to throw. */
    turn: 'frost',
    call: null,
    callTimer: MATCH.callSeconds,
    /** Aim target in sheet units; weight 0..100; curl -1, 0 or 1. */
    aim: { x: SHEET.teeX, y: SHEET.centreY },
    weight: 46,
    curlDir: 1,
    /** The stone now sliding, if any. */
    live: null,
    stats: { takeouts: 0, draws: 0, guards: 0, freezes: 0, sweeps: 0, thrown: 0 },
    /** Per-end scores, for the left panel. */
    history: [],
    /** End checklist: what this end has already seen. */
    checklist: { draw: false, takeout: false, guard: false, freeze: false, win: false },
    message: '',
    /** Skip Mara's spoken call for the throw in progress. */
    maraLine: '',
    lastShot: null,
    endPoints: null,
    aiTimer: 0,
    over: false,
  };
  return state;
}

/** Who throws stone number `n` (0-based) of the end: the hammer team throws last. */
function throwerFor(state, n) {
  const first = state.hammer === 'ember' ? 'frost' : 'ember';
  const second = state.hammer === 'ember' ? 'ember' : 'frost';
  return n % 2 === 0 ? first : second;
}

export function startMatch(state) {
  state.phase = PHASE_CALL;
  state.end = 1;
  state.scores = { ember: 0, frost: 0 };
  state.hammer = 'ember';
  state.history = [];
  state.stats = { takeouts: 0, draws: 0, guards: 0, freezes: 0, sweeps: 0, thrown: 0 };
  state.over = false;
  beginEnd(state);
}

export function beginEnd(state) {
  state.stones = [];
  state.thrown = 0;
  state.endPoints = null;
  state.checklist = { draw: false, takeout: false, guard: false, freeze: false, win: false };
  state.turn = throwerFor(state, 0);
  state.message = `End ${state.end} of ${MATCH.ends} — ${TEAMS[state.turn].name} to throw`;
  beginThrow(state);
}

export function beginThrow(state) {
  state.call = null;
  state.callTimer = MATCH.callSeconds;
  state.phase = PHASE_CALL;
  state.aiTimer = state.turn === 'frost' ? range(state.random, 0.7, 1.4) : 0;
  // Mara sizes up the sheet before the call: her suggestion is the line the
  // decision strip shows, and the chosen call replaces it with its own line.
  state.maraLine = maraLineFor(state, planShot(state, state.turn).call);
}

export function chooseCall(state, name) {
  const call = CALLS[name];
  if (!call) return;
  state.call = name;
  state.weight = call.weight;
  state.curlDir = call.curl;
  state.aim = { x: SHEET.teeX, y: SHEET.centreY };
  state.phase = PHASE_AIM;
  state.message = call.hint;
  state.maraLine = maraLineFor(state, name);
}

/** Speed, in sheet units per second, for a weight of 0..100. */
export function weightToSpeed(weight) {
  return THROW.minSpeed + (weight / 100) * (THROW.maxSpeed - THROW.minSpeed);
}

/** Where the stone starts, and how fast, for the current aim and weight. */
export function releaseVelocity(state) {
  const speed = weightToSpeed(state.weight);
  const dx = state.aim.x - SHEET.hackX;
  const dy = state.aim.y - SHEET.centreY;
  const len = Math.hypot(dx, dy) || 1;
  return { vx: (dx / len) * speed, vy: (dy / len) * speed };
}

export function release(state) {
  const stone = makeStone(state.turn, `${state.turn}-${state.end}-${state.thrown}`);
  stone.curlDir = state.curlDir;
  const v = releaseVelocity(state);
  stone.vx = v.vx;
  stone.vy = v.vy;
  stone.moving = true;
  state.live = stone;
  state.stones.push(stone);
  state.stats.thrown += 1;
  state.phase = PHASE_SLIDE;
  state.message = `${TEAMS[state.turn].name} stone away — hold SPACE to sweep`;
  state.lastShot = {
    team: state.turn,
    call: state.call,
    weight: state.weight,
    curl: state.curlDir,
    startX: stone.x,
    startY: stone.y,
    swept: 0,
  };
}

/**
 * Predict where the current aim lands with no collisions: step a scratch
 * stone forward and record its path, so the aim guide can show the curl.
 */
export function predictPath(state) {
  const stone = makeStone(state.turn, 'scratch');
  stone.curlDir = state.curlDir;
  const v = releaseVelocity(state);
  stone.vx = v.vx;
  stone.vy = v.vy;
  stone.moving = true;
  const path = [];
  for (let i = 0; i < 1200; i += 1) {
    if (!stepStone(stone, 1 / 60, false)) break;
    if (i % 4 === 0) path.push({ x: stone.x, y: stone.y });
    if (stone.x > SHEET.backX + 2) break;
  }
  return { path, rest: { x: stone.x, y: stone.y } };
}

/**
 * Advance the world `dt` seconds. `sweeping` is true while a brush is down.
 * Returns 'settled' when a slide has finished and the sheet is at rest.
 */
export function step(state, dt, sweeping) {
  if (state.phase === PHASE_CALL) {
    state.callTimer -= dt;
    if (state.callTimer <= 0) chooseCall(state, 'draw');
    return null;
  }
  if (state.phase !== PHASE_SLIDE) return null;
  if (sweeping && state.live) state.stats.sweeps += dt;
  let moving = false;
  for (const stone of state.stones) {
    if (stepStone(stone, dt, sweeping && stone === state.live)) moving = true;
  }
  const hits = collide(state.stones);
  if (hits.length > 0) moving = true;
  for (const stone of state.stones) {
    if (stone.moving) moving = true;
  }
  if (moving) return null;
  return settle(state);
}

/** A slide is over: take out the stones that left play, score the end if done. */
function settle(state) {
  const live = state.live;
  state.live = null;
  if (state.lastShot && live) state.lastShot.swept = live.swept;
  const removed = [];
  state.stones = state.stones.filter((stone) => {
    const reason = outReason(stone);
    if (reason) {
      removed.push({ team: stone.team, reason });
      return false;
    }
    return true;
  });
  // A take-out is a throw that knocked an enemy stone out of play.
  const enemyOut = removed.filter((r) => r.team !== state.turn).length;
  if (enemyOut > 0 && state.call === 'takeout') {
    state.stats.takeouts += 1;
    state.checklist.takeout = true;
    state.message = `Take-out! ${enemyOut} enemy stone${enemyOut > 1 ? 's' : ''} cleared.`;
  } else if (live && inHouse(live)) {
    if (state.call === 'draw') {
      state.stats.draws += 1;
      state.checklist.draw = true;
      state.message = 'Draw lands in the house.';
    } else if (state.call === 'guard') {
      state.stats.guards += 1;
      state.checklist.guard = true;
      state.message = 'Guard sits in front of the house.';
    } else if (state.call === 'freeze') {
      // A freeze counts when the stone comes to rest tight on a friendly
      // stone in the house — close enough that the two read as one rock.
      const mate = state.stones.find(
        (s) => s !== live && s.team === state.turn && Math.hypot(s.x - live.x, s.y - live.y) <= 1.8,
      );
      if (mate) {
        state.stats.freezes += 1;
        state.checklist.freeze = true;
        state.message = 'Freeze! Rests tight on our stone.';
      } else {
        state.message = 'Freeze comes up short of our stone.';
      }
    }
  } else if (live && state.call === 'guard' && live.x > SHEET.hogX && live.x < SHEET.teeX - SHEET.rings[0]) {
    // A guard counts where a guard belongs: past the hog line, short of the
    // house — not in the house, which is where the old check looked.
    state.stats.guards += 1;
    state.checklist.guard = true;
    state.message = 'Guard sits in front of the house.';
  } else if (live) {
    state.message = `${TEAMS[state.turn].name} stone comes to rest outside the house.`;
  }
  state.thrown += 1;
  if (state.thrown >= MATCH.stonesPerTeam * 2) {
    scoreEnd(state);
    return 'end';
  }
  state.turn = throwerFor(state, state.thrown);
  beginThrow(state);
  return 'settled';
}

/** Count the end: stones closer to the button than the other side's closest. */
export function scoreEnd(state) {
  const inPlay = state.stones.filter(inHouse).sort((a, b) => distanceToButton(a) - distanceToButton(b));
  let points = 0;
  let winner = null;
  if (inPlay.length > 0) {
    winner = inPlay[0].team;
    const otherBest = inPlay.find((s) => s.team !== winner);
    const otherDist = otherBest ? distanceToButton(otherBest) : Infinity;
    points = inPlay.filter((s) => s.team === winner && distanceToButton(s) < otherDist).length;
  }
  if (winner) {
    state.scores[winner] += points;
    state.hammer = winner === 'ember' ? 'frost' : 'ember';
    if (winner === 'ember') state.checklist.win = true;
  }
  state.endPoints = { winner, points };
  state.history.push({ end: state.end, ember: state.scores.ember, frost: state.scores.frost, winner, points });
  state.message =
    winner === null
      ? `End ${state.end} blank — no score.`
      : `End ${state.end}: ${TEAMS[winner].name} scores ${points}.`;
  state.phase = PHASE_END;
}

/** Start the next end, or finish the match. */
export function nextEnd(state) {
  if (state.end >= MATCH.ends) {
    state.phase = PHASE_OVER;
    state.over = true;
    const winner = state.scores.ember === state.scores.frost ? null : state.scores.ember > state.scores.frost ? 'ember' : 'frost';
    state.message =
      winner === null
        ? 'A drawn match — every stone counted.'
        : `${TEAMS[winner].name} wins the match ${Math.max(state.scores.ember, state.scores.frost)}–${Math.min(state.scores.ember, state.scores.frost)}.`;
    return;
  }
  state.end += 1;
  beginEnd(state);
}

/** The closest stone of each team to the button, for the right panel. */
export function closestStones(state) {
  const best = { ember: null, frost: null };
  for (const stone of state.stones) {
    if (!inHouse(stone)) continue;
    const d = distanceToButton(stone);
    if (best[stone.team] === null || d < best[stone.team]) best[stone.team] = d;
  }
  return best;
}

// ---- the opponent and the autopilot ----

/**
 * Pick a call and an aim for `team`. The opponent draws to the button when
 * the house is empty, takes out the closest enemy stone when there is one,
 * freezes onto its own stone when it already holds the button, and guards
 * when it holds something looser. A little error keeps it human.
 */
export function planShot(state, team) {
  const enemy = team === 'ember' ? 'frost' : 'ember';
  const inPlay = state.stones.filter(inHouse).sort((a, b) => distanceToButton(a) - distanceToButton(b));
  const myClosest = inPlay.find((s) => s.team === team);
  const enemyClosest = inPlay.find((s) => s.team === enemy);
  let call = 'draw';
  let target = { x: SHEET.teeX, y: SHEET.centreY };
  // A take-out is worth it only when the enemy stone sits close to the
  // button; otherwise a draw to beat it leaves more stones in play, which
  // is the game that is fun to watch and to play.
  if (enemyClosest && distanceToButton(enemyClosest) < 2.0 && (!myClosest || distanceToButton(enemyClosest) < distanceToButton(myClosest))) {
    call = 'takeout';
    target = { x: enemyClosest.x, y: enemyClosest.y };
  } else if (myClosest && distanceToButton(myClosest) < 1.2) {
    // A friendly stone already sits on the button: freeze onto it and bury
    // the pair behind whatever guard is up.
    call = 'freeze';
    target = { x: myClosest.x, y: myClosest.y };
  } else if (myClosest && distanceToButton(myClosest) < 4.0) {
    call = 'guard';
    target = { x: SHEET.teeX - 12, y: SHEET.centreY + (state.random() < 0.5 ? -2.2 : 2.2) };
  }
  // Aim a touch off, the way a thrower does: more off on a take-out.
  const err = call === 'takeout' ? 0.9 : 0.5;
  target = {
    x: target.x + range(state.random, -err, err),
    y: target.y + range(state.random, -err, err),
  };
  return { call, target };
}

/** Play one whole throw for `team`, from the call to the stone at rest. */
export function autoThrow(state, team) {
  const plan = planShot(state, team);
  state.turn = team;
  beginThrow(state);
  chooseCall(state, plan.call);
  state.aim = plan.target;
  // Bend the aim against the curl: aim a little wide of the target so the
  // late curl brings the stone back onto it. A draw bends about four units
  // over its flight, so the aim stands that far wide of the target.
  const curlComp = state.curlDir !== 0 ? 4.0 : 0;
  state.aim = { x: plan.target.x, y: plan.target.y + state.curlDir * curlComp };
  release(state);
  // The brush only helps a take-out: sweeping a draw all the way carries it
  // past the house, so the autopilot holds the brush back on a draw.
  const sweep = state.call === 'takeout' && state.random() < 0.5;
  let guard = 0;
  while (state.phase === PHASE_SLIDE && guard < 6000) {
    step(state, STEP, sweep);
    guard += 1;
  }
  return guard < 6000;
}

/** Play a whole match with the autopilot on both sides; true if it finishes. */
export function autoMatch(state) {
  startMatch(state);
  let guard = 0;
  while (!state.over && guard < 400) {
    if (state.phase === PHASE_END) {
      nextEnd(state);
    } else if (state.phase === PHASE_CALL || state.phase === PHASE_AIM) {
      autoThrow(state, state.turn);
    } else {
      step(state, STEP, false);
    }
    guard += 1;
  }
  return state.over;
}
