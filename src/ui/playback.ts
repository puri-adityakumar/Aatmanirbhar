import type { createOffice } from "../office.js";
import type { createSound } from "../sound/index.ts";
import type { Preferences } from "../game/preferences.ts";
import type { GuideOrigin } from "./guide.ts";
import { advance, idle, quakeAmount, start, type Input } from "../game/engine.ts";
import { obstaclesForActors } from "../game/direction.ts";
import { officeExample } from "../game/example.ts";
import { narration } from "../game/narration.ts";
import { current, description, fields, isOffice } from "../field/catalog.ts";
import { fieldNarration } from "../field/narration.ts";
import { createFieldHUD } from "../field/hud.ts";
import { createHUD } from "./hud.ts";
import { badge } from "./panels.ts";
import { text } from "../copy.ts";
import { guideText } from "../i18n/guide.ts";
import { icon } from "./icons.ts";
import "./playback.css";

type Room = Awaited<ReturnType<typeof createOffice>>;

// A demonstration is a separate practice session. It never borrows the live
// state, speaker queue, simulation clock, completion badge or AED rotation.
export function demonstration(
  room: Room,
  p: Preferences,
  sound: ReturnType<typeof createSound>,
  origin: GuideOrigin,
) {
  const id = current(p);
  const script = isOffice(id) ? undefined : fields.get(id);
  const field = script?.create(room.renderer, "practice", (cue) => sound.cue(cue));
  const run = isOffice(id) ? start(id, "practice", p.arrestPlays % 2 === 0) : undefined;
  const lines = narration(sound);
  const fieldLines = fieldNarration(sound);
  sound.scene(id);
  let at = 0,
    done = false;
  let officeHUD: ReturnType<typeof createHUD> | undefined;
  let fieldHUD: ReturnType<typeof createFieldHUD> | undefined;
  let stage: HTMLElement;
  let lastAction = "",
    highlightUntil = 0;
  const endButton = origin === "pause" ? "begin" : "try-example";

  function mount(parent: HTMLElement) {
    const t = guideText[p.language],
      c = text[p.language];
    const endLabel = origin === "pause" ? c.resume : t.tryIt;
    parent.innerHTML = `<section class="playback hud" aria-label="${t.playing} · ${description(p, id).title}">
      <div class="showcase" inert></div>
      ${badge("pause", "pause", c.pause)}
      <div class="demo-label">${icon("play")}${t.playing}</div>
      <kbd class="demo-motion pc" hidden></kbd>
      <button class="demo-exit" data-do="skip">${t.skip} ${icon("arrow")}</button>
      <div class="demo-finish" hidden>
        <h2>${description(p, id).title}</h2>
        <button class="primary" data-do="${endButton}">${endLabel}${icon("arrow")}</button>
        ${origin === "menu" ? `<button class="minor" data-do="begin">${c.home}</button>` : ""}
      </div>
    </section>`;
    stage = parent.querySelector<HTMLElement>(".playback")!;
    const target = stage.querySelector<HTMLElement>(".showcase")!;
    if (field) fieldHUD = createFieldHUD(target, { ...p, mode: "practice" });
    else officeHUD = createHUD(target, p);
    lastAction = "";
    if (done) showEnd();
  }

  function showEnd() {
    done = true;
    sound.scene("review");
    stage.classList.add("ended");
    stage.querySelector<HTMLElement>(".demo-finish")!.hidden = false;
    if (!stage.closest("[inert]"))
      stage.querySelector<HTMLButtonElement>(".demo-finish .primary")!.focus({ preventScroll: true });
  }

  function highlight(i: Input) {
    const button = i.crouch
      ? "crouch"
      : i.use
        ? "use"
        : i.call
          ? "call"
          : i.signal
            ? "signal"
            : i.press
              ? "press"
              : "";
    if (button) highlightUntil = at + (button === "press" ? 0.22 : 0.58);
    if (button !== lastAction && (button || at > highlightUntil)) {
      if (lastAction) stage.querySelector("#btn-" + lastAction)?.classList.remove("illustrated");
      lastAction = button;
      if (button) stage.querySelector("#btn-" + button)?.classList.add("illustrated");
    }
  }

  function frame(dt: number, playing: boolean) {
    if (done) return;
    const n = Math.max(1, Math.ceil(dt * 60));
    const h = dt / n;
    let movement = idle();
    if (playing)
      for (let k = 0; k < n; k++) {
        const i = run ? officeExample(run, p.language) : script!.example(at, h);
        if (run) advance(run, i, h, obstaclesForActors(run));
        else field!.advance(i, h, sound.speaking());
        at += h;
        movement = i;
        highlight(i);
      }
    const key = stage.querySelector<HTMLElement>(".demo-motion")!;
    const move = movement.forward
      ? movement.forward > 0
        ? "W"
        : "S"
      : movement.side
        ? movement.side > 0
          ? "D"
          : "A"
        : movement.dx
          ? movement.dx > 0
            ? "→"
            : "←"
          : "";
    if (playing) {
      key.hidden = !move;
      if (key.textContent !== move) key.textContent = move;
    }
    const stick = stage.querySelector<HTMLElement>("#stick");
    if (playing && stick) {
      stick.style.setProperty("--x", movement.side * 75 + "%");
      stick.style.setProperty("--y", -movement.forward * 75 + "%");
    }
    if (field) {
      const state = field.read(p.language);
      if (state.result) return showEnd();
      if (id === "fire") sound.scene(state.outside ? "fire-outside" : "fire");
      if (playing) fieldLines.advance(state, p.language);
      room.prepareField(p, false, dt);
      const arms = field.draw(p, dt, false, at);
      room.drawHands(arms, p, dt, at);
      fieldHUD?.refresh(state);
    } else if (run) {
      if (run.stage === "done") return showEnd();
      for (const cue of run.cues.splice(0)) sound.cue(cue);
      sound.setQuake(quakeAmount(run));
      const caption = playing ? lines.advance(run, p.language) : undefined;
      const who = caption && run.elapsed < caption.voiceUntil ? caption.actor : null;
      room.draw(run, false, p, dt, at, who);
      officeHUD?.refresh(run, caption, room.marker(run), false, sound.needsCaptions());
    }
    // Most actions disappear as soon as the game accepts them. Keep the
    // last labelled button in the inert demonstration through the pulse.
    // The next HUD refresh takes over again as soon as the pulse ends.
    if (lastAction) {
      const active = stage.querySelector<HTMLElement>("#btn-" + lastAction);
      if (active?.querySelector("span")?.textContent) active.hidden = false;
    }
  }

  return {
    mount,
    frame,
    complete: () => done,
    dispose() {
      fieldLines.clear();
      lines.clear();
      field?.dispose();
    },
  };
}
