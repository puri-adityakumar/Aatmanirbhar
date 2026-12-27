import * as T from "three";

// Keep hardware, cabinetry and architectural details in a handful of draws.
// Dimensions are in metres. Each set uses the local frame of its parent.
const cube = new T.BoxGeometry();
const cylinder = new T.CylinderGeometry(1, 1, 1, 16);
const up = new T.Vector3(0, 1, 0);
export function fittings(parent, material, cast = true, receive = true, tube = cylinder) {
  const batches = new Map();
  const piece = new T.Object3D();
  function part(shape, tint, w, h, d, x, y, z, angle = 0) {
    piece.position.set(x, y, z);
    piece.scale.set(w, h, d);
    if (angle.isQuaternion) piece.quaternion.copy(angle);
    else if (Array.isArray(angle)) piece.rotation.set(...angle);
    else piece.rotation.set(0, angle, 0);
    piece.updateMatrix();
    if (!batches.has(shape)) batches.set(shape, []);
    batches.get(shape).push([piece.matrix.clone(), new T.Color(tint)]);
  }
  return {
    part,
    box: (...args) => part(cube, ...args),
    drum: (color, radius, height, x, y, z, rotation) =>
      part(tube, color, radius, height, radius, x, y, z, rotation),
    rod(color, r, start, end) {
      const a = new T.Vector3(...start);
      const delta = new T.Vector3(...end).sub(a);
      a.addScaledVector(delta, 0.5);
      const length = delta.length();
      const turn = new T.Quaternion().setFromUnitVectors(up, delta.normalize());
      part(tube, color, r, length, r, a.x, a.y, a.z, turn);
    },
    finish() {
      for (const [shape, pieces] of batches) {
        const mesh = new T.InstancedMesh(shape, material, pieces.length);
        pieces.forEach(([matrix, color], i) => {
          mesh.setMatrixAt(i, matrix);
          mesh.setColorAt(i, color);
        });
        mesh.castShadow = cast;
        mesh.receiveShadow = receive;
        parent.add(mesh);
      }
      batches.clear();
    },
  };
}

export function seeded(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

export function print(
  parent,
  paint,
  w,
  h,
  x,
  y,
  z,
  lit = false,
  width = 768,
  shape = new T.PlaneGeometry(w, h),
) {
  const page = document.createElement("canvas");
  page.width = width;
  page.height = Math.round((width * h) / w);
  paint(page.getContext("2d"), width, page.height);
  const map = new T.CanvasTexture(page);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const material = lit
    ? new T.MeshBasicMaterial({ map, toneMapped: false })
    : new T.MeshStandardMaterial({ map, roughness: 0.88 });
  const mesh = new T.Mesh(shape, material);
  mesh.receiveShadow = !lit;
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}
