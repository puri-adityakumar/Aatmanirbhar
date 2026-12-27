import { MathUtils } from "three";

const { PI, cos, sin, asin, exp } = Math;
const { smoothstep, lerp } = MathUtils;

// Build the main silhouette first. All the smaller locks are curved ribbons
// that follow the same scalp and part, tapering back into that mass.
export function hairstyle(g, head, pony, front, scale, { hair, lock, mira, arun, medic }) {
  const sweep = arun ? 1 : -1;
  const part = mira ? -0.17 : sweep * (medic ? 0.38 : 0.62);
  const lift = mira ? 4 : arun ? 14 : medic ? 2 : 8;
  function scalp(a, t, angle) {
    const c = cos(a),
      s = sin(a);
    const root =
      4 +
      67 * smoothstep(c, -1, 0.02) -
      20 * exp(-(((c - 0.32) / 0.11) ** 2)) +
      66 * smoothstep(c, 0.26, 0.85) +
      (medic ? 7 * Math.max(c, 0) : 0) +
      5 * sin(3 * a + 0.36) -
      (mira ? 2 : 7) * exp(-(((a - part) / 0.15) ** 2));
    const elevation =
      angle === undefined
        ? lerp(asin((root - 94) / 112), PI / 2, t)
        : Math.max(angle, asin((root - 94) / 112) + 0.025);
    const wave = cos(elevation) * (1 + 0.24 * sin(elevation * 3));
    const volume = lift * Math.max(c, 0) * wave * (1 - 0.34 * s * sweep);
    const radius = ((medic ? 1.018 : 1) + 0.005 * volume) * cos(elevation);
    return [
      scale * 96 * radius * s - sweep * volume * 0.59,
      94 + (112 + volume) * sin(elevation),
      -9 + radius * (c > 0 ? 121 : 116) * c,
    ];
  }
  g.patch(
    head,
    hair,
    44,
    10,
    (u, v, i, j) => {
      const a = (2 * u - 1) * PI;
      const p = scalp(a, Math.max(0, (j - 1) / 9));
      if (!j) {
        p[0] *= 0.8;
        p[1] -= 3;
        p[2] *= 0.75;
      }
      return [...p, 0.81 + 0.16 * sin(15 * a + 4 * v) + 0.28 * v];
    },
    { closed: true },
  );

  for (const side of [-1, 1]) {
    const layers = medic ? 3 : mira ? 5 : side === sweep ? 3 : 6;
    for (let k = 0; k < layers; k++) {
      const high = k / layers;
      g.patch(
        head,
        k % 3 === 1 ? lock : hair,
        16,
        4,
        (u, v) => {
          const along = side < 0 ? 1 - u : u;
          const arch = sin(PI * along);
          const a = part + side * (mira ? 3.12 : 2.63) * along;
          const root = (mira ? 0.42 : 0.415) + high * 1.05;
          const end = -0.35 + high * 0.88;
          const flow =
            lerp(root, end, smoothstep(Math.abs(a), 0.5, 2.4)) +
            arch * (0.17 + 0.044 * cos(k + along * 5));
          const angle = flow + (v - 0.5) * arch * 0.31;
          const p = scalp(a, 0, angle);
          const ridge = arch * (sin(PI * v) * (4.65 - high * 1.7) - 1.7);
          p[0] += ridge * sin(a);
          p[1] += ridge * sin(angle);
          p[2] += ridge * cos(a);
          return [...p, (0.58 + 0.42 * arch) * [0.64, 0.95, 1.29, 1.08, 0.64][Math.round(v * 4)]];
        },
        { lod: true },
      );
    }
    // Soft points at the temple. The sideburn blends into Arun's beard.
    const x = scale * 85;
    g.strand(
      head,
      hair,
      [
        [side * (x - 13), 128, 49],
        [side * (x + 1), 87, 37],
        [side * x, 64, 33],
        [side * (x - 7), arun ? 19 : 48, 22],
      ],
      (t) => (1 - t ** 3) * (arun ? 8.8 : 6.8) + 0.6,
      7,
    );
  }
  if (mira) {
    pony.position.set(0, 38, -117);
    g.oval(pony, 0x9f4029, 0, 1, -9, 30, 30, 24);
    g.loft(
      pony,
      hair,
      [
        [-234, 1, 1, -39, 13],
        [-215, 20, 18, -42, 16],
        [-185, 37, 31, -52, 18],
        [-142, 45, 39, -58, 11],
        [-94, 43, 38, -55, 3],
        [-64, 42, 39, -48],
        [-33, 48, 37, -43],
        [-12, 41, 32, -40],
        [8, 22, 24, -22],
        [14, 1, 1, -21],
      ],
      24,
      (p, s, c, i, a) => {
        const streak = sin(8 * a + 0.019 * p.y) + 0.58 * cos(5 * a - 0.008 * p.y);
        p.x += 2 * s * streak;
        p.z += 2 * c * streak;
        return 0.98 + 0.21 * streak;
      },
    );
  }
  if (arun) {
    for (const s of [-1, 1]) {
      g.patch(head, hair, 16, 5, (u, v) => {
        const t = s > 0 ? u : 1 - u;
        const x = 41 * t;
        const h = 14.7 - 26 * t ** 2.3;
        const y = h + (v - 0.5) * (8 + 8 * sin(t * PI));
        const z = front(x, y) + 4.5 + 3 * sin(v * PI) - 3 * v ** 4 - 4 * t ** 7;
        return [s * x, y, z, 0.87 + 0.23 * sin(t * 45 + v)];
      });
    }
  }
}
