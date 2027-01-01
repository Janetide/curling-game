// Ember Ice — Lantern Rink. Bootstrap, game loop, shot mode and self-test.
import { CANVAS_W, CANVAS_H } from './config.js';
import { createMatch, tick, nextEnd } from './world.js';
import { attachInput } from './input.js';
import { render } from './render.js';
import { applyShot } from './shots.js';
import { runSelfTests, selfTestSummary } from './selftest.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || '1') || 1;
const shot = params.get('shot');
const selftest = params.get('selftest') === '1';

function fitCanvas() {
  const scale = Math.min(window.innerWidth / CANVAS_W, window.innerHeight / CANVAS_H);
  canvas.style.width = `${Math.floor(CANVAS_W * scale)}px`;
  canvas.style.height = `${Math.floor(CANVAS_H * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

const state = createMatch(seed);

// Self-test mode: run the checks, print them on the page and in the
// console, and freeze the frame on the results.
if (selftest) {
  const results = runSelfTests();
  const allPass = results.every((r) => r.passed === r.total);
  const lines = results.map((r) => {
    const failed = r.checks.filter((c) => !c.ok).map((c) => c.name);
    return `seed ${r.seed}: ${r.passed}/${r.total}${failed.length ? ' FAIL: ' + failed.join('; ') : ''}`;
  });
  const text = `EMBER ICE SELF-TEST — ${allPass ? 'ALL GREEN' : 'FAILURES'} — ${selfTestSummary(results)}`;
  statusEl.textContent = text + ' | ' + lines.join(' | ');
  document.title = text;
  window.__selftest = { allPass, results };
  ctx.fillStyle = '#0a1128';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.fillStyle = allPass ? '#7ddc8a' : '#ff8a7a';
  ctx.font = 'bold 30px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(allPass ? 'SELF-TEST: ALL GREEN' : 'SELF-TEST: FAILURES', 40, 70);
  ctx.fillStyle = '#c9d6f2';
  ctx.font = '16px sans-serif';
  results.forEach((r, i) => {
    ctx.fillStyle = r.passed === r.total ? '#7ddc8a' : '#ff8a7a';
    ctx.fillText(`seed ${r.seed}: ${r.passed}/${r.total} checks`, 40, 120 + i * 34);
    const failed = r.checks.filter((c) => !c.ok);
    if (failed.length > 0) {
      ctx.fillStyle = '#ff8a7a';
      ctx.font = '13px sans-serif';
      failed.forEach((f, j) => ctx.fillText(`  ✗ ${f.name}`, 220, 120 + i * 34 + j * 18));
      ctx.font = '16px sans-serif';
    }
  });
  ctx.fillStyle = '#8fa8d8';
  ctx.font = '14px sans-serif';
  ctx.fillText('14 checks per seed: rng · 8 ends · 16 stones · draw · hog line · back line ·', 40, 360);
  ctx.fillText('collision · sweep · curl · scoring · freeze touching · freeze weight 46 ·', 40, 384);
  ctx.fillText('autopilot picks freeze · full match 8 ends / 128 stones.', 40, 408);
} else if (shot) {
  // Shot mode: a frozen mid-match frame for screenshots.
  if (!applyShot(state, shot)) {
    statusEl.textContent = `unknown shot: ${shot}`;
  }
  statusEl.textContent = `Ember Ice — ${shot} shot, seed ${seed}. End ${state.end}, EMBER ${state.score.red}–${state.score.blue} FROST. ${state.callLine}`;
  render(ctx, state);
  window.__shotReady = true;
} else {
  attachInput(canvas, state);
  statusEl.textContent = 'Ember Ice — Lantern Rink curling. End 1, EMBER to throw. Pick a call.';
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!state.frozen) tick(state, dt);
    render(ctx, state);
    statusEl.textContent =
      `Ember Ice — End ${state.end}/8, EMBER ${state.score.red}–${state.score.blue} FROST, ` +
      `${state.turn === 'red' ? 'EMBER' : 'FROST'} to throw. ${state.callLine || state.message}`;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
