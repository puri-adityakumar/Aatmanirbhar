import { MathUtils, Vector3 } from "three";

const { sin, PI, sqrt } = Math;
const { smoothstep } = MathUtils;
const pad = 0xe0a180,
  nail = 0xd59884;

// Local -Y points to the fingertips, +Z toward the thumb. The index stays
// on the hand for pointing while the other digits share the curl pivot.
export function sculptHand(g, hand, finger, side, skin, scale) {
  const { loft, patch } = g;
  g.finishFor(nail, 0.46, 0.35);
  const s = side;
  loft(
    hand,
    skin,
    [
      [-89, 3, 28],
      [-84, 9, 37],
      [-78, 13, 40],
      [-71, 14, 41],
      [-59, 16, 41],
      [-42, 18, 39],
      [-27, 20, 36],
      [-14, 21, 31],
      [-3, 22, 27],
      [8, 21, 25],
      [19, 17, 20],
      [26, 2, 3],
    ],
    24,
    (p, x, z, i) => {
      const distal = 1 - smoothstep(i, 2, 7);
      const dorsal = s * x;
      const lobe = sin(2 * PI * (z + 1)) ** 2;
      // Finger webs, raised knuckles and the two muscular pads on the palm.
      p.y += distal * (6 * z * z - 2 * z - 3 * lobe);
      if (dorsal > 0) p.x += s * distal * (lobe - 0.35) * 2.5;
      else p.x -= s * (2 - 3 * Math.cos(z * 5)) * (1 - distal) * Math.max(0, -x * s);
      const wrist = 1 - smoothstep(p.y, -41, 0);
      p.multiplyScalar(scale);
      return [1 - 0.19 * distal * (1 - lobe), pad, 0.32 * wrist * Math.max(0, -dorsal)];
    },
    0.82,
    true,
  );

  finger.position.y = -72 * scale;
  function digit(index, z, length, radius) {
    const thumb = index === 4;
    const bone = index === 0 || thumb ? hand : finger;
    const base = thumb ? 15 : index === 0 ? 67 : -5;
    function axis(t) {
      const bend = thumb ? 3 + 20 * t : (index === 0 ? 7 : 11 + 1.8 * index) * t * t;
      const spread = thumb ? 25 * sin(t * 2.23) : (1.48 - index) * 2.2 * t;
      return [s * (1.5 - bend), -(base + t * length), z + spread];
    }
    // The radii widen at each interphalangeal joint, tapering again into
    // the distal pad. Each nail uses the same last four cross sections.
    const shape = [
      [1, 0.04],
      [0.98, 0.48],
      [0.95, 0.7],
      [0.89, 0.8],
      [0.82, 0.81],
      [0.78, 0.84],
      [0.73, 0.9],
      [0.68, 0.86],
      [0.52, 0.93],
      [0.46, 1],
      [0.39, 0.96],
      [0.24, thumb ? 1.18 : 1],
      [0.09, thumb ? 1.37 : 1.09],
      [0, thumb ? 0.83 : 0.91],
    ];
    const rows = shape.map(([t, r]) => {
      const [x, y, z] = axis(t);
      return [y, radius * r, radius * r, z, x];
    });
    loft(
      bone,
      skin,
      rows,
      8,
      (p, x, z, i) => {
        const palm = Math.max(0, -x * s);
        const crease = i === 6 || i === 9 ? palm : 0;
        p.x += s * crease;
        p.multiplyScalar(scale);
        return [1 - 0.22 * crease - 0.08 * z * z, pad, 0.12 + 0.33 * palm];
      },
      1,
      true,
    );
    patch(
      bone,
      nail,
      4,
      3,
      (u, v, i, j) => {
        const [t, r] = shape[5 - j];
        const [x, y, z] = axis(t);
        const width = (u * 2 - 1) * [0.32, 0.52, 0.53, 0.39][j];
        const depth = sqrt(r * r - width * width) * radius + 0.32;
        return [
          (x + s * depth) * scale,
          y * scale,
          (z + radius * width) * scale,
          [0.84 + 0.15 * v, skin, 0.34],
        ];
      },
      { reverse: s < 0 },
    );
  }

  digit(0, 29, 91, 10.35);
  digit(1, 9, 99, 10.1);
  digit(2, -10.5, 93, 9.6);
  digit(3, -29, 76, 8.7);
  digit(4, 23, 78, 12.2);
}

// Independent hand and forearm rotations can expose the rounded ends of both
// surfaces. Ease their normals into a common cylindrical wrist at that overlap.
export function softenWrists(geometry, sides) {
  const { normal, position, skinIndex } = geometry.attributes;
  const radial = new Vector3(),
    n = new Vector3();
  const [a, b] = sides;
  for (let i = 0; i < position.count; i++) {
    const slot = skinIndex.getX(i);
    const hand = slot === a.hand.slot || slot === b.hand.slot;
    if (!hand && slot !== a.fore.slot && slot !== b.fore.slot) continue;
    const y = position.getY(i);
    const blend = hand ? smoothstep(y, -36, -5) : 1 - smoothstep(y, -274, -248);
    if (!blend) continue;
    radial.set(position.getX(i), 0, position.getZ(i)).normalize();
    n.fromBufferAttribute(normal, i)
      .lerp(radial, 0.92 * blend)
      .normalize();
    normal.setXYZ(i, n.x, n.y, n.z);
  }
}
