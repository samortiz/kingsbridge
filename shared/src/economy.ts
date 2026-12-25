import { CARDS, getCard, type Card } from "./cards/index.ts";
import { findDeckProblems, MAX_COPIES, STARTER_DECKS } from "./decks.ts";

// Every coin and pack number lives here (docs/economy.md).

export const BOT_LEVELS = ["easy", "normal", "hard"] as const;
export type BotLevel = (typeof BOT_LEVELS)[number];

/** What the computer plays with: a deck new players get, or one that was made to win. */
export const BOT_DECKS = ["starter", "strong"] as const;
export type BotDeck = (typeof BOT_DECKS)[number];

export const REWARDS = {
  person: { win: 100, loss: 40 },
  /** Against the computer, a win pays more for a better player and for a better deck. */
  computer: {
    easy: { starter: 30, strong: 40 },
    normal: { starter: 50, strong: 70 },
    hard: { starter: 80, strong: 110 },
    loss: 15,
  },
  draw: 50,
  /** A match that someone gives up or leaves before this round pays nobody. */
  earliestRound: 3,
} as const;

/** What a finished match pays one player. */
export function rewardFor(match: {
  bot: BotLevel | null;
  /** Missing in matches from before it could be chosen. */
  botDeck?: BotDeck | undefined;
  outcome: "win" | "loss" | "draw" | null;
  reason: "king" | "concede" | "away" | "idle" | "abandoned";
  round: number;
}): number {
  const { bot, botDeck = "starter", outcome, reason, round } = match;
  if (outcome === null || (reason !== "king" && round < REWARDS.earliestRound)) return 0;
  if (outcome === "draw") return REWARDS.draw;
  // Walking away isn't paid, however long the match was.
  if (outcome === "loss" && (reason === "away" || reason === "idle")) return 0;
  if (bot === null) return REWARDS.person[outcome];
  return outcome === "win" ? REWARDS.computer[bot][botDeck] : REWARDS.computer.loss;
}

export const RARITIES = ["common", "uncommon", "rare"] as const;
export type Rarity = (typeof RARITIES)[number];

export const PACK_PRICE = 100;
/** Each card of a pack: the chance of every rarity it can have. */
export const PACK_SLOTS: readonly Partial<Record<Rarity, number>>[] = [
  { common: 1 },
  { common: 1 },
  { common: 1 },
  { common: 0.6, uncommon: 0.4 },
  { uncommon: 0.75, rare: 0.25 },
];
export const CARD_PRICES: Record<Rarity, number> = { common: 40, uncommon: 100, rare: 250 };
/** What a sold card, or an extra copy beyond the deck limit, is worth as a share of the card's price. At half, packs would pay for themselves. */
export const SELL_SHARE = 0.25;
export const sellPrice = (rarity: Rarity): number => Math.floor(CARD_PRICES[rarity] * SELL_SHARE);

export const isBasic = (card: Card): boolean => card.kind === "resource" && card.basic;

/** Null for basic resources, which everyone has without limit. */
export function rarityOf(card: Card): Rarity | null {
  if (isBasic(card)) return null;
  if (card.kind === "resource") return "uncommon";
  const pips = card.cost.pips.length;
  return pips <= 1 ? "common" : pips === 2 ? "uncommon" : "rare";
}

export type Collection = Readonly<Record<string, number>>;

export type StarterName = keyof typeof STARTER_DECKS;
export const isStarterName = (name: unknown): name is StarterName => typeof name === "string" && Object.hasOwn(STARTER_DECKS, name);

/** Counts the cards of a deck that have to be owned. */
export function countOwnable(cardIds: readonly string[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const id of cardIds) if (!isBasic(getCard(id))) counts[id] = (counts[id] ?? 0) + 1;
  return counts;
}

/** For moving to another type: a whole starter deck, for about a third of what its cards cost. More than all of them sell for, so nobody can earn by it. */
export const DECK_PRICE = 600;
/** Only for players who have at most this many cards of the deck's type. */
export const DECK_OFFER_LIMIT = 5;

/** What buying a starter deck gives a player, or null when they have too many cards of its type. */
export function deckOffer(name: StarterName, collection: Collection): { missing: Record<string, number> } | null {
  const isOfType = (card: Card) => (card.kind === "resource" ? card.gives : card.cost.pips).some((one) => one === name);
  const owned = CARDS.filter(isOfType).reduce((sum, { id }) => sum + (collection[id] ?? 0), 0);
  if (owned > DECK_OFFER_LIMIT) return null;
  const missing = Object.entries(countOwnable(STARTER_DECKS[name])).map(([id, count]) => [id, count - (collection[id] ?? 0)] as const);
  return { missing: Object.fromEntries(missing.filter(([, count]) => count > 0)) };
}

/** Why a player can't use this deck: broken rules first, then missing cards. */
export function findDeckProblemsFor(deck: readonly string[], collection: Collection): string[] {
  const problems = findDeckProblems(deck);
  if (deck.some((id) => !CARDS.some((card) => card.id === id))) return problems;
  for (const [id, count] of Object.entries(countOwnable(deck))) {
    const owned = collection[id] ?? 0;
    if (count > owned) problems.push(`${getCard(id).name}: ${count} in the deck, but you own ${owned}`);
  }
  return problems;
}

/** What selling one copy of a card does to a player's decks. */
export function checkSale<D extends { cards: readonly string[] }>(cardId: string, collection: Collection, decks: readonly D[]): { allowed: boolean; broken: D[] } {
  const after = { ...collection, [cardId]: (collection[cardId] ?? 0) - 1 };
  const playable = decks.filter(({ cards }) => findDeckProblemsFor(cards, collection).length === 0);
  const broken = playable.filter(({ cards }) => findDeckProblemsFor(cards, after).length > 0);
  // Someone must always have a deck to play with.
  return { allowed: broken.length < playable.length, broken };
}

export interface OpenedCard {
  cardId: string;
  /** Coins given instead, when the player already had the most a deck can hold. */
  coins: number;
}

/** Opens a pack. `random` gives numbers from 0 to 1. */
export function openPack(collection: Collection, random: () => number): OpenedCard[] {
  const owned: Record<string, number> = { ...collection };
  return PACK_SLOTS.map((chances) => {
    let roll = random();
    const options = Object.entries(chances) as [Rarity, number][];
    const rarity = (options.find(([, chance]) => (roll -= chance) < 0) ?? options.at(-1)!)[0];
    const cards = CARDS.filter((card) => rarityOf(card) === rarity);
    const { id } = cards[Math.floor(random() * cards.length)]!;
    const count = owned[id] ?? 0;
    if (count >= MAX_COPIES) return { cardId: id, coins: sellPrice(rarity) };
    owned[id] = count + 1;
    return { cardId: id, coins: 0 };
  });
}
