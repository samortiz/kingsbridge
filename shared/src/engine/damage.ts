import { typesOf, type Damage, type Defence } from "../cards/index.ts";
import { creatureCard, defencesOf, findCreature, sameTarget } from "./rules.ts";
import type { Attack, GameState, TargetRef } from "./types.ts";

export const total = (items: readonly { amount: number }[]): number => items.reduce((sum, { amount }) => sum + amount, 0);

/**
 * The damage left after a target's reductions. Typed reductions lower damage of their type;
 * then the black ("any") reductions lower whatever is left, once for the whole attack.
 */
export function damageAfter(damage: readonly Damage[], defences: readonly Defence[]): number {
  const types = new Set(damage.map(({ type }) => type));
  let left = 0;
  for (const type of types) {
    const dealt = total(damage.filter((part) => part.type === type));
    const reduced = total(defences.filter((part) => part.type === type));
    left += Math.max(0, dealt - reduced);
  }
  return Math.max(0, left - total(defences.filter(({ type }) => type === "any")));
}

/** As damageAfter, with each shield using whichever of its options blocks the most. */
function damageAfterShields(
  damage: readonly Damage[],
  defences: readonly Defence[],
  shields: readonly (readonly Defence[])[],
): number {
  const [shield, ...rest] = shields;
  if (!shield) return damageAfter(damage, defences);
  return Math.min(...shield.map((option) => damageAfterShields(damage, [...defences, option], rest)));
}

/** The attack's damage to one target before reductions, with any "against" bonus. */
export function damageBefore(state: GameState, attack: Attack, target: TargetRef): Damage[] {
  if (attack.source.kind === "king" || target.kind === "king") return attack.damage;
  const { bonus } = creatureCard(findCreature(state, attack.source.id)!).traits;
  const types = typesOf(creatureCard(findCreature(state, target.id)!).cost);
  return bonus && types.includes(bonus.against) ? [...attack.damage, bonus.damage] : attack.damage;
}

/** What one target of an attack would lose, optionally with one more shield. */
export function damageTo(state: GameState, attack: Attack, target: TargetRef, extra?: readonly Defence[]): number {
  const defences = target.kind === "king" ? [] : defencesOf(findCreature(state, target.id)!);
  const shields = attack.shields.filter((shield) => sameTarget(shield.target, target)).map(({ options }) => options);
  if (extra) shields.push(extra);
  return damageAfterShields(damageBefore(state, attack, target), defences, shields);
}
