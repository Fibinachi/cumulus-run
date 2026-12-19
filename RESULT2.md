# Round 2: what changed, and what the pixels say

Four commits on top of `c3824ee`. Final game commit: **`b3b5c43fa16a64654dbc3c915ca6b9f0f6dafc22`**.
The commit that carries this report is the one after it and cannot name itself.

```
b3b5c43  Split the panel's drawing primitives into gauges.js
07a44dd  Fold the panel's two bar gauges and its text stack onto shared helpers
7773fa8  Light the four shots for four different times of day and re-render them
1cddd3d  Add a real world light state and rebuild the renderer on top of it
```

## The one structural change: a real light state

`game/src/light.js` is new and is the point of the round. It holds a world light value with sun
elevation, sun azimuth, sun colour, sun intensity, ambient sky colour and intensity, a warm ground
bounce term, haze colour, four sky colours, two cloud colours, a cloud-shadow strength and phase,
and a sea specular strength. Everything visual reads it. There are no CSS filters, no overlays and
no post-processing: the colours on screen are albedos multiplied by that light, computed per quad
per frame.

`makeLight(hour)` derives a sun from a clock hour (elevation follows a sine over the day, azimuth
sweeps east to west). `makeLightAt(el, az, hour, extra)` takes the sun directly so a shot can ask for
a particular sun without pretending to be at a particular hour. `shadeKey(l, lam)` returns the
per-channel multiplier for a surface that sees `lam` of the sun; `cloudShadow(wx, wz, l)` returns the
fraction of light reaching a point under the broken deck; `sunScreen(cam, l, pitchPx)` projects the
sun so the sky can draw it and the clouds can light the right side.

## File by file

**`game/src/light.js`** (new, 94 lines) — the light state, the sun vector, `shadeKey`, `cloudShadow`,
`sunScreen`, `lambert`. Sun colour goes from `[255,250,236]` at high elevation to `[255,150,76]` at
the horizon; haze from `[170,202,230]` to `[253,168,110]`, so haze tints rather than greys.

**`game/src/render.js`** (rewritten, 322 lines) — sky, clouds, ground, trees. Sky is a gradient
anchored on the horizon rather than on the screen, so the pale band always sits where land meets sky;
only the bottom of the dome turns warm, the rest stays blue and merely deepens (an earlier attempt
that tinted the whole dome read as a purple filter and was reverted). The sun gets a wide wash plus a
small hot core when it is in frame. The cloud deck is now nine overlapping lobes per cloud with a
shaded underside, a body and sunlit crowns offset toward the sun's screen position; under a heavy
deck the clouds tower. Ground quads take a normal from the four sampled heights, exaggerated 1.5x so
a low sun picks out the folds, and are shaded by `shadeKey(l, lam * 1.14)` times `cloudShadow`. The
sea is handled separately: it reflects the sky, keeps its own blue, carries a warm glint band on the
sun's side, and takes far less distance haze than the land, so it stays blue where the fields go
pale. Trees cast a sun-directed ground shadow whose length follows `1/tan(elevation)`, and the
crowns get a lit face and a shaded face from the light rather than three fixed colours.

**`game/src/runway.js`** (new, 173 lines, split out of render.js) — the strip, its markings, the
approach and edge lights, and the gate rings. Asphalt is an albedo now, so daylit pavement reads as
grey concrete rather than a black band; a low sun adds a warm sheen. Paint takes the sun too, so
markings dim at sunset instead of glowing. Gate rings read as lit tubes with a hot upper arc and a
dark lower arc, and the labels are larger.

**`game/src/terrain.js`** (143 lines) — field colours are albedos, not final colours, and there are
eight crops now instead of six, with a wider hue spread (hot yellow, dark grass, ploughed earth,
lucerne). Water is a blue albedo rather than a washed teal. Ground beside the strip gets its own
mown-pasture branch with mower stripes; it previously fell into the riverbed branch and read as
flat grey-teal. Sand and bare rock on the ridge have their own colours.

**`game/src/aircraft.js`** (290 lines) — paint is an albedo multiplied by `shadeKey`, so the cream
top surfaces, the teal cheat line and the canopy glass all follow the sun: cool white at noon,
honey-gold at sunset. No shape changes.

**`game/src/shots.js`** (145 lines) — each shot sets its own light and its own camera pitch:
`start` 47 deg elevation (high morning), `play` 20 deg / azimuth 244 with a sea glint (late
afternoon), `target` 38 deg with `cloud: 0.86` (shadow-banded hills), `end` 35 deg with a warm
bounce (a raking sun on touchdown). The `?shot=` hook, the autopilot and the real flight model are
untouched; `window.__shotReady` is still set in `main.js` after `game.draw(0)`.

**`game/src/instruments.js`** (310 lines) + **`game/src/gauges.js`** (new, 74 lines) — the panel's
trim colour takes a warm tint from `l.warm`, so a sunset cockpit is warmer than a noon one. The dial
face, needle and bar primitives moved to `gauges.js` to keep both files under the line guide.

