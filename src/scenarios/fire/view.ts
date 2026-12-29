import * as T from "three";
import { cameraClearance } from "../../field/camera.ts";
import { createActor } from "../../cast/index.js";
import type { FieldSession } from "../../field/types.ts";
import { apartment } from "./apartment.ts";
import { type Drill, gates } from "./drill.ts";
import { corridor, courtyard, stairwell } from "./escape.ts";
import { group } from "./materials.ts";
import {
  type Bounds,
  aperture,
  doorCloseTime,
  drop,
  firstStep,
  flatGate,
  floorAt,
  hall,
  meeting,
  outside,
  returnGate,
  stairDoor,
  stairGate,
  stairWidth,
  walls,
} from "./plan.ts";

function solid([left, right, front, back, top]: Bounds) {
  const base = floorAt(left);
  return new T.Box3(
    new T.Vector3(left, -4, front),
    new T.Vector3(right, top ? base + top : 5, back),
  ).expandByScalar(0.14);
}

function frontAngle(s: Drill) {
  return (swing(s.elapsed, s.flatOpened, s.flatClosing, 0.27) * Math.PI) / 2;
}
function stairAngle(s: Drill) {
  return (swing(s.elapsed, s.stairsOpened, s.stairClosing) * Math.PI) / 2;
}

export function cameraRig() {
  const camera = new T.PerspectiveCamera(68, 1, 0.018, 66);
  const bounds = walls.map(solid);
  const ray = new T.Ray(),
    hit = new T.Vector3();
  const blockers = new Map<Bounds, T.Box3>();
  const leaf = new T.Box3(new T.Vector3(-0.1, -0.1, -0.2), new T.Vector3(0, 2.48, 0.2));
  const local = new T.Ray();
  const rotation = new T.Matrix4();
  let eye = 1.56;
  let back: number | undefined;
  function pose(s: Drill, third: boolean, reduced: boolean, dt: number) {
    const low = s.low;
    const desired = low ? 0.56 : 1.56;
    eye +=
      Math.sign(desired - eye) *
      Math.min(4.3 * dt, Math.abs(desired - eye) * -Math.expm1((reduced ? -12 : -9) * dt));
    const stance = eye - 0.56;
    const height = floorAt(s.x);
    const down =
      T.MathUtils.smoothstep(s.x, firstStep - 1.8, firstStep + 0.8) *
      (1 - T.MathUtils.smoothstep(s.x, outside - 2, outside - 0.2));
    const cos = Math.cos(s.yaw),
      sin = Math.sin(s.yaw);
    // Follow the direction of the flight while looking along the stairs.
    const pitch = s.pitch - down * sin * 0.27;
    camera.position.set(s.x, height + eye, s.z);
    let show = false,
      blend = 0;
    if (third) {
      const length = 1.68 + 0.5 * stance;
      // Carry the shoulder away from the front-door hinge while the leaf
      // swings shut. Restore the wide shot gradually through the turn.
      const crossing =
        s.flatOpened < 0
          ? 0
          : (1 - T.MathUtils.smoothstep(s.z, -0.75, 0.76)) *
            (s.flatClosing < 0 ? 1 : 1 - T.MathUtils.smoothstep(s.elapsed - s.flatClosing, 0.52, 1.18));
      const offset = (0.44 + crossing * 0.56) * Math.min(1, camera.aspect);
      const arm = length * Math.cos(pitch);
      const rise = 0.37 - 0.13 * stance - length * Math.sin(pitch);
      ray.origin.copy(camera.position);
      ray.direction.set(offset * cos - arm * sin, rise, offset * sin + arm * cos);
      let available = ray.direction.length();
      ray.direction.normalize();
      function shorten(box: T.Box3) {
        available = cameraClearance(ray, box, available, hit);
      }
      for (const box of bounds) shorten(box);
      // Transform the camera ray into each moving door's coordinates.
      // A fully open leaf can still be between the shoulder and the eye.
      function door(x: number, z: number, angle: number, width: number) {
        leaf.max.x = width + 0.1;
        rotation.makeRotationY(-angle);
        local.copy(ray);
        local.origin.x -= x;
        local.origin.z -= z;
        local.applyMatrix4(rotation);
        available = cameraClearance(local, leaf, available, hit);
      }
      if (s.flatOpened >= 0 && s.x < 3) door(-aperture, 0, frontAngle(s), 2 * aperture);
      if (s.stairsOpened >= 0 && s.x < stairDoor + 4) {
        const angle = Math.PI / 2 - stairAngle(s);
        door(stairDoor, hall - stairWidth, -angle, stairWidth);
        door(stairDoor, hall + stairWidth, angle, stairWidth);
      }
      // Start retracting as we approach each door, before its one-way
      // collision plane comes back. The courtyard has no solid door.
      if (crossing > 0) available = Math.min(available, 1.01 + 1.34 * (1 - crossing));
      if (s.stairsOpened >= 0 && (s.stairClosing < 0 || s.elapsed - s.stairClosing < 0.6)) {
        available = Math.min(
          available,
          1.16 + 1.16 * T.MathUtils.smoothstep(stairDoor - s.x, -0.8, 0.76),
        );
      }
      for (const gate of gates(s)) {
        if (gate === returnGate) continue;
        if (gate === flatGate && s.hallEntered >= 0 && s.flatClosing < 0) continue;
        if (gate === stairGate && s.stairsEntered >= 0 && s.stairClosing < 0) continue;
        if (!blockers.has(gate)) blockers.set(gate, solid(gate));
        shorten(blockers.get(gate)!);
      }
      // Retract the camera arm at ceilings, raised treads and ground level.
      for (let d = 0.08; d < available; d += 0.08) {
        ray.at(d, hit);
        if (hit.y < floorAt(hit.x) + 0.15 || (hit.x < outside && hit.y > 2.86)) {
          available = d - 0.08;
          break;
        }
      }
      // Resolve obstructions immediately but unfold the camera arm at a
      // bounded speed. The eye converges smoothly even when the avatar
      // would be closer than the near plane and needs to be hidden.
      back =
        back === undefined || available < back
          ? available
          : Math.min(back + 3.6 * dt, T.MathUtils.damp(back, available, 9, dt));
      blend = T.MathUtils.smoothstep(back, 0.28, 1.24);
      ray.at(back, camera.position);
      show = back > 0.82 - 0.24 * stance;
    } else back = undefined;
    camera.rotation.set(pitch + 0.087 * (1 - stance) - blend * 0.139, -s.yaw, 0, "YXZ");
    return show;
  }
  return { camera, pose };
}

