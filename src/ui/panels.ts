import logo from "../mark.svg";
import sarvam from "../../docs/media/sarvam-white.svg";
import { filmPanel, watchButton } from "./film.ts";
import { canFill, full } from "./display.ts";
import { icon, type Icon } from "./icons.ts";
import { text, languages, type Copy } from "../copy.ts";
import { summary } from "../game/results.ts";
import { stories, type Run, type Story, type Action } from "../game/engine.ts";
import type { Preferences } from "../game/preferences.ts";

export type Panel = "pause" | "settings" | "help" | "film";
export type Tab = "display" | "sound" | "input";
export function badge(kind: Icon, action: string, title: string, cls = "") {
  return `<button class="tool ${cls}" type="button" data-do="${action}" aria-label="${title}" title="${title}">${icon(kind)}</button>`;
}
export function brand(c: Copy) {
  return `<div class="brand"><img src="${logo}" width="38" height="38" alt=""><span>${c.name}</span></div>`;
}
function language(p: Preferences) {
  return `<label class="language">${icon("globe")}<select aria-label="${text[p.language].language}" data-change="language">${Object.entries(
    languages,
  )
    .map(
      ([id, l]) =>
        `<option lang="${id}" value="${id}" ${p.language === id ? "selected" : ""}>${l}</option>`,
    )
    .join("")}</select>${icon("chevron")}</label>`;
}
const pair = (name: string, val: string, pressed: boolean, body: string) =>
  `<button data-do="${name}" data-value="${val}" aria-pressed="${pressed}">${body}</button>`;
export function title(p: Preferences, ready: boolean, failed: boolean) {
  const c = text[p.language],
    story = c.stories[p.story];
  const launched = p.wins.some((n) => n.startsWith(p.story + "-"));
  return `<section class="home screen">
    <header>${brand(c)}<div class="tools">${language(p)}${badge("help", "help", c.controls)}${badge("settings", "settings", c.settings)}</div></header>
    <div class="feature">
      <div class="eyebrow">${icon("location")}${c.office}${launched ? icon("tick") : ""}</div>
      <h1>${story.title}</h1>

      <div class="modes switch" role="group" aria-label="${c.series}">
        ${(["practice", "simulation"] as const).map((m) => pair("mode", m, p.mode === m, icon(m) + c[m])).join("")}
      </div>

      <div class="launch"><button id="start" class="primary" data-do="${failed ? "reload" : "start"}" ${!ready && !failed ? "disabled" : ""}>${icon(failed ? "retry" : ready ? "play" : "clock")} <span>${failed ? c.reload : ready ? c.launch : c.loading}</span>${ready ? "<kbd>↵</kbd>" : ""}</button>

        ${watchButton(c)}
      </div>
      ${failed ? `<p role="alert">${c.loadError}</p>` : ""}
    </div>

    <footer>
      <nav aria-label="${c.intro}">${stories.map((s, i) => chapter(s, i, p)).join("")}</nav>
      <div class="footnote"><div class="powered" lang="en">Powered by <img src="${sarvam}" alt="Sarvam" width="76" height="12"></div><span>${c.warning}</span></div>
    </footer>
  </section>`;
}
function chapter(s: Story, i: number, p: Preferences) {
  const c = text[p.language];
  const done = p.wins.some((n) => n.startsWith(s + "-"));
  return `<button class="chapter" data-do="story" data-value="${s}" aria-pressed="${p.story === s}">
     <span class="number">0${i + 1}</span>
     ${icon(s)}<span>${c.stories[s].short}</span>${done ? `<i aria-label="${c.complete}">${icon("tick")}</i>` : ""}
  </button>`;
}
function slider(key: "volume" | "effects" | "sensitivity", min: number, max: number, p: Preferences) {
  const value = key === "volume" && p.muted ? 0 : p[key];
  return `<label class="setting"><span>${text[p.language][key]}</span><input data-change="${key}" type="range" min="${min}" max="${max}" step="0.01" value="${value}"><output>${Math.round(value * 100)}%</output></label>`;
}
function option(key: "reduced" | "voice" | "captions", p: Preferences) {
  return `<label class="setting">${text[p.language][key]}<input class="toggle" type="checkbox" data-change="${key}" ${p[key] ? "checked" : ""}></label>`;
}
function settingScreen(p: Preferences, tab: Tab) {
  const c = text[p.language];

  const tabs = (
    [
      ["display", "display"],
      ["sound", "audio"],
      ["input", "move"],
    ] as const
  )
    .map(([name, ico]) => pair("tab", name, tab === name, icon(ico) + c[name]))
    .join("");
  const category = {
    display: `<div class="setting"><span>${c.camera}</span><div class="switch">${(["first", "third"] as const).map((v) => pair("view", v, p.view === v, c[v])).join("")}</div></div>
   <div class="setting"><span>${c.quality}</span><div class="switch">${(["auto", "low", "high"] as const).map((q) => pair("quality", q, p.quality === q, c[q])).join("")}</div></div>
   ${option("reduced", p)}
   ${canFill() ? menuButton("fullscreen", full() ? "windowed" : "fullscreen", full() ? c.windowed : c.fullscreen) : ""}`,
    sound: `<div class="setting"><span>${c.language}</span>${language(p)}</div>${slider("volume", 0, 1, p)}${slider("effects", 0, 1, p)}${option("voice", p)}${option("captions", p)}`,
    input: `${slider("sensitivity", 0.25, 2.5, p)}${menuButton("help", "help", c.controls)}`,
  };
  return `<div class="tabs">${tabs}</div><div class="option-list">${category[tab]}</div>`;
}
function help(c: Copy, story: Story) {
  const lines = [
    [c.move, "W A S D"],
    [c.look, "← → I K"],
    [c.run, "Shift"],
    [c.switchView, "V"],
    [c.pause, "Esc"],
  ];
  if (story === "quake") lines.push([c.crouch, "C"], [c.holdOn, c.hold + " E"], [c.signal, "G"]);
  else {
    lines.push([c.call, "F"], [c.ask, "G"], [c.check, "E"]);
    if (story === "arrest")
      lines.push(
        [c.aim, "W A S D"],
        [c.stack + " / " + c.handsOff + " / " + c.shock, "E"],
        [c.compress, c.space],
      );
  }
  return `<p class="pc">${c.dragHelp}</p><p class="mobile">${c.touchHelp}</p>
    <dl class="bindings pc">${lines.map(([label, key]) => `<div><dt>${label}</dt><dd><kbd>${key}</kbd></dd></div>`).join("")}</dl>
    <p>${c.modesHelp}</p><p class="hint">${c.stories[story].lesson}</p>
    <p class="notice">${c.warning} ${c.urgent} ${c.safety}</p>`;
}
const menuButton = (action: string, ico: Icon, body: string, primary = false) =>
  `<button class="${primary ? "primary" : "item"}" data-do="${action}">${icon(ico)}${body}</button>`;
