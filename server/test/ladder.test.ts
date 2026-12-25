import { mkdtempSync, rmSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, test, vi } from "vitest";
import { LADDER, REWARDS, STARTER_DECKS } from "@kingsbridge/shared";
import { openDatabase } from "../src/db.ts";
import type { MatchSetup } from "../src/store.ts";
import { Store } from "../src/store.ts";
import { startServer, TestPlayer, type TestServer } from "./helpers.ts";

let server: TestServer | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

const [gates, keepers] = LADDER as [typeof LADDER[number], typeof LADDER[number]];

/** Ends a ladder match without playing it. */
function finish({ store }: { store: Store }, user: { id: number; name: string }, opponent: string, winner: "A" | "B", round = 6): number {
  const { level } = LADDER.find(({ opponents }) => opponents.some(({ id }) => id === opponent)) ?? gates;
  const id = `${user.name}-${opponent}-${Math.random()}`;
  const setup: MatchSetup = {
    id, seed: id, bot: level, botDeck: level === "easy" ? "starter" : "strong", ladder: opponent,
    seats: { A: { user: user.id, name: user.name, deck: [...STARTER_DECKS.fire] }, B: { user: null, name: "B", deck: [...STARTER_DECKS.fire] } },
  };
  store.addMatch(setup);
  return store.endMatch(setup, winner, "king", round).A;
}

test("only the first win against an opponent pays the full reward", async () => {
  server = await startServer();
  const { me } = await TestPlayer.join(server.url, "Ann");
  expect(me.ladder).toEqual([]);
  expect(finish(server, me, "cinder", "B")).toBe(REWARDS.computer.loss);
  expect(server.store.me(me.id).ladder).toEqual([]);
  // Even a very quick win counts.
  expect(finish(server, me, "cinder", "A", 2)).toBe(gates.reward);
  expect(finish(server, me, "cinder", "A")).toBe(REWARDS.computer.easy.starter);
  // Someone who has left the ladder since the match began.
  expect(finish(server, me, "retired", "A")).toBe(REWARDS.computer.easy.starter);
  expect(server.store.me(me.id).ladder).toEqual(["cinder"]);
  const { total } = server.store.db.prepare("SELECT sum(change) AS total FROM ledger WHERE user_id = ?").get(me.id) as { total: number };
  expect(server.store.me(me.id).coins).toBe(total);
});

test("a tier can be played once everyone before it is beaten", async () => {
  server = await startServer();
  const ben = await TestPlayer.join(server.url, "Ben");
  const next = keepers.opponents[0]!;
  const fight = (opponent: string) => ({ type: "playLadder", deck: ben.deck, opponent });
  expect(await ben.refusal(fight(next.id))).toBe("Beat everyone before them first");
  expect(await ben.refusal(fight("nobody"))).toBe("There is no such opponent");
  for (const { id } of gates.opponents) finish(server, ben.me, id, "A");
  ben.send(fight(next.id));
  const { id, names } = await ben.match();
  expect(ben.last("match")).toMatchObject({ bot: keepers.level, ladder: next.id });
  expect(Object.values(names)).toContain(next.name);
  expect(server.store.openMatches()[0]!.setup.seats.B.deck).toEqual(next.deck);
  expect(await ben.refusal(fight(next.id))).toBe("Finish your current match first");

  ben.act({ type: "concede" });
  expect((await ben.match(({ result }) => result)).result!.coins).toBe(0);
  ben.send({ type: "rematch" });
  expect(await ben.match((message) => message.id !== id)).toMatchObject({ ladder: next.id });
});

test("a database from before the ladder is upgraded and keeps its players", () => {
  const dir = mkdtempSync(join(tmpdir(), "kingsbridge-"));
  const path = join(dir, "game.sqlite");
  const first = openDatabase(path);
  const user = new Store(first).createUser("Ann", "hash")!;
  first.exec("DROP TABLE ladder_wins; PRAGMA user_version = 1");
  first.close();
  const db = openDatabase(path);
  const store = new Store(db);
  expect(store.me(user.id)).toMatchObject({ name: "Ann", ladder: [] });
  finish({ store }, user, "brook", "A");
  expect(store.ladderWins(user.id)).toEqual(["brook"]);
  db.close();
  expect(new DatabaseSync(path).prepare("PRAGMA user_version").get()).toEqual({ user_version: 3 });
  rmSync(dir, { recursive: true });
});

test("removed cards leave decks and collections, and are paid back", async () => {
  const dir = mkdtempSync(join(tmpdir(), "kingsbridge-"));
  const path = join(dir, "game.sqlite");
  const first = openDatabase(path);
  const [ann, ben] = ["Ann", "Ben"].map((name) => new Store(first).createUser(name, "hash")!);
  const old = [...Array<string>(20).fill("water"), "fire", "no-type", "no-type", "skeleton-army", "grunt"];
  const add = first.prepare("INSERT INTO decks (user_id, name, cards, updated_at) VALUES (?, ?, ?, 0)");
  add.run(ann!.id, "Old", JSON.stringify(old));
  add.run(ben!.id, "Fine", JSON.stringify(["food", "grunt"]));
  first.exec(`INSERT INTO collection VALUES (${ann!.id}, 'necromancer', 2), (${ann!.id}, 'skeleton-army', 1), (${ann!.id}, 'grunt', 3), (${ben!.id}, 'grunt', 1)`);
  first.exec("PRAGMA user_version = 2");
  // A match that was being played with these cards.
  const setup = {
    id: "old", seed: "old", bot: null,
    seats: { A: { user: ann!.id, name: "Ann", deck: old }, B: { user: ben!.id, name: "Ben", deck: old } },
  };
  first.prepare("INSERT INTO matches (id, player_a, player_b, setup, started_at) VALUES ('old', ?, ?, ?, 0)").run(ann!.id, ben!.id, JSON.stringify(setup));
  first.close();

  const db = openDatabase(path);
  const store = new Store(db);
  expect(store.me(ann!.id)).toMatchObject({ coins: 750, collection: { grunt: 3 }, decks: [{ cards: [...Array<string>(20).fill("water"), "fire", "water", "water", "water", "grunt"] }] });
  expect(store.me(ben!.id)).toMatchObject({ coins: 0, collection: { grunt: 1 }, decks: [{ cards: ["food", "grunt"] }] });
  expect(store.me(ann!.id)!.collection).toEqual({ grunt: 3 });
  // The server still starts, and gives up on that match.
  const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
  db.close();
  server = await startServer({ path });
  expect(log).toHaveBeenCalledWith(expect.stringContaining("Could not continue match old"));
  log.mockRestore();
  expect(server.store.openMatches()).toEqual([]);
  rmSync(dir, { recursive: true });
});
