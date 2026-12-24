import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { GAME_NAME } from "@last-liege/shared";
import { createGameServer } from "./app.ts";
import { backUpDaily } from "./backup.ts";
import { openDatabase } from "./db.ts";

const pathTo = (path: string) => fileURLToPath(new URL(`../../${path}`, import.meta.url));

const port = Number(process.env.PORT ?? 2580);
// Local only by default; `npm run lan` opens it to the network.
const host = process.env.HOST ?? "127.0.0.1";
const database = process.env.DATABASE ?? pathTo("data/last-liege.sqlite");
const db = openDatabase(database);
const server = createGameServer({
  clientDir: pathTo("client/dist"),
  db,
  settings: { inviteCode: process.env.INVITE_CODE ?? "" },
});

server.http.on("error", (error) => {
  console.error(`Could not start: ${error.message}`);
  process.exit(1);
});
server.http.listen(port, host, () => {
  console.log(`${GAME_NAME} is running at http://${host}:${port}`);
  // Only once it runs: a second copy started by mistake shouldn't touch the backups.
  if (database !== ":memory:") backUpDaily(db, join(dirname(database), "backups"));
});

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => {
    void server.close().then(() => {
      db.close();
      process.exit(0);
    });
  });
}
