// render.js — the world seen from the chase camera: the lit sky, a cumulus deck with lit tops and
// shaded bases, ground bands shaded by the real sun vector, long tree shadows. Every colour here
// is an albedo times the light state in light.js, so the four shots differ because the light does.

import { W, H, FOCAL, clamp, lerp, smoothstep, hash2, rgb, mix3 } from './config.js';
import { surfaceHeight, groundColour, treeAt, RUNWAY } from './terrain.js';
import { sunScreen, shadeKey, cloudShadow } from './light.js';

// --- camera ------------------------------------------------------------------------------
export function makeCamera() {
  return { x: RUNWAY.x, y: 40, z: 80, heading: 0, roll: 0, pitch: 0, shake: 0, lookDown: -96 };
}

export function lookOf(cam) {
  return cam.lookDown ?? -96;
}

// The chase camera trails the aircraft in its own heading, smoothed on every value so a
// twitchy stick never snaps the horizon around.
export function updateCamera(cam, s, dt) {
  const trail = 42;
  const tx = s.x - Math.sin(s.heading) * trail;
  const tz = s.z - Math.cos(s.heading) * trail;
  const k = clamp(dt * 4.2, 0, 1);
  cam.x = lerp(cam.x, tx, k);
  cam.z = lerp(cam.z, tz, k);
  cam.y = lerp(cam.y, s.y + 13, clamp(dt * 3.0, 0, 1));
  cam.heading = lerp(cam.heading, s.heading, clamp(dt * 3.4, 0, 1));
  cam.roll = lerp(cam.roll, s.roll * 0.55, clamp(dt * 3.0, 0, 1));
  cam.pitch = lerp(cam.pitch, s.pitch * 0.4, clamp(dt * 3.0, 0, 1));
  cam.shake = Math.max(0, cam.shake - dt * 1.8);
}

/** World point to screen: yaw by heading, then a pitch shift in pixels. */
export function project(cam, wx, wy, wz) {
  const dx = wx - cam.x, dy = wy - cam.y, dz = wz - cam.z;
  const ch = Math.cos(-cam.heading), sh = Math.sin(-cam.heading);
  const vx = dx * ch - dz * sh;
  const vz = dx * sh + dz * ch;
  if (vz <= 1.2) return null;
  const s = FOCAL / vz;
  const pitchPx = cam.pitch * 420 + lookOf(cam);
  return {
    x: W / 2 + vx * s,
    y: H / 2 - dy * s + pitchPx,
    s,
    d: Math.sqrt(dx * dx + dy * dy + dz * dz),
  };
}

