import type { Input, Mode } from "../../game/engine.ts";
import type { Cue } from "../../sound/mixer.ts";
import type { FieldFrame } from "../../field/types.ts";
import type { Language } from "../../languages.ts";
import { copy } from "./text.ts";

// The same dimensions drive the visible treads, walking surface and camera.
export const stairs = {
  x: 3.7,
  width: 4,
  gate: 2,
  foot: 0.8,
  count: 9,
  run: 0.34,
  rise: 0.16,
  landing: 1.2,
};
// Keep the moving camera obstruction and the folding metal gate aligned.
export function gateScale(openness: number) {
  return 1 - 0.956 * openness * openness * (3 - 2 * openness);
}
const flight = stairs.count * stairs.run;
export const top = stairs.foot - 2 * flight - stairs.landing;
export const terrace = stairs.count * stairs.rise * 2;
export const volunteer = { x: 4.1, z: -10.4 };
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function elevation(z: number) {
  const d = stairs.foot - z;
  return (
    (clamp(d, 0, flight) + clamp(d - flight - stairs.landing, 0, flight)) * (stairs.rise / stairs.run)
  );
}

type Hazard = "road" | "wire";
type Event = Hazard | "opened" | "arrived" | "reported";
export type Flood = {
  mode: Mode;
  time: number;
  x: number;
  z: number;
  yaw: number;
  pitch: number;
  facing: number;
  speed: number;
  phase: number;
  gate: number;
  opened: boolean;
  arrived: boolean;
  using: boolean;
  reportAt?: number;
  hazard?: Hazard;
  warningUntil: number;
  finished?: "safe" | Hazard;
  events: { at: number; key: Event }[];
};

export function start(mode: Mode): Flood {
  return {
    mode,
    time: 0,
    x: 0,
    z: 7,
    yaw: 0,
    pitch: -0.12,
    facing: Math.PI,
    speed: 0,
    phase: 0,
    gate: 0,
    opened: false,
    arrived: false,
    using: false,
    warningUntil: 0,
    events: [],
  };
}

function stage(s: Flood) {
  if (s.finished) return "end";
  if (s.reportAt !== undefined) return "reply";
  if (!s.opened) return s.x >= 2.05 && s.z < stairs.gate + 1.7 ? "gate" : "route";
  if (s.z > top) return "climb";
  return Math.hypot(s.x - volunteer.x, s.z - volunteer.z) <= 2.3 ? "report" : "shelter";
}

function direction(s: Flood): FieldFrame["direction"] {
  const target = s.z <= top ? volunteer : { x: stairs.x, z: s.opened && s.x >= 2.05 ? top - 1 : 2.95 };
  const angle = Math.atan2(target.x - s.x, s.z - target.z) - s.yaw;
  if (Math.cos(angle) < -0.72) return "down";
  if (Math.cos(angle) > 0.93) return "up";
  return Math.sin(angle) > 0 ? "right" : "left";
}

export function read(s: Flood, language: Language): FieldFrame {
  const c = copy[language];
  const step = stage(s);
  const warning = s.hazard && (s.time < s.warningUntil || s.finished === s.hazard);
  const action = step === "gate" || step === "report";
  const frame: FieldFrame = {
    stage: step,
    actions: action ? { use: step === "gate" ? c.open : c.tell } : {},
    message:
      warning && s.hazard
        ? c[s.hazard]
        : step === "reply"
          ? c.reply
          : step === "route" && s.time < 6
            ? c.alert
            : undefined,
    speaker: step === "reply" ? c.volunteer : undefined,
    danger: !!warning,
  };
  if (frame.message) frame.speech = "message";
  if (s.mode === "practice" && step !== "end" && step !== "reply") {
    frame.objective = c[step];
    if (!action) frame.direction = direction(s);
  }
  if (s.finished) {
    frame.result = {
      passed: s.finished === "safe",
      feedback: s.finished === "safe" ? c.lesson : c[s.finished],
      events: s.events.map(({ at, key }) => ({
        at,
        label: key === "road" ? c.streetEdge : key === "wire" ? c.lineEdge : c[key],
      })),
    };
  }
  return frame;
}

