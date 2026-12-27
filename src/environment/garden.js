import * as T from "three";
import { seeded } from "./build.js";
import { streetscape } from "./skyline.js";

// Two crowns (rain tree and flowering gulmohar) and a coconut frond. Paint
// the individual leaflets once, then mipmap them like the building facades.
function foliage() {
  const page = document.createElement("canvas");
  page.width = 512;
  page.height = 384;
  const c = page.getContext("2d");
  const rng = seeded(719);
  for (let tree = 0; tree < 2; tree++) {
    for (let i = 0; i < 425; i++) {
      const a = rng() * Math.PI * 2;
      const r = Math.sqrt(rng());
      const x = 128 + tree * 256 + Math.cos(a) * 98 * r;
      const y = 136 + Math.sin(a) * 78 * r + Math.sin(x * 0.09) * 8;
      const flowers = tree && y < 118 && rng() > 0.57;
      const lit = rng() * 0.34 + (1 - y / 228) * 0.66;
      for (let j = 0; j < 17; j++) {
        const light = lit + rng() * 0.16;
        c.fillStyle = flowers
          ? `hsl(${7 + rng() * 16}, 72%, ${34 + light * 37}%)`
          : `hsl(${164 - light * 95}, ${20 + light * 12}%, ${22 + light * 47}%)`;
        c.beginPath();
        c.ellipse(
          x + rng() * 32 - 16,
          y + rng() * 29 - 14,
          1.7 + rng() * 4.2,
          0.71 + rng() * 1.58,
          a + rng(),
          0,
          Math.PI * 2,
        );
        c.fill();
      }
    }
  }
  c.fillStyle = "#fce59f";
  c.fillRect(3, 318, 494, 4);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 56; i++) {
      const t = i / 56;
      const x = 9 + 478 * t;
      const reach = Math.sin(t * Math.PI) ** 0.66;
      const y = 320 + side * (9 + reach * (33 + rng() * 18));
      const drift = 15 + reach * (38 + rng() * 29);
      const light = (side === 1 ? 36 : 49) + rng() * 19;
      c.fillStyle = `hsl(${79 + rng() * 19}, 31%, ${light}%)`;
      c.beginPath();
      c.moveTo(x - 4, 320);
      c.quadraticCurveTo(x + drift * 0.31, y, x + drift, y);
      c.quadraticCurveTo(x + drift * 0.34, y - side * 6, x + 4, 320);
      c.fill();
    }
  }
  const texture = new T.CanvasTexture(page);
  texture.colorSpace = T.SRGBColorSpace;
  return new T.MeshBasicMaterial({
    map: texture,
    vertexColors: true,
    alphaTest: 0.36,
    side: T.DoubleSide,
    toneMapped: false,
  });
}

