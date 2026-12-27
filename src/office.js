import { room, legs as legPositions } from "./drill.ts";
import { furnish } from "./room.js";
import * as T from "three";
import { buildDesk } from "./desk.js";

import color from "./office/oak_veneer_01-Diffuse.jpg";
import normal from "./office/oak_veneer_01-nor_gl.jpg";
import arm from "./office/oak_veneer_01-arm.jpg";
import env from "./office/poly_haven_studio-hdri.hdr?url";
const maps = { color, normal, arm, env };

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
  for (const [x, z] of legPositions) {
    legs.push(box(scene, matWood, 0.079, 0.708, 0.079, x, -0.395, z, 0.003));
    contact(scene, x, z, 0.24, 0.24, 0.59, 6, -0.749);
  }
  flatMerge(legs, scene, matWood);
  for (const x of [-0.608, 0.686])
    box(scene, matWood, 0.049, 0.09, 0.72, x, -0.082, 0.07, 0.002);
  box(scene, matWood, 1.3, 0.105, 0.04, 0.04, -0.091, -0.293, 0.002);
  box(scene, matWood, 1.3, 0.064, 0.04, 0.04, -0.07, 0.427, 0.002);
  // Low storage cabinet and binders beyond the desk.
  const cabinet = std("#cfd2bd", 0.63);
  const storage = group(0.79, -0.75, -2.29, -0.02);
  for (const y of [0.065, 0.45, 0.82])
    box(storage, matWood, 1.53, 0.032, 0.401, 0, y, 0, 0.003);
  for (const x of [-0.74, 0, 0.74])
    box(storage, cabinet, 0.032, 0.715, 0.38, x, 0.431, 0);
  box(storage, iron, 1.49, 0.78, 0.035, 0, 0.43, -0.18);
  const books = ["#255660", "#bd512e", "#deab5f", "#ddd0ae", "#2e4048"].map(
    (c) => std(c),
  );
  for (let i = 0; i < 10; i++) {
    const x = i < 5 ? -0.63 + i * 0.095 : 0.085 + (i - 5) * 0.092;
    const h = 0.28 + 0.018 * Math.sin(i * 7);
    box(
      storage,
      books[(i * 3) % 5],
      0.084,
      h,
      0.285,
      x,
      0.467 + h / 2,
      0.032,
      0.003,
    );
    box(storage, cabinet, 0.046, 0.073, 0.004, x, 0.64, 0.175);
  }
  for (const x of [-0.37, 0.37]) {
    box(storage, cabinet, 0.68, 0.33, 0.372, x, 0.267, 0, 0.004);
    box(storage, iron, 0.138, 0.017, 0.032, x, 0.356, 0.19, 0.003);
  }
  contact(scene, 0.79, -2.29, 2, 0.88, 0.69, 6, -0.748);
  const animate = furnish(scene, kit, room);
  // The window frame is outside the playable volume and casts the bands of light.
  const blindMaterial = new T.MeshBasicMaterial({
    colorWrite: false,
    depthWrite: false,
  });
  const blinds = group((0.98 * 0.62) / 0.85, 0.62, (0.28 * 0.62) / 0.85, -0.42);
  for (const x of [
    -1.1, -0.8, -0.57, -0.35, -0.195, 0.105, 0.298, 0.54, 0.88, 1.3,
  ])
    box(blinds, blindMaterial, 0.032, 0.012, 3.6, x, 0, 0);
  box(blinds, blindMaterial, 4, 0.012, 0.055, 0, 0.002, -0.205);
  return animate;
}

