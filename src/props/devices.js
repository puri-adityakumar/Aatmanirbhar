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
  return part(group, new RoundedBoxGeometry(w, h, d, r < 2 ? 1 : 2, r), mat, x, y, z);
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
    c.beginPath();
    c.arc(34, 26, 7, 0, Math.PI * 2);
    c.fill();
    for (let i = 0; i < 4; i++) c.fillRect(301 + i * 6, 31 - i * 4, 4, i * 4 + 3);
    c.fillRect(340, 19, 29, 15);
    c.fillRect(371, 23, 3, 7);
    c.fillStyle = "#79ecd1";
    c.beginPath();
    c.arc(200, 146, 58, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#0b4249";
    c.fillRect(189, 113, 22, 66);
    c.fillRect(167, 135, 66, 22);
    c.fillStyle = "#f1fcff";
    c.font = "500 104px sans-serif";
    c.fillText("112", 200, 317);
    c.lineCap = "round";
    c.strokeStyle = "#79ecd1";
    c.lineWidth = 7;
    for (let i = -11; i <= 11; i++) {
      const h = 4 + 42 * Math.cos(i * 0.74) ** 2 * (1 - Math.abs(i) / 12);
      c.beginPath();
      c.moveTo(200 + i * 10, 403 - h);
      c.lineTo(200 + i * 10, 403 + h);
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

// Bake finish as well as colour so rubber, ABS and hardware can share a draw.
function joinShell(unit) {
  const pieces = [];
  for (const child of [...unit.children]) {
    if (child.material.map) continue;
    child.updateMatrix();
    const g = child.geometry.index ? child.geometry.toNonIndexed() : child.geometry;
    g.applyMatrix4(child.matrix);
    const { color, metalness, roughness } = child.material;
    const n = g.attributes.position.count;
    const tint = new T.BufferAttribute(new Float32Array(3 * n), 3);
    const finish = new T.BufferAttribute(new Float32Array(2 * n), 2);
    for (let i = 0; i < n; i++) {
      tint.setXYZ(i, color.r, color.g, color.b);
      finish.setXY(i, roughness, metalness);
    }
    g.setAttribute("color", tint);
    g.setAttribute("finish", finish);
    pieces.push(g);
    unit.remove(child);
  }
  const material = new T.MeshStandardMaterial({ vertexColors: true });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "attribute vec2 finish; varying vec2 surface;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nsurface = finish;",
      );
    shader.fragmentShader =
      "varying vec2 surface;\n" +
      shader.fragmentShader.replace(
        "#include <metalnessmap_fragment>",
        `#include <metalnessmap_fragment>
      roughnessFactor = surface.x;
      metalnessFactor = surface.y;`,
      );
  };
  unit.add(new T.Mesh(mergeGeometries(pieces), material));
}

// Letter-free locator based on the ILCOR green square, heart, flash and cross.
function locator(c) {
  c.fillStyle = "#007d50";
  c.fillRect(0, 0, 256, 256);
  c.fillStyle = "white";
  c.fillRect(198, 14, 18, 56);
  c.fillRect(179, 33, 56, 18);
  c.beginPath();
  c.moveTo(118, 236);
  c.bezierCurveTo(94, 214, 19, 164, 19, 115);
  c.bezierCurveTo(19, 58, 89, 45, 118, 94);
  c.bezierCurveTo(147, 45, 217, 58, 217, 115);
  c.bezierCurveTo(217, 164, 142, 214, 118, 236);
  c.fill();
  c.fillStyle = "#007d50";
  c.fill(new Path2D("M121 105L86 156H116L104 207L157 135H126L150 105Z"));
}

