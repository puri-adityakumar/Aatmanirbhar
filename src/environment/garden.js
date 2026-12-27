import * as T from "three";
import { fittings, seeded } from "./build.js";

// The distant streets are built to a compressed scale so they fit within the
// short camera frustum. Trees, balconies and rooftops still move in parallax.
export function skyline(scene) {
  const rng = seeded(7601);
  const outside = new T.Group();
  outside.position.set(3.05, 0, 0.45);
  scene.add(outside);
  const sky = new T.SphereGeometry(9.7, 32, 24);
  const pos = sky.attributes.position;
  const tints = [];
  for (let i = 0; i < pos.count; i++) {
    const h = pos.getY(i);
    const color = new T.Color("#fff1d7").lerp(
      new T.Color("#82bcde"),
      T.MathUtils.smoothstep(h, 0, 7),
    );
    if (h < 0) color.lerp(new T.Color("#648265"), T.MathUtils.smoothstep(-h, 0, 3));
    tints.push(...color.toArray());
  }
  sky.setAttribute("color", new T.Float32BufferAttribute(tints, 3));
  const dome = new T.Mesh(
    sky,
    new T.MeshBasicMaterial({
      side: T.BackSide,
      vertexColors: true,
      toneMapped: false,
      depthWrite: false,
    }),
  );
  dome.position.x = -3.05;
  dome.renderOrder = -1;
  outside.add(dome);
  const buildings = fittings(outside, new T.MeshBasicMaterial({ toneMapped: false }), false, false);
  const { box, drum } = buildings;
  const pane = new T.PlaneGeometry();
  for (let i = -8; i <= 8; i++) {
    const angle = i * 0.215;
    const distance = 6.3 + rng() * 1.3;
    const roof = 0.82 + rng() * 1.95;
    const face = ["#f6d1ab", "#ffe3bd", "#f5d6bd", "#ead5bb"][i & 3];
    const co = Math.cos(angle),
      si = Math.sin(angle);
    function facade(color, w, h, d, x, y, inset) {
      const px = co * (distance + inset) + si * x,
        pz = si * (distance + inset) - co * x;
      if (d < 0.022) buildings.part(pane, color, w, h, 1, px, y, pz, -angle - Math.PI / 2);
      else box(color, w, h, d, px, y, pz, -angle - Math.PI / 2);
    }
    facade(face, 1.36, 5, 0.64, 0, roof - 2.5, 0.32);
    facade("#ffedcd", 1.42, 0.05, 0.77, 0, roof, -0.01 + 0.32);
    facade("#cfb9a7", 0.32, 5, 0.12, -0.45, roof - 2.5, -0.045);
    facade("#ffedce", 0.066, 5, 0.15, -0.29, roof - 2.5, -0.055);
    facade("#dec9bc", 0.39, 0.14, 0.29, 0.18, roof + 0.073, 0.21);
    if (i % 2)
      drum(
        "#91938f",
        0.103,
        0.19,
        co * distance - si * 0.43,
        roof + 0.113,
        si * distance + co * 0.43,
      );
    for (let row = 0; row < Math.ceil((roof + 0.78) / 0.325); row++) {
      const y = roof - 0.18 - row * 0.325;
      for (let col = 0; col < 4; col++) {
        const x = -0.44 + col * 0.304;
        const glass = ["#839caa", "#97adb3", "#a9b6b4", "#84959b"][Math.floor(rng() * 4)];
        const offset = col === 0 ? -0.112 : -0.004;
        facade(glass, 0.17, 0.176, 0.014, x, y, offset);
        facade("#b2a099", 0.185, 0.031, 0.018, x, y + 0.088, offset - 0.006);
        facade("#fae5ca", 0.018, 0.18, 0.017, x + 0.026, y, offset - 0.011);
      }
      if (i % 3 !== 1) {
        facade("#dfae8f", 0.58, 0.1, 0.069, 0.342, y - 0.117, -0.055);
        facade("#ffebc9", 0.62, 0.017, 0.124, 0.342, y - 0.066, -0.057);
        facade("#b49582", 0.6, 0.022, 0.044, 0.342, y - 0.174, -0.022);
      }
    }
  }
  buildings.finish();
  // A fragmented outer contour and sunlit upper faces keep the crowns airy.
  const leaf = new T.IcosahedronGeometry(1, 0);
  const points = leaf.attributes.position;
  const colors = [];
  for (let i = 0; i < points.count; i++) {
    const v = 0.85 + 0.31 * points.getY(i) - 0.11 * points.getZ(i);
    colors.push(v, v, 0.55 + 0.33 * v);
  }
  leaf.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  const crowns = fittings(
    outside,
    new T.MeshBasicMaterial({
      map: leafTexture(),
      alphaTest: 0.33,
      vertexColors: true,
      toneMapped: false,
    }),
    false,
    false,
  );
  const palms = fittings(outside, new T.MeshBasicMaterial({ toneMapped: false }), false, false);
  const fronds = new Blades();
  for (let i = 0; i < 27; i++) {
    const d = 2.1 + rng() * 2.3,
      a = (i - 13) * 0.145;
    const x = 1.47 + Math.abs(Math.cos(a)) * (d - 1.35),
      z = Math.sin(a) * d;
    const y = -0.52 + rng() * 1.14;
    const green = new T.Color("#476b50").lerp(new T.Color("#9aae57"), rng());
    crowns.part(leaf, green, 1.1, 2, 1.25, x, y - 1.57, z);
    for (let j = 0; j < 37; j++) {
      const dx = (rng() - 0.5) * 1.82,
        dz = (rng() - 0.5) * 1.87;
      const h = y - 0.68 * (dx * dx + dz * dz) + rng() * 0.36;
      const size = 0.12 + rng() * 0.31;
      const tint = green
        .clone()
        .lerp(new T.Color("#d0cc66"), rng() * 0.65)
        .multiplyScalar(0.72 + rng() * 0.62);
      crowns.part(leaf, tint, size, size * 0.91, size * 1.15, x + dx, h, z + dz, j * 2.4);
    }
  }
  for (const [x, y, z, size] of [
    [1.9, 1.21, -3, 0.91],
    [2.65, 0.87, -1.83, 0.7],
    [1.47, 1.04, -0.28, 0.86],
    [2.16, 1.58, 1.69, 1.07],
    [1.31, 0.86, 2.65, 0.67],
    [2.5, 1.25, 4.2, 1.16],
  ]) {
    palms.rod("#806c4d", 0.054 * size, [x + 0.18, -2, z - 0.32], [x, y, z]);
    for (let i = 0; i < 16; i++) {
      const angle = 2.4 * i + rng() * 0.32;
      const rise = 0.34 + 0.82 * rng();
      const span = size * (1.45 - rise * 0.72) * (0.85 + 0.35 * rng());
      const pigment = new T.Color("#5b773a").lerp(new T.Color("#d9cf5e"), rng() * 0.79);
      const curve = (v, u) => {
        const dx = v * span,
          dy = size * (v * rise * 2 - v * v * 1.57);
        return [
          x + dx * Math.cos(angle) + u * Math.sin(angle),
          y + dy - Math.abs(u) * 0.75,
          z + dx * Math.sin(angle) - u * Math.cos(angle),
        ];
      };
      for (let j = 0; j < 16; j++) {
        const v = j / 16;
        const width = 0.14 * size * Math.pow(Math.sin((v + 0.02) * Math.PI), 0.65);
        const p = curve(v, 0),
          q = curve(v + 0.065, 0);
        for (const side of [-1, 1]) {
          const edge = width * side * (0.74 + 0.28 * rng());
          fronds.quad(
            p,
            q,
            curve(v + 0.12, edge),
            curve(v + 0.076, edge * 0.91),
            pigment,
            side === 1 ? 1.42 : 0.89,
            0.59,
          );
        }
      }
    }
  }
  fronds.finish(outside, true);
  palms.finish();
  crowns.finish();
}

