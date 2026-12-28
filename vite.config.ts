import { defineConfig } from "vite";

// Let the browser discover the four large maps as it parses the entry page.
// The standalone build inlines its maps and has no matching bundle entries.
export default defineConfig(({ mode }) => ({
  base: "./",
  build: {
    // Keep the stable renderer in the browser cache across game and dialogue
    // updates. Both engine files are preloaded by Vite on the first visit.
    rolldownOptions: {
      output: {
        codeSplitting: mode === "standalone" ? false : {
          includeDependenciesRecursively: false,
          groups: [
            { name: "field-scenes", test: /\/src\/scenarios\// },
            { name: "three-core", test: /\/three\/build\/three\.core\.js$/ },
            { name: "three-webgl", test: /\/three\/build\/three\.module\.js$/ },
          ],
        },
      },
    },
  },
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
}));
