import { afterEach, expect, test } from "vitest";
import {
  applyAction, BOT_DECKS, BOT_LEVELS, createGame, STRONG_DECKS, legalActions, playerToAct, STARTER_DECKS, viewFor, type BotLevel, type GameState, type PlayerId,
} from "@kingsbridge/shared";
import { chooseAction } from "../src/ai/choose.ts";
import { guessState } from "../src/ai/guess.ts";
import { playGame } from "../../tools/simulate.ts";
import { startServer, TestPlayer, type TestServer } from "./helpers.ts";

let server: TestServer | null = null;
afterEach(async () => {
  await server?.close();
  server = null;
});

const decks = { A: STARTER_DECKS.fire, B: STARTER_DECKS.food };
const ask = (state: GameState, player: PlayerId, level: BotLevel) =>
  chooseAction({ view: viewFor(state, player), legal: legalActions(state, player), deck: decks[player], level, seed: "test" });

test.each(BOT_LEVELS)("%s plays legally, and always answers the same question the same way", (level) => {
  let state = createGame({ seed: level, decks });
  for (let i = 0; i < 15 && !state.winner; i++) {
    const player = playerToAct(state);
    const action = ask(state, player, level);
    expect(legalActions(state, player)).toContainEqual(action);
    if (i % 5 === 0) expect(ask(state, player, level)).toEqual(action);
    const result = applyAction(state, player, action);
    if ("error" in result) throw new Error(result.error);
    state = result.state;
  }
}, 30_000);

test("the computer's choice doesn't depend on cards it can't see", () => {
  const state = createGame({ seed: "peek", decks });
  const player = state.active;
  const other = player === "A" ? "B" : "A";
  const swapped = structuredClone(state);
  // The same game to this player, but with other cards in the hidden places.
  const { hand, deck, resourceDeck } = swapped.players[other];
  for (const card of [...hand, ...deck]) card.cardId = "phoenix";
  for (const card of resourceDeck) card.cardId = "water";
  swapped.players[player].deck.reverse();
  for (const level of BOT_LEVELS) expect(ask(swapped, player, level)).toEqual(ask(state, player, level));
});

test("a guess agrees with everything the player can see", () => {
  let state = createGame({ seed: "guess", decks });
  for (let i = 0; i < 60 && !state.winner; i++) {
    const player = playerToAct(state);
    const view = viewFor(state, player);
    const guess = guessState(view, decks[player], String(i));
    expect(viewFor(guess, player)).toEqual(view);
    // Its own deck is known, apart from the order.
    const sorted = (cards: { cardId: string }[]) => cards.map(({ cardId }) => cardId).sort();
    expect(sorted(guess.players[player].deck)).toEqual(sorted(state.players[player].deck));
    expect(sorted(guess.players[player].resourceDeck)).toEqual(sorted(state.players[player].resourceDeck));
    const result = applyAction(state, player, ask(state, player, "normal"));
    if ("error" in result) throw new Error(result.error);
    state = result.state;
  }
});

test("Normal beats Easy", () => {
  const wins = Array.from({ length: 20 }, (_, game) => playGame(game, ["normal", "easy"], "starter")).filter(({ winner, first }) => winner === first);
  expect(wins.length).toBeGreaterThanOrEqual(16);
}, 30_000);

test("the strong decks beat the starter decks", () => {
  const wins = Array.from({ length: 60 }, (_, game) => playGame(game, ["normal", "normal"], "hard")).filter(({ winner, first }) => winner === first);
  expect(wins.length).toBeGreaterThanOrEqual(36);
}, 30_000);

test("the computer plays the kind of deck that was asked for, at any level", async () => {
  server = await startServer();
  const strong = Object.values(STRONG_DECKS).map(String);
  for (const level of BOT_LEVELS) for (const botDeck of BOT_DECKS) {
    const player = await TestPlayer.join(server.url, `${level}_${botDeck}`);
    player.send({ type: "playBot", deck: player.deck, level, botDeck });
    await player.match();
    const { setup } = server.store.openMatches().find(({ setup }) => setup.seats.A.user === player.me.id)!;
    expect(setup).toMatchObject({ bot: level, botDeck });
    expect(strong.includes(String(setup.seats.B.deck)), `${level} ${botDeck}`).toBe(botDeck === "strong");
  }
});

test("a player beats or loses to the computer over the network, at their own pace", async () => {
  server = await startServer({ settings: { turnTime: 1, awayTime: 1 } });
  const ann = await TestPlayer.join(server.url, "Ann");
  ann.send({ type: "playBot", deck: ann.deck, level: "easy", botDeck: "starter" });
  const { view, clock } = await ann.match(({ view }) => view.toAct === "A");
  expect(clock).toBeNull();
  expect(view.winner).toBeNull();

  // The match waits while the player is away.
  ann.disconnect();
  await new Promise((resolve) => setTimeout(resolve, 50));
  await ann.connect();
  for (let turn = 0; turn < 500; turn++) {
    const message = await ann.match(({ view, result }) => view.toAct === "A" || result);
    if (message.result) break;
    ann.act(chooseAction({ view: message.view, legal: message.legal, deck: STARTER_DECKS.fire, level: "normal", seed: String(turn) }));
    await ann.match(({ version }) => version > message.version);
  }
  expect(ann.last("match")!.result!.reason).toBe("king");
  const { id } = ann.last("match")!;
  ann.send({ type: "rematch" });
  await ann.match((message) => message.id !== id);
}, 30_000);
