// main.js — boots the page: fixed 1280x720 field letterboxed to the window, the game loop, the
// phase machine (title, briefing, flying, crashed, debrief), scoring and the ?shot= hook.

import { W, H, clamp, lerp, fmtTime } from './config.js';
import { Input } from './input.js';
import { makePlane, step, crashPlane } from './flight.js';
import { makeCamera, updateCamera, project, paintSky, paintClouds, paintGround, paintTrees } from './render.js';
import { paintRunway, paintGates } from './runway.js';
import { makeLight } from './light.js';
import { startMission, updateMission, missionScore, nextGate, distanceToTarget, gatesLeft } from './missions.js';
import { drawPanel } from './instruments.js';
import * as hud from './hud.js';
import { drawAircraft } from './aircraft.js';
import { Audio } from './audio.js';
import { SHOT_GOALS, autopilot } from './shots.js';
import { RUNWAY } from './terrain.js';

const canvas = document.getElementById('field');
const ctx = canvas.getContext('2d');

// Letterbox: keep the 16:9 field whole and centre it, never resample the logical pixels.
function fit() {
  const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
  canvas.style.width = Math.round(W * scale) + 'px';
  canvas.style.height = Math.round(H * scale) + 'px';
}
window.addEventListener('resize', fit);
fit();
canvas.focus();

const input = new Input(window);
const audio = new Audio();

class Game {
  constructor() {
    this.plane = makePlane();
    this.camera = makeCamera();
    this.light = makeLight(10);   // the sortie flies in mid-morning light unless a shot says otherwise
    this.audio = audio;
    this.score = 0;
    this.t = 0;
    this.phase = 'title';      // title | briefing | playing | paused | crashed | touched | debrief
    this.briefing = 0;
    this.toast = null;
    this.toastT = 0;
    this.landed = false;
    this.shake = 0;
    this.setMission(0);
    this.camera.x = this.plane.x;
    this.camera.z = this.plane.z - 42;
    this.camera.y = this.plane.y + 13;
  }

  setMission(i) {
    this.missionIndex = i;
    this.mission = startMission(i, this.score);
    this.mission.objective = objectiveText(this.mission);
    this.landed = false;
    this.touchdownBonus = 0;
  }

  // One tick of real simulation. dt is seconds; ctrl is the control object (keys or autopilot).
  tick(dt, ctrl) {
    const s = this.plane;
    this.audio.update(s, true);
    const before = s.onGround;
    const result = step(s, ctrl, dt);
    updateCamera(this.camera, s, dt);
    if (result === 'crash') {
      crashPlane(s);
      this.phase = 'crashed';
      this.camera.shake = 1.4;
      this.audio.crash();
    } else if (result === 'land' && !this.landed) {
      this.landed = true;
      this.touchdownBonus = 500;
      this.mission.touchdownBonus = 500;
      this.score += 500;
      this.audio.thunk();
      this.showToast(['TOUCHDOWN', '+' + 500 + '  clean landing bonus'], 3.0);
      if (this.phase === 'playing' && this.mission.landAfter) {
        this.phase = 'debrief';
        this.lastResult = missionScore(this.mission);
      }
    }
    // mission progress
    const passedBefore = this.mission.gates.filter((g) => g.passed).length;
    updateMission(this.mission, s, dt, () => {
      this.score += 100;
      this.audio.chime(true);
      this.showToast(['GATE CLEARED', '100 points   keep going'], 1.6);
    });
    const passedNow = this.mission.gates.filter((g) => g.passed).length;
    if (passedNow > passedBefore) this.mission.objective = objectiveText(this.mission);
    // all gates done and it is not a landing mission: debrief
    if (this.phase === 'playing' && gatesLeft(this.mission) === 0 && !this.mission.landAfter) {
      this.phase = 'debrief';
      this.lastResult = missionScore(this.mission);
    }
    // out of fuel: the sortie ends
    if (s.fuel <= 0 && this.phase === 'playing') {
      this.showToast(['FUEL EXHAUSTED', 'the engine quits: sortie over'], 3.0);
      this.phase = 'debrief';
      this.lastResult = missionScore(this.mission);
    }
    this.mission.distance = distanceToTarget(this.mission, s);
    this.mission.nextLabel = (nextGate(this.mission) ? 'to gate' : 'to waypoint').toUpperCase();
    s.score = this.score;
    s.missionName = this.mission.name;
    s.clock = fmtTime(this.mission.elapsed);
    this.shake = this.camera.shake;
    if (this.toastT > 0) this.toastT -= dt;
  }

  showToast(lines, secs) {
    this.toast = lines;
    this.toastT = secs;
  }

