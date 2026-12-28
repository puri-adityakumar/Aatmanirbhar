import "./style.css";
import { createOffice } from "./office.js";
import { controls } from "./controls.ts";
import { text } from "./copy.ts";
import { isLanguage } from "./languages.ts";
import { playFilm } from "./ui/film.ts";
import { start, advance, quakeAmount, motionControls, type Run, type Mode } from "./game/engine.ts";
import { obstaclesForActors } from "./game/direction.ts";
import { narration } from "./game/narration.ts";
import { loadPreferences, savePreferences } from "./game/preferences.ts";
import { createSound } from "./sound/index.ts";
import { title, debrief, fieldReview, panel, type Panel, type Tab } from "./ui/panels.ts";
import { display, phone } from "./ui/display.ts";
import { icon } from "./ui/icons.ts";
import { createHUD } from "./ui/hud.ts";
import { demonstration } from "./ui/playback.ts";

import { audioPreview, configure } from "./sound/preview.ts";
import { demoLine, newGuide, advanceGuide, restartDemoLine, type Guide } from "./game/guide.ts";
import { createGuideHUD, type GuideOrigin } from "./ui/guide.ts";
import type { Device } from "./ui/help.ts";
import {
  current,
  description,
  isOffice,
  scenarios,
  sibling,
  setScenario,
  fields,
  type Scenario,
} from "./field/catalog.ts";
import type { FieldSession } from "./field/types.ts";
import { fieldNarration } from "./field/narration.ts";
import { createFieldHUD } from "./field/hud.ts";
import { guideText } from "./i18n/guide.ts";
import dialogue from "./dialogue.json" with { type: "json" };

const app = document.querySelector<HTMLDivElement>("#app")!;
const canvas = document.querySelector<HTMLCanvasElement>("#world")!;
const page = document.createElement("main");
const dialog = document.createElement("div");
app.append(page, dialog);
const p = loadPreferences();
const query = new URLSearchParams(location.search);
const requestedLanguage = query.get("lang");
const requestedScenario = scenarios.find((id) => id === query.get("scenario"));
if (isLanguage(requestedLanguage)) p.language = requestedLanguage;
// A shared drill opens its Play and Show me controls. Merely opening a
// link shouldn't start a timer, unlock audio or overwrite saved progress.
if (requestedScenario) {
  p.introduced = true;
  setScenario(p, requestedScenario);
} else if (!p.introduced) setScenario(p, "quake");
else setScenario(p, current(p));
const sound = createSound();
const sample = audioPreview(p);
const lines = narration(sound);
const fieldLines = fieldNarration(sound);
let room: Awaited<ReturnType<typeof createOffice>> | undefined;
let run = start(p.story, p.mode);
let hud: ReturnType<typeof createHUD> | undefined;
let field: FieldSession | undefined;
let fieldTime = 0;
let fieldMode: Mode | undefined;
let fieldHUD: ReturnType<typeof createFieldHUD> | undefined;
let lesson:
  | {
      origin: GuideOrigin;
      playback?: ReturnType<typeof demonstration>;
      practice: Guide;
      demo?: Guide;
      sound: ReturnType<typeof createSound>;
      lastLine?: string;
    }
  | undefined;
let guideHUD: ReturnType<typeof createGuideHUD> | undefined;
const guide = () => lesson?.demo ?? lesson?.practice;
let device: Device = phone() ? "touch" : "keyboard";
let filmFromHelp = false;
let screen: "home" | "game" | "review" = "home";
let modal: Panel | null = null;
let tab: Tab = "display";
let helpFromSettings = false;
let loadingFailed = false;
let frame = 0,
  previous = 0,
  menuTime = 0,
  dirty = true;
let returnFocus = "";
const rotation = document.createElement("section");
rotation.className = "rotation";
rotation.hidden = true;
app.append(rotation);
const viewport = display(adjustViewport);
const active = () => screen === "game" && !modal && !viewport.waiting();
function syncSound() {
  const paused = screen === "game" && (!!modal || viewport.waiting());
  sound.setPaused(!!lesson || paused || input.waitingForGrip());
  lesson?.sound.setPaused(paused);
}
function adjustViewport() {
  const c = text[p.language];
  const waiting = screen === "game" && viewport.waiting();
  if (waiting && !rotation.hidden) {
    invalidate();
    return;
  }
  if (waiting || !rotation.hidden) previous = 0;
  if (waiting) {
    rotation.innerHTML = `<div>${icon("rotate")}<h2>${c.rotate}</h2><button class="primary" data-do="sideways">${c.sideways}</button><button class="minor" data-do="home">${c.back}</button></div>`;
    input.reset();
  } else if (!rotation.hidden) input.wakeGrip();
  rotation.hidden = !waiting;
  page.inert = waiting || !!modal;
  dialog.inert = waiting;
  syncSound();
  if (modal === "settings") renderModal();
  invalidate();
}
const input = controls(canvas, {
  run: () => guide()?.run ?? run,
  active,
  canRegrip: () => !lesson || (!lesson.demo && lesson.practice.step === "grip"),
  settings: p,
  place: (x, y) => room?.place(x, y),
  view: () => toggleView(),
  pause: () => back(),
  menuKey,
});

