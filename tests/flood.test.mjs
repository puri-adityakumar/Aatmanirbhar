import { PerspectiveCamera } from "three";
import { cameraRig } from "../src/scenarios/flood/camera.ts";
import { example } from "../src/scenarios/flood/example.ts";
import assert from "node:assert/strict";
import test from "node:test";
import { idle } from "../src/game/engine.ts";
import { languages } from "../src/languages.ts";
import {
  advance,
  elevation,
  read,
  stairs,
  start,
  terrace,
  top,
  volunteer,
} from "../src/scenarios/flood/drill.ts";
import { copy } from "../src/scenarios/flood/text.ts";

const forward = { forward: 1 },
  right = { side: 1 },
  use = { use: true };
function play(mode = "practice", hz = 60) {
  const s = start(mode);
  const cues = [];
  function hold(seconds, keys = {}) {
    const input = { ...idle(), ...keys };
    for (let i = 0; i < Math.round(seconds * hz); i++) advance(s, input, 1 / hz, (id) => cues.push(id));
    return read(s, "en");
  }
  return { s, hold, cues };
}

test("the two flights rise continuously with a level intermediate landing", () => {
  const flight = stairs.count * stairs.run;
  assert.equal(elevation(7), 0);
  assert.equal(elevation(stairs.foot), 0);
  assert.equal(elevation(stairs.foot - flight - stairs.landing / 2), terrace / 2);
  assert.ok(Math.abs(elevation(top) - terrace) < 1e-10 && terrace > 2.8);
  assert.equal(elevation(volunteer.z), terrace);
  for (let z = 7; z > -11; z -= 0.01) {
    const rise = elevation(z - 0.01) - elevation(z);
    assert.ok(rise >= 0 && rise < 0.005);
  }
});

for (const mode of ["practice", "simulation"]) {
  for (const hz of [60, 120]) {
    test(`dry route to a local report in ${mode} at ${hz} Hz`, () => {
      const { s, hold, cues } = play(mode, hz);
      const initial = hold(0.1, { use: true, call: true, signal: true });
      assert.equal(initial.stage, "route");
      assert.equal(Boolean(initial.objective), mode === "practice");
      assert.equal(initial.direction, mode === "practice" ? "right" : undefined);
      assert.deepEqual(initial.actions, {});
      hold(2, right);
      assert.equal(hold(2, forward).actions.use, copy.en.open);
      assert.equal(hold(0.6, use).stage, "climb");
      hold(3.6, forward);
      assert.ok(elevation(s.z) > 1 && elevation(s.z) < 2);
      assert.equal(hold(3.85, forward).actions.use, copy.en.tell);
      assert.equal(hold(0.1, use).stage, "reply");
      const { result } = hold(2.9);
      assert.ok(result.passed);
      assert.deepEqual(
        result.events.map((e) => e.label),
        [copy.en.opened, copy.en.arrived, copy.en.reported],
      );
      assert.ok(result.events.every((e, i, all) => e.at > (all[i - 1]?.at ?? 0)));
      assert.ok(cues.includes("step") && cues.includes("grab") && !cues.includes("phone"));
      assert.deepEqual(hold(4, forward).result, result);
    });
  }
}

for (const [hazard, input, coordinate, edge] of [
  ["road", forward, "z", 2.32],
  ["wire", { side: -1 }, "x", -4.72],
]) {
  test(`Simulation stops at the dry edge for ${hazard} and freezes the outcome`, () => {
    const { s, hold, cues } = play("simulation");
    const frame = hold(3, { ...input, sprint: true });
    assert.equal(s[coordinate], edge);
    assert.equal(frame.result.passed, false);
    assert.equal(frame.result.feedback, copy.en[hazard]);
    assert.equal(cues.filter((c) => c === "warning").length, 1);
    const frozen = structuredClone(s);
    hold(2, use);
    assert.deepEqual(s, frozen);
  });

  test(`Practice handles sustained ${hazard} input once and permits recovery`, () => {
    const { s, hold, cues } = play();
    assert.equal(hold(10, input).danger, true);
    assert.equal(s[coordinate], edge);
    assert.equal(cues.filter((c) => c === "warning").length, 1);
    hold((stairs.x - s.x) / 1.85, right);
    if (hazard === "wire") hold(2, forward);
    assert.equal(hold(0.6, use).danger, false);
    assert.equal(hold(7.45, forward).stage, "report");
    hold(0.1, use);
    const { result } = hold(3);
    assert.ok(result.passed && result.events.length === 4);
    assert.equal(s.events[0].key, hazard);
  });
}

test("no bypass at the gate or rails, and a held interaction cannot submit a second action", () => {
  const { s, hold } = play();
  hold(2, right);
  hold(6, { ...forward, sprint: true });
  assert.equal(s.z, 2.32);
  assert.equal(s.opened, false);
  hold(0.6, use);
  hold(2, { ...forward, ...use });
  hold(2, { side: -1, ...use });
  assert.ok(s.x > stairs.x - stairs.width / 2);
  hold(2, { ...right, ...use });
  assert.ok(s.x < stairs.x + stairs.width / 2);
  hold(6, { ...forward, ...use });
  assert.equal(s.reportAt, undefined);
  hold(0.6, { side: -1 });
  assert.equal(hold(0.1, use).stage, "reply");
});

