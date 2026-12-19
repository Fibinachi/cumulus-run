// render.js — the world seen from the chase camera: sky and haze, layered ground bands with
// painter depth culling, the runway with its markings, the orange gate rings, clouds and trees.

import {
  W, H, PANEL_TOP, FOCAL, HAZE, SKY_HIGH, SKY_LOW, COLORS, clamp, lerp, smoothstep, hash2, rgb, mix3,
} from './config.js';
import { surfaceHeight, groundColour, treeAt, RUNWAY, WATER_LEVEL } from './terrain.js';

// --- camera ------------------------------------------------------------------------------
export function makeCamera() {
  return { x: RUNWAY.x, y: 40, z: 80, heading: 0, roll: 0, pitch: 0, shake: 0 };
}

// The chase camera trails the aircraft in its own heading, smoothed on every value so a
// twitchy stick never snaps the horizon around.
export function updateCamera(cam, s, dt) {
  const trail = 42;
  const shoulder = 9;   // camera sits a little to the right of the aircraft's spine
  const tx = s.x - Math.sin(s.heading) * trail + Math.cos(s.heading) * shoulder;
  const tz = s.z - Math.cos(s.heading) * trail - Math.sin(s.heading) * shoulder;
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
  const pitchPx = cam.pitch * 420 + LOOK_DOWN;
  return {
    x: W / 2 + vx * s,
    y: H / 2 - dy * s + pitchPx,
    s,
    d: Math.sqrt(dx * dx + dy * dy + dz * dz),
  };
}

// --- sky ---------------------------------------------------------------------------------
export function paintSky(ctx, cam) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, rgb(SKY_HIGH));
  g.addColorStop(0.42, '#5d95c4');
  g.addColorStop(0.72, rgb(SKY_LOW));
  g.addColorStop(1, rgb(mix3(SKY_LOW, HAZE, 0.5)));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // a low sun to the south-west, and its wash across the sky
  const sunX = 300 - cam.heading * 300;
  const sunY = 214 + cam.pitch * 240;
  const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 420);
  glow.addColorStop(0, 'rgba(255,244,214,0.85)');
  glow.addColorStop(0.18, 'rgba(255,238,200,0.32)');
  glow.addColorStop(1, 'rgba(255,240,210,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255,250,235,0.9)';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 22, 0, Math.PI * 2);
  ctx.fill();
}

