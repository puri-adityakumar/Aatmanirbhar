import * as T from "three";
import { hand } from "./hand.js";

const up = new T.Vector3(0, 1, 0);
const { smoothstep, lerp } = T.MathUtils;
const quarterTurn = Math.PI / 2;
// Joint angles in radians for the 79 mm post, from index to little finger.
const knuckleBend = [1.062, 1.405, 1.38, 1.11];
const middleBend = [0.535, 0.103, 0.155, 0.45];
const spread = [0.12, 0.03, -0.06, -0.19];

// Thumb bones point along +Y with the nail on +Z in the hand rig.
function thumbFrame(x, y, z) {
  const axis = new T.Vector3(x, y, z).normalize();
  const across = axis
    .clone()
    .cross(new T.Vector3(-0.72, -1, 0.42))
    .normalize();
  return new T.Quaternion().setFromRotationMatrix(
    new T.Matrix4().makeBasis(across, axis, across.clone().cross(axis)),
  );
}

// Contact shading on the oak follows the pressure of the hand. The office
// uses a cached shadow map and the desk itself blocks direct sunlight.
function contactShadow() {
  const geometry = new T.BoxGeometry(0.0792, 0.15, 0.0792, 14, 24, 14);
  const { position } = geometry.attributes;
  const rgba = [];
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      y = position.getY(i),
      z = position.getZ(i);
    const palm = 1 - smoothstep(Math.abs(y) + 0.7 * (0.04 - z), 0.025, 0.065);
    const thumb = 1 - smoothstep(Math.hypot(y - 0.022, x + 0.04, Math.min(0, z)), 0.006, 0.03);
    rgba.push(0.04, 0.012, 0.006, Math.max(palm * 0.42, thumb * 0.53));
  }
  geometry.setAttribute("color", new T.Float32BufferAttribute(rgba, 4));
  const material = new T.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  return new T.Mesh(geometry, material);
}

export function createBrace() {
  const root = new T.Group();
  const { mesh, fingers, thumb, arm } = hand(1);
  root.name = "Desk brace";
  const shadow = contactShadow();
  root.add(mesh, shadow);

  // Spread the wrist bend over a longer section than the free-swinging pose.
  const { position, skinIndex, skinWeight } = mesh.geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i);
    if (skinIndex.getX(i) !== arm.parent.slot || y >= 18) continue;
    const blend = smoothstep(y, -36, 18);
    skinIndex.setY(i, arm.slot);
    skinWeight.setXY(i, blend, 1 - blend);
  }

  // In the right-hand pose the palm crosses the +Z face toward +X.
  // Mirror the whole pose for the left hand, including the elbow.
  mesh.quaternion.setFromAxisAngle(up, 0.115);
  mesh.rotateZ(-quarterTurn + 0.11);
  const inverse = mesh.quaternion.clone().invert();
  const axis = new T.Vector3();
  const closed = [thumbFrame(-16, -28, -12), thumbFrame(-5, -4, -26), thumbFrame(10, 7.5, -28)];
  const open = [thumbFrame(-20, -19, -20), thumbFrame(-9, -12, -23), thumbFrame(7, -2, -28)];
  for (const pose of [open, closed]) {
    for (let i = 2; i > 0; i--) pose[i].premultiply(pose[i - 1].clone().invert());
  }

  let angle;
  function update({ leg, eye, side, amount }) {
    const dx = eye.x - leg.x,
      dz = eye.z - leg.z;
    // Choose the nearest corner, with a little hysteresis so shaking the
    // camera near a face's centreline doesn't flip an established grip.
    const bearing = Math.atan2(dx, dz) + (side * Math.PI) / 4;
    if (angle === undefined || root.scale.x !== side || Math.cos(bearing - angle) < 0.64) {
      angle = Math.round(bearing / quarterTurn) * quarterTurn;
    }
    root.position.copy(leg);
    root.rotation.y = angle;
    root.scale.x = side;
    mesh.name = side === 1 ? "Right hand" : "Left hand";

    // The fingers start curling during the reach and tighten after contact.
    const reach = 1 - smoothstep(amount, 0, 0.86);
    const grip = smoothstep(amount, 0.34, 1);
    shadow.material.opacity = smoothstep(amount, 0.54, 0.93);
    mesh.position.set(-0.029 - 0.055 * reach, -0.009 - 0.085 * reach, 0.066 + 0.125 * reach);
    for (let i = 0; i < fingers.length; i++) {
      const [base, mid, tip] = fingers[i];
      base.rotation.x = -lerp(0.13, knuckleBend[i], grip);
      base.rotation.z = spread[i] * (1 - grip);
      mid.rotation.x = -lerp(0.27, middleBend[i], grip);
      tip.rotation.x = -lerp(0.16, 0.04, grip);
    }
    for (let i = 0; i < thumb.length; i++) {
      thumb[i].quaternion.slerpQuaternions(open[i], closed[i], grip);
    }

    // Aim the sleeve toward an elbow below and outside the eye.
    axis.set(dx, eye.y - leg.y, dz).applyAxisAngle(up, -angle);
    axis.x *= side;
    const { x, z } = axis;
    const offset = 0.148 / Math.max(Math.hypot(x, z), 0.001);
    axis.x += z * offset;
    axis.z -= x * offset;
    axis.y -= 0.273;
    axis.sub(mesh.position).negate().normalize().applyQuaternion(inverse);
    arm.quaternion.setFromUnitVectors(up, axis);
  }
  return { root, update };
}
