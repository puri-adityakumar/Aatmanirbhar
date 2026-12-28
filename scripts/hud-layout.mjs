// Run with node scripts/hud-layout.mjs. Bundle only the HUD and its dependencies
// in memory so this sweep neither needs nor replaces the production build.
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { build } from "vite";

const { output } = await build({
  root: fileURLToPath(new URL("../", import.meta.url)),
  configFile: false,
  publicDir: false,
  logLevel: "error",
  plugins: [
    {
      name: "hud-test",
      resolveId(id) {
        if (id === "hud-test") return id;
      },
      load(id) {
        if (id === "hud-test")
          return `
        import "/src/style.css";
        import { newGuide } from "/src/game/guide.ts";
        import { createGuideHUD } from "/src/ui/guide.ts";
        import { demonstration } from "/src/ui/playback.ts";
        import { createFieldHUD } from "/src/field/hud.ts";
        import { fields } from "/src/field/catalog.ts";
        import { createHUD } from "/src/ui/hud.ts";
        import { phone } from "/src/ui/display.ts";
        import { start, patient } from "/src/game/engine.ts";
        import dialogue from "/src/dialogue.json";
        import { languages } from "/src/languages.ts";
        import { framing } from "/src/motion/shot.js";
        import { equipment } from "/src/props/staging.js";
        import { PerspectiveCamera, Scene, Vector3 } from "three";
        window.game = { newGuide, createGuideHUD, demonstration, fields, createFieldHUD, createHUD, phone, start, patient, dialogue, languages, framing,
          PerspectiveCamera, Vector3, aed: equipment(new Scene()) };
      `;
      },
    },
  ],
  build: {
    write: false,
    assetsInlineLimit: (file) => file.endsWith(".woff2"),
    rolldownOptions: { input: "hud-test" },
  },
});

// Build each optional world once. Keep the actual localized interaction
// states, then check their layout at every viewport without GPU draws.
function sampleFields() {
  const { fields, languages } = window.game;
  const samples = new Map();
  for (const [id, scene] of fields) {
    const drill = scene.create({ shadowMap: {} }, "practice", () => {});
    const snapshots = [];
    let previous;
    for (let k = 0; k < 36 * 60; k++) {
      const frame = drill.read("en");
      if (frame.result) {
        if (!frame.result.passed) throw Error(id + " demo did not pass");
        break;
      }
      const key = JSON.stringify(frame);
      if (key !== previous) {
        snapshots.push(
          Object.fromEntries(Object.keys(languages).map((lang) => [lang, drill.read(lang)])),
        );
        previous = key;
      }
      drill.advance(scene.example(k / 60, 1 / 60), 1 / 60);
    }
    if (!drill.read("en").result?.passed) throw Error(id + " did not finish");
    samples.set(id, snapshots);
    drill.dispose();
  }
  window.game.samples = samples;
}

