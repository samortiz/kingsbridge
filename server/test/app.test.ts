import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, expect, test } from "vitest";
import { startServer, type TestServer } from "./helpers.ts";

let dir: string;
let server: TestServer;

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), "kingsbridge-"));
  writeFileSync(join(dir, "index.html"), "<title>client page</title>");
  server = await startServer({ clientDir: dir });
});

afterAll(async () => {
  await server.close();
  rmSync(dir, { recursive: true });
});

test("reports health", async () => {
  const res = await fetch(`${server.url}/api/health`);
  expect(await res.json()).toEqual({ ok: true, game: "KingsBridge" });
});

test.each(["/", "/decks", "/join/ABCDE"])("serves the client at %s", async (path) => {
  const res = await fetch(server.url + path, { headers: { accept: "text/html" } });
  expect(res.status).toBe(200);
  expect(await res.text()).toContain("client page");
});

test.each(["/api/nothing", "/missing.js"])("answers 404 for %s", async (path) => {
  expect((await fetch(server.url + path)).status).toBe(404);
});
