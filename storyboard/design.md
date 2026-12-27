# Aatmanirbhar · One office, three emergencies

**Learn a New Skill** · Design proposal for the Sarvam Year-End Hackathon · 27 December 2026 IST

Open the included storyboard in a browser. It uses four stills and sample captions to demonstrate choices and feedback. It does not capture audio, contact emergency services or assess physical CPR technique. The sample safety copy and translations need instructor and fluent-speaker review before public training use.

This document preserves the early storyboard. The playable game has first- and third-person views, direct controls and nine spoken languages. See the [project README](../README.md) for the current build.

## Opening

Start on a quiet morning in Bengaluru. Mira has her phone, Arun is talking and a green AED cabinet is visible behind them. A yellow mug sits on a sturdy desk. Leave the office in view while the player picks a language, hears a sample on request, chooses **Practice** or **Simulation**, and presses **Start practice** or **Start simulation**. Begin the room audio on that click. Offer subtitles and buttons in both modes. Ask for microphone access only when the player first chooses push-to-talk.

Give the player a few seconds to look around and greet Mira. In the finished game, give a spoken instruction, walk over to a character or interact with a prop. The storyboard represents those actions with buttons. No separate login, tutorial carousel, chat or certificate screen.

## Three alternate mornings

These are independent versions of the same room. Reset everything between runs. Keep landmarks, controls and safety rules constant.

| Beat | What the player notices | Practice | Simulation |
|---|---|---|---|
| Earthquake | A cup tips and lights sway. Mira takes cover. | Highlight the nearby sturdy desk. Coach dropping down, protecting the head and neck and holding on until shaking stops. | The room gives the clues. Record the player's choice. Review an attempted dash to the stairs without animating an unsafe example. |
| Chest pain | Arun sits upright, answers and describes chest pain. | Mira asks what she can do. Model a request to call 112 for medical help. Block attempted CPR and immediately explain why. | Let the player decide without a diagnosis label. Acknowledge the call. Revisit the fact that Arun was responsive and needed monitoring. |
| Sudden collapse | Arun falls. The area is safe. Mira has her phone. | Prompt a check for responsiveness and normal breathing. Reveal that he does not respond and only gasps. Cue emergency activation, the AED and immediate hands-only CPR in this witnessed adult collapse. | Give identical observations after the check. Let the player direct Mira to call 112 and get the AED while they begin virtual CPR. Follow the AED prompts when available. |

In Practice, coach a missed decision in the selected language and rewind only that step. In Simulation, the NPC reports what happened and acts on requests. Keep the coach quiet until review. If a choice would teach a dangerous action, stop before enacting it and open a focused review in both modes. A low-confidence speech result always offers a retry or button without a penalty.

**The debrief is the lesson.** Replay a short timeline of the player's decisions, point out one missed cue, and offer **Practise this step**. Example feedback could read “Arun answered you. What was different the second time?” Record simulated decisions and tap timing only. A browser cannot establish compression depth, recoil or competence. Keep the exercise clearly separate from real emergency assistance.

