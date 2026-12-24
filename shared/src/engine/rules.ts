import { distance, isKingSpace, neighbours, type CreatureSpace, type KingSpace } from "../board.ts";
import { getCard, type Ability, type CreatureCard } from "../cards/index.ts";
import { resourceCard, unitsOf } from "./payment.ts";
import type { Creature, GameState, PlayerId, PlayerState, TargetRef } from "./types.ts";

// Questions about a state. Nothing here changes it.

export const KING_HP = 20;
export const OPENING_HAND = 10;

export const opponentOf = (player: PlayerId): PlayerId => (player === "A" ? "B" : "A");

export const kingSpace = (player: PlayerId): KingSpace => (player === "A" ? "KA" : "KB");

export function creatureCard(creature: Creature): CreatureCard {
  const card = getCard(creature.card.cardId);
  if (card.kind !== "creature") throw new Error(`${card.id} is not a creature`);
  return card;
}

export const findCreature = (state: GameState, id: number): Creature | undefined =>
  state.creatures.find((creature) => creature.card.id === id);

/** A space holds one creature, or two if either of them can share. */
export function canEnter(state: GameState, card: CreatureCard, space: CreatureSpace, ignoreId?: number): boolean {
  const there = state.creatures.filter((creature) => creature.space === space && creature.card.id !== ignoreId);
  if (there.length === 0) return true;
  return there.length === 1 && Boolean(card.traits.sharesSpace || creatureCard(there[0]!).traits.sharesSpace);
}

export const spawnSpaces = (state: GameState, player: PlayerId, card: CreatureCard): CreatureSpace[] =>
  neighbours(kingSpace(player)).filter((space) => !isKingSpace(space) && canEnter(state, card, space)) as CreatureSpace[];

/** Every space a creature can move to, each with a shortest route that starts where it stands. */
export function routes(state: GameState, creature: Creature): Map<CreatureSpace, CreatureSpace[]> {
  const card = creatureCard(creature);
  const steps = card.traits.moves ?? 1;
  const found = new Map<CreatureSpace, CreatureSpace[]>([[creature.space, [creature.space]]]);
  for (const [space, path] of found) {
    if (path.length > steps) continue;
    for (const next of neighbours(space)) {
      if (isKingSpace(next) || found.has(next) || !canEnter(state, card, next, creature.card.id)) continue;
      found.set(next, [...path, next]);
    }
  }
  found.delete(creature.space);
  return found;
}

/** The enemies an ability can hit when used from a space. */
export function enemyTargets(state: GameState, player: PlayerId, from: CreatureSpace, ability: Ability): TargetRef[] {
  const { target } = ability;
  if (target.who !== "enemy") return [];
  const enemy = opponentOf(player);
  const reach = target.range === "anywhere" ? Infinity : target.range;

  const targets: TargetRef[] = state.creatures
    .filter((creature) => {
      const away = distance(from, creature.space);
      if (creature.card.owner !== enemy || away > reach) return false;
      return away <= 1 || !creatureCard(creature).traits.rangedImmune;
    })
    .map((creature) => ({ kind: "creature", id: creature.card.id }));

  const kingReach = target.king === "adjacent" ? 1 : target.king ? reach : 0;
  if (distance(from, kingSpace(enemy)) <= kingReach) targets.push({ kind: "king", player: enemy });
  return targets;
}

/** The creatures a king can attack: enemies next to it. */
export const kingTargets = (state: GameState, player: PlayerId): Creature[] =>
  state.creatures.filter(
    (creature) => creature.card.owner !== player && distance(kingSpace(player), creature.space) === 1,
  );

/** Step 4 adds abilities with side effects, area attacks and heals. */
export const isPlainAttack = (ability: Ability): boolean =>
  ability.target.who === "enemy" && ability.effects.length === 0 && !ability.costPerTargetHp;

export function tappedUnits(player: PlayerState): number {
  return player.resources
    .filter((resource) => resource.tapped)
    .reduce((sum, resource) => sum + unitsOf(resourceCard(resource)), 0);
}

/** Cards drawn by the Draw action: the more is tapped, the fewer. */
export function drawCount(player: PlayerState): number {
  const tapped = tappedUnits(player);
  return tapped === 0 ? 3 : tapped <= 4 ? 2 : 1;
}

/** An untouched opening hand with no resources may be dealt again, once. */
export const mayRedeal = (player: PlayerState): boolean =>
  player.canRedeal && player.hand.every(({ cardId }) => getCard(cardId).kind !== "resource");
