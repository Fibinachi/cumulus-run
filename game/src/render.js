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
  const trail = 34;
  const shoulder = 9;   // camera sits a little to the right of the aircraft's spine
  const tx = s.x - Math.sin(s.heading) * trail + Math.cos(s.heading) * shoulder;
  const tz = s.z - Math.cos(s.heading) * trail - Math.sin(s.heading) * shoulder;
  const k = clamp(dt * 4.2, 0, 1);
  cam.x = lerp(cam.x, tx, k);
  cam.z = lerp(cam.z, tz, k);
  cam.y = lerp(cam.y, s.y + 11, clamp(dt * 3.0, 0, 1));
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
const BAND = 14;
const FAR = 1500;
const NEAR = 22;
const SAMPLES = 84;

function bandSample(cam, u, depth, ch, sh, pitchPx) {
  const wx = cam.x + u * ch + depth * sh;
  const wz = cam.z - u * sh + depth * ch;
  const h = surfaceHeight(wx, wz);
  const zoom = FOCAL / depth;
  return { sx: W / 2 + u * zoom, sy: H / 2 - (h - cam.y) * zoom + pitchPx, wx, wz, h, depth };
}

export function paintGround(ctx, cam) {
  const ch = Math.cos(-cam.heading), sh = Math.sin(-cam.heading);
  const pitchPx = cam.pitch * 420 + LOOK_DOWN;
  // depth bands spaced geometrically: dense near the camera, sparse at the horizon
  const rows = 78;
  const depths = [];
  for (let r = 0; r <= rows; r++) depths.push(NEAR * Math.pow(FAR / NEAR, r / rows));
  const widthAt = (d) => (W / 2 + 240) * d / FOCAL;   // enough world width to fill the view
  for (let r = rows; r > 0; r--) {
    const d0 = depths[r - 1], d1 = depths[r];
    const w0 = widthAt(d0);
    const hazeT = smoothstep(350, FAR, d0);
    const nearLit = 0.86 + 0.2 * clamp(1 - d0 / FAR, 0, 1);
    let a = null, a2 = null;
    for (let c = 0; c <= SAMPLES; c++) {
      const u = -w0 + (2 * w0 * c) / SAMPLES;
      const b = bandSample(cam, u, d0, ch, sh, pitchPx);
      if (a) {
        const w1 = widthAt(d1);
        const u2 = -w1 + (2 * w1 * (c - 1)) / SAMPLES;
        const a2b = bandSample(cam, u2, d1, ch, sh, pitchPx);
        const b2 = bandSample(cam, -w1 + (2 * w1 * c) / SAMPLES, d1, ch, sh, pitchPx);
        const mx = (a.wx + b.wx + a2b.wx + b2.wx) / 4;
        const mz = (a.wz + b.wz + a2b.wz + b2.wz) / 4;
        const mh = (a.h + b.h + a2b.h + b2.h) / 4;
        const col = groundColour(mx, mz, mh);
        // slope shading: a face rising away from the sun goes darker, falling catches light
        const rise = ((a.h + b.h) / 2 - (a2b.h + b2.h) / 2) / Math.max(1, d1 - d0) * 60;
        const sun = 0.82 + clamp(rise, -0.2, 0.26) + clamp((mh - 30) / 300, -0.04, 0.06);
        const lit = [col[0] * sun * nearLit, col[1] * sun * nearLit, col[2] * sun * nearLit];
        const fill = rgb(mix3(lit, HAZE, hazeT * 0.8));
        ctx.fillStyle = fill;
        ctx.strokeStyle = fill;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(a.sx, a.sy);
        ctx.lineTo(b.sx, b.sy);
        ctx.lineTo(b2.sx, b2.sy);
        ctx.lineTo(a2b.sx, a2b.sy);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // water: a flat bright sheen on the cells that sit below the waterline

      }
      a = b;
    }
  }
}

// --- trees: billboarded low-poly cones and round crowns, painted far to near after the ground
const TREE_CELL = 26;
const TREE_RANGE = 900;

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
    const s = clamp(p.s * p.size * 9, 1.6, 40);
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

// --- runway: a paved strip drawn as depth-clipped segments so it stays correct when the
// --- camera is over the threshold. Markings are laid on top, segment by segment.
function cameraFront(cam) {
  // world depth of the camera along its own heading: points nearer than this cannot be drawn
  return cam.z * Math.cos(cam.heading) + cam.x * Math.sin(cam.heading);
}

