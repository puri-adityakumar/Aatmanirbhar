import { createEngine } from "./engine.ts";
import office from "./foley/office.mp3";
import movement from "./foley/movement.mp3";
import rattle from "./foley/rattle.mp3";

// Eager URLs also work in the standalone build, where Vite inlines the bytes.
const clips = import.meta.glob<string>(
  ["../voices/*/*.mp3", "../voices/*/*.ogg", "../voices/*/*.wav"],
  { query: "?url", import: "default", eager: true },
);

export function createSound() {
  return createEngine(clips, { office, movement, rattle });
}
