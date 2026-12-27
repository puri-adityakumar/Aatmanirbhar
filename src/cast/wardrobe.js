import { trainingInsert } from "./training.js";
import { sculpt } from "./sculpt.js";
import { tailor } from "./tailoring.js";
import { sculptHand, softenWrists } from "./hands.js";
import { portrait } from "./head.js";

const palettes = {
  arun: {
    skin: 0xa3644c,
    lip: 0x884234,
    hair: 0x211a1b,
    lock: 0x302526,
    shirt: 0x779ece,
    edging: 0x9cbde3,
    pants: 0x26364e,
    shoe: 0x763e28,
  },
  mira: {
    skin: 0xba7859,
    lip: 0x9d3934,
    hair: 0x21191a,
    lock: 0x322321,
    shirt: 0xde9019,
    edging: 0xffc85b,
    pants: 0x15535b,
    shoe: 0x934728,
  },
  medic: {
    skin: 0x955e49,
    lip: 0x7b4138,
    hair: 0x181b21,
    lock: 0x393136,
    shirt: 0xeb561e,
    edging: 0xffea92,
    pants: 0x13283c,
    shoe: 0x161e26,
  },
  player: {
    skin: 0xab6748,
    lip: 0x964b3d,
    hair: 0x20191c,
    lock: 0x302425,
    shirt: 0x116765,
    edging: 0x65b6ac,
    pants: 0x494947,
    shoe: 0x363433,
  },
};
const gold = 0xeabc70,
  white = 0xfaf1db;

