// gauges.js — the small drawing primitives the instrument panel is built from: a bezelled gauge
// face, a needle with a hub, and a framed horizontal bar with a caption and a value.

import { COLORS, clamp } from './config.js';

/** A dial: dark bezel, lit face, faint rim, and an optional caption under the centre. */
export function gaugeFace(ctx, cx, cy, r, label) {
  const bez = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.4, r * 0.2, cx, cy, r * 1.05);
  bez.addColorStop(0, '#313b46');
  bez.addColorStop(1, '#0a0f15');
  ctx.fillStyle = bez;
  ctx.beginPath();
  ctx.arc(cx, cy, r + 4, 0, Math.PI * 2);
  ctx.fill();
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

/** A tapered needle pivoting on a hub. `angle` is radians clockwise from straight up. */
export function needle(ctx, cx, cy, angle, len, width, colour) {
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

/** A framed horizontal bar: dark well, gradient fill, caption on the left, value on the right. */
export function barGauge(ctx, x, y, w, h, label, fraction, stops, valueText, valueColour) {
  ctx.fillStyle = '#0d151c';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(110,150,170,0.5)';
  ctx.strokeRect(x, y, w, h);
  ctx.fillStyle = '#1f2c38';
  ctx.fillRect(x + 3, y + 3, w - 6, h - 6);
  const g = ctx.createLinearGradient(x, y, x + w, y);
  for (const [at, c] of stops) g.addColorStop(at, c);
  ctx.fillStyle = g;
  ctx.fillRect(x + 3, y + 3, (w - 6) * clamp(fraction, 0, 1), h - 6);
  ctx.fillStyle = COLORS.dim;
  ctx.font = 'bold 9px Helvetica, Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y - 4);
  ctx.fillStyle = valueColour;
  ctx.textAlign = 'right';
  ctx.fillText(valueText, x + w, y - 4);
}
