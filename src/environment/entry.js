import * as T from "three";
import { createAED } from "../props/devices.js";
import { fittings, print, seeded } from "./build.js";
import { label } from "./signage.js";

// A local screen print of Vidhana Soudha, drawn once at startup.
function bengaluru(c, w, h) {
  c.scale(w / 960, h / 620);
  const rng = seeded(67);
  const rect = (color, ...p) => {
    c.fillStyle = color;
    c.fillRect(...p);
  };
  const dot = (color, x, y, r) => {
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  };
  const ivory = "#ffe7b5",
    salmon = "#e06638",
    deep = "#123e41",
    green = "#2c7265";
  rect("#ffe0a0", 0, 0, 960, 620);
  dot(salmon, 642, 222, 157);
  for (let i = 0; i < 55; i++) dot("#e4a158", rng() * 960, 360 + rng() * 62, 50 + rng() * 55);
  // Keep the portico legible at menu scale. The steps, deep eaves and
  // little domed pavilions resolve when walking up to the print.
  function wing(x, y, width, n, tall = false) {
    rect("#b56841", x, y, width, 450 - y);
    rect(ivory, x - 8, y - 7, width + 16, 12);
    rect("#864934", x - 5, y + 5, width + 10, 8);
    const step = (width - 21) / (n - 1);
    rect(deep, x + 7, y + 16, width - 14, 413 - y);
    for (let i = 0; i < n; i++) {
      const a = x + 10 + i * step;
      rect("#cc844b", a - 3, y + 20, 10, 410 - y);
      rect(ivory, a - 4, y + 20, 7, 411 - y);
      rect(ivory, a - 7, y + 13, 14, 8);
      rect(ivory, a - 6, 405, 12, 17);
    }
    if (!tall) {
      for (const h of [y + 47, y + 82]) {
        rect("#955739", x + 2, h + 4, width - 4, 6);
        rect(ivory, x - 4, h, width + 8, 5);
      }
    }
  }
  function dome(x, y, r) {
    rect(deep, x - 2, y - r - 22, 4, 32);
    dot(deep, x, y - r - 12, 5);
    dot("#af6339", x, y, r);
    dot(ivory, x - r * 0.14, y, r * 0.85);
    rect("#a86442", x - r - 4, y, r * 2 + 8, r);
    for (let j = -2; j <= 2; j++) {
      const a = x + j * r * 0.34;
      dot(deep, a, y + 0.24 * r, 0.09 * r);
      rect(deep, a - r * 0.09, y + 0.24 * r, r * 0.18, r * 0.54);
    }
    rect(ivory, x - r - 6, y - 2, 2 * r + 12, 6);
    rect(ivory, x - r * 0.34, y - r - 2, 0.68 * r, 6);
  }
  wing(98, 316, 764, 37);
  for (const x of [135, 825, 304, 656]) {
    dome(x, 269, 33);
    wing(x - 46, 298, 92, 5);
  }
  for (const x of [384, 576]) dome(x, 236, 23);
  dome(480, 200, 68);
  wing(350, 264, 260, 12, true);
  rect(ivory, 338, 246, 284, 17);
  rect("#a5643f", 346, 251, 268, 6);
  for (let x = 359; x < 610; x += 22) dot(ivory, x, 254, 3);
  for (let j = 0; j < 10; j++)
    rect(j % 2 ? ivory : "#b57049", 345 - 7 * j, 413 + j * 5, 270 + 14 * j, 5);
  // Small kites over the avenue and flat-topped tree silhouettes below.
  c.strokeStyle = deep;
  c.lineWidth = 4;
  for (const [x, y, s] of [
    [152, 135, 17],
    [205, 106, 12],
    [243, 156, 9],
  ]) {
    c.beginPath();
    c.moveTo(x - s, y);
    c.quadraticCurveTo(x - s * 0.25, y, x, y + s * 0.5);
    c.quadraticCurveTo(x + s * 0.3, y - s * 0.24, x + s, y - s * 0.2);
    c.stroke();
  }
  c.fillStyle = deep;
  c.fill(new Path2D("M0 391 Q460 638 960 390 L960 525 H0Z"));
  for (const layer of [green, deep]) {
    for (let i = 0; i < 210; i++) {
      const x = rng() * 960;
      const y = (layer === green ? 514 : 562) - Math.abs(x - 480) * 0.38 + rng() * 58;
      dot(layer, x, y + Math.sin(x * 0.056) * 9, rng() * 31 + 8);
    }
  }
  for (let i = 0; i < 18500; i++)
    rect(i % 2 ? "#fff8d025" : "#56280a1a", rng() * 960, rng() * 620, 1.5, 1.5);
  return (c, words) => {
    rect(deep, 0, 507, 960, 113);
    c.fillStyle = ivory;
    const latin = c.canvas.lang === "en";
    if (latin) c.letterSpacing = "12px";
    label(c, words.city, 40, 522, 880, 78, latin ? 55 : 78, true, "serif");
  };
}

