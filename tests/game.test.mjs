import test from "node:test";
import assert from "node:assert/strict";
import { PerspectiveCamera } from "three";
import {
  advance,
  beat,
  canCall,
  canSignal,
  compressing,
  deviceOnFloor,
  focus,
  goodIntervals,
  idle,
  isUnder,
  motionControls,
  nearPatient,
  obstacles,
  padsAttached,
  patient,
  quakeAmount,
  rhythm,
  start,
  task,
  timeOf,
  tremorStart,
  tremorStop,
  watching,
} from "../src/game/engine.ts";
import { arunAt, medicAt, miraAt, obstaclesForActors, playerAt } from "../src/game/direction.ts";
import { canStand, createCameraRig } from "../src/motion/index.ts";

// Drive only public inputs. One-shot actions last one frame, held inputs are repeated.
// Bound every wait so an unreachable stage fails with the last playable objective.
const dt = 1 / 60;
const step = (r, input) => advance(r, { ...idle(), ...input }, dt, obstaclesForActors(r));
const actions = (r) => r.history.map((event) => event.action);
function play(r, seconds, input) {
  for (let frame = 0; frame < Math.round(seconds / dt); frame++) step(r, input);
}
function until(r, predicate, seconds, input) {
  for (let frame = 0; frame < Math.ceil(seconds / dt) && !predicate(r); frame++) {
    if (r.stage === "done") break;
    step(r, input);
  }
  assert.ok(
    predicate(r),
    `${r.story} stalled at ${r.stage} (${task(r)}) after ${r.elapsed.toFixed(2)}s: ${actions(r)}`,
  );
}
const stage = (r, target, seconds, input) =>
  until(r, (run) => run.stage === target, seconds, input);

function finish(r, passed = true) {
  assert.equal(r.stage, "handover");
  assert.equal(motionControls(r), false);
  assert.equal(r.passed, false);
  if (r.story !== "quake") {
    assert.equal(
      medicAt(r).pose,
      r.story === "pain" ? "crouch" : r.elapsed - r.entered > 0.31 ? "compress" : "check",
      "crew already at the patient before CPR stops",
    );
    play(r, 2, { press: true, forward: 1 });
    assert.equal(medicAt(r).pose, r.story === "pain" ? "crouch" : "compress");
    if (r.story === "arrest") assert.equal(medicAt(r).amount, arunAt(r).compression);
  }
  stage(r, "done", 5);
  assert.equal(r.passed, passed);
  const result = structuredClone(r);
  step(r, { use: true, press: true, signal: true, call: true, forward: 1 });
  assert.deepEqual(r, result);
}

function blocked(r, action, retryStage) {
  const last = r.history.at(-1);
  assert.equal(last.action, action);
  assert.equal(last.correct, false);
  assert.equal(r.passed, false);
  if (r.mode === "simulation") {
    assert.equal(r.stage, "done");
    assert.equal(motionControls(r), false);
  } else {
    assert.equal(r.stage, retryStage);
    assert.ok(r.cues.includes("warning"));
    assert.ok(r.hint);
  }
}

function shaking(mode) {
  const r = start("quake", mode);
  assert.equal(task(r), "explore");
  assert.equal(quakeAmount(r), 0);
  stage(r, "shake", tremorStart + 0.1);
  assert.equal(r.speech.id, "quake");
  assert.equal(miraAt(r).pose, "brace");
  return r;
}

function shelter(mode) {
  const r = shaking(mode);
  step(r, { crouch: true });
  assert.equal(task(r), "crawl");
  until(r, isUnder, 3, { forward: 1 });
  assert.equal(canStand(r.motor), false);
  assert.equal(task(r), "hold");
  play(r, 1, { forward: 1 });
  assert.ok(isUnder(r), "holding forward should brake under cover");
  step(r, { use: true });
  assert.equal(task(r), "holding");
  return r;
}

