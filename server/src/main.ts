import { fileURLToPath } from "node:url";
import { GAME_NAME } from "@last-liege/shared";
import { createApp } from "./app.ts";

const port = Number(process.env.PORT ?? 2580);
// Local only by default; `npm run lan` opens it to the network.
const host = process.env.HOST ?? "127.0.0.1";
const clientDir = fileURLToPath(new URL("../../client/dist", import.meta.url));

createApp(clientDir).listen(port, host, (error) => {
  if (error) {
    console.error(`Could not start: ${error.message}`);
    process.exit(1);
  }
  console.log(`${GAME_NAME} is running at http://${host}:${port}`);
});
