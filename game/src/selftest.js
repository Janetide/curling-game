// In-page self-test (?selftest=1): 14 checks on each of seeds 1, 2, 3, 7,
// 42, 99 — including the Freeze call (a freeze rests touching its target
// stone, and the autopilot can pick it) and a full autopilot match that
// plays all 8 ends / 128 stones to the end. Pure logic, no canvas.
import { ENDS, STONES_PER_END, TOTAL_STONES, HACK, HOUSE } from './config.js';
import { makeRng } from './random.js';
import {
  makeStone, stepWorld, anyMoving, applyLineRules, scoreEnd,
  inHouse, distanceToButton,
} from './physics.js';
import {
  createMatch, evaluateCalls, bestCall, planThrow, simulateThrow,
  setCall, autopilotThrow, tick,
} from './world.js';

function runThrow(state, plan, sweep) {
  const sim = simulateThrow(state, plan, 0);
  return sim.stone;
}

function fullMatch(seed) {
  const state = createMatch(seed);
  state.autopilot = true;
  let guard = 0;
  while (state.phase !== 'matchEnd' && guard < 60000) {
    tick(state, 1 / 30);
    guard += 1;
  }
  return { state, guard };
}

export function runSelfTests() {
  const seeds = [1, 2, 3, 7, 42, 99];
  const perSeed = [];
  for (const seed of seeds) {
    const checks = [];
    const check = (name, ok) => checks.push({ name, ok: !!ok });

    // 1. Seeded RNG is deterministic.
    const r1 = makeRng(seed);
    const r2 = makeRng(seed);
    check('rng deterministic', r1() === r2() && r1() === r2());

    // 2. A match is 8 ends.
    const m = createMatch(seed);
    check('match has 8 ends', ENDS === 8);

    // 3. 16 stones an end, 128 in a match.
    check('16 stones per end', STONES_PER_END === 16 && TOTAL_STONES === 128);

    // 4. A draw thrown at draw weight reaches the house.
    const d = createMatch(seed);
    const drawPlan = { target: { x: HOUSE.x, y: HOUSE.y }, speed: 145, handle: 1 };
    const drawn = runThrow(d, drawPlan, false);
    check('draw reaches house', !drawn.out && inHouse(drawn));

    // 5. A stone short of the hog line is removed.
    const h = createMatch(seed);
    const short = makeStone('red', HACK.x, HACK.y);
    short.thrown = true;
    short.vy = -60;
    short.moving = true;
    const stonesH = [short];
    for (let i = 0; i < 1200 && anyMoving(stonesH); i++) stepWorld(stonesH, 1 / 120, null);
    applyLineRules(short);
    check('hog-line stone removed', short.out && short.outReason === 'hog line');

    // 6. A stone past the back line is removed.
    const b = createMatch(seed);
    const fast = makeStone('red', HACK.x, HACK.y);
    fast.thrown = true;
    fast.vy = -400;
    fast.moving = true;
    const stonesB = [fast];
    for (let i = 0; i < 1200 && anyMoving(stonesB); i++) stepWorld(stonesB, 1 / 120, null);
    applyLineRules(fast);
    check('back-line stone removed', fast.out && fast.outReason === 'back line');

    // 7. A collision moves the stone that was hit.
    const c1 = makeStone('red', 640, 300);
    const c2 = makeStone('blue', 640, 200);
    c1.vy = -100;
    c1.moving = true;
    const stonesC = [c1, c2];
    for (let i = 0; i < 600 && anyMoving(stonesC); i++) stepWorld(stonesC, 1 / 120, null);
    check('collision transfers motion', Math.hypot(c2.vx, c2.vy) > 5 || c2.y < 200);

    // 8. Sweeping carries a stone further than bare ice.
    const s1 = createMatch(seed);
    const s2 = createMatch(seed);
    const planS = { target: { x: HOUSE.x, y: HOUSE.y }, speed: 145, handle: 0 };
    const bare = runThrow(s1, planS, false);
    // Same throw, swept the whole way: simulate manually with sweeping on.
    const swept = makeStone('red', HACK.x, HACK.y);
    swept.thrown = true;
    swept.handle = 0;
    swept.vy = -145;
    swept.moving = true;
    const stonesS = [swept];
    for (let i = 0; i < 1200 && anyMoving(stonesS); i++) stepWorld(stonesS, 1 / 120, swept);
    check('sweep extends travel', swept.y < bare.y);

    // 9. Curl bends the stone sideways.
    const cu = createMatch(seed);
    const planC = { target: { x: HOUSE.x, y: HOUSE.y }, speed: 145, handle: 1 };
    const curled = runThrow(cu, planC, false);
    check('curl bends stone', Math.abs(curled.x - HACK.x) > 5);

    // 10. Scoring counts only the stones closer than the opponent's best.
    const sc = [
      makeStone('red', HOUSE.x, HOUSE.y),
      makeStone('red', HOUSE.x + 30, HOUSE.y),
      makeStone('blue', HOUSE.x + 60, HOUSE.y),
    ];
    const scored = scoreEnd(sc);
    check('scoring counts 2-0', scored.red === 2 && scored.blue === 0);

    // 11. A freeze rests touching its target stone — thrown the way the
    // game delivers it, through the autopilot's aim search.
    const f = createMatch(seed);
    const friend = makeStone('red', HOUSE.x - 10, HOUSE.y + 6);
    friend.thrown = true;
    f.stones.push(friend);
    f.turn = 'red';
    setCall(f, 'freeze');
    autopilotThrow(f);
    for (let i = 0; i < 1200 && anyMoving(f.stones); i++) stepWorld(f.stones, 1 / 120, null);
    const frozen = f.stones[f.stones.length - 1];
    const gap = Math.hypot(frozen.x - friend.x, frozen.y - friend.y);
    check('freeze rests touching', !frozen.out && gap >= 22 && gap <= 32);

    // 12. The autopilot can pick freeze when a friendly stone is in the house.
    const a = createMatch(seed);
    const friendA = makeStone('red', HOUSE.x - 10, HOUSE.y + 6);
    friendA.thrown = true;
    a.stones.push(friendA);
    a.turn = 'red';
    const weights = evaluateCalls(a);
    check('freeze weighs 46 with own stone in house', weights.freeze === 46);
    check('autopilot picks freeze', bestCall(a) === 'freeze');

    // 13. A full autopilot match plays 8 ends / 128 stones to the end.
    const { state: full } = fullMatch(seed);
    check(
      'full match: 8 ends, 128 stones',
      full.phase === 'matchEnd' && full.endsDone.length === 8 && full.totalThrown === 128,
    );

    perSeed.push({ seed, checks, passed: checks.filter((c) => c.ok).length, total: checks.length });
  }
  return perSeed;
}

export function selfTestSummary(results) {
  return results.map((r) => `seed ${r.seed}: ${r.passed}/${r.total}`).join(' · ');
}
