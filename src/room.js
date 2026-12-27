import * as T from "three";

// Signage and the skyline are painted locally so the drill also works offline.
function panel(paint, w = 768, h = 512) {
  const page = document.createElement("canvas");
  page.width = w;
  page.height = h;
  const c = page.getContext("2d");
  paint(c, w, h);
  const tex = new T.CanvasTexture(page);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return new T.MeshBasicMaterial({ map: tex, toneMapped: false });
}

function city(c, w, h) {
  const sky = c.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, "#8dcddc");
  sky.addColorStop(0.63, "#fff4d4");
  sky.addColorStop(1, "#cbd098");
  c.fillStyle = sky;
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 17; i++) {
    const y = h * (0.25 + 0.38 * Math.abs(Math.sin(i * 6.85)));
    const x = i * 130;
    c.fillStyle = ["#efe0c5", "#e8c2a3", "#ffeec8", "#dddacd"][i % 4];
    c.fillRect(x, y, 140, h);
    c.fillStyle = "#77969e88";
    c.fillRect(x, y, 34, h);
    for (let row = 0; row < 10; row++)
      for (let col = 0; col < 4; col++)
        c.fillRect(x + 44 + col * 21, y + 11 + row * 32, 12, 16);
  }
  for (let i = 0; i < 620; i++) {
    const x = (i * 197) % w,
      y = h * (0.89 + 0.08 * Math.cos(x * 0.015) + 0.15 * Math.sin(i * 0.88));
    c.fillStyle = ["#839456", "#b0ba5c", "#63855b", "#a9b665", "#6d985e"][
      i % 5
    ];
    c.beginPath();
    c.arc(x, y, 12 + (i % 31), 0, Math.PI * 2);
    c.fill();
  }
}

