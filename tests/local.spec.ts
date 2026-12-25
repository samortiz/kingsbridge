import { expect, test, type Page } from "@playwright/test";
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
    // A resource would be played at once.
    const usable = page.locator(".hand-card.usable").filter({ hasNotText: "Resource" }).first();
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

/** Puts these creatures on the board of a match that has started, with Ann to choose and plenty of fire. */
async function arrange(page: Page, creatures: [cardId: string, owner: string, space: string, enchantments?: string[]][]) {
  await startLocal(page, ["fire", "water"]);
  await page.evaluate((creatures) => {
    const key = "kingsbridge.local-match.1";
    const saved = JSON.parse(localStorage.getItem(key)!);
    const { state } = saved;
    state.active = "A";
    state.creatures = creatures.map(([cardId, owner, space, enchantments = []], i) =>
      ({ card: { id: 901 + i, cardId, owner }, space, hp: 7, tapped: false, enchantments: enchantments.map((one, j) => ({ id: 1000 + 10 * i + j, cardId: one, owner })), statuses: [], missChance: 0 }));
    state.players.A.resources = [1, 2, 3].map((i) => ({ card: { id: 950 + i, cardId: "fire", owner: "A" }, tapped: false }));
    localStorage.setItem(key, JSON.stringify(saved));
  }, creatures);
  await page.reload();
}

test("an ability is chosen from the menu, and the creature moves closer to its target", async ({ page }) => {
  await arrange(page, [["candle", "A", "M1"], ["soldier", "B", "T2"]]);
  await page.locator("[data-creature='901']").click();
  await page.getByRole("group", { name: "Abilities of Candle" }).getByRole("button", { name: /Flare/ }).click();
  await expect(page.locator("[data-creature='902']")).toHaveClass(/far/);
  await expect(page.locator("[data-creature='902'] .preview")).toHaveText("-4");
  await expect(page.locator(".resource-chip.marked")).toHaveCount(2);
  await page.locator("[data-creature='902']").click();
  await expect(page.locator(".log")).toContainText(/Candle.*Flare.*Soldier/);
  await expect(page.locator(".space:has([data-space='T1']) [data-creature='901']")).toBeVisible();
});

test("the player picks where to attack from when there are several spaces", async ({ page }) => {
  // The soldier on T1 can be reached from M1 and M2.
  await arrange(page, [["candle", "A", "B1"], ["soldier", "B", "T1"]]);
  await page.locator("[data-creature='901']").click();
  await page.getByRole("group", { name: "Abilities of Candle" }).getByRole("button", { name: /Flare/ }).click();
  await page.locator("[data-creature='902']").click();
  await expect(page.locator(".controls")).toContainText("Click the space to do this from");
  await expect(page.locator(".slot.asked")).toHaveText(["M1", "M2"]);
  await page.locator("[data-space='M2']").click();
  await expect(page.locator(".log")).toContainText(/Candle.*Flare.*Soldier/);
  await expect(page.locator(".space:has([data-space='M2']) [data-creature='901']")).toBeVisible();
});

test("a click on a space moves a creature there", async ({ page }) => {
  await arrange(page, [["candle", "A", "M1"], ["soldier", "B", "T2"]]);
  await page.locator("[data-creature='901']").click();
  await page.locator("[data-space='B1']").click();
  await expect(page.locator(".space:has([data-space='B1']) [data-creature='901']")).toHaveClass(/tapped/);
  await expect(page.locator(".ability-menu")).toHaveCount(0);
});

test("an attack on everything around has to be confirmed", async ({ page }) => {
  await arrange(page, [["flash-bomb", "A", "M3"], ["soldier", "B", "T2"], ["candle", "A", "B2"]]);
  await page.locator("[data-creature='901']").click();
  await page.getByRole("button", { name: /Bomb/ }).last().click();
  await expect(page.locator(".preview")).toHaveCount(2);
  await page.getByRole("button", { name: "Use" }).click();
  await expect(page.locator(".log")).toContainText("Bomb");
});

test("an ability without a target is confirmed, and what it summons appears on the board", async ({ page }) => {
  await arrange(page, [["necromancer", "A", "M3"], ["soldier", "B", "T2"]]);
  await page.locator("[data-creature='901']").click();
  await page.getByRole("group", { name: "Abilities of Necromancer" }).getByRole("button", { name: /Raise Skeletons/ }).click();
  await page.getByRole("button", { name: "Use" }).click();
  await expect(page.locator(".creature.own")).toHaveCount(3);
  await expect(page.locator(".log")).toContainText("Skeleton appears on T3 for Ann");
  await page.locator(".creature.own", { hasText: "Skeleton" }).first().hover();
  await expect(page.locator("aside .card").first()).toContainText("Summoned");
});

test("an attack that can be answered is announced, and creatures show whose they are", async ({ page }) => {
  await arrange(page, [["grunt", "A", "M3"], ["soldier", "B", "T3"]]);
  await expect(page.locator(".turn")).toHaveText("Ann's turn");
  await expect(page.locator(".creature.own")).toContainText("Grunt");
  await expect(page.locator(".creature.enemy")).toContainText("Soldier");
  await page.evaluate(() => {
    const key = "kingsbridge.local-match.1";
    const saved = JSON.parse(localStorage.getItem(key)!);
    const { state } = saved;
    state.active = "B";
    state.players.A.hand.push({ id: 990, cardId: "shield", owner: "A" });
    state.pending = {
      type: "attack", player: "A", passes: 0,
      attack: {
        attacker: "B", source: { kind: "creature", id: 902 }, ability: "Slash", targets: [{ kind: "creature", id: 901 }],
        damage: [{ type: "untyped", amount: 2 }], effects: [], shields: [],
      },
    };
    localStorage.setItem(key, JSON.stringify(saved));
  });
  await page.reload();
  await expect(page.locator(".turn.instant")).toContainText("Ann: play an instant?");
  await expect(page.locator(".turn.instant")).toContainText("Soldier uses Slash on Grunt (-2)");
  await expect(page.locator(".creature.attacker")).toContainText("Soldier");
  await expect(page.locator(".creature.attacked")).toContainText("Grunt");
  await expect(page.locator(".attack-lines line")).toHaveCount(1);
  await page.getByRole("button", { name: "Pass" }).click();
  await expect(page.locator(".turn")).toHaveText("Ann's turn");
  await expect(page.locator(".attack-lines")).toHaveCount(0);
});

test("the panel keeps a card with all its enchantments", async ({ page }) => {
  await arrange(page, [["fire-worm", "A", "M1", ["dry", "shock", "drip"]], ["soldier", "B", "T2"]]);
  const panel = page.locator("aside .detail");
  const enchantments = panel.getByRole("region", { name: "Enchantments" });
  await page.locator("[data-creature='901']").hover();
  await expect(enchantments).toContainText(/Dry.*Shock.*Drip/);
  // Off the card, onto nothing.
  await page.locator(".side.far .who").hover();
  await page.waitForTimeout(400);
  await expect(enchantments).toBeVisible();
  // A clicked card comes back after another one, and stays after a move.
  await page.locator("[data-creature='901']").click();
  await page.locator("[data-creature='902']").hover();
  await expect(panel.locator("h3")).toHaveText("Soldier");
  await page.locator(".side.far .who").hover();
  await expect(panel.locator("h3")).toHaveText("Fire Worm");
  await page.locator("[data-space='B1']").click();
  await expect(page.locator(".log")).toContainText("Fire Worm moves");
  await page.locator(".side.far .who").hover();
  await expect(panel.locator("h3")).toHaveText("Fire Worm");
});
