import { afterAll, beforeAll, expect, test } from "vitest";
import { countOwnable, DECK_PRICE, findDeckProblemsFor, getCard, rarityOf, sellPrice, STARTER_DECKS, type OpenedCard, type StarterName } from "@kingsbridge/shared";
import type { MatchSetup } from "../src/store.ts";
import { request, startServer, TestPlayer, type TestServer } from "./helpers.ts";

let server: TestServer;
beforeAll(async () => {
  server = await startServer();
});
afterAll(() => server.close());

const setup = (id: string, a: TestPlayer, b: TestPlayer | null): MatchSetup => ({
  id, seed: id, bot: b ? null : "easy",
  seats: {
    A: { user: a.me.id, name: a.me.name, deck: [...STARTER_DECKS.fire] },
    B: { user: b?.me.id ?? null, name: "B", deck: [...STARTER_DECKS.fire] },
  },
});
const coinsOf = ({ me }: TestPlayer) => server.store.me(me.id).coins;
/** The ledger must always add up to the coins. */
const ledgerOf = ({ me }: TestPlayer) =>
  (server.store.db.prepare("SELECT coalesce(sum(change), 0) AS total FROM ledger WHERE user_id = ?").get(me.id) as { total: number }).total;

function earn(player: TestPlayer, wins: number): void {
  for (let i = 0; i < wins; i++) {
    const match = setup(`${player.me.name}-${i}`, player, null);
    server.store.addMatch(match);
    server.store.endMatch(match, "A", "king", 5);
  }
}

test("a match pays both players, once", async () => {
  const [ann, ben] = [await TestPlayer.join(server.url, "Ann"), await TestPlayer.join(server.url, "Ben")];
  const match = setup("m1", ann, ben);
  server.store.addMatch(match);
  expect(server.store.endMatch(match, "B", "king", 8)).toEqual({ A: 40, B: 100 });
  expect(server.store.endMatch(match, "B", "king", 8)).toEqual({ A: 0, B: 0 });
  expect([coinsOf(ann), coinsOf(ben)]).toEqual([40, 100]);
  // Even writing to the ledger directly can't pay twice.
  expect(() => server.store.db.prepare("INSERT INTO ledger (user_id, change, reason, match_id, created_at) VALUES (?, 1, 'x', 'm1', 0)").run(ann.me.id)).toThrow("UNIQUE");
});

test("giving up at once over the network pays nobody", async () => {
  const [cas, dee] = [await TestPlayer.join(server.url, "Cas"), await TestPlayer.join(server.url, "Dee")];
  cas.send({ type: "createRoom", deck: cas.deck });
  const { room } = await cas.lobby(({ room }) => room);
  dee.send({ type: "joinRoom", code: room, deck: dee.deck });
  await cas.match();
  await dee.match();
  cas.act({ type: "concede" });
  expect((await dee.match(({ result }) => result)).result).toMatchObject({ reason: "concede", coins: 0 });
  expect([coinsOf(cas), coinsOf(dee)]).toEqual([0, 0]);
});

test("packs cost coins and give cards", async () => {
  const eli = await TestPlayer.join(server.url, "Eli");
  const buy = () => request(server.url, "POST", "/api/shop/pack", {}, eli.cookie);
  expect((await buy()).status).toBe(409);
  earn(eli, 4); // 120 coins
  const before = server.store.me(eli.me.id).collection;
  const { body } = await buy();
  const cards = body.cards as OpenedCard[];
  expect(cards).toHaveLength(5);
  const { collection, coins } = server.store.me(eli.me.id);
  const total = (counts: Readonly<Record<string, number>>) => Object.values(counts).reduce((a, b) => a + b, 0);
  const extras = cards.filter((card) => card.coins > 0);
  expect(total(collection) - total(before)).toBe(5 - extras.length);
  expect(coins).toBe(20 + extras.reduce((sum, card) => sum + card.coins, 0));
  expect(ledgerOf(eli)).toBe(coins);
});

test("single cards have a price and a limit, and coins never go below zero", async () => {
  const fay = await TestPlayer.join(server.url, "Fay");
  const buy = (card: unknown) => request(server.url, "POST", "/api/shop/card", { card }, fay.cookie);
  earn(fay, 4); // 120 coins
  // Many at once: only as many as the coins allow.
  const replies = await Promise.all(Array.from({ length: 8 }, () => buy("dace")));
  expect(replies.filter(({ status }) => status === 200)).toHaveLength(3);
  expect(coinsOf(fay)).toBe(0);
  expect(server.store.me(fay.me.id).collection.dace).toBe(3);
  expect(ledgerOf(fay)).toBe(0);
  expect((await buy("dace")).body.error).toContain("already have 3");
  for (const bad of ["fire", "unicorn", 7, null]) expect((await buy(bad)).status).toBe(400);
  expect((await buy("phoenix")).body.error).toBe("That costs 250 coins, and you have 0");
});

