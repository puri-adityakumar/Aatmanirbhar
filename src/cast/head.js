import { MathUtils } from "three";
import { hairstyle } from "./hair.js";

const { abs, cos, sin, PI, exp } = Math;
const { lerp, smoothstep } = MathUtils;
const bell = (x, width) => exp(-(x * x) / (width * width));
const sclera = 0xe2d6c3,
  rim = 0x2a1919;
const frames = 0x362320;

export function portrait(g, torso, palette) {
  const { skin, lip, hair, arun, mira, medic } = palette;
  const { joint, patch, oval, strand } = g;
  const head = joint("Head", torso),
    jaw = joint("Jaw", head),
    eyes = joint("Eyelids", head),
    lashes = joint("Closed eyes", head),
    pony = joint("Ponytail", head),
    brows = [];
  const eyeX = mira ? 35 : medic ? 33 : 36;
  const scale = mira ? 0.94 : medic ? 1.02 : 1;
  // Section through the skull at each height, width and front/back depths.
  // More rings at the chin, nostril sill, tear trough and orbital ridge.
  const profile = [
    [-44, 1, 76, 74],
    [-41, 20, 89, 49],
    [-35, 37, 97, 22],
    [-27, 51, 100, 2],
    [-20, 60, 100, -12],
    [-14, 65, 98, -27],
    [-9, 68, 99, -42],
    [-3, 71, 101, -53],
    [4, 74, 102, -64],
    [11, 76, 103, -73],
    [17, 78, 103, -80],
    [21, 79, 103, -84],
    [24, 80, 103, -86],
    [27, 81, 102, -88],
    [31, 82, 101, -91],
    [36, 84, 100, -94],
    [42, 86, 100, -98],
    [49, 87, 100, -101],
    [55, 87, 99, -103],
    [60, 87, 98, -104],
    [66, 86, 97, -106],
    [72, 86, 97, -108],
    [78, 86, 99, -109],
    [84, 86, 101, -109],
    [90, 86, 102, -109],
    [97, 87, 102, -109],
    [110, 87, 101, -108],
    [125, 86, 98, -105],
    [140, 83, 92, -100],
    [154, 77, 82, -94],
    [168, 67, 66, -79],
    [180, 50, 47, -63],
    [190, 27, 23, -38],
    [194, 1, -6, -8],
  ];
  for (const row of profile) {
    row[1] *= scale - (mira ? 0.095 : arun ? -0.035 : 0) * (1 - smoothstep(row[0], -26, 42));
  }

  // A continuous facial surface. All the soft tissue around the eyes and
  // mouth samples this same surface, including from three-quarter angles.
  function sectionAt(y) {
    const i = profile.findIndex((r) => r[0] > y);
    if (i < 0) return profile.at(-1);
    const a = profile[i - 1],
      b = profile[i];
    return a.map((v, k) => lerp(v, b[k], (y - a[0]) / (b[0] - a[0])));
  }
  function front(x, y, section = sectionAt(y)) {
    const [, width, z, back] = section;
    x = abs(x);
    const side = Math.max(back + 0.6, -5);
    const plane = lerp(
      z,
      101 - 0.004 * (y - 58) ** 2,
      0.8 * smoothstep(x, 24, 64) * smoothstep(y, -16, 0) * (1 - smoothstep(y, 100, 136)),
    );
    const depth = lerp(side, plane, Math.max(0, 1 - (x / width) ** 2.35) ** 0.48);
    const orbit = bell(x - eyeX, 22) * bell(y - 67, 14);
    const brow = bell(x - 32, 28) * bell(y - 87, 10);
    const cheek = bell(x - 46, 24) * bell(y - 45, 16);
    const hollow = bell(x - 51, 15) * bell(y - 14, 20);
    const chin = bell(x, 22) * bell(y + 23, 10);
    const philtrum = (bell(x - 5, 3) - bell(x, 3)) * bell(y - 15, 6);
    const bridge = bell(x, medic ? 13 : 11) * bell(y - 50, 29);
    const tip = bell(x, mira ? 9.5 : 11.5) * bell(y - 34, 9);
    const wing = bell(x - (mira ? 12 : 14), 6) * bell(y - 30, 6);
    const nose = ((arun ? 19 : 16) * bridge + 13 * tip + 9 * wing) * smoothstep(y, 19, 27);
    return (
      depth +
      4.2 * brow -
      6.7 * orbit +
      5.3 * cheek -
      2.3 * hollow +
      2.2 * chin +
      1.1 * philtrum +
      nose
    );
  }

  // Extra columns concentrate around the centre of the face. The back of
  // the cranium sits beneath the hair so it needs only a few broad quads.
  patch(
    head,
    skin,
    56,
    profile.length - 1,
    (u, v, i, j) => {
      const base = profile[j][0];
      const angle =
        i <= 44
          ? (Math.sign(i - 22) * (abs(i - 22) / 22) ** 1.37 * PI) / 2
          : PI * (0.5 + (i - 44) / 12);
      // Warp a ring along the cheek line, so beard coverage changes over a
      // narrow band and the silhouette stays continuous through the sideburn.
      const lateral = abs(sin(angle));
      const trim = 53 * lateral ** 3.5 + 4 * bell(lateral - 0.5, 0.12) + 5 * bell(lateral, 0.16);
      const shift = arun ? trim * smoothstep(base, -44, -9) * (1 - smoothstep(base, -9, 84)) : 0;
      const section = shift ? sectionAt(base + shift) : profile[j];
      const [y, width, , back] = section;
      const x = width * sin(angle);
      const chin = 4 * (1 - smoothstep(y, -44, -24));
      const z = i <= 44 ? front(x, y, section) : lerp(Math.max(back + 0.6, -5), back, -cos(angle));
      if (arun && base <= -3) {
        const beard = (1 - smoothstep(base, -11, -3)) * (1 - smoothstep(-cos(angle), 0, 0.55));
        const grain = 0.94 + 0.14 * sin(x * 1.4 + y * 0.21);
        return [x * (1 + 0.028 * beard), y + chin - 4 * beard, z + 3 * beard, [grain, hair, beard]];
      }
      if (i > 44) return [x, y + chin, z, 0.77];
      const d = abs(x);
      const socket = bell(d - eyeX, 22) * bell(y - 69, 16);
      const cheek = bell(d - 45, 23) * bell(y - 42, 19);
      const warmth = cheek * 0.15 + 0.11 * bell(d, 21) * bell(y - 32, 10);
      const occlusion =
        1 -
        0.36 * socket -
        0.14 * bell(y - 22, 4) * bell(d, 17) -
        0.12 * bell(y + 9, 5) * bell(d, 23) -
        0.18 * smoothstep(y, 120, 152);
      return [x, y + chin, z, [occlusion, lip, warmth]];
    },
    { closed: true, lod: true },
  );

  g.finishFor(sclera, 0.25, 0, 0.5);
  g.finishFor(frames, 0.39);
  eyes.position.y = 67;
  const width = mira ? 18.2 : 17;
  for (const s of [-1, 1]) {
    const nostril = mira ? 9 : 11;
    oval(
      head,
      0x553029,
      s * nostril,
      25.4,
      front(nostril, 25.4) + 0.7,
      3.6,
      1.5,
      2.2,
      s * 0.24,
      s * 0.19,
      8,
    );
    ear(g, head, s, scale, palette);

    const eye = joint("Eye", eyes);
    eye.position.x = s * eyeX;
    function lid(u, v) {
      const a = 2 * u - 1;
      const arc = Math.max(0, 1 - a * a) ** 0.76;
      const x = a * width;
      const top = arc * (mira ? 7.4 : 6.45) * (1 - s * 0.2 * a);
      const lower = arc * (mira ? -5.35 : -4.95) * (1 + s * 0.22 * a);
      const y = lerp(lower, top, v) + s * a * 1.25;
      const z = front(x + s * eyeX, 67 + y) + 1.1 + arc * (4.4 - 0.05 * y * y);
      return { x, y, z, arc };
    }
    patch(
      eye,
      sclera,
      16,
      4,
      (u, v) => {
        const { x, y, z, arc } = lid(u, v);
        return [x, y, z, (0.61 + 0.39 * arc) * (1 - 0.48 * v ** 3)];
      },
      { lod: true },
    );
    for (const upper of [0, 1]) {
      patch(
        eye,
        skin,
        16,
        4,
        (u, v, i, j) => {
          const { x, y, z, arc } = lid(u, upper);
          const h = y + (upper ? 9 : -7.5) * v * arc;
          const edge = front(x + s * eyeX, 67 + h);
          const fold = (upper ? [0, 1.2, 1, -0.65, -1] : [0, 0.55, 0.27, -0.08, -1])[j];
          return [x, h, lerp(z, edge, v) + fold, [0.76, 1, 0.93, 0.64, 0.93][j]];
        },
        { reverse: !upper, lod: true },
      );
    }
    patch(eye, rim, 18, 1, (u, v) => {
      const { x, y, z, arc } = lid(u, 1);
      return [x, y + arc * (v * (mira ? 2.6 : 1.9) - 0.4), z + 1.25];
    });
    patch(lashes, rim, 16, 1, (u, v) => {
      const a = 2 * u - 1,
        x = s * eyeX + width * a;
      const y = 67 + s * a * 1.35 - (1 - a * a) * (5 - 2.1 * v);
      return [x, y, front(x, y) + 1.55];
    });
    const brow = joint("Brow", head);
    brow.position.set(s * eyeX, 93, 0);
    patch(
      brow,
      hair,
      14,
      4,
      (u, v) => {
        const t = s > 0 ? u : 1 - u;
        const x = (t - 0.43) * (mira ? 45 : 48);
        const arch = sin(t * PI);
        const y =
          -5 +
          (mira ? 7 : 4.7) * arch -
          1.8 * t +
          (v - 0.5) *
            (mira ? 6.3 : 9.1) *
            (1 - t ** 2) ** 0.62 *
            (0.21 + 0.79 * smoothstep(t, 0, 0.16));
        return [
          s * x,
          y,
          front(x + eyeX, y + 93) + 2.7 + sin(PI * v) * 1.25,
          0.67 + 0.51 * v + 0.16 * sin(t * 25),
        ];
      },
      { lod: true },
    );
    brows.push(brow);
  }
  if (mira) oval(head, 0x90232d, 0, 101, 103, 3.25, 3.25, 1.3);

  const mouth = joint("Mouth", head);
  mouth.position.set(0, 4, 0);
  jaw.position.set(0, 4, 0);
  const half = mira ? 25 : 26;
  const lipLine = (a) => 1.1 + 1.15 * a * a - 0.75 * bell(a, 0.22);
  const lipZ = (a) => front(a * half, 4) + 3.9 * (1 - a * a) + 1;
  patch(mouth, 0x36191d, 20, 2, (u, v) => {
    const a = 2 * u - 1;
    return [half * a, (1 - a * a) * lerp(-7, 3, v) + 1.8 * a * a, lipZ(a)];
  });
  patch(mouth, 0xe4c9aa, 14, 1, (u, v) => {
    const a = (2 * u - 1) * 0.79;
    return [
      half * a,
      1.9 * a * a + lerp(-0.55, 2.5, v) * (1 - a * a),
      lipZ(a) + 0.4,
      0.76 + 0.19 * v,
    ];
  });
  for (const upper of [false, true]) {
    patch(
      upper ? head : jaw,
      lip,
      20,
      4,
      (u, v) => {
        const a = 2 * u - 1,
          fullness = (1 - a * a) ** 0.78;
        const bow = 4.7 + 1.7 * bell(abs(a) - 0.29, 0.2);
        const h = upper
          ? 4 + lipLine(a) + bow * fullness * v
          : lipLine(a) - (6.9 * v + 0.8) * fullness;
        const z = lipZ(a) + fullness * (2.3 * sin(v * PI) - 4.9 * v ** 3) - v ** 3;
        return [half * a, h, z, upper ? 0.83 : 1.12];
      },
      { reverse: !upper, lod: true },
    );
  }

  hairstyle(g, head, pony, front, scale, palette);
  if (!mira && !arun) {
    for (const s of [-1, 1]) {
      const frame = joint("Frame", head);
      frame.position.set(s * eyeX, 67, 105);
      frame.rotation.y = s * 0.24;
      strand(
        frame,
        frames,
        [
          [-28, 10, 0],
          [-18, 16, 0],
          [21, 16, 0],
          [28, 10, 0],
          [24, -11, 0],
          [13, -16, 0],
          [-18, -15, 0],
          [-26, -7, 0],
          [-28, 10, 0],
        ],
        2.05,
        6,
        24,
      );
      strand(
        head,
        frames,
        [
          [s * (eyeX + 26), 78, 99],
          [s * 83 * scale, 76, 67],
          [s * 91 * scale, 69, 8],
          [s * 90 * scale, 58, -12],
        ],
        2.15,
      );
      oval(head, 0xeabc70, s * (eyeX + 26), 77, 100, 1.5, 1.5, 1.3, 0, 0, 6);
    }
    strand(
      head,
      frames,
      [
        [-11, 72, 111],
        [0, 76, 114],
        [11, 72, 111],
      ],
      2.1,
    );
  }
  return { head, jaw, mouth, eyes, lashes, brows, pony };
}

