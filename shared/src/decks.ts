import { CARDS, getCard, type Card } from "./cards/index.ts";
import { RESOURCE_TYPES } from "./types.ts";

export const DECK_SIZE = 40;
export const MAX_COPIES = 3;

/** Why a list of card ids isn't a legal deck. Empty when it is. */
export function findDeckProblems(deck: readonly string[]): string[] {
  const problems: string[] = [];
  if (deck.length !== DECK_SIZE) problems.push(`A deck needs ${DECK_SIZE} cards; this one has ${deck.length}`);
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

function deck(counts: Record<string, number>): string[] {
  return Object.entries(counts).flatMap(([id, count]) => Array<string>(count).fill(getCard(id).id));
}

/** The decks a new player chooses from. */
export const STARTER_DECKS = {
  fire: deck({
    "fire": 14, "fire-x2": 2, "no-type": 2,
    "fire-ball": 3, "candle": 3, "campfire": 2, "lava-lump": 2, "fire-worm": 2, "grunt": 2,
    "flaming-sword": 2, "fire-shield": 2, "obsidian-skin": 1, "fizz-blizz": 1, "untap": 1, "boost": 1,
  }),
  water: deck({
    "water": 14, "water-x2": 2, "no-type": 2,
    "dace": 3, "trout": 3, "minnows": 2, "mackerel": 2, "barracuda": 2, "grunt": 2,
    "splash": 2, "water-shield": 2, "liquid-skin": 1, "wet": 1, "untap": 1, "boost": 1,
  }),
  food: deck({
    "food": 14, "food-x2": 2, "no-type": 2,
    "furry": 3, "fox": 3, "chompy": 2, "leech": 2, "blob": 2, "grunt": 2,
    "rot": 2, "leaf-shield": 2, "bark-skin": 1, "block": 1, "untap": 1, "boost": 1,
  }),
  electric: deck({
    "electric": 14, "electric-x2": 2, "no-type": 2,
    "spark": 3, "electric-eel": 3, "twinkle": 2, "live-wire": 2, "light-bulb": 2, "grunt": 2,
    "zap": 2, "energy-shield": 2, "resistance-skin": 1, "dry": 1, "untap": 1, "boost": 1,
  }),
} as const satisfies Record<string, readonly string[]>;

/** A legal deck of two random types, good for trying out unusual cards. `random` gives numbers from 0 to 1. */
export function randomDeck(random: () => number): string[] {
  const shuffled = <T>(items: readonly T[]) =>
    items.map((item) => ({ item, order: random() })).sort((a, b) => a.order - b.order).map(({ item }) => item);
  const types = shuffled(RESOURCE_TYPES).slice(0, 2);
  const fits = (card: Card) =>
    card.kind === "resource"
      ? !card.basic && card.gives.every((type) => type !== "none" && types.includes(type))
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