// --- sky ---------------------------------------------------------------------------------
export function paintSky(ctx, cam, l) {
  const pitchPx = cam.pitch * 420 + lookOf(cam);
  const horizon = H / 2 + pitchPx;
  // the gradient is anchored on the horizon, not on the screen, so the pale warm band always
  // sits where the land meets the sky instead of being hidden behind the ground
  const top = Math.max(-0.6, Math.min(horizon - 620, horizon - 120));
  const g = ctx.createLinearGradient(0, top, 0, horizon + 40);
  const span = Math.max(60, horizon + 40 - top);
  g.addColorStop(0, rgb(l.skyTop));
  // one clean mid stop, then the pale band right at the horizon: too many stops turns the
  // upper sky into a dull lavender wash instead of a blue that deepens with height
  g.addColorStop(clamp((horizon * 0.5 - top) / span, 0.05, 0.9), rgb(l.skyMid));
  g.addColorStop(clamp((horizon * 0.93 - top) / span, 0.1, 0.97), rgb(l.skyLow));
  g.addColorStop(1, rgb(l.skyHorizon));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, Math.max(H, horizon + 40));

  // horizon haze: a band that thickens toward the ground so the land dissolves into it
  const hz = 'rgba(' + (l.haze[0] | 0) + ',' + (l.haze[1] | 0) + ',' + (l.haze[2] | 0) + ',';
  const band = ctx.createLinearGradient(0, horizon - 210, 0, horizon + 210);
  band.addColorStop(0, hz + '0)');
  band.addColorStop(0.55, hz + (0.3 + l.warm * 0.5).toFixed(3) + ')');
  band.addColorStop(1, hz + (0.9 + l.warm * 0.08).toFixed(3) + ')');
  ctx.fillStyle = band;
  ctx.fillRect(0, horizon - 210, W, 440);

  // the sun's wash across the sky: wide, so a low sun warms the whole horizon even off-frame
  const sp = sunScreen(cam, l, pitchPx);
  const sunX = clamp(sp.x, -1400, W + 1400);
  const sunY = clamp(sp.y, horizon - 900, horizon + 60);
  const R = 520 + l.warm * 460;
  const wash = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, R);
  const sc = l.sun[0] | 0, sg = l.sun[1] | 0, sb = l.sun[2] | 0;
  if (sp.vz > 0.02) {
    wash.addColorStop(0, 'rgba(' + sc + ',' + sg + ',' + sb + ',' + (0.42 + 0.34 * l.warm).toFixed(2) + ')');
    wash.addColorStop(0.1, 'rgba(' + sc + ',' + sg + ',' + sb + ',' + (0.2 + 0.16 * l.warm).toFixed(2) + ')');
    wash.addColorStop(0.42, 'rgba(' + sc + ',' + sg + ',' + sb + ',' + (0.06 + 0.1 * l.warm).toFixed(2) + ')');
    wash.addColorStop(1, 'rgba(' + sc + ',' + sg + ',' + sb + ',0)');
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, W, H);
  }
  // the disc itself, with a small hot core, only when it is genuinely in view
  if (sp.vz > 0.06 && sp.x > -60 && sp.x < W + 60) {
    const disc = 14 + 8 * (1 - l.warm);
    const core = ctx.createRadialGradient(sp.x, sp.y, 1, sp.x, sp.y, disc * 2.4);
    core.addColorStop(0, 'rgba(255,255,250,0.98)');
    core.addColorStop(0.42, 'rgba(' + Math.min(255, sc + 20) + ',' + Math.min(255, sg + 16) + ',' + Math.min(255, sb + 8) + ',0.92)');
    core.addColorStop(1, 'rgba(' + sc + ',' + sg + ',' + sb + ',0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, disc * 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

// --- clouds: cumulus billboards, shadowed bases and sunlit tops, painted far to near --------
export function paintClouds(ctx, cam, l) {
  const list = [];
  for (let i = 0; i < 26; i++) {
    const wx = cam.x + (hash2(i, 3) - 0.5) * 5200;
    const wz = cam.z + 620 + hash2(i, 7) * 4200;
    const wy = 300 + hash2(i, 11) * 420;
    const p = project(cam, wx, wy, wz);
    if (!p) continue;
    // big, close clouds near the camera, small stacked ones out at the horizon
    let scale = clamp(p.s * (78 + hash2(i, 17) * 90), 9, 210);
    // under a broken deck the clouds tower: a heavy deck throws bigger, taller cumulus
    if (l.cloud > 0.5) scale *= 1.5 + hash2(i, 23) * 0.8;
    if (p.x < -scale * 3 || p.x > W + scale * 3) continue;
    list.push({ p, scale, i });
  }
  list.sort((a, b) => b.p.d - a.p.d);
  for (const { p, scale, i } of list) {
    const haze = smoothstep(1400, 5200, p.d);
    const lit = mix3(l.cloudLit, l.haze, haze * 0.55);
    const body = mix3(l.cloudLit, l.cloudShade, 0.42 + haze * 0.4);
    const base = mix3(l.cloudShade, l.haze, haze * 0.7);
    const blobs = [];
    for (let k = 0; k < 9; k++) {
      const a = hash2(i * 3 + 1, k) - 0.5;
      const b = hash2(i * 5 + 2, k + 40) - 0.5;
      blobs.push({
        x: p.x + a * scale * 2.5,
        y: p.y + b * scale * 0.45 - Math.abs(a) * scale * 0.18,
        rx: scale * (0.5 + hash2(k, i) * 0.5),
        ry: scale * (0.3 + hash2(k + 7, i) * 0.22),
      });
    }
    // shaded underside first
    ctx.fillStyle = rgb(base);
    for (const b of blobs) {
      ctx.beginPath();
      ctx.ellipse(b.x, b.y + b.ry * 0.5, b.rx, b.ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = rgb(body);
    for (const b of blobs) {
      ctx.beginPath();
      ctx.ellipse(b.x, b.y, b.rx * 0.94, b.ry * 0.94, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // sunlit crowns, offset toward wherever the sun is in screen space
    const sp = sunScreen(cam, l, cam.pitch * 420 + lookOf(cam));
    const side = sp.x >= W / 2 ? -1 : 1;
    ctx.fillStyle = rgb(lit);
    for (let k = 0; k < 5; k++) {
      const b = blobs[k + 1];
      ctx.beginPath();
      ctx.ellipse(b.x + side * b.rx * 0.16, b.y - b.ry * 0.42, b.rx * 0.66, b.ry * 0.6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// --- ground: bands of quads, far to near, each shaded from the surface normal and the sun -----
const FAR = 1500;
const NEAR = 20;
const ROWS = 54;          // depth bands, spaced geometrically from the camera to the horizon
const SAMPLES = 76;       // quads across each band: enough for the far tiles to read

function bandPoint(cam, u, depth, ch, sh, pitchPx) {
  const wx = cam.x + u * ch + depth * sh;
  const wz = cam.z - u * sh + depth * ch;
  const h = surfaceHeight(wx, wz);
  const zoom = FOCAL / depth;
  return { sx: W / 2 + u * zoom, sy: H / 2 - (h - cam.y) * zoom + pitchPx, wx, wz, h };
}

export function paintGround(ctx, cam, l) {
  const ch = Math.cos(-cam.heading), sh = Math.sin(-cam.heading);
  const pitchPx = cam.pitch * 420 + lookOf(cam);
  const horizons = l.haze;
  const depths = [];
  for (let r = 0; r <= ROWS; r++) depths.push(NEAR * Math.pow(FAR / NEAR, r / ROWS));
  const widthAt = (d) => (W / 2 + 300) * d / FOCAL;
  const rowAt = (d) => {
    const w = widthAt(d);
    const row = [];
    for (let c = 0; c <= SAMPLES; c++) row.push(bandPoint(cam, -w + (2 * w * c) / SAMPLES, d, ch, sh, pitchPx));
    return row;
  };
  let far = rowAt(depths[ROWS]);
  for (let r = ROWS; r > 0; r--) {
    const d0 = depths[r - 1], d1 = depths[r];
    const near = rowAt(d0);
    for (let c = 0; c < SAMPLES; c++) {
      const a = near[c], b = near[c + 1], a2 = far[c], b2 = far[c + 1];
      const mx = (a.wx + b.wx + a2.wx + b2.wx) * 0.25;
      const my = (a.wz + b.wz + a2.wz + b2.wz) * 0.25;
      const mh = (a.h + b.h + a2.h + b2.h) * 0.25;
      // slope from the four sampled heights: no extra field evaluations. The normal is exaggerated
      // so a low sun picks out every fold in the land instead of washing flat
      const sx = (b.wx + b2.wx - a.wx - a2.wx) * 0.5 || 1;
      const sz = (a2.wz + b2.wz - a.wz - b.wz) * 0.5 || 1;
      const dhx = ((b.h + b2.h) - (a.h + a2.h)) * 0.5 / sx * 1.5;
      const dhz = ((a2.h + b2.h) - (a.h + b.h)) * 0.5 / sz * 1.5;
      const nl = Math.sqrt(dhx * dhx + 1 + dhz * dhz);
      const nx = -dhx / nl, ny = 1 / nl, nz = -dhz / nl;
      const lam = Math.max(0, nx * l.dir[0] + ny * l.dir[1] + nz * l.dir[2]);
      const key = shadeKey(l, lam * 1.14);
      const cs = cloudShadow(mx, my, l);
      let alb = groundColour(mx, my, mh);
      // the sea keeps its own blue: it is lit by the sky, not by the warm key, so it stays a
      // cool sheet under a red sun and only the glint band takes the sun's colour
      if (mh < -2.2) {
        const depth = smoothstep(-2.5, -14, mh);
        const swell = 0.5 + 0.5 * Math.sin(mx * 0.0055 + my * 0.0031 + l.shadowPhase * 0.4);
        const toSun = Math.max(0, Math.sin(l.az) * Math.sign(mx - cam.x) * 0.5 + 0.5);
        const glint = l.spec * (0.3 + 0.7 * toSun) * (0.4 + 0.6 * swell) * l.warm;
        alb = [
          24 + 30 * (1 - depth) + l.sun[0] * glint * 0.8,
          104 + 40 * (1 - depth) + l.sun[1] * glint * 0.8,
          166 + 34 * (1 - depth) + l.sun[2] * glint * 0.7,
        ];
        alb = alb.map((v) => v * (0.9 + 0.12 * swell));
      }
      const col = mh < -2.2 ? alb : [
        alb[0] * key[0] * cs,
        alb[1] * key[1] * cs,
        alb[2] * key[2] * cs,
      ];
      // water carries its own colour into the distance: haze barely touches it, and it is a
      // cooler haze than the land's, so the sea stays blue where the fields have gone pale
      const isSea = mh < -2.2;
      const hz = smoothstep(FAR * 0.16, FAR, d0) * (isSea ? 0.22 : 0.55);
      const hzc = isSea ? mix3(horizons, [150, 192, 226], 0.6) : horizons;
      const fill = rgb(mix3(col, hzc, hz));
      ctx.fillStyle = fill;
      ctx.strokeStyle = fill;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(a.sx, a.sy);
      ctx.lineTo(b.sx, b.sy);
      ctx.lineTo(b2.sx, b2.sy);
      ctx.lineTo(a2.sx, a2.sy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    far = near;
  }
}

// --- trees: billboard crowns with a lit and a shaded face, and a shadow thrown by the sun ----
const TREE_CELL = 26;
const TREE_RANGE = 700;

export function paintTrees(ctx, cam, l) {
  const list = [];
  const r = Math.ceil(TREE_RANGE / TREE_CELL);
  const cx = Math.round(cam.x / TREE_CELL), cz = Math.round(cam.z / TREE_CELL);
  for (let ix = cx - r; ix <= cx + r; ix++) {
    for (let iz = cz - r; iz <= cz + r + 8; iz++) {
      const t = treeAt(ix * TREE_CELL, iz * TREE_CELL, surfaceHeight(ix * TREE_CELL, iz * TREE_CELL));
      if (!t) continue;
      const p = project(cam, t.x, t.h, t.z);
      if (!p || p.d > TREE_RANGE) continue;
      p.size = t.size;
      p.seed = ix * 7 + iz * 13;
      list.push(p);
    }
  }
  list.sort((m, n) => n.d - m.d);
  const key = shadeKey(l, 0.82);
  const shadeKey2 = shadeKey(l, 0.2);
  const tri = (x, y, w, h, fill) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x - w, y + h);
    ctx.closePath();
    ctx.fill();
  };
  const blob = (x, y, rx, ry, fill) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  const tint = (c, k) => [c[0] * k[0], c[1] * k[1], c[2] * k[2]];
  for (const p of list) {
    const s = clamp(p.s * p.size * 9, 1.4, 34);
    const haze = smoothstep(150, TREE_RANGE, p.d) * 0.7;
    const trunk = rgb(mix3(tint([96, 74, 52], key), l.haze, haze));
    const crown = mix3(tint([56, 126, 62], key), l.haze, haze);
    const lit = mix3(tint([104, 186, 88], key), l.haze, haze);
    const shade = mix3(tint([24, 66, 44], shadeKey2), l.haze, haze);
    // the shadow: the crown's own footprint, pushed away from the sun by the elevation
    if (l.el > 3) {
      const drop = s * 0.5 * l.stretch;
      const ox = l.away[0] * drop * 0.9;
      const oy = l.away[1] * drop * 0.55;
      ctx.fillStyle = 'rgba(' + (18 + l.warm * 12 | 0) + ',' + (30 + l.warm * 8 | 0) + ',' + (26 | 0) + ',' + (0.16 + 0.12 * (1 - l.warm)).toFixed(2) + ')';
      ctx.beginPath();
      ctx.ellipse(p.x + ox, p.y + oy * 0.5 + s * 0.1, s * 0.6 + Math.abs(ox) * 0.4, s * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = trunk;
    ctx.fillRect(p.x - s * 0.11, p.y - s * 0.8, s * 0.22, s * 0.8);
    if (p.seed % 3 === 0) {
      blob(p.x + s * 0.16, p.y - s * 1.22, s * 0.66, s * 0.6, rgb(shade));
      blob(p.x - s * 0.1, p.y - s * 1.35, s * 0.6, s * 0.56, rgb(crown));
      blob(p.x - s * 0.2, p.y - s * 1.5, s * 0.34, s * 0.3, rgb(lit));
    } else {
      tri(p.x, p.y - s * 2.15, s * 0.52, s * 1.4, rgb(crown));
      tri(p.x + s * 0.2, p.y - s * 1.8, s * 0.26, s * 1.05, rgb(lit));
      tri(p.x - s * 0.18, p.y - s * 1.7, s * 0.22, s * 0.98, rgb(shade));
    }
  }
}