export function panel(which: Panel, p: Preferences, tab: Tab) {
  const c = text[p.language];
  if (which === "film") return filmPanel(c, p.story, badge("exit", "back", c.close));

  return `<div class="scrim ${which}"><section tabindex="-1" role="dialog" aria-modal="true" aria-labelledby="panel-title" class="panel">
 <div class="panel-top"><h2 id="panel-title">${which === "settings" ? c.settings : which === "pause" ? c.paused : c.controls}</h2>${badge("exit", "back", c.close)}</div>
 ${
   which === "settings"
     ? settingScreen(p, tab)
     : which === "help"
       ? help(c, p.story)
       : `<div class="pause-actions">
 ${menuButton("resume", "play", c.resume, true)}
 ${menuButton("restart", "retry", c.restart)}
 ${menuButton("settings", "settings", c.settings)}
 ${menuButton("help", "help", c.controls)}
 ${menuButton("home", "house", c.home)}</div>`
 }
 </section>
 ${which === "pause" ? `<aside><div class="eyebrow">${icon(p.story)}${c[p.mode]}</div><h2>${c.stories[p.story].title}</h2></aside><small>${c.warning} ${c.urgent}</small>` : ""}
 </div>`;
}
function history(r: Run, c: Copy) {
  const actions: Record<Story, Action[]> = {
    quake: ["drop", "cover", "grip", "checkTeam"],
    pain: ["call", "ask", "check", "rest", "watch", "guide", "guideAuto", "handover"],
    arrest: [
      "check",
      "call",
      "ask",
      "fetch",
      "place",
      "compress",
      "clear",
      "shock",
      "noShock",
      "resume",
      "handover",
    ],
  };
  const seen = new Set<Action>();
  return r.history
    .filter((h) => {
      if (!h.correct || seen.has(h.action) || !actions[r.story].includes(h.action)) return false;
      seen.add(h.action);
      return true;
    })
    .map(
      (h) =>
        `<li>${icon("tick")}<span>${c.event[h.action]}</span><time>${h.at.toFixed(1)}${c.seconds}</time></li>`,
    )
    .join("");
}
export function debrief(r: Run, p: Preferences) {
  const c = text[p.language];
  const list = history(r, c);
  const { stats, feedback, hint } = summary(r, c);
  const primary = r.passed
    ? menuButton("next", "arrow", c.next, true)
    : menuButton("replay", "retry", c.retry, true);
  const secondary = r.passed
    ? menuButton("replay", "retry", c.playAgain)
    : r.mode === "simulation"
      ? menuButton("practice", "practice", c.guided)
      : "";
  return `<section class="review screen">
   <header>${brand(c)}${badge("exit", "home", c.home)}</header>
   <div class="result">
     <div class="eyebrow">${icon(r.story)}${c.stories[r.story].short} · ${c[r.mode]}</div>
     <h1 tabindex="-1">${r.passed ? c.passed : c.retry}</h1>
     ${hint ? `<p class="feedback">${icon("info")}<span>${c.event[hint]}</span></p>` : ""}
     ${r.passed ? `<dl class="metrics">${stats.map(([name, value]) => `<div><dd>${value}</dd><dt>${name}</dt></div>`).join("")}</dl>` : ""}
     <details><summary>${c.review}${icon("chevron")}</summary>
       <p class="summary">${c.stories[r.story].lesson}</p>
       ${watchButton(c)}
       ${feedback
         .filter((a) => a !== hint)
         .map((a) => `<p class="feedback">${icon("info")}${c.event[a]}</p>`)
         .join("")}
       ${list ? `<h3>${c.highlights}</h3><ul class="timeline">${list}</ul>` : ""}
       ${r.story === "arrest" ? `<p class="stat">${c.cprNote}</p>` : ""}
       <p class="notice">${c.warning} ${c.urgent} ${c.safety}</p>
     </details>
     <div class="result-actions">${primary}${secondary}${menuButton("home", "house", c.home)}</div>
   </div>
 </section>`;
}
