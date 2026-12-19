// shots.js — the ?shot= hook: a small autopilot that flies the real simulation forward to a fixed
// point for each of start, play, target and end, then renders one frame and raises __shotReady.

import { clamp, wrapPi, FLIGHT } from './config.js';
import { step, makePlane } from './flight.js';
import { updateMission, nextGate } from './missions.js';
import { surfaceHeight } from './terrain.js';

/** Look at the plane's state and decide what a careful pilot would do next. */
export function autopilot(game) {
  const s = game.plane;
  const m = game.mission;
  const ctrl = {
    pitchUp: false, pitchDown: false, rollLeft: false, rollRight: false,
    rudderLeft: false, rudderRight: false, throttleUp: false, throttleDown: false, flare: false,
  };
  // throttle: hold cruise unless climbing hard
  if (s.speed < 95) ctrl.throttleUp = true;
  else if (s.speed > 118) ctrl.throttleDown = true;

  if (s.onGround) {
    // rotate as the speed builds
    if (s.speed > FLIGHT.liftOffSpeed + 4) ctrl.pitchUp = true;
    return ctrl;
  }

  const gate = nextGate(m) ?? m.target;
  const wantY = gate.y + 2;
  const dx = gate.x - s.x;
  const dz = gate.z - s.z;
  const wantHeading = Math.atan2(dx, dz);
  const err = wrapPi(wantHeading - s.heading);
  // bank toward the target: roll proportional to heading error
  const wantRoll = clamp(err * 1.6, -0.7, 0.7);
  if (s.roll < wantRoll - 0.05) ctrl.rollRight = true;
  else if (s.roll > wantRoll + 0.05) ctrl.rollLeft = true;
  // pitch toward the gate height, and keep a floor over the terrain
  const ground = surfaceHeight(s.x, s.z);
  const wantPitch = clamp((wantY - s.y) * 0.02, -0.28, 0.34);
  if (s.y < ground + 30) {
    ctrl.pitchUp = true;
  } else if (s.pitch < wantPitch - 0.02) ctrl.pitchUp = true;
  else if (s.pitch > wantPitch + 0.02) ctrl.pitchDown = true;
  return ctrl;
}

/** Fly `seconds` of simulation with the autopilot, up to `stop` conditions. */
export function flyUntil(game, seconds, shouldStop) {
  const dt = 1 / 60;
  let t = 0;
  while (t < seconds) {
    game.tick(dt, autopilot(game));
    t += dt;
    if (shouldStop && shouldStop(game)) break;
  }
}

export const SHOT_GOALS = {
  start(game) {
    // sit on the runway, engine turning, looking down the strip
    game.plane.throttle = 0.35;
    game.plane.speed = 12;
    game.phase = 'playing';
    game.briefing = 0;
    flyUntil(game, 3.0);
  },
  play(game) {
    game.phase = 'playing';
    game.briefing = 0;
    game.setMission(1);
    game.plane = makePlane({ x: 300, z: 940, y: 62, speed: 104, throttle: 0.72, pitch: 0.05, roll: 0.10 });
    game.camera.heading = 0.05;
    flyUntil(game, 5.2);
  },
  target(game) {
    game.phase = 'playing';
    game.briefing = 0;
    game.setMission(1);
    game.plane = makePlane({ x: 420, z: 1350, y: 96, speed: 108, throttle: 0.8, pitch: 0.02, roll: -0.18 });
    flyUntil(game, 4.4);
  },
  end(game) {
    game.phase = 'playing';
    game.briefing = 0;
    game.setMission(2);
    game.plane = makePlane({ x: -250, z: 1180, y: 74, speed: 96, throttle: 0.7, pitch: 0.03 });
    // run the survey gate, then bank back toward the runway for the touchdown
    flyUntil(game, 6.0, (g) => g.mission.gates[0].passed);
    flyUntil(game, 20);
    game.landed = true;
    flyUntil(game, 1.2);
  },
};
