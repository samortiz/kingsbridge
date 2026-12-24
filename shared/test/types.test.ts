import { expect, test } from "vitest";
import { isResourceType } from "../src/index.ts";

test("recognises only the four coloured resource types", () => {
  expect(isResourceType("fire")).toBe(true);
  expect(isResourceType("any")).toBe(false);
  expect(isResourceType(undefined)).toBe(false);
});
