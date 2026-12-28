import type { Preferences } from "../game/preferences.ts";
import { current, description, fields, isOffice } from "../field/catalog.ts";
import { fieldKeys } from "../field/types.ts";
import { guideText } from "../i18n/guide.ts";
import { text } from "../copy.ts";
import { icon, type Icon } from "./icons.ts";
import { watchButton } from "./film.ts";

export type Device = "touch" | "keyboard";

export function help(p: Preferences, device: Device, inLesson: boolean, playback: boolean) {
  const c = text[p.language],
    t = guideText[p.language];
  const id = inLesson && !playback ? "quake" : current(p);
  const touch = device === "touch";
  const rows: string[] = [];
  function action(label: string, ico: Icon, key: string, hold = false) {
    if (touch && !ico) return;
    const keys = key
      .split(" ")
      .map((k) => `<kbd>${k}</kbd>`)
      .join("");
    rows.push(
      `<div><dt>${label}</dt><dd>${hold ? `<small>${c.hold}</small>` : ""}${touch ? icon(ico) : keys}</dd></div>`,
    );
  }
  action(c.move, "move", "W A S D");
  action(touch ? t.swipe : t.drag, "drag", "← → I K");
  if (!touch) {
    if (!inLesson && "requestPointerLock" in document.body) action(t.lock, "drag", t.mouse + " ×2");
    if (id !== "fire" && (playback || !inLesson)) action(c.run, "move", "Shift");
    action(c.switchView, "camera", "V");
  }
  if (id === "quake") {
    action(c.crouch, "crouch", "C");
    action(c.holdOn, "drag", "E", true);
    if (playback || !inLesson) action(c.signal, "talk", "G");
  } else if (id === "pain" || id === "arrest") {
    action(c.call, "phone", "F");
    if (id === "pain") {
      action(c.ask, "pair", "G");
      action(c.reassure, "talk", "E", true);
      action(c.guide, "pair", "G");
    } else {
      action("112 + AED", "arrest", "G");
      action(c.fetch, "arrest", "G");
      action(c.check, "eye", "E");
      if (!touch) action(c.aim, "move", "W A S D");
      action(c.stack, "drag", "E");
      action(c.compress, "pain", c.space);
      action(c.handsOff, "hand", "E");
      action(c.shock, "bolt", "E");
    }
  } else {
    for (const binding of fields.get(id)!.bindings(p.language)) {
      const [key, icon] = fieldKeys[binding.action];
      action(binding.label, icon, key);
    }
  }
  action(c.pause, "pause", "Esc");

  return `<div class="reference">
    ${
      inLesson
        ? ""
        : `<div class="guide-links">
      <button class="primary" data-do="lesson">${icon("practice")}${id === "quake" ? t.basics : t.movement}</button>
      <button class="item" data-do="example">${icon("play")}${t.demo}</button>
    </div>`
    }
    <div class="reference-heading"><h3>${description(p, id).short}</h3>
      <div class="switch" role="group" aria-label="${c.input}">
        <button data-do="device" data-value="touch" aria-pressed="${touch}">${t.touchscreen}</button>
        <button data-do="device" data-value="keyboard" aria-pressed="${!touch}">${t.keyboard}</button>
      </div>
    </div>
    <dl class="bindings">${rows.join("")}</dl>
    ${isOffice(id) && !inLesson ? watchButton(c) : ""}
    <details>
      <summary>${c.practice} / ${c.simulation} ${icon("chevron")}</summary>
      <p>${c.modesHelp}</p>
      <p class="hint">${description(p, id).lesson}</p>
    </details>
    <p class="notice">${c.warning} ${c.urgent} ${c.safety}</p>
  </div>`;
}
