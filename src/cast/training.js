import { MathUtils } from "three";

// Optional torso insert for the training scene. The shirt and insert are
// mutually exclusive. The leads are drawn by the scene in actor space.
export function trainingInsert(g, torso) {
  const { joint, loft, oval } = g;
  const insert = joint("Training torso", torso);
  const profile = [
    [4, 151, 100, 0],
    [76, 165, 115, 0],
    [184, 167, 110, 0],
    [263, 180, 117, 6],
    [350, 192, 128, 12],
    [418, 201, 117, 5],
    [461, 208, 109, 0],
    [486, 185, 96, 0],
    [510, 135, 76, 0],
    [527, 57, 55, 0],
  ];
  loft(insert, 0xd59b72, profile, 48);

  // Wrap the outlines along the same cross-sections as the training shell.
  // Snap positions are measured from the centre of the insert's base.
  const pads = [];
  function pad(x, y, z, angle, accent) {
    const root = joint("Pad", insert);
    pads.push(root);
    for (const [offset, r, col] of [
      [2, 1, 0x234452],
      [4, 0.94, 0xfff6d9],
      [6, 0.76, 0xc5d6cc],
    ]) {
      loft(
        root,
        col,
        [
          [-61, 1, 1],
          [-61, 30, 1],
          [-58, 40, 1],
          [-50, 45, 1],
          [-25, 45, 1],
          [0, 45, 1],
          [25, 45, 1],
          [50, 45, 1],
          [58, 40, 1],
          [61, 30, 1],
          [61, 1, 1],
        ],
        24,
        (p) => {
          p.y = y + p.y * r;
          const i = profile.findIndex((row) => row[0] >= p.y);
          const lo = profile[i - 1],
            hi = profile[i];
          const f = (p.y - lo[0]) / (hi[0] - lo[0]);
          const radius = (j) => MathUtils.lerp(lo[j], hi[j], f);
          const t = angle + (p.x * r) / 167,
            gap = offset + p.z;
          p.set((radius(1) + gap) * Math.sin(t), p.y, (radius(2) + gap) * Math.cos(t) + radius(3));
        },
        0.44,
      );
    }
    const snap = joint("Pad connector", root);
    snap.position.set(x, y, z);
    snap.rotation.y = angle * 0.76;
    oval(snap, accent, 0, 0, -11, 18, 18, 9);
    oval(snap, 0x273840, 0, 0, -4, 11, 11, 6);
  }
  pad(-104, 418, 121, -0.53, 0xf29a2d);
  pad(170, 263, 83, 1.02, 0x378aaa);
  insert.userData.pads = pads;
  return insert;
}
