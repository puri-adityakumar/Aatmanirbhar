// Fullscreen, rotation and gesture support differ between mobile browsers.
// The viewport-sized layout and optional sideways controls also work in a file.
const root = document.documentElement;
export const phone = () =>
  matchMedia("(pointer: coarse)").matches ||
  (navigator.maxTouchPoints > 0 && Math.min(innerHeight, innerWidth) < 800);
export const rotated = () => root.classList.contains("sideways");
export const full = () => !!document.fullscreenElement;
export const canFill = () =>
  document.fullscreenEnabled && typeof root.requestFullscreen === "function";

export function display(onChange: () => void) {
  let inPlay = false,
    manual = false,
    engaged = false,
    activeLock = false;
  const sensor = window.screen.orientation as ScreenOrientation & {
    lock?: (o: "landscape") => Promise<void>;
  };
  const portrait = () => phone() && innerHeight > innerWidth;
  function sync() {
    root.classList.toggle("phone", phone());
    root.classList.toggle("sideways", inPlay && portrait() && manual);
    onChange();
  }
  function waiting() {
    return inPlay && portrait() && !manual;
  }
  function release() {
    if (activeLock)
      try {
        sensor?.unlock();
      } catch {
        /* The UA may have dropped the lock. */
      }
    activeLock = false;
  }
  async function fill(landscape: boolean) {
    if (!full() && canFill()) {
      try {
        await root.requestFullscreen({ navigationUI: "hide" });
        engaged = document.fullscreenElement === root;
        // A player can back out of the rotate prompt while permission is pending.
        // Leave a manually requested fullscreen menu alone.
        if (landscape && !inPlay && engaged) {
          leave();
          return;
        }
      } catch {
        /* Use the available viewport in embedded browsers. */
      }
    }
    if (landscape && inPlay && sensor?.lock) {
      try {
        await sensor.lock("landscape");
        activeLock = true;
      } catch {
        /* The rotate overlay is the fallback. */
      }
      if (!inPlay) release();
    }
    sync();
  }
  async function toggle() {
    if (full()) {
      release();
      try {
        await document.exitFullscreen();
      } catch {
        /* The page already exited. */
      }
      engaged = false;
      sync();
    } else await fill(inPlay && phone());
  }
  function enter() {
    if (!inPlay) manual = false;
    inPlay = true;
    if (phone()) void fill(true);
    sync();
  }
  function leave() {
    inPlay = manual = false;
    release();
    if (engaged && document.fullscreenElement === root)
      void document.exitFullscreen().catch(() => {});
    engaged = false;
    sync();
  }
  function sideways() {
    manual = true;
    sync();
  }
  window.addEventListener("resize", sync);
  document.addEventListener("fullscreenchange", sync);
  window.screen.orientation?.addEventListener("change", sync);
  window.visualViewport?.addEventListener("resize", sync);
  root.classList.toggle("phone", phone());
  return { waiting, enter, leave, sideways, toggle };
}