// A single depth-tested mesh for both the folded palm fronds and the
// bowed clusters of leaves. Fixed in world space, even at the window.
function canopy(outside, trunks) {
  const positions = [],
    colors = [],
    uvs = [],
    indices = [];
  function join(n) {
    for (const k of [n, n + 1]) indices.push(k - 3, k, k + 1, k - 3, k + 1, k - 2);
  }
  const rotation = new T.Euler();
  const p = new T.Vector3();
  function cluster(x, y, z, width, height, yaw, tilt, tint, blossom = false) {
    rotation.set(-0.28, yaw, tilt, "YXZ");
    // Keep even the widest clusters outside the projecting rain ledge.
    for (const v of [-0.5, 0, 0.5]) {
      const n = positions.length / 3;
      for (const u of [-0.5, 0, 0.5]) {
        p.set(u * width, v * height, -0.4 * width * (u * u + v * v)).applyEuler(rotation);
        positions.push(Math.max(1.04, x + p.x), y + p.y, z + p.z);
        uvs.push((u + (blossom ? 1.5 : 0.5)) / 2, (2 + 2 * v) / 3);
        colors.push(tint.r, tint.g, tint.b);
      }
      if (v > -0.5) join(n);
    }
  }
  const rng = seeded(771);
  for (let i = -10; i <= 10; i++) {
    const a = i * 0.185,
      d = 2.3 + rng() * 1.8;
    const x = 1.4 + Math.abs(Math.cos(a)) * (d - 1.4),
      z = d * Math.sin(a);
    const y = -0.28 + rng() * 0.79;
    const blossom = [-8, -3, 2, 7].includes(i);
    const tint = new T.Color("#c0d2cc").lerp(new T.Color("#ffeda5"), rng());
    // Overlapping lower branches close the gaps beneath the canopy.
    cluster(x, y - 1.47, z, 2.6, 3.62, -Math.PI / 2 - a, 0, new T.Color("#91b4af"));
    for (let j = 0; j < 10; j++) {
      const dx = (rng() - 0.5) * 1.86,
        dz = (rng() - 0.5) * 1.82;
      const h = y - 0.49 * (dx * dx + dz * dz) + rng() * 0.35;
      const w = 0.85 + rng() * 0.93;
      const lit = tint.clone().multiplyScalar(0.8 + rng() * 0.53);
      cluster(
        x + dx,
        h,
        z + dz,
        w,
        0.82 * w,
        -Math.PI / 2 - a + rng() * 1.6 - 0.8,
        rng() * 0.53 - 0.26,
        lit,
        blossom && j % 3,
      );
    }
  }
  for (const [x, y, z, size] of [
    [1.98, 1.26, -3.6, 0.81],
    [2.52, 1.01, -2.24, 0.73],
    [2.12, 1.49, 1.12, 0.89],
    [3.06, 0.94, 1.69, 0.77],
    [1.84, 1.4, 4.2, 1.06],
  ]) {
    trunks.rod("#806c4d", 0.036 * size, [x + 0.18, -2, z - 0.32], [x, y, z]);
    for (let i = 0; i < 14; i++) {
      const angle = 2.4 * i + rng() * 0.32;
      const rise = 0.29 + 0.92 * rng();
      const tint = new T.Color("#7b9482").lerp(new T.Color("#ffedbc"), rise * 0.79);
      const span = size * (1.48 - rise * 0.72) * (0.85 + 0.3 * rng());
      for (let j = 0; j <= 6; j++) {
        const v = j / 6;
        const dx = v * span,
          dy = size * (v * rise * 2 - v * v * 1.57);
        const width = size * 0.155;
        const n = positions.length / 3;
        for (const side of [-1, 0, 1]) {
          positions.push(
            x + dx * Math.cos(angle) + side * width * Math.sin(angle),
            y + dy - Math.abs(side) * width * 0.93,
            z + dx * Math.sin(angle) - side * width * Math.cos(angle),
          );
          uvs.push(v, (side + 1) / 6);
          const light = side ? 0.68 : 1.21;
          colors.push(tint.r * light, tint.g * light, tint.b * light);
        }
        if (j) join(n);
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  outside.add(new T.Mesh(geo, foliage()));
}

export function skyline(scene) {
  const outside = new T.Group();
  outside.position.set(3.05, 0, 0.45);
  // Draw after opaque indoor meshes so walls occlude the foliage samples.
  outside.renderOrder = 1;
  scene.add(outside);
  const roofs = streetscape(outside);
  canopy(outside, roofs);
  roofs.finish();
}

// Wheel-thrown stoneware with a dipped glaze, bare foot, dark slip band
// and soil in one rotational profile. Keep the original lip and base radii.
function vessel(color, segments) {
  const bisque = "#aa6442",
    slip = "#385356",
    soil = "#392c21";
  const profile = [
    [0, 0, bisque],
    [0.155, 0, bisque],
    [0.164, 0.018, bisque],
    [0.167, 0.059, bisque],
    [0.167, 0.061, color],
    [0.184, 0.251, color],
    [0.184, 0.253, slip],
    [0.185, 0.263, slip],
    [0.185, 0.265, color],
    [0.19, 0.295, color],
    [0.193, 0.324, color],
    [0.19, 0.334, color],
    [0.173, 0.334, color],
    [0.168, 0.311, soil],
    [0, 0.311, soil],
  ];
  const geo = new T.LatheGeometry(
    profile.map(([r, y]) => new T.Vector2(r, y)),
    segments,
  );
  const colors = profile.flatMap(([, , tint]) => new T.Color(tint).toArray());
  geo.setAttribute(
    "color",
    new T.Float32BufferAttribute(
      Array(segments + 1)
        .fill(colors)
        .flat(),
      3,
    ),
  );
  const pot = new T.Mesh(geo, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.54 }));
  pot.castShadow = pot.receiveShadow = true;
  return pot;
}

// Each stalk and its curled blade share a mesh and the same soil-level pivot.
// Small plants keep the folded midrib but need fewer sections along the blade.
export function planter(parent, k, x, y, z, scale, color) {
  const pot = k.group(x, y, z, 0.3, parent);
  pot.scale.setScalar(scale);
  const large = scale > 1;
  pot.add(vessel(color, large ? 32 : 16));
  const crown = k.group(0, 0.304, 0, 0, pot);
  const positions = [],
    colors = [],
    indices = [];
  const rng = seeded(scale < 0.3 ? 15 : large ? 31 : 528);
  const count = large ? 20 : 13;
  const rows = large ? 9 : 6;
  for (let i = 0; i < count; i++) {
    const t = i / count;
    const angle = 2.4 * i;
    const co = Math.cos(angle),
      si = Math.sin(angle);
    const reach = 0.14 + rng() * 0.09 - 0.097 * t;
    const h = 0.2 + t * 0.83 + 0.21 * rng();
    const tint = new T.Color("#245339").lerp(new T.Color("#9fbf42"), rng() * 0.78);
    const slope = 0.73 + t * 0.38;
    const breadth = 0.086 + rng() * 0.044;
    const base = positions.length / 3;
    for (let j = 0; j <= 4; j++) {
      const dx = 0.006 * Math.cos((j * Math.PI) / 2),
        dz = 0.006 * Math.sin((j * Math.PI) / 2);
      positions.push(co * 0.078 + dx, 0, si * 0.078 + dz, co * reach + dx, h, si * reach + dz);
      colors.push(0.04, 0.075, 0.024, 0.19, 0.31, 0.065);
      const a = base + j * 2;
      if (j) indices.push(a - 2, a - 1, a, a - 1, a + 1, a);
    }
    for (let j = 0; j <= rows; j++) {
      const v = j / rows,
        bend = Math.sin(v * Math.PI);
      const run = reach + (0.315 - 0.17 * t) * v;
      const height = h + slope * v - 0.663 * v * v + 0.049 * bend;
      const n = positions.length / 3;
      for (const u of [-1, -0.055, 0, 0.055, 1]) {
        const width = bend ** 0.64 * breadth * u;
        const fold = Math.abs(width) * 0.34 + (0.28 - v * 0.54) * width;
        positions.push(run * co + width * si, height + fold, run * si - width * co);
        const light = u === 0 ? 1.68 : (Math.abs(u) === 1 ? 0.95 : 0.51) + v * 0.4;
        colors.push(tint.r * light, tint.g * light, tint.b * light);
      }
      if (j) for (let a = n; a < n + 4; a++) indices.push(a - 5, a, a + 1, a - 5, a + 1, a - 4);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const leaves = new T.Mesh(
    geo,
    new T.MeshStandardMaterial({
      side: T.DoubleSide,
      vertexColors: true,
      roughness: 0.56,
    }),
  );
  leaves.receiveShadow = leaves.castShadow = true;
  crown.add(leaves);
  k.contact(pot, 0, 0, 0.73, 0.73, 0.67, 2, 0.001);
  return crown;
}