for (const mode of ["practice", "simulation"]) {
  test(`${mode} | hold through the tremor, then actively check both coworkers`, () => {
    const r = shelter(mode);
    play(r, 4, { use: true, forward: 1, signal: true });
    assert.ok(quakeAmount(r) > 0 && isUnder(r));
    assert.deepEqual([miraAt(r).pose, arunAt(r).pose], ["shelter", "shelter"]);
    assert.ok(r.progress > 0 && r.progress < 1);
    assert.deepEqual(actions(r), ["drop", "cover", "grip"]);
    stage(r, "after", tremorStop, { use: true });
    assert.ok(Math.abs(r.elapsed - tremorStop) <= dt);
    assert.equal(quakeAmount(r), 0);
    assert.equal(r.speech.id, "quiet");
    play(r, 2, { use: true });
    assert.equal(task(r), "team", "held grip must not confirm the check");
    assert.equal(miraAt(r).pose, "crouch");
    step(r);
    step(r, mode === "practice" ? { signal: true } : { use: true });
    assert.equal(r.speech.id, "safe");
    assert.equal(actions(r).at(-1), "checkTeam");
    finish(r);
  });

  test(`${mode} | a doorway and the window are hazardous only on approach`, () => {
    const door = shaking(mode);
    play(door, 0.58, { side: -1, sprint: true });
    assert.deepEqual(actions(door), []);
    play(door, 1.5, { forward: 1, sprint: true });
    blocked(door, "door", "shake");
    const glass = shaking(mode);
    play(glass, 1, { side: 1, sprint: true });
    blocked(glass, "glass", "shake");
    assert.ok(glass.motor.x <= 2.44);
    assert.ok(door.motor.z >= -1.94);
  });

  test(`${mode} | standing, backing out or releasing the grip early interrupts shelter`, () => {
    const stand = shelter(mode);
    step(stand, { crouch: true });
    blocked(stand, "stand", "shake");
    assert.ok(isUnder(stand));

    const leave = shaking(mode);
    step(leave, { crouch: true });
    until(leave, isUnder, 3, { forward: 1 });
    play(leave, 0.4, { forward: -1 });
    blocked(leave, "stay", "shake");
    assert.ok(isUnder(leave));

    const release = shelter(mode);
    play(release, 1, { use: true });
    step(release);
    blocked(release, "stay", "shake");
    assert.equal(release.grip, false);
    if (mode === "practice") {
      stage(release, "after", tremorStop, { use: true });
      step(release, { signal: true });
      finish(release);
    }
  });
}

test("gripping from spawn never substitutes for cover, even if already crouched", () => {
  const r = start("quake", "practice");
  step(r, { crouch: true });
  stage(r, "done", tremorStop + 0.1, { use: true });
  assert.deepEqual(actions(r), ["drop", "late"]);
  assert.equal(r.passed, false);
  assert.ok(Math.abs(timeOf(r, "drop") - tremorStart) <= dt);
});

test("walking to the desk is insufficient and a last-frame grip misses the tremor", () => {
  const r = shaking("simulation");
  play(r, 1.2, { forward: 1, use: true });
  assert.equal(task(r), "getLow");
  assert.equal(timeOf(r, "grip"), undefined);
  step(r, { crouch: true });
  until(r, isUnder, 1, { forward: 1 });
  until(r, (run) => run.elapsed >= tremorStop - 0.06, tremorStop);
  stage(r, "done", 0.2, { use: true });
  assert.equal(r.passed, false);
  assert.equal(actions(r).at(-1), "late");
});

function approach(r, left = false) {
  assert.equal(nearPatient(r), false);
  if (left) play(r, 0.4, { side: -1 });
  play(r, 0.63, { forward: 1 });
  assert.ok(r.steps > 0.7 && r.motor.speed > 0);
  play(r, 0.3);
  assert.ok(nearPatient(r));
}

