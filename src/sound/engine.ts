import {
  clamp,
  createMixer,
  type Actor,
  type Cue,
  type Scene,
} from "./mixer.ts";

import type { Language } from "../languages.ts";
import type { Foley } from "./foley.ts";

function localVoice(lang: Language, actor: Actor) {
  if (!globalThis.speechSynthesis || !globalThis.SpeechSynthesisUtterance)
    return;
  const voices = speechSynthesis.getVoices().filter((voice) => {
    const tag = voice.lang.toLowerCase().replace("_", "-");
    return (
      voice.localService === true && (tag === lang || tag === lang + "-in")
    );
  });
  if (!voices.length) return;
  const index = { mira: 0, arun: 1, coach: 2, aed: 3 }[actor];
  return voices[index % voices.length];
}

export function createEngine(clips: Record<string, string>, sounds: Foley = {}) {
  let ctx: AudioContext | undefined;
  let mix: ReturnType<typeof createMixer> | undefined;
  let unlocked = false,
    disposed = false,
    paused = false,
    enabled = true;
  let scene: Scene = "menu",
    quake = 0,
    effects = 1,
    volume = 1;
  let line: AbortController | undefined;
  let missingVoice = false;
  let native: SpeechSynthesisUtterance | undefined;
  let stopClip: (() => void) | undefined;
  const cache = new Map<string, AudioBuffer>();
  let bytes = 0;

  function update() {
    mix?.update(scene, scene === "quake" ? quake : 0, paused || !volume);
  }

  function unlock() {
    if (disposed) return;
    if (!unlocked) {
      unlocked = true;
      // Trigger enumeration here. Some platforms populate the list asynchronously.
      try {
        globalThis.speechSynthesis?.getVoices();
      } catch {
        /* unavailable */
      }
    }
    if (!ctx && globalThis.AudioContext) {
      try {
        ctx = new AudioContext({ latencyHint: "interactive" });
        mix = createMixer(ctx, volume, sounds);
        mix.effects(effects);
        update();
      } catch {
        void ctx?.close().catch(() => {});
        ctx = undefined;
      }
    }
    if (ctx) void (paused ? ctx.suspend() : ctx.resume()).catch(() => {});
  }

  function finish(request: AbortController) {
    if (line !== request) return;
    line = undefined;
    native = undefined;
    stopClip = undefined;
    mix?.duck(false);
  }

  function stopSpeech() {
    if (!line) return;
    line.abort();
    stopClip?.();
    const cancel = !!native;
    finish(line);
    if (cancel) speechSynthesis.cancel();
  }

  async function loadClip(
    audio: AudioContext,
    url: string,
    signal: AbortSignal,
  ) {
    const cached = cache.get(url);
    if (cached) return cached;
    // Only Vite asset URLs or inline audio, with no redirects or credentials.
    const response = await fetch(url, {
      signal,
      mode: "same-origin",
      credentials: "omit",
      redirect: "error",
    });
    if (!response.ok) throw Error("Clip unavailable");
    const buffer = await audio.decodeAudioData(await response.arrayBuffer());
    signal.throwIfAborted();
    bytes += buffer.length * buffer.numberOfChannels * 4;
    cache.set(url, buffer);
    // Bound decoded PCM on phones even when the user cycles through all languages.
    for (const [key, old] of cache) {
      if (bytes <= 12 * 1024 * 1024) break;
      cache.delete(key);
      bytes -= old.length * old.numberOfChannels * 4;
    }
    return buffer;
  }

  async function playLine(
    request: AbortController,
    id: string,
    text: string,
    lang: Language,
    actor: Actor,
    pan: number,
  ) {
    const done = () => finish(request);
    if (ctx && mix) {
      for (const ext of ["mp3", "ogg", "wav"]) {
        const url = clips[`../voices/${lang}/${id}.${ext}`];
        if (!url) continue;
        try {
          const buffer = await loadClip(ctx, url, request.signal);
          if (request.signal.aborted) return;
          stopClip = mix.play(buffer, actor, pan, done);
          mix.duck(true);
          return;
        } catch {
          if (request.signal.aborted) return;
          // The browser may lack a decoder for this format. Try the next clip.
        }
      }
    }
    const voice = localVoice(lang, actor);
    if (!voice || paused || !text.trim()) {
      missingVoice = true;
      return done();
    }
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.volume = volume;
    utterance.rate = actor === "aed" ? 0.9 : 0.98;
    utterance.onend = done;
    utterance.onerror = () => {
      if (line === request) missingVoice = true;
      done();
    };
    native = utterance;
    mix?.duck(true);
    speechSynthesis.speak(utterance);
  }

  return {
    unlock,
    setEffects(value: number) {
      effects = clamp(value);
      mix?.effects(effects);
    },
    setVolume(value: number) {
      const next = clamp(value);
      if (next === volume) return;
      volume = next;
      if (!volume) stopSpeech();
      if (native) native.volume = volume;
      mix?.volume(volume);
      update();
    },
    setVoice(value: boolean) {
      enabled = value;
      if (!enabled) stopSpeech();
    },
    setPaused(value: boolean) {
      if (value === paused) return;
      paused = value;
      // Web Audio freezes clip position. System speech has a shared, global
      // pause switch, so cancel only our current utterance and leave it alone.
      if (paused && native) {
        missingVoice = true;
        stopSpeech();
      }
      if (ctx) void (paused ? ctx.suspend() : ctx.resume()).catch(() => {});
      update();
    },
    scene(next: Scene) {
      if (scene === next) return;
      stopSpeech();
      scene = next;
      quake = 0;
      update();
    },
    setQuake(value: number) {
      const next = clamp(value);
      if (quake === next || scene !== "quake") return;
      quake = next;
      update();
    },
    cue(name: Cue, pan?: number) {
      if (!paused && volume) mix?.cue(name, pan);
    },
    speak(id: string, text: string, lang: Language, actor: Actor, pan = 0) {
      if (!unlocked || disposed || paused || !volume || !enabled) return;
      stopSpeech();
      missingVoice = false;
      const request = new AbortController();
      line = request;
      void playLine(request, id, text, lang, actor, clamp(pan, -1)).catch(() => {
        if (line === request) missingVoice = true;
        finish(request);
      });
    },
    stopSpeech,
    speaking: () => !!line,
    needsCaptions: () => missingVoice,
    dispose() {
      if (disposed) return;
      disposed = true;
      stopSpeech();
      mix?.dispose();
      mix = undefined;
      ctx = undefined;
      cache.clear();
    },
  };
}
