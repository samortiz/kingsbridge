import { defineConfig } from "vite";

const server = "127.0.0.1:2580";

export default defineConfig({
  build: { target: "es2022" },
  server: {
    port: 5280,
    strictPort: true,
    proxy: {
      "/api": `http://${server}`,
      "/ws": { target: `ws://${server}`, ws: true },
    },
  },
});
