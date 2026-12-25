import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";

/** The database of the real game. Tests open their own. */
export const databasePath = process.env.DATABASE ?? fileURLToPath(new URL("../../data/kingsbridge.sqlite", import.meta.url));

/** Each entry upgrades the database by one version. Only ever add to the end. */
const MIGRATIONS = [
  `
  CREATE TABLE users (
    id INTEGER PRIMARY KEY,
    username TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    coins INTEGER NOT NULL DEFAULT 0 CHECK (coins >= 0),
    starter TEXT,
    hidden INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL
  ) STRICT;

  CREATE TABLE sessions (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL
  ) STRICT, WITHOUT ROWID;

  CREATE TABLE collection (
    user_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    card_id TEXT NOT NULL,
    count INTEGER NOT NULL CHECK (count > 0),
    PRIMARY KEY (user_id, card_id)
  ) STRICT, WITHOUT ROWID;

  CREATE TABLE decks (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    cards TEXT NOT NULL,
    updated_at INTEGER NOT NULL
  ) STRICT;
  CREATE INDEX decks_by_user ON decks (user_id);

  -- setup holds the seats, decks and seed. With the actions, it replays the whole match.
  CREATE TABLE matches (
    id TEXT PRIMARY KEY,
    player_a INTEGER REFERENCES users (id) ON DELETE SET NULL,
    player_b INTEGER REFERENCES users (id) ON DELETE SET NULL,
    setup TEXT NOT NULL,
    started_at INTEGER NOT NULL,
    ended_at INTEGER,
    winner TEXT,
    reason TEXT
  ) STRICT, WITHOUT ROWID;
  CREATE INDEX open_matches ON matches (id) WHERE ended_at IS NULL;

  CREATE TABLE match_actions (
    match_id TEXT NOT NULL REFERENCES matches (id) ON DELETE CASCADE,
    n INTEGER NOT NULL,
    player TEXT NOT NULL,
    action TEXT NOT NULL,
    PRIMARY KEY (match_id, n)
  ) STRICT, WITHOUT ROWID;

  -- Every change of coins. A match can pay a player only once.
  CREATE TABLE ledger (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    change INTEGER NOT NULL,
    reason TEXT NOT NULL,
    match_id TEXT,
    created_at INTEGER NOT NULL,
    UNIQUE (user_id, match_id)
  ) STRICT;
  `,
  `
  CREATE TABLE ladder_wins (
    user_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    opponent TEXT NOT NULL,
    won_at INTEGER NOT NULL,
    PRIMARY KEY (user_id, opponent)
  ) STRICT, WITHOUT ROWID;
  `,
  // No Type resources and the skeleton cards left the game. In decks, the most used basic resource takes their place,
  // so that complete decks stay complete. Owned cards are paid back at their full price.
  `
  UPDATE decks SET cards = (
    SELECT json_group_array(CASE WHEN value IN ('no-type', 'necromancer', 'skeleton-army') THEN coalesce((
      SELECT value FROM json_each(decks.cards) WHERE value IN ('fire', 'water', 'food', 'electric')
      GROUP BY value ORDER BY count(*) DESC, value LIMIT 1
    ), 'fire') ELSE value END)
    FROM json_each(decks.cards)
  )
  WHERE EXISTS (SELECT 1 FROM json_each(decks.cards) WHERE value IN ('no-type', 'necromancer', 'skeleton-army'));

  INSERT INTO ledger (user_id, change, reason, created_at)
    SELECT user_id, 250 * count, 'removed ' || card_id, unixepoch() * 1000 FROM collection WHERE card_id IN ('necromancer', 'skeleton-army');
  UPDATE users SET coins = coins + (
    SELECT coalesce(sum(250 * count), 0) FROM collection WHERE user_id = users.id AND card_id IN ('necromancer', 'skeleton-army')
  );
  DELETE FROM collection WHERE card_id IN ('necromancer', 'skeleton-army');
  `,
];

/** Opens the database, creating or upgrading it as needed. */
export function openDatabase(path: string): DatabaseSync {
  if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec("PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 3000;");
  const { user_version: version } = db.prepare("PRAGMA user_version").get() as { user_version: number };
  if (version > MIGRATIONS.length) throw new Error("The database was made by a newer version of the game");
  MIGRATIONS.slice(version).forEach((sql, i) => {
    transaction(db, () => db.exec(`${sql}; PRAGMA user_version = ${version + i + 1}`));
  });
  return db;
}

/** Runs everything or nothing. */
export function transaction<T>(db: DatabaseSync, work: () => T): T {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = work();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
