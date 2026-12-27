import test from "node:test";
import assert from "node:assert/strict";
import {
  initial,
  nearDesk,
  covered,
  holdTime,
  move,
  neutral,
  toggleCrouch,
  room,
} from "../src/drill.ts";
const walk = (p, seconds, input = { forward: 1 }) =>
  move(p, { ...neutral(), ...input }, seconds);
function shelter(mode) {
  const p = initial(mode, "play");
  walk(p, 1);
  assert(nearDesk(p));
  assert(!covered(p));
  assert(p.z > 0.65);
  toggleCrouch(p);
  walk(p, 0.55);
  assert(covered(p));
  return p;
}
for (const mode of ["practice", "simulation"]) {
  test(
    mode + " needs movement, crouching, real cover and sustained grip",
    () => {
      const p = shelter(mode);
      walk(p, holdTime - 0.1, { grip: true });
      assert.equal(p.phase, "play");
      walk(p, 0.12, { grip: true });
      assert.equal(p.phase, "review");
      assert.deepEqual(
        p.history.map((e) => e.action),
        ["drop", "cover", "hold"],
      );
      assert(p.passed);
    },
  );
  test(
    mode +
      " detects approaching the exit without triggering on a sideways pass",
    () => {
      const p = initial(mode, "play");
      walk(p, 1.04, { side: -1 });
      assert(!p.history.length);
      walk(p, 2, { forward: 1, sprint: true });
      assert.equal(p.history[0].action, "doorway");
      assert.equal(p.phase, mode === "practice" ? "play" : "review");
      assert(p.z >= room.front);
    },
  );
  test(mode + " detects the window by position, not direction of gaze", () => {
    const p = initial(mode, "play");
    p.yaw = Math.PI / 2;
    walk(p, 2);
    assert.equal(p.history.length, 1);
    assert.equal(p.history[0].action, "window");
    assert(p.x < room.right);
  });
  test(mode + " counts early release and resets grip time", () => {
    const p = shelter(mode);
    walk(p, 1, { grip: true });
    walk(p, 0.1, {});
    assert.equal(p.grip, 0);
    assert.equal(p.history.at(-1).action, "release");
    assert.equal(p.phase, mode === "practice" ? "play" : "review");
  });
}
test("No standing through the desktop and no gripping from across the room", () => {
  const p = shelter("practice");
  toggleCrouch(p);
  assert(p.crouched);
  assert.equal(p.warning, "stand");
  walk(p, 0.75, { forward: -1 });
  assert.equal(p.warning, "leave");
  walk(p, 5, { grip: true });
  assert.equal(p.grip, 0);
  assert(!p.passed);
});
test("Crossing into the desk from the side only works while low", () => {
  const p = initial("practice", "play");
  walk(p, 0.65, { side: 1 });
  walk(p, 1.11);
  walk(p, 0.45, { side: -1 });
  assert(p.x > 0.89);
  toggleCrouch(p);
  walk(p, 0.9, { side: -1 });
  assert(covered(p));
});
test("Diagonal speed is capped and menus ignore inputs", () => {
  const p = initial();
  walk(p, 1);
  toggleCrouch(p);
  assert.deepEqual(p, initial());
  p.phase = "play";
  walk(p, 0.25, { side: 1, forward: 1 });
  assert(Math.abs(Math.hypot(p.x - 0.04, p.z - 2.14) - 1.85 * 0.25) < 1e-6);
});
test("Continuing the same movement stops under the desk. Backing out counts as leaving cover.", () => {
  const p = shelter("simulation");
  walk(p, 2);
  assert(covered(p));
  walk(p, 0.3, { forward: -1 });
  assert.equal(p.phase, "review");
  assert.equal(p.history.at(-1).action, "leave");
});
test("Turning the view changes forward movement without recording a decision", () => {
  const p = initial("practice", "play");
  walk(p, Math.PI / 4, { turn: 1 });
  assert.equal(p.history.length, 0);
  walk(p, 0.25);
  assert(p.x > 0.45);
  assert.equal(p.z, 2.14);
});
