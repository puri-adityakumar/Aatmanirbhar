import test from "node:test";
import assert from "node:assert/strict";
import {
  advance, beat, idle, nearPatient, patient, start, task, timeOf, walkIn, watching,
} from "../src/game/engine.ts";
import { obstaclesForActors } from "../src/game/direction.ts";
import { summary } from "../src/game/results.ts";
import { en } from "../src/i18n/en.ts";
import durations from "../src/voice-duration.json" with { type: "json" };

// Drive the same public inputs as a player, including release frames between taps.
function drill({ story = "arrest", mode = "simulation", shock = true, fps = 60, ask = true } = {}) {
  const r = start(story, mode, shock);
  const step = (input) => advance(r, { ...idle(), ...input }, 1 / fps, obstaclesForActors(r));
  function play(seconds, input) {
    for (let f = 0; f < Math.round(seconds * fps); f++) step(input);
  }
  function until(done, input = () => ({})) {
    for (let f = 0; f < 25 * fps && r.stage !== "done" && !done(); f++) step(input());
    assert.ok(done(), `Stalled at ${r.stage} / ${task(r)} after ${r.elapsed}s`);
  }
  function taps(action = "press", period = beat) {
    let next = r.elapsed;
    return () => {
      const tap = r.elapsed >= next;
      if (tap) next += period;
      return { [action]: tap };
    };
  }
  function approach() {
    play(0.63, { forward: 1 });
    play(0.3);
    assert.ok(nearPatient(r));
  }
  function check() {
    approach();
    step({ use: true });
    until(() => r.stage === "place");
    step({ use: true });
    assert.equal(r.stage, "press");
  }
  function device() {
    assert.equal(r.stage, "clear");
    step({ use: true });
    until(() => r.stage === (shock ? "shock" : "resume"));
    if (shock) step({ use: true });
    assert.equal(r.stage, "resume");
  }
  if (story === "arrest") until(() => r.stage === "down");
  if (ask) step({ signal: true });
  return { r, step, play, until, taps, approach, check, device };
}

for (const story of ["pain", "arrest"]) {
  test(`${story} | check requires a view of Arun and works again after turning back`, () => {
    const { r, step, play, approach } = drill({ story });
    approach();
    const turn = Math.PI / 0.0032;
    step({ dx: turn });
    assert.equal(task(r), "approach");
    play(0.85, { use: true });
    assert.equal(r.checkedAt, -1);
    const tilt = (r.motor.pitch - 0.62) / 0.0032;
    step({ dx: -turn, dy: tilt });
    assert.equal(watching(r), false);
    play(0.85, { use: true });
    assert.equal(r.checkedAt, -1);
    step({ dy: -tilt });
    assert.equal(task(r), "check");
    play(0.85, { use: true });
    assert.ok(r.checkedAt >= 0);
  });
}

test("watching follows the seated patient and pauses when looking above or below him", () => {
  const { r, step, play, until, approach } = drill({ story: "pain" });
  approach();
  play(0.8, { use: true });
  play(2.5);
  const observed = r.monitored;
  assert.ok(observed > 0);
  for (const pitch of [0.62, -1.3]) {
    step({ dy: (r.motor.pitch - pitch) / 0.0032 });
    play(6);
    assert.equal(r.monitored, observed);
    assert.equal(r.responderAt, -1);
  }
  step({ dy: (r.motor.pitch + 0.45) / 0.0032 });
  until(() => r.stage === "done");
  assert.ok(r.passed);
});

test("repeated interaction taps cannot compress, clear the AED or deliver a shock", () => {
  for (const [fps, period] of [[30, beat], [60, 1.1], [144, beat]]) {
    const { r, step, play, until, taps, approach } = drill({ fps });
    approach();
    until(() => r.elapsed > 21, taps("use", period));
    assert.equal(r.stage, "clear");
    assert.deepEqual(r.pressTimes, []);
    assert.equal(r.clearAt, -1);
    play(1.6);
    step({ use: true });
    assert.equal(r.stage, "analyse");
    const end = r.elapsed + 6;
    until(() => r.elapsed > end, taps("use", period));
    assert.equal(r.stage, "shock");
    assert.equal(timeOf(r, "shock"), undefined);
    play(1.6);
    step({ use: true });
    assert.equal(r.stage, "resume");
    until(() => r.stage === "done", taps("use"));
    assert.deepEqual(r.pressTimes, []);
    assert.equal(r.passed, false);
  }
});

