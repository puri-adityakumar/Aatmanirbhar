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
for (const lang of ["en", "hi", "bn"]) {
  test(lang + " | Mira finishes speaking before the earthquake warning in both modes", () => {
    for (const mode of ["practice", "simulation"]) {
      const { calls, play, ids } = scene("quake", lang, mode);
      play(tremorStart + 0.05);
      assert.deepEqual(ids(), [mode === "practice" ? "tea" : "rumble", "quake"]);
      assert.ok(calls[1].at >= durations[lang][calls[0].id] + 0.25);
    }
  });
  test(lang + " | bundle matches the spoken script and durations exactly", async () => {
    const dir = new URL("../src/voices/" + lang + "/", import.meta.url);
    const ids = Object.keys(lines.en).sort();
    assert.deepEqual(Object.keys(lines[lang]).sort(), ids);
    assert.deepEqual(Object.keys(durations[lang]).sort(), ids);
    assert.deepEqual((await readdir(dir)).sort(), ids.map((id) => id + ".mp3").sort());
    for (const id of ids) {
      assert.equal(lines[lang][id].actor, lines.en[id].actor);
      assert.ok(lines[lang][id].text.trim().length > 0);
      const bytes = (await stat(new URL(id + ".mp3", dir))).size;
      assert.ok(durations[lang][id] > 0 && bytes > 1000);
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
