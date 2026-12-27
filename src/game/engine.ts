import {
  createMotor,
  walk,
  nearDesk,
  canStand,
  insideDesk,
  type MotionInput,
  type Obstacle,
} from "../motion/index.ts";
import type dialogue from "../dialogue.json";
import type { Cue } from "../sound/mixer.ts";

export type Story = "quake" | "pain" | "arrest";
export const stories: Story[] = ["quake", "pain", "arrest"];
export type Mode = "practice" | "simulation";
export type Line = keyof typeof dialogue.en;
export type Action =
  | "drop"
  | "cover"
  | "grip"
  | "door"
  | "glass"
  | "stand"
  | "stay"
  | "late"
  | "still"
  | "checkTeam"
  | "call"
  | "ask"
  | "helped"
  | "check"
  | "guide"
  | "rest"
  | "watch"
  | "leave"
  | "awake"
  | "collapse"
  | "gasp"
  | "fetch"
  | "place"
  | "miss"
  | "compress"
  | "pads"
  | "clear"
  | "touch"
  | "shock"
  | "noShock"
  | "resume"
  | "handover"
  | "delay"
  | "pace"
  | "lateCall"
  | "interrupt"
  | "restartSlow"
  | "guideAuto"
  | "lateFetch";
export type Stage =
  | "normal"
  | "shake"
  | "after"
  | "pain"
  | "witness"
  | "down"
  | "check"
  | "place"
  | "press"
  | "clear"
  | "analyse"
  | "shock"
  | "resume"
  | "handover"
  | "done";
export type Input = Omit<MotionInput, "locked"> & {
  use: boolean;
  call: boolean;
  signal: boolean;
  crouch: boolean;
  press: boolean;
  placement?: { x: number; z: number };
};
export const idle = (): Input => ({
  side: 0,
  forward: 0,
  turn: 0,
  sprint: false,
  dx: 0,
  dy: 0,
  crouch: false,
  use: false,
  call: false,
  signal: false,
  press: false,
});
export const patient = { x: -1.54, z: -0.14 };
export const tremorStart = 3.1;
export const tremorStop = 16.9;
export const beat = 60 / 110;
export const reach = 1.55;