function exit(c, w, h) {
  c.fillStyle = "#007a4d";
  c.fillRect(0, 0, w, h);
  c.strokeStyle = "white";
  c.lineWidth = 4;
  c.strokeRect(11, 11, w - 22, h - 22);
  return (c, words) => {
    c.fillStyle = "#007a4d";
    c.fillRect(14, 14, w - 28, h - 28);
    c.fillStyle = "white";
    label(c, words.exit, 33, 30, w - 66, h - 60, 136, true);
  };
}
function aed(c, w, h) {
  c.scale(w / 500, h / 500);
  c.fillStyle = "#126339";
  c.fillRect(0, 0, 500, 500);
  c.fillStyle = "#fffae2";
  c.beginPath();
  c.moveTo(250, 313);
  c.bezierCurveTo(-35, 113, 170, 6, 250, 120);
  c.bezierCurveTo(330, 6, 535, 113, 250, 313);
  c.fill();
  c.fillStyle = "#126339";
  c.fill(new Path2D("M254 129 L212 208 L251 208 L239 266 L292 181 L255 181 L275 129Z"));
  c.fillStyle = "#fffae2";
  c.font = "bold 111px sans-serif";
  c.textAlign = "center";
  c.fillText("AED", 250, 435);
}
function glass(c, w, h) {
  const glaze = c.createLinearGradient(0, 0, 0, h);
  glaze.addColorStop(0, "#628282");
  glaze.addColorStop(0.3, "#ead2a9");
  glaze.addColorStop(0.76, "#a69071");
  glaze.addColorStop(1, "#63716a");
  c.fillStyle = glaze;
  c.fillRect(0, 0, w, h);
  // Frosted privacy band over the narrow flutes of the reeded glass.
  for (let i = 0; i < w; i += 8) {
    c.fillStyle = "#17353740";
    c.fillRect(i, 0, 2, h);
    c.fillStyle = "#fffff348";
    c.fillRect(i + 3, 0, 2, h);
  }
  c.fillStyle = "#ffffff6a";
  c.fillRect(0, h * 0.34, w, h * 0.21);
  for (const y of [0.324, 0.562]) c.fillRect(0, h * y, w, 4);
}

const metal = "#343934",
  alloy = "#d6c8ab";

// Bake the wall sconce's pool into the plaster and floor so it doesn't
// add a light to the whole office.
function hallWall(c, w, h) {
  const glow = c.createRadialGradient(w * 0.41, h * 0.48, 0, w * 0.41, h * 0.48, w * 0.36);
  glow.addColorStop(0, "#fffbd8");
  glow.addColorStop(0.25, "#ffdb9a");
  glow.addColorStop(0.66, "#d39a62");
  glow.addColorStop(1, "#97714e");
  c.fillStyle = glow;
  c.fillRect(0, 0, w, h);
  const shade = c.createLinearGradient(0, h * 0.86, 0, h);
  shade.addColorStop(0, "#582e1400");
  shade.addColorStop(1, "#582e1477");
  c.fillStyle = shade;
  c.fillRect(0, 0, w, h);
}

function hallFloor(c, w, h) {
  const pool = c.createRadialGradient(w * 0.41, h * 0.32, 0, w * 0.41, h * 0.32, h);
  pool.addColorStop(0, "#efcd9a");
  pool.addColorStop(0.6, "#b09a79");
  pool.addColorStop(1, "#766553");
  c.fillStyle = pool;
  c.fillRect(0, 0, w, h);
  c.fillStyle = "#573b2040";
  for (let x = 0; x < w; x += w / 8) c.fillRect(x, 0, 1, h);
  for (let y = 0; y < h; y += h / 4) c.fillRect(0, y, w, 1);
  const shade = c.createLinearGradient(0, 0, 0, h);
  shade.addColorStop(0, "#271603bb");
  shade.addColorStop(0.11, "#27160300");
  shade.addColorStop(0.85, "#27160300");
  shade.addColorStop(1, "#27160366");
  c.fillStyle = shade;
  c.fillRect(0, 0, w, h);
}

