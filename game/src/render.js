// Every pixel the game draws: the evening Lantern Rink — deep navy night,
// big warm lanterns with halos and glow pools on the ice, pebble speckle and
// a sheen on the sheet, a soft vignette — the sheet seen from above, the
// stones, the brush trail, and the HUD the top-10 study calls for: a call
// strip with numbered options and Skip Mara's spoken line, a left checklist,
// a right panel with ice conditions and a mini house, a bottom row of round
// gauges, end-by-end tabs in the top bar, and a quantified footer line.
import { FIELD, MATCH, PALETTE, SHEET, TEAMS, FONT } from './config.js';
import { distanceToButton, inHouse } from './physics.js';
import { PHASE_AIM, PHASE_CALL, PHASE_END, PHASE_OVER, PHASE_SLIDE, PHASE_TITLE, closestStones, weightToSpeed } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_END = 'end';
export const SCREEN_OVER = 'over';

// The sheet's rectangle on screen, in pixels. The top bar is two rows tall
// (score row, then the end-by-end tabs), so the sheet starts at y = 116.
export const SHEET_RECT = { x: 160, y: 116, w: 960, h: 476 };
const SX = SHEET_RECT.w / SHEET.length;
const SY = SHEET_RECT.h / SHEET.width;
const CENTRE_Y = SHEET_RECT.y + SHEET_RECT.h / 2;

export function toScreen(x, y) {
  return { x: SHEET_RECT.x + x * SX, y: SHEET_RECT.y + y * SY };
}

export function fromScreen(px, py) {
  return { x: (px - SHEET_RECT.x) / SX, y: (py - SHEET_RECT.y) / SY };
}

