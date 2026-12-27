import test from "node:test";
import assert from "node:assert/strict";
import { PerspectiveCamera, Vector3 } from "three";
import { text } from "../src/copy.ts";
import { summary } from "../src/game/results.ts";
import { start, advance, idle, tremorStart } from "../src/game/engine.ts";
import { framing } from "../src/motion/shot.js";

const event = (action, at, correct = true) => ({ action, at, correct });

for (const [language, c] of Object.entries(text)) {
  test(language + " | complete controls, captions and review text", () => {
    function check(group, english) {
      assert.deepEqual(Object.keys(group).sort(), Object.keys(english).sort());
      for (const field of Object.keys(english)) {
        if (typeof english[field] === "string") assert.ok(group[field].trim().length > 0, field);
        else check(group[field], english[field]);
      }
    }
    check(c, text.en);
  });
  test(
    language + " | quake times use the alert as zero, and early cover cannot give negative times",
    () => {
      const r = start("quake", "simulation");
      r.history.push(
        event("drop", tremorStart - 0.3),
        event("cover", tremorStart + 2.5),
        event("stand", tremorStart + 3, false),
      );
      const review = summary(r, c);
      assert.deepEqual(
        review.stats.map((row) => row[1]),
        ["0.0" + c.seconds, "2.5" + c.seconds, "—"],
      );
      assert.equal(review.hint, "stand");
    },
  );
  test(
    language + " | rhythm distinguishes coaching and separates AED time from interruptions",
    () => {
      for (const shock of [false, true])
        for (const mode of ["practice", "simulation"]) {
          const r = start("arrest", mode, shock);
          r.history.push(
            event("collapse", 1),
            event("gasp", 3),
            event("compress", 3.7),
            event("clear", 16),
            event(shock ? "shock" : "noShock", 21),
            event("resume", 22.2),
          );
          r.intervals = [0.5, 0.59, 0.6, 0.8];
          r.interruptions = [13.2];
          const { stats, feedback } = summary(r, c);
          assert.deepEqual(stats, [
            [c.firstPush, "2.7" + c.seconds],
            [mode === "practice" ? c.withBeat : c.onTime, "3/4"],
            [c.gaps, "1"],
            [c.resumed, "1.2" + c.seconds],
          ]);
          assert.deepEqual(feedback, []);
        }
    },
  );
}

test("third person shows the player and post from outside the desk during the hold", () => {
  const r = start("quake", "practice");
  for (let i = 0; i < 515; i++) {
    advance(
      r,
      { ...idle(), crouch: i === 208, forward: i >= 209 && i < 340 ? 1 : 0, use: i >= 345 },
      1 / 60,
    );
  }
  assert(r.grip);
  for (const aspect of [4 / 3, 16 / 9, 844 / 390]) {
    const camera = new PerspectiveCamera(58, aspect, 0.012, 20);
    const shot = framing(camera);
    assert(shot.frame(r, false, 1 / 60, { view: "third", reduced: true }, r.elapsed));
    camera.updateMatrixWorld();
    assert(camera.position.y < -0.22 && camera.position.y > -0.65);
    assert(camera.position.z < -0.52);
    for (const point of [r.motor, r.gripLeg]) {
      const mark = shot.screen(new Vector3(point.x, -0.43, point.z));
      assert(mark.inFront && mark.x > 0.01 && mark.x < 0.99 && mark.y > 0.08 && mark.y < 0.92);
    }
    assert(!shot.frame(r, false, 1 / 60, { view: "first", reduced: true }, r.elapsed));
  }
});
