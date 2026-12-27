// Keep the drill usable with no sound, no network and no generated voice pack.
const clips = import.meta.glob<string>("./voices/*/*.mp3", {
  query: "?url",
  import: "default",
  eager: true,
});
let ctx: AudioContext | undefined,
  noise: AudioBufferSourceNode | undefined,
  clip: HTMLAudioElement | undefined;
let timer = 0;
export function unlock() {
  if (!window.AudioContext) return;
  ctx ??= new AudioContext();
  if (ctx.state === "suspended") void ctx.resume();
}
export function silence() {
  noise?.stop();
  noise = undefined;
  clearInterval(timer);
  clip?.pause();
  clip = undefined;
}
export function sound(
  language: string,
  line: string,
  shaking: boolean,
  quiet: boolean,
) {
  silence();
  if (quiet) return;
  const url = clips["./voices/" + language + "/" + line + ".mp3"];
  if (url) {
    clip = new Audio(url);
    clip.play().catch(() => {});
  }
  if (!ctx || !shaking) return;
  const audio = ctx;
  const buffer = audio.createBuffer(1, audio.sampleRate * 3, audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() - 0.5) * 0.64;
  const low = audio.createBiquadFilter();
  low.type = "lowpass";
  low.frequency.value = 165;
  noise = audio.createBufferSource();
  noise.buffer = buffer;
  noise.loop = true;
  noise.connect(low).connect(audio.destination);
  noise.start();
  function clink() {
    const tone = audio.createOscillator(),
      volume = audio.createGain();
    tone.frequency.value = 840 + Math.random() * 460;
    const at = audio.currentTime;
    volume.gain.setValueAtTime(0.024, at);
    volume.gain.exponentialRampToValueAtTime(0.0001, at + 0.138);
    tone.connect(volume).connect(audio.destination);
    tone.start(at);
    tone.stop(at + 0.15);
  }
  clink();
  timer = window.setInterval(() => {
    if (Math.random() > 0.46) clink();
  }, 360);
}
