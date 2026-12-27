// A double-clickable build for playtests. Guard against silently dropping external files.
import { build } from "vite";
import { readFile, readdir, writeFile, mkdir } from "node:fs/promises";
const result = await build({
  mode: "standalone",
  logLevel: "error",
  build: {
    write: false,
    assetsInlineLimit: () => true,
    cssCodeSplit: false,
    modulePreload: false,
  },
});
const output = result.output;
const entry = output.find((file) => file.type === "chunk" && file.isEntry);
const sheet = output.find((file) => file.fileName.endsWith(".css"));
const page = output.find((file) => file.fileName === "index.html");
const icon = output.find((file) => file.fileName.endsWith(".svg"));
if (!page || !sheet || !entry || output.length !== (icon ? 4 : 3))
  throw Error(
    "Unexpected assets in offline build: " +
      output.map((f) => f.fileName).join(", "),
  );
const licenses = await Promise.all(
  (await readdir("public/licenses")).map((file) =>
    readFile("public/licenses/" + file, "utf8"),
  ),
);
licenses.push(await readFile("public/office/CREDITS.md", "utf8"));
licenses.push(await readFile("docs/media-credits.md", "utf8"));
// Keep the boot mark in the first few KB. The bundle contains all media,
// so placing it in the head would make the browser parse it before the logo.
const assets = "<style>" + sheet.source + '</style>\n<script type="module">' +
  entry.code.replace(/<\/script/gi, "<\\/script") + "</script>";
const html = page.source
  .replace(/<link rel="(?:manifest|apple-touch-icon)"[^>]*>/g, "")
  .replace(/<script type="module"[^>]*src="[^"]+"><\/script>/, "")
  .replace(/<link rel="stylesheet"[^>]*>/, "")
  .replace("</body>", () => assets + "\n</body>")
  .replace(/<link rel="icon"[^>]*>/, (tag) =>
    icon
      ? '<link rel="icon" href="data:image/svg+xml;base64,' +
        Buffer.from(icon.source).toString("base64") +
        '">'
      : tag,
  )
  .replace("</html>", () => "<!--\n" + licenses.join("\n") + "-->\n</html>");
if (
  html.includes('<script type="module" crossorigin src=') ||
  !html.includes(assets) ||
  !html.slice(0, 8192).includes('id="boot"') ||
  html.includes('href="./assets/')
)
  throw Error("Inlining failed");
await mkdir("dist", { recursive: true });
await writeFile("dist/Aatmanirbhar.html", html);
console.log("Saved dist/Aatmanirbhar.html");
