# Rooftop Rush: realistic upgrade plan (Three.js + Blender, in the browser)

Status: **approved.** Steps 1.1, 1.2 and 1.3 are done on this branch. The 1.2 build ran smoothly on
the owner's phone; the 1.3 lighting passed the same check. Step 1.4 (Tokyo kit) passed too and is live. Step 1.5 (Ren in 3D) is live too. Phase 2 has started with Mumbai (see 2.1).

## Goal

Make Rooftop Rush look far more realistic, run better and offer more to do, while staying a
link people click and play on a phone or PC.

- **Phase 1:** a faster game and **one city (Tokyo)** with the new look.
- **Phase 2:** the other three cities, then the new features.

**Not in this plan:** a Godot rebuild, app stores, multiplayer, accounts or a backend, new cities.

**It has failed if** loading gets slow on a phone, the running feels worse, or players can't spot
obstacles in time.

## Approaches considered

| Option | Result |
| --- | --- |
| **Stay on Three.js, add new Blender art** | **Chosen.** Keeps the instant link and all the working gameplay |
| Rebuild in Godot for PC and Android | Best possible lighting, but players must install it and the game code is rewritten |
| Rebuild in Godot for the browser | Rewrite plus a bigger download, without Godot's best lighting |

**What this choice means:** expect realistic materials, shadows, sky and glow. Don't expect
console-style bounced light. Most of the realism will come from the Blender art.

## Where the game is today

### Speed
Draw calls are separate jobs for the graphics card. These cover a whole District 5 course on
Medium, checked every 10 m.

| City | Original: typical / peak | After steps 1.1 and 1.2: typical / peak |
| --- | ---: | ---: |
| Tokyo | 167 / 230 | 78 / 107 |
| Mumbai | 468 / 609 | 70 / 105 |
| Paris | 451 / 713 | 59 / 92 |
| San Francisco | 259 / 343 | 58 / 87 |

The original figures come from a different random course, so treat those as close estimates.
Frame rates have **not** been measured: the test machine has no graphics card.

### Look

| What you see now | Cause | Fix |
| --- | --- | --- |
| Objects look like they float | No shadows, only a dark circle under the runner | Real sun shadows and baked contact shading |
| Flat, cartoon surfaces | Cartoon shading; none of the 10 props has a texture | Realistic materials with colour, roughness and bump detail |
| City blocks look like boxes | Boxes with a repeated picture | Modular building pieces made in Blender |
| Runner looks like a sticker | A flat card with 12 frames | A 3D character with a skeleton |
| Outfits only tint the picture | One image per character | Separate jacket, bag and shoe materials |
| Plain sky | A colour gradient and a flat sun disc | Better sky, sky-coloured reflections, haze |

### Gameplay
All four cities use the same distances, times and obstacle spacing. They look different but play
almost the same. Phase 2 fixes this.

## Targets

Starting targets, to be adjusted after the first real-device test.

| | PC | Mid-range phone |
| --- | ---: | ---: |
| Frame rate | 60 fps | 60 fps, with a 30 fps battery option |
| Draw calls at peak | under 400 | under 200 |
| Visible triangles | under 500,000 | under 150,000 |
| Download before the first run | under 6 MB | under 5 MB |
| Shadows | Whole visible roof | Runner and nearby obstacles |

Shadows draw some objects a second time, so the draw call savings have to come first.

---

## Phase 1: faster game, realistic Tokyo

### 1.1 Join the prop pieces (done)
Each Blender prop was 6 to 25 draw calls and is now 1. Compared one by one against the originals,
at most 57 edge pixels changed in a 350,000-pixel picture. Code: `src/worlds/props.js`.

### 1.2 Finish the speed work (done)
- All roofs, railings, bulbs, posts, signs and obstacles draw in shared batches (`src/batcher.js`).
- Batch slots and power-up models are reused during a run.
- Only the chosen city's props, materials and signs are loaded.
- Graphics setting: Auto, Low, Medium or High (`src/quality.js`). Auto steps down if a run drops below 50 fps.
- `npm test` covers jumps, hits, near misses, stars and course generation (`src/rules.js`).

**Check:** 60 fps on your own phone in all four cities, before any heavier art goes in.

### 1.3 Lighting (done, device check pending)
- Realistic materials replace the cartoon ones in all four cities, with bump detail and reflections
  of the game's own sky (`src/surfaces.js`).
- One sunset drives the sun, shadows, sky, clouds, haze, windows and neon (`src/lighting.js`).
- Damp patches on Tokyo and San Francisco roofs; neon light spills onto Tokyo's concrete.
- High only: neon glow (`src/glow.js`). Contact shading was left out to protect the frame budget.

| Quality | Shadows | Neon glow | Peak draw calls: Tokyo / Mumbai / Paris / SF |
| --- | --- | --- | --- |
| Low | Off | Off | 103 / 109 / 87 / 92 |
| Medium (phones start here) | 1024 px | Off | 165 / 140 / 119 / 112 |
| High (PCs start here) | 2048 px | On | as Medium, plus 6 for the glow |

Checked every 25 m over a District 5 course. At most 63,000 triangles, counting the shadow pass.

