import { RESOURCES } from "./resources.ts";
import { isToken } from "./tokens.ts";
import { isAuto, type Ability, type AutoEffect, type Card, type Cost } from "./types.ts";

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
    /** Amounts, and whether the cards that it makes exist. */
    const checkAuto = (what: string, effects: readonly AutoEffect[] = []) => {
      for (const effect of effects) {
        for (const key of ["amount", "count", "times"] as const) if (key in effect) checkAmount(what, (effect as Record<string, unknown>)[key] as number);
        if ("damage" in effect) checkAmount(what, effect.damage.amount);
        if (effect.op === "summon" && !isToken(effect.token)) problem(`${what} summons an unknown creature`);
        if (effect.op === "makeResource" && !RESOURCES.some(({ id }) => id === effect.card)) problem(`${what} makes an unknown resource`);
      }
    };
    const checkAbility = (ability: Ability) => {
      const what = ability.name;
      checkCost(what, ability.cost);
      if (ability.cost.pips.length === 0) problem(`${what} has no cost`);
      if (ability.damage.length === 0 && ability.effects.length === 0) problem(`${what} does nothing`);
      const canDamage = ability.target.who === "enemy" || ability.target.who === "area";
      if (ability.damage.length > 0 && !canDamage) problem(`${what} deals damage but doesn't target enemies`);
      for (const { amount } of ability.damage) checkAmount(what, amount);
      checkAuto(what, ability.effects.filter(isAuto));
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
    if (card.kind === "creature" || card.kind === "enchantment") {
      checkAuto("last wish", card.traits.lastWish);
      checkAuto("every round", card.traits.everyRound);
      if (card.traits.everyRound?.some(({ op }) => op === "blast" || op === "strike")) problem("does damage at the start of a round");
      checkAmount("thorns", card.traits.thorns);
      checkAmount("regrow", card.traits.regrow);
    }
    if (card.kind === "creature") checkAuto("arrival", card.traits.arrival);
    if (card.kind === "instant") checkAuto("instant", card.then);
    if (card.kind === "effect" && card.use.op === "auto") checkAuto("effect", card.use.effects);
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
