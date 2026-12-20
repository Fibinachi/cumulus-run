// terrain.js — the world height field: coastline, meandering river, rolling hills, the flattened
// runway apron, field patchwork and the tree scatter. All pure functions of world x, z.

import { hash2, clamp, smoothstep, lerp } from './config.js';

export const WATER_LEVEL = -2.5;
export const RUNWAY = { x: 300, z0: 120, z1: 520, width: 40 };

// The runway lies along z at x = 300, so the whole course runs north; the coastline runs roughly
// north too, out to the west, and the hills climb away to the east.
const COAST_X = -820;

function coastX(z) {
  // the shoreline meanders as it runs north
  return COAST_X + 120 * Math.sin(z / 1300) + 46 * Math.sin(z / 380 + 1.1);
}

function coastInfluence(x, z) {
  // 0 inland, 1 out at sea: a soft shelf about 200 units wide where the beach sits
  return smoothstep(coastX(z) + 210, coastX(z) - 20, x);
}

// The river: a valley cutting north-south across the land, crossed on the gate run.
function riverX(z) {
  return -210 + 240 * Math.sin(z / 780 + 0.6) + 70 * Math.sin(z / 260 + 2.2);
}

function riverCut(x, z) {
  const d = Math.abs(x - riverX(z));
  const width = 30 + 12 * Math.sin(z / 320);
  if (d > width * 2.4) return 0;
  const bed = -7 * smoothstep(width * 2.2, width * 0.25, d);
  // banks rise gently back up away from the water
  return bed - 3 * smoothstep(width * 2.4, width, d);
}

function hills(x, z) {
  let h = 0;
  // big rolling shapes
  h += 26 * Math.sin(x / 900 + 0.5) * Math.cos(z / 1100 - 0.3);
  h += 20 * Math.sin((x + z) / 640 + 1.9);
  // the eastern ridge that the survey waypoint sits on
  h += 46 * smoothstep(200, 900, x) * smoothstep(-600, 600, z);
  // medium and small detail
  h += 11 * Math.sin(x / 260 - 0.7) * Math.cos(z / 310 + 1.4);
  h += 5.5 * Math.sin((x * 0.7 - z * 0.9) / 150 + 0.2);
  h += 2.4 * Math.sin((x * 1.3 + z) / 78 + 3.1);
  return h;
}

export function landHeight(x, z) {
  const sea = coastInfluence(x, z);
  let h = hills(x, z);
  // inland height lifts slightly going north so the horizon has a ridge line
  h += 12 * smoothstep(200, 2600, z);
  h += riverCut(x, z);
  // blend down into the sea, and add a dune berm right at the shoreline
  h = lerp(h, -11, sea);
  h += 3.4 * Math.sin(sea * Math.PI) * smoothstep(-0.2, 0.6, Math.sin(x / 300));
  return h;
}

// The runway and a mown apron around it are dead flat, easing into the land at the edges.
export function surfaceHeight(x, z) {
  let h = landHeight(x, z);
  const across = smoothstep(190, 34, Math.abs(x - RUNWAY.x));
  const along = smoothstep(RUNWAY.z0 - 190, RUNWAY.z0 - 50, z) * smoothstep(RUNWAY.z1 + 190, RUNWAY.z1 + 50, z);
  const strip = across * along;
  if (strip > 0) h = lerp(h, 0, strip);
  return h;
}

// Field patchwork: rotated rectangular cells, each with a stable crop colour and a hedge border.
export function fieldPatch(x, z) {
  const u = x * 0.9 + z * 0.44;
  const v = -x * 0.44 + z * 0.9;
  const cell = 132;
  const i = Math.floor(u / cell);
  const j = Math.floor(v / cell);
  const fu = u - i * cell;
  const fv = v - j * cell;
  const edge = Math.min(fu, cell - fu, fv, cell - fv);
  const kind = Math.floor(hash2(i, j) * 8);
  // a sub-row of the field gets a slightly different crop, like strips of ploughing
  const strip = hash2(i * 2.3, j * 1.7) > 0.45 ? Math.floor((fv / cell) * 6) % 2 : 0;
  return { kind, edge, strip, key: i * 131.1 + j * 71.7 };
}

// Albedos, not final colours: the renderer multiplies these by the world light before they hit
// the canvas, so every entry here is read as "how much of the sun does this crop return".
const FIELD_COLOURS = [
  [116, 196, 48],   // young pasture
  [188, 196, 40],   // hay, hot yellow
  [58, 168, 52],    // dark grass
  [204, 178, 44],   // stubble
  [34, 152, 66],    // meadow
  [186, 120, 48],   // ploughed earth
  [92, 184, 54],    // rye
  [142, 202, 50],   // lucerne, the bright one
];
const HEDGE = [26, 98, 22];

export function groundColour(x, z, h) {
  if (h < WATER_LEVEL + 0.3) {
    const deep = smoothstep(WATER_LEVEL + 0.3, WATER_LEVEL - 6, h);
    return [30 - deep * 10, 128 - deep * 30, 196 - deep * 18];
  }
  const p = fieldPatch(x, z);
  const base = FIELD_COLOURS[p.kind];
  const shade = 0.92 + p.strip * 0.12;
  if (p.edge < 4.2) return [HEDGE[0] * shade, HEDGE[1] * shade, HEDGE[2] * shade];
  // the mown apron around the strip: pasture with mower stripes, so the near ground beside the
  // runway reads as tended grass instead of one flat slab of green
  const across = smoothstep(190, 34, Math.abs(x - RUNWAY.x));
  const along = smoothstep(RUNWAY.z0 - 190, RUNWAY.z0 - 50, z) * smoothstep(RUNWAY.z1 + 190, RUNWAY.z1 + 50, z);
  if (across * along > 0.35) {
    const mow = Math.sin((z + x * 0.35) / 7.5) > 0 ? 1 : 0.83;
    return [100 * mow, 190 * mow, 48 * mow];
  }
  // the river valley, the sand and the bare rock on the high ridge read as their own ground
  if (h < -0.2) return [120, 158, 152];
  if (h < 1.6) return [222, 204, 152];
  if (h > 78) return [176, 168, 140];
  return [base[0] * shade, base[1] * shade, base[2] * shade];
}

/** One tree per try, or nothing: sparse woods, hedgerows and clumps on the open fields. */
export function treeAt(x, z, h) {
  const cell = 26;
  const cx = Math.floor(x / cell);
  const cz = Math.floor(z / cell);
  const r = hash2(cx * 3.1, cz * 5.7);
  if (r > 0.42) return null;
  if (h < 1.8 || h > 96) return null;
  if (Math.abs(x - RUNWAY.x) < 150 && z > -40 && z < 660) return null;
  // clumping: a second hash decides whether this cell is woodland or a lone tree
  const wooded = hash2(Math.floor(cx / 4) * 1.7, Math.floor(cz / 4) * 2.9) > 0.62;
  if (!wooded && r > 0.13) return null;
  const px = cx * cell + hash2(cx, cz + 9) * (cell - 3);
  const pz = cz * cell + hash2(cx + 9, cz) * (cell - 3);
  const size = 0.8 + hash2(cx + 3, cz + 4) * 1.1;
  return { x: px, z: pz, h: surfaceHeight(px, pz), size };
}
