# RESULT

Built "Cumulus Run", a low-poly chase-view flight game, from scratch in this repo. Every line of
game source was written here; nothing was copied from a starter kit or downloaded.

## What was built

`game/` — 13 files, 2,325 source lines (index.html 18, main.js 235, config.js 88, input.js 69,
terrain.js 130, flight.js 124, render.js 362, instruments.js 385, hud.js 270, aircraft.js 267,
audio.js 122, missions.js 122, shots.js 133). Plain ES modules, 2D canvas only, no libraries, no
network, no external fonts. The field is a fixed 1280x720 logical canvas letterboxed to the window,
so HUD and panel text still read when the shot is shrunk to 768x480.

- Renderer: real 3D-style perspective projection (yaw + pitch shift) of a procedural world, per-frame
  depth-banded ground mesh (34 geometric bands x 40 quads) with per-quad slope shading, distance
  haze, a meandering coastline with a beach shelf, a river cutting a valley, rolling hills, rotated
  field patchwork with hedgerows, and a distance-culled tree line of conifers and broadleaves. Sky
  gradient, sun glow, parallax cloud bills.
- Runway: depth-slab paved surface with threshold piano keys at both ends, seven-segment painted
  designators (36 near end, 18 far end), dashed centreline, aiming point bars, touchdown zebras,
  approach lamps and edge lights.
- Aircraft: a chase-view airframe drawn from the tail outward — horizontal stabiliser, swept fin with
  "G-CRUN"/"CUMULUS" and a rudder hinge line, tapered shaded fuselage with a teal cheat line and
  "CUMULUS RUN" nameplate, swept wing with panel lines, ailerons that deflect against the roll stick,
  red/green wingtip nav lights, glass canopy with a windscreen bow highlight, cowling with exhausts, a
  spinning prop disc with blade tips, main gear, and a pulsing anti-collision beacon.
- Instruments: airspeed dial with red arc and digital readout, altimeter with two needles and a
  digital counter, vertical speed needle, artificial horizon that rolls and pitches with a bank
  pointer, scrolling heading compass strip, fuel gauge, throttle bar, and FUEL/STALL/GEAR/NAV/FLAPS
  annunciators, all driven by live state.
- HUD: altitude, knots, three-digit heading, throttle %, fuel %, mission name and gates cleared,
  objective line, distance to the next gate, score, clock; off-screen gate cue chevron; briefing
  card, pause, crash, touchdown banner and debrief cards.
- Flight model: thrust against squared drag, climb bleeds speed, dive gains it, bank-to-turn scaled
  by airspeed, rudder yaw, ground-effect pitch damping below lift-off speed, stall mush with reduced
  authority and a dropping nose, fuel burn with throttle, crash on bad ground contact, clean
  touchdown when slow and shallow over the runway.
- Missions: Threshold (take off through the departure gate), Gate run (five rings in order), Survey
  (ridge waypoint then land), with per-gate scoring, a 500 point touchdown bonus, a time bonus and
  briefings between sorties.
- Audio: WebAudio oscillators only — engine drone tracking rpm, stall horn, gate chime, touchdown
  thunk, crash noise; muted until the first keypress.

`?shot=start|play|target|end&seed=N` works: `shots.js` places the aircraft at a defined course point,
snaps the chase camera behind it, then flies the real `step()` and `updateMission()` loops forward at
60 Hz, and `main.js` renders one frame and sets `window.__shotReady = true`. The take-off roll, gate
flight and final touchdown are all reached by flying.

## Screenshots (all 1280x720 JPEG, under 256 KiB each)

- `screenshots/1-runway.jpg` (107,698 B) — the cover. Aircraft on the runway centreline at the start
  of the roll, threshold piano keys either side, dashed centreline running ahead to the orange
  GATE 1 ring, hills and trees beyond, full instrument panel and HUD reading ALT 0072 / KIAS 070 /
  HDG 000, THROTTLE 100%, FUEL 100%, mission 1/3 THRESHOLD.
- `screenshots/2-cruise.jpg` (102,530 B) — mid gate run: aircraft over the coastline with dark water
  on the left, patchwork fields, hills and trees on the right, GATE 2 and distant rings ahead, HUD
  ALT 0839 / KIAS 104 / HDG 009, gates 1/5.
- `screenshots/3-gate.jpg` (116,865 B) — closing on GATE 2 at 67 m with the orange ring filling the
  forward view and GATE 3 visible beyond, HUD ALT 1043 / KIAS 105.
- `screenshots/4-touchdown.jpg` (111,235 B) — wheels down on the runway, TOUCHDOWN banner with
  "+500 clean landing bonus", HUD ALT 0000 / KIAS 059, score 0500, mission 3/3 SURVEY complete.

Each was inspected after capture (zoomed with PIL and read back) and the underlying problems fixed:
the missing runway, an approach-light bokeh artefact, upside-down runway designators, a floating
aircraft sprite, a mis-set vertical speed needle, and an inconsistent clock/NEXT readout on the
touchdown frame.

## Verification

- Real key input driven through CDP: Enter starts, Enter begins the sortie, Shift raises throttle,
  W rotates; the aircraft accelerated 0 -> 70 kt and lifted off under the real flight model with no
  console errors.
- Frame cost measured in-page: 21 ms per full frame after optimisation (was 225 ms), so it holds
  60 fps.
- `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` exits 0, printing
  `wrote out/dossier.json (674649 bytes)`, and writes `out/game`, `out/screenshots` and
  `out/dossier.json` without refusing. The dossier reports `makefun/dossier/v1`, 4 embedded images,
  cover index 0, 13 source files (86,264 bytes), 0 vendored files, no assets.

## Commits

Six commits (the seventh and last, which touches only this file, carries the report). The last commit
that changes the game or its screenshots is the one to read the build from:

    f623a8a1fce9756d5be4b1c39de94b1ff310d6fa
    "Centre the chase camera on the airframe, anchor the sprite to its projection, correct runway designators"

The hand-off commit, `git rev-parse HEAD`, adds only RESULT.md on top of that tree. Its sha cannot be
written inside itself, so run `git log --oneline -1` to see it.

Everything in `BRIEF.md` is done. Nothing is known to be unfinished. Not attempted by instruction:
no `git push`, no make.fun submit.
