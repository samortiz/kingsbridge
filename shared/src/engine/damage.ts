import type { Damage, Defence } from "../cards/index.ts";

const total = (items: readonly { amount: number }[]) => items.reduce((sum, { amount }) => sum + amount, 0);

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
