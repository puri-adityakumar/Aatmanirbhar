import assert from "node:assert/strict";
import test from "node:test";
import { Ray, Vector3 } from "three";
import { createActor } from "../src/cast/index.js";
import { miraAt } from "../src/game/direction.ts";
import { start } from "../src/game/engine.ts";
import { insideDesk } from "../src/motion/room.ts";

const point = (bone, y = 0) => new Vector3(0, y, 0).applyMatrix4(bone.matrixWorld);
const close = (a, b) => assert.ok(a.distanceTo(b) < 1e-6, `${a.toArray()} vs ${b.toArray()}`);

function rig(kind) {
  const { root, update } = createActor(kind);
  const mesh = root.getObjectByName("Character");
  const joints = (name) => mesh.skeleton.bones.filter((bone) => bone.name === name);
  return {
    mesh,
    joints,
    hands: joints("Hand"),
    face: () => joints("Head")[0].getWorldDirection(new Vector3()),
    at(time, input, dt = 0) {
      root.position.set(input.x ?? 0, 0, input.z ?? 0);
      root.rotation.y = input.yaw ?? 0;
      update({ ...input, time, dt });
      root.updateMatrixWorld(true);
    },
  };
}

test("the menu speakers trade gestures and share a look at the laptop without sliding or snapping", () => {
  for (const [kind, stage, side, speaking] of [
    ["mira", { x: 0.87, z: -0.53, yaw: -1.07, lookYaw: -0.28 }, 1, 0],
    ["arun", { x: -0.83, z: -0.72, yaw: 1.23, lookYaw: 0.11 }, 0, 6],
  ]) {
    const r = rig(kind);
    const shoes = r.joints("Shoe");
    const arm = r.hands[side];
    let previous, feet, listening;
    for (let i = 0; i <= 12 * 60; i++) {
      const t = i / 60;
      const talking = t >= speaking && t < speaking + 3;
      r.at(t, { ...stage, menu: true, talking }, 1 / 60);
      const palm = point(arm, -76);
      feet ??= shoes.map((b) => point(b, -74));
      shoes.forEach((b, j) => close(point(b, -74), feet[j]));
      if (previous) assert.ok(previous.distanceTo(palm) < 0.04, `${kind} at ${t}`);
      previous = palm;
      for (const y of [-40, -80, -120, -150]) {
        const p = point(arm, y);
        if (p.y < 0.75 && p.y > 0.69) assert.ok(!insideDesk(p.x, p.z));
      }
      if (i === 12 || i === 372) assert.ok(talking ? palm.y > 1.04 : palm.y < 0.87);
      if (i === 234) assert.ok(r.face().y < -0.32);
      const response = (speaking === 0 ? 6 : 0) * 60;
      if (i === response + 37) listening = r.face();
      if (i === response + 53) assert.ok(r.face().y < listening.y - 0.1);
    }
  }
});

test("eyes acquire a new target before the head settles, independently for each actor", () => {
  const r = rig("mira");
  const other = rig("arun");
  const shader = { uniforms: {}, vertexShader: "", fragmentShader: "" };
  r.mesh.material.onBeforeCompile(shader);
  const gaze = shader.uniforms.castGaze.value;
  r.at(0, {});
  r.at(1 / 60, { lookYaw: 0.7 }, 1 / 60);
  assert.ok(gaze.x > 3 && r.face().x < 0.2);
  other.at(1, { lookYaw: -0.7 });
  assert.ok(gaze.x > 3);
  for (let i = 2; i <= 40; i++) r.at(i / 60, { lookYaw: 0.7 }, 1 / 60);
  assert.ok(Math.abs(gaze.x) < 0.05 && r.face().x > 0.55);
});

test("Arun winces with his hand fixed to his chest and stays still after collapse", () => {
  const r = rig("arun");
  const chest = { pose: "chest", chair: true };
  const hand = () => r.joints("Spine")[0].worldToLocal(point(r.hands[0]));
  r.at(0.1, chest);
  const neutral = r.face(),
    wrist = hand();
  const brow = r.joints("Brow")[0].position.y;
  r.at(1.2, chest);
  close(hand(), wrist);
  assert.ok(r.face().y < neutral.y - 0.12);
  assert.ok(r.joints("Brow")[0].position.y < brow - 3);
  assert.ok(r.joints("Eyelids")[0].scale.y < 0.6);
  r.at(2.7, chest);
  assert.equal(r.joints("Eyelids")[0].scale.y, 1);
  r.at(3, { pose: "supine" });
  const face = r.face();
  r.at(5.3, { pose: "supine", compression: 0.8, talking: true });
  close(r.face(), face);
  assert.equal(r.joints("Eyelids")[0].scale.y, 0.01);
  assert.equal(r.joints("Mouth")[0].scale.y, 0.18);
});

