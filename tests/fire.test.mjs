import { cameraRig, swing } from "../src/scenarios/fire/view.ts";
import { example } from "../src/scenarios/fire/example.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { advance, read, startDrill } from "../src/scenarios/fire/drill.ts";
import {
  aperture,
  floorAt,
  hall,
  firstStep,
  secondStep,
  tread,
  flight,
  outside,
  meeting,
} from "../src/scenarios/fire/plan.ts";
import { text } from "../src/scenarios/fire/words.ts";
import { languages } from "../src/languages.ts";
import { idle } from "../src/game/engine.ts";

function play(mode = "practice", hz = 60) {
  const state = startDrill(mode);
  const sound = [];
  function press(input, seconds = 1 / hz) {
    for (let n = 0; n < Math.round(seconds * hz); n++) {
      advance(state, { ...idle(), ...input }, 1 / hz, (c) => sound.push(c));
    }
    return read(state, "en");
  }
  return { state, press, sound };
}
const w = { forward: 1 },
  d = { side: 1 },
  e = { use: true };
function toDoor({ press }) {
  press({ crouch: true });
  const frame = press(w, 5);
  assert.equal(frame.actions.use, text.en.front);
  assert.equal(frame.stage, "crawl");
}
function toHall(game) {
  toDoor(game);
  assert.equal(game.press(e).stage, "door");
  game.press({}, 0.65);
  assert.equal(game.press(w, 2.2).stage, "hall");
  assert.ok(Math.abs(game.state.z - hall) < 0.28);
}
function toCourt(game, move = d) {
  const { press } = game;
  assert.equal(press(move, 3.7).actions.use, text.en.push);
  press(e);
  press({}, 0.65);
  assert.equal(press(move, 7.6).stage, "courtyard");
}

test("fire drill can be completed entirely with directional keys and distinct single presses", () => {
  for (const hz of [60, 120]) {
    const game = play("simulation", hz);
    toHall(game);
    toCourt(game);
    assert.equal(game.press({ call: true }).result, undefined);
    const { result } = game.press(d, 5.5);
    assert.equal(result.passed, true);
    assert.ok(game.state.x > meeting - 2.05);
    assert.deepEqual(
      result.events.map((e) => e.label),
      ["low", "checked", "closed", "stairs", "out", "reported", "met"].map((k) => text.en[k]),
    );
    assert.equal(game.sound.filter((c) => c === "phone").length, 1);
    assert.equal(game.sound.at(-1), "complete");
    const end = structuredClone(game.state);
    game.press({ ...w, use: true, call: true }, 1);
    assert.deepEqual(game.state, end);
  }
});

test("a right turn and forward motion also work, including reporting at the meeting point", () => {
  const game = play();
  toHall(game);
  game.press({ dx: Math.PI / 2 / 0.0032 });
  toCourt(game, w);
  const courtyard = game.press(w, 4.2);
  assert.equal(courtyard.result, undefined);
  assert.equal(courtyard.direction, undefined);
  const call = game.press({ call: true });
  assert.equal(call.result, undefined);
  assert.equal(call.speech, "connected");
  assert.equal(call.message, text.en.reported);
  assert.equal(game.press(w, 1.4).result, undefined);
  assert.equal(game.press({}, 1.6).result.passed, true);
});

test("arriving during a long call keeps the caption without replaying the reply", () => {
  const game = play();
  toHall(game);
  toCourt(game);
  game.press(d, 1.8);
  assert.equal(game.press({ call: true }).speech, "connected");
  assert.equal(game.press({}, 2.9).speech, undefined);
  for (let i = 0; i < 240 && !game.state.met; i++) {
    advance(game.state, { ...idle(), ...d }, 1 / 60, () => {}, true);
  }
  const frame = read(game.state, "hi");
  assert.ok(game.state.met && !game.state.done);
  assert.equal(frame.message, text.hi.reported);
  assert.equal(frame.speech, undefined);
});

test("standing in smoke, the hot kitchen door, lift and turning back have recoverable practice consequences", () => {
  for (const mode of ["practice", "simulation"]) {
    for (const key of ["smoke", "hot", "lift", "return"]) {
      const game = play(mode);
      const { press, state } = game;
      if (key === "smoke") press(w, 3.1);
      if (key === "hot") {
        toDoor(game);
        press({ side: -1 }, 2);
        press(e);
      }
      if (key === "lift") {
        toHall(game);
        press(w, 1);
        press(e);
      }
      if (key === "return") {
        toHall(game);
        toCourt(game);
        press({ side: -1 }, 2);
      }
      const frame = read(state, "en");
      assert.equal(frame.message, text.en[key]);
      assert.equal(frame.danger, true);
      assert.equal(state.done, mode === "simulation");
      if (mode === "simulation") {
        assert.equal(frame.result.passed, false);
        assert.equal(frame.result.feedback, text.en[key]);
      } else {
        if (key === "smoke" || key === "hot") {
          if (key === "hot") press(d, 2);
          press(w, 1);
          press(e);
          press({}, 0.65);
          press(w, 2.2);
        }
        if (key === "lift") press({ forward: -1 }, 1);
        if (key !== "return") toCourt(game);
        press({ call: true });
        assert.equal(press(d, 5.5).result.passed, true);
      }
    }
  }
});

