import * as T from "three";
import { elevation, gateScale, stairs, terrace, type Flood } from "./drill.ts";

export function cameraRig(camera: T.PerspectiveCamera) {
  const ray = new T.Ray();
  const hit = new T.Vector3();
  const solid = (x: number, y: number, z: number, a: number, b: number, c: number) =>
    new T.Box3(new T.Vector3(x, y, z), new T.Vector3(a, b, c)).expandByScalar(0.085);
  const grille = solid(1.85, 0, stairs.gate - 0.055, 5.59, 1.38, stairs.gate + 0.055);
  const obstacles = [
    grille,
    solid(-6, 0, 10.43, 7, 10, 12),
    solid(-6, 2.17, 9.43, 7, 2.75, 11),
    solid(6.51, 0, 2, 9, 10, 9),
    solid(5.5, 2.17, 2.1, 7, 2.75, 8.03),
    solid(5.7, 0, 3.55, 6.5, 1.29, 7),
    solid(-5, 0, 3.67, -4.76, 1.82, 4.38),
    solid(1.55, 0, 1.84, 1.85, 3.55, 2.16),
    solid(5.55, 0, 1.84, 5.85, 3.55, 2.16),
    solid(1.52, 2.76, 1.84, 5.88, 3.56, 2.16),
    solid(1.7, 0, -14, 9.8, 9, -12.6),
    solid(1.52, 5.75, -13, 9.88, 6.67, -8.8),
    solid(1.7, terrace, -9.25, 1.96, 6, -8.99),
    solid(9.44, terrace, -9.25, 9.7, 6, -8.99),
    solid(3.86, terrace, -10.65, 4.34, terrace + 1.8, -10.15),
  ];
  let extension: number | undefined;
  return (s: Flood, third: boolean, menu: boolean, dt: number) => {
    if (menu || !third) extension = undefined;
    const y = elevation(s.z);
    const tilt = T.MathUtils.smoothstep(Math.min(1.8 - s.z, s.z + 7.4), 0, 1.45);
    const pitch = s.pitch + 0.24 * tilt * Math.cos(s.yaw);
    ray.origin.set(s.x, y + 1.56, s.z);
    if (menu) {
      camera.position.set(-1.4, 1.79, 6.92);
      camera.lookAt(1.16, 1.29, -1.82);
      return false;
    }
    camera.position.copy(ray.origin);
    let blend = 0;
    if (third) {
      const sin = Math.sin(s.yaw),
        cos = Math.cos(s.yaw);
      const back = 2.25 * Math.cos(pitch);
      ray.direction.set(0.48 * cos - back * sin, 0.44 - 1.7 * Math.sin(pitch), 0.48 * sin + back * cos);
      let distance = ray.direction.length();
      ray.direction.normalize();
      grille.min.x = 5.55 - 3.72 * gateScale(s.gate) - 0.085;
      for (const box of obstacles) {
        if (box.distanceToPoint(ray.origin) > distance) continue;
        // A single ray can miss a post by a millimetre and then lose the
        // whole camera arm in one frame. Ease inward as the sight line nears
        // an edge. Gap divided by range estimates the angular clearance.
        for (let at = 0.05; at < distance; at += 0.05) {
          const gap = box.distanceToPoint(ray.at(at, hit));
          distance = Math.min(distance, at + (3.2 * gap) / at);
        }
        // Keep the exact intersection as a hard stop, even on a fast turn.
        if (box.containsPoint(ray.origin)) distance = 0;
        else if (ray.intersectBox(box, hit)) distance = Math.min(distance, hit.distanceTo(ray.origin));
      }
      const clear = distance * T.MathUtils.smoothstep(distance, 0, 0.49);
      extension = extension === undefined ? clear : Math.min(clear, extension + 3.8 * dt);
      blend = T.MathUtils.smoothstep(extension, 0.12, 1.14);
      ray.at(extension, camera.position);
      camera.position.y = Math.max(camera.position.y, elevation(camera.position.z) + 0.25);
    }
    camera.rotation.set(pitch - 0.12 * blend, -s.yaw, 0, "YXZ");
    return third && (extension ?? 0) > 0.52;
  };
}
