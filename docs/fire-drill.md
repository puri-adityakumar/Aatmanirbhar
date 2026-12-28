# Apartment fire drill

![Crawling toward the flat’s front door during the simulated fire](media/apartment-fire.jpg)

## Safety research

The fictional fire starts in the kitchen of flat 101 at Lotus Court, Bengaluru. The alarm is already sounding. Smoke hangs above the living room, but the front door is cool and the hall and stairs beyond it are clear. This building’s plan calls for evacuation.

- India’s [Directorate General of Fire Services](https://dgfscdhg.gov.in/survival-guide-case-fire) informed the low crawl, door check with the back of the hand, and immediate departure without belongings. The hot kitchen door stays shut.
- The [US Fire Administration escape pictographs](https://www.usfa.fema.gov/gallery/pictographs/escape-planning.html) informed the hand pose, the alternate route for a hot door and the check for smoke before leaving.
- [Delhi Fire Service](https://dfs.delhi.gov.in/dfs/general-information) informed the closing doors, use of stairs, walking pace and outdoor assembly point.
- The [US Fire Administration’s apartment guide](https://www.usfa.fema.gov/downloads/fief/apartment_fire_safety.pdf) distinguishes a clear escape route from being trapped. If heat or smoke blocks escape, keep the door closed, keep smoke out, call for help, give your location and signal from a window. Follow the building plan and emergency responders. This drill models only the clear route.
- The [Ministry of Home Affairs](https://www.mha.gov.in/MHA1/Par2017/pdfs/par2023-pdfs/RS20122023/192.pdf#page=2) confirms that India’s 112 service includes fire response. Reporting the fire and address from outside is simulated locally. No dialler opens and no call is placed.

## Implementation

Movement takes the player past the lift, right through push doors, down two flights and into a courtyard. A neighbour gestures near the green meeting sign. Players can report as soon as they are outside and keep moving. Completion requires both reporting and reaching the meeting area. No one has to fight the fire, wait for a neighbour or re-enter.

Practice warns and allows recovery. Simulation ends on prolonged upright smoke exposure, trying the hot door, pressing the lift button or attempting to return. The review records timed actions. The smoke threshold is a gameplay rule. It cannot estimate survivable exposure.

The pure drill and shared floor plan drive a separate Three.js scene. Instancing, procedural textures, a cached sun shadow and the existing character rigs keep assets local. Signs use pictograms. Menu, action, feedback and review text cover all nine languages.

## Playtest

- Run `node --test tests/fire.test.mjs`. The tests cover both modes, door and call restrictions, early turns, hazards, recovery, language packs and the demonstration. The camera test samples the player, camera and moving door at 30, 60 and 120 Hz.
- The first integrated pass found abrupt changes in camera distance as the doors shut. The camera now checks the opening angle of each door, moves closer before the doorway and follows the player through the courtyard. A separate test turns right just past the threshold while the front door is still open. A call placed at the meeting point stays on screen for confirmation. Arriving during the reply keeps it playing from the same point. A stalled audio callback cannot delay the review indefinitely.
- A temporary Vite harness exercised the module in Chromium with keyboard input at 1152 × 648 in first person and emulated touch at 844 × 390 in third person. Both routes reached a passing review state without browser errors. Camera checks led to fixes for missing walls when looking back, door clearance, stair lighting, floor arrows and alignment at the turn.
- To replay, tap **C**, hold **W** to the front door and tap **E**. Walk into the hall, turn right, follow the green arrows and tap **E** at the push bars. Walk down and outside. Tap **F** and approach the green meeting sign.
- For the integrated checks, build the site and standalone file as described in the [README](../README.md#run-locally). Run `node scripts/fire.mjs` and `node scripts/fire.mjs --touch --offline`. Each checks an unsafe Simulation attempt, Practice recovery, settings changes, a safe evacuation, the timeline and returning to the office. Use `npm run test:demos -- --only=fire` for the example route.
- The ambient mix includes the alarm, fire and street. The alarm recedes outside. Practice reuses a recorded crouch cue. Reporting outside can play the recorded location confirmation. Other warnings have text and optional on-device speech.
- Physical phone performance and native-speaker review remain unverified. Have fluent speakers and a fire safety professional review the drill before formal training use.