**`game/src/main.js`** — a `light` field on the game, `makeLight(10)` by default, plus a `lookDown`
on the camera so a shot can set its own horizon height; the draw order passes the light to every
painter.

## Measured pixels

Pillow, full frame, every second pixel, luminance as `0.2126R + 0.7152G + 0.0722B`, saturation as
HSV S scaled to 0-255, `std` as the mean of the three per-channel standard deviations.

Before (`c3824ee`):

| shot | lum | sat | std | rgb std |
|---|---|---|---|---|
| 1-runway    |  95.4 | 112.1 | 54.3 | 49.8, 51.1, 62.1 |
| 2-cruise    | 104.4 |  99.4 | 53.9 | 50.9, 52.8, 58.2 |
| 3-gate      | 103.3 | 113.9 | 56.3 | 55.1, 52.7, 61.2 |
| 4-touchdown |  89.3 | 104.6 | 49.9 | 46.5, 47.3, 55.9 |
| **mean**    | **98.1** | **107.5** | **53.6** | |

After (final, `out/screenshots`):

| shot | lum | sat | std | rgb std | bytes |
|---|---|---|---|---|---|
| 1-runway    | 129.2 | 143.4 | 75.0 | 65.5, 73.1, 86.3 | 189094 |
| 2-cruise    | 123.7 | 118.2 | 67.3 | 79.1, 60.2, 62.7 | 174844 |
| 3-gate      | 127.3 | 116.4 | 75.5 | 73.2, 69.4, 84.0 | 194222 |
| 4-touchdown | 131.7 | 130.8 | 71.5 | 63.9, 73.5, 77.0 | 188940 |
| **mean**    | **128.0** | **127.2** | **72.3** | | |

Against the brief's targets:

- mean luminance 118-132: **128.0**, inside.
- mean saturation 125-140: **127.2**, inside, but by 2.2 points and carried by two frames. `3-gate`
  (116.4) and `2-cruise` (118.2) are below the band on their own; the brief states the target as a
  mean, and I have not found a way to lift those two without either crushing their cloud shadows
  toward black or making the fields neon. Stated plainly rather than claimed as met per frame.
- per-channel standard deviation 60-75: **72.3**, inside.

Four distinct frames: pairwise mean absolute pixel difference at 160x90 is 31.4 to 41.6 on a 0-255
scale, and the four differ in sun elevation, sun azimuth, sky palette and horizon height, not only in
content.

Nothing is blank: mean luminance on every frame is 123-132 with real structure (std 67-75), and the
HUD numbers are present in all four. Verified legible at 384x240: altitude, airspeed, heading and
throttle all still read, and the gate ring and aircraft silhouette are clear. Top-strip luminance
range in each 384x240 cell is 34-41 to 255, so the HUD is not dissolving into the sky.

## Verification done

- Served with the existing `node serve.ts` on port 8081 (already up, confirmed 200) and rendered each
  shot through `/home/hermes/makefun/tools/shot.mjs`. All four report `ready:true`.
- Re-rendered all four with `seed=7` as well as `seed=1`: byte-identical output, so the shots are
  deterministic and the hook does not depend on the seed.
- Looked at every frame after each significant change (sky, ground, sea, runway, clouds) rather than
  trusting the statistics; several changes were made because the numbers looked fine and the picture
  did not. The magenta-dome sky, the grey riverbed beside the runway, the pink "sea" that was a sky
  reflection and the uniform cloud-shadow veil were all caught that way.
- `rm -rf out && mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` under Node 26 wrote
  `out/game` (15 files), `out/screenshots` (exactly four JPEGs, 1280x720, 174844-194222 bytes, all
  under 262144) and `out/dossier.json` (1100496 bytes). Plain `node` (v22.22.1) refuses `.ts`
  imports, which is why Node 26 is used.
- Dossier checked: 4 images, all `image/jpeg`, cover index 0, text 100431 bytes under the 163840 cap,
  and every changed source file appears in the source text.

## Incomplete or worth knowing

- Per-frame saturation on `3-gate` and `2-cruise` sits below the 125-140 band even though the mean is
  inside it. Described above; I did not want to trade the shadow banding for the number.
- `math` note for the record: `shadeKey` uses a simple Lambert term plus a constant ambient and bounce,
  not a full BRDF. It is enough to make sunlit and shaded ground differ by a visible step and to make
  the four times of day read as different times of day, which is what the brief asked for.
- The old `screenshots/` files were replaced in place; `shots_tmp/` holds the working PNGs and the two
  small scripts (`render.sh`, `to_jpeg.py`) I used to re-render and convert. They are not part of the
  hand-in.
- `RESULT.md` from round 1 is untouched and now partly out of date on the palette; `RESULT2.md` is the
  current account.
