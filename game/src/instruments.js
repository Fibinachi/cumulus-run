// instruments.js — the lit instrument panel: airspeed dial, altimeter, vertical speed, artificial
// horizon, heading compass strip, fuel gauge, throttle bar and the annunciator lamps.

import { W, PANEL_TOP, H, COLORS, clamp, pad3, lerp } from './config.js';

const PANEL_H = H - PANEL_TOP;

function gaugeFace(ctx, cx, cy, r, label) {
  // bezel
  const bez = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.4, r * 0.2, cx, cy, r * 1.05);
  bez.addColorStop(0, '#313b46');
  bez.addColorStop(1, '#0a0f15');
  ctx.fillStyle = bez;
  ctx.beginPath();
  ctx.arc(cx, cy, r + 4, 0, Math.PI * 2);
  ctx.fill();
  // lit face
  const face = ctx.createRadialGradient(cx, cy - r * 0.35, r * 0.1, cx, cy, r);
  face.addColorStop(0, '#26333f');
  face.addColorStop(1, '#16202a');
  ctx.fillStyle = face;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,160,180,0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
  if (label) {
    ctx.fillStyle = COLORS.dim;
    ctx.font = 'bold 9px Helvetica, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, cx, cy + r * 0.62);
  }
}

function needle(ctx, cx, cy, angle, len, width, colour) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(-width * 1.6, 0);
  ctx.lineTo(0, -len);
  ctx.lineTo(width * 1.6, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#1a222b';
  ctx.beginPath();
  ctx.arc(cx, cy, width * 1.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#4a5b6b';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function airspeed(ctx, s, cx, cy, r) {
  gaugeFace(ctx, cx, cy, r, 'KNOTS');
  ctx.save();
  ctx.translate(cx, cy);
  // ticks every 20 knots round a 300 degree sweep
  for (let k = 0; k <= 240; k += 20) {
    const a = -Math.PI / 2 - (150 * Math.PI / 180) + (k / 240) * Math.PI * 2 * 0.833;
    const inner = k % 60 === 0 ? r * 0.72 : r * 0.82;
    ctx.strokeStyle = k % 60 === 0 ? '#dfe8ee' : 'rgba(160,185,200,0.65)';
    ctx.lineWidth = k % 60 === 0 ? 1.8 : 1;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
    ctx.lineTo(Math.cos(a) * r * 0.94, Math.sin(a) * r * 0.94);
    ctx.stroke();
    if (k % 60 === 0) {
      ctx.fillStyle = '#cfdae2';
      ctx.font = 'bold 9px Helvetica, Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(k), Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55);
    }
  }
  // red arc above max speed
  ctx.strokeStyle = 'rgba(216,68,47,0.85)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.78, -Math.PI / 2 + 1.9, -Math.PI / 2 + 2.5);
  ctx.stroke();
  ctx.restore();
  const a = -Math.PI - 0.15 + (clamp(s.speed, 0, 260) / 260) * Math.PI * 2 * 0.833 + 1.75;
  needle(ctx, cx, cy, a, r * 0.8, 2.6, '#f2f6f8');
  // digital readout
  ctx.fillStyle = '#0d151c';
  ctx.fillRect(cx - 20, cy + r * 0.26, 40, 15);
  ctx.strokeStyle = 'rgba(120,160,180,0.4)';
  ctx.strokeRect(cx - 20, cy + r * 0.26, 40, 15);
  ctx.fillStyle = s.stalled ? COLORS.red : COLORS.cyan;
  ctx.font = 'bold 11px Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.round(s.speed)).padStart(3, '0'), cx + 8, cy + r * 0.26 + 11);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '8px Helvetica, Arial, sans-serif';
  ctx.fillText('KT', cx - 12, cy + r * 0.26 + 10);
}

function altimeter(ctx, s, cx, cy, r) {
  gaugeFace(ctx, cx, cy, r, 'ALT FT');
  const hundreds = s.y;
  const ang = (hundreds % 1000) / 1000 * Math.PI * 2;
  const angLong = (hundreds % 10000) / 10000 * Math.PI * 2;
  ctx.save();
  ctx.translate(cx, cy);
  for (let k = 0; k < 50; k++) {
    const a = (k / 50) * Math.PI * 2 - Math.PI / 2;
    ctx.strokeStyle = k % 5 === 0 ? '#dfe8ee' : 'rgba(160,185,200,0.5)';
    ctx.lineWidth = k % 5 === 0 ? 1.6 : 0.8;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 0.82, Math.sin(a) * r * 0.82);
    ctx.lineTo(Math.cos(a) * r * 0.94, Math.sin(a) * r * 0.94);
    ctx.stroke();
  }
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2 - Math.PI / 2;
    ctx.save();
    ctx.rotate(a);
    ctx.fillStyle = '#cfdae2';
    ctx.font = 'bold 9px Helvetica, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(k), 0, -r * 0.6);
    ctx.restore();
  }
  ctx.restore();
  needle(ctx, cx, cy, angLong, r * 0.52, 2.4, '#cfd8de');
  needle(ctx, cx, cy, ang, r * 0.78, 2.0, '#f2f6f8');
  ctx.fillStyle = COLORS.cyan;
  ctx.font = 'bold 11px Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.round(s.y * 10)).padStart(5, '0'), cx, cy + r * 0.74);
}

