import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { setImmediate as flush } from "node:timers/promises";
import { createEngine } from "../src/sound/engine.ts";
import { plan, produce } from "../scripts/voices.mjs";

function install(t, key, value) {
  const before = Object.getOwnPropertyDescriptor(globalThis, key);
  Object.defineProperty(globalThis, key, { configurable: true, value });
  t.after(() => {
    if (before) Object.defineProperty(globalThis, key, before);
    else delete globalThis[key];
  });
}

function setup(t, clips = {}, foley = {}) {
  const contexts = [],
    starts = [],
    utterances = [],
    voices = [];
  const param = () => ({
    setValueAtTime() {},
    linearRampToValueAtTime() {},
    exponentialRampToValueAtTime() {},
    setTargetAtTime(value) { this.target = value; },
  });
  const node = () => ({
    connect(to) {
      this.output = to;
      return to;
    },
    disconnect() {},
    gain: param(),
    pan: param(),
    frequency: param(),
    Q: param(),
    playbackRate: param(),
    start(...args) {
      this.args = args;
      starts.push(this);
    },
    stop() {
      this.stopped = true;
    },
  });
  class Context {
    sampleRate = 24000;
    currentTime = 0;
    destination = node();
    constructor() {
      contexts.push(this);
    }
    createBuffer(channels, length, sampleRate) {
      const data = new Float32Array(length);
      return { sampleRate, getChannelData: () => data };
    }
    createGain = node;
    createStereoPanner = node;
    createWaveShaper = node;
    createBiquadFilter = node;
    createOscillator = node;
    createBufferSource = node;
    async decodeAudioData(data) {
      return { length: data.byteLength, numberOfChannels: 1, clip: true, duration: 6 };
    }
    async resume() {
      this.state = "running";
    }
    async suspend() {
      this.state = "suspended";
    }
    async close() {
      this.state = "closed";
    }
  }
  const cancel = t.mock.fn();
  install(t, "AudioContext", Context);
  install(
    t,
    "SpeechSynthesisUtterance",
    class {
      constructor(text) {
        this.text = text;
      }
    },
  );
  install(t, "speechSynthesis", {
    getVoices: () => voices,
    speak: (line) => utterances.push(line),
    cancel,
  });
  const sound = createEngine(clips, foley);
  t.after(() => sound.dispose());
  return { contexts, starts, sound, voices, utterances, cancel };
}

test("effects wait for input, reuse movement cuts and join a late tremor in sync", async (t) => {
  const urls = { office: "/office.mp3", movement: "/movement.mp3", rattle: "/rattle.mp3" };
  const { sound, contexts, starts } = setup(t, {}, urls);
  const requested = [];
  const pending = Promise.withResolvers();
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    requested.push([url, opts.mode, opts.credentials, opts.redirect]);
    return url === urls.rattle ? pending.promise : new Response("effects");
  });
  sound.scene("pain");
  assert.equal(requested.length, 0);
  sound.unlock();
  await flush();
  const request = (url) => [url, "same-origin", "omit", "error"];
  assert.deepEqual(requested, [request(urls.office), request(urls.movement)]);
  const clips = () => starts.filter((s) => s.buffer?.clip);
  const office = clips()[0];
  assert.ok(office.loop);
  sound.cue("step");
  const first = clips().at(-1);
  sound.cue("step");
  const second = clips().at(-1);
  assert.equal(first.buffer, second.buffer);
  assert.ok(first.args[1] >= 0 && first.args[1] < 3);
  assert.notEqual(first.args[1], second.args[1]);
  assert.ok(first.args[2] > 0 && first.args[2] < 0.5);
  sound.scene("quake");
  assert.deepEqual(requested[2], request(urls.rattle));
  const ctx = contexts[0];
  ctx.currentTime = 4;
  sound.setQuake(0.4);
  ctx.currentTime = 5.5;
  sound.setQuake(1);
  pending.resolve(new Response("rattle"));
  await flush();
  const rattle = clips().at(-1);
  assert.deepEqual(rattle.args, [5.5, 1.5]);
  sound.scene("pain");
  assert.ok(rattle.stopped);
  sound.scene("quake");
  sound.setQuake(1);
  assert.deepEqual(clips().at(-1).args, [5.5, 0]);
  assert.equal(requested.length, 3);
  sound.dispose();
  assert.ok(office.stopped && clips().at(-1).stopped);
});

