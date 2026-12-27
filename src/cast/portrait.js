export function portrait(g, torso, { mira, arun, skin, lip, hair, lock }) {
  const { joint, loft, oval, strand } = g;
  const head = joint("Head", torso),
    jaw = joint("Jaw", head),
    eyes = joint("Eyelids", head);
  const lashes = joint("Closed eyes", head);
  const pony = joint("Ponytail", head),
    brows = [];
  const dark = 0x25161a;
  // Sculpted cheek planes, recessed sockets, broad temples and a tapered jaw.
  const jawWidth = mira ? 43 : 56;
  loft(
    head,
    skin,
    [
      [-39, 1, 1, 60],
      [-36, 25, 28, 58],
      [-25, jawWidth, 56, 39],
      [-9, jawWidth + 14, 72, 26],
      [11, mira ? 73 : 79, 87, 14],
      [31, mira ? 84 : 88, 97, 5],
      [51, 94, 102, 0],
      [68, 94, 98, -2],
      [82, 93, 102, -1],
      [94, 94, 104, -1],
      [119, 93, 104, -3],
      [141, 89, 99, -6],
      [160, 77, 87, -9],
      [181, 51, 59, -11],
      [191, 1, 1, -8],
    ],
    36,
    (p, s, c, i) => {
      if (c <= 0) return 0.88;
      const outer = Math.abs(s);
      if (i === 6) p.z += 5 * Math.sin(outer * Math.PI);
      if (i === 7 || i === 8) return 0.95 - 0.21 * Math.sin(outer * Math.PI);
      if (i === 4 || i === 5) p.z += 3 * Math.cos(outer * Math.PI);
      return i < 4 ? 0.83 : 1;
    },
    0.89,
  );
  // Nose bridge, tip, alae and nostrils.
  loft(
    head,
    skin,
    [
      [22, 3, 4, 103],
      [26, 13, 12, 108],
      [31, 16, 15, 110],
      [38, 14, 14, 111],
      [48, 11, 11, 106],
      [79, 10, 9, 96],
      [91, 3, 3, 96],
    ],
    14,
  );
  for (const s of [-1, 1]) {
    oval(head, skin, s * 13, 31, 108, 8, 6, 9);
    oval(head, 0x733929, s * 10, 26, 115, 4, 2, 3);
    oval(head, skin, s * 93, 44, -4, 16, 30, 16, -s * 0.18);
    oval(head, lip, s * 101, 46, 5, 6, 17, 8, -s * 0.22);
    oval(head, skin, s * 98, 40, 10, 6, 11, 6);
    if (mira) {
      oval(head, 0xfdd58a, s * 97, 21, 10, 6, 6, 6);
      oval(head, 0x397775, s * 98, 11, 11, 5, 8, 5);
    }
    strand(
      lashes,
      dark,
      [
        [s * 17, 66, 97],
        [s * 30, 62, 97],
        [s * 46, 62, 91],
        [s * 56, 65, 84],
        [s * 62, 68, 78],
      ],
      (t) => 0.5 + 1.6 * Math.sin(t * Math.PI),
    );
    const eye = joint("Eye", eyes);
    eye.position.set(s * 39, 0, 91);
    eye.rotation.y = s * 0.36;
    loft(
      eye,
      0xfff1db,
      [
        [-10, 1, 1],
        [-8, 13, 4],
        [-3, 21, 6],
        [2, 22, 7],
        [8, 15, 5],
        [11, 1, 1],
      ],
      16,
      (p) => {
        p.y += s * p.x * 0.09;
      },
    );
    oval(eye, 0x502819, -s * 2, 1, 6, 10.6, 10.7, 2, 0, 0, 14);
    oval(eye, 0x1b1316, -s * 2, 1, 7, 7.5, 8, 2);
    oval(eye, 0xfffcf5, 2, 5, 9, 2.7, 2.6, 1.2);
    strand(
      eye,
      dark,
      [
        [-s * 22, -2, 0],
        [-s * 10, 9, 4],
        [s * 6, 11, 5],
        [s * 19, 7, 2],
        [s * (mira ? 27 : 23), 4, -1],
      ],
      (t) => 0.7 + 2.1 * Math.sin(t * Math.PI),
    );
    const brow = joint("Brow", head);
    brow.position.set(s * 39, 93, 95);
    brow.rotation.y = s * 0.37;
    strand(
      brow,
      hair,
      [
        [-s * 23, -3, 1],
        [-s * 12, 2, 4],
        [s * 6, 6, 4],
        [s * 18, 4, 2],
        [s * 27, -3, -3],
      ],
      (t) => 0.4 + (mira ? 4.2 : 5.7) * Math.sin(t ** 0.75 * Math.PI) ** 0.5,
    );
    brows.push(brow);
  }
  if (mira) oval(head, 0x95232b, 0, 101, 104, 4, 4, 2);
  const mouth = joint("Mouth", head);
  mouth.position.set(0, 4, 104);
  oval(mouth, 0x411f24, 0, 0, 1, 26, 7, 3);
  oval(mouth, 0xffede0, 0, 4, 3, 20, 2.8, 1.4);
  jaw.position.set(0, 4, 104);
  strand(
    jaw,
    lip,
    [
      [-27, 3, -5],
      [-14, -3, 0],
      [0, -5, 1],
      [14, -3, 0],
      [27, 3, -5],
    ],
    (t) => 0.5 + 4 * Math.sin(t * Math.PI),
  );
  strand(
    head,
    lip,
    [
      [-28, 8, 99],
      [-10, 9, 105],
      [0, 8, 106],
      [10, 9, 105],
      [28, 8, 99],
    ],
    (t) => 0.5 + 3 * Math.sin(t * Math.PI),
  );
  if (arun) {
    loft(
      head,
      hair,
      [
        [-48, 1, 1, 62],
        [-46, 35, 35, 57],
        [-34, 68, 65, 36],
        [-15, 81, 77, 25],
        [0, 83, 71, 29],
        [4, 77, 65, 30],
      ],
      28,
      (p, s, c, i) => {
        if (i >= 3) p.y += (i - 2) * 16 * Math.abs(s) ** 4;
        p.z += 5 * c;
      },
      0.78,
    );
    for (const s of [-1, 1]) {
      strand(
        head,
        hair,
        [
          [s * 0.3, 18, 106],
          [s * 17, 16, 104],
          [s * 30, 9, 99],
          [s * 40, -9, 91],
        ],
        (t) => 4 + 4 * Math.sin(t * Math.PI),
        8,
      );
      strand(
        head,
        hair,
        [
          [s * 86, 87, 36],
          [s * 87, 43, 34],
          [s * 80, 12, 42],
          [s * 63, -13, 55],
        ],
        (t) => 5 + 7 * Math.sin(t * Math.PI),
        8,
      );
    }
  }
  // The hairline rises at the temples and wraps down behind the ears.
  loft(
    head,
    hair,
    [
      [-3, 69, 73, -13],
      [37, 100, 108, -10],
      [88, 106, 117, -11],
      [128, 102, 113, -13],
      [162, 92, 102, -14],
      [189, 68, 79, -14],
      [201, 34, 44, -12],
      [204, 1, 1, -10],
    ],
    32,
    (p, s, c, i) => {
      const line = 128 * Math.max(0, c) ** 0.56 + 18 * Math.abs(s);
      if (!i) p.y += 14;
      p.y += line * [1, 0.83, 0.5, 0.28, 0.1, 0, 0, 0][i];
      if (i < 4) p.z -= Math.max(0, c) ** 3 * [14, 7, 3, 0][i];
    },
  );
  if (mira) {
    for (const s of [-1, 1]) {
      for (let j = 0; j < 4; j++) {
        strand(
          head,
          j % 2 ? lock : hair,
          [
            [-14, 148 + j * 12, 91 - j * 9],
            [s * 53, 140 + j * 11, 82 - j * 5],
            [s * 93, 106 + j * 13, 36],
            [s * 95, 77 + j * 11, -32],
            [s * 63, 53 + j * 8, -87],
            [0, 39, -121],
          ],
          (t) => 1 + 10 * Math.sin(Math.PI * t) ** 0.55,
          7,
        );
      }
    }
    pony.position.set(0, 38, -117);
    oval(pony, 0x9f4029, 0, 0, -10, 32, 31, 24);
    loft(
      pony,
      hair,
      [
        [-243, 1, 1, -39, 9],
        [-214, 26, 23, -42, 16],
        [-170, 43, 37, -55, 18],
        [-119, 48, 42, -60, 9],
        [-72, 41, 39, -51],
        [-44, 48, 41, -43],
        [-12, 43, 31, -40],
        [7, 24, 25, -22],
        [15, 1, 1, -21],
      ],
      18,
    );
  } else {
    const sweep = arun ? 1 : -1;
    for (let j = 0; j < 6; j++) {
      strand(
        head,
        j % 2 ? hair : lock,
        [
          [sweep * 65, 134 + j * 7, 66 - j * 8],
          [sweep * 28, 157 + j * 8, 87 - j * 9],
          [-sweep * 35, 158 + j * 9, 88 - j * 10],
          [-sweep * 82, 135 + j * 10, 48 - j * 8],
          [-sweep * 97, 107 + j * 9, -10],
          [-sweep * 71, 70, -85],
        ],
        (t) => 3 + (arun ? 16 : 11) * Math.sin(t * Math.PI) ** 0.55,
        9,
      );
    }
    for (const s of [-1, 1])
      strand(
        head,
        hair,
        [
          [s * 89, 63, 29],
          [s * 95, 99, 32],
          [s * 85, 139, 29],
          [s * 56, 167, 16],
        ],
        (t) => 5 + 12 * Math.sin(t * Math.PI),
        8,
      );
    if (!arun) {
      // Thin tortoiseshell frames.
      for (const s of [-1, 1]) {
        const frame = joint("Frame", head);
        frame.position.set(s * 41, 67, 105);
        frame.rotation.y = s * 0.27;
        strand(
          frame,
          0x382b2a,
          [
            [-32, 11, 0],
            [-21, 19, 0],
            [25, 18, 0],
            [33, 11, 0],
            [28, -12, 0],
            [16, -18, 0],
            [-21, -17, 0],
            [-30, -8, 0],
            [-32, 11, 0],
          ],
          2.5,
          6,
          24,
        );
        strand(
          head,
          0x382b2a,
          [
            [s * 71, 78, 97],
            [s * 91, 82, 65],
            [s * 98, 72, -12],
          ],
          2.7,
        );
      }
      strand(
        head,
        0x382b2a,
        [
          [-10, 74, 113],
          [0, 77, 114],
          [10, 74, 113],
        ],
        2.5,
      );
    }
  }
  eyes.position.set(0, 67, 0);
  return { head, jaw, mouth, eyes, lashes, brows, pony };
}
