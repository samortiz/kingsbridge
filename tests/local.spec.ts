import { expect, test } from "@playwright/test";
import { clickThroughMatch, overlaps, spill, startLocal, watchErrors } from "./helpers.ts";

for (const [i, decks] of ([["fire", "water"], ["food", "electric"], ["random", "random"], ["random", "random"], ["random", "random"]] as [string, string][]).entries()) {
  test(`a whole match by mouse, ${decks.join(" against ")} (${i + 1})`, async ({ page }) => {
    test.setTimeout(60_000);
    const errors = watchErrors(page);
    await startLocal(page, decks);
    const result = await clickThroughMatch(page, 1000 + i);
    expect(errors).toEqual([]);
    expect(result.finished).toBe(true);
    expect(result.oddLines).toEqual([]);
    expect(result.gaveUp).toBeLessThan(result.actions / 2);
    await page.getByRole("button", { name: "Finish" }).click();
    await expect(page.getByRole("heading", { name: "Play on this screen" })).toBeVisible();
  });
}

test("the first turn, and a reload that keeps the match", async ({ page }) => {
  await startLocal(page, ["fire", "fire"]);
  const hand = page.locator(".hand-card");
  await expect(hand).toHaveCount(10);
  const first = await page.locator(".controls strong").first().textContent();
  await hand.filter({ hasText: "Resource" }).first().click();
  await page.keyboard.press("Enter");
  await expect(page.locator(".log")).toContainText(`${first} plays the resource`);
  await expect(page.locator(".controls strong").first()).not.toHaveText(first!);
  await page.reload();
  await expect(page.locator(".log")).toContainText(`${first} plays the resource`);
  await expect(page.locator(".resource-chip")).toHaveCount(1);
});

test("hands stay covered until the player shows them", async ({ page }) => {
  await startLocal(page, ["fire", "water"], true);
  await expect(page.locator(".hand-card.back")).toHaveCount(10);
  await page.getByRole("button", { name: "Show my hand" }).click();
  await expect(page.locator(".hand-card.back")).toHaveCount(0);
  await page.getByRole("button", { name: /^Draw 3/ }).click();
  await expect(page.locator(".hand-card.back")).toHaveCount(10);
});

for (const [width, height] of [[1280, 720], [1920, 1080], [1024, 768]] as const) {
  test(`everything fits at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await startLocal(page, ["fire", "water"]);
    await clickThroughMatch(page, 5, 60);
    // Real clicks fail if something covers the button. Hovering a creature opens its card.
    const usable = page.locator(".hand-card.usable").first();
    if (await usable.count()) {
      await usable.click();
      await page.locator("[data-cancel]").click();
    }
    await page.locator(".board .creature").first().hover();
    await expect(page.locator("aside .card").first()).toBeVisible();
    expect(await spill(page)).toEqual([0, 0]);
    expect(await overlaps(page)).toEqual([]);
  });
}
