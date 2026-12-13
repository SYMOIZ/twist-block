# Twist Block

Solve the twisted block against the clock, from 2x2 up to 4x4. It runs in the browser on desktop and phone.

**Play it: https://twist-block.vercel.app**

![Twist Block gameplay](screenshots/desktop-play.png)

## Features

- 20 levels, each faster or harder, with 1 to 3 stars
- Clearing a level moves you straight to the next one, announced by a banner at the top
- Three colour themes: one free, two unlocked with stars
- Level map, pause, sound setting; progress saved in your browser
- Art and sound generated in code, with no asset downloads

## Controls

| Touch / mouse | Keyboard | Pause |
| --- | --- | --- |
| Swipe a sticker to turn; drag outside to look around | R L U D F B (Shift reverses), Z undoes | P or Esc |

## Screenshots

| Home | Level map | Playing | Level up |
| --- | --- | --- | --- |
| <img src="screenshots/phone-home.png" width="200" alt="Home"> | <img src="screenshots/phone-levels.png" width="200" alt="Level map"> | <img src="screenshots/phone-play.png" width="200" alt="Playing"> | <img src="screenshots/phone-levelup.png" width="200" alt="Level up banner"> |

Captured from the production build in Google Chrome.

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
npm test          # rules, and that all 20 levels can be won
npm run build     # output in dist/
npm run preview   # serve the build locally
```

The optional browser test needs Python, Playwright and Google Chrome:
`python3 tests/smoke.py http://localhost:4173`

Deployment: the repository is connected to Vercel with the Vite preset, so every push to `main` publishes. No environment variables are needed.

## Credits and license

Developed by Syed Moiz Musharraf with AI assistance (Claude).

Copyright (c) 2026 Syed Moiz Musharraf. All rights reserved. See [LICENSE](LICENSE). Third-party software is listed in [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
