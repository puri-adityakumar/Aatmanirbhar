[![Aatmanirbhar · Real-time 3D hazard simulator · Sarvam Year-End Hackathon, Learning track](docs/media/banner.svg)](https://puri-adityakumar.github.io/Aatmanirbhar/)

Aatmanirbhar is a real-time 3D hazard simulator that lets people practise responding to disasters and medical emergencies in nine languages.

**[Play Aatmanirbhar](https://puri-adityakumar.github.io/Aatmanirbhar/)** · [Walkthrough (1:09)](https://puri-adityakumar.github.io/Aatmanirbhar/demo/) · [Project brief (PDF)](docs/Aatmanirbhar-brief.pdf)

Independent entry in the **Learning** track of the [Sarvam Year-End Hackathon](https://www.sarvam.ai/year-end-hackathon).

## Choose a drill

| Play | What you practise |
| --- | --- |
| [Earthquake](https://puri-adityakumar.github.io/Aatmanirbhar/?scenario=quake) | Crawl under a desk, hold on and check on your coworkers. |
| [Chest pain](https://puri-adityakumar.github.io/Aatmanirbhar/?scenario=pain) | Get help for Arun, stay with him and watch his breathing. |
| [Cardiac arrest](https://puri-adityakumar.github.io/Aatmanirbhar/?scenario=arrest) | Ask Mira for help, practise CPR and follow the defibrillator (AED) prompts. |
| [Apartment fire](https://puri-adityakumar.github.io/Aatmanirbhar/?scenario=fire) | Check the door, take the clear stairs and report the fire from outside. |
| [Monsoon flood](https://puri-adityakumar.github.io/Aatmanirbhar/?scenario=flood) | Find a dry route to the school shelter and alert the volunteer. |

<a href="docs/media/office.jpg"><img src="docs/media/office.jpg" width="32%" alt="Arun and Mira in the Bengaluru office"></a>
<a href="docs/media/apartment-fire.jpg"><img src="docs/media/apartment-fire.jpg" width="32%" alt="Crawling below the smoke with Hindi prompts"></a>
<a href="docs/media/monsoon-street.jpg"><img src="docs/media/monsoon-street.jpg" width="32%" alt="The flooded street and school shelter with Bengali signs"></a>

### Choose a language

Your selection changes the menus, instructions, captions and spoken office dialogue.

[English](https://puri-adityakumar.github.io/Aatmanirbhar/?lang=en) · [हिन्दी](https://puri-adityakumar.github.io/Aatmanirbhar/?lang=hi) · [বাংলা](https://puri-adityakumar.github.io/Aatmanirbhar/?lang=bn) · [मराठी](https://puri-adityakumar.github.io/Aatmanirbhar/?lang=mr) · [ગુજરાતી](https://puri-adityakumar.github.io/Aatmanirbhar/?lang=gu) · [தமிழ்](https://puri-adityakumar.github.io/Aatmanirbhar/?lang=ta) · [తెలుగు](https://puri-adityakumar.github.io/Aatmanirbhar/?lang=te) · [ಕನ್ನಡ](https://puri-adityakumar.github.io/Aatmanirbhar/?lang=kn) · [മലയാളം](https://puri-adityakumar.github.io/Aatmanirbhar/?lang=ml)

### How to play

- **First time?** Press **Play** on the welcome screen to learn the controls at your own pace. On any drill, choose **Show me** to watch a demo, then **Try it** to start your own run.
- **Practice** gives you cues and a beat for CPR. **Simulation** leaves the decisions to you. Review your timeline after each attempt.
- **Phone** · Turn sideways, move with your left thumb, swipe to look and tap the action buttons.
- **Desktop** · Move with `WASD` and drag to look. Use `C` to get low, `E` to interact, `F` to simulate a call, `G` to signal a coworker and `Space` for compressions. Press `V` to switch between first and third person or `Esc` to pause.

**Pause → How to play** shows the controls for your drill. You can replay the demo without losing your place.

> All calls are simulated. The drills compress time and cannot assess real CPR technique or certify skills. In an emergency in India, call [112](https://www.mha.gov.in/emergency-response-support-system-erss/) and follow the operator’s instructions.
>
> [Office safety notes](docs/safety-review.md) · [Fire evacuation](docs/fire-drill.md) · [Flood hazards](docs/flood-drill.md)

## How it works

- **Simulation** · [TypeScript rules](src/game/engine.ts) track your actions and build the review timeline. Three.js renders each scene in WebGL2, with custom shaders for [smoke](src/scenarios/fire/effects.ts) and [rain](src/scenarios/flood/weather.ts).
- **[Sarvam AI](https://www.sarvam.ai/) text-to-speech** · We used the API during development to voice Mira, Arun, the coach and the AED. The three office drills share [nine language packs](docs/voices.md) with 36 cues each, for 324 bundled recordings.
- **Playback** · The fire drill reuses two recordings. Selected fire and flood messages appear on screen and can use an installed device voice. You can play without an account or API key.

[![How Sarvam voice production, the simulation and Three.js fit together](docs/media/architecture.svg)](docs/media/architecture.svg)

[Architecture guide](docs/architecture.md) · [Editable Excalidraw diagram](docs/media/architecture.excalidraw) · [Design notes](docs/design-review.md)

## Run locally

Use Node.js 22.18 or newer and a browser with WebGL2.

```sh
git clone https://github.com/puri-adityakumar/Aatmanirbhar.git
cd Aatmanirbhar
npm ci
npm run dev
```

Open the local URL printed by Vite. In a second terminal in the project directory, run the tests and build both versions.

```sh
npm test
npm run build
npm run offline
```

The static site goes into `dist/`. Open `dist/Aatmanirbhar.html` directly to play all five drills offline with embedded media.

For a browser check, run `npx playwright-core install chromium` and `npm run test:demos`. The [contributor guide](CONTRIBUTING.md) covers playthroughs, touch input and translations.

## License and credits

The original code is available under the [MIT License](LICENSE). Third-party libraries, fonts, recordings, footage, other assets and logos retain their respective terms.

[Three.js and fonts](public/licenses/) · [Voice recordings](docs/voices.md) · [Footage and sound](docs/media-credits.md) · [Office materials](public/office/CREDITS.md) · [Sarvam wordmark](https://www.sarvam.ai/brand-guidelines)
