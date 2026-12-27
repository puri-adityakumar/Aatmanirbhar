import * as T from "three";
import { createCameraRig } from "./camera.ts";
import {
  obstacles,
  focus,
  patient,
  quakeAmount,
  compressionDepth,
  enteredFor,
} from "../game/engine.ts";
import { obstaclesForActors } from "../game/direction.ts";

const vec = (...xyz) => new T.Vector3(...xyz);
const { smoothstep } = T.MathUtils;
const up = vec(0, 1, 0);
export function framing(camera) {
  const rig = createCameraRig(camera);
  const next = new T.PerspectiveCamera();
  const ray = new T.Raycaster();
  const chest = new T.Plane(vec(0, 1, 0), 0.49);
  const hit = vec();
  let last,
    prevMenu = false;
  function reset() {
    last = null;
    rig.reset();
  }
  function frame(r, menu, dt, prefs, time) {
    const third = prefs.view === "third";
    const still = prefs.reduced;
    const aspect = camera.aspect;
    const portrait = 1 - smoothstep(aspect, 0.56, 1.16);
    const snap = last !== r || menu !== prevMenu || still;
    if (last !== r) rig.reset();
    last = r;
    prevMenu = menu;
    const t = still ? 0 : time;
    camera.up.copy(up);
    if (menu) {
      // Keep faces and the scene's main prop clear of the chapter typography.
      const sway = 0.066 * Math.sin(t * 0.26);
      if (r.story === "quake") {
        camera.position.set(-0.57 + sway, 0.78 + Math.sin(t * 0.34) * 0.015, 2.61);
        camera.lookAt(-0.06 + portrait * 0.36, 0.26 - portrait * 0.2, 0.12);
        camera.fov = 49 + portrait * 17;
      } else if (r.story === "pain") {
        camera.position.set(-0.86 + sway, 0.69, 1.87 + portrait * 0.12);
        camera.lookAt(-1.437 + portrait * 0.032, 0.43 - portrait * 0.073, 0.03);
        camera.fov = 45 + portrait * 14;
      } else {
        camera.position.set(-2.56 + sway, 0.66, 1.54 + portrait * 0.36);
        camera.lookAt(-1.51, -0.09 - portrait * 0.1, -0.19);
        camera.fov = 47 + portrait * 16;
      }
      camera.updateProjectionMatrix();
      camera.projectionMatrix.elements[8] = -Math.min(0.345, 0.5 / aspect) * (1 - portrait);
      camera.projectionMatrix.elements[9] = 0.065 - portrait * 0.33;
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      return false;
    }
    const shaking = still ? 0 : quakeAmount(r);
    if (!focus(r) && r.stage !== "handover") {
      const visible = rig.update(r.motor, dt, {
        ...prefs,
        wideShoulder: r.story !== "quake",
        obstacles: [...obstaclesForActors(r), ...obstacles(r)],
      });
      // Cut to carpet height once the hand reaches the post. Facing into the
      // opening keeps the protecting arm and both shelters in view. A short
      // push-in avoids swinging the camera through the desk or the player.
      const post = r.gripLeg;
      const age = r.elapsed - r.gripSince;
      const shelter = third && post && r.grip && age > 0.26;
      if (shelter) {
        const side = post.x > 0.04 ? 1 : -1;
        const end = post.z > 0.06 ? 1 : -1;
        const zoom = still ? 1 : smoothstep(age, 0.26, 1.08);
        const look = r.motor.yaw - post.yaw + 0.23 * post.side;
        const pan = 0.28 * Math.sin(look) * end;
        camera.position.set(
          0.04 + 0.255 * side + pan,
          -0.441 - 0.075 * Math.sin(r.motor.pitch + 0.134),
          0.066 + end * (1.71 - 0.15 * zoom),
        );
        camera.lookAt(0.04 + 0.152 * side, -0.439, 0.065);
        camera.fov = 36 + portrait * 22;
        camera.updateProjectionMatrix();
      }
      if (shaking > 0) {
        camera.position.y += shaking * (0.006 * Math.sin(30 * t) + 0.003 * Math.sin(47 * t));
        camera.rotation.z = shaking * (Math.sin(17 * t) * 0.0063 + Math.sin(5 * t) * 0.008);
        camera.rotation.x += shaking * 0.004 * Math.sin(t * 19);
      }
      if (!third && r.grip) {
        camera.fov -= 12 * smoothstep(r.elapsed - r.gripSince, 0, 0.52);
        camera.updateProjectionMatrix();
      }
      return !!visible || !!shelter;
    }
    const { x, z } = patient;
    const side = r.kneeSide;
    const overhead = r.stage === "place";
    const device = ["clear", "analyse", "shock"].includes(r.stage);
    const end = r.stage === "handover";
    const depth = still ? 0 : compressionDepth(r);
    let player = third;
    let fov = 54 + portrait * 14;
    next.up.copy(up);
    if (end) {
      player = third;
      if (r.story === "quake") {
        next.position.set(-1.81, 0.28, 1.05);
        next.lookAt(0.04, -0.13, 1.99);
      } else {
        if (r.story === "pain") {
          next.position.set(-2.7, 0.46, 1.97);
          next.lookAt(x - 0.16, 0.02, -0.27);
        } else {
          next.position.set(x - 0.23 * side, 0.64, 1.54);
          next.lookAt(x, -0.098, -0.31);
        }
      }
    } else if (overhead || device) {
      player = false;
      // Align the patient's head with screen up. Keep the centre target stable
      // across phones, pointer and keyboard input and zoom out for the device.
      const off = device ? 0.179 * side : 0;
      next.position.set(
        x - off,
        device ? 0.58 + portrait * 0.36 : 0.45 + portrait * 0.14,
        z + 0.13,
      );
      next.lookAt(x - off, -0.49, z + (device ? 0.067 : 0));
      fov = device ? 56 + portrait * 11 : 49 + portrait * 8;
    } else if (third) {
      next.position.set(x - 0.21 * side, 0.38 + portrait * 0.26, 1.34 + portrait * 0.48);
      next.lookAt(x + 0.05 * side, -0.223, -0.097);
      fov = 53 + portrait * 13;
    } else {
      next.position.set(x + 0.138 * side, 0.263 - depth * 0.026 + portrait * 0.073, z + 0.122);
      next.lookAt(x, -0.494, z);
      fov = 64 + portrait * 12;
    }
    const quick = snap || (end && enteredFor(r) < 0.14) || (overhead && enteredFor(r) > 0.34);
    const a = quick ? 1 : -Math.expm1(-dt * (end ? 5.7 : 10));
    camera.position.lerp(next.position, a);
    camera.quaternion.slerp(next.quaternion, a);
    camera.fov += a * (fov - camera.fov);
    camera.updateProjectionMatrix();
    return player;
  }
  function screen(point) {
    const p = point.clone().project(camera);
    return { x: (p.x + 1) * 0.5, y: (1 - p.y) * 0.5, inFront: p.z >= -1 && p.z <= 1 };
  }
  function place(u, v) {
    ray.setFromCamera({ x: u * 2 - 1, y: 1 - v * 2 }, camera);
    if (!ray.ray.intersectPlane(chest, hit)) return;
    return { x: hit.x - patient.x, z: hit.z - patient.z };
  }
  return { reset, frame, screen, place };
}
