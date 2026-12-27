import test from "node:test";
import assert from "node:assert/strict";
import { PerspectiveCamera } from "three";
import { advance, idle, patient, start } from "../src/game/engine.ts";
import { obstaclesForActors } from "../src/game/direction.ts";
import { createCameraRig, createMotor, insideDesk } from "../src/motion/index.ts";
import { fixtures } from "../src/motion/room.ts";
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
