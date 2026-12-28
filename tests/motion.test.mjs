import test from "node:test";
import assert from "node:assert/strict";
import { PerspectiveCamera, Vector3 } from "three";
import {
  bindLook,
  canStand,
  createCameraRig,
  createMotor,
  insideDesk,
  nearDesk,
  walk,
} from "../src/motion/index.ts";

const neutral = { side: 0, forward: 0, turn: 0, sprint: false, dx: 0, dy: 0, locked: false };
const advance = (p, dt, input = {}, obstacles) =>
  walk(p, { ...neutral, ...input }, dt, obstacles);
const close = (actual, expected, epsilon = 1e-8) =>
  assert.ok(Math.abs(actual - expected) < epsilon, `${actual} should be near ${expected}`);

test("default pose and local +Z body orientation agree with right-positive yaw", () => {
  const p = createMotor();
  assert.deepEqual([p.x, p.z, p.yaw, p.pitch, p.crouched], [0.04, 2.14, 0, -0.2, false]);
  close(Math.cos(p.facing), -1);
  advance(p, 0, { dx: Math.PI / 2 / 0.0032, dy: -100 });
  close(p.yaw, Math.PI / 2);
  assert.ok(p.pitch > 0);
  advance(p, 0.8, { forward: 1 });
  assert.ok(p.x > 1.3);
  close(p.z, 2.14);
  close(Math.sin(p.facing), 1);
  const strafe = createMotor(1.5, 0, Math.PI / 2);
  advance(strafe, 0.6, { side: 1 });
  close(strafe.x, 1.5);
  assert.ok(strafe.z > 0.9);
  close(Math.cos(strafe.facing), 1, 1e-6);
});

test("walking accelerates, coasts briefly, stops completely and never drifts", () => {
  const p = createMotor();
  advance(p, 1 / 60, { side: 1 });
  assert.ok(p.speed > 0 && p.speed < 0.6);
  advance(p, 0.6, { side: 1 });
  assert.ok(p.speed > 1.8 && p.speed <= 1.85);
  const x = p.x;
  advance(p, 0.5);
  assert.ok(p.x > x && p.x - x < 0.08);
  assert.equal(p.speed, 0);
  const resting = { ...p };
  advance(p, 5);
  assert.deepEqual(p, resting);
});

test("starting backwards turns the body consistently without delaying travel or aim", () => {
  for (const fps of [30, 60, 90, 120, 144]) {
    const p = createMotor(1.5, 1.1, -0.25);
    const { x, z, yaw, facing } = p;
    for (let i = 0; i < fps / 2; i++) {
      const before = p.facing;
      advance(p, 1 / fps, { forward: -1 });
      assert.ok(p.facing < before, "choose the same shoulder for a half turn");
      assert.ok((before - p.facing) * fps <= 4 * Math.PI + 1e-8);
    }
    close(p.facing, facing - Math.PI, 0.01);
    const distance = 1.85 * (0.5 + Math.expm1(-15 * 0.5) / 15);
    close(p.x, x - distance * Math.sin(yaw));
    close(p.z, z + distance * Math.cos(yaw));
    advance(p, 0, { dx: 20 });
    close(p.yaw, yaw + 20 * 0.0032);
  }
});

test("input direction is capped, analog magnitude and sprint are respected", () => {
  function distance(input, crouched = false) {
    const p = createMotor();
    p.crouched = crouched;
    advance(p, 0.3, input);
    return Math.hypot(p.x - 0.04, p.z - 2.14);
  }
  const forward = distance({ forward: 1 });
  close(distance({ forward: 1, side: 1 }), forward);
  close(distance({ side: 0.5 }), forward * 0.5);
  assert.ok(distance({ forward: 1, sprint: true }) > forward);
  assert.ok(distance({ forward: 1 }, true) < forward);
  close(distance({ forward: 1 }, true), distance({ forward: 1, sprint: true }, true));
});

test("elapsed time and accumulated look deltas agree across frame rates", () => {
  function simulate(frames) {
    const p = createMotor(-1.6, 1.4);
    for (let i = 0; i < frames; i++) {
      advance(p, 1 / frames, { forward: 0.6, turn: 0.25, dx: 100 / frames, dy: -80 / frames });
      assert.ok(p.phase >= 0 && p.phase < 1);
    }
    return p;
  }
  const reference = simulate(60);
  for (const frames of [1, 24, 30, 90, 144, 240]) {
    const other = simulate(frames);
    for (const key of ["x", "z", "speed", "phase", "facing", "yaw", "pitch"]) {
      close(other[key], reference[key], 0.0001);
    }
  }
});

