import { createEngine } from "./engine.ts";

// Eager URLs also work in the standalone build, where Vite inlines the bytes.
const clips = import.meta.glob<string>(
  ["../voices/*/*.mp3", "../voices/*/*.ogg", "../voices/*/*.wav"],
  { query: "?url", import: "default", eager: true },
);

export function createSound() {
  return createEngine(clips);
}
