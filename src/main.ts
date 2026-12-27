import mark from "./mark.svg";
import "./style.css";
import { createOffice } from "./office.js";
import { languages, text, type Language } from "./copy.ts";
import lines from "./lines.json";
import {
  initial,
  move,
  nearDesk,
  covered,
  holdTime,
  type Run,
  type Mode,
} from "./drill.ts";
import { controls } from "./controls.ts";
import { silence, sound, unlock } from "./audio.ts";

const app = document.querySelector<HTMLDivElement>("#app")!;
const canvas = document.querySelector<HTMLCanvasElement>("#world")!;
let language: Language = "en";
let run: Run = initial();
let ready = false,
  unavailable = false,
  muted = false;
let reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
let updateScene: Awaited<ReturnType<typeof createOffice>> | undefined;
let animation = 0,
  previous = 0,
  lastMessage = "";
const input = controls(
  () => run,
  () => setRun(initial(run.mode)),
);
const drawing = {
  audio:
    '<path d="M11 4 5.8 8H2v8h3.8l5.2 4zM15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
  muted: '<path d="M11 4 5.8 8H2v8h3.8l5.2 4zM16 9l6 6m0-6-6 6"/>',
  globe:
    '<circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4.1" ry="9.5"/><path d="M2.5 12h19"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  still:
    '<path d="M2 8h9a3 3 0 1 0-3-3M2 12h17a3 3 0 1 0-3-3M5 16h8a3 3 0 1 1-3 3"/>',
  exit: '<path d="M6 6l12 12M6 18 18 6"/>',
  arrow: '<path d="M3 12h17m-7-7 7 7-7 7"/>',
  practice:
    '<path d="m1 9 11-5 11 5-11 5L1 9Zm4 2v6c5 3.5 9 3.5 14 0v-6m3-1v7"/>',
  simulation:
    '<path d="M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5"/><circle cx="12" cy="12" r="3.6"/>',
  location:
    '<path d="M19 10c0 4.4-7 11-7 11S5 14.4 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.3"/>',
  drag: '<path d="M8 11V5a2 2 0 1 1 4 0v5-2a2 2 0 1 1 4 0v3-1a2 2 0 1 1 4 0v5a6 6 0 0 1-6 6h-3c-2 0-3.5-1.5-5-3L3 14a2 2 0 0 1 3-2l2 2v-3Z"/>',
  tick: '<path d="m4 12 5 5L20 6"/>',
  retry: '<path d="M3 4v6h6M3 10a9 9 0 1 1 2 8"/>',
};
function icon(name: keyof typeof drawing) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">${drawing[name]}</svg>`;
}