function passage(k, x, z) {
  const hall = k.group(x, 0, z);
  const { box, finish } = fittings(
    hall,
    new T.MeshBasicMaterial({ toneMapped: false }),
    false,
    false,
  );
  print(hall, hallWall, 4, 2.28, 0, 1.26, -2, true, 512);
  // The carpet extends past the wall, so set the tile just above it.
  print(hall, hallFloor, 4, 2, 0, -0.748, -1, true, 512).rotation.x = -Math.PI / 2;
  box("#e8c08a", 4, 0.05, 2, 0, 2.4, -1);
  box("#885739", 4, 0.04, 0.045, 0, 2.359, -1.982);
  for (const side of [-1, 1]) {
    box("#b48761", 0.04, 3.15, 2, side * 2, 0.825, -1);
    box("#364743", 0.04, 0.9, 2, side * 1.968, -0.3, -1);
    box("#283330", 0.06, 0.1, 2, side * 1.955, -0.7, -1);
    box("#60361e", 0.09, 0.072, 2, side * 1.93, 0.147, -1);
    box("#b38148", 0.094, 0.016, 2, side * 1.93, 0.18, -1);
  }
  box("#63452e", 0.19, 0.39, 0.072, -0.36, 1.305, -1.963);
  box("#fffce4", 0.15, 0.326, 0.087, -0.36, 1.305, -1.948);
  box("#49615a", 4, 0.9, 0.045, 0, -0.3, -1.982);
  box("#364442", 4, 0.1, 0.06, 0, -0.7, -1.968);
  box("#78402a", 4, 0.072, 0.09, 0, 0.147, -1.936);
  box("#d69959", 4, 0.016, 0.094, 0, 0.18, -1.936);
  for (let i = -4; i <= 4; i++) {
    box("#344d49", 0.018, 0.78, 0.014, i * 0.45, -0.27, -1.954);
    box("#433830", 0.025, 0.062, 0.079, i * 0.45, 0.087, -1.942);
  }
  finish();
  hall.visible = false;
  return hall;
}

function officeDoor(k, r, hardware, finish, signs) {
  const x = r.door ?? -1.9;
  const hall = passage(k, x, r.front);
  const pivot = k.group(x + 0.519, 0, -2.496);
  const leaf = k.group(-0.519, 0, 0.026, 0, pivot);
  const parts = fittings(leaf, finish);
  const { box } = parts;
  for (const side of [-1, 1]) {
    hardware.box(metal, 0.04, 2.176, 0.146, x + side * 0.542, 0.338, -2.51);
    hardware.box(metal, 0.017, 2.176, 0.009, x + side * 0.518, 0.338, -2.438);
  }
  hardware.box(metal, 1.124, 0.077, 0.146, x, 1.4645, -2.51);
  hardware.box(metal, 1.044, 0.014, 0.009, x, 1.424, -2.438);
  hardware.box("#746b59", 1.044, 0.005, 0.15, x, -0.7475, -2.509);
  for (const y of [-0.51, 0.298, 1.11]) hardware.drum(alloy, 0.014, 0.099, x + 0.519, y, -2.496);

  // Rotate a horizontal plank so the grain runs up the door.
  k.box(leaf, k.matWood, 2.165, 1.037, 0.052, 0, 0.338, 0, 0.003).rotation.z = Math.PI / 2;
  box(metal, 0.323, 1.22, 0.022, 0.184, 0.391, 0.03);
  print(leaf, glass, 0.274, 1.17, 0.184, 0.391, 0.043, true, 192);
  box(metal, 0.619, 0.242, 0.048, 0, 1.222, 0.031);
  signs.print(leaf, exit, 0.585, 0.212, 0, 1.222, 0.058, true, 512);
  box("#958971", 1.014, 0.192, 0.007, 0, -0.642, 0.029);
  box(metal, 0.076, 0.251, 0.024, -0.412, 0.237, 0.038);
  box(alloy, 0.034, 0.031, 0.051, -0.412, 0.245, 0.068);
  box(alloy, 0.174, 0.031, 0.034, -0.346, 0.245, 0.082);
  box("#947e5f", 0.174, 0.006, 0.034, -0.346, 0.231, 0.082);
  box(alloy, 0.022, 0.033, 0.004, -0.412, 0.168, 0.052);
  box(metal, 0.003, 0.014, 0.003, -0.412, 0.168, 0.055);
  box(alloy, 0.29, 0.055, 0.06, 0.291, 1.369, 0.051);
  box(metal, 0.259, 0.014, 0.029, 0.291, 1.402, 0.051);
  parts.finish();
  return (open) => {
    hall.visible = open > 0;
    pivot.rotation.y = (-Math.PI / 2) * open;
  };
}

