import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";
import { CARDS } from "@kingsbridge/shared";

test("every card that isn't a resource has a drawing", () => {
  const file = (id: string) => fileURLToPath(new URL(`../../client/public/art/${id}.svg`, import.meta.url));
  const drawn = CARDS.filter(({ kind }) => kind !== "resource").map(({ id }) => id);
  expect(drawn.filter((id) => !existsSync(file(id)))).toEqual([]);
  // Browsers need the size to keep the proportions, and photos inside would be large and blurry again.
  for (const id of drawn) expect(readFileSync(file(id), "utf8"), id).toMatch(/^<svg xmlns="[^"]+" viewBox="[^"]+" width="\d+" height="\d+"(?![^]*<image)/);
});
