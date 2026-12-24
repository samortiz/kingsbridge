import { mkdirSync, readdirSync, renameSync, rmSync } from "node:fs";
import { join } from "node:path";
import { backup, type DatabaseSync } from "node:sqlite";

const DAY = 24 * 3600_000;
const NAME = /^kingsbridge-\d{4}-\d\d-\d\d\.sqlite$/;

/** Copies the database while it is in use. Keeps one copy per day, for the last `keep` days it ran. */
export async function backUp(db: DatabaseSync, dir: string, keep = 14, now = new Date()): Promise<string> {
  mkdirSync(dir, { recursive: true });
  const path = join(dir, `kingsbridge-${now.toISOString().slice(0, 10)}.sqlite`);
  // Finished under another name first, so a copy that was cut short never replaces a good one.
  await backup(db, `${path}.part`);
  renameSync(`${path}.part`, path);
  for (const old of readdirSync(dir).filter((name) => NAME.test(name)).sort().slice(0, -keep)) rmSync(join(dir, old));
  return path;
}

/** Backs up now and then once a day. Problems are reported, but never stop the game. */
export function backUpDaily(db: DatabaseSync, dir: string): void {
  const run = () => void backUp(db, dir).catch((error) => console.error("The backup failed:", error));
  run();
  setInterval(run, DAY).unref();
}