export function swing(now: number, opened: number, passed: number, delay = 0) {
  if (opened < 0) return 0;
  return passed < 0
    ? T.MathUtils.smoothstep(now - opened, delay, 0.62)
    : 1 - T.MathUtils.smoothstep(now - passed, 0, doorCloseTime);
}

function release(scene: T.Scene) {
  const resources = new Set<{ dispose(): void }>();
  scene.traverse((object) => {
    if (object instanceof T.Light) resources.add(object);
    if (object instanceof T.SkinnedMesh) resources.add(object.skeleton);
    if (!(object instanceof T.Mesh)) return;
    if (object instanceof T.InstancedMesh) resources.add(object);
    resources.add(object.geometry);
    for (const m of [object.material].flat()) {
      resources.add(m);
      for (const value of Object.values(m)) if (value instanceof T.Texture) resources.add(value);
      if (m instanceof T.ShaderMaterial)
        for (const uniform of Object.values(m.uniforms))
          if (uniform.value instanceof T.Texture) resources.add(uniform.value);
    }
  });
  for (const item of resources) item.dispose();
  scene.clear();
}

export function view(renderer: T.WebGLRenderer, state: Drill): Pick<FieldSession, "draw" | "dispose"> {
  const scene = new T.Scene();
  const rig = cameraRig(),
    camera = rig.camera;
  scene.background = new T.Color("#cde8ed");
  scene.fog = new T.Fog("#ffecd3", 17, 47);
  const flat = group(0, 0, 0, 0, scene),
    lobby = group(0, 0, 0, 0, scene);
  const stair = group(0, 0, 0, 0, scene),
    yard = group(0, 0, 0, 0, scene);
  const { door, animate } = apartment(flat);
  const { leaves, light } = corridor(lobby);
  stairwell(stair);
  courtyard(yard);
  const lobbyTint = new T.Color("#d6f5ff");
  const stairTint = new T.Color("#ffe4b7");
  const sky = new T.HemisphereLight("#d7efff", "#ecb282", 1.42);
  const sun = new T.DirectionalLight("#fff0cf", 3.55);
  sun.position.set(23, 11, 7);
  sun.target.position.set(15, 0, -2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1024);
  Object.assign(sun.shadow.camera, {
    left: -17,
    right: 17,
    top: 12,
    bottom: -12,
    near: 0.2,
    far: 48,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.00024;
  sun.shadow.normalBias = 0.009;
  scene.add(sky, sun, sun.target);
  const player = createActor("player");
  const neighbour = createActor("mira");
  neighbour.root.position.set(meeting - 0.14, -drop, hall - 1.29);
  scene.add(player.root);
  yard.add(neighbour.root);
  // Cache the static sun pass. Moving cast and doors have local contact shading.
  for (const root of [door, ...leaves, player.root, neighbour.root])
    root.traverse((object: T.Object3D) => {
      object.castShadow = false;
    });
  let first = true;

  return {
    draw(prefs, dt, menu, time) {
      const canvas = renderer.domElement;
      camera.aspect = (canvas.clientWidth || 1) / (canvas.clientHeight || 1);
      camera.fov = menu ? 57 : 68 + 14 * (1 - T.MathUtils.smoothstep(camera.aspect, 0.55, 1));
      camera.updateProjectionMatrix();
      const s = state;
      const at = menu ? 0 : s.x;
      const visualTime = prefs.reduced ? 0 : menu ? time : s.elapsed;
      const checking = s.flatOpened >= 0 && s.elapsed - s.flatOpened < 0.31;
      const pushing = s.stairsOpened >= 0 && s.elapsed - s.stairsOpened < 0.45;
      const calling = s.reported && s.note === "reported" && s.elapsed < s.noteUntil;
      if (menu) {
        camera.position.set(1.38, 1.48, 5.18);
        camera.lookAt(-1.21, 1.1, 0.34);
        player.root.visible = false;
      } else {
        player.root.visible = rig.pose(s, prefs.view === "third", prefs.reduced, dt);
        if (player.root.visible) {
          player.root.position.set(s.x, floorAt(s.x), s.z);
          player.root.rotation.y = s.facing;
          player.update({
            pose: calling
              ? "phone"
              : s.low
                ? "crawl"
                : pushing
                  ? "point"
                  : s.speed > 0.04
                    ? "walk"
                    : "idle",
            phase: s.phase,
            speed: s.speed,
            dt,
            time: visualTime,
            concern: s.outdoors ? 0.1 : 0.74,
          });
        }
      }
      door.rotation.y = frontAngle(s);
      leaves.forEach((leaf, i) => {
        leaf.rotation.y = (i ? -1 : 1) * stairAngle(s);
      });
      animate(visualTime);
      // The stairwell takes over the lobby's fill light beyond the closed doors.
      const blend = T.MathUtils.smoothstep(at, 5, 9);
      light.position.set(1.56 + blend * 10.92, 2.74 - blend * 1.73, hall);
      light.color.lerpColors(lobbyTint, stairTint, blend);
      // Keep lights attached while culling distant wings so shader variants are stable.
      for (const child of flat.children)
        if (!(child instanceof T.Light)) child.visible = first || menu || at < stairDoor + 1.4;
      stair.visible = first || s.stairsOpened >= 0;
      yard.visible = first || s.stairsOpened >= 0;
      if (yard.visible) {
        const near = s.x > meeting - 4.5;
        neighbour.root.rotation.y = Math.atan2(
          s.x - neighbour.root.position.x,
          s.z - neighbour.root.position.z,
        );
        neighbour.update({
          pose: near ? "idle" : "point",
          time: visualTime,
          dt,
          talking: near && !prefs.reduced,
          concern: near ? 0.33 : 0.84,
          lookYaw: 0.18 * Math.sin(visualTime * 1.7),
        });
      }
      renderer.clear();
      if (first) renderer.shadowMap.needsUpdate = true;
      renderer.render(scene, camera);
      first = false;
      if (!menu && prefs.view === "first")
        return {
          pose: checking
            ? "testDoor"
            : pushing
              ? "reach"
              : calling
                ? "phone"
                : s.low
                  ? "crawl"
                  : s.speed > 0.08
                    ? "walk"
                    : "idle",
          phase: s.phase,
          fov: camera.fov,
        };
    },
    dispose() {
      release(scene);
      renderer.shadowMap.needsUpdate = true;
    },
  };
}
