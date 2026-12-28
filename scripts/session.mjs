// Drive the built game through actual input. RAF is the only game clock we
// control, so slow software WebGL won't turn a long press into a missed action.
import { launchBrowser } from "./browser.mjs";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { resolve, sep } from "node:path";

const root = fileURLToPath(new URL("../dist/", import.meta.url));
const site = "https://game.test/Aatmanirbhar/";
const offline = process.argv.includes("--offline");
export const touch = process.argv.includes("--touch");

function clock() {
  const callbacks = new Map();
  let id = 0,
    now = 1000;
  window.requestAnimationFrame = (fn) => {
    callbacks.set(++id, fn);
    return id;
  };
  window.cancelAnimationFrame = (key) => callbacks.delete(key);
  window.advanceFrames = (ms) => {
    const n = Math.max(1, Math.ceil(ms / 160));
    for (let k = 0; k < n; k++) {
      now += ms / n;
      const batch = [...callbacks.values()];
      callbacks.clear();
      for (const fn of batch) fn(now);
    }
  };
  window.speechClips = [];
  const start = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (...args) {
    if (!this.loop && args.length < 2 && this.buffer?.duration > 0.4)
      window.speechClips.push(this.buffer.duration);
    return start.apply(this, args);
  };
}

export async function playTest(test, { locale = "en-IN", portrait = false, lang, scenario } = {}) {
  const browser = await launchBrowser();
  const failures = [],
    files = new Set();
  try {
    if (touch)
      assert.equal(browser.browserType().name(), "chromium", "Real touch input requires Chromium CDP");
    const page = await browser.newPage({
      viewport:
        portrait && touch
          ? { width: 390, height: 844 }
          : touch
            ? { width: 844, height: 390 }
            : { width: 1056, height: 630 },
      locale,
      deviceScaleFactor: 0.4,
      hasTouch: touch,
      ...(touch && { isMobile: true }),
    });
    page.setDefaultTimeout(180_000);
    page.on("pageerror", (error) => failures.push(error.stack ?? error.message));
    page.on("console", (message) => {
      if (message.type() === "error") failures.push(message.text().slice(0, 220));
    });
    await page.route(/^https?:/, async (route) => {
      const url = route.request().url().split("?")[0];
      if (!offline && url.startsWith(site)) {
        const asset = decodeURIComponent(url.slice(site.length) || "index.html");
        const file = resolve(root, asset);
        if (file.startsWith(resolve(root) + sep)) {
          files.add(asset);
          return route.fulfill({ path: file });
        }
      }
      failures.push("Unexpected request " + new URL(url).origin);
      await route.abort();
    });
    await page.addInitScript(clock);
    const url = offline ? new URL("../dist/Aatmanirbhar.html", import.meta.url) : new URL(site);
    if (lang) url.searchParams.set("lang", lang);
    if (scenario) url.searchParams.set("scenario", scenario);
    await page.goto(url.href);
    await page.waitForSelector("#start:enabled");
    const step = (ms = 1) => page.evaluate((ms) => window.advanceFrames(ms), ms);
    const click = (sel) => (touch ? page.tap(sel, { force: true }) : page.click(sel, { force: true }));
    const act = (name) => click('[data-do="' + name + '"]:not([inert] *):visible');
    const visible = (query) => page.locator(query).isVisible();
    const prefs = () => page.evaluate(() => JSON.parse(localStorage.getItem("aatmanirbhar/1") || "{}"));
    const stage = async (expected) =>
      assert.equal(await page.locator("#hud").getAttribute("data-stage"), expected);
    const key = async (code, ms = 60) => {
      await page.keyboard.press(code);
      await step(ms);
    };
    const hold = async (code, ms) => {
      await page.keyboard.down(code);
      await step(ms);
      await page.keyboard.up(code);
      await step(40);
    };
    const client = touch && (await page.context().newCDPSession(page));
    const send = (type, ...touchPoints) =>
      client.send("Input.dispatchTouchEvent", { type, touchPoints });
    const centre = async (selector) => {
      const b = await page.locator(selector).boundingBox();
      assert(b, "Missing control " + selector);
      return { x: b.x + b.width / 2, y: b.y + b.height / 2, id: 1 };
    };
    async function touchHold(button, ms, dx = 0, dy = 0, beforeRelease) {
      const pos = await centre(button);
      if (await page.locator("html.sideways").count()) [dx, dy] = [-dy, dx];
      await send("touchStart", pos);
      if (dx || dy) await send("touchMove", { ...pos, x: pos.x + dx, y: pos.y + dy });
      await step(ms);
      if (beforeRelease) await beforeRelease();
      await send("touchEnd");
      await step(40);
    }
    async function move(code, ms) {
      if (!touch) return hold(code, ms);
      const [x, y] = { w: [0, -56], s: [0, 56], a: [-56, 0], d: [56, 0] }[code];
      await touchHold("#stick", ms, x, y);
    }
    async function tap(name, code, ms = 60) {
      if (!touch) return key(code, ms);
      await click("#btn-" + name);
      await step(ms);
    }
    await step(16);
    await test({
      page,
      step,
      click,
      act,
      visible,
      prefs,
      stage,
      key,
      hold,
      touchHold,
      move,
      tap,
      files,
    });
    assert.deepEqual(failures, []);
    console.log(
      touch ? "Touch" : "Desktop",
      browser.browserType().name(),
      offline ? "standalone" : "Pages path",
      "passed",
    );
  } finally {
    await browser.close();
  }
}
