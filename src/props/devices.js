import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const solid = (color, roughness = 0.5, metalness = 0.04) =>
  new T.MeshStandardMaterial({ color, roughness, metalness });
function part(parent, geometry, material, x, y, z) {
  const obj = new T.Mesh(geometry, material);
  obj.position.set(x, y, z);
  parent.add(obj);
  return obj;
}
function box(group, mat, w, h, d, r, x, y, z) {
  return part(group, new RoundedBoxGeometry(w, h, d, 2, r), mat, x, y, z);
}
function cylinder(group, mat, r, h, x, y, z) {
  return part(group, new T.CylinderGeometry(r, r, h, 36), mat, x, y, z);
}
function print(width, height, paint, lit = true) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  ctx.textAlign = "center";
  paint(ctx);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return lit
    ? new T.MeshBasicMaterial({ map, toneMapped: false })
    : new T.MeshStandardMaterial({ map, roughness: 0.6 });
}

export function phone() {
  const root = new T.Group();
  root.name = "Training phone";
  const shell = solid("#212c33", 0.35, 0.37),
    glass = solid("#0c1219", 0.22, 0.14);
  box(root, shell, 76, 155, 11, 5, 0, 0, 0);
  box(root, glass, 74, 153, 3, 1.5, 0, 0, 4.25);
  for (const y of [21, 36]) box(root, shell, 2, 12, 3, 0.8, -38, y, 1);
  box(root, shell, 2, 21, 3, 0.8, 38, 16, 1);
  const screen = print(400, 840, (c) => {
    const g = c.createLinearGradient(0, 0, 300, 840);
    g.addColorStop(0, "#244e59");
    g.addColorStop(0.63, "#12313f");
    g.addColorStop(1, "#081820");
    c.fillStyle = g;
    c.fillRect(0, 0, 400, 840);
    c.fillStyle = "#d9f3eb";
    c.font = "bold 17px sans-serif";
    c.fillText("9:41", 50, 33);
    for (let i = 0; i < 4; i++) c.fillRect(301 + i * 6, 31 - i * 4, 4, i * 4 + 3);
    c.fillRect(340, 19, 29, 15);
    c.fillRect(371, 23, 3, 7);
    c.fillStyle = "#79ecd1";
    c.font = "bold 19px sans-serif";
    c.fillText("T R A I N I N G", 200, 142);
    c.fillStyle = "#f1fcff";
    c.font = "500 104px sans-serif";
    c.fillText("112", 200, 257);
    c.font = "26px sans-serif";
    c.fillText("Simulated call", 200, 307);
    c.lineCap = "round";
    c.strokeStyle = "#79ecd1";
    c.lineWidth = 7;
    for (let i = -11; i <= 11; i++) {
      const h = 4 + 42 * Math.cos(i * 0.74) ** 2 * (1 - Math.abs(i) / 12);
      c.beginPath();
      c.moveTo(200 + i * 10, 463 - h);
      c.lineTo(200 + i * 10, 463 + h);
      c.stroke();
    }
    c.fillStyle = "#e54c44";
    c.beginPath();
    c.arc(200, 706, 48, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = "white";
    c.lineWidth = 10;
    c.beginPath();
    c.moveTo(176, 712);
    c.lineTo(176, 703);
    c.quadraticCurveTo(200, 692, 224, 703);
    c.lineTo(224, 712);
    c.stroke();
    c.fillStyle = "white";
    c.fillRect(145, 817, 110, 5);
    c.fillStyle = "#060c10";
    c.beginPath();
    c.arc(200, 25, 11, 0, Math.PI * 2);
    c.fill();
  });
  part(root, new T.PlaneGeometry(70, 147), screen, 0, 0, 5.85);
  root.scale.setScalar(0.001);
  return root;
}

// Keep all the moulded details in one draw. The display and printed
// symbols retain their own maps and material properties.
function joinShell(unit) {
  const pieces = [];
  for (const child of [...unit.children]) {
    if (child.material.map) continue;
    child.updateMatrix();
    const g = child.geometry.index ? child.geometry.toNonIndexed() : child.geometry;
    g.applyMatrix4(child.matrix);
    const tint = new T.BufferAttribute(new Float32Array(3 * g.attributes.position.count), 3);
    const { r, g: green, b } = child.material.color;
    for (let i = 0; i < tint.count; i++) tint.setXYZ(i, r, green, b);
    g.setAttribute("color", tint);
    pieces.push(g);
    unit.remove(child);
  }
  unit.add(
    new T.Mesh(
      mergeGeometries(pieces),
      new T.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.49,
        metalness: 0.045,
      }),
    ),
  );
}

