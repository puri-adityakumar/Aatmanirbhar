import * as T from "three";
import { castMaterial } from "./surfaces.js";

// The sculpt and its rig share millimetres. Each piece is drawn in its joint's
// own rest frame, so an identity inverse bind matrix works for every joint.
export const v = (x, y, z) => new T.Vector3(x, y, z);
const tau = Math.PI * 2;
export function sculpt() {
  const xyz = [],
    rgb = [],
    surfaces = [],
    indices = [],
    near = [],
    far = [],
    joints = [],
    weights = [];
  const bones = [];
  function joint(name, parent) {
    const bone = new T.Bone();
    bone.name = name;
    bone.slot = bones.push(bone) - 1;
    parent?.add(bone);
    return bone;
  }
  const finishes = new Map();
  // Store surface properties in four normalized bytes alongside vertex colour.
  function finishFor(col, roughness, skin = 0, detail = 0, metal = 0) {
    finishes.set(
      col,
      [roughness, skin, detail, metal].map((x) => Math.round(x * 255)),
    );
  }
  const matte = [187, 0, 0, 0];
  const tint = new T.Color(),
    dyes = new Map();
  function linear(col) {
    if (!dyes.has(col)) dyes.set(col, new T.Color(col));
    return dyes.get(col);
  }
  function vertex(b, col, x, y, z, shade = 1) {
    xyz.push(x, y, z);
    tint.copy(linear(col));
    if (Array.isArray(shade)) {
      const [ao, wash, amount] = shade;
      tint.lerp(linear(wash), amount);
      shade = ao;
    }
    rgb.push(tint.r * shade, tint.g * shade, tint.b * shade);
    surfaces.push(...(finishes.get(col) ?? matte));
    joints.push(b.slot, 0, 0, 0);
    weights.push(1, 0, 0, 0);
  }
  function same(id, x, y, z) {
    return (
      Math.abs(x - xyz[3 * id]) < 0.0001 &&
      Math.abs(y - xyz[3 * id + 1]) < 0.0001 &&
      Math.abs(z - xyz[3 * id + 2]) < 0.0001
    );
  }
  // Parametric surface, optionally closed around the horizontal axis.
  function patch(
    b,
    col,
    columns,
    rows,
    sample,
    { closed = false, reverse = false, lod = false } = {},
  ) {
    const n = closed ? columns : columns + 1;
    let previous, coarse;
    function triangle(list, i, j, k) {
      if (i === j || j === k || k === i) return;
      if (reverse) list.push(i, k, j);
      else list.push(i, j, k);
    }
    function join(list, lo, hi, step) {
      for (let i = 0; i < columns; i += step) {
        const k = Math.min(i + step, columns) % n;
        triangle(list, lo[i], lo[k], hi[i]);
        triangle(list, lo[k], hi[k], hi[i]);
      }
    }
    for (let j = 0; j <= rows; j++) {
      const ring = [];
      for (let i = 0; i < n; i++) {
        const [x, y, z, shade] = sample(i / columns, j / rows, i, j);
        // Reuse the tip of a tapered patch (eyelids, locks and embroidery).
        // Split vertices there would leave zero-area triangles and bad normals.
        if (i && same(ring[i - 1], x, y, z)) ring.push(ring[i - 1]);
        else if (j && same(previous[i], x, y, z)) ring.push(previous[i]);
        else {
          ring.push(xyz.length / 3);
          vertex(b, col, x, y, z, shade);
        }
      }
      if (j) join(lod ? near : indices, previous, ring, 1);
      if (lod && (j % 2 === 0 || j === rows)) {
        if (coarse) join(far, coarse, ring, 2);
        coarse = ring;
      }
      previous = ring;
    }
  }
  // Rows from bottom to top: altitude, half-width, half-depth, fore/aft
  // offset, lateral offset, local occlusion. Front is positive Z.
  function loft(b, col, rows, n = 16, shape, power = 1, lod = false) {
    const rounded = (t) => Math.sign(t) * Math.abs(t) ** power;
    patch(
      b,
      col,
      n,
      rows.length - 1,
      (u, _, j, i) => {
        const [y, rx, rz, z = 0, x = 0, ao = 1] = rows[i];
        const a = tau * u,
          s = rounded(Math.sin(a)),
          c = rounded(Math.cos(a));
        const p = v(x + rx * s, y, z + rz * c);
        const shade = shape?.(p, s, c, i, a) ?? 1;
        return [
          p.x,
          p.y,
          p.z,
          Array.isArray(shade) ? [ao * shade[0], shade[1], shade[2]] : ao * shade,
        ];
      },
      { closed: true, lod },
    );
  }
  function oval(b, col, x, y, z, w, h, d, tilt = 0, turn = 0, n = 10) {
    const q = new T.Quaternion().setFromEuler(new T.Euler(0, turn, tilt, "YZX"));
    const center = v(x, y, z);
    patch(
      b,
      col,
      n,
      n < 10 ? 4 : 6,
      (u, t) => {
        const lat = (t - 0.5) * Math.PI;
        const p = v(
          w * Math.cos(lat) * Math.sin(tau * u),
          h * Math.sin(lat),
          d * Math.cos(lat) * Math.cos(tau * u),
        );
        p.applyQuaternion(q).add(center);
        return [p.x, p.y, p.z];
      },
      { closed: true },
    );
  }
  function box(b, col, x, y, z, w, h, d, tilt = 0, turn = 0) {
    const q = new T.Quaternion().setFromEuler(new T.Euler(0, turn, tilt, "YZX"));
    const geom = new T.BoxGeometry(w, h, d);
    const offset = xyz.length / 3;
    const center = v(x, y, z);
    for (let i = 0; i < geom.attributes.position.count; i++) {
      const p = v().fromBufferAttribute(geom.attributes.position, i).applyQuaternion(q).add(center);
      vertex(b, col, p.x, p.y, p.z);
    }
    for (const index of geom.index.array) indices.push(index + offset);
    geom.dispose();
  }
  // Sweep tapered strands and seams along a spline. Transporting the
  // cross section along the curve avoids a twist where the tangent goes vertical.
  function strand(b, col, points, r, n = 6, steps = points.length * 2) {
    const spline = new T.CatmullRomCurve3(points.map((p) => v(...p)));
    let across, center, depth, radius;
    patch(
      b,
      col,
      n,
      steps,
      (u, t, i) => {
        if (!i) {
          center = spline.getPoint(t);
          const axis = spline.getTangent(t);
          if (!across) across = Math.abs(axis.x) < 0.85 ? v(1, 0, 0) : v(0, 1, 0);
          across.addScaledVector(axis, -axis.dot(across)).normalize();
          depth = v().crossVectors(across, axis);
          radius = typeof r === "function" ? r(t) : r;
        }
        const p = center
          .clone()
          .addScaledVector(across, radius * Math.sin(tau * u))
          .addScaledVector(depth, radius * Math.cos(tau * u));
        return [p.x, p.y, p.z];
      },
      { closed: true },
    );
  }
  function finish(head) {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
    g.setAttribute("skinWeight", new T.Float32BufferAttribute(weights, 4));
    // Keep the original position and blend weight precision. Normalized
    // shorts preserve the subtle colour gradients on the face and dark hair.
    g.setAttribute(
      "color",
      new T.Uint16BufferAttribute(
        rgb.map((value) => Math.round(Math.min(1, value) * 65535)),
        3,
        true,
      ),
    );
    g.setAttribute("skinIndex", new T.Uint8BufferAttribute(joints, 4));
    g.setAttribute("finish", new T.Uint8BufferAttribute(surfaces, 4, true));
    // Compute smooth normals from the full sculpt. Coarser triangles then
    // interpolate those same normals rather than faceting at a distance.
    g.setIndex(indices.concat(near));
    g.computeVertexNormals();
    const normals = g.attributes.normal.array;
    g.setAttribute(
      "normal",
      new T.Int16BufferAttribute(
        Int16Array.from(normals, (value) => Math.round(value * 32767)),
        3,
        true,
      ),
    );
    const mesh = new T.SkinnedMesh(g, castMaterial());
    if (far.length && head) {
      // [far detail | shared body | near detail] lets both levels use one
      // indexed draw without switching buffers, materials or skeletons.
      const shared = indices.length,
        low = far.length,
        high = near.length;
      g.setIndex(far.concat(indices, near));
      selectDetail(mesh, head, low, shared, high);
    }
    mesh.name = "Character";
    mesh.add(...bones.filter((b) => !b.parent));
    mesh.bind(
      new T.Skeleton(
        bones,
        bones.map(() => new T.Matrix4()),
      ),
      new T.Matrix4(),
    );
    mesh.scale.setScalar(0.001);
    // Cover the full pose range, including outstretched legs after a fall
    // and the reach for a desk post, without re-skinning vertices on the CPU.
    mesh.boundingSphere = new T.Sphere(v(0, 850, 0), 1700);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }
  return { joint, loft, patch, oval, box, strand, finishFor, finish };
}

// Keep these callbacks separate from the builder's temporary vertex arrays.
function selectDetail(mesh, head, low, shared, high) {
  const g = mesh.geometry;
  g.setDrawRange(low, shared + high);
  const point = v();
  mesh.onBeforeShadow = () => g.setDrawRange(0, low + shared);
  let detailed = true;
  mesh.onBeforeRender = (renderer, scene, camera) => {
    point.setFromMatrixPosition(head.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
    // Approximate the projected height of a 250 mm head.
    const pixels =
      (0.125 * renderer.domElement.height * camera.projectionMatrix.elements[5]) /
      (camera.isPerspectiveCamera ? Math.max(0.01, -point.z) : 1);
    // Hysteresis prevents detail changes on each walking bob.
    detailed = pixels > (detailed ? 66 : 78);
    if (detailed) g.setDrawRange(low, shared + high);
    else g.setDrawRange(0, low + shared);
  };
}