function controls(unit, seal, rubber) {
  // Filleted moulded caps. The shock symbol and its halo both sit at y=68 mm.
  function button(x, z, r, color, paint) {
    cylinder(unit, seal, r + 6, 4, x, 62, z);
    cylinder(unit, rubber, r + 4, 3, x, 63.5, z);
    cylinder(unit, seal, r + 1, 3, x, 64, z);
    const profile = [
      [r, 63],
      [r, 66],
      [r - 0.6, 67.3],
      [r - 2, 67.9],
      [0, 67.9],
    ];
    part(
      unit,
      new T.LatheGeometry(
        profile.map(([a, b]) => new T.Vector2(a, b)),
        48,
      ),
      solid(color, 0.32),
      x,
      0,
      z,
    );
    const label = print(
      160,
      160,
      (c) => {
        c.fillStyle = color;
        c.fillRect(0, 0, 160, 160);
        paint(c);
      },
      false,
    );
    label.roughness = 0.32;
    part(unit, new T.CircleGeometry(r - 2, 48), label, x, 68, z).rotation.x = -Math.PI / 2;
  }
  button(58, 23, 21, "#ff9708", (c) => {
    c.fillStyle = "#192526";
    c.fill(new Path2D("M82 12L33 93H72L55 148L128 64H87L119 12Z"));
  });
  button(58, -33, 13, "#39bb80", (c) => {
    c.strokeStyle = "#102d32";
    c.lineWidth = 17;
    c.lineCap = "round";
    c.beginPath();
    c.arc(80, 86, 48, -0.94, Math.PI + 0.94);
    c.moveTo(80, 18);
    c.lineTo(80, 78);
    c.stroke();
  });
}

/** Metre scale, base at y=0. The display faces up with its bottom toward +Z. */
export function createAED() {
  const root = new T.Group();
  const unit = new T.Group();
  root.name = "AED trainer";
  root.add(unit);
  unit.scale.setScalar(0.001);
  const ivory = solid("#ecf3ef", 0.39),
    green = solid("#00755b", 0.43),
    rubber = solid("#34484a", 0.84, 0),
    seal = solid("#122529", 0.71, 0),
    alloy = solid("#a8baba", 0.33, 0.66);
  // A clamshell with a perimeter gasket and replaceable corner bumpers.
  box(unit, rubber, 223, 34, 154, 16, 0, 18, 0);
  box(unit, green, 227, 34, 157, 14, 0, 25, 0);
  box(unit, seal, 225, 34, 155, 15, 0, 34, 0).scale.y = 0.36;
  box(unit, ivory, 229, 32, 159, 15, 0, 45.5, 0);
  for (const s of [-1, 1]) {
    for (const z of [-57, 57]) {
      box(unit, rubber, 38, 46, 48, 10, s * 97, 23, z);
      cylinder(unit, seal, 3.9, 1.4, s * 92, 61, z);
      cylinder(unit, alloy, 2.9, 1.2, s * 92, 61.4, z);
      box(unit, seal, 3.5, 0.6, 0.75, 0.25, s * 92, 62, z).rotation.y = z * 0.04;
    }
    for (let i = -3; i <= 3; i++) box(unit, rubber, 4, 17, 4, 1.9, s * 113, 25, i * 8);
    // Thumb catches on the battery compartment.
    box(unit, seal, 30, 22, 6, 3, 62 * s, 32, 78);
    box(unit, rubber, 24, 18, 6, 2.5, 62 * s, 32, 80);
    for (let i = -1; i <= 1; i++) box(unit, seal, 18, 1.5, 1, 0.5, 62 * s, 32 + 4 * i, 83);
  }
  // Recessed lead socket on the head end, centred on the cable anchor.
  box(unit, seal, 38, 20, 8, 4, 0, 25, -77);
  box(unit, rubber, 29, 15, 8, 3, 0, 25, -78);
  box(unit, green, 89, 9, 89, 4, -34, 60, -10);
  part(unit, new T.PlaneGeometry(82, 82), print(256, 256, locator), -34, 64.6, -10).rotation.x =
    -Math.PI / 2;
  // Shallow voice grille and a single status window.
  for (let i = -6; i <= 6; i++)
    box(unit, rubber, 2.3, 2, 14 - 0.24 * i * i, 1, -46 + i * 4.3, 61.1, 48);
  box(unit, seal, 17, 3, 8, 1.5, 0, 61, 48);
  box(unit, solid("#63e6a0", 0.19), 11, 3, 4, 1.5, 0, 61.7, 48);
  controls(unit, seal, rubber);
  joinShell(unit);
  return root;
}
