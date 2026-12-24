import { getCard, type Cost } from "../cards/index.ts";
import { RESOURCE_TYPES, type DamageType } from "../types.ts";
import { kingPayments, suggestPayment } from "./payment.ts";
import { creatureCard, enemyTargets, isPlainAttack, kingTargets, mayRedeal, routes, spawnSpaces } from "./rules.ts";
import type { Action, GameState, PlayerId } from "./types.ts";

const DAMAGE_TYPES: readonly DamageType[] = [...RESOURCE_TYPES, "untyped"];

/**
 * Everything a player can do now. Each action comes with the least wasteful payment;
 * other payments for the same action can be legal too. King attacks are listed once per amount.
 */
export function legalActions(state: GameState, player: PlayerId): Action[] {
  if (state.winner || state.active !== player) return [];
  const me = state.players[player];
  const untapped = me.resources.filter((resource) => !resource.tapped);
  const actions: Action[] = [];

  const payments = new Map<Cost, number[] | null>();
  const paymentFor = (cost: Cost): number[] | null => {
    if (!payments.has(cost)) payments.set(cost, suggestPayment(cost, untapped));
    return payments.get(cost)!;
  };

  if (mayRedeal(me)) actions.push({ type: "redeal" });

  for (const { id, cardId } of me.hand) {
    const card = getCard(cardId);
    if (card.kind === "resource") actions.push({ type: "playResource", card: id });
    if (card.kind === "creature") {
      const pay = paymentFor(card.cost);
      if (!pay) continue;
      for (const space of spawnSpaces(state, player, card)) actions.push({ type: "playCreature", card: id, space, pay });
    }
  }

  for (const creature of state.creatures) {
    if (creature.card.owner !== player || creature.tapped) continue;
    const id = creature.card.id;
    const { abilities } = creatureCard(creature);
    for (const moveTo of [undefined, ...routes(state, creature).keys()]) {
      const move = moveTo ? { moveTo } : {};
      if (moveTo) actions.push({ type: "useCreature", creature: id, ...move, pay: [] });
      abilities.forEach((ability, index) => {
        const pay = isPlainAttack(ability) ? paymentFor(ability.cost) : null;
        if (!pay) return;
        for (const target of enemyTargets(state, player, moveTo ?? creature.space, ability)) {
          actions.push({ type: "useCreature", creature: id, ...move, ability: { index, target }, pay });
        }
      });
    }
  }

  const targets = kingTargets(state, player);
  if (targets.length > 0) {
    for (const damageType of DAMAGE_TYPES) {
      for (const pay of kingPayments(damageType, untapped)) {
        for (const target of targets) actions.push({ type: "kingAttack", damageType, target: target.card.id, pay });
      }
    }
  }

  actions.push({ type: "draw" });
  return actions;
}
