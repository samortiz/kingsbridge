import type { CreatureSpace } from "../board.ts";
import { getCard, type Ability, type EffectCard } from "../cards/index.ts";
import { RESOURCE_TYPES, type DamageType } from "../types.ts";
import { damageTo } from "./damage.ts";
import { createPayer, kingPayments } from "./payment.ts";
import {
  abilitiesOf, attackBonusOf, canDraw, costToUse, creatureCard, enchantable, findCreature, isAttack, jumpOf, jumpSpaces,
  kingTargets, mayRedeal, needsTarget, opponentOf, playerToAct, routes, spawnSpaces, targetsFor, wouldHelp,
} from "./rules.ts";
import type { AbilityUse, Action, Attack, Creature, GameState, PlayerId, ResourceInPlay, TargetRef } from "./types.ts";

const DAMAGE_TYPES: readonly DamageType[] = [...RESOURCE_TYPES, "untyped"];

const payer = (state: GameState, player: PlayerId) =>
  createPayer(state.players[player].resources.filter((resource) => !resource.tapped));

/** One of each: resources of the same kind and state are interchangeable. */
function distinct(resources: readonly ResourceInPlay[]): ResourceInPlay[] {
  const seen = new Set<string>();
  return resources.filter(({ card, tapped }) => {
    const key = `${card.cardId}/${tapped}`;
    return !seen.has(key) && seen.add(key);
  });
}

/** Every useful way to fill in an effect card's `choose`. Empty when the card can't be used. */
export function effectChoices(state: GameState, player: PlayerId, card: EffectCard): number[][] {
  const mine = state.players[player].resources;
  const theirs = state.players[opponentOf(player)].resources;
  const id = ({ card }: ResourceInPlay) => card.id;
  switch (card.use.op) {
    case "untapCreature":
      return state.creatures.filter((c) => c.card.owner === player && c.tapped).map((c) => [c.card.id]);
    case "untapResources": {
      const tapped = mine.filter((resource) => resource.tapped);
      if (tapped.length <= card.use.count) return tapped.length > 0 ? [tapped.map(id)] : [];
      // Every different set of the full size.
      const sets = new Map<string, number[]>();
      const choose = (from: number, chosen: ResourceInPlay[]): void => {
        if (chosen.length === (card.use as { count: number }).count) {
          const key = chosen.map((resource) => resource.card.cardId).sort().join();
          if (!sets.has(key)) sets.set(key, chosen.map(id));
          return;
        }
        for (let i = from; i < tapped.length; i++) choose(i + 1, [...chosen, tapped[i]!]);
      };
      choose(0, []);
      return [...sets.values()];
    }
    case "auto":
      return card.use.effects.some((effect) => wouldHelp(state, player, null, effect)) ? [[]] : [];
    case "draw":
    case "salvage":
      return canDraw(state.players[player]) ? [[]] : [];
    case "swapResource":
      return distinct(mine).flatMap((give) => distinct(theirs).map((get) => [id(give), id(get)]));
    case "destroyResource":
      return distinct(theirs).map((resource) => [id(resource)]);
  }
}

/** The instants a player can use on an attack: boosts on their own, and shields that would block something. */
export function responsesTo(state: GameState, player: PlayerId, attack: Attack): Action[] {
  const payFor = payer(state, player);
  const actions: Action[] = [];
  const owned = attack.targets.filter((target) =>
    target.kind === "king" ? target.player === player : findCreature(state, target.id)!.card.owner === player,
  );
  for (const { id, cardId } of state.players[player].hand) {
    const card = getCard(cardId);
    if (card.kind !== "instant" || (card.timing === "ownTurn" && state.active !== player)) continue;
    const pay = payFor(card.cost);
    if (!pay) continue;
    if (card.use.op === "boost") {
      if (attack.attacker === player) actions.push({ type: "respond", card: id, pay });
      continue;
    }
    for (const target of owned) {
      if (damageTo(state, attack, target, card.use.options) < damageTo(state, attack, target)) {
        actions.push({ type: "respond", card: id, protect: target, pay });
      }
    }
  }
  return actions;
}

