export type FieldScene = "fire" | "fire-outside" | "flood";
type Layer = "street" | "embers" | "alarm" | "rain";

// Short mono loops, made only on first use. Keep the same bandwidth and
// memory cost on phones and on high sample rate desktop audio devices.
const rate = 12000;
const lengths = { street: 7.9, embers: 5.4, alarm: 4.8, rain: 6.7 };
const radians = (2 * Math.PI) / rate;
const random = () => 2 * Math.random() - 1;

function alarm(data: Float32Array) {
  // A stylised, soft-edged call with two quieter corridor reflections.
  for (const start of [0.52, 1.05, 1.58]) {
    const at = Math.round(start * rate);
    for (let i = 0; i < rate * 0.32; i++) {
      const t = i / rate;
      const edge = Math.min(1, t / 0.026, (0.32 - t) / 0.075);
      const phase = radians * i * (1140 - 9 * t);
      const tone = 0.023 * edge * (Math.sin(phase) + 0.14 * Math.sin(2 * phase));
      data[at + i] += tone;
      data[at + i + rate * 0.052] += tone * 0.23;
      data[at + i + rate * 0.121] += tone * 0.1;
    }
  }
}

function impacts(data: Float32Array, samples: Float32Array, wet: boolean) {
  // Scatter little groups of taps on a canopy, punctuated by heavier drops
  // in puddles. The dry version is sparser, shorter and mostly noise.
  const interval = () => Math.round((rate / (wet ? 45 : 3.5)) * (1 + 0.9 * random()));
  for (let at = interval(); at < data.length; at += interval()) {
    const drop = wet && Math.random() < 0.065;
    const hz = drop ? 620 + 350 * random() : 1900 + 1150 * random();
    const length = Math.round(rate * (drop ? 0.083 : 0.029 + 0.016 * random()));
    const level = (drop ? 0.033 : wet ? 0.03 : 0.035) * (0.63 + 0.37 * random());
    const resonance = drop ? 0.6 : wet ? 0.34 : 0.09;
    const start = Math.floor(Math.random() * samples.length);
    let noise = 0;
    for (let i = 0; i < length; i++) {
      const tail = 1 - i / length;
      const env = Math.min(1, i / 30) * tail * tail * tail;
      const phase = radians * hz * i * (drop ? 1.16 - 0.16 * tail : 1);
      noise += 0.65 * (samples[(start + i) % samples.length] - noise);
      const hit = noise + resonance * Math.sin(phase);
      data[(at + i) % data.length] += level * env * hit;
    }
  }
}

function render(ctx: AudioContext, layer: Layer, noise: AudioBuffer) {
  const buffer = ctx.createBuffer(1, Math.round(lengths[layer] * rate), rate);
  const data = buffer.getChannelData(0);
  if (layer === "alarm") {
    alarm(data);
    return buffer;
  }

  // Vary the wash underneath the individual impacts. Let tyre noise
  // briefly rise above the distant traffic as a vehicle passes.
  const samples = noise.getChannelData(0);
  const offset = Math.floor(Math.random() * samples.length);
  let air = 0,
    mid = 0,
    low = 0,
    swell = 1,
    target = 1;
  for (let i = 0; i < data.length; i++) {
    if (i % 3200 === 0) target = 1 + 0.48 * random();
    swell += 0.0006 * (target - swell);
    air += 0.63 * (samples[(offset + i) % samples.length] - air);
    mid += 0.14 * (air - mid);
    low += 0.037 * (mid - low);
    let wash: number;
    if (layer === "street") {
      const distance = 12 * (i / data.length - 0.52);
      const pass = 1 / (1 + distance * distance);
      wash = 0.061 * low + 0.008 * mid + pass * (0.02 * mid + 0.009 * air);
    } else if (layer === "rain") wash = 0.014 * air + 0.027 * mid;
    else wash = 0.031 * mid + 0.031 * low;
    const edge = Math.min(1, i / 512, (data.length - 1 - i) / 512);
    data[i] = wash * swell * edge;
  }
  if (layer !== "street") impacts(data, samples, layer === "rain");
  return buffer;
}

export function createFields(ctx: AudioContext, world: GainNode, noise: AudioBuffer) {
  const buffers = new Map<Layer, AudioBuffer>();
  const playing = new Map<Layer, { bus: GainNode; sources: AudioBufferSourceNode[] }>();

  function level(layer: Layer, value: number) {
    const current = playing.get(layer);
    if (!value) {
      if (!current) return;
      current.bus.gain.setTargetAtTime(0, ctx.currentTime, 0.035);
      for (const source of current.sources) source.stop(ctx.currentTime + 0.25);
      playing.delete(layer);
      return;
    }
    if (current) {
      current.bus.gain.setTargetAtTime(value, ctx.currentTime, 0.19);
      return;
    }
    const buffer = buffers.get(layer) ?? render(ctx, layer, noise);
    buffers.set(layer, buffer);
    const bus = ctx.createGain();
    bus.gain.value = 0;
    bus.connect(world);
    // Offset and detune the two sides so impacts and swells drift apart.
    // Keep the alarm in one place, including as it recedes outdoors.
    const sources = (layer === "alarm" ? [-0.24] : [-0.65, 0.65]).map((pan) => {
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const panner = ctx.createStereoPanner();
      panner.pan.value = pan;
      source.connect(panner).connect(bus);
      source.playbackRate.value = pan > 0 ? 0.927 : 1;
      source.start(0, pan > 0 ? lengths[layer] * 0.43 : 0);
      return source;
    });
    playing.set(layer, { bus, sources });
    bus.gain.setTargetAtTime(value, ctx.currentTime, 0.12);
  }

  return {
    scene(scene?: FieldScene) {
      level("street", scene === "fire-outside" ? 1 : scene ? 0.58 : 0);
      level("alarm", scene === "fire" ? 1 : scene === "fire-outside" ? 0.12 : 0);
      level("embers", scene === "fire" ? 1 : 0);
      level("rain", scene === "flood" ? 1 : 0);
    },
    dispose() {
      for (const { sources } of playing.values()) for (const source of sources) source.stop();
      playing.clear();
      buffers.clear();
    },
  };
}
