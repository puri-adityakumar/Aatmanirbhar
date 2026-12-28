import * as T from "three";
import { fittings, seeded } from "../../environment/build.js";

type Kit = ReturnType<typeof fittings>;

// A small, three-wheeled auto with a canvas hood, an open passenger bay,
// inset windscreen, mirrors, and one front wheel below the flood surface.
function auto(scene: T.Scene, material: T.Material) {
  const body = new T.Group();
  body.position.set(-2.36, -0.86, -2.15);
  body.rotation.set(-0.035, 0.46, -0.06);
  scene.add(body);
  const { box, drum, rod, finish } = fittings(body, material, true, true);
  const yellow = 0xffb31c,
    green = 0x167f57,
    rubber = 0x1d272d,
    trim = 0xc0cbbe;
  box(green, 1.29, 0.28, 2.42, 0, 0.49, 0);
  box(green, 1.3, 0.86, 0.57, 0, 0.69, -0.91);
  box(rubber, 1.21, 0.2, 0.58, 0, 0.82, -0.63);
  box(rubber, 1.24, 0.47, 0.15, 0, 1.07, -0.95);
  box(rubber, 1.32, 0.73, 0.12, 0, 1.43, -1.13);
  box(rubber, 1.41, 0.16, 2.24, 0, 1.81, -0.12);
  box(rubber, 1.15, 0.11, 2.14, 0, 1.91, -0.12);
  box(green, 1.14, 0.55, 0.43, 0, 0.83, 1.01);
  box(yellow, 1.17, 0.14, 0.12, 0, 1.1, 1.21);
  box(yellow, 1.29, 0.16, 0.17, 0, 1.77, 1.01);
  box(0x334957, 1.14, 0.61, 0.045, 0, 1.42, 1.125, [-0.33, 0, 0]);
  box(0x7b999e, 1.07, 0.09, 0.048, 0, 1.55, 1.085, [-0.33, 0, 0]);
  rod(rubber, 0.014, [-0.39, 1.16, 1.26], [0.31, 1.38, 1.18]);
  box(yellow, 0.33, 0.11, 0.03, 0, 0.88, 1.25);
  box(0x242b2c, 0.22, 0.018, 0.03, 0, 0.88, 1.27);
  drum(rubber, 0.27, 0.16, 0, 0.28, 1.27, [0, 0, Math.PI / 2]);
  for (const side of [-1, 1]) {
    const x = side * 0.57;
    rod(yellow, 0.052, [x, 1.08, 1.23], [x, 1.8, 1]);
    rod(rubber, 0.04, [x, 0.5, -0.2], [x, 1.8, -0.2]);
    box(rubber, 0.08, 0.74, 0.51, side * 0.63, 1.42, -0.95);
    box(green, 0.077, 0.48, 0.66, x, 0.82, 0.86);
    box(yellow, 0.084, 0.06, 0.69, x, 1.04, 0.86);
    rod(trim, 0.015, [x, 1.2, 1.16], [x * 1.34, 1.42, 1.13]);
    box(rubber, 0.12, 0.17, 0.054, x * 1.34, 1.42, 1.13);
    drum(trim, 0.132, 0.06, x * 0.71, 0.87, 1.25, [Math.PI / 2, 0, 0]);
    drum(0xffefc6, 0.103, 0.066, x * 0.71, 0.87, 1.26, [Math.PI / 2, 0, 0]);
    drum(rubber, 0.26, 0.16, x, 0.28, -0.8, [0, 0, Math.PI / 2]);
  }
  finish();
}

function palms(scene: T.Scene, kit: Kit) {
  const points: number[] = [],
    colors: number[] = [];
  const rand = seeded(219);
  for (const [x, z, h] of [
    [-7.5, -8, 8.2],
    [-8, 11, 6.8],
    [0.5, -18, 9.3],
    [10, -6, 9.3],
    [-5, -21, 12],
  ]) {
    kit.rod(0x685544, 0.16, [x - 0.72, -1, z], [x, h, z]);
    for (let j = 0; j < 13; j++) {
      const a = 2.4 * j,
        c = Math.cos(a),
        s = Math.sin(a);
      const length = 2.5 + rand() * 1.3,
        lift = rand() * 3.2 - 1;
      const color = new T.Color(0x184d44).lerp(new T.Color(0x778f49), rand());
      function point(t: number, side: number) {
        const spread = Math.sin(t * Math.PI) ** 0.6 * side;
        points.push(
          x + t * c * length - s * spread,
          h + t * (lift - t * 2.1) - Math.abs(spread) * 0.61,
          z + t * s * length + c * spread,
        );
        colors.push(color.r, color.g, color.b);
      }
      for (let i = 0; i < 19; i++) {
        for (const side of [-1, 1]) {
          point(i / 20, 0);
          point((i + 1.1) / 20, 0);
          point((i + 2) / 21, side * (0.55 + rand() * 0.36));
        }
      }
    }
  }
  const fronds = new T.BufferGeometry();
  fronds.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  fronds.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  scene.add(
    new T.Mesh(fronds, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })),
  );
}

