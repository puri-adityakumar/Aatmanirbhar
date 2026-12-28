import { room, legs as deskLegs } from "./motion/room.ts";
import { framing } from "./motion/shot.js";
import { createActor } from "./cast/index.js";
import { createBrace } from "./props/brace.js";
import { createHands } from "./props/index.js";
import { equipment, visitorChair } from "./props/staging.js";
import { arunAt, miraAt, playerAt, medicAt } from "./game/direction.ts";
import {
  beat,
  patient,
  focus,
  quakeAmount,
  compressionDepth,
  compressing,
  nearPatient,
} from "./game/engine.ts";
import { furnish } from "./room.js";
import * as T from "three";
import { buildDesk } from "./desk.js";

import color from "./office/oak_veneer_01-Diffuse.jpg";
import normal from "./office/oak_veneer_01-nor_gl.jpg";
import arm from "./office/oak_veneer_01-arm.jpg";
import env from "./office/poly_haven_studio-hdri.hdr?url";
const maps = { color, normal, arm, env };
const shadowOnlyLayer = 1;

// Continue the desk study down to the floor for the two shelter views.
function buildRoom(scene, kit) {
  const { box, group, std, matWood, iron, contact, flatMerge } = kit;

  const floor = std("#85918f", 0.95);
  floor.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      "#include <color_fragment>",
      `
    #include <color_fragment>
    vec3 pt=(vec4(-vViewPosition,1.)*viewMatrix).xyz + cameraPosition;
    vec2 carpet=pt.xz;
    float fiber=fract(sin(dot(floor(carpet*620.),vec2(93.91,12.73)))*1256.);
    vec2 tile=abs(fract(carpet*2.)-.5);
    diffuseColor.rgb *= (.8+.28*fiber)*(1.-.16*smoothstep(.489,.5,max(tile.x,tile.y)));
    `,
    );
  };
  box(scene, floor, 8, 0.04, 7, 0, -0.77, 0);
  const legs = [];
  for (const { left, right, front, back } of deskLegs) {
    const x = (left + right) / 2,
      z = (front + back) / 2;
    legs.push(box(scene, matWood, 0.079, 0.708, 0.079, x, -0.395, z, 0.003));
    contact(scene, x, z, 0.24, 0.24, 0.59, 6, -0.749);
  }
  flatMerge(legs, scene, matWood);
  for (const x of [-0.608, 0.686]) box(scene, matWood, 0.049, 0.09, 0.72, x, -0.082, 0.07, 0.002);
  box(scene, matWood, 1.3, 0.105, 0.04, 0.04, -0.091, -0.293, 0.002);
  box(scene, matWood, 1.3, 0.064, 0.04, 0.04, -0.07, 0.427, 0.002);
  // Low storage cabinet and binders beyond the desk.
  const cabinet = std("#cfd2bd", 0.63);
  const storage = group(0.79, -0.75, -2.29, -0.02);
  for (const y of [0.065, 0.45, 0.82]) box(storage, matWood, 1.53, 0.032, 0.401, 0, y, 0, 0.003);
  for (const x of [-0.74, 0, 0.74]) box(storage, cabinet, 0.032, 0.715, 0.38, x, 0.431, 0);
  box(storage, iron, 1.49, 0.78, 0.035, 0, 0.43, -0.18);
  const books = ["#255660", "#bd512e", "#deab5f", "#ddd0ae", "#2e4048"].map((c) => std(c));
  for (let i = 0; i < 10; i++) {
    const x = i < 5 ? -0.63 + i * 0.095 : 0.085 + (i - 5) * 0.092;
    const h = 0.28 + 0.018 * Math.sin(i * 7);
    box(storage, books[(i * 3) % 5], 0.084, h, 0.285, x, 0.467 + h / 2, 0.032, 0.003);
    box(storage, cabinet, 0.046, 0.073, 0.004, x, 0.64, 0.175);
  }
  for (const x of [-0.37, 0.37]) {
    box(storage, cabinet, 0.68, 0.33, 0.372, x, 0.267, 0, 0.004);
    box(storage, iron, 0.138, 0.017, 0.032, x, 0.356, 0.19, 0.003);
  }
  const parts = new Map();
  for (const mesh of storage.children) {
    if (!parts.has(mesh.material)) parts.set(mesh.material, []);
    parts.get(mesh.material).push(mesh);
  }
  for (const [material, meshes] of parts) flatMerge(meshes, storage, material);
  contact(scene, 0.79, -2.29, 2, 0.88, 0.69, 6, -0.748);
  const animate = furnish(scene, kit, room);
  // The window frame is outside the playable volume and casts the bands of light.
  const blinds = group((0.98 * 0.62) / 0.85, 0.62, (0.28 * 0.62) / 0.85, -0.42);
  for (const x of [-1.1, -0.8, -0.57, -0.35, -0.195, 0.105, 0.298, 0.54, 0.88, 1.3])
    box(blinds, iron, 0.032, 0.012, 3.6, x, 0, 0);
  box(blinds, iron, 4, 0.012, 0.055, 0, 0.002, -0.205);
  flatMerge([...blinds.children], blinds, iron).layers.set(shadowOnlyLayer);
  return animate;
}

