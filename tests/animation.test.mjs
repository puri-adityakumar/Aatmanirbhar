import test from "node:test";
import assert from "node:assert/strict";
import { Vector3 } from "three";
import { createActor } from "../src/cast/index.js";
import { advance, idle, patient, start, deviceTime } from "../src/game/engine.ts";
import { arunAt, medicAt, miraAt, playerAt, obstaclesForActors } from "../src/game/direction.ts";

const dt = 1 / 60;
const point = (bone, x = 0, y = 0, z = 0) => new Vector3(x, y, z).applyMatrix4(bone.matrixWorld);
const close = (a, b, tolerance = 1e-6) =>
  assert.ok(a.distanceTo(b) < tolerance, `${a.toArray()} should meet ${b.toArray()}`);

function rig(kind) {
  const { root, update } = createActor(kind);
  const bones = root.getObjectByName("Character").skeleton.bones;
  return {
    at(data, time = 0, step = 0) {
      root.position.set(data.x ?? 0, 0, data.z ?? 0);
      root.rotation.y = data.yaw ?? 0;
      update({ ...data, time, dt: step });
      root.updateMatrixWorld(true);
    },
    joints: (name) => bones.filter((b) => b.name === name),
  };
}

test("a planted heel, sole or toe stays still over the motor's stride", () => {
  const { at, joints } = rig("player");
  for (const [pose, speed, stride, stance] of [
    ["walk", 1.16, 1.55, 0.52],
    ["walk", 1.85, 1.55, 0.52],
    ["run", 3.35, 2.075, 0.38],
  ]) {
    for (const [i, shoe] of joints("Shoe").entries()) {
      for (const [start, pivot] of [
        [0, -69],
        [0.11, 0],
        [stance - 0.12, 187],
      ]) {
        let anchor;
        for (let n = 0; n < 8; n++) {
          const phase = start + (i ? 0 : 0.5) + n * 0.01;
          at({ pose, speed, phase, z: stride * phase });
          const sole = point(shoe, 0, -74, pivot);
          assert.ok(Math.abs(sole.y) < 0.001);
          anchor ??= sole;
          close(sole, anchor);
        }
      }
    }
  }
});

test("a crawl plants a palm and the opposite knee, then transfers weight", () => {
  const { at, joints } = rig("player");
  for (const [i, palm] of joints("Hand").entries()) {
    const knee = joints("Shin")[1 - i];
    const phase = i * 0.5;
    at({ pose: "crawl", phase });
    const hand = point(palm),
      leg = point(knee);
    at({ pose: "crawl", phase: phase + 0.4, z: 0.4 * 0.85 });
    close(point(palm), hand);
    close(point(knee), leg);
    at({ pose: "crawl", phase: phase + 0.75 });
    assert.ok(point(palm).y > hand.y + 0.05 && point(knee).y > leg.y + 0.02);
  }
});

test("desk hold reaches a real post with the near palm and covers the head with the other", () => {
  const r = start("quake", "practice");
  const player = rig("player");
  for (let frame = 0; frame < 460; frame++) {
    advance(
      r,
      { ...idle(), crouch: frame === 200, forward: frame > 200 ? 1 : 0, use: frame > 360 },
      dt,
      obstaclesForActors(r),
    );
    player.at(playerAt(r), r.elapsed, dt);
  }
  assert.ok(r.grip);
  const post = new Vector3(r.gripLeg.x, 0.298, r.gripLeg.z);
  const hands = player.joints("Hand");
  const near = point(hands[r.gripLeg.side > 0 ? 0 : 1], 0, -48);
  const far = point(hands[r.gripLeg.side > 0 ? 1 : 0], 0, -82);
  assert.ok(Math.abs(near.distanceTo(post) - 0.062) < 0.005);
  const head = player.joints("Head")[0];
  assert.ok(far.distanceTo(point(head, 0, 65, -105)) < 0.085);
  assert.ok(far.y < 0.62);
});

test("Arun sits onto the chair with both shoes planted", () => {
  const r = start("pain", "practice");
  const { at, joints } = rig("arun");
  r.restAt = 2;
  r.elapsed = r.restAt;
  at(arunAt(r), r.elapsed);
  const feet = joints("Shoe").map((b) => point(b));
  for (let n = 1; n <= 30; n++) {
    r.elapsed += dt;
    at(arunAt(r), r.elapsed, dt);
    joints("Shoe").forEach((b, i) => close(point(b), feet[i]));
  }
  assert.ok(Math.abs(point(joints("Hips")[0]).y - 0.554) < 0.001);
});