test("Practice lets the learner read both prompts and requires a fresh clear after contact", () => {
  const { r, step, play, until, taps, check } = drill({ mode: "practice" });
  check();
  until(() => r.stage === "clear", taps());
  play(9);
  step({ use: true });
  play(0.7);
  step({ press: true });
  assert.equal(r.stage, "clear");
  step({ use: true });
  assert.equal(r.stage, "analyse", "a legitimate re-clear can be immediate");
  until(() => r.stage === "shock");
  play(9);
  assert.equal(r.responderAt, -1);
  step({ press: true });
  assert.equal(r.clearAt, -1);
  assert.ok(r.contact);
  step({ use: true });
  assert.equal(r.stage, "analyse");
  assert.equal(timeOf(r, "shock"), undefined);
  until(() => r.stage === "shock");
  step({ use: true });
  until(() => r.stage === "handover", taps());
  assert.deepEqual(r.interruptions, []);
  assert.equal(r.history.filter((e) => e.action === "clear").length, 3);
});

for (const shock of [true, false]) {
  test(`${shock ? "shock" : "no shock"} | crew timing is independent of CPR performance`, () => {
    const arrivals = [];
    for (const skip of ["before", "after", "siren", "neither"]) {
      const { r, until, taps, check, device } = drill({ shock });
      check();
      until(() => r.stage === "clear", skip === "before" ? undefined : taps());
      device();
      const decision = r.entered;
      if (skip === "siren") until(() => r.responderAt >= 0, taps());
      until(() => r.stage === "handover", ["siren", "after"].includes(skip) ? undefined : taps());
      arrivals.push(r.elapsed - decision);
      assert.ok(Math.abs(r.elapsed - r.responderAt - walkIn) < 0.02);
      until(() => r.stage === "done");
      assert.equal(r.passed, skip === "neither");
      const hint = { before: "delay", after: "restartSlow", siren: "interrupt" }[skip];
      assert.equal(summary(r, en).hint, hint);
    }
    assert.ok(Math.max(...arrivals) - Math.min(...arrivals) < 0.02);
  });
}

test("severely slow or rapid taps in either phase are flagged even without long pauses", () => {
  for (const [before, after] of [[beat, 1.36], [1.36, beat], [0.25, beat], [beat, 0.25]]) {
    const { r, until, taps, check, device } = drill();
    check();
    until(() => r.stage === "clear", taps("press", before));
    device();
    until(() => r.stage === "handover", taps("press", after));
    assert.deepEqual(r.interruptions, []);
    until(() => r.stage === "done");
    assert.equal(r.passed, false);
    assert.deepEqual(summary(r, en).feedback, ["pace"]);
  }
});

test("Simulation distinguishes a slow start from an omitted call without blocking care", () => {
  for (const [ask, wait, hint] of [[true, 5.5, "delay"], [false, 0, "helped"]]) {
    const { r, play, until, taps, check, device } = drill({ ask });
    check();
    play(wait);
    until(() => r.stage === "clear", taps());
    assert.ok(timeOf(r, "compress") < timeOf(r, "pads"));
    device();
    until(() => r.stage === "handover", taps());
    until(() => r.stage === "done");
    assert.equal(r.passed, false);
    assert.equal(summary(r, en).hint, hint);
  }
});

test("waiting for a translated cue still allows CPR and handover with timing feedback", () => {
  const { r, play, until, taps, check, device } = drill({ shock: false });
  check();
  play(3.4);
  until(() => r.stage === "clear", taps());
  device();
  play(3.6);
  until(() => r.stage === "handover", taps());
  until(() => r.stage === "done");
  assert.ok(r.passed);
  assert.deepEqual(summary(r, en).feedback, ["delay", "restartSlow"]);
});

test("the longest AED restart prompts allow playback delay and reaction at every frame rate", () => {
  for (const fps of [30, 60, 144]) for (const shock of [true, false]) {
    const { r, play, until, taps, check, device } = drill({ shock, fps });
    check();
    until(() => r.stage === "clear", taps());
    device();
    const seconds = Math.max(...Object.values(durations).map((p) => shock ? p.resume : p.noShock));
    play(seconds + 0.5 + 0.2);
    assert.equal(r.responderAt, -1);
    until(() => r.stage === "handover", taps());
    until(() => r.stage === "done");
    assert.ok(r.passed, "Waiting for the AED must not fail a correctly resumed drill");
    assert.ok(timeOf(r, "restartSlow") > 0, "Still report the actual restart delay");
  }
});