function message() {
  if (run.phase === "review")
    return run.passed ? "done" : (run.history.at(-1)?.action ?? "");
  if (run.mode === "simulation") return "alert";
  if (run.warning) return run.warning;
  if (run.grip > 0) return "holding";
  if (covered(run)) return "hint3";
  if (run.crouched) return "hint2";
  return nearDesk(run) ? "hint1" : "hint0";
}
function syncSound() {
  if (run.phase === "menu" || document.hidden) {
    silence();
    return;
  }
  sound(language, message(), run.phase === "play", muted);
}
function setRun(next: Run) {
  cancelAnimationFrame(animation);
  run = next;
  input.reset();
  render();
  lastMessage = "";
  if (run.phase === "play") {
    previous = performance.now();
    animation = requestAnimationFrame(update);
  } else {
    updateScene?.(run, reduced);
    syncSound();
  }
}
function update(now: number) {
  if (run.phase !== "play") return;
  const dt = Math.min(0.25, (now - previous) / 1000);
  previous = now;
  if (!document.hidden) move(run, input.read(), dt);
  if (run.phase !== "play") {
    setRun(run);
    return;
  }
  const msg = message();
  if (lastMessage !== msg) {
    lastMessage = msg;
    const l = lines[language];
    const phrase = msg.startsWith("hint")
      ? l.tips[Number(msg.slice(-1))]
      : msg === "holding"
        ? l.holding
        : msg === "alert"
          ? l.alert
          : l.wrong[msg as keyof typeof l.wrong];
    const caption = document.getElementById("speech")!;
    caption.textContent = phrase;
    document
      .getElementById("guide")!
      .classList.toggle("warning", !!run.warning);
    syncSound();
  }
  const cue = covered(run);
  const crouch = document.getElementById("crouch")!;
  if (crouch.getAttribute("aria-pressed") !== String(run.crouched)) {
    crouch.setAttribute("aria-pressed", String(run.crouched));
    document.getElementById("crouch-label")!.textContent = run.crouched
      ? text[language].stand
      : text[language].crouch;
  }
  document.getElementById("grip")!.classList.toggle("available", cue);
  const hud = document.getElementById("hud")!;
  const place = cue ? "under" : nearDesk(run) ? "near" : "room";
  if (hud.dataset.place !== place) hud.dataset.place = place;
  hud.classList.toggle("low", run.crouched);
  hud.classList.toggle("engaged", run.grip > 0);
  hud.style.setProperty("--grip", String(run.grip / holdTime));
  updateScene?.(run, reduced);
  animation = requestAnimationFrame(update);
}
function menu() {
  const t = text[language];
  const practice = run.mode === "practice";
  return `<main class="menu">
  <div class="eyebrow"><span>01</span><i></i>${t.tag}</div>
  <h1>${t.name.replace("<br>", "<span> </span><br>")}<b>.</b></h1>
  <div class="modes">${(["practice", "simulation"] as const).map((m) => `<button data-mode="${m}" aria-pressed="${run.mode === m}">${icon(m)}${t[m]}</button>`).join("")}</div>
  <p class="hint">${practice ? t.help : t.challenge}</p>
  <button id="start" class="primary" ${!ready || unavailable ? "disabled" : ""}>${ready ? (practice ? t.start : t.simulate) : t.loading}${icon("arrow")}</button>
 </main>
 <footer><span>${icon("location")}${t.city}<i></i>10:15 AM</span><span>${unavailable ? "" : icon("drag") + t.drag}</span></footer>`;
}
function debrief() {
  const t = text[language],
    l = lines[language];
  const last = run.history.at(-1)!;
  const passed = run.passed;
  const wrong = l.wrong[last.action as keyof typeof l.wrong];
  return `<main class="review"><div class="eyebrow"><span>01</span><i></i>${t.review}</div>
 <h2>${passed ? t.complete : t.stopped}<b>.</b></h2>
 <p>${passed ? t.success : wrong}</p>
 <ol>${run.history.map((item) => `<li class="${item.correct ? "correct" : "incorrect"}">${icon(item.correct ? "tick" : "exit")}${t.actions[item.action]}<time>${Math.floor(item.time / 60)}:${String(Math.floor(item.time % 60)).padStart(2, "0")}</time></li>`).join("")}</ol>
 <button class="primary" id="again">${passed ? t.replay : t.practiceAgain}${icon("retry")}</button>
 <button class="plain" data-exit>${t.reset}</button></main>`;
}
function scene() {
  const t = text[language];
  if (run.phase === "review") return debrief();
  return `<main id="hud" class="${run.mode}">
   <div id="guide" role="status"><strong>${run.mode === "practice" ? t.coach : ""}</strong><span id="speech"></span></div>
   <div class="reticle"></div>
   <div class="gripping">${icon("drag")} ${t.gripping}</div>
   <div class="controls">
     <div class="help"><span><kbd>W A S D</kbd> ${t.move}</span><span>${icon("drag")} ${t.look}</span></div>
     <div id="stick" role="group" aria-label="${t.move}" data-control><i></i></div>
     <div class="hands">
       <button id="crouch" data-control><kbd>C</kbd><span id="crouch-label">${t.crouch}</span></button>
       <button id="grip" data-control><kbd>E</kbd>${t.hold}</button>
     </div>
   </div>
   <div class="progress"></div>
  </main>`;
}
function render() {
  const t = text[language],
    menuOpen = run.phase === "menu";
  const focus = document.activeElement?.id;
  document.documentElement.lang = language;
  document.title = "Aatmanirbhar • " + t.name.replace("<br>", " ");
  document.body.dataset.phase = run.phase;
  document.body.classList.toggle("reduced", reduced);
  app.innerHTML = `<header>
  <div class="wordmark"><img src="${mark}" alt="" width="38" height="38">Aatmanirbhar</div>
  <nav>
  ${
    menuOpen
      ? `<label class="lang">${icon("globe")}${languages[language]}${icon("chevron")}
    <select id="language" aria-label="${t.language}">${Object.entries(languages)
      .map(
        ([k, v]) =>
          `<option value="${k}" ${language === k ? "selected" : ""}>${v}</option>`,
      )
      .join("")}</select>
   </label>`
      : ""
  }
   <button id="sound" class="disc" title="${t.audio}" aria-label="${t.audio}" aria-pressed="${!muted}">${icon(muted ? "muted" : "audio")}</button>
   <button id="motion" class="disc" title="${t.still}" aria-label="${t.still}" aria-pressed="${reduced}">${icon("still")}</button>
   ${menuOpen ? "" : `<button data-exit class="disc" title="${t.back}" aria-label="${t.back}">${icon("exit")}</button>`}
  </nav>
 </header>
 ${unavailable ? `<div class="fallback" role="status">${t.fallback}</div>` : ""}
 <div class="content">${menuOpen ? menu() : scene()}</div>`;
  if (focus) document.getElementById(focus)?.focus({ preventScroll: true });
}
app.addEventListener("change", (e) => {
  const select = e.target as HTMLSelectElement;
  if (select.id === "language") {
    language = select.value as Language;
    render();
  }
});
app.addEventListener("click", (e) => {
  const b = (e.target as HTMLElement).closest("button");
  if (!b) return;
  if (b.id === "sound") {
    muted = !muted;
    if (!muted) unlock();
    b.setAttribute("aria-pressed", String(!muted));
    b.innerHTML = icon(muted ? "muted" : "audio");
    syncSound();
  } else if (b.id === "motion") {
    reduced = !reduced;
    document.body.classList.toggle("reduced", reduced);
    b.setAttribute("aria-pressed", String(reduced));
    updateScene?.(run, reduced);
  } else if (b.dataset.mode) setRun(initial(b.dataset.mode as Mode));
  else if (b.id === "start" || b.id === "again") {
    if (!muted) unlock();
    const mode = run.phase === "review" && !run.passed ? "practice" : run.mode;
    setRun(initial(mode, "play"));
  } else if (b.hasAttribute("data-exit")) setRun(initial(run.mode));
});
document.addEventListener("visibilitychange", () => {
  previous = performance.now();
  syncSound();
});
render();
createOffice(canvas)
  .then((scene) => {
    updateScene = scene;
    scene(run, reduced);
  })
  .catch((err) => {
    console.warn("Unable to load the 3D office", err);
    unavailable = true;
    canvas.hidden = true;
  })
  .finally(() => {
    ready = true;
    render();
  });
