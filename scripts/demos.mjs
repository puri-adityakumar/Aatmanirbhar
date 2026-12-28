import { playTest, touch } from "./session.mjs";
import assert from "node:assert/strict";

const lang = process.argv.find((arg) => arg.startsWith("--lang="))?.slice(7) || (touch ? "bn" : "hi");
const only = process.argv
  .find((arg) => arg.startsWith("--only="))
  ?.slice(7)
  ?.split(",");

await playTest(
  async ({ page, step, click, act, visible, prefs }) => {
    assert.equal(await page.locator("html").getAttribute("lang"), lang);
    await act("scenarios");
    const scenarios = await page
      .locator(".chapter")
      .evaluateAll((nodes) => nodes.map((n) => n.dataset.value));
    assert.ok(scenarios.length >= 3);
    if (only) for (const name of only) assert.ok(scenarios.includes(name), "Missing " + name);
    const selection = only ?? scenarios;
    for (const id of selection) {
      const trySelected = id === selection.at(-1);
      await click('.chapter[data-value="' + id + '"]');
      if (trySelected) await click("[data-do=mode][data-value=simulation]");
      await step(90);
      const name = await page.locator("h1").textContent();
      const before = await prefs();
      if (id === "pain") await act("help");
      await act("example");
      await step();
      await step(500);
      assert.ok(await visible(".playback"));
      const stage = await page.locator(".showcase #hud").getAttribute("data-stage");
      assert.equal(
        stage,
        { quake: "normal", pain: "pain", arrest: "witness", fire: "alarm", flood: "route" }[id],
      );
      await act("pause");
      await step(2400);
      assert.equal(await page.locator("#hud").getAttribute("data-stage"), stage);
      await act("resume");
      await step();
      const [when, button] = {
        quake: [3.9, "crouch"],
        pain: [1.93, "call"],
        arrest: [2.3, "signal"],
        fire: [1.02, "crouch"],
        flood: [7.36, "use"],
      }[id];
      await step(when * 1000 - 500);
      const pressed = page.locator("#btn-" + button + ".illustrated");
      assert.ok(await pressed.isVisible(), id + " hid its illustrated action");
      assert.ok((await pressed.locator("span").textContent()).trim());
      for (let n = 0; n < 17 && !(await visible(".demo-finish")); n++) await step(2500);
      assert.equal(await visible(".demo-finish"), true, id + " demonstration must finish");
      assert.equal(await page.locator(".demo-finish h2").textContent(), name);
      assert.equal(await visible(".review"), false);
      if (trySelected) {
        await act("try-example");
        await step();
        await step(80);
        assert.equal(await visible(".playback"), false);
        assert.equal((await prefs()).mode, "simulation", "Try it overwrote the selected mode");
        assert.equal(await page.locator("#hud").getAttribute("data-stage"), stage);
        await act("pause");
        await act("home");
      } else await act("begin");
      await step();
      assert.deepEqual(await prefs(), before, id + " demo changed progress or preferences");
      assert.equal(await page.locator(".chapter[aria-pressed=true]").getAttribute("data-value"), id);
      console.log("Completed", id, "example in", lang);
    }
  },
  { lang },
);
