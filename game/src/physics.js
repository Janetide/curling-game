// One stone's slide: friction slows it, the turn bends it sideways (more as it
// slows, the way a real stone curls late), and the brush keeps it going
// straighter. Stones are circles in sheet units; a hit swaps velocity along
// the line between their centres, with a little energy lost.
import { SHEET, THROW } from './config.js';

/** A stone at rest on the sheet (or in hand). */
export function makeStone(team, id) {
  return {
    id,
    team,
    x: SHEET.hackX,
    y: SHEET.centreY,
    vx: 0,
    vy: 0,
    /** -1 curls down the sheet, 1 curls up it, 0 runs straight. */
    curlDir: 0,
    moving: false,
    /** Where the brush has been: recent swept positions, for the trail. */
    trail: [],
    /** Seconds spent under the brush this throw. */
    swept: 0,
  };
}

/** True once the stone is barely moving. */
export function atRest(stone) {
  return Math.hypot(stone.vx, stone.vy) < 0.12;
}

/**
 * Advance one stone by `dt` seconds. `sweeping` is true while a brush is on
 * the ice ahead of it. Returns true while it is still moving.
 */
export function stepStone(stone, dt, sweeping) {
  if (!stone.moving) return false;
  const speed = Math.hypot(stone.vx, stone.vy);
  if (speed < 0.12) {
    stone.vx = 0;
    stone.vy = 0;
    stone.moving = false;
    return false;
  }
  const friction = sweeping ? THROW.sweepFriction : THROW.friction;
  const drag = Math.min(speed, friction * dt);
  stone.vx -= (stone.vx / speed) * drag;
  stone.vy -= (stone.vy / speed) * drag;
  // Curl grows as the stone slows: a stone curls most in its last few metres.
  // curlDir 1 bends it toward the top of the sheet, -1 toward the bottom.
  const curl = sweeping ? THROW.sweepCurl : THROW.curl;
  const late = 1 - Math.min(1, Math.hypot(stone.vx, stone.vy) / THROW.drawSpeed);
  stone.vy -= stone.curlDir * curl * (0.35 + 0.65 * late) * dt;
  stone.x += stone.vx * dt;
  stone.y += stone.vy * dt;
  if (sweeping) {
    stone.swept += dt;
    stone.trail.push({ x: stone.x, y: stone.y, age: 0 });
    if (stone.trail.length > 90) stone.trail.shift();
  }
  for (const point of stone.trail) point.age += dt;
  stone.trail = stone.trail.filter((point) => point.age < 2.5);
  return true;
}

/**
 * Resolve every pair of stones that overlap: push them apart and trade the
 * velocity along the line between them. Returns the ids of stones that were
 * hit hard enough to count as a take-out contact.
 */
export function collide(stones) {
  const hits = [];
  const r = SHEET.stoneR * 2;
  for (let i = 0; i < stones.length; i += 1) {
    for (let j = i + 1; j < stones.length; j += 1) {
      const a = stones[i];
      const b = stones[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      if (dist >= r || dist === 0) continue;
      const nx = dx / dist;
      const ny = dy / dist;
      const overlap = (r - dist) / 2;
      a.x -= nx * overlap;
      a.y -= ny * overlap;
      b.x += nx * overlap;
      b.y += ny * overlap;
      const along = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (along >= 0) continue;
      const impulse = (-(1 + THROW.bounce) * along) / 2;
      a.vx -= impulse * nx;
      a.vy -= impulse * ny;
      b.vx += impulse * nx;
      b.vy += impulse * ny;
      if (Math.abs(along) > 3) {
        hits.push(a.id, b.id);
        a.moving = true;
        b.moving = true;
      }
    }
  }
  return hits;
}

/** Distance from the button (the tee), in sheet units. */
export function distanceToButton(stone) {
  return Math.hypot(stone.x - SHEET.teeX, stone.y - SHEET.centreY);
}

/** True when the stone is inside the house (within the 12 ft ring). */
export function inHouse(stone) {
  return distanceToButton(stone) <= SHEET.rings[0];
}

/**
 * Why a stone at rest leaves play: past the back line, off the side of the
 * sheet, or short of the hog line (the hog-line rule). Null means it stays.
 */
export function outReason(stone) {
  if (stone.x > SHEET.backX) return 'past the back line';
  if (stone.y < SHEET.centreY - SHEET.sideY || stone.y > SHEET.centreY + SHEET.sideY) return 'off the side';
  if (stone.x < SHEET.hogX) return 'short of the hog line';
  return null;
}
