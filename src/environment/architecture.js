import * as T from "three";
import { fittings, seeded } from "./build.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Bake the broad falloff of the windows, ceiling lights and inside corners
// into the plaster. The dynamic sun and furniture still cast real shadows.
function plaster(scene, r) {
  const sheets = [];
  function sheet(w, h, x, y, z, yaw, color, lights = [], { ceiling, crop } = {}) {
    // Sample cropped panels in the original wall's coordinates so the
    // plaster grain, edge shading and light pools continue across seams.
    const [left, right, bottom, top] = crop ?? [-w / 2, w / 2, -h / 2, h / 2];
    const width = right - left,
      height = top - bottom;
    const geo = new T.PlaneGeometry(width, height, Math.ceil(width * 6), Math.ceil(height * 6));
    geo.translate((left + right) / 2, (bottom + top) / 2, 0);
    const tint = new T.Color(color),
      rgb = [];
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const u = pos.getX(i),
        v = pos.getY(i);
      geo.attributes.uv.setXY(i, u + w / 2, v + h / 2);
      const edge = Math.min(w / 2 - Math.abs(u), h / 2 - Math.abs(v));
      let ao = 1 - 0.53 * Math.exp(-8 * edge);
      // Recesses behind the frame, jambs and the edge of the timber panel.
      if (crop) {
        const jamb = Math.max(Math.abs(u - door) - 0.56, v - 0.605, 0);
        const ribs = Math.max(Math.abs(u + 0.32) - 0.435, 0);
        const artwork = Math.max(Math.abs(u - 0.92) - 0.71, Math.abs(v - 0.08) - 0.48, 0);
        ao *= 1 - 0.37 * Math.exp(-12 * Math.min(jamb, ribs, artwork));
      }
      const daylight = (x + u * Math.cos(yaw) - r.left) / (r.right - r.left);
      const wash = 0.43 + 0.89 * daylight + 0.12 * Math.cos(1.8 * v);
      let glow = 0;
      for (const [a, b, radius, power] of lights)
        glow += power * Math.exp(-((u - a) ** 2 + (v - b) ** 2) / (radius * radius));
      rgb.push(
        ...[
          tint.r * (wash + glow),
          tint.g * (wash + 0.78 * glow),
          tint.b * (wash + 0.46 * glow),
        ].map((n) => n * ao),
      );
    }
    geo.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
    if (ceiling) geo.rotateX(Math.PI / 2);
    else geo.rotateY(yaw);
    sheets.push(geo.translate(x, y, z));
  }
  const frontLights = [
    [-1.6, 0.58, 0.75, 0.6],
    [0.97, 0.55, 0.86, 0.65],
  ];
  const door = (r.door ?? -1.9) + 0.1; // Relative to the centre of the wall.
  const front = (crop) =>
    sheet(6.32, 3.32, -0.1, 0.9, r.front, 0, "#256369", frontLights, { crop });
  // Keep matching rows of vertices along both sides of the lintel.
  for (const [left, right] of [
    [-3.16, door - 0.54],
    [door + 0.54, 3.16],
  ]) {
    front([left, right, -1.66, 0.56]);
    front([left, right, 0.56, 1.66]);
  }
  front([door - 0.54, door + 0.54, 0.56, 1.66]);
  sheet(6.32, 3.32, -0.1, 0.9, r.back, Math.PI, "#e8ddc8", [
    [0, 0.32, 1.28, 0.94],
    [-2.6, -0.3, 0.92, 0.5],
  ]);
  sheet(6.02, 3.32, r.left, 0.9, 0.45, Math.PI / 2, "#ded4bf", [[0.2, 0.42, 1.48, 0.57]]);
  sheet(6.02, 0.84, r.right, -0.33, 0.45, -Math.PI / 2, "#e3d6bf");
  sheet(6.02, 0.33, r.right, 2.39, 0.45, -Math.PI / 2, "#e3d6bf");
  sheet(
    6.34,
    6.06,
    -0.1,
    2.55,
    0.45,
    0,
    "#ede0c5",
    [
      [-1.5, 0, 1.6, 1.12],
      [1.9, 0, 1.9, 1.28],
    ],
    { ceiling: true },
  );
  const rng = seeded(43),
    data = new Uint8Array(256 * 256 * 4);
  // Fine mineral grain. A single linear texture drives both pigment and relief.
  for (let i = 0; i < data.length; i += 4) {
    const tone = 233 + 22 * rng();
    data[i] = data[i + 1] = data[i + 2] = tone;
    data[i + 3] = 255;
  }
  const grain = new T.DataTexture(data, 256, 256);
  grain.wrapS = grain.wrapT = T.RepeatWrapping;
  grain.generateMipmaps = true;
  grain.minFilter = T.LinearMipmapLinearFilter;
  grain.magFilter = T.LinearFilter;
  grain.needsUpdate = true;
  const material = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.95,
    map: grain,
    bumpMap: grain,
    bumpScale: 0.00088,
  });
  const shell = new T.Mesh(mergeGeometries(sheets), material);
  shell.receiveShadow = true;
  scene.add(shell);
}