/** Metre scale, base at y=0. The display faces up with its bottom toward +Z. */
export function createAED() {
  const root = new T.Group();
  const unit = new T.Group();
  root.name = "AED trainer";
  root.add(unit);
  unit.scale.setScalar(0.001);
  const yellow = solid("#ffbe0b", 0.41),
    black = solid("#172328"),
    graphite = solid("#374346");
  const face = solid("#ffe19b"),
    rubber = solid("#202a2b", 0.85),
    red = solid("#f04623", 0.33);
  box(unit, rubber, 228, 39, 159, 15, 0, 20, 0);
  box(unit, yellow, 230, 32, 160, 14, 0, 44, 0);
  box(unit, graphite, 222, 5, 154, 2.5, 0, 31, 0);
  box(unit, black, 192, 12, 130, 6, 0, 55, 0);
  box(unit, face, 184, 9, 122, 4, 0, 57, 0);
  for (const side of [-1, 1]) {
    for (const z of [-57, 57]) {
      box(unit, rubber, 27, 49, 39, 9, side * 102, 24.5, z);
      cylinder(unit, graphite, 3.3, 2, side * 101, 59.41, z);
    }
    for (let i = -3; i <= 3; i++) box(unit, rubber, 3, 17, 4, 1, side * 114.5, 18, i * 9);
  }
  box(unit, black, 111, 9, 76, 4, -29, 61, -15);
  const display = print(600, 390, (c) => {
    c.fillStyle = "#10292e";
    c.fillRect(0, 0, 600, 390);
    c.fillStyle = "#f3fff6";
    c.font = "bold 142px sans-serif";
    c.fillText("AED", 290, 188);
    c.fillStyle = "#6fe5be";
    c.font = "bold 34px sans-serif";
    c.fillText("T R A I N E R", 290, 350);
    c.strokeStyle = "#71ffcc";
    c.lineWidth = 9;
    c.beginPath();
    for (const [x, y] of [
      [32, 257],
      [188, 257],
      [210, 237],
      [224, 257],
      [250, 257],
      [273, 208],
      [298, 296],
      [317, 257],
      [390, 257],
      [415, 241],
      [443, 257],
      [567, 257],
    ])
      c.lineTo(x, y);
    c.stroke();
    for (let i = 0; i < 4; i++) c.fillRect(494 + i * 16, 26, 12, 22);
  });
  part(unit, new T.PlaneGeometry(101, 65), display, -29, 65.6, -15).rotation.x = -Math.PI / 2;
  cylinder(unit, black, 25, 4, 58, 62, 23);
  cylinder(unit, yellow, 22.5, 4, 58, 64, 23);
  cylinder(unit, red, 20, 4, 58, 66, 23);
  const shock = print(
    160,
    160,
    (c) => {
      c.fillStyle = "#f04623";
      c.fillRect(0, 0, 160, 160);
      c.fillStyle = "white";
      c.beginPath();
      for (const [x, y] of [
        [88, 15],
        [43, 89],
        [77, 89],
        [63, 145],
        [121, 65],
        [89, 65],
        [117, 15],
      ])
        c.lineTo(x, y);
      c.fill();
    },
    false,
  );
  part(unit, new T.CircleGeometry(19.6, 36), shock, 58, 68.1, 23).rotation.x = -Math.PI / 2;
  cylinder(unit, black, 13, 5, 58, 63, -33);
  cylinder(unit, solid("#4abe85"), 10.6, 5, 58, 65, -33);
  const power = print(
    128,
    128,
    (c) => {
      c.fillStyle = "#4abe85";
      c.fillRect(0, 0, 128, 128);
      c.strokeStyle = "#11252a";
      c.lineWidth = 12;
      c.lineCap = "round";
      c.beginPath();
      c.arc(64, 69, 35, -0.91, Math.PI + 0.91);
      c.moveTo(64, 18);
      c.lineTo(64, 64);
      c.stroke();
    },
    false,
  );
  part(unit, new T.CircleGeometry(10.45, 36), power, 58, 67.6, -33).rotation.x = -Math.PI / 2;
  for (let i = -5; i <= 5; i++)
    box(unit, graphite, 3, 2, 12 - 0.22 * i * i, 1, -56 + i * 4.9, 61.4, 41);
  box(unit, black, 42, 4, 15, 2, 4, 61, 41);
  for (let i = 0; i < 3; i++)
    cylinder(unit, solid(["#55eb99", "#fbc04b", "#ef7f36"][i]), 3, 2, -8 + 12 * i, 63, 41);
  for (const s of [-1, 1]) {
    // Recessed latches with ribbed tops on the front edge.
    box(unit, black, 29, 23, 6, 2.5, 65 * s, 30, 78);
    box(unit, graphite, 22, 18, 6, 2.5, 65 * s, 30, 80);
    for (let i = -1; i <= 1; i++) box(unit, rubber, 18, 2, 1, 0.4, 65 * s, 30 + i * 4, 83);
  }
  joinShell(unit);
  return root;
}
