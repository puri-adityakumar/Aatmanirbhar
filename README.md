# <img src="src/mark.svg" width="36" height="36" alt="" align="absmiddle"> Aatmanirbhar &nbsp; × &nbsp; <picture><source media="(prefers-color-scheme: dark)" srcset="docs/media/sarvam-white.svg"><img src="docs/media/sarvam-black.svg" alt="Sarvam" width="152" height="24"></picture>

**[Play Aatmanirbhar](https://puri-adityakumar.github.io/Aatmanirbhar/)** · [How to play](#controls) · [Build for offline play](#run-locally)

An independent entry in the **Learning** track of the [Sarvam Year-End Hackathon](https://www.sarvam.ai/year-end-hackathon). *Aatmanirbhar* (आत्मनिर्भर) means self-reliant.

Three emergencies, one Bengaluru office. Crawl under a desk, ask Mira to call for help, or keep a steady beat through CPR. What you do in the room determines how the scene unfolds.

**Voices, captions and menus** in English · हिन्दी · বাংলা · मराठी · ગુજરાતી · தமிழ் · తెలుగు · ಕನ್ನಡ · മലയാളം

![The opening scene with Arun and Mira in the Bengaluru office](docs/media/office.jpg)

## Pick a scenario

| Scenario | What you do |
| --- | --- |
| The first tremor | Get low, crawl under a sturdy desk, hold on through the shaking and check on your coworkers. |
| A tight chest | Arun is awake and speaking. Get help, stay with him as he rests and watch his breathing. |
| Arun collapses | Check response and breathing, coordinate with Mira, place your hands and follow the defibrillator (AED) through handover. |

**Practice** adds spoken coaching, visual cues and a beat for CPR. **Simulation** leaves decisions to you. Coworkers and the AED still speak. Each run ends with a short review and an optional timeline. Select **Watch clip** before or after a run for a real training demonstration or a short animation.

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

Open **Pause → Settings** to switch between first and third person, adjust graphics and look sensitivity, reduce motion, or change the language, captions and sound levels. Preferences and completed scenarios stay on the device.

## Run locally

Use Node.js 22.18+ or 24 LTS and a WebGL2 browser.

```sh
npm ci
npm run dev
```

`npm run build` creates the static site in `dist/` with relative URLs for GitHub Pages. Run `npm run offline` afterwards to create `dist/Aatmanirbhar.html`. Open that single file to play without a connection.

<details>
<summary>Run the tests</summary>

Build both versions, then run `npx playwright-core install chromium` or set `CHROMIUM_PATH` to a local browser.

| Command | Coverage |
| --- | --- |
| `npm test` | Movement, animation, game rules, dialogue, sound and contrast |
| `npm run test:browser` | All three scenarios under a GitHub Pages project path |
| `npm run test:browser -- --touch --offline` | Multi-touch controls and offline playback |
| `npm run test:browser -- --lang=te --no-shock` | Telugu and the AED’s no-shock branch |
| `npm run test:loading` | Slow startup and recovery after a failed download |
| `npm run test:interface` | Menus, focus, audio settings and clips in the built game |
| `npm run test:hud` | Captions and touch targets across nine languages and ten screen layouts |

The desktop and menu tests also accept `--webkit` or `--firefox`. Install the corresponding Playwright browser first. Use `--headed` if WebGL requires a display.

</details>

## How it works

Three.js, WebGL2 and custom shaders render the office and its animated cast. The [scenario rules](src/game/engine.ts) and [camera](src/motion/shot.js) run in the browser. No account, backend or API key is needed to play.

**Powered by Sarvam** text-to-speech. Mira, Arun, the coach and the AED have 324 recorded lines across nine languages. The website loads audio as needed and video only on request. The standalone build includes everything.

[Design notes](docs/design-review.md) · [Voice production](docs/voices.md) · [Footage and sound](docs/media-credits.md) · [Office materials](public/office/CREDITS.md) · [Licences](public/licenses/) · [Sarvam wordmark](https://www.sarvam.ai/brand-guidelines)
