import { describe, expect, test } from "vitest";
import {
  CARDS, describeAbility, describeCard, findCardProblems, getCard, TOKENS, typesOf,
  type CreatureCard, type EnchantmentCard,
} from "../src/index.ts";
import { cost, damage } from "../src/cards/build.ts";

const creature = (id: string) => getCard(id) as CreatureCard;
const ability = (id: string, name: string) => creature(id).abilities.find((a) => a.name === name)!;

describe("catalogue", () => {
  test("has 162 cards", () => {
    const counts: Record<string, number> = {};
    for (const { kind } of CARDS) counts[kind] = (counts[kind] ?? 0) + 1;
    expect(counts).toEqual({ resource: 21, creature: 82, instant: 19, enchantment: 21, effect: 19 });
  });

  test("has no mistakes", () => {
    expect(findCardProblems([...CARDS, ...TOKENS])).toEqual([]);
  });

  test("gives every type as many cards", () => {
    const count = (type: string, kind: string) =>
      CARDS.filter((card) => card.kind === kind && (card.kind === "resource" ? (card.gives as string[]) : card.cost.pips as string[]).includes(type)).length;
    for (const kind of ["resource", "creature", "instant"]) {
      expect(new Set(["fire", "water", "food", "electric"].map((type) => count(type, kind))).size, kind).toBe(1);
    }
    // Weak and strong ones in each.
    for (const type of ["fire", "water", "food", "electric"] as const) {
      const costs = CARDS.flatMap((card) => (card.kind === "creature" && String(typesOf(card.cost)) === type ? [card.cost.pips.length] : []));
      expect(new Set(costs.map((pips) => Math.min(pips, 4))), type).toEqual(new Set([1, 2, 3, 4]));
    }
  });

  test("summoned creatures can't be collected", () => {
    expect(TOKENS.filter(({ id }) => CARDS.some((card) => card.id === id))).toEqual([]);
  });

  test("describes every card that isn't just abilities or a resource", () => {
    for (const card of CARDS) {
      const abilities = card.kind === "creature" ? card.abilities : card.kind === "enchantment" && card.ability ? [card.ability] : [];
      if (card.kind !== "resource") expect(describeCard(card).length + abilities.length, card.id).toBeGreaterThan(0);
      for (const line of [...describeCard(card), ...abilities.flatMap(describeAbility)]) {
        expect(line, card.id).not.toMatch(/undefined|NaN|\[object/);
      }
    }
  });
});

describe("special cards", () => {
  test("creature types come from the coloured pips", () => {
    expect(typesOf(creature("minnows").cost)).toEqual(["water"]);
    expect(typesOf(creature("flare-squid").cost)).toEqual(["water", "electric"]);
    expect(typesOf(creature("soldier").cost)).toEqual([]);
  });

  test("decisions that differ from the paper cards", () => {
    expect((getCard("drip") as EnchantmentCard).ability?.damage).toEqual([{ type: "water", amount: 3 }]);
    expect(creature("phoenix").traits.raise).toEqual({ cost: cost("FF"), hp: 5 });
  });

  test("who can hit a king", () => {
    const king = (id: string, name: string) => {
      const { target } = ability(id, name);
      return "king" in target ? target.king : undefined;
    };
    expect(king("flash-bomb", "Bomb")).toBe(true);
    expect(king("light-bulb", "Explode")).toBe(true);
    expect(king("lightning", "Zap")).toBe("adjacent");
    expect(king("catapult", "Shoot")).toBe(false);
    expect(king("wizard-thief", "Magic Missile")).toBe(false);
    expect(king("blob", "Swallow")).toBe(false);
  });

  test("only these costs say mix", () => {
    const mixed = CARDS.filter(
      (card) =>
        (card.kind !== "resource" && card.cost.mix) ||
        (card.kind === "creature" && card.abilities.some((a) => a.cost.mix)),
    );
    expect(mixed.map((card) => card.id).toSorted()).toEqual(["salvage", "spy-bush", "swap"]);
  });
});

describe("notation", () => {
  test("reads costs and damage", () => {
    expect(cost("FG*")).toEqual({ pips: ["fire", "food", "any"], mix: false });
    expect(damage("2F 2U")).toEqual([{ type: "fire", amount: 2 }, { type: "untyped", amount: 2 }]);
  });

  test("rejects typing mistakes", () => {
    expect(() => cost("FX")).toThrow("Unknown pip");
    expect(() => damage("F2")).toThrow("Unknown damage");
    expect(() => getCard("unicorn")).toThrow("Unknown card");
  });
});

test("validation reports broken cards", () => {
  const broken: CreatureCard = { ...creature("grunt"), hp: 0, abilities: [] };
  expect(findCardProblems([creature("grunt"), broken])).toEqual([
    "grunt: id is used twice",
    'grunt: name "Grunt" is used twice',
    "grunt: HP must be a positive whole number",
    "grunt: creature has no abilities",
  ]);
});