function checkPain(r) {
  play(r, 0.4, { use: true });
  assert.ok(r.progress > 0 && r.progress < 1);
  step(r);
  assert.equal(r.progress, 0);
  assert.equal(r.checkedAt, -1);
  until(r, (run) => run.checkedAt >= 0, 1, { use: true });
  assert.equal(r.speech.id, "answer");
  play(r, 2.2);
  assert.equal(arunAt(r).pose, "rest");
}

test("chest pressure | delegate immediately, approach, offer help and monitor until takeover", () => {
  const r = start("pain", "simulation");
  assert.equal(r.speech.id, "pressure");
  assert.equal(task(r), "dial");
  step(r, { signal: true });
  assert.equal(miraAt(r).pose, "phone");
  assert.equal(playerAt(r).pose, "point");
  assert.ok(r.miraCalled && r.calledByPlayer);
  assert.equal(task(r), "approach");
  play(r, 1, { call: true, signal: true, use: true });
  assert.equal(r.checkedAt, -1);
  assert.equal(r.cues.filter((cue) => cue === "phone").length, 1);
  approach(r);
  assert.equal(task(r), "check");
  checkPain(r);
  assert.equal(miraAt(r).pose, "point");
  assert.equal(task(r), "monitor");
  play(r, 0.9, { turn: 1 });
  assert.equal(watching(r), false);
  const watched = r.monitored;
  play(r, 8);
  assert.equal(r.monitored, watched);
  assert.equal(medicAt(r), null);
  play(r, 0.9, { turn: -1 });
  assert.ok(watching(r));
  stage(r, "handover", 7);
  assert.deepEqual(actions(r), ["ask", "guide", "check", "rest", "watch", "handover"]);
  finish(r);
});

test("chest pressure | delayed speakerphone call, then ask Mira to guide the crew", () => {
  const r = start("pain", "practice");
  approach(r);
  checkPain(r);
  play(r, 20);
  assert.equal(arunAt(r).pose, "rest");
  assert.equal(r.monitored, 0);
  assert.ok(canCall(r));
  step(r, { call: true });
  assert.equal(playerAt(r).pose, "phone");
  assert.ok(!canCall(r) && canSignal(r));
  play(r, 3.5, { call: true });
  assert.equal(task(r), "guide");
  step(r, { signal: true });
  assert.equal(r.speech.id, "guide");
  assert.equal(r.miraCalled, false);
  play(r, 1);
  assert.equal(r.stage, "pain");
  stage(r, "handover", 6);
  assert.deepEqual(actions(r), ["check", "rest", "lateCall", "call", "watch", "guide", "handover"]);
  finish(r);
});

for (const mode of ["practice", "simulation"]) {
  test(`${mode} | block compressions on responsive Arun and flag prolonged abandonment`, () => {
    const r = start("pain", mode);
    step(r, { signal: true });
    approach(r);
    step(r, { press: true, placement: { x: 0, z: 0 } });
    blocked(r, "awake", "pain");
    assert.equal(arunAt(r).pose, "chest");
    assert.equal(arunAt(r).compression, 0);
    assert.equal(arunAt(r).pads, false);
    assert.deepEqual(r.pressTimes, []);
    if (mode === "practice") {
      checkPain(r);
      stage(r, "handover", 7);
      finish(r);
    }

    const away = start("pain", mode);
    step(away, { call: true });
    approach(away);
    checkPain(away);
    play(away, 0.8, { forward: -1 });
    assert.equal(timeOf(away, "leave"), undefined);
    play(away, 1.6);
    blocked(away, "leave", "pain");
    assert.equal(arunAt(away).pose, "rest");
  });
}

function collapse(mode, shock = true) {
  const r = start("arrest", mode, shock);
  assert.equal(task(r), "safe");
  play(r, 0.7);
  assert.equal(arunAt(r).pose, "collapse");
  stage(r, "down", 2);
  assert.equal(arunAt(r).pose, "supine");
  assert.equal(task(r), "approach");
  step(r, { use: true, press: true });
  assert.equal(r.checkedAt, -1);
  assert.deepEqual(r.pressTimes, []);
  return r;
}

