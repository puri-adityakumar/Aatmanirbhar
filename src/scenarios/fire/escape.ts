import * as T from "three";
import { seeded } from "../../environment/build.js";
import { contacts, enamel, floor, group, layer, panel, surface } from "./materials.ts";
import { paint, sign, tile } from "./paint.ts";
import {
  drop,
  firstStep,
  flight,
  floorAt,
  hall,
  landing,
  meeting,
  outside,
  secondStep,
  stairDoor,
  stairWidth,
  tread,
} from "./plan.ts";

const grey = "#686e6e",
  dark = "#253638",
  cream = "#e9ded0",
  green = "#126956";
const cross = -Math.PI / 2;

function plate(number: number) {
  return enamel(
    paint(
      (c, w, h) => {
        c.fillStyle = dark;
        c.fillRect(0, 0, w, h);
        c.fillStyle = "#fff2ca";
        c.font = "bold 70px sans-serif";
        c.textAlign = "center";
        c.fillText(String(number), w / 2, h / 2 + 25);
      },
      192,
      96,
    ),
  );
}

export function corridor(parent: T.Group) {
  const a = layer(parent);
  const { box, trim, lit } = a;
  const stone = tile("#c7d2cf", "#718787", 4);
  stone.repeat.set(4, 1.65);
  floor(parent, surface(stone, 0.35), 10.7, 4.43, 1.7, 0, hall);
  box("#f4ede1", 10.8, 0.14, 4.53, 1.7, 3.17, hall);
  box(cream, 10.72, 3.1, 0.16, 1.7, 1.55, -4.48);
  box(cream, 0.16, 3.1, 4.5, -3.68, 1.55, hall);
  box(cream, 3.46, 3.1, 0.16, 5.32, 1.55, 0);
  for (const z of [-4.38, -0.102]) {
    const back = z < -1;
    for (const [x, w] of back
      ? [[1.7, 10.63]]
      : [
          [-2.2, 2.8],
          [3.95, 6.3],
        ]) {
      box("#397577", w, 1, 0.04, x, 0.5, z);
      trim.box("#c39f70", w, 0.045, 0.055, x, 1, z);
      box(dark, w, 0.14, 0.056, x, 0.07, z);
      box(dark, w, 0.016, 0.13, x, 0.011, z + (back ? 0.26 : -0.26));
    }
  }
  // Recessed doors along the landing and the first floor lift.
  for (const [x, id] of [
    [-2.46, 102],
    [4.87, 103],
  ]) {
    box(dark, 1.48, 2.46, 0.17, x, 1.23, -4.32);
    box("#875038", 1.31, 2.37, 0.056, x, 1.185, -4.209);
    for (let i = 0; i < 4; i++) box("#a36943", 1.13, 0.47, 0.015, x, 0.35 + i * 0.54, -4.172);
    trim.box("#e7ae53", 0.15, 0.04, 0.09, x + 0.47, 1.01, -4.12);
    panel(parent, plate(id), 0.35, 0.175, x, 1.63, -4.15);
  }
  panel(parent, plate(101), 0.35, 0.175, 1.18, 1.52, -0.14, Math.PI);
  box("#292e33", 2.18, 2.53, 0.18, 0, 1.265, -4.26);
  for (const s of [-1, 1]) {
    trim.box(grey, 0.13, 2.54, 0.21, s * 1.045, 1.27, -4.2);
    trim.box("#8e9a9f", 0.959, 2.35, 0.045, s * 0.486, 1.175, -4.133);
    trim.box("#bbc1be", 0.025, 2.35, 0.018, s * 0.94, 1.175, -4.102);
  }
  trim.box("#93a2a6", 2.19, 0.19, 0.18, 0, 2.44, -4.175);
  trim.box(dark, 0.17, 0.44, 0.18, 1.26, 1.05, -4.25);
  for (const y of [0.96, 1.14])
    lit.drum("#ff925f", 0.034, 0.023, 1.26, y, -4.156, [Math.PI / 2, 0, 0]);
  panel(parent, plate(1), 0.32, 0.16, 0, 2.44, -4.077);
  panel(parent, enamel(sign("lift")), 0.62, 0.62, -0.47, 1.53, -4.101);
  const right = enamel(sign("right"));
  panel(parent, right, 1.14, 0.57, 1.82, 1.64, -4.31);
  panel(parent, right, 0.68, 0.34, 1.72, 0.45, -4.31);
  // Flush mail slots and a low photoluminescent trail at the turn.
  for (let row = 0; row < 2; row++)
    for (let col = 0; col < 4; col++) {
      const x = 2.15 + col * 0.41,
        y = 1.25 + row * 0.34;
      trim.box("#52666a", 0.407, 0.337, 0.082, x, y, -0.118);
      trim.box("#96a393", 0.383, 0.309, 0.014, x, y, -0.166);
      box(dark, 0.28, 0.026, 0.02, x, y + 0.068, -0.178);
      box("#f5e8b6", 0.125, 0.042, 0.018, x + 0.076, y - 0.046, -0.18);
      trim.drum("#745b37", 0.019, 0.019, x - 0.117, y - 0.048, -0.18, [Math.PI / 2, 0, 0]);
    }
  for (let i = 0; i < 4; i++) {
    const x = 0.84 + 1.56 * i;
    for (const s of [-1, 1])
      box("#008960", 0.35, 0.006, 0.095, x, 0.004, hall + 0.12 * s, 0.86 * s);
  }
  // Lit stair pictograms above the push bars and at crawling height.
  const down = enamel(sign("stairs"));
  for (const s of [-1, 1]) {
    box("#347368", 0.2, 3.1, 0.9, stairDoor, 1.55, hall + s * 1.75);
    trim.box(dark, 0.22, 2.41, 0.1, stairDoor, 1.205, hall + s * 1.32);
  }
  box("#347368", 0.2, 0.7, 2.7, stairDoor, 2.75, hall);
  panel(parent, down, 1.16, 0.58, 6.88, 2.735, hall, cross);
  panel(parent, down, 0.61, 0.305, 6.88, 0.64, hall - 1.77, cross);
  const leaves = [-1, 1].map((side) => {
    const wing = group(stairDoor, 0, hall + side * stairWidth, 0, parent);
    const parts = layer(wing);
    const z = -side * 0.65;
    parts.box("#245852", 0.095, 2.38, 1.289, 0, 1.19, z);
    parts.trim.box("#b6c3b5", 0.04, 0.76, 0.43, -0.042, 1.69, z);
    parts.lit.box("#9eb4a9", 0.025, 0.67, 0.34, -0.057, 1.69, z);
    parts.trim.box("#bb8c3f", 0.152, 0.115, 1.02, -0.096, 1.03, z);
    parts.box("#d9d5ba", 0.037, 0.215, 1.12, -0.046, 0.16, z);
    if (side < 0) panel(wing, down, 0.66, 0.33, -0.081, 1.65, z, cross);
    parts.finish();
    return wing;
  });
  // Emergency lights and overhead fire riser, with clamps at every bay.
  trim.rod("#ad251c", 0.049, [-3.5, 2.83, -3.91], [6.91, 2.83, -3.91]);
  for (const x of [-2, 1.4, 4.94]) {
    trim.box("#535b5b", 1.64, 0.079, 0.38, x, 3.051, hall);
    lit.box("#f9ffea", 1.54, 0.052, 0.27, x, 3, hall);
    trim.box(grey, 0.05, 0.27, 0.13, x, 2.96, -3.91);
  }
  const light = new T.PointLight("#c1f7ff", 11, 6, 1.42);
  light.position.set(1.56, 2.74, hall);
  parent.add(light);
  a.finish();
  return { leaves, light };
}

