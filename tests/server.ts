import { fileURLToPath } from "node:url";
import { createGameServer } from "../server/src/app.ts";
import { openDatabase } from "../server/src/db.ts";

// The real server, with an empty database that disappears afterwards and room for many test players.
const db = openDatabase(":memory:");
// Something to spend in the shop.
db.exec("CREATE TRIGGER gift AFTER INSERT ON users BEGIN UPDATE users SET coins = 300 WHERE id = new.id; END");
const server = createGameServer({
  clientDir: fileURLToPath(new URL("../client/dist", import.meta.url)),
  db,
  settings: { maxRegistrations: 10_000, messageRate: 1000, botDelay: 0 },
});
server.http.listen(Number(process.env.PORT), "127.0.0.1");