function recognise(r, assistance = {}, left = false) {
  approach(r, left);
  assert.equal(task(r), "check");
  step(r, { use: true });
  assert.ok(focus(r) && !motionControls(r));
  assert.equal(task(r), "checking");
  step(r, assistance);
  stage(r, "place", 10);
  assert.ok(timeOf(r, "gasp") - r.checkedAt <= 10);
  assert.equal(r.speech.id, "gasp");
  assert.equal(playerAt(r).pose, "kneel");
  assert.equal(Math.sign(r.motor.x - patient.x), left ? -1 : 1);
  assert.ok(Math.abs(r.motor.z - patient.z) < 0.01);
  assert.equal(r.pressTimes.length, 0);
}

function place(r) {
  step(r, { placement: { x: 0.03, z: -0.02 } });
  assert.equal(task(r), "compress");
  assert.equal(playerAt(r).pose, "compress");
  assert.equal(r.pressTimes.length, 0);
}

// Send individual taps, releasing between beats. Stop on the exact transition frame.
function tapUntil(r, target, seconds) {
  let next = Math.max(r.elapsed, r.lastTap + beat);
  for (let frame = 0; frame < Math.ceil(seconds / dt) && compressing(r); frame++) {
    const press = r.elapsed >= next;
    if (press) next += beat;
    step(r, { press });
  }
  assert.equal(r.stage, target);
}

for (const mode of ["practice", "simulation"])
  for (const shock of [true, false]) {
    test(`${mode} | witnessed collapse through ${shock ? "shock" : "no shock"} and active handover`, () => {
      const r = collapse(mode, shock);
      if (!shock) step(r, { call: true });
      recognise(r, { signal: true }, !shock);
      assert.equal(r.miraCalled, shock);
      assert.ok(r.calledByPlayer && !canSignal(r) && !canCall(r));
      assert.equal(r.cues.filter((cue) => cue === "phone").length, 1);
      assert.ok(r.fetchAt >= r.checkedAt && r.fetchAt < timeOf(r, "gasp"));
      place(r);
      step(r, { press: true });
      assert.ok(timeOf(r, "compress") - timeOf(r, "gasp") < 0.1);
      play(r, 0.2, { forward: 1, turn: 1, crouch: true });
      assert.ok(arunAt(r).compression > 0.95);
      assert.equal(playerAt(r).amount, arunAt(r).compression);
      play(r, 0.3);
      assert.equal(arunAt(r).compression, 0);
      assert.equal(deviceOnFloor(r), false);
      tapUntil(r, "clear", 18);
      assert.ok(padsAttached(r) && arunAt(r).pads);
      assert.equal(miraAt(r).pose, "clear");
      assert.ok((miraAt(r).x - patient.x) * (r.motor.x - patient.x) < 0);
      assert.ok(
        r.pressTimes.some((at) => at > r.padsAt),
        "CPR continues while Mira fits pads",
      );
      assert.equal(r.cues.includes("tick"), mode === "practice");
      assert.ok(Math.abs(rhythm(r) - 110) <= 2);
      assert.equal(goodIntervals(r), r.pressTimes.length - 1);
      assert.equal(r.speech.id, "clear");
      assert.ok(r.contact && !compressing(r));
      const before = r.intervals.length;
      step(r, { use: true });
      assert.equal(r.speech.id, "analyse");
      assert.equal(r.contact, false);
      play(r, 2, { use: true });
      assert.equal(r.stage, "analyse");
      assert.equal(arunAt(r).compression, 0);
      if (shock) {
        stage(r, "shock", 2, { use: true });
        play(r, 0.5, { use: true });
        assert.equal(timeOf(r, "shock"), undefined, "held clear cannot fire the shock");
        step(r);
        step(r, { use: true });
        assert.equal(r.speech.id, "resume");
        assert.ok(timeOf(r, "shock") > r.clearAt);
      } else {
        stage(r, "resume", 2);
        assert.equal(r.speech.id, "noShock");
        assert.equal(timeOf(r, "shock"), undefined);
      }
      assert.equal(task(r), "resume");
      step(r, { press: true });
      assert.equal(r.resumeCount, 1);
      assert.equal(r.intervals.length, before, "do not score the device pause");
      assert.ok(r.resumedAt - timeOf(r, shock ? "shock" : "noShock") <= dt + 1e-8);
      assert.ok(arunAt(r).pads);
      tapUntil(r, "handover", 8);
      assert.equal(actions(r).at(-1), "handover");
      assert.ok(r.history.every((event) => event.correct));
      finish(r);
    });
  }

