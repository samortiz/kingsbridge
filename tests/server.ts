import { fileURLToPath } from "node:url";
import { createGameServer } from "../server/src/app.ts";
import { openDatabase } from "../server/src/db.ts";

// The real server, with an empty database that disappears afterwards and room for many test players.
const server = createGameServer({
  clientDir: fileURLToPath(new URL("../client/dist", import.meta.url)),
  db: openDatabase(":memory:"),
  settings: { maxRegistrations: 10_000, messageRate: 1000 },
});
server.http.listen(Number(process.env.PORT), "127.0.0.1");
