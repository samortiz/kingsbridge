import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";
import { CARDS } from "@kingsbridge/shared";

test("every card that isn't a resource has a drawing", () => {
  const file = (id: string) => fileURLToPath(new URL(`../../client/public/art/${id}.webp`, import.meta.url));
  expect(CARDS.filter(({ kind, id }) => kind !== "resource" && !existsSync(file(id))).map(({ id }) => id)).toEqual([]);
});
