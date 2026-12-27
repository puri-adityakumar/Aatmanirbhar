import { isLanguage, type Language } from "../languages.ts";
import type { View } from "../motion/index.ts";
import type { Story, Mode } from "./engine.ts";

export type Preferences = {
  language: Language;
  view: View;
  quality: "low" | "auto" | "high";
  sensitivity: number;
  reduced: boolean;
  muted: boolean;
  volume: number;
  effects: number;
  voice: boolean;
  captions: boolean;
  mode: Mode;
  story: Story;
  wins: string[];
  arrestPlays: number;
};
const key = "aatmanirbhar/1";
export function loadPreferences(): Preferences {
  const p: Preferences = {
    language: "en",
    view: "first",
    quality: "auto",
    sensitivity: 1,
    reduced: matchMedia("(prefers-reduced-motion: reduce)").matches,
    muted: false,
    volume: 0.84,
    effects: 0.9,
    voice: true,
    captions: true,
    mode: "practice",
    story: "quake",
    wins: [],
    arrestPlays: 0,
  };
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? "{}");
    for (const name of ["reduced", "muted", "voice", "captions"] as const)
      if (typeof data[name] === "boolean") p[name] = data[name];
    if (isLanguage(data.language)) p.language = data.language;
    if (["low", "high", "auto"].includes(data.quality)) p.quality = data.quality;
    if (data.view === "third") p.view = data.view;
    if (data.mode === "simulation") p.mode = data.mode;
    if (["pain", "arrest"].includes(data.story)) p.story = data.story;
    if (Number.isFinite(data.sensitivity))
      p.sensitivity = Math.max(0.25, Math.min(2.5, data.sensitivity));
    for (const name of ["volume", "effects"] as const)
      if (Number.isFinite(data[name])) p[name] = Math.max(0, Math.min(1, data[name]));
    if (Array.isArray(data.wins))
      p.wins = data.wins.filter((n: unknown) => typeof n === "string").slice(0, 6);
    if (Number.isInteger(data.arrestPlays)) p.arrestPlays = data.arrestPlays;
  } catch {
    /* Local storage can be disabled in a private window or standalone file. */
  }
  return p;
}
export function savePreferences(p: Preferences) {
  try {
    localStorage.setItem(key, JSON.stringify(p));
  } catch {
    /* Settings still last until reload. */
  }
}
