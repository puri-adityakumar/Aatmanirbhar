import {
  compressionDepth,
  compressing,
  deviceOnFloor,
  enteredFor,
  focus,
  padsAttached,
  patient,
  tremorStart,
  tremorStop,
  walkIn,
  beat,
  type Run,
} from "./engine.ts";
import type { Obstacle } from "../motion/index.ts";

const pi = Math.PI;
const clamp = (n: number) => Math.max(0, Math.min(1, n));
const ease = (t: number) => clamp(t) ** 2 * (3 - 2 * clamp(t));
const turn = (a: number, b: number, t: number) =>
  a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * clamp(t);
type Point = [number, number];
function actor(x: number, z: number, yaw: number, pose = "idle") {
  return {
    x,
    z,
    yaw,
    pose,
    speed: 0,
    phase: 0,
    lookYaw: 0,
    lookPitch: 0,
    amount: 0,
    concern: 0,
    chair: false,
    shuffle: 0,
    pivot: 0,
    pads: false,
    padStep: 0,
    compression: 0,
    postX: 0,
    postZ: 0,
    postYaw: 0,
    handSide: 0,
  };
}
export type Performer = ReturnType<typeof actor>;
// The guided approach and handover move the root sideways. Transfer weight
// knee by knee over that same distance, easing the hips into and out of motion.
function shuffle(a: Performer, distance: number, total: number) {
  if (!total) return;
  const progress = clamp(distance / total);
  a.phase = (Math.abs(distance) / 0.36) % 1;
  a.shuffle = Math.sign(total) * ease(progress * 5) * ease((1 - progress) * 5);
}
function look(a: Performer, x: number, z: number) {
  const delta = Math.atan2(x - a.x, z - a.z) - a.yaw;
  a.lookYaw = Math.max(-0.95, Math.min(0.95, Math.atan2(Math.sin(delta), Math.cos(delta))));
  return a;
}
// The held object is fixed in the room. The rig works in millimetres with +Z forward.
function hold(a: Performer, x: number, z: number, side: number, facing = a.yaw) {
  const dx = x - a.x,
    dz = z - a.z;
  a.handSide = side;
  a.postYaw = Math.round(facing / (pi / 2)) * (pi / 2) - a.yaw;
  a.postX = (dx * Math.cos(a.yaw) - dz * Math.sin(a.yaw)) * 1000;
  a.postZ = (dx * Math.sin(a.yaw) + dz * Math.cos(a.yaw)) * 1000;
  return a;
}
// The path is defined by waypoints around the desk and the body. Smooth corner
// tangents keep heads and limbs from snapping around as actors pass each point.
function follow(
  points: Point[],
  t: number,
  speed: number,
  pose: string,
  endAngle: number,
  endPose: string,
  startAngle?: number,
) {
  let left = t * speed;
  let prev = Number.NaN;
  // Give the half-turn under the desk room to finish after arrival.
  const finishRate = endPose === "shelter" ? 1 : 2;
  for (let n = 1; n < points.length; n++) {
    const [x, z] = points[n - 1],
      [tx, tz] = points[n];
    const dx = tx - x,
      dz = tz - z;
    const len = Math.hypot(dx, dz);
    const yaw = Math.atan2(dx, dz);
    if (left <= len) {
      const u = clamp(left / len);
      const next =
        n + 1 < points.length ? Math.atan2(points[n + 1][0] - tx, points[n + 1][1] - tz) : endAngle;
      const entry = Number.isFinite(prev)
        ? turn(yaw, prev, 1 - ease(0.5 + left * 2))
        : turn(startAngle ?? yaw, yaw, ease(t / 0.32));
      const exitRate = n === points.length - 1 ? finishRate : 2;
      const p = actor(
        x + dx * u,
        z + dz * u,
        turn(entry, next, ease(0.5 - (len - left) * exitRate)),
        pose,
      );
      // Let the head lead into the turn.
      p.lookYaw = turn(p.yaw, turn(yaw, next, ease(1 - (len - left) * 2)), 0.5) - p.yaw;
      p.speed = speed;
      const stride = pose === "crawl" ? 0.85 : 1.55 + 0.35 * Math.max(0, speed - 1.85);
      p.phase = ((t * speed) / stride) % 1;
      return p;
    }
    left -= len;
    prev = yaw;
  }
  const [x, z] = points[points.length - 1];
  return actor(x, z, turn(prev, endAngle, ease(0.5 + left * finishRate)), endPose);
}
function quakePartner(r: Run, mira: boolean) {
  const s = mira ? 1 : -1,
    x = mira ? 1.16 : -1.14,
    z = mira ? -0.19 : 0.22;
  const t = r.elapsed - tremorStart - (mira ? 0 : 0.17);
  const dir = -s * 0.55;
  if (r.rehearsing || t < 0) return look(actor(x, z, dir), r.motor.x, r.motor.z);
  if (t < 0.72) {
    const a = actor(x, z, dir * (1 - ease(t / 0.72)), "brace");
    a.amount = t / 0.72;
    a.lookYaw = -s * 0.36 * Math.sin(pi * a.amount);
    return a;
  }
  if (t < 1.12) return actor(x, z, 0, "crouch");
  const route: Point[] = [
    [x, z],
    [x, 1.76],
    [0.46 * s, 2.18],
    [0.42 * s, 2.95],
  ];
  if (r.elapsed < tremorStop + 0.7) {
    const a = follow(route, t - 1.12, 1.11, "crawl", pi, "shelter");
    // The second workstation faces into the room. Each person takes their outer post.
    if (a.pose === "shelter") return hold(a, 0.05 + s * 0.889, 2.96 - 0.314, -s, pi);
    return a;
  }
  const gone = r.elapsed - tremorStop - 0.7;
  if (gone < 1.15)
    return follow(
      [
        [0.42 * s, 2.95],
        [0.6 * s, 2.07],
      ],
      gone,
      1.08,
      "crawl",
      pi + s * 0.22,
      "crouch",
      pi,
    );
  return look(actor(0.6 * s, 2.07, pi + s * 0.22, "crouch"), r.motor.x, r.motor.z);
}