For the first release, design for a witnessed adult collapse in India. Have a qualified instructor review each branch. [Emergency number 112](https://www.mha.gov.in/sites/default/files/AREnglish_24032026.pdf#page=301) · [Indoor earthquake safety](https://www.cdc.gov/earthquakes/safety/stay-safe-during-an-earthquake.html) · [Chest pain and first aid](https://cpr.heart.org/en/resuscitation-science/2024-first-aid-guidelines/) · [Adult basic life support](https://cpr.heart.org/en/resuscitation-science/cpr-and-ecc-guidelines/adult-basic-life-support) · [Resuscitation education](https://cpr.heart.org/en/resuscitation-science/cpr-and-ecc-guidelines/resuscitation-education-science)

## Sarvam integration

| When | Tool | Job |
|---|---|---|
| Before publishing | [Mayura or Sarvam Translate](https://docs.sarvam.ai/api/getting-started/models) | Draft language packs from a short approved script. Have a fluent speaker check meanings, numbers and negations. |
| Before publishing | [Bulbul v4 Flash](https://docs.sarvam.ai/api/api-guides-tutorials/text-to-speech/rest-api) | Choose separate voices for Mira, Arun and the coach. Generate one clip per line per language. Review all clips with captions. Only regenerate changed lines. |
| During play, optional | [Saaras v4](https://docs.sarvam.ai/api/api-guides-tutorials/speech-to-text/overview) | Send a short push-to-talk clip to the server. For a first version use REST with WebM or MP4 and test real accents and mixed-language commands. |
| During play, optional | [Sarvam Prism](https://docs.sarvam.ai/api/token-factory/decisions-api) | Map the transcript to an allowed request such as CALL_112, FETCH_AED, CALL_AND_FETCH, REPEAT or UNCLEAR. Reject ambiguous or negated requests. The game decides whether a request is appropriate. |

For example, “मीरा, 112 पर कॉल करो और एईडी लाओ” maps to CALL_AND_FETCH. In the collapse scene Mira confirms the request, starts the simulated call and retrieves the device. If she hears “कॉल मत करो” the game must not classify it as CALL_112. Test those phrases separately. Avoid forced choices or guessing sentiment. Keep instructions and scoring in a reviewed state machine. Free-form chat and actual telephony add little here.

Start with English, Hindi and Bengali. The [language matrix](https://docs.sarvam.ai/api/getting-started/supported-languages) gives 11 shared voice languages including English. Add the other eight after review. Recognition and translation reach 23 languages. Keep the public speech model so the game does not depend on temporary preview access. Sarvam documents [usage rights for exported game audio](https://docs.sarvam.ai/api/getting-started/commercial-licensing).

## Deployment without a database

- **Client.** Vite + TypeScript. Use [Three.js WebGL2](https://threejs.org/docs/pages/WebGLRenderer.html) for the office, Blender for models and [glTF/GLB](https://threejs.org/docs/pages/GLTFLoader.html) for the room, characters and animations. Use simple interaction zones, scripted object motion and baked lighting. Keep the game state and decision log in memory. Optionally remember language, captions and completed scenes in [localStorage](https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage). If storage fails, use session memory. No accounts or cross-device progress.
- **Static build.** Store approved scenario rules and translated lines in versioned JSON. Bundle or fetch only the selected voice pack, with short clips for instant retries. Use Web Audio for a practice beat independent of the voice track. The app works with buttons if speech is unavailable. Pre-generated voices and menu choices alone require only static hosting.
- **Live commands.** Use the [Cloudflare Vite plugin](https://developers.cloudflare.com/workers/vite-plugin/get-started/) to deploy the game and one Worker together. Serve the build from [Workers Static Assets](https://developers.cloudflare.com/workers/static-assets/). Send POST /api/command to the Worker. Validate the incident, action list, file type and size. Reject oversized requests. The Worker calls Saaras, then Prism, and returns a command ID or a retry signal. No generic proxy. Put the key in a [Worker secret](https://developers.cloudflare.com/workers/configuration/secrets/), never in the browser or a [VITE_ variable](https://vite.dev/guide/env-and-mode).
- **Limits.** [Static requests are free](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/). [Free Worker limits](https://developers.cloudflare.com/workers/platform/limits/) include 100,000 requests a day, 10 ms CPU per invocation and 25 MiB per individual static asset. Split the room, people and audio into smaller files. Avoid transcoding or inference on the Worker. Add [rate limiting](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/) and monitor Sarvam usage. An approximate rate limit does not enforce a global spending cap.
- **Privacy.** Use [HTTPS and optional microphone permission](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia). Explain that voice goes to Sarvam, record only while held, and stop tracks when released. Keep recordings and transcripts out of storage and logs. Before testing with other people, check the workspace owner's [data policy](https://docs.sarvam.ai/api/platform/data-retention). Model APIs support no retention. Sarvam says the unset default is indefinite, and changes apply only going forward.
- **Budget example.** For 60 unique lines averaging 60 characters across three languages, 10,800 synthesized characters cost about ₹21.60. Translating 3,600 source characters into two target languages costs about ₹14.40 at ₹2 per thousand per target. Together that is roughly ₹36 for one pass. Ten billed minutes of player audio add approximately ₹4.90. Excludes Prism, revisions, tax and billing granularity. Verify actual usage in the dashboard. [Sarvam public pricing](https://www.sarvam.ai/api-pricing) · [Hackathon credits and deadline](https://www.sarvam.ai/year-end-hackathon/faq)

## Build order

1. Build one complete chest-pain scene with local actions, two voices, a coach and a replay. Test without network access after assets have loaded.
2. Add the collapse branch in the same room. Make the two outcomes depend on observable cues. Add optional spoken delegation, captions and instant button fallback. Test with the microphone blocked and with a failed API call.
3. Add the earthquake branch with object animation and reduced-motion support. Review Hindi and Bengali dialogue. Verify mobile loading and rehearse the comparison between a conscious person and an unresponsive person. If time gets tight, finish the two medical scenes first.