test("closed doors stop motion, early calls do nothing and holding use does not activate a second door", () => {
  const game = play();
  const { press, state } = game;
  toDoor(game);
  press({ ...w, call: true, sprint: true }, 2);
  assert.ok(state.z > 0);
  assert.equal(state.reported, false);
  press(e);
  press({ ...e, ...w }, 2.4);
  press({ ...e, ...d }, 6);
  assert.ok(state.x < 7);
  assert.equal(state.stairsOpened, -1);
  assert.equal(state.stairsEntered, -1);
  assert.equal(state.low, false);
});

test("two nine-step flights descend one level, with flat landings", () => {
  assert.equal(Math.abs(floorAt(firstStep)), 0);
  assert.ok(Math.abs(floorAt(firstStep + flight * tread) + 1.5) < 1e-6);
  assert.equal(floorAt(secondStep), -1.5);
  assert.equal(floorAt(outside), -3);
});

test("all nine locales have full, script-local copy. Reading the live frame is pure", () => {
  const game = play();
  toHall(game);
  const frozen = structuredClone(game.state);
  assert.deepEqual(Object.keys(text).sort(), Object.keys(languages).sort());
  for (const [language, words] of Object.entries(text)) {
    assert.deepEqual(Object.keys(words).sort(), Object.keys(text.en).sort());
    for (const value of Object.values(words)) {
      assert.ok(value.trim());
      if (language !== "en") assert.doesNotMatch(value, /[a-z]/i);
    }
    assert.equal(read(game.state, language).objective, words.follow);
  }
  assert.deepEqual(game.state, frozen);
});

test("touch players can follow the end wall, line up with the stairs and hear outdoor ambience only after leaving", () => {
  const game = play();
  const { press, state } = game;
  toHall(game);
  const atLift = press(w, 2.5);
  assert.equal(atLift.actions.use, text.en.button);
  assert.equal(atLift.outside, false);
  assert.equal(press(d, 4).actions.use, text.en.push);
  assert.ok(Math.abs(state.z - hall) < 0.05);
  press(e);
  const stairs = press(d, 4.5);
  assert.equal(stairs.stage, "stairs");
  assert.equal(stairs.outside, false);
  assert.equal(stairs.actions.call, undefined);
  const courtyard = press(d, 4);
  assert.equal(courtyard.outside, true);
  assert.equal(courtyard.actions.call, text.en.call);
  press({ call: true });
  assert.equal(press(d, 5).result.passed, true);
});

test("the alarm is localised, simulation omits the practice bearing, and inputs at zero dt do nothing", () => {
  const { state, sound } = play("simulation");
  const initial = structuredClone(state);
  advance(state, { ...idle(), ...w, crouch: true, call: true }, 0, (c) => sound.push(c));
  assert.deepEqual(state, initial);
  assert.deepEqual(sound, []);
  for (const lang of Object.keys(languages)) {
    const frame = read(state, lang);
    assert.equal(frame.message, text[lang].alarm);
    assert.equal(frame.actions.crouch, text[lang].crouch);
    assert.equal(frame.objective, undefined);
    assert.equal(frame.direction, undefined);
  }
});

test("an immediate side step just beyond the jamb also clears the flat", () => {
  const game = play();
  toDoor(game);
  game.press(e);
  game.press({}, 0.65);
  game.press(w, 1.15);
  assert.equal(game.press(d, 1.3).stage, "hall");
  assert.equal(game.state.low, false);
  assert.equal(game.press(d, 3.4).actions.use, text.en.push);
});

test("Show me completes the safe fire route at different frame rates using regular inputs", () => {
  for (const hz of [60, 90, 120, 144, 165]) {
    const run = startDrill("practice");
    const cues = [];
    let at = 0;
    for (let frame = 0; at < 36 && !read(run, "en").result; frame++) {
      const dt = Math.min(1 / 60, (frame % 7 === 0 ? 0.56 : 1) / hz);
      advance(run, example(at, dt), dt, (cue) => cues.push(cue));
      at += dt;
    }
    const state = read(run, "en");
    assert.ok(state.result?.passed, hz + " Hz, stopped at " + state.stage);
    assert.ok(!cues.includes("warning"), "the demo cannot use an unsafe shortcut");
  }
});

