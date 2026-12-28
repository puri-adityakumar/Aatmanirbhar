import assert from "node:assert/strict";
import { playTest, touch } from "./session.mjs";
import { guideText } from "../src/i18n/guide.ts";
import { text } from "../src/copy.ts";

const first = touch ? "bn" : "hi";
const second = touch ? "hi" : "bn";
await playTest(
  async ({ page, files, step, click, act, visible, stage, prefs, key, move, hold, tap, touchHold }) => {
    const showing = async (id) => {
      assert.equal(await page.locator("#hud").getAttribute("data-step"), id);
      assert.equal(await visible(".review"), false);
    };
    const open = async (checkBack = false) => {
      await act("start");
      if (checkBack && (await visible(".rotation"))) {
        await click('.rotation [data-do="home"]');
        await step();
        assert.ok(await visible(".welcome"));
        assert.equal((await prefs()).introduced, false, "Backing out skipped the first lesson");
        await act("start");
      }
      if (touch && (await visible(".rotation"))) {
        await act("sideways");
        await page.waitForSelector(".rotation", { state: "hidden" });
      }
      await step();
    };
    assert.equal(await page.locator("html").getAttribute("lang"), first);
    assert.equal(await page.locator("main h1").textContent(), guideText[first].welcome);
    assert.ok(await visible(".welcome [data-do=help]"));
    assert.equal(await visible(".modes"), false);
    assert.equal([...files].filter((x) => /\.(mp3|mp4)$/.test(x)).length, 0);

    await act("settings");
    await click('[data-value="input"]');
    const slider = page.locator('[data-change="sensitivity"]');
    await slider.focus();
    await page.keyboard.press("ArrowRight");
    assert.equal((await prefs()).sensitivity, 1.01);
    await act("reset-controls");
    assert.equal((await prefs()).sensitivity, 1);
    await act("help");
    assert.equal(await visible('[data-do="lesson"]'), true);
    const device = touch ? "touch" : "keyboard";
    assert.equal(
      await page.locator("[data-do=device][aria-pressed=true]").getAttribute("data-value"),
      device,
    );
    await click("[data-do=device][aria-pressed=false]");
    assert.notEqual(
      await page.locator("[data-do=device][aria-pressed=true]").getAttribute("data-value"),
      device,
    );
    await act("back");
    assert.ok(await visible(".settings [data-do=reset-controls]"));
    await click('.tabs [data-value="sound"]');
    await page.selectOption(".settings select[data-change=language]", second);
    assert.equal((await prefs()).language, second);
    assert.equal((await prefs()).introduced, false);
    await act("sound-test");
    await page.waitForFunction(() => window.speechClips.length > 0, undefined, {
      polling: 100,
      timeout: 15000,
    });
    await act("back");
    await open(touch);
    await step(4600);
    await showing("look");
    if (touch) {
      await touchHold("#world", 100, 68, 0);
      // The simulated clock doesn't advance Chromium's gesture recognizer.
      // Separate the next tap from the swipe on fast devices.
      await page.waitForTimeout(260);
    } else await hold("ArrowRight", 160);
    await showing("duck");

    // Show me may interrupt the lesson. Returning keeps the player's step,
    // does not copy the demo input and cannot award a win.
    await act("demo");
    await step();
    await step(2260);
    await showing("duck");
    assert.ok(await visible(".example .subtitle"));
    assert.ok((await page.locator(".subtitle span").textContent()).trim());
    await act("try");
    await step();
    await showing("duck");
    assert.equal((await prefs()).wins.length, 0);
    await tap("crouch", "c");
    await showing("crawl");
    await move("s", 480);
    assert.ok(
      (await page.locator(".lesson-prompt").innerText()).includes(
        touch ? guideText[second].slideUp : guideText[second].holdForward,
      ),
    );
    await move("w", 2600);
    await showing("grip");
    const grip = (ms) => (touch ? touchHold("#btn-use", ms) : hold("e", ms));
    await grip(380);
    assert.equal(await page.locator(".lesson-prompt").textContent(), text[second].regrip);
    // A system pause cancels the pointer or key. On return we wait for the
    // same control, preserving the unfinished hold through a demo as well.
    const pauseKey = () => page.keyboard.press("Escape");
    if (touch) await touchHold("#btn-use", 940, 0, 0, pauseKey);
    else {
      await page.keyboard.down("e");
      await step(940);
      await pauseKey();
      await page.keyboard.up("e");
    }
    assert.ok(await visible(".pause [data-do=resume]"), "Releasing the hold dismissed Pause");
    const progress = () =>
      page
        .locator("#btn-use")
        .evaluate((button) => parseFloat(button.style.getPropertyValue("--part")));
    const held = await progress();
    assert.ok(held > 50 && held < 65);
    await act("resume");
    await step();
    await step(480);
    assert.equal(await progress(), held);
    assert.equal(await page.locator(".lesson-prompt").textContent(), text[second].regrip);
    await act("demo");
    await step();
    await step(360);
    await act("try");
    await step();
    await step(500);
    assert.equal(await progress(), held);
    await grip(860);
    await showing("ready");
    assert.equal((await prefs()).introduced, false);
    if (touch) await act("begin");
    else await key("Enter");
    await step();
    await stage("normal");
    assert.equal((await prefs()).introduced, true);
    assert.deepEqual((await prefs()).wins, []);
    await step(3200);
    await stage("shake");
    await act("pause");
    await act("help");
    await act("example");
    await step();
    await step(6500);
    assert.ok(await visible(".playback"));
    assert.ok(await visible(".showcase #btn-use"));
    await act("skip");
    await step();
    await stage("shake");
    await act("pause");
    await act("home");
    assert.equal(await visible(".welcome"), false);
    assert.ok(await visible(".modes"));
    await open();
    await stage("normal");
    await act("pause");
    await act("home");
    assert.equal((await prefs()).language, second);
    console.log(
      first,
      second,
      "settings, demo, wrong direction, grip recovery, clock isolation and replay",
    );
  },
  { locale: first + "-IN", portrait: true, scenario: "unknown" },
);
