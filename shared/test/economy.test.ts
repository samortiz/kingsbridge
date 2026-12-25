import { expect, test } from "vitest";
import { CARDS, getCard, isBasic, openPack, PACK_SLOTS, BOT_LEVELS, rarityOf, rewardFor, seedRng, nextRandom } from "../src/index.ts";

test("rarity follows the cost", () => {
  expect(["fire", "candle", "untap", "fire-x2", "leech", "phoenix"].map((id) => rarityOf(getCard(id))))
    .toEqual([null, "common", "common", "uncommon", "uncommon", "rare"]);
});

test("matches pay by opponent and result, but not for giving up early or walking away", () => {
  const pay = (bot: null | "easy" | "hard", outcome: "win" | "loss" | "draw" | null, reason: "king" | "concede" | "away" | "abandoned", round = 9) =>
    rewardFor({ bot, outcome, reason, round });
  expect([pay(null, "win", "king"), pay(null, "loss", "king"), pay("easy", "win", "king"), pay("hard", "win", "king"), pay("hard", "loss", "king"), pay(null, "draw", "king")])
    .toEqual([100, 40, 30, 80, 15, 50]);
  expect([pay(null, "win", "concede", 2), pay(null, "loss", "concede", 2), pay(null, "win", "king", 2)]).toEqual([0, 0, 100]);
  expect([pay(null, "loss", "concede"), pay(null, "loss", "away"), pay(null, "win", "away"), pay(null, null, "abandoned")]).toEqual([40, 0, 100, 0]);
});

test("a win against the computer pays more for a harder level and for a stronger deck", () => {
  const pay = (botDeck: "starter" | "strong") => BOT_LEVELS.map((bot) => rewardFor({ bot, botDeck, outcome: "win", reason: "king", round: 9 }));
  expect([pay("starter"), pay("strong")]).toEqual([[30, 50, 80], [40, 70, 110]]);
  expect(rewardFor({ bot: "hard", botDeck: "strong", outcome: "loss", reason: "king", round: 9 })).toBe(15);
});

test("packs hold the promised rarities, and extra copies become coins", () => {
  const rng = seedRng("packs");
  const seen = new Set<string>();
  for (let i = 0; i < 1500; i++) {
    const cards = openPack({}, () => nextRandom(rng));
    expect(cards).toHaveLength(5);
    cards.forEach(({ cardId, coins }, slot) => {
      expect(Object.keys(PACK_SLOTS[slot]!)).toContain(rarityOf(getCard(cardId)));
      expect(coins).toBe(0);
      seen.add(cardId);
    });
  }
  expect(seen.size).toBe(CARDS.filter((card) => !isBasic(card)).length); // everything can be found
  const all = Object.fromEntries(CARDS.map(({ id }) => [id, 3]));
  expect(openPack(all, () => 0).map(({ coins }) => coins)).toEqual([10, 10, 10, 10, 25]);
  // The third copy is kept and the fourth, from the same pack, isn't.
  expect(openPack({ [openPack({}, () => 0)[0]!.cardId]: 2 }, () => 0).slice(0, 3).map(({ coins }) => coins)).toEqual([0, 10, 10]);
});
