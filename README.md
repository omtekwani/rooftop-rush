# Rooftop Rush · Tokyo · Mumbai · Paris · San Francisco

A 3D **rooftop delivery runner** built with Three.js & Vite that runs smoothly in the browser on phones and PCs.
Sprint across **4 distinct cities and 20 districts**, dodge themed obstacles, jump up to grab zip lines, and deliver packages, piping-hot Vada Pav, flaky croissants, and flagship phones **before sunset**.

![Rooftop Rush cover](public/cover.jpg)

## Features

- **4 distinct cities (20 districts):**
  - **Tokyo (東京):** Neon bilingual skyline, Tokyo Tower horizon landmark, AC units, sign gantries, and lo-fi beats.
  - **Mumbai (मुंबई):** Golden-hour chawls, Bandra–Worli Sea Link, Mangalore tiled sheds, Sintex water tanks, wooden `thela` carts, laundry clotheslines, palm trees, auto-rickshaws, and tabla/bansuri lo-fi.
  - **Paris (France):** Haussmann cream limestone apartments, slate-blue zinc roofs, wrought-iron balustrades, Eiffel Tower, bistro café tables, chimney stacks, street lamps, striped awnings, and café accordion lo-fi.
  - **San Francisco (SF):** Painted Ladies pastel Victorian rowhouses, Golden Gate Bridge, crisscrossing cable-car wires, redwood water towers, smartphone delivery crates, mobile logo backpack badge, and coastal Rhodes lo-fi.
- **3 high-resolution couriers + outfits:** **Ren** (Neon Courier), **Champ** (#1 Crown Runner), and **Dash** (Hoodie Skater), each animated from aligned `4×3` WebP sprite atlases with delivery backpacks and 3D backward-fall crash physics.
- **Difficulty modes & Daily Challenge:** Easy (`4.5s` opening shield), Medium (1 stumble grace), and Hard (`1.6×` coins), plus a daily modifier challenge and streak tracking saved in `localStorage`.
- **Power-ups with live timers:** Magnet, Boost (`Chai Turbo` / `Croissant Boost` / `5G Turbo`), `2× Coins`, and a holographic hexagonal **`4.5s` Energy Shield** with shrinking progress bars.
- **Offline-first customer orders & reviews:** Works immediately with rich built-in city-specific orders/reviews. Optionally enable live **Google Gemini** orders/reviews via `GEMINI_API_KEY` on Vercel.

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Switch lane | ← → / A D | Swipe left / right |
| Jump / Grab zip line | ↑ / W / Space | Swipe up or tap |
| Slide | ↓ / S | Swipe down |
| Pause | Esc / P | Pause button |

## Tech stack

- [Three.js](https://threejs.org) (`InstancedMesh`, merged geometries, cel-shaded toon lighting, zero fullscreen bloom overhead)
- **10 custom low-poly Blender 5.3 `.glb` props** (Mumbai: Sintex tank, `thela` cart, palm tree, auto-rickshaw; Paris: café table, chimney stack, street lamp; San Francisco: tech crates, redwood water tower, trolley pole)
- [Vite](https://vite.dev) build pipeline
- Optional [Vercel Function](https://vercel.com/docs/functions) (`api/customer.js`) calling the Gemini API strictly server-side
- Web Audio API SFX + **4 per-city seamless lo-fi MP3 loops** (`tokyo-lofi.mp3`, `mumbai-lofi.mp3`, `paris-lofi.mp3`, `sf-lofi.mp3`)

## Run locally

```bash
npm install
npm run dev        # http://localhost:5173 (uses built-in offline customers)
npm run build      # production build in dist/
```

## Deploy to Vercel

1. Push this repo to GitHub.
2. On [vercel.com](https://vercel.com) → **Add New → Project** → import the repo (Vite is detected automatically; security headers live in `vercel.json`).
3. Optional: add `GEMINI_API_KEY` in **Settings → Environment Variables** to enable live AI orders/reviews. **Before enabling a live key**, add a Vercel Firewall rate-limit rule on `/api/customer` and set a spending cap in Google AI Studio.
4. Every `git push` to `main` redeploys automatically.

## Privacy

No accounts, logins, or analytics trackers are used. Game progress, streaks, and settings are stored locally in your browser (`localStorage`). Google Fonts are loaded from `fonts.googleapis.com` / `fonts.gstatic.com`. When `GEMINI_API_KEY` is configured on a deployment, only short game-run text (city, district, outcome, stars, time left) is sent to Gemini.

## Project structure

```
api/customer.js       Optional Vercel serverless function → Gemini (orders + reviews)
src/main.js           Game loop, world generation, physics, input, HUD & UI flow
src/courier.js        Sprite-atlas & 3D courier renderer, holo-shield & mobile badge
src/levels.js         4 worlds (20 districts), difficulties & Daily Challenge
src/worlds/           Dedicated Mumbai, Paris & San Francisco 3D builders (.glb props)
src/textures.js       Procedural facades, roofs, signs, badges & UI textures
src/ai.js             Client for /api/customer with built-in offline fallbacks
src/audio.js          Web Audio SFX + per-world lo-fi MP3 loop switcher
src/store.js          localStorage progress, unlocks & streak persistence
src/data/avatars.json 3 couriers and outfit definitions
public/avatars/       Aligned 4×3 WebP sprite atlases & portraits
public/worlds/        Blender 5.3 .glb prop packs per city
public/audio/         4 per-city seamless lo-fi MP3 loops
public/pickups/       Magnet & holographic energy shield WebP assets
vercel.json           Security headers (CSP in report-only mode)
index.html            Screens, HUD, world tabs & privacy note
```
