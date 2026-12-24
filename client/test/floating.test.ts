import { expect, test } from "vitest";
import { floatingNumbers } from "../src/match/floating.ts";

test("damage floats over the space where the target was", () => {
  const events = [
    { type: "damaged", target: { kind: "creature", id: 7 }, amount: 3, blocked: 0, hp: 0, cause: "attack" },
    { type: "damaged", target: { kind: "king", player: "B" }, amount: 0, blocked: 2, hp: 20, cause: "attack" },
  ] as const;
  const view = { creatures: [{ card: { id: 7, cardId: "candle", owner: "B" }, space: "T2" }] } as never;
  expect(floatingNumbers(events, view)).toMatchObject([
    { space: "T2", text: "-3", good: false },
    { space: "KB", text: "blocked", good: true },
  ]);
});
