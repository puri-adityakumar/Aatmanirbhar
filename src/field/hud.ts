import { text } from "../copy.ts";
import type { Preferences } from "../game/preferences.ts";
import { fieldKeys as keys, type FieldAction, type FieldFrame } from "./types.ts";
import { badge } from "../ui/panels.ts";
import { icon } from "../ui/icons.ts";

export function createFieldHUD(parent: HTMLElement, p: Preferences) {
  const c = text[p.language];
  parent.innerHTML = `<div class="hud field" id="hud">
    ${badge("pause", "pause", c.pause)}
    <div id="task" role="status" hidden></div>
    <div id="bearing" hidden aria-hidden="true">${icon("arrow")}</div>
    <div class="subtitle" role="status" hidden><strong></strong> <span></span></div>
    <div id="point"></div>
    <div id="stick" aria-label="${c.move}"><i></i></div>
    <div class="actions">${Object.entries(keys)
      .map(
        ([act, [key, name]]) =>
          `<button class="action" id="btn-${act}" data-input="${act}" hidden><i>${icon(name)}</i><kbd>${key}</kbd><span></span></button>`,
      )
      .join("")}</div>
  </div>`;
  const find = (q: string) => parent.querySelector<HTMLElement>(q)!;
  const hud = find(".field"),
    task = find("#task"),
    bearing = find("#bearing");
  const subtitle = find(".subtitle"),
    speaker = find(".subtitle strong"),
    message = find(".subtitle span");
  const buttons = (Object.keys(keys) as FieldAction[]).map((key) => ({
    key,
    button: find("#btn-" + key),
    label: find("#btn-" + key + " span"),
  }));
  function set(el: HTMLElement, value = "") {
    if (value !== el.textContent) el.textContent = value;
  }
  function refresh(frame: FieldFrame) {
    if (hud.dataset.stage !== frame.stage) hud.dataset.stage = frame.stage;
    hud.classList.toggle("danger", !!frame.danger);
    const practice = p.mode === "practice";
    task.hidden = !practice || !frame.objective || frame.objective === frame.message;
    set(task, frame.objective);
    bearing.hidden = !practice || !frame.direction;
    if (frame.direction && bearing.dataset.dir !== frame.direction)
      bearing.dataset.dir = frame.direction;
    // Text is the authoritative cue in these scenes even with speech off.
    subtitle.hidden = !frame.message;
    set(speaker, frame.speaker);
    set(message, frame.message);
    for (const { key, button, label } of buttons) {
      const value = frame.actions[key];
      button.hidden = !value;
      if (!value) continue;
      set(label, value);
      button.classList.toggle("hot", key === "use" || key === "call");
      if (key === "use") {
        button.classList.toggle("hold-action", frame.hold !== undefined);
        if (frame.hold !== undefined) {
          button.style.setProperty("--part", frame.hold * 100 + "%");
          button.style.setProperty("--pct", frame.hold * 360 + "deg");
        }
      }
    }
  }
  return { refresh };
}
