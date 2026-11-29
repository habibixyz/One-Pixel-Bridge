# One-Pixel Bridge

A lightweight, 60 FPS one-button arcade game built with plain HTML5 Canvas, CSS, and Vanilla JavaScript. Hold to grow a bridge, release to drop it, and land dead-center for **One-Pixel Perfect** combos.

Created by **[@ritmir11](https://x.com/ritmir11)**.

---

## Features

- **1-Button Controls:** Hold **Mouse / Touch / `Space` / `↑`** to grow the bridge; release to drop.
- **One-Pixel Perfect Combos:** Land on the center marker for bonus points, hit-stop, particle bursts, and rising pentatonic Web Audio chimes.
- **Chaos Modifiers:** Every 5 points triggers a random 3-platform modifier:
  - `CROSSWIND` — Wind shifts bridge length on drop
  - `2X SPEED GROW` — Bridge extends nearly twice as fast
  - `RAZOR LEDGE` — Narrower target platforms
  - `GHOST BRIDGE` — Bridge fades invisible as it grows
  - `UPSIDE DOWN` — World flips vertically
- **Solo & 2P Duo Mode:** Play solo for the worldwide leaderboard or switch to **2P Duo** for local pass-and-play battles on phones, tablets, or desktops.
- **World Themes:** Unlock *Dusk Peak*, *Sumi-e Paper*, *Arctic Solstice*, and *Gilded Night* with lifetime Perfects.
- **Worldwide Leaderboard & Live Stats:** Powered by Firebase Firestore REST API with unique player name claiming (`1 player = 1 name`) and a live online/plays counter.

---

## Project Structure

```text
one-pixel-bridge/
├── index.html          # Game shell, HUD, and modals
├── style.css           # Theme-adaptive HUD & mobile/tablet responsive styles
├── favicon.svg         # Custom 16x16 pixel-art diorama favicon
└── js/
    ├── game.js         # Core 60 FPS loop, physics, renderer, and Duo mode
    ├── audio.js        # Procedural Web Audio synthesizer
    ├── themes.js       # World themes and unlock/entitlement store
    ├── modifiers.js    # Chaos modifier manager
    ├── leaderboard.js  # Firebase Firestore unique-name leaderboard client
    └── stats.js        # Live online presence & total plays counter
```

---

## Run Locally

Because the game uses ES modules, serve it over HTTP:

```bash
python -m http.server 8765
```

Then open `http://localhost:8765` in your browser.