function verticalSpeed(ctx, s, cx, cy, r) {
  const w = 44, h = r * 1.9;
  ctx.fillStyle = '#101922';
  ctx.fillRect(cx - w / 2 - 3, cy - h / 2 - 3, w + 6, h + 6);
  ctx.strokeStyle = 'rgba(110,150,170,0.4)';
  ctx.strokeRect(cx - w / 2 - 3, cy - h / 2 - 3, w + 6, h + 6);
  ctx.strokeStyle = 'rgba(160,185,200,0.45)';
  ctx.lineWidth = 1;
  for (let k = -2; k <= 2; k++) {
    const y = cy - k * (h * 0.2);
    ctx.beginPath();
    ctx.moveTo(cx - w / 2 + (k === 0 ? 0 : 10), y);
    ctx.lineTo(cx + w / 2 - (k === 0 ? 0 : 10), y);
    ctx.stroke();
  }
  ctx.fillStyle = COLORS.dim;
  ctx.font = 'bold 9px Helvetica, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('V/S', cx, cy + h / 2 + 10);
  const climb = Math.sin(s.pitch) * s.speed * 0.62;
  const t = clamp(climb / 24, -1, 1);
  const ny = cy - t * h * 0.46;
  ctx.fillStyle = Math.abs(climb) < 0.4 ? '#8ea3b5' : '#9fe0a8';
  ctx.beginPath();
  ctx.moveTo(cx, ny);
  ctx.lineTo(cx + 13, ny + 9);
  ctx.lineTo(cx + 13, ny - 9);
  ctx.closePath();
  ctx.fill();
}