// The two exits lead down into floodwater. Stop before the drop even in
// Simulation. Hitting a wall, rail, closed gate or volunteer is harmless.
function move(s: Flood, dx: number, dz: number): Hazard | undefined {
  const lower = stairs.gate + 0.32;
  const upper = top - 0.32;
  const left = s.z < lower ? 2.05 : -4.72;
  // Leave shoulder room for the grille folded against the right post.
  // Narrow the approach gradually so the player can keep moving forward.
  const nearGate = Math.max(0, 1 - Math.abs(s.z - stairs.gate) / 1.2);
  const right = s.z <= upper ? 9.26 : 5.32 - nearGate * 0.24;
  s.x = clamp(s.x + dx, left, right);
  let front = -12.45,
    back = 9.75;
  if (s.z >= lower && (s.gate < 1 || s.x < 2.05)) front = lower;
  if (s.z <= upper && s.x > 5.32) back = upper;
  s.z = clamp(s.z + dz, front, back);
  if (s.x < -4.54 && Math.abs(s.z - 4.03) < 0.57) s.x = -4.54;

  const vx = s.x - volunteer.x,
    vz = s.z - volunteer.z;
  const distance = Math.hypot(vx, vz);
  if (distance < 0.72 && distance > 0) {
    s.x = volunteer.x + (0.72 * vx) / distance;
    s.z = volunteer.z + (0.72 * vz) / distance;
  }
  if (s.z === lower && dz < -1e-6 && s.x > -1.55 && s.x < 1.4) return "road";
  if (s.x === -4.72 && dx < -1e-6 && s.z > 4.6 && s.z < 7.6) return "wire";
}

export function advance(s: Flood, input: Input, dt: number, cue: (id: Cue) => void, speaking = false) {
  if (s.finished || dt <= 0) return;
  s.time += dt;
  const log = (key: Event) => s.events.push({ at: s.time, key });
  if (s.reportAt !== undefined) {
    // Keep the reply on screen long enough to hear it. A stuck system
    // speech event cannot prevent the review from appearing.
    const seconds = s.time - s.reportAt;
    if (seconds >= 2.8 && (!speaking || seconds >= 7)) s.finished = "safe";
    return;
  }

  s.yaw += input.turn * 2.25 * dt + input.dx * 0.0032;
  s.pitch = clamp(s.pitch - input.dy * 0.0032, -1.16, 1.14);
  const interact = input.use && !s.using;
  s.using = input.use;
  if (interact && stage(s) === "gate") {
    s.opened = true;
    s.hazard = undefined;
    log("opened");
    cue("grab");
  }
  if (s.opened) s.gate = Math.min(1, s.gate + dt * 1.9);

  const { x, z } = s;
  const sin = Math.sin(s.yaw),
    cos = Math.cos(s.yaw);
  const pace = z < stairs.foot && z > top ? 1.45 : input.sprint ? 2.65 : 1.85;
  const stride = (dt * pace) / Math.max(1, Math.hypot(input.side, input.forward));
  const hazard = move(
    s,
    (input.forward * sin + input.side * cos) * stride,
    (input.side * sin - input.forward * cos) * stride,
  );
  const distance = Math.hypot(s.x - x, s.z - z);
  s.speed = distance / dt;
  if (distance > 0.0001) {
    const delta = Math.atan2(s.x - x, s.z - z) - s.facing;
    s.facing += Math.atan2(Math.sin(delta), Math.cos(delta)) * -Math.expm1(-16 * dt);
    const phase = s.phase + distance / (1.55 + 0.35 * Math.max(0, s.speed - 1.85));
    if (Math.floor(phase * 2) !== Math.floor(s.phase * 2)) cue("step");
    s.phase = phase % 1;
  }
  if (hazard) {
    if (hazard !== s.hazard || s.time >= s.warningUntil) {
      if (s.events.at(-1)?.key !== hazard) log(hazard);
      cue("warning");
    }
    s.hazard = hazard;
    s.warningUntil = s.time + 4.5;
    if (s.mode === "simulation") s.finished = hazard;
  }
  if (!s.arrived && s.z <= top) {
    s.arrived = true;
    log("arrived");
  }
  if (interact && stage(s) === "report") {
    s.reportAt = s.time;
    s.speed = 0;
    log("reported");
    cue("tap");
  }
}
