import * as T from "three";
import { createAED } from "./devices.js";
import { patient, deviceOnFloor, padsAttached } from "../game/engine.ts";
const floor = -0.75;
const vec = (...xyz) => new T.Vector3(...xyz);

export function visitorChair(scene, kit) {
  const { std, box, group, iron } = kit;
  const chair = group(patient.x, floor, patient.z, 0.1);
  const leather = std("#226368", 0.78);
  const seam = std("#a9baaa", 0.66);
  box(chair, leather, 0.5, 0.078, 0.476, 0, 0.413, 0, 0.034);
  box(chair, seam, 0.482, 0.009, 0.462, 0, 0.39, 0, 0.004);
  const back = group(0, 0.666, -0.248, 0, chair);
  back.rotation.x = -0.105;
  box(back, leather, 0.498, 0.44, 0.075, 0, 0, 0, 0.036);
  for (const x of [-0.202, 0.202]) {
    box(back, iron, 0.023, 0.54, 0.023, x, -0.084, -0.024, 0.006);
    for (const s of [-1, 1]) {
      const leg = box(chair, iron, 0.029, 0.406, 0.029, x, 0.195, 0.187 * s, 0.006);
      leg.rotation.x = -0.1 * s;
    }
  }
  return chair;
}

// The lead positions match the two connectors on the training insert.
// Route both cables around the head and shoulder to leave the sternum clear.
function leads(side) {
  const group = new T.Group();
  const first = vec(side * 0.526, 0.027, 0.13);
  const routes = [
    [
      [side * 0.395, 0.032, 0.055],
      [side * 0.38, 0.046, -0.214],
      [side * 0.217, 0.086, -0.333],
      [-0.153, 0.153, -0.192],
      [-0.104, 0.238, -0.065],
    ],
    [
      [side * 0.32, 0.047, 0.064],
      ...(side < 0
        ? [
            [-0.34, 0.042, -0.276],
            [0.004, 0.073, -0.48],
            [0.299, 0.066, -0.255],
          ]
        : []),
      [0.283, 0.112, 0.04],
      [0.17, 0.2, 0.09],
    ],
  ];
  routes.forEach((route, i) => {
    const curve = new T.CatmullRomCurve3([first, ...route.map((a) => vec(...a))]);
    const line = new T.Mesh(
      new T.TubeGeometry(curve, 46, 0.0045, 7),
      new T.MeshStandardMaterial({ color: i ? "#f3dfb3" : "#1b2831" }),
    );
    group.add(line);
  });
  group.position.set(patient.x, floor, patient.z);
  return group;
}

export function equipment(scene) {
  const defib = createAED();
  scene.add(defib);
  const leadA = leads(1),
    leadB = leads(-1);
  scene.add(leadA, leadB);
  const button = vec(0.058, 0.068, 0.023);
  const halo = new T.Mesh(
    new T.RingGeometry(0.0205, 0.025, 48),
    new T.MeshBasicMaterial({ color: 0xfff29f, transparent: true, toneMapped: false }),
  );
  halo.position.copy(button);
  halo.rotation.x = -Math.PI / 2;
  defib.add(halo);
  return {
    defib,
    button: () => defib.localToWorld(button.clone()),
    update(r, mira, still, menu) {
      const elapsed = r.elapsed - r.fetchAt;
      const carrying = !menu && r.fetchAt >= 0 && elapsed >= 4.4 && !deviceOnFloor(r);
      leadA.visible = leadB.visible = halo.visible = false;
      defib.visible = r.story === "arrest" && (menu || carrying || deviceOnFloor(r));
      if (!defib.visible) return;
      const side = -r.kneeSide;
      defib.rotation.set(0, 0, 0);
      const here = vec(patient.x + side * 0.527, floor + 0.002, patient.z + 0.205);
      if (carrying) {
        const h = 0.312;
        const { x, z, yaw } = mira;
        const k = T.MathUtils.smoothstep(elapsed, 11.74, 12.5);
        defib.position
          .set(
            x + Math.sin(yaw) * h,
            floor + 1.105 + Math.sin(mira.phase * Math.PI * 4) * 0.018,
            z + Math.cos(yaw) * h,
          )
          .lerp(here, k);
        defib.rotation.y = yaw * (1 - k);
        defib.rotation.x = 0.22 * (1 - k);
      } else {
        defib.position.copy(here);
        if (padsAttached(r)) (side > 0 ? leadA : leadB).visible = true;
        halo.visible = r.stage === "shock";
        halo.material.opacity = still ? 1 : 0.63 + 0.36 * Math.cos(7 * r.elapsed);
      }
    },
  };
}