export function stairwell(parent: T.Group) {
  const a = layer(parent);
  const { box, trim, lit } = a;
  // The landing breaks up the two flights with a speckled stone finish.
  const aggregate = tile("#cfc4aa", "#8e8a72", 1);
  const nonslip = surface(aggregate, 0.93);
  const riser = drop / (flight * 2);
  const segments = [
    7,
    firstStep,
    firstStep + flight * tread,
    secondStep,
    secondStep + flight * tread,
    outside,
  ];
  for (const [i, start] of [firstStep, secondStep].entries()) {
    for (let j = 0; j < flight; j++) {
      const x = start + tread * (j + 0.5);
      const y = -(i * flight + j + 1) * riser;
      box("#afa798", tread, riser + 0.2, 2.94, x, y - (riser + 0.2) / 2, hall);
      trim.box("#515453", 0.038, 0.02, 2.86, x + tread / 2 - 0.04, y + 0.003, hall);
      box("#f3c849", 0.042, 0.024, 2.89, x + tread / 2 - 0.014, y, hall);
    }
  }
  for (const start of [7, firstStep + flight * tread, secondStep + flight * tread]) {
    const width = start === 7 ? firstStep - 7 : start < secondStep ? landing : outside - start;
    box("#c9c1ae", width, 0.25, 3, start + width / 2, floorAt(start) - 0.125, hall);
  }
  box(cream, 10, 0.2, 3, 12, 3.16, hall);
  floor(parent, nonslip, landing - 0.08, 2.79, secondStep - landing / 2, -drop / 2 + 0.002, hall);
  for (const s of [-1, 1]) {
    const z = hall + s * 1.53;
    box("#dfd4bf", 10, 6.25, 0.16, 12, 0, z);
    for (let i = 1; i < segments.length; i++) {
      const start = segments[i - 1],
        end = segments[i];
      const rise = floorAt(end) - floorAt(start);
      const angle = Math.atan2(rise, end - start),
        x = (start + end) / 2;
      box(
        "#22706e",
        Math.hypot(end - start, rise) + 0.34,
        1.64,
        0.047,
        x,
        floorAt(x) + 0.14,
        z - s * 0.09,
        [0, 0, angle],
      );
      for (const h of [0.6, 0.91])
        trim.rod(
          h > 0.7 ? "#c79149" : grey,
          0.037,
          [start, floorAt(start) + h, z - s * 0.23],
          [end, floorAt(end) + h, z - s * 0.23],
        );
      for (const u of [0, 0.5]) {
        const x = start + u * (end - start);
        trim.rod(
          grey,
          0.024,
          [x, floorAt(x) + 0.78, z - s * 0.1],
          [x, floorAt(x) + 0.91, z - s * 0.23],
        );
      }
    }
    for (const x of [8.42, 12.45, 15.8]) {
      const y = floorAt(x) + 1.87;
      box("#846849", 1.21, 0.21, 0.12, x, y, z - s * 0.13);
      lit.box("#fff1bf", 1.04, 0.12, 0.04, x, y, z - s * 0.2);
      for (const dx of [-0.45, 0.45]) trim.box(grey, 0.025, 0.18, 0.058, x + dx, y, z - s * 0.218);
    }
  }
  a.finish();
}

