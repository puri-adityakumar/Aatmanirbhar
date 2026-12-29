import type { FieldFrame } from "../../field/types.ts";
import type { Input, Mode } from "../../game/engine.ts";
import type { Language } from "../../languages.ts";
import type { Cue } from "../../sound/mixer.ts";
import { text } from "./words.ts";
import {
  type Bounds,
  aperture,
  openFlatDoor,
  doorCloseTime,
  walls,
  flatGate,
  stairGate,
  returnGate,
  radius,
  hall,
  start,
  stairDoor,
  firstStep,
  outside,
  meeting,
} from "./plan.ts";

type Hazard = "smoke" | "hot" | "lift" | "return";
type Event = Hazard | "low" | "checked" | "closed" | "stairs" | "out" | "reported" | "met";
type Note = Hazard | "checked" | "closed" | "reported";
const doorSwing = 0.6;

export function startDrill(mode: Mode) {
  return {
    mode,
    ...start,
    yaw: 0,
    pitch: -0.09,
    facing: Math.PI,
    speed: 0,
    phase: 0,
    low: false,
    elapsed: 0,
    exposure: 0,
    used: false,
    flatOpened: -1,
    hallEntered: -1,
    flatClosing: -1,
    stairsOpened: -1,
    stairsEntered: -1,
    stairClosing: -1,
    outdoors: false,
    reported: false,
    reportedAt: -1,
    met: false,
    done: false,
    failed: null as Hazard | null,
    note: null as Note | null,
    noteUntil: 0,
    events: [] as { at: number; key: Event }[],
  };
}
export type Drill = ReturnType<typeof startDrill>;

function inSmoke(s: Drill) {
  return s.hallEntered < 0 && s.z < 4;
}
function atMeeting(s: Drill) {
  return s.outdoors && Math.hypot(s.x - meeting, s.z - hall) < 2.05;
}

function target(s: Drill) {
  if (s.hallEntered < 0 && s.flatOpened < 0 && s.z < 1.55) {
    if (s.x < -1.45) return "kitchen";
    if (Math.abs(s.x) < 1.05) return "front";
  }
  if (s.hallEntered >= 0 && s.stairsOpened < 0) {
    if (s.z < -3.15 && Math.abs(s.x) < 1.25) return "button";
    if (s.x > stairDoor - 1.45 && Math.abs(s.z - hall) < 1.36) return "push";
  }
}

export function gates(s: Drill) {
  const closed = (began: number, passed: number) =>
    began < 0 || s.elapsed - began < doorSwing || passed >= 0;
  return [
    ...(closed(s.flatOpened, s.hallEntered) ? [flatGate] : []),
    ...(closed(s.stairsOpened, s.stairsEntered) ? [stairGate] : []),
    ...(s.outdoors ? [returnGate] : []),
  ];
}

function record(s: Drill, key: Event) {
  if (!s.events.some((e) => e.key === key)) s.events.push({ key, at: s.elapsed });
}
function message(s: Drill, key: Note) {
  s.note = key;
  s.noteUntil = s.elapsed + 2.8;
}
function hazard(s: Drill, key: Hazard, cue: (id: Cue) => void) {
  if (s.note !== key || s.elapsed >= s.noteUntil) cue("warning");
  message(s, key);
  record(s, key);
  if (s.mode === "simulation") {
    s.failed = key;
    s.done = true;
  }
}
function getLow(s: Drill, cue: (id: Cue) => void) {
  cue("drop");
  s.low = true;
  record(s, "low");
}

// Sweep one axis at a time, preserving the other component when sliding.
// The host caps each step to 1/60 s, less than any wall thickness at this pace.
function slide(s: Drill, box: Bounds, axis: "x" | "z", amount: number) {
  const [left, right, front, back] = box;
  if (s.x <= left - radius || s.x >= right + radius || s.z <= front - radius || s.z >= back + radius)
    return;
  if (axis === "x") s.x = amount > 0 ? left - radius : right + radius;
  else s.z = amount > 0 ? front - radius : back + radius;
}

