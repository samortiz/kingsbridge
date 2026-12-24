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

/** What the computer plays with on Hard. Found by playing many decks against the starters; `server/test/computer.test.ts` checks them. */
export const HARD_DECKS = {
  fire: deck({
    "fire": 15, "fire-x2": 3,
    "fire-ball": 3, "candle": 3, "lava-lump": 3, "fire-worm": 3, "flash-bomb": 2, "worker": 2, "flaming-sword": 2, "fire-shield": 2, "rock-skin": 2,
  }),
  water: deck({
    "water": 15, "water-x2": 3,
    "dace": 3, "trout": 3, "mackerel": 2, "barracuda": 2, "soldier": 2, "fencer": 3, "splash": 3, "water-shield": 2, "fizz-blizz": 1, "block": 1,
  }),
  food: deck({
    "food": 13, "food-x2": 3,
    "furry": 2, "fox": 3, "spy-bush": 2, "blob": 2, "tree": 2, "grunt": 2, "soldier": 3, "fencer": 3, "rot": 3, "untap": 2,
  }),
  electric: deck({
    "electric": 14, "electric-x2": 3,
    "electric-eel": 3, "live-wire": 2, "grunt": 3, "soldier": 3, "fencer": 3, "wizard-thief": 2, "zap": 3, "energy-shield": 2, "dry": 1, "block": 1,
  }),
  fireWater: deck({
    "fire": 6, "water": 8, "fire-x2": 3, "water-x2": 3,
    "phoenix": 2, "trout": 3, "mackerel": 1, "grunt": 2, "soldier": 2, "fencer": 3, "fire-shield": 3, "water-shield": 1, "rock-skin": 1, "restore": 2,
  }),
  fireFood: deck({
    "fire": 6, "food": 6, "fire-x2": 3, "food-x2": 2,
    "fire-ball": 2, "candle": 2, "lava-lump": 2, "fox": 3, "leech": 2, "tree": 2, "soldier": 3, "fencer": 2, "flaming-sword": 3, "rot": 1, "shield": 1,
  }),
  waterElectric: deck({
    "water": 6, "electric": 7, "water-x2": 2, "electric-x2": 2,
    "electric-eel": 3, "trout": 2, "flare-squid": 2, "grunt": 3, "soldier": 3, "fencer": 3, "splash": 2, "zap": 2, "shock": 2, "rock-skin": 1,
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
