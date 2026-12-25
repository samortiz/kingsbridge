import { mkdtempSync, rmSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, test } from "vitest";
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
  expect(new DatabaseSync(path).prepare("PRAGMA user_version").get()).toEqual({ user_version: 2 });
  rmSync(dir, { recursive: true });
});
