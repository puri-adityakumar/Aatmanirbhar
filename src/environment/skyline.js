import * as T from "three";
import { fittings, seeded } from "./build.js";

// The rooflines have real depth. Window recesses, balcony rails and smaller
// shadows live in four strips of one atlas, so they filter out at a distance.
function elevations() {
  const page = document.createElement("canvas");
  page.width = 768;
  page.height = 576;
  const c = page.getContext("2d");
  const rng = seeded(381);
  function rect(color, ...p) {
    c.fillStyle = color;
    c.fillRect(...p);
  }
  for (const [type, wall] of ["#ffeac8", "#dae3e1", "#f4d6b9", "#fff5e1"].entries()) {
    rect(wall, 0, 0, 192, 576);
    for (let i = 0; i < 12; i++) {
      const y = 48 * i;
      const glazed = type === 1;
      if (type === 2) rect("#d59d7e", 6, y, 56, 48);
      if (type === 3) rect("#dfc1aa", 135, y, 51, 48);
      for (let j = 0; j < 4; j++) {
        const x = 9 + j * 44;
        const width = glazed ? 41 : 30;
        rect(glazed ? "#869faa" : "#a69e98", x, y + 8, width, 29);
        rect(
          ["#a7bac1", "#90a6b1", "#859ca7", "#b2bec1"][Math.floor(rng() * 4)],
          x + 2,
          y + 11,
          width - 2,
          26,
        );
        rect("#ffffff91", x + width * 0.55, y + 10, 2, 27);
        if (rng() < 0.28) rect("#fbecce9e", x + 2, y + 9, width - 2, 7 + rng() * 18);
        if (!glazed) rect("#fff6e1", x - 1, y + 37, width + 3, 2);
      }
      if (glazed) {
        rect("#8097a5", 0, y, 192, 8);
        rect("#eef6f6", 0, y + 1, 192, 2);
      } else if (type !== 3) {
        const x = type === 2 ? 94 : 4;
        rect("#3b425434", x, y, 88, 18);
        rect("#49566480", x, y + 29, 88, 15);
        rect("#ffefcb", x - 1, y + 28, 90, 2);
        for (let k = 0; k < 5; k++) rect("#ffefcb", x + 21 * k, y + 30, 2, 13);
        rect("#fff4e3", x - 2, y + 42, 92, 5);
        rect("#b49e8d", x - 2, y + 47, 92, 1);
        if (rng() < 0.56) {
          rect("#ac7760", x + 6, y + 34, 12, 8);
          rect("#77886c", x + 4, y + 26, 16, 9);
        }
      }
    }
    c.translate(192, 0);
  }
  const map = new T.CanvasTexture(page);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

function city(outside) {
  const rng = seeded(7601);
  const roofs = fittings(
    outside,
    new T.MeshBasicMaterial({ toneMapped: false }),
    false,
    false,
    new T.CylinderGeometry(1, 1, 1, 8),
  );
  const positions = [],
    colors = [],
    uvs = [],
    indices = [];
  // Shade under the trees, below the road-facing side of the windows.
  roofs.box("#426559", 7, 0.05, 14, 3.5, -1.996, 0);
  // Two setback street fronts, with a gap between the towers and the nearer
  // walk-ups. Keep everything inside the camera's 20 m far clipping plane.
  for (let i = -8; i <= 8; i++) {
    const a = i * 0.216;
    const d = 6.7 + rng() * 1.15;
    const h = 1.15 + rng() * 1.42;
    const w = 1.09 + rng() * 0.64;
    const type = (i + 8) % 4;
    block(Math.cos(a) * d, Math.sin(a) * d, a + 0.42, w, h, type);
  }
  for (const [x, z, a, width, y, type] of [
    [1.2, -5.3, -1.06, 1.9, 1.24, 0],
    [4.0, -3.7, -0.45, 2.0, 1.6, 2],
    [4.7, -1.8, -0.45, 1.55, 1.24, 3],
    [4.9, 1.1, 0.41, 2.1, 1.09, 0],
    [3.95, 3.48, 0.41, 1.53, 1.58, 2],
    [1.3, 5.15, 1.08, 1.94, 1.25, 3],
  ])
    block(x, z, a, width, y, type);

  function block(x, z, angle, width, top, type) {
    const co = Math.cos(angle),
      si = Math.sin(angle);
    const depth = width * 0.69;
    const rear = Math.hypot(x, z) > 6;
    const base = top - width * (rear ? 2.3 : 2.6);
    function point(u, y, v) {
      return [x + co * v - si * u, y, z + si * v + co * u];
    }
    function face(a, b, c, d, tint) {
      const start = positions.length / 3;
      positions.push(...a, ...b, ...c, ...d);
      const color = new T.Color(tint);
      const u = type / 4;
      uvs.push(u + 0.005, 0, u + 0.245, 0, u + 0.245, 1, u + 0.005, 1);
      for (const light of [0.63, 0.63, 1, 1])
        colors.push(color.r * light, color.g * light, color.b * light);
      indices.push(start, start + 1, start + 2, start, start + 2, start + 3);
    }
    const w = width / 2,
      d = depth / 2;
    const corners = [
      [-w, -d],
      [w, -d],
      [w, d],
      [-w, d],
    ];
    for (let j = 0; j < 4; j++) {
      const [u, v] = corners[j],
        [s, t] = corners[(j + 1) % 4];
      const warm = j === 0 || j === 2;
      face(
        point(u, base, v),
        point(s, base, t),
        point(s, top, t),
        point(u, top, v),
        warm ? (rear ? "#fff9ef" : "#fff4e1") : rear ? "#cedae5" : "#b8c4d3",
      );
    }
    const yaw = -angle - Math.PI / 2;
    roofs.box("#fff3d9", width + 0.04, 0.048, depth + 0.04, x, top, z, yaw);
    roofs.box("#d3bda9", width * 0.35, 0.14, 0.3, ...point(0.13, top + 0.09, 0), yaw);
    roofs.box("#f9e7ca", width * 0.38, 0.022, 0.33, ...point(0.13, top + 0.17, 0), yaw);
    if (type !== 1) {
      // Ribbed rooftop water tank and vent.
      const u = -width * 0.31;
      roofs.drum("#788485", 0.094, 0.17, ...point(u, top + 0.109, 0));
      roofs.drum("#a3aca8", 0.098, 0.012, ...point(u, top + 0.162, 0));
      roofs.drum("#6d7c81", 0.057, 0.021, ...point(u, top + 0.201, 0));
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  outside.add(
    new T.Mesh(
      geo,
      new T.MeshBasicMaterial({
        map: elevations(),
        vertexColors: true,
        toneMapped: false,
      }),
    ),
  );
  return roofs;
}

// The sky is only visible through the windows on the positive X side.
export function streetscape(outside) {
  const sky = new T.SphereGeometry(9.7, 16, 16, Math.PI / 2, Math.PI);
  const pos = sky.attributes.position;
  const tints = [];
  for (let i = 0; i < pos.count; i++) {
    const h = pos.getY(i);
    const color = new T.Color("#fff3d9").lerp(
      new T.Color("#75b7de"),
      T.MathUtils.smoothstep(h, 0, 5.7),
    );
    if (h < 0) color.lerp(new T.Color("#486d61"), T.MathUtils.smoothstep(-h, 0, 2.5));
    const sun = Math.max(0, (0.74 * pos.getX(i) + 0.64 * h + 0.21 * pos.getZ(i)) / 9.7);
    color.lerp(new T.Color("#fff9da"), Math.pow(sun, 12) * 0.65);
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
  dome.position.set(-3.05, 0.58, 0);
  dome.renderOrder = -1;
  outside.add(dome);
  return city(outside);
}
