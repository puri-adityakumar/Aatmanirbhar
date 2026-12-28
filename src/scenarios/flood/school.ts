import * as T from "three";
import { fittings, seeded } from "../../environment/build.js";
import { stairs, terrace, top } from "./drill.ts";
import { signs } from "./signs.ts";
import type { Language } from "../../languages.ts";

type Kit = ReturnType<typeof fittings>;
const cream = 0xffe4b6,
  green = 0x008665,
  rail = 0x264550,
  saffron = 0xffb72c;

function forecourt(kit: Kit) {
  const { box, drum } = kit;
  const random = seeded(691);
  box(0x535553, 11.75, 0.9, 8.7, 0.875, -0.472, 6.35);
  for (let i = 0; i < 17; i++) {
    for (let j = 0; j < 14; j++) {
      const x = -4.66 + i * 0.69,
        z = 2.31 + j * 0.62;
      const tint = new T.Color(0xc09b7b).lerp(new T.Color(0x856c5a), random() * 0.58);
      box(tint, 0.681, 0.025, 0.613, x, -0.0125, z);
    }
  }

  // Low parapets leave only the two actual street exits and the school gate.
  for (const [x, z, w, d] of [
    [-3.4, 2.07, 3.2, 0.19],
    [-4.9, 3.06, 0.2, 2.12],
    [-4.9, 9.23, 0.2, 2.94],
  ]) {
    box(0xb56d50, w, 0.6, d, x, 0.3, z);
    box(cream, w + 0.045, 0.09, d + 0.045, x, 0.64, z);
  }
  for (const [x, z] of [
    [-1.7, 2.08],
    [1.52, 2.08],
    [-4.9, 4.15],
    [-4.9, 7.76],
  ]) {
    drum(rail, 0.107, 0.82, x, 0.41, z);
    for (const y of [0.38, 0.67]) drum(saffron, 0.11, 0.145, x, y, z);
  }
  for (let i = 0; i < 9; i++) {
    box(i % 2 ? rail : saffron, 0.35, 0.02, 0.16, -1.49 + i * 0.35, 0.012, 2.11);
    box(i % 2 ? rail : saffron, 0.16, 0.02, 0.39, -4.9, 0.012, 4.4 + i * 0.39);
  }
  // An electrical warning faces the forecourt, well away from the wires.
  drum(rail, 0.046, 1.58, -4.89, 0.8, 4.03);
  box(rail, 0.085, 0.75, 0.68, -4.89, 1.44, 4.03);
  box(saffron, 0.015, 0.66, 0.59, -4.84, 1.44, 4.03);
  for (const s of [-1, 1]) {
    kit.rod(
      0x11191c,
      0.043,
      [-4.82, 1.44, 4.03 + s * 0.105],
      [-4.82, 1.44 + s * 0.238, 4.03 - s * 0.1],
    );
  }
  box(0x11191c, 0.05, 0.075, 0.24, -4.82, 1.44, 4.03);
  // Stacked fruit crates by the closed vegetable shop.
  const orange = new T.IcosahedronGeometry(1, 0);
  for (const [z, levels] of [
    [4, 2],
    [4.85, 3],
    [5.7, 1],
    [6.55, 2],
  ]) {
    for (let i = 0; i < levels; i++) {
      box(0x275468, 0.7, 0.36, 0.8, 6.07, 0.18 + 0.38 * i, z);
      for (const y of [0.04, 0.31]) box(0x52818a, 0.73, 0.05, 0.82, 6.07, y + 0.38 * i, z);
      for (let j = -3; j <= 3; j++)
        box(0x13384b, 0.012, 0.13, 0.06, 5.718, 0.18 + 0.38 * i, z + j * 0.1);
    }
    for (let i = 0; i < 20; i++) {
      const a = 5.85 + (i % 4) * 0.15,
        b = z - 0.3 + Math.floor(i / 4) * 0.15;
      kit.part(orange, levels === 2 ? 0xe88727 : 0x97ae42, 0.08, 0.083, 0.08, a, levels * 0.38, b);
    }
  }
}

function flights(kit: Kit) {
  const { box, rod } = kit;
  const { x, width, foot, rise, run, count, landing } = stairs;
  box(0x837a69, width, 0.98, 1.2, x, -0.49, 1.4);
  for (let flight = 0; flight < 2; flight++) {
    const y = flight * count * rise,
      z = foot - flight * (count * run + landing);
    if (flight) box(0xb5a28a, width, y + 1, landing, x, (y - 1) / 2, z + landing / 2);
    for (let i = 0; i < count; i++) {
      const h = y + (i + 1) * rise,
        edge = z - i * run;
      box(i % 2 ? 0xb4a88f : 0xcac2ab, width, h + 1, run, x, (h - 1) / 2, edge - run / 2);
      box(0xe8ae3e, width, 0.042, 0.054, x, h - 0.017, edge - 0.021);
      box(0x4f5759, width, 0.01, 0.019, x, h + 0.003, edge - 0.075);
    }
    for (const side of [-1, 1]) {
      const a = x + side * (width / 2 - 0.09);
      for (const offset of [0.55, 1]) {
        rod(rail, 0.037, [a, y + offset, z], [a, y + offset + count * rise, z - count * run]);
        rod(rail, 0.037, [a, y + offset, z], [a, y + offset, z + landing]);
      }
      for (let i = 0; i <= count; i += 3)
        rod(rail, 0.043, [a, y + i * rise, z - i * run], [a, y + i * rise + 1, z - i * run]);
    }
  }
  for (const side of [-1, 1]) {
    const a = x + (side * width) / 2;
    box(0xe7b678, 0.26, 3.56, 0.29, a, 1.78, 2);
    box(green, 0.3, 0.75, 0.32, a, 0.375, 2);
  }
  box(green, 4.36, 0.79, 0.25, x, 3.16, 2);
}

