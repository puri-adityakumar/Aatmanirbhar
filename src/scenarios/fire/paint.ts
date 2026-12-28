import * as T from "three";
import { seeded } from "../../environment/build.js";

type Brush = CanvasRenderingContext2D;
type Paint = (c: Brush, w: number, h: number) => void;
export function paint(draw: Paint, w = 512, h = w) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext("2d")!, w, h);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export function tile(base: string, joint: string, repeats: number) {
  const random = seeded(991);
  const texture = paint((c, w) => {
    c.fillStyle = base;
    c.fillRect(0, 0, w, w);
    const step = w / repeats;
    for (let i = 0; i < repeats; i++)
      for (let j = 0; j < repeats; j++) {
        c.fillStyle = "rgba(72,49,42," + random() * 0.14 + ")";
        c.fillRect(i * step, j * step, step, step);
        c.strokeStyle = joint;
        c.lineWidth = 1.6;
        c.strokeRect(i * step, j * step, step, step);
        c.strokeStyle = "#fff4cf6b";
        c.strokeRect(i * step + 2, j * step + 2, step - 4, step - 4);
      }
    for (let n = 0; n < 42000; n++) {
      c.fillStyle = n % 3 ? "#51352d21" : "#fffade57";
      c.fillRect(random() * w, random() * w, 1 + random() ** 8 * 3, 1 + random() * 1.2);
    }
  });
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  return texture;
}

export const wood: Paint = (c, w, h) => {
  const random = seeded(865);
  c.fillStyle = "#995333";
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 2900; i++) {
    c.strokeStyle = i % 3 ? "#4c24121a" : "#fbaa6514";
    c.lineWidth = 0.2 + random() * 2;
    const x = random() * w,
      y = random() * h;
    c.beginPath();
    c.moveTo(x, y - h * 0.6);
    c.bezierCurveTo(x - 12, y, x + 8, y, x, y + h * 0.6);
    c.stroke();
  }
  for (const x of [32, w / 2 + 10])
    for (const [y, height] of [
      [24, 344],
      [390, 214],
      [626, 117],
    ]) {
      const width = w / 2 - 42;
      for (const [margin, color] of [
        [0, "#562514"],
        [3, "#cd7c45"],
        [10, "#682d14"],
        [14, "#e09258"],
      ] as const) {
        c.strokeStyle = color;
        c.lineWidth = margin ? 3 : 6;
        c.strokeRect(x + margin, y + margin, width - margin * 2, height - margin * 2);
      }
      c.fillStyle = "#45180a30";
      c.fillRect(x + 17, y + 17, width - 34, height - 34);
    }
};

