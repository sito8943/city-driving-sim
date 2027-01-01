import { fileURLToPath, URL } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

import { driveLogPlugin } from "./tools/driveLogPlugin";

export default defineConfig({
  plugins: [react(), tailwindcss(), driveLogPlugin()],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  // They change while you drive: the page must not reload
  server: {
    watch: {
      ignored: ["**/logs/**", "**/car-flags.json", "**/game-config.json"],
    },
  },
  // The physics engine ships its WebAssembly inside the script
  build: { chunkSizeWarningLimit: 5500 },
});