test("missing effects keep procedural audio and discarded downloads stay silent", async (t) => {
  const { sound, starts } = setup(t, {}, { office: "delayed", movement: "missing" });
  const pending = Promise.withResolvers();
  const signals = [];
  t.mock.method(globalThis, "fetch", async (url, { signal }) => {
    signals.push(signal);
    return url === "missing" ? new Response(null, { status: 404 }) : pending.promise;
  });
  sound.unlock();
  await flush();
  const before = starts.length;
  sound.cue("crawl");
  assert.ok(starts.length > before);
  sound.dispose();
  assert.equal(signals.length, 2);
  assert.ok(signals.every((signal) => signal.aborted));
  pending.resolve(new Response("late"));
  await flush();
  assert.ok(!starts.some((s) => s.buffer?.clip));
});

test("field ambience shares speech ducking, leaves the office and recedes outside", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { sound, starts, contexts } = setup(t, {}, { office: "/office.mp3" });
  const requests = t.mock.method(globalThis, "fetch", async () => new Response("office"));
  sound.unlock();
  await flush();
  const room = starts.find((s) => s.buffer?.clip).output.output;
  const world = room.output;
  assert.ok(room.gain.target > 0);
  sound.scene("quake");
  sound.setQuake(1);
  const before = starts.length;
  sound.scene("fire");
  assert.equal(room.gain.target, 0);
  const inside = starts.slice(before);
  assert.ok(inside.length > 0);
  assert.ok(inside.every((s) => s.loop && s.output.output.output === world));
  const levels = inside.map((s) => s.output.output.gain.target);
  sound.setPaused(true);
  t.mock.timers.tick(5000);
  sound.setPaused(false);
  assert.equal(contexts[0].state, "running");
  sound.setEffects(0);
  assert.equal(world.output.gain.target, 0);
  sound.setEffects(1);
  assert.ok(inside.every((s) => !s.stopped));
  sound.scene("fire-outside");
  assert.ok(inside.some((s) => s.stopped));
  assert.ok(inside.some((s, i) => !s.stopped && s.output.output.gain.target < levels[i]));
  assert.equal(room.gain.target, 0);
  t.mock.timers.tick(5000);
  assert.equal(starts.length, before + inside.length, "no keyboard or quake timers");
  sound.scene("flood");
  assert.equal(room.gain.target, 0);
  assert.ok(starts.length > before + inside.length);
  sound.scene("review");
  assert.ok(starts.slice(before).every((s) => s.stopped));
  assert.equal(requests.mock.callCount(), 1, "only the original office recording");
});

test("field loops wait for audible playback and reuse bounded PCM across rapid switches", (t) => {
  const { sound, starts } = setup(t);
  sound.setEffects(0);
  sound.unlock();
  const before = starts.length;
  sound.scene("fire");
  sound.setPaused(true);
  sound.setEffects(1);
  sound.scene("flood");
  sound.setVolume(0);
  sound.setPaused(false);
  assert.equal(starts.length, before);
  sound.setVolume(1);
  assert.ok(starts.length > before);
  sound.scene("fire");
  const fields = () => starts.slice(before);
  const buffers = new Set(fields().map((s) => s.buffer));
  let bytes = 0;
  for (const buffer of buffers) {
    const data = buffer.getChannelData(0);
    bytes += data.byteLength;
    assert.ok(data.every(Number.isFinite));
    assert.ok(data.some((v) => Math.abs(v) > 0.001));
    assert.ok(data.every((v) => Math.abs(v) < 0.2));
  }
  assert.ok(bytes < 2 * 1024 * 1024);
  for (let i = 0; i < 30; i++) {
    sound.scene(i % 2 ? "flood" : "fire");
    assert.ok(fields().filter((s) => !s.stopped).length <= 5);
  }
  assert.ok(fields().every((s) => buffers.has(s.buffer)));
  sound.dispose();
  assert.ok(fields().every((s) => s.stopped));
});