function responderPush(r: Run) {
  if (r.stage !== "handover") return 0;
  const t = enteredFor(r) - 0.63;
  if (t < 0) return 0;
  return Math.sin((Math.PI * (t % beat)) / beat) ** 1.35;
}
export function arunAt(r: Run): Performer {
  if (r.story === "quake") return quakePartner(r, false);
  if (r.story === "pain") {
    const sitting = r.restAt >= 0 ? clamp((r.elapsed - r.restAt) * 2.45) : 0;
    const p = actor(
      patient.x,
      patient.z + 0.32 * (1 - sitting),
      0.1,
      sitting > 0 ? "rest" : "chest",
    );
    p.amount = sitting;
    p.chair = true;
    p.lookPitch = -0.12 - 0.13 * sitting;
    return look(p, r.motor.x, r.motor.z);
  }
  const pose = r.stage === "witness" ? (r.elapsed < 0.37 ? "chest" : "collapse") : "supine";
  const p = actor(patient.x, patient.z, 0, pose);
  p.amount = clamp((r.elapsed - 0.37) / 1.28);
  p.pads = padsAttached(r);
  if (r.padsAt >= 0) p.padStep = r.elapsed - r.padsAt;
  p.compression = r.stage === "handover" ? responderPush(r) : compressionDepth(r);
  return p;
}
export function miraAt(r: Run): Performer {
  if (r.story === "quake") return quakePartner(r, true);
  const start: Point = [-0.48, -1.14];
  const s = r.signalAt < 0 ? -1 : r.elapsed - r.signalAt;
  const calling = r.miraCalled && s >= 0 && s < 2.45;
  const wait = actor(...start, -0.48, calling ? "phone" : "idle");
  if (s < 0 || calling) {
    const witnessed = r.story === "arrest" ? ease((r.elapsed - 0.34) / 0.45) : 0;
    const attend = (0.45 + 0.55 * witnessed) * (1 - ease((s + 0.02) / 0.48));
    wait.concern = 0.36 + 0.64 * witnessed;
    wait.lookPitch = witnessed * ease((r.elapsed - 0.56) / 1.12) * 0.68 * attend;
    return look(
      wait,
      r.motor.x + (patient.x - r.motor.x) * attend,
      r.motor.z + (patient.z - r.motor.z) * attend,
    );
  }
  const age = s - (r.miraCalled ? 2.45 : 0);
  if (r.story === "pain")
    return follow(
      [start, [-1.3, -1.49], [-1.43, -1.96]],
      age,
      1.16,
      "walk",
      -0.87,
      "point",
      wait.yaw,
    );
  const ae: Point = [-1.12, -1.89];
  if (s < 4.4) {
    const a = follow([start, ae], age, 1.27, "walk", pi, "point", wait.yaw);
    // Reach for the case before it leaves the cabinet.
    a.amount = ease((s - 4.04) / 0.36);
    return a;
  }
  if (s < 6.5) {
    const pivot = ease((s - 5.6) / 0.9);
    const a = actor(...ae, turn(pi, 0, pivot), "carry");
    a.pivot = pivot;
    a.lookYaw = -0.55 * Math.sin(pi * pivot);
    return a;
  }
  // Come alongside from above the head, keeping the rescuer's side clear.
  const dest: Point = [patient.x - 0.485 * r.kneeSide, patient.z - 0.282];
  const helper = follow(
    [ae, [dest[0], -1.1], dest],
    s - 6.5,
    1.04,
    "walk",
    r.kneeSide * 1.028,
    "kneel",
    0,
  );
  if (!deviceOnFloor(r)) {
    helper.pose = helper.pose === "walk" ? "carryWalk" : "carry";
    // Match the placement arc in props/staging.js, including the final floor position.
    helper.amount = ease((s - 11.74) / 0.76);
    hold(helper, patient.x - r.kneeSide * 0.527, patient.z + 0.205, r.kneeSide);
  } else if (r.padsAt >= 0 && !padsAttached(r)) {
    helper.pose = "apply";
    helper.padStep = r.elapsed - r.padsAt;
    helper.handSide = r.kneeSide;
  } else if (padsAttached(r))
    helper.pose = compressing(r) || r.stage === "handover" ? "standby" : "clear";
  return helper;
}

