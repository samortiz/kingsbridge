import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, expect, test } from "vitest";
import { createApp } from "../src/app.ts";

let dir: string;
let server: Server;
let url: string;

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), "last-liege-"));
  writeFileSync(join(dir, "index.html"), "<title>client page</title>");
  await new Promise<void>((resolve) => {
    server = createApp(dir).listen(0, "127.0.0.1", () => resolve());
  });
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  await new Promise((resolve) => server.close(resolve));
  rmSync(dir, { recursive: true });
});

test("reports health", async () => {
  const res = await fetch(`${url}/api/health`);
  expect(await res.json()).toEqual({ ok: true, game: "Last Liege" });
});

test.each(["/", "/decks"])("serves the client at %s", async (path) => {
  const res = await fetch(url + path, { headers: { accept: "text/html" } });
  expect(res.status).toBe(200);
  expect(await res.text()).toContain("client page");
});

test.each(["/api/nothing", "/missing.js"])("answers 404 for %s", async (path) => {
  expect((await fetch(url + path)).status).toBe(404);
});