test("the front door clears both cameras and the third-person player stays in frame", () => {
  for (const hz of [30, 60, 120]) {
    for (const third of [false, true]) {
      const rig = cameraRig();
      rig.camera.aspect = 16 / 9;
      const state = startDrill("practice");
      let last;
      for (let f = 0; f < hz * 35 && !state.done; f++) {
        const substeps = Math.max(1, 60 / hz),
          dt = 1 / hz / substeps;
        for (let k = 0; k < substeps; k++) advance(state, example(f / hz + k * dt, dt), dt, () => {});
        const visible = rig.pose(state, third, false, 1 / hz);
        const point = rig.camera.position;
        assert.equal(visible, third, "unexpected change of view at " + f / hz);
        if (last) assert.ok(point.distanceTo(last) < 7 / hz, "camera jumped at " + f / hz);
        last = point.clone();
        const angle = (swing(state.elapsed, state.flatOpened, state.flatClosing, 0.27) * Math.PI) / 2;
        const x = point.x + aperture;
        const across = x * Math.cos(angle) - point.z * Math.sin(angle);
        const normal = x * Math.sin(angle) + point.z * Math.cos(angle);
        const clearance = Math.hypot(normal, Math.max(0, -across, across - 2 * aperture));
        assert.ok(clearance > 0.1, "door crossed the near plane at " + f / hz);
      }
      assert.equal(state.done, true);
    }
  }
});

test("the lift has a collision surface and the call waits for a bounded reply", () => {
  const game = play();
  toHall(game);
  game.press(w, 2);
  for (let j = 0; j < 36; j++) {
    game.press(d);
    assert.ok(game.state.z > -4.06);
  }
  const ending = play();
  toHall(ending);
  toCourt(ending);
  ending.press(d, 4.2);
  ending.press({ call: true });
  for (let i = 0; i < 210; i++) advance(ending.state, idle(), 1 / 60, () => {}, true);
  assert.equal(ending.state.done, false);
  assert.equal(read(ending.state, "bn").message, text.bn.reported);
  for (let i = 0; i < 125; i++) advance(ending.state, idle(), 1 / 60, () => {}, true);
  assert.ok(read(ending.state, "bn").result.passed);
  assert.equal(ending.state.events.filter((e) => e.key === "met").length, 1);
});

test("third-person turns stay smooth beside furniture, the open door and the assembly sign", () => {
  for (const hz of [30, 60, 120]) {
    for (const around of [
      { x: 0.6, z: 2.8, low: true },
      { x: 0, z: 0.078, low: true, flatOpened: 0, elapsed: 1.4 },
      { x: 26.52, z: hall, outdoors: true },
      { x: 27.6, z: -2.3, outdoors: true },
    ]) {
      const s = { ...startDrill("practice"), ...around };
      const { camera, pose } = cameraRig();
      camera.aspect = 16 / 9;
      for (let n = 0; n < hz; n++) pose(s, true, false, 1 / hz);
      const previous = camera.position.clone();
      for (let n = 1; n < 3 * hz; n++) {
        s.yaw = (2.25 * n) / hz;
        pose(s, true, false, 1 / hz);
        const step = previous.distanceTo(camera.position);
        assert.ok(step < 11 / hz, "camera jumped " + step + " m near " + s.x + ", " + s.z);
        previous.copy(camera.position);
      }
    }
  }
});

test("an early right turn keeps the open apartment door behind both cameras", () => {
  for (const hz of [30, 60, 120]) {
    const game = play("practice", hz);
    toDoor(game);
    game.press(e);
    game.press({}, 0.65);
    game.press(w, 1.6);
    const s = game.state;
    assert.equal(read(s, "en").stage, "hall");
    assert.equal(s.flatClosing, -1);
    const first = cameraRig(),
      third = cameraRig();
    for (let n = 0; n < 2 * hz; n++) {
      game.press(n < 0.7 * hz ? { turn: 1 } : {});
      for (const rig of [first, third]) {
        rig.pose(s, rig === third, false, 1 / hz);
        // The open panel extends from the left hinge to z = -1.6.
        // Both eyes and the camera arm must stay on the player's side.
        const point = rig.camera.position;
        if (point.z >= -2 * aperture && point.z <= 0)
          assert.ok(point.x > -aperture + 0.1, "open door blocked the camera at x = " + point.x);
      }
    }
  }
});

test("the player cannot step sideways through the open apartment door", () => {
  const game = play();
  toDoor(game);
  game.press(e);
  game.press({}, 0.65);
  game.press(w, 1.6);
  game.press({ side: -1 }, 1);
  assert.ok(game.state.x > -aperture + 0.26);
  game.press(w, 1.2);
  assert.ok(game.state.flatClosing >= 0);
  game.press(d, 0.8);
  assert.ok(game.state.x > 0);
});