export function start(story: Story, mode: Mode, shockAdvised = true) {
  const medical = story !== "quake";
  const stage: Stage = story === "quake" ? "normal" : story === "pain" ? "pain" : "witness";
  // One opening line fits before the tremor, including the longest translated take.
  const opening: Line =
    story === "quake"
      ? mode === "practice"
        ? "tea"
        : "rumble"
      : story === "pain"
        ? "pressure"
        : "fall";
  const motor = medical ? createMotor(-1.01, 2.05, -0.25) : createMotor(0.04, 2.02, 0);
  motor.pitch = medical ? -0.14 : -0.19;
  return {
    story,
    mode,
    motor,
    stage: stage as Stage,
    elapsed: 0,
    entered: 0,
    passed: false,
    shockAdvised,
    history: [] as { action: Action; correct: boolean; at: number }[],
    cues: [] as Cue[],
    speech: { id: opening as Line, at: 0, serial: 1 },
    announcements: [opening] as Line[],
    responderAt: -1,
    manualPitch: false,
    continuousAt: -1,
    interruptions: [] as number[],
    lastHintAt: -10,
    gripLeg: undefined as
      | undefined
      | {
          x: number;
          z: number;
          side: number;
          yaw: number;
          fromYaw: number;
          fromPitch: number;
          fromX: number;
          fromZ: number;
        },
    hint: "" as Line | "",
    hintUntil: 0,
    progress: 0,
    clock: 0,
    grip: false,
    gripSince: -1,
    covered: false,
    latched: false,
    brakeX: 0,
    brakeZ: 0,
    zone: "" as "" | "door" | "glass",
    callAt: -1,
    miraCalled: false,
    calledByPlayer: false,
    signalAt: -1,
    restAt: -1,
    checkedAt: -1,
    monitored: 0,
    leftAt: -1,
    lastDanger: -10,
    attempt: 0,
    lastFootfall: 0,
    steps: 0,
    fetchAt: -1,
    padsAt: -1,
    landedAt: -1,
    handX: 0,
    handZ: 0,
    placeMiss: -10,
    kneeSide: 1,
    startX: 0,
    startZ: 0,
    metronome: 0,
    lastTap: -10,
    resumedAt: -1,
    pressTimes: [] as number[],
    intervals: [] as number[],
    resumeCount: 0,
    clearAt: -1,
    contact: false,
    gripPeak: 0,
    wasUse: false,
    wasCall: false,
  };
}
export type Run = ReturnType<typeof start>;
export function enteredFor(r: Run) {
  return r.elapsed - r.entered;
}
export function focus(r: Run) {
  return (
    r.story === "arrest" &&
    ["check", "place", "press", "clear", "analyse", "shock", "resume", "handover"].includes(r.stage)
  );
}
export function compressing(r: Run) {
  return r.stage === "press" || r.stage === "resume";
}
export function motionControls(r: Run) {
  return !focus(r) && r.stage !== "handover" && r.stage !== "done";
}
export function canCall(r: Run) {
  return r.story !== "quake" && r.callAt < 0 && r.stage !== "done";
}
export function canSignal(r: Run) {
  return r.story === "quake"
    ? r.stage === "after"
    : r.signalAt < 0 && r.stage !== "handover" && r.stage !== "done";
}
export function timeOf(r: Run, action: Action) {
  return r.history.find((ev) => ev.action === action)?.at;
}
export function quakeAmount(r: Run) {
  if (r.stage !== "shake") return 0;
  return (
    Math.max(0, Math.min(1, enteredFor(r) * 1.65, (tremorStop - r.elapsed) * 1.4)) *
    (0.85 + 0.15 * Math.cos(r.elapsed * 2.1))
  );
}
export function nearPatient(r: Run) {
  const { x, z } = r.motor;
  return Math.hypot(patient.x - x, patient.z - z) <= reach && x < -0.48;
}
export function watching(r: Run) {
  if (!nearPatient(r)) return false;
  const { x, z, yaw, pitch } = r.motor;
  const dx = patient.x - x,
    dz = patient.z - z;
  return (
    dx * Math.sin(yaw) - dz * Math.cos(yaw) >= 0.46 * Math.hypot(dx, dz) &&
    pitch > -1.16 &&
    pitch < 0.65
  );
}
export function isUnder(r: Run) {
  return r.motor.crouched && insideDesk(r.motor.x, r.motor.z, -0.125);
}
export function mark(r: Run, id: Line) {
  r.announcements.push(id);
  if (r.announcements.length > 12) r.announcements.shift();
  // Preserve the recognition cue when a late check coincides with the helper.
  if (
    r.speech.id === "gasp" &&
    r.elapsed - r.speech.at < 1.8 &&
    ["pads", "both", "fetch"].includes(id)
  )
    return;
  r.speech = { id, at: r.elapsed, serial: r.speech.serial + 1 };
}
function log(r: Run, action: Action, correct = true) {
  r.history.push({ action, correct, at: r.elapsed });
}
function enter(r: Run, stage: Stage) {
  r.stage = stage;
  r.entered = r.elapsed;
  r.progress = 0;
}
function end(r: Run, passed: boolean) {
  r.passed = passed;
  enter(r, "done");
}
function caution(r: Run, action: Action, line: Line, unsafe = true) {
  // Voice repetition is debounced, never the safety gate.
  if (!(unsafe && r.mode === "simulation") && r.hint === line && r.elapsed - r.lastDanger < 2.6)
    return;
  r.lastDanger = r.elapsed;
  log(r, action, false);
  r.hint = line;
  r.hintUntil = r.elapsed + 3.7;
  if (unsafe && r.mode === "simulation") {
    end(r, false);
    return;
  }
  r.cues.push("warning");
  if (r.mode === "practice") mark(r, line);
}
function coach(r: Run, line: Line, delay = 1.7) {
  if (r.speech.id !== line && r.mode === "practice" && r.elapsed - r.speech.at > delay)
    mark(r, line);
}
function call(r: Run, who: "player" | "mira" | "auto") {
  if (r.callAt >= 0) return;
  r.callAt = r.elapsed;
  if (who !== "auto" && r.elapsed - (r.story === "pain" ? 0 : Math.max(0, r.checkedAt)) > 8)
    log(r, "lateCall", false);
  r.calledByPlayer = who !== "auto";
  r.miraCalled = who !== "player";
  log(r, who === "player" ? "call" : who === "mira" ? "ask" : "helped", who !== "auto");
  r.cues.push("phone");
}
function signal(r: Run, auto = false) {
  if (r.signalAt >= 0) return;
  r.signalAt = r.elapsed;
  const calling = r.callAt < 0;
  if (calling) call(r, auto ? "auto" : "mira");
  if (r.story === "pain") {
    log(r, auto ? "guideAuto" : "guide");
    mark(r, calling ? "calling" : "guide");
  } else {
    log(r, "fetch", !auto);
    mark(r, calling ? "both" : "fetch");
    if (auto && !calling) log(r, "lateFetch", false);
    r.fetchAt = r.elapsed;
  }
}
function teammate(r: Run, i: Input) {
  if (i.signal && canSignal(r)) signal(r);
  if (i.call && !r.wasCall && canCall(r)) {
    call(r, "player");
    if (r.story === "pain" || !focus(r)) mark(r, "connected");
  }
}
export function obstacles(r: Run): Obstacle[] {
  if (r.story === "quake") return [];
  const list = [{ ...patient, radius: 0.26 }];
  if (r.story === "arrest") {
    for (const dz of [-0.31, 0.37, 0.68, 0.98, 1.19])
      list.push({ x: patient.x, z: patient.z + dz, radius: dz < 0.68 ? 0.2 : 0.13 });
  } else list.push({ x: patient.x, z: patient.z + 0.34, radius: 0.23 });
  return list;
}
function locomotion(r: Run, i: Input, dt: number, actors: readonly Obstacle[]) {
  const p = r.motor;
  if (i.crouch) {
    if (p.crouched && (!canStand(p) || r.stage === "shake")) {
      if (r.stage === "shake") {
        caution(r, "stand", "stay");
        r.grip = false;
        r.gripSince = -1;
      }
    } else {
      p.crouched = !p.crouched;
      if (p.crouched) {
        r.cues.push("drop");
        if (r.stage === "shake") {
          log(r, "drop");
          coach(r, "crawl", 0.85);
        }
      }
    }
  }
  if (r.stage === "done") return;
  // Brake at safe cover when the player keeps pushing the same stick.
  // Releasing the stick or pulling back allows movement again.
  if (i.side * r.brakeX + i.forward * r.brakeZ <= 0) r.latched = false;
  const locked = r.stage === "shake" && r.covered && (r.latched || i.use);
  const x = p.x,
    z = p.z;
  walk(p, { ...i, locked }, dt, [...obstacles(r), ...actors]);
  if (r.stage === "shake") {
    const prev = danger(x, z),
      next = danger(p.x, p.z);
    if (next !== r.zone && next) caution(r, next, next);
    r.zone = next;
    if ((next && !prev) || (r.covered && !isUnder(r))) {
      if (!next) caution(r, "stay", "stay");
      p.x = x;
      p.z = z;
      p.vx = p.vz = p.speed = 0;
    }
    if (r.grip && r.gripLeg && i.use) alignWithDesk(r, dt);
  }
  // A witnessed change in posture draws the eye. Looking manually always
  // takes precedence; this never rotates the player or steers movement.
  if (Math.abs(i.dy) > 0.1) r.manualPitch = true;
  if (!r.manualPitch && r.story !== "quake") {
    const dx = patient.x - p.x,
      dz = patient.z - p.z;
    const distance = Math.hypot(dx, dz);
    const ahead = (dx * Math.sin(p.yaw) - dz * Math.cos(p.yaw)) / Math.max(0.01, distance);
    const fall = Math.min(1, Math.max(0, (r.elapsed - 0.52) / 1.13));
    const seated = r.restAt >= 0 ? Math.min(1, (r.elapsed - r.restAt) / 0.54) : 0;
    const height = r.story === "arrest" ? 0.54 - fall * 1.04 : 0.595 - seated * 0.33;
    if (ahead > 0.65) {
      const tilt = Math.atan2(height - (p.crouched ? -0.4 : 0.82), Math.max(0.37, distance));
      p.pitch += (Math.max(-1.04, Math.min(0.85, tilt)) - p.pitch) * (1 - Math.exp(-dt * 6));
    }
  }
  r.steps += Math.hypot(p.x - x, p.z - z);
  if (r.steps - r.lastFootfall > (p.crouched ? 0.4 : 0.69)) {
    r.lastFootfall = r.steps;
    r.cues.push(p.crouched ? "crawl" : "step");
  }
}
function danger(x: number, z: number) {
  return z < -1.94 && Math.abs(x + 1.9) < 0.61 ? "door" : x > 2.44 ? "glass" : "";
}
function chooseLeg(r: Run) {
  const m = r.motor;
  const sin = Math.sin(m.yaw),
    cos = Math.cos(m.yaw);
  let score = Infinity;
  for (const x of [-0.608, 0.686])
    for (const z of [-0.295, 0.427]) {
      const dx = x - m.x,
        dz = z - m.z;
      const a = Math.atan2(dx, -dz);
      const side = dx * cos + dz * sin >= 0 ? 1 : -1;
      const cost = Math.hypot(dx, dz) - 0.95 * (dx * sin - dz * cos);
      if (cost < score) {
        const yaw = m.yaw + Math.atan2(Math.sin(a - m.yaw), Math.cos(a - m.yaw));
        r.gripLeg = { x, z, side, yaw, fromYaw: m.yaw, fromPitch: m.pitch, fromX: m.x, fromZ: m.z };
        score = cost;
      }
    }
}
function alignWithDesk(r: Run, dt: number) {
  const leg = r.gripLeg!;
  const m = r.motor;
  const dx = leg.x - leg.fromX,
    dz = leg.z - leg.fromZ;
  const d = Math.hypot(dx, dz);
  const span = Math.min(0.52, Math.max(0.39, d));
  const tx = Math.min(0.6, Math.max(-0.52, leg.x - (dx * span) / d));
  const tz = Math.min(0.37, Math.max(-0.201, leg.z - (dz * span) / d));
  const amount = Math.min(1, Math.max(0, (r.elapsed - r.gripSince) / 0.48));
  const a = amount * amount * (3 - 2 * amount);
  m.x = leg.fromX + (tx - leg.fromX) * a;
  m.z = leg.fromZ + (tz - leg.fromZ) * a;
  const facing = Math.atan2(leg.x - m.x, leg.z - m.z) + 0.36 * leg.side;
  m.facing +=
    Math.atan2(Math.sin(facing - m.facing), Math.cos(facing - m.facing)) * (1 - Math.exp(-dt * 12));
  if (amount < 1) {
    m.yaw = leg.fromYaw + (leg.yaw - leg.fromYaw - 0.23 * leg.side) * a;
    m.pitch = leg.fromPitch + (-0.134 - leg.fromPitch) * a;
  }
}
function quake(r: Run, i: Input) {
  const p = r.motor;
  if (r.stage === "normal") {
    if (r.elapsed >= tremorStart) {
      enter(r, "shake");
      mark(r, "quake");
      if (p.crouched) log(r, "drop");
    }
    return;
  }
  if (r.stage === "after") {
    if (i.signal || (i.use && !r.wasUse)) {
      log(r, "checkTeam");
      mark(r, "safe");
      enter(r, "handover");
    }
    return;
  }
  const inside = isUnder(r);
  if (inside !== r.covered) {
    r.covered = inside;
    if (!inside) {
      r.grip = false;
      r.gripSince = -1;
      caution(r, "stay", "stay");
      if (r.stage === "done") return;
    } else {
      r.latched = true;
      r.brakeX = i.side;
      r.brakeZ = i.forward;
      log(r, "cover");
      r.cues.push("tap");
    }
  }
  if (!p.crouched) coach(r, "drop");
  else if (!inside) coach(r, "crawl");
  else if (!i.use) coach(r, "grip", 1.05);
  if (inside && i.use && !r.grip) {
    r.grip = true;
    r.gripSince = r.elapsed;
    chooseLeg(r);
    log(r, "grip");
    r.cues.push("grab");
  } else if (r.grip && !i.use && r.elapsed < tremorStop) {
    r.grip = false;
    r.gripSince = -1;
    caution(r, "stay", "stay");
    if (r.stage === "done") return;
  }
  if (r.grip) {
    r.gripPeak = Math.max(r.gripPeak, r.elapsed - r.gripSince);
    r.progress = Math.max(
      0,
      Math.min(1, (r.elapsed - r.gripSince) / (tremorStop - r.gripSince || 1)),
    );
  }
  if (r.elapsed >= tremorStop) {
    if (!r.grip || !inside || r.elapsed - r.gripSince < 0.1) {
      log(r, "late", false);
      end(r, false);
      return;
    }
    r.grip = false;
    enter(r, "after");
    mark(r, "quiet");
  }
}
function pain(r: Run, i: Input, dt: number) {
  if (i.press) {
    caution(r, "awake", "awake");
    if (r.stage === "done") return;
  }
  if (nearPatient(r) && i.use && r.checkedAt < 0) {
    r.progress += dt / 0.7;
    if (r.progress >= 1) {
      log(r, "check");
      r.checkedAt = r.elapsed;
      r.progress = 0;
      r.cues.push("tap");
      mark(r, "answer");
    }
  } else r.progress = 0;
  if (r.checkedAt < 0 && r.callAt < 0 && r.elapsed > 3.9 && r.speech.id === "pressure")
    mark(r, "help");
  if (r.callAt < 0 && r.elapsed > 6.5) coach(r, "urgent", 2.6);
  if (r.checkedAt >= 0) {
    const away = Math.hypot(r.motor.x - patient.x, r.motor.z - patient.z) > 2.05;
    if (away && r.leftAt < 0) r.leftAt = r.elapsed;
    if (!away) r.leftAt = -1;
    if (away && r.elapsed - r.leftAt > 1.5) {
      caution(r, "leave", "watch");
      r.leftAt = r.elapsed;
      if (r.stage === "done") return;
    }
    if (r.restAt < 0 && r.elapsed - r.checkedAt > 1.6) {
      r.restAt = r.elapsed;
      log(r, "rest");
      mark(r, "rest");
    }
  }
  if (r.callAt < 0 || r.restAt < 0) return;
  if (r.signalAt < 0 && r.elapsed - r.restAt > 2.8 && r.speech.id === "rest") mark(r, "help");
  if (r.signalAt < 0 && r.monitored >= 5.4) signal(r, true);
  if (watching(r) && r.motor.speed < 0.68) r.monitored += dt;
  if (!watching(r) && r.elapsed - r.restAt > 2.5) coach(r, "watch", 3);
  if (r.monitored >= 3.2 && timeOf(r, "watch") === undefined) {
    log(r, "watch");
    mark(r, "still");
  }
  if (r.signalAt >= 0 && r.monitored >= 4.1 && r.elapsed - r.signalAt >= 3.25 && watching(r))
    arrive(r);
  if (r.responderAt >= 0) handover(r);
}
// These intervals describe a shortened *game* sequence. No clinical timeout or
// CPR depth is inferred. Once the AED is on, its prompts own the safety gates.
export const walkIn = 2.45;
function arrive(r: Run) {
  if (r.responderAt < 0) r.responderAt = r.elapsed;
}
function handover(r: Run) {
  if (r.elapsed - r.responderAt < walkIn) return;
  log(r, "handover");
  mark(r, "takeover");
  enter(r, "handover");
}
export const deviceTime = 12.5;
export const padsDelay = 3;
export function deviceOnFloor(r: Run) {
  return r.fetchAt >= 0 && r.elapsed - r.fetchAt >= deviceTime;
}
export function padsAttached(r: Run) {
  return r.padsAt >= 0 && r.elapsed - r.padsAt >= padsDelay;
}
export function kneelPosition(r: Run) {
  return { x: patient.x + r.kneeSide * 0.35, z: patient.z };
}
export function compressionDepth(r: Run) {
  if (!compressing(r)) return 0;
  const u = (r.elapsed - r.lastTap) / 0.405;
  return u >= 0 && u <= 1 ? Math.sin(Math.PI * u) ** 1.35 : 0;
}
export function rhythm(r: Run) {
  const recent = r.intervals.slice(-5);
  if (!recent.length) return 0;
  return Math.round((60 * recent.length) / recent.reduce((n, t) => n + t, 0));
}
export function goodIntervals(r: Run) {
  return r.intervals.filter((d) => d >= 0.5 - 1e-6 && d <= 0.6 + 1e-6).length;
}
function press(r: Run) {
  const gap = r.elapsed - r.lastTap;
  if (gap < 0.18) return;
  if (r.lastTap >= r.entered && gap < 2.5) r.intervals.push(gap);
  if (r.continuousAt < 0 || gap > 1.5) r.continuousAt = r.elapsed;
  if (r.stage === "resume") {
    if (!r.resumeCount) {
      r.resumedAt = r.elapsed;
      log(r, "resume");
    }
    r.resumeCount++;
  }
  if (!r.pressTimes.length) log(r, "compress");
  r.lastTap = r.elapsed;
  r.pressTimes.push(r.elapsed);
  r.cues.push("press");
}
function startCheck(r: Run) {
  r.checkedAt = r.elapsed;
  r.startX = r.motor.x;
  r.startZ = r.motor.z;
  // Once Mira leaves the cabinet, her route and the device stay on one side.
  if (r.fetchAt < 0 || r.elapsed - r.fetchAt < 6.5) r.kneeSide = r.motor.x < patient.x ? -1 : 1;
  r.motor.crouched = true;
  r.motor.vx = r.motor.vz = r.motor.speed = 0;
  enter(r, "check");
  log(r, "check");
  r.cues.push("drop");
}
function seatRescuer(r: Run) {
  const dst = kneelPosition(r);
  const t = Math.min(1, (r.elapsed - r.checkedAt) / 1.04);
  const smooth = (t: number) => t * t * (3 - 2 * t);
  // Round the feet before moving up the side of the patient.
  const x = smooth(Math.min(1, t * 2.25)),
    z = smooth(Math.max(0, (t - 0.2) / 0.8));
  r.motor.x = (1 - x) * r.startX + x * dst.x;
  r.motor.z = (1 - z) * r.startZ + z * dst.z;
  r.motor.facing = (-r.kneeSide * Math.PI) / 2;
}
function arrest(r: Run, i: Input, dt: number) {
  const age = enteredFor(r);
  const pressUse = i.use && !r.wasUse;
  if (r.stage === "witness" && r.elapsed >= 1.65) {
    r.landedAt = r.elapsed;
    enter(r, "down");
    log(r, "collapse");
    r.cues.push("drop");
  }
  if (r.stage === "down") {
    if (nearPatient(r) && i.use) startCheck(r);
    else if (age > 2) coach(r, "check", 2.6);
  }
  if (r.checkedAt >= 0) seatRescuer(r);
  let recognised = false;
  if (r.stage === "check") {
    r.progress = enteredFor(r) / 1.45;
    if (r.progress >= 1) {
      enter(r, "place");
      log(r, "gasp");
      recognised = true;
      mark(r, "gasp");
      r.cues.push("tap");
    }
  }
  // A bystander steps in if the player misses the call. Never gate starting
  // compressions on dialogue, a helper's return or the score.
  if (r.signalAt < 0 && ((r.checkedAt >= 0 && r.elapsed - r.checkedAt >= 4.6) || r.elapsed > 11.5))
    signal(r, true);
  if (
    r.fetchAt >= 0 &&
    deviceOnFloor(r) &&
    r.padsAt < 0 &&
    r.checkedAt >= 0 &&
    r.stage !== "check"
  ) {
    r.padsAt = r.elapsed;
    mark(r, "pads");
    r.cues.push("aed");
  }
  if (recognised) return;
  if (
    (r.stage === "place" || r.stage === "press") &&
    !r.pressTimes.length &&
    r.elapsed - (timeOf(r, "gasp") ?? r.elapsed) > 3.2 &&
    timeOf(r, "delay") === undefined
  )
    log(r, "delay", false);
  if (r.stage === "resume" && !r.resumeCount && age > 2 && timeOf(r, "restartSlow") === undefined)
    log(r, "restartSlow", false);
  if ((r.stage === "press" || r.stage === "place") && padsAttached(r)) {
    log(r, "pads");
    if (!r.pressTimes.length && timeOf(r, "delay") === undefined) log(r, "delay", false);
    r.contact = r.stage === "press";
    enter(r, "clear");
    mark(r, "clear");
    r.cues.push("aed");
    return;
  }
  if (r.stage === "place") {
    r.handX = Math.min(0.2, Math.max(-0.2, r.handX + i.side * dt * 0.21));
    r.handZ = Math.min(0.3, Math.max(-0.25, r.handZ - i.forward * dt * 0.21));
    if (i.placement || pressUse || i.press) {
      const aim = i.placement ?? { x: r.handX, z: r.handZ };
      if (Math.abs(aim.x) < 0.074 && Math.abs(aim.z) < 0.078) {
        r.handX = r.handZ = 0;
        log(r, "place");
        enter(r, "press");
        r.metronome = r.elapsed;
        r.cues.push("grab");
        if (r.mode === "practice") mark(r, "push");
        // Placement consumes its edge. The next tap is the first compression.
        return;
      } else {
        r.placeMiss = r.elapsed;
        r.handX = r.handZ = 0;
        caution(r, "miss", "place", false);
      }
    } else if (age > 2.5 && r.padsAt < 0) coach(r, "place", 2.6);
  }
  if (compressing(r)) {
    if (r.mode === "practice" && r.elapsed >= r.metronome) {
      r.cues.push("tick");
      r.metronome += beat;
      if (r.metronome < r.elapsed) r.metronome = r.elapsed + beat;
    }
    // Count pauses independently. Analysis and shock are excluded because
    // the AED explicitly asks the rescuer to take their hands off the patient.
    if (r.lastTap >= r.entered && r.elapsed - r.lastTap > 1.5 && r.continuousAt >= 0) {
      r.continuousAt = -1;
      r.interruptions.push(r.lastTap);
      if (timeOf(r, "interrupt") === undefined) log(r, "interrupt", false);
      if (r.stage === "resume") coach(r, "push", 0.6);
    }
    if (i.press || pressUse) press(r);
    if (r.stage === "resume") {
      if (
        r.continuousAt >= r.entered &&
        r.elapsed - r.continuousAt >= 4.35 &&
        r.elapsed - r.lastTap < 0.9
      )
        arrive(r);
      if (r.responderAt >= 0) handover(r);
    }
    return;
  }
  if (r.stage === "clear") {
    if (i.press) {
      caution(r, "touch", "clear", false);
      return;
    }
    if (pressUse || i.signal) {
      r.contact = false;
      r.clearAt = r.elapsed;
      r.continuousAt = -1;
      log(r, "clear");
      enter(r, "analyse");
      mark(r, "analyse");
    }
    return;
  }
  if (r.stage === "analyse") {
    if (i.press) {
      caution(r, "touch", "clear");
      if (r.mode === "practice") {
        r.contact = true;
        enter(r, "clear");
      }
      return;
    }
    if (age > 2.9) {
      r.cues.push("aed");
      if (r.shockAdvised) {
        enter(r, "shock");
        mark(r, "shock");
      } else {
        log(r, "noShock");
        enter(r, "resume");
        mark(r, "noShock");
        r.metronome = r.elapsed;
      }
    }
    return;
  }
  if (r.stage === "shock") {
    if (i.press) {
      caution(r, "touch", "clear");
      return;
    }
    if (pressUse && !r.contact && r.clearAt >= 0) {
      log(r, "shock");
      r.cues.push("aed");
      enter(r, "resume");
      mark(r, "resume");
      r.metronome = r.elapsed;
    }
  }
}
export function advance(r: Run, input: Input, dt: number, actors: readonly Obstacle[] = []) {
  if (r.stage === "done") return;
  r.elapsed += dt;
  if (r.hintUntil < r.elapsed) r.hint = "";
  if (r.stage === "handover") {
    if (enteredFor(r) > (r.story === "quake" ? 4.28 : 3.2)) end(r, true);
    return;
  }
  if (motionControls(r)) locomotion(r, input, dt, actors);
  if ((r.stage as Stage) === "done") return;
  if (r.story === "quake") quake(r, input);
  else {
    teammate(r, input);
    if (r.story === "pain") pain(r, input, dt);
    else arrest(r, input, dt);
  }
  r.wasUse = input.use;
  r.wasCall = input.call;
}
export function task(r: Run) {
  switch (r.stage) {
    case "normal":
      return "explore";
    case "shake":
      return r.grip
        ? "holding"
        : r.covered
          ? "hold"
          : r.motor.crouched
            ? "crawl"
            : nearDesk(r.motor)
              ? "getLow"
              : "drop";
    case "after":
      return "team";
    case "pain":
      return r.callAt < 0
        ? "dial"
        : r.checkedAt < 0
          ? nearPatient(r)
            ? "check"
            : "approach"
          : r.signalAt < 0
            ? "guide"
            : "monitor";
    case "witness":
      return "safe";
    case "down":
      return nearPatient(r) ? "check" : "approach";
    case "check":
      return "checking";
    case "place":
      return "place";
    case "press":
      return "compress";
    case "clear":
      return "clear";
    case "analyse":
      return "analyse";
    case "shock":
      return "shock";
    case "resume":
      return "resume";
    case "handover":
      return r.story === "quake" ? "after" : "handover";
    case "done":
      return "done";
  }
}
export type Goal = ReturnType<typeof task>;
