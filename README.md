# Twist Block

A 3D twisty cube puzzle in 2x2, 3x3 and 4x4 sizes. It runs in the browser on desktop and phone.

**Play it: https://twist-block.vercel.app**

![Gameplay](screenshots/desktop-gameplay.png)

## Features

- Three sizes: 2x2, 3x3 and 4x4
- Swipe stickers to turn layers, or use face letters
- Undo, and a rewind button that solves the cube for you (scores nothing)
- Pause, mute and a best score saved in your browser
- Art and sound generated in code, with no asset downloads

## How to play

Turn the layers until every face is one colour. Fewer turns and less time score higher.

| Action | Control |
| --- | --- |
| Turn a layer | Swipe across a sticker |
| Turn an outer face | U D L R F B (Shift reverses), or the letter buttons |
| Look around | Drag the background |
| Undo / rewind | Z / Rewind button |
| Change size | 2, 3, 4 |
| Pause / mute | P or Esc / M, or the buttons |

## Screenshots

| Menu | End of game |
| --- | --- |
| ![Menu](screenshots/desktop-menu.png) | ![End of game](screenshots/desktop-game-over.png) |

| Phone menu | Phone gameplay | Phone end of game |
| --- | --- | --- |
| <img src="screenshots/mobile-menu.png" width="240" alt="Menu on a phone-sized screen"> | <img src="screenshots/mobile-gameplay.png" width="240" alt="Gameplay on a phone-sized screen"> | <img src="screenshots/mobile-game-over.png" width="240" alt="End of game on a phone-sized screen"> |

Images were captured from the production build running in Google Chrome; phone images use mobile emulation.

## Technology

JavaScript, [three.js](https://threejs.org/), [Vite](https://vite.dev/), Web Audio API. Hosted on Vercel.

## Run locally

Needs Node.js 20.19 or newer.

```bash
git clone https://github.com/SYMOIZ/twist-block.git
cd twist-block
npm install
npm run dev
```

## Test, build and deploy

```bash
npm test          # game rule tests
npm run build     # output in dist/
npm run preview   # serve the build locally
```

Optional browser test (Python, Playwright, Google Chrome): `python3 tests/smoke.py http://localhost:4173`

Deployment: connected to Vercel with the Vite preset; every push to `main` publishes. No environment variables.

## Credits and license

Developed by Syed Moiz Musharraf with AI assistance (Claude).

Copyright (c) 2026 Syed Moiz Musharraf. All rights reserved. See [LICENSE](LICENSE) and [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
