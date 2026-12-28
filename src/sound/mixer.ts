import { createFoley, type Foley } from "./foley.ts";
import { createFields, type FieldScene } from "./fields.ts";

export type Scene = "menu" | "quake" | "pain" | "arrest" | "review" | FieldScene;
export type Cue =
  | "step"
  | "crawl"
  | "drop"
  | "grab"
  | "press"
  | "tick"
  | "phone"
  | "aed"
  | "tap"
  | "complete"
  | "warning";
export type Actor = "mira" | "arun" | "coach" | "aed";

const roomLevels: Record<Scene, number> = {
  menu: 0.72,
  quake: 0.86,
  pain: 0.55,
  arrest: 0.38,
  fire: 0,
  "fire-outside": 0,
  flood: 0,
  review: 0,
};

const vary = (low: number, high: number) => low + Math.random() * (high - low);
export const clamp = (value: number, min = 0) =>
  Number.isFinite(value) ? Math.max(min, Math.min(1, value)) : 0;

export function createMixer(ctx: AudioContext, volume = 1, sounds: Foley = {}) {
  function gain(output: AudioNode, value = 1) {
    const node = ctx.createGain();
    node.gain.value = value;
    node.connect(output);
    return node;
  }

  function position(output: AudioNode, pan: number) {
    const node = ctx.createStereoPanner();
    node.pan.value = clamp(pan, -1);
    node.connect(output);
    return node;
  }

  function filter(type: BiquadFilterType, hz: number, q: number) {
    const node = ctx.createBiquadFilter();
    node.type = type;
    node.frequency.value = hz;
    node.Q.value = q;
    return node;
  }

  // A transparent center and rounded peaks leave headroom even with hot dialogue.
  const ceiling = ctx.createWaveShaper();
  ceiling.curve = Float32Array.from({ length: 1025 }, (_, i) => {
    const x = i / 512 - 1;
    return Math.abs(x) <= 0.6
      ? x
      : Math.sign(x) * (0.6 + 0.3 * Math.tanh((Math.abs(x) - 0.6) / 0.3));
  });
  const master = gain(ctx.destination, volume);
  ceiling.connect(master);
  const effects = gain(ceiling);
  const world = gain(effects);
  const room = gain(world, 0);
  const tremor = gain(world, 0);
  const foley = createFoley(ctx, sounds, { world, room, tremor });

  // One shared noise source buffer, read at different positions and speeds.
  const air = ctx.createBuffer(1, ctx.sampleRate * 5, ctx.sampleRate);
  const samples = air.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = vary(-1, 1);

  function noise() {
    const src = ctx.createBufferSource();
    src.buffer = air;
    src.loop = true;
    return src;
  }

  function bed(
    bus: GainNode,
    pan: number,
    hz: number,
    level: number,
    rate: number,
  ) {
    const src = noise();
    src.playbackRate.value = rate;
    const amplitude = gain(position(bus, pan), level);
    src
      .connect(filter("bandpass", hz, 0.78))
      .connect(filter("lowpass", hz * 2.4, -3))
      .connect(amplitude);
    // Offset the swells so the floor and walls never pulse in lockstep.
    if (bus === tremor) {
      const swell = ctx.createOscillator();
      swell.frequency.value = hz < 100 ? 0.73 : 1.27;
      const depth = ctx.createGain();
      depth.gain.value = level * 0.26;
      swell.connect(depth).connect(amplitude.gain);
      swell.start();
    }
    src.start(0, vary(0, 5));
  }
  // Distant ventilation, diffuse upper air, then two independent structural resonances.
  bed(room, -0.54, 210, 0.054, 0.91);
  bed(room, 0.62, 730, 0.018, 1.04);
  bed(tremor, -0.15, 62, 0.88, 0.79);
  bed(tremor, 0.24, 124, 0.32, 0.96);

  // Short impacts share a panner and audio-clock origin across their layers.
  function event(bus: AudioNode, pan: number) {
    const out = position(bus, pan);
    const now = ctx.currentTime;
    function envelope(
      level: number,
      duration: number,
      at: number,
      attack: number,
    ) {
      const amp = gain(out, 0);
      amp.gain.setValueAtTime(0, at);
      amp.gain.linearRampToValueAtTime(level, at + attack);
      amp.gain.exponentialRampToValueAtTime(0.00001, at + duration);
      return amp;
    }
    function ring(
      hz: number,
      level: number,
      duration: number,
      delay = 0,
      endHz = hz,
    ) {
      const tone = ctx.createOscillator();
      const at = now + delay;
      tone.frequency.setValueAtTime(hz, at);
      if (endHz !== hz)
        tone.frequency.exponentialRampToValueAtTime(
          endHz,
          at + duration * 0.48,
        );
      tone.connect(
        envelope(level, duration, at, Math.min(0.009, duration * 0.04)),
      );
      tone.start(at);
      tone.stop(at + duration);
    }
    function rustle(
      hz: number,
      level: number,
      duration: number,
      delay = 0,
      attack = 0.004,
    ) {
      const src = noise();
      const at = now + delay;
      src
        .connect(filter("bandpass", hz, 0.85))
        .connect(envelope(level, duration, at, attack));
      src.start(at, vary(0, 5));
      src.stop(at + duration);
    }
    return { ring, rustle };
  }

  let foot = 1;
  function cue(name: Cue, pan?: number) {
    const moving = name === "step" || name === "crawl";
    if (moving) foot *= -1;
    // Keep the metronome and device cues clear of dialogue ducking.
    const bus = moving || name === "drop" || name === "grab" ? world : effects;
    const direction = pan ?? (moving ? foot * 0.16 : 0);
    const natural = foley.action(name, direction);
    if (natural && moving) return;
    const { ring, rustle } = event(bus, direction);
    switch (name) {
      case "step":
        rustle(vary(145, 205), 0.86, 0.22);
        ring(vary(115, 132), 0.052, 0.16, 0, 73);
        rustle(vary(730, 1100), 0.18, 0.19, 0.052, 0.016);
        break;
      case "crawl":
        rustle(vary(480, 720), 0.29, 0.39, 0, 0.062);
        rustle(188, 0.48, 0.16, 0.13);
        break;
      case "drop":
        if (!natural) rustle(810, 0.23, 0.42, 0, 0.08);
        rustle(130, 1.15, 0.4, 0.14);
        ring(103, 0.058, 0.26, 0.14, 58);
        break;
      case "grab":
        if (!natural) rustle(620, 0.34, 0.19);
        ring(270, 0.047, 0.11, 0, 186);
        rustle(1150, 0.095, 0.14, 0.058);
        break;
      case "press":
        rustle(220, 0.85, 0.22, 0, 0.012);
        ring(135, 0.068, 0.18, 0, 78);
        if (!natural) rustle(750, 0.12, 0.21, 0.09, 0.028);
        break;
      case "tick":
        ring(890, 0.092, 0.096);
        ring(1370, 0.025, 0.048);
        break;
      case "phone":
        for (const delay of [0, 0.22]) {
          ring(440, 0.05, 0.4, delay);
          ring(554, 0.042, 0.4, delay);
        }
        break;
      case "aed":
        ring(660, 0.075, 0.35);
        ring(880, 0.062, 0.36, 0.14);
        break;
      case "tap":
        ring(510, 0.052, 0.094, 0, 418);
        rustle(1460, 0.057, 0.05);
        break;
      case "complete":
        ring(392, 0.064, 0.68);
        ring(493.88, 0.06, 0.7, 0.085);
        ring(587.33, 0.056, 0.87, 0.18);
        break;
      case "warning":
        ring(415, 0.07, 0.36);
        ring(330, 0.067, 0.45, 0.15);
    }
  }

  let scene: Scene = "menu",
    amount = 0,
    keys = 0,
    desk = 0;
  let fields: ReturnType<typeof createFields> | undefined;
  let field: FieldScene | undefined;
  let silent = false,
    effectsOn = true;

  function updateFields() {
    const next =
      scene === "fire" || scene === "fire-outside" || scene === "flood"
        ? scene
        : undefined;
    // A suspended context keeps its exact playhead. Defer building a new
    // soundscape while paused or muted, even if the player changes scenes.
    if (next === field) return;
    field = silent || !effectsOn ? undefined : next;
    if (field) fields ??= createFields(ctx, world, air);
    fields?.scene(field);
  }

  let timer: ReturnType<typeof setTimeout> | undefined;
  function ambience() {
    let next: number;
    if (amount > 0) {
      const { ring, rustle } = event(tremor, vary(-0.76, 0.76));
      // A loose desk panel followed by occasional glass-on-glass double strikes.
      rustle(vary(110, 230), 0.74, 0.31);
      ring(vary(145, 205), 0.051, 0.21, 0, 110);
      if (Math.random() < 0.22 + amount * 0.38) {
        const hz = vary(960, 1460);
        ring(hz, 0.027, 0.44, 0.03);
        ring(hz * 1.78, 0.009, 0.25, 0.03);
        ring(hz * 1.03, 0.018, 0.33, vary(0.064, 0.13));
      }
      next = vary(190, 440) / (0.35 + amount);
    } else {
      if (!keys) {
        desk = Math.random() < 0.5 ? -0.64 : 0.48;
        keys = Math.floor(vary(2, 8));
      }
      const { ring, rustle } = event(room, desk + vary(-0.05, 0.05));
      const space = --keys === 0;
      ring(space ? 295 : vary(470, 720), space ? 0.021 : 0.012, 0.072);
      rustle(vary(1150, 1950), vary(0.052, 0.092), 0.072);
      rustle(860, 0.045, 0.056, vary(0.03, 0.057));
      next = space ? vary(980, 3200) : vary(68, 191);
    }
    timer = setTimeout(ambience, next);
  }

  function update(next: Scene, shaking: number, quiet: boolean) {
    silent = quiet;
    if (next !== "quake") shaking = 0;
    const changed = scene !== next || !!amount !== !!shaking;
    if (changed || silent) {
      clearTimeout(timer);
      timer = undefined;
      keys = 0;
    }
    scene = next;
    amount = shaking;
    foley.scene(scene === "quake", amount > 0);
    updateFields();
    room.gain.setTargetAtTime(roomLevels[scene], ctx.currentTime, 0.16);
    tremor.gain.setTargetAtTime(amount, ctx.currentTime, amount ? 0.17 : 0.06);
    if (
      !silent &&
      timer === undefined &&
      (amount || scene === "menu" || scene === "quake")
    )
      timer = setTimeout(ambience, amount ? 125 : 480);
  }

  function play(
    buffer: AudioBuffer,
    actor: Actor,
    pan: number,
    done: () => void,
  ) {
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const amp = gain(position(ceiling, pan), 0);
    if (actor === "aed") {
      src
        .connect(filter("highpass", 260, 0))
        .connect(filter("lowpass", 4300, 0))
        .connect(amp);
    } else src.connect(amp);
    amp.gain.setTargetAtTime(0.84, ctx.currentTime, 0.002);
    src.onended = done;
    src.start();
    return () => {
      src.onended = null;
      amp.gain.setTargetAtTime(0, ctx.currentTime, 0.003);
      src.stop(ctx.currentTime + 0.018);
    };
  }

  return {
    cue,
    update,
    play,
    volume: (level: number) =>
      master.gain.setTargetAtTime(level, ctx.currentTime, 0.012),
    effects(level: number) {
      effects.gain.setTargetAtTime(level, ctx.currentTime, 0.012);
      effectsOn = level > 0;
      updateFields();
    },
    duck: (active: boolean) =>
      world.gain.setTargetAtTime(
        active ? 0.35 : 1,
        ctx.currentTime,
        active ? 0.035 : 0.19,
      ),
    dispose() {
      clearTimeout(timer);
      fields?.dispose();
      foley.dispose();
      master.disconnect();
      void ctx.close().catch(() => {});
    },
  };
}
