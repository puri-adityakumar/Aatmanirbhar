import { text } from "../copy.ts";
import { guideText } from "../i18n/guide.ts";
import { steps, demoLine, type Guide } from "../game/guide.ts";
import type { Preferences } from "../game/preferences.ts";
import { icon } from "./icons.ts";
import { badge } from "./panels.ts";
import dialogue from "../dialogue.json" with { type: "json" };
import durations from "../voice-duration.json" with { type: "json" };

export type GuideOrigin = "first" | "menu" | "pause" | "retry";

export function createGuideHUD(parent: HTMLElement, p: Preferences, origin: GuideOrigin) {
  const t = guideText[p.language],
    c = text[p.language];
  const end =
    origin === "first"
      ? t.begin
      : origin === "pause"
        ? c.resume
        : origin === "retry"
          ? c.retry
          : t.done;
  parent.innerHTML = `<section class="hud lesson" id="hud" data-stage="guide" aria-label="${t.basics}">
    ${badge("pause", "pause", c.pause)}
    <div class="lesson-tools">
      <button type="button" data-do="demo">${icon("play")}${t.demo}</button>
      <button type="button" data-do="try">${icon("retry")}${t.tryIt}</button>
      <button type="button" data-do="skip">${t.skip}${icon("arrow")}</button>
    </div>
    <div class="lesson-meter" aria-hidden="true">${steps.map(() => "<i></i>").join("")}</div>
    <div class="lesson-prompt" role="status" aria-atomic="true"></div>
    <div class="lesson-swipe" aria-hidden="true">${icon("arrow")}<i>${icon("drag")}</i>${icon("arrow")}</div>
    <div id="marker" hidden aria-hidden="true"></div>
    <div id="stick" aria-label="${c.move}" hidden><i></i><b aria-hidden="true">${icon("arrow")}</b></div>
    <div class="actions">
      <button id="btn-crouch" class="action hot" data-input="crouch" hidden><i>${icon("crouch")}</i><kbd>C</kbd><span>${c.crouch}</span></button>
      <button id="btn-use" class="action hot hold-action" data-input="use" hidden><i>${icon("drag")}</i><kbd>E</kbd><span>${c.holdOn}</span></button>
    </div>
    <div class="subtitle" hidden role="status"><strong data-actor="mira">${c.actor.mira}</strong> <span></span></div>
    <div class="lesson-ready" hidden>
      <div role="status">${icon("tick")}<h2>${t.ready}</h2></div>
      <button class="primary" data-do="try">${t.tryIt}${icon("arrow")}</button>
      <button class="primary" data-do="begin">${end}${icon("arrow")}</button>
    </div>
  </section>`;
  const find = (q: string) => parent.querySelector<HTMLElement>(q)!;
  const root = find(".lesson"),
    hint = find(".lesson-prompt"),
    marker = find("#marker");
  const stick = find("#stick"),
    grab = find("#btn-use"),
    duck = find("#btn-crouch");
  const voice = find(".subtitle"),
    line = find(".subtitle span"),
    ready = find(".lesson-ready");
  const meter = [...parent.querySelectorAll(".lesson-meter i")];
  let last = "";
  function refresh(
    g: Guide,
    point: { x: number; y: number; inFront: boolean },
    needsCaptions: boolean,
    regrip = false,
  ) {
    const { run: r, step, demo } = g;
    const redirect =
      !demo && step === "crawl" && (g.wrongWay > 0.32 || (!g.acting && r.elapsed - g.since > 4));
    const phase = step + String(demo) + String(g.retry || regrip) + String(redirect);
    if (phase !== last) {
      root.dataset.step = step;
      root.classList.toggle("example", demo);
      duck.toggleAttribute("disabled", demo);
      grab.toggleAttribute("disabled", demo);
      stick.inert = demo;
      find('.lesson-ready [data-do="begin"]').className = demo ? "minor" : "primary";
      const index = step === "ready" ? steps.length : steps.indexOf(step);
      meter.forEach((el, i) => {
        el.className = i < index ? "filled" : i === index ? "current" : "";
      });
      duck.hidden = step !== "duck";
      grab.hidden = step !== "grip";
      stick.hidden = step !== "crawl";
      ready.hidden = step !== "ready";
      const cue = {
        look: `<span class="pc">${t.drag}</span><span class="mobile">${t.swipe}</span><kbd class="pc">← →</kbd>`,
        duck: t.duck,
        crawl: redirect
          ? `<span class="pc">${t.holdForward}</span><span class="mobile">${t.slideUp}</span>`
          : `${t.crawl}<kbd class="pc">W</kbd><kbd class="pc">↑</kbd>`,
        grip: g.retry || regrip ? c.regrip : t.grip,
        ready: "",
      }[step];
      hint.innerHTML = (demo ? `<b>${t.playing}</b>` : "") + cue;
      if (!ready.hidden && last && !parent.inert) {
        find(demo ? '.lesson-ready [data-do="try"]' : '[data-do="begin"]').focus({
          preventScroll: true,
        });
      }
      last = phase;
    }
    root.classList.toggle("acting", g.acting);
    grab.classList.toggle("held", r.grip && !regrip);
    grab.style.setProperty("--part", r.progress * 100 + "%");
    grab.style.setProperty("--pct", r.progress * 360 + "deg");
    marker.hidden = step !== "crawl" || r.covered || !point.inFront || point.y > 0.82 || point.y < 0.12;
    if (!marker.hidden) {
      marker.style.left = point.x * 100 + "%";
      marker.style.top = point.y * 100 + "%";
    }
    const id = demoLine(g);
    voice.hidden =
      !id ||
      !(p.captions || needsCaptions || p.volume === 0 || p.muted || !p.voice) ||
      r.elapsed - g.spokenAt > durations[p.language][id] + 0.35;
    if (id && line.textContent !== dialogue[p.language][id].text)
      line.textContent = dialogue[p.language][id].text;
  }
  return { refresh };
}
