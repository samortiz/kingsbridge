import { mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { backUp } from "../src/backup.ts";
import { openDatabase } from "../src/db.ts";
import { Store } from "../src/store.ts";

test("backups can be opened, and only the newest are kept", async () => {
  const dir = mkdtempSync(join(tmpdir(), "kingsbridge-"));
  const db = openDatabase(join(dir, "game.sqlite"));
  new Store(db).createUser("Ann", "hash");
  const backups = join(dir, "backups");
  let last = "";
  for (let day = 1; day <= 5; day++) last = await backUp(db, backups, 3, new Date(Date.UTC(2027, 0, day)));
  writeFileSync(join(backups, "mine.txt"), "not a backup");
  await backUp(db, backups, 3, new Date(Date.UTC(2027, 0, 5)));
  expect(readdirSync(backups).sort()).toEqual(["kingsbridge-2027-01-03.sqlite", "kingsbridge-2027-01-04.sqlite", "kingsbridge-2027-01-05.sqlite", "mine.txt"]);
  const copy = openDatabase(last);
  expect(new Store(copy).findLogin("ann")?.name).toBe("Ann");
  copy.close();
  db.close();
  rmSync(dir, { recursive: true });
});