test("Mira follows the fall, looks up for help and eases the free arm in and out of dialogue", () => {
  const scene = start("arrest", "practice");
  const r = rig("mira");
  let previous;
  for (let i = 0; i <= 342; i++) {
    const t = (scene.elapsed = i / 60);
    r.at(t, { ...miraAt(scene), talking: t >= 4.1 && t < 5.1 }, 1 / 60);
    const palm = point(r.hands[1], -78);
    if (previous) assert.ok(previous.distanceTo(palm) < 0.045);
    previous = palm;
    if (i === 99) assert.ok(r.face().y < -0.58);
    if (i === 143) assert.ok(r.face().y > -0.28 && r.face().z > 0.89);
    if (i === 246) assert.ok(r.joints("Mouth")[0].scale.y > 0.3 && palm.y < 0.8);
    if (i === 270) assert.ok(palm.y > 0.97);
    if (i === 342) assert.ok(palm.y < 0.8);
  }
});

test("Mira gestures with the free hand while the phone stays against her ear", () => {
  const r = rig("mira");
  const call = { pose: "phone", menu: true };
  r.at(0.1, call);
  const phone = r.joints("Phone")[0];
  const ear = phone.position.clone(),
    hand = point(r.hands[1]);
  r.at(1.2, call);
  close(phone.position, ear);
  assert.ok(point(r.hands[1]).y > hand.y + 0.23);
  assert.ok(r.joints("Mouth")[0].scale.y > 0.4);
  r.at(3.5, call);
  close(phone.position, ear);
  assert.equal(r.joints("Mouth")[0].scale.y, 0.18);
});

test("Mira can look up at the rescuer with both hands resting outside the kurta", () => {
  const r = rig("mira");
  const { mesh } = r;
  const { index, attributes } = mesh.geometry;
  const skirt = r.joints("Kurta")[0].slot;
  const ray = new Ray(new Vector3(), new Vector3(0, 0, -1));
  const hit = new Vector3();
  for (const pose of ["kneel", "standby"]) {
    const data = { pose, menu: pose === "kneel", lookPitch: pose === "kneel" ? 0.44 : 0 };
    r.at(0, data);
    const anchors = r.hands.map((b) => point(b)),
      down = r.face();
    r.at(2, data);
    assert.ok(r.face().y > down.y + 0.4);
    r.hands.forEach((hand, side) => {
      close(point(hand), anchors[side]);
      // Compare each palm to the actual skinned fabric, in millimetres.
      const palm = mesh.worldToLocal(point(hand, -65));
      ray.origin.set(palm.x, palm.y, 1000);
      let front = -Infinity;
      const vertex = (i) => mesh.getVertexPosition(index.getX(i), new Vector3());
      for (let i = 0; i < index.count; i += 3) {
        if (attributes.skinIndex.getX(index.getX(i)) !== skirt) continue;
        if (ray.intersectTriangle(vertex(i), vertex(i + 1), vertex(i + 2), false, hit))
          front = Math.max(front, hit.z);
      }
      assert.ok(palm.z - front > 15 && palm.z - front < 57);
    });
  }
});

test("reduced motion freezes incidental gestures while compression depth remains input-driven", () => {
  const r = rig("player");
  r.at(0, { reduced: true });
  const hand = point(r.hands[1]),
    face = r.face();
  r.at(2.1, { reduced: true });
  close(point(r.hands[1]), hand);
  close(r.face(), face);
  r.at(3, { pose: "compress", amount: 0, reduced: true });
  const upper = point(r.hands[0]);
  r.at(4, { pose: "compress", amount: 1, reduced: true });
  close(point(r.hands[0]), upper.add(new Vector3(0, -0.044, 0)));
});
