import logo from "../mark.svg";
import sarvam from "../../docs/media/sarvam-white.svg";
import { filmPanel, watchButton } from "./film.ts";
import { settingScreen } from "./settings.ts";
import { help, type Device } from "./help.ts";
import { current, description, isOffice, scenarios, type Scenario } from "../field/catalog.ts";
import type { FieldFrame } from "../field/types.ts";
import { guideText } from "../i18n/guide.ts";
import { icon, type Icon } from "./icons.ts";
import { text, languages, type Copy } from "../copy.ts";
import { summary } from "../game/results.ts";
import { type Run, type Story, type Action } from "../game/engine.ts";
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
    t = guideText[p.language];
  const play = `<button id="start" class="primary" data-do="${failed ? "reload" : "start"}" ${!ready && !failed ? "disabled" : ""}>${icon(failed ? "retry" : ready ? "play" : "clock")} <span>${failed ? c.reload : ready ? c.launch : c.loading}</span>${ready ? "<kbd>↵</kbd>" : ""}</button>`;
  const footer = `<div class="footnote"><div class="powered" lang="en">Powered by <img src="${sarvam}" alt="Sarvam" width="76" height="12"></div><span>${c.warning}</span></div>`;
  const tools = badge("help", "help", c.controls) + badge("settings", "settings", c.settings);
  if (!p.introduced && !failed)
    return `<section class="home welcome screen">
    <header>${brand(c)}<div class="tools">${tools}</div></header>
    <div class="feature">
      <h1>${t.welcome}</h1>
      <p>${t.learn}</p>
      <div class="launch">${language(p)}${play}</div>
      <button class="browse" data-do="scenarios">${c.intro}${icon("arrow")}</button>
    </div>
    <footer>${footer}</footer>
  </section>`;
  const story = description(p);
  return `<section class="home screen" data-world="${isOffice(current(p)) ? "office" : "field"}">
    <header>${brand(c)}<div class="tools">${language(p)}${tools}</div></header>
    <div class="feature">
      <div class="eyebrow">${icon("location")}${story.location}</div>
      <h1>${story.title}</h1>
      <div class="modes switch" role="group" aria-label="${c.series}">
        ${(["practice", "simulation"] as const).map((m) => pair("mode", m, p.mode === m, icon(m) + c[m])).join("")}
      </div>
      <p class="mode-note" aria-live="polite">${p.mode === "practice" ? t.coached : t.independent}</p>
      <div class="launch">${play}${ready ? `<button class="watch" data-do="example" type="button">${icon("film")}<span>${t.demo}</span></button>` : ""}</div>
      ${failed ? `<p role="alert">${c.loadError}</p>` : ""}
    </div>
    <footer>
      <nav aria-label="${c.intro}" data-count="${scenarios.length}" style="--count:${scenarios.length}">${scenarios.map((s) => chapter(s, p)).join("")}</nav>
      ${footer}
    </footer>
  </section>`;
}
function chapter(s: Scenario, p: Preferences) {
  const done = p.wins.some((n) => n.startsWith(s + "-"));
  return `<button class="chapter" data-do="story" data-value="${s}" aria-pressed="${current(p) === s}">
     ${icon(s)}<span>${description(p, s).short}</span>${done ? `<i aria-label="${text[p.language].complete}">${icon("tick")}</i>` : ""}
  </button>`;
}
const menuButton = (action: string, ico: Icon, body: string, primary = false) =>
  `<button class="${primary ? "primary" : "item"}" data-do="${action}">${icon(ico)}${body}</button>`;
export function panel(
  which: Panel,
  p: Preferences,
  tab: Tab,
  device: Device,
  lesson: boolean,
  playback: boolean,
) {
  const c = text[p.language];
  if (which === "film") return filmPanel(c, p.story, badge("exit", "back", c.close));

  return `<div class="scrim ${which}"><section tabindex="-1" role="dialog" aria-modal="true" aria-labelledby="panel-title" class="panel">
 <div class="panel-top"><h2 id="panel-title">${which === "settings" ? c.settings : which === "pause" ? c.paused : c.controls}</h2>${badge("exit", "back", c.close)}</div>
 ${
   which === "settings"
     ? settingScreen(p, tab, language)
     : which === "help"
       ? help(p, device, lesson, playback)
       : `<div class="pause-actions">
 ${menuButton("resume", "play", c.resume, true)}
 ${menuButton("help", "help", c.controls)}
 ${menuButton("settings", "settings", c.settings)}
 ${menuButton("restart", "retry", c.restart)}
 ${menuButton("home", "house", c.home)}</div>`
 }
 </section>
 ${which === "pause" ? `<aside><div class="eyebrow">${icon(lesson ? "practice" : current(p))}${lesson ? c.controls : c[p.mode]}</div><h2>${lesson && !playback ? guideText[p.language].basics : description(p).title}</h2></aside><small>${c.warning} ${c.urgent}</small>` : ""}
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
     <div class="result-actions">${reviewActions(r.passed, p)}</div>
   </div>
 </section>`;
}

export function fieldReview(frame: FieldFrame, p: Preferences) {
  const c = text[p.language];
  const result = frame.result!;
  const scenario = description(p);
  return `<section class="review screen">
    <header>${brand(c)}${badge("exit", "home", c.home)}</header>
    <div class="result">
      <div class="eyebrow">${icon(current(p))}${scenario.short} · ${c[p.mode]}</div>
      <h1 tabindex="-1">${result.passed ? c.passed : c.retry}</h1>
      <p class="feedback">${icon(result.passed ? "tick" : "info")}<span>${result.feedback}</span></p>
      <details><summary>${c.review}${icon("chevron")}</summary>
        <p class="summary">${scenario.lesson}</p>
        <ul class="timeline">${result.events
          .map(
            (row) =>
              `<li>${icon("clock")}<span>${row.label}</span><time>${row.at.toFixed(1)}${c.seconds}</time></li>`,
          )
          .join("")}</ul>
        <p class="notice">${c.warning} ${c.urgent}</p>
      </details>
      <div class="result-actions">${reviewActions(result.passed, p)}</div>
    </div>
  </section>`;
}
function reviewActions(passed: boolean, p: Preferences) {
  const c = text[p.language];
  const primary = passed
    ? menuButton("next", "arrow", c.next, true)
    : menuButton("replay", "retry", c.retry, true);
  const secondary = passed
    ? menuButton("replay", "retry", c.playAgain)
    : p.mode === "simulation"
      ? menuButton("practice", "practice", c.guided)
      : menuButton("example", "play", guideText[p.language].demo);
  return primary + secondary + menuButton("home", "house", c.home);
}
