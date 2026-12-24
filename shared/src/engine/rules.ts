import { CREATURE_SPACES, distance, isKingSpace, neighbours, type CreatureSpace, type KingSpace, type Space } from "../board.ts";
import {
  getCard, typesOf, type Ability, type Cost, type CreatureCard, type Defence, type EnchantmentCard,
} from "../cards/index.ts";
import { resourceCard, unitsOf } from "./payment.ts";
import type { AbilityUse, Board, Creature, GameState, PlayerId, PlayerState, TargetRef } from "./types.ts";

// Questions about a state. Nothing here changes it.

export const KING_HP = 20;
export const OPENING_HAND = 10;

export const opponentOf = (player: PlayerId): PlayerId => (player === "A" ? "B" : "A");

export const kingSpace = (player: PlayerId): KingSpace => (player === "A" ? "KA" : "KB");

/** Who has to act now: usually the player whose turn it is, unless something waits for a choice. */
export const playerToAct = (state: GameState): PlayerId => state.pending?.player ?? state.active;

// Creatures

export function creatureCard(creature: Creature): CreatureCard {
  const card = getCard(creature.card.cardId);
  if (card.kind !== "creature") throw new Error(`${card.id} is not a creature`);
  return card;
}

export const enchantmentsOn = (creature: Creature): EnchantmentCard[] =>
  creature.enchantments.map(({ cardId }) => getCard(cardId) as EnchantmentCard);

export const findCreature = (state: Board, id: number): Creature | undefined =>
  state.creatures.find((creature) => creature.card.id === id);

/** Its own abilities, followed by those from its enchantments. */
export const abilitiesOf = (creature: Creature): Ability[] => [
  ...creatureCard(creature).abilities,
  ...enchantmentsOn(creature).flatMap(({ ability }) => ability ?? []),
];

export const defencesOf = (creature: Creature): Defence[] =>
  [creatureCard(creature), ...enchantmentsOn(creature)].flatMap(({ traits }) => traits.defence ?? []);

export const maxHpOf = (creature: Creature): number =>
  enchantmentsOn(creature).reduce((sum, { traits }) => sum + (traits.maxHp ?? 0), creatureCard(creature).hp);

/** Extra damage the creature can buy for an attack (Shock). */
export const attackBonusOf = (creature: Creature) =>
  enchantmentsOn(creature).find(({ traits }) => traits.attackBonus)?.traits.attackBonus;

/** The ability that replaces walking (Twinkle's Jump). */
export const jumpOf = (creature: Creature): Ability | undefined =>
  creatureCard(creature).abilities.find(({ asMove }) => asMove);

// Movement

/** A space holds one creature, or two if either of them can share. */
export function canEnter(state: Board, card: CreatureCard, space: CreatureSpace, ignoreId?: number): boolean {
  const there = state.creatures.filter((creature) => creature.space === space && creature.card.id !== ignoreId);
  if (there.length === 0) return true;
  return there.length === 1 && Boolean(card.traits.sharesSpace || creatureCard(there[0]!).traits.sharesSpace);
}

export const spawnSpaces = (state: Board, player: PlayerId, card: CreatureCard): CreatureSpace[] =>
  neighbours(kingSpace(player)).filter((space) => !isKingSpace(space) && canEnter(state, card, space)) as CreatureSpace[];

