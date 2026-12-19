// aircraft.js — draws the chase-view aircraft: fuselage, sweeping wing with live ailerons, canopy,
// spinning prop disc, tail fin with registration, nav lights and the gear.

import { clamp, rgb, mix3 } from './config.js';
import { shadeKey } from './light.js';

function poly(ctx, pts, fill, stroke, width = 1) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(); }
}

// The paint is an albedo too: cream upper surfaces and a teal cheat line, each multiplied by the
// world light so the same airframe reads cool grey-white at noon and honey-gold at sunset.
function paintSet(l) {
  const top = l ? shadeKey(l, 0.9) : [1, 1, 1];
  const side = l ? shadeKey(l, 0.34) : [1, 1, 1];
  const dark = l ? shadeKey(l, 0.12) : [1, 1, 1];
  const c = (a, k) => rgb([a[0] * k[0], a[1] * k[1], a[2] * k[2]]);
  return {
    cream: c([250, 246, 232], top),
    creamMid: c([232, 226, 208], top),
    creamDark: c([186, 180, 158], side),
    creamShade: c([150, 146, 132], dark),
    teal: c([30, 132, 138], side),
    tealDeep: c([18, 78, 88], dark),
    tealLit: c([44, 158, 160], top),
    glassA: c([150, 208, 224], top),
    glassB: c([48, 96, 120], side),
    glassC: c([16, 26, 34], dark),
    outline: 'rgba(16,46,52,0.85)',
  };
}

const OUTLINE = 'rgba(20,54,60,0.85)';

/**
 * The chase view: camera behind and above. Painting order is far to near, so the propeller and
 * cowling go first, then the canopy and wing, then the fuselage running back toward the camera,
 * then the tailplane and finally the fin standing in front of everything at the bottom.
 */
