import lines from "../dialogue.json" with { type: "json" };
import duration from "../voice-duration.json" with { type: "json" };
import type { Language } from "../copy.ts";
import type { createSound } from "../sound/index.ts";
import type { Actor } from "../sound/mixer.ts";
import { miraAt, arunAt } from "./direction.ts";
import { type Line, type Run } from "./engine.ts";

export type Caption = { id: Line; actor: Actor; text: string; until: number; voiceUntil: number };
const urgent = new Set<Line>([
  "quake",
  "glass",
  "door",
  "stay",
  "quiet",
  "safe",
  "awake",
  "gasp",
  "pads",
  "clear",
  "analyse",
  "shock",
  "noShock",
  "resume",
  "takeover",
]);
const confirmations = new Set<Line>(["calling", "answer", "fetch", "both", "guide", "connected"]);
const useful = (r: Run, id: Line) => {
  switch (id) {
    case "tea":
    case "rumble":
      return r.stage === "normal";
    case "drop":
      return !r.motor.crouched && r.stage === "shake";
    case "crawl":
      return !r.covered && r.stage === "shake";
    case "grip":
      return !r.grip && r.stage === "shake";
    case "check":
      return r.checkedAt < 0;
    case "urgent":
      return r.callAt < 0;
    case "help":
      return r.signalAt < 0;
    case "place":
      return r.stage === "place";
    case "push":
      return r.stage === "press" || r.stage === "resume";
    case "analyse":
      return r.stage === "analyse";
    case "both":
    case "fetch":
      return r.elapsed - r.signalAt < 10 && r.padsAt < 0;
    case "calling":
    case "guide":
    case "answer":
    case "rest":
    case "watch":
    case "still":
      return r.stage === "pain";
    default:
      return true;
  }
};

export function narration(sound: Pick<ReturnType<typeof createSound>, "speak" | "stopSpeech">) {
  let line: Caption | undefined;
  let language: Language;
  const queue: Line[] = [];
  function clear() {
    line = undefined;
    queue.length = 0;
    sound.stopSpeech();
  }
  function play(id: Line, r: Run) {
    const { actor, text } = lines[language][id] as { actor: Actor; text: string };
    const seconds = duration[language][id];
    const until = r.elapsed + Math.max(seconds + 0.42, 2.4);
    let pan = 0;
    if (actor === "mira" || actor === "arun") {
      const p = actor === "mira" ? miraAt(r) : arunAt(r);
      const { x, z, yaw } = r.motor;
      pan = Math.sin(yaw) * (p.z - z) + Math.cos(yaw) * (p.x - x);
      pan = Math.max(-0.54, Math.min(0.54, pan * 0.39));
    }
    line = { id, actor, text, until, voiceUntil: r.elapsed + seconds };
    sound.speak(id, text, language, actor, pan);
  }
  function advance(r: Run, lang: Language) {
    if (lang !== language) {
      clear();
      language = lang;
    }
    // Collect all cues from the frame. A late recognition can coincide with
    // dispatch or pad application. Never replay a stale AED instruction.
    const events = r.announcements.splice(0);
    let now: Line | undefined;
    for (const id of events) {
      if (!useful(r, id)) continue;
      if (urgent.has(id)) {
        if (
          id === "pads" &&
          (now === "gasp" || (line?.id === "gasp" && line.voiceUntil > r.elapsed))
        )
          continue;
        now = id;
      } else if (id !== line?.id && !queue.includes(id)) {
        if (confirmations.has(id)) {
          const before = queue.findIndex((q) => !confirmations.has(q));
          queue.splice(before < 0 ? queue.length : before, 0, id);
        } else queue.push(id);
      }
    }
    if (now) {
      if (now !== "gasp") queue.length = 0;
      if (now !== line?.id || r.elapsed >= line.voiceUntil) play(now, r);
    } else if (!line || r.elapsed >= line.voiceUntil + 0.035 || !useful(r, line.id)) {
      while (queue.length) {
        const next = queue.shift()!;
        if (useful(r, next)) {
          play(next, r);
          break;
        }
      }
    }
    if (line && r.elapsed > line.until) line = undefined;
    return line;
  }
  return { clear, advance };
}
