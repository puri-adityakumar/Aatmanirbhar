# Monsoon street flood

![The rain-soaked market, flooded road and green school gate](media/monsoon-street.jpg)

The player starts on a raised market forecourt. A submerged auto-rickshaw marks the flooded road ahead. A fallen wire is visible down the western lane. To reach the designated school shelter, cross the unflooded paving, open the green gate, climb both flights and tell the volunteer the road is flooded.

## Safety basis

- The [Nagaland State Disaster Management Authority’s flood guidance](https://nsdma.nagaland.gov.in/page/disaster-safety-tips) advises early movement to higher ground, avoiding drains and fallen lines, and waiting for official clearance before returning. The alert identifies an open shelter. A volunteer reinforces the return rule.
- The [Maharashtra State Disaster Management Authority’s urban flood guidance](https://sdma.maharashtra.gov.in/en/dos-and-donts/) identifies hidden openings and the danger of electrical current in water. Each blocked route gives a different explanation.
- [India Meteorological Department flood guidance](https://mausam.imd.gov.in/mumbai/mcdata/eng_flood.pdf) informed the barrier by the road and the gap between the player and the fallen wire.
- The [US National Weather Service’s guidance during a flood](https://www.weather.gov/safety/flood-during) advises staying out of floodwater on foot and in vehicles. Neither route allows water entry. There is no vehicle, electrical, rescue or real calling action.

The school is a fictional designated shelter with an intact, unflooded approach. In an actual flood, follow local instructions. The model establishes no safe water depth, wire clearance or evacuation deadline.

## Design

The market and shelter use the existing cast and original procedural geometry. The water rises below the paving, with moving wave crests, rain rings and approximate reflections. Eighteen treads and a landing raise the player 2.88 metres. Movement slows on the stairs. The handrails, gate and landing walls constrain movement in either direction.

Practice stops the player on dry ground and allows a change of route. Simulation ends the attempt at either unsafe exit. A successful review records the gate, arrival and local report. Signs, prompts, messages and review text share the selected language. No network service or new asset download is required.

## Playtest

- Run `node --test tests/flood.test.mjs`. The tests cover the two modes at 60 and 120 steps per second, both hazards, sustained input, gate and rail collisions, 21 approaches, backtracking, nine languages, the example route, the volunteer’s reply and localized replay of an outcome.
- Turning at the left school gatepost exposed a 2.37 m jump in the third-person camera in a single 60 Hz frame. Checking clearance as the camera approaches a corner reduced that turn to a maximum of 0.14 m per frame. The regression test covers both posts and the school at 30, 60 and 120 Hz.
- For a repeatable route from spawn without turning, hold D for 2 seconds, W for 2, E for 0.6, W for 7.45 and E for 0.1. Wait 3 seconds for the reply. W alone or A alone for 2.7 seconds exercises a blocked route.
- In an isolated Vite build, Playwright drove Chromium WebGL with keyboard input at 1120 × 672 and emulated touch at 844 × 390. The runs covered both views, Hindi and Bengali playthroughs, a failed Simulation attempt, Practice recovery, reduced motion and all nine sign sets. The first pass exposed duplicate direction signs and repetitive rain rings. A shelter pictogram replaced the second sign, the rings now vary, and the report requires a fresh interaction.
- Five scene reloads with graphics and camera changes returned to the same renderer baseline after disposal. A separate test with a single standard material also left zero geometries and one shared texture.
- For the integrated checks, build the site and standalone file as described in the [README](../README.md#run-locally). Run `node scripts/flood.mjs` and `node scripts/flood.mjs --touch --offline` to try a blocked route, recover in Practice, change language and view, deliver the report and return to the office. Use `npm run test:demos -- --only=flood` for the example route.
- Rain and street noise use local audio. The alert, hazard text and volunteer’s reply can use installed device voices. The reply stays visible during speech with a timeout for a stalled audio callback.
- These are software graphics and emulated input checks. Physical phone performance and native-speaker review remain unverified.
