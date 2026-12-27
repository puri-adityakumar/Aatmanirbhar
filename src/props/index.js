import * as T from "three";
import { hand } from "./hand.js";
import { phone } from "./devices.js";
export { createAED } from "./devices.js";

const v = (x, y, z) => new T.Vector3(x, y, z);
const { clamp, degToRad } = T.MathUtils;
function basis(y, z) {
  y.normalize();
  const x = v().crossVectors(y, z).normalize();
  return new T.Quaternion().setFromRotationMatrix(
    new T.Matrix4().makeBasis(x, y, x.clone().cross(y)),
  );
}

function target(side, pose, aspect, phase, power, t, still) {
  const r = side === 1,
    s = side;
  const width = clamp(aspect * 0.75, 0.64, 1);
  const swing = still ? 0 : Math.sin(Math.PI * 2 * phase) * s;
  const breath = still ? 0 : Math.sin(t * 2.9);
  const p = v(s * 0.21 * width, -0.46, -0.21),
    y = v(-s * 0.4, 0.25, -1),
    z = v(s, 0.6, 0.1);
  const elbow = v(s * 0.36, -0.45, 0.04);
  let curl = 0.35,
    spread = 0.4;
  if (pose === "walk" || pose === "run") {
    const fast = pose === "run";
    const reach = (fast ? 0.105 : 0.05) * swing;
    p.set(s * (fast ? 0.19 : 0.23) * width, -(fast ? 0.175 : 0.258) + reach * 0.64, -0.28 - reach);
    y.set(-s * 0.46, fast ? 0.75 : 0.26, -0.87);
    z.set(0.48 * s, 0.94, 0.48);
    curl = fast ? 0.77 : 0.43;
  } else if (pose === "crawl" || pose === "grip") {
    const grip = pose === "grip";
    const lift = still || grip ? 0 : Math.max(0, s * Math.cos(phase * 2 * Math.PI));
    p.set(
      s * (grip ? 0.212 : 0.183) * width,
      -(grip ? 0.153 : 0.224) + lift * 0.041 + (grip ? s * 0.012 : 0),
      -0.357 - (grip ? s * 0.009 : 0.074 * swing),
    );
    y.set(-s * 0.54, grip ? 0.37 : 0.08, -1);
    z.set(grip ? 0.52 * s : 0.1 * s, grip ? 0.91 : 1, grip ? 0.53 : 0.28);
    elbow.set(s * 0.33, -0.324, 0.01);
    curl = grip ? 0.45 + 0.5 * power : 0.03 + 0.28 * lift;
    spread = grip ? 0.1 : 1;
  } else if (pose === "compress") {
    p.set(s * 0.064, r ? -0.048 : -0.072, -0.49 - 0.056 * power + (r ? 0.039 : 0));
    y.set(-s, r ? 0.38 : 0.52, 0.017);
    z.set(0, 0.17, 1);
    elbow.set(s * 0.34, -0.315, -0.08);
    curl = r ? 0.12 : 0.024;
    spread = 0.57;
  } else if ((pose === "reach" || pose === "check") && r) {
    const tap = pose === "check" && !still ? Math.pow(Math.max(0, Math.sin(t * 6.8)), 2) : 0;
    p.set(0.09 * width, -0.097, -0.405 - 0.031 * tap);
    y.set(-0.62, 0.67, -0.56);
    z.set(0.42, 0.74, 1);
    elbow.set(0.31, -0.32, -0.032);
    curl = 0.055 + tap * 0.07;
    spread = 1;
  } else if (pose === "carry") {
    p.set(s * 0.173 * width, -0.136, -0.345);
    y.set(-s * 0.66, -0.05, -1);
    z.set(0.45 * s, 0.88, 0.71);
    curl = 0.81;
    spread = 0.18;
  } else if (pose === "phone" && r) {
    const rot = new T.Quaternion().setFromEuler(new T.Euler(-0.24, -0.17, 0.07 + 0.014 * breath));
    y.set(-1, 0, 0).applyQuaternion(rot);
    z.set(0, 0, -1).applyQuaternion(rot);
    p.set(0.065, -0.036, 0.021)
      .applyQuaternion(rot)
      .add(v(-0.009, -0.011 + 0.002 * breath, -0.298));
    elbow.set(0.222, -0.29, -0.11);
    spread = 0.12;
  }
  return { p, rotation: basis(y, z), elbow, curl, spread };
}

