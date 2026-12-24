import { expect, test } from "vitest";
import { CARDS, describeAbility, describeCard } from "@kingsbridge/shared";
import { creatureAt, position } from "../../shared/test/engine/helpers.ts";
import { abilityMarks, cardMarks, creatureMarks, enchantmentsMark } from "../src/components/marks.ts";

test("every rule of every card has a symbol", () => {
  for (const card of CARDS) {
    const abilities = card.kind === "creature" ? card.abilities : card.kind === "enchantment" && card.ability ? [card.ability] : [];
    expect(cardMarks(card).map(({ label }) => label), card.name).toEqual(describeCard(card));
    for (const ability of abilities) expect(abilityMarks(ability).map(({ label }) => label), `${card.name}: ${ability.name}`).toEqual(describeAbility(ability));
  }
});

test("a creature in play adds up its enchantments", () => {
  const creature = creatureAt(position({ A: { creatures: { M1: "fire-ball" } } }), "M1");
  creature.enchantments = ["dry", "wet", "shock", "sprint"].map((cardId, i) => ({ id: 900 + i, cardId, owner: "A" }));
  expect(creatureMarks(creature).map(({ label }) => label)).toEqual([
    "Defence: -4 water and -2 fire and -2 any", "Shock: +2 electric damage, added to another attack", "Can move 2 spaces",
  ]);
  expect(enchantmentsMark(creature)[0]!.label).toBe("Enchantments: Dry, Wet, Shock, Sprint");
});