function ear(g, head, s, scale, { skin, lip, mira }) {
  const cx = 90 * scale;
  // Curled helix and inset concha share a rim, with a thicker lower lobe.
  g.patch(
    head,
    skin,
    16,
    6,
    (u, v, i, j) => {
      const a = u * 2 * PI,
        r = [0.045, 0.38, 0.59, 0.74, 0.91, 1, 0.81][j];
      const h = 28 * r * sin(a),
        w = (13 + h * 0.105) * r * cos(a);
      const d = [1, 2, 6, 5, 10, 7, -6][j];
      const ao = [0.41, 0.54, 0.84, 0.7, 1, 0.92, 0.68][j];
      return [
        s * (cx + 0.71 * w + 0.7 * d + 0.115 * h),
        49 + h,
        4 - 0.71 * w + 0.7 * d - 0.15 * h,
        [ao, lip, 0.26],
      ];
    },
    { closed: true, reverse: s > 0, lod: true },
  );
  g.oval(head, skin, s * (cx - 1), 44, 11, 5, 7, 5, -s * 0.16, 0, 8);
  if (mira) {
    g.oval(head, 0xeabc70, s * (cx + 1), 25, 12, 5, 5, 4);
    g.oval(head, 0x237570, s * (cx + 1), 15, 12, 4.5, 7.5, 4.5);
  }
}
