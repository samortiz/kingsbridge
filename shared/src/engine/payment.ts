import { getCard, type Cost, type ResourceCard } from "../cards/index.ts";
import { RESOURCE_TYPES, type DamageType } from "../types.ts";
import type { ResourceInPlay } from "./types.ts";

type Unit = ResourceCard["gives"][number];

const UNITS: readonly Unit[] = ["none", ...RESOURCE_TYPES];

export function resourceCard(resource: ResourceInPlay): ResourceCard {
  const card = getCard(resource.card.cardId);
  if (card.kind !== "resource") throw new Error(`${card.id} is not a resource`);
  return card;
}

/** How many tapped resources a card counts as. An "or" card gives, and counts as, one. */
export function unitsOf(card: ResourceCard): number {
  return card.choice ? 1 : card.gives.length;
}

/** Costs and cards never change, so facts about them are worked out once. */
function remember<K extends object, V>(work: (key: K) => V): (key: K) => V {
  const known = new WeakMap<K, V>();
  return (key) => {
    let value = known.get(key);
    if (value === undefined) known.set(key, (value = work(key)));
    return value;
  };
}

/** The accepted units for each pip, one list for every way the black pips can be paid. */
const waysToPay = remember((cost: Cost): (readonly Unit[])[][] => {
  const coloured = cost.pips.filter((pip) => pip !== "any").map((pip) => [pip]);
  const black = cost.pips.length - coloured.length;
  if (black === 0) return [coloured];
  // Without "mix", all black pips take the same type.
  const blackTypes = cost.mix || black === 1 ? [UNITS] : UNITS.map((unit) => [unit]);
  return blackTypes.map((accepted) => [...coloured, ...Array<readonly Unit[]>(black).fill(accepted)]);
});

/** A card while working out a payment, with the units it has left. */
interface Purse {
  id: number;
  card: ResourceCard;
  left: Unit[];
  used: boolean;
}

function take(purse: Purse, accepted: readonly Unit[]): (() => void) | null {
  const index = purse.left.findIndex((unit) => accepted.includes(unit));
  if (index < 0) return null;
  const before = purse.left;
  const wasUsed = purse.used;
  purse.left = purse.card.choice ? [] : before.filter((_, i) => i !== index);
  purse.used = true;
  return () => {
    purse.left = before;
    purse.used = wasUsed;
  };
}

const openPurses = (resources: readonly ResourceInPlay[]): Purse[] =>
  resources.map((resource) => {
    const card = resourceCard(resource);
    return { id: resource.card.id, card, left: [...card.gives], used: false };
  });

/** Whether exactly these cards can pay the cost, with every card paying for something. */
export function canPayWith(cost: Cost, cards: readonly ResourceInPlay[]): boolean {
  if (cards.length > cost.pips.length) return false;
  const purses = openPurses(cards);

  const pay = (pips: (readonly Unit[])[], next: number): boolean => {
    if (next === pips.length) return purses.every((purse) => purse.used);
    const tried = new Set<string>();
    for (const purse of purses) {
      const key = `${purse.card.id}/${purse.left.length}`;
      if (tried.has(key)) continue;
      tried.add(key);
      const undo = take(purse, pips[next]!);
      if (!undo) continue;
      if (pay(pips, next + 1)) return true;
      undo();
    }
    return false;
  };
  return waysToPay(cost).some((pips) => pay(pips, 0));
}

/** Lower is better: tap few units, then keep the flexible cards. */
const reluctance = remember((card: ResourceCard): number => {
  const flexibility = card.gives.includes("none") ? 0 : card.choice ? 3 : new Set(card.gives).size;
  return unitsOf(card) * 100 + flexibility;
});

/**
 * Finds the least wasteful way to pay costs from these untapped resources, or null if there is none.
 * Setting up once and asking about many costs is much faster than starting over for each.
 */