// Stippled light and small gaps between leaf clusters break up the canopy.
function leafTexture() {
  const page = document.createElement("canvas");
  page.width = page.height = 512;
  const c = page.getContext("2d"),
    rng = seeded(719);
  for (let i = 0; i < 6800; i++) {
    const x = rng() * 512,
      y = rng() * 512;
    const size = rng() * 6 + 3;
    c.fillStyle = "hsl(70,9%," + (57 + rng() * 43) + "%)";
    c.beginPath();
    c.ellipse(x, y, size, size * 0.44, rng() * 3, 0, 2 * Math.PI);
    c.fill();
  }
  const texture = new T.CanvasTexture(page);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  return texture;
}

class Blades {
  positions = [];
  tints = [];
  indices = [];
  quad(a, b, c, d, pigment, inner, outer) {
    const offset = this.positions.length / 3;
    this.positions.push(...a, ...b, ...c, ...d);
    for (const strength of [inner, inner, outer, outer])
      this.tints.push(pigment.r * strength, pigment.g * strength, pigment.b * strength);
    for (const index of [0, 1, 2, 0, 2, 3]) this.indices.push(index + offset);
  }
  finish(parent, sky = false) {
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(this.positions, 3));
    geo.setAttribute("color", new T.Float32BufferAttribute(this.tints, 3));
    geo.setIndex(this.indices);
    geo.computeVertexNormals();
    const style = { side: T.DoubleSide, vertexColors: true };
    const material = sky
      ? new T.MeshBasicMaterial({ ...style, toneMapped: false })
      : new T.MeshStandardMaterial({ ...style, roughness: 0.5 });
    const mesh = new T.Mesh(geo, material);
    mesh.receiveShadow = mesh.castShadow = !sky;
    parent.add(mesh);
  }
}

