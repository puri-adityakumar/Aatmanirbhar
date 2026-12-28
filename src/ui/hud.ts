import { icon, type Icon } from "./icons.ts";
import { badge } from "./panels.ts";
import { text } from "../copy.ts";
import { guideText } from "../i18n/guide.ts";
import {
  task,
  canSignal,
  canCall,
  compressing,
  nearPatient,
  rhythm,
  beat,
  motionControls,
  watching,
  shelterBearing,
  patientBearing,
  type Run,
} from "../game/engine.ts";
import type { Preferences } from "../game/preferences.ts";
import type { Caption } from "../game/narration.ts";
import type { Actor } from "../sound/mixer.ts";

type Mark = { x: number; y: number; inFront: boolean };
const show = (el: HTMLElement, on: boolean) => {
  if (el.hidden === on) el.hidden = !on;
};
function set(el: HTMLElement, body: string) {
  if (el.textContent !== body) el.textContent = body;
}
function trigger(code: string, name: string) {
  return `<button class="action" data-input="${name}" id="btn-${name}" hidden><i></i><kbd>${code}</kbd><span></span></button>`;
}
export function createHUD(parent: HTMLElement, p: Preferences) {
  const c = text[p.language];
  parent.innerHTML = `<div id="hud" class="hud">
    ${badge("pause", "pause", c.pause + " (Esc)")}
    <div class="signal" hidden><div id="callStatus">${icon("phone")}<b>112</b><span>${c.simCall}</span></div><div id="dispatch" hidden></div></div>
    <div id="task" hidden role="status">${icon("hand")}<span></span></div>
    <div id="bearing" hidden aria-hidden="true">${icon("arrow")}</div>
    <div id="point" hidden></div>
    <div id="marker" hidden></div>
    <button id="shock" data-input="use" aria-label="${c.shock}" hidden>${icon("bolt")}<span>${c.shock}</span></button>
    <div id="timejump" hidden>${icon("clock")}${c.timeJump}</div>
    <div class="subtitle" role="status" hidden><strong></strong> <span></span></div>
    <div class="rate" hidden><div class="tempo">${icon("pain")}</div><div><b></b><span></span><small></small></div></div>
    <div id="stick" aria-label="${c.move}" hidden><i></i></div>
    <div class="actions">
       ${trigger("F", "call")}${trigger("G", "signal")}${trigger("C", "crouch")}${trigger("E", "use")}${trigger(c.space, "press")}
    </div>
 </div>`;
  const find = (q: string) => parent.querySelector<HTMLElement>(q)!;
  const el = {
    hud: find(".hud"),
    objective: find("#task"),
    prompt: find("#task span"),
    bearing: find("#bearing"),
    call: find(".signal"),
    dispatch: find("#dispatch"),
    marker: find("#marker"),
    point: find("#point"),
    shock: find("#shock"),
    time: find("#timejump"),
    subtitle: find(".subtitle"),
    speaker: find(".subtitle strong"),
    line: find(".subtitle span"),
    bpm: find(".rate"),
    rate: find(".rate b"),
    tip: find(".rate span"),
    target: find(".rate small"),
    tempo: find(".tempo"),
    stick: find("#stick"),
  };
  const buttons = {
    call: find("#btn-call"),
    signal: find("#btn-signal"),
    use: find("#btn-use"),
    crouch: find("#btn-crouch"),
    press: find("#btn-press"),
  };
  function action(button: HTMLElement, display: boolean, ico: Icon, label: string, accent = false) {
    show(button, display);
    if (!display) return;
    if (button.dataset.ico !== ico) {
      button.querySelector("i")!.innerHTML = icon(ico);
      button.dataset.ico = ico;
    }
    set(button.querySelector("span")!, label);
    if (button.getAttribute("aria-label") !== label) button.setAttribute("aria-label", label);
    button.classList.toggle("hot", accent);
  }
  let lastVoice: Actor | undefined;
  let lastGoal = "",
    goalAt = 0;
  function refresh(r: Run, caption: Caption | undefined, point: Mark, regrip: boolean, silent = false) {
    const g = task(r),
      train = r.mode === "practice";
    const quake = r.story === "quake",
      pain = r.story === "pain";
    const walking = motionControls(r),
      pushing = compressing(r);
    const aiming = r.stage === "place",
      shock = r.stage === "shock",
      clear = r.stage === "clear";
    const analysing = r.stage === "analyse",
      end = r.stage === "handover",
      after = r.stage === "after";
    if (g !== lastGoal) {
      lastGoal = g;
      goalAt = r.elapsed;
    }
    const age = r.elapsed - goalAt;
    const fresh = r.elapsed - r.speech.at < 0.3;
    const subtitles =
      !!caption && (p.captions || caption.actor === "aed" || p.muted || !p.volume || !p.voice || silent);
    const elapsed = r.elapsed - r.callAt;
    // One transient prompt at a time. An ongoing action should speak for itself.
    let prompt = "";
    const correction = train && !quake ? patientBearing(r) : undefined;
    const keepClear = clear || analysing || shock;
    if ((clear || shock) && r.repeatedUse) prompt = c.standClear + " · " + guideText[p.language].waitThenTap;
    else if (keepClear) prompt = analysing && caption?.id !== "analyse" ? c.goals.analyse : c.standClear;
    else if (regrip) prompt = c.regrip;
    else if (train && r.grip && r.elapsed - r.gripSince < 2.8 && caption?.id !== "crawl")
      prompt = c.protect;
    else if (train && r.grip && caption?.id !== "grip") prompt = c.goals.holding;
    else if (aiming && (!train || age < 1.5)) prompt = c.gasping;
    else if (train && aiming) prompt = c.goals.place;
    else if (correction) prompt = c.look + " · " + c.actor.arun;
    else if (train && g === "approach" && age > 1.65 && age % 7 < 5) prompt = c.goals.approach;
    else if (train && g === "monitor" && !watching(r) && age > 1.6) prompt = c.goals.monitor;
    else if (train && g === "crawl" && age > 2.5 && age % 7 < 5 && !subtitles)
      prompt = c.goals.crawl;
    else if (!p.captions && !subtitles && fresh && caption?.id === "pressure") prompt = c.pressure;
    else if (pain && r.checkedAt >= 0 && r.elapsed - r.checkedAt < 1.65) prompt = c.responding;
    else if (train && pushing && r.elapsed - Math.max(r.lastTap, r.entered) > 2)
      prompt = g === "resume" ? c.goals.resume : c.goals.compress;
    if (subtitles && caption && !regrip) {
      // Leave room for the scene when the same instruction is already captioned.
      if (aiming && (caption.id === "place" || caption.id === "gasp")) prompt = "";
      if (pushing && ["push", "resume", "noShock"].includes(caption.id)) prompt = "";
      if (pain && caption.id === "answer" && prompt === c.responding) prompt = "";
    }
    if (r.stage === "resume" && !r.resumeCount && !subtitles) prompt = c.goals.resume;
    el.objective.classList.toggle("clearance", keepClear);
    set(el.prompt, prompt);
    show(el.objective, !!prompt);
    el.hud.classList.toggle("touching", r.grip && !regrip);
    el.hud.classList.toggle("aiming", aiming);
    el.hud.classList.toggle("pushing", pushing);
    el.hud.classList.toggle("danger", !!r.hint && r.hintUntil - r.elapsed > 2.8);
    el.hud.classList.toggle("alert", r.stage === "shake" || clear || shock);
    if (el.hud.dataset.stage !== r.stage) el.hud.dataset.stage = r.stage;
    show(el.call, r.callAt >= 0 && !end && !keepClear && elapsed < 5.6);
    show(el.dispatch, r.callAt >= 0 && elapsed < 5.6 && !aiming && !pushing);
    if (!el.dispatch.hidden)
      set(
        el.dispatch,
        c.address +
          " · " +
          (pain
            ? c.pressure
            : r.stage === "check" || r.stage === "down" || r.stage === "witness"
              ? c.stories.arrest.short
              : c.breathing),
      );
    show(el.time, !quake && r.responderAt >= 0 && r.elapsed - r.responderAt < 1.5);
    show(el.stick, walking && !r.grip);
    show(el.point, walking && !r.grip && !end && !r.covered);
    show(el.subtitle, subtitles && !regrip);
    if (caption) {
      if (caption.actor !== lastVoice) {
        el.subtitle.dataset.actor = caption.actor;
        set(el.speaker, c.actor[caption.actor]);
        lastVoice = caption.actor;
      }
      set(el.line, caption.text);
    }
    const showMark =
      aiming ||
      (train &&
        ((r.stage === "shake" && !r.covered && r.motor.crouched) || (g === "approach" && age > 1)));
    const inBounds =
      point.inFront && point.x > 0.035 && point.x < 0.965 && point.y > 0.08 && point.y < 0.89;
    show(el.marker, showMark && inBounds);
    const bearing = shelterBearing(r);
    show(el.bearing, !!correction || (bearing !== undefined && !inBounds));
    if (correction) {
      if (el.bearing.dataset.dir !== correction) el.bearing.dataset.dir = correction;
    } else if (bearing !== undefined && !inBounds) {
      const vertical = point.inFront && point.x >= 0.035 && point.x <= 0.965;
      const dir = vertical ? (point.y < 0.08 ? "up" : "down") : bearing < 0 ? "left" : "right";
      if (el.bearing.dataset.dir !== dir) el.bearing.dataset.dir = dir;
    }
    // Keep the regular action button if a camera transition or resize puts
    // the AED outside the reachable part of the screen.
    const reachAED = shock && inBounds && point.x > 0.12 && point.x < 0.88 &&
      point.y > 0.15 && point.y < 0.78;
    show(el.shock, reachAED);
    if ((showMark && inBounds) || reachAED) {
      const marker = shock ? el.shock : el.marker;
      marker.style.left = point.x * 100 + "%";
      marker.style.top = point.y * 100 + "%";
      marker.classList.toggle("miss", r.elapsed - r.placeMiss < 0.6);
    }
    show(el.bpm, pushing && train);
    if (pushing && train) {
      const tempo = r.elapsed - r.lastTap < 1.7 && r.lastTap >= r.entered ? rhythm(r) : 0;
      const adjust = tempo > 0 && (tempo < 100 || tempo > 120);
      set(el.rate, tempo ? tempo.toString() : "100–120");
      set(el.tip, adjust ? (tempo < 100 ? c.slow : c.fast) : c.minute);
      set(el.target, tempo ? "100–120 " + c.minute : "");
      show(el.target, !!tempo);
      show(el.tip, !tempo || adjust);
      el.bpm.classList.toggle("ok", tempo >= 100 && tempo <= 120);
      if (!p.reduced)
        el.tempo.style.setProperty(
          "--beat",
          Math.max(0, 1 - (beat - (r.metronome - r.elapsed)) / 0.36).toFixed(2),
        );
    }
    const canCheck = !quake && nearPatient(r) && (pain ? r.checkedAt < 0 : r.stage === "down");
    const use = aiming || shock || clear || (quake && r.stage === "shake" && r.covered) || canCheck;
    const label = quake
      ? c.holdOn
      : aiming
        ? c.stack
        : shock
          ? c.shock
          : clear
            ? c.handsOff
            : pain
              ? c.reassure
              : c.check;
    action(buttons.call, canCall(r), "phone", c.call, train && g === "dial");
    action(
      buttons.signal,
      canSignal(r),
      quake ? "talk" : pain ? "pair" : "arrest",
      quake ? c.signal : pain ? (r.callAt < 0 ? c.ask : c.guide) : r.callAt < 0 ? "112 + AED" : c.fetch,
      train && (after || g === "guide"),
    );
    action(
      buttons.crouch,
      walking && quake && !r.covered && (!r.motor.crouched || r.stage !== "shake") && !after,
      "crouch",
      r.motor.crouched ? c.rise : c.crouch,
      train && r.stage === "shake",
    );
    action(
      buttons.use,
      use,
      shock ? "bolt" : clear ? "hand" : pain ? "talk" : canCheck ? "eye" : "drag",
      label,
      true,
    );
    action(buttons.press, pushing, "pain", c.compress, true);
    buttons.use.classList.toggle("held", r.grip && !regrip);
    buttons.use.classList.toggle("hold-action", use && (quake || pain));
    if (use) buttons.use.style.setProperty("--part", Math.min(1, r.progress) * 100 + "%");
    if (use) buttons.use.style.setProperty("--pct", Math.min(1, r.progress) * 360 + "deg");
  }
  return { refresh };
}
