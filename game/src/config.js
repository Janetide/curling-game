// Every tuning number and colour in one place. The sheet is drawn foreshortened
// (a real sheet is about nine times as long as it is wide, so the length is
// compressed on screen); the physics runs in sheet units where the sheet is
// 100 long and 12 wide, the tee sits at x = 88 and the hack at x = 2.
// The renderer maps physics to screen, so no rule below depends on pixels.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** Sheet geometry, in sheet units. */
export const SHEET = {
  length: 100,
  width: 12,
  hackX: 2,
  hogX: 22,
  teeX: 88,
  backX: 94,
  centreY: 6,
  /** House ring radii, in sheet units (12 ft, 8 ft, 4 ft, button). */
  rings: [4.6, 3.1, 1.55, 0.75],
  /** A stone's radius, in sheet units. */
  stoneR: 0.37,
  /** Stones stop counting when they cross the back line or leave the sides. */
  sideY: 6.0,
};

/** How a thrown stone slows and bends. */
export const THROW = {
  /** Deceleration from the ice, sheet units per second squared. */
  friction: 3.2,
  /** Friction while the brush is down (sweeping keeps a stone going). */
  sweepFriction: 2.1,
  /** Lateral drift, sheet units per second squared, at full curl. */
  curl: 0.55,
  /** Curl while sweeping: the brush straightens the line. */
  sweepCurl: 0.22,
  /** A draw just reaches the button; a take-out clears the house. */
  drawSpeed: 24.0,
  guardSpeed: 17.5,
  takeoutSpeed: 33.0,
  /** Weight the player can dial, 0..100, maps to this speed range. */
  minSpeed: 13,
  maxSpeed: 36,
  /** Restitution of a stone-on-stone hit. */
  bounce: 0.92,
};

/** The match: 8 ends, 8 stones a team an end, 16 a end. */
export const MATCH = {
  ends: 8,
  stonesPerTeam: 8,
  /** Seconds a call stays open before the default (draw) is taken. */
  callSeconds: 8,
};

export const TEAMS = {
  ember: { name: 'Ember', short: 'EMB', colour: '#e8542f', dark: '#a83216', stone: '#d8482a' },
  frost: { name: 'Frost', short: 'FRO', colour: '#3fa7e8', dark: '#1d6fb0', stone: '#2f8fd0' },
};

export const PALETTE = {
  backdrop: '#0d1026',
  arena: '#141a38',
  boards: '#1d2450',
  crowd: '#232c5e',
  ice: '#cfe4ef',
  iceShade: '#a9c6d8',
  iceLine: '#7fa8c4',
  redLine: '#c0392b',
  blueLine: '#2471a3',
  panel: '#171d3d',
  panelEdge: '#2c3566',
  text: '#eef2fb',
  muted: '#9aa5c9',
  gold: '#f2c94c',
  green: '#58c98a',
  trail: 'rgba(255,255,255,0.5)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best match result is kept between visits (this browser only). */
export const BEST_KEY = 'ember-ice.best';
