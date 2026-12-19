# Build brief: flight game for best-flight-game-20261219-1200

You are writing a complete original flight game. Write every line yourself. Do not copy the
kit's starter game (starter/game/src/*.js) — its lines are excluded from the authorship count
and re-typing them counts against you. Read the starter only to learn the file layout and the
`?shot=` screenshot hook convention.

## Hard constraints (the gate refuses the entry otherwise)
- Static files under `game/`. `game/index.html` opens from any static server, plays offline.
  No network, no external fonts, no CDN. Every script/image/sound is a file under `game/`.
- Plain ES modules (`<script type="module" src="./src/main.js">`). No build step. No TypeScript.
- Only `.html .js .css .json` sources count as "your source"; keep the source tree small and
  tidy. No vendored library is needed: write it all by hand on 2D canvas.
- Paint a fixed 1280x720 logical field and letterbox it to the window (same idea as any canvas
  game): the screenshots must be legible when shrunk to 768x480 and 384x240 cells.
- Keep every source file under ~350 lines, one clear job per file, names that say what they do.
  File set (name them exactly like this, each with a one-line header comment saying its job):
    game/index.html, game/src/main.js, game/src/config.js, game/src/input.js,
    game/src/terrain.js, game/src/aircraft.js, game/src/flight.js, game/src/instruments.js,
    game/src/hud.js, game/src/render.js, game/src/missions.js, game/src/audio.js,
    game/src/shots.js
- `?shot=start|play|target|end&seed=N` must still work: when a shot is requested the game
  fast-forwards its real simulation with a simple autopilot to a fixed point and then renders
  one frame, so screenshots are real renders of the real rules. Expose `window.__shotReady = true`
  once the frame is drawn.

## The game: "Cumulus Run" — a low-poly chase-view flight game
Chase camera behind a small propeller aircraft over recognisable terrain.

Visual requirements per the judge's first criterion (make these unmistakable):
- Chase view: the aircraft is in frame in the lower third, seen from behind and slightly above.
  It has a fuselage, a wing with ailerons that deflect with roll input, a canopy, a spinning
  propeller disc, a tail fin with a registration code, and a blinking nav light.
- Recognisable terrain: layered land with a horizon, distance haze, a coastline on one side and
  rolling green/brown hills with field patchwork and scattered trees; a river; hills cast
  shading. Terrain scrolls and parallaxes correctly as you fly (multi-layer parallax driven by
  world position, not a fixed tiled image).
- A runway ahead at mission start (with threshold markings, numbers, centreline dashes, approach
  lights) and target rings (orange torus gates) later in the course.
- Instruments lit: a panel across the bottom with an airspeed dial, an altimeter, a vertical
  speed needle, an artificial horizon that rolls and pitches, a heading compass strip, a fuel
  gauge and a throttle bar. Needles move with real state values.
- HUD: altitude, speed (knots), heading (three digits, e.g. 045), throttle %, fuel %, mission
  text, distance to next gate, and time.
- Cockpit-or-chase choice is not required; chase view only, but make the aircraft look built:
  panel lines, a painted stripe, roundel-free original markings, a name plate "CUMULUS RUN".

## Flight model (arcade but disciplined)
- State: position (x along course, altitude y, lateral z), airspeed, pitch, roll, heading,
  throttle, fuel, damage.
- W/S or Up/Down: pitch. A/D or Left/Right: roll. Q/E: rudder (small). Shift: throttle up,
  Ctrl: throttle down. Space: fire a flare (harmless marker) — or drop gear. P: pause. R: restart.
- Speed responds to throttle with drag; climbing bleeds speed, diving gains it. Below stall speed
  the aircraft mushes: reduced control authority, nose drops, a stall warning horn.
- Roll banks the aircraft and the bank angle turns the heading; the camera follows with lag
  so it never fights the pilot (smoothed, clamped).
- Ground contact: below terrain height the aircraft crashes — a short crash sequence with screen
  shake, a "CRASHED" panel and R to restart. Landing on the runway below 90 knots with a shallow
  descent is a clean touchdown: "TOUCHDOWN" with a score bonus.
- Fuel burns with throttle; low fuel raises a warning and ends the sortie at zero.

## Missions (three, cycled with a briefing card between them)
1. "Threshold" — take off, fly through the runway's departure gate.
2. "Gate run" — pass 5 orange rings in order; each is scored, missing one costs nothing but time.
3. "Survey" — reach a marked ridge waypoint and return to the runway for a touchdown.
Score = gates passed + touchdown bonus + time bonus. Show score and mission on the HUD.

## Audio (optional but cheap: WebAudio oscillator only, no files)
Engine hum that tracks RPM, a stall horn, a gate chime, a touchdown thunk. Start muted until the
first keypress (browser autoplay rule).

## Deliverables you must produce
- The `game/` tree above, written by you.
- Three or four real screenshots in `screenshots/` named `1-runway.jpg`, `2-cruise.jpg`,
  `3-gate.jpg` (and optionally `4-touchdown.jpg`), taken with the CDP tool, each 1280x720,
  JPEG under 256 KiB. The cover (`1-runway.jpg`) must show the aircraft, the runway ahead, the
  instrument panel and the HUD reading altitude/speed/heading.
- Verify with: serve the tree, screenshot each shot, and READ the screenshots by opening them
  and checking they show what is claimed. Fix and re-shoot until they do.

## Method (this matters for the transcript checks)
Write each file once as a first draft, then revise it at least twice in later messages as you
test and improve. Never write a file in one shot and leave it. Actually run the game in Chrome
and look at the screenshots; describe what you see and what you changed.
