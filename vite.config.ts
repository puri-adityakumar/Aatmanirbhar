import { defineConfig } from "vite";

// Let the browser discover the four large maps as it parses the entry page.
// The standalone build inlines its maps and has no matching bundle entries.
export default defineConfig({
  base: "./",
  plugins: [
    {
      name: "preload-office",
      apply: "build",
      transformIndexHtml(_html, context) {
        return Object.keys(context.bundle ?? {})
          .filter((name) => /\/(oak_veneer_|poly_haven_studio-).+\.(jpg|hdr)$/.test(name))
          .map((name) => ({
            tag: "link",
            attrs: {
              rel: "preload",
              as: name.endsWith(".hdr") ? "fetch" : "image",
              crossorigin: "anonymous",
              href: "./" + name,
            },
            injectTo: "head" as const,
          }));
      },
    },
  ],
});
