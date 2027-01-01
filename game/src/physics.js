// Stone physics: friction, curl, sweeping, collisions, hog/back-line rules.
// All in canvas pixels and seconds; pure functions over stone objects so
// the self-test and the autopilot can simulate throws without a canvas.
import {
  STONE_R, SHEET, HOUSE, BACK_LINE_Y, FAR_HOG_Y,
  FRICTION, SWEEP_FRICTION, CURL_ACCEL, SWEEP_CURL, STOP_SPEED,
} from './config.js';

export function makeStone(team, x, y) {
  return {
    team, x, y, vx: 0, vy: 0, r: STONE_R,
    moving: false, thrown: false, swept: false,
    handle: 1, // +1 curls one way, -1 the other
    trail: [], // brush trail points while sweeping
    out: false, outReason: null,
  };
}

// One physics step. `sweeping` is true while a brush is on the ice ahead
// of this stone: it cuts friction (stone runs further) and halves curl
// (stone runs straighter). Curl bends the stone sideways, perpendicular
// to travel, in the direction of the handle.
export function stepStone(stone, dt, sweeping) {
  if (!stone.moving) return;
  const speed = Math.hypot(stone.vx, stone.vy);
  if (speed <= STOP_SPEED) {
    stone.vx = 0;
    stone.vy = 0;
    stone.moving = false;
    return;
  }
  const nx = stone.vx / speed;
  const ny = stone.vy / speed;
  const friction = FRICTION * (sweeping ? SWEEP_FRICTION : 1);
  stone.vx -= nx * friction * dt;
  stone.vy -= ny * friction * dt;
  // Curl: lateral acceleration, scaled by how fast the stone is going.
  const curl = CURL_ACCEL * (sweeping ? SWEEP_CURL : 1) * (speed / 145) * stone.handle;
  stone.vx += -ny * curl * dt;
  stone.vy += nx * curl * dt;
  stone.x += stone.vx * dt;
  stone.y += stone.vy * dt;
  if (sweeping) {
    stone.swept = true;
    stone.trail.push({ x: stone.x, y: stone.y });
    if (stone.trail.length > 90) stone.trail.shift();
  }
  // Side walls: a stone kisses the boards and loses its sideways speed.
  if (stone.x < SHEET.x + stone.r) { stone.x = SHEET.x + stone.r; stone.vx = Math.abs(stone.vx) * 0.3; }
  if (stone.x > SHEET.x + SHEET.w - stone.r) { stone.x = SHEET.x + SHEET.w - stone.r; stone.vx = -Math.abs(stone.vx) * 0.3; }
  if (Math.hypot(stone.vx, stone.vy) <= STOP_SPEED) {
    stone.vx = 0;
    stone.vy = 0;
    stone.moving = false;
  }
}

// Equal-mass elastic collision between two stones: swap the velocity
// components along the line of centres, then push the overlap apart.
export function collide(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const min = a.r + b.r;
  if (dist >= min || dist === 0) return false;
  const nx = dx / dist;
  const ny = dy / dist;
  const overlap = (min - dist) / 2;
  a.x -= nx * overlap;
  a.y -= ny * overlap;
  b.x += nx * overlap;
  b.y += ny * overlap;
  const rvx = b.vx - a.vx;
  const rvy = b.vy - a.vy;
  const along = rvx * nx + rvy * ny;
  if (along >= 0) return true; // already separating
  const impulse = -along; // equal mass: exchange the normal component
  a.vx -= impulse * nx;
  a.vy -= impulse * ny;
  b.vx += impulse * nx;
  b.vy += impulse * ny;
  if (Math.hypot(a.vx, a.vy) > STOP_SPEED) a.moving = true;
  if (Math.hypot(b.vx, b.vy) > STOP_SPEED) b.moving = true;
  return true;
}

export function stepWorld(stones, dt, sweepingStone) {
  for (const s of stones) {
    if (!s.out) stepStone(s, dt, sweepingStone === s);
  }
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      const a = stones[i];
      const b = stones[j];
      if (!a.out && !b.out) collide(a, b);
    }
  }
}

export function anyMoving(stones) {
  return stones.some((s) => !s.out && s.moving);
}

// A stone that stops short of the far hog line never counted: remove it.
// A stone that crosses the back line is out of play too.
export function applyLineRules(stone) {
  if (stone.out) return;
  if (stone.thrown && stone.y > FAR_HOG_Y) {
    stone.out = true;
    stone.outReason = 'hog line';
  } else if (stone.y < BACK_LINE_Y) {
    stone.out = true;
    stone.outReason = 'back line';
  }
}

export function distanceToButton(stone) {
  return Math.hypot(stone.x - HOUSE.x, stone.y - HOUSE.y);
}

export function inHouse(stone) {
  return !stone.out && distanceToButton(stone) <= HOUSE.r;
}

// Score one finished end: the team with the stone closest to the button
// scores one for each of its stones closer than the opponent's closest.
export function scoreEnd(stones) {
  const live = stones.filter((s) => !s.out && inHouse(s));
  live.sort((a, b) => distanceToButton(a) - distanceToButton(b));
  if (live.length === 0) return { red: 0, blue: 0, winner: null };
  const winner = live[0].team;
  const loser = winner === 'red' ? 'blue' : 'red';
  const loserBest = live.find((s) => s.team === loser);
  const cutoff = loserBest ? distanceToButton(loserBest) : Infinity;
  const points = live.filter((s) => s.team === winner && distanceToButton(s) < cutoff).length;
  return { red: winner === 'red' ? points : 0, blue: winner === 'blue' ? points : 0, winner };
}

// How far a stone thrown at `speed` from the hack travels on bare ice.
export function travelDistance(speed) {
  return (speed * speed) / (2 * FRICTION);
}

// Speed needed to stop exactly `distance` away on bare ice.
export function speedForDistance(distance) {
  return Math.sqrt(2 * FRICTION * Math.max(0, distance));
}
