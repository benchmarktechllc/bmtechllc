import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// BASE_PREFIX is "" locally and "/bmtech-ab-variants" on GitHub Pages.
// One bundle serves all three variants at <prefix>/a/, <prefix>/b/, <prefix>/c/.
const prefix = (process.env.BASE_PREFIX ?? "").replace(/\/$/, "");

export default defineConfig({
  base: `${prefix}/`,
  plugins: [react()],
  server: { port: 5180, strictPort: true },
  build: { outDir: "dist", sourcemap: false },
});