export async function createOffice(canvas) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
  });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.97;
  const camera = new T.PerspectiveCamera(35, 1, 0.012, 15);
  const scene = new T.Scene();
  scene.background = new T.Color("#244c4e");
  const sun = new T.DirectionalLight(0xffebca, 4.9);
  sun.position.set(0.98, 0.85, 0.28).multiplyScalar(2);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -1.35,
    right: 1.35,
    top: 1.1,
    bottom: -1.25,
    near: 0.1,
    far: 5.4,
  });
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.00012;
  sun.shadow.normalBias = 0.00056;
  sun.shadow.radius = 1.6;
  scene.add(sun, new T.HemisphereLight(0xd1edff, 0xffcc99, 0.68));
  const kit = await buildDesk(scene, renderer, maps);
  const animateRoom = buildRoom(scene, kit);
  scene.environmentIntensity = 0.205;

  const target = new T.Vector3();
  let dx = 0,
    dy = 0,
    drag = null,
    frame = 0;
  let eyeHeight = 0.82,
    playing = false,
    pose,
    previous = 0,
    reduced = false;
  const resize = () => {
    camera.aspect = canvas.clientWidth / canvas.clientHeight;
    renderer.setPixelRatio(
      Math.min(playing ? 1.15 : 1.6, window.devicePixelRatio),
    );
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
  };
  function relight() {
    // Tight shadows for close-ups, room-sized frustum for exploration.
    const size = playing ? 4.6 : 1.35;
    sun.position.set(0.98, 0.85, 0.28).multiplyScalar(playing ? 5 : 2);
    Object.assign(sun.shadow.camera, {
      left: -size,
      right: size,
      top: size,
      bottom: -size,
      far: playing ? 14 : 5.4,
    });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.normalBias = playing ? 0.003 : 0.00056;
    renderer.shadowMap.needsUpdate = true;
    resize();
  }
  function draw(now) {
    const dt = Math.min(0.25, (now - previous) / 1000);
    previous = now;
    const narrow = camera.aspect < 0.87;
    if (playing) {
      const height = pose.crouched ? -0.4 : 0.82;
      eyeHeight = reduced
        ? height
        : T.MathUtils.damp(eyeHeight, height, 14, dt);
      // Once inside, never let the camera cross the wood.
      if (pose.sheltered) eyeHeight = height;
      camera.position.set(pose.x, eyeHeight, pose.z);
      const headTilt = pose.crouched ? 0.31 : 0;
      camera.rotation.set(
        T.MathUtils.clamp(pose.pitch + headTilt, -1.22, 1.28),
        -pose.yaw,
        0,
        "YXZ",
      );
      camera.fov = narrow ? 84 : 68;
      camera.updateProjectionMatrix();
    } else {
      const sphere = new T.Spherical(0.577, 0.99 + dy, 0.22 + dx);
      target.set(-0.014, 0.047, 0.028);
      camera.position.setFromSpherical(sphere).add(target);
      camera.lookAt(target);
      camera.fov = narrow ? 46 : 32;
      camera.updateProjectionMatrix();
      camera.projectionMatrix.elements[8] = narrow
        ? 0
        : -Math.min(0.358, 0.29 * camera.aspect);
      camera.projectionMatrix.elements[9] = narrow ? -0.325 : -0.035;
    }
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    const motion = playing && !reduced ? 1 : 0;
    kit.animate(pose?.elapsed ?? 0, motion);
    animateRoom(pose?.elapsed ?? 0, motion);
    renderer.render(scene, camera);
  }
  function invalidate() {
    if (!frame)
      frame = requestAnimationFrame((now) => {
        frame = 0;
        draw(now);
      });
  }
  new ResizeObserver(() => {
    resize();
    invalidate();
  }).observe(canvas);
  canvas.onpointerdown = (e) => {
    if (drag) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove = (e) => {
    if (drag?.id !== e.pointerId) return;
    const x = (e.clientX - drag.x) / canvas.clientWidth,
      y = (e.clientY - drag.y) / canvas.clientHeight;
    drag.x = e.clientX;
    drag.y = e.clientY;
    if (playing) {
      pose.yaw += x * 3.3;
      pose.pitch = T.MathUtils.clamp(pose.pitch - y * 2.1, -1.25, 1.05);
    } else {
      dx = T.MathUtils.clamp(dx - x * 1.6, -0.45, 0.75);
      dy = T.MathUtils.clamp(dy + y, -0.26, 0.27);
      invalidate();
    }
  };
  canvas.onlostpointercapture = (e) => {
    if (drag?.id === e.pointerId) drag = null;
  };
  relight();
  draw(performance.now());
  return (state, still) => {
    pose = state;
    reduced = still;
    if (playing !== (state.phase === "play")) {
      playing = !playing;
      dx = dy = 0;
      eyeHeight = 0.82;
      drag = null;
      relight();
    }
    if (playing) draw(performance.now());
    else invalidate();
  };
}