function rosette(c: Brush, x: number, y: number, r: number, color: string) {
  c.save();
  c.translate(x, y);
  c.fillStyle = color;
  for (let i = 0; i < 8; i++) {
    c.rotate(Math.PI / 4);
    c.beginPath();
    c.ellipse(r * 0.58, 0, r * 0.4, r * 0.17, 0, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}

export const rug: Paint = (c, w, h) => {
  c.fillStyle = "#9f332b";
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 8; i++) {
    c.strokeStyle = ["#efbc77", "#173f41", "#f9dca8", "#cc462e"][i % 4];
    c.lineWidth = i % 2 ? 6 : 2;
    const d = i * 6;
    c.strokeRect(d, d, w - d * 2, h - d * 2);
  }
  for (let i = 0; i < 9; i++)
    for (let j = 0; j < 13; j++) {
      const x = w / 2 + (i - 4) * 45,
        y = h / 2 + (j - 6) * 51;
      rosette(c, x, y, 21, (i + j) % 2 ? "#e89349" : "#f4cf8a");
      c.fillStyle = "#074349";
      c.fillRect(x - 4, y - 4, 8, 8);
    }
  c.fillStyle = "#ffd48e33";
  for (let y = 0; y < h; y += 3) c.fillRect(0, y, w, 1);
};

// A framed textile, drawn once. Indigo hills, a rising sun and a flowering tree.
export const hills: Paint = (c, w, h) => {
  c.fillStyle = "#f8dbab";
  c.fillRect(0, 0, w, h);
  c.fillStyle = "#ec7042";
  c.beginPath();
  c.arc(w * 0.66, h * 0.33, h * 0.18, 0, Math.PI * 2);
  c.fill();
  for (const [i, tone] of ["#d59962", "#577f78", "#1a4f59", "#173547"].entries()) {
    c.fillStyle = tone;
    c.beginPath();
    c.moveTo(0, h);
    for (let x = 0; x <= w; x += 2)
      c.lineTo(x, (0.47 + i * 0.13) * h + Math.sin(x * 0.011 + i * 2.4) * h * 0.08);
    c.lineTo(w, h);
    c.fill();
  }
  const random = seeded(612);
  for (let n = 0; n < 42; n++) {
    const x = (0.05 + random() * 0.5) * w,
      y = (0.1 + random() * 0.44) * h;
    c.strokeStyle = "#222e35";
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(w * 0.26, h * 0.77);
    c.quadraticCurveTo(w * 0.29, h * 0.44, x, y);
    c.stroke();
    rosette(c, x, y, 11 + random() * 12, n % 2 ? "#ae3220" : "#ce5226");
  }
};

function arrow(c: Brush, x: number, y: number, rotation: number, scale: number) {
  c.save();
  c.translate(x, y);
  c.rotate(rotation);
  c.scale(scale, scale);
  c.lineWidth = 14;
  c.beginPath();
  c.moveTo(-43, 0);
  c.lineTo(39, 0);
  c.moveTo(3, -36);
  c.lineTo(39, 0);
  c.lineTo(3, 36);
  c.stroke();
  c.restore();
}

export function sign(kind: "right" | "stairs" | "meet" | "lift") {
  return paint(
    (c, w, h) => {
      c.fillStyle = kind === "lift" ? "#fff9e7" : "#007746";
      c.fillRect(0, 0, w, h);
      c.strokeStyle = c.fillStyle = kind === "lift" ? "#253440" : "#ffffff";
      c.lineWidth = 4;
      c.strokeRect(6, 6, w - 12, h - 12);
      const person = (x: number, y: number, r: number) => {
        c.beginPath();
        c.arc(x, y, r, 0, Math.PI * 2);
        c.fill();
        c.fillRect(x - r * 1.25, y + r * 1.3, 2.5 * r, 3 * r);
      };
      if (kind === "meet") {
        person(91, 107, 12);
        person(165, 107, 12);
        person(128, 92, 15);
        for (const x of [-1, 1])
          for (const y of [-1, 1]) arrow(c, 128 + x * 72, 128 + y * 72, Math.atan2(-y, -x), 0.82);
      } else if (kind === "lift") {
        c.lineWidth = 9;
        c.strokeRect(58, 78, 140, 125);
        for (const x of [92, 128, 164]) person(x, 109, 13);
        arrow(c, 102, 44, -Math.PI / 2, 0.53);
        arrow(c, 155, 44, Math.PI / 2, 0.53);
        c.strokeStyle = "#dc2417";
        c.lineWidth = 18;
        c.beginPath();
        c.arc(128, 128, 110, 0, Math.PI * 2);
        c.moveTo(50, 50);
        c.lineTo(206, 206);
        c.stroke();
      } else {
        c.lineWidth = 12;
        c.beginPath();
        c.moveTo(28, 41);
        for (let i = 0; i < 4; i++) {
          c.lineTo(58 + i * 31, 41 + i * 26);
          c.lineTo(58 + i * 31, 67 + i * 26);
        }
        c.lineTo(182, 145);
        c.stroke();
        arrow(c, 276, 90, kind === "right" ? 0 : Math.PI / 4, 1.38);
      }
    },
    kind === "stairs" || kind === "right" ? 360 : 256,
    kind === "stairs" || kind === "right" ? 180 : 256,
  );
}
