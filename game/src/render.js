// All drawing: the Lantern Rink atmosphere, the sheet, the stones, and
// the full HUD (top bar with end tabs, left checklist, right panel,
// bottom gauges, call strip, quantified footer). Canvas 2D only.
import {
  CANVAS_W, CANVAS_H, TOP_H, SHEET, HOUSE, HOUSE_RINGS, TEE_Y,
  BACK_LINE_Y, FAR_HOG_Y, NEAR_HOG_Y, HACK, STONE_R, ENDS, STONES_PER_END,
  TEAMS, LANTERN_XS, CALLS, CALL_LABELS, CALL_KEYS, GAUGES,
  footerLine,
} from './config.js';
import { makeRng } from './random.js';
import { distanceToButton, inHouse } from './physics.js';
import { checklistState, shotStone } from './world.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

// --- Atmosphere: evening navy, paper lanterns, glow pools, vignette. ---
function drawBackground(ctx, state) {
  const g = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  g.addColorStop(0, '#0a1128');
  g.addColorStop(0.55, '#0e1a3a');
  g.addColorStop(1, '#0a0f22');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
}

// Paper lanterns with halos along the top, hung in the garland strip
// below the top bar (y 46-84) and drawn OVER the bar so they are never
// hidden: the first thing a screenshot must show is the lantern rink.
function drawLanterns(ctx) {
  for (const x of LANTERN_XS) {
    const cy = 70;
    const halo = ctx.createRadialGradient(x, cy, 4, x, cy, 78);
    halo.addColorStop(0, 'rgba(255, 176, 66, 0.34)');
    halo.addColorStop(1, 'rgba(255, 176, 66, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(x - 80, cy - 80, 160, 160);
    // String from the top bar.
    ctx.strokeStyle = 'rgba(220, 200, 160, 0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, 44);
    ctx.lineTo(x, 52);
    ctx.stroke();
    // Lantern body: warm amber paper, ribbed.
    const body = ctx.createRadialGradient(x - 8, cy - 8, 4, x, cy, 30);
    body.addColorStop(0, '#ffe1a1');
    body.addColorStop(0.55, '#ffb347');
    body.addColorStop(1, '#e07b1f');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.ellipse(x, cy, 24, 17, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(120, 50, 0, 0.45)';
    ctx.lineWidth = 1;
    for (const dx of [-12, -4, 4, 12]) {
      ctx.beginPath();
      ctx.ellipse(x + dx * 0.55, cy, 5, 17, 0, -Math.PI / 2, Math.PI / 2);
      ctx.stroke();
    }
    ctx.fillStyle = '#7a3c08';
    ctx.fillRect(x - 7, cy - 20, 14, 4);
    ctx.fillRect(x - 7, cy + 15, 14, 4);
  }
}

// --- The sheet: evening-blue ice, pebble speckle, sheen, lines, house. ---
function drawSheet(ctx, state) {
  const { x, y, w, h } = SHEET;
  const ice = ctx.createLinearGradient(x, y, x, y + h);
  ice.addColorStop(0, '#8fb4dd');
  ice.addColorStop(0.45, '#6f9ccb');
  ice.addColorStop(1, '#4f7fb4');
  ctx.fillStyle = ice;
  ctx.fillRect(x, y, w, h);

  // Pebble speckle: seeded, so the ice looks the same every render.
  const rng = makeRng(state.seed * 7919 + 13);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
  for (let i = 0; i < 520; i++) {
    const px = x + 4 + rng() * (w - 8);
    const py = y + 4 + rng() * (h - 8);
    ctx.fillRect(px, py, 1.6, 1.6);
  }
  ctx.fillStyle = 'rgba(20, 40, 80, 0.08)';
  for (let i = 0; i < 260; i++) {
    const px = x + 4 + rng() * (w - 8);
    const py = y + 4 + rng() * (h - 8);
    ctx.fillRect(px, py, 1.4, 1.4);
  }

  // Warm glow pools from the lanterns, lying on the ice.
  for (let i = 0; i < LANTERN_XS.length; i++) {
    const px = x + 40 + ((i * 73) % (w - 80));
    const py = y + 46 + i * 52;
    const pool = ctx.createRadialGradient(px, py, 4, px, py, 95);
    pool.addColorStop(0, 'rgba(255, 178, 80, 0.16)');
    pool.addColorStop(1, 'rgba(255, 178, 80, 0)');
    ctx.fillStyle = pool;
    ctx.beginPath();
    ctx.ellipse(px, py, 95, 46, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sheen: a diagonal band of evening light across the ice.
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
  ctx.beginPath();
  ctx.moveTo(x + 120, y);
  ctx.lineTo(x + 260, y);
  ctx.lineTo(x + 60, y + h);
  ctx.lineTo(x - 80, y + h);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Sheet border and lines.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath(); // centre line
  ctx.moveTo(HOUSE.x, y);
  ctx.lineTo(HOUSE.x, y + h);
  ctx.stroke();
  ctx.strokeStyle = '#d23b3b';
  ctx.lineWidth = 3;
  for (const hy of [FAR_HOG_Y, NEAR_HOG_Y]) {
    ctx.beginPath();
    ctx.moveTo(x, hy);
    ctx.lineTo(x + w, hy);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(210, 59, 59, 0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath(); // back line
  ctx.moveTo(x, BACK_LINE_Y);
  ctx.lineTo(x + w, BACK_LINE_Y);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
  ctx.lineWidth = 2;
  ctx.beginPath(); // tee line
  ctx.moveTo(x, TEE_Y);
  ctx.lineTo(x + w, TEE_Y);
  ctx.stroke();

  // The house: red, white, blue rings and the button.
  const ringColors = ['#c8102e', '#f4f6f8', '#1f6fd6', '#c8102e'];
  for (let i = 0; i < HOUSE_RINGS.length; i++) {
    ctx.fillStyle = ringColors[i];
    ctx.beginPath();
    ctx.arc(HOUSE.x, HOUSE.y, HOUSE_RINGS[i], 0, Math.PI * 2);
    ctx.fill();
  }

  // Hack: two footholds at the bottom of the sheet.
  ctx.fillStyle = '#26324a';
  roundRect(ctx, HACK.x - 26, HACK.y - 4, 20, 12, 3);
  ctx.fill();
  roundRect(ctx, HACK.x + 6, HACK.y - 4, 20, 12, 3);
  ctx.fill();
}

function drawTrail(ctx, state) {
  for (const s of state.stones) {
    if (s.trail.length < 2) continue;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(s.trail[0].x, s.trail[0].y);
    for (const p of s.trail) ctx.lineTo(p.x, p.y);
    ctx.stroke();
  }
  // Brush heads ahead of a stone being swept.
  for (const s of state.stones) {
    if (!s.moving || !state.sweeping || state.pendingThrow !== s) continue;
    const speed = Math.hypot(s.vx, s.vy) || 1;
    const nx = s.vx / speed;
    const ny = s.vy / speed;
    for (const side of [-1, 1]) {
      const bx = s.x + nx * 26 - ny * side * 16;
      const by = s.y + ny * 26 + nx * side * 16;
      ctx.fillStyle = '#8a5a2b';
      ctx.beginPath();
      ctx.ellipse(bx, by, 7, 12, Math.atan2(ny, nx), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e8d8b0';
      ctx.beginPath();
      ctx.ellipse(bx, by, 5, 9, Math.atan2(ny, nx), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawStones(ctx, state) {
  const shot = shotStone(state);
  for (const s of state.stones) {
    if (s.out) continue;
    const team = TEAMS[s.team];
    // Shadow.
    ctx.fillStyle = 'rgba(10, 20, 40, 0.35)';
    ctx.beginPath();
    ctx.ellipse(s.x + 2, s.y + 3, s.r, s.r * 0.85, 0, 0, Math.PI * 2);
    ctx.fill();
    // Body.
    const body = ctx.createRadialGradient(s.x - 4, s.y - 5, 2, s.x, s.y, s.r + 2);
    body.addColorStop(0, '#f8f9fb');
    body.addColorStop(0.7, '#c9ced6');
    body.addColorStop(1, '#8d97a5');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
    // Team ring.
    ctx.strokeStyle = team.color;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r - 2, 0, Math.PI * 2);
    ctx.stroke();
    // Handle: points the way the stone will curl.
    ctx.strokeStyle = team.dark;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.lineTo(s.x + s.handle * 7, s.y - 7);
    ctx.stroke();
    // Shot stone gets a gold ring.
    if (shot === s) {
      ctx.strokeStyle = '#ffc53d';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r + 3, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

// The skip, crouched at the hack while a call or an aim is on.
function drawSkip(ctx, state) {
  if (state.phase !== 'call' && state.phase !== 'aim') return;
  const x = HACK.x;
  const y = HACK.y + 2;
  ctx.fillStyle = 'rgba(10, 20, 40, 0.4)';
  ctx.beginPath();
  ctx.ellipse(x, y + 12, 16, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#20242e'; // crouched curler, dark kit
  ctx.beginPath();
  ctx.ellipse(x, y + 2, 11, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8b98a'; // head
  ctx.beginPath();
  ctx.arc(x, y - 9, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e5484d'; // red cap
  ctx.beginPath();
  ctx.arc(x, y - 11, 6.5, Math.PI, 0);
  ctx.fill();
  // Aim line while dragging.
  if (state.aim) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(HACK.x, HACK.y);
    ctx.lineTo(state.aim.x, state.aim.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.beginPath();
    ctx.arc(state.aim.x, state.aim.y, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

// --- HUD ---

function drawTopBar(ctx, state) {
  ctx.fillStyle = '#0d1730';
  ctx.fillRect(0, 0, CANVAS_W, TOP_H);
  ctx.fillStyle = 'rgba(255, 176, 66, 0.9)';
  ctx.fillRect(0, TOP_H - 2, CANVAS_W, 2);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd9a0';
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText('EMBER ICE', 12, 20);
  ctx.fillStyle = '#8fa8d8';
  ctx.font = '11px sans-serif';
  ctx.fillText('LANTERN RINK · EVENING', 12, 36);

  // End-by-end score strip: one tab per end, finished ends show their score.
  const tabW = 54;
  const tabH = 30;
  const startX = 330;
  for (let i = 1; i <= ENDS; i++) {
    const x = startX + (i - 1) * (tabW + 3);
    const y = 8;
    const done = state.endsDone.find((e) => e.end === i);
    const current = state.end === i && state.phase !== 'matchEnd';
    ctx.fillStyle = current ? '#ffb347' : done ? '#1d2c52' : '#131f3d';
    roundRect(ctx, x, y, tabW, tabH, 5);
    ctx.fill();
    ctx.strokeStyle = current ? '#ffcf7d' : 'rgba(143, 168, 216, 0.35)';
    ctx.lineWidth = 1;
    roundRect(ctx, x, y, tabW, tabH, 5);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = current ? '#241503' : '#c9d6f2';
    ctx.font = 'bold 10px sans-serif';
    ctx.fillText(`END ${i}`, x + tabW / 2, y + 12);
    ctx.font = 'bold 11px sans-serif';
    ctx.fillStyle = current ? '#241503' : done ? '#ffd9a0' : '#5f74a8';
    ctx.fillText(done ? `${done.red}-${done.blue}` : current ? '●' : '–', x + tabW / 2, y + 25);
  }

  // Match score + hammer, right side.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ff8a7a';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText(`EMBER ${state.score.red}`, 1085, 21);
  ctx.fillStyle = '#8fa8d8';
  ctx.fillText('—', 1112, 21);
  ctx.fillStyle = '#8fc1ff';
  ctx.fillText(`${state.score.blue} FROST`, 1240, 21);
  ctx.font = '11px sans-serif';
  ctx.fillStyle = '#ffd9a0';
  ctx.fillText(`HAMMER: ${state.hammer === 'red' ? 'EMBER' : 'FROST'} · END ${state.end}/8`, 1240, 37);
  ctx.textAlign = 'left';
}

function panel(ctx, x, y, w, h, title) {
  ctx.fillStyle = 'rgba(13, 23, 48, 0.92)';
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(143, 168, 216, 0.3)';
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, w, h, 8);
  ctx.stroke();
  ctx.fillStyle = '#ffd9a0';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(title, x + 10, y + 18);
}

function drawLeftPanel(ctx, state) {
  const x = 8;
  const y = SHEET.y;
  const w = 292;
  panel(ctx, x, y, w, 150, 'SKIP MARA');
  // Portrait: simple drawn skip with a red cap and a broom.
  ctx.fillStyle = '#e8b98a';
  ctx.beginPath();
  ctx.arc(x + 34, y + 52, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e5484d';
  ctx.beginPath();
  ctx.arc(x + 34, y + 48, 17, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#e5484d';
  ctx.beginPath();
  ctx.ellipse(x + 34, y + 92, 22, 26, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8a5a2b';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x + 52, y + 60);
  ctx.lineTo(x + 60, y + 88);
  ctx.stroke();
  ctx.fillStyle = '#e8d8b0';
  ctx.beginPath();
  ctx.ellipse(x + 61, y + 90, 6, 9, 0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c9d6f2';
  ctx.font = '12px sans-serif';
  ctx.fillText('Skip Mara — calls the', x + 62, y + 46);
  ctx.fillText('shots, sweeps the', x + 62, y + 64);
  ctx.fillText('last stone herself.', x + 62, y + 82);
  ctx.fillStyle = '#ffd9a0';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText(`Call: ${state.call ? CALL_LABELS[state.call] : '—'}`, x + 62, y + 106);
  ctx.fillStyle = '#8fa8d8';
  ctx.font = '11px sans-serif';
  ctx.fillText(`Hammer: ${state.hammer === 'red' ? 'EMBER' : 'FROST'}`, x + 62, y + 124);
  ctx.fillText(`Stones left: ${STONES_PER_END - state.stonesThrown}`, x + 62, y + 140);

  // Mara's spoken call line, in the play HUD.
  const ly = y + 158;
  panel(ctx, x, ly, w, 96, 'MARA SAYS');
  ctx.fillStyle = '#ffe9c4';
  ctx.font = 'italic 13px sans-serif';
  const lines = wrapText(ctx, state.callLine || 'Mara is reading the ice…', w - 20);
  lines.slice(0, 4).forEach((line, i) => ctx.fillText(line, x + 10, ly + 36 + i * 17));

  // Left checklist, checked from real match state.
  const cy = ly + 104;
  panel(ctx, x, cy, w, 168, 'END CHECKLIST');
  const items = checklistState(state);
  items.forEach((item, i) => {
    const iy = cy + 36 + i * 21;
    ctx.fillStyle = item.done ? '#7ddc8a' : '#8fa8d8';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(item.done ? '☑' : '□', x + 12, iy);
    ctx.fillStyle = item.done ? '#d6f5db' : '#c9d6f2';
    ctx.font = '12px sans-serif';
    ctx.fillText(item.label, x + 34, iy);
  });
  // Footer counts for the checklist panel.
  ctx.fillStyle = '#8fa8d8';
  ctx.font = '11px sans-serif';
  ctx.fillText(
    `${items.filter((i) => i.done).length}/${items.length} done · guards ${state.stats.guards} · freezes ${state.stats.freezes}`,
    x + 10, cy + 158,
  );
}

function drawRightPanel(ctx, state) {
  const x = 980;
  const y = SHEET.y;
  const w = 292;
  panel(ctx, x, y, w, 168, 'MINI HOUSE');
  // Small house with a dot per live stone.
  const cx = x + 92;
  const cy = y + 92;
  const scale = 52 / HOUSE.r;
  const ringColors = ['#c8102e', '#f4f6f8', '#1f6fd6', '#c8102e'];
  for (let i = 0; i < HOUSE_RINGS.length; i++) {
    ctx.fillStyle = ringColors[i];
    ctx.beginPath();
    ctx.arc(cx, cy, HOUSE_RINGS[i] * scale, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const s of state.stones) {
    if (s.out) continue;
    const mx = cx + (s.x - HOUSE.x) * scale;
    const my = cy + (s.y - HOUSE.y) * scale;
    ctx.fillStyle = TEAMS[s.team].color;
    ctx.beginPath();
    ctx.arc(mx, my, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.fillStyle = '#c9d6f2';
  ctx.font = '11px sans-serif';
  ctx.fillText('In house:', x + 168, y + 40);
  ctx.fillStyle = '#ff8a7a';
  ctx.fillText(`EMBER ${state.stones.filter((s) => !s.out && inHouse(s) && s.team === 'red').length}`, x + 168, y + 58);
  ctx.fillStyle = '#8fc1ff';
  ctx.fillText(`FROST ${state.stones.filter((s) => !s.out && inHouse(s) && s.team === 'blue').length}`, x + 168, y + 76);
  ctx.fillStyle = '#8fa8d8';
  ctx.fillText(`On sheet: ${state.stones.filter((s) => !s.out).length}`, x + 168, y + 94);
  ctx.fillText(`Thrown: ${state.stonesThrown}/16`, x + 168, y + 112);
  ctx.fillText(`Turn: ${state.turn === 'red' ? 'EMBER' : 'FROST'}`, x + 168, y + 130);

  const ry = y + 176;
  panel(ctx, x, ry, w, 96, 'RIVAL SKIP IVAN');
  ctx.fillStyle = '#c9d6f2';
  ctx.font = '12px sans-serif';
  const ivan = state.shotLog.find((l) => l.startsWith('Ivan')) || 'Ivan is watching the ice.';
  const lines = wrapText(ctx, ivan, w - 20);
  lines.slice(0, 3).forEach((line, i) => ctx.fillText(line, x + 10, ry + 36 + i * 17));
  ctx.fillStyle = '#8fa8d8';
  ctx.font = '11px sans-serif';
  ctx.fillText('FROST plays the same four calls.', x + 10, ry + 84);

  const sy = ry + 104;
  panel(ctx, x, sy, w, 112, 'SHOT LOG');
  ctx.fillStyle = '#c9d6f2';
  ctx.font = '12px sans-serif';
  const log = state.shotLog.length > 0 ? state.shotLog : ['No stones thrown yet.'];
  log.slice(0, 4).forEach((line, i) => ctx.fillText(line, x + 10, sy + 34 + i * 19));
}

function drawGauge(ctx, cx, cy, r, label, value, frac, unit) {
  ctx.fillStyle = 'rgba(13, 23, 48, 0.92)';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(143, 168, 216, 0.4)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Tick marks.
  for (let i = 0; i <= 8; i++) {
    const a = Math.PI * 0.75 + (i / 8) * Math.PI * 1.5;
    ctx.strokeStyle = 'rgba(201, 214, 242, 0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (r - 4), cy + Math.sin(a) * (r - 4));
    ctx.lineTo(cx + Math.cos(a) * (r - 9), cy + Math.sin(a) * (r - 9));
    ctx.stroke();
  }
  const needle = Math.PI * 0.75 + Math.max(0, Math.min(1, frac)) * Math.PI * 1.5;
  ctx.strokeStyle = '#ffb347';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(needle) * (r - 11), cy + Math.sin(needle) * (r - 11));
  ctx.stroke();
  ctx.fillStyle = '#ffd9a0';
  ctx.beginPath();
  ctx.arc(cx, cy, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#c9d6f2';
  ctx.font = 'bold 10px sans-serif';
  ctx.fillText(label, cx, cy + r + 12);
  ctx.fillStyle = '#ffe9c4';
  ctx.font = 'bold 11px sans-serif';
  ctx.fillText(value, cx, cy + r + 24);
  if (unit) {
    ctx.fillStyle = '#8fa8d8';
    ctx.font = '9px sans-serif';
    ctx.fillText(unit, cx, cy + r + 34);
  }
  ctx.textAlign = 'left';
}

function drawBottomGauges(ctx, state) {
  const y = 630;
  const r = 24;
  const last = state.pendingThrow;
  const weight = last ? Math.round(Math.hypot(last.vx, last.vy)) : state.aim ? Math.round(state.aim.weight) : 0;
  const values = {
    WEIGHT: { value: `${weight}`, frac: weight / 300, unit: 'px/s' },
    CURL: { value: last ? (last.handle > 0 ? 'IN ↺' : 'OUT ↻') : '—', frac: last ? (last.handle > 0 ? 0.75 : 0.25) : 0.5, unit: 'handle' },
    SWEEP: { value: state.sweeping ? 'ON' : `${state.stats.sweeps}`, frac: state.sweeping ? 1 : Math.min(1, state.stats.sweeps / 20), unit: 'brush' },
    ICE: { value: '-4.2°C', frac: 0.68, unit: 'pebble ice' },
    LINE: { value: state.aim ? `${Math.round(state.aim.x - 640)}` : '0', frac: state.aim ? 0.5 + (state.aim.x - 640) / 400 : 0.5, unit: 'px off' },
    CLOCK: { value: `${Math.max(0, Math.ceil(state.countdown))}s`, frac: state.countdown / 15, unit: 'to call' },
  };
  GAUGES.forEach((g, i) => {
    const cx = 44 + i * 92;
    const v = values[g];
    drawGauge(ctx, cx, y, r, g, v.value, v.frac, v.unit);
  });
}

// YOUR CALL as a strip under the sheet — never a centre modal.
function drawCallStrip(ctx, state) {
  const x = 572;
  const y = 604;
  const w = 438;
  const h = 68;
  ctx.fillStyle = 'rgba(13, 23, 48, 0.95)';
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = state.phase === 'call' ? '#ffb347' : 'rgba(143, 168, 216, 0.3)';
  ctx.lineWidth = state.phase === 'call' ? 2 : 1;
  roundRect(ctx, x, y, w, h, 8);
  ctx.stroke();

  ctx.fillStyle = '#ffd9a0';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('YOUR CALL', x + 10, y + 17);
  ctx.fillStyle = state.phase === 'call' ? '#ff8a7a' : '#8fa8d8';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(state.phase === 'call' ? `${Math.max(0, Math.ceil(state.countdown))}s` : '—', x + w - 10, y + 17);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffe9c4';
  ctx.font = 'italic 12px sans-serif';
  const line = state.callLine || 'Mara is reading the ice…';
  ctx.fillText(line.length > 62 ? line.slice(0, 62) + '…' : line, x + 10, y + 34);

  // Four numbered options with their live weights.
  const bw = 98;
  const bh = 24;
  const by = y + 40;
  state._callHits = [];
  CALLS.forEach((call, i) => {
    const bx = x + 10 + i * (bw + 6);
    const chosen = state.call === call;
    ctx.fillStyle = chosen ? '#ffb347' : '#1d2c52';
    roundRect(ctx, bx, by, bw, bh, 5);
    ctx.fill();
    ctx.strokeStyle = chosen ? '#ffcf7d' : 'rgba(143, 168, 216, 0.35)';
    ctx.lineWidth = 1;
    roundRect(ctx, bx, by, bw, bh, 5);
    ctx.stroke();
    ctx.fillStyle = chosen ? '#241503' : '#c9d6f2';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${CALL_KEYS[call]} ${CALL_LABELS[call]}`, bx + 7, by + 16);
    ctx.fillStyle = chosen ? '#241503' : '#ffd9a0';
    ctx.textAlign = 'right';
    ctx.fillText(`w ${state.callWeights[call]}`, bx + bw - 7, by + 16);
    ctx.textAlign = 'left';
    state._callHits.push({ x: bx, y: by, w: bw, h: bh, call });
  });
}

function drawHints(ctx, state) {
  const x = 1018;
  const y = 604;
  const w = 254;
  const h = 68;
  ctx.fillStyle = 'rgba(13, 23, 48, 0.92)';
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(143, 168, 216, 0.3)';
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, w, h, 8);
  ctx.stroke();
  ctx.fillStyle = '#8fa8d8';
  ctx.font = '11px sans-serif';
  ctx.fillText('Drag from the hack to throw ·', x + 10, y + 18);
  ctx.fillText('hold pointer / Space to sweep', x + 10, y + 34);
  ctx.fillText('1–4 call · A autopilot · N next', x + 10, y + 50);
  ctx.fillStyle = state.autopilot ? '#7ddc8a' : '#ffd9a0';
  ctx.font = 'bold 11px sans-serif';
  ctx.fillText(state.autopilot ? 'AUTOPILOT ON' : 'AUTOPILOT OFF', x + 10, y + 64);
}

function drawEndCard(ctx, state) {
  if (!state.endCard) return;
  const w = 300;
  const x = (CANVAS_W - w) / 2;
  const y = SHEET.y + 2;
  const h = 40;
  ctx.fillStyle = 'rgba(13, 23, 48, 0.96)';
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = '#ffb347';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 8);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd9a0';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText(state.endCard.title, CANVAS_W / 2, y + 18);
  ctx.fillStyle = '#ffe9c4';
  ctx.font = '12px sans-serif';
  ctx.fillText(state.endCard.line, CANVAS_W / 2, y + 35);
  ctx.textAlign = 'left';
}

function drawFooter(ctx, state) {
  ctx.fillStyle = '#0d1730';
  ctx.fillRect(0, 690, CANVAS_W, 30);
  ctx.fillStyle = 'rgba(255, 176, 66, 0.9)';
  ctx.fillRect(0, 690, CANVAS_W, 1);
  ctx.fillStyle = '#aebfe6';
  ctx.font = '12px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(footerLine(state), CANVAS_W / 2, 711);
  ctx.textAlign = 'left';
}

function drawVignette(ctx) {
  const g = ctx.createRadialGradient(
    CANVAS_W / 2, CANVAS_H / 2, CANVAS_H * 0.42,
    CANVAS_W / 2, CANVAS_H / 2, CANVAS_H * 0.95,
  );
  g.addColorStop(0, 'rgba(4, 8, 20, 0)');
  g.addColorStop(1, 'rgba(4, 8, 20, 0.5)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
}

function drawMatchOver(ctx, state) {
  if (state.phase !== 'matchEnd') return;
  ctx.fillStyle = 'rgba(4, 8, 20, 0.55)';
  ctx.fillRect(SHEET.x, SHEET.y, SHEET.w, SHEET.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd9a0';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('MATCH OVER', 640, 320);
  ctx.fillStyle = '#ffe9c4';
  ctx.font = '16px sans-serif';
  ctx.fillText(`EMBER ${state.score.red} — ${state.score.blue} FROST`, 640, 350);
  ctx.font = '13px sans-serif';
  ctx.fillText('Press R to play again under the lanterns.', 640, 374);
  ctx.textAlign = 'left';
}

export function render(ctx, state) {
  drawBackground(ctx, state);
  drawSheet(ctx, state);
  drawTrail(ctx, state);
  drawStones(ctx, state);
  drawSkip(ctx, state);
  drawMatchOver(ctx, state);
  drawVignette(ctx); // vignette the scene, not the HUD or the lanterns
  drawTopBar(ctx, state);
  drawLanterns(ctx);
  drawLeftPanel(ctx, state);
  drawRightPanel(ctx, state);
  drawBottomGauges(ctx, state);
  drawCallStrip(ctx, state);
  drawHints(ctx, state);
  drawEndCard(ctx, state);
  drawFooter(ctx, state);
}
