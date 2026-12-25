import { expect, test } from "vitest";
import {
  buildDeck, CARD_RATINGS, CARDS, checkDeck, countOwnable, DECK_STYLES, findDeckProblemsFor, getCard, IDEAL, improveDeck, isBasic, nextRandom, openPack,
  randomDeck, RESOURCE_TYPES, seedRng, STARTER_DECKS, type Collection,
} from "../src/index.ts";

const everything = Object.fromEntries(CARDS.map(({ id }) => [id, 3]));
const typesIn = (cards: readonly string[]) =>
  RESOURCE_TYPES.filter((type) => cards.map(getCard).some((card) => (card.kind === "resource" ? card.gives : card.cost.pips).includes(type)));
const some = (n: number, id: string) => Array<string>(n).fill(id);

/** A starter deck and some packs, like a real player. */
function collectionOf(starter: keyof typeof STARTER_DECKS, packs: number): Collection {
  const rng = seedRng(`${starter} ${packs}`);
  const owned = countOwnable(STARTER_DECKS[starter]);
  for (let i = 0; i < packs; i++) for (const { cardId, coins } of openPack(owned, () => nextRandom(rng))) if (coins === 0) owned[cardId] = (owned[cardId] ?? 0) + 1;
  return owned;
}

test("every card that isn't a basic resource has a rating", () => {
  expect(CARDS.filter((card) => !isBasic(card) && CARD_RATINGS[card.id] === undefined).map(({ id }) => id)).toEqual([]);
});

test("built decks are legal, owned, and of the types that were asked for", () => {
  for (const type of RESOURCE_TYPES) {
    for (const style of DECK_STYLES) {
      const { cards, types, notes } = buildDeck({ collection: everything, types: [type], style });
      expect(findDeckProblemsFor(cards, everything)).toEqual([]);
      expect([types, typesIn(cards), notes]).toEqual([[type], [type], []]);
    }
  }
  for (const one of RESOURCE_TYPES) {
    for (const other of RESOURCE_TYPES) if (one < other) expect(buildDeck({ collection: everything, types: [one, other] }).types.toSorted()).toEqual([one, other]);
  }
  const two = buildDeck({ collection: everything, types: ["water", "food"] });
  expect(typesIn(two.cards)).toEqual(["water", "food"]);
  expect(checkDeck(two.cards, everything)).toMatchObject({ warnings: [], rows: Array(4).fill({ advice: null }) });
});

test("a deck can be built from any collection", () => {
  for (const starter of ["fire", "water", "food", "electric"] as const) {
    for (const packs of [0, 3, 12]) {
      const collection = collectionOf(starter, packs);
      for (const types of [undefined, ...RESOURCE_TYPES.map((type) => [type])]) {
        const { cards } = buildDeck({ collection, ...(types && { types }) });
        expect(findDeckProblemsFor(cards, collection)).toEqual([]);
      }
    }
  }
  // Nothing but basic resources.
  expect(findDeckProblemsFor(buildDeck({ collection: {} }).cards, {})).toEqual([]);
  // Without water cards, the player hears why it isn't a water deck.
  const { types, notes } = buildDeck({ collection: collectionOf("fire", 0), types: ["water"] });
  expect(types).toEqual(["fire"]);
  expect(notes[0]).toBe("You don't own Water cards to build with, so this is a Fire deck.");
  const few = buildDeck({ collection: { ...collectionOf("fire", 0), dace: 3, twinkle: 3, trout: 3 }, types: ["water"] });
  expect(few.types).toEqual(["water", "fire"]);
  expect(few.notes[0]).toMatch(/too few Water cards.*Fire was added/);
});

test("fast decks are cheap and big ones expensive", () => {
  const cost = (style: "fast" | "big") => buildDeck({ collection: everything, types: ["food"], style }).cards.map(getCard)
    .reduce((sum, card) => sum + (card.kind === "resource" ? 0 : card.cost.pips.length), 0);
  expect(cost("big")).toBeGreaterThan(cost("fast") * 1.5);
});

test("the checker says what is wrong with a deck", () => {
  for (const deck of Object.values(STARTER_DECKS)) expect(checkDeck(deck, {})).toMatchObject({ warnings: [], swaps: [] });

  const { rows, warnings } = checkDeck([...some(24, "fire"), ...some(3, "dace"), ...some(3, "fire-ball"), ...some(3, "whale")], {});
  expect(rows.map(({ label, now, advice }) => [label, now, advice?.split(".")[0] ?? null])).toEqual([
    ["Resources", 24, `Take out ${24 - IDEAL.resources.max} or more`], ["Creatures", 9, `Add ${IDEAL.creatures.min - 9} or more`],
    ["Instants, enchantments and effects", 0, `Add ${IDEAL.others.min} or more`], ["Cards that cost 3 or more", 3, null],
  ]);
  expect(warnings).toEqual(["Nothing gives Water, so 6 cards can't be played."]);
  expect(checkDeck([...some(12, "fire"), ...some(4, "water"), ...some(3, "dace"), ...some(3, "trout")], {}).warnings).toEqual([
    "No card needs Fire, but your resources give 12.", "Water is 100% of what your cards cost, but only 25% of what your resources give.",
  ]);
  expect(checkDeck([], {}).warnings).toEqual([]);
});

test("the checker offers better cards that the player owns", () => {
  const deck = buildDeck({ collection: everything, types: ["electric"] }).cards.filter((id) => id !== "twinkle");
  const weakest = CARDS.filter((card) => card.kind === "creature" && card.cost.pips.every((pip) => pip === "electric" || pip === "any"))
    .sort((a, b) => CARD_RATINGS[a.id]! - CARD_RATINGS[b.id]!)[0]!;
  const start = [...deck, weakest.id];
  expect(checkDeck(start, {}).swaps).toEqual([]);
  expect(checkDeck(start, { twinkle: 1 }).swaps).toEqual([{ out: weakest.id, in: "twinkle" }]);
});

test("an improved deck has good numbers and keeps the cards that fit", () => {
  const rng = seedRng("improve");
  for (let i = 0; i < 20; i++) {
    const before = randomDeck(() => nextRandom(rng));
    const { cards } = improveDeck(before, everything);
    expect(findDeckProblemsFor(cards, everything)).toEqual([]);
    expect(checkDeck(cards, everything)).toMatchObject({ warnings: [], rows: Array(4).fill({ advice: null }) });
    const isOther = (id: string) => getCard(id).kind !== "resource";
    const kept = before.filter(isOther).filter((id) => cards.includes(id)).length;
    expect(kept).toBeGreaterThan(before.filter(isOther).length * 0.6);
  }
  // From nothing at all, and from an unfinished deck.
  expect(improveDeck([], everything).cards).toHaveLength(40);
  expect(improveDeck(["dace", "dace"], everything).cards.filter((id) => id === "dace")).toHaveLength(2);
});
