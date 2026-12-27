import lines from "../dialogue.json" with { type: "json" };
import duration from "../voice-duration.json" with { type: "json" };
import type { Language } from "../copy.ts";
import type { createSound } from "../sound/index.ts";
import type { Actor } from "../sound/mixer.ts";
import { miraAt, arunAt } from "./direction.ts";
import { deviceTime, guideTime, observationTime, walkIn, type Line, type Run } from "./engine.ts";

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
// A queued suggestion can age out before it starts. A bystander already
// speaking can finish their sentence until the underlying situation changes.
const useful = (r: Run, id: Line, playing = false) => {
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
      return r.signalAt < 0 && r.responderAt < 0;
    case "place":
      return r.stage === "place";
    case "push":
      return r.stage === "press" || r.stage === "resume";
    case "analyse":
      return r.stage === "analyse";
    case "both":
    case "fetch":
      return (playing || r.elapsed - r.signalAt < 10) && r.padsAt < 0;
    case "calling":
    case "answer":
      return r.stage === "pain";
    case "guide":
    case "rest":
      return r.stage === "pain" && (playing || (r.responderAt < 0 && r.monitored < 3.2));
    case "watch":
    case "still":
      return r.stage === "pain" && (playing || r.responderAt < 0);
    default:
      return true;
  }
};

function fitsBeforeHandover(r: Run, seconds: number) {
  if (r.signalAt < 0) return true;
  const remaining = Math.max(observationTime - r.monitored, guideTime - (r.elapsed - r.signalAt), 0);
  return seconds + 0.35 < remaining + walkIn;
}

export function narration(sound: Pick<ReturnType<typeof createSound>, "speak" | "stopSpeech" | "speaking">) {
  let line: Caption | undefined;
  let language: Language;
  let movedAt = 0;
  let coveredAt = -1;
  const queue: Line[] = [];
  function clear() {
    line = undefined;
    movedAt = 0;
    coveredAt = -1;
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
    // This only holds the results screen for the last reply. Responders,
    // controls and all scoring continue to use the simulation clock.
    if (id === "safe" || id === "takeover")
      r.reviewAfter = Math.max(r.reviewAfter, line.voiceUntil + 0.16);
    sound.speak(id, text, language, actor, pan);
  }
  function advance(r: Run, lang: Language) {
    if (lang !== language) {
      // The pause menu can change language in the middle of a conversation.
      // Keep queued replies and translate the current line on resume.
      const previous = line;
      line = undefined;
      language = lang;
      if (previous) {
        sound.stopSpeech();
        if (previous.voiceUntil > r.elapsed && useful(r, previous.id, true)) play(previous.id, r);
      }
    }
    // Collect all cues from the frame. A late recognition can coincide with
    // dispatch or pad application. Never replay a stale AED instruction.
    const events = r.announcements.splice(0);
    if (r.motor.speed > 0.16) movedAt = r.elapsed;
    if (!r.covered) coveredAt = -1;
    else if (coveredAt < 0) coveredAt = r.elapsed;
    // A playing crawl cue ends with vital head and neck protection. Never
    // start a stale cue, but let that clause finish once it has begun.
    const finishing = (line?.id === "crawl" && r.stage === "shake") ||
      (line?.id === "answer" && r.story === "pain" && r.stage === "handover");
    if (line && !finishing && !useful(r, line.id, true)) {
      sound.stopSpeech();
      line = undefined;
    }
    let now: Line | undefined;
    for (const id of events) {
      if (!useful(r, id)) continue;
      if (urgent.has(id)) {
        // A fast hands-off action can land between "Stand clear" and
        // "Do not touch". Keep the safety instruction audible. The HUD
        // already indicates analysis and the decision always interrupts.
        if (id === "analyse" && line?.id === "clear" && sound.speaking()) continue;
        // Quick players can check on the team while Mira is still asking.
        // Acknowledge the action now and let the NPCs take turns speaking.
        if (
          (id === "safe" && line?.id === "quiet") ||
          (id === "takeover" && line?.id === "answer" && r.story === "pain")
        ) {
          queue.splice(0, queue.length, id);
          continue;
        }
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
    // On a cold cache decoding can start a little after the subtitle. Give a
    // playing clip room to finish, bounded so a failed request cannot stall play.
    const finishingAudio = line && r.elapsed < line.voiceUntil + 1.05 && sound.speaking();
    if (r.stage === "handover" && (
      (line && finishingAudio && (line.id === "safe" || line.id === "takeover")) ||
      queue.includes("safe") || queue.includes("takeover")
    ))
      r.reviewAfter = Math.max(r.reviewAfter, r.elapsed + 0.2);
    if (now) {
      if (now !== "gasp") queue.length = 0;
      if (now !== line?.id || r.elapsed >= line.voiceUntil) play(now, r);
    } else if (!line || (!finishingAudio && r.elapsed >= line.voiceUntil + 0.035)) {
      while (queue.length) {
        const next = queue[0];
        if (!useful(r, next)) {
          queue.shift();
          continue;
        }
        if (next === "crawl" && r.elapsed - movedAt < 0.55) break;
        if (next === "grip" && r.elapsed - coveredAt < 0.65) break;
        if ((next === "both" || next === "fetch") && r.stage === "check") break;
        queue.shift();
        if ((next === "rest" || next === "still" || next === "guide" || next === "watch") &&
          !fitsBeforeHandover(r, duration[lang][next])) continue;
        if ((next === "both" || next === "fetch") && r.fetchAt >= 0 &&
          r.elapsed + duration[lang][next] > r.fetchAt + deviceTime) continue;
        if (next === "push" && r.stage === "press" && r.fetchAt >= 0 &&
          r.elapsed + duration[lang].push > r.fetchAt + deviceTime) continue;
        play(next, r);
        break;
      }
    }
    if (line && !finishingAudio && r.elapsed > line.until) line = undefined;
    return line;
  }
  return { clear, advance };
}