function horizon(ctx, s, cx, cy, r) {
  gaugeFace(ctx, cx, cy, r, null);
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r - 1, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-s.roll);
  const off = clamp(Math.sin(s.pitch) * 90, -r * 1.6, r * 1.6) - s.pitch * 60;
  ctx.fillStyle = '#3f7fb0';
  ctx.fillRect(-r * 2, -r * 3 + off, r * 4, r * 3);
  ctx.fillStyle = '#6a5238';
  ctx.fillRect(-r * 2, off, r * 4, r * 3);
  ctx.strokeStyle = '#f6f3e6';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-r * 2, off);
  ctx.lineTo(r * 2, off);
  ctx.stroke();
  ctx.lineWidth = 1.4;
  for (const k of [-20, -10, 10, 20]) {
    const yy = off - k * 0.9;
    const ww = k % 20 === 0 ? r * 0.5 : r * 0.3;
    ctx.beginPath();
    ctx.moveTo(-ww, yy);
    ctx.lineTo(ww, yy);
    ctx.stroke();
  }
  ctx.restore();
  // fixed aircraft symbol and bank bug
  ctx.strokeStyle = COLORS.amber;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(cx - 26, cy); ctx.lineTo(cx - 9, cy); ctx.lineTo(cx - 4, cy + 6);
  ctx.moveTo(cx + 26, cy); ctx.lineTo(cx + 9, cy); ctx.lineTo(cx + 4, cy + 6);
  ctx.stroke();
  ctx.fillStyle = COLORS.amber;
  ctx.fillRect(cx - 1.5, cy - 2, 3, 4);
  ctx.strokeStyle = 'rgba(240,240,235,0.7)';
  ctx.lineWidth = 1;
  for (const a of [-0.6, -0.3, 0, 0.3, 0.6]) {
    ctx.beginPath();
    ctx.moveTo(cx + Math.sin(a) * r * 0.84, cy - Math.cos(a) * r * 0.84);
    ctx.lineTo(cx + Math.sin(a) * r * 0.96, cy - Math.cos(a) * r * 0.96);
    ctx.stroke();
  }
  // roll pointer
  const pa = -s.roll;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(pa);
  ctx.fillStyle = '#f2f6f8';
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.74);
  ctx.lineTo(-4, -r * 0.64);
  ctx.lineTo(4, -r * 0.64);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function compassStrip(ctx, s, x, y, w, h) {
  ctx.fillStyle = '#0d151c';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(110,150,170,0.5)';
  ctx.strokeRect(x, y, w, h);
  const headingDeg = ((s.heading * 180 / Math.PI) % 360 + 360) % 360;
  const pxPerDeg = w / 70;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  const start = Math.floor((headingDeg - 40) / 5) * 5;
  for (let d = start; d <= headingDeg + 40; d += 5) {
    const px = x + w / 2 + (d - headingDeg) * pxPerDeg;
    const dd = ((d % 360) + 360) % 360;
    ctx.strokeStyle = dd % 30 === 0 ? '#dfe8ee' : 'rgba(150,175,190,0.55)';
    ctx.lineWidth = dd % 30 === 0 ? 1.4 : 1;
    ctx.beginPath();
    ctx.moveTo(px, y + h - (dd % 30 === 0 ? 9 : 5));
    ctx.lineTo(px, y + h);
    ctx.stroke();
    if (dd % 30 === 0) {
      const label = dd === 0 ? 'N' : dd === 90 ? 'E' : dd === 180 ? 'S' : dd === 270 ? 'W' : String(dd / 10);
      ctx.fillStyle = '#cfdae2';
      ctx.font = 'bold 9px Helvetica, Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, px, y + h - 12);
    }
  }
  ctx.restore();
  ctx.fillStyle = COLORS.amber;
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y + h);
  ctx.lineTo(x + w / 2 - 5, y + h + 6);
  ctx.lineTo(x + w / 2 + 5, y + h + 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = COLORS.cyan;
  ctx.font = 'bold 13px Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(pad3(headingDeg) + '°', x + w / 2, y + 16);
}

function fuelGauge(ctx, s, x, y, w, h) {
  ctx.fillStyle = '#0d151c';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(110,150,170,0.5)';
  ctx.strokeRect(x, y, w, h);
  const f = clamp(s.fuel / 100, 0, 1);
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  grad.addColorStop(0, '#d8442f');
  grad.addColorStop(0.35, '#e9a63a');
  grad.addColorStop(1, '#69c07a');
  ctx.fillStyle = grad;
  ctx.fillRect(x + 3, y + 3, (w - 6) * f, h - 6);
  ctx.fillStyle = 'rgba(10,16,22,0.7)';
  for (let k = 1; k < 8; k++) ctx.fillRect(x + 3 + ((w - 6) * k) / 8, y + 3, 1.5, h - 6);
  ctx.fillStyle = COLORS.dim;
  ctx.font = 'bold 9px Helvetica, Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('FUEL', x, y - 4);
  ctx.fillStyle = f < 22 ? COLORS.red : COLORS.ink;
  ctx.textAlign = 'right';
  ctx.fillText(Math.round(s.fuel) + '%', x + w, y - 4);
}