function refreshAudio() {
  configure(sound, p);
  if (lesson) configure(lesson.sound, p);
  sample.refresh();
}
function playCues(r: Run, speaker: typeof sound) {
  for (const event of r.cues.splice(0))
    speaker.cue(event, event === "step" ? (r.motor.phase < 0.5 ? -0.18 : 0.18) : 0);
}
function schedule() {
  if (!frame && room && !document.hidden) frame = requestAnimationFrame(draw);
}
function invalidate() {
  // Resize and camera changes redraw without dropping active game time.
  dirty = true;
  schedule();
}
function draw(now: number) {
  frame = 0;
  if (!room || document.hidden) return;
  const delta = previous ? Math.max(0, (now - previous) / 1000) : 0;
  if (!dirty && screen === "home" && delta < 1 / 27) {
    schedule();
    return;
  }
  previous = now;
  dirty = false;
  const dt = Math.min(0.18, delta);
  const playing = active();
  if (screen === "home") prepareField();
  if (lesson?.playback) {
    lesson.playback.frame(playing ? dt : 0, playing);
    if (playing && !lesson.playback.complete()) schedule();
    return;
  }
  const g = guide();
  // The frame after a resume has no elapsed time. Leave queued input for
  // the first simulation step, including a one-tap door check or crouch.
  if (playing && dt > 0) {
    const i = input.read(dt);
    const held = input.waitingForGrip();
    const elapsed = held ? 0 : dt;
    // Key edges belong to the first step. Held controls survive subdivisions
    // on a slow device, including the desk grip and the flood shelter gate.
    const n = Math.max(1, Math.ceil(elapsed * 60));
    const step = elapsed / n;
    const others = !g && !field ? obstaclesForActors(run) : [];
    i.dx /= n;
    i.dy /= n;
    for (let k = 0; k < n && !held; k++) {
      if (g) advanceGuide(g, i, step, p.language, p.reduced);
      else if (field) {
        fieldTime += step;
        field.advance(i, step, sound.speaking());
      } else advance(run, i, step, others);
      i.press = i.crouch = i.call = i.signal = false;
      i.placement = undefined;
    }
    if (!motionControls(g?.run ?? run)) input.unlockPointer();
    if (!lesson) sound.setPaused(held);
  }

  const menu = screen === "home";
  if (menu) menuTime += dt;
  const renderDt = menu || playing ? dt : 0;
  if (g && lesson) {
    const voice = lesson.sound;
    if (playing) {
      playCues(g.run, voice);
      const id = demoLine(g);
      if (id && lesson.lastLine !== id)
        voice.speak(id, dialogue[p.language][id].text, p.language, "mira", 0.3);
      lesson.lastLine = id;
    }
    room.draw(g.run, false, p, renderDt, g.run.elapsed, voice.speaking() ? "mira" : null);
    guideHUD?.refresh(g, room.marker(g.run), voice.needsCaptions(), input.waitingForGrip());
  } else if (field && screen !== "review") {
    const state = field.read(p.language);
    if (playing && current(p) === "fire") sound.scene(state.outside ? "fire-outside" : "fire");
    if (playing) fieldLines.advance(state, p.language);
    if (playing && state.result) {
      finish(state.result.passed);
      return;
    }
    room.prepareField(p, menu, renderDt);
    const arms = field.draw(p, renderDt, menu, menu ? menuTime : fieldTime);
    if (!menu) room.drawHands(arms, p, renderDt, fieldTime);
    fieldHUD?.refresh(state);
  } else if (playing) {
    if (run.stage === "done") {
      finish(run.passed);
      return;
    }
    sound.setQuake(quakeAmount(run));
    playCues(run, sound);
    const caption = lines.advance(run, p.language);
    const who = caption && run.elapsed < caption.voiceUntil ? caption.actor : null;
    room.draw(run, false, p, dt, run.elapsed, who);
    hud?.refresh(run, caption, room.marker(run), input.waitingForGrip(), sound.needsCaptions());
  } else if (menu) room.draw(run, true, p, dt, menuTime, null);
  else if (screen === "game") {
    room.draw(run, false, p, 0, run.elapsed, null);
    hud?.refresh(run, undefined, room.marker(run), false, sound.needsCaptions());
  }
  if (playing || (menu && !modal && !p.reduced)) schedule();
}
function focusKey(root: HTMLElement) {
  const el = document.activeElement;
  if (!(el instanceof HTMLElement) || !root.contains(el)) return "";
  const { do: action, change, value } = el.dataset;
  if (change) return `[data-change="${change}"]`;
  if (!action) return "";
  return `[data-do="${action}"]` + (value ? `[data-value="${value}"]` : "");
}
function focusWithin(root: HTMLElement, selector: string) {
  const target = selector && root.querySelector<HTMLElement>(selector);
  if (target) target.focus({ preventScroll: true });
  return !!target;
}
function render() {
  const focus = focusKey(page);
  document.documentElement.lang = p.language;
  document.documentElement.classList.toggle("reduced", p.reduced);
  const label = lesson?.playback
    ? description(p).short
    : lesson
      ? guideText[p.language].basics
      : !p.introduced
        ? guideText[p.language].welcome
        : description(p).short;
  document.title = text[p.language].name + " · " + label;
  app.dataset.screen = screen;
  hud = guideHUD = fieldHUD = undefined;
  if (screen === "game") {
    if (lesson?.playback) lesson.playback.mount(page);
    else if (lesson) guideHUD = createGuideHUD(page, p, lesson.origin);
    else if (field) fieldHUD = createFieldHUD(page, p);
    else hud = createHUD(page, p);
  } else {
    page.innerHTML =
      screen === "home"
        ? title(p, !!room, loadingFailed)
        : field
          ? fieldReview(field.read(p.language), p)
          : debrief(run, p);
  }
  if (modal) renderModal();
  else if (focus) focusWithin(page, focus);
  invalidate();
}
function renderModal() {
  const focus = focusKey(dialog);
  const panelScroll = dialog.querySelector(".panel")?.scrollTop ?? 0;
  dialog.querySelector("video")?.pause();
  page.inert = !!modal || !rotation.hidden;
  dialog.innerHTML = modal ? panel(modal, p, tab, device, !!lesson, !!lesson?.playback) : "";
  if (modal) {
    const win = dialog.querySelector<HTMLElement>('[role="dialog"]')!;
    if (!focusWithin(dialog, focus)) win.focus({ preventScroll: true });
    else win.scrollTop = panelScroll;
    if (modal === "film") playFilm(dialog, p.story);
  } else {
    focusWithin(page, returnFocus);
    returnFocus = "";
  }
}
function openPanel(kind: Panel) {
  if (!modal) returnFocus = focusKey(page);
  if (kind === "film") filmFromHelp = modal === "help";
  if (kind === "help" && modal !== "film") {
    helpFromSettings = modal === "settings";
    device = phone() ? "touch" : "keyboard";
  }
  sample.stop();
  if (kind === "settings" && modal !== "help") tab = "display";
  modal = kind;
  input.reset();
  syncSound();
  renderModal();
  invalidate();
}
function closePanel() {
  sample.stop();
  modal = null;
  renderModal();
}
function resume() {
  previous = 0;
  closePanel();
  input.wakeGrip();
  syncSound();
  if (screen === "game" && document.activeElement instanceof HTMLElement) document.activeElement.blur();
  invalidate();
}
function back() {
  if (!rotation.hidden) {
    home();
    return;
  }
  if (modal) {
    if (modal === "film" && filmFromHelp) {
      openPanel("help");
      focusWithin(dialog, '[data-do="film"]');
    } else if (modal === "help" && helpFromSettings) {
      openPanel("settings");
      focusWithin(dialog, '[data-do="help"]');
    } else if (screen === "game" && modal !== "pause") openPanel("pause");
    else resume();
  } else if (screen === "game") openPanel("pause");
  else if (screen === "review") home();
}
function toggleView() {
  p.view = p.view === "first" ? "third" : "first";
  savePreferences(p);
  sound.cue("tap");
  if (modal) renderModal();
  invalidate();
}
function resetWorld() {
  field?.dispose();
  field = undefined;
  fieldMode = undefined;
  fieldTime = 0;
  const id = current(p);
  // Field scenes consume the same input axes as a freely moving character.
  // They own the complete world and progression, including their own clocks.
  run = start(isOffice(id) ? id : "quake", p.mode, p.arrestPlays % 2 === 0);
}
// Defer creation until a frame needs this preview. Rapidly cycling through
// the menu should never allocate and dispose worlds that nobody will see.
function prepareField() {
  const id = current(p);
  if (room && !isOffice(id) && !field) {
    field = fields.get(id)!.create(room.renderer, p.mode, (cue) => sound.cue(cue));
    fieldMode = p.mode;
  }
}

