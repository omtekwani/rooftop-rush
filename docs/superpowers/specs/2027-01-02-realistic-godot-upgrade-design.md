# Rooftop Rush: realistic upgrade plan (Godot + Blender)

Status: **draft, waiting for approval.** Nothing in the game has been changed.

## Goal

Make Rooftop Rush look far more realistic, run better, and give players more to do,
using Godot for the game and Blender for the art.

- **Phase 1:** rebuild the game in Godot and make **one city (Tokyo)** look realistic and run smoothly.
- **Phase 2:** bring Mumbai, Paris and San Francisco to the same level, then add the new features.

The current browser game stays live and untouched in this repo the whole time.

**Not in this plan:** multiplayer, accounts or a backend, real-money purchases, new cities.

**It has failed if** it looks better in screenshots but the running feels worse, or players
can't spot obstacles in time because the scene is too busy.

## Where the game is today

Measured on 2 January 2027 from a production build at 1280×720.

| City | Draw calls on the menu (typical) | Highest seen in a District 5 run | Triangles (highest) |
| --- | ---: | ---: | ---: |
| Tokyo | 95 | 187 | 16k |
| Mumbai | 268 | 460 | 21k |
| Paris | 295 | 529 | 27k |
| San Francisco | 172 | 342 | 21k |

The District 5 runs were short samples (38 to 71 m), so true peaks may be higher. The test
machine has no graphics card, so there are no real frame rates here. Those need your phone and PC.

### Why it is heavier than it should be

The game draws very little detail but gives the graphics card too many separate jobs.

- Each Blender prop is exported in pieces. The Paris chimney is 660 triangles in **23 pieces**,
  the café table 700 in **25**, the Sintex tank 820 in **19**. Every copy on screen costs that many draw calls.
- Every railing post, light bulb and kerb in `src/worlds/*.js` is also its own object.
- Roofs, obstacles and pickups are created and thrown away during a run instead of being reused.

### Why it doesn't look realistic

| What you see now | Cause | Fix |
| --- | --- | --- |
| Objects look like they float | No shadows; the runner has a dark circle under them | Real sun shadows plus soft contact shading |
| Flat, cartoon surfaces | Cartoon shading, and none of the 10 props has any texture | Realistic materials: colour, roughness and bump detail |
| City blocks look like boxes | Every building is a box with a repeated picture | Modular building pieces made in Blender |
| Runner looks like a sticker | A flat card with 12 drawn frames | A real 3D character with a skeleton and animations |
| Outfits only tint the picture | One image per character | Separate jacket, bag and shoe materials |
| Plain sky and glow | A colour gradient and a flat sun disc | Photographic sky lighting, haze and light bloom |

### A gameplay gap

All four cities use the **same** distances, times and obstacle spacing for Districts 1 to 5.
They look different but play almost the same. Phase 2 fixes this.

## Approaches considered

| Option | Good | Bad |
| --- | --- | --- |
| **A. Godot for PC and Android (this plan)** | Best graphics on PC; a store-ready app; proper editor | The gameplay code must be rewritten; players install it |
| B. Godot in the browser only | Keeps the "click and play" link | Browser builds can't use Godot's best lighting, and the download is much bigger than today's 199 kB of code |
| C. Stay on Three.js, new Blender art | Least work; stays a fast link | No visual editor; no easy route to the best PC lighting |

**Recommendation: A.** In a browser, Godot only offers its basic "Compatibility" renderer. That
leaves out volumetric fog, realtime bounced light and screen-space reflections. So moving to
Godot only pays off for realism if the game also leaves the browser. If the link matters more
than the top-end look, choose C. The Blender work in this plan is usable in either.

## How it will be built

- **Godot 4.8** (current stable), GDScript, in a new `godot/` folder in this repo.
- **PC** uses the Forward+ renderer, **Android** the Mobile renderer. Same scenes, different quality presets.
- **Blender** sources live in `art/` and export as `.glb`, one unit to one metre.
- Anime-style couriers become realistic in materials and proportion, but keep what makes them
  recognisable: Ren's headband, Champ's crown, Dash's hoodie, and the yellow bag.

```
godot/
  core/      run rules: speed, jump, slide, hits, scoring (no graphics, so it can be tested)
  track/     builds roofs, gaps, zip lines and obstacles; reuses them from a pool
  cities/    one data file and one set of pieces per city
  couriers/  rigged characters and outfits
  ui/        menus, HUD, shop, results
art/         Blender files, textures and the export script
```

### Performance targets

Starting targets, to be adjusted after the first test on real devices.

| | PC (High) | Mid-range Android |
| --- | ---: | ---: |
| Frame rate | 60 fps at 1080p | 60 fps, with a 30 fps battery option |
| Draw calls | under 600 | under 200 |
| Visible triangles | under 1.5 million | under 200,000 |
| Shadows | Full scene, soft | Runner and nearby obstacles only |
| Texture size | 2K | 1K |

---

## Phase 1: Godot core and a realistic Tokyo

### 1.1 Move the gameplay
- Port the rules exactly: 3 lanes at 2.5 m, jump 11.5, gravity 34, slide 0.75 s, jump forgiveness, zip lines, near misses, combos and power-ups.
- Bring over all 20 districts, 3 difficulties, customer orders, audio and shop.
- Write automatic tests for jump distance, hits, scoring and "every generated course can be finished".

