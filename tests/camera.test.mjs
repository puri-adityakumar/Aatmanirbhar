import test from "node:test";
import assert from "node:assert/strict";
import { Box3, PerspectiveCamera, Ray, Vector3 } from "three";
import { advance, idle, patient, start } from "../src/game/engine.ts";
import { obstaclesForActors } from "../src/game/direction.ts";
import { createCameraRig, createMotor, insideDesk } from "../src/motion/index.ts";
import { fixtures, legs } from "../src/motion/room.ts";
import { framing } from "../src/motion/shot.js";

// Exercise the same shoulder offset, moving actors and patient as the game.
function trajectory(story, fps, aspect, forward, check) {
  const run = start(story, "practice");
  const camera = new PerspectiveCamera(35, aspect, 0.1, 15);
  const shot = framing(camera);
  const prefs = { view: "third", reduced: false };
  const dt = 1 / fps;
  shot.frame(run, false, 0, prefs, 0);
  for (let frame = 1; frame <= 1.8 * fps; frame++) {
    const input = { ...idle(), forward, crouch: story === "quake" && frame === 1 };
    advance(run, input, dt, obstaclesForActors(run));
    const previous = camera.position.clone();
    const visible = shot.frame(run, false, dt, prefs, run.elapsed);
    const label = `${story} at ${fps} Hz, frame ${frame}, aspect ${aspect}, forward ${forward}`;
    assert.ok(visible, `Player disappeared in ${label}`);
    check(camera.position, camera.position.distanceTo(previous) / dt, label);
  }
  return { camera, motor: run.motor };
}

test("walking past the patient keeps the shoulder camera steady", () => {
  for (const fps of [30, 60, 120]) {
    for (const aspect of [16 / 9, 9 / 16]) {
      const { motor } = trajectory("pain", fps, aspect, 1, (_, speed, label) => {
        assert.ok(speed < 3, `Camera moved at ${speed} m/s in ${label}`);
      });
      assert.ok(motor.z < patient.z, "walked around the patient");
    }
  }
});

test("the camera clears the rear workstation smoothly while dropping and crawling", () => {
  const rear = fixtures.find((box) => box.front > 2);
  for (const fps of [30, 60, 120]) {
    for (const aspect of [16 / 9, 9 / 16]) {
      for (const forward of [0, 1]) {
        const { camera, motor } = trajectory("quake", fps, aspect, forward, (pos, speed, label) => {
          assert.ok(speed < 11, `Camera moved at ${speed} m/s in ${label}`);
          assert.ok(pos.z <= rear.front - 0.064 || pos.y >= rear.top + 0.064, label);
        });
        assert.ok(camera.position.y < -0.21, "settled at crawl height");
        if (forward) {
          assert.ok(insideDesk(motor.x, motor.z));
          assert.ok(camera.position.z - motor.z > 1, "the arm extends again in open space");
        }
      }
    }
  }
});

test("first-person crouching and rising ease in and out, including a mid-drop view change", () => {
  for (const fps of [30, 60, 120]) {
    const camera = new PerspectiveCamera();
    const rig = createCameraRig(camera);
    const first = { view: "first", reduced: false };
    // Against the back wall the shoulder camera retracts to eye level.
    const p = createMotor(1.6, 3.295);
    rig.update(p, 0, first);
    for (const crouched of [true, false]) {
      p.crouched = crouched;
      for (let i = 0; i < fps / 2; i++) {
        const y = camera.position.y;
        rig.update(p, 1 / fps, first);
        const speed = (camera.position.y - y) * fps * (crouched ? -1 : 1);
        assert.ok(speed >= 0 && speed < (crouched ? 6 : 8), `Vertical speed ${speed} at ${fps} Hz`);
        if (crouched && i === fps / 10) {
          const midDrop = camera.position.y;
          assert.equal(rig.update(p, 0, { ...first, view: "third" }), 0);
          assert.equal(camera.position.y, midDrop);
        }
      }
      assert.ok(Math.abs(camera.position.y - (crouched ? -0.4 : 0.82)) < 1e-8);
    }
  }
});

test("turning beside the desk eases the arm in before a post crosses the view", () => {
  const posts = legs.map(({ left, right, front, back }) =>
    new Box3(new Vector3(left, -0.75, front), new Vector3(right, 0, back)).expandByScalar(0.065),
  );
  const arm = new Ray();
  const hit = new Vector3();
  for (const fps of [30, 60, 120]) {
    for (const aspect of [16 / 9, 9 / 16]) {
      const camera = new PerspectiveCamera(35, aspect);
      const rig = createCameraRig(camera);
      const p = createMotor(1.2, 0.5);
      p.crouched = true;
      const options = { view: "third", reduced: false };
      rig.update(p, 0, options);
      arm.origin.set(p.x, -0.4, p.z);
      for (let i = 0; i < 2.8 * fps; i++) {
        const previous = camera.position.clone();
        p.yaw += 2.25 / fps;
        rig.update(p, 1 / fps, options);
        const speed = camera.position.distanceTo(previous) * fps;
        assert.ok(speed < 13, `Camera moved at ${speed} m/s at ${fps} Hz`);
        arm.direction.subVectors(camera.position, arm.origin).normalize();
        const length = arm.origin.distanceTo(camera.position);
        for (const post of posts) {
          if (arm.intersectBox(post, hit)) assert.ok(arm.origin.distanceTo(hit) >= length - 1e-8);
        }
      }
      assert.ok(camera.position.distanceTo(arm.origin) > 1, "returns to a clear shoulder view");
    }
  }
});

test("at a padded box corner only an arm pointing toward the actor retracts", () => {
  const camera = new PerspectiveCamera();
  const rig = createCameraRig(camera);
  const p = createMotor(1.5, 1);
  const npc = { x: 1.77, z: 1.27, radius: 0.22 };
  const options = { view: "third", reduced: true, obstacles: [npc] };
  // Inside the padded square corner, just outside the circular body.
  p.yaw = Math.PI;
  assert.equal(rig.update(p, 0, options), 1);
  p.yaw = 0;
  assert.equal(rig.update(p, 0, options), 0);
  assert.equal(camera.position.z, p.z);
});
