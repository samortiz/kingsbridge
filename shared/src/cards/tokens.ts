import { attack, cost } from "./build.ts";
import type { CreatureCard } from "./types.ts";

function token(id: string, name: string, type: string, hp: number, ability: CreatureCard["abilities"][number], traits: CreatureCard["traits"] = {}): CreatureCard {
  return { kind: "creature", id, name, cost: cost(type), hp, abilities: [ability], traits };
}

/**
 * Creatures that only other cards can bring into play. They can't be owned or put in a deck, and are gone when they die.
 * Their cost only says which type they have.
 */
export const TOKENS: readonly CreatureCard[] = [
  token("ember", "Ember", "F", 2, attack("Singe", "F", "2F")),
  token("tadpole", "Tadpole", "W", 2, attack("Nibble", "W", "2W")),
  token("sprout", "Sprout", "G", 3, attack("Poke", "G", "2G")),
  token("bunny", "Bunny", "G", 3, attack("Kick", "G", "2G"), { moves: 2 }),
  token("little-bee", "Little Bee", "G", 1, attack("Sting", "G", "2G"), { haste: true }),
  token("sparkling", "Sparkling", "E", 2, attack("Zap", "E", "2E"), { haste: true }),
  token("chick", "Chick", "G", 3, attack("Peck", "*", "2U")),
  token("skeleton", "Skeleton", "*", 3, attack("Rattle", "*", "2U")),
];

const IDS: ReadonlySet<string> = new Set(TOKENS.map(({ id }) => id));

export const isToken = (cardId: string): boolean => IDS.has(cardId);