test("locked motion cancels inertia and keeps both keyboard and pixel look", () => {
  const p = createMotor();
  advance(p, 0.25, { forward: 1 });
  const { x, z, phase } = p;
  advance(p, 0.4, { forward: 1, turn: 1, dx: 20, dy: -1e6, locked: true }, [
    { x, z, radius: 0.4 },
  ]);
  assert.ok(p.yaw > 0.9 && p.pitch > 1 && p.pitch < Math.PI / 2);
  advance(p, 0.4, { dy: 1e6 });
  assert.ok(p.pitch < -1 && p.pitch > -Math.PI / 2);
  assert.deepEqual([p.x, p.z, p.phase, p.speed], [x, z, phase, 0]);
});

test("desk proximity, occupancy and headroom are distinct", () => {
  const p = createMotor();
  assert.ok(!nearDesk(p) && canStand(p));
  advance(p, 3, { forward: 1, sprint: true });
  close(p.z, 0.509 + 0.155);
  assert.ok(nearDesk(p) && !insideDesk(p.x, p.z) && canStand(p));
  assert.ok(insideDesk(p.x, p.z, 0.16));
  assert.equal(p.speed, 0);
  p.crouched = true;
  advance(p, 0.2, { forward: 1 });
  assert.ok(!canStand(p) && !insideDesk(p.x, p.z));
  advance(p, 0.45, { forward: 1 });
  assert.ok(insideDesk(p.x, p.z, -0.115) && !canStand(p));
  advance(p, 1, { forward: 1 });
  assert.ok(p.z < -0.5 && canStand(p), "held input continues through cover");
});

test("side entry works when low, and glancing a desk leg slides around it", () => {
  const p = createMotor(1.6, 0.06);
  advance(p, 1, { side: -1 });
  close(p.x, 0.905);
  p.crouched = true;
  advance(p, 1, { side: -1 });
  assert.ok(insideDesk(p.x, p.z, -0.115));
  const glancing = createMotor(0.57, 1.25);
  glancing.crouched = true;
  for (let i = 0; i < 90; i++) {
    advance(glancing, 1 / 60, { forward: 1 });
    const dx = Math.max(Math.abs(glancing.x - 0.686) - 0.0395, 0);
    const dz = Math.max(Math.abs(glancing.z - 0.427) - 0.0395, 0);
    assert.ok(Math.hypot(dx, dz) >= 0.155 - 1e-9);
  }
  assert.ok(glancing.x < 0.5 && glancing.z < 0.2);
  const direct = createMotor(-0.608, 1.8);
  direct.crouched = true;
  advance(direct, 3, { forward: 1, sprint: true });
  close(direct.z, 0.427 + 0.0395 + 0.155);
});

test("walls, sill, door, cabinet, shelf, plant and second shelter are solid", () => {
  for (const [x, z, forward, side, bound] of [
    [-1.5, 2, 0, -1, -3.095],
    [1.5, 0, 0, 1, 2.775],
    [-1.9, 0, 1, 0, -2.255],
    [1.2, 0, 1, 0, -1.91],
    [-1, 0, 0, -1, -2.62],
    [2.5, 0, 1, 0, -1.62],
    [1.6, 1, -1, 0, 3.295],
    [0.04, 2.14, -1, 0, 2.43],
  ]) {
    for (const crouched of [false, true]) {
      const p = createMotor(x, z);
      p.crouched = crouched;
      advance(p, 6, { forward, side, sprint: true });
      close(forward ? p.z : p.x, bound);
      assert.equal(p.speed, 0);
    }
  }
});

test("NPCs block sprinting, release cleanly, and cannot push through the desk", () => {
  const p = createMotor(1.5, 2.14);
  const npc = { x: 1.5, z: 1, radius: 0.23 };
  advance(p, 2, { forward: 1, sprint: true }, [npc]);
  close(p.z, 1.385);
  advance(p, 0.6, { forward: 1 });
  assert.ok(p.z < 0.5);
  const trapped = createMotor(0.04, 0.664);
  advance(trapped, 0.3, {}, [{ x: 0.04, z: 0.67, radius: 0.4 }]);
  close(trapped.z, 0.664);
});

