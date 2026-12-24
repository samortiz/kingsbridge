import { CREATURES } from "./creatures.ts";
import { EFFECTS } from "./effects.ts";
import { ENCHANTMENTS } from "./enchantments.ts";
import { INSTANTS } from "./instants.ts";
import { RESOURCES } from "./resources.ts";
import type { Card } from "./types.ts";

export * from "./types.ts";
export { typesOf } from "./build.ts";
export { describeAbility, describeCard } from "./describe.ts";
export { findCardProblems } from "./validate.ts";

/** Every card in the game. */
export const CARDS: readonly Card[] = [...RESOURCES, ...CREATURES, ...INSTANTS, ...ENCHANTMENTS, ...EFFECTS];

const BY_ID = new Map(CARDS.map((card) => [card.id, card]));

export function getCard(id: string): Card {
  const card = BY_ID.get(id);
  if (!card) throw new Error(`Unknown card "${id}"`);
  return card;
}
