# Ember Ice — Revision Notes (fresh R2 build)

Built from scratch in `curling-game-fresh/` for the R2 round of
best-curling-game-20261228-2125. No files were read from the previous
build; the game, the harness program and the screenshots were all
written new from the kit contract and the flight top-10 study.

## What was built

- **A. Lantern Rink atmosphere.** Deep navy evening, 9 large paper
  lanterns with halos along the top, warm amber glow pools on the ice,
  evening-blue ice with seeded pebble speckle and a diagonal sheen,
  and a soft vignette. First fix during review: the lanterns were
  first drawn behind the top bar and invisible in the cover shot; they
  now hang in their own garland strip below the bar and are drawn over
  it. Second fix: the vignette was darkening the edge lanterns to
  near-black (pixel check: x=70 read (11,17,43)); the vignette now
  runs before the HUD and lanterns. Third fix: headless Chromium's
  viewport is 1280x633 for a 1280x720 window, so the game rendered at
  0.88 scale with letterbox margins; shoot.py now asks for a 1280x807
  window to get an exact 1280x720 viewport.
- **B. Skip Mara, with a voice.** Two wordings per call (draw /
  take-out / guard / freeze), each a concrete tactic. Her line shows
  in the MARA SAYS panel and in the YOUR CALL strip. Fixed during
  review: Ivan's freeze line was wrongly picking Mara's wording
  (operator-precedence slip in `setCall`); the line is now chosen by
  whose turn it is.
- **C. Freeze, the fourth call.** A real mechanic: it aims at a
  friendly stone in the house and plans the weight to stop touching
  it, the autopilot picks it when a friendly stone sits in the house
  (weight 46), and it is counted in the footer counts and the
  checklist. Tuning fix: the first curl strength (9 px/s^2) bent a
  draw ~60 px sideways, more than the autopilot's aim search could
  correct, so a freeze could miss its target; curl is now 4 px/s^2
  (~30 px drift, realistic) and the aim search tries ±60 px with a
  ±7 px refinement.
- **D. No modals.** YOUR CALL is a strip under the sheet; END SCORED
  is a small card at the top of the sheet. The house stays visible in
  both frames; the end shot shows the house full of 10 stones.
- **E. End-by-end score strip.** Eight tabs in the top bar; finished
  ends show their score (End 1 2-0, End 2 1-1, ...), the current end
  is highlighted. Fixed during review: the end shot's card said
  "EMBER +2" while the shown score did not include it; the shot now
  records End 6 in the strip so card and score agree (8-2).
- **F. Screenshots.** `shoot.py` serves `game/` and renders all four
  frames with headless Chromium from the game's own code (1280x720,
  ~124-128 KiB each at JPEG quality 85). Cover is `1-start.jpg`.
- **Flight-study HUD lessons.** A row of 6 round gauges at the
  bottom (WEIGHT / CURL / SWEEP / ICE / LINE / CLOCK), a decision box
  with numbered options + countdown, a left checklist panel, a right
  panel with a mini house and the rival skip, and a quantified footer
  line whose every number is a real constant in `config.js`. All four
  shots are mid-match with non-zero scores; no SCORE 0 frame.

## The game itself

8 ends, 16 stones an end, hammer that passes to the team that did not
score, curl physics (handle + sweeping bends the stone; sweeping cuts
friction and halves curl), elastic stone collisions, hog-line and
back-line removal, end scoring by distance to the button, and an AI
rival (Ivan) that plays the same four calls. Drag from the hack to
throw, hold pointer/Space to sweep, 1-4 to pick a call, A for
autopilot, N for the next end, R to restart.

## Self-test (in-page, `?selftest=1`)

14 checks on each of seeds 1, 2, 3, 7, 42, 99 — **14/14 on every
seed**: RNG determinism, 8 ends, 16 stones/end, draw reaches the
house, hog-line removal, back-line removal, collision transfer,
sweep extends travel, curl bends the stone, scoring 2-0, freeze rests
touching (gap 22-32 px), freeze weighs 46 with a friendly stone in
the house, autopilot picks freeze, and a full autopilot match playing
8 ends / 128 stones to the end (seed 1 finishes 4-4). Two things the
self-test caught and fixed: the autopilot stalled after the first
scored end (it waited for a human keypress; it now advances itself),
and the full-match tick guard was too small (end 1 alone takes ~2,900
ticks at 30 Hz; guard raised to 60,000).

## Verification

- Positive: `MAKEFUN_OUTPUT_DIR=<scratch> node main.ts` exits 0,
  writes `dossier.json`, copies `game/` + 4 screenshots.
- Negative: breaking one game script in a copy of the build makes
  `main.ts` exit 1 naming the file.
- `node main.ts` runs under Node 22 as the grader runs it; the
  program uses only the standard library and `buildDossier` from the
  kit's verbatim `vendor/makefun-game.ts`.