export function paintRunway(ctx, cam) {
  const { x, z0, z1, width } = RUNWAY;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, PANEL_TOP);
  ctx.clip();
  // a ground point relative to the runway: u across, d along (world z)
  const seg = (xa, za, xb, zb, y, fill, skipClip) => {
    const p1 = project(cam, xa, y, za), p2 = project(cam, xb, y, zb);
    if (!p1 || !p2) return false;
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    if (skipClip) return true;
    return true;
  };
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
  // mown apron either side of the strip, one slab per pass
  for (let z = z0 - 40; z < z1 + 40; z += STEP) {
    const zb = z + STEP;
    for (const sgn of [-1, 1]) {
      const xa = x + sgn * (width / 2), xb = x + sgn * (width / 2 + 30);
      const a = project(cam, Math.min(xa, xb), 0.02, z), b = project(cam, Math.max(xa, xb), 0.02, z);
      const c = project(cam, Math.max(xa, xb), 0.02, zb), d = project(cam, Math.min(xa, xb), 0.02, zb);
      if (!a || !b || !c || !d) continue;
      ctx.fillStyle = 'rgba(96,124,80,0.85)';
      ctx.beginPath();
      ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y);
      ctx.closePath();
      ctx.fill();
    }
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
  // designator "09" in block capitals painted onto the tarmac
  const num = (ox, oz, w, l) => block(ox, oz, w, l, '#eceae0');
  for (const [ox, oz, w, l] of [[-13, 22, 8, 2.2], [-13, 22, 2.2, 6], [-13, 26, 8, 2.2], [-7.2, 27, 2.2, 6], [-13, 32, 8, 2.2]]) num(ox, oz, w, l);
  for (const [ox, oz, w, l] of [[2, 22, 2.2, 12], [8.8, 22, 2.2, 12], [2, 22, 9, 2.2], [2, 31.8, 9, 2.2]]) num(ox, oz, w, l);
  // aiming point bars: two heavy blocks a third of the way down, the classic visual reference
  block(-7.5, z0 + 150, 5, 26, '#eceae0');
  block(2.5, z0 + 150, 5, 26, '#eceae0');
  // far threshold: the "27" designator and piano keys at the north end
  for (let i = 0; i < 9; i++) {
    if (i === 4) continue;
    const off = -width / 2 + 5 + i * ((width - 10) / 9);
    block(off, z1 - 18, 2.4, 13, '#e3e0d5');
  }
  for (const [ox, oz, w, l] of [[-13, z1 - 54, 8, 2.2], [-13, z1 - 54, 2.2, 6], [-13, z1 - 50, 8, 2.2], [-7.2, z1 - 49, 2.2, 6], [-13, z1 - 44, 8, 2.2]]) block(ox, oz, w, l, '#e3e0d5');
  for (const [ox, oz, w, l] of [[2, z1 - 54, 2.2, 12], [8.8, z1 - 54, 2.2, 12], [2, z1 - 54, 9, 2.2], [2, z1 - 44.2, 9, 2.2]]) block(ox, oz, w, l, '#e3e0d5');
  // touchdown zebras past the numbers
  for (let i = 0; i < 5; i++) {
    const off = -width / 2 + 6 + i * 6.2;
    block(off, z0 + 50, 3.2, 9, '#e8e5da');
    block(off, z0 + 64, 3.2, 9, '#e8e5da');
  }
  // approach lights: three ranks across the near end, small lamps that glow close up
  for (let i = -5; i <= 5; i++) {
    const lx = x + i * 5.4;
    for (const [lz, row] of [[z0 - 9, 0], [z0 - 20, 1], [z0 - 33, 2]]) {
      const p = project(cam, lx, 1.2, lz);
      if (!p || p.d > 800) continue;
      const r = clamp(p.s * 0.3, 0.6, 2.4);
      if (p.d < 360) {
        const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 3.4);
        glow.addColorStop(0, 'rgba(255,244,206,0.5)');
        glow.addColorStop(1, 'rgba(255,230,170,0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r * 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = row === 1 ? '#fff6da' : '#ffeeb8';
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // runway edge lights marching down both sides
  for (let z = z0; z < z1; z += 30) {
    for (const sgn of [-1, 1]) {
      const p = project(cam, x + sgn * (width / 2 + 1.4), 0.9, z);
      if (!p || p.d > 700) continue;
      const r = clamp(p.s * 0.22, 0.5, 1.8);
      ctx.fillStyle = 'rgba(255,238,200,0.9)';
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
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

/** The ridge waypoint: a mast with a pennant, used by the survey mission. */
export function paintWaypoint(ctx, cam, wp) {
  const p = project(cam, wp.x, surfaceHeight(wp.x, wp.z) + 7, wp.z);
  if (!p) return;
  const h = clamp(p.s * 9, 4, 60);
  ctx.strokeStyle = '#2a3138';
  ctx.lineWidth = Math.max(1, h * 0.1);
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(p.x, p.y - h);
  ctx.stroke();
  ctx.fillStyle = '#e9a63a';
  ctx.beginPath();
  ctx.moveTo(p.x, p.y - h);
  ctx.lineTo(p.x + h * 0.55, p.y - h * 0.8);
  ctx.lineTo(p.x, p.y - h * 0.62);
  ctx.closePath();
  ctx.fill();
}