test("beating a strong deck pays more, and an older match pays as before", async () => {
  const pam = await TestPlayer.join(server.url, "Pam");
  const win = (id: string, more: Partial<MatchSetup>) => {
    const match = { ...setup(id, pam, null), bot: "hard" as const, ...more };
    server.store.addMatch(match);
    return server.store.endMatch(match, "A", "king", 5).A;
  };
  expect([win("pam-1", { botDeck: "strong" }), win("pam-2", { botDeck: "starter" }), win("pam-3", {})]).toEqual([110, 80, 80]);
  expect(ledgerOf(pam)).toBe(270);
});

test("cards can be sold, as long as a complete deck is left", async () => {
  const gil = await TestPlayer.join(server.url, "Gil", "fire");
  const sell = (card: unknown) => request(server.url, "POST", "/api/shop/sell", { card }, gil.cookie);
  // The starter deck is the only one, and needs every card.
  expect((await sell("fire-ball")).body.error).toContain("without a complete deck");
  for (const bad of ["fire", "unicorn", 7]) expect((await sell(bad)).status).toBe(400);
  expect((await sell("matchstick")).body.error).toBe("You don't have that card");

  const other = STARTER_DECKS.fire.map((id) => (id === "fire-ball" || id === "boost" ? "fire" : id));
  await request(server.url, "POST", "/api/decks", { name: "No fire balls", cards: other }, gil.cookie);
  expect((await sell("fire-ball")).body).toMatchObject({ coins: 10, collection: { "fire-ball": 2 } });
  expect((await sell("boost")).body.collection).not.toHaveProperty("boost");
  // The starter deck stays, but can't be used, and the other one now needs its cards.
  expect(await gil.refusal({ type: "createRoom", deck: gil.deck })).toContain("you own 2");
  expect((await sell("lava-lump")).status).toBe(409);
  // Many at once: only the copies there are.
  const replies = await Promise.all(Array.from({ length: 5 }, () => sell("fire-ball")));
  expect(replies.filter(({ status }) => status === 200)).toHaveLength(2);
  expect(coinsOf(gil)).toBe(40);
  expect(ledgerOf(gil)).toBe(40);
});

test("a starter deck of another type is cheaper, for players with few cards of it", async () => {
  const hal = await TestPlayer.join(server.url, "Hal", "fire");
  const buy = (name: unknown) => request(server.url, "POST", "/api/shop/deck", { name }, hal.cookie);
  expect((await buy("water")).body.error).toBe("That costs 600 coins, and you have 0");
  for (const bad of ["unicorn", "toString", 7, null]) expect((await buy(bad)).status).toBe(400);
  earn(hal, 41); // 1230 coins
  expect((await buy("fire")).status).toBe(409);
  server.store.addCards(hal.me.id, { dace: 3, trout: 2 });
  // Many at once: only one is sold, because then there are too many water cards.
  const replies = await Promise.all(Array.from({ length: 4 }, () => buy("water")));
  expect(replies.filter(({ status }) => status === 200)).toHaveLength(1);
  const { collection, decks, coins } = server.store.me(hal.me.id);
  // Only what was missing: 3 Dace and 3 Grunts were there already.
  expect(collection).toMatchObject({ dace: 3, trout: 3, grunt: 3, soldier: 3, "water-x2": 2, "fire-ball": 3 });
  expect(decks.map(({ name }) => name)).toEqual(["Fire starter", "Water starter"]);
  expect(findDeckProblemsFor(decks[1]!.cards, collection)).toEqual([]);
  expect(coins).toBe(630);
  expect(ledgerOf(hal)).toBe(630);

  // Six cards of a type are too many.
  server.store.addCards(hal.me.id, { fox: 3, furry: 3 });
  expect((await buy("food")).body.error).toContain("at most 5 food cards");
  expect(coinsOf(hal)).toBe(630);
});

test("a starter deck costs more than its cards sell for", () => {
  for (const name of Object.keys(STARTER_DECKS) as StarterName[]) {
    const worth = Object.entries(countOwnable(STARTER_DECKS[name])).reduce((sum, [id, count]) => sum + count * sellPrice(rarityOf(getCard(id))!), 0);
    expect(worth, name).toBeLessThan(DECK_PRICE);
  }
});
