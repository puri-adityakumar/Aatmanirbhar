import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { languages, text } from "../src/copy.ts";
import { isLanguage } from "../src/languages.ts";
import { loadPreferences, savePreferences } from "../src/game/preferences.ts";
import dialogue from "../src/dialogue.json" with { type: "json" };
import durations from "../src/voice-duration.json" with { type: "json" };

test("each selectable language has scripts, an emergency number and persistent settings", (t) => {
  const ids = Object.keys(languages).sort();
  for (const pack of [text, dialogue, durations]) assert.deepEqual(Object.keys(pack).sort(), ids);
  let saved = "{}";
  const original = Object.getOwnPropertyDescriptors(globalThis);
  const mocks = {
    matchMedia: () => ({ matches: false }),
    localStorage: {
      getItem: () => saved,
      setItem(_key, data) { saved = data; },
    },
  };
  for (const [key, value] of Object.entries(mocks)) {
    Object.defineProperty(globalThis, key, { value, configurable: true });
    t.after(() => {
      if (original[key]) Object.defineProperty(globalThis, key, original[key]);
      else delete globalThis[key];
    });
  }
  for (const lang of ids) {
    assert.ok(isLanguage(lang));
    assert.match(text[lang].call, /112/);
    assert.match(text[lang].urgent, /112/);
    savePreferences({ ...loadPreferences(), language: lang, effects: 0.42 });
    const p = loadPreferences();
    assert.equal(p.language, lang);
    assert.equal(p.effects, 0.42);
  }
  for (const language of ["constructor", "__proto__", "hi-IN", 42, null, []]) {
    assert.equal(isLanguage(language), false);
    saved = JSON.stringify({ language });
    assert.equal(loadPreferences().language, "en");
  }
});

// Relative luminance per WCAG 2.2. Composite the translucent backdrop over
// white to exercise the brightest scene a player could see through it.
function luminance(hex) {
  const [r, g, b, alpha = 255] = hex.match(/[0-9a-f]{2}/gi).map((component) => parseInt(component, 16));
  const linear = (channel) => {
    const s = 1 - (1 - channel / 255) * (alpha / 255);
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

test("play, CPR, AED, progress and caption colours remain legible over bright scenes", async () => {
  const sheet = async (name) => readFile(new URL("../src/" + name, import.meta.url), "utf8");
  const css = (await sheet("style.css")) + (await sheet("ui/hud.css"));
  const palette = Object.fromEntries(css.matchAll(/--([\w-]+):\s*(#[0-9a-f]+);/gi)
    .map(([, name, hex]) => [name, hex]));
  const check = (label, a, b, minimum = 4.5) => {
    const values = [luminance(a), luminance(b)];
    const ratio = (Math.max(...values) + 0.05) / (Math.min(...values) + 0.05);
    assert.ok(ratio >= minimum, label + " contrast " + ratio.toFixed(2));
  };
  const rule = (end) => css.split(end + " {")[1].split("}")[0];
  const color = (end) => rule(end).match(/^\s*color:\s*(#[0-9a-f]+)/im)[1];
  assert.match(rule("#task.clearance"), /background:\s*var\(--amber\)/);
  assert.match(rule("#task.clearance"), /color:\s*var\(--shade\)/);
  check("clearance", palette.shade, palette.amber, 7);
  check("hold progress", palette.mint, palette.shade, 3);
  check("play", color(".primary,\n.done"), palette.orange);
  check("compress", color(".action#btn-press"), palette.orange);
  for (const selector of [".subtitle", ".subtitle strong", ...Object.keys(text.en.actor)
    .filter((id) => id !== "mira").map((id) => '.subtitle[data-actor="' + id + '"] strong')]) {
    check(selector, color(selector), palette.glass);
  }
});