function cabinet(scene, k, hardware, finish) {
  const { box } = hardware;
  const green = "#125d38",
    seal = "#0d372d";
  box(metal, 0.38, 0.398, 0.038, -1.15, 0.67, -2.532);
  box(green, 0.46, 0.48, 0.016, -1.15, 0.67, -2.512);
  box("#96a88b", 0.422, 0.442, 0.006, -1.15, 0.67, -2.502);
  for (const side of [-1, 1]) {
    box(green, 0.024, 0.48, 0.114, -1.15 + side * 0.218, 0.67, -2.447);
    box(green, 0.412, 0.024, 0.114, -1.15, 0.67 + side * 0.228, -2.447);
    box(seal, 0.014, 0.451, 0.007, -1.15 + side * 0.207, 0.67, -2.387);
    box(seal, 0.4, 0.014, 0.007, -1.15, 0.67 + side * 0.219, -2.387);
    hardware.drum("#488259", 0.009, 0.056, -0.934, 0.67 + side * 0.14, -2.373);
    box(metal, 0.019, 0.055, 0.091, -1.15 + side * 0.127, 0.599, -2.454);
  }
  // A shallow cradle holds the same unit Mira carries, display facing out.
  box(metal, 0.288, 0.014, 0.103, -1.15, 0.581, -2.448);
  box("#677971", 0.288, 0.026, 0.009, -1.15, 0.596, -2.401);
  const trainer = createAED();
  trainer.rotation.x = Math.PI / 2;
  trainer.position.set(-1.15, 0.672, -2.489);
  scene.add(trainer);

  const hinge = k.group(-0.934, 0.67, -2.373);
  const lid = fittings(hinge, finish);
  lid.box("#197642", 0.415, 0.44, 0.018, -0.216, 0, -0.005);
  lid.box(alloy, 0.017, 0.118, 0.03, -0.403, -0.005, 0.016);
  lid.box(green, 0.369, 0.394, 0.006, -0.216, 0, -0.016);
  lid.box(metal, 0.026, 0.054, 0.016, -0.403, -0.005, -0.021);
  lid.finish();
  const face = print(hinge, aed, 0.336, 0.351, -0.216, 0, 0.006, true, 384);
  const led = k.box(
    hinge,
    new T.MeshBasicMaterial({ toneMapped: false }),
    0.074,
    0.015,
    0.008,
    -0.216,
    0.2,
    0.008,
  );
  trainer.visible = false;
  return (open, taken) => {
    hinge.rotation.y = 2.1 * open;
    trainer.visible = open > 0 && !taken;
    face.material.color.set(taken ? "#777e75" : "#ffffff");
    led.material.color.set(taken ? "#435049" : "#99ff8a");
  };
}

export function entry(scene, k, r, signs) {
  const finish = k.std("#ffffff", 0.39, 0.3);
  const hardware = fittings(scene, finish);
  const moveDoor = officeDoor(k, r, hardware, finish, signs);
  const moveCabinet = cabinet(scene, k, hardware, finish);
  // Wall-mounted pivot behind the top rail of the print.
  hardware.rod(alloy, 0.014, [0.82, 1.47, -2.55], [0.82, 1.47, -2.486]);
  hardware.finish();
  const picture = k.group(0.82, 1.47, -2.512);
  k.box(picture, k.matWood, 1.458, 0.979, 0.046, 0, -0.49, 0, 0.004);
  k.box(picture, k.std("#f7e6c4"), 1.404, 0.928, 0.008, 0, -0.49, 0.024);
  signs.print(picture, bengaluru, 1.32, 0.852, 0, -0.49, 0.03, false, 960);
  return (t, q, { doorOpen = 0, cabinetOpen = 0, aedTaken = false } = {}) => {
    picture.rotation.z = q * (0.084 * Math.sin(6.2 * t) + 0.022 * Math.sin(10 * t));
    moveDoor(doorOpen);
    moveCabinet(cabinetOpen, aedTaken);
  };
}