export function courtyard(parent: T.Group) {
  const yard = group(0, -drop, hall, 0, parent);
  const a = layer(yard);
  const { box, trim } = a;
  const random = seeded(513);
  const shade = contacts();
  const stone = tile("#e2b58c", "#996d59", 6);
  stone.repeat.set(4.5, 3);
  floor(yard, surface(stone), 13.5, 9, 23.75, 0, 0);
  box("#648641", 42, 0.1, 58, 28, -0.072, 0);
  box("#efe4c6", 0.2, 9, 26, 16.88, 7.55, 0);
  for (const s of [-1, 1]) {
    box("#e0a673", 0.25, 3.2, 10, 16.88, 1.6, s * 6.45);
    box("#f3ddd0", 0.65, 3.2, 0.54, 16.86, 1.6, s * 1.58);
    box("#b9895b", 13.3, 0.26, 0.27, 23.5, 0.13, 4.08 * s);
    box("#eed6b8", 13.3, 0.08, 0.36, 23.5, 0.29, 4.08 * s);
    for (const x of [19.5, 23.6, 27.34]) {
      const z = 4.7 * s;
      trim.rod("#5d4432", 0.135, [x, 0, z], [x, 3.9, z + 0.28]);
      for (let i = 0; i < 5; i++) {
        const dx = 2.33 * random() - 1.165,
          dz = 2.7 * random() - 1.35;
        trim.rod("#6f4936", 0.063, [x, 1.65, z], [x + dx, 3.23, z + dz]);
      }
    }
  }
  // Masked sprays around a solid core give the crowns and hedges a broken
  // silhouette. One instanced draw, with depth writes and no alpha sorting.
  const leaflet = paint((c, w) => {
    const rng = seeded(772);
    for (let i = 0; i < 600; i++) {
      const angle = rng() * 2 * Math.PI,
        distance = Math.sqrt(rng()) * w * 0.44;
      const x = w / 2 + Math.cos(angle) * distance,
        y = w / 2 + Math.sin(angle) * distance * 0.91;
      c.fillStyle = `hsl(${74 + rng() * 26},${31 + rng() * 36}%,${26 + rng() * 35 - y * 0.059}%)`;
      c.beginPath();
      c.ellipse(x, y, 4 + rng() * 9, 2 + rng() * 3, angle + rng(), 0, Math.PI * 2);
      c.fill();
    }
  }, 256);
  const leaves = new T.InstancedMesh(
    new T.PlaneGeometry(),
    new T.MeshStandardMaterial({
      map: leaflet,
      side: T.DoubleSide,
      alphaTest: 0.53,
      roughness: 0.97,
    }),
    248,
  );
  const spray = new T.Object3D();
  let leafIndex = 0;
  function foliage(x: number, y: number, z: number, width: number) {
    spray.position.set(x, y, z);
    spray.scale.set(width, width * 0.77, 1);
    spray.rotation.set(
      0.12 * Math.sin(leafIndex),
      cross + Math.sin(leafIndex * 1.83) * 1.03,
      0.24 * Math.cos(leafIndex),
    );
    spray.updateMatrix();
    leaves.setMatrixAt(leafIndex++, spray.matrix);
  }
  leaves.receiveShadow = true;
  yard.add(leaves);
  const cluster = new T.DodecahedronGeometry(1, 0);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 62; i++) {
      const x = 17.42 + random() * 11.24;
      a.part(
        cluster,
        i % 3 ? "#527d30" : "#729131",
        0.59,
        0.3 + random() * 0.49,
        0.63,
        x,
        0.38,
        s * (4.56 + random() * 0.51),
        i * 0.74,
      );
      foliage(x, 0.76, s * 4.19, 1.13);
      const y = random() * 1.86;
      foliage(Math.max(x, outside + 2), 3.36 + y, s * (2.87 + Math.sin(i) * 0.79), 2.89);
      a.part(
        cluster,
        y < 0.63 ? "#3e712d" : i % 5 ? "#72a43e" : "#d94b29",
        1.21,
        1.15,
        1.36,
        x,
        3.57 + y,
        s * (3.27 + random() * 3.37),
        i * 1.91,
      );
    }
  }
  // Set-back apartment blocks and balcony rails close the view on three sides.
  for (let i = 0; i < 3; i++) {
    const block = group(
      i === 0 ? 38 : 24,
      0,
      i === 0 ? 0 : i === 1 ? -14 : 14,
      i === 0 ? cross : i === 1 ? 0 : Math.PI,
      yard,
    );
    const b = layer(block);
    b.box(i % 2 ? "#eeb888" : "#ffe7bc", 34, 13, 0.32, 0, 6.5, 0);
    for (let col = -5; col <= 5; col++) {
      b.box("#bb7656", 0.37, 13.22, 0.56, col * 3 - 1.45, 6.61, 0.21);
      for (let row = 0; row < 4; row++) {
        const y = 1.42 + row * 3.16;
        b.box("#425459", 1.87, 2.33, 0.14, col * 3, y, 0.23);
        b.box(random() < 0.48 ? "#75949b" : "#91adae", 1.72, 2.17, 0.09, col * 3, y, 0.36);
        if (random() < 0.63) {
          b.box("#efe0bd", 0.54, 2.14, 0.036, col * 3 - 0.58, y, 0.426);
          b.box("#d6c4a4", 0.12, 2.14, 0.036, col * 3 - 0.39, y, 0.45);
        }
        if (random() < 0.45) {
          b.box("#b25232", 0.58, 0.22, 0.23, col * 3 + 0.77, y - 0.49, 1.13);
          b.part(cluster, "#6a8d3b", 0.36, 0.26, 0.22, col * 3 + 0.77, y - 0.26, 1.13);
        }
        b.box("#edf4e9", 0.049, 2.22, 0.09, col * 3, y, 0.42);
        b.box("#ffeeca", 2.87, 0.19, 1.24, col * 3, y - 1.15, 0.72);
        b.box("#b06a45", 2.74, 0.59, 0.17, col * 3, y - 0.84, 1.22);
        b.box("#4c5350", 2.74, 0.056, 0.056, col * 3, y - 0.26, 1.22);
        for (const dx of [-1.16, -0.58, 0, 0.58, 1.16])
          b.box(grey, 0.043, 0.42, 0.043, col * 3 + dx, y - 0.44, 1.22);
      }
    }
    b.finish();
  }
  for (const z of [-2.5, 2.5]) {
    box("#f6e4ba", 8.26, 0.024, 0.09, 21.16, 0, z);
    for (let i = 0; i < 5; i++) {
      trim.drum("#2a4645", 0.105, 0.78, 18.71 + i * 1.92, 0.39, z * 1.47, 0);
      a.lit.drum("#ffe3a5", 0.095, 0.131, 18.71 + i * 1.92, 0.72, z * 1.47, 0);
    }
  }
  box("#af754c", 0.37, 0.5, 8.2, 28.2, 0.25, 0);
  box("#e3c4a8", 0.46, 0.1, 8.2, 28.2, 0.55, 0);
  for (let i = 0; i < 27; i++) {
    a.part(
      cluster,
      i % 2 ? "#396e4c" : "#579345",
      0.81,
      0.38 + random() * 0.44,
      0.57,
      28.72,
      0.6,
      i * 0.38 - 4.9,
      i,
    );
  }
  const x = meeting + 1;
  trim.drum(grey, 0.059, 2.47, x, 1.24, 0, 0);
  box(green, 0.11, 1.56, 1.56, x, 1.94, 0);
  panel(yard, enamel(sign("meet")), 1.5, 1.5, x - 0.058, 1.94, 0, cross);
  shade(yard, x, 0, 2.04, 2.1);
  a.finish();
}
