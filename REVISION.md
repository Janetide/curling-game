# Revision notes — Ember Ice

How this entry changed between its first draft and the version committed,
and what each change was judged against.

## v1 — first full build

A complete game: 8 ends, 16 stones an end, hammer, three calls (draw /
take-out / guard), sweeping, curl, collisions, hog-line and back-line rules,
an AI opponent, and the full HUD (decision box, checklist, ice panel,
mini house, seven gauges, quantified footer). The in-page self-test
(`?selftest=1`) ran 11 checks.

**What the test caught:** two failures. A draw stopped at x = 65, twenty
units short of the button, and a full autopilot match ended 0–0 — no stone
ever reached the house. The friction was tuned for the distance from the
hog line, but a stone starts at the hack, 86 units from the tee, not 66.

**Fix:** friction 4.4 → 3.2, sweeping friction 2.9 → 2.1, guard weight
30 → 38 (a guard must rest in front of the house, not short of it). The
autopilot now sweeps only on take-outs: sweeping a draw all the way
carries it past the back line. After the fix the draw rests at x = 88.7,
and autopilot matches finish 2–4 : 1–3 across six seeds.

## v2 — the curl pointed the wrong way

The browser console caught `STEP is not defined` in world.js (a missing
import) — fixed. Then the curl: the stone bent toward the bottom of the
sheet while the HUD said "Turns up". The sign was flipped in the physics
so curl 1 bends toward the top, matching the label, and the autopilot's
aim compensation was re-measured: a draw bends about 4.4 units over its
flight, not the 1.6 first guessed, so the aim now stands 4.0 wide of the
target. Draws land on the button instead of 2–3 units wide of it.

## v3 — screenshots, review round 1

The first four frames showed the game's own code, but three of them were
near-empty sheets: a fresh end has no stones on it yet, and the title
screen sat over a 0–0 match. The LAST STONE panel overflowed ("Draw to
the butt…") and showed a cumulative 110 s of sweeping as if one stone had
been swept that long; the brush trail was a fat white smear.

**Fix:** every shot is staged mid-match with stones on the sheet and a
score on the board (the title over a scored sheet, the play and call shots
six stones into an end). The panel uses short call names and the swept
seconds of the last throw only (recorded per stone). The trail is slimmer
and fades faster.

## v4 — screenshots, review round 2

The play and end frames still showed only one or two stones: the
opponent takes out every enemy stone near the button, so the house never
fills. Two changes: the opponent now takes out only a stone sitting
within 2.0 units of the button (a draw to beat it is the better play
otherwise), and the screenshot scenes stage draws through the real
physics with the aim spread around the button, so stones pile up in and
around the house the way a draw-heavy end really looks. The play and call
shots were also re-staged so the stone in question is Ember's — the human
side — instead of Frost's. The house now shows 5–6 mixed stones mid-end
and 16 in the scored end, with the mini-map and "Closest" lines agreeing.

## v5 — R2: evening rink, Skip Mara, a fourth call, no more modal walls

A. The Lantern Rink is now visible: deep navy night, nine big paper
lanterns with halos and cords strung above the sheet, warm amber glow
pools on the ice under each one, evening-blue ice with pebble speckle, a
diagonal sheen and a soft vignette. The HUD layout and all panels are
unchanged; the first screenshot reads "evening lantern rink" at a glance.
B. Skip Mara speaks: every call carries one of her lines ("Mara calls:
freeze to our own, bury it behind the guard."), two wordings per call.
The decision strip shows her suggestion before the pick; the strip under
the sheet shows the chosen line while the stone slides.
C. A fourth call, Freeze (key 4, weight 46): it aims at a friendly stone
in the house and rests touching it, counted in the footer, the checklist
and the match-over line; the opponent freezes when its own stone sits on
the button, and the autopilot's aim compensation and no-sweep rule cover
it like a draw.
D. The centre modals are gone: YOUR CALL is now a two-line strip under
the sheet, and END SCORED is a small card at the top of the sheet, so the
house and its stones stay visible in both frames.
E. The top bar grew a second row: one small tab per finished end
(E1 2–0, E2 0–1, …) plus the end in progress.
F. All four screenshots re-staged and re-rendered with shoot.py, mid-match
with non-zero scores, Mara's line in the call shot, 16 stones in the end
shot. 1280×720, each under 256 KiB.

**What the test caught:** three things. (1) A guard could never count:
the old code counted a guard only when the stone rested *in* the house,
but guard weight rests at x = 75.7, short of the house — so every R1
footer read 0 GUARDS even when guards were played. A guard now counts
when it rests past the hog line and short of the house, and the self-test
has a guard check for it. (2) The first freeze band (own stone within
2.0 of the button) crowded the guard out of the autopilot entirely;
narrowing it to 1.2 restored the guard's band. Autopilot matches still
show guards = 0 on all six seeds — draws land too tight for the guard
band to trigger — left as is: the call itself works and counts, and
widening draw error to force guards would have broken draw accuracy.
(3) The scored-end shot showed the tab "E1 0–1" twice: the current-end
chip repeated the finished end's number. The chip is now left out while
the end is being scored. A first ice-darkening pass still read pale
blue-grey on the cover, so the gradient was darkened again and the
vignette deepened; the brush trail read as a fat white smear and was
slimmed.

## Final state

Self-test 14/14 on six seeds (1, 2, 3, 7, 42, 99). `node main.ts` writes
the dossier and copies game/ + 4 screenshots (exit 0); a broken game
script fails loudly (exit 1, file named). Screenshots are real renders of
the game's own code in headless Chromium, 1280×720, each under 256 KiB.
