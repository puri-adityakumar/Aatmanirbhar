import { Box3, MathUtils, Ray, Vector3, type PerspectiveCamera } from "three";
import { crawlSpeed, type Motor } from "./motor.ts";
import { clamp, desk, fixtures, legs, room, type Obstacle } from "./room.ts";

export type View = "first" | "third";
export type CameraOptions = {
  view: View;
  reduced: boolean;
  wideShoulder?: boolean;
  obstacles?: readonly Obstacle[];
};
export type CameraRig = ReturnType<typeof createCameraRig>;

// Clearance includes the corners of the camera's near plane.
const clearance = 0.065;
const standingEye = 0.82;
const crouchedEye = -0.4;
function solid(bounds: typeof desk, bottom: number, top: number) {
  return new Box3(
    new Vector3(bounds.left, bottom, bounds.front),
    new Vector3(bounds.right, top, bounds.back),
  ).expandByScalar(clearance);
}
const interior = new Box3(
  new Vector3(room.left, -0.75, room.front),
  new Vector3(room.right, 2.55, room.back),
).expandByScalar(-clearance);
const posts = legs.map((box) => solid(box, -0.75, 0));
const postCorners = posts.flatMap(({ min, max }) =>
  [min.x, max.x].flatMap((x) => [min.z, max.z].map((z) => ({ x, z, top: max.y }))),
);
const solids = [
  ...fixtures.map((box) => solid(box, -0.75, box.top)),
  ...posts,
  // Include the desk aprons and the objects on its surface.
  solid(desk, -0.145, 0),
  solid({ left: -0.5, right: 0.35, front: -0.34, back: 0.235 }, 0, 0.32),
  // Swept volume of the pendant lights and the ceiling baffles.
  ...[-1.25, 2.34].map((x) =>
    solid({ left: x - 0.215, right: x + 0.215, front: -2.12, back: 3.06 }, 1.89, 2.55),
  ),
  solid({ left: 0.05, right: 1.73, front: -1.74, back: 2.64 }, 2.04, 2.55),
];
const lowFurniture = solids.filter((box) => box.min.y <= crouchedEye && box.max.y < standingEye);

