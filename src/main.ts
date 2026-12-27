import "./style.css";
import { createOffice } from "./office.js";
import { controls } from "./controls.ts";
import { text } from "./copy.ts";
import { isLanguage } from "./languages.ts";
import { playFilm } from "./ui/film.ts";
import {
  start,
  advance,
  quakeAmount,
  stories,
  motionControls,
  type Story,
  type Mode,
} from "./game/engine.ts";
import { obstaclesForActors } from "./game/direction.ts";
import { narration } from "./game/narration.ts";
import { loadPreferences, savePreferences } from "./game/preferences.ts";
import { createSound } from "./sound/index.ts";
import { title, debrief, panel, type Panel, type Tab } from "./ui/panels.ts";
import { display } from "./ui/display.ts";
import { icon } from "./ui/icons.ts";
import { createHUD } from "./ui/hud.ts";

const app = document.querySelector<HTMLDivElement>("#app")!;
const canvas = document.querySelector<HTMLCanvasElement>("#world")!;
const page = document.createElement("main");
const dialog = document.createElement("div");
app.append(page, dialog);
const p = loadPreferences();
const sound = createSound();
const lines = narration(sound);
let room: Awaited<ReturnType<typeof createOffice>> | undefined;
let run = start(p.story, p.mode);
let hud: ReturnType<typeof createHUD> | undefined;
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
  sound.setPaused(screen === "game" && (!!modal || waiting));
  if (modal === "settings") renderModal();
  invalidate();
}
const input = controls(canvas, {
  run: () => run,
  active,
  settings: p,
  place: (x, y) => room?.place(x, y),
  view: () => toggleView(),
  pause: () => back(),
  menuKey,
});

