import * as T from "three";
import { fittings, print, seeded } from "./build.js";
import { planter } from "./garden.js";

const cream = "#eadfc5",
  ink = "#21393d",
  graphite = "#182427";
const swatches = ["#185657", "#af4a33", "#cda359", "#d1bca0", "#27434d", "#719994"];

// The pinned plans and the two displays show different views of one project.
function plan(c, x, y, scale, night) {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  c.strokeStyle = night ? "#6ca3a8" : "#44686a";
  c.lineWidth = 1;
  for (let i = 0; i <= 20; i++) {
    c.strokeRect(i * 20, -10, 0, 258);
    if (i <= 12) c.strokeRect(-10, i * 20, 420, 0);
  }
  c.strokeStyle = night ? "#efcb86" : "#253840";
  c.lineWidth = 5;
  for (const bounds of [
    [21, 18, 215, 100],
    [21, 118, 111, 96],
    [132, 118, 104, 96],
    [236, 18, 140, 196],
    [276, 40, 100, 78],
    [310, 118, 66, 96],
  ])
    c.strokeRect(...bounds);
  c.lineWidth = 2;
  for (let i = 0; i < 12; i++) c.strokeRect(149 + i * 6, 135, 6, 52);
  for (let i = 0; i < 4; i++) c.strokeRect(46 + i * 43, 34, 32, 62);
  c.strokeRect(38, 136, 46, 64);
  c.strokeRect(290, 47, 64, 50);
  c.restore();
}

function screen(night) {
  return (c, w, h) => {
    c.scale(w / 640, h / 362);
    const rect = (color, ...p) => {
      c.fillStyle = color;
      c.fillRect(...p);
    };
    rect("#213742", 0, 0, 640, 362);
    rect("#1b262d", 0, 0, 640, 28);
    rect("#2b4854", 0, 28, 99, 334);
    rect("#172831", 0, 343, 640, 19);
    for (let i = 0; i < 5; i++) rect(swatches[i], 16 + i * 29, 8, 19, 10);
    for (let j = 0; j < 14; j++) {
      rect(swatches[j % 6], 11, 46 + j * 18, 8, 8);
      rect("#8aa6a2", 27, 48 + j * 18, 55 - (j % 4) * 7, 4);
    }
    if (!night) rect("#e3d6bf", 133, 47, 472, 276);
    plan(c, 184, 68, 0.91, night);
    c.fillStyle = night ? "#84b4b8" : ink;
    c.font = "bold 12px sans-serif";
    c.fillText(night ? "01   /   FLOOR PLAN" : "02   /   COURTYARD", 154, 305);
    const sheen = c.createLinearGradient(0, 0, 520, 170);
    sheen.addColorStop(0, "#c7edff32");
    sheen.addColorStop(0.7, "#cedef103");
    rect(sheen, 0, 0, 640, 362);
  };
}

