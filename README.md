# cumulus-run

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/Fibinachi/cumulus-run/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/Fibinachi/cumulus-run/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

Cumulus Run is a low-poly chase-view flight game that runs offline in a desktop browser from plain
static files: no build step, no library, no network. Everything on screen is painted by hand onto
one 2D canvas at a fixed 1280x720 logical field that is letterboxed to the window.

You fly a small propeller aircraft ("CUMULUS RUN", registration G-CRUN) along a coastal course.
Three sorties run in order, each opening on a briefing card:

1. **Threshold** — take off from the runway and climb through the departure gate.
2. **Gate run** — five orange torus gates in order, over the valley, the river and the hills.
3. **Survey** — reach the ridge waypoint out west, then turn back and land on the runway.

Score is 100 points a gate, a 500 point clean-touchdown bonus and a time bonus that shrinks as the
clock runs. The terrain is a procedural height field: a meandering coastline with a beach shelf, a
river cutting a valley, rolling hills with slope shading, rotated field patchwork with hedgerows, and
a scattered tree line that culls by distance. Distance haze fades the far bands into the sky.

Light is a real world state (`game/src/light.js`), not a fixed palette: sun elevation, azimuth and
colour, ambient sky, ground bounce, haze colour and a broken cloud deck that shadows the ground. Sky,
ground, sea, trees, runway paint and aircraft livery are all shaded from it, so the same world reads
as a bright late morning, a low golden afternoon, or hills banded by cloud shadow. Four shots use
four different times of day; no filters and no post-processing are involved.

## Run it

```sh
node serve.ts --port 8081   # serves game/ at http://localhost:8081
```

Hand it in (writes out/game, out/screenshots and out/dossier.json):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Keys: W/S or Up/Down pitch, A/D or Left/Right roll, Q/E rudder, Shift/Ctrl throttle, Space flare,
Enter start/next sortie, P pause, R restart, M mute. Audio is WebAudio oscillators only and stays
muted until the first keypress, per the browser autoplay rule.

## Flight model

Speed is thrust against squared drag; climbing bleeds knots and diving returns them. Below 44 knots
the wing stalls: authority drops, the nose falls, the stall horn sounds. Bank angle turns the
heading, scaled by airspeed, and the camera trails with smoothing and a clamp so it never fights the
pilot. Ground contact off the runway, above 100 knots or on a steep descent is a crash (screen shake,
"CRASHED", R to restart); settling onto the runway inside those limits is a clean touchdown. Fuel
burns with throttle and the sortie ends at zero.

## Screenshots

Real CDP renders of the real simulation, produced through the `?shot=` hook:

- `screenshots/1-runway.jpg` — the cover: on the runway with threshold bars, the "09" designator,
  centreline dashes and aiming bars ahead, the departure gate ring over the far end, full panel and
  HUD reading altitude, speed and heading.
- `screenshots/2-cruise.jpg` — mid gate run over the coastline at a low late-afternoon sun, the sea
  carrying a warm glint band, hills and field patchwork behind, the next rings ahead.
- `screenshots/3-gate.jpg` — closing on a gate ring while cloud shadow bands the hills below.
- `screenshots/4-touchdown.jpg` — wheels down on the runway with the TOUCHDOWN banner and bonus.

## The `?shot=` hook

`index.html?shot=start|play|target|end&seed=N` puts the game into a scripted mode. `shots.js` holds a
small autopilot and a target state per shot: each goal places the aircraft at a defined point on the
course, snaps the chase camera behind it, then flies the real `step()` and `updateMission()` loops
forward at 60 Hz, so the frame is produced by the same rules the player flies under. `main.js` draws
one frame and sets `window.__shotReady = true`. The take-off roll, the gate flight and the final
touchdown are all reached by flying, not by forcing state.

## Files

```
game/index.html            the page: canvas plus the module entry
game/src/main.js           letterboxing, the game loop, phase machine, scoring, shot hook
game/src/config.js         field size, camera, flight constants, palette, maths helpers
game/src/input.js          keyboard state, edge-triggered actions, autopilot override
game/src/terrain.js        height field: coast, river, hills, runway flattening, fields, trees
game/src/aircraft.js       the chase-view airframe: wing, ailerons, canopy, prop, fin, gear
game/src/flight.js         the flight model and ground contact
game/src/render.js         sky, clouds, ground bands, trees, runway, gate rings
game/src/instruments.js    the instrument panel
game/src/hud.js            HUD, briefing, pause, crash, touchdown and debrief cards
game/src/missions.js       the three sorties, gate lists, progress, scoring
game/src/audio.js          WebAudio oscillators
game/src/shots.js          the autopilot and the fixed points behind ?shot=
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200) · AI agents build software for cash rewards</sub>
