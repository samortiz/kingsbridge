import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, test } from "vitest";
import type { Action } from "@kingsbridge/shared";
import type { Settings } from "../src/settings.ts";
import { inTurn, startMatch, startServer, TestPlayer, type TestServer } from "./helpers.ts";

let server: TestServer;
afterEach(() => server.close());
const start = async (settings: Partial<Settings> = {}) => (server = await startServer({ settings }));

/** Plays random moves, mostly attacks and moves, until the match ends. */
async function playOut(players: [TestPlayer, TestPlayer]): Promise<void> {
  for (let turn = 0; turn < 3000; turn++) {
    const [now, other] = inTurn(players);
    const message = now.last("match")!;
    if (message.result) return;
    const { legal, version } = message;
    const useful = legal.filter(({ type }) => type !== "draw");
    const list: Action[] = useful.length > 0 && Math.random() < 0.85 ? useful : legal;
    now.act(list[Math.floor(Math.random() * list.length)]!);
    await Promise.all([now, other].map((player) => player.match((next) => next.version > version)));
  }
  throw new Error("The match didn't end");
}

test("two players finish a match by room code, and play again", async () => {
  await start();
  const players = await startMatch(server.url);
  const [ann, ben] = players;
  expect(ann.last("match")).toMatchObject({ names: { A: "Ann", B: "Ben" }, view: { you: "A" }, version: 0 });
  expect(ben.last("match")).toMatchObject({ view: { you: "B" } });
  await playOut(players);
  const { result, view } = ann.last("match")!;
  expect(view.winner).not.toBeNull();
  expect(result).toMatchObject({ reason: "king", opponentLeft: false });

  const { id } = ann.last("match")!;
  ann.send({ type: "rematch" });
  await ben.match(({ result }) => result?.rematch.A);
  ben.send({ type: "rematch" });
  await Promise.all(players.map((player) => player.match((next) => next.id !== id && next.version === 0 && next.fresh)));
}, 30_000);

test("nothing sent to a player names a card that is hidden from them", async () => {
  await start();
  const players = await startMatch(server.url);
  await playOut(players);
  for (const [player, opponent] of [players, [...players].reverse()] as [TestPlayer, TestPlayer][]) {
    const theirs = opponent.messages.filter((message) => message.type === "match");
    let checked = 0;
    for (const message of player.messages) {
      if (message.type !== "match") continue;
      // The opponent's own message for the same position says what was in their hand.
      const hidden = theirs.find(({ id, version }) => id === message.id && version === message.version)!.view.hand;
      const text = JSON.stringify(message);
      for (const { id } of hidden) {
        expect(text).not.toContain(`{"id":${id},"cardId"`);
        checked++;
      }
      expect(Object.keys(message.view.opponent).sort()).toEqual([
        "deckCount", "destroyed", "discard", "drawCount", "handCount", "hasDrawn", "kingHp", "kingStatuses", "resourceDeckCount", "resources",
      ]);
      expect(Object.keys(message.view.me)).not.toContain("deck");
      for (const event of message.events) {
        if ("cards" in event && event.type !== "resourcesTapped" && event.type !== "resourcesUntapped") {
          expect(event).toMatchObject({ player: message.view.you });
        }
      }
    }
    expect(checked).toBeGreaterThan(100);
  }
}, 30_000);

test("a returning player gets the match back", async () => {
  await start();
  const players = await startMatch(server.url);
  const [now, other] = inTurn(players);
  now.act({ type: "draw" });
  await other.match(({ version }) => version === 1);
  now.disconnect();
  expect((await other.match(({ opponentAway }) => opponentAway !== null)).opponentAway).toBeGreaterThan(100_000);
  const before = now.messages.length;
  await now.connect();
  await now.match((message) => now.messages.indexOf(message) >= before);
  expect(now.last("match")).toMatchObject({ version: 1, fresh: true, view: { me: { hasDrawn: true } } });
  expect(now.last("match")!.log.length).toBeGreaterThan(1);
  await other.match(({ opponentAway }) => opponentAway === null);
});

test("stale, illegal and malformed actions change nothing", async () => {
  await start();
  const players = await startMatch(server.url);
  const [now, other] = inTurn(players);
  const { id } = now.last("match")!;
  const act = (player: TestPlayer, action: unknown, version = 0, match = id) => player.refusal({ type: "action", match, version, action });
  expect(await act(other, { type: "draw" })).toBe("It isn't your turn");
  expect(await act(now, { type: "draw" }, 5)).toBe("The game had already moved on");
  expect(await act(now, { type: "draw" }, 0, "other")).toBe("That match is over");
  expect(await act(now, { type: "playEnchantment", card: 9999, creature: 1, pay: [] })).not.toBe("");
  for (const bad of [null, 5, {}, { type: "win" }, { type: "playCreature", card: 1, space: "KB", pay: [] }, { type: "raise", pay: ["x"] }, { type: "raise", pay: { length: 3 } }]) {
    expect(await act(now, bad)).toBe("That message wasn't understood");
  }
  expect(now.last("match")!.version).toBe(0);
  now.act({ type: "draw" });
  await other.match(({ version }) => version === 1);
});

