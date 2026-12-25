import { CARDS, getCard, type Card } from "./cards/index.ts";
import { RESOURCE_TYPES } from "./types.ts";

export const DECK_SIZE = 40;
export const MAX_COPIES = 3;

/** Why a list of card ids isn't a legal deck. Empty when it is. */
export function findDeckProblems(deck: readonly string[]): string[] {
  const problems = findDraftProblems(deck);
  if (deck.length < DECK_SIZE) problems.unshift(sizeProblem(deck));
  return problems;
}

const sizeProblem = (deck: readonly string[]) => `A deck needs ${DECK_SIZE} cards; this one has ${deck.length}`;

/** Why a list of card ids can't even be kept as an unfinished deck: things that adding cards won't solve. */
export function findDraftProblems(deck: readonly string[]): string[] {
  const problems: string[] = [];
  if (deck.length > DECK_SIZE) problems.push(sizeProblem(deck));
  const counts = new Map<string, number>();
  for (const id of deck) counts.set(id, (counts.get(id) ?? 0) + 1);
  for (const [id, count] of counts) {
    const card = CARDS.find((known) => known.id === id);
    if (!card) problems.push(`Unknown card "${id}"`);
    else if (count > MAX_COPIES && !(card.kind === "resource" && card.basic)) {
      problems.push(`${card.name}: ${count} copies, but the limit is ${MAX_COPIES}`);
    }
  }
  return problems;
}

/** A deck from the number of copies of each card. */
export function deck(counts: Record<string, number>): string[] {
  return Object.entries(counts).flatMap(([id, count]) => Array<string>(count).fill(getCard(id).id));
}

/** The decks a new player chooses from. Made to be even against each other: check with `npm run balance` after a change. */
export const STARTER_DECKS = {
  fire: deck({
    "fire": 12, "fire-x2": 2,
    "fire-ball": 3, "campfire": 3, "lava-lump": 2, "phoenix": 1, "candle": 2, "grunt": 3, "soldier": 1,
    "flaming-sword": 2, "fire-shield": 2, "obsidian-skin": 2, "salvage": 1, "untap": 1, "boost": 1, "kindle": 2,
  }),
  water: deck({
    "water": 12, "water-x2": 2,
    "dace": 3, "trout": 3, "mackerel": 3, "barracuda": 2, "shrimp": 1, "grunt": 2, "soldier": 3,
    "splash": 3, "water-shield": 2, "block": 1, "untap": 1, "boost": 1, "bubble": 1,
  }),
  food: deck({
    "food": 12, "food-x2": 2,
    "furry": 3, "leech": 2, "fox": 3, "chompy": 2, "blob": 1, "bee": 1, "mushroom": 1, "grunt": 2, "soldier": 2,
    "rot": 2, "shield": 2, "wet": 1, "untap": 1, "boost": 1, "moss": 2,
  }),
  electric: deck({
    "electric": 12, "electric-x2": 2,
    "electric-eel": 3, "live-wire": 3, "spark": 1, "twinkle": 1, "tentacular": 1, "firefly": 1, "battery": 1, "grunt": 3, "soldier": 2,
    "zap": 3, "static": 1, "energy-shield": 1, "fizz-blizz": 1, "wet": 1, "overcharge": 1, "untap": 1, "boost": 1,
  }),
} as const satisfies Record<string, readonly string[]>;

