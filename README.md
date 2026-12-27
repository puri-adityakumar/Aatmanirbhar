# Aatmanirbhar · आत्मनिर्भर

First-person emergency practice for the Sarvam Year-End Hackathon. The first playable drill is **The first tremor**, set at a desk in a Bengaluru office. Choose English, Hindi or Bengali. The title means self-reliant.

## Play

Start with Practice for contextual coaching. Simulation removes coaching and ends with a review when you enter a hazard zone or lose cover. Both modes react to where you move, your posture, and whether you keep your grip. The review shows your actions and their timing.

| Action | Keyboard and mouse | Touch |
| --- | --- | --- |
| Walk or crawl | WASD or arrow keys | Left stick |
| Look around | Drag the scene, or Q and R to turn | Drag outside the controls |
| Crouch or stand | C or Space | Tap the posture control |
| Hold on while under the desk | Hold E | Keep pressing the grip control |
| Exit the drill | Escape | Close icon |

Shift increases walking speed. The wind icon reduces motion. No camera shake, microphone or login is required.

## Run locally

Use Node.js 22.18+ or 24 LTS.

```sh
npm ci
npm run dev
```

Run `npm test` for the movement and safety rules. Use `npm run build` for the static site. Use `npm run offline` for a standalone `dist/Aatmanirbhar.html` that opens directly in a WebGL2 browser. The static build clears the output folder, so generate the offline file last.

## Structure

- Vite, TypeScript and Three.js WebGL2 render the room, original models, physical materials and custom GLSL effects. [Office material credits](public/office/CREDITS.md) and [third-party licences](public/licenses/).
- [Movement rules](src/drill.ts) check player location, desk and leg collisions, posture, hazard entry and uninterrupted grip. The simulation runs locally and keeps its timeline in memory.
- [Game text](src/copy.ts) and [spoken lines](src/lines.json) ship with the game. The initial build includes captions and synthesized environmental sounds. The speech clips have yet to be generated and reviewed.

## Optional offline speech production

`npm run voices -- en` checks a language pack without contacting Sarvam. Use `hi` or `bn` for the other languages.

For an approved script, set SARVAM_API_KEY, SARVAM_MODEL and SARVAM_SPEAKER in the local shell. Use a compatible model and speaker from the [Sarvam REST API](https://docs.sarvam.ai/api/api-guides-tutorials/text-to-speech/rest-api). Never place credentials in browser code or VITE_ variables. The command `npm run voices -- en --generate` makes billable requests and writes drafts under `voice-drafts/en/`. Existing files are skipped. Remove only the specific draft that needs refreshing after a line changes. Review timing, pronunciation and usage rights. Place approved clips in `src/voices/en/` with their original filenames and rebuild. The player makes no calls to Sarvam.

## Scope and review

This is a prototype covering the indoor earthquake response for someone able to get to the floor. The simulated shaking lasts until a short continuous grip is completed. In a real earthquake, stay covered and hold on until the shaking has stopped. See [CDC indoor earthquake guidance](https://www.cdc.gov/earthquakes/safety/stay-safe-during-an-earthquake.html). Safety content and translations need qualified review before training use.

The [storyboard](storyboard/design.md) is an earlier design exploration. The playable build replaces its menu choices with movement. The other scenarios and animated coworkers are future work.
