export type LookHandler = (dx: number, dy: number) => void;

export function bindLook(canvas: HTMLCanvasElement, onLook: LookHandler) {
  const doc = canvas.ownerDocument;
  const previousTouchAction = canvas.style.touchAction;
  canvas.style.touchAction = "none";
  let drag: { id: number; x: number; y: number } | undefined;

  function start(e: PointerEvent) {
    if (drag || doc.pointerLockElement || e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
  }
  function move(e: PointerEvent) {
    if (doc.pointerLockElement || drag?.id !== e.pointerId) return;
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    drag.x = e.clientX;
    drag.y = e.clientY;
    onLook(dx, dy);
  }
  function relative(e: MouseEvent) {
    if (doc.pointerLockElement === canvas) onLook(e.movementX, e.movementY);
  }
  function clear() {
    const id = drag?.id;
    drag = undefined;
    if (id !== undefined && canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
  }
  function end(e: PointerEvent) {
    if (drag?.id === e.pointerId) clear();
  }

  canvas.addEventListener("pointerdown", start);
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerup", end);
  canvas.addEventListener("pointercancel", end);
  canvas.addEventListener("lostpointercapture", end);
  doc.addEventListener("pointerlockchange", clear);
  doc.addEventListener("mousemove", relative);
  doc.defaultView?.addEventListener("blur", clear);
  return () => {
    clear();
    canvas.style.touchAction = previousTouchAction;
    canvas.removeEventListener("pointerdown", start);
    canvas.removeEventListener("pointermove", move);
    canvas.removeEventListener("pointerup", end);
    canvas.removeEventListener("pointercancel", end);
    canvas.removeEventListener("lostpointercapture", end);
    doc.removeEventListener("pointerlockchange", clear);
    doc.removeEventListener("mousemove", relative);
    doc.defaultView?.removeEventListener("blur", clear);
  };
}
