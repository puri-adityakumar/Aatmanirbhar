# Contributing to Aatmanirbhar

## Report a problem

Include the drill, mode, language, device, browser and the steps that led to the problem. Mention what you expected and what happened. For a translation, quote the line and suggest wording that fits the scene.

## Find the right files

- **Interface and dialogue** · [Menu and tutorial text](src/i18n/), [office dialogue](src/dialogue.json), [fire prompts](src/scenarios/fire/words.ts) and [flood prompts](src/scenarios/flood/text.ts). Keep the same cue IDs across languages. Run `npm run voices -- hi` to check the Hindi script locally, or substitute another [language code](src/languages.ts). See [voice production](docs/voices.md) for recording changes.
- **Drill behaviour** · The [office engine](src/game/engine.ts), [fire drill](src/scenarios/fire/drill.ts) and [flood drill](src/scenarios/flood/drill.ts) track decisions. When proposing a change to emergency guidance, include a source and update the relevant [office](docs/safety-review.md), [fire](docs/fire-drill.md) or [flood](docs/flood-drill.md) notes.
- **Graphics and audio** · The [architecture guide](docs/architecture.md) traces the path from player input to the scene, captions and sound. Include attribution and terms for any new assets.

## Check a change

Follow [Run locally](README.md#run-locally) for dependencies, unit tests and builds. For browser tests, install Chromium with `npx playwright-core install chromium` or set `CHROMIUM_PATH` to a local executable. Choose the checks that cover your change.

| Command | What it checks |
| --- | --- |
| `npm run test:demos` | All five demos and saved progress |
| `npm run test:browser` | The three office drills |
| `node scripts/fire.mjs` | Fire hazards, evacuation and review |
| `node scripts/flood.mjs` | Blocked routes, shelter and review |
| `npm run test:onboarding` | First visit, controls and pause |
| `npm run test:interface` | Menus, sound settings and clips |
| `npm run test:hud` | Captions, hints and touch targets across languages |
| `npm run test:loading` | Slow startup and recovery from a failed download |

To check touch controls in the standalone build, use `npm run test:demos -- --touch --offline` or append `--touch --offline` to either scenario script. To try the AED’s no-shock branch in Telugu, run `npm run test:browser -- --lang=te --no-shock`.

In your pull request, describe the change and which checks you ran. For visual changes, a screenshot at the affected screen size helps reviewers reproduce the result.
