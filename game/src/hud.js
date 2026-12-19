// hud.js — the head-up layer: big altitude, speed and heading readouts, mission line, distance to
// the next gate, plus the briefing card, pause, crash and touchdown panels.

import { W, H, PANEL_TOP, COLORS, clamp, pad3, pad4, fmtTime, smoothstep } from './config.js';

function bar(ctx, x, y, w, h, t, colour) {
  ctx.fillStyle = 'rgba(10,16,22,0.55)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(200,220,232,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  ctx.fillStyle = colour;
  ctx.fillRect(x + 2, y + 2, (w - 4) * clamp(t, 0, 1), h - 4);
}

/** The top strip: ALT on the left, the speed dial in the middle, HDG on the right. */
export function drawHud(ctx, s, m, t) {
  ctx.save();
  // dark translucent top strip so white numbers hold up against the sky
  const g = ctx.createLinearGradient(0, 0, 0, 92);
  g.addColorStop(0, 'rgba(6,10,14,0.55)');
  g.addColorStop(1, 'rgba(6,10,14,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, 92);

  ctx.textBaseline = 'alphabetic';
  ctx.font = 'bold 12px Helvetica, Arial, sans-serif';
  ctx.fillStyle = COLORS.cyan;
  ctx.textAlign = 'left';
  ctx.fillText('ALTITUDE  FT', 32, 34);
  ctx.font = 'bold 38px Menlo, monospace';
  ctx.fillStyle = COLORS.ink;
  ctx.fillText(pad4(s.y * 10), 30, 68);

  ctx.font = 'bold 12px Helvetica, Arial, sans-serif';
  ctx.fillStyle = COLORS.cyan;
  ctx.fillText('KIAS', 196, 34);
  ctx.font = 'bold 38px Menlo, monospace';
  ctx.fillStyle = s.stalled ? COLORS.red : COLORS.ink;
  ctx.fillText(String(Math.round(s.speed)).padStart(3, '0'), 194, 68);

  ctx.textAlign = 'center';
  ctx.font = 'bold 13px Helvetica, Arial, sans-serif';
  const headingDeg = ((s.heading * 180 / Math.PI) % 360 + 360) % 360;
  ctx.fillStyle = COLORS.cyan;
  ctx.fillText('HEADING', W / 2, 30);
  ctx.font = 'bold 42px Menlo, monospace';
  ctx.fillStyle = COLORS.ink;
  ctx.fillText(pad3(headingDeg), W / 2, 68);

  ctx.textAlign = 'right';
  ctx.font = 'bold 12px Helvetica, Arial, sans-serif';
  ctx.fillStyle = COLORS.cyan;
  ctx.fillText('THROTTLE   FUEL', W - 32, 30);
  ctx.font = 'bold 30px Menlo, monospace';
  ctx.fillStyle = s.fuel < 22 ? COLORS.red : COLORS.ink;
  ctx.fillText(Math.round(s.throttle * 100) + '%  ' + Math.round(s.fuel) + '%', W - 32, 60);
  bar(ctx, W - 200, 68, 168, 8, s.throttle, '#9fe0a8');
  bar(ctx, W - 200, 80, 168, 8, s.fuel / 100, s.fuel < 22 ? COLORS.red : COLORS.amber);

  // mission line under the strip, left aligned
  ctx.textAlign = 'left';
  ctx.font = 'bold 15px Helvetica, Arial, sans-serif';
  ctx.fillStyle = COLORS.amber;
  const passed = m ? m.gates.filter((x) => x.passed).length : 0;
  const total = m ? m.gates.length : 0;
  const missionLine = m ? 'MISSION ' + (m.index + 1) + '/3  ' + m.name + '   GATES ' + passed + '/' + total : '';
  ctx.fillText(missionLine, 32, 96);
  ctx.font = 'bold 13px Helvetica, Arial, sans-serif';
  ctx.fillStyle = COLORS.ink;
  ctx.fillText(m ? m.objective : '', 32, 116);
  const onDeck = s.onGround && m && m.gates.every((g) => g.passed);
  if (m && m.distance !== undefined && !onDeck) {
    ctx.fillStyle = COLORS.cyan;
    ctx.fillText('NEXT  ' + Math.round(m.distance) + ' m   ' + (m.nextLabel || ''), 32, 134);
  }
  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.dim;
  ctx.font = 'bold 12px Menlo, monospace';
  ctx.fillText('TIME ' + fmtTime(m ? m.elapsed : 0), W - 32, 116);
  ctx.fillText('SCORE ' + String(Math.round(s.score || 0)).padStart(4, '0'), W - 32, 134);
  ctx.restore();
}

/** Gate direction cue: a chevron at the edge of the view pointing at an off-screen gate. */
export function drawGateCue(ctx, gateScreen, t) {
  if (!gateScreen) return;
  const { x, y, on } = gateScreen;
  if (on) return;
  const cx = W / 2, cy = 300;
  const dx = x - cx, dy = y - cy;
  const a = Math.atan2(dy, dx);
  const px = clamp(cx + Math.cos(a) * 460, 60, W - 60);
  const py = clamp(cy + Math.sin(a) * 250, 150, PANEL_TOP - 40);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(a);
  const pulse = 0.6 + 0.4 * Math.sin(t * 4);
  ctx.fillStyle = 'rgba(240,138,42,' + pulse + ')';
  ctx.beginPath();
  ctx.moveTo(14, 0); ctx.lineTo(-8, -9); ctx.lineTo(-8, 9);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function card(ctx, w, h) {
  const x = (W - w) / 2, y = (H - h) / 2 - 20;
  ctx.fillStyle = 'rgba(6,10,14,0.78)';
  ctx.fillRect(0, 0, W, H);
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, 'rgba(26,36,46,0.98)');
  g.addColorStop(1, 'rgba(14,20,27,0.98)');
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = COLORS.amber;
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  ctx.strokeStyle = 'rgba(240,170,90,0.28)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 7.5, y + 7.5, w - 15, h - 15);
  return { x, y, w, h };
}

export function drawBriefing(ctx, m, t) {
  const { x, y, w } = card(ctx, 720, 320);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.amber;
  ctx.font = 'bold 12px Helvetica, Arial, sans-serif';
  ctx.fillText('SORTIE ' + (m.index + 1) + ' OF 3   ·   MISSION BRIEFING', x + w / 2, y + 46);
  ctx.fillStyle = COLORS.ink;
  ctx.font = 'bold 38px Helvetica, Arial, sans-serif';
  ctx.fillText(m.name, x + w / 2, y + 96);
  ctx.fillStyle = 'rgba(210,225,235,0.9)';
  ctx.font = '16px Helvetica, Arial, sans-serif';
  m.brief.forEach((line, i) => ctx.fillText(line, x + w / 2, y + 146 + i * 26));
  const pulse = 0.55 + 0.45 * Math.sin(t * 3.4);
  ctx.fillStyle = 'rgba(233,166,58,' + pulse + ')';
  ctx.font = 'bold 15px Helvetica, Arial, sans-serif';
  ctx.fillText('PRESS ENTER TO FLY', x + w / 2, y + 268);
  ctx.fillStyle = 'rgba(160,185,200,0.7)';
  ctx.font = '12px Helvetica, Arial, sans-serif';
  ctx.fillText('throttle up with SHIFT, keep her straight with A/D, ease back with S at 60 knots', x + w / 2, y + 292);
}

export function drawToast(ctx, lines, t) {
  if (!lines || lines.length === 0) return;
  ctx.textAlign = 'center';
  ctx.font = 'bold 34px Helvetica, Arial, sans-serif';
  ctx.fillStyle = 'rgba(6,10,14,0.45)';
  ctx.fillText(lines[0], W / 2 + 2, 214 + 2);
  ctx.fillStyle = COLORS.amber;
  ctx.fillText(lines[0], W / 2, 214);
  if (lines[1]) {
    ctx.font = 'bold 15px Helvetica, Arial, sans-serif';
    ctx.fillStyle = COLORS.ink;
    ctx.fillText(lines[1], W / 2, 244);
  }
}

export function drawCrash(ctx, t) {
  const { x, y, w } = card(ctx, 640, 260);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.red;
  ctx.font = 'bold 52px Helvetica, Arial, sans-serif';
  ctx.fillText('CRASHED', x + w / 2, y + 106);
  ctx.fillStyle = COLORS.ink;
  ctx.font = '18px Helvetica, Arial, sans-serif';
  ctx.fillText('The airframe is bent and the sortie is over.', x + w / 2, y + 148);
  const pulse = 0.55 + 0.45 * Math.sin(t * 3.4);
  ctx.fillStyle = 'rgba(233,166,58,' + pulse + ')';
  ctx.font = 'bold 16px Helvetica, Arial, sans-serif';
  ctx.fillText('PRESS R TO RESTART', x + w / 2, y + 210);
}

export function drawTouchdown(ctx, bonus, t) {
  ctx.textAlign = 'center';
  ctx.font = 'bold 50px Helvetica, Arial, sans-serif';
  ctx.fillStyle = 'rgba(6,10,14,0.5)';
  ctx.fillText('TOUCHDOWN', W / 2 + 2, 202);
  ctx.fillStyle = COLORS.green;
  ctx.fillText('TOUCHDOWN', W / 2, 200);
  ctx.font = 'bold 22px Helvetica, Arial, sans-serif';
  ctx.fillStyle = COLORS.ink;
  ctx.fillText('+' + bonus + '  CLEAN LANDING BONUS', W / 2, 236);
}

export function drawPause(ctx, t) {
  const { x, y, w } = card(ctx, 560, 200);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.ink;
  ctx.font = 'bold 40px Helvetica, Arial, sans-serif';
  ctx.fillText('PAUSED', x + w / 2, y + 96);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '15px Helvetica, Arial, sans-serif';
  ctx.fillText('P to resume   ·   R to restart', x + w / 2, y + 138);
}

export function drawDebrief(ctx, m, result, t) {
  const { x, y, w } = card(ctx, 680, 300);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.amber;
  ctx.font = 'bold 12px Helvetica, Arial, sans-serif';
  ctx.fillText('SORTIE COMPLETE', x + w / 2, y + 44);
  ctx.fillStyle = COLORS.ink;
  ctx.font = 'bold 34px Helvetica, Arial, sans-serif';
  ctx.fillText(m.name, x + w / 2, y + 88);
  ctx.font = 'bold 16px Menlo, monospace';
  const rows = [
    ['GATES', result.passed + ' / ' + m.gates.length],
    ['GATE POINTS', String(result.base)],
    ['TIME BONUS', String(result.timeBonus)],
    ['TOUCHDOWN', String(m.touchdownBonus)],
    ['SORTIE SCORE', String(result.total)],
  ];
  rows.forEach(([k, v], i) => {
    ctx.textAlign = 'left';
    ctx.fillStyle = i === rows.length - 1 ? COLORS.amber : COLORS.dim;
    ctx.fillText(k, x + 120, y + 130 + i * 26);
    ctx.textAlign = 'right';
    ctx.fillStyle = i === rows.length - 1 ? COLORS.amber : COLORS.ink;
    ctx.fillText(v, x + w - 120, y + 130 + i * 26);
  });
  const pulse = 0.55 + 0.45 * Math.sin(t * 3.4);
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(233,166,58,' + pulse + ')';
  ctx.font = 'bold 15px Helvetica, Arial, sans-serif';
  ctx.fillText('PRESS ENTER FOR THE NEXT SORTIE', x + w / 2, y + 270);
}

export function drawTitle(ctx, t) {
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(6,10,14,0.35)';
  ctx.fillRect(0, 0, W, H);
  ctx.font = 'bold 84px Helvetica, Arial, sans-serif';
  ctx.fillStyle = 'rgba(6,10,14,0.6)';
  ctx.fillText('CUMULUS RUN', W / 2 + 3, 243);
  ctx.fillStyle = '#f4f0e2';
  ctx.fillText('CUMULUS RUN', W / 2, 240);
  ctx.fillStyle = COLORS.amber;
  ctx.fillRect(W / 2 - 190, 262, 380, 3);
  ctx.font = 'bold 16px Helvetica, Arial, sans-serif';
  ctx.fillStyle = 'rgba(226,236,242,0.92)';
  ctx.fillText('a low-poly chase-view flight over the Cumulus coast', W / 2, 292);
  const pulse = 0.5 + 0.5 * Math.sin(t * 3);
  ctx.fillStyle = 'rgba(233,166,58,' + pulse + ')';
  ctx.font = 'bold 17px Helvetica, Arial, sans-serif';
  ctx.fillText('PRESS ENTER TO START', W / 2, 348);
  ctx.fillStyle = 'rgba(200,218,230,0.8)';
  ctx.font = '13px Helvetica, Arial, sans-serif';
  ctx.fillText('SHIFT throttle up   CTRL throttle down   W/S pitch   A/D roll   SPACE flare', W / 2, 382);
}

export function drawStallWarning(ctx, t) {
  const on = Math.sin(t * 14) > -0.2;
  if (!on) return;
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.red;
  ctx.font = 'bold 24px Helvetica, Arial, sans-serif';
  ctx.fillText('STALL', W / 2, 180);
}

export function drawLowFuel(ctx, t) {
  const on = Math.sin(t * 5) > -0.3;
  if (!on) return;
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.red;
  ctx.font = 'bold 20px Helvetica, Arial, sans-serif';
  ctx.fillText('LOW FUEL', W / 2, 160);
}
