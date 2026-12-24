import { describe, expect, test } from "vitest";
import { canPayWith, suggestPayment, type ResourceInPlay } from "../../src/index.ts";
import { cost } from "../../src/cards/build.ts";
import { kingPayments } from "../../src/engine/payment.ts";

const inPlay = (...cardIds: string[]): ResourceInPlay[] =>
  cardIds.map((cardId, id) => ({ card: { id, cardId, owner: "A" }, tapped: false }));

describe("which cards can pay", () => {
  test.each([
    ["FF", ["fire", "fire"], true],
    ["FF", ["fire", "water"], false],
    ["FF", ["fire-x2"], true],
    ["F", ["fire-x2"], true], // the other half is wasted
    ["F", ["fire", "fire"], false], // one card pays for nothing
    ["F", [], false],
    ["", [], true],
    ["F", ["no-type"], false],
    ["*", ["no-type"], true],
    ["**", ["water", "fire"], false], // black pips take one type
    ["**", ["water", "water"], true],
    ["**", ["no-type", "fire"], false],
    ["**", ["water-and-food"], false],
    ["**", ["water-and-food", "water"], true],
    ["F**", ["fire", "water-x2"], true], // black needn't match the coloured pips
    ["GW", ["water-and-food"], true],
    ["FE", ["electric-or-fire", "fire"], true],
    ["FE", ["electric-or-fire"], false], // gives one type, not both
    ["FF*", ["fire-x2", "electric-or-fire"], true],
  ])("%s with %j: %s", (pips, cards, expected) => {
    expect(canPayWith(cost(pips), inPlay(...cards))).toBe(expected);
  });

  test("mix allows different types for black pips", () => {
    expect(canPayWith(cost("***", "mix"), inPlay("fire", "no-type", "food"))).toBe(true);
    expect(canPayWith(cost("**", "mix"), inPlay("water-and-food"))).toBe(true);
  });
});

describe("suggested payments", () => {
  const suggest = (pips: string, ...cards: string[]) =>
    suggestPayment(cost(pips), inPlay(...cards))?.map((id) => cards[id]).sort() ?? null;

  test("waste as little as possible", () => {
    expect(suggest("F", "fire-x2", "fire")).toEqual(["fire"]);
    expect(suggest("FF", "fire", "fire-x2", "electric-or-fire")).toEqual(["fire-x2"]);
    expect(suggest("GW", "water", "food-x2", "water-and-food")).toEqual(["water-and-food"]);
  });

  test("keep flexible cards for later", () => {
    expect(suggest("*", "electric-or-fire", "fire", "no-type")).toEqual(["no-type"]);
    expect(suggest("F", "electric-or-fire", "fire")).toEqual(["fire"]);
  });

  test("find the only way to pay", () => {
    expect(suggest("FE*", "electric-or-fire", "fire", "water")).toEqual(["electric-or-fire", "fire", "water"]);
    expect(suggest("**", "fire", "water", "food")).toBeNull();
  });

  test("always pass the payment check, for every mix of cards and cost", () => {
    const pool = inPlay("fire", "fire-x2", "water", "electric-and-fire", "electric-or-fire", "water-or-food", "no-type", "food-x2");
    const costs = ["F", "FF", "FF*", "F**", "FE*", "GW", "**", "***", "WW*", "FF**", "GG**"].map((pips) => cost(pips));
    for (let bits = 0; bits < 2 ** pool.length; bits++) {
      const cards = pool.filter((_, i) => bits & (1 << i));
      for (const price of costs) {
        const ids = suggestPayment(price, cards);
        if (ids) expect(canPayWith(price, cards.filter((r) => ids.includes(r.card.id)))).toBe(true);
        else expect(canPayWith(price, cards)).toBe(false);
      }
    }
  });
});

test("king payments list each reachable amount once", () => {
  const cards = ["fire-x2", "fire", "electric-and-fire", "water", "no-type"];
  const lists = (type: Parameters<typeof kingPayments>[0]) =>
    kingPayments(type, inPlay(...cards)).map((ids) => ids.map((id) => cards[id]).sort());
  expect(lists("fire")).toEqual([["fire"], ["fire-x2"], ["fire", "fire-x2"], ["electric-and-fire", "fire", "fire-x2"]]);
  expect(lists("untyped")).toEqual([["no-type"]]);
  expect(lists("food")).toEqual([]);
  expect(kingPayments("water", inPlay("water-x2"))).toEqual([[0]]); // 1 damage isn't possible
});