function select(s: Scenario) {
  if (s === current(p) || screen !== "home" || !scenarios.includes(s)) return;
  setScenario(p, s);
  resetWorld();
  savePreferences(p);
  render();
}

function clearLesson() {
  lesson?.playback?.dispose();
  lesson?.sound.dispose();
  lesson = undefined;
}
function beginLesson(demo = false, scenario = false) {
  if (!room) return;
  const origin =
    lesson?.origin ??
    (!p.introduced ? "first" : screen === "game" ? "pause" : screen === "review" ? "retry" : "menu");
  input.reset();
  closePanel();
  clearLesson();
  lesson = {
    origin,
    practice: newGuide(),
    demo: demo ? newGuide(true) : undefined,
    sound: createSound(),
  };
  previous = 0;
  screen = "game";
  if (scenario) lesson.playback = demonstration(room, p, lesson.sound, origin);
  else lesson.sound.scene("quake");
  refreshAudio();
  syncSound();
  lesson.sound.unlock();
  viewport.enter();
  render();
}
function showDemo(demo: boolean) {
  if (!lesson) return;
  input.reset();
  previous = 0;
  lesson.demo = demo ? newGuide(true) : undefined;
  if (!demo) input.wakeGrip();
  lesson.sound.stopSpeech();
  lesson.lastLine = undefined;
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  invalidate();
}
function leaveLesson() {
  if (!lesson) return;
  const { origin } = lesson;
  input.reset();
  clearLesson();
  previous = 0;
  if (origin === "first") launch("practice", "quake");
  else if (origin === "retry") launch();
  else if (origin === "pause") {
    render();
    resume();
  } else home();
}

