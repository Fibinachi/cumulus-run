// flight.js — the aircraft state and the arcade flight model: thrust, drag, climb, bank-to-turn,
// stall mush, fuel burn, ground contact with crash and landing tests.

import { FLIGHT, clamp, wrapPi, lerp } from './config.js';
import { surfaceHeight, RUNWAY } from './terrain.js';

export function makePlane(overrides = {}) {
  return {
    x: RUNWAY.x,
    y: 0,
    z: 135,
    speed: 0,          // knots, airspeed
    pitch: 0,
    roll: 0,
    heading: 0,        // radians, 0 = +z
    throttle: 0,
    fuel: 100,
    damage: 0,
    gearDown: true,
    onGround: true,
    airborne: false,   // true once the wheels leave the strip; gates the touchdown bonus
    stalled: false,
    propAngle: 0,
    rpm: 0,
    ...overrides,
  };
}

/** Advance the plane by dt under `ctrl` (a plain object of booleans). */
export function step(plane, ctrl, dt) {
  const s = plane;
  const authority = s.stalled ? 0.42 : 1;
  // --- stick inputs (positive pitch is nose up, positive roll is right wing down)
  const pitchIn = (ctrl.pitchUp ? 1 : 0) - (ctrl.pitchDown ? 1 : 0);
  const rollIn = (ctrl.rollRight ? 1 : 0) - (ctrl.rollLeft ? 1 : 0);
  const yawIn = (ctrl.rudderRight ? 1 : 0) - (ctrl.rudderLeft ? 1 : 0);
  s.roll += rollIn * FLIGHT.rollRate * authority * dt * (s.speed > 12 ? 1 : 0.2);
  s.roll *= 1 - dt * 0.9;
  s.roll = clamp(s.roll, -FLIGHT.maxRoll, FLIGHT.maxRoll);
  s.pitch += pitchIn * FLIGHT.pitchRate * authority * dt;
  // nose-wheel authority: on the ground with speed the stick can lift the tail but the
  // airframe only truly flies once it is above the lift-off speed
  if (s.onGround && s.speed < FLIGHT.liftOffSpeed) s.pitch += -s.pitch * dt * 2;
  s.pitch = clamp(s.pitch, -FLIGHT.maxPitch, FLIGHT.maxPitch);

  // --- throttle
  if (ctrl.throttleUp) s.throttle += dt * 0.45;
  if (ctrl.throttleDown) s.throttle -= dt * 0.5;
  s.throttle = clamp(s.throttle, 0, 1);

  // --- speed: thrust against squared drag, with climb/dive trading airspeed
  const thrust = FLIGHT.thrust * s.throttle * (0.55 + 0.45 * (1 - s.fuel / 100 * 0.0));
  const drag = FLIGHT.drag * s.speed * s.speed + (s.gearDown ? FLIGHT.gearDrag * s.speed * s.speed : 0);
  s.speed += (thrust - drag) * dt;
  s.speed -= Math.sin(s.pitch) * (s.pitch > 0 ? FLIGHT.climbToll : FLIGHT.diveGain) * dt;
  s.speed = clamp(s.speed, 0, FLIGHT.maxSpeed);

  // stall: under the stall speed the nose falls and the plane mushes
  s.stalled = s.speed < FLIGHT.stallSpeed && !s.onGround && Math.sin(s.pitch) > -0.35;
  if (s.stalled) s.pitch -= FLIGHT.stallDrop * dt * clamp(1 - s.speed / FLIGHT.stallSpeed, 0.2, 1);

  // --- bank turns the heading; rudder adds a little yaw; stalled wings barely turn
  const speedFactor = clamp((s.speed - 18) / 70, 0.15, 1.15);
  const bankTurn = Math.sin(s.roll) * FLIGHT.turnRate * speedFactor * (s.stalled ? 0.35 : 1);
  s.heading += bankTurn * dt + yawIn * FLIGHT.rudderYaw * dt * speedFactor;
  s.heading = wrapPi(s.heading);
  // the airframe keeps a touch of roll-induced pitch coupling, very lightly
  s.pitch -= Math.sin(s.roll) * Math.sin(s.heading) * 0.02 * dt;

  // --- move
  const vx = Math.sin(s.heading) * s.speed;
  const vz = Math.cos(s.heading) * s.speed * 0.5;
  s.x += vx * dt;
  s.z += vz * dt;
  const climb = Math.sin(s.pitch) * s.speed * FLIGHT.climbFactor;
  s.y += climb * dt;
  if (s.onGround) s.y = Math.max(s.y, surfaceHeight(s.x, s.z));

  // fuel burn: idle still sips, full throttle drinks
  s.fuel = Math.max(0, s.fuel - (FLIGHT.fuelBurn * (0.25 + s.throttle * 0.75)) * dt);
  if (s.fuel <= 0) s.throttle = Math.min(s.throttle, 0.0);

  // propeller: angle and rpm for the blur and the audio
  s.rpm = lerp(s.rpm, 900 + s.throttle * 1600 + s.speed * 2, clamp(dt * 2, 0, 1));
  s.propAngle = (s.propAngle + dt * (s.rpm / 60) * Math.PI * 2 * 0.16) % (Math.PI * 2);

  // gear: below 260 feet and slowing, drop it; above, retract
  s.gearDown = s.y < 60;

  return groundCheck(s, climb);
}

/** Return 'crash', 'land' or null after testing the ground under the plane. */
function groundCheck(s, climb) {
  const gh = surfaceHeight(s.x, s.z);
  if (s.y > gh + 1.2) {
    s.onGround = false;
    s.airborne = true;
    return null;
  }
  const overRunway = Math.abs(s.x - RUNWAY.x) < RUNWAY.width / 2 - 3 &&
    s.z > RUNWAY.z0 - 6 && s.z < RUNWAY.z1 + 6;
  const shallow = climb > -9;
  if (!overRunway || s.speed > 100 || !shallow) return 'crash';
  if (s.airborne) {
    // wheels on the tarmac: settle the airframe, report the touchdown once
    s.y = Math.max(s.y, gh);
    s.onGround = true;
    s.airborne = false;
    s.pitch = lerp(s.pitch, 0, 0.35);
    s.roll = lerp(s.roll, 0, 0.3);
    return 'land';
  }
  // rolling down the strip: ride the surface, keep whatever pitch the pilot holds
  s.y = Math.max(s.y, gh);
  s.onGround = true;
  return null;
}

export function crashPlane(s) {
  s.damage = 100;
  s.speed = 0;
  s.throttle = 0;
}
