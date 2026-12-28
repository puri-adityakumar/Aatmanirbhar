import { createSound } from "./index.ts";
import type { Preferences } from "../game/preferences.ts";
import lines from "../dialogue.json" with { type: "json" };
import durations from "../voice-duration.json" with { type: "json" };

export function configure(sound: ReturnType<typeof createSound>, p: Preferences) {
  sound.setVoice(p.voice);
  sound.setEffects(p.effects);
  sound.setVolume(p.muted ? 0 : p.volume);
}

// The session's audio context is suspended in settings. A short, independent
// preview leaves the ongoing conversation at its exact playback position.
export function audioPreview(p: Preferences) {
  let preview: ReturnType<typeof createSound> | undefined;
  let timer = 0;
  function stop() {
    clearTimeout(timer);
    preview?.dispose();
    preview = undefined;
  }
  function play() {
    stop();
    if (p.muted || p.volume === 0) return;
    preview = createSound();
    configure(preview, p);
    preview.scene("review");
    preview.unlock();
    preview.cue(p.voice ? "tap" : "complete");
    if (p.voice) preview.speak("tea", lines[p.language].tea.text, p.language, "mira");
    timer = window.setTimeout(stop, (p.voice ? durations[p.language].tea + 1.2 : 1.8) * 1000);
  }
  return {
    play,
    stop,
    refresh() {
      if (preview) configure(preview, p);
    },
  };
}
