import { example } from "./example.ts";
import * as T from "three";
import { createActor } from "../../cast/index.js";
import { fittings } from "../../environment/build.js";
import type { FieldDefinition } from "../../field/types.ts";
import { advance, read, start, elevation, terrace, volunteer, type Flood } from "./drill.ts";
import { copy } from "./text.ts";
import { neighbourhood } from "./neighbourhood.ts";
import { school } from "./school.ts";
import { monsoon } from "./weather.ts";

function cameraRig(camera: T.PerspectiveCamera) {
  const ray = new T.Ray();
  const hit = new T.Vector3();
  const solid = (x: number, y: number, z: number, a: number, b: number, c: number) =>
    new T.Box3(new T.Vector3(x, y, z), new T.Vector3(a, b, c)).expandByScalar(0.085);
  const obstacles = [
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
  return (s: Flood, third: boolean, menu: boolean) => {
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
      for (const box of obstacles) {
        if (box.containsPoint(ray.origin)) distance = 0;
        else if (ray.intersectBox(box, hit)) distance = Math.min(distance, hit.distanceTo(ray.origin));
      }
      blend = T.MathUtils.smoothstep(distance, 0.4, 1.1);
      ray.at(distance * blend, camera.position);
      camera.position.y = Math.max(camera.position.y, elevation(camera.position.z) + 0.25);
    }
    camera.rotation.set(pitch - 0.12 * blend, -s.yaw, 0, "YXZ");
    return blend > 0.64;
  };
}

const flood: FieldDefinition = {
  id: "flood",
  example,
  copy,
  bindings(lang) {
    return [
      { action: "use", label: copy[lang].open },
      { action: "use", label: copy[lang].tell },
    ];
  },
  create(renderer, mode, cue) {
    const state = start(mode);
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(67, 1, 0.022, 60);
    const frame = cameraRig(camera);
    scene.background = new T.Color(0x93aebd);
    scene.fog = new T.FogExp2(0x93aebd, 0.039);
    const sky = new T.HemisphereLight(0xd5e8ff, 0x9d887e, 1.48);
    const sun = new T.DirectionalLight(0xeaf2ff, 1.92);
    sun.position.set(-9, 22, 6);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, {
      left: -16,
      right: 16,
      top: 18,
      bottom: -18,
      near: 1,
      far: 48,
    });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.normalBias = 0.038;
    sun.shadow.bias = -0.00038;
    sun.shadow.radius = 3;
    sun.shadow.autoUpdate = false;
    sun.shadow.needsUpdate = true;
    const porch = new T.PointLight(0xffd493, 7.2, 6);
    porch.position.set(4.4, terrace + 2.53, -9.53);
    scene.add(sky, sun, porch);
    const storm = monsoon(scene);
    const kit = fittings(scene, storm.stone, true, true);
    neighbourhood(scene, storm.stone, kit);
    const updateSchool = school(scene, storm.stone, kit);
    kit.finish();
    const player = createActor("player"),
      guide = createActor("medic");
    // Only the static architecture is baked into the shadow map. The moving
    // actors have their own contact shadows and must not leave a silhouette.
    for (const actor of [player, guide])
      actor.root.traverse((mesh: T.Object3D) => {
        mesh.castShadow = false;
      });
    guide.root.position.set(volunteer.x, terrace, volunteer.z);
    scene.add(player.root, guide.root);

    return {
      advance(input, dt, speaking) {
        advance(state, input, dt, cue, speaking);
      },
      read(lang) {
        return read(state, lang);
      },
      draw(prefs, dt, menu, time) {
        const canvas = renderer.domElement;
        camera.aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
        camera.fov = 67 + 14 * (1 - T.MathUtils.smoothstep(camera.aspect, 0.6, 1.2));
        camera.updateProjectionMatrix();
        const opening = state.opened && state.gate < 1;
        updateSchool(prefs.language, state.gate);
        storm.update(time, state.time, prefs.reduced, prefs.quality === "low");
        player.root.visible = frame(state, prefs.view === "third", menu);
        if (player.root.visible) {
          player.root.position.set(state.x, elevation(state.z), state.z);
          player.root.rotation.y = state.facing;
          player.update({
            dt,
            time,
            phase: state.phase,
            speed: state.speed,
            pose:
              opening || state.reportAt !== undefined
                ? "point"
                : state.speed > 2.05
                  ? "run"
                  : state.speed > 0.01
                    ? "walk"
                    : "idle",
          });
        }
        guide.root.rotation.y = Math.atan2(state.x - volunteer.x, state.z - volunteer.z);
        guide.update({ dt, time, talking: state.reportAt !== undefined, concern: 0.2 });
        const dirty = renderer.shadowMap.needsUpdate;
        sun.castShadow = prefs.quality !== "low";
        try {
          if (sun.castShadow && sun.shadow.needsUpdate) renderer.shadowMap.needsUpdate = true;
          renderer.clear();
          renderer.render(scene, camera);
        } finally {
          renderer.shadowMap.needsUpdate = dirty;
        }
        if (!menu && prefs.view === "first")
          return {
            pose: opening ? "reach" : state.speed > 2.05 ? "run" : state.speed > 0.01 ? "walk" : "idle",
            phase: state.phase,
            fov: camera.fov,
          };
      },
      dispose() {
        const materials = new Set<T.Material>();
        const geometries = new Set<T.BufferGeometry>();
        scene.traverse((item) => {
          if (item instanceof T.SkinnedMesh) item.skeleton.dispose();
          if (item instanceof T.InstancedMesh) item.dispose();
          if (item instanceof T.Mesh || item instanceof T.LineSegments) {
            geometries.add(item.geometry);
            for (const m of [item.material].flat()) materials.add(m);
          }
        });
        for (const material of materials) {
          if (material instanceof T.MeshBasicMaterial) material.map?.dispose();
          material.dispose();
        }
        for (const g of geometries) g.dispose();
        sun.shadow.dispose();
        storm.dispose();
        scene.clear();
      },
    };
  },
};
export default flood;
