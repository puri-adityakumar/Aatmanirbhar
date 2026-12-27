import * as T from "three";

// The sculpt and its rig share millimetres. Each piece is drawn in its joint's
// own rest frame, so an identity inverse bind matrix works for every joint.
export const v = (x, y, z) => new T.Vector3(x, y, z);
const tau = Math.PI * 2;
export function sculpt() {
  const xyz = [],
    rgb = [],
    indices = [],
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
  const tint = new T.Color();
  function vertex(b, col, p, shade = 1) {
    xyz.push(p.x, p.y, p.z);
    tint.set(col);
    rgb.push(tint.r * shade, tint.g * shade, tint.b * shade);
    joints.push(b.slot, 0, 0, 0);
    weights.push(1, 0, 0, 0);
  }
  function strip(n) {
    const start = xyz.length / 3 - 2 * n;
    for (let j = 0; j < n; j++) {
      const i = start + j,
        next = start + ((j + 1) % n);
      indices.push(i, next, i + n, next, next + n, i + n);
    }
  }
  // Rows from bottom to top: altitude, half-width, half-depth, fore/aft
  // offset, lateral offset, local occlusion. Front is positive Z.
  function loft(b, col, rows, n = 16, shape, power = 1) {
    const rounded = (t) => Math.sign(t) * Math.abs(t) ** power;
    for (const [i, [y, rx, rz, z = 0, x = 0, ao = 1]] of rows.entries()) {
      for (let j = 0; j < n; j++) {
        const a = (tau * j) / n,
          s = rounded(Math.sin(a)),
          c = rounded(Math.cos(a));
        const p = v(x + rx * s, y, z + rz * c);
        const shade = shape?.(p, s, c, i, a) ?? 1;
        vertex(b, col, p, ao * shade);
      }
      if (i) strip(n);
    }
  }
  function oval(b, col, x, y, z, w, h, d, tilt = 0, turn = 0, n = 10) {
    const q = new T.Quaternion().setFromEuler(new T.Euler(0, turn, tilt, "YZX"));
    const rows = [];
    for (let i = 0; i <= 6; i++) {
      const t = (i / 6 - 0.5) * Math.PI;
      rows.push([h * Math.sin(t), w * Math.cos(t), d * Math.cos(t)]);
    }
    loft(b, col, rows, n, (p) => {
      p.applyQuaternion(q).add(v(x, y, z));
    });
  }
  function box(b, col, x, y, z, w, h, d, tilt = 0, turn = 0) {
    const q = new T.Quaternion().setFromEuler(new T.Euler(0, turn, tilt, "YZX"));
    const geom = new T.BoxGeometry(w, h, d);
    const offset = xyz.length / 3;
    for (let i = 0; i < geom.attributes.position.count; i++)
      vertex(
        b,
        col,
        v()
          .fromBufferAttribute(geom.attributes.position, i)
          .applyQuaternion(q)
          .add(v(x, y, z)),
      );
    for (const index of geom.index.array) indices.push(index + offset);
    geom.dispose();
  }
  // Sweep tapered strands, seams and fingers along a spline. Transporting the
  // cross section along the curve avoids a twist where the tangent goes vertical.
  function strand(b, col, points, r, n = 6, steps = points.length * 2) {
    const spline = new T.CatmullRomCurve3(points.map((p) => v(...p)));
    let across;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps,
        p = spline.getPoint(t),
        axis = spline.getTangent(t);
      if (!across) across = Math.abs(axis.x) < 0.85 ? v(1, 0, 0) : v(0, 1, 0);
      across.addScaledVector(axis, -axis.dot(across)).normalize();
      const depth = v().crossVectors(across, axis);
      const radius = typeof r === "function" ? r(t) : r;
      for (let j = 0; j < n; j++) {
        const a = (tau * j) / n;
        vertex(
          b,
          col,
          p
            .clone()
            .addScaledVector(across, radius * Math.sin(a))
            .addScaledVector(depth, radius * Math.cos(a)),
        );
      }
      if (i) strip(n);
    }
  }
  function finish() {
    const g = new T.BufferGeometry();
    for (const [name, data] of [
      ["position", xyz],
      ["color", rgb],
      ["skinWeight", weights],
    ])
      g.setAttribute(name, new T.Float32BufferAttribute(data, name === "skinWeight" ? 4 : 3));
    g.setAttribute("skinIndex", new T.Uint16BufferAttribute(joints, 4));
    g.setIndex(indices);
    g.computeVertexNormals();
    const mesh = new T.SkinnedMesh(
      g,
      new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 }),
    );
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
    mesh.frustumCulled = false;
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }
  return { joint, loft, oval, box, strand, finish };
}
