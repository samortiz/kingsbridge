import { expect, test } from "vitest";
import { eventsFor, logLines, viewFor } from "../src/index.ts";
import { act, creatureAt, position, ref, untapped } from "./engine/helpers.ts";

const names = { A: "Ann", B: "Ben" };

test("an attack is told in order", () => {
  const state = position({ A: { resources: ["fire", "fire"], creatures: { M1: "candle" } }, B: { creatures: { T2: "candle" } } });
  creatureAt(state, "T2").hp = 1;
  const before = viewFor(state, "A");
  const { events } = act(state, "A", {
    type: "useCreature", creature: creatureAt(state, "M1").card.id, moveTo: "T1",
    ability: { index: 1, target: ref(state, "T2") }, pay: untapped(state, "A", "fire", 2),
  });
  const visible = eventsFor(events, "B");
  const lines = logLines(visible, before, names);
  expect(lines[0]).toBe("Ann's Candle moves to T1");
  expect(lines[1]).toMatch(/^Ann's Candle uses .+ on Ben's Candle$/);
  expect(lines[2]).toMatch(/^Ben's Candle takes \d+ damage$/);
  expect(lines).toContain("Ben's Candle dies");
});

test("the log doesn't name the cards that were drawn", () => {
  const state = position({ A: { deck: Array(10).fill("fire-worm") }, B: {} });
  const { events } = act(state, "A", { type: "draw" });
  expect(logLines(eventsFor(events, "B"), viewFor(state, "A"), names)).toContain("Ann draws 3 cards");
  expect(logLines(eventsFor(events, "B"), viewFor(state, "A"), names).join()).not.toContain("Fire Worm");
});
