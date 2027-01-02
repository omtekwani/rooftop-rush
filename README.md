# Rooftop Rush · Tokyo · Mumbai · Paris · San Francisco

A 3D **rooftop delivery runner** built with Three.js & Vite that runs smoothly in the browser on phones and PCs.
Sprint across **4 distinct cities and 20 districts**, dodge themed obstacles, jump up to grab zip lines, and deliver packages, piping-hot Vada Pav, flaky croissants, and flagship phones **before sunset**.

![Rooftop Rush cover](public/cover.jpg)

## Features

- **4 distinct cities (20 districts):**
  - **Tokyo (東京):** Neon bilingual skyline, Tokyo Tower horizon landmark, AC units, sign gantries, and lo-fi beats.
  - **Mumbai (मुंबई):** Golden-hour chawls, Bandra–Worli Sea Link, Mangalore tiled roofs, black water tanks, wooden `thela` carts, palm trees and tabla/bansuri lo-fi. **Monsoon showers** make landings skid, and from Bandra on, washing blows from lane to lane.
  - **Paris:** Zinc roofs, limestone houses with slate attics, café awnings, chimney pots and the Eiffel Tower. **Climb a mansard and slide down the other side**; pigeons on top sit in the lane where a chimney is waiting behind it.
  - **San Francisco (SF):** Painted Ladies pastel Victorian rowhouses, Golden Gate Bridge, crisscrossing cable-car wires, redwood water towers, smartphone delivery crates, mobile logo backpack badge, and coastal Rhodes lo-fi.
- **3 high-resolution couriers + outfits:** **Ren** (Neon Courier), **Champ** (#1 Crown Runner), and **Dash** (Hoodie Skater). Ren is a 3D character with 12 moves on Medium and High graphics; Champ, Dash and Low graphics use aligned `4×3` WebP sprite atlases with delivery backpacks and 3D backward-fall crash physics.
- **Difficulty modes & Daily Challenge:** Easy (`4.5s` opening shield), Medium (1 stumble grace), and Hard (`1.6×` coins), plus a daily modifier challenge and streak tracking saved in `localStorage`.
- **Power-ups with live timers:** Magnet, Boost (`Chai Turbo` / `Croissant Boost` / `5G Turbo`), `2× Coins`, and a holographic hexagonal **`4.5s` Energy Shield** with shrinking progress bars.
- **City-themed customer orders & reviews:** 100% client-side built-in orders and post-run reviews tailored to Tokyo, Mumbai, Paris, and San Francisco — instant load with zero backend or API keys required.

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Switch lane | ← → / A D | Swipe left / right |
| Jump / Grab zip line | ↑ / W / Space | Swipe up or tap |
| Slide | ↓ / S | Swipe down |
| Pause | Esc / P | Pause button |

## Tech stack

- [Three.js](https://threejs.org) (`InstancedMesh`, merged geometries, physically based materials, sun shadows, optional neon glow)
- **Tokyo Blender kit:** 16 rooftop pieces, 6 buildings made from 8 wall pieces, worn textures and baked contact shading. To rebuild: `pip install bpy numpy pillow`, then `python art/tokyo/textures.py` and `python art/tokyo/build.py`
- **Mumbai Blender kit:** chawl and brick buildings, rooftop rooms, tarpaulin sheds, cloth that moves in the wind, and roofs that collect puddles. To rebuild: `python art/mumbai/textures.py` and `python art/mumbai/build.py`
- **Paris Blender kit:** limestone houses, attics, a painter's studio, café pieces, chimneys and pigeons. To rebuild: `python art/paris/textures.py` and `python art/paris/build.py`
- **Ren in 3D:** model, folds and moves are all built by `python art/ren/build.py` (moves are in `art/ren/moves.py`)
- **3 custom low-poly Blender 5.3 `.glb` props** for San Francisco: tech crates, redwood water tower, trolley pole
- [Vite](https://vite.dev) build pipeline
- Web Audio API SFX + **4 per-city seamless lo-fi MP3 loops** (`tokyo-lofi.mp3`, `mumbai-lofi.mp3`, `paris-lofi.mp3`, `sf-lofi.mp3`)

## Run locally

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # production build in dist/
npm test           # game rule tests
```

## Deploy to Vercel

1. Push this repo to GitHub.
2. On [vercel.com](https://vercel.com) → **Add New → Project** → import the repo (Vite is detected automatically; security headers live in `vercel.json`). Every `git push` to `main` redeploys automatically.

## Privacy

No accounts, backend, logins, or analytics trackers are used. Game progress, streaks, and settings are stored locally in your browser (`localStorage`). Google Fonts are loaded from `fonts.googleapis.com` / `fonts.gstatic.com`.

## Creator

Built by **Om Tekwani** — follow for more free web games and builds:

- [X (@omTekwani75)](https://x.com/omTekwani75)
- [LinkedIn (Om Tekwani)](https://www.linkedin.com/in/om-tekwani/)
- [GitHub (omtekwani)](https://github.com/omtekwani)

## Project structure

```
src/main.js           Game loop, world generation, physics, input, HUD & UI flow
src/courier.js        Sprite-atlas & 3D courier renderer, holo-shield & mobile badge
src/levels.js         4 worlds (20 districts), difficulties & Daily Challenge
src/ren.js            3D Ren: outfits, moves and ribbons
src/worlds/           Dedicated Tokyo, Mumbai, Paris & San Francisco 3D builders (.glb props)
art/tokyo/            Blender source and build scripts for the Tokyo kit
art/mumbai/           Blender source and build scripts for the Mumbai kit
art/paris/            Blender source and build scripts for the Paris kit
art/paint.py, kit.py  Tools shared by the city kits
art/ren/              Blender source and build scripts for Ren
src/rules.js          Course generation, hits & scoring rules (tested, no graphics)
src/batcher.js        Draws repeated scenery in shared batches
src/lighting.js       Sunset sky, sun shadows & sky reflections
src/surfaces.js       Realistic scenery materials
src/glow.js           Neon glow (High graphics only)
src/quality.js        Low / Medium / High graphics, with automatic step-down
src/textures.js       Procedural facades, roofs, signs, badges & UI textures
src/customers.js      Client-side city-themed customer orders & post-run reviews
src/audio.js          Web Audio SFX + per-world lo-fi MP3 loop switcher
src/store.js          localStorage progress, unlocks & streak persistence
src/data/avatars.json 3 couriers and outfit definitions
public/avatars/       Aligned 4×3 WebP sprite atlases & portraits
public/worlds/        Blender 5.3 .glb prop packs per city
public/audio/         4 per-city seamless lo-fi MP3 loops
public/pickups/       Magnet & holographic energy shield WebP assets
vercel.json           Security headers (CSP in report-only mode)
index.html            Screens, HUD, world tabs, privacy note & creator follow links
```