**Check before moving on:** grey boxes only, and it must feel the same as the browser game side by side.

### 1.2 Blender art kit for Tokyo
- **Roof kit:** concrete slabs, parapets, railings, pipes, vents, stairwell, water tank, AC unit, antennas, neon signs.
- **Building kit:** 6 to 8 wall modules that snap together into many different buildings.
- **Ageing:** stains, rust, puddles and chipped paint, so repeated pieces don't look copied.
- **Shared texture sheets:** each prop uses 1 or 2 materials, so a prop costs 1 or 2 draw calls instead of about 20.
- **Baked contact shading** in the textures. Roofs are placed randomly, so Godot can't bake light for a whole level in advance.
- **Ren as a 3D character:** about 15,000 triangles with run, jump, slide, zip, lane change, stumble, crash and win animations, and a bag that moves.

### 1.3 Lighting and effects
- One moving sunset drives the sun, sky, haze, windows and neon together, as the timer runs down.
- **Both platforms:** sun shadows, sky lighting, bloom, filmic colour, distance haze.
- **PC High only:** contact shading (SSAO), volumetric haze, wet-roof reflections (SSR), optional bounced light (SDFGI).
- Small touches: dust on landing, sparks on the zip line, steam from vents, slight camera lean and speed blur at the edges.

### 1.4 Optimise
- Draw repeated pieces in batches (MultiMesh), and switch to simpler models at a distance.
- Create roofs, obstacles and pickups once and reuse them, so there is no mid-run stutter.
- Prepare all materials behind the loading screen to avoid first-time hitches.
- Low, Medium and High presets, chosen automatically and changeable in settings.

### Phase 1 is done when
- [ ] Tokyo's 5 districts can be played start to finish on PC and Android.
- [ ] It meets the targets on your own phone and PC.
- [ ] You approve the look next to the current game.
- [ ] An obstacle is still easy to read at a glance, at full speed, at dusk.

**Don't start the other cities until this is approved.** One city is cheap to change; four are not.

---

## Phase 2: three more cities and new features

### 2.1 The other cities
Reuse the Phase 1 pipeline, lighting and character rig. Each city gets its own pieces **and its own way to play**:

| City | Look | New gameplay |
| --- | --- | --- |
| Tokyo | Wet concrete, neon reflections | Moving billboard lifts, the longest zip lines |
| Mumbai | Warm dust, tarpaulin, brick, laundry | Monsoon rain with slippery landings; swinging clotheslines |
| Paris | Zinc roofs, limestone, warm windows | Sloped roofs to slide down; pigeons that burst up as a warning |
| San Francisco | Painted wood, rolling fog | Roofs at different heights; fog that hides what's ahead |

Champ and Dash also become full 3D characters, and outfits change the actual clothes.

### 2.2 New features, in priority order

1. **Endless mode:** no finish line, rising speed, a new city every 1,000 m. Gives players a reason to return.
2. **Same daily course for everyone:** today "daily" picks a district and bonus, but the obstacles are random each time. Use a fixed seed so scores can be compared.
3. **Ghost runner:** race your own best run.
4. **Moving hazards:** delivery drones, swinging cranes, opening roof doors.
5. **Fragile deliveries:** soup spills, phones crack. Package condition affects your tip and stars.
6. **Wall-run and roll:** two new moves, introduced from District 3.
7. **Missions and courier levels:** three small goals at a time, unlocking outfits and trails.
8. **Photo mode:** freeze, move the camera, save a picture. Good for sharing the new look.

If this needs trimming, cut from the bottom of the list.

### 2.3 Release
- Controller support, vibration, remappable keys, reduced-motion and high-contrast obstacle options.
- Android package and a PC build, with store screenshots and a trailer captured from the game.
- Browser saves won't carry over by themselves. Offer a "copy my progress" code in the browser game.

### Phase 2 is done when
- [ ] All 20 districts meet the same look and speed targets as Tokyo.
- [ ] With the scenery hidden, you can still tell which city you're in from how it plays.
- [ ] Features 1 to 4 are in and tested.
- [ ] Signed Android and PC builds install and run on a clean device.

---

## Main risks

| Risk | How the plan handles it |
| --- | --- |
| The new version feels worse to play | Match the feel with grey boxes before making any art |
| 3D characters are the hardest art | Do Ren first and alone; the other two reuse the same skeleton |
| Realistic scenes hide obstacles | Obstacles keep a brighter edge and clear shape; tested at dusk |
| Phones overheat or slow down | Test on a real phone from step 1.1, not at the end |
| Android store size | Compressed textures; download cities separately if needed |

## Optional quick win for the live game

Joining each of the 10 existing Blender props into 1 or 2 pieces would cut most of the prop draw
calls in Mumbai, Paris and San Francisco without changing how they look. It is small, separate
from the Godot work, and helps current players straight away.

## Decisions for you

1. **Where should people play it?** This plan assumes a PC and Android app, with the browser game kept as it is.
2. **How realistic should the couriers be?** This plan assumes stylised-realistic, not photo-real humans.