test("missed call | start CPR immediately and give Mira credit for intervening", () => {
  const r = collapse("simulation");
  recognise(r);
  step(r, { use: true });
  play(r, 0.6, { use: true });
  assert.equal(r.pressTimes.length, 0, "holding after placement cannot automate compressions");
  step(r, { press: true });
  assert.equal(r.pressTimes.length, 1);
  assert.equal(r.callAt, -1);
  until(r, (run) => run.miraCalled, 5);
  assert.ok(r.callAt > timeOf(r, "compress"));
  assert.equal(r.calledByPlayer, false);
  assert.deepEqual(
    r.history.filter((e) => !e.correct).map((e) => e.action),
    ["interrupt", "helped", "fetch"],
  );
  play(r, 0.5, { call: true, signal: true });
  assert.equal(r.cues.filter((cue) => cue === "phone").length, 1);
  assert.equal(miraAt(r).pose, "phone");
  tapUntil(r, "clear", 17);
});

test("signalling just after recognition summons help without cutting off the gasp cue", () => {
  const r = collapse("simulation");
  recognise(r);
  step(r, { signal: true, press: true });
  assert.equal(r.speech.id, "gasp");
  assert.equal(miraAt(r).pose, "phone");
  assert.equal(r.fetchAt, r.callAt);
  assert.equal(r.pressTimes.length, 0, "placement consumes the input");
  step(r, { press: true });
  assert.ok(r.pressTimes[0] > r.callAt);
  assert.ok(r.calledByPlayer && r.miraCalled);
});

test("early speakerphone call | late AED request by Mira preserves caller credit", () => {
  const r = collapse("practice");
  step(r, { call: true });
  recognise(r);
  place(r);
  until(r, (run) => run.fetchAt >= 0, 5);
  assert.equal(r.miraCalled, false);
  assert.equal(r.calledByPlayer, true);
  assert.equal(timeOf(r, "helped"), undefined);
  assert.equal(r.history.find((e) => e.action === "fetch").correct, false);
  assert.equal(r.cues.filter((cue) => cue === "phone").length, 1);
});

test("late approach | AED on site before the check never bypasses recognition or stalls on placement", () => {
  const r = collapse("practice", false);
  until(r, deviceOnFloor, 26);
  assert.ok(r.miraCalled && !r.calledByPlayer);
  assert.equal(r.padsAt, -1);
  assert.equal(task(r), "approach");
  approach(r);
  step(r, { use: true });
  assert.equal(r.padsAt, -1);
  stage(r, "place", 3);
  assert.equal(r.speech.id, "gasp");
  stage(r, "clear", 6);
  assert.ok(r.padsAt >= timeOf(r, "gasp"));
  assert.equal(r.pressTimes.length, 0);
  assert.ok(arunAt(r).pads);
  assert.equal(r.history.find((e) => e.action === "delay").correct, false);
  step(r, { signal: true });
  stage(r, "resume", 4);
  tapUntil(r, "handover", 8);
  finish(r, false);
  assert.equal(timeOf(r,"place"), undefined);
});