export function createCameraRig(camera: PerspectiveCamera) {
  const ray = new Ray();
  const footprint = new Ray();
  const hit = new Vector3();
  const actor = new Box3();
  let lastView: View | undefined;
  let height = 0,
    stance = 0,
    bobWeight = 0,
    yaw = 0,
    pitch = 0,
    distance = 0;

  function limit(box: Box3, length: number) {
    if (box.containsPoint(ray.origin)) return 0;
    return ray.intersectBox(box, hit) ? Math.min(length, hit.distanceTo(ray.origin)) : length;
  }

  // A small turn can put an entire post between the camera and the player.
  // Ease in as the arm grazes a vertical edge. Never extend past a solid hit.
  function easePastPosts(length: number) {
    const { origin, direction } = ray;
    const horizontal = Math.hypot(direction.x, direction.z);
    // Start cushioning the turn about 13 degrees before the corner.
    const margin = 0.24 * horizontal;
    if (Math.min(origin.y, origin.y + direction.y * length) > clearance + margin * length)
      return length;
    let available = length;
    for (const corner of postCorners) {
      const x = corner.x - origin.x,
        z = corner.z - origin.z;
      const along = (x * direction.x + z * direction.z) / (horizontal * horizontal);
      if (along <= 0 || along >= available) continue;
      const side = (x * direction.z - z * direction.x) / horizontal;
      const above = Math.max(0, origin.y + along * direction.y - corner.top);
      const miss = Math.hypot(side, above);
      const blend = MathUtils.smoothstep(miss, 0, margin * along);
      available = Math.min(available, MathUtils.lerp(along, length, blend));
    }
    return available;
  }

  // Project the arm onto the floor to find furniture it currently passes
  // over. Ease in until the arm reaches the top of each obstruction.
  function limitDescent(length: number) {
    footprint.copy(ray);
    footprint.origin.y = crouchedEye;
    footprint.direction.y = 0;
    const horizontal = footprint.direction.length();
    footprint.direction.divideScalar(horizontal);
    let available = length;
    for (const box of lowFurniture) {
      if (!footprint.intersectBox(box, hit)) continue;
      const edge = hit.distanceTo(footprint.origin) / horizontal;
      if (edge >= available) continue;
      // The eye height at which this angled arm touches the near edge.
      const contact = box.max.y - edge * ray.direction.y;
      const progress = clamp(MathUtils.inverseLerp(standingEye, contact, height), 0, 1);
      available = Math.min(available, MathUtils.lerp(length, edge, progress));
    }
    return available;
  }

  function update(p: Motor, dt: number, options: CameraOptions): 0 | 1 {
    const third = options.view === "third";
    const snap = !lastView || options.reduced;
    const snapArm = snap || lastView !== options.view;
    const gap = Math.max(desk.left - p.x, p.x - desk.right, desk.front - p.z, p.z - desk.back);
    // Both views follow the same eased drop and rise, even when switching
    // cameras mid-step. Only speed up the remaining drop if the desk is close.
    if (snap) stance = Number(p.crouched);
    else if (!p.crouched) stance = Math.max(0, stance - dt / 0.24);
    else if (dt > 0) {
      const timeToEdge = Math.max(0, gap - clearance) / crawlSpeed;
      const required = ((1 - stance) * dt) / (dt + timeToEdge);
      stance = Math.min(1, stance + Math.max(dt / 0.34, required));
    }
    height = MathUtils.lerp(standingEye, crouchedEye, MathUtils.smoothstep(stance, 0, 1));
    // A sudden drop against the edge must clear the wood before moving under it.
    if (p.crouched && gap < clearance + 0.01) {
      height = Math.min(height, -0.23);
    }
    // A collision can stop the feet in a single frame. Settle the weight
    // of the step without filtering look input or moving the eye sideways.
    bobWeight =
      options.reduced || third
        ? 0
        : MathUtils.damp(bobWeight, Math.min(1, p.speed / 1.85), 18, dt);
    const bob = Math.sin(4 * Math.PI * p.phase) * bobWeight * 0.009;
    ray.origin.set(p.x, height + bob, p.z);

    // Keep direct first-person aiming. A short follow in third person softens
    // the much larger sideways travel at the end of the camera arm.
    const follow = snapArm || !third ? 1 : -Math.expm1(-32 * dt);
    yaw += (p.yaw - yaw) * follow;
    pitch += (p.pitch - pitch) * follow;
    camera.position.copy(ray.origin);
    let visible: 0 | 1 = 0;
    let tilt = 0,
      pan = 0;
    if (third) {
      const crouch = (standingEye - height) / (standingEye - crouchedEye);
      const arm = 1.72 - 0.53 * crouch;
      // Leave a clear line past the rescuer to the person being approached.
      const shoulder =
        (0.4 - 0.11 * crouch + (options.wideShoulder ? 0.43 * (1 - crouch) : 0)) *
        clamp(camera.aspect, 0.55, 1);
      const back = arm * Math.cos(pitch);
      const rise = 0.055 - arm * Math.sin(pitch);
      // Keep a crawl-level sightline through the opening between the legs.
      const low = crouch * (1 - MathUtils.smoothstep(gap, 1.2, 1.65));
      const sin = Math.sin(yaw),
        cos = Math.cos(yaw);
      ray.direction.set(
        shoulder * cos - back * sin,
        rise - low * Math.max(0, rise - 0.145),
        shoulder * sin + back * cos,
      );
      let available = ray.direction.length();
      ray.direction.normalize();
      if (ray.intersectBox(interior, hit)) {
        available = Math.min(available, ray.origin.distanceTo(hit));
      }
      available = easePastPosts(available);
      for (const box of solids) available = limit(box, available);
      if (p.crouched && stance < 1) available = limitDescent(available);
      for (const npc of options.obstacles ?? []) {
        const r = npc.radius + clearance;
        // The player can slide into a box corner outside the circular body.
        // An arm pointing away from that body cannot hit it.
        const dx = p.x - npc.x,
          dz = p.z - npc.z;
        if (dx * dx + dz * dz > r * r && dx * ray.direction.x + dz * ray.direction.z >= 0)
          continue;
        actor.min.set(npc.x - r, -0.75, npc.z - r);
        actor.max.set(npc.x + r, 1.15, npc.z + r);
        available = limit(actor, available);
      }
      // Retract immediately on collision. Ease back out once the path clears.
      distance =
        snapArm || available < distance ? available : MathUtils.damp(distance, available, 9, dt);
      // A crouched player fits in a closer shot. Keep the shoulder view
      // when the arm can still clear the body beside low furniture.
      const scale = MathUtils.lerp(1, 0.65, MathUtils.smoothstep(crouch, 0, 0.55));
      // When looking steeply down beneath the desktop the low arm would
      // otherwise point at the carpet behind the player.
      const blend =
        MathUtils.smoothstep(distance, 0.36 * scale, 0.77 * scale) *
        (1 - low * MathUtils.smoothstep(-pitch, 0.4, 0.85));
      const offset = distance * blend;
      ray.at(offset, camera.position);
      visible = offset > 0.48 ? 1 : 0;
      tilt = blend * (0.105 - 0.08 * crouch);
      if (options.wideShoulder) pan = blend * (1 - crouch) * Math.atan2(shoulder, arm + 1.7);
    }
    lastView = options.view;
    camera.rotation.set(pitch - tilt, -yaw + pan, 0, "YXZ");
    camera.fov = 68 + 16 * (1 - MathUtils.smoothstep(camera.aspect, 0.55, 1));
    camera.near = Math.min(camera.near, 0.012);
    camera.updateProjectionMatrix();
    return visible;
  }

  return {
    update,
    reset() {
      lastView = undefined;
      bobWeight = 0;
    },
  };
}