function launch(mode: Mode = p.mode, story: Scenario = current(p)) {
  if (!room) return;
  previous = 0;
  input.reset();
  closePanel();
  clearLesson();
  fieldLines.clear();
  lines.clear();
  sound.setPaused(false);
  sound.unlock();
  // The menu only renders the scene. We can keep its compiled materials
  // and actors as long as it is still at the start of the selected mode.
  const reuse =
    field && screen === "home" && current(p) === story && mode === fieldMode && fieldTime === 0;
  p.mode = mode;
  p.introduced = true;
  setScenario(p, story);
  if (!reuse) resetWorld();
  prepareField();
  screen = "game";
  viewport.enter();
  sound.scene(story);
  sound.setQuake(0);
  sound.cue("tap");
  savePreferences(p);
  render();
}
function play() {
  if (p.introduced) launch();
  else beginLesson();
}
function finish(passed: boolean) {
  fieldLines.clear();
  lines.clear();
  screen = "review";
  if (passed) {
    const win = current(p) + "-" + p.mode;
    if (!p.wins.includes(win)) p.wins.push(win);
    if (current(p) === "arrest") p.arrestPlays++;
    savePreferences(p);
  }
  input.reset();
  sound.scene("review");
  sound.cue(passed ? "complete" : "warning");
  render();
  page.querySelector("h1")?.focus({ preventScroll: true });
}
function home() {
  // Back at the rotation prompt cancels entry. Only choosing Scenarios
  // from Pause explicitly skips the first visit.
  if (lesson?.origin === "first" && rotation.hidden) {
    p.introduced = true;
    savePreferences(p);
  }
  previous = 0;
  screen = "home";
  clearLesson();
  viewport.leave();
  input.reset();
  closePanel();
  fieldLines.clear();
  lines.clear();
  sound.setPaused(false);
  sound.scene("menu");
  resetWorld();
  render();
}
function menuKey(code: string) {
  if (!room || !rotation.hidden) return false;
  const focused =
    document.activeElement instanceof HTMLButtonElement ? document.activeElement.dataset.do : "";
  const step = code === "ArrowLeft" ? -1 : code === "ArrowRight" ? 1 : 0;
  if (
    step &&
    (focused === "view" || focused === "quality" || focused === "mode" || focused === "device")
  ) {
    const group = Array.from(app.querySelectorAll<HTMLButtonElement>(`button[data-do="${focused}"]`));
    const index = group.indexOf(document.activeElement as HTMLButtonElement);
    const next = group[(index + step + group.length) % group.length];
    next.focus();
    next.click();
    return true;
  }
  if (modal) {
    if (modal === "pause") {
      const items = [...dialog.querySelectorAll<HTMLButtonElement>(".pause-actions button")];
      const selected = items.indexOf(document.activeElement as HTMLButtonElement);
      if (code === "ArrowDown" || code === "ArrowUp") {
        const inc = code === "ArrowDown" ? 1 : -1;
        items[
          (selected < 0 && inc < 0 ? items.length - 1 : selected + inc + items.length) % items.length
        ].focus();
        return true;
      }
      if (selected < 0 && (code === "Enter" || code === "Space")) {
        resume();
        return true;
      }
    }
    if (modal === "settings" && (code === "ArrowLeft" || code === "ArrowRight")) {
      sample.stop();
      const tabs: Tab[] = ["display", "sound", "input"];
      tab = tabs[(tabs.indexOf(tab) + (code === "ArrowRight" ? 1 : 2)) % 3];
      renderModal();
      focusWithin(dialog, '.tabs [aria-pressed="true"]');
      return true;
    }
    return false;
  }
  if (screen === "home") {
    if (code === "Enter" || code === "Space") {
      if (loadingFailed) location.reload();
      else play();
      return true;
    }
    if (!p.introduced) return false;
    if (code === "ArrowUp" || code === "ArrowDown") {
      p.mode = p.mode === "practice" ? "simulation" : "practice";
      savePreferences(p);
      render();
      if (focused === "mode") focusWithin(page, '.modes [aria-pressed="true"]');
      return true;
    }
    if (code === "ArrowRight" || code === "ArrowLeft") {
      select(sibling(current(p), code === "ArrowLeft" ? -1 : 1));
      if (focused === "story") focusWithin(page, '.chapter[aria-pressed="true"]');
      return true;
    }
    if (/^Digit[1-9]$/.test(code)) {
      const id = scenarios[Number(code.at(-1)) - 1];
      if (id) select(id);
      return !!id;
    }
  }
  if (screen === "review" && code === "Enter" && document.activeElement?.tagName !== "SUMMARY") {
    if (field ? field.read(p.language).result?.passed : run.passed) launch(p.mode, sibling(current(p)));
    else launch();
    return true;
  }
  return false;
}