function move(s: Drill, input: Input, dt: number, cue: (id: Cue) => void) {
  s.yaw += input.turn * 2.25 * dt + input.dx * 0.0032;
  s.pitch = Math.max(-1.04, Math.min(1, s.pitch - input.dy * 0.0032));
  const { side, forward } = input;
  const sin = Math.sin(s.yaw),
    cos = Math.cos(s.yaw);
  // No sprint during evacuation. Keep the same stride proportions as the shared cast.
  const pace = s.low ? 1.05 : s.x > firstStep && !s.outdoors ? 1.48 : 1.85;
  const distance = (dt * pace) / Math.max(1, Math.hypot(side, forward));
  let dx = (forward * sin + side * cos) * distance;
  let dz = (side * sin - forward * cos) * distance;
  // Ease the last half-step around jambs when walking through an open
  // doorway. This also lets touch players follow the wall to the stairs.
  const centre = (delta: number, amount: number) =>
    Math.sign(delta) * Math.min(Math.abs(delta), amount);
  if (s.flatOpened >= 0 && s.hallEntered < 0 && dz < 0 && s.z < 1.6 && Math.abs(s.x) < 1.06) {
    dx += centre(-s.x, -dz * 0.66);
  }
  if (s.hallEntered >= 0 && s.stairsEntered < 0 && dx > 0 && s.x > 4.5) {
    dz += centre(hall - s.z, dx * 0.68);
  }
  const oldX = s.x,
    oldZ = s.z;
  const doors = gates(s);
  function sweep(axis: "x" | "z", delta: number) {
    if (!delta) return;
    s[axis] += delta;
    for (const b of walls) slide(s, b, axis, delta);
    for (const b of doors) slide(s, b, axis, delta);
    if (s.flatOpened >= 0 && s.flatClosing < 0) {
      slide(s, openFlatDoor, axis, delta);
    } else if (
      s.flatClosing >= 0 &&
      s.elapsed - s.flatClosing < doorCloseTime &&
      Math.hypot(s.x + aperture, s.z) < 2 * aperture + radius + 0.05
    ) {
      // The door has just started swinging closed. Keep the resident
      // outside the arc if they immediately reverse direction.
      s[axis] = axis === "x" ? oldX : oldZ;
    }
  }
  sweep("x", dx);
  sweep("z", dz);
  const travel = Math.hypot(s.x - oldX, s.z - oldZ);
  s.speed = dt > 0 ? travel / dt : 0;
  if (s.speed > 0.02) {
    const angle = Math.atan2(s.x - oldX, s.z - oldZ) - s.facing;
    s.facing += Math.atan2(Math.sin(angle), Math.cos(angle)) * -Math.expm1(-16 * dt);
    const next = s.phase + travel / (s.low ? 0.85 : 1.55);
    if (Math.floor(next * 2) !== Math.floor(s.phase * 2)) cue(s.low ? "crawl" : "step");
    s.phase = next % 1;
  }
  if (s.outdoors && dx < 0 && s.x <= outside + radius && Math.abs(s.z - hall) < 1.3) {
    hazard(s, "return", cue);
  }
}

function confirm(s: Drill, speaking: boolean, cue: (id: Cue) => void) {
  s.met = true;
  s.speed = 0;
  record(s, "met");
  const age = s.elapsed - s.reportedAt;
  if (age < 2.8 || (speaking && age < 5.5)) return;
  s.done = true;
  cue("complete");
}

export function advance(s: Drill, input: Input, dt: number, cue: (id: Cue) => void, speaking = false) {
  if (s.done || dt <= 0) return;
  s.elapsed += dt;
  if (s.met) return confirm(s, speaking, cue);
  if (input.crouch && !s.low && s.hallEntered < 0) getLow(s, cue);
  if (input.use && !s.used) {
    const action = target(s);
    if (action === "kitchen") hazard(s, "hot", cue);
    if (action === "button") hazard(s, "lift", cue);
    if (action === "front" && s.low) {
      s.flatOpened = s.elapsed;
      message(s, "checked");
      record(s, "checked");
      cue("grab");
    }
    if (action === "push") {
      s.stairsOpened = s.elapsed;
      cue("grab");
    }
  }
  s.used = input.use;
  if (s.done) return;
  move(s, input, dt, cue);
  if (s.done) return;

  // A game consequence for moving upright into the smoke layer. This is
  // deliberately not a countdown or an estimate of real smoke tolerance.
  if (inSmoke(s) && !s.low) {
    s.exposure += dt;
    if (s.exposure >= 1.65) {
      hazard(s, "smoke", cue);
      if (!s.done) getLow(s, cue);
      return;
    }
  }
  // Turning as soon as the player clears the jamb also counts as leaving.
  const pastDoor = s.z < -0.78 || (s.z <= flatGate[2] - radius && Math.abs(s.x) > 1.12);
  if (s.hallEntered < 0 && pastDoor) {
    s.hallEntered = s.elapsed;
    s.low = false;
  }
  // The apartment leaf sweeps 1.6 m into the hall. Wait until the
  // player is outside its arc, including an early turn along the wall.
  if (
    s.hallEntered >= 0 &&
    s.flatClosing < 0 &&
    Math.hypot(s.x + aperture, s.z) > 2 * aperture + radius + 0.06
  ) {
    s.flatClosing = s.elapsed;
    message(s, "closed");
    record(s, "closed");
    cue("tap");
  }
  if (s.stairsEntered < 0 && s.x > stairDoor + 0.72) {
    s.stairsEntered = s.elapsed;
    record(s, "stairs");
    cue("tap");
  }
  if (s.stairsEntered >= 0 && s.stairClosing < 0 && s.x > stairDoor + 1.62) s.stairClosing = s.elapsed;
  if (!s.outdoors && s.x > outside + radius) {
    s.outdoors = true;
    record(s, "out");
  }
  if (s.outdoors && input.call && !s.reported) {
    s.reported = true;
    s.reportedAt = s.elapsed;
    message(s, "reported");
    record(s, "reported");
    cue("phone");
  }
  if (atMeeting(s) && s.reported) confirm(s, speaking, cue);
}

