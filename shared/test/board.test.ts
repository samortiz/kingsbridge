import { expect, test } from "vitest";
import { CREATURE_SPACES, distance, LINES, neighbours, SPACES, type Space } from "../src/index.ts";

/** The space seen from the other player's side of the table. */
function turned(space: Space): Space {
  if (space === "KA") return "KB";
  if (space === "KB") return "KA";
  const row = { T: "B", M: "M", B: "T" }[space[0]!]!;
  const last = space[0] === "M" ? 6 : 5;
  return `${row}${last - Number(space[1])}` as Space;
}

test("has 13 creature spaces and 28 different lines", () => {
  expect(CREATURE_SPACES).toHaveLength(13);
  expect(new Set(LINES.map((line) => [...line].sort().join())).size).toBe(28);
});

test("looks the same from both sides of the table", () => {
  for (const space of SPACES) {
    expect(neighbours(turned(space)).toSorted()).toEqual(neighbours(space).map(turned).toSorted());
  }
});

test("follows the drawn lines", () => {
  expect(neighbours("KA").toSorted()).toEqual(["B1", "B2", "B3", "B4"]);
  expect(neighbours("M3").toSorted()).toEqual(["B2", "B3", "M2", "M4", "T2", "T3"]);
  // These look close on the board but have no line.
  expect(neighbours("M1")).not.toContain("M2");
  expect(neighbours("M4")).not.toContain("M5");
});

test("measures distance without passing through a king", () => {
  expect(distance("M3", "M3")).toBe(0);
  expect(distance("B1", "KA")).toBe(1);
  expect(distance("T1", "T4")).toBe(3);
  expect(distance("KA", "KB")).toBe(4);
  expect(distance("M1", "M5")).toBe(5);
});