export function furnish(scene, k, r) {
  const { box, group, flatMerge, plaster, matWood, iron, std, contact } = k;
  const cream = std("#eadebd"),
    wall = std("#e8e0cb");
  const wood = std("#bf5636");
  const frame = std("#1f383c", 0.4, 0.45);
  const light = new T.MeshBasicMaterial({ color: 0xfff3d7, toneMapped: false });
  function surface(parent, mat, w, h, x, y, z, yaw = 0) {
    const plane = new T.Mesh(new T.PlaneGeometry(w, h), mat);
    plane.position.set(x, y, z);
    plane.rotation.y = yaw;
    parent.add(plane);
  }
  // Interior shells admit daylight from the right. Only furniture casts shadows.
  function shell(mat, ...params) {
    const obj = box(scene, mat, ...params);
    obj.castShadow = false;
    return obj;
  }
  shell(plaster, 6.4, 3.4, 0.06, -0.1, 0.94, r.front - 0.03);
  shell(cream, 6.4, 3.4, 0.06, -0.1, 0.94, r.back + 0.03);
  shell(wall, 0.06, 3.4, 6.1, r.left - 0.03, 0.94, 0.45);
  shell(cream, 6.7, 0.08, 6.5, -0.1, 2.59, 0.45);
  const kick = [];
  for (const z of [r.front + 0.01, r.back - 0.01])
    kick.push(box(scene, iron, 6.3, 0.1, 0.025, -0.1, -0.7, z));
  kick.push(box(scene, iron, 0.025, 0.1, 6, r.left + 0.01, -0.7, 0.45));
  flatMerge(kick, scene, iron);
  const slats = [];
  for (let i = 0; i < 16; i++)
    slats.push(
      box(scene, wood, 0.036, 3.3, 0.065, -0.87 + i * 0.055, 0.9, -2.51, 0.002),
    );
  flatMerge(slats, scene, wood);
  const entrance = group(r.door, -0.75, r.front + 0.045);
  box(entrance, frame, 1.16, 2.23, 0.08, 0, 1.115, 0);
  box(entrance, matWood, 1.045, 2.12, 0.05, 0, 1.06, 0.045);
  box(entrance, frame, 0.37, 1.22, 0.035, 0.18, 1.31, 0.072);
  box(
    entrance,
    std("#638384", 0.26, 0.16),
    0.31,
    1.16,
    0.029,
    0.18,
    1.31,
    0.08,
  );
  box(entrance, iron, 0.074, 0.255, 0.05, -0.38, 0.96, 0.09, 0.003);
  box(entrance, cream, 0.18, 0.036, 0.058, -0.323, 0.975, 0.13, 0.008);
  const exit = panel(
    (c) => {
      c.fillStyle = "#138457";
      c.fillRect(0, 0, 640, 200);
      c.fillStyle = "white";
      c.font = "bold 147px sans-serif";
      c.fillText("EXIT", 138, 154);
      c.fillRect(42, 39, 60, 115);
      c.fillStyle = "#138457";
      c.fillRect(52, 50, 40, 104);
      c.fillStyle = "white";
      c.fillRect(48, 94, 85, 10);
      c.beginPath();
      c.moveTo(140, 99);
      c.lineTo(105, 75);
      c.lineTo(105, 123);
      c.fill();
    },
    640,
    200,
  );
  surface(entrance, exit, 0.56, 0.175, 0, 1.73, 0.118);
  const sign = panel(
    (c) => {
      c.fillStyle = "#127a50";
      c.fillRect(0, 0, 500, 500);
      c.fillStyle = "white";
      c.beginPath();
      c.moveTo(250, 313);
      c.bezierCurveTo(-35, 113, 170, 6, 250, 120);
      c.bezierCurveTo(330, 6, 535, 113, 250, 313);
      c.fill();
      c.fillStyle = "#127a50";
      c.beginPath();
      c.moveTo(254, 129);
      c.lineTo(212, 208);
      c.lineTo(251, 208);
      c.lineTo(239, 266);
      c.lineTo(292, 181);
      c.lineTo(255, 181);
      c.lineTo(275, 129);
      c.fill();
      c.fillStyle = "white";
      c.font = "bold 110px sans-serif";
      c.textAlign = "center";
      c.fillText("AED", 250, 435);
    },
    500,
    500,
  );
  box(scene, std("#23875b"), 0.46, 0.48, 0.13, -1.15, 0.67, -2.455, 0.017);
  surface(scene, sign, 0.421, 0.432, -1.15, 0.67, -2.385);
  // Framed landscape above the files.
  const art = panel((c) => {
    c.fillStyle = "#f6e4bd";
    c.fillRect(0, 0, 768, 512);
    c.fillStyle = "#e97647";
    c.beginPath();
    c.arc(510, 186, 104, 0, Math.PI * 2);
    c.fill();
    for (let i = 0; i < 4; i++) {
      c.fillStyle = ["#cf9663", "#6b9880", "#326961", "#17444a"][i];
      c.beginPath();
      c.moveTo(0, 512);
      for (let x = 0; x <= 768; x++)
        c.lineTo(
          x,
          256 +
            i * 58 +
            52 * Math.sin(x * 0.008 + i * 4) +
            12 * Math.sin(x * 0.022),
        );
      c.lineTo(768, 512);
      c.fill();
    }
  });
  const picture = group(0.855, 1.354, -2.51);
  box(picture, matWood, 1.31, 0.898, 0.04, 0, -0.449, 0, 0.002);
  surface(picture, art, 1.25, 0.84, 0, -0.449, 0.026);
  surface(scene, art, 1.8, 1.2, 0, 0.8, r.back - 0.012, Math.PI);
  const sky = panel(city, 2048, 896);
  surface(scene, sky, 6.25, 2.76, r.right + 0.035, 1.04, 0.46, -Math.PI / 2);
  shell(cream, 0.12, 0.84, 6.2, r.right + 0.035, -0.35, 0.45);
  shell(cream, 0.12, 0.36, 6.2, r.right + 0.035, 2.42, 0.45);
  shell(matWood, 0.159, 0.05, 6.2, r.right - 0.04, 0.063, 0.45);
  const rails = [];
  for (let i = 0; i < 6; i++)
    rails.push(
      box(
        scene,
        frame,
        0.077,
        2.4,
        0.052,
        r.right - 0.015,
        1.16,
        r.front + i * 1.2,
      ),
    );
  for (const y of [0.105, 1.75, 2.245])
    rails.push(box(scene, frame, 0.072, 0.067, 6, r.right - 0.02, y, 0.45));
  flatMerge(rails, scene, frame).castShadow = false;
  // A small bookcase on the left acts as a navigation landmark.
  for (const y of [-0.68, -0.28, 0.12, 0.52])
    box(scene, matWood, 0.47, 0.042, 1.92, r.left + 0.24, y, 0.24, 0.003);
  for (const z of [-0.69, 0.23, 1.17])
    box(scene, wood, 0.42, 1.22, 0.041, r.left + 0.225, -0.085, z);
  const colors = [wood, plaster, cream, iron, std("#f7b351")];
  const books = colors.map(() => []);
  for (let i = 0; i < 34; i++) {
    const j = i % 5;
    books[j].push(
      box(
        scene,
        colors[j],
        0.31,
        0.3 + (i % 3) * 0.021,
        0.075,
        r.left + 0.212,
        -0.5 + Math.floor(i / 17) * 0.4,
        -0.61 + (i % 17) * 0.102,
      ),
    );
  }
  books.forEach((set, i) => flatMerge(set, scene, colors[i]));
  const plant = scene.children.find((o) => o.isGroup && o.name === "plant");
  if (plant) {
    const big = plant.clone();
    big.scale.setScalar(4.65);
    big.position.set(2.53, -0.75, -2.14);
    scene.add(big);
    contact(scene, 2.53, -2.14, 1.16, 1.16, 0.6, 2, -0.748);
  }
  const pendant = group(0.35, 2.54, -1.35);
  for (const x of [-0.75, 0.75])
    box(pendant, iron, 0.007, 0.59, 0.007, x, -0.296, 0);
  box(pendant, iron, 1.97, 0.066, 0.091, 0, -0.589, 0);
  box(pendant, light, 1.93, 0.024, 0.077, 0, -0.63, 0);
  for (let i = 0; i < 5; i++)
    shell(wood, 0.16, 0.343, 2.35, 0.55 + i * 0.45, 2.332, 0.64);
  // Motion comes from fixtures swinging at their mounting points.
  return (t, strength) => {
    picture.rotation.z =
      strength * 0.07 * (Math.sin(t * 7.2) + 0.27 * Math.sin(t * 12));
    pendant.rotation.z =
      strength * (0.12 * Math.sin(t * 4.3) + 0.038 * Math.sin(t * 7));
  };
}