function throttleBar(ctx, s, x, y, w, h) {
  ctx.fillStyle = '#0d151c';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(110,150,170,0.5)';
  ctx.strokeRect(x, y, w, h);
  const t = clamp(s.throttle, 0, 1);
  ctx.fillStyle = '#1f2c38';
  ctx.fillRect(x + 3, y + 3, w - 6, h - 6);
  const g = ctx.createLinearGradient(x, y, x + w, y);
  g.addColorStop(0, '#4d8a72');
  g.addColorStop(1, '#9fe0a8');
  ctx.fillStyle = g;
  ctx.fillRect(x + 3, y + 3, (w - 6) * t, h - 6);
  ctx.fillStyle = COLORS.dim;
  ctx.font = 'bold 9px Helvetica, Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('THROTTLE', x, y - 4);
  ctx.fillStyle = COLORS.ink;
  ctx.textAlign = 'right';
  ctx.fillText(Math.round(t * 100) + '%', x + w, y - 4);
}

function annunciators(ctx, s, x, y) {
  const lamps = [
    ['FUEL', s.fuel < 22, COLORS.red],
    ['STALL', s.stalled, COLORS.red],
    ['GEAR', s.gearDown, COLORS.green],
    ['NAV', true, COLORS.green],
    ['FLAPS', false, COLORS.amber],
  ];
  lamps.forEach(([label, on, colour], i) => {
    const lx = x + i * 62;
    ctx.fillStyle = on ? colour : '#1b232c';
    ctx.globalAlpha = on ? 0.95 : 0.5;
    ctx.fillRect(lx, y, 54, 16);
    ctx.globalAlpha = 1;
    ctx.fillStyle = on ? '#0b1016' : '#4a5b6b';
    ctx.font = 'bold 9px Helvetica, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, lx + 27, y + 11);
  });
}

/** Draws the whole panel. `t` is elapsed time for the blinking lamps. */
export function drawPanel(ctx, s, t) {
  const top = PANEL_TOP;
  const g = ctx.createLinearGradient(0, top, 0, H);
  g.addColorStop(0, '#202b36');
  g.addColorStop(0.08, '#161f28');
  g.addColorStop(1, '#0d141b');
  ctx.fillStyle = g;
  ctx.fillRect(0, top, W, PANEL_H);
  // panel top edge with rivets
  ctx.fillStyle = '#39485a';
  ctx.fillRect(0, top, W, 3);
  ctx.fillStyle = 'rgba(160,190,205,0.35)';
  for (let x = 8; x < W; x += 26) ctx.fillRect(x, top + 9, 2, 2);
  // a subtle brushed texture
  ctx.strokeStyle = 'rgba(255,255,255,0.018)';
  for (let y = top + 14; y < H; y += 4) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }

  const cy = top + 74;
  airspeed(ctx, s, 106, cy, 58);
  horizon(ctx, s, 244, cy, 60);
  altimeter(ctx, s, 384, cy, 58);
  verticalSpeed(ctx, s, 462, cy, 54);
  // heading strip and readouts over on the right
  compassStrip(ctx, s, 540, top + 20, 300, 40);
  fuelGauge(ctx, s, 540, top + 84, 300, 16);
  throttleBar(ctx, s, 540, top + 118, 300, 16);
  annunciators(ctx, s, 872, top + 22);

  // right-hand stack: mission name, score, time
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.dim;
  ctx.font = 'bold 10px Helvetica, Arial, sans-serif';
  ctx.fillText('CUMULUS RUN  ·  G-CRUN', 872, top + 62);
  ctx.fillStyle = COLORS.ink;
  ctx.font = 'bold 15px Helvetica, Arial, sans-serif';
  ctx.fillText(s.missionName || '', 872, top + 84);
  ctx.font = 'bold 11px Menlo, monospace';
  ctx.fillStyle = COLORS.amber;
  ctx.fillText('SCORE ' + String(Math.round(s.score || 0)).padStart(4, '0'), 872, top + 104);
  ctx.fillStyle = COLORS.dim;
  ctx.fillText('TIME  ' + (s.clock || '00:00'), 872, top + 120);
  // key legend, small, under the dials
  ctx.fillStyle = 'rgba(150,175,195,0.55)';
  ctx.font = '10px Helvetica, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('W/S pitch   A/D roll   Q/E rudder   SHIFT/CTRL throttle   SPACE flare   P pause   R restart   M mute   F1 help', W / 2, H - 10);
}