export function obstaclesForActors(r: Run): Obstacle[] {
  const visible = [miraAt(r)];
  if (r.story === "quake") visible.push(arunAt(r));
  return visible
    .filter((a) => a.pose !== "crawl" && a.pose !== "shelter")
    .map((a) => ({ x: a.x, z: a.z, radius: 0.215 }));
}
export function playerAt(r: Run) {
  const m = r.motor,
    down = m.crouched;
  let pose =
    m.speed > 0.04
      ? down
        ? "crawl"
        : m.speed > 2.04
          ? "run"
          : "walk"
      : down
        ? r.story === "quake"
          ? "shelter"
          : "kneel"
        : "idle";
  if (r.callAt >= 0 && !r.miraCalled && r.elapsed - r.callAt < 1.85 && !focus(r)) pose = "phone";
  if (r.signalAt >= 0 && r.elapsed - r.signalAt < 0.95 && !focus(r)) pose = "point";
  if (focus(r))
    pose =
      compressing(r) || r.contact
        ? "compress"
        : r.stage === "check"
          ? "check"
          : r.stage === "analyse" || r.stage === "shock"
            ? "clear"
            : "kneel";
  const p = actor(m.x, m.z, m.facing, pose);
  p.speed = m.speed;
  p.phase = m.phase;
  p.lookPitch = focus(r) ? 0 : -m.pitch;
  p.amount = compressionDepth(r);
  if (pose === "check") {
    p.handSide = -r.kneeSide;
    shuffle(p, r.kneeSide * (m.z - r.startZ), r.kneeSide * (patient.z - r.startZ));
  }
  if (r.grip && r.gripLeg) {
    // Camera right is -X on a character facing back into the room.
    const leg = r.gripLeg;
    hold(p, leg.x, leg.z, -leg.side, pi - leg.yaw + 0.36 * leg.side);
  }
  if (r.responderAt >= 0 && r.story === "arrest" && r.stage === "handover") {
    const frac = clamp(enteredFor(r) / 0.56);
    p.x += r.kneeSide * 0.1 * frac;
    p.z += 0.717 * frac;
    p.yaw -= 0.93 * r.kneeSide * frac;
    p.pose = "standby";
    shuffle(p, r.kneeSide * 0.717 * frac, r.kneeSide * 0.717);
  }
  if (!focus(r)) look(p, m.x + Math.sin(m.yaw), m.z - Math.cos(m.yaw));
  return p;
}
export function medicAt(r: Run) {
  if (r.story === "quake" || r.responderAt < 0) return null;
  const x = r.story === "pain" ? -2.21 : patient.x + 0.46 * r.kneeSide;
  const path: Point[] = [
    [-1.9, -3.12],
    [-1.91, -2.09],
    [x, -1.4],
    [x, r.story === "pain" ? -0.05 : -0.81],
  ];
  if (r.elapsed - r.responderAt < 0.55) return actor(...path[0], 0);
  const length = path
    .slice(1)
    .reduce((l, [x, z], i) => l + Math.hypot(x - path[i][0], z - path[i][1]), 0);
  const a = follow(
    path,
    Math.max(0, r.elapsed - r.responderAt - 0.55),
    length / (walkIn - 0.83),
    "walk",
    r.story === "pain" ? 1.44 : -0.64 * r.kneeSide,
    "kneel",
  );
  if (a.pose === "kneel" && r.story === "pain") {
    a.lookPitch = -0.41;
    a.pose = "crouch";
  }
  if (r.stage === "handover" && r.story === "arrest") {
    const u = clamp(enteredFor(r) / 0.61);
    a.pose = enteredFor(r) > 0.31 ? "compress" : "check";
    a.x -= 0.11 * r.kneeSide * u;
    a.z += 0.67 * u;
    a.yaw = turn(a.yaw, (-r.kneeSide * pi) / 2, u);
    a.amount = responderPush(r);
    shuffle(a, r.kneeSide * 0.67 * u, r.kneeSide * 0.67);
  }
  return a;
}