function refreshAudio() {
  sound.setVoice(p.voice);
  sound.setEffects(p.effects);
  sound.setVolume(p.muted ? 0 : p.volume);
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
  if (active()) {
    const i = input.read(dt);
    const held = input.waitingForGrip();
    const elapsed = held ? 0 : dt;
    // Break up long frames for the same contact and locomotion timing at
    // 30 and 144 Hz. Key edges belong only to the first part of the frame.
    const n = Math.max(1, Math.ceil(elapsed * 60));
    const others = obstaclesForActors(run);
    i.dx /= n;
    i.dy /= n;
    for (let k = 0; k < n; k++) {
      if (!held) advance(run, i, elapsed / n, others);
      i.press = i.crouch = i.call = i.signal = false;
      i.placement = undefined;
    }
    if (!motionControls(run)) input.unlockPointer();
    if (run.stage === "done") {
      finish();
      return;
    }
    sound.setQuake(quakeAmount(run));
    for (const event of run.cues.splice(0))
      sound.cue(event, event === "step" ? (run.motor.phase < 0.5 ? -0.18 : 0.18) : 0);
    sound.setPaused(held);
    const caption = lines.advance(run, p.language);
    const who = caption && run.elapsed < caption.voiceUntil ? caption.actor : null;
    room.draw(run, false, p, dt, run.elapsed, who);
    hud?.refresh(run, caption, room.marker(run), held, sound.needsCaptions());
    schedule();
  } else if (screen === "home") {
    menuTime += dt;
    room.draw(run, true, p, dt, menuTime, null);
    if (!modal && !p.reduced) schedule();
  } else if (screen === "game") {
    // The action clock and audio freeze in every settings subpage.
    room.draw(run, false, p, 0, run.elapsed, null);
  }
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
  document.title = text[p.language].name + " · " + text[p.language].stories[p.story].short;
  app.dataset.screen = screen;
  if (screen === "game") hud = createHUD(page, p);
  else {
    hud = undefined;
    page.innerHTML = screen === "home" ? title(p, !!room, loadingFailed) : debrief(run, p);
  }
  if (modal) renderModal();
  else if (focus) focusWithin(page, focus);
  invalidate();
}
function renderModal() {
  const focus = focusKey(dialog);
  const panelScroll = dialog.querySelector(".panel")?.scrollTop ?? 0;
  dialog.querySelector("video")?.pause();
  page.inert = !!modal;
  dialog.innerHTML = modal ? panel(modal, p, tab) : "";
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
  if (kind === "help") helpFromSettings = modal === "settings";
  if (kind === "settings" && modal !== "help") tab = "display";
  modal = kind;
  input.reset();
  sound.setPaused(screen === "game");
  renderModal();
  invalidate();
}
function closePanel() {
  modal = null;
  renderModal();
}
function resume() {
  previous = 0;
  closePanel();
  input.wakeGrip();
  sound.setPaused(false);
  if (screen === "game" && document.activeElement instanceof HTMLElement) document.activeElement.blur();
  invalidate();
}
function back() {
  if (!rotation.hidden) {
    home();
    return;
  }
  if (modal) {
    if (modal === "help" && helpFromSettings) openPanel("settings");
    else if (screen === "game" && modal !== "pause") openPanel("pause");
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
function select(s: Story) {
  if (s === p.story || screen !== "home") return;
  p.story = s;
  run = start(s, p.mode);
  savePreferences(p);
  render();
}
function launch(mode: Mode = p.mode, story: Story = p.story) {
  if (!room) return;
  previous = 0;
  input.reset();
  closePanel();
  lines.clear();
  sound.setPaused(false);
  sound.unlock();
  p.mode = mode;
  p.story = story;
  run = start(story, mode, p.arrestPlays % 2 === 0);
  screen = "game";
  viewport.enter();
  sound.scene(story);
  sound.setQuake(0);
  sound.cue("tap");
  savePreferences(p);
  render();
}
function finish() {
  lines.clear();
  screen = "review";
  if (run.passed) {
    const win = run.story + "-" + run.mode;
    if (!p.wins.includes(win)) p.wins.push(win);
    if (run.story === "arrest") p.arrestPlays++;
    savePreferences(p);
  }
  input.reset();
  sound.scene("review");
  sound.cue(run.passed ? "complete" : "warning");
  render();
  page.querySelector("h1")?.focus({ preventScroll: true });
}
function home() {
  screen = "home";
  viewport.leave();
  input.reset();
  closePanel();
  lines.clear();
  sound.setPaused(false);
  sound.scene("menu");
  run = start(p.story, p.mode);
  render();
}
function sibling(s: Story, n = 1) {
  return stories[(stories.indexOf(s) + n + stories.length) % stories.length];
}
function menuKey(code: string) {
  if (!room || !rotation.hidden) return false;
  const focused = document.activeElement instanceof HTMLButtonElement
    ? document.activeElement.dataset.do : "";
  const step = code === "ArrowLeft" ? -1 : code === "ArrowRight" ? 1 : 0;
  if (step && (focused === "view" || focused === "quality" || focused === "mode")) {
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
        items[(selected < 0 && inc < 0 ? items.length - 1 : selected + inc + items.length) % items.length].focus();
        return true;
      }
      if (selected < 0 && (code === "Enter" || code === "Space")) {
        resume();
        return true;
      }
    }
    if (modal === "settings" && (code === "ArrowLeft" || code === "ArrowRight")) {
      const tabs: Tab[] = ["display", "sound", "input"];
      tab = tabs[(tabs.indexOf(tab) + (code === "ArrowRight" ? 1 : 2)) % 3];
      renderModal();
      focusWithin(dialog, '.tabs [aria-pressed="true"]');
      return true;
    }
    return false;
  }
  if (screen === "home") {
    if (code === "ArrowUp" || code === "ArrowDown") {
      p.mode = p.mode === "practice" ? "simulation" : "practice";
      savePreferences(p);
      render();
      if (focused === "mode") focusWithin(page, '.modes [aria-pressed="true"]');
      return true;
    }
    if (code === "ArrowRight" || code === "ArrowLeft") {
      select(sibling(p.story, code === "ArrowLeft" ? -1 : 1));
      if (focused === "story") focusWithin(page, '.chapter[aria-pressed="true"]');
      return true;
    }
    if (/^Digit[123]$/.test(code)) {
      select(stories[Number(code.at(-1)) - 1]);
      return true;
    }
    if (code === "Enter" || code === "Space") {
      launch();
      return true;
    }
  }
  if (screen === "review" && code === "Enter" && document.activeElement?.tagName !== "SUMMARY") {
    if (run.passed) launch(p.mode, sibling(p.story));
    else launch();
    return true;
  }
  return false;
}

app.addEventListener("click", (e) => {
  const source = e.target as Element;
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
    case "tab":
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
    case "restart":
    case "replay":
      launch();
      break;
    case "next":
      launch(p.mode, sibling(p.story));
      break;
    case "challenge":
      launch("simulation");
      break;
    case "practice":
      launch("practice");
      break;
    case "story":
      select(value as Story);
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
  const items = [...dialog.querySelectorAll<HTMLElement>("button,input,select,video[controls]")].filter((el) => el.getClientRects().length);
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
    const view = await createOffice(canvas, loaded);
    view.draw(run, true, p, 0, 0, null);
    await view.firstFrame();
    room = view;
    loaded("frame");
  } catch (err) {
    console.error("Could not prepare the 3D office", err);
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