export function wardrobe(kind) {
  const mira = kind === "mira",
    arun = kind === "arun",
    player = !mira && !arun;
  const palette = palettes[kind] ?? palettes.player;
  const { skin, shirt, edging, pants, shoe } = palette;
  const g = sculpt();
  g.finishFor(skin, 0.57, 1);
  g.finishFor(palette.lip, 0.5, 0.65);
  g.finishFor(palette.hair, 0.68);
  g.finishFor(palette.lock, 0.63);
  for (const fabric of [shirt, edging, pants]) g.finishFor(fabric, 0.89, 0, 1);
  g.finishFor(shoe, 0.47);
  g.finishFor(gold, 0.34, 0, 0, 0.72);
  g.finishFor(0xadacad, 0.3, 0, 0, 0.85);
  g.finishFor(0x142531, 0.27);
  const { joint, loft, oval, strand, box } = g;
  const hips = joint("Hips"),
    torso = joint("Spine", hips),
    skirt = joint("Kurta", hips);
  const style = { ...palette, mira, arun, medic: kind === "medic" };
  const face = portrait(g, torso, style);
  const shirtBone = joint("Shirt", torso),
    insert = arun ? trainingInsert(g, torso) : null;
  const chestBones = arun ? [shirtBone, insert].map((b) => joint("Chest", b)) : [];
  const phone = joint("Phone", face.head);
  phone.position.set(-115, 32, 28);
  phone.rotation.x = -0.35;
  box(phone, 0x162634, 0, 0, 0, 14, 151, 74);
  box(phone, 0x59808a, 0, 0, 0, 15, 143, 68);
  for (const z of [-22, -6]) oval(phone, 0x152136, -8, 58, z, 2, 7, 7, 0, 0, 8);
  const shoulder = mira ? 162 : 189;
  loft(
    torso,
    skin,
    [
      [435, 66, 69],
      [501, 61, 61],
      [541, 54, 56],
      [559, 53, 55, 1, 0, 0.93],
      [579, 55, 59, 3, 0, 0.81],
      [606, 60, 61, 5, 0, 0.73],
      [629, 55, 55, 7],
    ],
    18,
  );
  loft(
    hips,
    pants,
    [
      [-99, 85, 49],
      [-86, 142, 83, -7],
      [-56, 174, 110, -6],
      [9, 175, 112, -4],
      [65, 151, 105],
      [73, 125, 85],
      [74, 1, 1],
    ],
    20,
    (p) => {
      if (mira) p.z *= 0.72;
    },
  );
  tailor(g, shirtBone, shoulder, style);
  if (mira) {
    // The hem and each embroidered leaf use the same skirt cross-sections.
    const panels = [
      [-387, 215, 133],
      [-356, 215, 133],
      [-257, 207, 134],
      [-100, 203, 135],
      [0, 195, 134],
      [76, 173, 125],
      [117, 163, 115],
    ];
    const flare = (p, s, c, i, a) => {
      const fold = Math.sin(11 * a + 0.5) * 4;
      p.z += c * fold;
      p.x += s * fold;
      return 0.94 + fold * 0.021;
    };
    loft(skirt, shirt, panels, 48, flare, 0.7);
    loft(
      skirt,
      edging,
      [
        [-388, 217, 135],
        [-385, 218, 136],
        [-380, 218, 136],
        [-378, 216, 134],
        [-372, 216, 134],
        [-370, 217, 135],
      ],
      48,
      flare,
      0.7,
    );
    function panelDepth(x, y) {
      const hi = panels.findIndex((row) => row[0] > y);
      const a = panels[hi - 1],
        b = panels[hi];
      const t = (y - a[0]) / (b[0] - a[0]);
      const radius = a[1] + (b[1] - a[1]) * t;
      const angle = Math.asin(Math.sign(x) * Math.abs(x / radius) ** (1 / 0.7));
      return (a[2] + (b[2] - a[2]) * t + 4 * Math.sin(11 * angle + 0.5)) * Math.cos(angle) ** 0.7;
    }
    for (const cx of [-127, -43, 43, 127]) {
      for (let j = 0; j < 4; j++) {
        const cy = -327 + j * 94;
        for (const leaf of [-1, 0, 1]) {
          g.patch(skirt, edging, 2, 4, (u, v) => {
            const x = cx + leaf * (1 + 10 * v) + (u - 0.5) * 7 * Math.sin(Math.PI * v);
            const y = cy + (leaf ? 10 * v : 15 * v + 4);
            return [x, y, panelDepth(x, y) + 2.3, 0.91 + 0.18 * v];
          });
        }
      }
    }
    loft(
      shirtBone,
      edging,
      [
        [497, 87, 81],
        [524, 81, 75],
        [536, 74, 70],
        [536, 58, 57],
      ],
      20,
    );
    box(shirtBone, 0x22486b, 0, 168, 125, 78, 104, 6);
    box(shirtBone, white, 0, 169, 129, 68, 85, 4);
    box(shirtBone, 0x176579, 0, 197, 132, 60, 15, 2);
    box(shirtBone, gold, 0, 217, 133, 14, 21, 3);
    oval(shirtBone, 0x31445b, -11, 167, 133, 10, 13, 2);
    box(shirtBone, 0x31445b, 11, 171, 134, 20, 4, 2);
    box(shirtBone, 0x31445b, 0, 144, 134, 48, 4, 2);
  } else {
    const belt = arun ? 0x583324 : 0x302924;
    loft(
      hips,
      belt,
      [
        [13, 177, 117],
        [19, 179, 117],
        [57, 169, 116],
        [60, 163, 112],
      ],
      24,
    );
    box(hips, gold, 0, 36, 122, 58, 39, 7);
    box(hips, belt, 0, 36, 126, 47, 29, 4);
    for (const s of [-1, 1]) {
      box(hips, pants, s * 82, 34, 107, 15, 58, 9, 0, s * 0.38);
      box(hips, pants, s * 91, 34, -102, 15, 58, 9, 0, -s * 0.38);
    }
    if (!arun && !style.medic) {
      oval(shirtBone, white, 104, 373, 124, 20, 20, 4, 0, 0.44);
      oval(shirtBone, shirt, 105, 373, 127, 12, 12, 4, 0, 0.44);
    }
  }

  const sides = [-1, 1].map((s) => {
    const thigh = joint("Thigh"),
      shin = joint("Shin"),
      foot = joint("Shoe");
    const upper = joint("Sleeve"),
      fore = joint("Forearm"),
      hand = joint("Hand"),
      finger = joint("Fingers", hand);
    loft(
      thigh,
      pants,
      [
        [-478, 3, 4],
        [-454, 56, 49],
        [-425, 67, 68],
        [-389, 67, 72],
        [-372, 70, 77],
        [-354, 67, 74],
        [-281, 74, 83],
        [-160, 85, 99],
        [-61, 89, 109, -4],
        [5, 86, 99, -1],
        [47, 60, 72],
        [58, 1, 1],
      ],
      16,
      (p, x, z, i, a) => {
        const crease = i > 1 && i < 6 ? Math.sin(a * 2 + i) : 0;
        p.y += crease * 9;
        p.z += Math.max(0, z) * Math.cos(6 * a) * 2.2;
        if (mira) {
          p.x *= 0.87;
          p.z *= p.y < -240 ? 0.86 : 0.69;
        }
        return 0.96 + 0.035 * Math.cos(6 * a) + crease * 0.072;
      },
    );
    loft(
      shin,
      pants,
      [
        [-405, 48, 52],
        [-399, 61, 65],
        [-371, 65, 65],
        [-352, 62, 63],
        [-333, 65, 66],
        [-202, 68, 72, -10],
        [-125, 70, 76, -9],
        [-42, 64, 65],
        [-7, 69, 68],
        [32, 58, 52],
        [50, 3, 3],
      ],
      16,
      (p, x, z, i, a) => {
        if (i < 5) p.y += 5 * Math.sin(3 * a + i) + (mira ? 46 : 0);
        return i === 2 || i === 4 ? 0.85 : 1;
      },
    );
    loft(
      shin,
      mira ? skin : 0x292630,
      [
        [-439, 39, 45],
        [-401, 40, 47],
        [-326, 47, 51],
      ],
      12,
    );
    loft(
      foot,
      player ? 0xddd7c7 : 0x372623,
      [
        [-74, 1, 1, 59],
        [-74, 55, 128, 59],
        [-69, 59, 132, 59],
        [-52, 59, 132, 59],
        [-49, 55, 128, 59],
      ],
      16,
      undefined,
      0.75,
    );
    loft(
      foot,
      shoe,
      [
        [-54, 58, 130, 59],
        [-39, 58, 129, 59],
        [-23, 54, 120, 51],
        [-10, 51, 104, 37],
        [8, 49, 78, 15],
        [26, 49, 58, -4],
        [31, 42, 47, -6],
      ],
      16,
      undefined,
      0.77,
    );
    for (let j = 0; j < (mira ? 1 : 3); j++)
      strand(
        foot,
        mira ? gold : player ? white : 0x482a21,
        [
          [-32, 12 - j * 8, 61 + j * 20],
          [0, 23 - j * 8, 68 + j * 20],
          [32, 12 - j * 8, 61 + j * 20],
        ],
        2.7,
        5,
        5,
      );
    const w = mira ? 0.88 : 1;
    loft(
      upper,
      shirt,
      [
        [-332, 4, 5],
        [-313, 47, 49],
        [-288, 58, 61],
        [-258, 62, 64],
        [-238, 56, 60],
        [-222, 61, 64],
        [-205, 59, 62],
        [-160, 62, 67],
        [-90, 66, 77],
        [-35, 73, 86],
        [5, 71, 81],
        [31, 61, 72],
        [46, 43, 51],
        [54, 22, 29],
        [56, 0, 0],
      ],
      16,
      (p, x, z, i, a) => {
        const gather = i === 14 ? 0 : i >= 2 && i <= 6 ? (player ? 0.32 : 1) : 0.21;
        const wrinkle = gather * (Math.sin(5 * a + i * 0.87) + 0.46 * Math.cos(3 * a - i));
        p.x = (p.x + x * 3.3 * wrinkle) * w;
        p.z = (p.z + z * 3.6 * wrinkle) * w;
        p.y += 6.2 * gather * Math.sin(2 * a + i * 0.78);
        if (player && p.y < -150) p.y = -150 + (p.y + 150) * 0.37;
        return 0.97 + 0.086 * wrinkle - (i === 4 ? 0.09 : 0);
      },
    );
    if (player) {
      loft(
        upper,
        edging,
        [
          [-206, 54, 58],
          [-201, 65, 67],
          [-198, 65, 68],
          [-189, 65, 68],
          [-186, 64, 67],
          [-184, 58, 63],
        ],
        16,
      );
      loft(
        upper,
        skin,
        [
          [-333, 1, 1],
          [-314, 39, 39],
          [-281, 46, 48],
          [-210, 52, 54],
          [-159, 50, 51],
        ],
        14,
      );
    }
    loft(
      fore,
      skin,
      [
        [-298, 6, 8],
        [-292, 16, 19],
        [-285, 21, 23],
        [-278, 23, 25],
        [-267, 24, 26],
        [-254, 25, 29],
        [-239, 28, 33],
        [-197, 32, 37],
        [-155, 38, 43],
        [-110, 43, 50],
        [-56, 48, 54],
        [0, player ? 45 : 36, player ? 47 : 37],
        [34, 29, 29],
        [44, 1, 1],
      ],
      14,
      (p) => {
        p.x *= w;
        p.z *= w;
      },
    );
    if (!player) {
      loft(
        fore,
        shirt,
        [
          [-95, 54, 61],
          [-32, 58, 64],
          [9, 55, 59],
          [36, 43, 44],
          [49, 2, 2],
        ],
        14,
        (p) => {
          p.x *= w;
          p.z *= w;
        },
      );
      loft(
        fore,
        edging,
        [
          [-101, 35, 39, 0, 0, 0.57],
          [-105, 51, 57, 0, 0, 0.77],
          [-101, 59, 65],
          [-96, 60, 66],
          [-94, 60, 66, 0, 0, 0.69],
          [-92, 60, 66],
          [-62, 62, 67],
          [-59, 62, 67, 0, 0, 0.75],
          [-56, 62, 67],
          [-51, 61, 66],
          [-48, 54, 58, 0, 0, 0.64],
        ],
        18,
        (p, x, z, i, a) => {
          p.y += 3 * Math.sin(2 * a + s);
          p.x *= w;
          p.z *= w;
        },
      );
      oval(fore, white, s * 60 * w, -75, 0, 3.7, 6.4, 6.4, 0, 0, 8);
    }
    if (s === 1) {
      loft(
        fore,
        mira ? gold : 0x342f2c,
        [
          [-246, 28, 31],
          [-245, 32, 36],
          [-242, 33, 38],
          [-227, 34, 39],
          [-224, 33, 37],
          [-223, 28, 33],
        ],
        14,
        (p) => {
          p.x *= w;
          p.z *= w;
        },
      );
      if (!mira) {
        oval(fore, 0xadacad, 33, -235, 0, 7, 21, 21);
        oval(fore, 0x142531, 38, -235, 0, 5, 17, 17);
        strand(
          fore,
          white,
          [
            [42, -229, -6],
            [43, -235, 0],
            [42, -226, 8],
          ],
          1.1,
          5,
          4,
        );
        oval(fore, gold, 43, -235, 0, 1, 2, 2, 0, 0, 6);
      }
    }
    sculptHand(g, hand, finger, s, skin, mira ? 0.935 : 1);
    return { s, thigh, shin, foot, upper, fore, hand, finger };
  });
  const folds = mira ? sides.map(() => joint("Pleat")) : null;
  const mesh = g.finish(face.head);
  softenWrists(mesh.geometry, sides);
  if (arun) {
    // Only the central front of the shirt or training shell yields. Keep the
    // two connectors fixed so the scene can anchor leads independently.
    const { position, skinIndex, skinWeight } = mesh.geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      const slot = skinIndex.getX(i);
      if (slot !== shirtBone.slot && slot !== insert.slot) continue;
      if (position.getZ(i) < 30) continue;
      const radius = Math.hypot(position.getX(i), position.getY(i) - 353);
      const weight = Math.max(0, Math.min(1, (151 - radius) / 98));
      skinIndex.setY(i, chestBones[slot === shirtBone.slot ? 0 : 1].slot);
      skinWeight.setXY(i, 1 - weight, weight);
    }
  }
  if (mira) {
    // Blend each side of the kurta from the waist down to the moving leg.
    // The same weights are applied to the embroidery and border.
    const { position, skinIndex, skinWeight } = mesh.geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      if (skinIndex.getX(i) !== skirt.slot) continue;
      const blend = Math.min(1, Math.max(0, (20 - position.getY(i)) / 172));
      const right = Math.min(1, Math.max(0, 0.5 + position.getX(i) / 154));
      skinIndex.setXYZ(i, skirt.slot, folds[0].slot, folds[1].slot);
      skinWeight.setXYZ(i, 1 - blend, (1 - right) * blend, right * blend);
    }
    sides.forEach((side, i) => (side.fold = folds[i]));
  }
  return {
    mesh,
    chestBones,
    insert,
    shirtBone,
    hips,
    torso,
    skirt,
    phone,
    sides,
    shoulder,
    ...face,
  };
}
