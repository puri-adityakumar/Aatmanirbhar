import assert from "node:assert/strict";
import { playTest, touch } from "./session.mjs";

export function playField(id, unsafe, route) {
  const lang = process.argv.find((arg) => arg.startsWith("--lang="))?.slice(7) || (touch ? "hi" : "bn");
  return playTest(
    async (ctx) => {
      const { page, click, act, step, visible, prefs } = ctx;
      if (touch) {
        assert.equal(await page.locator(".chapter[aria-pressed=true]").getAttribute("data-value"), id);
        assert.ok(await visible("[data-do=example]"));
        assert.deepEqual(await prefs(), {}, "Opening a drill link changed saved progress");
      } else {
        await act("scenarios");
        await click('.chapter[data-value="' + id + '"]');
      }
      await step(100);
      await act("help");
      if (touch) await click("[data-do=device][data-value=keyboard]");
      const keys = await page.locator(".bindings kbd").allTextContents();
      assert.equal(keys.includes("F"), id === "fire");
      assert.equal(keys.includes("Shift"), id !== "fire");
      assert.equal(keys.filter((k) => k === "E").length, 2);
      await act("back");
      await click("[data-value=simulation]");
      await act("start");
      await step();
      await step(100);
      assert.equal(await visible("#task"), false);
      assert.equal(await visible("#bearing"), false);
      await unsafe(ctx);
      assert.ok(
        await visible(".review [data-do=practice]"),
        "The unsafe route should end a simulation",
      );
      assert.deepEqual((await prefs()).wins, []);
      await act("practice");
      await step();
      await step(100);
      assert.ok((await visible("#task")) || (await visible(".subtitle")));
      const initial = await page.locator("#hud").getAttribute("data-stage");
      await act("pause");
      await act("settings");
      await click("[data-do=view][data-value=third]");
      await click("[data-do=tab][data-value=sound]");
      await page.selectOption(".settings select", lang === "hi" ? "bn" : "hi");
      await act("back");
      await act("resume");
      await step();
      assert.equal((await prefs()).view, "third");
      assert.equal(await page.locator("#hud").getAttribute("data-stage"), initial);
      await route(ctx);
      assert.ok(await visible(".review [data-do=next]"), "The safe route must pass");
      await click(".review summary");
      assert.ok((await page.locator(".timeline time").count()) >= 3);
      await act("home");
      const saved = await prefs();
      assert.deepEqual(saved.wins, [id + "-practice"]);
      assert.equal(saved.arrestPlays, 0);
      await click("[data-value=quake]");
      await step(200);
      await act("start");
      await step();
      await step(180);
      await ctx.stage("normal");
      console.log("Tested", id, "simulation hazard, settings, safe route, review and return to office");
    },
    { lang, scenario: touch ? id : undefined },
  );
}