test("hand aim can be corrected and imperfect taps count without rewarding bounce or long pauses", () => {
  const r = collapse("simulation");
  recognise(r, { signal: true });
  const { x, z } = r.motor;
  play(r, 0.7, { side: 1, forward: 1 });
  assert.deepEqual([r.motor.x, r.motor.z], [x, z]);
  step(r, { use: true });
  assert.equal(r.stage, "place");
  assert.equal(r.history.at(-1).action, "miss");
  assert.equal(r.history.at(-1).correct, false);
  assert.equal(arunAt(r).compression, 0);
  play(r, 1);
  step(r, { placement: { x: 0, z: 0.18 } });
  assert.equal(r.stage, "place");
  place(r);
  step(r, { press: true });
  for (const gap of [0.1, 0.4, 0.6, 0.35, 0.9, 3]) {
    play(r, gap - dt);
    step(r, { press: true });
  }
  assert.equal(r.pressTimes.length, 6);
  assert.equal(r.intervals.length, 4);
  assert.equal(goodIntervals(r), 2);
  assert.equal(rhythm(r), 102);
  assert.equal(r.stage, "press");
});

function readyToClear(mode) {
  const r = collapse(mode);
  recognise(r, { signal: true });
  place(r);
  tapUntil(r, "clear", 18);
  return r;
}

for (const mode of ["practice", "simulation"]) {
  test(`${mode} | repeated touch warning cannot bypass the analysis safety check`, () => {
    const r = readyToClear(mode);
    const count = r.pressTimes.length;
    step(r, { press: true });
    assert.equal(r.stage, "clear");
    assert.equal(r.hint, "clear");
    step(r, { use: true });
    play(r, 0.2);
    assert.equal(r.stage, "analyse");
    step(r, { press: true });
    // Practice can suppress a duplicate warning, but must reset the clear step.
    if (mode === "simulation") blocked(r, "touch", "clear");
    else assert.equal(r.stage, "clear");
    assert.equal(r.pressTimes.length, count);
    assert.equal(timeOf(r, "shock"), undefined);
    if (mode === "practice") {
      assert.ok(r.contact);
      play(r, 4);
      assert.equal(r.stage, "clear");
      step(r, { signal: true });
      stage(r, "shock", 4);
    }
  });

  test(`${mode} | coincident touch and shock inputs cannot deliver a shock`, () => {
    const r = readyToClear(mode);
    step(r, { signal: true });
    stage(r, "shock", 4);
    step(r, { press: true, use: true });
    blocked(r, "touch", "clear");
    assert.ok(r.contact);
    assert.equal(r.clearAt, -1);
    assert.equal(timeOf(r, "shock"), undefined);
    assert.equal(arunAt(r).compression, 0);
    if (mode === "practice") {
      play(r, 1, { use: true });
      assert.equal(r.stage, "clear", "holding the blocked shock input cannot clear");
      step(r);
      step(r, { use: true });
      assert.equal(r.stage, "analyse");
      assert.ok(!r.contact && r.clearAt > timeOf(r, "touch"));
      stage(r, "shock", 4);
      assert.equal(timeOf(r, "shock"), undefined);
      step(r, { use: true });
      assert.equal(r.stage, "resume");
    }
  });
}

test("taps alone cannot finish CPR before a responder arrives and takes over", () => {
  const r = readyToClear("practice");
  step(r, { use: true });
  stage(r, "shock", 4);
  step(r, { use: true });
  for (let tap = 0; tap < 7; tap++) {
    step(r, { press: true });
    play(r, 0.5);
  }
  assert.equal(r.stage, "resume");
  assert.equal(medicAt(r), null);
  until(r, (run) => medicAt(run)?.pose === "walk", 3);
  assert.ok(compressing(r));
  assert.ok(timeOf(r, "interrupt") > timeOf(r, "resume"));
  tapUntil(r, "handover", 3);
  finish(r);
});