test("no autoplay, one context, scene cues, pause and terminal disposal", (t) => {
  const { sound, contexts, starts } = setup(t);
  sound.scene("quake");
  sound.setQuake(1.2);
  sound.cue("step");
  sound.speak("intro", "Hello", "en", "mira");
  assert.equal(sound.speaking(), false);
  assert.equal(contexts.length, 0);
  sound.unlock();
  sound.unlock();
  assert.equal(contexts.length, 1);
  assert.ok(starts.length);
  for (const name of [
    "step",
    "crawl",
    "drop",
    "grab",
    "press",
    "tick",
    "phone",
    "aed",
    "tap",
    "complete",
    "warning",
  ]) {
    const before = starts.length;
    sound.cue(name, 2);
    assert.ok(starts.length > before, name);
  }
  const count = starts.length;
  sound.setPaused(true);
  assert.equal(contexts[0].state, "suspended");
  sound.cue("tap");
  sound.setPaused(false);
  assert.equal(contexts[0].state, "running");
  sound.setVolume(-0.1);
  sound.cue("tap");
  sound.dispose();
  sound.unlock();
  sound.cue("tap");
  assert.equal(contexts.length, 1);
  assert.equal(contexts[0].state, "closed");
  assert.equal(starts.length, count);
});

test("fallback needs an exact local voice and ignores stale callbacks", (t) => {
  const { sound, voices, utterances, cancel } = setup(t);
  sound.unlock();
  voices.push(
    { lang: "bn-IN", localService: false },
    { lang: "hi-IN", localService: true },
  );
  const speak = () => sound.speak("hi", "হ্যালো", "bn", "arun");
  speak();
  assert.equal(sound.speaking(), false);
  assert.equal(utterances.length, 0);
  voices.push({ lang: "bn_IN", localService: true });
  sound.setVolume(0.4);
  speak();
  assert.equal(utterances[0].voice, voices[2]);
  assert.equal(utterances[0].volume, 0.4);
  speak();
  assert.equal(cancel.mock.callCount(), 1);
  utterances[0].onend();
  assert.equal(sound.speaking(), true);
  sound.setVoice(false);
  speak();
  assert.equal(sound.speaking(), false);
  assert.equal(utterances.length, 2);
  sound.setVoice(true);
  speak();
  sound.setPaused(true);
  assert.equal(sound.speaking(), false);
  assert.equal(sound.needsCaptions(), true, "pausing system speech must preserve the instruction");
});

test("bundled audio wins, retries a compatible format, caches and stops on mute", async (t) => {
  const { sound, voices, starts, utterances } = setup(t, {
    "../voices/en/intro.mp3": "/bad.mp3",
    "../voices/en/intro.ogg": "/good.ogg",
  });
  voices.push({ lang: "en-IN", localService: true });
  const fetch = t.mock.method(globalThis, "fetch", async (url, opts) => {
    assert.equal(opts.mode, "same-origin");
    assert.equal(opts.redirect, "error");
    assert.equal(opts.credentials, "omit");
    return new Response("test", { status: url === "/bad.mp3" ? 404 : 200 });
  });
  sound.unlock();
  const speak = () => sound.speak("intro", "Hello", "en", "aed", -0.25);
  speak();
  assert.equal(sound.speaking(), true);
  await flush();
  const first = starts.at(-1);
  assert.ok(first.buffer.clip);
  first.onended();
  assert.equal(sound.speaking(), false);
  speak();
  await flush();
  assert.equal(starts.at(-1).buffer, first.buffer);
  assert.equal(
    fetch.mock.calls.filter((c) => c.arguments[0] === "/good.ogg").length,
    1,
  );
  assert.equal(utterances.length, 0);
  sound.setVolume(0);
  assert.equal(starts.at(-1).stopped, true);
  assert.equal(sound.speaking(), false);
});

