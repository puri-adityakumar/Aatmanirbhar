import type { Language } from "../languages.ts";
import type { createSound } from "../sound/index.ts";
import type { FieldFrame } from "./types.ts";
import dialogue from "../dialogue.json" with { type: "json" };

type Voice = Pick<ReturnType<typeof createSound>, "speak" | "stopSpeech">;

// Repeated visual frames do not repeat the line. Only selected events are
// voiced. The original message is always available on screen, including
// on devices with neither a corresponding recording nor a local voice.
export function fieldNarration(sound: Voice) {
  let previous: string | undefined;
  function clear() {
    if (previous) sound.stopSpeech();
    previous = undefined;
  }
  function advance(frame: FieldFrame, language: Language) {
    const id = frame.speech;
    if (!id || frame.result) {
      previous = undefined;
      return;
    }
    const text = id === "message" ? frame.message : dialogue[language][id].text;
    if (!text) return;
    const key = `${language}/${id}/${text}`;
    if (key === previous) return;
    previous = key;
    const actor = id === "drop" ? "mira" : frame.speaker ? "arun" : "coach";
    sound.speak(id, text, language, actor);
  }
  return { advance, clear };
}
