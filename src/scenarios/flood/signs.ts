import * as T from "three";
import { copy } from "./text.ts";
import type { Language } from "../../languages.ts";
import { stairs } from "./drill.ts";

// Repaint the shared sign atlas on a language change, including after the
// selected local font finishes loading. No per-frame text rasterisation.
export function signs(scene: T.Scene) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 720;
  const ctx = canvas.getContext("2d")!;
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const material = new T.MeshBasicMaterial({ map, toneMapped: false });
  function panel(row: number, w: number, x: number, y: number, z: number, angle = 0) {
    const board = new T.Mesh(new T.PlaneGeometry(w, (w * 180) / 1024), material);
    const uv = board.geometry.getAttribute("uv");
    for (let i = 0; i < uv.count; i++) uv.setY(i, (3 - row + uv.getY(i)) / 4);
    board.position.set(x, y, z);
    board.rotation.y = angle;
    scene.add(board);
  }
  panel(0, 4.28, stairs.x, 3.16, 2.15);
  panel(1, 4.28, -6, 2.4, -14.49);
  panel(2, 4.28, 6.51, 2.9, 5.05, -Math.PI / 2);
  panel(3, 4.28, -10.76, 2.4, -5, Math.PI / 2);
  panel(1, 4.28, -10.76, 2.4, 1, Math.PI / 2);
  panel(3, 4.28, 0, 2.88, 10.46, Math.PI);
  let last: Language | undefined,
    loaded = false;
  return (language: Language) => {
    const font = "800 88px Manrope, Indic, sans-serif";
    const c = copy[language];
    if (last === language && (loaded || !document.fonts.check(font, c.school))) return;
    loaded = document.fonts.check(font, c.school);
    last = language;
    ctx.font = font;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const [i, text] of [c.school, c.tea, c.fruit, c.books].entries()) {
      const y = i * 180;
      ctx.fillStyle = ["#005943", "#ac3c1d", "#833544", "#285385"][i];
      ctx.fillRect(0, y, 1024, 180);
      ctx.strokeStyle = ctx.fillStyle = "#fff7df";
      ctx.lineWidth = 5;
      ctx.strokeRect(10, y + 10, 1004, 160);
      ctx.fillText(text, i ? 512 : 450, y + 100, i ? 945 : 808);
    }
    ctx.lineWidth = 21;
    ctx.beginPath();
    ctx.moveTo(922, 144);
    ctx.lineTo(922, 47);
    ctx.moveTo(875, 94);
    ctx.lineTo(922, 47);
    ctx.lineTo(969, 94);
    ctx.stroke();
    map.needsUpdate = true;
  };
}