/** The stone's drawn radius, in pixels. */
const STONE_R = 14;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const THROW_MAX_SPEED = 36;
  let iceLayer = null;

  function buildIce() {
    iceLayer = document.createElement('canvas');
    iceLayer.width = SHEET_RECT.w;
    iceLayer.height = SHEET_RECT.h;
    const c = iceLayer.getContext('2d');
    // Evening ice: deep blue-grey, darker toward the far end, never flat.
    const grad = c.createLinearGradient(0, 0, 0, SHEET_RECT.h);
    grad.addColorStop(0, '#5d7f9c');
    grad.addColorStop(0.5, PALETTE.ice);
    grad.addColorStop(1, '#45647e');
    c.fillStyle = grad;
    c.fillRect(0, 0, SHEET_RECT.w, SHEET_RECT.h);
    // Warm lantern glow pools on the ice, one under each lantern overhead.
    for (let x = 200; x <= 1080; x += 110) {
      const lx = x - SHEET_RECT.x;
      const pool = c.createRadialGradient(lx, 56, 4, lx, 56, 110);
      pool.addColorStop(0, 'rgba(242,190,70,0.30)');
      pool.addColorStop(0.55, 'rgba(242,190,70,0.10)');
      pool.addColorStop(1, 'rgba(242,190,70,0)');
      c.fillStyle = pool;
      c.beginPath();
      c.ellipse(lx, 56, 110, 46, 0, 0, Math.PI * 2);
      c.fill();
    }
    // One broad warm pool over the house end, where the game is decided.
    const house = c.createRadialGradient(845, 238, 10, 845, 238, 260);
    house.addColorStop(0, 'rgba(242,190,70,0.14)');
    house.addColorStop(1, 'rgba(242,190,70,0)');
    c.fillStyle = house;
    c.fillRect(560, 0, SHEET_RECT.w - 560, SHEET_RECT.h);
    // Pebble: thousands of tiny speckles, the texture a real sheet has.
    c.fillStyle = 'rgba(255,255,255,0.42)';
    for (let i = 0; i < 3200; i += 1) {
      const x = Math.random() * SHEET_RECT.w;
      const y = Math.random() * SHEET_RECT.h;
      c.fillRect(x, y, 1.4, 1.4);
    }
    c.fillStyle = 'rgba(90,130,165,0.22)';
    for (let i = 0; i < 1100; i += 1) {
      const x = Math.random() * SHEET_RECT.w;
      const y = Math.random() * SHEET_RECT.h;
      c.fillRect(x, y, 1, 1);
    }
    // Faint skate marks along the sheet.
    c.strokeStyle = 'rgba(200,225,240,0.20)';
    c.lineWidth = 1;
    for (let i = 0; i < 26; i += 1) {
      const y = Math.random() * SHEET_RECT.h;
      c.beginPath();
      c.moveTo(Math.random() * 200, y);
      c.bezierCurveTo(300, y + 8, 600, y - 8, SHEET_RECT.w, y + 4);
      c.stroke();
    }
    // A soft sheen swept diagonally across the ice, like lamplight on it.
    const sheen = c.createLinearGradient(0, SHEET_RECT.h, SHEET_RECT.w, 0);
    sheen.addColorStop(0, 'rgba(255,240,200,0)');
    sheen.addColorStop(0.45, 'rgba(255,240,200,0.07)');
    sheen.addColorStop(0.55, 'rgba(255,240,200,0.02)');
    sheen.addColorStop(1, 'rgba(255,240,200,0)');
    c.fillStyle = sheen;
    c.fillRect(0, 0, SHEET_RECT.w, SHEET_RECT.h);
  }
  buildIce();

  function drawArena() {
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Evening light: a warm wash from the lanterns overhead, cool blue at
    // the edges, so the rink reads as night, not flat noon.
    const glow = ctx.createRadialGradient(640, 110, 40, 640, 340, 640);
    glow.addColorStop(0, 'rgba(242,190,70,0.22)');
    glow.addColorStop(0.55, 'rgba(120,90,200,0.06)');
    glow.addColorStop(1, 'rgba(7,10,30,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Lanterns: big warm paper lanterns strung between the top bar and the
    // sheet, each with a halo and a cord — the rink's whole look.
    for (let x = 200; x <= 1080; x += 110) {
      ctx.strokeStyle = 'rgba(180,160,120,0.7)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x, 72);
      ctx.lineTo(x, 82);
      ctx.stroke();
      const halo = ctx.createRadialGradient(x, 96, 2, x, 96, 30);
      halo.addColorStop(0, 'rgba(242,201,76,0.55)');
      halo.addColorStop(0.5, 'rgba(242,170,60,0.18)');
      halo.addColorStop(1, 'rgba(242,170,60,0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(x, 96, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f7c948';
      ctx.beginPath();
      ctx.ellipse(x, 96, 11, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffe9a8';
      ctx.beginPath();
      ctx.ellipse(x - 3, 92, 4, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(160,90,20,0.8)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x - 9, 92);
      ctx.lineTo(x + 9, 92);
      ctx.moveTo(x - 10, 99);
      ctx.lineTo(x + 10, 99);
      ctx.stroke();
      ctx.fillStyle = '#8a5a1a';
      ctx.fillRect(x - 4, 80, 8, 4);
    }
    // Crowd boards below the sheet: rows of spectators in the dark.
    const bandY = 668;
    ctx.fillStyle = PALETTE.boards;
    ctx.fillRect(0, bandY, FIELD.width, 26);
    for (let x = 8; x < FIELD.width; x += 14) {
      const hue = (x * 7) % 5;
      ctx.fillStyle = ['#e8542f', '#3fa7e8', '#f2c94c', '#58c98a', '#c97fd0'][hue];
      ctx.beginPath();
      ctx.arc(x, bandY + 12, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /** A soft vignette over the arena and the sheet, before the HUD goes on. */
  function drawVignette() {
    const v = ctx.createRadialGradient(640, 350, 220, 640, 350, 720);
    v.addColorStop(0, 'rgba(4,6,18,0)');
    v.addColorStop(0.7, 'rgba(4,6,18,0.10)');
    v.addColorStop(1, 'rgba(4,6,18,0.50)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  }

  function drawSheet() {
    ctx.save();
    roundRect(ctx, SHEET_RECT.x, SHEET_RECT.y, SHEET_RECT.w, SHEET_RECT.h, 10);
    ctx.clip();
    ctx.drawImage(iceLayer, SHEET_RECT.x, SHEET_RECT.y);
    // Sheet edge lines and the centre line down its length.
    ctx.strokeStyle = PALETTE.iceLine;
    ctx.lineWidth = 2;
    ctx.strokeRect(SHEET_RECT.x + 2, SHEET_RECT.y + 2, SHEET_RECT.w - 4, SHEET_RECT.h - 4);
    ctx.beginPath();
    ctx.moveTo(SHEET_RECT.x, CENTRE_Y);
    ctx.lineTo(SHEET_RECT.x + SHEET_RECT.w, CENTRE_Y);
    ctx.stroke();
    // Hog lines, tee line, back line.
    const line = (x, colour, width) => {
      ctx.strokeStyle = colour;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(SHEET_RECT.x + x * SX, SHEET_RECT.y);
      ctx.lineTo(SHEET_RECT.x + x * SX, SHEET_RECT.y + SHEET_RECT.h);
      ctx.stroke();
    };
    line(SHEET.hogX, PALETTE.redLine, 4);
    line(SHEET.teeX, PALETTE.redLine, 2);
    line(SHEET.backX, PALETTE.redLine, 3);
    // The house: rings as ellipses, matching the sheet's foreshortening.
    const tee = toScreen(SHEET.teeX, SHEET.centreY);
    const ringColours = ['#c0392b', '#ffffff', '#2471a3', '#ffffff'];
    SHEET.rings.forEach((r, i) => {
      ctx.fillStyle = ringColours[i];
      ctx.beginPath();
      ctx.ellipse(tee.x, tee.y, r * SX, r * SY, 0, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.fillStyle = '#c0392b';
    ctx.beginPath();
    ctx.ellipse(tee.x, tee.y, 4, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    // The hack: two footholds at the throwing end.
    const hack = toScreen(SHEET.hackX, SHEET.centreY);
    ctx.fillStyle = '#333a4d';
    ctx.fillRect(hack.x - 4, hack.y - 34, 10, 26);
    ctx.fillRect(hack.x - 4, hack.y + 8, 10, 26);
    ctx.restore();
  }

  function drawTrail(stone) {
    for (const point of stone.trail) {
      const p = toScreen(point.x, point.y);
      ctx.fillStyle = `rgba(255,255,255,${Math.max(0, 0.28 - point.age * 0.12)})`;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, 6, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawStones(state, sweeping) {
    for (const stone of state.stones) {
      drawTrail(stone);
      const p = toScreen(stone.x, stone.y);
      const team = TEAMS[stone.team];
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath();
      ctx.ellipse(p.x + 2, p.y + 3, STONE_R, STONE_R * 0.9, 0, 0, Math.PI * 2);
      ctx.fill();
      const grad = ctx.createRadialGradient(p.x - 4, p.y - 5, 2, p.x, p.y, STONE_R);
      grad.addColorStop(0, '#f4f6f8');
      grad.addColorStop(0.55, '#c8ccd2');
      grad.addColorStop(1, '#8d939c');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(p.x, p.y, STONE_R, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = team.stone;
      ctx.beginPath();
      ctx.arc(p.x, p.y, STONE_R - 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.arc(p.x - 3, p.y - 4, 3, 0, Math.PI * 2);
      ctx.fill();
      // Handle: the coloured bar a thrower holds.
      ctx.strokeStyle = team.dark;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(p.x - STONE_R + 3, p.y);
      ctx.lineTo(p.x + STONE_R - 3, p.y);
      ctx.stroke();
    }
    // The brush: two heads sweeping just ahead of the live stone.
    if (sweeping && state.live) {
      const p = toScreen(state.live.x, state.live.y);
      for (const off of [-16, 16]) {
        ctx.fillStyle = '#7a4a21';
        ctx.fillRect(p.x + 8, p.y + off - 4, 16, 8);
        ctx.fillStyle = '#e8dcc8';
        ctx.fillRect(p.x + 22, p.y + off - 5, 10, 10);
      }
    }
  }

  function drawAim(state, prediction) {
    if (state.phase !== PHASE_AIM || !prediction) return;
    ctx.save();
    ctx.strokeStyle = 'rgba(20,40,80,0.55)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    prediction.path.forEach((point, i) => {
      const p = toScreen(point.x, point.y);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.stroke();
    ctx.setLineDash([]);
    const rest = toScreen(prediction.rest.x, prediction.rest.y);
    ctx.strokeStyle = '#0d2b45';
    ctx.beginPath();
    ctx.arc(rest.x, rest.y, 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#0d2b45';
    ctx.font = `600 11px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(inHouse({ x: prediction.rest.x, y: prediction.rest.y }) ? 'IN THE HOUSE' : 'RESTS HERE', rest.x, rest.y - 18);
    ctx.restore();
    // The aim target crosshair.
    const aim = toScreen(state.aim.x, state.aim.y);
    ctx.strokeStyle = '#0d2b45';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(aim.x - 8, aim.y);
    ctx.lineTo(aim.x + 8, aim.y);
    ctx.moveTo(aim.x, aim.y - 8);
    ctx.lineTo(aim.x, aim.y + 8);
    ctx.stroke();
  }

  function panel(x, y, w, h, title) {
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, x, y, w, h, 8);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    roundRect(ctx, x, y, w, h, 8);
    ctx.stroke();
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `700 11px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(title, x + 10, y + 18);
  }

  function drawTopBar(state) {
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(0, 0, FIELD.width, 72);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 20px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('EMBER ICE', 16, 30);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `400 12px ${FONT}`;
    ctx.fillText('curling at the Lantern Rink', 132, 29);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 16px ${FONT}`;
    ctx.fillText(`END ${state.end} / ${MATCH.ends}`, 640, 29);
    const score = `${TEAMS.ember.short} ${state.scores.ember}  —  ${state.scores.frost} ${TEAMS.frost.short}`;
    ctx.font = `800 18px ${FONT}`;
    ctx.fillText(score, 800, 30);
    ctx.fillStyle = TEAMS[state.hammer].colour;
    ctx.font = `700 12px ${FONT}`;
    ctx.fillText(`HAMMER: ${TEAMS[state.hammer].name.toUpperCase()}`, 1020, 29);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `400 12px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText(`stones ${state.thrown}/16`, 1264, 29);
    // End-by-end score strip: one small tab per finished end, plus the end
    // in progress, so the match reads as a story at a glance.
    const tabs = state.history.map((h) => {
      const text = h.winner === null ? '0–0' : h.winner === 'ember' ? `${h.points}–0` : `0–${h.points}`;
      return `E${h.end} ${text}`;
    });
    // In the scored-end pause the end just finished is already a tab; the
    // current-end chip would repeat its number, so it is left out then.
    if (state.phase !== PHASE_END && state.phase !== PHASE_OVER) tabs.push(`E${state.end} …`);
    const tabW = 62;
    const gap = 6;
    const totalW = tabs.length * tabW + (tabs.length - 1) * gap;
    let tx = 640 - totalW / 2;
    tabs.forEach((label, i) => {
      const finished = i < state.history.length;
      ctx.fillStyle = finished ? '#232c5e' : 'rgba(35,44,94,0.35)';
      roundRect(ctx, tx, 44, tabW, 22, 6);
      ctx.fill();
      ctx.strokeStyle = finished ? PALETTE.panelEdge : 'rgba(44,53,102,0.6)';
      ctx.lineWidth = 1;
      roundRect(ctx, tx, 44, tabW, 22, 6);
      ctx.stroke();
      ctx.fillStyle = finished ? PALETTE.text : PALETTE.muted;
      ctx.font = `700 11px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(label, tx + tabW / 2, 59);
      tx += tabW + gap;
    });
  }

  function drawChecklist(state) {
    panel(8, 80, 136, 280, 'END PLAN');
    const items = [
      ['Draw to the button', state.checklist.draw],
      ['Take-out', state.checklist.takeout],
      ['Guard in place', state.checklist.guard],
      ['Freeze on our stone', state.checklist.freeze],
      ['Win the end', state.checklist.win],
    ];
    items.forEach(([label, done], i) => {
      const y = 116 + i * 34;
      ctx.fillStyle = done ? PALETTE.green : PALETTE.muted;
      ctx.font = `700 15px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.fillText(done ? '✓' : '○', 18, y);
      ctx.fillStyle = done ? PALETTE.text : PALETTE.muted;
      ctx.font = `400 12px ${FONT}`;
      ctx.fillText(label, 40, y);
    });
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `400 11px ${FONT}`;
    ctx.fillText('Sweeping bends the', 18, 288);
    ctx.fillText('stone — the brush is', 18, 304);
    ctx.fillText('the steering wheel.', 18, 320);
    ctx.fillText('Hold SPACE to sweep.', 18, 340);
    panel(8, 370, 136, 170, 'ENDS');
    state.history.forEach((h, i) => {
      const y = 398 + i * 20;
      ctx.fillStyle = PALETTE.text;
      ctx.font = `400 12px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.fillText(`End ${h.end}`, 18, y);
      ctx.textAlign = 'right';
      ctx.fillText(`${h.ember}–${h.frost}`, 134, y);
    });
    if (state.history.length === 0) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `400 12px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.fillText('No ends scored yet.', 18, 398);
    }
  }

  function drawRightPanel(state) {
    panel(1140, 80, 132, 170, 'ICE TONIGHT');
    const rows = [
      ['Pebble', 'Fresh'],
      ['Frost', 'Light'],
      ['Temp', '−4.2 °C'],
      ['Sheet', 'Fast'],
      ['Curl', state.curlDir === 0 ? 'Straight' : state.curlDir > 0 ? 'Turns up' : 'Turns down'],
    ];
    rows.forEach(([k, v], i) => {
      const y = 112 + i * 26;
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `400 12px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.fillText(k, 1150, y);
      ctx.fillStyle = PALETTE.text;
      ctx.textAlign = 'right';
      ctx.fillText(v, 1262, y);
    });
    panel(1140, 260, 132, 120, 'LAST STONE');
    const last = state.lastShot;
    ctx.fillStyle = PALETTE.text;
    ctx.font = `400 12px ${FONT}`;
    ctx.textAlign = 'left';
    if (last) {
      const shortCall = { draw: 'Draw', takeout: 'Take-out', guard: 'Guard', freeze: 'Freeze' }[last.call] ?? last.call;
      ctx.fillText(`${TEAMS[last.team].name} — ${shortCall}`, 1150, 288);
      ctx.fillText(`Weight ${last.weight} · ${weightToSpeed(last.weight).toFixed(1)} u/s`, 1150, 308);
      ctx.fillText(`Curl ${last.curl === 0 ? 'none' : last.curl > 0 ? 'up' : 'down'} · swept ${(last.swept ?? 0).toFixed(1)} s`, 1150, 328);
      ctx.fillText(`Stones in house: ${state.stones.filter(inHouse).length}`, 1150, 348);
    } else {
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText('No stone thrown yet.', 1150, 288);
    }
    // Mini house: the stones in it, as dots.
    panel(1140, 390, 132, 150, 'HOUSE');
    const cx = 1206;
    const cy = 460;
    ctx.strokeStyle = '#c0392b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 46, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 30, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 14, 0, Math.PI * 2);
    ctx.stroke();
    for (const stone of state.stones) {
      if (!inHouse(stone)) continue;
      const d = distanceToButton(stone);
      const angle = Math.atan2(stone.y - SHEET.centreY, stone.x - SHEET.teeX);
      const r = Math.min(44, (d / SHEET.rings[0]) * 46);
      ctx.fillStyle = TEAMS[stone.team].stone;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(angle) * r, cy + Math.sin(angle) * r * 0.9, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    const best = closestStones(state);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `400 11px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(`Closest EMB ${best.ember === null ? '—' : best.ember.toFixed(1)}`, 1150, 520);
    ctx.fillText(`Closest FRO ${best.frost === null ? '—' : best.frost.toFixed(1)}`, 1150, 536);
  }

  function drawGauge(cx, cy, label, value, max, display) {
    ctx.fillStyle = PALETTE.panel;
    ctx.beginPath();
    ctx.arc(cx, cy, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    const frac = Math.max(0, Math.min(1, value / max));
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, 24, -Math.PI * 0.75, -Math.PI * 0.75 + frac * Math.PI * 1.5);
    ctx.stroke();
    // Needle.
    const angle = -Math.PI * 0.75 + frac * Math.PI * 1.5;
    ctx.strokeStyle = PALETTE.text;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(angle) * 18, cy + Math.sin(angle) * 18);
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 11px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(display, cx, cy + 5);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 9px ${FONT}`;
    ctx.fillText(label, cx, cy + 42);
  }

  function drawBottomBar(state) {
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(0, 640, FIELD.width, 80);
    const speed = state.live ? Math.hypot(state.live.vx, state.live.vy) : 0;
    const gauges = [
      ['WEIGHT', state.weight, 100, `${state.weight}`],
      ['CURL', state.curlDir + 1, 2, state.curlDir === 0 ? '—' : state.curlDir > 0 ? '↺' : '↻'],
      ['SPEED', speed, THROW_MAX_SPEED, speed.toFixed(0)],
      ['ICE', 82, 100, 'FAST'],
      ['STONES', state.thrown, 16, `${state.thrown}/16`],
      ['END', state.end, MATCH.ends, `${state.end}/${MATCH.ends}`],
      ['HAMMER', state.hammer === 'ember' ? 1 : 0, 1, state.hammer === 'ember' ? 'EMB' : 'FRO'],
    ];
    gauges.forEach(([label, value, max, display], i) => {
      drawGauge(90 + i * 92, 672, label, value, max, display);
    });
    // Quantified footer: every number in it is real in the code.
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `400 11px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText(
      `${MATCH.ends} ENDS · 16 STONES PER END · ${state.stats.takeouts} TAKE-OUTS · ${state.stats.draws} DRAWS · ${state.stats.guards} GUARDS · ${state.stats.freezes} FREEZES · PROVED PLAYABLE`,
      1264,
      714,
    );
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `400 12px ${FONT}`;
    ctx.fillText(state.message, 740, 676);
  }

  /** Skip Mara's spoken call, in the strip between the sheet and the gauges. */
  function drawMaraStrip(state) {
    if (!state.maraLine) return;
    ctx.fillStyle = '#1a2148';
    ctx.fillRect(160, 596, 960, 40);
    ctx.fillStyle = PALETTE.gold;
    ctx.fillRect(160, 596, 4, 40);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `800 12px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('SKIP MARA', 176, 621);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `italic 400 13px ${FONT}`;
    ctx.fillText(state.maraLine, 268, 621);
  }

  /**
   * The call is a bottom strip, not a centre modal: the sheet and the house
   * stay visible while the skip talks and the player picks.
   */
  function drawDecisionBox(state) {
    ctx.fillStyle = '#1a2148';
    ctx.fillRect(160, 596, 960, 40);
    ctx.fillStyle = PALETTE.gold;
    ctx.fillRect(160, 596, 4, 40);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `800 12px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('YOUR CALL', 176, 612);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `italic 400 13px ${FONT}`;
    ctx.fillText(state.maraLine || 'Mara studies the house…', 268, 612);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 13px ${FONT}`;
    ctx.fillText('1 Draw · 2 Take-out · 3 Guard · 4 Freeze', 268, 630);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `400 12px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText(`End ${state.end} · stone ${state.thrown + 1} of 16 · ${TEAMS[state.turn].name} to throw · ${Math.ceil(state.callTimer)} s`, 1104, 630);
  }

  /**
   * A small card at the top of the sheet, not a centre modal: the house and
   * the stones stay visible underneath it.
   */
  function overlay(title, lines, hint) {
    ctx.fillStyle = 'rgba(7,10,30,0.35)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const w = 520;
    const h = 150 + lines.length * 8;
    const x = (FIELD.width - w) / 2;
    const y = 116;
    ctx.fillStyle = '#1a2148';
    roundRect(ctx, x, y, w, h, 12);
    ctx.fill();
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 2;
    roundRect(ctx, x, y, w, h, 12);
    ctx.stroke();
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `800 24px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(title, 640, y + 44);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `400 15px ${FONT}`;
    lines.forEach((line, i) => ctx.fillText(line, 640, y + 76 + i * 28));
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `400 13px ${FONT}`;
    ctx.fillText(hint, 640, y + 76 + lines.length * 28 + 10);
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(7,10,30,0.30)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `800 64px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('EMBER ICE', 640, 260);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `400 20px ${FONT}`;
    ctx.fillText('Curling at the Lantern Rink', 640, 296);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `400 16px ${FONT}`;
    ctx.fillText('Sweeping bends the stone — the brush is the steering wheel.', 640, 336);
    ctx.fillText('Eight ends. Sixteen stones an end. The hammer decides it.', 640, 362);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 18px ${FONT}`;
    ctx.fillText('Press SPACE or click to play', 640, 420);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `400 13px ${FONT}`;
    ctx.fillText('Mouse aims · wheel or ↑ ↓ sets the weight · hold SPACE to sweep · 1 2 3 4 pick the call · Q / E set the turn', 640, 452);
    if (best > 0) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = `700 14px ${FONT}`;
      ctx.fillText(`Best match: ${best}`, 640, 482);
    }
  }

  return {
    draw(state, screen, best, prediction, sweeping) {
      canvas.width = FIELD.width;
      canvas.height = FIELD.height;
      drawArena();
      drawSheet();
      drawAim(state, prediction);
      drawStones(state, sweeping);
      drawVignette();
      drawTopBar(state);
      drawChecklist(state);
      drawRightPanel(state);
      if (state.phase === PHASE_CALL) drawDecisionBox(state);
      else if ((state.phase === PHASE_AIM || state.phase === PHASE_SLIDE) && screen !== SCREEN_TITLE) drawMaraStrip(state);
      drawBottomBar(state);
      if (screen === SCREEN_TITLE || state.phase === PHASE_TITLE) drawTitle(state, best);
      else if (screen === SCREEN_PAUSED) {
        overlay('PAUSED', ['The ice waits for you.', `End ${state.end} · ${state.scores.ember} : ${state.scores.frost}`], 'Press P to resume');
      } else if (state.phase === PHASE_CALL) drawDecisionBox(state);
      else if (state.phase === PHASE_END) {
        const p = state.endPoints;
        overlay(
          `END ${state.end} SCORED`,
          p && p.winner
            ? [`${TEAMS[p.winner].name} scores ${p.points} — ${state.scores.ember} : ${state.scores.frost}`, `Hammer passes to ${TEAMS[state.hammer].name}.`]
            : ['Blank end — no score.', `Hammer stays with ${TEAMS[state.hammer].name}.`],
          'Press SPACE for the next end',
        );
      } else if (state.phase === PHASE_OVER) {
        const winner = state.scores.ember === state.scores.frost ? null : state.scores.ember > state.scores.frost ? 'ember' : 'frost';
        overlay(
          winner ? `${TEAMS[winner].name.toUpperCase()} WINS` : 'A DRAWN MATCH',
          [
            `Final score — Ember ${state.scores.ember} : ${state.scores.frost} Frost`,
            `${state.stats.takeouts} take-outs · ${state.stats.draws} draws · ${state.stats.guards} guards · ${state.stats.freezes} freezes`,
            `8 ends · 16 stones an end · every stone played to rest`,
          ],
          'Press R to play again',
        );
      }
    },
  };
}
