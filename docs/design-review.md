# Designing the office drills

## Give each cue a job

A [study of player reviews](https://arxiv.org/abs/2608.11539) found that some players associated generative AI with a lack of developer effort. It was an observational study. For this game the useful question is whether a player can see what changed, act on it and understand the consequence. That follows the [Nielsen Norman Group's game usability guidance](https://www.nngroup.com/articles/usability-heuristics-applied-video-games/).

- The opening scene shows the selected incident. “Arun collapses” identifies the event before the player starts. The camera, graphics and audio options live in Settings.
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
