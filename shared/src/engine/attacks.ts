import type { Damage } from "../cards/index.ts";
import type { ResourceType } from "../types.ts";
import { damageTo } from "./damage.ts";
import { kingDamageFrom, resourceCard } from "./payment.ts";
import { abilitiesOf, attackBonusOf, auraDamageFor, creatureRef, findCreature, isAttack, targetsFor } from "./rules.ts";
import type { AbilityUse, Action, Attack, Board, Creature, PlayerId, ResourceInPlay, TargetRef } from "./types.ts";

export function creatureAttack(board: Board, creature: Creature, use: AbilityUse, targets: TargetRef[]): Attack {
  const ability = abilitiesOf(creature)[use.index]!;
  const bonus: Damage[] = use.withBonus ? [attackBonusOf(creature)!.damage] : [];
  // Has the type of the attack itself.
  const extra = (creature.charge ?? 0) + auraDamageFor(board, creature);
  const own = ability.damage.map((part, i) => (i === 0 && extra > 0 ? { ...part, amount: part.amount + extra } : part));
  return {
    attacker: creature.card.owner,
    source: creatureRef(creature),
    ability: ability.name,
    targets,
    damage: [...own, ...bonus],
    effects: ability.effects,
    shields: [],
  };
}

export function kingAttack(player: PlayerId, type: ResourceType, cards: readonly ResourceInPlay[], target: Creature): Attack {
  const amount = cards.reduce((sum, resource) => sum + kingDamageFrom(resourceCard(resource), type), 0);
  return {
    attacker: player,
    source: { kind: "king", player },
    ability: "King's attack",
    targets: [creatureRef(target)],
    damage: [{ type, amount }],
    effects: [],
    shields: [],
  };
}

/** What each target would lose if nobody responds. Empty for actions that aren't attacks. */
export function previewDamage(
  board: Board,
  player: PlayerId,
  action: Action,
  resources: readonly ResourceInPlay[],
): { target: TargetRef; amount: number }[] {
  let attack: Attack | undefined;
  if (action.type === "kingAttack") {
    const cards = resources.filter(({ card }) => action.pay.includes(card.id));
    attack = kingAttack(player, action.damageType, cards, findCreature(board, action.target)!);
  }
  if (action.type === "useCreature" && action.ability) {
    const here = findCreature(board, action.creature)!;
    const creature = { ...here, space: action.moveTo ?? here.space };
    board = { creatures: board.creatures.map((one) => (one === here ? creature : one)) };
    const ability = abilitiesOf(creature)[action.ability.index]!;
    if (!isAttack(ability)) return [];
    const targets = action.ability.target ? [action.ability.target] : targetsFor(board, creature, creature.space, ability);
    attack = creatureAttack(board, creature, action.ability, targets);
    if (ability.effects.some(({ op }) => op === "killTarget")) {
      return targets.flatMap((target) => (target.kind === "creature" ? [{ target, amount: findCreature(board, target.id)!.hp }] : []));
    }
  }
  if (!attack) return [];
  const { targets } = attack;
  return targets.map((target) => ({ target, amount: damageTo(board, attack, target) }));
}