test("turn and touch look share yaw, diagonal movement stays normalized", () => {
  const { s, hold } = play();
  const a = Math.PI / 2;
  hold(1 / 60, { dx: a / 0.0032, dy: -9999 });
  assert.ok(s.pitch < Math.PI / 2 && s.pitch > 0);
  hold(1, forward);
  assert.ok(Math.abs(s.x - 1.85) < 1e-8 && s.z === 7);
  hold(a / 2.25, { turn: -1 });
  assert.ok(Math.abs(s.yaw) < 0.02);
  const { x, z } = s;
  hold(1, { side: 1, forward: 1 });
  assert.ok(Math.abs(Math.hypot(s.x - x, s.z - z) - 1.85) < 1e-8);
});

test("all menu, sign, action, hazard and review strings are local and read() is pure", () => {
  const { s, hold } = play("simulation");
  hold(3, forward);
  const before = structuredClone(s);
  assert.deepEqual(Object.keys(copy).sort(), Object.keys(languages).sort());
  for (const lang of Object.keys(languages)) {
    assert.deepEqual(Object.keys(copy[lang]).sort(), Object.keys(copy.en).sort());
    for (const line of Object.values(copy[lang])) {
      assert.ok(line.trim());
      if (lang !== "en") assert.doesNotMatch(line, /[a-z]/i);
    }
    assert.equal(read(s, lang).result.feedback, copy[lang].road);
    assert.deepEqual(s, before);
  }
});

test("every approach across the gate reaches the terrace without touching a hazard", () => {
  for (let x = 2.08; x < 5.32; x += 0.16) {
    const { s, hold } = play("simulation", 120);
    hold(x / 1.85, right);
    hold(2.6, forward);
    assert.equal(hold(0.6, use).stage, "climb");
    hold(6.15, forward);
    assert.ok(s.z < top && s.arrived && !s.finished);
    hold(Math.abs(volunteer.x - s.x) / 1.85, { side: Math.sign(volunteer.x - s.x) });
    assert.equal(hold(0.72, forward).stage, "report");
    hold(0.1, use);
    assert.ok(hold(3).result?.passed);
  }
});

test("walking back down the stairs never jumps from a landing into the water", () => {
  const { s, hold } = play("simulation");
  hold(2, right);
  hold(2, forward);
  hold(0.6, use);
  hold(7, forward);
  hold(3, right);
  hold(4, { forward: -1 });
  assert.ok(s.z < top && elevation(s.z) === terrace);
  hold(3, { side: -1 });
  hold(7, { forward: -1 });
  assert.ok(s.z > stairs.gate && elevation(s.z) === 0);
  assert.equal(s.finished, undefined);
});

test("Show me completes the safe flood route at different frame rates using regular inputs", () => {
  for (const hz of [60, 90, 120, 144, 165]) {
    const run = start("practice");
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

test("a volunteer’s localized reply can finish without an indefinite wait for a speech event", () => {
  const { s, hold } = play();
  hold(2, right);
  hold(2, forward);
  hold(0.6, use);
  hold(7.45, forward);
  hold(0.1, use);
  const spoken = () => advance(s, idle(), 1 / 60, () => {}, true);
  for (let n = 0; n < 240; n++) spoken();
  const answer = read(s, "bn");
  assert.equal(answer.stage, "reply");
  assert.equal(answer.message, copy.bn.reply);
  assert.equal(answer.speaker, copy.bn.volunteer);
  assert.equal(answer.speech, "message");
  for (let n = 0; n < 180; n++) spoken();
  assert.ok(read(s, "bn").result.passed);
});

test("a turn past the gate posts or school columns retracts the camera before a collision", () => {
  for (const hz of [30, 60, 120]) {
    for (const [x, z] of [
      [1.3, 3.6],
      [5.32, 3.6],
      [2.3, 1.75],
      [2.2, -10.3],
    ]) {
      const camera = new PerspectiveCamera(67, 16 / 9, 0.022, 60);
      const frame = cameraRig(camera);
      const s = { ...start("practice"), x, z, opened: true, gate: 1 };
      frame(s, true, false, 0);
      const previous = camera.position.clone();
      for (let n = 1; n < 3.2 * hz; n++) {
        s.yaw = (2.25 * n) / hz;
        frame(s, true, false, 1 / hz);
        const step = previous.distanceTo(camera.position);
        assert.ok(
          step < 10 / hz,
          "camera jumped " + step + " m beside " + x + ", " + z + " at " + hz + " Hz",
        );
        previous.copy(camera.position);
      }
    }
  }
});

test("both shoulders clear the open gate and the climb stays in third person", () => {
  for (const x of [2.05, stairs.x, 5.32]) {
    const s = { ...start("simulation"), x, opened: true, gate: 1 };
    const camera = new PerspectiveCamera(67, 16 / 9, 0.022, 60);
    const frame = cameraRig(camera);
    frame(s, true, false, 0);
    const previous = camera.position.clone();
    const input = { ...idle(), forward: 1 };
    for (let n = 0; n < 9 * 60; n++) {
      advance(s, input, 1 / 60, () => {});
      assert.ok(frame(s, true, false, 1 / 60), "avatar disappeared on the way up");
      assert.ok(camera.position.distanceTo(previous) < 0.17);
      if (Math.abs(s.z - stairs.gate) < 0.1) {
        assert.ok(s.x >= 2.05 && s.x <= 5.12);
      }
      previous.copy(camera.position);
    }
    assert.ok(s.arrived);
  }
});
