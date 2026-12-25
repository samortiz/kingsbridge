import { expect, test } from "vitest";
import { canFight, CARDS, findDeckProblems, findOpponent, LADDER, openTiers, readClientMessage, RESOURCE_TYPES, REWARDS } from "../src/index.ts";

const everyone = LADDER.flatMap(({ opponents }) => opponents);

test("every opponent is complete", () => {
  expect(new Set(everyone.map(({ id }) => id)).size).toBe(everyone.length);
  expect(new Set(everyone.map(({ name }) => name)).size).toBe(everyone.length);
  for (const { name, deck, types, portrait } of everyone) {
    expect(findDeckProblems(deck), name).toEqual([]);
    const cards = CARDS.filter(({ id }) => deck.includes(id));
    const used = new Set(cards.flatMap((card) => (card.kind === "resource" ? [] : card.cost.pips)).filter((pip) => (RESOURCE_TYPES as readonly string[]).includes(pip)));
    expect([...used].toSorted(), name).toEqual([...types].toSorted());
    expect(CARDS.some(({ id, kind }) => id === portrait && kind !== "resource"), name).toBe(true);
  }
});

test("the ladder starts with one opponent of each type, and pays more on every tier", () => {
  expect(LADDER[0]!.opponents.map(({ types }) => types.join())).toEqual([...RESOURCE_TYPES]);
  LADDER.forEach(({ reward, level }, i) => {
    expect(reward).toBeGreaterThan(LADDER[i - 1]?.reward ?? 0);
    expect(reward).toBeGreaterThan(REWARDS.computer[level].strong);
  });
});

test("a tier opens when everyone before it is beaten", () => {
  const [first, second] = LADDER.map(({ opponents }) => opponents.map(({ id }) => id)) as [string[], string[]];
  expect(openTiers([])).toBe(1);
  expect(first.every((id) => canFight(id, []))).toBe(true);
  expect(canFight(second[0]!, first.slice(1))).toBe(false);
  expect(canFight(second[0]!, first)).toBe(true);
  expect(openTiers(everyone.map(({ id }) => id))).toBe(LADDER.length);
  expect(canFight("nobody", everyone.map(({ id }) => id))).toBe(false);
  expect(findOpponent("nobody")).toBeUndefined();
});

test("a ladder message needs a deck and an opponent", () => {
  const read = (fields: object) => readClientMessage(JSON.stringify({ type: "playLadder", ...fields }));
  expect(read({ deck: 1, opponent: "brook", level: "easy" })).toEqual({ type: "playLadder", deck: 1, opponent: "brook" });
  for (const bad of [{ deck: 1 }, { opponent: "brook" }, { deck: 1, opponent: 3 }, { deck: "1", opponent: "brook" }]) expect(read(bad)).toBeNull();
});
