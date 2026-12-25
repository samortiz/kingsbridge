import { CARDS, getCard, type Card, type ResourceCard } from "./cards/index.ts";
import { DECK_SIZE, findDeckProblems, MAX_COPIES } from "./decks.ts";
import { type Collection } from "./economy.ts";
import { CARD_RATINGS } from "./ratings.ts";
import { RESOURCE_TYPES, type ResourceType } from "./types.ts";

// Checks decks and makes them (docs/decks.md). The numbers come from simulated matches: `npm run decks`.

/** Fewest and most cards of a good deck, and what the builder aims for. */
export const IDEAL = {
  resources: { min: 13, max: 19, aim: 16 },
  creatures: { min: 10, max: 17, aim: 13 },
  /** Instants, enchantments and effects. */
  others: { min: 7, max: 17, aim: 11 },
  /** Cards that cost 3 or more. */
  expensive: { min: 0, max: 7, aim: 5 },
} as const;

export const DECK_STYLES = ["balanced", "fast", "big"] as const;
export type DeckStyle = (typeof DECK_STYLES)[number];

type OtherCard = Exclude<Card, ResourceCard>;

const ratingOf = (card: OtherCard): number => CARD_RATINGS[card.id] ?? 50;
const costOf = (card: OtherCard): number => card.cost.pips.length;
const isType = (pip: string): pip is ResourceType => pip !== "any" && pip !== "none";
const count = <T>(list: readonly T[], test: (one: T) => boolean): number => list.filter(test).length;
const split = (cards: readonly string[]) => {
  const all = cards.map(getCard);
  return {
    resources: all.filter((card): card is ResourceCard => card.kind === "resource"),
    others: all.filter((card): card is OtherCard => card.kind !== "resource"),
  };
};

type PerType = Record<ResourceType, number>;
const perType = (of: (type: ResourceType) => number): PerType => Object.fromEntries(RESOURCE_TYPES.map((type) => [type, of(type)])) as PerType;
/** How many symbols of each type the cards cost. */
const needsOf = (others: readonly OtherCard[]): PerType => perType((type) => others.reduce((sum, card) => sum + count(card.cost.pips, (pip) => pip === type), 0));
/** How many symbols of each type the resources give. A card that gives one of two counts half for each. */
const givesOf = (resources: readonly ResourceCard[]): PerType =>
  perType((type) => resources.reduce((sum, card) => sum + count(card.gives, (one) => one === type) / (card.choice ? card.gives.length : 1), 0));
const total = (counts: PerType): number => RESOURCE_TYPES.reduce((sum, type) => sum + counts[type], 0);

export interface BuildOptions {
  collection: Collection;
  /** One or two types. Without them, the builder picks what the collection is best at. */
  types?: readonly ResourceType[];
  style?: DeckStyle;
  /** Cards to use before any others, as far as they fit. */
  keep?: readonly string[];
  resources?: number;
  creatures?: number;
}

export interface BuiltDeck {
  cards: string[];
  types: ResourceType[];
  /** What the player should know about it, such as a type that was added. */
  notes: string[];
}

/** Symbols that the cards of a deck should at least cost of each type that the player asked for. */
const ENOUGH = 8;

/** More than any difference in rating. */
const KEEP = 100;

/** The best cards in these types, with their average rating. */
function pickOthers(options: BuildOptions, types: readonly ResourceType[], size: number, creatures: number): { cards: OtherCard[]; rating: number } {
  const { collection, style = "balanced", keep = [] } = options;
  const pool = CARDS.filter((card): card is OtherCard =>
    card.kind !== "resource" && card.cost.pips.every((pip) => !isType(pip) || types.includes(pip)));
  const left = new Map(pool.map((card) => [card, Math.min(MAX_COPIES, collection[card.id] ?? 0)]));
  const kept = new Map(pool.map((card) => [card, count(keep, (id) => id === card.id)]));
  const cards: OtherCard[] = [];
  const maxExpensive = { fast: 1, balanced: IDEAL.expensive.aim, big: 12 }[style];
  const worth = (card: OtherCard): number => {
    const cost = costOf(card);
    const isExpensive = cost >= 3;
    let value = ratingOf(card);
    const expensive = count(cards, (one) => costOf(one) >= 3);
    if (count(cards, (one) => one === card) < kept.get(card)! && !(isExpensive && expensive >= IDEAL.expensive.max)) value += KEEP;
    if (style === "fast") value -= 1.5 * cost;
    if (style === "big" && isExpensive && card.kind === "creature") value += 6;
    if (isExpensive && expensive >= maxExpensive) value -= 10;
    // Both types that were asked for should be in the deck.
    if (options.types?.length === 2 && types.some((type) => card.cost.pips.includes(type) && needsOf(cards)[type] < ENOUGH)) value += 8;
    return value;
  };
  const take = (until: number, test: (card: OtherCard) => boolean) => {
    while (cards.length < until) {
      const best = pool.filter((card) => left.get(card)! > 0 && test(card)).map((card) => ({ card, value: worth(card) }))
        .reduce<{ card: OtherCard; value: number } | null>((a, b) => (a && a.value >= b.value ? a : b), null);
      if (!best) return;
      left.set(best.card, left.get(best.card)! - 1);
      cards.push(best.card);
    }
  };
  take(Math.min(creatures, size), ({ kind }) => kind === "creature");
  take(size, ({ kind }) => kind !== "creature");
  // Too few other cards: more creatures.
  take(size, () => true);
  return { cards, rating: cards.reduce((sum, card) => sum + ratingOf(card), 0) / Math.max(1, cards.length) };
}

