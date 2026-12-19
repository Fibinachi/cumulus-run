// missions.js — the three sorties, their briefings, gate lists, scoring and progress tests.

import { RUNWAY } from './terrain.js';
import { clamp } from './config.js';

const Z0 = 90;   // start heading: due north, +z, so heading 090 sits on the runway centreline

function gate(x, y, z, r = 26) {
  return { x, y, z, r, passed: false, hot: 0 };
}

export const MISSIONS = [
  {
    id: 'threshold',
    name: 'THRESHOLD',
    brief: ['Hold the centreline, full throttle, rotate at 60 knots.',
      'Climb through the departure gate off the far end of the runway.',
      'Score: one gate, plus a time bonus.'],
    setup() {
      return {
        gates: [gate(RUNWAY.x, 40, 700, 30)],
        target: { x: RUNWAY.x, z: 700, label: 'DEPARTURE GATE' },
        timeBonus: 0,
      };
    },
  },
  {
    id: 'gates',
    name: 'GATE RUN',
    brief: ['Five orange rings, in order, along the valley.',
      'Roll into each gate, ease the nose through the middle.',
      'A missed gate costs no points, only time. Score: 100 a gate.'],
    setup() {
      return {
        gates: [
          gate(300, 70, 1150, 28),
          gate(430, 105, 1620, 28),
          gate(250, 140, 2100, 28),
          gate(120, 120, 2580, 28),
          gate(260, 85, 3080, 30),
        ],
        target: { x: 260, z: 3080, label: 'GATE 5' },
        timeBonus: 0,
      };
    },
  },
  {
    id: 'survey',
    name: 'SURVEY',
    brief: ['Climb out west over the ridge and photograph the waypoint.',
      'The waypoint marker is on the high ground at 96 400 metres.',
      'Then turn back and put it down on the runway: a touchdown is worth 500.'],
    setup() {
      return {
        gates: [gate(-320, 62, 1500, 34)],
        target: { x: -320, z: 1500, label: 'RIDGE WAYPOINT' },
        timeBonus: 0,
        landAfter: true,
      };
    },
  },
];

/** A fresh run state for mission index `mi`. */
export function startMission(mi, score) {
  const def = MISSIONS[mi % MISSIONS.length];
  const course = def.setup();
  return {
    index: mi % MISSIONS.length,
    name: def.name,
    brief: def.brief,
    gates: course.gates,
    target: course.target,
    landAfter: Boolean(course.landAfter),
    elapsed: 0,
    gateTime: 0,
    touchdownBonus: 0,
    wrongWay: 0,
  };
}

/** One tick of mission logic: score gates as the aircraft passes near their centre. */
export function updateMission(m, s, dt, onGate) {
  m.elapsed += dt;
  for (let i = 0; i < m.gates.length; i++) {
    const g = m.gates[i];
    if (g.hot > 0) g.hot = Math.max(0, g.hot - dt * 0.8);
    if (g.passed) continue;
    const dx = s.x - g.x, dy = s.y - g.y, dz = s.z - g.z;
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    // the ring's plane is crossed when the aircraft is close and roughly inside its radius
    if (d < g.r * 0.95) {
      g.passed = true;
      g.hot = 1;
      m.gateTime = m.elapsed;
      if (onGate) onGate(g, i);
    }
  }
}

export function gatesLeft(m) {
  return m.gates.filter((g) => !g.passed).length;
}

export function nextGate(m) {
  for (const g of m.gates) if (!g.passed) return g;
  return null;
}

export function distanceToTarget(m, s) {
  const t = nextGate(m) ?? m.target;
  const dx = s.x - t.x, dz = s.z - t.z;
  return Math.sqrt(dx * dx + dz * dz);
}

/** Score for finishing a mission cleanly (all gates) plus a time bonus that shrinks with the clock. */
export function missionScore(m) {
  const passed = m.gates.filter((g) => g.passed).length;
  const base = passed * 100;
  const timeBonus = Math.round(clamp(180 - m.elapsed, 0, 180) * 1.5);
  return { passed, base, timeBonus, total: base + timeBonus + m.touchdownBonus };
}