const v = (...args) => new T.Vector3(...args);
export async function createOffice(canvas, loaded = (asset) => {}, invalidate = () => {}) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: "high-performance",
  });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.autoClear = false;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.98;
  const camera = new T.PerspectiveCamera(58, 1, 0.012, 20);
  const scene = new T.Scene();
  scene.background = new T.Color("#244c4e");
  const sun = new T.DirectionalLight(0xffebca, 4.9);
  sun.position.set(0.98, 0.85, 0.28).multiplyScalar(5);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -4.6,
    right: 4.6,
    top: 4.6,
    bottom: -4.6,
    near: 0.1,
    far: 14,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.camera.layers.enable(shadowOnlyLayer);
  sun.shadow.bias = -0.00012;
  sun.shadow.normalBias = 0.003;
  scene.add(sun, new T.HemisphereLight(0xd1edff, 0xffcc99, 0.73));
  loaded("renderer");
  const kit = await buildDesk(scene, renderer, maps, loaded);
  await yieldToPage();
  const animateRoom = buildRoom(scene, kit);
  scene.environmentIntensity = 0.22;
  const chair = visitorChair(scene, kit),
    kitAED = equipment(scene);
  const shot = framing(camera);
  loaded("room");
  const cast = {};
  for (const who of ["mira", "arun", "player", "medic"]) {
    await yieldToPage();
    cast[who] = createActor(who);
    scene.add(cast[who].root);
  }
  loaded("cast");
  await yieldToPage();
  const overlay = new T.Scene(),
    eye = new T.PerspectiveCamera(66, 1, 0.006, 1.42);
  const hands = createHands();
  const sternum = v();
  const brace = createBrace();
  scene.add(brace.root);
  const key = new T.DirectionalLight(0xffebca, 3.4);
  key.position.set(1, 1.4, 0.25);
  overlay.environment = scene.environment;
  overlay.environmentIntensity = 0.23;
  overlay.add(new T.HemisphereLight(0xd1edff, 0xffcc99, 0.87), key, hands.root);
  loaded("hands");
  if (renderer.extensions.has("KHR_parallel_shader_compile")) {
    await renderer.compileAsync(scene, camera);
  }
  loaded("materials");
  await yieldToPage();
  const size = v();
  let quality = "",
    prevRun,
    lastShadow = -1,
    scale = 1,
    slow = 0,
    fast = 0;
  function resize(options, menu) {
    const width = canvas.clientWidth || 1,
      height = canvas.clientHeight || 1;
    const cap = quality === "high" ? 2 : quality === "low" ? 0.74 : menu ? 1.5 : 1.4;
    const pixels = (quality === "high" ? 4.2 : quality === "low" ? 0.72 : menu ? 2.6 : 1.86) * 1e6;
    const ratio =
      Math.min(window.devicePixelRatio || 1, cap, Math.sqrt(pixels / (width * height))) *
      (quality === "auto" && !menu ? scale : 1);
    const w = Math.max(1, Math.floor(width * ratio)),
      h = Math.max(1, Math.floor(height * ratio));
    if (w !== size.x || h !== size.y) {
      size.set(w, h, 0);
      renderer.setSize(w, h, false);
    }
    camera.aspect = eye.aspect = width / height;
  }
  function balance(dt) {
    if (dt > 0.041) {
      slow++;
      fast = 0;
    } else if (dt < 0.021) {
      fast++;
      slow = Math.max(slow - 1, 0);
    } else {
      slow = Math.max(0, slow - 1);
      fast = 0;
    }
    if (slow > 14 && scale > 0.56) {
      scale = Math.max(0.56, scale - 0.14);
      slow = 0;
    }
    if (fast > 190 && scale < 1) {
      scale = Math.min(1, scale + 0.08);
      fast = 0;
    }
  }
  function animate(who, data, t, dt, speaking, menu, reduced) {
    const a = cast[who];
    a.root.visible = !!data;
    if (!data) return;
    a.root.position.set(data.x, -0.75, data.z);
    a.root.rotation.y = data.yaw;
    a.update({ ...data, time: t, dt, talking: speaking === who, menu, reduced });
  }
  function draw(r, menu, options, dt, time, speaker) {
    const still = options.reduced;
    const changed = prevRun !== r || quality !== options.quality;
    if (changed) {
      quality = options.quality;
      prevRun = r;
      lastShadow = -1;
      for (const a of Object.values(cast)) a.root.children[0].castShadow = quality !== "low";
      dt = 0;
    }
    if (!menu && dt > 0 && quality === "auto") balance(dt);
    resize(options, menu);
    const t = menu ? (still ? 0 : time) : r.elapsed;
    const visibility = shot.frame(r, menu, dt, options, t);
    const person = playerAt(r),
      arun = arunAt(r),
      mira = miraAt(r);
    let hero = visibility ? person : null;
    if (menu) {
      if (r.story === "quake") {
        Object.assign(arun, { x: -0.83, z: -0.72, yaw: 1.23, lookYaw: 0.11 });
        Object.assign(mira, { x: 0.87, z: -0.53, yaw: -1.07, lookYaw: -0.28 });
        if (!still) speaker = t % 12 < 3 ? "mira" : t % 12 > 6 && t % 12 < 9 ? "arun" : null;
      }
      if (r.story === "pain") {
        Object.assign(mira, { x: -0.88, z: -0.86, yaw: -0.84, pose: "phone", lookYaw: 0 });
        Object.assign(arun, { yaw: 0.29, lookYaw: -0.12 });
      }
      if (r.story === "arrest") {
        Object.assign(mira, {
          x: patient.x - 0.54,
          z: -0.63,
          yaw: 1.09,
          pose: "kneel",
          lookPitch: 0.44,
        });
        const depth = still ? 0 : Math.sin(Math.PI * ((t % beat) / beat)) ** 1.35;
        Object.assign(arun, { pose: "supine", compression: depth });
        hero = {
          ...person,
          x: patient.x + 0.35,
          z: patient.z,
          yaw: -Math.PI / 2,
          pose: "compress",
          amount: depth,
        };
      }
    }
    animate("mira", mira, t, dt, speaker, menu, still);
    animate("arun", arun, t, dt, speaker, menu, still);
    animate("player", hero, t, dt, speaker, menu, still);
    animate("medic", menu ? null : medicAt(r), t, dt, speaker, menu, still);
    kitAED.update(r, mira, still, menu);
    chair.visible = r.story === "pain";
    const power = still ? 0 : quakeAmount(r);
    kit.animate(t, power);
    const fetchAge = r.fetchAt < 0 ? 0 : r.elapsed - r.fetchAt;
    const entryAge = r.responderAt < 0 ? 0 : r.elapsed - r.responderAt;
    const smooth = T.MathUtils.smoothstep;
    animateRoom(t, power, {
      language: options.language,
      invalidate,
      aedTaken: fetchAge >= 4.4,
      cabinetOpen: smooth(fetchAge, 3.36, 4.08) * (1 - smooth(fetchAge, 5.21, 5.9)),
      doorOpen: smooth(entryAge, 0, 0.55),
    });
    const post = r.gripLeg;
    const g = r.elapsed - r.gripSince;
    brace.root.visible = !!post && r.grip && !visibility && !menu && g > 0.15;
    if (brace.root.visible) {
      brace.update({
        leg: { x: post.x, y: -0.452, z: post.z },
        eye: camera.position,
        side: post.side,
        amount: still ? 1 : smooth(g, 0.16, 0.63),
      });
    }
    // Auto drops below 75% only after two sustained runs of slow frames.
    // Keep full shadow detail in the menu and while the device keeps up.
    const constrained = !menu && quality === "auto" && scale < 0.75;
    const shadowHz = menu ? 8 : quality === "high" ? 60 : constrained ? 12 : 24;
    const dynamic = quality !== "low" && (!menu || !still);
    if (lastShadow < 0 || (dynamic && (t - lastShadow > 1 / shadowHz || t < lastShadow))) {
      lastShadow = t;
      sun.shadow.mapSize.setScalar(constrained ? 1024 : 2048);
      sun.shadow.radius = constrained ? 1.2 : 1.6;
      renderer.shadowMap.needsUpdate = true;
    }
    renderer.clear();
    renderer.render(scene, camera);
    if (visibility || menu || brace.root.visible) {
      hands.root.visible = false;
      return;
    }
    let action = person.pose;
    if (focus(r)) {
      action = r.stage === "check" ? "check" : compressing(r) || r.contact ? "compress" : "idle";
    } else if (r.story === "quake" && r.motor.crouched) {
      action = r.grip ? "grip" : "crawl";
    } else if (r.story === "pain" && nearPatient(r) && r.progress > 0) action = "reach";
    if (action === "point") action = "reach";
    hands.update({
      time: t,
      dt,
      pose: action,
      phase: r.motor.phase,
      amount: r.grip ? 1 : compressionDepth(r),
      aspect: camera.aspect,
      fov: camera.fov,
      reduced: still,
    });
    // A second camera draws the forearms. Keep the heel of the lower hand
    // over the sternum while the world camera pans across to the AED.
    const offset = hands.root.position;
    if (action === "compress") {
      const depth = compressionDepth(r);
      sternum.set(patient.x, -0.49 - depth * 0.044, patient.z)
        .applyMatrix4(camera.matrixWorldInverse);
      const scale = ((0.645 + depth * 0.032) * hands.root.scale.z) / Math.max(0.1, -sternum.z);
      offset.set(sternum.x * scale, sternum.y * scale, 0);
    } else if (r.stage === "analyse" && !still) {
      offset.multiplyScalar(Math.exp(-dt * 14));
    } else offset.set(0, 0, 0);
    if (hands.root.visible) {
      eye.fov = camera.fov;
      eye.updateProjectionMatrix();
      renderer.clearDepth();
      renderer.render(overlay, eye);
    }
  }
  function marker(r) {
    if (r.stage === "place") return shot.screen(v(patient.x + r.handX, -0.49, patient.z + r.handZ));
    if (r.stage === "shock") return shot.screen(kitAED.button());
    if (r.stage === "shake" || r.rehearsing)
      return shot.screen(v(0.04, r.motor.crouched ? -0.414 : 0.1, 0.15));
    if (r.story === "quake") return shot.screen(v(0.5, -0.04, 2.12));
    if (r.story === "pain")
      return shot.screen(v(patient.x, r.restAt < 0 ? 0.48 : 0.13, patient.z + 0.34));
    return shot.screen(v(patient.x, -0.39, patient.z));
  }
  // A submitted draw can precede the first visible frame by seconds on a
  // cold GPU. Poll a fence without blocking input or the logo animation.
  async function firstFrame() {
    const gl = renderer.getContext();
    const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!fence) return;
    try {
      gl.flush();
      while (gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED) {
        if (gl.isContextLost()) throw new Error("Lost the graphics context during startup");
        await new Promise((resolve) => setTimeout(resolve, 16));
      }
    } finally {
      gl.deleteSync(fence);
    }
  }
  function prepareField(options, menu, dt) {
    quality = options.quality;
    if (!menu && dt > 0 && quality === "auto") balance(dt);
    resize(options, menu);
    prevRun = undefined;
  }
  // Share the existing skinned arms, phone and lights across locations.
  // Only a first-person field view requests this extra pass.
  function drawHands(action, options, dt, time) {
    if (!action) return;
    hands.root.position.set(0, 0, 0);
    hands.update({ ...action, dt, time, aspect: eye.aspect, reduced: options.reduced });
    if (!hands.root.visible) return;
    eye.fov = action.fov;
    eye.updateProjectionMatrix();
    renderer.clearDepth();
    renderer.render(overlay, eye);
  }
  return { draw, marker, place: shot.place, firstFrame, renderer, prepareField, drawHands };
}

function yieldToPage() {
  return globalThis.scheduler?.yield?.() ?? new Promise((resolve) => setTimeout(resolve, 0));
}
