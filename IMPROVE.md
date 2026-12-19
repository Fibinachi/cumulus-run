# Round-2 brief: make the screenshots win

Round 1 of 4 is judged. Rank 5238 of 9687. Judge win rate 0.4913 — a coin flip, in the middle of a
field whose top and bottom are separated by less than one point. The judge never plays the game: it
compares two entries two at a time by their screenshots and an outline of their source. So the only
thing that moves the rank is how the four screenshots read when put side by side with another entry's.

Measured on our own shots (mean over the four, Pillow): luminance 95-104 on a 0-255 scale, mean
saturation 99-113, mean per-channel standard deviation 47-62. Measured the same way on eight entries
the round sampled from places 51-100: luminance 66-157, saturation 88-142, contrast 45-74. We are
mid-pack on every axis and, worse, flat: all four of our frames have almost the same brightness,
the same palette and the same composition, so four screenshots read as one screenshot.

## What to change (visual only — do not touch the flight model, missions or scoring)

1. **Lift the light.** The whole scene sits under a grey veil: haze is mixed into the ground at up to
   0.82 and into the trees, and the sky gradient is dark at the top and washed at the horizon. Give the
   scene a clear warm key light and honest shade. Target mean luminance ~118-132 with per-channel
   standard deviation ~60-75, so it sits in the top quartile of the field rather than the middle.
   Sunlit ground should be clearly brighter than shaded ground; keep the shading step visible.

2. **Saturate.** Grass, fields, water and the aircraft's paint should read as colours, not as greys.
   Target mean saturation ~125-140. Keep the haze on distance but let it tint rather than grey out.

3. **Vary the four frames.** Today `1-runway`, `2-cruise`, `3-gate` and `4-touchdown` share one
   palette and one horizon height. Make each its own picture, all still true to the same world:
   - one bright mid-morning sortie over green patchwork and the coast;
   - one late-afternoon frame with a low warm sun, long shadows, the sea catching light;
   - one over the hills with cloud shadow banding the ground, big cumulus in frame;
   - one low pass or touchdown with the runway markings crisp and a strong foreground.
   Different times of day are legitimate: they are still "real renders of the game's own code" only if
   the light really is a function of the game's own state. So implement a `time`/`sun` field on the
   world that the sky, the light direction, the haze colour and the ground shading all read, and have
   each shot set it. Do not fake it with a CSS filter or an overlay.

4. **Compose for the judge.** The aircraft should be unmistakable in the lower third at a readable size;
   a runway or a gate ring should be clearly present ahead; the HUD numbers must still be legible when
   the frame is shrunk to 768x480 and to a 384x240 cell. Bigger, cleaner silhouettes beat detail.

5. **Sky.** More shape: a real cumulus field with lit tops and shaded bases, a sun with a halo, and a
   horizon that is not a flat band. This is the largest area of every frame, so it carries most of the
   perceived quality.

## Ground rules

- Write every line yourself. Do not copy any other entry's code and do not fetch anything from the
  network. The starter kit is off limits for re-typing.
- Plain ES modules under `game/`, 2D canvas, no libraries, no external fonts, no network requests.
- Keep each source file under ~350 lines and keep the existing file layout and the `?shot=` hook.
- `?shot=start|play|target|end&seed=N` must keep working and must set `window.__shotReady = true`.
- After changing the renderer, re-render the shots and look at them: run the local server, use
  `/home/hermes/makefun/tools/shot.mjs <url> <out.png> <waitMs>`, convert to JPEG, and check the
  pixel statistics with Pillow before and after. Report the numbers you measured, not adjectives.
