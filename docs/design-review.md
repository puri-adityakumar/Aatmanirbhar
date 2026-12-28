# How the drills teach the controls

## First session

Players who rarely play games needed help with the controls. Experienced players found too many options before the action. The welcome screen now starts with language and Play. Players can go straight to the scenario list, or use an untimed lesson to look around, crouch, crawl and hold on. The lesson asks for one action at a time. The direction cue changes if the player moves away.

[Apple’s game onboarding guidance](https://developer.apple.com/app-store/onboarding-for-games/) informed the short sequence and replay option. The [Game Accessibility Guidelines on interactive tutorials](https://gameaccessibilityguidelines.com/include-interactive-tutorials/) informed the use of the actual desk, thumbstick and grip. The practice clock starts after the player finishes or skips the introduction.

**Show me** runs the same scenario rules as a player. The movement key or thumbstick illustrates the route. The previous action remains highlighted briefly so a one-tap interaction stays visible after it succeeds. The example owns its clock and sound. It cannot award completion or change which AED advice comes next. **Try it** starts the selected mode, even when the example used Practice cues.

The [Xbox objective clarity guidance](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/109) informed the single practice objective. [UI navigation guidance](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/112) informed focus restoration, arrow navigation and consistent Back behaviour. [Motion guidance](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/117) informed the reduced-motion setting and pause controls.

## Give each cue a job

A [study of player reviews](https://arxiv.org/abs/2608.11539) found that some players associated generative AI with a lack of developer effort. It was an observational study. For this game the useful question is whether a player can see what changed, act on it and understand the consequence. That follows the [Nielsen Norman Group's game usability guidance](https://www.nngroup.com/articles/usability-heuristics-applied-video-games/).

- The scenario menu shows the selected incident. “Arun collapses” identifies the event before the player starts. The camera, graphics and audio options live in Settings.
- Mira and Arun react to the shaking, take cover and answer the player. Near the desk, the hold control shows grip progress. When the player can already see the target, the direction arrow goes away.
- Practice shows a rhythm cue with the measured rate and target. Simulation keeps the AED's safety prompts and removes the coaching beat. The debrief separates the player's interruptions from pauses requested by the device.

## Colour and sound

The [NHS colour guidance](https://service-manual.nhs.uk/design-system/styles/colour) and [WCAG guidance on colour](https://www.w3.org/TR/WCAG22/#use-of-color) informed the use of consistent roles, icons and text. These are game colours. The green AED cabinet uses the heart and lightning convention described by [ILCOR](https://www.ilcor.org/data/AED_Sign_letter_ILCOR_AED_sign_final_V20101102.pdf).

| Cue | Visual treatment | Contrast |
| --- | --- | --- |
| Play | Dark text on coral | 6.23 to 1 |
| Stand clear | Hand symbol and dark text on amber | 11.97 to 1 |
| Hold on | Mint progress against a deep teal track | 12.21 to 1 |
| Dialogue | Warm white on translucent teal over a white scene | 10.82 to 1 |

The [contrast tests](../tests/accessibility.test.mjs) measure these pairs. They cover a subset of the interface. Speaker names, independent effects volume and automatic captions when speech fails follow Xbox guidance on [captions](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/104) and [audio settings](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/105).

## How the characters move

**Foot planting** keeps the supporting foot in place while the hips move. **Directed gaze** turns a character's attention toward a person or a prop. The [animation code](../src/cast/index.js) uses procedural poses inspired by research on [foot sliding](https://research.cs.wisc.edu/graphics/Gallery/kovar.vol/Cleanup/) and [full-body gaze](https://graphics.cs.wisc.edu/Papers/2016/PRMG16/). Hands meet the desk post and the chest through the same motion targets used by the scene.

**Roughness** controls the spread of a highlight. The [character shader](../src/cast/surfaces.js) varies it between skin, fabric, hair and eyes using [Three.js physical material parameters](https://threejs.org/docs/pages/MeshStandardMaterial.html). The fabric weave fades as the threads get smaller than a pixel. This reduces shimmer on phones.

The [third-person camera](../src/motion/camera.ts) anticipates furniture during crouches and ignores a coworker behind a receding camera arm. The first-person view tolerates small pointer drift so the camera can still follow a fall. The [camera tests](../tests/camera.test.mjs) check both movement and visibility.


## Checks to repeat after changing a scenario

- Start with Hindi and switch to Bengali, then try the reverse on touch. Back out of the rotation prompt and check that Play still starts the introduction. Replay the lesson from Pause and confirm that the suspended clock and progress are unchanged.
- Interrupt a half-finished hold with Pause and with Show me. Check that resuming waits for the player to hold again. A deliberate release should still reset the hold.
- Run the keyboard and touch scripts in the [README](../README.md#run-locally). The layout sweep checks real text, touch targets and overlapping rectangles, including phones with display cutouts. Software WebGL and emulated touch cannot establish frame rates or comfort on a physical phone.
- Ask fluent speakers to check terminology and recordings before teaching from them. A successful automated playthrough verifies the controls and state transitions only.
