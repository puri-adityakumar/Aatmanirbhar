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

// Millimetres from the patient. The snap locations stay fixed while the
// sternum moves. Bring only the far lead around the crown of the head.
function leads(side) {
  const group = new T.Group();
  group.position.set(patient.x, floor, patient.z);
  group.scale.setScalar(0.001);
  const plug = vec(side * 526, 27, 130);
  const rubber = new T.MeshStandardMaterial({ color: "#203237", roughness: 0.76 });
  const boot = new T.Mesh(new T.CylinderGeometry(6, 8, 26, 16), rubber);
  boot.position.copy(plug);
  boot.position.z -= 15;
  boot.rotation.x = -Math.PI / 2;
  boot.scale.x = 1.52;
  group.add(boot);
  for (const target of [-1, 1]) {
    const across = side !== target;
    const route = [
      plug,
      vec(plug.x + (across ? 4 : -4) * side, 27, 101),
      vec(side * (across ? 504 : 495), 14, across ? 52 : 66),
      vec(side * (across ? 428 : 419), 6, across ? 18 : 42),
    ];
    if (across) {
      route.push(
        vec(side * 359, 4, -50),
        vec(side * 289, 5, -192),
        vec(side * 184, 5, -420),
        vec(0, 4, -563),
        vec(target * 207, 5, -476),
        vec(target * 282, 5, -399),
        vec(target * 319, 14, -303),
      );
    }
    if (target < 0) {
      if (!across) route.push(vec(-352, 8, -37));
      route.push(
        vec(-288, 59, across ? -247 : -174),
        vec(-209, 163, across ? -224 : -196),
        vec(-158, 212, -150),
        vec(-123, 237, -105),
        vec(-109, 248, -74),
        vec(-104, 238, -65),
      );
    } else {
      if (!across) route.push(vec(363, 51, 21));
      route.push(
        vec(337, 101, across ? -101 : 7),
        vec(294, 168, 7),
        vec(238, 181, 56),
        vec(202, 202, 79),
        vec(181, 210, 89),
        vec(170, 200, 90),
      );
    }
    const curve = new T.CatmullRomCurve3(route);
    const line = new T.Mesh(
      new T.TubeGeometry(curve, across ? 120 : 64, 3.1, 8),
      new T.MeshStandardMaterial({ color: target < 0 ? "#243439" : "#e0e9e5", roughness: 0.62 }),
    );
    line.castShadow = true;
    line.receiveShadow = true;
    // Taper the strain relief into the lead along the snap's exit angle.
    const connector = new T.Mesh(new T.CylinderGeometry(4, 7, 16, 16), rubber);
    const end = route.at(-1);
    const axis = route.at(-2).clone().sub(end).normalize();
    connector.position.copy(end).addScaledVector(axis, 7);
    connector.quaternion.setFromUnitVectors(vec(0, 1, 0), axis);
    group.add(line, connector);
  }
  return group;
}

// Contact under the base, including when dynamic shadows are turned off.
function floorShadow() {
  const geometry = new T.PlaneGeometry(0.34, 0.27, 24, 20);
  const { position } = geometry.attributes;
  const colors = [];
  for (let i = 0; i < position.count; i++) {
    const x = Math.max(0, Math.abs(position.getX(i)) - 0.095);
    const z = Math.max(0, Math.abs(position.getY(i)) - 0.06);
    const d = Math.hypot(x, z);
    colors.push(0.012, 0.017, 0.015, 0.6 * (1 - T.MathUtils.smoothstep(d, 0.005, 0.055)));
  }
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 4));
  const shadow = new T.Mesh(
    geometry,
    new T.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      vertexColors: true,
      toneMapped: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -0.001;
  return shadow;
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
  const contact = floorShadow();
  defib.add(halo, contact);
  return {
    defib,
    button: () => defib.localToWorld(button.clone()),
    update(r, mira, still, menu) {
      const elapsed = r.elapsed - r.fetchAt;
      const carrying = !menu && r.fetchAt >= 0 && elapsed >= 4.4 && !deviceOnFloor(r);
      leadA.visible = leadB.visible = halo.visible = contact.visible = false;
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
        contact.visible = true;
        if (padsAttached(r)) (side > 0 ? leadA : leadB).visible = true;
        halo.visible = r.stage === "shock";
        halo.material.opacity = still ? 1 : 0.63 + 0.36 * Math.cos(7 * r.elapsed);
      }
    },
  };
}