export function neighbourhood(scene: T.Scene, material: T.Material, kit: Kit) {
  auto(scene, material);
  palms(scene, kit);
  const random = seeded(126);
  const walls = [0xebb18c, 0x85c4c0, 0xffdd98, 0xda918a, 0xb0cfbe, 0xd8c4a8];
  const accents = [0xb03731, 0x006d70, 0xf5a823, 0x29436b, 0x897045];
  const dark = 0x263a44,
    ivory = 0xf8e8c4;
  // Each shop has its own shutter, corrugated awning and shaded residential
  // floors above. Keep each row in local coordinates for one batch per shape.
  function row(x: number, z: number, angle: number, count: number, level: number) {
    const group = new T.Group();
    group.position.set(x, level, z);
    group.rotation.y = angle;
    scene.add(group);
    const { box, drum, finish } = fittings(group, material, true, true);
    for (let i = 0; i < count; i++) {
      const u = 6 * (i - (count - 1) / 2);
      const wall = walls[Math.floor(random() * walls.length)];
      const cloth = accents[Math.floor(random() * accents.length)];
      const floors = 2 + Math.floor(random() * 3);
      const roof = 3 * floors;
      box(wall, 5.98, roof + 1.2, 5, u, roof / 2 - 0.6, -2.5);
      box(0x626e6f, 5.5, 2.45, 0.11, u, 1.1, 0.04);
      for (let h = 0.04; h < 2.28; h += 0.103) box(0x47555a, 5.45, 0.022, 0.018, u, h, 0.102);
      box(dark, 0.12, 2.33, 0.09, u, 1.13, 0.14);
      for (let n = 0; n < 14; n++) {
        const a = u - 2.6 + n * 0.4;
        const tint = n % 2 || i % 3 === 1 ? cloth : ivory;
        box(tint, 0.41, 0.07, 1.21, a, 2.48, 0.58, [0.22, 0, 0]);
        box(tint, 0.41, 0.17, 0.06, a, 2.27, 1.17);
      }
      box(cloth, 5.6, 0.49, 0.12, u, 2.8, 0.09);
      box(0xffd68a, 1.8, 0.06, 0.06, u, 2.21, 0.75);
      for (let j = 1; j < floors; j++) {
        const y = 3 * j;
        box(ivory, 5.98, 0.13, 1.1, u, y + 0.06, 0.46);
        box(cloth, 5.94, 0.12, 0.14, u, y + 0.98, 0.91);
        for (let n = -8; n <= 8; n++) box(dark, 0.035, 0.85, 0.035, u + n * 0.34, y + 0.55, 0.91);
        for (const a of [u - 1.38, u + 1.38]) {
          box(dark, 1.86, 1.69, 0.09, a, y + 1.46, 0.04);
          box(random() < 0.22 ? 0xffce80 : 0x506d76, 1.61, 1.46, 0.09, a, y + 1.46, 0.09);
          box(ivory, 0.079, 1.5, 0.09, a, y + 1.46, 0.14);
          box(ivory, 2.1, 0.1, 0.54, a, y + 2.37, 0.2);
          if (random() < 0.42) box(accents[(i + j) % 5], 0.84, 0.79, 0.048, a, y + 0.7, 1);
        }
      }
      box(ivory, 6, 0.24, 5.55, u, roof, -2.3);
      drum(0x303943, 0.81, 1.4, u + 1, roof + 0.75, -1.58);
      for (const h of [0.22, 0.66, 1.23]) drum(dark, 0.84, 0.075, u + 1, roof + h, -1.58);
      drum(dark, 0.05, roof, u - 2.81, roof / 2, 0.15);
    }
    finish();
  }
  row(-6, -14.8, 0, 3, -0.52);
  row(-11, -5, Math.PI / 2, 3, -0.52);
  row(-25, 5, Math.PI / 2, 3, -0.52);
  row(0, 10.7, Math.PI, 3, 0);
  row(6.75, 5.05, -Math.PI / 2, 1, 0);
  row(11, -3, -Math.PI / 2, 2, 0);
  for (let i = 0; i < 32; i++) {
    const a = (i * 2 * Math.PI) / 32,
      h = 7 + random() * 18;
    kit.box(0x8d9ea4, 6, h, 7, 29 * Math.cos(a), h / 2 - 1, 29 * Math.sin(a));
  }

  // The damaged span is far beyond the blocked western approach.
  const cable = 0x202a34;
  for (const x of [-20, -24]) {
    kit.rod(0x817e75, 0.16, [x, -1, 5], [x + 1.5, 6.3, 5]);
    kit.box(cable, 0.12, 0.16, 2.3, x + 1.45, 5.95, 5);
    for (const z of [4.1, 5, 5.9]) kit.drum(0x47525c, 0.1, 0.36, x + 1.45, 6.15, z);
  }
  for (const z of [4.1, 5, 5.9]) {
    for (let i = 0; i < 12; i++) {
      const point = (n: number) => [-22.55 + n / 3, 6.23 - Math.sin((n * Math.PI) / 12) * 0.7, z];
      kit.rod(cable, 0.027, point(i), point(i + 1));
    }
  }
  kit.rod(cable, 0.046, [-18.55, 6.2, 5.9], [-16.9, 2.4, 6.2]);
  kit.rod(cable, 0.046, [-16.9, 2.4, 6.2], [-16.7, -0.3, 6.3]);
}
