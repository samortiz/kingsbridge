import {
  CARDS, DECK_SIZE, isBasic, isMade, MADE, MAX_COPIES, opponentOf, RESOURCE_TYPES, seedRng, shuffle, randomInt, typesOf, getCard,
  type CardInstance, type GameState, type PlayerState, type PlayerView, type ResourceType, type RngState,
} from "@kingsbridge/shared";

// Turns what a player can see into a complete position, by making up what they can't.

/** Removes the first of `items` that equals `item`. */
function take(items: string[], item: string): void {
  const i = items.indexOf(item);
  if (i >= 0) items.splice(i, 1);
}

/** Every card someone brought that can be seen now. */
function visibleCards(view: PlayerView, owner: PlayerView["you"]): CardInstance[] {
  return [
    ...view.creatures.flatMap(({ card, enchantments }) => [card, ...enchantments]),
    ...[view.me, view.opponent].flatMap((side) => [...side.resources.map(({ card }) => card), ...side.discard, ...side.destroyed]),
    ...view.hand,
    ...(view.pending?.type === "salvage" ? (view.pending.cards ?? []) : []),
  ].filter((card) => card.owner === owner && !isMade(card));
}

function typesSeen(cards: readonly CardInstance[]): ResourceType[] {
  const types = cards.flatMap(({ cardId }) => {
    const card = getCard(cardId);
    return card.kind === "resource" ? card.gives.filter((type) => type !== "none") : typesOf(card.cost);
  });
  return [...new Set(types)];
}

/** Likely cards for someone whose types are known. */
function likelyCards(rng: RngState, basics: readonly ResourceType[], count: number): string[] {
  const others = CARDS.filter((card) =>
    !isBasic(card) && card.kind !== "resource" && card.cost.pips.every((pip) => pip === "any" || basics.includes(pip)));
  const pool = others.flatMap(({ id }) => Array<string>(MAX_COPIES).fill(id));
  shuffle(rng, pool);
  return pool.slice(0, count);
}

/** A possible complete position. `deck` is the player's own deck list. */
export function guessState(view: PlayerView, deck: readonly string[], seed: string): GameState {
  const rng = seedRng(seed);
  const opponent = opponentOf(view.you);
  // Made-up cards get ids that no real card has.
  let nextId = 10_000;

  const left = [...deck];
  for (const { cardId } of visibleCards(view, view.you)) take(left, cardId);
  shuffle(rng, left);
  const make = (cardId: string, owner = opponent): CardInstance => ({ id: nextId++, cardId, owner });
  const isResource = (cardId: string) => getCard(cardId).kind === "resource";
  const mine = left.filter((id) => !isResource(id)).slice(0, view.me.deckCount).map((id) => make(id, view.you));
  const myResources = left.filter(isResource).slice(0, view.me.resourceDeckCount).map((id) => make(id, view.you));

  const { handCount, deckCount, resourceDeckCount } = view.opponent;
  const seenTypes = typesSeen(visibleCards(view, opponent));
  const types = seenTypes.length > 0 ? seenTypes : [RESOURCE_TYPES[randomInt(rng, RESOURCE_TYPES.length)]!];
  const theirs = likelyCards(rng, types, Math.min(handCount + deckCount, DECK_SIZE * 2)).map((id) => make(id));
  const theirResources = Array.from({ length: Math.min(resourceDeckCount, DECK_SIZE) }, () => make(types[randomInt(rng, types.length)]!));

  const side = (seen: PlayerView["me"], hand: CardInstance[], cards: CardInstance[], resourceDeck: CardInstance[]): PlayerState => ({
    kingHp: seen.kingHp,
    hand,
    deck: cards,
    resourceDeck,
    discard: seen.discard,
    discardedThisRound: [],
    destroyed: seen.destroyed,
    resources: seen.resources,
    kingStatuses: seen.kingStatuses,
    hasDrawn: seen.hasDrawn,
  });
  const me = side(view.me, view.hand, mine, myResources);
  const other = side(view.opponent, theirs.slice(0, handCount), theirs.slice(handCount), theirResources);
  const pending = view.pending?.type === "salvage" ? { ...view.pending, cards: view.pending.cards ?? [] } : view.pending;
  return {
    rng,
    round: view.round,
    active: view.active,
    firstToDraw: view.me.hasDrawn ? view.you : view.opponent.hasDrawn ? opponent : null,
    players: view.you === "A" ? { A: me, B: other } : { A: other, B: me },
    creatures: view.creatures,
    pending,
    winner: view.winner,
    // Far above what a match can reach, so that ids of summoned creatures on the board aren't used again.
    made: MADE,
  };
}
