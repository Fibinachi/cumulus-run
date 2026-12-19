// light.js — the world's sun. One state carries elevation, azimuth, sun colour, ambient fill,
// haze and cloud-shadow strength; sky, ground, trees, water, runway, paint and panel all read it.

import { W, H, FOCAL, clamp, lerp, smoothstep, mix3 } from './config.js';

const DEG = Math.PI / 180;

/** Light for a clock hour, 5.2 to 20.8: the sun climbs east and sets west. */
export function makeLight(hour) {
  const day = clamp((hour - 5.2) / 15.6, 0, 1);
  return makeLightAt(Math.sin(Math.PI * day) * 72, 78 + day * 206, hour);
}

/** Light for a stated elevation and azimuth in degrees. */
export function makeLightAt(el, az, hour = 12, extra = {}) {
  const warm = smoothstep(40, 5, el);        // 0 with the sun high, 1 at the horizon
  const l = {
    hour, el, az, warm,
    sun: mix3([255, 250, 236], [255, 150, 76], warm * 0.96),
    sunI: 1.06 + 0.5 * warm,
    amb: mix3([104, 142, 194], [255, 134, 96], warm * 0.96),
    ambI: 0.44 - 0.05 * warm,
    bounce: 0.05 + 0.16 * warm,              // warm light thrown back up off the ground
    haze: mix3([170, 202, 230], [253, 168, 110], warm * 0.96),
    // only the horizon band turns warm. Above it the sky stays blue and merely deepens, which is
    // what a real low sun does; tinting the whole dome magenta just reads as a purple filter
    skyTop: mix3([8, 84, 214], [10, 44, 130], warm * 0.7),
    skyMid: mix3([58, 152, 250], [66, 122, 200], warm * 0.55),
    skyLow: mix3([180, 224, 254], [255, 168, 88], warm),
    skyHorizon: mix3([198, 230, 254], [255, 130, 44], warm),
    cloudLit: mix3([255, 253, 244], [255, 176, 96], warm),
    cloudShade: mix3([128, 156, 214], [150, 88, 132], warm),
    hazeWarm: mix3([170, 202, 230], [255, 176, 108], Math.min(1, warm * 1.05)),
    cloud: 0,
    shadowPhase: 0,
    spec: 0,
    ...extra,
  };
  const e = el * DEG, a = az * DEG;
  // unit vector pointing from the world toward the sun
  l.dir = [Math.cos(e) * Math.sin(a), Math.sin(e), Math.cos(e) * Math.cos(a)];
  const hl = Math.hypot(l.dir[0], l.dir[2]) || 1;
  l.away = [-l.dir[0] / hl, -l.dir[2] / hl];              // shadows fall this way
  l.stretch = clamp(1 / Math.tan(Math.max(3.5, el) * DEG), 0, 10);
  return l;
}

/** Where the sun sits on screen, in pixels. Depth <= 0 means it is behind the camera. */
export function sunScreen(cam, l, pitchPx) {
  const ch = Math.cos(-cam.heading), sh = Math.sin(-cam.heading);
  const vx = l.dir[0] * ch - l.dir[2] * sh;
  const vz = l.dir[0] * sh + l.dir[2] * ch;
  const vy = l.dir[1];
  return {
    x: W / 2 + (vx / Math.max(0.001, vz)) * FOCAL,
    y: H / 2 - (vy / Math.max(0.001, vz)) * FOCAL + pitchPx,
    vz,
  };
}

/** Diffuse response of a surface whose normal has this much sunward tilt. */
export function lambert(l, nx, ny, nz) {
  return Math.max(0, nx * l.dir[0] + ny * l.dir[1] + nz * l.dir[2]);
}

/** Sun plus sky fill plus ground bounce, as a per-channel multiplier, for a lit surface. */
export function shadeKey(l, lam) {
  const k = l.sunI, b = l.bounce;
  return [
    (l.amb[0] * l.ambI + l.sun[0] * (lam * k + b)) / 255,
    (l.amb[1] * l.ambI + l.sun[1] * (lam * k + b)) / 255,
    (l.amb[2] * l.ambI + l.sun[2] * (lam * k + b)) / 255,
  ];
}

/** Shadow cast by the broken cloud deck. Bands, not noise: the deck is laid in long strips, so a
 *  sun in the south-west throws wide alternating dark and bright strips across the land. */
export function cloudShadow(wx, wz, l) {
  if (l.cloud < 0.01) return 1;
  // strips run roughly along the deck, skewed by the sun's azimuth so they lean the right way
  const across = wx * 0.0068 + wz * 0.0021 + l.shadowPhase;
  const wobble = Math.sin(wz * 0.0022 + wx * 0.0011) * 0.9;
  const band = Math.sin(across + wobble);
  // a second, coarser band so the strips are not all the same width
  const coarse = Math.sin(across * 0.41 + 1.7);
  const s = smoothstep(-0.3, 0.5, band * 0.74 + coarse * 0.32);
  return 1 - l.cloud * (1 - s) * 0.62;
}

/** Distance haze mixed colour: tints rather than greys, and warm near the sun side. */
export function hazeColour(l, d, far) {
  const t = smoothstep(far * 0.16, far, d);
  return { c: l.haze, t };
}
