import test from "node:test";
import assert from "node:assert/strict";
import {
  advance,
  idle,
  nearPatient,
  patient,
  patientBearing,
  start,
  task,
} from "../src/game/engine.ts";
import { obstaclesForActors } from "../src/game/direction.ts";

function drill(story = "arrest", mode = "practice", fps = 60) {
  const r = start(story, mode);
  function frame(input = {}) {
    // The game splits both the frame time and look deltas on slower displays.
    const count = Math.ceil(60 / fps);
    const actors = obstaclesForActors(r);
    const i = { ...idle(), ...input };
    i.dx /= count;
    i.dy /= count;
    for (let n = 0; n < count; n++) advance(r, i, 1 / (count * fps), actors);
  }
  function play(seconds, input) {
    for (let n = 0; n < Math.round(seconds * fps); n++) frame(input);
  }
  return { r, frame, play };
}

for (const fps of [30, 60, 144]) {
  test(`a small look before the fall still lets the player check Arun at ${fps} Hz`, () => {
    for (const dy of [4, 5, -5, 12.5]) {
      const { r, frame, play } = drill("arrest", "practice", fps);
      frame({ dy });
      play(2);
      assert.equal(nearPatient(r), false, "still out of reach");
      assert.equal(patientBearing(r), undefined, "only distance blocks the check");
      play(1, { forward: 1 });
      assert.equal(task(r), "check", `look delta ${dy}`);
      play(0.3);
      assert.ok(Math.hypot(patient.x - r.motor.x, patient.z - r.motor.z) < 0.65);
      assert.ok(nearPatient(r), "still able to check after coasting to a stop");
      assert.equal(r.checkedAt, -1);
      frame({ use: true });
      assert.equal(r.stage, "check");
    }
  });
}

test("a sustained tilt stays manual through the fall and walking, even in small steps", () => {
  for (const mode of ["practice", "simulation"]) {
    const { r, frame, play } = drill("arrest", mode);
    play(0.5, { dy: -1.5 });
    const { pitch, yaw } = r.motor;
    play(2);
    play(1, { forward: 1 });
    play(0.3, { use: true });
    assert.equal(r.motor.pitch, pitch);
    assert.equal(r.motor.yaw, yaw);
    assert.equal(r.checkedAt, -1);
    assert.equal(patientBearing(r), mode === "practice" ? "down" : undefined);
    frame({ dy: 320 });
    assert.equal(task(r), "check");
    assert.equal(patientBearing(r), undefined);
    frame({ use: true });
    assert.equal(r.stage, "check");
    assert.equal(patientBearing(r), undefined);
  }
});

test("practice points around the shorter side before suggesting a tilt", () => {
  const { r, frame, play } = drill();
  const turn = Math.PI / 2 / 0.0032;
  frame({ dx: 3 * turn, dy: -200 });
  assert.equal(patientBearing(r), undefined, "still witnessing the fall");
  play(2);
  assert.equal(patientBearing(r), "right");
  frame({ dx: 2 * turn });
  assert.equal(patientBearing(r), "left");
  frame({ dx: -turn });
  const before = structuredClone(r);
  assert.equal(patientBearing(r), "down");
  assert.deepEqual(r, before);
});

test("practice uses the same view for checking and monitoring the seated patient", () => {
  const { r, frame, play } = drill("pain");
  frame({ dy: 400 });
  assert.equal(patientBearing(r), undefined, "dial first");
  frame({ call: true });
  play(0.65, { forward: 1 });
  play(0.8, { use: true });
  assert.equal(r.checkedAt, -1);
  assert.equal(patientBearing(r), "up");
  frame({ dy: -300 });
  play(0.8, { use: true });
  frame({ dy: 300 });
  assert.equal(task(r), "guide");
  assert.equal(patientBearing(r), undefined);
  frame({ signal: true });
  play(3);
  assert.ok(r.restAt >= 0);
  assert.equal(task(r), "monitor");
  assert.equal(patientBearing(r), "up");
  assert.equal(r.monitored, 0);
  frame({ dy: -300 });
  assert.equal(patientBearing(r), undefined);
  assert.ok(r.monitored > 0);
});
