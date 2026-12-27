import test from "node:test";
import assert from "node:assert/strict";
import {
  advance,
  idle,
  isUnder,
  shelterBearing,
  start,
  task,
  tremorStart,
  tremorStop,
} from "../src/game/engine.ts";
import { obstaclesForActors } from "../src/game/direction.ts";
import { summary } from "../src/game/results.ts";
import { en } from "../src/i18n/en.ts";

function drill(mode = "simulation", fps = 60) {
  const r = start("quake", mode);
  const step = (input) => advance(r, { ...idle(), ...input }, 1 / fps, obstaclesForActors(r));
  function play(seconds, input) {
    for (let frame = 0; frame < Math.round(seconds * fps); frame++) step(input);
  }
  function until(condition, input) {
    for (let frame = 0; frame < fps * 22 && !condition() && r.stage !== "done"; frame++)
      step(input);
    assert.ok(condition(), `Stalled at ${r.stage} / ${task(r)} after ${r.elapsed}s`);
  }
  const shake = (input) => until(() => r.stage === "shake", input);
  function cover() {
    step({ crouch: true });
    until(() => r.covered, { forward: 1 });
  }
  return { r, step, play, until, shake, cover };
}

test("Simulation warns once for staying upright and rejects a last-instant hold", () => {
  for (const fps of [30, 60, 144]) {
    const { r, play, until, cover } = drill("simulation", fps);
    play(14.9);
    assert.deepEqual(r.announcements, ["rumble", "quake"]);
    assert.equal(r.cues.filter((cue) => cue === "warning").length, 1);
    assert.deepEqual(summary(r, en).feedback, ["stand"]);
    cover();
    until(() => r.elapsed >= 16.73);
    until(() => r.stage === "done", { use: true });
    assert.ok(r.gripPeak > 0.1 && r.gripPeak < 0.2);
    assert.equal(r.passed, false);
    assert.equal(summary(r, en).hint, "late");
  }
});

for (const mode of ["practice", "simulation"]) {
  test(`${mode} | four seconds of protection after an early drop earns late feedback`, () => {
    const { r, shake, cover, until, step } = drill(mode);
    shake();
    cover();
    until(() => r.elapsed >= tremorStop - 4);
    until(() => r.stage !== "shake", { use: true });
    if (mode === "practice") {
      assert.equal(r.stage, "after");
      step({ signal: true });
      until(() => r.stage === "done");
    }
    assert.equal(r.passed, mode === "practice");
    assert.deepEqual(summary(r, en).feedback, ["late"]);
  });

  for (const hazard of ["glass", "door"]) {
    test(`${mode} | at the ${hazard} when shaking starts, backing away is safe`, () => {
      const { r, step, play, shake } = drill(mode);
      const glass = hazard === "glass";
      if (glass) play(1.75, { side: 1 });
      else {
        play(0.58, { side: -1, sprint: true });
        play(1.5, { forward: 1, sprint: true });
      }
      shake();
      step(); // Pausing to react is not an approach.
      assert.ok(glass ? r.motor.x > 2.44 : r.motor.z < -1.94);
      step({ crouch: true, dx: Math.PI / 2 / 0.0032 });
      const away = glass ? { forward: -1 } : { side: 1 };
      play(0.2, away);
      assert.equal(r.stage, "shake");
      assert.deepEqual(summary(r, en).feedback, []);
      const { x, z } = r.motor;
      assert.ok(glass ? x < 2.7 && x > 2.44 : z > -2.2 && z < -1.94);
      step(glass ? { forward: 1 } : { side: -1 });
      assert.deepEqual([r.motor.x, r.motor.z], [x, z]);
      assert.equal(summary(r, en).hint, hazard);
      assert.equal(r.stage, mode === "practice" ? "shake" : "done");
      if (mode === "practice") {
        play(0.5, away);
        assert.ok(glass ? r.motor.x < 2.44 : r.motor.z > -1.94);
      }
    });
  }
}

test("retreat can start while still coasting toward the window", () => {
  const { r, play, shake, step } = drill();
  play(tremorStart - 1.43);
  shake({ side: 1 });
  const x = r.motor.x;
  assert.ok(x > 2.44 && r.motor.vx > 1);
  step({ side: -1, crouch: true });
  assert.ok(r.motor.x > x);
  play(0.6, { side: -1 });
  assert.ok(r.motor.x < 2.44);
  assert.deepEqual(summary(r, en).feedback, []);
  assert.equal(shelterBearing(r), undefined);
});

test("either sidestep can leave the doorway, but crossing back into it is unsafe", () => {
  for (const fps of [30, 60, 144]) {
    for (const side of [-1, 1]) {
      const { r, play, shake, step } = drill("simulation", fps);
      play(0.58, { side: -1, sprint: true });
      play(1.5, { forward: 1, sprint: true });
      shake();
      step({ crouch: true });
      play(1, { side });
      assert.equal(r.stage, "shake");
      assert.ok(Math.abs(r.motor.x + 1.9) > 0.61);
      play(1, { side: -side });
      assert.equal(r.stage, "done");
      assert.equal(summary(r, en).hint, "door");
    }
  }
});

test("Practice clears grip progress on release and cannot bank an earlier hold", () => {
  const { r, shake, cover, step, until } = drill("practice");
  shake();
  cover();
  until(() => r.elapsed >= tremorStop - 1, { use: true });
  assert.ok(r.progress > 0.8 && r.gripPeak > 8);
  step();
  assert.equal(r.progress, 0);
  assert.equal(r.gripLeg, undefined);
  until(() => r.stage !== "shake", { use: true });
  assert.equal(r.stage, "done");
  assert.equal(r.passed, false);
  assert.deepEqual(summary(r, en).feedback, ["stay"]);
});

test("cover is live from onset through the team check without logging extra shelter actions", () => {
  const { r, step, play, shake, until } = drill();
  step({ crouch: true });
  play(1.8, { forward: 1 });
  shake({ use: true });
  assert.ok(r.covered && r.grip);
  until(() => r.stage === "after", { use: true });
  assert.ok(isUnder(r) && r.covered && !r.grip && !r.latched);
  play(2, { forward: -1 });
  assert.ok(!isUnder(r) && !r.covered);
  assert.equal(task(r), "team");
  step({ signal: true });
  until(() => r.stage === "done");
  assert.equal(r.passed, true);
  assert.deepEqual(r.history.map((event) => event.action), ["drop", "cover", "grip", "checkTeam"]);
});

for (const fixture of ["rear workstation", "side shelf"]) {
  test(`Practice | the cue at the ${fixture} points back to usable shelter`, () => {
    const { r, step, play, shake, until } = drill("practice");
    const rear = fixture === "rear workstation";
    if (!rear) {
      play(0.95, { side: -1 });
      play(0.8, { forward: 1 });
    }
    shake();
    assert.equal(shelterBearing(r), undefined);
    step({ crouch: true, dx: (rear ? Math.PI : -Math.PI / 2) / 0.0032 });
    play(7.4, { forward: 1 });
    assert.equal(r.motor.speed, 0);
    assert.equal(task(r), "crawl");
    assert.equal(r.announcements.filter((id) => id === "crawl").length, 2);
    const turn = shelterBearing(r);
    assert.ok(Math.abs(turn) > Math.PI / 2);
    step({ dx: turn / 0.0032 });
    until(() => r.covered, { forward: 1 });
    assert.ok(isUnder(r));
    assert.equal(shelterBearing(r), undefined);
    until(() => r.stage === "after", { use: true });
  });
}
