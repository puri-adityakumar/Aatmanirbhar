import test from "node:test";
import assert from "node:assert/strict";
import { readdir, stat } from "node:fs/promises";
import lines from "../src/dialogue.json" with { type: "json" };
import durations from "../src/voice-duration.json" with { type: "json" };
import { narration } from "../src/game/narration.ts";
import { advance, start, idle, mark, beat, tremorStart } from "../src/game/engine.ts";

function scene(story, lang, mode = "practice") {
  const r = start(story, mode);
  const calls = [];
  const n = narration({
    stopSpeech() {},
    speaking() { return false; },
    speak(id, text, l, actor, pan) {
      const row = lines[l][id];
      assert.equal(lang, l);
      assert.equal(text, row.text);
      assert.equal(actor, row.actor);
      assert.ok(Math.abs(pan) <= 0.55);
      calls.push({ id, at: r.elapsed });
    },
  });
  const read = () => n.advance(r, lang);
  const step = (i = {}) => {
    advance(r, { ...idle(), ...i }, 1 / 60);
    read();
  };
  const play = (seconds, i = {}) => {
    for (let k = 0; k < Math.round(seconds * 60); k++) step(i);
  };
  read();
  return { r, calls, step, play, read, ids: () => calls.map((c) => c.id) };
}
for (const lang of Object.keys(lines)) {
  test(lang + " | Mira finishes speaking before the earthquake warning in both modes", () => {
    for (const mode of ["practice", "simulation"]) {
      const { calls, play, ids } = scene("quake", lang, mode);
      play(tremorStart + 0.05);
      assert.deepEqual(ids(), [mode === "practice" ? "tea" : "rumble", "quake"]);
      assert.ok(calls[1].at >= durations[lang][calls[0].id] + 0.25);
    }
  });
  test(lang + " | every cue has a caption, a recording and a measured duration", async () => {
    const dir = new URL("../src/voices/" + lang + "/", import.meta.url);
    const ids = Object.keys(lines.en).sort();
    assert.deepEqual(Object.keys(lines[lang]).sort(), ids);
    assert.deepEqual(Object.keys(durations[lang]).sort(), ids);
    assert.deepEqual((await readdir(dir)).sort(), ids.map((id) => id + ".mp3").sort());
    assert.ok(durations[lang].safe < 4.28 && durations[lang].takeover < 3.2);
    for (const id of ids) {
      assert.equal(lines[lang][id].actor, lines.en[id].actor);
      assert.ok(lines[lang][id].text.trim().length > 0);
      assert.ok(durations[lang][id] > 0);
      assert.ok((await stat(new URL(id + ".mp3", dir))).size > 1000);
    }
  });
  test(lang + " | early delegation in chest pain retains the dispatch and Arun response", () => {
    const { r, step, play, ids } = scene("pain", lang);
    step({ signal: true });
    play(0.63, { forward: 1 });
    play(0.77, { use: true });
    play(8);
    assert.ok(r.checkedAt > 0);
    assert.deepEqual(ids().slice(0, 3), ["pressure", "calling", "answer"]);
  });
  test(
    lang + " | a same-frame helper cue cannot displace recognition or interrupt analysis",
    () => {
      const { r, play, step, ids, calls } = scene("arrest", lang);
      play(1.8);
      play(0.64, { forward: 1 });
      step({ use: true });
      while (r.stage === "check") step();
      assert.equal(ids().at(-1), "gasp");
      step({ signal: true, placement: { x: 0, z: 0 } });
      let next = r.elapsed;
      while (r.stage === "press" && r.elapsed < 24) {
        const press = r.elapsed >= next;
        if (press) next += beat;
        step({ press });
      }
      assert.equal(r.stage, "clear");
      assert.ok(ids().includes("both"));
      step({ use: true });
      assert.equal(ids().at(-1), "analyse");
      play(3.1);
      assert.equal(ids().at(-1), "shock");
      const t = (id) => calls.find((a) => a.id === id).at;
      assert.ok(t("shock") - t("analyse") >= durations[lang].analyse);
    },
  );
  test(lang + " | an obsolete hint cannot play after cover", () => {
    const { r, play, step, ids, read } = scene("quake", lang);
    play(3.2);
    step({ crouch: true });
    play(2.2, { forward: 1 });
    assert.ok(r.covered);
    const count = ids().length;
    mark(r, "crawl");
    read();
    play(3, { use: true });
    assert.ok(!ids().slice(count).includes("crawl"));
  });
}

test("let the head-and-neck instruction finish under cover and drop a queued grip hint", () => {
  const { r, read, ids } = scene("quake", "hi");
  r.stage = "shake";
  r.motor.crouched = true;
  r.elapsed = 5;
  mark(r, "crawl");
  assert.equal(read()?.id, "crawl");
  r.covered = true;
  r.grip = true;
  r.elapsed += 0.4;
  mark(r, "grip");
  assert.equal(read()?.id, "crawl");
  assert.ok(!ids().includes("grip"));
});

