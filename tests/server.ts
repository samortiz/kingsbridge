import { cpSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "vite";
import { createGameServer } from "../server/src/app.ts";
import { openDatabase } from "../server/src/db.ts";

const folder = (path: string) => fileURLToPath(new URL(path, import.meta.url));

// The built game, and next to it a page that only the tests use (board/main.tsx).
const site = folder("board/dist");
rmSync(site, { recursive: true, force: true });
cpSync(folder("../client/dist"), site, { recursive: true });
await build({ root: folder("board"), base: "/board/", publicDir: false, logLevel: "warn", build: { target: "es2022", outDir: `${site}/board` } });

// The real server, with an empty database that disappears afterwards and room for many test players.
const db = openDatabase(":memory:");
// Something to spend in the shop. Players called Rich can buy a deck too.
db.exec("CREATE TRIGGER gift AFTER INSERT ON users BEGIN UPDATE users SET coins = iif(new.username LIKE 'Rich%', 700, 300) WHERE id = new.id; END");
const server = createGameServer({
  clientDir: site,
  db,
  settings: { maxRegistrations: 10_000, messageRate: 1000, botDelay: 0 },
});
server.http.listen(Number(process.env.PORT), "127.0.0.1");
