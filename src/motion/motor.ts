import { clamp, collide, type Obstacle } from "./room.ts";

export type MotionInput = {
  forward: number;
  side: number;
  turn: number;
  sprint: boolean;
  dx: number;
  dy: number;
  locked: boolean;
};

export function createMotor(x = 0.04, z = 2.14, yaw = 0) {
  return {
    x,
    z,
    yaw,
    pitch: -0.2,
    crouched: false,
    speed: 0,
    phase: 0,
    facing: Math.PI - yaw,
    vx: 0,
    vz: 0,
  };
}
export type Motor = ReturnType<typeof createMotor>;

// Allow a quarter second for a full reversal. Only the visible body turns
// at this rate. Looking and steering use the player's heading immediately.
const pivotRate = 4 * Math.PI;
export const crawlSpeed = 0.96;

// Input deltas are pixels since the previous call. dt is in seconds.
export function walk(
  p: Motor,
  input: MotionInput,
  dt: number,
  obstacles: readonly Obstacle[] = [],
) {
  const seconds = Math.max(0, dt);
  const rotation = input.turn * 2.25 * seconds + input.dx * 0.0032;
  p.pitch = clamp(p.pitch - input.dy * 0.0032, -1.35, 1.32);
  const startYaw = p.yaw;
  p.yaw += rotation;
  if (input.locked) {
    p.vx = p.vz = p.speed = 0;
    return;
  }
  if (!seconds) return;

  const magnitude = Math.hypot(input.forward, input.side);
  const pace = p.crouched ? crawlSpeed : input.sprint ? 3.35 : 1.85;
  const scale = pace / Math.max(1, magnitude);
  // Bound each displacement below 3 cm, even during a long sprint frame.
  const steps = Math.ceil(seconds * 120);
  const h = seconds / steps;
  const rate = magnitude ? 15 : 26;
  const blend = -Math.expm1(-rate * h);
  const turnBlend = -Math.expm1(-16 * h);
  const maxPivot = pivotRate * h;
  for (let i = 0; i < steps; i++) {
    const heading = startYaw + rotation * ((i + 0.5) / steps);
    const sin = Math.sin(heading),
      cos = Math.cos(heading);
    const vx = (input.forward * sin + input.side * cos) * scale;
    const vz = (input.side * sin - input.forward * cos) * scale;
    // Crouching at a sprint must still leave time for the eyes to clear the lip.
    if (p.crouched && p.speed > pace) {
      p.vx *= pace / p.speed;
      p.vz *= pace / p.speed;
    }
    // Integrate the exponential approach exactly over this substep.
    const dvx = (vx - p.vx) * blend,
      dvz = (vz - p.vz) * blend;
    const x = p.x,
      z = p.z;
    p.x += vx * h - dvx / rate;
    p.z += vz * h - dvz / rate;
    p.vx += dvx;
    p.vz += dvz;
    collide(p, obstacles);
    p.speed = Math.hypot(p.vx, p.vz);
    if (p.speed < 0.001) p.vx = p.vz = p.speed = 0;
    if (p.speed > 0.03) {
      // Track the midpoint of the substep, so turning at high frame rates
      // does not change the lag between the body and its direction of travel.
      const delta = Math.atan2(p.x - x, p.z - z) - p.facing;
      let turn = Math.atan2(Math.sin(delta), Math.cos(delta));
      // Roundoff in tiny first steps must not pick a different shoulder at
      // different frame rates when the two routes around are equally short.
      if (Math.abs(turn) > Math.PI - 1e-9) turn = -Math.PI;
      p.facing += clamp(turn * turnBlend, -maxPivot, maxPivot);
      const stride = p.crouched ? 0.85 : 1.55 + 0.35 * Math.max(0, p.speed - 1.85);
      p.phase = (p.phase + Math.hypot(p.x - x, p.z - z) / stride) % 1;
    }
  }
}