/** Every space a creature can walk to, each with a shortest route that starts where it stands. */
export function routes(state: Board, creature: Creature): Map<CreatureSpace, CreatureSpace[]> {
  const card = creatureCard(creature);
  const steps = Math.max(card.traits.moves ?? 1, ...enchantmentsOn(creature).map(({ traits }) => traits.moves ?? 1));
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

/** Every space a creature can jump to. */
export const jumpSpaces = (state: Board, creature: Creature): CreatureSpace[] =>
  CREATURE_SPACES.filter((space) => space !== creature.space && canEnter(state, creatureCard(creature), space));

// Targets

export const creatureRef = (creature: Creature): TargetRef => ({ kind: "creature", id: creature.card.id });

export function sameTarget(a: TargetRef, b: TargetRef): boolean {
  if (a.kind === "king") return b.kind === "king" && a.player === b.player;
  return b.kind === "creature" && a.id === b.id;
}

/** Whether an ability hits enemies, so that misses and instants apply. */
export const isAttack = (ability: Ability): boolean => ability.target.who === "enemy" || ability.target.who === "area";

/** Whether the player picks one target for an ability. */
export const needsTarget = (ability: Ability): boolean => !["self", "area", "space"].includes(ability.target.who);

/** Whether an attack gets from one space to another within its range. Creatures in between block it, whoever owns them. */
function reaches(others: readonly Creature[], from: Space, to: Space, range: number): boolean {
  if (distance(from, to) > range) return false;
  let edge = [from];
  for (let step = 1; step <= range; step++) {
    const next = edge.flatMap((space) => neighbours(space));
    if (next.includes(to)) return true;
    edge = next.filter((space) => !isKingSpace(space) && !others.some((creature) => creature.space === space));
  }
  return from === to;
}

/** What an ability can be used on from a space. For an area attack: everything it hits. */
export function targetsFor(state: Board, user: Creature, from: CreatureSpace, ability: Ability): TargetRef[] {
  const { target } = ability;
  const player = user.card.owner;
  const others = state.creatures.filter((creature) => creature !== user);
  const within = (range: number | "anywhere") => (creature: Creature) =>
    range === "anywhere" || distance(from, creature.space) <= range;
  const isHurt = (creature: Creature) => creature.hp < maxHpOf(creature);

  switch (target.who) {
    case "enemy": {
      const enemy = opponentOf(player);
      const targets = others
        .filter((creature) => creature.card.owner === enemy && (target.range === "anywhere" || reaches(others, from, creature.space, target.range)))
        .filter((creature) => distance(from, creature.space) <= 1 || !creatureCard(creature).traits.rangedImmune)
        .map(creatureRef);
      const reach = target.king === "adjacent" ? 1 : !target.king ? 0 : target.range;
      if (reach === "anywhere" || reaches(others, from, kingSpace(enemy), reach)) targets.push({ kind: "king", player: enemy });
      return targets;
    }
    case "area": {
      const targets = others.filter(within(target.range)).map(creatureRef);
      if (target.king) {
        for (const owner of ["A", "B"] as const) {
          if (distance(from, kingSpace(owner)) <= target.range) targets.push({ kind: "king", player: owner });
        }
      }
      return targets;
    }
    case "self":
      return isHurt(user) ? [creatureRef(user)] : [];
    case "friend":
      return [...others.filter(within(target.range)), ...(target.self ? [user] : [])]
        .filter((creature) => creature.card.owner === player && isHurt(creature))
        .filter((creature) => !target.type || typesOf(creatureCard(creature).cost).includes(target.type))
        .map(creatureRef);
    case "enchanted":
      return [...others.filter(within(target.range)), user]
        .filter((creature) => creature.enchantments.length > 0)
        .map(creatureRef);
    case "space":
      return [];
  }
}

/** The creatures a king can attack: enemies next to it. */
export const kingTargets = (state: Board, player: PlayerId): Creature[] =>
  state.creatures.filter(
    (creature) => creature.card.owner !== player && distance(kingSpace(player), creature.space) === 1,
  );

/** Creatures that can take this enchantment: the player's own, without one of the same name. */
export const enchantable = (state: Board, player: PlayerId, cardId: string): Creature[] =>
  state.creatures.filter(
    ({ card, enchantments }) => card.owner === player && !enchantments.some((other) => other.cardId === cardId),
  );

// Costs

const sums = new Map<string, Cost>();

/** Costs paid together. The same sum is always the same object, so facts about it can be remembered. */
function addCosts(costs: readonly Cost[]): Cost {
  if (costs.length === 1) return costs[0]!;
  const pips = costs.flatMap((cost) => cost.pips);
  const mix = costs.some((cost) => cost.mix);
  const key = `${pips.join()}/${mix}`;
  let sum = sums.get(key);
  if (!sum) sums.set(key, (sum = { pips, mix }));
  return sum;
}

/** The full price of using a creature: a jump, an ability, and bonus damage. */
export function costToUse(state: Board, creature: Creature, jump: boolean, use?: AbilityUse): Cost {
  const costs: Cost[] = [];
  if (jump) costs.push(jumpOf(creature)!.cost);
  if (use) {
    const ability = abilitiesOf(creature)[use.index]!;
    let times = 1;
    if (ability.costPerTargetHp && use.target?.kind === "creature") {
      times = Math.ceil(findCreature(state, use.target.id)!.hp / ability.costPerTargetHp);
    }
    costs.push(...Array<Cost>(times).fill(ability.cost));
    if (use.withBonus) costs.push(attackBonusOf(creature)!.cost);
  }
  return addCosts(costs);
}

// Drawing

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

/** Whether there is any card to draw, now or after a reshuffle. */
export const canDraw = (player: PlayerState): boolean => player.deck.length + player.discard.length > 0;

/** An untouched opening hand with no resources may be dealt again, once. */
export const mayRedeal = (player: PlayerState): boolean =>
  player.canRedeal && player.hand.every(({ cardId }) => getCard(cardId).kind !== "resource");