// Bend individual, folded leaves along a central vein, with the animation
// pivot at the soil rather than at floor level.
export function planter(parent, k, x, y, z, scale, color) {
  const pot = k.group(x, y, z, 0.3, parent);
  pot.scale.setScalar(scale);
  const clay = k.std(color, 0.79);
  const rim = [
    [0, 0],
    [0.155, 0],
    [0.164, 0.018],
    [0.19, 0.295],
    [0.193, 0.324],
    [0.19, 0.334],
    [0.173, 0.334],
    [0.168, 0.296],
    [0, 0.296],
  ];
  const vessel = new T.Mesh(
    new T.LatheGeometry(
      rim.map((p) => new T.Vector2(...p)),
      34,
    ),
    clay,
  );
  vessel.castShadow = vessel.receiveShadow = true;
  pot.add(vessel);
  const crown = k.group(0, 0.304, 0, 0, pot);
  const stems = fittings(crown, k.std("#ffffff"));
  stems.drum("#392c21", 0.169, 0.014, 0, 0, 0);
  const leaves = new Blades();
  const rng = seeded(scale < 0.3 ? 15 : scale < 1 ? 528 : 31);
  for (let i = 0; i < 20; i++) {
    const t = i / 20;
    const angle = 2.4 * i;
    const co = Math.cos(angle),
      si = Math.sin(angle);
    const reach = 0.14 + rng() * 0.09 - 0.097 * t;
    const h = 0.2 + t * 0.83 + 0.21 * rng();
    const center = [co * reach, h, si * reach];
    stems.rod("#66822b", 0.006, [co * 0.078, 0, si * 0.078], center);
    const tint = new T.Color("#467121").lerp(new T.Color("#aec439"), rng() * 0.73);
    const slope = 0.73 + t * 0.38;
    const breadth = 0.086 + rng() * 0.044;
    function point(v, u) {
      const width = Math.pow(Math.max(0, Math.sin(v * Math.PI)), 0.64) * breadth * u;
      const run = reach + (0.315 - 0.17 * t) * v;
      return [
        run * co + width * si,
        h +
          slope * v -
          0.663 * v * v +
          0.145 * Math.abs(width) +
          0.049 * Math.sin(v * 3.14) +
          0.22 * width,
        run * si - width * co,
      ];
    }
    for (let j = 0; j < 12; j++) {
      const v = j / 12,
        next = (j + 1) / 12;
      for (const side of [-1, 1]) {
        leaves.quad(
          point(v, 0),
          point(next, 0),
          point(next, side * 0.036),
          point(v, side * 0.036),
          tint,
          1.86,
          1.22,
        );
        leaves.quad(
          point(v, side * 0.036),
          point(next, side * 0.036),
          point(next, side),
          point(v, side),
          tint,
          0.54 + v * 0.5,
          0.75 + v * 0.42,
        );
      }
    }
  }
  leaves.finish(crown);
  stems.finish();
  k.contact(pot, 0, 0, 0.73, 0.73, 0.67, 2, 0.001);
  return crown;
}
