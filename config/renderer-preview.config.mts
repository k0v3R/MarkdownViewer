import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";

// Standalone renderer preview in a plain browser (no Electron):
//   npm run dev:renderer  ->  http://localhost:5173
// The app runs in "browser preview" mode with a sample document,
// handy for side-by-side comparison against the ZCode viewer.
export default defineConfig({
  root: "src",
  resolve: {
    alias: { "@shared": resolve(import.meta.dirname, "..", "shared") },
  },
  plugins: [react()],
  server: { port: 5173 },
});