function pinboard(c, w, h) {
  c.scale(w / 1360, h / 534);
  const rng = seeded(4532);
  const rect = (color, ...p) => {
    c.fillStyle = color;
    c.fillRect(...p);
  };
  rect("#4c6a65", 0, 0, 1360, 534);
  for (let i = 0; i < 42000; i++)
    rect(i % 2 ? "#f6e9c420" : "#0c232b23", rng() * 1360, rng() * 534, 2, 2);
  function pin(x, y, width, height, angle, color, draw) {
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    rect("#192e2d66", 4, 8, width, height);
    rect(color, 0, 0, width, height);
    draw?.();
    c.fillStyle = "#ad432c";
    c.beginPath();
    c.arc(width / 2, 11, 6, 0, 2 * Math.PI);
    c.fill();
    c.restore();
  }
  pin(62, 65, 442, 302, -0.027, "#fff3db", () => {
    plan(c, 30, 36, 0.95, false);
    rect(ink, 21, 274, 83, 6);
    rect(ink, 387, 274, 34, 6);
  });
  pin(538, 44, 268, 376, 0.035, "#efe9d5", () => {
    c.fillStyle = ink;
    c.font = "bold 20px sans-serif";
    c.fillText("COURTYARD", 22, 47);
    rect("#ccac76", 22, 68, 224, 148);
    for (let i = 0; i < 4; i++) {
      rect("#f5d799", 33 + i * 51, 92, 47, 120);
      rect("#497576", 39 + i * 51, 111, 35, 101);
      rect("#a66c48", 39 + i * 51, 111, 35, 9);
    }
    for (let i = 0; i < 15; i++) rect(ink, 22, 245 + i * 6, 146 + rng() * 66, 1.5);
  });
  for (let i = 0; i < 6; i++)
    pin(852 + (i % 3) * 92, 75 + Math.floor(i / 3) * 106, 76, 91, rng() * 0.1 - 0.05, cream, () =>
      rect(swatches[i], 4, 4, 68, 69),
    );
  pin(1150, 118, 157, 212, -0.047, "#f8ebcb", () => {
    c.translate(129, 19);
    c.rotate(Math.PI / 2);
    plan(c, 0, 0, 0.43, false);
  });
  for (let i = 0; i < 4; i++)
    pin(
      856 + 78 * i,
      315 + rng() * 44,
      69,
      70,
      rng() * 0.16 - 0.08,
      ["#ffd579", "#b6d9c6", "#ffa276", "#ffd579"][i],
      () => {
        for (let j = 0; j < 3; j++) rect("#64402c", 8, 24 + j * 10, 24 + 25 * rng(), 1.5);
      },
    );
}

export function workstation(scene, k, r) {
  const desk = k.group(0.05, 0, 2.96, Math.PI);
  const oak = fittings(desk, k.matWood);
  const gear = fittings(desk, k.std("#ffffff", 0.54, 0.12));
  const { box, drum } = gear;
  k.box(desk, k.matWood, 1.9, 0.051, 0.75, 0, -0.0255, 0, 0.004);
  // The lowest apron is at -.107, leaving .643 m from the carpet.
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      const x = side * 0.889,
        z = end * 0.314;
      oak.box(0xffffff, 0.087, 0.699, 0.087, x, -0.4005, z);
      k.contact(desk, x, z, 0.23, 0.23, 0.56, 6, -0.749);
    }
    oak.box(0xffffff, 0.057, 0.056, 0.575, side * 0.889, -0.079, 0);
    oak.box(0xffffff, 1.734, 0.056, 0.047, 0, -0.079, side * 0.314);
  }
  oak.finish();
  k.contact(desk, 0, 0, 2.36, 1.18, 0.47, 5, -0.748);
  const board = k.group(0.05, 1.116, r.back - 0.028, Math.PI);
  k.box(board, k.matWood, 2.38, 0.964, 0.045, 0, 0, 0, 0.003);
  print(board, pinboard, 2.31, 0.901, 0, 0, 0.024, false, 1360);
  const mouse = new T.SphereGeometry(1, 14, 8);
  const monitors = [];
  for (const side of [-1, 1]) {
    const x = side * 0.424;
    const pivot = k.group(x, 0.134, -0.189, 0, desk);
    monitors.push(pivot);
    box(ink, 0.24, 0.014, 0.178, x, 0.007, -0.174);
    box(graphite, 0.053, 0.29, 0.046, x, 0.152, -0.208);
    k.box(pivot, k.std(graphite, 0.37, 0.22), 0.57, 0.342, 0.033, 0, 0.169, 0, 0.004);
    print(pivot, screen(side === 1), 0.549, 0.311, 0, 0.176, 0.017, true, 640);
    box("#1e3536", 0.636, 0.004, 0.258, x + 0.051, 0.002, 0.138);
    box("#768486", 0.381, 0.012, 0.126, x, 0.01, 0.143);
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col < 15; col++) {
        if (row === 4 && col > 4 && col < 10) continue;
        const space = row === 4 && col === 4;
        box(
          graphite,
          space ? 0.144 : 0.022,
          0.005,
          0.018,
          x + (space ? -0.012 : (col - 7) * 0.0245),
          0.018,
          0.098 + row * 0.022,
        );
      }
    }
    gear.part(mouse, "#a9afab", 0.031, 0.022, 0.053, x + 0.273, 0.011, 0.139);
    gear.rod(ink, 0.005, [x, 0.018, -0.245], [x + 0.111, 0.012, -0.37]);
    gear.rod(ink, 0.005, [x + 0.111, 0.012, -0.37], [x + 0.111, 0.052, -0.47]);
    box(cream, 0.142, 0.086, 0.018, x + 0.111, 0.052, -0.48);
    box(graphite, 0.034, 0.04, 0.023, x + 0.111, 0.052, -0.463);
    k.contact(desk, x, -0.177, 0.354, 0.243, 0.53, 5);
  }
  // Pencil pot, half-full stoneware tumbler and a pair of clothbound journals.
  drum("#b45232", 0.046, 0.104, -0.012, 0.052, -0.116);
  drum("#4b251d", 0.04, 0.002, -0.012, 0.104, -0.116);
  for (let i = -2; i <= 2; i++)
    gear.rod(
      i % 2 ? "#f2a83f" : "#294143",
      0.004,
      [-0.012, 0.062, -0.116],
      [-0.012 + i * 0.021, 0.181 + i * 0.007, -0.107 - i * 0.012],
    );
  drum("#ecba66", 0.039, 0.104, -0.074, 0.052, 0.066);
  drum("#482b1f", 0.035, 0.002, -0.074, 0.104, 0.066);
  for (let j = 0; j < 2; j++) {
    const yaw = j ? -0.1 : 0.03;
    box(cream, 0.128, 0.021, 0.187, 0.808, 0.013 + j * 0.025, -0.108, yaw);
    for (const y of [0.001, 0.024])
      box(swatches[j], 0.132, 0.002, 0.192, 0.808, y + j * 0.025, -0.108, yaw);
  }
  gear.finish();
  const sprout = planter(desk, k, -0.819, 0, -0.123, 0.254, "#ce6136");
  return (t, q) => {
    monitors.forEach((o, i) => (o.rotation.x = -0.058 + q * 0.039 * Math.sin(13 * t + 2 * i)));
    sprout.rotation.x = q * 0.099 * Math.sin(10 * t);
  };
}

