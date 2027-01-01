// Ember Ice — Lantern Rink curling: shared constants.
// Every number the HUD and footer quote comes from here, so the footer
// line is a true count of what the code actually has.
export const CANVAS_W = 1280;
export const CANVAS_H = 720;

export const TOP_H = 46; // top bar height

// The sheet, in canvas pixels. A real sheet is 44.5 m long; this one is
// drawn compressed so the whole house fits on one screen. It starts
// below the lantern garland (y 46-84) so the lanterns stay visible.
export const SHEET = { x: 316, y: 86, w: 648, h: 510 };
export const HOUSE = { x: 640, y: 200, r: 88 }; // 12-foot ring
export const HOUSE_RINGS = [88, 56, 28, 10]; // 12ft, 8ft, 4ft, button
export const TEE_Y = 200;
export const BACK_LINE_Y = 124;
export const FAR_HOG_Y = 362;
export const NEAR_HOG_Y = 520;
export const HACK = { x: 640, y: 580 };

export const STONE_R = 13;
export const ENDS = 8;
export const STONES_PER_END = 16;
export const STONES_PER_TEAM = 8;
export const TOTAL_STONES = ENDS * STONES_PER_END; // 128

export const TEAMS = {
  red: { name: 'EMBER', skip: 'Mara', color: '#e5484d', dark: '#8f1d22', light: '#ff8a7a' },
  blue: { name: 'FROST', skip: 'Ivan', color: '#3a86ff', dark: '#173a75', light: '#8fc1ff' },
};

// Physics, in canvas pixels and seconds.
export const FRICTION = 26; // px/s^2, bare ice
export const SWEEP_FRICTION = 0.62; // sweeping cuts friction to 62%
export const CURL_ACCEL = 4; // px/s^2 lateral at full draw weight (~30 px drift on a draw)
export const SWEEP_CURL = 0.5; // sweeping halves the curl
export const STOP_SPEED = 4; // px/s below which a stone is at rest
export const WEIGHTS = { guard: 118, draw: 145, freeze: 138, takeout: 285 };

// The four calls. Freeze weight 46 is the AI's assessed weight in a
// freeze situation (a friendly stone sitting in the house); the weights
// are computed live by evaluateCalls in world.js.
export const CALLS = ['draw', 'takeout', 'guard', 'freeze'];
export const CALL_LABELS = { draw: 'Draw', takeout: 'Take-out', guard: 'Guard', freeze: 'Freeze' };
export const CALL_KEYS = { draw: '1', takeout: '2', guard: '3', freeze: '4' };
export const CALL_COUNTDOWN = 15; // seconds to pick a call

// Skip Mara's spoken calls: two wordings per call, each a concrete tactic.
export const MARA_LINES = {
  draw: [
    'Mara calls: draw to the button, soft hands, let it die on the pin.',
    'Mara calls: draw behind the tee line, weight just enough to sit.',
  ],
  takeout: [
    'Mara calls: take-out on their shot stone, hit and roll to the wing.',
    'Mara calls: peel their stone out, full weight, hold the line.',
  ],
  guard: [
    'Mara calls: guard high on the centre line, protect the house.',
    'Mara calls: corner guard, tight to the line, give them nothing.',
  ],
  freeze: [
    'Mara calls: freeze to our own, bury it behind the guard.',
    'Mara calls: freeze on our shot stone, nose to nose, no daylight.',
  ],
};
export const IVAN_LINES = {
  draw: 'Ivan calls: draw to the four-foot, hide it deep.',
  takeout: 'Ivan calls: take-out, clear their stone off the button.',
  guard: 'Ivan calls: guard up front, make them go around.',
  freeze: 'Ivan calls: freeze on his own, cheek to cheek.',
};

// Atmosphere: 9 paper lanterns along the top, each with a halo and a
// warm glow pool on the ice below it.
export const LANTERN_COUNT = 9;
export const LANTERN_XS = [70, 200, 330, 460, 590, 720, 850, 980, 1110];
export const GLOW_POOLS = 9;

// The six bottom gauges (flight-study lesson: a row of round gauges).
export const GAUGES = ['WEIGHT', 'CURL', 'SWEEP', 'ICE', 'LINE', 'CLOCK'];

// Left checklist: each item is checked from real match state.
export const CHECKLIST = [
  { id: 'first-blood', label: 'Score first blood' },
  { id: 'guard', label: 'Place a guard' },
  { id: 'freeze', label: 'Freeze to our own' },
  { id: 'takeout', label: 'Take out their shot stone' },
  { id: 'steal', label: 'Steal an end' },
  { id: 'finish', label: 'Finish all 8 ends' },
];

// Quantified footer: every number is a real constant above.
export function footerLine(state) {
  const parts = [
    `${ENDS} ENDS`,
    `${STONES_PER_END} STONES PER END`,
    `${TOTAL_STONES} STONES`,
    `${CALLS.length} CALLS`,
    `${LANTERN_COUNT} LANTERNS`,
    `${GAUGES.length} GAUGES`,
    '2 SKIPS',
    `AUTOPILOT CLEARED ${state.autopilotEnds}/8 ENDS`,
    `SEED ${state.seed}`,
  ];
  return parts.join('  ·  ');
}