function poseFingers(rig, curl, spread, telephone, t, still, a) {
  for (const [i, [base, mid, tip]] of rig.fingers.entries()) {
    const c = curl * (0.91 + 0.052 * i);
    const bend = telephone ? [0.143, 0.12, 0.16, 0.23][i] : 0.028 + c * 1.14;
    const out = spread * [0.177, 0.033, -0.093, -0.237][i];
    base.rotation.x += (-bend - base.rotation.x) * a;
    base.rotation.z += (out - base.rotation.z) * a;
    mid.rotation.x += (-(telephone ? 1.9 : c * 1.59) - mid.rotation.x) * a;
    tip.rotation.x += (-(telephone ? 1.14 : c * 1.14) - tip.rotation.x) * a;
  }
  const [base, mid, tip] = rig.thumb;
  if (telephone) {
    const touch = still ? 0 : Math.sin(t * 3.9);
    const nail = v(-0.37, 0, -1);
    const one = basis(v(-12, 0, -30), v(-1, 0, 0));
    const two = basis(v(4, 24, -6), nail);
    const three = basis(v(14 + touch * 3, 26, 3 + touch * 2), nail);
    base.quaternion.slerp(one, a);
    mid.quaternion.slerp(one.clone().invert().multiply(two), a);
    tip.quaternion.slerp(two.invert().multiply(three), a);
    return;
  }
  base.rotation.order = "ZXY";
  mid.rotation.y *= 1 - a;
  tip.rotation.y *= 1 - a;
  tip.rotation.z *= 1 - a;
  const rot = [-0.28 - curl * 0.66, -0.89 - 0.19 * curl, 0.66 + 0.17 * spread];
  for (const [i, k] of ["x", "y", "z"].entries())
    base.rotation[k] += (rot[i] - base.rotation[k]) * a;
  mid.rotation.z += (-0.27 - curl * 0.56 - mid.rotation.z) * a;
  mid.rotation.x += (-0.07 - curl * 0.25 - mid.rotation.x) * a;
  tip.rotation.x += (-0.16 - curl * 0.64 - tip.rotation.x) * a;
}

/**
 * Attach root to the perspective camera and call update once per frame.
 * For a depth-independent view, use a second camera at the origin with the
 * same projection in a transparent scene. Light that scene, render the world,
 * disable autoClear, clearDepth(), render the hands, then restore autoClear.
 * The AED belongs to the world and is never attached to this rig.
 */
export function createHands() {
  const root = new T.Group();
  root.name = "First person";
  const rigs = [hand(-1), hand(1)];
  const elbows = [v(), v()];
  const device = phone();
  root.add(...rigs.map((r) => r.mesh), device);
  const screenRotation = basis(v(-1, 0, 0), v(0, 0, -1));
  let first = true,
    shown = false;
  function update({
    pose = "idle",
    time = 0,
    dt = 0.016,
    phase = 0,
    amount = 0,
    aspect = 1.6,
    fov = 65,
    reduced = false,
  } = {}) {
    const a = first || reduced ? 1 : 1 - Math.exp(-Math.min(dt, 0.1) * 20);

    // Swap the device only after the wrist has dropped below frame.
    const swap = !first && !reduced && shown !== (pose === "phone");
    const f = Math.tan(degToRad(65 / 2)) / Math.tan(degToRad(fov / 2));
    root.scale.set(1, 1, f);
    let visible = false;
    for (const [i, rig] of rigs.entries()) {
      const side = i * 2 - 1;
      const { mesh, arm } = rig;
      const stow = swap && i === 1;
      const tel = (stow ? shown : pose === "phone") && i === 1;
      const targetPose = stow ? (shown ? "phone" : "idle") : pose;
      const { p, rotation, elbow, curl, spread } = target(
        side,
        targetPose,
        aspect,
        phase,
        clamp(amount, 0, 1),
        time,
        reduced,
      );
      if (stow) p.y = -0.48;
      const articulate = mesh.position.y < -0.406 ? 1 : a;
      mesh.position.lerp(p, a);
      mesh.quaternion.slerp(rotation, articulate);
      // Project the elbow into the mirrored hand frame so the forearm can
      // aim independently while the wrist stays attached to the palm.
      elbows[i].lerp(elbow, articulate);
      const axis = mesh.position
        .clone()
        .sub(elbows[i])
        .applyQuaternion(mesh.quaternion.clone().invert())
        .normalize();
      axis.x *= side;
      arm.quaternion.setFromUnitVectors(v(0, 1, 0), axis);
      poseFingers(rig, curl, spread, tel, time, reduced, articulate);
      mesh.visible = mesh.position.y > -0.435;
      visible ||= mesh.visible;
    }
    if (!swap || rigs[1].mesh.position.y < -0.412) shown = pose === "phone";
    const right = rigs[1].mesh;
    device.visible = shown && right.position.y > -0.41;
    device.position
      .set(-0.036, 0.065, -0.021)
      .applyQuaternion(right.quaternion)
      .add(right.position);
    device.quaternion.copy(right.quaternion).multiply(screenRotation);
    root.visible = visible;
    first = false;
  }
  root.visible = false;
  return { root, update };
}
