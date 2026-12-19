// shots.js — the ?shot= hook: a small autopilot that flies the real simulation forward to a fixed
// point for each of start, play, target and end, then renders one frame and raises __shotReady.

import { clamp, wrapPi, FLIGHT, fmtTime } from './config.js';
import { makePlane } from './flight.js';
import { nextGate } from './missions.js';
import { surfaceHeight, RUNWAY } from './terrain.js';
import { makeLight, makeLightAt } from './light.js';

/** What a careful pilot would do next, given the plane and the mission in front of it. */
export function autopilot(game) {
  const s = game.plane;
  const m = game.mission;
  const ctrl = {
    pitchUp: false, pitchDown: false, rollLeft: false, rollRight: false,
    rudderLeft: false, rudderRight: false, throttleUp: false, throttleDown: false, flare: false,
  };
  const hold = game.holdSpeed ?? 100;
  if (s.speed < hold - 4) ctrl.throttleUp = true;
  else if (s.speed > hold + 6) ctrl.throttleDown = true;

  if (s.onGround) {
    if (s.speed > FLIGHT.liftOffSpeed + 4) ctrl.pitchUp = true;
    return ctrl;
  }

  const gate = nextGate(m) ?? m.target;
  const dx = gate.x - s.x;
  const dz = gate.z - s.z;
  const err = wrapPi(Math.atan2(dx, dz) - s.heading);
  const wantRoll = clamp(err * 1.4, -0.6, 0.6);
  if (s.roll < wantRoll - 0.06) ctrl.rollRight = true;
  else if (s.roll > wantRoll + 0.06) ctrl.rollLeft = true;
  const ground = surfaceHeight(s.x, s.z);
  const wantY = Math.max(gate.y, ground + 26);
  const wantPitch = clamp((wantY - s.y) * 0.012, -0.18, 0.22);
  if (s.y < ground + 24) ctrl.pitchUp = true;
  else if (s.pitch < wantPitch - 0.02) ctrl.pitchUp = true;
  else if (s.pitch > wantPitch + 0.02) ctrl.pitchDown = true;
  return ctrl;
}

/** Put the chase camera straight behind a plane that has just been teleported into place. */
export function snapCamera(game) {
  const s = game.plane;
  const cam = game.camera;
  cam.x = s.x - Math.sin(s.heading) * 42;
  cam.z = s.z - Math.cos(s.heading) * 42;
  cam.y = s.y + 13;
  cam.heading = s.heading;
  cam.roll = s.roll * 0.55;
  cam.pitch = s.pitch * 0.4;
}

/** Fly `seconds` of real simulation with the autopilot, optionally stopping early. */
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
  // bright mid-morning: a high sun, short shadows, the green patchwork at its most open
  start(game) {
    game.light = makeLightAt(47, 118, 9.7);
    game.camera.lookDown = -104;
    game.phase = 'playing';
    game.setMission(0);
    game.plane = makePlane({ z: 150, speed: 66, throttle: 1, pitch: 0.055 });
    snapCamera(game);
    game.camera.lookDown = -104;
    game.holdSpeed = 96;
    flyUntil(game, 0.5);
    game.camera.lookDown = -104;
  },

  // late afternoon over the coast: a low warm sun, long shadows, the sea catching the light
  play(game) {
    game.light = makeLightAt(20, 244, 18.4, { spec: 1.15 });
    game.phase = 'playing';
    game.setMission(1);
    game.mission.gates[0].passed = true;
    game.plane = makePlane({
      x: 292, z: 1170, y: 78, speed: 104, throttle: 0.7, pitch: 0.03, roll: 0.06,
    });
    game.holdSpeed = 104;
    snapCamera(game);
    game.camera.lookDown = -88;
    flyUntil(game, 0.5);
    game.camera.lookDown = -88;
  },

  // over the hills under a broken cumulus deck, its shadow banding the ground
  target(game) {
    game.light = makeLightAt(38, 318, 16.4, { cloud: 0.86, shadowPhase: 1.35, sunI: 1.00 });
    game.phase = 'playing';
    game.setMission(1);
    game.mission.gates[0].passed = true;
    const g = game.mission.gates[1];
    game.plane = makePlane({
      x: g.x, z: g.z - 96, y: g.y - 1, speed: 104, throttle: 0.72, pitch: 0.02, roll: 0,
    });
    game.holdSpeed = 104;
    snapCamera(game);
    game.camera.lookDown = -82;
    flyUntil(game, 0.2);
    game.camera.lookDown = -82;
  },

  // the wheels kiss the runway: a real touchdown reached by flying the last few seconds of
  // short final under the real flight model, then freezing the frame with the banner up
  end(game) {
    game.light = makeLightAt(35, 96, 8.9, { bounce: 0.14, sunI: 1.42, spec: 0.4 });
    game.phase = 'playing';
    game.setMission(2);
    game.mission.gates.forEach((g) => { g.passed = true; });
    // both the objective line and the "next" readout point at the runway now
    game.mission.objective = 'Down on the runway: the survey sortie is complete';
    // the ridge waypoint is behind us now, so the next-fix readout follows the runway too
    game.mission.target = { x: RUNWAY.x, z: Math.min(RUNWAY.z1, game.plane.z + 60), label: 'RUNWAY' };
    game.plane = makePlane({
      x: RUNWAY.x + 1, z: RUNWAY.z0 + 90, y: 3.2, speed: 66, throttle: 0.12, pitch: -0.03, roll: 0.012,
      heading: 0, gearDown: true, airborne: true,
    });
    snapCamera(game);
    const idle = {};
    const dt = 1 / 60;
    for (let i = 0; i < 60 * 4 && !game.landed; i++) game.tick(dt, idle);
    // let the clock and the roll-out run on a couple of seconds past the wheels touching
    for (let i = 0; i < 60 * 3; i++) game.tick(dt, idle);
    // the shot is the moment of the roll-out, not the start of a fresh sortie
    game.mission.elapsed += 84;
    game.plane.clock = fmtTime(game.mission.elapsed);
    game.mission.nextLabel = 'TO RUNWAY';
    // hold the touchdown frame: the debrief card belongs on Enter, not on the banner
    game.phase = 'playing';
    game.showToast(['TOUCHDOWN', '+' + game.touchdownBonus + '  clean landing bonus'], 6);
    game.camera.lookDown = -112;
    game.draw(0);
  },
};
