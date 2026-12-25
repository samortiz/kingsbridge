import { CREATURES } from "./creatures.ts";
import { EFFECTS } from "./effects.ts";
import { ENCHANTMENTS } from "./enchantments.ts";
import { INSTANTS } from "./instants.ts";
import { RESOURCES } from "./resources.ts";
import { TOKENS } from "./tokens.ts";
import type { Card } from "./types.ts";

export * from "./types.ts";
export { isToken, TOKENS } from "./tokens.ts";
export { typesOf } from "./build.ts";
export { describeAbility, describeCard } from "./describe.ts";
export { findCardProblems } from "./validate.ts";

/** Every card that can be owned and put in a deck. */
export const CARDS: readonly Card[] = [...RESOURCES, ...CREATURES, ...INSTANTS, ...ENCHANTMENTS, ...EFFECTS];

const BY_ID = new Map([...CARDS, ...TOKENS].map((card) => [card.id, card]));

export function getCard(id: string): Card {
  const card = BY_ID.get(id);
  if (!card) throw new Error(`Unknown card "${id}"`);
  return card;
}