function cameraSetup(aspect = 16 / 9) {
  const camera = new PerspectiveCamera(35, aspect, 0.1, 15);
  const rig = createCameraRig(camera);
  const update = (p, options = {}, dt = 1 / 60) =>
    rig.update(p, dt, { view: "third", reduced: false, ...options });
  return { camera, rig, update };
}

test("first person looks along the movement heading and resets height and projection", () => {
  const p = createMotor(1.4, 1, Math.PI / 2);
  const { camera, rig, update } = cameraSetup();
  const options = { view: "first" };
  camera.projectionMatrix.elements[8] = -0.3;
  assert.equal(update(p, options), 0);
  close(camera.projectionMatrix.elements[8], 0);
  close(camera.position.y, 0.82);
  const look = camera.getWorldDirection(new Vector3());
  close(look.x, Math.cos(p.pitch));
  close(look.y, Math.sin(p.pitch));
  close(look.z, 0);
  p.crouched = true;
  update(p, options);
  assert.ok(camera.position.y > -0.4 && camera.position.y < 0.82);
  rig.reset();
  update(p, options, 0);
  close(camera.position.y, -0.4);
  p.crouched = false;
  p.speed = 1.85;
  p.phase = 0.125;
  update(p, { ...options, reduced: true });
  close(camera.position.y, 0.82);
  update(p, options);
  assert.ok(camera.position.y > 0.82 && camera.position.y < 0.83);
});

test("hitting the desk settles a step without a vertical snap or aim lag", () => {
  const p = createMotor();
  const { camera, update } = cameraSetup();
  const options = { view: "first" };
  update(p, options);
  for (let i = 0; i < 60; i++) {
    const y = camera.position.y;
    advance(p, 1 / 60, { forward: 1 });
    update(p, options);
    if (!p.speed) {
      assert.ok(Math.abs(camera.position.y - y) < 0.003);
      break;
    }
  }
  close(p.z, 0.664);
  assert.equal(p.speed, 0);
  advance(p, 1 / 60, { dx: 15, dy: -10 });
  update(p, options);
  close(camera.rotation.y, -p.yaw);
  close(camera.rotation.x, p.pitch);
  update(p, options, 1);
  close(camera.position.y, 0.82);
});

test("shoulder framing keeps the player in view on tall and wide screens", () => {
  for (const aspect of [0.48, 1, 16 / 9, 2.4]) {
    const { camera, update } = cameraSetup(aspect);
    const p = createMotor();
    assert.equal(update(p), 1);
    assert.ok(camera.position.x > p.x && camera.position.z > p.z && camera.position.z < 3.45);
    camera.updateMatrixWorld();
    const head = new Vector3(p.x, 0.97, p.z).project(camera);
    assert.ok(head.x > -0.8 && head.x < -0.08 && Math.abs(head.y) < 0.8);
    p.yaw = 0.9;
    update(p);
    assert.ok(camera.rotation.y < 0 && camera.rotation.y > -0.9);
    update(p, { reduced: true });
    close(camera.rotation.y, -0.9);
    assert.equal(update(p, { view: "first" }), 0);
    close(camera.position.x, p.x);
    close(camera.position.z, p.z);
  }
});

test("near-wall and NPC blockage retract immediately and recover smoothly", () => {
  const { camera, update } = cameraSetup();
  const p = createMotor(1.6, 1.3);
  assert.equal(update(p), 1);
  const full = camera.position.z;
  assert.equal(update(p, { obstacles: [{ x: 1.72, z: 1.85, radius: 0.25 }] }), 0);
  close(camera.position.z, p.z);
  update(p);
  assert.ok(camera.position.z < full);
  assert.equal(update(p, {}, 1), 1);
  close(camera.position.z, full, 0.001);
  p.z = 3.295;
  assert.equal(update(p), 0);
  close(camera.position.z, p.z);
});

