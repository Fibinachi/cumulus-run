// config.js — the fixed field size, camera, flight numbers, palette and the small maths helpers.

export const W = 1280;
export const H = 720;
export const PANEL_TOP = 566;        // the instrument panel starts here and fills the bottom

export const FOCAL = 742;            // pixels per world unit at one unit of depth
export const HAZE = [175, 199, 218];
export const SKY_HIGH = [26, 86, 152];
export const SKY_LOW = [186, 213, 232];
export const SUN_TINT = [255, 244, 214];

export const COLORS = {
  panel: '#141b24',
  panelEdge: '#2b3947',
  bezel: '#0b1017',
  face: '#1a2431',
  ink: '#e8eef3',
  dim: '#8ea3b5',
  amber: '#e9a63a',
  red: '#d8442f',
  green: '#69c07a',
  cyan: '#6fd0e0',
  gate: '#f08a2a',
  gateHot: '#ffd27a',
};

export const FLIGHT = {
  thrust: 24,           // knots per second of acceleration at full throttle
  drag: 0.0011,         // speed squared drag coefficient
  climbToll: 30,        // knots per second bled per radian of climb
  diveGain: 22,         // knots per second gained per radian of dive
  stallSpeed: 44,
  maxSpeed: 215,
  pitchRate: 1.05,      // radians per second at full stick
  rollRate: 2.1,
  maxPitch: 0.60,
  maxRoll: 0.92,
  turnRate: 1.05,       // radians per second of heading change, scaled by bank and speed
  rudderYaw: 0.30,
  stallDrop: 0.55,      // how hard the nose falls when stalled
  fuelBurn: 0.085,      // percent of tank per second at full throttle
  climbFactor: 0.62,    // vertical speed = m/s * sin(pitch) * climbFactor
  liftOffSpeed: 56,
  gearDrag: 0.0002
};

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;

export function smoothstep(a, b, v) {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

export function wrapPi(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

// Cheap deterministic noise so the land looks scattered but never changes between runs.
export function hash2(x, y) {
  const h = Math.sin(x * 127.1 + y * 311.7 + 74.7) * 43758.5453;
  return h - Math.floor(h);
}

export function rgb(c, k = 1) {
  return 'rgb(' + ((c[0] * k) | 0) + ',' + ((c[1] * k) | 0) + ',' + ((c[2] * k) | 0) + ')';
}

export function mix3(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

export function fmtTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  return String(m).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}

export function pad3(n) {
  return String(((Math.round(n) % 360) + 360) % 360).padStart(3, '0');
}

export function pad4(n) {
  return String(Math.max(0, Math.round(n))).padStart(4, '0');
}