test("a brisk simulated response does not interrupt the stand-clear warning", () => {
  const r = start("arrest", "practice");
  const calls = [];
  const n = narration({ speak(id) { calls.push(id); }, stopSpeech() {}, speaking: () => true });
  r.stage = "clear";
  mark(r, "clear");
  n.advance(r, "en");
  r.stage = "analyse";
  r.elapsed += 0.4;
  mark(r, "analyse");
  assert.equal(n.advance(r, "en").id, "clear");
  r.stage = "shock";
  r.elapsed += 2.93;
  mark(r, "shock");
  assert.equal(n.advance(r, "en").id, "shock");
  assert.deepEqual(calls, ["clear", "shock"]);
});

test("the earthquake reply follows Mira, and finishes before the results", () => {
  for (const lang of Object.keys(lines)) {
    const { r, read, play, calls, ids } = scene("quake", lang);
    r.stage = "after";
    r.elapsed = 17;
    mark(r, "quiet");
    read();
    r.stage = "handover";
    r.entered = r.elapsed;
    mark(r, "safe");
    read();
    play(3.2);
    assert.deepEqual(ids().slice(-2), ["quiet", "safe"]);
    assert.ok(calls.at(-1).at >= 17 + durations[lang].quiet);
    assert.ok(r.reviewAfter >= calls.at(-1).at + durations[lang].safe);
    play(5);
    assert.equal(r.stage, "done");
  }
});

test("a language change between the quake question and answer retains the reply", () => {
  const r = start("quake", "practice");
  const calls = [];
  const n = narration({
    stopSpeech() {},
    speaking: () => false,
    speak(id, text, lang) { calls.push([id, text, lang]); },
  });
  r.stage = "after";
  r.elapsed = 17;
  mark(r, "quiet");
  n.advance(r, "en");
  r.stage = "handover";
  r.entered = r.elapsed;
  mark(r, "safe");
  n.advance(r, "en");
  for (let frame = 0; frame < 600 && r.stage !== "done"; frame++) {
    advance(r, idle(), 1 / 60);
    n.advance(r, "kn");
  }
  assert.equal(r.stage, "done");
  assert.deepEqual(calls.slice(-2), [
    ["quiet", lines.kn.quiet.text, "kn"],
    ["safe", lines.kn.safe.text, "kn"],
  ]);
});

test("late audio starts never cut off Arun's reply or the closing announcement", () => {
  for (const lang of Object.keys(lines)) {
    const r = start("pain", "practice");
    const clips = [];
    const n = narration({
      stopSpeech() {},
      speaking: () => r.elapsed < (clips.at(-1)?.end ?? 0),
      speak(id) {
        clips.push({ id, start: r.elapsed, end: r.elapsed + durations[lang][id] + 0.5 });
      },
    });
    for (let frame = 0; frame < 1500 && r.stage !== "done"; frame++) {
      advance(r, { ...idle(), signal: frame === 0, forward: frame < 39 ? 1 : 0,
        use: frame >= 39 && frame < 90 }, 1 / 60);
      if (r.stage !== "done") n.advance(r, lang);
    }
    const answer = clips.find(({ id }) => id === "answer");
    const handoff = clips.at(-1);
    assert.equal(r.stage, "done");
    assert.equal(handoff.id, "takeover", lang);
    assert.ok(answer && handoff.start >= answer.end, lang);
    assert.ok(r.elapsed >= handoff.end, lang);
  }
});

test("a queued confirmation stays audible past its expiry once started", () => {
  const { r, play, read, step, calls } = scene("arrest", "te");
  play(1.8);
  play(0.64, { forward: 1 });
  step({ use: true });
  step({ signal: true });
  while (r.stage === "check") step();
  step({ placement: { x: 0, z: 0 } });
  let next = r.elapsed;
  while (r.elapsed - r.signalAt < 10.1) {
    const press = r.elapsed >= next;
    if (press) next += beat;
    step({ press });
  }
  assert.ok(calls.find((c) => c.id === "both").at + durations.te.both > r.elapsed);
  assert.equal(read().id, "both");
});

test("short gaps before chest-pain handover do not start long optional lines", () => {
  const { r, step, play, calls } = scene("pain", "en");
  step({ signal: true });
  play(3.2);
  play(0.64, { forward: 1 });
  play(0.75, { use: true });
  play(14);
  assert.equal(r.stage, "done");
  for (const [i, line] of calls.entries()) {
    const until = calls[i + 1]?.at ?? r.elapsed;
    assert.ok(until - line.at >= durations.en[line.id], line.id);
  }
});
