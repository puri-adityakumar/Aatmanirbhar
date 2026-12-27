import type { Copy } from "../copy.ts";
import type { Story } from "../game/engine.ts";
import { icon } from "./icons.ts";

// Static paths on Pages, inline data URLs in the standalone file. No media
// element exists until a player explicitly asks for a clip.
const files = import.meta.glob<string>("../media/*.mp4", {
  eager: true,
  import: "default",
  query: "?url",
});
const clips = {
  quake: { file: "office-drill", source: "MSG Thomas Hovie · Oregon National Guard · 2015" },
  pain: { file: "blood-flow", source: "" },
  arrest: { file: "compressions", source: "SrA Evan Porter · Air University · 2025" },
} satisfies Record<Story, { file: string; source: string }>;

export function watchButton(c: Copy) {
  return `<button class="watch" data-do="film" type="button">${icon("film")}<span>${c.watchClip}</span></button>`;
}

export function filmPanel(c: Copy, story: Story, close: string) {
  const { source } = clips[story];
  return `<div class="scrim film"><section role="dialog" tabindex="-1" aria-modal="true" aria-labelledby="clip-title">
    <div class="panel-top"><h2 id="clip-title">${c.clip[story]}</h2>${close}</div>
    <video muted playsinline controls preload="none" aria-labelledby="clip-title" aria-describedby="clip-description"></video>
    <p role="alert" hidden>${c.clipUnavailable}</p>
    <p class="sr-only" id="clip-description">${c.stories[story].lesson}</p>
    ${source ? `<small lang="en">${source} · DVIDS<br>The appearance of U.S. Department of War (DoW) visual information does not imply or constitute DoW endorsement.</small>` : ""}
  </section></div>`;
}

export function playFilm(dialog: HTMLElement, story: Story) {
  const video = dialog.querySelector("video")!;
  const showError = () => {
    if (!video.isConnected || video.hidden) return;
    video.hidden = true;
    dialog.querySelector<HTMLElement>('[role="alert"]')!.hidden = false;
    dialog.querySelector<HTMLElement>("#clip-description")!.classList.remove("sr-only");
  };
  const url = files[`../media/${clips[story].file}.mp4`];
  if (!url) return showError();
  video.addEventListener("error", showError, { once: true });
  video.src = url;
  // Native controls remain usable when automatic playback is restricted.
  void video.play().catch(() => {
    if (video.error) showError();
  });
}
