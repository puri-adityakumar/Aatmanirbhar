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
    rehearsing: false,
    elapsed: 0,
    entered: 0,
    reviewAfter: 0,
    passed: false,
    shockAdvised,
    history: [] as { action: Action; correct: boolean; at: number }[],
    cues: [] as Cue[],
    speech: { id: opening as Line, at: 0, serial: 1 },
    announcements: [opening] as Line[],
    responderAt: -1,
    manualPitch: false,
    pitchTravel: 0,
    lastTilt: -1,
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
    ignoredUseAt: -10,
    repeatedUse: false,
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
function patientPitch(r: Run, distance: number) {
  const fall = Math.min(1, Math.max(0, (r.elapsed - 0.52) / 1.13));
  const seated = r.restAt >= 0 ? Math.min(1, (r.elapsed - r.restAt) / 0.54) : 0;
  const height = r.story === "arrest" ? 0.54 - fall * 1.04 : 0.595 - seated * 0.33;
  return Math.atan2(height - (r.motor.crouched ? -0.4 : 0.82), Math.max(0.37, distance));
}
// Use the player's look direction in either camera mode. Leave room for an
// off-centre approach and for the automatic tilt to catch up as Arun moves.
function patientView(r: Run) {
  const { x, z, yaw, pitch } = r.motor;
  const dx = patient.x - x,
    dz = patient.z - z,
    distance = Math.hypot(dx, dz);
  const sin = Math.sin(yaw),
    cos = Math.cos(yaw);
  const ahead = dx * sin - dz * cos;
  const tilt = patientPitch(r, distance);
  return {
    distance,
    ahead,
    right: dx * cos + dz * sin,
    tilt,
    facing: ahead >= 0.57 * distance,
    aligned: Math.abs(pitch - tilt) <= 0.62,
  };
}
export function nearPatient(r: Run) {
  const { distance, facing, aligned } = patientView(r);
  return r.motor.x < -0.48 && distance <= reach && facing && aligned;
}
export const watching = nearPatient;
// Correct yaw before pitch. Distance alone never calls for a turn.
export function patientBearing(r: Run): "left" | "right" | "up" | "down" | undefined {
  if (r.mode !== "practice") return;
  const goal = task(r);
  if (goal !== "approach" && goal !== "monitor") return;
  const { facing, right, aligned, tilt } = patientView(r);
  if (!facing) return right < 0 ? "left" : "right";
  if (!aligned) return tilt > r.motor.pitch ? "up" : "down";
}
export function isUnder(r: Run) {
  return r.motor.crouched && insideDesk(r.motor.x, r.motor.z, -0.125);
}
// Signed turn to the same opening as the desk marker, including when it is behind us.
export function shelterBearing(r: Run) {
  const { x, z, yaw, crouched } = r.motor;
  if (r.mode !== "practice" || r.stage !== "shake" || !crouched || r.covered) return;
  const turn = Math.atan2(0.04 - x, z - 0.15) - yaw;
  return Math.atan2(Math.sin(turn), Math.cos(turn));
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
function followPatient(r: Run, dy: number, dt: number) {
  // A nudge pauses tracking for this gesture. A larger tilt (about four
  // degrees) leaves the player in control even after they stop looking.
  if (Math.abs(r.pitchTravel) >= 24) return;
  if (r.elapsed - r.lastTilt > 0.22) {
    r.pitchTravel = 0;
    r.manualPitch = false;
  }
  if (dy !== 0) {
    r.pitchTravel += dy;
    r.lastTilt = r.elapsed;
    if (Math.abs(r.pitchTravel) >= 5) r.manualPitch = true;
  }
  if (r.manualPitch) return;
  const { ahead, distance, tilt } = patientView(r);
  if (ahead > 0.65 * distance) {
    const p = r.motor;
    p.pitch += (Math.max(-1.04, Math.min(0.85, tilt)) - p.pitch) * (1 - Math.exp(-dt * 6));
  }
}
function locomotion(r: Run, i: Input, dt: number, actors: readonly Obstacle[]) {
  const p = r.motor;
  if (i.crouch) {
    if (p.crouched && (!canStand(p) || r.stage === "shake")) {
      if (r.stage === "shake") {
        caution(r, "stand", "stay");
        releaseGrip(r);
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
    const next = approachingHazard(p, i, x);
    if (next !== r.zone && next) caution(r, next, next);
    r.zone = next;
    if (next || (r.covered && !isUnder(r))) {
      if (!next) caution(r, "stay", "stay");
      p.x = x;
      p.z = z;
      p.vx = p.vz = p.speed = 0;
    }
    if (r.grip && r.gripLeg && i.use) alignWithDesk(r, dt);
  }
  if (r.story !== "quake") followPatient(r, i.dy, dt);
  r.steps += Math.hypot(p.x - x, p.z - z);
  if (r.steps - r.lastFootfall > (p.crouched ? 0.4 : 0.69)) {
    r.lastFootfall = r.steps;
    r.cues.push(p.crouched ? "crawl" : "step");
  }
}
function approachingHazard({ x, z, yaw }: Run["motor"], i: Input, fromX: number) {
  const doorway = z < -1.94 && Math.abs(x + 1.9) < 0.61;
  if (!doorway && x <= 2.44) return "";
  // Judge the requested direction in room coordinates. At onset the motor can
  // still be coasting toward the glass even as the player pulls away.
  const right = i.forward * Math.sin(yaw) + i.side * Math.cos(yaw);
  if (!doorway) return right > 0.001 ? "glass" : "";
  const ahead = i.forward * Math.cos(yaw) - i.side * Math.sin(yaw);
  // A sidestep into the doorway is unsafe. From inside it, either side is an exit.
  const sideEntry = Math.abs(fromX + 1.9) >= 0.61 && right * (fromX + 1.9) < -0.001;
  return ahead > 0.001 || sideEntry ? "door" : "";
}
export function chooseLeg(r: Run) {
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
export function alignWithDesk(r: Run, dt: number) {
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
export function releaseGrip(r: Run) {
  r.grip = false;
  r.gripSince = -1;
  r.gripLeg = undefined;
  r.progress = 0;
}
// Pacing for this short drill. Simulation requires the whole second half
// under cover. Practice allows time to correct a missed or interrupted hold.
const fullHold = (tremorStop - tremorStart) / 2;
function quake(r: Run, i: Input) {
  const p = r.motor;
  if (r.stage === "normal") {
    if (r.elapsed < tremorStart) return;
    enter(r, "shake");
    mark(r, "quake");
    if (p.crouched) log(r, "drop");
  }
  if (r.stage === "after") {
    r.covered = isUnder(r);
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
      releaseGrip(r);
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
  if (!p.crouched) {
    if (enteredFor(r) >= 3 && timeOf(r, "stand") === undefined)
      caution(r, "stand", "drop", false);
    else coach(r, "drop");
  } else if (!inside) {
    // Renew the existing cue if pushing against furniture after it has played.
    if (
      r.mode === "practice" &&
      r.speech.id === "crawl" &&
      r.elapsed - r.speech.at > 5 &&
      p.speed < 0.05 &&
      Math.hypot(i.side, i.forward) > 0.2
    )
      mark(r, "crawl");
    else coach(r, "crawl");
  } else if (!i.use) coach(r, "grip", 1.05);
  if (inside && i.use && !r.grip && r.elapsed < tremorStop) {
    r.grip = true;
    r.gripSince = r.elapsed;
    chooseLeg(r);
    log(r, "grip");
    r.cues.push("grab");
  } else if (r.grip && !i.use && r.elapsed < tremorStop) {
    releaseGrip(r);
    caution(r, "stay", "stay");
    if (r.stage === "done") return;
  }
  const required = r.mode === "simulation" ? fullHold : 2;
  const held = r.grip ? Math.min(r.elapsed, tremorStop) - r.gripSince : 0;
  if (r.grip) {
    r.gripPeak = Math.max(r.gripPeak, held);
    r.progress = held / Math.max(required, tremorStop - r.gripSince);
  }
  if (r.elapsed >= tremorStop) {
    // An early hold that was broken already has specific feedback about the interruption.
    const firstGrip = timeOf(r, "grip");
    if (firstGrip === undefined || tremorStop - firstGrip < fullHold) log(r, "late", false);
    releaseGrip(r);
    r.latched = false;
    if (held < required) {
      end(r, false);
      return;
    }
    enter(r, "after");
    mark(r, "quiet");
  }
}
function pain(r: Run, i: Input, dt: number) {
  if (i.press && nearPatient(r)) {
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
  if (r.signalAt >= 0 && r.monitored >= observationTime && r.elapsed - r.signalAt >= guideTime && watching(r))
    arrive(r);
  if (r.responderAt >= 0) handover(r);
}
// These intervals describe a shortened *game* sequence. No clinical timeout or
// CPR depth is inferred. Once the AED is on, its prompts own the safety gates.
export const walkIn = 2.45;
export const observationTime = 4.1;
export const guideTime = 3.25;
function arrive(r: Run) {
  if (r.responderAt < 0) r.responderAt = r.elapsed;
}
function handover(r: Run) {
  if (r.elapsed - r.responderAt < walkIn) return;
  if (r.story === "arrest") {
    if (r.mode === "simulation" && poorRhythm(r)) log(r, "pace", false);
    if (!practisedBothPhases(r)) {
      const cue = timeOf(r, "place") === undefined ? "miss"
        : r.pressTimes.length === r.resumeCount ? "delay"
        : !r.resumeCount ? "restartSlow" : "interrupt";
      if (timeOf(r, cue) === undefined) log(r, cue, false);
    }
  }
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
function poorRhythm(r: Run) {
  // Skips and extended pauses get their own feedback. Otherwise, each tap
  // after the first in its phase contributes one interval to the debrief.
  const before = r.pressTimes.length - r.resumeCount;
  if (!before || !r.resumeCount || r.interruptions.length) return false;
  // Keep the debrief's 100–120 target exact but tolerate some phone jitter
  // before failing a whole phase for consistently erratic tapping.
  const erratic = (gaps: number[]) =>
    gaps.filter((gap) => gap < 0.4 - 1e-6 || gap > 0.75 + 1e-6).length * 2 > gaps.length;
  return erratic(r.intervals.slice(0, before - 1)) || erratic(r.intervals.slice(before - 1));
}
const lateCheck = 10;
// A short exercise needs a rhythm sample on both sides of the AED pause.
// This is a game completion criterion, never a clinical stopping rule.
function practisedBothPhases(r: Run) {
  return timeOf(r, "place") !== undefined &&
    r.pressTimes.length - r.resumeCount >= 3 && r.resumeCount >= 3;
}
function passedArrest(r: Run) {
  if (!practisedBothPhases(r)) return false;
  if (r.mode === "practice") return true;
  // Separate the two active periods. Waiting for AED instructions or reading
  // the shock prompt never counts as a pause. A missed call is covered by Mira.
  return (
    r.calledByPlayer &&
    r.checkedAt - r.landedAt <= lateCheck &&
    r.pressTimes[0] - (timeOf(r, "gasp") ?? 0) <= 5 &&
    r.resumedAt < r.responderAt &&
    !r.interruptions.length &&
    timeOf(r, "pace") === undefined
  );
}
function press(r: Run) {
  const gap = r.elapsed - r.lastTap;
  if (gap < 0.18) return;
  if (r.lastTap >= r.entered && gap < 2.5) r.intervals.push(gap);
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
  if (r.checkedAt - r.landedAt > lateCheck) log(r, "delay", false);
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
  const age = r.elapsed - r.checkedAt;
  const smooth = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
  // A late arrival may need to cross to the free side. Round the head or
  // feet before moving across, keeping Mira and the AED on their own side.
  const cross = (r.startX - patient.x) * r.kneeSide < 0;
  const around = patient.z + (r.startZ < patient.z - 0.28 ? -0.75 : 1.53);
  const fromZ = cross ? r.startZ + (around - r.startZ) * smooth(age / 0.32) : r.startZ;
  const x = cross ? smooth((age - 0.32) / 0.38) : smooth((age * 2.25) / 1.04);
  const z = cross ? smooth((age - 0.7) / 0.7) : smooth((age / 1.04 - 0.2) / 0.8);
  r.motor.x = (1 - x) * r.startX + x * dst.x;
  r.motor.z = (1 - z) * fromZ + z * dst.z;
  r.motor.facing = (-r.kneeSide * Math.PI) / 2;
}
function arrest(r: Run, i: Input, dt: number) {
  const age = enteredFor(r);
  const pressUse = i.use && !r.wasUse;
  // One early tap isn't a stream. Always require a release and a new press
  // after the AED prompt. Only repeated out-of-turn input needs a quiet gap.
  if (r.elapsed - r.ignoredUseAt > 1.5) r.repeatedUse = false;
  if (pressUse && (r.stage === "press" || r.stage === "analyse" || r.repeatedUse)) {
    r.repeatedUse = r.elapsed - r.ignoredUseAt <= 1.5;
    r.ignoredUseAt = r.elapsed;
  }
  const deliberateUse = pressUse && !r.repeatedUse;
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
    // Mira's recorded encouragement presumes that the player is already pushing.
    if (r.pressTimes.length) mark(r, "pads");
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
    if (
      r.lastTap >= r.entered &&
      r.elapsed - r.lastTap > 1.5 &&
      r.interruptions.at(-1) !== r.lastTap
    ) {
      r.interruptions.push(r.lastTap);
      if (timeOf(r, "interrupt") === undefined) log(r, "interrupt", false);
      if (r.stage === "resume") coach(r, "push", 0.6);
    }
    if (i.press) press(r);
    if (r.stage === "resume") {
      // Allow time to follow the AED, then run the shortened approach on the
      // drill clock. Keep accepting compressions right up to the handover.
      // The longest AED restart cue is 4.207 s. Leave time to hear it and
      // react in every language, even when the first playback starts late.
      if (age >= 5.2) arrive(r);
      if (r.responderAt >= 0) handover(r);
    }
    return;
  }
  if (r.stage === "clear") {
    if (i.press) {
      caution(r, "touch", "clear", false);
      return;
    }
    if (deliberateUse || i.signal) {
      r.contact = false;
      r.clearAt = r.elapsed;
      log(r, "clear");
      enter(r, "analyse");
      mark(r, "analyse");
    }
    return;
  }
  if ((r.stage === "analyse" || r.stage === "shock") && i.press) {
    r.contact = true;
    r.clearAt = -1;
    caution(r, "touch", "clear");
    if (r.mode === "practice") enter(r, "clear");
    return;
  }
  if (r.stage === "analyse") {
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
    if (deliberateUse && !r.contact && r.clearAt >= 0) {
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
    if (enteredFor(r) > (r.story === "quake" ? 4.28 : 3.2) && r.elapsed >= r.reviewAfter)
      end(r, r.story !== "arrest" || passedArrest(r));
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
