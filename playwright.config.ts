import { defineConfig } from "@playwright/test";

// Different ports, so that both can run at the same time.
const port = process.env.SAFARI ? 2585 : 2581;

export default defineConfig({
  testDir: "tests",
  fullyParallel: true,
  workers: 4,
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    viewport: { width: 1280, height: 800 },
  },
  projects: process.env.SAFARI
    // The engine of iPhones and iPads. It has to be installed first: npx playwright install --with-deps webkit
    ? [{ name: "safari", use: { browserName: "webkit" } }]
    // The Chrome that is already installed, so no browser needs downloading.
    : [{ name: "chrome", use: { channel: "chrome" } }],
  webServer: { command: "node --import tsx tests/server.ts", env: { PORT: String(port) }, port },
});