test("Mira never says to keep pushing when compressions have not started", () => {
  const { r, step, approach, until } = drill();
  approach();
  step({ use: true });
  until(() => r.stage === "place");
  until(() => r.stage === "clear");
  assert.equal(r.pressTimes.length, 0);
  assert.ok(!r.announcements.includes("pads"));
  assert.ok(r.announcements.includes("clear"));
  assert.ok(timeOf(r, "pads") > 0);
});

test("a very late check from Mira’s side goes around Arun and still allows immediate CPR", () => {
  const { r, step, play, until, approach, taps, device } = drill();
  play(60);
  play(0.4, { side: -1 });
  approach();
  assert.ok(r.motor.x < patient.x);
  step({ use: true });
  until(() => r.stage === "place", () => {
    if (Math.abs(r.motor.x - patient.x) < 0.28) assert.ok(r.motor.z > patient.z + 1.47);
    return {};
  });
  assert.ok(r.motor.x > patient.x);
  step({ use: true });
  until(() => r.stage === "clear", taps());
  assert.ok(timeOf(r, "compress") - timeOf(r, "gasp") < 0.1);
  device();
  until(() => r.stage === "handover", taps());
  until(() => r.stage === "done");
  assert.equal(r.passed, false);
  assert.deepEqual(summary(r, en).feedback, ["delay"]);
});

for (const fps of [30, 60, 144]) {
  test(`arrest | pointer drift preserves the view of the collapse at ${fps} Hz`, () => {
    const r = start("arrest", "practice");
    const frame = (input = {}) => {
      const count = Math.ceil(60 / fps);
      for (let i = 0; i < count; i++)
        advance(r, { ...idle(), ...input, dy: (input.dy ?? 0) / count }, 1 / (count * fps));
    };
    frame({ dy: 1 });
    for (let i = 1; i < 2 * fps; i++) frame();
    for (let i = 0; i < Math.round(0.7 * fps); i++) frame({ forward: 1 });
    for (let i = 0; i < Math.round(0.3 * fps); i++) frame();
    assert.equal(r.manualPitch, false);
    assert.ok(nearPatient(r));
    frame({ use: true });
    assert.equal(r.stage, "check");

    const looking = start("arrest", "practice");
    for (let i = 0; i < 4; i++)
      advance(looking, { ...idle(), dy: 1.5 }, 1 / fps);
    assert.ok(looking.manualPitch, "a deliberate tilt takes over even as small deltas");
  });
}

test("pressing Space across the room cannot count as contact with Arun", () => {
  const r = start("pain", "simulation");
  advance(r, { ...idle(), press: true }, 1 / 60);
  assert.equal(r.stage, "pain");
  assert.equal(timeOf(r, "awake"), undefined);
});

test("one early interaction followed by a released press never strands the AED", () => {
  for (const fps of [30, 60, 144]) {
    const {r, step, play, until, check, taps} = drill({fps});
    check();
    until(() => r.stage === "clear", taps());
    step({use:true});
    play(2.75);
    step({use:true});
    until(() => r.stage === "shock");
    assert.equal(timeOf(r, "shock"), undefined);
    play(0.24);
    step({use:true});
    assert.equal(r.stage, "resume");
    assert.equal(r.history.filter(ev => ev.action === "shock").length, 1);
  }
});

test("practice handover stays on schedule and cannot grant credit for isolated taps", () => {
  for (const shock of [true, false]) for (const [first, last] of [[0,1],[1,1],[2,8],[8,2],[8,8]]) {
    const {r, step, play, until, check, device} = drill({mode:"practice", shock});
    check();
    function compress(count) {
      for(let n = 0; n < count; n++) {
        step({press:true});
        play(beat-1/60);
      }
    }
    compress(first);
    until(() => r.stage === "clear");
    device();
    compress(last);
    until(() => r.stage === "done");
    assert.equal(r.passed, first >= 3 && last >= 3);
    assert.ok(timeOf(r, "handover") > 0);
    if (!r.passed) assert.ok(summary(r, en).hint);
  }
});