function clock(c, w, h) {
  c.fillStyle = "#fff4d8";
  c.fillRect(0, 0, w, h);
  c.translate(w / 2, h / 2);
  for (let i = 0; i < 60; i++) {
    c.fillStyle = ink;
    c.fillRect(-2, -211, 4, i % 5 ? 12 : 30);
    c.rotate(Math.PI / 30);
  }
  c.rotate(-0.94);
  c.fillRect(-11, -121, 22, 139);
  c.rotate(2.38);
  c.fillRect(-7, -174, 14, 192);
  c.rotate(0.94);
  c.fillStyle = "#cb4e2e";
  c.fillRect(-3, -198, 6, 234);
  c.beginPath();
  c.arc(0, 0, 14, 0, 2 * Math.PI);
  c.fill();
}

// A pair of botanical linocuts over the wainscot.
function frond(warm) {
  return (c, w, h) => {
    c.scale(w / 384, h / 528);
    c.fillStyle = "#ffe9c2";
    c.fillRect(0, 0, 384, 528);
    c.fillStyle = warm ? "#cc6339" : "#447572";
    c.fillRect(22, 22, 340, 484);
    c.beginPath();
    c.rect(22, 22, 340, 484);
    c.clip();
    c.fillStyle = warm ? "#ffc369" : "#ffa36a";
    c.beginPath();
    c.arc(262, 117, 71, 0, Math.PI * 2);
    c.fill();
    c.translate(warm ? 54 : 322, 542);
    c.rotate(warm ? 0.28 : -0.43);
    c.fillStyle = warm ? "#143f40" : "#e2d396";
    c.fillRect(-3, -428, 6, 467);
    for (let i = 0; i < 12; i++) {
      c.save();
      c.translate(0, -26 - i * 34);
      c.scale((i % 2 ? 1 : -1) * (1 - i * 0.056), 1 - i * 0.036);
      c.beginPath();
      c.moveTo(0, 0);
      c.bezierCurveTo(44, -112, 146, -75, 183, -150);
      c.bezierCurveTo(159, -42, 52, -12, 0, 0);
      c.fill();
      c.restore();
    }
  };
}