function abilityUses(state: GameState, creature: Creature, abilities: readonly Ability[], from: CreatureSpace): AbilityUse[] {
  const bonus = attackBonusOf(creature);
  return abilities.flatMap((ability, index): AbilityUse[] => {
    const targets = targetsFor(state, creature, from, ability);
    if (targets.length === 0) return [];
    let uses: AbilityUse[] = [{ index }];
    if (needsTarget(ability)) {
      uses = targets.flatMap((target: TargetRef): AbilityUse[] =>
        ability.target.who === "enchanted"
          ? findCreature(state, (target as { id: number }).id)!.enchantments.map(({ id }) => ({ index, target, enchantment: id }))
          : [{ index, target }],
      );
    }
    const canBoost = bonus && isAttack(ability) && ability.damage.length > 0;
    return canBoost ? uses.flatMap((use) => [use, { ...use, withBonus: true }]) : uses;
  });
}

/**
 * Everything a player can do now. Each action comes with the least wasteful payment;
 * other payments for the same action can be legal too. King attacks are listed once per amount,
 * and choices between identical resources once.
 */
export function legalActions(state: GameState, player: PlayerId): Action[] {
  if (state.winner || playerToAct(state) !== player) return [];
  const me = state.players[player];
  const payFor = payer(state, player);
  const { pending } = state;

  switch (pending?.type) {
    case "attack":
      return [...responsesTo(state, player, pending.attack), { type: "pass" }];
    case "raise": {
      const pay = payFor(creatureCard(findCreature(state, pending.creature)!).traits.raise!.cost);
      return pay ? [{ type: "raise", pay }, { type: "pass" }] : [{ type: "pass" }];
    }
    case "salvage":
      return pending.cards.map(({ id }) => ({ type: "keep", card: id }));
  }

  const actions: Action[] = [];
  if (mayRedeal(me)) actions.push({ type: "redeal" });

  for (const { id, cardId } of me.hand) {
    const card = getCard(cardId);
    if (card.kind === "resource") {
      actions.push({ type: "playResource", card: id });
      continue;
    }
    const pay = payFor(card.cost);
    if (!pay) continue;
    if (card.kind === "creature") {
      for (const space of spawnSpaces(state, player, card)) actions.push({ type: "playCreature", card: id, space, pay });
    } else if (card.kind === "enchantment") {
      for (const creature of enchantable(state, player, cardId)) {
        actions.push({ type: "playEnchantment", card: id, creature: creature.card.id, pay });
      }
    } else if (card.kind === "effect") {
      for (const choose of effectChoices(state, player, card)) actions.push({ type: "playEffect", card: id, choose, pay });
    }
  }

  for (const creature of state.creatures) {
    if (creature.card.owner !== player || creature.tapped) continue;
    const abilities = abilitiesOf(creature);
    const use = (move: { moveTo?: CreatureSpace; jump?: boolean }) => {
      const add = (ability?: AbilityUse) => {
        const pay = payFor(costToUse(state, creature, Boolean(move.jump), ability));
        if (pay) actions.push({ type: "useCreature", creature: creature.card.id, ...move, ...(ability ? { ability } : {}), pay });
      };
      if (move.moveTo) add();
      for (const ability of abilityUses(state, creature, abilities, move.moveTo ?? creature.space)) add(ability);
    };
    use({});
    const walks = routes(state, creature);
    for (const moveTo of walks.keys()) use({ moveTo });
    // Jumping to a space within walking distance would only waste the cost.
    if (jumpOf(creature)) {
      for (const moveTo of jumpSpaces(state, creature)) if (!walks.has(moveTo)) use({ moveTo, jump: true });
    }
  }

  const targets = kingTargets(state, player);
  if (targets.length > 0) {
    const untapped = me.resources.filter((resource) => !resource.tapped);
    for (const damageType of DAMAGE_TYPES) {
      for (const pay of kingPayments(damageType, untapped)) {
        for (const target of targets) actions.push({ type: "kingAttack", damageType, target: target.card.id, pay });
      }
    }
  }

  actions.push({ type: "draw" });
  return actions;
}