export function architecture(scene, k, r) {
  plaster(scene, r);
  const frame = "#253739",
    brass = "#c59959",
    cream = "#dfcead";
  const structure = fittings(scene, k.std("#ffffff", 0.62, 0.08), false);
  const { box } = structure;
  const door = r.door ?? -1.9;
  for (const [a, b] of [
    [r.left, door - 0.54],
    [door + 0.54, r.right],
  ])
    box(frame, b - a, 0.089, 0.025, (a + b) / 2, -0.706, r.front + 0.012);
  box(frame, 6.3, 0.089, 0.025, -0.1, -0.706, r.back - 0.012);
  for (const x of [r.left + 0.012, r.right - 0.012]) box(frame, 0.025, 0.089, 6, x, -0.706, 0.45);
  // Slim glazing stops, a rebated sash and deep oak reveal.
  const timber = fittings(scene, k.matWood, false);
  timber.box(0xffffff, 6.02, 0.043, 0.157, r.right - 0.044, 0.081, 0.45, Math.PI / 2);
  box("#45352a", 0.127, 0.011, 6.02, r.right - 0.043, 0.054, 0.45);
  // The floor slab continues beyond the wall. Cap its outside edge with
  // the projecting rain ledge visible when looking down through the glass.
  box("#bcae93", 0.972, 0.092, 7.06, r.right + 0.49, -0.671, 0);
  box("#7b796f", 0.064, 0.029, 7.06, r.right + 0.941, -0.611, 0);
  for (let i = 0; i < 6; i++)
    box("#938875", 0.907, 0.004, 0.012, r.right + 0.458, -0.624, r.front + 1.2 * i);
  glazing(scene, r);
  for (let i = 0; i <= 5; i++) {
    const z = r.front + i * 1.2;
    box(frame, 0.086, 2.15, 0.053, r.right - 0.004, 1.17, z);
    box("#584e40", 0.012, 2.15, 0.022, r.right - 0.047, 1.17, z);
    for (const side of [-1, 1])
      box("#637470", 0.022, 2.15, 0.009, r.right - 0.009, 1.17, z + 0.031 * side);
  }
  for (const y of [0.135, 1.765, 2.21]) {
    box(frame, 0.086, 0.059, 6, r.right - 0.004, y, 0.45);
    box("#846b4b", 0.012, 0.01, 6, r.right - 0.047, y + 0.019, 0.45);
  }
  for (let i = 0; i < 5; i++) {
    const z = r.front + 0.6 + i * 1.2;
    if (i % 2) {
      const at = z - 0.6;
      box(frame, 0.022, 0.119, 0.043, 2.995, 0.72, at);
      box(brass, 0.044, 0.027, 0.026, 2.969, 0.758, at);
      box("#a88354", 0.019, 0.117, 0.026, 2.948, 0.706, at);
    }
    // Venetian blind stacks at different stops, leaving a clear sight line.
    const rows = [8, 5, 4, 6, 9][i];
    box("#634b35", 0.075, 0.058, 1.19, 2.966, 2.247, z);
    for (let j = 0; j < rows; j++)
      box("#e5bb82", 0.069, 0.009, 1.166, 2.96, 2.21 - j * 0.033, z, [0, 0, -0.35]);
    box("#987456", 0.067, 0.024, 1.17, 2.96, 2.216 - rows * 0.033, z);
    for (const side of [-1, 1])
      box("#d9b17c", 0.006, 0.033 * rows, 0.012, 2.929, 2.224 - rows * 0.0165, z + side * 0.41);
  }
  const pulls = [];
  for (const z of [-1.4, 2.24]) {
    const cord = k.group(2.94, 2.22, z);
    const string = fittings(cord, k.std("#ffffff"), false);
    for (const side of [-1, 1]) string.box(cream, 0.004, 0.95, 0.004, 0, -0.475, side * 0.008);
    string.box(brass, 0.023, 0.065, 0.027, 0, -0.959, 0);
    string.box(frame, 0.024, 0.008, 0.028, 0, -0.941, 0);
    string.finish();
    pulls.push(cord);
  }
  // Ribbed timber and the cast shadow in each reveal.
  box("#3e2e24", 0.87, 3.22, 0.012, -0.42, 0.94, -2.542);
  for (let i = 0; i < 16; i++) {
    const x = -0.827 + i * 0.054;
    const stain = ["#e1ab84", "#efbf95", "#d59678", "#f3b68b"][i % 4];
    timber.box(stain, 3.22, 0.035, 0.053, x, 0.94, -2.508, [0, 0, Math.PI / 2]);
    box("#c48653", 0.003, 3.22, 0.003, x + 0.016, 0.94, -2.48);
  }
  timber.finish();
  // Timber wainscot and wall plates by the entrance. The library fits
  // against a full-height teal acoustic panel with a narrow brass reveal.
  box("#355658", 0.018, 0.985, 6, r.left + 0.01, -0.168, 0.45);
  box("#75452c", 0.032, 0.042, 6, r.left + 0.016, 0.332, 0.45);
  box(brass, 0.008, 0.009, 6, r.left + 0.03, 0.314, 0.45);
  for (const z of [-2.52, -1.97, -1.42, 1.89, 2.4, 2.91, 3.42]) {
    box("#294746", 0.007, 0.97, 0.018, r.left + 0.019, -0.174, z);
    box("#446669", 0.009, 0.97, 0.012, r.left + 0.021, -0.174, z + 0.012);
  }
  box("#255252", 0.025, 3.196, 2.244, r.left + 0.011, 0.933, 0.24);
  for (const sign of [-1, 1]) {
    const z = 0.24 + sign * 1.126;
    box("#976343", 0.041, 3.196, 0.043, r.left + 0.021, 0.933, z);
    box(brass, 0.012, 3.196, 0.007, r.left + 0.04, 0.933, z);
  }
  box("#c4b9a2", 0.024, 0.139, 0.247, r.left + 0.013, 0.505, -1.811);
  for (const i of [-1, 0, 1]) {
    box("#9c927c", 0.019, 0.084, 0.047, r.left + 0.024, 0.505, -1.811 + 0.063 * i);
    box("#f1e7cb", 0.018, 0.076, 0.039, r.left + 0.03, 0.505, -1.811 + 0.063 * i, [0.03, 0, 0]);
  }
  // Ceiling grid, baffles, air returns and suspension tracks.
  for (const x of [-3.15, -1.64, 0.04, 1.78, 2.96]) box(cream, 0.18, 0.144, 6, x, 2.484, 0.45);
  for (const z of [-2.48, -0.62, 1.54, 3.38]) box("#d4bfa0", 6.3, 0.128, 0.145, -0.1, 2.49, z);
  for (const z of [-1.52, 2.4]) {
    box("#ccba9b", 0.81, 0.035, 0.46, -2.38, 2.528, z);
    for (let i = -6; i <= 6; i++) box("#776954", 0.714, 0.016, 0.013, -2.38, 2.506, z + i * 0.027);
  }
  for (const x of [0.25, 1.53]) {
    box(frame, 0.042, 0.036, 4.68, x, 2.395, 0.45);
    for (const z of [-1.77, -0.62, 1.54, 2.67]) box(frame, 0.044, 0.155, 0.048, x, 2.474, z);
  }
  for (let i = 0; i < 10; i++) {
    const z = -1.71 + i * 0.48;
    for (const x of [0.25, 1.53]) box(frame, 0.011, 0.125, 0.012, x, 2.32, z);
    box(i % 3 === 0 ? "#b76045" : "#a85239", 1.68, 0.216, 0.058, 0.89, 2.158, z);
    box("#cc8060", 1.68, 0.008, 0.058, 0.89, 2.051, z);
  }

  const swingLights = pendants(scene, k, r, structure);
  structure.finish();
  return (t, q) => {
    swingLights(t, q);
    pulls.forEach((cord, i) => {
      cord.rotation.x = q * 0.24 * Math.sin(3.24 * t + i);
      cord.rotation.z = -q * 0.082 * Math.abs(Math.sin(4.08 * t));
    });
  };
}

