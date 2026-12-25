import { expect, test } from "vitest";
import { applyAction, createGame, isMade, legalActions, playerToAct, STARTER_DECKS, viewFor, type GameState } from "@kingsbridge/shared";
import { chooseAction } from "../src/ai/choose.ts";
import { guessState } from "../src/ai/guess.ts";

// Decks full of summoners, which starter decks don't have.
const DECK = [
  ...Array<string>(20).fill("food"), "beehive", "beehive", "beehive", "rabbit", "rabbit", "rabbit", "garden", "garden", "garden",
  "mushroom", "mushroom", "mushroom", "harvest", "harvest", "harvest", "skeleton-army", "skeleton-army", "necromancer", "necromancer", "necromancer",
];

test("the computer plays on with summoned creatures, without mixing them up", () => {
  let summoned = 0;
  for (let match = 0; match < 3; match++) {
    let state: GameState = createGame({ seed: `summoners ${match}`, decks: { A: DECK, B: STARTER_DECKS.fire } });
    for (let n = 0; !state.winner && n < 1500; n++) {
      const player = playerToAct(state);
      const deck = player === "A" ? DECK : STARTER_DECKS.fire;
      const view = viewFor(state, player);
      const legal = legalActions(state, player);
      const guess = guessState(view, deck, `guess ${n}`);
      const result = applyAction(state, player, chooseAction({ view, legal, deck, level: "normal", seed: `${n}` }));
      if ("error" in result) throw new Error(result.error);
      summoned += result.events.filter(({ type }) => type === "creatureSummoned").length;
      // A card that it makes in its head gets an id that isn't on the board.
      expect(guess.made! + 1_000_000).toBeGreaterThan(Math.max(...view.creatures.map(({ card }) => card.id), 0));
      // Made resources aren't cards from its deck: the number of cards it still expects to draw is right.
      expect(guess.players[player].deck).toHaveLength(state.players[player].deck.length);
      state = result.state;
    }
    expect(state.winner).not.toBeNull();
    expect(state.players.A.discard.some(isMade)).toBe(false);
  }
  expect(summoned).toBeGreaterThan(5);
});
