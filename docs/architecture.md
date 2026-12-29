# Aatmanirbhar architecture

Aatmanirbhar is a real-time 3D hazard simulator that lets people practise responding to disasters and medical emergencies in nine languages.

Sarvam text-to-speech turns scripted lines into MP3s before release. The browser runs the simulation and plays those recordings without a Sarvam API key or a live speech request.

![Scripted dialogue goes through Sarvam to produce 324 recordings. Vite packages the simulator for GitHub Pages or offline use. Player input drives scenario logic, 3D animation, audio and captions.](media/architecture.svg)

[Full-size SVG](media/architecture.svg) · [Editable Excalidraw source](media/architecture.excalidraw)

## Voice production

**36 cues × 9 languages = 324 recordings** for Mira, Arun, the coach and the AED. Each [dialogue entry](../src/dialogue.json) pairs a speaker with a caption.

[`scripts/voices.mjs`](../scripts/voices.mjs) validates the lines locally. Only `--generate` sends text, language and voice settings to Sarvam and saves draft MP3s. After [review](voices.md), the [recordings](../src/voices/) and their [measured durations](../src/voice-duration.json) ship with the simulator.

## From input to a frame

1. The [TypeScript game loop](../src/main.ts) reads [keyboard, mouse and touch controls](../src/controls.ts) and advances the simulation in steps of at most 1/60 second.
2. The [office engine](../src/game/engine.ts) handles the earthquake, chest pain and cardiac arrest with CPR. The [scenario catalogue](../src/field/catalog.ts) adds [apartment fire](../src/scenarios/fire/index.ts) and [monsoon flood](../src/scenarios/flood/index.ts), each with its own rules and scene.
3. The scenes share a [Three.js WebGL2 renderer](../src/office.js). Simulation state drives [camera framing](../src/motion/shot.js) and [character animation](../src/cast/index.js). Custom shaders draw [smoke](../src/scenarios/fire/effects.ts) in the flat and [rain and floodwater](../src/scenarios/flood/weather.ts) in the street.

## How a cue reaches the player

In the chest pain drill, press **G** to ask Mira for help. If nobody has made the simulated call yet, the engine queues `calling`. In Hindi, [narration](../src/game/narration.ts) uses the length of [Mira’s 3.76-second clip](../src/voices/hi/calling.mp3) to time her [caption](../src/ui/hud.ts) and the next reply. The [Web Audio engine](../src/sound/engine.ts) caches decoded clips and lowers background sound during speech.

The [fire drill](../src/scenarios/fire/drill.ts) reuses the recorded `drop` and `connected` cues. Additional warnings and the [flood volunteer’s reply](../src/scenarios/flood/drill.ts) appear [on screen](../src/field/hud.ts) even without audio. [Field narration](../src/field/narration.ts) can read them with a matching installed voice. A local voice can also cover a missing recording.

## Delivery

[`npm run build`](../vite.config.ts) produces a static site with relative asset URLs for GitHub Pages. [`npm run offline`](../scripts/offline.mjs) embeds the code, styles and media in `dist/Aatmanirbhar.html`. Both versions keep [settings and progress](../src/game/preferences.ts) on the device when local storage is available.
