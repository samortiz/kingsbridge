import { existsSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import { hashPassword, MAX_PASSWORD, MIN_PASSWORD, newToken } from "./auth.ts";
import { databasePath, openDatabase } from "./db.ts";
import { Store } from "./store.ts";

// Gives a player a new password: npm run reset-password -- <name>. Works while the server is running.

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

const name = process.argv[2] ?? fail("Give the player's name: npm run reset-password -- <name>");
// Otherwise a mistyped path would make a new, empty database.
if (!existsSync(databasePath)) fail(`There is no database at ${databasePath}`);
const db = openDatabase(databasePath);
const store = new Store(db);
const user = store.findLogin(name) ?? fail(`There is no player called ${name}`);

const terminal = createInterface({ input: process.stdin, output: process.stdout });
const typed = await terminal.question(`New password for ${user.name} (press Enter to have one made): `);
terminal.close();
if (typed && (typed.length < MIN_PASSWORD || typed.length > MAX_PASSWORD)) fail(`Passwords have ${MIN_PASSWORD} to ${MAX_PASSWORD} characters. Nothing was changed`);
const password = typed || newToken().slice(0, 12);
store.setPassword(user.id, await hashPassword(password));
db.close();
console.log(`${user.name} can now sign in with ${typed ? "the new password" : password}, and is signed out everywhere else.`);