test("replaying or changing stories resets the clock, actors, call, AED and decisions", () => {
  const previous = readyToClear("simulation");
  for (const story of ["arrest", "pain", "quake"]) {
    const r = start(story, "practice", false);
    assert.equal(r.elapsed, 0);
    assert.deepEqual(r.history, []);
    assert.deepEqual(r.cues, []);
    assert.deepEqual(r.pressTimes, []);
    assert.equal(r.motor.crouched, false);
    assert.equal(r.callAt, -1);
    assert.equal(r.signalAt, -1);
    assert.equal(r.fetchAt, -1);
    assert.equal(r.padsAt, -1);
    assert.equal(arunAt(r).pads, false);
    assert.equal(miraAt(r).pose, "idle");
    step(r, { forward: 1 });
  }
  assert.ok(previous.contact && padsAttached(previous));
  assert.ok(previous.pressTimes.length > 0);
});

test("first and third person use the live motor and coworkers without altering the run", () => {
  const r = shaking("practice");
  const camera = new PerspectiveCamera(60, 16 / 9);
  const rig = createCameraRig(camera);
  step(r, { crouch: true });
  let visible = false;
  for (let frame = 0; frame < 150; frame++) {
    step(r, { forward: 1 });
    const view = frame % 60 < 30 ? "first" : "third";
    const motor = { ...r.motor };
    const shown = rig.update(r.motor, dt, {
      view,
      reduced: false,
      obstacles: [...obstacles(r), ...obstaclesForActors(r)],
    });
    assert.deepEqual(r.motor, motor);
    assert.ok(camera.position.toArray().every(Number.isFinite));
    if (view === "first") {
      assert.equal(shown, 0);
      assert.deepEqual([camera.position.x, camera.position.z], [motor.x, motor.z]);
    } else if (shown) visible = true;
    if (isUnder(r)) assert.ok(camera.position.y < 0);
  }
  assert.ok(visible && isUnder(r));
  assert.deepEqual(actions(r), ["drop", "cover"]);
});

test("late help never moves the helper and AED across the patient", () => {
  const r = collapse("simulation");
  step(r, { signal: true });
  until(r, deviceOnFloor, 18);
  const prior = miraAt(r);
  approach(r, true);
  step(r, { use: true });
  assert.equal(r.kneeSide, 1);
  assert.equal(miraAt(r).x, prior.x);
  assert.equal(miraAt(r).z, prior.z);
});

test("the speakerphone route can finish even when Mira acts independently", () => {
  const r = start("pain", "simulation");
  step(r, { call: true });
  approach(r);
  checkPain(r);
  stage(r, "handover", 15);
  assert.ok(timeOf(r, "guideAuto") > timeOf(r, "call"));
  assert.ok(medicAt(r));
  finish(r);
});

test("a tap on the recognition frame cannot place hands and compress", () => {
  const r = collapse("practice");
  approach(r);
  step(r, { use: true });
  play(r, 1.43);
  assert.equal(r.stage, "check");
  advance(r, { ...idle(), press: true, use: true, placement: { x: 0, z: 0 } }, dt * 1.2);
  assert.equal(r.stage, "place");
  assert.deepEqual(r.pressTimes, []);
  assert.equal(timeOf(r, "place"), undefined);
});

test("long pauses are distinct from rate and a single late tap does not complete a run", () => {
  const r = readyToClear("simulation");
  step(r, { use: true });
  stage(r, "shock", 4);
  step(r, { use: true });
  play(r, 2.1);
  for (let n = 0; n < 4; n++) {
    step(r, { press: true });
    play(r, 0.55 - dt);
  }
  until(r, (run) => medicAt(run)?.pose === "walk", 2);
  play(r, 0.65);
  step(r, { press: true });
  assert.ok(compressing(r));
  assert.equal(r.lastTap, r.elapsed, "a pause cannot block CPR while the crew walks in");
  assert.ok(timeOf(r, "restartSlow") > timeOf(r, "shock"));
  assert.ok(timeOf(r, "interrupt") !== undefined);
  assert.ok(r.interruptions.length > 0);
  stage(r, "handover", 2);
  assert.equal(medicAt(r).pose, "check");
  stage(r, "done", 4);
  assert.equal(r.passed, false);
});