function shelter(kit: Kit) {
  const { box, drum } = kit;
  const y = terrace;
  box(0xb99171, 8, y + 1, 13 + top, 5.7, (y - 1) / 2, (top - 13) / 2);
  box(0xecc382, 8, 7.55, 5, 5.7, y + 2.75, -15.5);
  box(green, 8, 0.96, 0.09, 5.7, y + 0.48, -12.93);
  box(0x535a53, 8.36, 0.19, 4.2, 5.7, y + 3.02, -11);
  box(green, 8.36, 0.28, 0.11, 5.7, y + 2.97, -8.92);
  box(cream, 8.42, 0.21, 5.4, 5.7, y + 6.5, -15.42);
  for (const x of [1.83, 9.57]) {
    box(cream, 0.23, 3, 0.23, x, y + 1.5, -9.12);
    box(green, 0.24, 0.75, 0.26, x, y + 0.375, -9.12);
    box(cream, 0.16, 0.75, 6.4, x, y + 0.375, top - 3.2);
    box(green, 0.21, 0.09, 6.4, x, y + 0.78, top - 3.2);
  }
  box(cream, 4, 0.78, 0.16, 7.7, y + 0.39, top - 0.08);
  box(green, 4.05, 0.09, 0.21, 7.7, y + 0.8, top - 0.08);
  for (const x of [3.16, 5.7, 8.21]) {
    for (const h of [1.56, 4.68]) {
      if (x === 5.7 && h === 1.56) {
        box(0x294245, 1.86, 2.5, 0.22, x, y + 1.25, -12.9);
        for (const s of [-1, 1]) {
          box(0x126854, 0.84, 2.36, 0.13, x + s * 0.44, y + 1.18, -12.75);
          drum(saffron, 0.034, 0.27, x + s * 0.13, y + 1.14, -12.64);
        }
      } else {
        box(cream, 2, 1.62, 0.13, x, y + h, -12.83);
        box(0x23444d, 1.79, 1.47, 0.13, x, y + h, -12.77);
        for (let j = -2; j <= 2; j++) box(0xffda89, 0.29, 1.28, 0.055, x + j * 0.34, y + h, -12.69);
        for (const k of [-0.36, 0, 0.36]) box(rail, 1.82, 0.039, 0.035, x, y + h + k, -12.65);
        box(green, 2.1, 0.11, 0.55, x, y + h + 0.84, -12.63);
      }
    }
  }
  // A covered assembly point, marked with a shelter pictogram.
  box(green, 1.47, 1.21, 0.07, 5.7, y + 3.17, -8.8);
  for (const s of [-1, 1]) {
    kit.rod(cream, 0.044, [5.7, y + 3.65, -8.74], [5.7 + 0.58 * s, y + 3.29, -8.74]);
    box(cream, 0.075, 0.54, 0.06, 5.7 + s * 0.43, y + 3.02, -8.74);
    drum(cream, 0.1, 0.05, 5.7 + s * 0.15, y + 3.17, -8.74, [Math.PI / 2, 0, 0]);
    box(cream, 0.2, 0.24, 0.06, 5.7 + s * 0.15, y + 2.9, -8.74);
  }
  box(cream, 0.94, 0.076, 0.06, 5.7, y + 2.74, -8.74);
  // Relief supplies sit behind the volunteer, outside the walkable area.
  for (let i = 0; i < 5; i++) {
    const x = 2.26 + 0.43 * i;
    box(0xc08d5b, 0.405, 0.32, 0.33, x, y + 0.16, -12.76);
    box(0xe3c293, 0.09, 0.32, 0.34, x, y + 0.16, -12.76);
    drum(0x5b94a3, 0.14, 0.4, x, y + 0.52, -12.76);
    drum(0x1e5a76, 0.068, 0.07, x, y + 0.75, -12.76);
  }
}

export function school(scene: T.Scene, stone: T.Material, kit: Kit) {
  forecourt(kit);
  flights(kit);
  shelter(kit);
  const updateSigns = signs(scene);
  const gate = new T.Group();
  gate.position.set(5.55, 0, stairs.gate);
  scene.add(gate);
  const grille = fittings(gate, stone, false, false);
  for (let i = 0; i <= 12; i++) {
    const x = (-3.7 * i) / 12;
    grille.box(green, 0.07, 1.36, 0.098, x, 0.69, 0);
    if (i < 12) {
      for (const d of [-1, 1])
        grille.rod(0x39a389, 0.02, [x, 0.7 - d * 0.36, 0], [x - 3.7 / 12, 0.7 + d * 0.36, 0]);
    }
  }
  for (const y of [0.16, 1.29]) grille.box(green, 3.75, 0.11, 0.11, -1.85, y, 0);
  grille.finish();
  return (language: Language, opening: number) => {
    updateSigns(language);
    gate.scale.x = 1 - 0.956 * T.MathUtils.smoothstep(opening, 0, 1);
  };
}
