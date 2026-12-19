// runway.js — the paved strip, its markings, the approach and edge lights, and the gate rings.
// Both read the world light: asphalt, paint and lamp brightness all follow the sun state, and the
// markings take a shadow value so a low sun rakes across them.

import { W, PANEL_TOP, clamp, smoothstep, rgb, mix3 } from './config.js';
import { RUNWAY } from './terrain.js';
import { project } from './render.js';
import { shadeKey } from './light.js';

// --- runway: a paved strip laid down in depth slabs so it stays correct when the camera is
// --- over the threshold; markings are painted on top, slab by slab.
export function paintRunway(ctx, cam, l) {
  const { x, z0, z1, width } = RUNWAY;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, PANEL_TOP);
  ctx.clip();
  const pav = shadeKey(l, Math.max(0, l.dir[1]));
  const asph = [116, 120, 126];
  const pavement = [asph[0] * pav[0], asph[1] * pav[1], asph[2] * pav[2]];
  // a low sun lays a warm sheen along the strip, the way asphalt catches the last light
  const sheen = 1 + l.warm * 0.26;
  const pave = rgb([pavement[0] * sheen, pavement[1] * sheen, pavement[2] * sheen]);
  const STEP = 24;
  for (let z = z0; z < z1; z += STEP) {
    const za = Math.max(z, z0), zb = Math.min(z + STEP, z1);
    const a = project(cam, x - width / 2, 0.05, za), b = project(cam, x + width / 2, 0.05, za);
    const c = project(cam, x + width / 2, 0.05, zb), d = project(cam, x - width / 2, 0.05, zb);
    if (!a || !b || !c || !d) continue;
    ctx.fillStyle = pave;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y);
    ctx.closePath();
    ctx.fill();
  }
  // paint is bright but not a light source: it takes the sun too, so a low sun dims it
  const pk = shadeKey(l, 0.9);
  const paint = (k) => rgb([246 * k[0], 243 * k[1], 232 * k[2]]);
  const white = paint(pk);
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
  ctx.globalAlpha = 0.86;
  // edge lines
  block(-width / 2 + 1, z0, 0.9, z1 - z0, white);
  block(width / 2 - 1.9, z0, 0.9, z1 - z0, white);
  // threshold piano keys at both ends, the classic pair of markings
  for (let i = 0; i < 9; i++) {
    if (i === 4) continue;
    const off = -width / 2 + 6.5 + i * ((width - 13) / 9);
    block(off, z0 + 5, 2.6, 13, white);
  }
  // centreline dashes
  for (let z = z0 + 34; z < z1 - 20; z += 32) block(-1.2, z, 2.4, 17, white);
  // runway designators, drawn as seven-segment strokes so they need no font.
  const SEG = {
    0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc',
    5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg',
  };
  const digit = (n, ox, oz, w, h, t, shade) => {
    const on = SEG[n];
    const bar = (bx, bz, bw, bl) => block(ox + bx, oz + h - bz - bl, bw, bl, shade);
    if (on.includes('a')) bar(w * 0.18, 0, w * 0.64, t);
    if (on.includes('b')) bar(w - t, t * 0.6, t, h * 0.42);
    if (on.includes('c')) bar(w - t, h * 0.52, t, h * 0.42);
    if (on.includes('d')) bar(w * 0.18, h - t, w * 0.64, t);
    if (on.includes('e')) bar(0, h * 0.52, t, h * 0.42);
    if (on.includes('f')) bar(0, t * 0.6, t, h * 0.42);
    if (on.includes('g')) bar(w * 0.18, h * 0.5 - t * 0.5, w * 0.64, t);
  };
  const designator = (a, b, dz) => {
    digit(a, -15, dz, 12, 24, 3.2, white);
    digit(b, 0, dz, 12, 24, 3.2, white);
  };
  designator(3, 6, z0 + 180);
  designator(1, 8, z1 - 40);
  // the two heavy aiming point bars, the classic visual reference
  block(-8.5, z0 + 262, 6.5, 30, white);
  block(2, z0 + 262, 6.5, 30, white);
  // touchdown zebras past the numbers
  for (let i = 0; i < 5; i++) {
    const off = -width / 2 + 6 + i * 6.2;
    block(off, z0 + 50, 3.2, 9, white);
    block(off, z0 + 64, 3.2, 9, white);
  }
  ctx.globalAlpha = 1;
  // lamps: three ranks of approach lights off the near end, then edge lights down both sides.
  // In daylight the housings read as pale studs; they only bloom when the sun is down.
  const lampK = clamp(0.35 + l.warm * 1.5, 0.3, 2.2);
  const lamp = (lx, lz, y, size, bright) => {
    const p = project(cam, lx, y, lz);
    if (!p || p.d > 760) return;
    const r = clamp(p.s * size, 0.5, 2.4);
    ctx.fillStyle = 'rgba(255,244,206,' + (0.06 + 0.16 * lampK).toFixed(3) + ')';
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = bright ? 'rgba(255,250,236,0.95)' : 'rgba(250,244,226,0.9)';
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

// --- gates: torus rings, drawn as a thick warm band with a glow and a sunlit inner arc -------
export function paintGates(ctx, cam, gates, t, l) {
  const GATE = '#f5871f';
  const HOT = '#ffe0a0';
  const list = gates.map((g) => ({ g, p: project(cam, g.x, g.y, g.z) }))
    .filter((o) => o.p && o.p.d < 2400)
    .sort((a, b) => b.p.d - a.p.d);
  for (const { g, p } of list) {
    const r = g.r * p.s;
    if (r < 2) continue;
    const haze = smoothstep(500, 2400, p.d);
    const pulse = 0.75 + 0.25 * Math.sin(t * 3 + g.z * 0.01);
    const alpha = clamp(1 - haze * 0.5, 0.2, 1);
    const band = clamp(r * 0.17, 1.6, 15);
    const base = g.passed ? '#5fd07c' : GATE;
    const glow = ctx.createRadialGradient(p.x, p.y, r * 0.55, p.x, p.y, r * 1.4);
    glow.addColorStop(0, 'rgba(255,170,70,0)');
    glow.addColorStop(0.7, 'rgba(255,160,50,' + (0.28 * alpha * pulse).toFixed(3) + ')');
    glow.addColorStop(1, 'rgba(255,150,50,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 1.4, 0, Math.PI * 2);
    ctx.fill();
    // ring body: a darker lower half and a hot upper half, so the hoop reads as lit tube
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = base;
    ctx.lineWidth = band;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = g.passed ? '#c6f7d0' : HOT;
    ctx.lineWidth = band * 0.36;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r - band * 0.3, Math.PI * 1.08, Math.PI * 1.92);
    ctx.stroke();
    ctx.strokeStyle = g.passed ? '#25603a' : '#a8430c';
    ctx.lineWidth = band * 0.26;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r + band * 0.26, Math.PI * 0.12, Math.PI * 0.88);
    ctx.stroke();
    ctx.globalAlpha = 1;
    if (p.d < 1100) {
      const label = g.passed ? 'CLEARED' : 'GATE ' + (gates.indexOf(g) + 1);
      ctx.font = 'bold 15px Helvetica, Arial, sans-serif';
      const w2 = ctx.measureText(label).width + 18;
      ctx.fillStyle = 'rgba(16,22,28,' + (alpha * 0.6) + ')';
      ctx.fillRect(p.x - w2 / 2, p.y - r - 34, w2, 21);
      ctx.fillStyle = g.passed ? 'rgba(170,255,190,' + alpha + ')' : 'rgba(255,222,164,' + alpha + ')';
      ctx.textAlign = 'center';
      ctx.fillText(label, p.x, p.y - r - 19);
    }
  }
}