// --- clouds: bills of fluff that scroll with world position and sit above the horizon ---
export function paintClouds(ctx, cam) {
  for (let i = 0; i < 24; i++) {
    // parallax: clouds drift with world x at a fraction of the ground's rate
    const wx = cam.x + (hash2(i, 3) - 0.5) * 4200;
    const wz = cam.z + 700 + hash2(i, 7) * 3200;
    const p = project(cam, wx, 190 + hash2(i, 11) * 150, wz);
    if (!p) continue;
    const scale = clamp(p.s * 22, 5, 110);
    const alpha = clamp(0.9 - p.d / 9000, 0.2, 0.82);
    ctx.fillStyle = 'rgba(252,253,255,' + alpha + ')';
    for (let k = 0; k < 5; k++) {
      const ox = (hash2(i, k + 20) - 0.5) * scale * 2.6;
      const oy = (hash2(i + 40, k) - 0.5) * scale * 0.5;
      ctx.beginPath();
      ctx.ellipse(p.x + ox, p.y + oy, scale * (0.7 + hash2(k, i) * 0.5), scale * 0.38, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// --- ground: bands of quads, far to near. Each band is sampled across the view in even screen
// --- steps so near ground gets detail and far ground stays cheap; slope shading makes the hills
const LOOK_DOWN = -96;   // the chase camera looks slightly down; the horizon sits high
const FAR = 1400;
const NEAR = 20;
const ROWS = 34;          // depth bands, spaced geometrically from the camera to the horizon
const SAMPLES = 40;       // quads across each band: enough for the far tiles to read
const SKYLINE = 1180;     // beyond this the haze hides the ground, so the pass stops here

function bandPoint(cam, u, depth, ch, sh, pitchPx) {
  const wx = cam.x + u * ch + depth * sh;
  const wz = cam.z - u * sh + depth * ch;
  const h = surfaceHeight(wx, wz);
  const zoom = FOCAL / depth;
  return { sx: W / 2 + u * zoom, sy: H / 2 - (h - cam.y) * zoom + pitchPx, wx, wz, h };
}

export function paintGround(ctx, cam) {
  const ch = Math.cos(-cam.heading), sh = Math.sin(-cam.heading);
  const pitchPx = cam.pitch * 420 + LOOK_DOWN;
  const depths = [];
  for (let r = 0; r <= ROWS; r++) depths.push(NEAR * Math.pow(FAR / NEAR, r / ROWS));
  // one row of world points at a time; the row nearer the camera is reused as the far edge of
  // the band below it, so each band costs one new row of surfaceHeight samples
  const widthAt = (d) => (W / 2 + 260) * d / FOCAL;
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
    const hazeT = smoothstep(300, FAR, d0);
    const nearLit = 0.84 + 0.22 * clamp(1 - d0 / FAR, 0, 1);
    if (d1 > SKYLINE) { far = near; continue; }
    for (let c = 0; c < SAMPLES; c++) {
      const a = near[c], b = near[c + 1], a2 = far[c], b2 = far[c + 1];
      const mx = (a.wx + b.wx + a2.wx + b2.wx) * 0.25;
      const my = (a.wz + b.wz + a2.wz + b2.wz) * 0.25;
      const mh = (a.h + b.h + a2.h + b2.h) * 0.25;
      const col = groundColour(mx, my, mh);
      const rise = ((a.h + b.h) * 0.5 - (a2.h + b2.h) * 0.5) / Math.max(1, d1 - d0) * 60;
      const sun = 0.82 + clamp(rise, -0.2, 0.26) + clamp((mh - 30) / 300, -0.04, 0.06);
      const k = sun * nearLit;
      const fill = rgb(mix3([col[0] * k, col[1] * k, col[2] * k], HAZE, hazeT * 0.82));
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

// --- trees: billboarded low-poly cones and round crowns, painted far to near after the ground
const TREE_CELL = 26;
const TREE_RANGE = 620;

export function paintTrees(ctx, cam) {
  const list = [];
  const r = Math.ceil(TREE_RANGE / TREE_CELL);
  const cx = Math.round(cam.x / TREE_CELL);
  const cz = Math.round(cam.z / TREE_CELL);
  for (let ix = cx - r; ix <= cx + r; ix++) {
    for (let iz = cz - r; iz <= cz + r + 6; iz++) {
      const wx = ix * TREE_CELL, wz = iz * TREE_CELL;
      const h = surfaceHeight(wx, wz);
      const t = treeAt(wx, wz, h);
      if (!t) continue;
      const p = project(cam, t.x, t.h, t.z);
      if (!p || p.d > TREE_RANGE) continue;
      p.size = t.size;
      p.seed = ix * 7 + iz * 13;
      list.push(p);
    }
  }
  list.sort((m, n) => n.d - m.d);
  for (const p of list) {
    const s = clamp(p.s * p.size * 9, 1.4, 34);
    const haze = smoothstep(120, TREE_RANGE, p.d);
    const trunk = rgb(mix3([72, 62, 46], HAZE, haze * 0.72));
    const crown = mix3([44, 96, 56], HAZE, haze * 0.72);
    const lit = mix3([76, 138, 76], HAZE, haze * 0.72);
    const shadow = mix3([30, 66, 42], HAZE, haze * 0.72);
    ctx.fillStyle = trunk;
    ctx.fillRect(p.x - s * 0.11, p.y - s * 0.8, s * 0.22, s * 0.8);
    if (p.seed % 3 === 0) {
      // round-crowned broadleaf
      ctx.fillStyle = shadow;
      ctx.beginPath();
      ctx.ellipse(p.x + s * 0.16, p.y - s * 1.22, s * 0.66, s * 0.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = crown;
      ctx.beginPath();
      ctx.ellipse(p.x - s * 0.1, p.y - s * 1.35, s * 0.6, s * 0.56, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = lit;
      ctx.beginPath();
      ctx.ellipse(p.x - s * 0.2, p.y - s * 1.5, s * 0.34, s * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // conifer: two stacked cones with a lit face
      ctx.fillStyle = crown;
      ctx.beginPath();
      ctx.moveTo(p.x - s * 0.5, p.y - s * 0.75);
      ctx.lineTo(p.x, p.y - s * 2.15);
      ctx.lineTo(p.x + s * 0.5, p.y - s * 0.75);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = lit;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - s * 2.15);
      ctx.lineTo(p.x + s * 0.5, p.y - s * 0.75);
      ctx.lineTo(p.x + s * 0.08, p.y - s * 0.75);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = shadow;
      ctx.beginPath();
      ctx.moveTo(p.x - s * 0.5, p.y - s * 0.75);
      ctx.lineTo(p.x - s * 0.02, p.y - s * 0.75);
      ctx.lineTo(p.x, p.y - s * 1.9);
      ctx.closePath();
      ctx.fill();
    }
  }
}

// --- runway: a paved strip laid down in depth slabs so it stays correct when the camera is
// --- over the threshold; markings are painted on top, slab by slab.
export function paintRunway(ctx, cam) {
  const { x, z0, z1, width } = RUNWAY;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, PANEL_TOP);
  ctx.clip();
  // the paved surface, in 24 metre slabs, each drawn as a trapezoid leaning away from the camera
  const STEP = 24;
  for (let z = z0; z < z1; z += STEP) {
    const za = Math.max(z, z0), zb = Math.min(z + STEP, z1);
    const a = project(cam, x - width / 2, 0.05, za), b = project(cam, x + width / 2, 0.05, za);
    const c = project(cam, x + width / 2, 0.05, zb), d = project(cam, x - width / 2, 0.05, zb);
    if (!a || !b || !c || !d) continue;
    ctx.fillStyle = '#4a5157';
    ctx.beginPath();
    ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y);
    ctx.closePath();
    ctx.fill();
  }
  const block = (u0, d0, w, len, colour) => {
    const a = project(cam, x + u0, 0.14, d0), b = project(cam, x + u0 + w, 0.14, d0);
    const c = project(cam, x + u0 + w, 0.14, d0 + len), d = project(cam, x + u0, 0.14, d0 + len);
    if (!a || !b || !c || !d) return;
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y);
    ctx.closePath();
    ctx.fill();
  };
  // edge lines
  block(-width / 2 + 1, z0, 0.9, z1 - z0, 'rgba(235,232,222,0.55)');
  block(width / 2 - 1.9, z0, 0.9, z1 - z0, 'rgba(235,232,222,0.55)');
  // threshold piano keys
  for (let i = 0; i < 9; i++) {
    if (i === 4) continue;
    const off = -width / 2 + 5 + i * ((width - 10) / 9);
    block(off, z0 + 5, 2.4, 13, '#e9e6dc');
  }
  // centreline dashes
  for (let z = z0 + 34; z < z1 - 20; z += 32) block(-1.2, z, 2.4, 17, '#eceae0');
  // runway designators, drawn as seven-segment strokes so they need no font. The strip runs
  // north, so the near end is 36 and the far end (landing the other way) is 18.
  const SEG = {
    0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd',
    6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg',
  };
  // `flip` turns the glyph so it reads the way a pilot rolling down the strip sees it
  const digit = (n, ox, oz, w, h, t, shade, flip) => {
    const on = SEG[n];
    const bar = (bx, bz, bw, bl) => block(ox + bx, oz + (flip ? h - bz - bl : bz), bw, bl, shade);
    if (on.includes('a')) bar(w * 0.18, 0, w * 0.64, t);
    if (on.includes('b')) bar(w - t, t * 0.6, t, h * 0.42);
    if (on.includes('c')) bar(w - t, h * 0.52, t, h * 0.42);
    if (on.includes('d')) bar(w * 0.18, h - t, w * 0.64, t);
    if (on.includes('e')) bar(0, h * 0.52, t, h * 0.42);
    if (on.includes('f')) bar(0, t * 0.6, t, h * 0.42);
    if (on.includes('g')) bar(w * 0.18, h * 0.5 - t * 0.5, w * 0.64, t);
  };
  const designator = (a, b, dz, shade) => {
    digit(a, -15, dz, 12, 24, 3.2, shade, false);
    digit(b, 0, dz, 12, 24, 3.2, shade, false);
  };
  designator(3, 6, z0 + 62, '#f2efe4');
  designator(1, 8, z1 - 40, '#e8e5da');
  // the two heavy aiming point bars a third of the way down, the classic visual reference
  block(-8.5, z0 + 152, 6.5, 30, '#f2efe4');
  block(2, z0 + 152, 6.5, 30, '#f2efe4');
  // touchdown zebras past the numbers
  for (let i = 0; i < 5; i++) {
    const off = -width / 2 + 6 + i * 6.2;
    block(off, z0 + 50, 3.2, 9, '#e8e5da');
    block(off, z0 + 64, 3.2, 9, '#e8e5da');
  }
  // lamps: three ranks of approach lights off the near end, then edge lights down both sides
  const lamp = (lx, lz, y, size, halo) => {
    const p = project(cam, lx, y, lz);
    if (!p || p.d > 760) return;
    const r = clamp(p.s * size, 0.5, 2.4);
    if (halo && p.d < 380) {
      const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 3.4);
      glow.addColorStop(0, 'rgba(255,244,206,0.5)');
      glow.addColorStop(1, 'rgba(255,230,170,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = halo ? '#fff2c8' : 'rgba(255,238,200,0.85)';
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
  };
  for (let i = -5; i <= 5; i++) {
    lamp(x + i * 5.4, z0 - 9, 1.2, 0.3, true);
    lamp(x + i * 5.4, z0 - 21, 1.2, 0.28, true);
  }
  for (let z = z0; z < z1; z += 24) {
    lamp(x - width / 2 - 1.4, z, 0.9, 0.22, false);
    lamp(x + width / 2 + 1.4, z, 0.9, 0.22, false);
  }
  ctx.restore();
}

// --- gates: orange torus rings, drawn as two ellipses with a thick warm band -------------
export function paintGates(ctx, cam, gates, t) {
  const list = gates.map((g) => ({ g, p: project(cam, g.x, g.y, g.z) }))
    .filter((o) => o.p && o.p.d < 2200)
    .sort((a, b) => b.p.d - a.p.d);
  for (const { g, p } of list) {
    const r = g.r * p.s;
    if (r < 2) continue;
    const haze = smoothstep(400, 2200, p.d);
    const pulse = 0.75 + 0.25 * Math.sin(t * 3 + g.z * 0.01);
    const alpha = clamp(1 - haze * 0.65, 0.2, 1);
    const band = clamp(r * 0.16, 1.4, 14);
    const base = g.passed ? COLORS.green : COLORS.gate;
    const glow = ctx.createRadialGradient(p.x, p.y, r * 0.55, p.x, p.y, r * 1.35);
    glow.addColorStop(0, 'rgba(255,170,70,0)');
    glow.addColorStop(0.72, 'rgba(255,168,64,' + (0.24 * alpha * pulse).toFixed(3) + ')');
    glow.addColorStop(1, 'rgba(255,150,50,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 1.35, 0, Math.PI * 2);
    ctx.fill();
    // ring body
    ctx.strokeStyle = base;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = band;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.stroke();
    // inner highlight so the torus reads as a solid hoop
    ctx.strokeStyle = g.passed ? '#bdf0c4' : COLORS.gateHot;
    ctx.lineWidth = band * 0.34;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r - band * 0.32, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
    ctx.globalAlpha = 1;
    // a ring of posts and a floating label
    ctx.strokeStyle = 'rgba(255,190,120,' + (alpha * 0.6) + ')';
    ctx.lineWidth = Math.max(1, band * 0.18);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(p.x + Math.cos(a) * (r + band * 0.8), p.y + Math.sin(a) * (r + band * 0.8));
      ctx.lineTo(p.x + Math.cos(a) * (r + band * 1.5), p.y + Math.sin(a) * (r + band * 1.5));
      ctx.stroke();
    }
    if (p.d < 900) {
      ctx.fillStyle = 'rgba(20,26,32,' + (alpha * 0.55) + ')';
      const label = g.passed ? 'CLEARED' : 'GATE ' + (gates.indexOf(g) + 1);
      ctx.font = 'bold 13px Helvetica, Arial, sans-serif';
      const w2 = ctx.measureText(label).width + 14;
      ctx.fillRect(p.x - w2 / 2, p.y - r - 30, w2, 18);
      ctx.fillStyle = 'rgba(255,214,150,' + alpha + ')';
      ctx.textAlign = 'center';
      ctx.fillText(label, p.x, p.y - r - 17);
    }
  }
}
