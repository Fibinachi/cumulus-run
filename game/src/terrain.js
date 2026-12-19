// terrain.js — the world height field: hills, coastline, river, runway flattening and hashed field patches.

import { hash2, clamp, smoothstep, lerp } from './config.js';

const HILLS = [
  // amp, wavelength, phase
  [26, 900, 0.4],
  [14, 430, 2.1],
  [7, 190, 4.7],
  [3.2, 96, 1.3],
];

export const WATER_LEVEL = -2;

const h2 = (x, y) => hash2(x, y);

function hillProfile(x, z) {
  let v = 0;
  for (const [amp, wl, ph] of HILLS) {
    v += amp * (0.62 * Math.sin(x / wl + ph) * Math.cos(z / (wl * 0.74) - ph * 0.6)
      + 0.38 * Math.sin((x + z) / (wl * 1.37) + ph * 1.9));
  }
  return v;
}

// Coast: land to the east (+z), open water to the west. The shoreline meanders a little.
function coastShift(x) {
  return 250 + 110 * Math.sin(x / 1500) + 45 * Math.sin(x / 410 + 1.7);
}

// The river runs roughly along x, cutting a valley across the land.
function riverCentre(x) {
  return 160 + 90 * Math.sin(x / 780 + 0.9) + 26 * Math.sin(x / 240);
}

function riverDepth(x, z) {
  const d = Math.abs(z - riverCentre(x));
  const width = 34 + 14 * Math.sin(x / 300);
  if (d > width) return 0;
  return -6 * smoothstep(width, width * 0.35, d);
}

export function landHeight(x, z) {
  const cs = coastShift(x);
  const sea = smoothstep(cs + 40, cs - 210, z);   // 0 on land, 1 out at sea
  let h = hillProfile(x, z);
  h = h * (1 - sea * 0.96) - sea * 9;
  // a gentle rise toward the north so the ridge survey point sits up high
  h += 10 * smoothstep(60, 340, z) * smoothstep(-4000, 800, x) * 0.6;
  h += 7 * Math.sin(x / 2100) * smoothstep(cs, cs - 120, z);
  h += riverDepth(x, z);
  return h;
}

// The runway lies along z at x = 300, from z = 120 to z = 500, flat at y = 0, with
// the ground easing away from the strip so the threshold sits in a mown apron.
export const RUNWAY = { x: 300, z0: 120, z1: 500, width: 40 };

export function surfaceHeight(x, z) {
  let h = landHeight(x, z);
  const across = smoothstep(160, 34, Math.abs(x - RUNWAY.x));
  const along = smoothstep(RUNWAY.z0 - 150, RUNWAY.z0 - 40, z) * smoothstep(RUNWAY.z1 + 150, RUNWAY.z1 + 40, z);
  const strip = across * along;
  if (strip > 0) h = lerp(h, 0, strip);
  return h;
}

// Field patchwork: quantised rotated cells, each with a stable colour index and a hedge border.
export function fieldPatch(x, z) {
  const u = x * 0.86 + z * 0.5;
  const v = -x * 0.5 + z * 0.86;
  const cell = 128;
  const i = Math.floor(u / cell);
  const j = Math.floor(v / cell);
  const fu = u - i * cell;
  const fv = v - j * cell;
  const edge = Math.min(fu, cell - fu, fv, cell - fv);
  const kind = Math.floor(h2(i, j) * 6);
  return { kind, edge, key: i * 131.1 + j * 71.7 };
}

export function treeAt(x, z, h) {
  const cx = Math.floor(x / 22);
  const cz = Math.floor(z / 22);
  const r = h2(cx * 3.1, cz * 5.7);
  if (r > 0.14) return null;
  if (h < 1.6 || h > 44) return null;
  if (Math.abs(x - 300) < 170) return null;
  const px = cx * 22 + h2(cx, cz + 9) * 20;
  const pz = cz * 22 + h2(cx + 9, cz) * 20;
  return { x: px, z: pz, h: surfaceHeight(px, pz), size: 0.7 + h2(cx + 3, cz + 4) * 0.9 };
}

// The colour family for a patch of ground, chosen from patch kind and height.
const FIELD_COLOURS = [
  [116, 150, 78], [146, 168, 82], [124, 158, 70], [166, 174, 96], [100, 138, 74], [152, 148, 92],
];

export function groundColour(x, z, h) {
  if (h < WATER_LEVEL + 0.4) return [92, 128, 150];
  const p = fieldPatch(x, z);
  const base = FIELD_COLOURS[p.kind];
  const shade = clamp(1 + (h / 60) * 0.22, 0.86, 1.16);
  if (p.edge < 4) return [70 + shade * 6, 100, 62];   // hedgerows between fields
  const river = riverDepth(x, z) < -1.5;
  if (river) return [96, 132, 154];
  return [base[0] * shade, base[1] * shade, base[2] * shade];
}