export function drawAircraft(ctx, s, aileron, t, anchor, l) {
  const P = paintSet(l);
  const CREAM = P.cream;
  const CREAM_MID = P.creamMid;
  const CREAM_DARK = P.creamDark;
  const TEAL = P.teal;
  const tilt = clamp(s.roll, -1, 1);
  const bob = Math.sin(t * 1.9) * 1.2 - clamp(s.pitch, -1, 1) * 8;
  // the sprite sits where the aircraft actually projects, so the runway line runs through it
  const cx = (anchor ? clamp(anchor.x, 340, 940) : 640) - tilt * 14;
  const cy = (anchor ? clamp(anchor.y + 128, 380, 480) : 448) + bob;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1.12, 1.12);
  ctx.rotate(-tilt * 0.34 + Math.sin(t * 0.8) * 0.008);

  // ---------- far end: propeller disc and spinner
  const blur = 0.18 + Math.min(1, (s.rpm || 0) / 2400) * 0.22;
  ctx.save();
  ctx.translate(0, -150);
  ctx.fillStyle = 'rgba(242,247,250,' + (blur * 0.75) + ')';
  ctx.beginPath();
  ctx.ellipse(0, 0, 34, 8.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(62,76,84,' + (0.2 + blur) + ')';
  ctx.lineWidth = 2.4;
  for (let i = 0; i < 2; i++) {
    const a = (s.propAngle ?? 0) + i * Math.PI;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * 33, Math.sin(a) * 7.5);
    ctx.stroke();
  }
  ctx.fillStyle = '#4b545c';
  ctx.beginPath();
  ctx.ellipse(0, 0, 5, 4.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // ---------- cowling, narrowing away from the camera
  poly(ctx, [[-14, -136], [14, -136], [18, -118], [16, -104], [-16, -104], [-18, -118]], CREAM, OUTLINE, 1.3);
  poly(ctx, [[-15, -120], [15, -120], [17, -110], [-17, -110]], '#c8cfd2', null);
  ctx.fillStyle = '#4d565c';
  ctx.fillRect(-20, -116, 5, 4);
  ctx.fillRect(15, -116, 5, 4);

  // ---------- canopy: dark glass sloping up to a windscreen bow, with a glint on the spine
  const glass = ctx.createLinearGradient(-14, -132, 12, -82);
  glass.addColorStop(0, P.glassA);
  glass.addColorStop(0.45, P.glassB);
  glass.addColorStop(1, P.glassC);
  poly(ctx, [[-14, -106], [14, -106], [17, -92], [9, -82], [-9, -82], [-17, -92]], glass, 'rgba(238,246,250,0.92)', 1.3);
  // rear window strap over the cabin
  ctx.strokeStyle = 'rgba(240,248,252,0.55)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-9, -122); ctx.lineTo(-12, -84);
  ctx.moveTo(6, -122); ctx.lineTo(3, -84);
  ctx.stroke();
  // windscreen bow catching the sun
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-12, -118); ctx.quadraticCurveTo(0, -126, 9, -118);
  ctx.stroke();

  // ---------- wing: leading edge far (high), trailing edge near (low), tips dipped by dihedral
  const span = 170;
  const wing = [
    [-span, -44], [-span * 0.72, -70], [-58, -84], [58, -84], [span * 0.72, -70], [span, -44],
    [span * 0.96, -26], [span * 0.5, -20], [0, -16], [-span * 0.5, -20], [-span * 0.96, -26],
  ];
  poly(ctx, wing, CREAM_MID, OUTLINE, 1.8);
  const wingGrad = ctx.createLinearGradient(0, -86, 0, -22);
  wingGrad.addColorStop(0, 'rgba(255,255,255,0.45)');
  wingGrad.addColorStop(0.55, 'rgba(255,255,255,0)');
  wingGrad.addColorStop(1, 'rgba(88,96,90,0.26)');
  poly(ctx, wing, wingGrad, null);
  // teal wingtip panels
  poly(ctx, [[-span, -44], [-span * 0.75, -68], [-span * 0.69, -62], [-span * 0.955, -28], [-span * 0.96, -26]], TEAL, null);
  poly(ctx, [[span, -44], [span * 0.75, -68], [span * 0.69, -62], [span * 0.955, -28], [span * 0.96, -26]], TEAL, null);
  // panel lines and the spar
  ctx.strokeStyle = 'rgba(28,70,76,0.26)';
  ctx.lineWidth = 1;
  for (const k of [-0.62, 0.62]) {
    ctx.beginPath();
    ctx.moveTo(span * k, -80);
    ctx.lineTo(span * k * 0.95, -32);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(-span * 0.92, -46);
  ctx.lineTo(span * 0.92, -46);
  ctx.stroke();
  // flap line inboard
  ctx.beginPath();
  ctx.moveTo(-58, -40);
  ctx.lineTo(58, -40);
  ctx.stroke();

  // ---------- ailerons: hinged at 0.58 span, one up one down with the roll stick
  const defl = clamp(aileron, -1, 1) * 9;
  for (const side of [-1, 1]) {
    const hx = side * span * 0.58;
    const tipX = side * span * 0.95;
    const lift = side > 0 ? defl : -defl;
    poly(ctx, [[hx, -38], [tipX, -32], [tipX, -40 + lift], [hx, -44 + lift * 0.4]],
      CREAM_MID, 'rgba(22,62,68,0.55)', 1);
  }

  // ---------- wingtip nav lights, port red and starboard green, with a soft halo
  for (const side of [-1, 1]) {
    ctx.fillStyle = side < 0 ? 'rgba(255,84,66,0.30)' : 'rgba(87,224,138,0.30)';
    ctx.beginPath();
    ctx.arc(side * span, -44, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = side < 0 ? '#ff5442' : '#57e08a';
    ctx.beginPath();
    ctx.arc(side * span, -44, 4.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // ---------- fuselage: a tube from the cowling back to the tail, widening toward the camera
  const bodyGrad = ctx.createLinearGradient(-30, 0, 30, 0);
  bodyGrad.addColorStop(0, CREAM_DARK);
  bodyGrad.addColorStop(0.26, CREAM_MID);
  bodyGrad.addColorStop(0.7, CREAM);
  bodyGrad.addColorStop(1, P.creamShade);
  poly(ctx, [
    [-13, -106], [13, -106], [16, -84], [22, -40], [26, 10], [26, 52], [20, 78],
    [-20, 78], [-26, 52], [-26, 10], [-22, -40], [-16, -84],
  ], bodyGrad, OUTLINE, 1.6);
  // teal cheat line: a band down the flank, cream above and below so the tube reads round
  poly(ctx, [[-14, -70], [14, -70], [19, -24], [20, 26], [17, 74], [-17, 74], [-20, 26], [-19, -24]], TEAL, null);
  poly(ctx, [[-10, -68], [2, -68], [-8, 72], [-14, 72]], 'rgba(255,255,255,0.13)', null);
  poly(ctx, [[8, -68], [13, -68], [16, 72], [10, 72]], 'rgba(20,60,66,0.13)', null);
  // white nameplate band low on the rear fuselage, right where the eye lands
  ctx.fillStyle = 'rgba(247,244,236,0.96)';
  ctx.fillRect(-22, 44, 44, 15);
  ctx.strokeStyle = 'rgba(24,64,70,0.45)';
  ctx.lineWidth = 1;
  ctx.strokeRect(-22.5, 44.5, 45, 14);
  ctx.fillStyle = '#1d5b62';
  ctx.font = 'bold 8px Helvetica, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('CUMULUS RUN', 0, 54.5);
  // panel seams across the spine
  ctx.strokeStyle = 'rgba(28,70,76,0.28)';
  for (const y of [-62, -20, 22]) {
    ctx.beginPath();
    ctx.moveTo(-18, y);
    ctx.lineTo(18, y);
    ctx.stroke();
  }

  // ---------- landing gear: struts and tyres tucked under the wing root
  if (s.gearDown) {
    ctx.strokeStyle = '#37404a';
    ctx.lineWidth = 4.5;
    for (const side of [-1, 1]) {
      // a small fairing where the leg leaves the wing root, then the leg and tyre
      ctx.fillStyle = '#4a525a';
      ctx.beginPath();
      ctx.ellipse(side * 22, -26, 7, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(side * 22, -24);
      ctx.lineTo(side * 26, 12);
      ctx.stroke();
      ctx.fillStyle = 'rgba(16,22,26,0.35)';
      ctx.beginPath();
      ctx.ellipse(side * 26, 22, 7, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1e2429';
      ctx.beginPath();
      ctx.ellipse(side * 26, 18, 7, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#6a737a';
      ctx.beginPath();
      ctx.ellipse(side * 26, 18, 2.6, 2.4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // ---------- horizontal stabiliser: the nearest horizontal surface, low and wide
  poly(ctx, [[-62, 92], [-24, 76], [24, 76], [62, 92], [62, 102], [22, 92], [-22, 92], [-62, 102]],
    CREAM_MID, OUTLINE, 1.4);
  poly(ctx, [[-58, 93], [-26, 80], [26, 80], [58, 93], [58, 96], [24, 85], [-24, 85], [-58, 96]], TEAL, null);

  // ---------- fin: a tall swept vertical stabiliser standing proud of the tail. Cream leading
  // edge, teal upper third, registration on the broad face, rudder hinge along the trailing edge.
  // It is the nearest vertical surface so it draws over the fuselage and the tailplane.
  poly(ctx, [[-26, 100], [-16, 96], [-6, -26], [-16, -30]], CREAM_DARK, OUTLINE, 1.2);   // shaded left face
  poly(ctx, [[-16, 98], [30, 92], [40, -6], [12, -30], [-6, -26]], CREAM, OUTLINE, 1.7); // lit right face
  poly(ctx, [[-12, 94], [28, 89], [36, 2], [12, -22], [-4, -18]], TEAL, null);           // teal panel
  poly(ctx, [[-12, 94], [-4, 92], [-6, -20], [-14, -24]], 'rgba(255,255,255,0.30)', null); // leading edge light
  // rudder hinge line
  ctx.strokeStyle = 'rgba(14,50,56,0.55)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(20, 90);
  ctx.lineTo(28, -8);
  ctx.stroke();
  // registration and fleet name, large enough to read at 768 wide
  ctx.save();
  ctx.translate(9, 40);
  ctx.rotate(-0.06);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px Helvetica, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('G-CRUN', 0, 0);
  ctx.font = 'bold 8px Helvetica, Arial, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.fillText('CUMULUS', 0, 13);
  ctx.restore();
  // fin cap fairing
  poly(ctx, [[-6, -26], [12, -30], [6, -38], [-2, -36]], CREAM, OUTLINE, 1.1);

  // ---------- anti-collision beacon at the fin tip
  if (Math.sin(t * 6.2) > 0.35) {
    const g = ctx.createRadialGradient(4, -34, 1, 4, -34, 26);
    g.addColorStop(0, 'rgba(255,76,54,0.9)');
    g.addColorStop(1, 'rgba(255,76,54,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(4, -34, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff2ee';
    ctx.beginPath();
    ctx.arc(4, -34, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // ---------- rivets and exhaust soot, the small marks that make it read as built
  ctx.fillStyle = 'rgba(40,74,80,0.26)';
  for (let i = -2; i <= 2; i++) {
    ctx.fillRect(i * 7, -70, 1.2, 1.2);
    ctx.fillRect(i * 8, 8, 1.2, 1.2);
  }
  ctx.fillStyle = 'rgba(58,64,68,0.13)';
  ctx.beginPath();
  ctx.ellipse(13, -96, 4, 10, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
