import type { Cue } from "./mixer.ts";

export type Foley = Partial<Record<"office" | "movement" | "rattle", string>>;

// The MP3 sheet holds twelve half-second cuts. Starting them on the audio
// clock avoids timers, extra requests and gaps while decoding the next foot.
const slotCount = 12;
const duration = 0.5;

export function createFoley(
  ctx: AudioContext,
  urls: Foley,
  buses: { world: GainNode; room: GainNode; tremor: GainNode },
) {
  const controller = new AbortController();
  const { signal } = controller;
  let office: AudioBufferSourceNode | undefined;
  let rattle: AudioBufferSourceNode | undefined;
  let movement: AudioBuffer | undefined;
  let rumble: AudioBuffer | undefined;
  let began: number | undefined;
  let lastStep = 0, lastCrawl = 0;

  async function load(url: string, ready: (buffer: AudioBuffer) => void) {
    try {
      const result = await fetch(url, {
        signal, mode: "same-origin", credentials: "omit", redirect: "error",
      });
      if (!result.ok) return;
      const buffer = await ctx.decodeAudioData(await result.arrayBuffer());
      if (!signal.aborted) ready(buffer);
    } catch {
      // The procedural mixer keeps working if an individual effect is absent.
    }
  }

  function source(buffer: AudioBuffer, bus: GainNode, level: number, pan?: number) {
    const sound = ctx.createBufferSource();
    sound.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.value = level;
    sound.connect(gain);
    if (pan !== undefined) {
      const position = ctx.createStereoPanner();
      position.pan.value = pan;
      gain.connect(position).connect(bus);
    } else gain.connect(bus);
    return sound;
  }

  function startRattle() {
    if (began === undefined || rattle || !rumble) return;
    // If decoding took longer than the pre-tremor dialogue, join in sync.
    const offset = ctx.currentTime - began;
    if (offset >= rumble.duration) return;
    rattle = source(rumble, buses.tremor, 0.92);
    rattle.start(ctx.currentTime, offset);
  }

  if (urls.office) void load(urls.office, (buffer) => {
    office = source(buffer, buses.room, 0.38);
    office.loop = true;
    office.start();
  });
  if (urls.movement) void load(urls.movement, (buffer) => {
    if (buffer.duration >= duration * slotCount - 0.04) movement = buffer;
  });
  let requested = false;
  function scene(earthquake: boolean, shaking: boolean) {
    if (earthquake && urls.rattle && !requested) {
      requested = true;
      void load(urls.rattle, (buffer) => {
        rumble = buffer;
        startRattle();
      });
    }
    if (shaking && began === undefined) {
      began = ctx.currentTime;
      startRattle();
    } else if (!shaking && began !== undefined) {
      began = undefined;
      rattle?.stop();
      rattle = undefined;
    }
  }

  function action(cue: Cue, pan: number) {
    if (!movement) return false;
    let slot: number, level: number;
    if (cue === "step") {
      lastStep = (lastStep + 1 + Math.floor(Math.random() * 5)) % 6;
      slot = lastStep;
      level = 0.74;
    } else if (cue === "crawl") {
      lastCrawl = (lastCrawl + 1 + Math.floor(Math.random() * 2)) % 3;
      slot = 7 + lastCrawl;
      level = 0.45;
    } else if (cue === "drop") {
      slot = 6;
      level = 0.52;
    } else if (cue === "grab") {
      slot = 10;
      level = 0.57;
    } else if (cue === "press") {
      slot = 11;
      level = 0.32;
    } else return false;
    const sound = source(movement, buses.world, level, pan);
    sound.playbackRate.value = 0.95 + Math.random() * 0.1;
    sound.start(ctx.currentTime, slot * duration, duration - 0.018);
    return true;
  }

  return {
    scene, action,
    dispose() {
      controller.abort();
      office?.stop();
      rattle?.stop();
    },
  };
}