/** The resources that pay best for these cards. */
function pickResources(collection: Collection, others: readonly OtherCard[], types: readonly ResourceType[], size: number): string[] {
  const needs = needsOf(others);
  // Every type gets some, also when hardly anything needs it.
  const wanted = perType((type) => (types.includes(type) ? Math.max(needs[type], 1) : 0));
  const special = CARDS.filter((card): card is ResourceCard => card.kind === "resource" && !card.basic && card.gives.every((one) => isType(one) && types.includes(one)))
    .flatMap((card) => Array<ResourceCard>(Math.min(MAX_COPIES, collection[card.id] ?? 0)).fill(card));
  const picked: ResourceCard[] = [];
  /** How far the symbols are from the shares that the cards ask for. */
  const mismatch = (resources: readonly ResourceCard[]) => {
    const gives = givesOf(resources);
    return RESOURCE_TYPES.reduce((sum, type) => sum + Math.abs(gives[type] / Math.max(1, total(gives)) - wanted[type] / total(wanted)), 0);
  };
  const add = (from: ResourceCard[]) => {
    const best = from.map((card) => ({ card, off: mismatch([...picked, card]) })).reduce((a, b) => (b.off < a.off ? b : a));
    picked.push(best.card);
    return best.card;
  };
  // Cards that give two symbols first, because they count double. "Or" cards only help a deck with two types, and no more than the double ones.
  for (const list of [special.filter(({ choice }) => !choice), special.filter(({ choice }) => choice)]) {
    while (picked.length < size - types.length * 2) {
      // Not more of a type than its share of all the symbols the deck will have.
      const fits = list.filter((card) => {
        const all = [...picked, card];
        const [gives, symbols] = [givesOf(all), size + count(all, ({ choice }) => !choice)];
        return types.every((type) => gives[type] <= (wanted[type] / total(wanted)) * symbols + 1);
      });
      if (fits.length === 0) break;
      list.splice(list.indexOf(add(fits)), 1);
    }
  }
  const basics = types.map((type) => getCard(type) as ResourceCard);
  while (picked.length < size) add(basics);
  return picked.map(({ id }) => id);
}

const combinations = (): ResourceType[][] =>
  RESOURCE_TYPES.flatMap((one, i) => [[one], ...RESOURCE_TYPES.slice(i + 1).map((two) => [one, two])]);
const nameOf = (type: ResourceType): string => type[0]!.toUpperCase() + type.slice(1);

/** Makes a legal deck from the cards a player owns. */
export function buildDeck(options: BuildOptions): BuiltDeck {
  const { collection } = options;
  const resources = options.resources ?? IDEAL.resources.aim;
  const creatures = options.creatures ?? IDEAL.creatures.aim;
  const size = DECK_SIZE - resources;
  const asked = RESOURCE_TYPES.filter((type) => options.types?.includes(type));
  const attempt = (types: ResourceType[]) => {
    const { cards, rating } = pickOthers(options, types, size, creatures);
    // A missing card becomes one more resource, which is worth less than any card. One type is easier to pay for.
    return { types, cards, score: rating - (size - cards.length) * 2 + (types.length === 1 ? 1 : 0) };
  };
  const best = (all: ResourceType[][]) => all.map(attempt).reduce((a, b) => (b.score > a.score ? b : a));

  let made = asked.length > 0 ? attempt(asked) : best(combinations());
  const notes: string[] = [];
  if (asked.length === 1 && made.cards.length < size) {
    const missing = size - made.cards.length;
    const two = best(RESOURCE_TYPES.filter((type) => type !== asked[0]).map((type) => [asked[0]!, type]));
    if (two.cards.length > made.cards.length) {
      const [first, added] = [asked[0]!, two.types.find((type) => type !== asked[0])!].map(nameOf);
      notes.push(needsOf(two.cards)[asked[0]!] > 0
        ? `You own too few ${first} cards for a whole deck (${missing} more needed), so ${added} was added.`
        : `You don't own ${first} cards to build with, so this is a ${added} deck.`);
      made = two;
    }
  }
  const missing = size - made.cards.length;
  if (missing > 0) notes.push(`You own too few cards that fit, so this deck has ${missing} more resource${missing === 1 ? "" : "s"} than planned. New cards will make it better.`);
  // A type that no card needs would only get in the way.
  const needs = needsOf(made.cards);
  const needed = made.types.filter((type) => needs[type] > 0);
  const types = needed.length > 0 ? needed : made.types;
  const cards = [...pickResources(collection, made.cards, types, DECK_SIZE - made.cards.length), ...made.cards.map(({ id }) => id)];
  const problems = findDeckProblems(cards);
  if (problems.length > 0) throw new Error(`The deck builder made an illegal deck: ${problems.join(". ")}`);
  return { cards, types, notes };
}

