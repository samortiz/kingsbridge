import type { DamageType, ResourceType } from "../types.ts";
import type { Ability, AutoEffect, Cost, Damage, Pip, Range } from "./types.ts";

const PIPS: Record<string, Pip> = { F: "fire", W: "water", G: "food", E: "electric", "*": "any" };
const DAMAGE: Record<string, DamageType> = { F: "fire", W: "water", G: "food", E: "electric", U: "untyped" };

/** Reads a cost in the notation of docs/cards.md: "FF*" is two fire and one any. */
export function cost(text: string, mix?: "mix"): Cost {
  const pips = [...text].map((letter) => {
    const pip = PIPS[letter];
    if (!pip) throw new Error(`Unknown pip "${letter}" in cost "${text}"`);
    return pip;
  });
  return { pips, mix: mix === "mix" };
}

export const FREE = cost("");

/** Reads damage such as "2F" or "2F 2G". U is untyped (black). */
export function damage(text: string): Damage[] {
  return text.split(" ").map((part) => {
    const match = /^(\d+)([FWGEU])$/.exec(part);
    if (!match) throw new Error(`Unknown damage "${part}"`);
    return { amount: Number(match[1]), type: DAMAGE[match[2]!]! };
  });
}

/** An attack on one enemy at range 1, including a king, unless `more` says otherwise. */
export function attack(name: string, pips: string, amount: string, more: Partial<Ability> = {}): Ability {
  return {
    name,
    cost: cost(pips),
    target: { who: "enemy", range: 1, king: true },
    damage: damage(amount),
    effects: [],
    ...more,
  };
}

/** An ability that deals no direct damage. */
export function ability(name: string, pips: string, rest: Pick<Ability, "target" | "effects"> & Partial<Ability>): Ability {
  return { name, cost: cost(pips), damage: [], ...rest };
}

export function healSelf(name: string, pips: string, amount: number): Ability {
  return ability(name, pips, { target: { who: "self" }, effects: [{ op: "heal", amount }] });
}

/** An ability without anything to choose. */
export const doing = (name: string, pips: string, ...effects: AutoEffect[]): Ability => ability(name, pips, { target: { who: "none" }, effects });

export const summon = (token: string, count = 1): AutoEffect => ({ op: "summon", token, count });
export const blast = (amount: string, range: Range): AutoEffect => ({ op: "blast", damage: damage(amount)[0]!, range });
export const strike = (amount: string, times: number): AutoEffect => ({ op: "strike", damage: damage(amount)[0]!, times });
export const healAll = (amount: number, range: Range): AutoEffect => ({ op: "healAll", amount, range });
export const charge = (amount: number, range: Range): AutoEffect => ({ op: "charge", amount, range });
export const drawCards = (count: number): AutoEffect => ({ op: "draw", count });

/** A creature's types are the colours in its play cost. */
export function typesOf(playCost: Cost): ResourceType[] {
  return [...new Set(playCost.pips)].filter((pip) => pip !== "any");
}