// A touch that began in the game can end over a newly opened menu. Mobile
// browsers can send its click to the new surface, even with pointer capture.
// Match physical clicks to where they began. Keyboard activation has no press.
function surface(target: Element) {
  return target.closest("button[data-do]") ?? target;
}
let pressed: Element | null = null;
document.addEventListener(
  "pointerdown",
  (e) => {
    if (e.isPrimary) pressed = e.target instanceof Element ? surface(e.target) : null;
  },
  true,
);
document.addEventListener(
  "pointercancel",
  (e) => {
    if (e.isPrimary) pressed = null;
  },
  true,
);
app.addEventListener("click", (e) => {
  const source = e.target as Element;
  if (e.detail && pressed !== surface(source)) return;
  if (source.classList.contains("scrim")) {
    back();
    return;
  }
  const button = source.closest<HTMLButtonElement>("button[data-do]");
  if (!button || button.disabled) return;
  const action = button.dataset.do;
  const value = button.dataset.value!;
  sound.unlock();
  switch (action) {
    case "device":
      device = value as Device;
      renderModal();
      break;
    case "scenarios":
      p.introduced = true;
      savePreferences(p);
      render();
      focusWithin(page, '.chapter[aria-pressed="true"]');
      break;
    case "lesson":
    case "example":
      beginLesson(action === "example", action === "example" && p.introduced);
      break;
    case "try-example":
      launch();
      break;
    case "demo":
    case "try":
      showDemo(action === "demo");
      break;
    case "skip":
    case "begin":
      leaveLesson();
      break;
    case "reset-controls":
      p.sensitivity = 1;
      savePreferences(p);
      renderModal();
      break;
    case "sound-test":
      sample.play();
      break;
    case "tab":
      sample.stop();
      tab = value as Tab;
      renderModal();
      break;
    case "sideways":
      viewport.sideways();
      break;
    case "fullscreen":
      void viewport.toggle();
      break;
    case "reload":
      location.reload();
      break;
    case "start":
      play();
      break;
    case "restart":
      if (lesson) beginLesson(!!lesson.demo, !!lesson.playback);
      else launch();
      break;
    case "replay":
      launch();
      break;
    case "next":
      launch(p.mode, sibling(current(p)));
      break;
    case "challenge":
      launch("simulation");
      break;
    case "practice":
      launch("practice");
      break;
    case "story":
      select(value as Scenario);
      sound.cue("tap");
      break;
    case "mode":
      p.mode = value as Mode;
      savePreferences(p);
      render();
      sound.cue("tap");
      break;
    case "settings":
    case "film":
    case "help":
    case "pause":
      openPanel(action);
      break;
    case "back":
      back();
      break;
    case "resume":
      resume();
      break;
    case "home":
      home();
      break;
    case "view":
      if (!value || value !== p.view) toggleView();
      break;
    case "quality":
      p.quality = value as typeof p.quality;
      savePreferences(p);
      renderModal();
      invalidate();
      break;
  }
});
app.addEventListener("input", (e) => {
  const el = e.target as HTMLInputElement;
  const kind = el.dataset.change;
  if (!kind) return;
  if (kind === "language" && isLanguage(el.value)) {
    sample.stop();
    if (lesson) {
      lesson.sound.stopSpeech();
      lesson.lastLine = undefined;
      if (lesson.demo && !lesson.playback) restartDemoLine(lesson.demo);
    }
    fieldLines.clear();
    p.language = el.value;
  } else if (kind === "sensitivity" || kind === "volume" || kind === "effects") {
    p[kind] = Number(el.value);
    if (kind === "volume") p.muted = false;
    el.parentElement!.querySelector("output")!.textContent = Math.round(p[kind] * 100) + "%";
  } else if (kind === "captions" || kind === "reduced" || kind === "voice") p[kind] = el.checked;
  refreshAudio();
  savePreferences(p);
  if (kind === "language") render();
  else {
    document.documentElement.classList.toggle("reduced", p.reduced);

    invalidate();
  }
});
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) invalidate();
});
document.addEventListener("keydown", (e) => {
  if (e.key !== "Tab" || !modal) return;
  const items = [
    ...dialog.querySelectorAll<HTMLElement>("button,input,select,summary,video[controls]"),
  ].filter((el) => el.getClientRects().length);
  if (!items.length) return;
  if (
    e.shiftKey &&
    (document.activeElement === items[0] ||
      document.activeElement === dialog.querySelector("[role=dialog]"))
  ) {
    e.preventDefault();
    items.at(-1)?.focus();
  } else if (!e.shiftKey && document.activeElement === items.at(-1)) {
    e.preventDefault();
    items[0].focus();
  }
});
new ResizeObserver(invalidate).observe(canvas);
canvas.addEventListener("webglcontextlost", (e) => {
  e.preventDefault();
  if (active()) openPanel("pause");
});
canvas.addEventListener("webglcontextrestored", invalidate);
window.addEventListener("pagehide", () => {
  if (active()) openPanel("pause");
});
refreshAudio();
async function boot() {
  const splash = document.querySelector<HTMLElement>("#boot")!;
  const stage = document.querySelector<HTMLElement>("#stage")!;
  const track = splash.querySelector<HTMLElement>(".track")!;
  const completed = new Set<string>();
  const total = Number(track.getAttribute("aria-valuemax"));
  const reduced = p.reduced;
  track.setAttribute("aria-label", text[p.language].loading);
  document.documentElement.lang = p.language;
  if (reduced) splash.querySelector<SVGElement>(".pulse")!.style.animation = "none";
  function loaded(id: string) {
    completed.add(id);
    track.setAttribute("aria-valuenow", String(completed.size));
    track.style.setProperty("--loaded", String(completed.size / total));
  }
  try {
    const view = await createOffice(canvas, loaded, invalidate);
    room = view;
    resetWorld();
    prepareField();
    if (field) {
      view.prepareField(p, true, 0);
      field.draw(p, 0, true, 0);
    } else view.draw(run, true, p, 0, 0, null);
    await view.firstFrame();
    loaded("frame");
  } catch (err) {
    console.error("Could not prepare the 3D office", err);
    room = undefined;
    loadingFailed = true;
  }
  render();
  stage.inert = false;
  splash.setAttribute("aria-hidden", "true");
  splash.classList.add("done");
  if (reduced || loadingFailed) splash.remove();
  else setTimeout(() => splash.remove(), 260);
}
void boot();
