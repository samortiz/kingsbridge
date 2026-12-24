import { expect } from "vitest";
import {
  applyAction, createGame, getCard,
  type Action, type CardInstance, type CreatureCard, type CreatureSpace, type GameEvent, type GameState, type PlayerId,
} from "../../src/index.ts";

interface Side {
  hand?: string[];
  /** The first card is drawn first. */
  deck?: string[];
  resources?: string[];
  tapped?: string[];
  creatures?: Partial<Record<CreatureSpace, string>>;
  kingHp?: number;
}

/** A mid-game position with player A to move. Card ids count up in the order given. */
export function position(sides: { A?: Side; B?: Side }): GameState {
  const state = createGame({ seed: "test", decks: { A: [], B: [] } });
  state.active = "A";
  let nextId = 1;
  for (const owner of ["A", "B"] as const) {
    const side = sides[owner] ?? {};
    const make = (cardId: string): CardInstance => ({ id: nextId++, cardId: getCard(cardId).id, owner });
    const player = state.players[owner];
    player.canRedeal = false;
    player.kingHp = side.kingHp ?? player.kingHp;
    player.hand = (side.hand ?? []).map(make);
    player.deck = (side.deck ?? []).map(make).reverse();
    player.resources = [
      ...(side.resources ?? []).map((id) => ({ card: make(id), tapped: false })),
      ...(side.tapped ?? []).map((id) => ({ card: make(id), tapped: true })),
    ];
    for (const [space, id] of Object.entries(side.creatures ?? {})) {
      const card = make(id);
      state.creatures.push({ card, space: space as CreatureSpace, hp: (getCard(id) as CreatureCard).hp, tapped: false });
    }
  }
  return state;
}

/** Applies an action that must be legal. */
export function act(state: GameState, player: PlayerId, action: Action): GameState & { events: GameEvent[] } {
  const result = applyAction(state, player, action);
  if ("error" in result) throw new Error(`${player} ${JSON.stringify(action)}: ${result.error}`);
  return { ...result.state, events: result.events };
}

export function refusal(state: GameState, player: PlayerId, action: Action): string {
  const result = applyAction(state, player, action);
  return "error" in result ? result.error : "(allowed)";
}

export const creatureAt = (state: GameState, space: CreatureSpace) => state.creatures.find((c) => c.space === space)!;

/** The ids of a player's untapped resources of one kind. */
export const untapped = (state: GameState, player: PlayerId, cardId: string, count = 1): number[] => {
  const ids = state.players[player].resources.filter((r) => !r.tapped && r.card.cardId === cardId).map((r) => r.card.id);
  expect(ids.length).toBeGreaterThanOrEqual(count);
  return ids.slice(0, count);
};

export const handCard = (state: GameState, player: PlayerId, cardId: string): number =>
  state.players[player].hand.find((c) => c.cardId === cardId)!.id;

const allCards = (state: GameState): CardInstance[] => [
  ...state.creatures.map((c) => c.card),
  ...Object.values(state.players).flatMap((player) => [
    ...player.hand, ...player.deck, ...player.discard, ...player.discardedThisRound,
    ...player.resources.map((r) => r.card),
  ]),
];

/** Returns a check of what must hold in every later position of the match that starts here. */
export function stateChecker(start: GameState): (state: GameState) => void {
  const dealt = new Map(allCards(start).map((card) => [card.id, card]));
  return (state) => {
    const problems: string[] = [];
    const now = allCards(state);
    if (now.length !== dealt.size || new Set(now.map((card) => card.id)).size !== dealt.size) {
      problems.push("a card was lost or copied");
    }
    for (const { id, cardId, owner } of now) {
      const card = dealt.get(id);
      if (card?.cardId !== cardId || card.owner !== owner) problems.push(`card ${id} changed`);
    }
    for (const owner of ["A", "B"] as const) {
      const hp = state.players[owner].kingHp;
      if (hp < 0 || hp > 20 || (hp === 0 && !state.winner)) problems.push(`${owner}'s king has ${hp} HP`);
    }
    for (const creature of state.creatures) {
      const card = getCard(creature.card.cardId) as CreatureCard;
      if (creature.hp <= 0 || creature.hp > card.hp) problems.push(`${card.id} has ${creature.hp} HP`);
      const others = state.creatures.filter((c) => c !== creature && c.space === creature.space);
      const canShare = [creature, ...others].some((c) => (getCard(c.card.cardId) as CreatureCard).traits.sharesSpace);
      if (others.length > 1 || (others.length === 1 && !canShare)) problems.push(`${creature.space} is overcrowded`);
    }
    if (!state.winner && state.players[state.active].hasDrawn) problems.push("the active player has already drawn");
    if (problems.length > 0) throw new Error(problems.join("; "));
  };
}
