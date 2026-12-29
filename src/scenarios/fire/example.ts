import { idle } from "../../game/engine.ts";

// Pause at each door to see the check and the swing, then look down the
// corridor. Integrating the turn over its partial frames avoids drift.
export function example(at: number, dt: number) {
  const i = idle();
  const during = (a: number, b: number) => at >= a && at < b;
  i.crouch = during(0.85, 1.1);
  i.use = during(6.35, 6.55) || during(15.8, 16);
  i.forward =
    during(1.35, 6.05) ||
    during(7.1, 9.3) ||
    during(11, 14.7) ||
    during(16.6, 24.2) ||
    during(25.45, 30.95)
      ? 1
      : 0;
  const pan = (t: number) => {
    const u = Math.min(1, Math.max(0, t - 9.65));
    return (u * u * (3 - 2 * u) * Math.PI) / 2;
  };
  i.dx = (pan(at + dt) - pan(at)) / 0.0032;
  i.call = during(24.9, 25.15);
  return i;
}
