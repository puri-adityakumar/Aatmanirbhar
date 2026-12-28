import test from "node:test";
import assert from "node:assert/strict";
import { Box3, Ray, Vector3 } from "three";
import { cameraClearance } from "../src/field/camera.ts";

const point = new Vector3();
const ray = new Ray(new Vector3(), new Vector3(0, 0, 1));
const barrier = (x, z) => new Box3(new Vector3(x, -1, z), new Vector3(x + 0.2, 1, z + 0.007));

test("a camera can never extend through a thin obstacle or out of an enclosed origin", () => {
  assert.equal(cameraClearance(ray, barrier(-0.1, 0.1), 0, point), 0);
  assert.equal(cameraClearance(ray, barrier(-0.1, -0.002), 2, point), 0);
  assert.equal(cameraClearance(ray, barrier(-0.1, 0.722), 2, point), 0.722);
  assert.equal(cameraClearance(ray, barrier(-0.1, 2.4), 2, point), 2);
  assert.equal(cameraClearance(ray, barrier(-0.1, -1), 2, point), 2);
});

test("the shoulder view starts retracting before the sight line hits the post", () => {
  let reach = 2;
  for (let i = 40; i >= 0; i--) {
    const next = cameraClearance(ray, barrier(i / 50, 1), 2, point);
    assert.ok(next <= reach && reach - next < 0.075);
    reach = next;
  }
  assert.equal(reach, 1);
});