test("camera path clears the desktop, legs and floor throughout a crouch and orbit", () => {
  const { camera, update } = cameraSetup();
  const first = cameraSetup();
  const p = createMotor(0.04, 0.664);
  update(p);
  first.update(p, { view: "first" });
  p.crouched = true;
  for (let i = 0; i < 60; i++) {
    advance(p, 1 / 80, { forward: 1 });
    update(p, {}, 1 / 80);
    first.update(p, { view: "first" }, 1 / 80);
    for (let j = 0; j <= 50; j++) {
      const { x, y, z } = first.camera.position.clone().lerp(camera.position, j / 50);
      if (insideDesk(x, z, 0.065)) assert.ok(y < -0.21);
    }
  }
  assert.ok(insideDesk(p.x, p.z, -0.115));
  assert.equal(update(p), 1);
  assert.ok(camera.position.y < -0.21 && camera.position.z > 0.51);
  for (const pitch of [-1.35, -0.35, 0, 0.28, 1.32]) {
    p.pitch = pitch;
    for (let i = 0; i < 72; i++) {
      p.yaw = (i * Math.PI) / 36;
      const visible = update(p, { reduced: true });
      assert.ok(camera.position.y >= -0.69);
      const eye = new Vector3(p.x, -0.4, p.z);
      for (let t = 0; t <= 20; t++) {
        const { x, y, z } = eye.clone().lerp(camera.position, t / 20);
        if (insideDesk(x, z, 0.04)) assert.ok(y < -0.185);
        for (const lx of [-0.608, 0.686])
          for (const lz of [-0.295, 0.427]) {
            assert.ok(Math.abs(x - lx) > 0.09 || Math.abs(z - lz) > 0.09);
          }
      }
      if (visible) assert.ok(camera.position.distanceTo(eye) > 0.48);
    }
  }
});

test("looking up across a desktop cannot place the camera underneath through wood", () => {
  const { camera, update } = cameraSetup();
  const p = createMotor(0.04, -0.55);
  p.pitch = 0.92;
  update(p);
  assert.ok(camera.position.y > 0.06);
  assert.ok(camera.position.z < 0.51);
});

function event(target, name, fields = {}) {
  target.dispatchEvent(Object.assign(new Event(name), fields));
}

test("drag, multitouch, capture loss, pointer lock and cleanup deliver deltas once", () => {
  const doc = Object.assign(new EventTarget(), {
    defaultView: new EventTarget(),
    pointerLockElement: null,
  });
  const captured = new Set();
  const canvas = Object.assign(new EventTarget(), {
    ownerDocument: doc,
    style: { touchAction: "pan-y" },
    hasPointerCapture: (id) => captured.has(id),
    setPointerCapture: (id) => captured.add(id),
    releasePointerCapture: (id) => captured.delete(id),
  });
  const received = [];
  const unbind = bindLook(canvas, (x, y) => received.push([x, y]));
  assert.equal(canvas.style.touchAction, "none");
  const pointer = (type, id, x = 10, y = 15) =>
    event(canvas, "pointer" + type, { pointerId: id, button: 0, clientX: x, clientY: y });
  pointer("move", 1);
  pointer("down", 2);
  pointer("down", 3);
  assert.deepEqual([...captured], [2]);
  pointer("move", 3, 40, 20);
  pointer("move", 2, 13, 11);
  pointer("up", 3);
  pointer("move", 2, 8, 19);
  pointer("cancel", 2);
  pointer("move", 2, 25, 25);
  pointer("down", 4);
  event(canvas, "lostpointercapture", { pointerId: 4 });
  pointer("move", 4, 30, 30);
  pointer("down", 5);
  event(doc.defaultView, "blur");
  pointer("move", 5, 30, 30);
  assert.deepEqual(received, [
    [3, -4],
    [-5, 8],
  ]);
  pointer("down", 6);
  doc.pointerLockElement = canvas;
  event(doc, "pointerlockchange");
  pointer("move", 6, 35, 40);
  event(doc, "mousemove", { movementX: 26, movementY: -12 });
  doc.pointerLockElement = null;
  event(doc, "pointerlockchange");
  pointer("move", 6, 45, 40);
  event(doc, "mousemove", { movementX: 55, movementY: 9 });
  pointer("down", 7);
  unbind();
  assert.equal(captured.size, 0);
  assert.equal(canvas.style.touchAction, "pan-y");
  pointer("down", 7);
  pointer("move", 7, 0, 0);
  doc.pointerLockElement = canvas;
  event(doc, "mousemove", { movementX: 22, movementY: 10 });
  assert.deepEqual(received, [
    [3, -4],
    [-5, 8],
    [26, -12],
  ]);
});
