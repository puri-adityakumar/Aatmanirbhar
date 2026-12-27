import test from "node:test";
import assert from "node:assert/strict";
import { Frustum, Matrix4, PerspectiveCamera, Vector3 } from "three";
import { createActor } from "../src/cast/index.js";
import { arunAt, miraAt } from "../src/game/direction.ts";
import { start } from "../src/game/engine.ts";
import { createCameraRig } from "../src/motion/camera.ts";

test("the actor bounds contain the skinned vertices throughout extended poses", () => {
  const point = new Vector3();
  for (const [kind, poses] of [
    ["mira", ["idle", "phone", "walk", "point", "carryWalk", "carry", "apply", "clear"]],
    ["arun", ["chest", "rest", "collapse", "supine", "brace", "crawl", "shelter"]],
    ["player", ["run", "crouch", "crawl", "shelter", "compress"]],
    ["medic", ["walk", "kneel", "check", "compress", "standby"]],
  ]) {
    const { root, update } = createActor(kind);
    const mesh = root.getObjectByName("Character");
    assert.ok(mesh.boundingSphere);
    for (const pose of poses) {
      for (const phase of [0, 0.25, 0.5, 0.75, 1]) {
        update({
          pose,
          phase,
          amount: phase,
          speed: pose === "run" ? 3.35 : 1.85,
          padStep: 3 * phase,
          handSide: phase < 0.5 ? -1 : 1,
          postX: pose === "shelter" ? 1150 : 490,
          postZ: 520,
        });
        root.updateMatrixWorld(true);
        for (let i = 0; i < mesh.geometry.attributes.position.count; i++) {
          mesh.getVertexPosition(i, point);
          if (!mesh.boundingSphere.containsPoint(point))
            assert.fail(`${kind} ${pose} at ${phase} exceeds its bounds at vertex ${i}`);
        }
      }
    }
  }
});

test("turning away from the desk culls both actors in the opening shot", () => {
  const run = start("quake", "practice");
  const camera = new PerspectiveCamera(58, 844 / 390, 0.012, 20);
  const rig = createCameraRig(camera);
  const actors = [
    ["mira", miraAt(run)],
    ["arun", arunAt(run)],
  ].map(([kind, data]) => {
    const { root, update } = createActor(kind);
    root.position.set(data.x, -0.75, data.z);
    root.rotation.y = data.yaw;
    update(data);
    root.updateMatrixWorld(true);
    return root.getObjectByName("Character");
  });
  for (const yaw of [0, Math.PI]) {
    run.motor.yaw = yaw;
    rig.update(run.motor, 0, { view: "first", reduced: true });
    camera.updateMatrixWorld();
    const frustum = new Frustum().setFromProjectionMatrix(
      new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    );
    for (const actor of actors) {
      assert.ok(actor.frustumCulled);
      assert.equal(actor.intersectsFrustum(frustum), yaw === 0);
    }
  }
});
