import { expect } from "vitest";
import {
  abilitiesOf, isToken, applyAction, createGame, getCard, legalActions, maxHpOf, PACE,
  type Action, type CardInstance, type CreatureCard, type CreatureSpace, type GameEvent, type GameState, type PlayerId, type TargetRef,
} from "../../src/index.ts";

interface Side {
  hand?: string[];
  /** The first card is drawn first. */
  deck?: string[];
  /** Resources to come; the first enters play first. */
  resourceDeck?: string[];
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
    player.kingHp = side.kingHp ?? player.kingHp;
    player.hand = (side.hand ?? []).map(make);
    player.deck = (side.deck ?? []).map(make).reverse();
    player.resourceDeck = (side.resourceDeck ?? []).map(make).reverse();
    player.resources = [
      ...(side.resources ?? []).map((id) => ({ card: make(id), tapped: false })),
      ...(side.tapped ?? []).map((id) => ({ card: make(id), tapped: true })),
    ];
    for (const [space, id] of Object.entries(side.creatures ?? {})) {
      const card = make(id);
      state.creatures.push({
        card, space: space as CreatureSpace, hp: (getCard(id) as CreatureCard).hp, tapped: false, enchantments: [], statuses: [], missChance: 0,
      });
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

export const ref = (state: GameState, space: CreatureSpace): TargetRef => ({ kind: "creature", id: creatureAt(state, space).card.id });

/** Puts an enchantment on a creature without playing it. */
export function enchant(state: GameState, space: CreatureSpace, ...cardIds: string[]): void {
  const creature = creatureAt(state, space);
  for (const cardId of cardIds) {
    const id = 1000 + state.creatures.reduce((sum, c) => sum + c.enchantments.length, 0);
    const before = maxHpOf(creature);
    creature.enchantments.push({ id, cardId, owner: creature.card.owner });
    creature.hp += maxHpOf(creature) - before;
  }
}

/** Does the listed legal action that fits, so the engine works out the payment. */
export function doLegal(state: GameState, player: PlayerId, fits: (action: Action) => boolean) {
  const action = legalActions(state, player).find(fits);
  if (!action) throw new Error(`No such action for ${player}`);
  return act(state, player, action);
}

/** Uses an ability by name without moving. `at` is the target's space, or a king. */
export function use(state: GameState, from: CreatureSpace, name: string, at?: CreatureSpace | "KA" | "KB", withBonus = false) {
  const creature = creatureAt(state, from);
  const index = abilitiesOf(creature).findIndex((ability) => ability.name === name);
  const target = at?.startsWith("K") ? ({ kind: "king", player: at[1] as PlayerId } as const) : at && ref(state, at as CreatureSpace);
  return doLegal(state, creature.card.owner, (a) =>
    a.type === "useCreature" && a.creature === creature.card.id && !a.moveTo && a.ability?.index === index &&
    Boolean(a.ability.withBonus) === withBonus && JSON.stringify(a.ability.target) === JSON.stringify(target));
}

/** Plays a card from hand; `on` narrows down which of its uses. */
export const play = (state: GameState, player: PlayerId, cardId: string, on: (action: Action) => boolean = () => true) =>
  doLegal(state, player, (a) => "card" in a && a.card === handCard(state, player, cardId) && on(a));

/** The ids of a player's untapped resources of one kind. */
export const untapped = (state: GameState, player: PlayerId, cardId: string, count = 1): number[] => {
  const ids = state.players[player].resources.filter((r) => !r.tapped && r.card.cardId === cardId).map((r) => r.card.id);
  expect(ids.length).toBeGreaterThanOrEqual(count);
  return ids.slice(0, count);
};

export const handCard = (state: GameState, player: PlayerId, cardId: string): number =>
  state.players[player].hand.find((c) => c.cardId === cardId)!.id;

const allCards = (state: GameState): CardInstance[] => [
  ...state.creatures.flatMap((c) => [c.card, ...c.enchantments]),
  ...(state.pending?.type === "salvage" ? state.pending.cards : []),
  ...Object.values(state.players).flatMap((player) => [
    ...player.hand, ...player.deck, ...player.resourceDeck, ...player.discard, ...player.discardedThisRound, ...player.destroyed,
    ...player.resources.map((r) => r.card),
  ]),
];

/** Returns a check of what must hold in every later position of the match that starts here. */
export function stateChecker(start: GameState): (state: GameState) => void {
  const dealt = new Map(allCards(start).map((card) => [card.id, card]));
  return (state) => {
    const problems: string[] = [];
    const all = allCards(state);
    // Cards made during the match come and go, but only on the board.
    const now = all.filter(({ id }) => id < 1_000_000);
    const made = all.filter(({ id }) => id >= 1_000_000);
    if (new Set(made.map(({ id }) => id)).size !== made.length) problems.push("a made card was copied");
    for (const { cardId } of all) {
      if (isToken(cardId) && !state.creatures.some(({ card }) => card.cardId === cardId)) problems.push(`${cardId} was kept`);
    }
    if (now.length !== dealt.size || new Set(now.map((card) => card.id)).size !== dealt.size) {
      problems.push("a card was lost or copied");
    }
    for (const { id, cardId, owner } of now) {
      const card = dealt.get(id);
      if (card?.cardId !== cardId || card.owner !== owner) problems.push(`card ${id} changed`);
    }
    for (const owner of ["A", "B"] as const) {
      const hp = state.players[owner].kingHp;
      if (hp < 0 || hp > PACE.kingHp || (hp === 0 && !state.winner)) problems.push(`${owner}'s king has ${hp} HP`);
    }
    for (const creature of state.creatures) {
      const card = getCard(creature.card.cardId) as CreatureCard;
      const dying = creature.hp === 0 && state.pending?.type === "raise";
      if ((creature.hp <= 0 && !dying) || creature.hp > maxHpOf(creature)) problems.push(`${card.id} has ${creature.hp} HP`);
      const others = state.creatures.filter((c) => c !== creature && c.space === creature.space);
      const canShare = [creature, ...others].some((c) => (getCard(c.card.cardId) as CreatureCard).traits.sharesSpace);
      if (others.length > 1 || (others.length === 1 && !canShare)) problems.push(`${creature.space} is overcrowded`);
    }
    if (!state.winner && !state.pending && state.players[state.active].hasDrawn) problems.push("the active player has already drawn");
    if (problems.length > 0) throw new Error(problems.join("; "));
  };
}
