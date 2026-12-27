import * as T from "three";

const tau = Math.PI * 2;
const { smoothstep, clamp } = T.MathUtils;
const tone = new T.Color("#b16a49");
const pad = new T.Color("#d08b68");
const nail = new T.Color("#da9984");
const freeEdge = new T.Color("#e6c1ab");
const knuckle = new T.Color("#aa573e");
const fabric = new T.Color("#1b625e");
const seam = new T.Color("#6e9e92");

// Millimetres, fingers along +Y and the back of the hand facing +Z.
// The left hand is reflected as a whole, including the skeleton.
export function hand(side) {
  const bones = [],
    xyz = [],
    rgb = [],
    finishes = [],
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
  let roughness = 0.86;
  function add(x, y, z, color, shade, a, b = a, weight = 0) {
    const id = xyz.length / 3;
    xyz.push(x, y, z);
    rgb.push(color.r * shade, color.g * shade, color.b * shade);
    finishes.push(roughness);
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
    [-500, 63, 60, 0.7, 1],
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
  roughness = 0.39;
  disc(6, 34, 3, new T.Color("#ddd3b9"));
  for (const d of [-1.6, 1.6]) disc(0.86, 36.25, 0.42, new T.Color("#574535"), d);

  // A single closed surface from forearm to fingertips. Split the last palm
  // ring into four loops, sharing the vertical edges in the finger webs.
  roughness = 0.62;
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
    [-7, 26.5, 18.1, 0, 0, 1],
    [-4, 27, 17.9, 0, 0, 0.95],
    [-2, 27.7, 18.4, 0, 0, 1],
    [0, 28, 18.1, 0, 0, 0.95],
    [4, 29, 18.5, 0, 0, 0.97],
    [12, 32, 19, 0, -1, 1],
    [21, 36, 20, -1, -2, 1],
    [32, 39, 20, -1, -3, 1],
    [46, 41, 18, -1, -2, 1],
    [58, 41, 16, 0, -1, 1],
    [65, 41, 15, 0, 0, 1],
    [69, 41, 14.4, 0, 0, 1],
    [73, 41, 14, 0, 0, 0.96],
    [75, 40.6, 13.6, 0, 0, 1],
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
        // Broaden the back of the MCP joint before the web slopes down.
        const joint = Math.exp(-(((y - 75) / 9) ** 2));
        z += split * (lobe * (1.5 + joint * 2) - 0.86) + mound * 0.42;
        // Extensor tendons fan out toward the four knuckles.
        for (const x of fingerX)
          z +=
            0.96 *
            Math.exp(-1 * ((cx + sx * rx - x * (0.35 + y * 0.008)) / 3.2) ** 2) *
            smoothstep(y, -32, 10) *
            (1 - smoothstep(y, 59, 80));
      } else {
        z += mound * 3.6 - split * lobe * 1.2;
      }
      const depth = range * split;
      if (j === 0 || j === count) z = cz;
      const c = tint.copy(tone).lerp(pad, dorsal ? 0.07 * lobe : 0.58 * range);
      if (dorsal) c.lerp(knuckle, 0.42 * lobe * smoothstep(y, 55, 78));
      const ao = shade * (1 - 0.24 * depth * (1 - lobe));
      next.push(
        add(
          cx + rx * sx,
          y + arch,
          z,
          c,
          ao,
          wrist,
          y < 18 ? arm : fingers[k][0],
          y < 18 ? 1 - smoothstep(y, -36, 18) : 0.32 * smoothstep(y, 63, 85),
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
        [-9, 1.04, 0.2],
        [-5, 1.29, 0.43],
        [-2, 1.31, 0.7],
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
    const profile = [
      [0, isThumb ? 1.14 : 1.03, isThumb ? 1.22 : 1.07, 0.91],
      [0.09, isThumb ? 1.09 : 1.01, isThumb ? 1.12 : 1.03, 0.98],
      [0.21, 0.965, 0.967, 1],
      [first - 0.07, 0.93, 0.95, 0.98],
      [first - 0.041, 0.97, 0.973, 1],
      [first - 0.029, 0.98, 0.96, 0.88],
      [first - 0.015, 0.995, 0.993, 1],
      [first, 1, 0.98, 0.91],
      [first + 0.018, 0.996, 0.99, 1],
      [first + 0.036, 0.977, 0.969, 0.91],
      [first + 0.09, 0.94, 0.93, 1],
      [second - 0.073, 0.84, 0.86, 1],
      [second - 0.025, 0.87, 0.87, 0.93],
      [second, 0.89, 0.9, 1],
      [second + 0.027, 0.87, 0.88, 0.95],
      [second + 0.06, 0.83, 0.86, 1],
      [0.857, 0.81, 0.86, 1],
      [0.91, 0.771, 0.801, 1],
      [0.954, 0.661, 0.671, 1],
      [0.986, 0.428, 0.407, 1],
      [1, 0, 0, 0.98],
    ];
    for (const [t, w, d, shade] of profile) {
      const next = [];
      for (let i = 0; i < around; i++) {
        const a = (tau * (i - 4)) / around,
          sx = Math.sin(a),
          sz = Math.cos(a);
        const palm = Math.max(0, -sz);
        const crease = t === first || t === second ? palm : 0;
        const before = t < (first + second) / 2;
        const b = before ? proximal : middle,
          e = before ? middle : tip;
        const joint = before ? first : second;
        const surface = sz * r * d * (1 - 0.14 * crease) - smoothstep(t, 0.74, 0.89) * 0.95;
        const c = tint.copy(tone).lerp(pad, 0.12 + palm * 0.53 + 0.14 * smoothstep(t, 0.75, 0.94));
        const bend = 1 - smoothstep(Math.abs(t - joint), 0.03, 0.13);
        c.lerp(knuckle, bend * (0.34 - palm * 0.18));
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
    // Fit each nail to the curved fingertip, with a tucked cuticle and
    // short, paler free edge. The plate has a smoother finish than the skin.
    roughness = 0.39;
    const nailStart = isThumb ? 0.78 : 0.803;
    for (const [t, width] of [
      [0, 0.36],
      [0.035, 0.63],
      [0.09, 0.85],
      [0.18, 0.96],
      [0.31, 1],
      [0.58, 1],
      [0.73, 1],
      [0.86, 0.99],
      [0.92, 0.935],
      [0.97, 0.84],
      [1, 0.7],
    ]) {
      const next = [];
      for (let i = -5; i <= 5; i++) {
        const nx = i * 0.105 * width;
        const h = nailStart + (0.961 - nailStart) * t - 0.018 * nx * nx;
        const j = profile.findIndex(([at]) => at >= h);
        const lo = profile[j - 1],
          hi = profile[j];
        const f = (h - lo[0]) / (hi[0] - lo[0]);
        const w = T.MathUtils.lerp(lo[1], hi[1], f);
        const d = T.MathUtils.lerp(lo[2], hi[2], f);
        const edge = Math.max(Math.abs(i) / 5, Math.abs(t * 2 - 1));
        const zBed =
          r * d * Math.sqrt(1 - (nx / w) ** 2) -
          0.95 * smoothstep(h, 0.74, 0.89) +
          0.52 -
          0.58 * edge ** 5;
        next.push(
          add(
            x + r * nx,
            y + len * h,
            z + zBed,
            t > 0.92 ? freeEdge : nail,
            1 - 0.25 * edge ** 4,
            tip,
          ),
        );
      }
      sew(row, next, false);
      row = next;
    }
    roughness = 0.62;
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
  const thumbMCP = bone("Thumb MCP", saddle, 0, 34);
  const tip = bone("Thumb IP", thumbMCP, 0, 27);
  digit(-17, 16, -3, 12.25, 92, [saddle, thumbMCP, tip], null, true);

  // The fold between the first two metacarpals stays attached when the
  // saddle turns inward against a handle or the side of the phone.
  ring = null;
  for (const [x, y, width, depth, weight] of [
    [-19, 14, 4, 4, 0],
    [-24, 18, 14, 12, 0.13],
    [-26, 26, 16, 15, 0.24],
    [-25, 35, 15, 13, 0.36],
    [-21, 43, 12, 11, 0.64],
    [-17, 48, 6, 6, 0.95],
  ]) {
    const next = [];
    for (let i = 0; i < 24; i++) {
      const a = (tau * i) / 24;
      next.push(
        add(
          x + width * Math.sin(a),
          y,
          -3 + depth * Math.cos(a),
          tone,
          0.96,
          wrist,
          saddle,
          weight,
        ),
      );
    }
    sew(ring, next);
    ring = next;
  }
  const g = new T.BufferGeometry();
  for (const [name, array, size] of [
    ["position", xyz, 3],
    ["color", rgb, 3],
    ["finish", finishes, 1],
    ["skinWeight", weights, 4],
  ])
    g.setAttribute(name, new T.Float32BufferAttribute(array, size));
  g.setAttribute("skinIndex", new T.Uint16BufferAttribute(joints, 4));
  g.setIndex(indices);
  g.computeVertexNormals();
  const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.72 });
  // Rest-space weave follows the sleeve without shimmering as it moves.
  mat.onBeforeCompile = (shader) => {
    const varying = "varying vec3 surface;\n";
    shader.vertexShader =
      varying +
      "attribute float finish;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        surface = vec3(position.x - position.z, position.y, finish);`,
      );
    shader.fragmentShader =
      varying +
      shader.fragmentShader
        .replace(
          "#include <roughnessmap_fragment>",
          `#include <roughnessmap_fragment>
      roughnessFactor = surface.z;
      if (surface.z > .8) {
        vec2 threads = surface.xy * vec2(3.6, 3.9);
        vec2 contrast = 1. - smoothstep(vec2(.6), vec2(2.7), fwidth(threads));
        diffuseColor.rgb *= 1. + .05 * dot(contrast, sin(threads));
      }`,
        )
        .replace(
          "#include <lights_fragment_end>",
          `#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
        // Warm light wraps around the fingers, especially in shade.
        if (surface.z > .5 && surface.z < .7) {
          float nl = dot(normal, directLight.direction);
          float wrap = max(0., (nl + .22) / 1.22) - max(0., nl);
          reflectedLight.directDiffuse += directLight.color * diffuseColor.rgb
            * vec3(1., .55, .35) * (wrap * RECIPROCAL_PI);
        }
      #endif`,
        );
  };
  const mesh = new T.SkinnedMesh(g, mat);
  mesh.name = side === 1 ? "Right hand" : "Left hand";
  mesh.add(wrist);
  mesh.updateMatrixWorld(true);
  mesh.bind(new T.Skeleton(bones));
  mesh.scale.set(0.001 * side, 0.001, 0.001);
  mesh.frustumCulled = false;
  return { mesh, arm, fingers, thumb: [saddle, thumbMCP, tip] };
}
