// Exercise the production menus, language shaping, focus and video playback.
// The 3D scene draws once at startup. Freeze subsequent scene frames during
// the geometry sweep so layout regressions can be checked on software GPUs.
import { launchBrowser } from "./browser.mjs";
import { strict as assert } from "node:assert";
import { fileURLToPath, pathToFileURL } from "node:url";
import { resolve, sep } from "node:path";
import { languages } from "../src/languages.ts";

const root = fileURLToPath(new URL("../dist/", import.meta.url));
const site = "https://training.test/Aatmanirbhar/";
const offline = process.argv.includes("--offline");
const browser = await launchBrowser();
const issues = [];
try {
  const page = await browser.newPage({
    viewport: { width: 844, height: 390 },
    isMobile: browser.browserType().name() !== "firefox",
    hasTouch: true,
    deviceScaleFactor: 0.5,
    reducedMotion: "reduce",
  });
  page.setDefaultTimeout(150_000);
  const downloads = new Set();
  await page.route(/^https?:/, async (route) => {
    const url = route.request().url();
    if (!offline && url.startsWith(site)) {
      const asset = decodeURIComponent(url.slice(site.length)) || "index.html";
      const file = resolve(root, asset);
      if (file.startsWith(resolve(root) + sep)) {
        downloads.add(asset);
        return route.fulfill({ path: file });
      }
    }
    issues.push("Unexpected network request");
    return route.abort();
  });
  page.on("pageerror", (error) => issues.push(error.message));
  await page.addInitScript(() => {
    localStorage.setItem("aatmanirbhar/1", JSON.stringify({ quality: "low", reduced: true }));
    window.requestAnimationFrame = () => 1;
  });
  await page.goto(offline ? pathToFileURL(resolve(root, "Aatmanirbhar.html")).href : site);
  await page.waitForSelector("#start:enabled");
  await page.evaluate(() => document.fonts.ready);
  assert.equal(await page.locator("video").count(), 0);
  assert.ok(![...downloads].some((f) => /\.(mp4|mp3)$/.test(f)));
  if (
    browser.browserType().name() === "chromium" &&
    (await page.evaluate(() => CSS.supports("field-sizing", "content")))
  ) {
    assert.ok(
      ![...downloads].some((f) => f.includes("noto-sans-")),
      "The initial English screen should only load Latin fonts",
    );
  }
  assert.deepEqual(await page.locator(".language option").allTextContents(), Object.values(languages));
  assert.equal(await page.locator(".powered img").evaluate((img) => img.naturalWidth > 0), true);

  const sizes = [
    [568, 320],
    [640, 310],
    [667, 375],
    [740, 360],
    [844, 390],
    [812, 375],
    [932, 430],
    [1080, 487],
    [920, 545],
    [1024, 768],
    [1280, 720],
    [1024, 600],
    [320, 568],
    [344, 810],
    [360, 670],
    [375, 667],
    [390, 844],
    [414, 896],
    [430, 932],
    [600, 850],
    [768, 1024],
    [820, 1180],
  ];
  async function checkLayouts(welcome) {
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      const bad = await page.evaluate(
        async ({ locales, welcome }) => {
          const find = (query) => document.querySelector(query);
          const bad = [];
          const check = async (label, elements) => {
            void document.body.offsetWidth;
            await document.fonts.ready;
            const rects = [];
            for (const el of elements) {
              const a = el.getBoundingClientRect();
              if (!a.width || !a.height) continue;
              const tag = el.dataset.value || el.dataset.do || el.className || el.tagName;
              if (a.left < -1 || a.top < -1 || a.right > innerWidth + 1 || a.bottom > innerHeight + 1)
                bad.push([label, "outside", tag]);
              if (el.scrollWidth > el.clientWidth + 2) bad.push([label, "wide", tag]);
              for (const [b, name] of rects) {
                if (
                  Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 &&
                  Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2
                )
                  bad.push([label, "overlap", name, tag]);
              }
              rects.push([a, tag]);
            }
          };
          for (const locale of locales) {
            const select = find(".language select");
            select.value = locale;
            select.dispatchEvent(new Event("input", { bubbles: true }));
            if (document.documentElement.lang !== locale) bad.push([locale, "wrong language"]);
            if (welcome) {
              await check(
                locale + " welcome",
                document.querySelectorAll(
                  ".brand, header .tool, h1, .feature p, .language, #start, .browse, .footnote",
                ),
              );
              continue;
            }
            const available = Array.from(
              document.querySelectorAll(".chapter"),
              (el) => el.dataset.value,
            );
            for (const story of available) {
              find('.chapter[data-value="' + story + '"]').click();
              await check(
                locale + " " + story,
                document.querySelectorAll(
                  ".brand, .language, header .tool, h1, .modes, .mode-note, #start, .watch, .chapter, .footnote",
                ),
              );
            }
            find('[data-do="help"]').click();
            for (const device of ["touch", "keyboard"]) {
              find('[data-do="device"][data-value="' + device + '"]').click();
              void document.body.offsetWidth;
              await document.fonts.ready;
              for (const el of document.querySelectorAll(
                ".reference-heading, .bindings > div, .guide-links button, .reference summary",
              )) {
                if (el.scrollWidth > el.clientWidth + 2)
                  bad.push([locale, device, el.tagName, el.textContent.slice(0, 25)]);
              }
            }
            find('[data-do="back"]').click();
            find('[data-do="settings"]').click();
            for (const tab of ["display", "sound", "input"]) {
              find('[data-do="tab"][data-value="' + tab + '"]').click();
              void document.body.offsetWidth;
              await document.fonts.ready;
              // A long settings panel may scroll vertically.
              for (const el of document.querySelectorAll(".panel-top,.tabs,.setting")) {
                const b = el.getBoundingClientRect();
                if (b.left < -1 || b.right > innerWidth + 1 || el.scrollWidth > el.clientWidth + 2)
                  bad.push([locale, tab, el.className, "width"]);
              }
            }
            find('[data-do="back"]').click();
          }
          return bad;
        },
        { locales: Object.keys(languages), welcome },
      );
      for (const row of bad) issues.push([width, height, ...row]);
    }
  }
  await checkLayouts(true);
  await page.setViewportSize({ width: 844, height: 390 });
  // Activate scenario tabs and settings with the keyboard, including a
  // complete DOM rebuild when the locale changes.
  const focus = () => page.evaluate(() => ({ ...document.activeElement.dataset }));
  const key = (name) => page.keyboard.press(name);
  await page.focus('[data-do="scenarios"]');
  await key("Enter");
  assert.equal((await focus()).value, "quake");
  await key("ArrowRight");
  assert.equal((await focus()).value, "pain");
  await page.focus(".modes [aria-pressed=true]");
  await key("ArrowRight");
  assert.equal((await focus()).value, "simulation");
  await page.focus('[data-do="settings"]');
  await key("Enter");
  await key("ArrowRight");
  assert.equal((await focus()).value, "sound");
  const selector = '.settings [data-change="language"]';
  await page.focus(selector);
  await page.selectOption(selector, "ml");
  assert.equal((await focus()).change, "language");
  await page.locator('[data-change="effects"]').focus();
  await key("ArrowLeft");
  const pref = await page.evaluate(() => JSON.parse(localStorage.getItem("aatmanirbhar/1")));
  assert.equal(pref.language, "ml");
  assert.equal(pref.effects, 0.89);
  assert.equal(pref.volume, 0.84);
  await key("Escape");
  assert.equal((await focus()).do, "settings");
  console.log("Focus, navigation and separate sound levels verified");

  await checkLayouts(false);
  assert.deepEqual(issues, []);
  console.log(
    "Welcome, menu, help and settings layouts checked",
    sizes.length * Object.keys(languages).length * ((await page.locator(".chapter").count()) + 6),
  );
  await page.setViewportSize({ width: 844, height: 390 });
  for (const story of ["quake", "pain", "arrest"]) {
    await page.click('.chapter[data-value="' + story + '"]', { force: true });
    assert.equal(await page.locator(".launch .watch").getAttribute("data-do"), "example");
    await page.click(".home [data-do=help]", { force: true });
    await page.focus(".reference .watch");
    await key("Enter");
    await page.waitForFunction(
      () => {
        const film = document.querySelector("video");
        return film?.error || film?.currentTime > 0.15;
      },
      undefined,
      { polling: 100, timeout: 20000 },
    );
    const info = await page.locator("video").evaluate((v) => ({
      error: v.error?.code,
      width: v.videoWidth,
      duration: v.duration,
      muted: v.muted,
    }));
    assert(!info.error && info.width >= 640 && info.duration > 5 && info.muted, story);
    await key("Escape");
    assert.equal(await page.locator("video").count(), 0);
    assert.equal((await focus()).do, "film");
    await key("Escape");
    assert.equal(await page.locator("[role=dialog]").count(), 0);
  }
  if (!offline) assert.equal([...downloads].filter((f) => f.endsWith(".mp4")).length, 3);
  assert.deepEqual(issues, []);
  console.log("All three clips play on demand", offline ? "offline" : "under a project path");
} finally {
  await browser.close();
}
