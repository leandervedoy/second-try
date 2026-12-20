import { resolve } from "node:path";
import { defineConfig } from "vite";

import { apiContractPlugin } from "./scripts/api-contract";

// Expo owns every screen. Vite only builds the API for the Node server.
export default defineConfig({
  plugins: [apiContractPlugin()],
  publicDir: false,
  resolve: { alias: { "@": resolve(import.meta.dirname, "src") } },
  build: {
    ssr: "src/server.ts",
    outDir: "dist/api",
    target: "node24",
  },
});
