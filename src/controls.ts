import type { Run } from "./drill.ts";
import { toggleCrouch } from "./drill.ts";

export function controls(current: () => Run, exit: () => void) {
  const keys = new Set<string>();
  let stick: number | undefined,
    grab: number | undefined,
    side = 0,
    forward = 0;
  const held = (...codes: string[]) =>
    Number(codes.some((code) => keys.has(code)));
  const valid = [
    "KeyW",
    "KeyA",
    "KeyS",
    "KeyD",
    "ArrowUp",
    "ArrowDown",
    "ArrowLeft",
    "ArrowRight",
    "KeyE",
    "KeyC",
    "Space",
    "KeyQ",
    "KeyR",
    "ShiftLeft",
    "ShiftRight",
  ];
  window.addEventListener("keydown", (e) => {
    const p = current();
    if (e.code === "Escape" && p.phase !== "menu") {
      exit();
      return;
    }
    if (
      p.phase !== "play" ||
      e.altKey ||
      e.ctrlKey ||
      e.metaKey ||
      !valid.includes(e.code)
    )
      return;
    e.preventDefault();
    if (e.repeat) return;
    keys.add(e.code);
    if (e.code === "KeyC" || e.code === "Space") toggleCrouch(p);
  });
  window.addEventListener("keyup", (e) => keys.delete(e.code));
  function position(e: PointerEvent) {
    const pad = document.querySelector<HTMLElement>("#stick")!;
    const { left, top, width, height } = pad.getBoundingClientRect();
    const dx = e.clientX - left - width / 2,
      dy = e.clientY - top - height / 2;
    const scale = Math.max(width * 0.32, Math.hypot(dx, dy));
    side = dx / scale;
    forward = -dy / scale;
    pad.style.setProperty("--x", side * width * 0.27 + "px");
    pad.style.setProperty("--y", -forward * width * 0.27 + "px");
  }
  function resetStick() {
    side = forward = 0;
    stick = undefined;
    document.getElementById("stick")?.removeAttribute("style");
  }
  function reset() {
    keys.clear();
    grab = undefined;
    resetStick();
  }
  window.addEventListener("blur", reset);
  document.addEventListener("visibilitychange", reset);
  document.addEventListener("pointerdown", (e) => {
    if (current().phase !== "play") return;
    const el = (e.target as HTMLElement).closest<HTMLElement>("[data-control]");
    if (!el) return;
    if (el.id === "stick") {
      stick = e.pointerId;
      position(e);
    } else if (el.id === "grip") grab = e.pointerId;
    else if (el.id === "crouch") toggleCrouch(current());
    el.setPointerCapture(e.pointerId);
  });
  document.addEventListener("pointermove", (e) => {
    if (e.pointerId === stick) position(e);
  });
  function release(e: PointerEvent) {
    if (e.pointerId === stick) resetStick();
    if (e.pointerId === grab) grab = undefined;
  }
  document.addEventListener("pointerup", release);
  document.addEventListener("pointercancel", release);
  document.addEventListener("lostpointercapture", release);
  return {
    reset,
    read: () => ({
      side: side + held("KeyD", "ArrowRight") - held("KeyA", "ArrowLeft"),
      forward: forward + held("KeyW", "ArrowUp") - held("KeyS", "ArrowDown"),
      turn: held("KeyR") - held("KeyQ"),
      sprint: !!held("ShiftLeft", "ShiftRight"),
      grip: grab !== undefined || !!held("KeyE"),
    }),
  };
}
