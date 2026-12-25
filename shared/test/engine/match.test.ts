import { expect, test } from "vitest";
import {
  applyAction, createGame, eventsFor, findDeckProblems, STRONG_DECKS, previewDamage, randomDeck, STARTER_DECKS, viewFor,
  type GameState, type PlayerId,
} from "../../src/index.ts";
import { nextRandom, seedRng } from "../../src/engine/rng.ts";
import { act, creatureAt, handCard, position, untapped } from "./helpers.ts";
import { decksFor, playRandomly } from "./random.ts";

test("a scripted match, from the first card to a dead king", () => {
  let state: GameState = position({
    A: { hand: ["fire", "candle", "fire"], deck: Array(20).fill("fire") },
    B: { hand: ["water", "dace"], deck: Array(20).fill("water") },
  });
  const king = { kind: "king", player: "B" } as const;
  const playResource = (player: PlayerId, card: string) =>
    (state = act(state, player, { type: "playResource", card: handCard(state, player, card) }));

  // Round 1: both build up, and A's candle steps forward.
  playResource("A", "fire");
  playResource("B", "water");
  state = act(state, "A", { type: "playCreature", card: handCard(state, "A", "candle"), space: "B1", pay: untapped(state, "A", "fire") });
  state = act(state, "B", { type: "playCreature", card: handCard(state, "B", "dace"), space: "T4", pay: untapped(state, "B", "water") });
  const candle = creatureAt(state, "B1").card.id;
  state = act(state, "A", { type: "useCreature", creature: candle, moveTo: "M1", pay: [] });
  state = act(state, "B", { type: "draw" });
  playResource("A", "fire");
  state = act(state, "A", { type: "draw" });
  expect(state).toMatchObject({ round: 2, active: "B" }); // B drew first
  expect(state.players.A.hand).toHaveLength(2);

  // Round 2: the candle reaches the king, who hits back.
  playResource("B", "water");
  state = act(state, "A", {
    type: "useCreature", creature: candle, moveTo: "T1", ability: { index: 1, target: king }, pay: untapped(state, "A", "fire", 2),
  });
  expect(state.players.B.kingHp).toBe(16);
  state = act(state, "B", { type: "kingAttack", damageType: "water", target: candle, pay: untapped(state, "B", "water", 2) });
  expect(creatureAt(state, "T1").hp).toBe(3);

  // From here B only draws, and A strikes once a round.
  const struck: number[] = [];
  while (!state.winner) {
    if (state.active === "B") state = act(state, "B", { type: "draw" });
    else if (creatureAt(state, "T1").tapped) state = act(state, "A", { type: "draw" });
    else {
      state = act(state, "A", { type: "useCreature", creature: candle, ability: { index: 1, target: king }, pay: untapped(state, "A", "fire", 2) });
      struck.push(state.players.B.kingHp);
    }
  }
  expect(struck).toEqual([12, 8, 4, 0]);
  expect(state).toMatchObject({ winner: "A", round: 6 });
});

test("starter decks are legal, and bad decks aren't", () => {
  for (const deck of [...Object.values(STARTER_DECKS), ...Object.values(STRONG_DECKS)]) expect(findDeckProblems(deck)).toEqual([]);
  const rng = seedRng("decks");
  for (let i = 0; i < 50; i++) expect(findDeckProblems(randomDeck(() => nextRandom(rng)))).toEqual([]);
  const deck = [...Array<string>(34).fill("fire"), ...Array<string>(4).fill("candle"), "unicorn"];
  expect(findDeckProblems(deck)).toEqual([
    "A deck needs 40 cards; this one has 39", "Candle: 4 copies, but the limit is 3", 'Unknown card "unicorn"',
  ]);
});

test("a match replays exactly from its seed and actions", () => {
  const { state, history } = playRandomly(7);
  let replay = createGame({ seed: "game 7", decks: decksFor(7) });
  for (const [player, action] of JSON.parse(JSON.stringify(history)) as typeof history) replay = act(replay, player, action);
  expect({ ...replay, events: null }).toEqual({ ...state, events: null });
});

test.each([1, 2, 3, 4, 5, 6])("players never see hidden cards (match %i)", (game) => {
  const { history } = playRandomly(game);
  let state = createGame({ seed: `game ${game}`, decks: decksFor(game) });
  for (const [player, action] of history) {
    const result = applyAction(state, player, action);
    if ("error" in result) throw new Error(result.error);
    state = result.state;
    for (const [viewer, other] of [["A", "B"], ["B", "A"]] as const) {
      const sent = JSON.stringify([viewFor(state, viewer), eventsFor(result.events, viewer)]);
      // A stolen enchantment is in the thief's hand, but everyone saw it go there.
      const seen = result.events.flatMap((e) => (e.type === "enchantmentStolen" ? [e.card.id] : []));
      const looking = state.pending?.type === "salvage" && state.pending.player === other ? state.pending.cards : [];
      const hidden = [...state.players[other].hand, ...state.players[other].deck, ...state.players[viewer].deck, ...looking]
        .filter(({ id }) => !seen.includes(id));
      expect(hidden.filter(({ id }) => sent.includes(`"id":${id},`))).toEqual([]);
      expect(sent.includes("rng")).toBe(false);
    }
  }
});

test("damage previews match what happens when nobody responds", () => {
  let compared = 0;
  for (let game = 1; game <= 12; game++) {
    playRandomly(game, (state, action) => {
      const preview = previewDamage(state, state.active, action, state.players[state.active].resources);
      const result = applyAction(state, state.active, action);
      if (preview.length === 0 || "error" in result || result.state.pending?.type === "attack") return;
      if (result.events.some((event) => event.type === "missed")) return;
      const hits = result.events.filter((event) => event.type === "damaged" && event.cause === "attack");
      expect(hits).toMatchObject(preview);
      compared++;
    });
  }
  expect(compared).toBeGreaterThan(100);
});