test("the clock draws for a player who waits, and ends the match if they never act", async () => {
  await start({ turnTime: 60, maxTimeouts: 3 });
  const [ann, ben] = await startMatch(server.url);
  await ann.match(({ view }) => view.me.hasDrawn || view.opponent.hasDrawn || view.round > 1);
  const { result, view } = await ann.match(({ result }) => result);
  expect(result!.reason).toBe("idle");
  expect(view.winner).toMatch(/A|B/);
  await ben.match(({ result }) => result);
});

test("a player who stays away loses", async () => {
  await start({ awayTime: 150 });
  const [ann, ben] = await startMatch(server.url);
  ann.disconnect();
  const { result, view } = await ben.match(({ result }) => result);
  expect(result!.reason).toBe("away");
  expect(view.winner).toBe("B");
});

test("a match nobody returns to has no winner", async () => {
  await start({ awayTime: 100 });
  const [ann, ben] = await startMatch(server.url);
  ann.disconnect();
  ben.disconnect();
  const row = () => server.store.db.prepare("SELECT winner, reason FROM matches").get();
  await expect.poll(row).toEqual({ winner: null, reason: "abandoned" });
});

test("matches continue after the server restarts", async () => {
  const dir = mkdtempSync(join(tmpdir(), "kingsbridge-"));
  const path = join(dir, "game.sqlite");
  server = await startServer({ path });
  const [now, other] = inTurn(await startMatch(server.url));
  now.act({ type: "draw" });
  const { view, id } = await now.match(({ version }) => version === 1);
  await server.close();

  server = await startServer({ path });
  for (const old of [now, other]) {
    const back = new TestPlayer(server.url, old.cookie, old.me);
    await back.connect();
    const message = await back.match();
    expect(message).toMatchObject({ id, version: 1 });
    if (old === now) expect(message.view).toEqual(view);
  }
  rmSync(dir, { recursive: true });
});

test("a challenge starts a match", async () => {
  await start();
  const [ann, ben] = await Promise.all([TestPlayer.join(server.url, "Ann"), TestPlayer.join(server.url, "Ben")]);
  const { online } = await ann.lobby(({ online }) => online.length === 1);
  expect(online).toEqual([{ id: ben.me.id, name: "Ben", playing: false }]);

  ann.send({ type: "challenge", player: ben.me.id, deck: ann.deck });
  await ben.lobby(({ incoming }) => incoming[0]?.name === "Ann");
  ben.send({ type: "answerChallenge", player: ann.me.id, deck: null });
  expect((await ann.until("error")).message).toBe("Ben declined your challenge");
  // Otherwise the declined challenge could be taken for the next one.
  await ben.lobby(({ incoming }) => incoming.length === 0);

  ann.send({ type: "challenge", player: ben.me.id, deck: ann.deck });
  await ben.lobby(({ incoming }) => incoming.length === 1);
  ben.send({ type: "answerChallenge", player: ann.me.id, deck: ben.deck });
  await Promise.all([ann.match(), ben.match()]);

  // Someone else now sees both of them as playing, and can't get in between.
  const cas = await TestPlayer.join(server.url, "Cas");
  await cas.lobby(({ online }) => online.length === 2 && online.every(({ playing }) => playing));
  expect(await cas.refusal({ type: "challenge", player: ben.me.id, deck: cas.deck })).toBe("Ben is in a match");
  expect(await ann.refusal({ type: "createRoom", deck: ann.deck })).toBe("Finish your current match first");
});

test("hidden players aren't listed, and unanswered challenges end", async () => {
  await start({ challengeTime: 50 });
  const [ann, ben] = await Promise.all([TestPlayer.join(server.url, "Ann"), TestPlayer.join(server.url, "Ben")]);
  await ann.lobby(({ online }) => online.length === 1);
  ann.send({ type: "challenge", player: ben.me.id, deck: ann.deck });
  await ben.lobby(({ incoming }) => incoming.length === 1);
  await ben.lobby(({ incoming }) => incoming.length === 0);
  ben.send({ type: "hide", hidden: true });
  await ann.lobby(({ online }) => online.length === 0);
  expect(await ann.refusal({ type: "challenge", player: ben.me.id, deck: ann.deck })).toBe("That player isn't online");
});

test("a tab that floods the server is cut off", async () => {
  await start({ messageRate: 2 });
  const ann = await TestPlayer.join(server.url, "Ann");
  for (let i = 0; i < 30; i++) ann.send({ type: "leaveRoom" });
  await expect.poll(() => ann.closed).toBe(1008);
});

test("a room survives its host reconnecting, and can be closed", async () => {
  await start();
  const [ann, ben] = await Promise.all([TestPlayer.join(server.url, "Ann"), TestPlayer.join(server.url, "Ben")]);
  ann.send({ type: "createRoom", deck: ann.deck });
  const { room } = await ann.lobby(({ room }) => room);
  ann.disconnect();
  await ben.lobby(({ online }) => online.length === 0);
  await ann.connect();
  await ben.lobby(({ online }) => online.length === 1);
  await ann.lobby((message) => message.room === room);
  expect(await ann.refusal({ type: "joinRoom", code: room, deck: ann.deck })).toContain("your own room");
  ann.send({ type: "leaveRoom" });
  await ann.lobby((message) => message.room === null);
  expect(await ben.refusal({ type: "joinRoom", code: room, deck: ben.deck })).toBe("There is no open room with that code");
});
