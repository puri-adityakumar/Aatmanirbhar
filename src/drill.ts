// All lengths in metres. The tabletop is at y=0 and the carpet at y=-0.75.
export type Mode = "practice" | "simulation";
export type Action =
  | "drop"
  | "cover"
  | "hold"
  | "doorway"
  | "window"
  | "leave"
  | "stand"
  | "release";
export type Phase = "menu" | "play" | "review";
export type Controls = {
  side: number;
  forward: number;
  turn: number;
  sprint: boolean;
  grip: boolean;
};
export const neutral = (): Controls => ({
  side: 0,
  forward: 0,
  turn: 0,
  sprint: false,
  grip: false,
});
export const holdTime = 3.5;
export const room = {
  left: -3.25,
  right: 3.05,
  front: -2.55,
  back: 3.45,
  door: -1.9,
};
export const desk = { left: -0.67, right: 0.75, front: -0.339, back: 0.509 };
export const legs = [
  [-0.608, -0.295],
  [-0.608, 0.427],
  [0.686, -0.295],
  [0.686, 0.427],
];
export function initial(mode: Mode = "practice", phase: Phase = "menu") {
  return {
    phase,
    mode,
    x: 0.04,
    z: 2.14,
    yaw: 0,
    pitch: -0.25,
    crouched: false,
    grip: 0,
    elapsed: 0,
    history: [] as { action: Action; correct: boolean; time: number }[],
    hazard: "" as Action | "",
    warning: "" as Action | "",
    warningUntil: 0,
    sheltered: false,
    passed: false,
    entryX: 0,
    entryZ: 0,
  };
}
export type Run = ReturnType<typeof initial>;
const radius = 0.155;
function inside(x: number, z: number, pad: number) {
  return (
    x > desk.left - pad &&
    x < desk.right + pad &&
    z > desk.front - pad &&
    z < desk.back + pad
  );
}
export function nearDesk(p: Run) {
  return inside(p.x, p.z, 0.66);
}
export function covered(p: Run) {
  return p.crouched && inside(p.x, p.z, -0.115);
}
function blocked(x: number, z: number, crouched: boolean) {
  if (
    x < room.left + radius ||
    x > room.right - radius ||
    z < room.front + radius ||
    z > room.back - radius
  )
    return true;
  if (x > -0.15 && x < 1.72 && z < -1.91) return true; // file cabinet
  if (x < -2.57 && z > -0.9 && z < 1.38) return true; // low bookcase
  if (x > 1.97 && z < -1.62) return true; // tall plant
  if (!crouched) return inside(x, z, radius);
  return legs.some(
    ([a, b]) =>
      Math.abs(x - a) < radius + 0.039 && Math.abs(z - b) < radius + 0.039,
  );
}
function record(p: Run, action: Action, correct: boolean) {
  p.history.push({ action, correct, time: p.elapsed });
  p.warning = correct ? "" : action;
  p.warningUntil = p.elapsed + 3.1;
  if (!correct && p.mode === "simulation") p.phase = "review";
}
export function toggleCrouch(p: Run) {
  if (p.phase !== "play") return;
  if (p.crouched) {
    if (inside(p.x, p.z, radius)) {
      // A standing body would clip through the table. Leave the player in cover.
      record(p, "stand", false);
      p.grip = 0;
      return;
    }
    p.crouched = false;
    record(p, "stand", false);
  } else {
    p.crouched = true;
    record(p, "drop", true);
  }
}
export function move(p: Run, c: Controls, seconds: number) {
  if (p.phase !== "play") return;
  p.elapsed += seconds;
  if (p.elapsed > p.warningUntil) p.warning = "";
  p.yaw += c.turn * seconds * 2;
  const holding = c.grip && covered(p);
  if (holding) {
    p.grip = Math.min(holdTime, p.grip + seconds);
    if (p.grip >= holdTime) {
      record(p, "hold", true);
      p.passed = true;
      p.phase = "review";
    }
    return;
  }
  if (p.grip > 0) {
    p.grip = 0;
    record(p, "release", false);
    if (p.mode === "simulation") return;
  }
  // Resolve axes separately in small steps so sprinting cannot tunnel through legs.
  const steps = Math.max(1, Math.ceil(seconds / 0.018));
  const distance =
    (seconds * (p.crouched ? 0.96 : c.sprint ? 3.35 : 1.85)) /
    steps /
    Math.max(1, Math.hypot(c.side, c.forward));
  const dx =
    (Math.cos(p.yaw) * c.side + Math.sin(p.yaw) * c.forward) * distance;
  const dz =
    (Math.sin(p.yaw) * c.side - Math.cos(p.yaw) * c.forward) * distance;
  // Once tucked under the desk, stop the initial approach. A new direction
  // or releasing and moving again lets the player deliberately leave cover.
  if (p.sheltered && p.entryX * dx + p.entryZ * dz > 0) return;
  p.entryX = p.entryZ = 0;
  for (let i = 0; i < steps; i++) {
    if (!blocked(p.x + dx, p.z, p.crouched)) p.x += dx;
    if (!blocked(p.x, p.z + dz, p.crouched)) p.z += dz;
    const hazard =
      p.z < room.front + 0.58 && Math.abs(p.x - room.door) < 0.56
        ? "doorway"
        : p.x > room.right - 0.54
          ? "window"
          : "";
    if (hazard !== p.hazard) {
      p.hazard = hazard;
      if (hazard) record(p, hazard, false);
    }
    if (p.phase !== "play") return;
    const shelter = covered(p);
    if (shelter !== p.sheltered) {
      p.sheltered = shelter;
      record(p, shelter ? "cover" : "leave", shelter);
      if (shelter) {
        p.entryX = dx;
        p.entryZ = dz;
        return;
      }
    }
  }
}
