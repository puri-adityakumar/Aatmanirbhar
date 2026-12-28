import "./settings.css";
import { text } from "../copy.ts";
import type { Preferences } from "../game/preferences.ts";
import { guideText } from "../i18n/guide.ts";
import { canFill, full } from "./display.ts";
import { icon, type Icon } from "./icons.ts";
import type { Tab } from "./panels.ts";

function choice(action: "tab" | "view" | "quality", value: string, selected: boolean, body: string) {
  return `<button type="button" data-do="${action}" data-value="${value}" aria-pressed="${selected}">${body}</button>`;
}

function action(name: string, symbol: Icon, label: string) {
  return `<button type="button" class="item" data-do="${name}">${icon(symbol)}${label}</button>`;
}

function choices(p: Preferences, key: "view" | "quality") {
  const c = text[p.language];
  const label = key === "view" ? c.camera : c.quality;
  const values = key === "view" ? (["first", "third"] as const) : (["auto", "low", "high"] as const);
  const buttons = values.map((value) => choice(key, value, p[key] === value, c[value]));
  return `<div class="setting choices">
    <span id="setting-${key}">${label}</span>
    <div class="switch" role="group" aria-labelledby="setting-${key}">${buttons.join("")}</div>
  </div>`;
}

function slider(p: Preferences, key: "volume" | "effects" | "sensitivity") {
  const value = key === "volume" && p.muted ? 0 : p[key];
  const [min, max] = key === "sensitivity" ? [0.25, 2.5] : [0, 1];
  const id = `setting-${key}`;
  return `<div class="setting slider">
    <label for="${id}">${text[p.language][key]}</label>
    <input id="${id}" data-change="${key}" type="range" min="${min}" max="${max}" step="0.01" value="${value}" aria-describedby="${id}-value">
    <output id="${id}-value" for="${id}">${Math.round(value * 100)}%</output>
  </div>`;
}

function option(p: Preferences, key: "reduced" | "voice" | "captions") {
  return `<label class="setting">${text[p.language][key]}
    <input class="toggle" type="checkbox" role="switch" data-change="${key}" ${p[key] ? "checked" : ""}>
  </label>`;
}

export function settingScreen(p: Preferences, tab: Tab, language: (p: Preferences) => string): string {
  const c = text[p.language];
  const symbols = { display: "display", sound: "audio", input: "move" } as const;
  const tabs = (["display", "sound", "input"] as const)
    .map((name) => choice("tab", name, tab === name, icon(symbols[name]) + c[name]))
    .join("");

  let content: string;
  if (tab === "display") {
    const mode = full() ? "windowed" : "fullscreen";
    content = `${choices(p, "view")}${choices(p, "quality")}${option(p, "reduced")}
      ${canFill() ? action("fullscreen", mode, c[mode]) : ""}`;
  } else if (tab === "sound") {
    content = `<div class="setting"><span>${c.language}</span>${language(p)}</div>
      <div class="sound-pair">${slider(p, "volume")}${slider(p, "effects")}</div>
      <div class="sound-pair">${option(p, "voice")}${option(p, "captions")}</div>
      ${action("sound-test", "play", guideText[p.language].soundTest)}`;
  } else {
    content = `${slider(p, "sensitivity")}
      ${action("reset-controls", "retry", guideText[p.language].reset)}
      ${action("help", "help", c.controls)}`;
  }

  return `<div class="tabs" role="group" aria-label="${c.settings}">${tabs}</div>
    <div class="option-list" role="group" aria-label="${c[tab]}">${content}</div>`;
}
