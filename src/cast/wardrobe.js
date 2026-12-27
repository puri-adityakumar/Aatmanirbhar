import { trainingInsert } from "./training.js";
import { sculpt } from "./sculpt.js";
import { portrait } from "./portrait.js";

const palettes = {
  arun: {
    skin: 0xa96140,
    lip: 0x884234,
    hair: 0x211a1b,
    lock: 0x302526,
    shirt: 0x87a9d9,
    edging: 0xb1c9eb,
    pants: 0x26364e,
    shoe: 0x763e28,
  },
  mira: {
    skin: 0xc47a4f,
    lip: 0x9d3934,
    hair: 0x21191a,
    lock: 0x322321,
    shirt: 0xe69817,
    edging: 0xffc85b,
    pants: 0x15535b,
    shoe: 0x934728,
  },
  medic: {
    skin: 0x985d40,
    lip: 0x7b4138,
    hair: 0x181b21,
    lock: 0x393136,
    shirt: 0xeb561e,
    edging: 0xffea92,
    pants: 0x13283c,
    shoe: 0x161e26,
  },
  player: {
    skin: 0xb66a45,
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
  const { joint, loft, oval, strand, box } = g;
  const hips = joint("Hips"),
    torso = joint("Spine", hips),
    skirt = joint("Kurta", hips);
  const face = portrait(g, torso, { ...palette, mira, arun });
  const shirtBone = joint("Shirt", torso),
    insert = arun ? trainingInsert(g, torso) : null;
  const chestBones = arun ? [shirtBone, insert].map((b) => joint("Chest", b)) : [];
  const phone = joint("Phone", face.head);
  phone.position.set(-115, 32, 28);
  phone.rotation.x = -0.35;
  box(phone, 0x162634, 0, 0, 0, 14, 151, 74);
  box(phone, 0x59808a, 0, 0, 0, 15, 143, 68);
  for (const z of [-22, -6]) oval(phone, 0x152136, -8, 58, z, 2, 7, 7);
  const shoulder = mira ? 162 : 189;
  loft(
    torso,
    skin,
    [
      [435, 66, 69],
      [501, 61, 61],
      [541, 54, 56],
      [606, 60, 61, 5],
      [629, 55, 55, 7],
    ],
    18,
  );
  loft(
    hips,
    pants,
    [
      [-104, 85, 49],
      [-91, 142, 83, -7],
      [-56, 174, 110, -6],
      [9, 175, 112, -4],
      [65, 151, 105],
      [73, 125, 85],
      [74, 1, 1],
    ],
    20,
  );
  loft(
    shirtBone,
    shirt,
    [
      [5, 151, 103],
      [42, 159, 107],
      [68, 159, 106],
      [89, 172, 123],
      [105, 171, 122],
      [129, 166, 115],
      [180, mira ? 145 : 166, 109],
      [265, mira ? 150 : 176, 115, 6],
      [343, mira ? 167 : 192, 128, 12],
      [400, shoulder + 12, 120, 8],
      [454, shoulder + 18, 110],
      [481, shoulder + 6, 96],
      [500, shoulder - 24, 82],
      [520, 89, 68],
      [527, 55, 50],
    ],
    28,
    (p, s, c, i, a) => {
      if (i > 2 && i < 7) {
        p.y += Math.sin(3 * a + i * 0.9) * 6;
        p.z += c * 4 * Math.sin(9 * a);
      }
      if (i > 6 && i < 11 && mira && c > 0) p.z += Math.abs(s) * c * 15;
      p.z = Math.max(-116, p.z);
      return 0.94 + 0.06 * Math.cos(a * 4);
    },
    0.88,
  );
  if (kind === "medic") {
    // Reflective piping and a white-on-green first aid badge.
    for (const y of [150, 207]) {
      loft(
        shirtBone,
        0xf5ea9d,
        [
          [y, 174, 126],
          [y + 25, 174, 126],
        ],
        32,
      );
    }
    box(shirtBone, 0x006452, 88, 369, 134, 85, 74, 8, 0, 0.34);
    box(shirtBone, white, 91, 369, 140, 48, 15, 6, 0, 0.34);
    box(shirtBone, white, 91, 369, 140, 15, 48, 6, 0, 0.34);
    for (const side of [-1, 1]) {
      box(shirtBone, 0xe9e8c8, side * 106, 318, -111, 37, 285, 14, 0, -side * 0.23);
    }
  }
  if (mira) {
    // Flared hem turns with the thighs while the bodice remains on the spine.
    const flare = (p, s, c, i, a) => {
      const fold = Math.sin(11 * a + 0.5) * 4;
      p.z += c * fold;
      p.x += s * fold;
      if (c < 0) p.z *= 0.82;
      return 0.94 + fold * 0.015;
    };
    loft(
      skirt,
      shirt,
      [
        [-386, 215, 133],
        [-356, 215, 133],
        [-257, 207, 134],
        [-100, 203, 135],
        [0, 195, 134],
        [76, 173, 125],
        [117, 163, 115],
      ],
      36,
      flare,
      0.7,
    );
    loft(
      skirt,
      edging,
      [
        [-387, 217, 135],
        [-379, 217, 135],
      ],
      36,
      flare,
      0.7,
    );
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
    for (const s of [-1, 1]) {
      strand(
        shirtBone,
        0x123e78,
        [
          [0, 528, -80],
          [s * 83, 529, -14],
          [s * 84, 504, 79],
          [s * 71, 440, 118],
          [s * 44, 350, 149],
          [s * 28, 291, 131],
          [0, 218, 123],
        ],
        7,
      );
      for (let j = 0; j < 4; j++) {
        const y = -325 + j * 96;
        for (const x of [43, 126]) {
          const z = 136 * (1 - (x / (201 - y * 0.038)) ** 2.86) ** 0.35 + 4;
          oval(skirt, edging, s * x, y, z, 5, 10, 4, 0.65);
          oval(skirt, edging, s * x + 9, y + 8, z, 4, 4, 4);
        }
      }
    }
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
    loft(
      shirtBone,
      shirt,
      [
        [482, 103, 82],
        [502, 96, 82],
        [541, 78, 73],
        [546, 74, 71],
        [545, 59, 57],
      ],
      24,
    );
    loft(
      shirtBone,
      skin,
      [
        [464, 1, 1, 114],
        [495, 23, 6, 95],
        [513, 37, 9, 82],
        [538, 41, 9, 72],
        [547, 43, 9, 69],
        [553, 32, 9, 46],
        [554, 1, 1, 37],
      ],
      12,
    );
    loft(
      shirtBone,
      edging,
      [
        [535, 82, 77],
        [542, 79, 74],
      ],
      24,
    );
    for (const s of [-1, 1]) {
      loft(
        shirtBone,
        edging,
        [
          [444, 1, 1, 122, s * 66],
          [475, 39, 12, 104, s * 64],
          [497, 40, 13, 89, s * 62],
          [536, 18, 9, 62, s * 53],
        ],
        10,
      );
    }
    strand(
      shirtBone,
      edging,
      [
        [0, 464, 114],
        [0, 440, 119],
        [0, 345, 142],
        ...(arun
          ? [
              [0, 263, 122],
              [0, 170, 111],
              [0, 93, 125],
            ]
          : []),
      ],
      3,
    );
    for (const [y, z] of [
      [458, 116],
      [392, 133],
      [330, 143],
      [268, 124],
      [200, 114],
      [133, 119],
    ]) {
      if (arun || y > 340) oval(shirtBone, white, 1, y, z, 5, 5, 3);
    }
    if (arun) {
      strand(
        shirtBone,
        0x7195c3,
        [
          [54, 379, 133],
          [97, 373, 125],
          [141, 371, 106],
        ],
        2,
      );
      strand(
        shirtBone,
        0x7195c3,
        [
          [54, 379, 133],
          [60, 286, 120],
          [102, 270, 105],
          [137, 291, 91],
          [141, 371, 106],
        ],
        1.5,
      );
      box(shirtBone, 0x293954, 123, 383, 112, 9, 40, 9, 0, 0.55);
    } else {
      // Contrast shoulder piping makes the player's back legible in motion.
      strand(
        shirtBone,
        edging,
        [
          [-192, 457, -57],
          [-124, 452, -91],
          [0, 451, -112],
          [124, 452, -91],
          [192, 457, -57],
        ],
        3.4,
      );
      for (const s of [-1, 1])
        strand(
          shirtBone,
          edging,
          [
            [s * 74, 515, -39],
            [s * 120, 479, -79],
            [s * 155, 454, -76],
          ],
          3.5,
        );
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
        [-375, 68, 76],
        [-281, 74, 83],
        [-160, 85, 99],
        [-61, 89, 109, -4],
        [5, 86, 99, -1],
        [47, 60, 72],
        [58, 1, 1],
      ],
      16,
      (p) => {
        if (mira) {
          p.x *= 0.87;
          p.z *= p.y < -240 ? 0.86 : 0.69;
        }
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
        [-202, 68, 72, -10],
        [-125, 70, 76, -9],
        [-42, 64, 65],
        [-7, 69, 68],
        [32, 58, 52],
        [50, 3, 3],
      ],
      16,
      (p, x, z, i, a) => {
        if (i < 4) p.y += 5 * Math.sin(3 * a + i) + (mira ? 46 : 0);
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
      20,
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
      20,
      undefined,
      0.77,
    );
    for (let j = 0; j < (mira ? 1 : 3); j++)
      strand(
        foot,
        mira ? gold : player ? white : 0x482a21,
        [
          [-35, 9 - j * 10, 65 + j * 20],
          [0, 17 - j * 10, 72 + j * 20],
          [35, 9 - j * 10, 65 + j * 20],
        ],
        3,
      );
    const w = mira ? 0.88 : 1;
    loft(
      upper,
      shirt,
      [
        [-332, 4, 5],
        [-313, 47, 49],
        [-288, 58, 61],
        [-252, 62, 64],
        [-224, 57, 62],
        [-160, 62, 67],
        [-90, 66, 77],
        [-35, 73, 86],
        [5, 71, 81],
        [38, 57, 68],
        [59, 31, 41],
        [63, 2, 3],
      ],
      16,
      (p) => {
        p.x *= w;
        p.z *= w;
        if (player && p.y < -150) p.y = -150 + (p.y + 150) * 0.37;
      },
    );
    if (player) {
      loft(
        upper,
        edging,
        [
          [-204, 57, 60],
          [-193, 64, 66],
          [-185, 62, 65],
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
        [-283, 28, 31],
        [-239, 30, 34],
        [-197, 33, 37],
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
        ],
        16,
      );
      loft(
        fore,
        edging,
        [
          [-104, 43, 50],
          [-103, 49, 56],
          [-99, 59, 65],
          [-85, 61, 66],
          [-48, 61, 66],
          [-45, 54, 58],
        ],
        16,
      );
    }
    if (s === 1) {
      loft(
        fore,
        mira ? gold : 0x342f2c,
        [
          [-246, 32, 37],
          [-242, 34, 40],
          [-225, 35, 40],
          [-223, 32, 36],
        ],
        14,
      );
      if (!mira) {
        oval(fore, 0xadacad, 33, -235, 0, 7, 21, 21);
        oval(fore, 0x142531, 38, -235, 0, 5, 17, 17);
      }
    }
    // The palm faces inward at rest. The thumb is on the leading edge.
    loft(
      hand,
      skin,
      [
        [-99, 1, 1],
        [-84, 17, 34],
        [-65, 22, 42],
        [-41, 24, 40],
        [-16, 24, 32],
        [10, 24, 29],
      ],
      12,
    );
    strand(
      hand,
      skin,
      [
        [0, -19, 19],
        [-s * 8, -42, 39],
        [-s * 19, -68, 49],
        [-s * 23, -86, 43],
      ],
      (t) => (t > 0.86 ? (10 * (1 - t)) / 0.14 : 15 - 6 * t),
      8,
      10,
    );
    finger.position.y = -72;
    for (let i = 0; i < 4; i++) {
      const z = 29 - i * 19,
        len = [83, 89, 83, 67][i];
      strand(
        i === 0 ? hand : finger,
        skin,
        [
          [0, 0, z],
          [0, -len * 0.42, z],
          [-s * 5, -len * 0.75, z - 1],
          [-s * 13, -len, z - 2],
        ].map(([x, y, z]) => [x, y - (i === 0 ? 72 : 0), z]),
        (t) => (t < 0.9 ? 10.7 - 2 * t : 8.7 * (1 - t) * 10),
        7,
        10,
      );
    }
    return { s, thigh, shin, foot, upper, fore, hand, finger };
  });
  const folds = mira ? sides.map(() => joint("Pleat")) : null;
  const mesh = g.finish();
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
