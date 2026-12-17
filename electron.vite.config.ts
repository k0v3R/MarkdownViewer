import { defineConfig, externalizeDepsPlugin } from "electron-vite";
import react from "@vitejs/plugin-react";
import type { Plugin } from "vite";
import { resolve } from "node:path";

/**
 * KaTeX ships a woff2 + woff + ttf triplet per font; Chromium only ever uses
 * the woff2 one. Strip the other two sources from each @font-face so Vite
 * emits ~20 font files instead of 59.
 */
function katexWoff2Only(): Plugin {
  return {
    name: "katex-woff2-only",
    // "pre": run before vite:css compiles the stylesheet into a JS module —
    // the rewrite must see the raw CSS, not its escaped JS embedding.
    enforce: "pre",
    transform(code, id) {
      if (!id.replace(/\\/g, "/").includes("katex/dist/katex.min.css")) {
        return null;
      }
      const rewritten = code.replace(
        /src:url\(([^)]+\.woff2)\)\s*format\("woff2"\)(?:,\s*url\([^)]+\)\s*format\("(?:woff|truetype|opentype)"\))+/g,
        'src:url($1) format("woff2")',
      );
      return rewritten === code ? null : { code: rewritten, map: null };
    },
  };
}

export default defineConfig({
  main: {
    plugins: [externalizeDepsPlugin()],
    resolve: {
      alias: { "@shared": resolve(__dirname, "shared") },
    },
    build: {
      rollupOptions: {
        input: { index: resolve(__dirname, "electron/main/index.ts") },
      },
    },
  },
  preload: {
    plugins: [externalizeDepsPlugin()],
    resolve: {
      alias: { "@shared": resolve(__dirname, "shared") },
    },
    build: {
      rollupOptions: {
        input: { index: resolve(__dirname, "electron/preload/index.ts") },
      },
    },
  },
  renderer: {
    root: "src",
    resolve: {
      alias: { "@shared": resolve(__dirname, "shared") },
    },
    plugins: [react(), katexWoff2Only()],
    build: {
      rollupOptions: {
        input: { index: resolve(__dirname, "src/index.html") },
      },
    },
  },
});
