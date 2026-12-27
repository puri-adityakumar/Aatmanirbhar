# <img src="src/mark.svg" width="36" height="36" alt="" align="absmiddle"> Aatmanirbhar &nbsp; × &nbsp; <picture><source media="(prefers-color-scheme: dark)" srcset="docs/media/sarvam-white.svg"><img src="docs/media/sarvam-black.svg" alt="Sarvam" width="152" height="24"></picture>

**[Play Aatmanirbhar](https://puri-adityakumar.github.io/Aatmanirbhar/)** · English · हिन्दी · বাংলা

An independent entry in the **Learning** track of the [Sarvam Year-End Hackathon](https://www.sarvam.ai/year-end-hackathon). *Aatmanirbhar* (आत्मनिर्भर) means self-reliant.

Three emergencies, one Bengaluru office. Walk up to a coworker, take cover under a desk or put your hands on the chest of a collapsed adult. What you do in the room determines how the scene unfolds.

![The opening scene with Arun and Mira in the Bengaluru office](docs/media/office.jpg)

## Pick a scenario

| Scenario | What you do |
| --- | --- |
| The first tremor | Get low, crawl under a sturdy desk, hold on through the shaking and check on your coworkers. |
| A tight chest | Arun is awake and speaking. Get help, stay with him as he rests and watch his breathing. |
| Every second | Check a collapsed adult, coordinate with Mira, place your hands, practise a compression rhythm and follow the AED through handover. |

**Practice** adds spoken coaching, visual cues and a beat for CPR. **Simulation** leaves decisions to you. Coworkers and the AED still speak. Each run ends with a short review and an optional timeline.

This game simulates emergency calls and compresses time. It cannot measure real CPR technique or certify skills. In a real emergency in India, call [112](https://112.gov.in/) and follow the operator’s instructions. See [safety scope and sources](docs/safety-review.md).

## Controls

On a phone, press **Play** and turn the screen sideways. The game requests landscape fullscreen where supported. If rotation is locked, choose **Play sideways**. Move with your left thumb, swipe the scene to look and use the action buttons as they appear.

| Desktop | Action |
| --- | --- |
| W A S D · Shift | Move · Run |
| Drag or click the scene | Look around or capture the mouse |
| ← → · I K | Turn · Look up or down |
| C · E | Get low · Interact or hold on |
| F · G | Simulate a call · Signal a coworker |
| Click or W A S D and E | Place hands |
| Space · E | Compress · Follow the AED prompt |
| V · Esc | Switch camera · Pause |

Open **Pause → Settings** to change the camera, graphics, motion, speech, captions or look sensitivity. Preferences and completed scenarios stay on the device.

## Run locally

Use Node.js 22.18+ or 24 LTS and a WebGL2 browser.

```sh
npm ci
npm run dev
```

- `npm test` checks movement, scenario rules, dialogue and audio.
- `npm run build` creates the static site in `dist/`. Its relative URLs work under a GitHub Pages project path.
- `npm run offline` creates `dist/Aatmanirbhar.html`, a single file you can open offline. Run this last because the site build clears `dist/`.
- `npm run test:browser` plays the built site in Chromium. Add `-- --touch --offline` to test the standalone file with touch input. Install Chromium with `npx playwright-core install chromium` or set `CHROMIUM_PATH` to your browser executable.
- `npm run test:loading` checks the loading screen on a slow connection and verifies recovery when the script or a texture fails.

## How it works

Three.js, WebGL2 and custom shaders render the office and its animated cast. The [scenario rules](src/game/engine.ts) and [camera](src/motion/shot.js) run in the browser. No server, account or API key is needed to play.

Sarvam text-to-speech gives Mira, Arun, the coach and the AED their voices. All 108 clips ship with the game. See the [dialogue](src/dialogue.json) and [voice production notes](docs/voices.md).

[Office materials](public/office/CREDITS.md) · [Third-party licences](public/licenses/) · [Sarvam wordmark](https://www.sarvam.ai/brand-guidelines)