### 1.4 Tokyo Blender kit
- **Roofs:** concrete, parapets, railings, pipes, vents, stairwell, water tank, AC unit, antennas, neon signs.
- **Buildings:** 6 to 8 wall pieces that combine into many different buildings, with simple versions for the distance.
- **Ageing:** stains, rust, puddles and chipped paint, so repeated pieces don't look copied.
- Pieces share texture sheets, so each prop stays at 1 or 2 draw calls.
- Contact shading is baked in Blender, so it costs almost nothing in the browser.
- Textures are WebP. The whole kit is about 1.8 MB, so meshopt and KTX2 were left out: they need an
  extra decoder that the site's security rules would have to allow. Add them if phones run short of memory.
- Built by `art/tokyo/textures.py` and `art/tokyo/build.py`; open `art/tokyo/tokyo_kit.blend` to look around.

### 1.5 Ren in 3D
- About 8,000 to 12,000 triangles, with run, jump, slide, zip, lane change, stumble, crash and win animations.
- Keep the cyan headband, orange jacket and yellow bag.
- Stylised-realistic, not a photo-real human. The current picture stays as the Low quality fallback.

Built: 12,210 triangles, one draw call, 12 moves, 1.2 MB. Ren's three outfits share the model. The picture is
used on Low and whenever the model is missing. Champ and Dash are still pictures. With Ren, Tokyo on Medium peaks at
155 draw calls and 135,608 triangles; its distant buildings lost some hidden detail to make room.

### Phase 1 is done when
- [ ] Tokyo's 5 districts meet the targets on your own phone and PC.
- [ ] You approve the look next to the current game.
- [ ] Obstacles are easy to read at full speed, at dusk.

**Don't start the other cities until Tokyo is approved.** One city is cheap to change; four are not.

---

## Phase 2: three more cities and new features

### 2.1 Cities that play differently

| City | Look | New gameplay |
| --- | --- | --- |
| Tokyo | Wet concrete, neon | Moving billboard lifts, the longest zip lines |
| Mumbai | Warm dust, tarpaulin, brick | Monsoon rain with slippery landings; swinging clotheslines |
| Paris | Zinc, limestone, warm windows | Sloped roofs to slide down; pigeons as a warning |
| San Francisco | Painted wood, rolling fog | Roofs at different heights; fog that hides what's ahead |

Champ and Dash become 3D on Ren's skeleton, and outfits change the actual clothes.

**Mumbai: played on a phone and live.**

- New Blender kit in `art/mumbai/`. Tokyo and Mumbai share one loader (`src/worlds/kit.js`).
- Each district has one or two showers. While it rains, landing skids for 0.6 s: changing lanes
  is slower, but always quick enough to reach a free lane before the next row.
- From Bandra on, 50–80% of clotheslines that hang on their own blow between two lanes.
  Sliding always gets under them.
- A test bot ran 360 full levels with collisions on. It delivered 173 of 180 in storms and 172 of
  180 without them.
- Medium: 120 draw calls (168 at most) and 140,856 triangles. Low: 94 (137 at most) and 58,762.
  The menu loads 3.6 MB.

**Paris: built, waiting for a play test on a phone.**

- New Blender kit in `art/paris/`, on the same loader.
- 50–80% of the roofs long enough for it carry a mansard: run up 3.4 m, cross the top, then slide
  16 m down the zinc 25% faster while coins lead to a free lane.
- The row behind it always has a chimney. Pigeons on top sit in that chimney's lane and fly up as
  you get close.
- The test bot delivered 178 of 180 full levels both with and without the mansards.
- Medium: 115 draw calls (154 at most) and 148,366 triangles. Low: 94 (132 at most) and 57,016.
  The menu loads 3.3 MB.

### 2.2 New features, in priority order
1. **Endless mode:** no finish line, rising speed, a new city every 1,000 m.
2. **Same daily course for everyone:** today the daily picks a district and bonus, but obstacles are random each time.
3. **Ghost runner:** race your own best run.
4. **Moving hazards:** delivery drones, cranes, opening roof doors.
5. **Fragile deliveries:** package condition affects your tip and stars.
6. **Wall-run and roll**, introduced from District 3.
7. **Missions and courier levels.**
8. **Photo mode** with a shareable picture.

If this needs trimming, cut from the bottom.

### 2.3 Release
- Install to the home screen and play offline.
- Controller support, reduced motion and high-contrast obstacles.
- Allow the texture decoder in the security headers (`vercel.json`) and retest.
- Existing coins, stars and unlocks carry on working.

### Phase 2 is done when
- [ ] All 20 districts meet the Phase 1 look and speed targets.
- [ ] You can tell the cities apart by how they play.
- [ ] Features 1 to 4 are in and tested.

## Main risks

| Risk | How the plan handles it |
| --- | --- |
| Bigger art makes loading slow | A download limit, compression, and one city loaded at a time |
| Shadows slow down phones | Speed work first; quality presets; test on your phone at every step |
| 3D characters are the hardest art | Do Ren first and alone; the others reuse the skeleton |
| Realistic scenes hide obstacles | Brighter edges and clear shapes, tested at dusk |
