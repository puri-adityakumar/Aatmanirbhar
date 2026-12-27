import { rotated } from "./ui/display.ts";
import { bindLook } from "./motion/index.ts";
import { idle, motionControls, compressing, type Run, type Input } from "./game/engine.ts";
import type { Preferences } from "./game/preferences.ts";

type Context = {
  run: () => Run;
  active: () => boolean;
  settings: Preferences;
  place: (x: number, y: number) => Input["placement"];
  view: () => void;
  pause: () => void;
  menuKey: (code: string) => boolean;
};
type Trigger = "use" | "call" | "signal" | "crouch" | "press";
const keys: Record<string, Trigger> = {
  KeyC: "crouch",
  KeyE: "use",
  Enter: "use",
  KeyF: "call",
  KeyG: "signal",
  Space: "press",
};
const navigation = [
  "KeyW",
  "KeyS",
  "KeyA",
  "KeyD",
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "KeyI",
  "KeyK",
  "KeyQ",
  "KeyR",
  "ShiftLeft",
  "ShiftRight",
];
export function controls(canvas: HTMLCanvasElement, ctx: Context) {
  const held = new Set<string>();
  const pointers = new Map<number, Trigger>();
  const queued = new Set<Trigger>();
  let dx = 0,
    dy = 0,
    stickX = 0,
    stickY = 0;
  let regrip = false,
    unlocking = false;
  let placing: Input["placement"];
  let joystick: { id: number; x: number; y: number; radius: number; el: HTMLElement } | undefined;
  let potentialClick: { x: number; y: number; id: number } | undefined;
  const locked = () => document.pointerLockElement === canvas;
  const play = () => ctx.active() && motionControls(ctx.run());
  const alt = (e: KeyboardEvent) => e.metaKey || e.ctrlKey || e.altKey;
  function unlockPointer() {
    if (locked()) {
      unlocking = true;
      document.exitPointerLock();
    }
  }
  function resetStick() {
    joystick?.el.style.removeProperty("--x");
    joystick?.el.style.removeProperty("--y");
    joystick = undefined;
    stickX = stickY = 0;
  }
  function reset() {
    held.clear();
    queued.clear();
    pointers.clear();
    document.querySelectorAll("[data-input].down").forEach((b) => b.classList.remove("down"));
    resetStick();
    dx = dy = 0;
    placing = undefined;
    regrip = false;
    potentialClick = undefined;
    unlockPointer();
  }
  function wakeGrip() {
    // A system pause can cancel a key or pointer. Give the player a chance
    // to take over the same hold without recording an unsafe release.
    regrip = ctx.run().grip;
  }
  function pulse(t: Trigger) {
    if (t === "use") regrip = false;
    if (t === "press" && ctx.run().story === "quake") t = "crouch";
    queued.add(t);
  }
  window.addEventListener("keydown", (e) => {
    if (alt(e)) return;
    if (e.code === "Escape" || (e.code === "KeyP" && ctx.active())) {
      if (!e.repeat) ctx.pause();
      e.preventDefault();
      return;
    }
    if (!ctx.active()) {
      if (e.target instanceof HTMLSelectElement || e.target instanceof HTMLInputElement) return;
      if ((e.code === "Space" || e.code === "Enter") && e.target instanceof HTMLButtonElement)
        return;
      if (!e.repeat && ctx.menuKey(e.code)) e.preventDefault();
      return;
    }
    if (e.code === "KeyV") {
      if (!e.repeat) ctx.view();
      e.preventDefault();
      return;
    }
    if (!(e.code in keys) && !navigation.includes(e.code)) return;
    if (
      e.target instanceof HTMLButtonElement &&
      e.target.matches(":focus-visible") &&
      ["Space", "Enter"].includes(e.code)
    )
      return;
    e.preventDefault();
    if (e.repeat && regrip && e.code === "KeyE") regrip = false;
    else if (e.repeat || held.has(e.code)) return;
    held.add(e.code);
    if (keys[e.code]) pulse(keys[e.code]);
  });
  window.addEventListener("keyup", (e) => held.delete(e.code));
  const mouseMove = (x: number, y: number) => {
    if (!play()) return;
    const s = ctx.settings.sensitivity;
    if (rotated()) [x, y] = [y, -x];
    dx += x * s;
    dy += y * s;
  };
  bindLook(canvas, mouseMove);
  document.addEventListener("pointerlockchange", () => {
    // A browser can grant capture after a pause or a move to the AED view.
    if (locked()) {
      if (!play()) unlockPointer();
      return;
    }
    if (!unlocking && play()) ctx.pause();
    unlocking = false;
  });
  canvas.addEventListener("pointerdown", (e) => {
    if (!ctx.active() || e.button !== 0) return;
    const r = ctx.run();
    if (["place", "clear", "analyse", "shock"].includes(r.stage)) {
      const b = canvas.getBoundingClientRect();
      const u = (e.clientX - b.left) / b.width,
        v = (e.clientY - b.top) / b.height;
      const point = rotated() ? ctx.place(v, 1 - u) : ctx.place(u, v);
      if (r.stage === "place") placing = point;
      // Contact with the torso during AED use is the same action as Space.
      // A tap on the floor or near the device is not a chest compression.
      else if (point && Math.abs(point.x) < 0.2 && point.z > -0.18 && point.z < 0.3) pulse("press");
    } else if (compressing(r)) pulse("press");
    else if (play() && e.pointerType === "mouse" && !locked())
      potentialClick = { id: e.pointerId, x: e.clientX, y: e.clientY };
  });
  canvas.addEventListener("pointerup", (e) => {
    if (e.pointerId !== potentialClick?.id) return;
    const click = potentialClick;
    potentialClick = undefined;
    if (
      play() &&
      Math.hypot(click.x - e.clientX, click.y - e.clientY) < 4 &&
      canvas.requestPointerLock
    ) {
      try {
        Promise.resolve(canvas.requestPointerLock()).catch(() => {});
      } catch {
        /* Drag always works. */
      }
    }
  });
  function stick(e: PointerEvent) {
    if (!joystick || e.pointerId !== joystick.id) return;
    const { x, y, radius, el } = joystick;
    let mx = e.clientX - x,
      my = e.clientY - y;
    if (rotated()) [mx, my] = [my, -mx];
    const len = Math.hypot(mx, my);
    const n = Math.max(radius, len);
    const power = Math.min(1, Math.max(0, (len / radius - 0.1) / 0.9));
    stickX = (power * mx) / Math.max(1, len);
    stickY = (-power * my) / Math.max(1, len);
    el.style.setProperty("--x", (mx * radius) / n + "px");
    el.style.setProperty("--y", (my * radius) / n + "px");
  }
  document.addEventListener("pointerdown", (e) => {
    if (!ctx.active() || e.button !== 0) return;
    const target = (e.target as Element).closest<HTMLElement>("[data-input],#stick");
    if (!target) return;
    e.preventDefault();
    target.setPointerCapture(e.pointerId);
    if (target.id === "stick") {
      if (joystick) return;
      const b = target.getBoundingClientRect();
      joystick = {
        el: target,
        id: e.pointerId,
        x: b.x + b.width / 2,
        y: b.y + b.height / 2,
        radius: b.width * 0.35,
      };
      stick(e);
    } else {
      const trigger = target.dataset.input as Trigger;
      pointers.set(e.pointerId, trigger);
      pulse(trigger);
      target.classList.add("down");
    }
  });
  document.addEventListener("click", (e) => {
    if (e.detail !== 0 || !ctx.active()) return;
    const target = (e.target as Element).closest<HTMLElement>("[data-input]");
    if (target) pulse(target.dataset.input as Trigger);
  });
  document.addEventListener("pointermove", stick);
  const release = (e: PointerEvent) => {
    if (joystick?.id === e.pointerId) resetStick();
    if (pointers.has(e.pointerId)) {
      const trigger = pointers.get(e.pointerId)!;
      document
        .querySelectorAll('[data-input="' + trigger + '"]')
        .forEach((b) => b.classList.remove("down"));
      pointers.delete(e.pointerId);
      if (e.type !== "pointerup") {
        // A cancelled tap can arrive before its first animation frame.
        if (![...pointers.values()].includes(trigger)) queued.delete(trigger);
        if (trigger === "use" && ctx.active() && ctx.run().grip) ctx.pause();
      }
    }
  };
  document.addEventListener("pointerup", release);
  document.addEventListener("pointercancel", release);
  document.addEventListener("lostpointercapture", release);
  window.addEventListener("blur", () => {
    if (ctx.active()) ctx.pause();
    else reset();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && ctx.active()) ctx.pause();
  });
  function read(dt: number) {
    const r = ctx.run();
    if (!motionControls(r)) {
      resetStick();
      unlockPointer();
      // Don't carry held walking keys through the breathing check into aim.
      if (r.stage !== "place") for (const code of navigation) held.delete(code);
    }
    const on = (code: string) => Number(held.has(code));
    const touch = (trigger: Trigger) => [...pointers.values()].includes(trigger);
    const is = (trigger: Trigger) => queued.has(trigger);
    const i = idle();
    i.side = Math.max(-1, Math.min(1, stickX + on("KeyD") - on("KeyA")));
    i.forward = Math.max(
      -1,
      Math.min(1, stickY + on("KeyW") - on("KeyS") + on("ArrowUp") - on("ArrowDown")),
    );
    i.turn = on("ArrowRight") - on("ArrowLeft") + on("KeyR") - on("KeyQ");
    i.dx = dx;
    i.dy = dy + (on("KeyK") - on("KeyI")) * dt * 500;
    i.sprint = held.has("ShiftLeft") || held.has("ShiftRight");
    i.crouch = is("crouch");
    i.use = is("use") || held.has("KeyE") || held.has("Enter") || touch("use");
    i.press = is("press");
    i.call = is("call");
    i.signal = is("signal");
    i.placement = placing;
    dx = dy = 0;
    queued.clear();
    placing = undefined;
    return i;
  }
  return { read, reset, wakeGrip, waitingForGrip: () => regrip, locked, unlockPointer };
}
