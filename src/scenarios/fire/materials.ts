import * as T from "three";
import { fittings } from "../../environment/build.js";
import { paint } from "./paint.ts";

export function group(x: number, y: number, z: number, yaw: number, parent: T.Object3D) {
  const root = new T.Group();
  root.position.set(x, y, z);
  root.rotation.y = yaw;
  parent.add(root);
  return root;
}

export function layer(root: T.Object3D) {
  const plaster = fittings(root, new T.MeshStandardMaterial({ roughness: 0.81 }));
  const trim = fittings(root, new T.MeshStandardMaterial({ roughness: 0.34, metalness: 0.24 }));
  const lit = fittings(root, new T.MeshBasicMaterial({ toneMapped: false }), false, false);
  return {
    ...plaster,
    trim,
    lit,
    // The shared JS fitter also accepts Euler triples for tilted pieces.
    part: plaster.part as (
      shape: T.BufferGeometry,
      tint: string,
      w: number,
      h: number,
      d: number,
      x: number,
      y: number,
      z: number,
      rotation?: number | [number, number, number],
    ) => void,
    finish() {
      plaster.finish();
      trim.finish();
      lit.finish();
    },
  };
}

export function panel(
  parent: T.Object3D,
  material: T.Material,
  w: number,
  h: number,
  x: number,
  y: number,
  z: number,
  yaw = 0,
) {
  const sheet = new T.Mesh(new T.PlaneGeometry(w, h), material);
  sheet.position.set(x, y, z);
  sheet.rotation.y = yaw;
  sheet.receiveShadow = true;
  parent.add(sheet);
  return sheet;
}

export function enamel(map: T.Texture) {
  return new T.MeshBasicMaterial({ map, toneMapped: false });
}

export function surface(map: T.Texture, roughness = 0.79) {
  return new T.MeshStandardMaterial({ map, roughness });
}

export function floor(
  parent: T.Object3D,
  material: T.Material,
  w: number,
  d: number,
  x: number,
  y: number,
  z: number,
) {
  const slab = panel(parent, material, w, d, x, y, z);
  slab.rotation.x = -Math.PI / 2;
  return slab;
}

// Baked soft contacts stay visible even with the shadow map cached.
export function contacts() {
  const map = paint((c, w) => {
    const fade = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    fade.addColorStop(0, "#210f0bda");
    fade.addColorStop(0.54, "#210f0b77");
    fade.addColorStop(1, "#210f0b00");
    c.fillStyle = fade;
    c.fillRect(0, 0, w, w);
  }, 128);
  const shade = new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false });
  return (parent: T.Object3D, x: number, z: number, w: number, d: number, y = 0.005) =>
    floor(parent, shade, w, d, x, y, z);
}
