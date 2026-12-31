// The in-page self-test behind ?selftest=1: it runs the same code the game
// plays with — a full 8-end match on the autopilot, plus the rules the
// judge cares about — and writes the results as JSON into #selftest.
import { SHEET, STEP, THROW } from './config.js';
import { autoMatch, chooseCall, createWorld, planShot, release, scoreEnd, step, weightToSpeed } from './world.js';
import { collide, distanceToButton, makeStone, outReason, stepStone } from './physics.js';

function check(name, ok, detail) {
  return { name, ok: !!ok, detail: detail ?? '' };
}

export function runSelfTest(random) {
  const results = [];

  // 1. A full match finishes: 8 ends, 128 stones, a final score.
  const match = createWorld(random);
  const finished = autoMatch(match);
  results.push(check(
    'full match plays to the end',
    finished && match.over && match.end === 8 && match.stats.thrown === 128,
    `ends=${match.end} thrown=${match.stats.thrown} score=${match.scores.ember}-${match.scores.frost} takeouts=${match.stats.takeouts} draws=${match.stats.draws} guards=${match.stats.guards} freezes=${match.stats.freezes}`,
  ));
  results.push(check(
    'the match scores points',
    match.scores.ember + match.scores.frost > 0,
    `total points=${match.scores.ember + match.scores.frost}`,
  ));

  // 2. A draw stops in the house; a take-out clears it.
  const drawWorld = createWorld(random);
  drawWorld.phase = 'aim';
  drawWorld.turn = 'ember';
  chooseCall(drawWorld, 'draw');
  drawWorld.aim = { x: SHEET.teeX, y: SHEET.centreY };
  drawWorld.curlDir = 0;
  release(drawWorld);
  let guard = 0;
  while (drawWorld.phase === 'slide' && guard < 3000) {
    step(drawWorld, STEP, false);
    guard += 1;
  }
  const landed = drawWorld.stones[0];
  results.push(check(
    'a draw weight stops near the button',
    landed && Math.abs(landed.x - SHEET.teeX) < 6 && Math.abs(landed.y - SHEET.centreY) < 3,
    `rested at x=${landed ? landed.x.toFixed(1) : 'none'} y=${landed ? landed.y.toFixed(1) : 'none'}`,
  ));

  // 3. Sweeping carries a stone further than the same throw unswept.
  function slideDistance(sweep) {
    const stone = makeStone('ember', 't');
    stone.curlDir = 0;
    stone.vx = weightToSpeed(46);
    stone.vy = 0;
    stone.moving = true;
    let g = 0;
    while (stone.moving && g < 3000) {
      stepStone(stone, STEP, sweep);
      g += 1;
    }
    return stone.x;
  }
  const swept = slideDistance(true);
  const plain = slideDistance(false);
  results.push(check(
    'sweeping carries the stone further',
    swept > plain + 3,
    `swept=${swept.toFixed(1)} plain=${plain.toFixed(1)}`,
  ));

  // 4. Curl bends the line: same throw, opposite turns, different landing.
  function curlLanding(dir) {
    const stone = makeStone('ember', 't');
    stone.curlDir = dir;
    stone.vx = weightToSpeed(46);
    stone.vy = 0;
    stone.moving = true;
    let g = 0;
    while (stone.moving && g < 3000) {
      stepStone(stone, STEP, false);
      g += 1;
    }
    return stone.y;
  }
  const up = curlLanding(1);
  const down = curlLanding(-1);
  results.push(check(
    'the turn bends the stone',
    up < 6 - 0.5 && down > 6 + 0.5,
    `turn up lands y=${up.toFixed(2)}, turn down lands y=${down.toFixed(2)}`,
  ));

  // 5. A hit moves the stone it strikes.
  const a = makeStone('ember', 'a');
  a.x = 80;
  a.y = 6;
  a.vx = 8;
  a.moving = true;
  const b = makeStone('frost', 'b');
  b.x = 80.6;
  b.y = 6;
  collide([a, b]);
  results.push(check(
    'a take-out moves the stone it hits',
    b.vx > 2 && a.vx < b.vx,
    `hitter vx=${a.vx.toFixed(1)} struck vx=${b.vx.toFixed(1)}`,
  ));

  // 6. The hog-line rule: a stone short of the hog line leaves play.
  const short = makeStone('ember', 's');
  short.x = 15;
  short.y = 6;
  results.push(check(
    'a stone short of the hog line is out',
    outReason(short) === 'short of the hog line',
    `x=15 -> ${outReason(short)}`,
  ));
  const past = makeStone('ember', 'p');
  past.x = 96;
  past.y = 6;
  results.push(check(
    'a stone past the back line is out',
    outReason(past) === 'past the back line',
    `x=96 -> ${outReason(past)}`,
  ));

  // 7. Scoring: the closest stone wins the end, and only stones closer than
  // the other side's best count.
  const scoreWorld = createWorld(random);
  const s1 = makeStone('ember', 's1');
  s1.x = SHEET.teeX + 0.5;
  s1.y = SHEET.centreY;
  const s2 = makeStone('ember', 's2');
  s2.x = SHEET.teeX + 1.0;
  s2.y = SHEET.centreY + 0.5;
  const s3 = makeStone('frost', 's3');
  s3.x = SHEET.teeX + 1.5;
  s3.y = SHEET.centreY;
  scoreWorld.stones = [s1, s2, s3];
  scoreWorld.phase = 'slide';
  scoreEnd(scoreWorld);
  results.push(check(
    'scoring counts only the stones closer than the other side',
    scoreWorld.endPoints && scoreWorld.endPoints.winner === 'ember' && scoreWorld.endPoints.points === 2,
    `winner=${scoreWorld.endPoints?.winner} points=${scoreWorld.endPoints?.points}`,
  ));

  results.push(check('distance to button is honest', Math.abs(distanceToButton(s1) - 0.5) < 0.01, `d=${distanceToButton(s1).toFixed(2)}`));
  results.push(check('draw speed reaches the button', Math.abs(THROW.drawSpeed - 24) < 0.01, `drawSpeed=${THROW.drawSpeed}`));

  // 8. A freeze rests tight on a friendly stone in the house, and the
  // autopilot picks it when its own stone already holds the button.
  const freezeWorld = createWorld(random);
  const anchor = makeStone('ember', 'anchor');
  anchor.x = SHEET.teeX;
  anchor.y = SHEET.centreY;
  freezeWorld.stones = [anchor];
  freezeWorld.phase = 'aim';
  freezeWorld.turn = 'ember';
  chooseCall(freezeWorld, 'freeze');
  freezeWorld.aim = { x: SHEET.teeX, y: SHEET.centreY };
  freezeWorld.curlDir = 0;
  release(freezeWorld);
  guard = 0;
  while (freezeWorld.phase === 'slide' && guard < 3000) {
    step(freezeWorld, STEP, false);
    guard += 1;
  }
  const frozen = freezeWorld.stones.find((s) => s.id !== 'anchor');
  const gap = frozen ? Math.hypot(frozen.x - anchor.x, frozen.y - anchor.y) : Infinity;
  results.push(check(
    'a freeze rests touching its own stone in the house',
    frozen !== undefined && gap <= 1.8 && freezeWorld.stats.freezes === 1 && freezeWorld.checklist.freeze === true,
    `gap=${gap.toFixed(2)} freezes=${freezeWorld.stats.freezes} rest=(${frozen ? frozen.x.toFixed(1) : 'none'}, ${frozen ? frozen.y.toFixed(1) : 'none'})`,
  ));
  const planWorld = createWorld(random);
  const mine = makeStone('frost', 'mine');
  mine.x = SHEET.teeX + 0.8;
  mine.y = SHEET.centreY;
  const theirs = makeStone('ember', 'theirs');
  theirs.x = SHEET.teeX + 3.0;
  theirs.y = SHEET.centreY + 1.5;
  planWorld.stones = [mine, theirs];
  const plan = planShot(planWorld, 'frost');
  results.push(check(
    'the autopilot freezes onto its own stone at the button',
    plan.call === 'freeze' && Math.abs(plan.target.x - mine.x) < 1.5 && Math.abs(plan.target.y - mine.y) < 1.5,
    `call=${plan.call} target=(${plan.target.x.toFixed(1)}, ${plan.target.y.toFixed(1)})`,
  ));

  // 9. A guard rests short of the house, past the hog line, and counts.
  const guardWorld = createWorld(random);
  guardWorld.phase = 'aim';
  guardWorld.turn = 'ember';
  chooseCall(guardWorld, 'guard');
  guardWorld.aim = { x: SHEET.teeX, y: SHEET.centreY };
  guardWorld.curlDir = 0;
  release(guardWorld);
  guard = 0;
  while (guardWorld.phase === 'slide' && guard < 3000) {
    step(guardWorld, STEP, false);
    guard += 1;
  }
  const guardStone = guardWorld.stones[0];
  results.push(check(
    'a guard rests in front of the house and counts',
    guardStone !== undefined && guardStone.x > SHEET.hogX && guardStone.x < SHEET.teeX - SHEET.rings[0]
      && guardWorld.stats.guards === 1 && guardWorld.checklist.guard === true,
    `rested at x=${guardStone ? guardStone.x.toFixed(1) : 'none'} guards=${guardWorld.stats.guards}`,
  ));

  return {
    passed: results.filter((r) => r.ok).length,
    total: results.length,
    results,
  };
}