test("switching scenes during a load cannot resurrect audio or start fallback speech", async (t) => {
  const { sound, voices, starts, utterances } = setup(t, {
    "../voices/hi/question.wav": "/question.wav",
  });
  const { promise, resolve } = Promise.withResolvers();
  const fetch = t.mock.method(globalThis, "fetch", () => promise);
  voices.push({ lang: "hi-IN", localService: true });
  sound.unlock();
  sound.scene("pain");
  sound.speak("question", "नमस्ते", "hi", "coach");
  sound.scene("review");
  assert.equal(fetch.mock.calls[0].arguments[1].signal.aborted, true);
  resolve(new Response("test"));
  await flush();
  assert.equal(sound.speaking(), false);
  assert.ok(!starts.some((s) => s.buffer?.clip));
  assert.equal(utterances.length, 0);
});

test("production accepts only safe dialogue records", () => {
  const good = { actor: "mira", text: "Hello" };
  assert.throws(() => plan({ en: { "../bad": good } }, "en"));
  assert.throws(() => plan({ en: { old: "legacy" } }, "en"));
  assert.throws(() =>
    plan({ en: { id: { ...good, actor: "someone" } } }, "en"),
  );
  assert.throws(() =>
    plan({ en: { id: { ...good, text: "x".repeat(2501) } } }, "en"),
  );
  assert.throws(() => plan({ en: { id: good } }, "es"));
});

test("draft tool defaults to no writes or requests, preflights cast, skips existing files", async (t) => {
  const hi = {
    hello: { actor: "mira", text: "नमस्ते" },
    reply: { actor: "arun", text: "हाँ" },
    done: { actor: "coach", text: "शाबाश" },
  };
  t.mock.method(console, "log", () => {});
  t.mock.method(fs, "readFile", async (url) => {
    assert.ok(url.pathname.endsWith("/src/dialogue.json"));
    return JSON.stringify({ hi });
  });
  t.mock.method(fs, "access", async (url) => {
    if (!url.pathname.endsWith("/done.mp3"))
      throw Object.assign(Error("missing"), { code: "ENOENT" });
  });
  const mkdir = t.mock.method(fs, "mkdir", async () => {});
  const write = t.mock.method(fs, "writeFile", async () => {});
  const fetch = t.mock.method(globalThis, "fetch", async () =>
    Response.json({ audios: [Buffer.from("audio").toString("base64")] }),
  );
  const env = {
    SARVAM_API_KEY: "mock",
    SARVAM_MODEL: "mock",
    SARVAM_SPEAKER_MIRA: "one",
  };
  await produce("hi");
  await assert.rejects(produce("hi", true, env), /SARVAM_SPEAKER_ARUN/);
  assert.equal(fetch.mock.callCount(), 0);
  assert.equal(mkdir.mock.callCount(), 0);
  assert.equal(write.mock.callCount(), 0);
  await produce("hi", true, { ...env, SARVAM_SPEAKER: "two" });
  const bodies = fetch.mock.calls.map((c) => JSON.parse(c.arguments[1].body));
  assert.deepEqual(
    bodies.map((b) => b.speaker),
    ["one", "two"],
  );
  assert.equal(bodies[0].language_code, "hi-IN");
  assert.equal(bodies[0].output_audio_codec, "mp3");
  assert.equal(bodies[0].text, hi.hello.text);
  assert.equal(write.mock.callCount(), 2);
  const [url, bytes, options] = write.mock.calls[0].arguments;
  assert.ok(url.pathname.endsWith("/voice-drafts/hi/hello.mp3"));
  assert.equal(options.flag, "wx");
  assert.equal(bytes.toString(), "audio");
});
