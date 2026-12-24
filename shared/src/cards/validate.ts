import type { Ability, Card, Cost } from "./types.ts";

/** Finds mistakes that the types can't catch. Returns one message per problem. */
export function findCardProblems(cards: readonly Card[]): string[] {
  const problems: string[] = [];
  const ids = new Set<string>();
  const names = new Set<string>();

  for (const card of cards) {
    const problem = (text: string) => problems.push(`${card.id}: ${text}`);
    const checkAmount = (what: string, amount: number | undefined) => {
      if (amount !== undefined && !(Number.isInteger(amount) && amount > 0)) problem(`${what} must be a positive whole number`);
    };
    const checkCost = (what: string, { pips, mix }: Cost) => {
      if (mix && pips.filter((pip) => pip === "any").length < 2) problem(`${what} says "mix" without two black pips`);
    };
    const checkAbility = (ability: Ability) => {
      const what = ability.name ?? "unnamed ability";
      checkCost(what, ability.cost);
      if (ability.cost.pips.length === 0) problem(`${what} has no cost`);
      if (ability.damage.length === 0 && ability.effects.length === 0) problem(`${what} does nothing`);
      const canDamage = ability.target.who === "enemy" || ability.target.who === "area";
      if (ability.damage.length > 0 && !canDamage) problem(`${what} deals damage but doesn't target enemies`);
      for (const { amount } of ability.damage) checkAmount(what, amount);
      for (const effect of ability.effects) {
        if ("amount" in effect) checkAmount(what, effect.amount);
        if ("damage" in effect) checkAmount(what, effect.damage.amount);
      }
    };

    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(card.id)) problem("id must be lower-case words joined by hyphens");
    if (ids.has(card.id)) problem("id is used twice");
    if (names.has(card.name)) problem(`name "${card.name}" is used twice`);
    ids.add(card.id);
    names.add(card.name);

    if (card.kind !== "resource") checkCost("play cost", card.cost);
    switch (card.kind) {
      case "resource":
        if (card.gives.length === 0) problem("gives nothing");
        if (card.choice && new Set(card.gives).size < 2) problem("offers a choice of one type");
        break;
      case "creature":
        checkAmount("HP", card.hp);
        if (card.cost.pips.length === 0) problem("creature is free");
        if (card.abilities.length === 0) problem("creature has no abilities");
        card.abilities.forEach(checkAbility);
        break;
      case "enchantment":
        if (!card.ability && Object.keys(card.traits).length === 0) problem("enchantment does nothing");
        if (card.ability) checkAbility(card.ability);
        break;
    }
  }
  return problems;
}