export interface DeckRow {
  label: string;
  now: number;
  min: number;
  max: number;
  /** What to do about it. Null when the number is fine. */
  advice: string | null;
}

export interface DeckSwap {
  out: string;
  in: string;
}

export interface DeckCheck {
  /** How many of each kind of card there are, and how many are best. */
  rows: DeckRow[];
  /** Other things to look at. */
  warnings: string[];
  /** Owned cards that are clearly better than one of the same kind in the deck. */
  swaps: DeckSwap[];
}

const plural = (n: number, word: string): string => `${n} ${word}${n === 1 ? "" : "s"}`;

function row(label: string, now: number, { min, max }: { min: number; max: number }, why: string): DeckRow {
  const advice = now < min ? `Add ${min - now}${min === max ? "" : " or more"}. ${why}` : now > max ? `Take out ${now - max}${min === max ? "" : " or more"}. ${why}` : null;
  return { label, now, min, max, advice };
}

/** How good the numbers in a deck are, and what would make it better. The deck doesn't have to be finished or legal. */
export function checkDeck(deck: readonly string[], collection: Collection): DeckCheck {
  const { resources, others } = split(deck);
  const creatures = others.filter(({ kind }) => kind === "creature");
  const rows = [
    row("Resources", resources.length, IDEAL.resources, "They come from their own pile, one a round. With few, you run out of them or of the right type; with many, you draw the same few other cards."),
    row("Creatures", creatures.length, IDEAL.creatures, "Without enough of them you can't attack, but every one needs a turn and a free space, and instants make them win fights."),
    row("Instants, enchantments and effects", others.length - creatures.length, IDEAL.others, "They help your creatures win fights."),
    row("Cards that cost 3 or more", count(others, (card) => costOf(card) >= 3), IDEAL.expensive, "Most matches end around round 6, so you can only pay for a few."),
  ];

  const warnings: string[] = [];
  const [needs, gives] = [needsOf(others), givesOf(resources)];
  const types = RESOURCE_TYPES.filter((type) => needs[type] > 0);
  if (types.length > 2) warnings.push(`It needs ${types.length} types. With one or two, you have the right resources more often.`);
  for (const type of RESOURCE_TYPES) {
    if (needs[type] === 0) {
      if (gives[type] >= 3) warnings.push(`No card needs ${nameOf(type)}, but your resources give ${gives[type]}.`);
      continue;
    }
    if (gives[type] === 0) {
      warnings.push(`Nothing gives ${nameOf(type)}, so ${plural(count(others, (card) => card.cost.pips.includes(type)), "card")} can't be played.`);
      continue;
    }
    const [share, wanted] = [gives[type] / total(gives), needs[type] / total(needs)];
    if (wanted - share > 0.15) warnings.push(`${nameOf(type)} is ${percent(wanted)} of what your cards cost, but only ${percent(share)} of what your resources give.`);
  }
  const noType = count(resources, ({ gives: given }) => given.includes("none"));
  if (noType > 3) warnings.push(`${noType} No Type resources are a lot: they only pay for black symbols.`);

  // The weakest cards first, each with the best owned card of its kind that the deck's resources can pay for.
  const used = new Map<string, number>();
  for (const id of deck) used.set(id, (used.get(id) ?? 0) + 1);
  const swaps: DeckSwap[] = [];
  for (const card of [...new Set(others)].sort((a, b) => ratingOf(a) - ratingOf(b))) {
    if (swaps.length === 3) break;
    const better = CARDS.filter((one): one is OtherCard =>
      one.kind === card.kind && costOf(one as OtherCard) <= Math.max(2, costOf(card)) && ratingOf(one as OtherCard) >= ratingOf(card) + 4
      && (one as OtherCard).cost.pips.every((pip) => !isType(pip) || types.includes(pip))
      && (used.get(one.id) ?? 0) < Math.min(MAX_COPIES, collection[one.id] ?? 0))
      .sort((a, b) => ratingOf(b) - ratingOf(a))[0];
    if (!better) continue;
    used.set(better.id, (used.get(better.id) ?? 0) + 1);
    swaps.push({ out: card.id, in: better.id });
  }
  return { rows, warnings, swaps };
}

const percent = (share: number): string => `${Math.round(100 * share)}%`;

/** Brings a deck to good numbers. It keeps as many of its cards as it can, and fills up with the best owned ones. */
export function improveDeck(deck: readonly string[], collection: Collection): BuiltDeck {
  const { resources, others } = split(deck);
  const needs = needsOf(others);
  const types = RESOURCE_TYPES.filter((type) => needs[type] > 0).sort((a, b) => needs[b] - needs[a]).slice(0, 2);
  const within = (now: number, { min, max }: { min: number; max: number }) => Math.min(max, Math.max(min, now));
  return buildDeck({
    collection, types, keep: deck,
    resources: within(resources.length, IDEAL.resources),
    creatures: within(count(others, ({ kind }) => kind === "creature"), IDEAL.creatures),
  });
}
