import { getCard } from "../cards/index.ts";
import { randomInt, seedRng, shuffle, type RngState } from "./rng.ts";
import { PACE, resourcesIn } from "./rules.ts";
import type { GameState, PlayerId, PlayerState } from "./types.ts";

function newPlayer(rng: RngState, owner: PlayerId, cardIds: readonly string[], firstId: number): PlayerState {
  // Ids are visible once a card is played. Numbering a shuffled list, then shuffling again,
  // keeps them from revealing anything about the deck list or the draw order.
  const list = cardIds.map((id) => getCard(id).id);
  shuffle(rng, list);
  const deck = list.map((cardId, i) => ({ id: firstId + i, cardId, owner }));
  shuffle(rng, deck);
  const isResource = ({ cardId }: { cardId: string }) => getCard(cardId).kind === "resource";
  const cards = deck.filter((card) => !isResource(card));
  const resourceDeck = deck.filter(isResource);
  return {
    kingHp: PACE.kingHp,
    hand: cards.splice(-PACE.openingHand),
    deck: cards,
    resourceDeck,
    discard: [],
    discardedThisRound: [],
    destroyed: [],
    kingStatuses: [],
    resources: resourceDeck.splice(Math.max(0, resourceDeck.length - resourcesIn(1))).map((card) => ({ card, tapped: false })),
    hasDrawn: false,
  };
}

/** Starts a match. Decks are lists of card ids; checking that they are legal is up to the caller. */
export function createGame(options: { seed: string; decks: Record<PlayerId, readonly string[]> }): GameState {
  const rng = seedRng(options.seed);
  const players = {
    A: newPlayer(rng, "A", options.decks.A, 1),
    B: newPlayer(rng, "B", options.decks.B, 1 + options.decks.A.length),
  };
  return {
    rng,
    round: 1,
    active: randomInt(rng, 2) === 0 ? "A" : "B",
    firstToDraw: null,
    players,
    creatures: [],
    pending: null,
    winner: null,
  };
}