function sweep() {
  const { createHUD, start, patient, dialogue, languages, framing, PerspectiveCamera, Vector3, aed } =
    window.game;
  const camera = new PerspectiveCamera(50, innerWidth / innerHeight, 0.01, 30);
  const shot = framing(camera);
  const parent = document.querySelector("main");
  const issues = [];
  let count = 0;
  for (const language of Object.keys(languages)) {
    document.documentElement.lang = language;
    const prefs = { language, captions: true, reduced: true, view: "first", voice: true, volume: 1 };
    const hud = createHUD(parent, prefs);
    const visible = (selector) => parent.querySelector(selector).getBoundingClientRect().width > 0;
    function check(story, stage, line, changes = {}, options = {}) {
      const r = Object.assign(start(story, "practice"), changes, { stage, elapsed: 25 });
      // Match the settled view when approaching Arun and the overhead view
      // for hand placement and each side of the actual AED.
      if (options.near) Object.assign(r.motor, { x: patient.x, z: patient.z + 1, yaw: 0, pitch: -0.6 });
      else if (stage === "down") r.motor.pitch = -0.53;
      else if (story === "pain") r.motor.pitch = -0.1;
      if (options.low) r.motor.crouched = true;
      shot.frame(r, false, 0, prefs, r.elapsed);
      camera.updateMatrixWorld();
      if (stage === "shock") aed.update(r, null, true, false);
      const target =
        stage === "shock"
          ? aed.button()
          : stage === "place"
            ? new Vector3(patient.x, -0.49, patient.z)
            : story === "quake"
              ? new Vector3(0.04, -0.414, 0.15)
              : story === "pain"
                ? new Vector3(patient.x, 0.48, patient.z + 0.34)
                : new Vector3(patient.x, -0.39, patient.z);
      const point = shot.screen(target);
      if (options.offscreen) point.inFront = false;
      // Prime the goal timer, then allow delayed practice prompts to appear.
      const caption = line && { id: line, ...dialogue[language][line] };
      hud.refresh({ ...r, elapsed: r.elapsed - 3 }, caption, point, false);
      hud.refresh(r, caption, point, false);
      count++;
      const fail = (...details) => issues.push([language, stage, line, ...details]);
      if (
        caption &&
        (!visible(".subtitle") || parent.querySelector(".subtitle span").textContent !== caption.text)
      )
        fail("missing caption");
      if (stage === "place" && (!visible("#marker") || !visible("#btn-use")))
        fail("missing placement control");
      if (stage === "press" && (!visible(".rate") || !visible("#btn-press")))
        fail("missing CPR control");
      if (stage === "shock") {
        if (!visible("#task")) fail("missing clearance warning");
        if (visible("#shock") === !!options.offscreen || visible("#btn-use") !== !!options.offscreen)
          fail("wrong shock control");
      }
      if (line === "watch" && (!visible("#task") || !visible(".signal")))
        fail("missing call or objective");
      inspect(fail);
    }
    function inspect(fail) {
      const rects = [];
      for (const el of parent.querySelectorAll(
        ".tool,.signal,#task,#bearing,#timejump,#point,#marker,#shock,#shock span,.subtitle,.rate,#stick,.action,.action span," +
          ".lesson-tools button,.lesson-meter,.lesson-prompt,.lesson-swipe,.lesson-ready,.demo-label,.demo-exit",
      )) {
        const a = el.getBoundingClientRect();
        if (!a.width || !a.height) continue;
        const tag = el.id || (el.tagName === "SPAN" ? el.parentNode.id + " label" : el.className);
        if (el.matches(".action,#shock") && !visible("#" + tag + " span")) fail("missing label", tag);
        if (a.left < 0 || a.top < 0 || a.right > innerWidth || a.bottom > innerHeight)
          fail("outside", tag, a.x, a.y, a.width, a.height);
        if (!el.matches("button,#marker") && el.scrollWidth > el.clientWidth + 1)
          fail("overflow", tag, el.scrollWidth, el.clientWidth);
        if (el.matches("button,#stick")) {
          if (Math.min(a.width, a.height) < (el.matches(".action") ? 52 : 44)) fail("small", tag);
          if (
            !el.matches(":disabled") &&
            !el.closest("[inert]") &&
            !el.contains(document.elementFromPoint(a.x + a.width / 2, a.y + a.height / 2))
          )
            fail("blocked", tag);
        }
        for (const [b, name] of rects) {
          if (name === "point" && tag === "marker") continue;
          const dx = Math.min(a.right, b.right) - Math.max(a.left, b.left);
          const dy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
          if (dx > 0.1 && dy > 0.1) fail("overlap", name, tag, dx, dy);
        }
        rects.push([a, tag]);
      }
    }
    const near = { near: true };
    const call = { callAt: 22 };
    const sent = { ...call, signalAt: 22, fetchAt: 22 };
    const pads = { callAt: 1, signalAt: 1, fetchAt: 1, padsAt: 15 };
    const pace = { lastTap: 24.8, intervals: [0.7] };
    check("quake", "normal", "tea");
    check("quake", "normal", "rumble", {}, { low: true });
    check("quake", "shake", "quake");
    check("quake", "shake", "drop");
    check("quake", "shake", "crawl", {}, { low: true });
    check("quake", "shake", "door", {}, { low: true, offscreen: true });
    check("quake", "shake", "glass");
    check("quake", "shake", null, {}, { low: true });
    check("quake", "shake", "grip", { covered: true }, { low: true });
    check("quake", "shake", "stay", { covered: true, grip: true, gripSince: 24 }, { low: true });
    check("quake", "after", "quiet");
    check("quake", "handover", "safe");
    check("pain", "pain", "pressure");
    check("pain", "pain", "help", {}, near);
    check("pain", "pain", "urgent", {}, near);
    check("pain", "pain", "connected", call);
    check("pain", "pain", "answer", { checkedAt: 24 }, near);
    check("pain", "pain", "rest", { ...call, checkedAt: 23 }, near);
    check("pain", "pain", "guide", { ...sent, checkedAt: 21 }, near);
    check("pain", "pain", "awake", call, near);
    check("pain", "pain", "calling", { ...sent, checkedAt: 24 });
    check("pain", "pain", "watch", { ...sent, checkedAt: 21 });
    check("pain", "pain", "still", { ...sent, checkedAt: 19, responderAt: 24.5 }, near);
    check("arrest", "witness", "fall");
    check("arrest", "down", "check");
    check("arrest", "down", "check", {}, near);
    check("arrest", "down", "check", call);
    check("arrest", "down", "check", call, near);
    check("arrest", "check", "connected", call);
    check("arrest", "place", "gasp");
    check("arrest", "place", "place", call);
    check("arrest", "place", "both", sent);
    check("arrest", "place", "fetch", sent);
    check("arrest", "place", "place");
    check("arrest", "place", null, sent);
    check("arrest", "press", "push");
    check("arrest", "press", "push", pace);
    check("arrest", "press", "push", { ...call, ...pace });
    check("arrest", "press", "both", { ...sent, ...pace });
    check("arrest", "press", "pads", { ...pads, ...pace, intervals: [0.42] });
    check("arrest", "clear", "clear", pads);
    check("arrest", "analyse", "clear", pads);
    check("arrest", "analyse", "analyse", pads);
    check("arrest", "shock", "shock", pads);
    check("arrest", "shock", "shock", { ...pads, kneeSide: -1 });
    check("arrest", "shock", "shock", pads, { offscreen: true });
    check("arrest", "resume", "noShock", pads);
    check("arrest", "resume", "resume", { ...pads, ...pace, intervals: [0.55] });
    check("arrest", "resume", null, { ...pads, responderAt: 24.5 });
    check("arrest", "handover", "takeover", pads);

    function inspectLesson(...where) {
      count++;
      inspect((...details) => issues.push([language, ...where, ...details]));
    }
    const { newGuide, createGuideHUD, demonstration, createFieldHUD, samples } = window.game;
    for (const demo of [false, true]) {
      const guide = newGuide(demo);
      const lesson = createGuideHUD(parent, prefs, "first");
      for (const step of ["look", "duck", "crawl", "grip", "ready"]) {
        guide.step = step;
        lesson.refresh(guide, { x: 0.5, y: 0.55, inFront: true }, false);
        inspectLesson(demo ? "demo" : "lesson", step);
      }
    }
    // The skip and pause controls must stay clear of the simulated call.
    const noop = () => {};
    const sound = {
      cue: noop,
      scene: noop,
      speak: noop,
      stopSpeech: noop,
      setQuake: noop,
      speaking: () => false,
      needsCaptions: () => false,
    };
    const room = { draw: noop, marker: () => ({ x: 0.5, y: 0.55, inFront: true }) };
    const movie = demonstration(room, { ...prefs, story: "arrest", arrestPlays: 0 }, sound, "menu");
    movie.mount(parent);
    movie.frame(4.8, true);
    if (parent.querySelector(".signal").hidden) throw Error("Missing demo call");
    inspectLesson("demo", "call");
    movie.dispose();
    for (const [id, frames] of samples) {
      const screen = createFieldHUD(parent, { ...prefs, mode: "practice" });
      for (const frame of frames) {
        screen.refresh(frame[language]);
        inspectLesson(id, frame[language].stage);
      }
    }
  }
  return { count, issues };
}

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
try {
  const page = await browser.newPage({ isMobile: true, hasTouch: true, reducedMotion: "reduce" });
  await page.setContent(`<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <div id="stage"><div id="app" data-screen="game"><main></main></div></div>`);
  await page.addStyleTag({ content: output.find((file) => file.fileName.endsWith(".css")).source });
  await page.addScriptTag({ content: output.find((file) => file.isEntry).code });
  await page.evaluate(async () => {
    if (!window.game.phone()) throw new Error("Expected touch controls");
    document.documentElement.classList.add("phone", "reduced");
    await Promise.all([...document.fonts].map((font) => font.load()));
    await document.fonts.ready;
  });
  await page.evaluate(sampleFields);
  const errors = [];
  const cdp = await page.context().newCDPSession(page);
  const sizes = [
    [568, 320],
    [640, 310],
    [667, 375],
    [701, 320],
    [740, 360],
    [844, 390],
    [1024, 768],
    [812, 375, 44],
    [844, 390, 47],
    [932, 430, 59],
  ];
  for (const [width, height, side = 0] of sizes) {
    await page.setViewportSize({ width, height });
    if (side)
      await cdp.send("Emulation.setSafeAreaInsetsOverride", {
        insets: { left: side, right: side, top: 0, bottom: 21 },
      });
    const { count, issues } = await page.evaluate(sweep);
    const size = width + "×" + height + (side ? " (inset " + side + "px)" : "");
    console.log(size, count, "HUD states,", issues.length, "issues");
    for (const issue of issues) errors.push([size, ...issue]);
  }
  assert.deepEqual(errors.slice(0, 20), []);
} finally {
  await browser.close();
}
