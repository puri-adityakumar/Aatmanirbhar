import { test } from "node:test";
import assert from "node:assert/strict";
import { officeExample } from "../src/game/example.ts";
import { languages } from "../src/languages.ts";
import { advance, start, goodIntervals, timeOf, stories } from "../src/game/engine.ts";
import { obstaclesForActors } from "../src/game/direction.ts";
for (const story of stories) {
  test("the " + story + " example completes using player inputs with different frame rates", () => {
    for (const [index, language] of Object.keys(languages).entries()) {
      for (const shock of story === "arrest" ? [true, false] : [true]) {
        const run = start(story, "practice", shock);
        const hz = [60, 90, 144][index % 3];
        while (run.elapsed < 50 && run.stage !== "done") {
          advance(run, officeExample(run, language), 1 / hz, obstaclesForActors(run));
        }
        assert.equal(run.passed, true, language + " " + run.stage);
        assert.deepEqual(
          run.history.filter((item) => !item.correct),
          [],
        );
        if (story === "arrest") {
          assert.ok(goodIntervals(run) >= 20);
          assert.equal(timeOf(run, "shock") !== undefined, shock);
          assert.ok(timeOf(run, "place") < timeOf(run, "compress"));
          assert.ok(timeOf(run, "compress") < timeOf(run, "pads"));
        }
      }
    }
  });
}
