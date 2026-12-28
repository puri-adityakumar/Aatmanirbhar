# <img src="src/mark.svg" width="36" height="36" alt="" align="absmiddle"> Aatmanirbhar &nbsp; × &nbsp; <picture><source media="(prefers-color-scheme: dark)" srcset="docs/media/sarvam-white.svg"><img src="docs/media/sarvam-black.svg" alt="Sarvam" width="152" height="24"></picture>

**[Play Aatmanirbhar](https://puri-adityakumar.github.io/Aatmanirbhar/)** · [हिन्दी](https://puri-adityakumar.github.io/Aatmanirbhar/?lang=hi) · [বাংলা](https://puri-adityakumar.github.io/Aatmanirbhar/?lang=bn) · [Five-scenario preview](https://puri-adityakumar.github.io/Aatmanirbhar/preview/)

An independent entry in the **Learning** track of the [Sarvam Year-End Hackathon](https://www.sarvam.ai/year-end-hackathon). *Aatmanirbhar* (आत्मनिर्भर) means self-reliant.

A first-person or third-person emergency game for phones and desktops. Crawl under a desk, ask Mira for help or keep a steady beat through CPR. What you do in the room determines how the scene unfolds.

**Menus, captions and office dialogue** in English · हिन्दी · বাংলা · मराठी · ગુજરાતી · தமிழ் · తెలుగు · ಕನ್ನಡ · മലയാളം

![Arun and Mira in the Bengaluru office](docs/media/office.jpg)

## Start playing

Choose a language and press **Play** for an untimed walkthrough. Look around, get low, crawl to the desk and hold on. **Show me** demonstrates each step. **Try it** puts you back where you left off. Use **Choose a scenario** to go straight to the drills.

The [office game](https://puri-adityakumar.github.io/Aatmanirbhar/) includes three scenarios.

| Scenario | What you do |
| --- | --- |
| The first tremor | Get low, crawl under a sturdy desk, hold on through the shaking and check on your coworkers. |
| A tight chest | Arun is awake and speaking. Get help, stay with him as he rests and watch his breathing. |
| Arun collapses | Check response and breathing, coordinate with Mira, place your hands and follow the defibrillator (AED) through handover. |

The [five-scenario preview](https://puri-adityakumar.github.io/Aatmanirbhar/preview/) adds two drills under separate review.

- [Apartment fire](https://puri-adityakumar.github.io/Aatmanirbhar/preview/?scenario=fire) · Evacuate a flat through the stairwell and meet your neighbours outside. [PR #1](https://github.com/puri-adityakumar/Aatmanirbhar/pull/1)
- [Monsoon street flood](https://puri-adityakumar.github.io/Aatmanirbhar/preview/?scenario=flood) · Find the dry route from a market to a school shelter. [PR #2](https://github.com/puri-adityakumar/Aatmanirbhar/pull/2)

**Practice** offers coaching, visual cues and a beat for CPR. **Simulation** leaves decisions to you. Coworkers and the AED still speak. Each run ends with feedback and a timeline.

**Show me** demonstrates the selected scenario. **Try it** starts the mode you picked. During a drill, **Pause → How to play** opens the controls, a replayable demo and movement practice. Your run stays paused. The office drills also have short videos in **How to play** and the review.

This game simulates emergency calls and compresses time. It cannot measure real CPR technique or certify skills. In a real emergency in India, call [112](https://112.gov.in/) and follow the operator’s instructions. See [safety scope and sources](docs/safety-review.md).

## Controls

On a phone, press **Play** and turn the screen sideways. The game requests landscape fullscreen where supported. If rotation is locked, choose **Play sideways**. Move with your left thumb, swipe the scene to look and use the action buttons as they appear.

| Desktop | Action |
| --- | --- |
| W A S D · Shift | Move · Run |
| Drag · Double-click | Look around · Capture the mouse |
| ← → · I K | Turn · Look up or down |
| C · E | Get low · Interact or hold on |
| F · G | Simulate a call · Signal a coworker |
| Click or W A S D and E | Place hands |
| Space · E | Compress · Follow the AED prompt |
| V · Esc | Switch camera · Pause |

In **Settings**, change the camera or reduce motion under **Display**. Under **Sound**, choose a language, test the voice, toggle captions and balance the effects. Under **Controls**, adjust or reset look sensitivity. Your preferences and progress stay on the device.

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
| `npm run test:onboarding` | First visit, language changes, pause and grip recovery |
| `npm run test:onboarding -- --touch --offline` | Portrait phone, sideways play and thumbstick controls |
| `npm run test:demos` | Every installed scenario, illustrated actions and progress isolation |
| `npm run test:browser` | All three office scenarios under a GitHub Pages project path |
| `npm run test:browser -- --touch --offline` | Multi-touch controls and offline playback |
| `npm run test:browser -- --lang=te --no-shock` | Telugu and the AED’s no-shock branch |
| `npm run test:loading` | Slow startup and recovery after a failed download |
| `npm run test:interface` | Menus, focus, audio settings and clips in the built game |
| `npm run test:hud` | Lessons, calls, captions and touch targets across nine languages and ten screen layouts |

The desktop and menu tests also accept `--webkit` or `--firefox`. Install the corresponding Playwright browser first. Use `--headed` if WebGL requires a display.

</details>

## How it works

Three.js, WebGL2 and custom shaders render the office and its animated cast. The [scenario rules](src/game/engine.ts) and [camera](src/motion/shot.js) run in the browser. No account, backend or API key is needed to play.

**Powered by Sarvam** text-to-speech. Mira, Arun, the coach and the AED have 324 recorded lines across nine languages. Audio loads when needed and video only on request. The standalone build embeds the media.

Each additional scenario supplies its own scene, actions, translations and demo through the [scenario catalog](src/field/catalog.ts). In the preview, the fire drill reuses two recorded cues. New alerts and the volunteer’s reply use an installed local voice when available. Their text is always visible.

[Design notes](docs/design-review.md) · [Voice production](docs/voices.md) · [Footage and sound](docs/media-credits.md) · [Office materials](public/office/CREDITS.md) · [Licences](public/licenses/) · [Sarvam wordmark](https://www.sarvam.ai/brand-guidelines)