// A little reflected sky at the top and cool green near the glass edges.
// One tinted surface, with the real mullions and gaskets covering its seams.
function glazing(scene, r) {
  const geo = new T.PlaneGeometry(6, 2.08, 20, 4);
  const { position } = geo.attributes;
  const colors = [];
  for (let i = 0; i < position.count; i++) {
    const row = Math.floor(i / 21),
      column = i % 21;
    const u = column % 4;
    const left = Math.floor(column / 4) * 1.2 - 3;
    position.setX(i, left + [0, 0.062, 0.6, 1.138][u]);
    const alpha = [0.22, 0.075, 0.035, 0.044, 0.13][row] + (u === 0 ? 0.17 : 0);
    colors.push(...new T.Color(row < 2 ? "#def6ff" : "#95b6b3").toArray(), alpha);
  }
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 4));
  const panes = new T.Mesh(
    geo,
    new T.MeshBasicMaterial({
      transparent: true,
      vertexColors: true,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  panes.rotation.y = -Math.PI / 2;
  panes.position.set(r.right, 1.17, 0.45);
  scene.add(panes);
}

// Each fixture swings independently, but all four share the housing and
// diffuser draws. The two window-side lights also have a virtual image.
function pendants(scene, k, r, structure) {
  const rails = [
    [-1.25, -0.92, 2.4],
    [-1.25, 1.88, 2.36],
    [2.34, -0.92, 2.4],
    [2.34, 1.88, 2.36],
  ];
  for (const [x, z, length] of rails) {
    structure.box("#413d32", 0.074, 0.08, length, x, 2.513, z);
    for (const sign of [-1, 1])
      structure.drum("#253739", 0.026, 0.047, x, 2.458, z + sign * length * 0.4);
  }
  const housing = new T.InstancedMesh(
    mergeGeometries([
      new T.BoxGeometry(0.084, 0.068, 1).translate(0, -0.52, 0),
      new T.BoxGeometry(0.007, 0.52, 0.003).translate(0, -0.26, -0.4),
      new T.BoxGeometry(0.007, 0.52, 0.003).translate(0, -0.26, 0.4),
    ]),
    k.iron,
    rails.length,
  );
  housing.receiveShadow = true;
  const diffuser = new T.InstancedMesh(
    new T.BoxGeometry(0.073, 0.019, 1).translate(0, -0.558, 0),
    new T.MeshBasicMaterial({ color: "#fff1cd", toneMapped: false }),
    rails.length,
  );
  const reflection = new T.InstancedMesh(
    new T.BoxGeometry(0.074, 0.026, 1).translate(0, -0.558, 0),
    new T.MeshBasicMaterial({
      color: "#fff3d6",
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      toneMapped: false,
    }),
    2,
  );
  scene.add(housing, diffuser, reflection);
  const pivot = new T.Object3D();
  let atRest = false;
  function swing(t, q) {
    if (!q && atRest) return;
    atRest = !q;
    rails.forEach(([x, z, length], i) => {
      pivot.position.set(x, 2.463, z);
      pivot.rotation.z = q * (0.24 * Math.sin(4.37 * t + i * 0.67) + 0.062 * Math.sin(7.8 * t + i));
      pivot.scale.z = length;
      pivot.updateMatrix();
      housing.setMatrixAt(i, pivot.matrix);
      pivot.scale.z = length - 0.032;
      pivot.updateMatrix();
      diffuser.setMatrixAt(i, pivot.matrix);
      if (x > 0) {
        pivot.position.x = 2 * r.right - x;
        pivot.rotation.z *= -1;
        pivot.updateMatrix();
        reflection.setMatrixAt(i - 2, pivot.matrix);
      }
    });
    for (const mesh of [housing, diffuser, reflection]) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.boundingSphere = null;
    }
  }
  swing(0, 0);
  return swing;
}
