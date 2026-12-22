# Rooftop Rush 屋上ラッシュ

An anime neon-Tokyo **rooftop delivery runner** that runs in the browser on phones and PCs.
Run across the rooftops, dodge obstacles, ride zip lines and deliver the package **before the sun goes down**.
Every delivery comes with a customer and a review written live by **Google Gemini**.

![Rooftop Rush cover](public/cover.jpg)

## Features

- **3D endless-runner controls, levels instead of endless**: 3 lanes, jump, slide. One hit ends the run.
- **5 districts** (Shibuya → Roppongi), each longer and faster, with a distance target and a sunset timer.
- **Real-time sunset**: the sky, lights and city windows go from golden hour to night as your timer runs out.
- **Obstacles**: AC units (jump), neon sign bars (slide), water tanks (change lane), rooftop gaps (jump), zip lines (be in the cable's lane).
- **Pickups**: coins for your rating, blue boost orbs to beat the sunset.
- **AI customers**: Gemini invents a funny customer + order before each run and writes a review afterwards (1–5 stars).
- **Works offline too**: if the AI is unavailable, built-in customers and reviews are used.
- Procedural world generation, bloom post-processing on desktop, touch swipes on mobile, progress saved in the browser.

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Switch lane | ← → / A D | Swipe left / right |
| Jump | ↑ / W / Space | Swipe up or tap |
| Slide | ↓ / S | Swipe down |
| Pause | Esc / P | Pause button |

## Tech stack

- [three.js](https://threejs.org) for 3D rendering (all models are built from code, no external 3D files)
- [Vite](https://vite.dev) for the dev server and production build
- A [Vercel Function](https://vercel.com/docs/functions) (`api/customer.js`) that calls the Gemini API, so the API key never reaches the browser
- Web Audio API for synthesized sound effects

## Run it locally

```bash
npm install
npm run dev        # http://localhost:5173 (AI falls back to offline customers)
npm run build      # production build in dist/
```

To test the AI locally, install the Vercel CLI, put your key in `.env.local` (see `.env.example`) and run `vercel dev`.

## Deploy

1. Push this repo to GitHub.
2. On [vercel.com](https://vercel.com) → **Add New → Project** → import the repo (Vercel detects Vite automatically).
3. In **Settings → Environment Variables** add `GEMINI_API_KEY` (from [Google AI Studio](https://aistudio.google.com/apikey)). Optional: `GEMINI_MODEL`.
4. Every `git push` to `main` now redeploys the live site automatically.

## Project structure

```
api/customer.js     Serverless function → Gemini (orders + reviews)
src/main.js         Game loop, world generation, physics, input, UI flow
src/courier.js      The courier character model + animation poses
src/textures.js     Procedural window, neon sign and banner textures
src/levels.js       District settings (distance, timer, speed, difficulty)
src/ai.js           Client for /api/customer with offline fallback
src/audio.js        Synth sound effects
src/style.css       UI and HUD styles
index.html          Screens (title, how to play, districts, order, pause, result)
```