export function createPayer(untapped: readonly ResourceInPlay[]): (cost: Cost) => number[] | null {
  const purses = openPurses(untapped).sort((a, b) => reluctance(a.card) - reluctance(b.card));
  const units = purses.reduce((sum, { card }) => sum + unitsOf(card), 0);
  // The most that could be paid of each type; "or" cards count for both of theirs.
  const most = new Map<Unit, number>();
  for (const unit of purses.flatMap(({ card }) => card.gives)) most.set(unit, (most.get(unit) ?? 0) + 1);
  const known = new Map<Cost, number[] | null>();

  const search = (cost: Cost): number[] | null => {
    if (units < cost.pips.length) return null;
    let best: number[] | null = null;
    let bestScore = Infinity;

    const pay = (pips: (readonly Unit[])[], next: number, score: number): void => {
      if (score >= bestScore) return;
      if (next === pips.length) {
        best = purses.filter((purse) => purse.used).map((purse) => purse.id);
        bestScore = score;
        return;
      }
      // A card that is already being tapped costs nothing extra.
      const open = purses.find((purse) => purse.used && purse.left.some((unit) => pips[next]!.includes(unit)));
      if (open) {
        const undo = take(open, pips[next]!)!;
        pay(pips, next + 1, score);
        undo();
        return;
      }
      const tried: ResourceCard[] = [];
      for (const purse of purses) {
        if (purse.used || tried.includes(purse.card)) continue;
        tried.push(purse.card);
        const undo = take(purse, pips[next]!);
        if (!undo) continue;
        pay(pips, next + 1, score + reluctance(purse.card));
        undo();
      }
    };
    for (const pips of waysToPay(cost)) {
      const single = pips.filter((accepted) => accepted.length === 1).map(([unit]) => unit!);
      const isPossible = single.every((unit) => single.filter((other) => other === unit).length <= (most.get(unit) ?? 0));
      if (isPossible) pay(pips, 0, 0);
    }
    return best;
  };

  return (cost) => {
    let answer = known.get(cost);
    if (answer === undefined) known.set(cost, (answer = search(cost)));
    return answer;
  };
}

export const suggestPayment = (cost: Cost, untapped: readonly ResourceInPlay[]): number[] | null =>
  createPayer(untapped)(cost);

/** The damage a king deals by tapping this card for one type. 0 if it doesn't give that type. */
export function kingDamageFrom(card: ResourceCard, type: DamageType): number {
  const unit = type === "untyped" ? "none" : type;
  const matching = card.gives.filter((given) => given === unit).length;
  return card.choice ? Math.min(matching, 1) : matching;
}

/** For each damage amount a king can deal exactly, the least wasteful cards to tap. */
export function kingPayments(type: DamageType, untapped: readonly ResourceInPlay[]): number[][] {
  const sources = untapped
    .map((resource) => ({ id: resource.card.id, card: resourceCard(resource) }))
    .filter(({ card }) => kingDamageFrom(card, type) > 0)
    .sort((a, b) => reluctance(a.card) - reluctance(b.card));
  const singles = sources.filter(({ card }) => kingDamageFrom(card, type) === 1);
  const doubles = sources.filter(({ card }) => kingDamageFrom(card, type) === 2);

  const payments: number[][] = [];
  for (let amount = 1; amount <= singles.length + doubles.length * 2; amount++) {
    let best: number[] | null = null;
    let bestScore = Infinity;
    for (let pairs = 0; pairs <= Math.min(doubles.length, Math.floor(amount / 2)); pairs++) {
      if (amount - pairs * 2 > singles.length) continue;
      const chosen = [...doubles.slice(0, pairs), ...singles.slice(0, amount - pairs * 2)];
      const score = chosen.reduce((sum, { card }) => sum + reluctance(card), 0);
      if (score < bestScore) {
        best = chosen.map(({ id }) => id);
        bestScore = score;
      }
    }
    if (best) payments.push(best);
  }
  return payments;
}