/** Stronger decks that the computer can play with. They have fewer resources, because only a few are drawn in a match. Found by playing many decks against the starters; `server/test/computer.test.ts` checks them. */
export const STRONG_DECKS = {
  fire: deck({
    "fire": 11, "fire-x2": 3,
    "fire-ball": 3, "candle": 3, "lava-lump": 2, "campfire": 3, "grunt": 2, "soldier": 3, "fencer": 3, "flaming-sword": 3, "fire-shield": 2, "shield": 2,
  }),
  water: deck({
    "water": 11, "water-x2": 3,
    "dace": 3, "trout": 3, "mackerel": 2, "barracuda": 2, "frog": 2, "soldier": 3, "fencer": 3, "splash": 3, "water-shield": 3, "shield": 2,
  }),
  food: deck({
    "food": 11, "food-x2": 3,
    "furry": 3, "fox": 3, "parasite": 3, "chompy": 3, "grunt": 2, "soldier": 3, "fencer": 3, "rot": 3, "shield": 3,
  }),
  electric: deck({
    "electric": 11, "electric-x2": 3,
    "electric-eel": 3, "live-wire": 3, "spark": 2, "grunt": 3, "soldier": 3, "fencer": 3, "zap": 3, "energy-shield": 3, "shield": 3,
  }),
  fireWater: deck({
    "fire": 4, "water": 4, "fire-x2": 2, "water-x2": 2,
    "fire-ball": 3, "lava-lump": 2, "trout": 3, "dace": 3, "mackerel": 2, "soldier": 3, "fencer": 3, "flaming-sword": 3, "splash": 3, "shield": 3,
  }),
  fireFood: deck({
    "fire": 4, "food": 4, "fire-x2": 2, "food-x2": 2,
    "fire-ball": 3, "candle": 3, "furry": 3, "fox": 3, "soldier": 3, "fencer": 3, "chompy": 1, "flaming-sword": 3, "rot": 3, "shield": 3,
  }),
  waterElectric: deck({
    "water": 4, "electric": 4, "water-x2": 2, "electric-x2": 2,
    "electric-eel": 3, "live-wire": 1, "trout": 3, "dace": 3, "soldier": 3, "fencer": 3, "grunt": 2, "splash": 3, "zap": 3, "energy-shield": 1, "shield": 3,
  }),
  // Full of creatures and effects that act by themselves.
  embers: deck({
    "fire": 11, "fire-x2": 3,
    "candle": 3, "ember-cat": 3, "fire-ball": 3, "campfire": 2, "torch-bearer": 2, "salamander": 2, "smoke-imp": 1, "flaming-sword": 3, "kindle": 2, "fire-shield": 2, "fireworks": 1, "shield": 2,
  }),
  reef: deck({
    "water": 11, "water-x2": 3,
    "shrimp": 3, "frog": 3, "crab": 3, "dace": 3, "seahorse": 1, "shark": 1, "octopus": 1, "whale": 1, "splash": 3, "tidal-force": 1, "bubble": 2, "fishing": 2, "water-shield": 2,
  }),
  hive: deck({
    "food": 11, "food-x2": 3,
    "bee": 3, "mushroom": 3, "hedgehog": 2, "rabbit": 2, "beehive": 2, "bear": 1, "furry": 3, "rot": 3, "vitamins": 2, "garden": 2, "picnic": 2, "overgrowth": 1,
  }),
  machines: deck({
    "electric": 11, "electric-x2": 3,
    "firefly": 3, "battery": 2, "robot": 3, "toaster": 2, "generator": 1, "thunderbird": 1, "spark": 2, "magnet": 2, "zap": 3, "static": 2, "overcharge": 2, "force-field": 2, "turbo": 1,
  }),
} as const satisfies Record<string, readonly string[]>;

/** A legal deck of two random types, good for trying out unusual cards. `random` gives numbers from 0 to 1. */
export function randomDeck(random: () => number): string[] {
  const shuffled = <T>(items: readonly T[]) =>
    items.map((item) => ({ item, order: random() })).sort((a, b) => a.order - b.order).map(({ item }) => item);
  const types = shuffled(RESOURCE_TYPES).slice(0, 2);
  const fits = (card: Card) =>
    card.kind === "resource"
      ? !card.basic && card.gives.every((type) => types.includes(type))
      : card.cost.pips.every((pip) => pip === "any" || types.includes(pip));
  const pick = (kind: (card: Card) => boolean, count: number) =>
    shuffled(CARDS.filter((card) => fits(card) && kind(card)).flatMap((card) => Array<string>(MAX_COPIES).fill(card.id))).slice(0, count);

  const special = pick((card) => card.kind === "resource", 4);
  const basics = Array.from({ length: 14 }, (_, i) => types[i % 2]!);
  return [
    ...basics,
    ...special,
    ...pick((card) => card.kind === "creature", 13),
    ...pick((card) => card.kind !== "creature" && card.kind !== "resource", 9),
  ];
}