test("the stumble lands hips before shoulders and settles into the CPR frame", () => {
  const { at, joints } = rig("arun");
  const r = start("arrest", "practice");
  const head = joints("Head")[0];
  for (let n = 0; n <= 99; n++) {
    r.elapsed = n * dt;
    at(arunAt(r), r.elapsed, dt);
    for (const b of [...joints("Sleeve"), ...joints("Forearm")]) {
      assert.ok(Math.abs(b.scale.y - 1) < 0.035);
    }
    if (n === 79) {
      assert.ok(point(joints("Hips")[0]).y < 0.125);
      assert.ok(point(head).y > 0.35);
    }
  }
  const rest = point(head);
  at({ ...arunAt(r), pose: "supine", pads: true });
  close(point(head), rest);
  const anchors = joints("Pad connector").map((b) => point(b));
  at({ ...arunAt(r), pose: "supine", compression: 1, pads: true });
  joints("Pad connector").forEach((b, i) => close(point(b), anchors[i]));
  for (const bone of joints("Chest")) assert.equal(bone.position.z, -44);
});

test("Mira keeps both hands on the moving AED and reaches the two pad locations from either side", () => {
  const { at, joints } = rig("mira");
  const r = start("arrest", "practice");
  r.fetchAt = r.signalAt = 0;
  r.padsAt = deviceTime;
  for (r.kneeSide of [-1, 1]) {
    for (r.elapsed = 6.6; r.elapsed < 8; r.elapsed += 0.08) {
      const a = miraAt(r);
      at(a, r.elapsed);
      const caseCenter = new Vector3(
        a.x + 0.312 * Math.sin(a.yaw),
        1.105 + 0.018 * Math.sin(4 * Math.PI * a.phase),
        a.z + 0.312 * Math.cos(a.yaw),
      );
      const [l, h] = joints("Hand").map((b) => point(b, 0, -61));
      close(l.clone().lerp(h, 0.5), caseCenter, 0.031);
      assert.ok(Math.abs(l.distanceTo(h) - 0.278) < 0.003);
    }
    for (const [time, x, y, z] of [
      [1.05, -0.104, 0.238, -0.065],
      [2.27, 0.17, 0.2, 0.09],
    ]) {
      r.elapsed = deviceTime + time;
      at(miraAt(r), r.elapsed);
      const snap = new Vector3(patient.x + x, y, patient.z + z);
      assert.ok(joints("Hand").some((b) => point(b, 0, -72).distanceTo(snap) < 0.026));
    }
  }
});

test("the AED turn pivots around alternate stationary shoes", () => {
  const { at, joints } = rig("mira");
  const r = start("arrest", "practice");
  r.signalAt = r.fetchAt = 0;
  for (const [start, index] of [
    [5.61, 0],
    [5.91, 1],
    [6.06, 0],
    [6.3, 1],
  ]) {
    const shoe = joints("Shoe")[index];
    r.elapsed = start;
    at(miraAt(r), start);
    const toe = point(shoe, 0, -74, 187);
    r.elapsed += 0.08;
    at(miraAt(r), r.elapsed);
    close(point(shoe, 0, -74, 187), toe);
  }
});

test("the responder's hands follow the patient's compression after handover", () => {
  const { at, joints } = rig("medic");
  const r = start("arrest", "practice");
  Object.assign(r, { responderAt: 0, entered: 3, stage: "handover" });
  for (r.kneeSide of [-1, 1]) {
    for (r.elapsed = 3.65; r.elapsed < 4.7; r.elapsed += dt) {
      const responder = medicAt(r);
      at(responder, r.elapsed, dt);
      const expectedY = 0.281 - 0.044 * arunAt(r).compression;
      const [lower, upper] = joints("Hand").map((hand) => point(hand));
      assert.ok(Math.abs(lower.y - expectedY) < 0.0001);
      assert.ok(Math.abs(upper.y - expectedY - 0.04) < 0.0001);
      close(
        lower.clone().lerp(upper, 0.5),
        new Vector3(patient.x, expectedY + 0.02, patient.z),
        0.008,
      );
    }
  }
});

test("sleeves and forearms keep their bend plane through the call, the walk and the quake", () => {
  const { at, joints } = rig("mira");
  const arms = [...joints("Sleeve"), ...joints("Forearm")];
  for (const story of ["arrest", "quake"]) {
    const r = start(story, "practice");
    if (story === "arrest") {
      r.miraCalled = true;
      r.signalAt = r.fetchAt = 2;
    }
    at(miraAt(r));
    for (let i = 1; i < 600; i++) {
      const previous = arms.map((b) => b.quaternion.clone());
      r.elapsed = i * dt;
      at(miraAt(r), r.elapsed, dt);
      arms.forEach((b, j) =>
        assert.ok(
          previous[j].angleTo(b.quaternion) < 1,
          `${story} ${b.name} flipped at ${r.elapsed}`,
        ),
      );
    }
  }
});