export function library(scene, k, r) {
  const shelf = k.group(r.left, 0, 0.24, Math.PI / 2);
  const oak = fittings(shelf, k.matWood);
  const books = fittings(shelf, k.std("#ffffff", 0.72));
  const { box } = books,
    rng = seeded(699);
  box("#193d3b", 1.92, 1.224, 0.025, 0, -0.091, 0.02);
  box(ink, 1.85, 0.058, 0.406, 0, -0.722, 0.22);
  for (const y of [-0.676, -0.278, 0.119, 0.52]) oak.box(0xffffff, 1.92, 0.039, 0.47, 0, y, 0.235);
  for (const x of [-0.939, 0.02, 0.939]) oak.box(0xffffff, 0.039, 1.18, 0.455, x, -0.08, 0.241);
  for (let row = 0; row < 3; row++) {
    for (let side = 0; side < 2; side++) {
      const y = -0.656 + row * 0.398;
      const start = side ? 0.054 : -0.908;
      if ((row === 1 && side === 0) || (row === 0 && side === 1)) {
        for (let j = 0; j < 2; j++) {
          const cy = y + 0.15,
            cx = start + 0.217 + j * 0.433;
          box("#c6aa82", 0.409, 0.271, 0.366, cx, cy - 0.014, 0.234);
          box("#ecdbb9", 0.421, 0.043, 0.38, cx, cy + 0.125, 0.234);
          box("#3d463f", 0.144, 0.068, 0.009, cx, cy, 0.42);
          box(cream, 0.122, 0.045, 0.009, cx, cy, 0.426);
          box(ink, 0.074, 0.005, 0.003, cx, cy, 0.432);
        }
      } else {
        let cursor = start;
        while (cursor < start + 0.752) {
          const w = 0.035 + rng() * 0.058,
            h = 0.238 + rng() * 0.111;
          const x = cursor + w * 0.5,
            z = 0.393 + rng() * 0.045;
          box(swatches[Math.floor(rng() * 6)], w, h, 0.296, x, y + h / 2, z - 0.148);
          box(cream, w * 0.68, 0.034, 0.003, x, y + h - 0.069, z + 0.001);
          box("#dab178", w * 0.86, 0.006, 0.003, x, y + 0.031, z + 0.001);
          if (w > 0.064) box(ink, 0.019, 0.018, 0.004, x, y + 0.103, z + 0.001);
          cursor += w + 0.004;
        }
      }
    }
  }
  // Closed volumes and the studio clock above the binders.
  for (let i = 0; i < 4; i++) {
    const yaw = 0.12 * Math.sin(7 * i);
    box(cream, 0.328, 0.031, 0.225, -0.633, 0.557 + i * 0.035, 0.23, yaw);
    for (const y of [0.541, 0.574])
      box(swatches[i], 0.34, 0.003, 0.232, -0.63, y + i * 0.035, 0.23, yaw);
  }
  books.drum(ink, 0.219, 0.066, 0.053, 1.462, 0.045, [Math.PI / 2, 0, 0]);
  print(
    shelf,
    clock,
    0.406,
    0.406,
    0.053,
    1.462,
    0.08,
    false,
    480,
    new T.CircleGeometry(0.203, 56),
  );
  for (const x of [-2.46, -1.77]) {
    oak.box(0xffffff, 0.614, 0.82, 0.036, x, 1.135, 0.024);
    print(shelf, frond(x < -2), 0.562, 0.768, x, 1.135, 0.043, false, 384);
  }
  oak.finish();
  books.finish();
  k.contact(shelf, 0, 0.223, 2.36, 0.95, 0.65, 6, -0.749);
  return planter(shelf, k, 0.654, 0.54, 0.214, 0.36, "#efc168");
}
