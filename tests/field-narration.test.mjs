import { test } from "node:test";
import assert from "node:assert/strict";
import { fieldNarration } from "../src/field/narration.ts";
import dialogue from "../src/dialogue.json" with { type: "json" };

test("field cues play once per event and retranslate if the player switches language", () => {
  const calls = [];
  const speech = fieldNarration({
    speak: (...args) => calls.push(args),
    stopSpeech: () => calls.push("stop"),
  });
  const start = { speech: "drop", message: "smoke" };
  speech.advance(start, "hi");
  speech.advance({ ...start }, "hi");
  speech.advance(start, "bn");
  speech.advance({ message: "A visual status" }, "bn");
  speech.advance({ speech: "connected" }, "bn");
  speech.clear();
  speech.advance({ speech: "connected" }, "bn");
  assert.deepEqual(calls, [
    ["drop", dialogue.hi.drop.text, "hi", "mira"],
    ["drop", dialogue.bn.drop.text, "bn", "mira"],
    ["connected", dialogue.bn.connected.text, "bn", "coach"],
    "stop",
    ["connected", dialogue.bn.connected.text, "bn", "coach"],
  ]);
});

test("alerts and replies only read the localized message, and never speak over a result", () => {
  const calls = [];
  const speech = fieldNarration({ speak: (...args) => calls.push(args), stopSpeech: () => {} });
  speech.advance({ speech: "message" }, "hi");
  speech.advance({ speech: "message", message: "बारिश" }, "hi");
  const reply = { speech: "message", message: "শুনেছি", speaker: "স্বেচ্ছাসেবক" };
  speech.advance(reply, "bn");
  speech.advance(reply, "bn");
  speech.advance({ speech: "message", message: "extra", result: {} }, "bn");
  assert.deepEqual(calls, [
    ["message", "बारिश", "hi", "coach"],
    ["message", "শুনেছি", "bn", "arun"],
  ]);
});
