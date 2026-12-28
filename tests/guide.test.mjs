import assert from "node:assert/strict";
import test from "node:test";
import {
  advanceGuide,
  demoLine,
  holdTime,
  newGuide,
  restartDemoLine,
  steps,
} from "../src/game/guide.ts";
import { idle, isUnder, start } from "../src/game/engine.ts";
import { loadPreferences, preferredLanguage, savePreferences } from "../src/game/preferences.ts";
import { languages } from "../src/languages.ts";
import { guideText } from "../src/i18n/guide.ts";
import durations from "../src/voice-duration.json" with { type: "json" };

function play(g, seconds, input = {}, hz = 60) {
  for (let i = 0; i < Math.ceil(seconds * hz); i++)
    advanceGuide(g, { ...idle(), ...input }, 1 / hz, "en", false);
}

test("learning the controls does not start a drill or change the suspended one", () => {
  const live = start("arrest", "simulation");
  const before = structuredClone(live);
  const g = newGuide();
  play(g, 300, { forward: 1, use: true, crouch: true });
  assert.equal(g.step, "look");
  assert.equal(g.run.motor.z, 2.02);
  play(g, 0.1, { turn: -1 });
  assert.equal(g.step, "duck");
  play(g, 120, { forward: 1 });
  assert.equal(g.run.motor.z, 2.02);
  assert.equal(g.run.stage, "normal");
  assert.equal(g.run.announcements.length, 0);
  assert.deepEqual(g.run.history, []);
  assert.deepEqual(live, before);
});

test("a small accidental touch does not skip looking, an intentional swipe does", () => {
  const g = newGuide();
  play(g, 1 / 60, { dx: 5, dy: -3 });
  assert.equal(g.step, "look");
  play(g, 1 / 60, { dy: 70 });
  assert.equal(g.step, "duck");
  play(g, 1.5);
  assert.ok(Math.abs(g.run.motor.pitch + 0.19) < 0.001);
});

for (const hz of [30, 60, 144]) {
  test("walk, missed grip, retry and explicit finish at " + hz + " Hz", () => {
    const g = newGuide();
    const act = (seconds, input) => play(g, seconds, input, hz);
    act(0.22, { turn: 1 });
    assert.equal(g.step, "duck");
    act(1 / hz, { crouch: true });
    assert.equal(g.step, "crawl");
    assert.equal(g.run.motor.crouched, true);
    act(3, { side: 1, forward: -1 });
    assert.equal(g.run.motor.z, 2.02);
    act(3.5, { side: 0.25, forward: 0.8 });
    assert.equal(g.step, "grip");
    assert.ok(isUnder(g.run));
    act(holdTime / 2, { use: true });
    assert.ok(g.run.progress > 0 && g.run.progress < 1);
    act(0.25);
    assert.equal(g.retry, true);
    assert.equal(g.run.progress, 0);
    assert.equal(g.run.grip, false);
    act(holdTime + 0.1, { use: true });
    assert.equal(g.step, "ready");
    assert.equal(g.retry, false);
    assert.equal(g.run.progress, 1);
    act(90);
    assert.equal(g.step, "ready");
    assert.equal(g.run.history.length, 0);
    assert.equal(g.run.passed, false);
  });
}

for (const lang of Object.keys(languages)) {
  test("the " + lang + " demo lets each line finish and works with reduced motion", () => {
    assert.deepEqual(Object.keys(guideText[lang]).sort(), Object.keys(guideText.en).sort());
    for (const value of Object.values(guideText[lang])) assert.ok(value.trim());
    const g = newGuide(true);
    const order = [];
    const testInput = { ...idle(), side: 1, dx: -700, use: true };
    for (let i = 0; i < 60 * 22 && g.step !== "ready"; i++) {
      const before = g.step;
      const since = g.since;
      const id = demoLine(g);
      if (before === "look") assert.equal(g.run.motor.yaw, 0);
      advanceGuide(g, testInput, 1 / 60, lang, true);
      if (g.step !== before) {
        order.push(before);
        if (id) assert.ok(g.run.elapsed - since >= durations[lang][id]);
      }
    }
    assert.deepEqual(order, steps);
    assert.equal(g.step, "ready");
    assert.equal(g.run.grip, true);
    assert.equal(g.run.cues.filter((c) => c === "complete").length, 1);
  });
}

test("device languages have an English fallback and a supported regional variant", () => {
  assert.equal(preferredLanguage([]), "en");
  assert.equal(preferredLanguage(["fr-FR", "bn-IN", "en"]), "bn");
  assert.equal(preferredLanguage(["hi_IN"]), "hi");
  assert.equal(preferredLanguage(["en-IN", "bn"]), "en");
  assert.equal(preferredLanguage(["GU-in"]), "gu");
  assert.equal(preferredLanguage(["constructor", "xx"]), "en");
});

test("existing progress skips orientation while settings alone never skip it", (t) => {
  let saved;
  for (const [key, value] of Object.entries({
    matchMedia: () => ({ matches: false }),
    localStorage: {
      getItem: () => saved,
      setItem: (_, value) => {
        saved = value;
      },
    },
  })) {
    const old = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { value, configurable: true });
    t.after(() => (old ? Object.defineProperty(globalThis, key, old) : delete globalThis[key]));
  }
  saved = JSON.stringify({ language: "bn", wins: [] });
  const prefs = loadPreferences();
  assert.equal(prefs.introduced, false);
  savePreferences({ ...prefs, introduced: true, field: "fire" });
  assert.equal(loadPreferences().introduced, true);
  assert.equal(loadPreferences().field, "fire");
  saved = JSON.stringify({ language: "hi", wins: ["pain-practice"], field: "unknown" });
  assert.equal(loadPreferences().introduced, true);
  assert.equal(loadPreferences().field, undefined);
  saved = "malformed";
  assert.equal(loadPreferences().introduced, false);
});

test("switching spoken language gives the new line its full playback time", () => {
  const g = newGuide(true);
  for (let i = 0; i < 190; i++) advanceGuide(g, idle(), 1 / 60, "hi", false);
  assert.equal(g.step, "duck");
  const since = g.since;
  restartDemoLine(g);
  assert.equal(g.since, since);
  for (let i = 0; i < durations.bn.drop * 60; i++) advanceGuide(g, idle(), 1 / 60, "bn", false);
  assert.equal(g.step, "duck");
  for (let i = 0; i < 32; i++) advanceGuide(g, idle(), 1 / 60, "bn", false);
  assert.equal(g.step, "crawl");
  assert.equal(g.run.cues.filter((c) => c === "drop").length, 1);
});
