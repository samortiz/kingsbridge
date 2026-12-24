import { defineConfig } from "@playwright/test";

const port = 2581;

export default defineConfig({
  testDir: "tests",
  fullyParallel: true,
  workers: 4,
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    // The Chrome that is already installed, so no browser needs downloading.
    channel: "chrome",
    viewport: { width: 1280, height: 800 },
  },
  webServer: { command: "node --import tsx tests/server.ts", env: { PORT: String(port) }, port },
});
