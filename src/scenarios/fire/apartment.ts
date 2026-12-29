import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { planter } from "../../environment/garden.js";
import { kitchenFire } from "./effects.ts";
import { contacts, floor, group, layer, panel, surface } from "./materials.ts";
import { hills, paint, rug, tile, wood } from "./paint.ts";
import { aperture, flatWidth } from "./plan.ts";

const walnut = "#66331f",
  brass = "#e6ad56",
  teal = "#146360",
  cream = "#ffe4b6";

export function apartment(parent: T.Group) {
  const a = layer(parent);
  const { box, trim, lit } = a;
  const shade = contacts();
  const pots = { group, contact: () => {} };
  const stone = tile("#d4c5aa", "#917f68", 4);
  stone.repeat.set(3, 3.16);
  floor(parent, surface(stone, 0.44), 7.2, 7.65, 0, 0, 3.82);
  // Two shades of lime plaster and polished stone skirting.
  box("#f8e4c6", 7.4, 0.16, 7.8, 0, 3.16, 3.8);
  for (const side of [-1, 1]) {
    box(side < 0 ? "#bc6a4b" : "#daa977", 0.16, 3.1, 7.7, side * 3.68, 1.55, 3.8);
    box("#935939", 0.055, 0.14, 7.6, side * 3.58, 0.07, 3.8);
    box(cream, 0.13, 0.14, 7.6, side * 3.54, 3, 3.8);
    const x = ((flatWidth + aperture) / 2) * side;
    box(teal, 2.8, 3.1, 0.16, x, 1.55, 0);
    box("#134849", 2.8, 0.15, 0.04, x, 0.075, 0.095);
    box(walnut, 0.11, 2.4, 0.21, side * 0.85, 1.2, 0);
    trim.box(brass, 0.015, 2.4, 0.025, side * 0.85, 1.2, 0.112);
  }
  box(teal, 1.62, 0.76, 0.16, 0, 2.72, 0);
  box(walnut, 1.89, 0.13, 0.25, 0, 2.38, 0);
  box(cream, 7.2, 0.11, 0.12, 0, 3, 0.12);
  // Draped marigolds and mango leaves above the carved timber door.
  const flower = new T.IcosahedronGeometry(1, 0);
  for (let i = 0; i < 41; i++) {
    const x = i / 40;
    const y = 2.49 - 0.2 * Math.abs(Math.sin(x * Math.PI * 3));
    a.part(flower, i % 3 ? "#ffad19" : "#f25b15", 0.041, 0.043, 0.035, x * 1.84 - 0.92, y, 0.161);
    if (i % 2 === 0)
      a.part(flower, "#7c9221", 0.034, 0.082, 0.022, x * 1.84 - 0.92, y - 0.07, 0.135, [0, 0, 0.4]);
  }

  const door = group(-aperture, 0, 0, 0, parent);
  const doorParts = layer(door);
  doorParts.box(walnut, 1.595, 2.34, 0.086, aperture, 1.17, 0);
  const timber = surface(paint(wood, 512, 768), 0.52);
  panel(door, timber, 1.565, 2.31, aperture, 1.17, 0.044);
  for (const side of [-1, 1]) {
    doorParts.trim.box(brass, 0.075, 0.29, 0.024, 1.45, 1.01, 0.057 * side);
    doorParts.trim.box("#65452a", 0.04, 0.04, 0.11, 1.45, 1.05, 0.09 * side);
    doorParts.trim.box(brass, 0.204, 0.036, 0.047, 1.37, 1.05, 0.146 * side);
  }
  doorParts.trim.drum(brass, 0.027, 0.036, 0.8, 1.55, 0.052, [Math.PI / 2, 0, 0]);
  doorParts.finish();
  // A separate, hot kitchen door stays closed throughout the drill.
  box("#3e2823", 1.39, 2.4, 0.056, -2.24, 1.2, 0.112);
  box("#854127", 1.245, 2.32, 0.012, -2.24, 1.16, 0.145);
  for (let i = -1; i <= 1; i++) box("#432320", 0.024, 1.18, 0.02, -2.24 + i * 0.26, 1.43, 0.168);
  for (const y of [0.84, 1.22, 1.62, 2.02]) box("#48241e", 1.05, 0.033, 0.024, -2.24, y, 0.17);
  trim.box(brass, 0.035, 0.3, 0.085, -1.675, 1.03, 0.195);
  const animate = kitchenFire(parent);
  // A brass bell and pull cord beside the entrance.
  trim.drum(brass, 0.072, 0.085, 1.04, 1.48, 0.17, 0);
  trim.rod(walnut, 0.008, [1.04, 1.5, 0.17], [1.04, 1.13, 0.17]);
  trim.drum(brass, 0.028, 0.064, 1.04, 1.13, 0.17, 0);
  // Wall textile, cane-front console, pottery and shaded lamp.
  box(walnut, 1.38, 1.1, 0.075, 2.27, 1.88, 0.127);
  box("#f6d493", 1.316, 1.036, 0.026, 2.27, 1.88, 0.175);
  panel(parent, surface(paint(hills, 512, 384)), 1.18, 0.89, 2.27, 1.88, 0.191);
  shade(parent, 2.38, 0.42, 3.12, 1.38);
  for (const x of [1.57, 3.19])
    for (const z of [0.19, 0.6]) box(walnut, 0.065, 0.82, 0.065, x, 0.41, z);
  box(walnut, 1.8, 0.51, 0.5, 2.38, 0.58, 0.38);
  box("#bb6a37", 1.94, 0.07, 0.59, 2.38, 0.86, 0.38);
  for (let i = 0; i < 36; i++) box("#c58249", 0.025, 0.42, 0.025, 1.56 + i * 0.047, 0.58, 0.64);
  for (const x of [2.29, 2.47]) trim.box(brass, 0.03, 0.14, 0.065, x, 0.61, 0.675);
  planter(parent, pots, 1.76, 0.9, 0.39, 0.48, "#abd1b1");
  trim.drum(brass, 0.147, 0.024, 3, 0.915, 0.38, 0);
  trim.drum(brass, 0.021, 0.39, 3, 1.11, 0.38, 0);
  lit.part(new T.CylinderGeometry(0.15, 0.24, 0.31, 24), "#ffe49a", 1, 1, 1, 3, 1.37, 0.38);
  const lamp = new T.PointLight("#ffb34b", 3.4, 2.7, 1.85);
  lamp.position.set(2.99, 1.34, 0.54);
  parent.add(lamp);

  // The diwan and cushions have rounded edges, instanced by size and tint.
  const cushion = new RoundedBoxGeometry(1, 1, 1, 2, 0.1);
  box(walnut, 0.94, 0.24, 2.99, 3.05, 0.23, 3.94);
  for (let i = 0; i < 3; i++) {
    const z = 3 + i * 0.93;
    a.part(cushion, "#205f61", 0.86, 0.23, 0.906, 2.98, 0.45, z);
    a.part(cushion, "#2b7876", 0.23, 0.69, 0.91, 3.37, 0.71, z, [0, 0, -0.125]);
    a.part(cushion, i === 1 ? "#bd3c2e" : "#edaa37", 0.22, 0.45, 0.44, 3.1, 0.765, z, [
      0.26 * i - 0.25,
      0,
      -0.3,
    ]);
  }
  for (const z of [2.48, 5.39]) a.part(cushion, "#154c4e", 1, 0.54, 0.18, 3.01, 0.465, z);
  floor(parent, surface(paint(rug, 512, 768)), 2.86, 4.21, 1.15, 0.004, 3.95);
  shade(parent, 3, 3.95, 2.24, 5.05, 0.008);
  shade(parent, 1.5, 3.82, 1.85, 3.03, 0.008);
  for (const x of [1.17, 1.85])
    for (const z of [3.12, 4.61]) box(walnut, 0.064, 0.4, 0.064, x, 0.2, z);
  a.part(cushion, "#91522e", 0.92, 0.093, 1.9, 1.515, 0.439, 3.87);
  for (let i = 0; i < 3; i++)
    box(
      ["#103133", "#f7dc91", "#bd4d33"][i],
      0.38,
      0.027,
      0.28,
      1.46,
      0.5 + i * 0.028,
      4.33,
      i * 0.11,
    );
  trim.drum("#b9672e", 0.21, 0.075, 1.55, 0.52, 3.53, 0);
  for (let i = 0; i < 5; i++)
    a.part(
      flower,
      "#ec8022",
      0.08,
      0.074,
      0.075,
      1.55 + 0.108 * Math.sin(1.25 * i),
      0.61,
      3.53 + 0.108 * Math.cos(1.25 * i),
    );
  box("#513326", 0.5, 0.55, 2.61, -3.29, 0.28, 4);
  box("#b1724c", 0.58, 0.05, 2.73, -3.27, 0.59, 4);
  box("#302722", 0.08, 1.35, 2.28, -3.52, 1.52, 4);
  trim.box("#10252f", 0.02, 1.28, 2.18, -3.47, 1.52, 4);
  shade(parent, -3.29, 4, 1.4, 4.37);
  // Grilled balcony windows, a folded curtain and ceiling fan.
  box(cream, 7.2, 0.74, 0.16, 0, 0.37, 7.68);
  box(cream, 7.2, 0.52, 0.16, 0, 2.84, 7.68);
  lit.box("#d3eff5", 7.2, 1.89, 0.1, 0, 1.65, 7.78);
  for (let i = -9; i <= 9; i++) trim.box("#3e4441", 0.029, 1.84, 0.04, i * 0.35, 1.66, 7.57);
  for (let i = 0; i < 4; i++) trim.box("#3e4441", 7.2, 0.028, 0.04, 0, 1 + i * 0.48, 7.57);
  for (const side of [-1, 1])
    for (let i = 0; i < 11; i++)
      a.drum(
        i % 2 ? "#d19c5c" : "#ffe1ac",
        0.074,
        2.56,
        side * (2.37 + i * 0.113),
        1.58,
        7.42 + (i % 2) * 0.04,
        0,
      );
  planter(parent, pots, -3.06, 0, 6.92, 1.43, "#dc8a4c");
  trim.drum("#673722", 0.026, 0.32, 0.57, 2.96, 3.71, 0);
  trim.drum("#704735", 0.157, 0.13, 0.57, 2.76, 3.71, 0);
  for (let i = 0; i < 3; i++) {
    const angle = (i * 2 * Math.PI) / 3;
    box(
      "#673722",
      0.59,
      0.024,
      0.131,
      0.57 + 0.393 * Math.cos(angle),
      2.77,
      3.71 - 0.393 * Math.sin(angle),
      angle,
    );
  }
  a.drum("#f6dfbf", 0.115, 0.054, 0, 3.04, 1.7, 0);
  lit.drum("#ff2611", 0.018, 0.009, 0.07, 3.011, 1.7, 0);
  a.finish();
  return { door, animate };
}