function nextPoint(s: Drill): [number, number] {
  if (s.hallEntered < 0) return [0, s.flatOpened < 0 ? 0 : -0.9];
  if (s.stairsEntered < 0) return [stairDoor + 1, hall];
  return [meeting, hall];
}

function direction(s: Drill) {
  const [x, z] = nextPoint(s);
  const delta = Math.atan2(x - s.x, s.z - z) - s.yaw;
  if (Math.cos(delta) < -0.86) return "down";
  if (Math.abs(Math.sin(delta)) < 0.38) return "up";
  return Math.sin(delta) < 0 ? "left" : "right";
}

function stageOf(s: Drill) {
  if (s.done) return "done";
  if (s.outdoors) return "courtyard";
  if (s.stairsEntered >= 0) return "stairs";
  if (s.hallEntered >= 0) return "hall";
  if (s.flatOpened >= 0) return "door";
  return s.low ? "crawl" : "alarm";
}

export function read(s: Drill, language: Language): FieldFrame {
  const t = text[language],
    action = target(s);
  const actions: FieldFrame["actions"] = {};
  if (!s.low && s.hallEntered < 0) actions.crouch = t.crouch;
  if (action && (action !== "front" || s.low)) actions.use = t[action];
  if (s.outdoors && !s.reported) actions.call = t.call;
  const stage = stageOf(s);
  const note = s.elapsed < s.noteUntil ? s.note : null;
  const hazardNearby = action === "kitchen" || action === "button";
  const danger =
    (inSmoke(s) && !s.low) ||
    hazardNearby ||
    (!!note && ["hot", "lift", "return", "smoke"].includes(note));
  const frame: FieldFrame = { stage, danger, actions, outside: s.outdoors };
  if (s.met && !s.done) frame.message = t.reported;
  else if (action === "kitchen") frame.message = t.hot;
  else if (action === "button") frame.message = t.lift;
  else if (note) frame.message = t[note];
  else if (stage === "alarm") frame.message = t.alarm;
  else if (stage === "courtyard" && !s.reported) frame.message = t.address;

  // The opening voice is a practice hint. Do not give away the first
  // decision in Simulation or speak over an immediate hazard.
  // The call owns the line. Arriving partway through the reply should
  // keep the confirmation visible without starting the recording again.
  if (note === "reported") frame.speech = "connected";
  else if (frame.danger && frame.message) frame.speech = "message";
  else if (s.mode === "practice" && stage === "alarm") frame.speech = "drop";

  if (s.mode === "practice" && !s.done && !s.met) {
    if (stage === "alarm") frame.objective = t.under;
    if (stage === "crawl") frame.objective = action === "front" ? t.check : t.toward;
    if (stage === "door") frame.objective = t.through;
    if (stage === "hall") frame.objective = t.follow;
    if (stage === "stairs") frame.objective = t.descend;
    if (stage === "courtyard") frame.objective = s.reported ? t.gather : t.address;
    if (!atMeeting(s)) frame.direction = direction(s);
  }
  if (s.done) {
    frame.actions = {};
    frame.result = {
      passed: !s.failed,
      feedback: s.failed ? t[s.failed] : t.safe,
      events: s.events.map(({ at, key }) => ({ at, label: t[key] })),
    };
  }
  return frame;
}
