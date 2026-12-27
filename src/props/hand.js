import * as T from "three";

const tau = Math.PI * 2;
const { smoothstep, clamp } = T.MathUtils;
const tone = new T.Color("#ab6748");
const pad = new T.Color("#d08b68");
const nail = new T.Color("#d7947d");
const fabric = new T.Color("#37605d");
const seam = new T.Color("#547a72");

// Millimetres, fingers along +Y and the back of the hand facing +Z.
// The left hand is reflected as a whole, including the skeleton.
export function hand(side) {
  const bones = [],
    xyz = [],
    rgb = [],
    indices = [],
    joints = [],
    weights = [];
  const tint = new T.Color();
  function bone(name, parent, x = 0, y = 0, z = 0) {
    const b = new T.Bone();
    b.name = name;
    b.slot = bones.push(b) - 1;
    b.position.set(x, y, z);
    parent?.add(b);
    return b;
  }
  const wrist = bone("Wrist");
  const arm = bone("Forearm", wrist);
  function add(x, y, z, color, shade, a, b = a, weight = 0) {
    const id = xyz.length / 3;
    xyz.push(x, y, z);
    rgb.push(color.r * shade, color.g * shade, color.b * shade);
    joints.push(a.slot, b.slot, 0, 0);
    weights.push(1 - weight, weight, 0, 0);
    return id;
  }
  function sew(before, after, loop = true) {
    if (!before) return;
    for (let j = 0; j < after.length - (loop ? 0 : 1); j++) {
      const k = (j + 1) % after.length;
      indices.push(before[j], before[k], after[j], after[j], before[k], after[k]);
    }
  }

  // Fullness at the elbow and asymmetric gathers where the fabric meets the cuff.
  const n = 48;
  let ring;
  for (const [y, rx, rz, shade, fold] of [
    [-432, 62, 59, 0.75, 2],
    [-312, 60, 54, 1, 3],
    [-242, 53, 50, 0.96, 3],
    [-196, 51, 48, 1, 4],
    [-173, 49, 46, 0.87, 5],
    [-162, 46, 43, 0.76, 7],
    [-154, 48, 45, 0.96, 7],
    [-144, 49, 45, 1, 6],
    [-130, 44, 40, 0.79, 5],
    [-122, 40, 36, 0.67, 3],
    [-116, 43, 39, 0.91, 3],
    [-109, 44, 39, 0.99, 3],
    [-103, 39, 35, 0.81, 2],
    [-98, 32, 29, 0.6, 0],
    [-97, 39, 33, 0.68, 0],
    [-95, 40, 34, 0.96, 0],
    [-93, 40, 34, 1, 0],
    [-91, 39.5, 33.5, 0.75, 0],
    [-90, 39.5, 33.5, 1, 0],
    [-54, 36, 30, 1, 0],
    [-53, 36, 30, 0.8, 0],
    [-52, 36, 30, 0.98, 0],
    [-50, 36, 30, 1, 0],
    [-48, 35, 29, 0.94, 0],
    [-47, 32, 26, 0.72, 0],
    [-48, 24, 17, 0.49, 0],
  ]) {
    const next = [];
    for (let i = 0; i < n; i++) {
      const a = (tau * i) / n;
      const pleat = Math.cos(7 * a + 0.019 * y) + 0.46 * Math.sin(11 * a - 0.031 * y);
      const d = fold * pleat * 0.52;
      const offset = fold * (1.3 * Math.sin(a + y * 0.02) + 0.45 * Math.sin(4 * a));
      const thread = (y === -53 || y === -91) && i % 2;
      next.push(
        add(
          (rx + d) * Math.sin(a),
          y + offset,
          (rz + d) * Math.cos(a),
          thread ? seam : fabric,
          shade * (1 + fold * pleat * 0.025),
          arm,
        ),
      );
    }
    sew(ring, next);
    ring = next;
  }
  // Small two-hole horn button on the outside of the cuff.
  function disc(radius, depth, thickness, color, dx = 0) {
    let row;
    for (const [r, h, s] of [
      [1, 0, 0.6],
      [1, 0.65, 0.87],
      [0.9, 1, 1],
      [0.7, 1, 1],
      [0.61, 0.75, 0.72],
      [0, 0.75, 0.91],
    ]) {
      const next = [];
      for (let i = 0; i < 20; i++) {
        const a = (tau * i) / 20;
        const d = depth + h * thickness,
          x = dx + radius * r * Math.cos(a);
        next.push(
          add(d * 0.8 + x * 0.6, -72 + radius * r * Math.sin(a), d * 0.6 - x * 0.8, color, s, arm),
        );
      }
      sew(row, next);
      row = next;
    }
  }
  disc(6, 34, 3, new T.Color("#ddd3b9"));
  for (const d of [-1.6, 1.6]) disc(0.86, 36.25, 0.42, new T.Color("#574535"), d);

  // A single closed surface from forearm to fingertips. Split the last palm
  // ring into four loops, sharing the vertical edges in the finger webs.
  ring = null;
  const count = 32;
  const baseY = [82, 87, 84, 76];
  const fingerX = [-30, -9.5, 10.5, 29.5];
  const halfWidth = [10.2, 10.1, 9.5, 8.9];
  const lengths = [78, 86, 81, 66];
  const fingers = baseY.map((y, i) => {
    const root = bone("MCP " + i, wrist, fingerX[i], y - 7, 0);
    const mid = bone("PIP " + i, root, 0, 7 + lengths[i] * 0.45);
    return [root, mid, bone("DIP " + i, mid, 0, lengths[i] * 0.297)];
  });
  for (const [y, rx, rz, cx, cz, shade] of [
    [-62, 32, 23, 0, 0, 0.45],
    [-48, 31, 22, 0, 0, 0.55],
    [-44, 30, 21, 0, 0, 0.8],
    [-32, 28.5, 20, 0, 0, 0.97],
    [-22, 27, 19, 0, 0, 1],
    [-12, 26, 18, 0, 0, 1],
    [-5, 26.5, 18, 0, 0, 1],
    [0, 28, 18, 0, 0, 0.97],
    [4, 29, 18.5, 0, 0, 0.97],
    [12, 32, 19, 0, -1, 1],
    [21, 36, 20, -1, -2, 1],
    [32, 39, 20, -1, -3, 1],
    [46, 41, 18, -1, -2, 1],
    [58, 41, 16, 0, -1, 1],
    [65, 41, 15, 0, 0, 1],
    [71, 41, 14, 0, 0, 1],
    [78, 40, 13, 0, 0, 0.99],
    [85, 39.6, 12, 0, 0, 0.96],
  ]) {
    const next = [];
    const split = smoothstep(y, 35, 85);
    for (let j = 0; j < 2 * count; j++) {
      const u = Math.min(j, 2 * count - j) / count;
      const lateral = 2 * u - 1;
      const sx = T.MathUtils.lerp(-Math.cos(Math.PI * u), lateral, split);
      const dorsal = j <= count;
      const lobe = Math.sin(Math.PI * 4 * u) ** 2;
      const mound = Math.cos(sx * 5) * smoothstep(y, 10, 50);
      const range = Math.max(0, 1 - sx * sx) ** 0.36;
      const k = clamp(Math.floor(u * 4), 0, 3);
      const arch = split * (2 - 8 * lateral ** 2 - 3 * lateral);
      let z = cz + range * (dorsal ? rz : -rz);
      if (dorsal) {
        z += split * (lobe * 1.5 - 0.86) + mound * 0.42;
        // Extensor tendons fan out toward the four knuckles.
        for (const x of fingerX)
          z +=
            0.78 *
            Math.exp(-1 * ((cx + sx * rx - x * (0.35 + y * 0.008)) / 3.2) ** 2) *
            smoothstep(y, -32, 10) *
            (1 - smoothstep(y, 59, 80));
      } else {
        z += mound * 3.6 - split * lobe * 1.2;
      }
      const depth = range * split;
      if (j === 0 || j === count) z = cz;
      const c = tint.copy(tone).lerp(pad, dorsal ? 0.07 * lobe : 0.58 * range);
      const ao = shade * (1 - 0.18 * depth * (1 - lobe));
      next.push(
        add(
          cx + rx * sx,
          y + arch,
          z,
          c,
          ao,
          wrist,
          y < 0 ? arm : fingers[k][0],
          y < 0 ? 1 - smoothstep(y, -26, 0) : 0.32 * smoothstep(y, 63, 85),
        ),
      );
    }
    sew(ring, next);
    ring = next;
  }

  function digit(x, y, z, r, len, bones, base, isThumb = false) {
    const [proximal, middle, tip] = bones;
    const first = isThumb ? 0.37 : 0.45,
      second = isThumb ? 0.666 : 0.747;
    const around = 24;
    let row = base;
    if (isThumb) {
      // Broad thenar eminence tapers into the thumb. Its inner end stays
      // anchored inside the palm as the saddle joint rotates.
      for (const [dy, rad, w] of [
        [-16, 0.06, 0],
        [-8, 0.92, 0.27],
        [-3, 1.15, 0.58],
      ]) {
        const next = [];
        for (let i = 0; i < around; i++) {
          const a = (tau * (i - 4)) / around;
          next.push(
            add(
              x + (1 - w) * 15 + r * rad * Math.sin(a),
              y + dy,
              z + r * rad * Math.cos(a),
              tone,
              0.98,
              wrist,
              proximal,
              w,
            ),
          );
        }
        sew(row, next);
        row = next;
      }
    }
    // Soft pads between narrower creases, a wider first joint and a flattened nail bed.
    for (const [t, w, d, shade] of [
      [0, 1.03, 1.07, 0.91],
      [0.09, 1.01, 1.03, 0.98],
      [0.21, 0.965, 0.967, 1],
      [first - 0.07, 0.93, 0.95, 0.98],
      [first - 0.035, 0.96, 0.97, 0.94],
      [first, 1, 0.98, 1],
      [first + 0.036, 0.977, 0.96, 0.94],
      [first + 0.09, 0.94, 0.93, 1],
      [second - 0.073, 0.84, 0.86, 1],
      [second - 0.025, 0.87, 0.87, 0.93],
      [second, 0.89, 0.9, 1],
      [second + 0.027, 0.87, 0.88, 0.95],
      [second + 0.06, 0.83, 0.86, 1],
      [0.86, 0.8, 0.86, 1],
      [0.91, 0.771, 0.801, 1],
      [0.954, 0.661, 0.671, 1],
      [0.986, 0.428, 0.407, 1],
      [1, 0, 0, 0.98],
    ]) {
      const next = [];
      for (let i = 0; i < around; i++) {
        const a = (tau * (i - 4)) / around,
          sx = Math.sin(a),
          sz = Math.cos(a);
        const palm = Math.max(0, -sz);
        const crease = t === first || t === second ? palm : 0;
        const b = t < 0.53 ? proximal : middle,
          e = t < 0.53 ? middle : tip;
        const joint = t < 0.53 ? first : second;
        const surface = sz * r * d * (1 - 0.14 * crease) - smoothstep(t, 0.74, 0.89) * 0.95;
        const c = tint.copy(tone).lerp(pad, 0.12 + palm * 0.53 + 0.14 * smoothstep(t, 0.75, 0.94));
        next.push(
          add(
            x + r * w * sx * (isThumb && t < 0.2 ? 1.14 : 1),
            y + len * t,
            z + surface,
            c,
            shade * (1 - 0.29 * crease - 0.08 * sx * sx),
            b,
            e,
            smoothstep(t, joint - 0.115, joint + 0.115),
          ),
        );
      }
      sew(row, next);
      row = next;
    }
    row = null;
    const nailStart = isThumb ? 0.78 : 0.803;
    for (const [t, width] of [
      [0, 0.42],
      [0.09, 0.85],
      [0.26, 0.99],
      [0.73, 1],
      [0.86, 0.99],
      [0.92, 0.935],
      [1, 0.76],
    ]) {
      const next = [];
      for (let i = -5; i <= 5; i++) {
        const nx = i * 0.1 * width;
        const h = nailStart + (0.963 - nailStart) * t - 0.016 * nx * nx;
        const zBed = r * (0.908 - 0.52 * nx * nx - 0.245 * t ** 4) - 0.53;
        next.push(
          add(
            x + r * nx,
            y + len * h,
            z + zBed,
            t > 0.9 ? pad : nail,
            0.85 + 0.11 * (1 - 4 * nx * nx),
            tip,
          ),
        );
      }
      sew(row, next, false);
      row = next;
    }
  }
  const webs = Array.from({ length: 5 }, (_, i) => {
    const start = ring[i * 8],
      end = ring[(64 - i * 8) % 64];
    if (start === end) return [start, start, start];
    return [0.25, 0.5, 0.75].map((t) =>
      add(
        xyz[start * 3],
        xyz[start * 3 + 1] - 4 * Math.sin(Math.PI * t),
        T.MathUtils.lerp(xyz[start * 3 + 2], xyz[end * 3 + 2], t),
        tone,
        0.69,
        wrist,
      ),
    );
  });
  fingers.forEach((joints, i) => {
    const base = [
      ...ring.slice(i * 8, i * 8 + 9),
      ...webs[i + 1],
      ...Array.from({ length: 9 }, (_, j) => ring[(56 - i * 8 + j) % 64]),
      ...webs[i].slice().reverse(),
    ];
    digit(fingerX[i], baseY[i] + 4, 0, halfWidth[i], lengths[i], joints, base);
  });
  const saddle = bone("Thumb base", wrist, -17, 16, -3);
  const knuckle = bone("Thumb MCP", saddle, 0, 34);
  const tip = bone("Thumb IP", knuckle, 0, 27);
  digit(-17, 16, -3, 12.25, 92, [saddle, knuckle, tip], null, true);

  const g = new T.BufferGeometry();
  for (const [name, array, size] of [
    ["position", xyz, 3],
    ["color", rgb, 3],
    ["skinWeight", weights, 4],
  ])
    g.setAttribute(name, new T.Float32BufferAttribute(array, size));
  g.setAttribute("skinIndex", new T.Uint16BufferAttribute(joints, 4));
  g.setIndex(indices);
  g.computeVertexNormals();
  const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.72 });
  // Rest-space weave follows the sleeve when the arm rotates or flexes.
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying vec3 modelPoint;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nmodelPoint = position;",
      );
    shader.fragmentShader =
      "varying vec3 modelPoint;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
      if (modelPoint.y < -46.5 && vColor.g > vColor.r) {
        vec2 threads = vec2(modelPoint.x - modelPoint.z, modelPoint.y) * 4.6;
        vec2 contrast = 1.0 - smoothstep(vec2(.8), vec2(4.), fwidth(threads));
        float grain = fract(sin(dot(floor(threads * .435), vec2(12.98, 78.23))) * 4358.1);
        diffuseColor.rgb *= .95 + grain * .10 + .10 * dot(contrast, sin(threads));
      }`,
      );
  };
  const mesh = new T.SkinnedMesh(g, mat);
  mesh.name = side === 1 ? "Right hand" : "Left hand";
  mesh.add(wrist);
  mesh.updateMatrixWorld(true);
  mesh.bind(new T.Skeleton(bones));
  mesh.scale.set(0.001 * side, 0.001, 0.001);
  mesh.frustumCulled = false;
  return { mesh, arm, fingers, thumb: [saddle, knuckle, tip] };
}
