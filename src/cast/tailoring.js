import { MathUtils } from "three";

const { abs, sign, sin, cos, PI } = Math;
const { lerp, smoothstep } = MathUtils;
const power = 0.88;
const round = (x) => sign(x) * abs(x) ** power;

// Cut pocket, placket, lanyard and reflective strips from the same sections
// as the shirt. All the layers then follow the existing chest weights.
export function tailor(g, body, shoulder, { shirt, edging, skin, mira, arun, medic }) {
  const { patch, oval, strand } = g;
  // Height, half-width, depth, offset and fold amplitude.
  const rows = [
    [5, 151, 103, 0, 0],
    [42, 157, 107, 0, 0],
    [63, 157, 106, 0, 2],
    [76, 166, 117, 0, 6],
    [92, 172, 123, 0, 6],
    [107, 170, 121, 0, 3],
    [120, 165, 114, 0, 4],
    [139, 165, 112, 0, 5],
    [180, mira ? 145 : 166, 109, 0, 4],
    [222, mira ? 146 : 171, 111, 3, 3],
    [265, mira ? 150 : 176, 115, 6, 3],
    [306, mira ? 158 : 184, 123, 10, 2],
    [343, mira ? 167 : 192, 128, 12, 2],
    [376, mira ? 172 : 198, 125, 10, 2],
    [400, shoulder + 12, 120, 8, 2],
    [431, shoulder + 17, 114, 3, 4],
    [454, shoulder + 18, 110, 0, 3],
    [481, shoulder + 6, 96, 0, 2],
    [500, shoulder - 24, 82, 0, 1],
    [520, 89, 68, 0, 0],
    [527, 55, 50, 0, 0],
  ];
  // The kurta already has a flared lower panel, without a tucked waistband.
  if (mira)
    rows.splice(
      0,
      8,
      [5, 159, 106, 0, 0],
      [75, 166, 116, 0, 1],
      [108, 161, 113, 0, 2],
      [137, 154, 110, 0, 3],
    );

  function sectionAt(y) {
    const hi = rows.findIndex((row) => row[0] > y);
    if (hi < 0) return rows.at(-1);
    const a = rows[hi - 1],
      b = rows[hi];
    return a.map((x, i) => lerp(x, b[i], (y - a[0]) / (b[0] - a[0])));
  }
  function cut(row, a, outset = 0) {
    const [y, rx, rz, offset, pleat] = row;
    const x = round(sin(a)),
      z = round(cos(a));
    const shoulder = smoothstep(y, 385, 450);
    const gathers = smoothstep(abs(x), 0.23, 0.78);
    const wave = sin(10 * a + y * 0.014) + 0.46 * cos(6 * a - y * 0.019);
    const fold = pleat * wave * gathers;
    const lift = (y < 150 ? pleat * 1.45 : shoulder * 6) * sin(3 * a + y * 0.059) * gathers;
    const curve =
      mira && z > 0 ? abs(x) * z * 15 * smoothstep(y, 219, 320) * (1 - smoothstep(y, 420, 483)) : 0;
    return [
      x * (rx + fold + outset),
      y + lift,
      Math.max(-116 - outset, z * (rz + fold + outset) + offset + curve),
      0.99 + fold * 0.021 - gathers * (0.08 + 0.08 * shoulder),
    ];
  }
  function depth(x, y) {
    const row = sectionAt(y);
    const angle = Math.asin(sign(x) * Math.min(1, abs(x / row[1])) ** (1 / power));
    return cut(row, angle)[2];
  }
  patch(body, shirt, 32, rows.length - 1, (u, v, i, j) => cut(rows[j], 2 * PI * u), {
    closed: true,
  });

  // Wrap the back yoke across the shoulder blades.
  if (!mira) {
    patch(body, arun ? shirt : edging, 20, 2, (u, v) => {
      const a = PI + (u - 0.5) * 2.47;
      const p = cut(sectionAt(449 + v * 6), a, 2.7);
      p[3] *= [0.57, 1.07, 0.75][Math.round(v * 2)];
      return p;
    });
  }
  if (medic) {
    const tape = 0xf5ea9d;
    g.finishFor(tape, 0.41);
    for (const y of [150, 207]) {
      patch(
        body,
        tape,
        32,
        3,
        (u, v, i, j) => {
          const p = cut(sectionAt(y + [0, 2, 23, 25][j]), u * 2 * PI, [1.5, 4, 4, 1.5][j]);
          p[3] *= j === 0 || j === 3 ? 0.67 : 1;
          return p;
        },
        { closed: true },
      );
    }
    for (const s of [-1, 1]) {
      patch(body, tape, 4, 14, (u, v) => {
        const a = PI + s * 0.62 + (u - 0.5) * 0.22;
        return cut(sectionAt(224 + v * 226), a, 5);
      });
    }
    for (const [color, w, h, z] of [
      [0x006452, 84, 76, 5],
      [0xf9f4e0, 47, 14, 7],
      [0xf9f4e0, 14, 47, 8],
    ]) {
      patch(body, color, 6, 4, (u, v) => {
        const x = 88 + w * (u - 0.5),
          y = 369 + h * (v - 0.5);
        return [x, y, depth(x, y) + z];
      });
    }
  }

  if (mira) {
    // A narrow embroidered neckline behind the flat woven ID ribbon.
    for (const s of [-1, 1]) {
      patch(body, edging, 3, 10, (u, v) => {
        const x = s * (2 + 57 * v) + (u - 0.5) * 9,
          y = 421 + 87 * v;
        return [x, y, depth(x, y) + 3, 0.82 + 0.22 * sin(u * PI)];
      });
      const navy = 0x163c6c;
      g.finishFor(navy, 0.86, 0, 1);
      strand(
        body,
        navy,
        [
          [0, 526, -72],
          [82 * s, 527, -22],
          [89 * s, 516, 36],
          [84 * s, 504, 82],
          [83 * s, 496, 88],
        ],
        5.7,
      );
      patch(body, navy, 4, 16, (u, v, i) => {
        const x = s * (85 * sin(1.38 * v)) + (u - 0.5) * 14;
        const y = 215 + v * 291;
        const h =
          depth(x, y) + 6 + 9 * (1 - smoothstep(y, 215, 289)) + 10 * smoothstep(y, 472, 505);
        return [x, y, h, [0.68, 1.53, 1, 1.38, 0.7][i]];
      });
    }
    return;
  }

  // Open neck, with the collar narrowing into the collar stand on the back.
  const stand = [
    [483, 102, 84],
    [503, 95, 82],
    [536, 81, 76],
    [542, 76, 72],
    [543, 52, 51],
  ];
  patch(body, shirt, 22, 4, (u, v, i, j) => {
    const a = 0.48 + (2 * PI - 0.96) * u;
    const [y, w, d] = stand[j];
    return [w * sin(a), y, d * cos(a)];
  });
  g.loft(
    body,
    skin,
    [
      [464, 1, 1, 108],
      [481, 12, 8, 92],
      [500, 25, 14, 75],
      [516, 33, 18, 61],
      [525, 38, 19, 56],
      [540, 41, 20, 44],
      [551, 38, 18, 35],
      [565, 27, 13, 23],
    ],
    14,
  );
  // Raised button band with a recessed row of topstitching on either edge.
  const start = arun ? 65 : 337;
  patch(body, shirt, 6, arun ? 24 : 9, (u, v, i) => {
    const x = [-15, -13, -11, 0, 11, 13, 15][i];
    const y = lerp(start, 466, v);
    return [
      x,
      y,
      depth(x, y) + [1, 3.2, 2.8, 3.4, 2.8, 3.2, 1][i],
      [0.61, 1.14, 0.84, 1.03, 0.84, 1.14, 0.6][i],
    ];
  });
  for (const y of [452, 392, 330, 268, 200, 133]) {
    if (y < start) continue;
    const z = depth(0, y) + 5;
    oval(body, 0xf6efdf, 0, y, z, 5.8, 5.8, 2.3, 0, 0, 8);
    g.box(body, shirt, 0, y, z + 2, 4.5, 1.4, 1, 0.32);
  }
  for (const s of [-1, 1]) {
    // Turned collar with a narrow seam along the folded edge.
    patch(body, edging, 5, 6, (u, v, i) => {
      const t = s === 1 ? u : 1 - u;
      const x = s * lerp(67, lerp(17 + 20 * v, 105 - 23 * v * v, t), Math.min(1, 1.91 * v));
      const y = 449 + v * (92 - 15 * t);
      const z =
        depth(x, Math.min(y, 504)) +
        1.7 +
        7 * sin(t * PI) * smoothstep(v, 0, 0.3) -
        Math.max(0, y - 496) * (0.22 + 0.35 * t) -
        19 * smoothstep(y, 502, 540) * (1 - t);
      return [x, y, z, [0.63, 1.06, 0.96, 1, 0.97, 0.74][i]];
    });
  }
  if (arun) {
    patch(body, shirt, 8, 7, (u, v, i, j) => {
      const x = 54 + 84 * u;
      const y = 271 + [0, 6, 22, 45, 73, 91, 96, 104][j] + 17 * abs(2 * u - 1) * (1 - v) ** 3;
      const edge = i === 0 || i === 8 || j === 0;
      const z = depth(x, y) + (edge ? 1 : j === 7 ? 8 : 5);
      return [x, y, z, edge ? 0.53 : j === 6 ? 0.72 : j === 7 ? 1.16 : 1];
    });
    const z = depth(119, 374) + 10;
    g.box(body, 0x25334a, 119, 381, z, 10, 40, 8, 0, 0.45);
    g.box(body, 0xadacad, 120, 369, z + 4, 3, 21, 3, 0, 0.45);
  }
}