  draw(dt) {
    const cam = this.camera;
    const s = this.plane;
    const lightState = this.light;
    ctx.save();
    if (cam.shake > 0.01) {
      const k = cam.shake * 9;
      ctx.translate((Math.random() - 0.5) * k, (Math.random() - 0.5) * k);
    }
    paintSky(ctx, cam, lightState);
    paintClouds(ctx, cam, lightState);
    paintGround(ctx, cam, lightState);
    paintRunway(ctx, cam, lightState);
    paintTrees(ctx, cam, lightState);
    paintGates(ctx, cam, this.mission.gates, this.t, lightState);
    ctx.restore();

    // the aircraft itself, then the panel, then the HUD on top
    const anchor = project(cam, s.x, s.y, s.z);
    drawAircraft(ctx, s, input.axis('rollLeft', 'rollRight'), this.t, anchor, lightState);
    drawPanel(ctx, s, this.t, lightState);
    hud.drawHud(ctx, s, this.mission, this.t);
    if (s.stalled) hud.drawStallWarning(ctx, this.t);
    if (s.fuel < 22) hud.drawLowFuel(ctx, this.t);
    if (this.toastT > 0) hud.drawToast(ctx, this.toast, this.t);
    // gate direction cue when the next gate is off screen
    const g = nextGate(this.mission);
    if (g) {
      const p = project(cam, g.x, g.y, g.z);
      const on = p && p.x > -20 && p.x < W + 20 && p.y > 0 && p.y < 560;
      hud.drawGateCue(ctx, { x: p ? p.x : W / 2, y: p ? p.y : 200, on });
    }
    if (this.phase === 'title') hud.drawTitle(ctx, this.t);
    if (this.phase === 'briefing') hud.drawBriefing(ctx, this.mission, this.t);
    if (this.phase === 'paused') hud.drawPause(ctx, this.t);
    if (this.phase === 'crashed') hud.drawCrash(ctx, this.t);
    if (this.phase === 'debrief') hud.drawDebrief(ctx, this.mission, this.lastResult ?? missionScore(this.mission), this.t);
  }

  live() {
    return this.phase === 'playing' || this.phase === 'briefing';
  }
}

function objectiveText(m) {
  if (m.landAfter) {
    return m.gates[0].passed ? 'Return to the runway and land' : 'Reach the ridge waypoint, then return to land';
  }
  if (m.index === 0) return 'Take off and fly through the departure gate';
  return 'Fly the gates in order, then the sortie is scored';
}

const game = new Game();
window.__game = game;

// --- shot mode: fly the real simulation to a fixed point, render one frame, raise the flag ---
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') ?? '1');

if (shot && SHOT_GOALS[shot]) {
  input.autopilot = true;
  SHOT_GOALS[shot](game, seed);
  game.draw(0);
  window.__shotReady = true;
} else {
  let last = performance.now();
  let acc = 0;
  const loop = (now) => {
    const dtReal = Math.min(0.05, (now - last) / 1000);
    last = now;
    game.t += dtReal;
    if (input.took('mute')) audio.toggleMute();
    if (input.took('confirm')) {
      if (game.phase === 'title') {
        game.phase = 'briefing';
        audio.start();
      } else if (game.phase === 'briefing') {
        game.setMission(game.missionIndex);
        game.plane = makePlane();
        game.phase = 'playing';
      } else if (game.phase === 'debrief') {
        game.setMission(game.missionIndex + 1);
        game.plane = makePlane();
        game.phase = 'briefing';
      }
    }
    if (input.took('pause') && (game.phase === 'playing' || game.phase === 'paused')) {
      game.phase = game.phase === 'playing' ? 'paused' : 'playing';
    }
    if (input.took('restart')) {
      game.score = 0;
      game.setMission(game.missionIndex);
      game.plane = makePlane();
      game.camera = makeCamera();
      game.phase = 'briefing';
    }
    if (game.phase === 'playing') {
      const ctrl = {};
      for (const k of ['pitchUp', 'pitchDown', 'rollLeft', 'rollRight', 'rudderLeft', 'rudderRight', 'throttleUp', 'throttleDown', 'flare']) {
        ctrl[k] = input.held.has(k);
      }
      // keep the sim stepping on a fixed 60 Hz stride no matter the display rate
      acc += dtReal;
      const h = 1 / 60;
      let guard = 0;
      while (acc >= h && guard++ < 6) {
        game.tick(h, ctrl);
        acc -= h;
        if (game.phase !== 'playing') break;
      }
    } else if (game.phase === 'crashed') {
      updateCamera(game.camera, game.plane, dtReal);
    }
    game.draw(dtReal);
    input.endFrame();
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
