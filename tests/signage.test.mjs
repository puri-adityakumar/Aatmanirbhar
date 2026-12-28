import test from "node:test";
import assert from "node:assert/strict";
import { CanvasTexture, Group, MeshStandardMaterial, PlaneGeometry } from "three";
import { languages, text } from "../src/copy.ts";
import { createSignage } from "../src/environment/signage.js";
import { entry } from "../src/environment/entry.js";
import { workstation } from "../src/environment/studio.js";

// Record whole lines from the real sign painters without needing WebGL or
// system fonts. The browser supplies ink metrics for the shaped text.
function fixture(t, lang, fonts) {
  const lines = [];
  const noop = () => {};
  const gradient = () => ({ addColorStop: noop });
  function canvas() {
    const canvas = { getContext: () => c };
    const c = {
      canvas,
      save: noop,
      restore: noop,
      translate: noop,
      scale: noop,
      rotate: noop,
      getTransform: noop,
      setTransform: noop,
      fillRect: noop,
      strokeRect: noop,
      fill: noop,
      stroke: noop,
      arc: noop,
      ellipse: noop,
      beginPath: noop,
      moveTo: noop,
      lineTo: noop,
      bezierCurveTo: noop,
      quadraticCurveTo: noop,
      createLinearGradient: gradient,
      createRadialGradient: gradient,
      measureText: () => ({
        actualBoundingBoxLeft: 2,
        actualBoundingBoxRight: 180,
        actualBoundingBoxAscent: 30,
        actualBoundingBoxDescent: 12,
      }),
      fillText: (value) => lines.push(value),
    };
    return canvas;
  }
  globalThis.document = { documentElement: { lang }, fonts, createElement: canvas };
  globalThis.Path2D = class {};
  t.after(() => {
    delete globalThis.document;
    delete globalThis.Path2D;
  });
  const note = new CanvasTexture(canvas());
  return { signs: createSignage(note), note, lines };
}

test("office surfaces use whole labels in the selected script and keep the AED marking", (t) => {
  const { signs, lines, note } = fixture(t, "en", { check: () => true });
  const group = () => new Group();
  const material = new MeshStandardMaterial();
  const kit = {
    group,
    box: group,
    matWood: material,
    std: () => material,
    contact: () => ({ geometry: new PlaneGeometry() }),
  };
  const scene = group(),
    bounds = { front: -2.55, back: 3.5 };
  entry(scene, kit, bounds, signs);
  workstation(scene, kit, bounds, signs);
  const scripts = {
    en: "Latin",
    hi: "Devanagari",
    bn: "Bengali",
    mr: "Devanagari",
    gu: "Gujarati",
    ta: "Tamil",
    te: "Telugu",
    kn: "Kannada",
    ml: "Malayalam",
  };
  for (const id of Object.keys(languages)) {
    signs.update(id);
    assert.equal(lines.filter((s) => s === "AED").length, id === "en" ? 1 : 0);
    const words = lines
      .filter((s) => s !== "AED" && s !== "10.15")
      .map((s) => s.replace(/^0[12] +\/ +/, ""));
    assert.equal(words.length, 7, id);
    assert.equal(new Set(words).size, 6, "courtyard appears on the sheet and display");
    assert.ok(
      words.some((s) => text[id].office.toLowerCase().includes(s.toLowerCase())),
      id,
    );
    const script = new RegExp(`^[\\p{Script_Extensions=${scripts[id]}} ]+$`, "u");
    for (const word of words) assert.match(word, script, id + " " + word);
    if (id === "hi") assert.ok(words.includes("निकास") && words.includes("बेंगलुरु"));
    if (id === "bn") assert.ok(words.includes("প্রস্থান") && words.includes("বেঙ্গালুরু"));
    lines.length = 0;
    const version = note.version;
    for (let i = 0; i < 120; i++) signs.update(id);
    assert.equal(note.version, version);
    assert.deepEqual(lines, []);
  }
});

test("a stored language requests its script once and refreshes a still frame on load", async (t) => {
  const pending = Promise.withResolvers();
  const load = t.mock.fn(() => pending.promise);
  const { signs, note, lines } = fixture(t, "bn", { check: () => false, load });
  const redraw = t.mock.fn();
  assert.equal(note.image.lang, "en");
  for (let i = 0; i < 100; i++) signs.update("bn", redraw);
  assert.equal(load.mock.callCount(), 1);
  assert.deepEqual(load.mock.calls[0].arguments, ["700 32px Indic", "প্রস্থান"]);
  pending.resolve();
  await pending.promise;
  assert.equal(redraw.mock.callCount(), 1);
  assert.equal(note.image.lang, "bn");
  assert.deepEqual(lines.slice(-3), ["আজ", "10.15", "টিমের মিটিং"]);
});

test("slow font loads cannot undo a newer selection, including a return to English", async (t) => {
  const hi = Promise.withResolvers(),
    bn = Promise.withResolvers();
  const load = (_font, sample) => (sample === "প্রস্থান" ? bn.promise : hi.promise);
  const { signs, note } = fixture(t, "bn", { check: () => false, load });
  const redraw = t.mock.fn();
  signs.update("hi", redraw);
  hi.resolve();
  await hi.promise;
  assert.equal(note.image.lang, "hi");
  signs.update("en", redraw);
  bn.resolve();
  await bn.promise;
  assert.equal(note.image.lang, "en");
  assert.equal(redraw.mock.callCount(), 1);
});

test("a missing font leaves a readable fallback and the next language still works", async (t) => {
  const load = t.mock.fn(async () => {
    throw Error("font unavailable");
  });
  const check = (_font, sample) => sample !== "প্রস্থান";
  const { signs, note } = fixture(t, "hi", { check, load });
  assert.equal(note.image.lang, "hi");
  signs.update("bn");
  await Promise.resolve();
  assert.equal(note.image.lang, "en");
  signs.update("mr");
  assert.equal(note.image.lang, "mr");
  signs.update("__proto__");
  assert.equal(note.image.lang, "en");
  assert.equal(load.mock.callCount(), 1);
});
