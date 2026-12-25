import { expect, test, type Page } from "@playwright/test";
import { clickThroughMatch, overlaps, spill, startLocal, watchErrors } from "./helpers.ts";

for (const [i, decks] of ([["fire", "water"], ["random", "random"]] as [string, string][]).entries()) {
  test(`a whole match by mouse, ${decks.join(" against ")} (${i + 1})`, async ({ page }) => {
    test.setTimeout(60_000);
    const errors = watchErrors(page);
    await startLocal(page, decks);
    // Weak kings, for a short match.
    await page.evaluate(() => {
      const key = "kingsbridge.local-match.2";
      const saved = JSON.parse(localStorage.getItem(key)!);
      for (const player of ["A", "B"]) saved.state.players[player].kingHp = 5;
      localStorage.setItem(key, JSON.stringify(saved));
    });
    await page.reload();
    const result = await clickThroughMatch(page, 1000 + i);
    expect(errors).toEqual([]);
    expect(result.finished).toBe(true);
    expect(result.oddLines).toEqual([]);
    expect(result.gaveUp).toBeLessThan(result.actions / 2);
    const over = page.getByRole("alertdialog", { name: "Game over" });
    await expect(over).toContainText(/wins!|draw/);
    const { x, y, width, height } = (await over.boundingBox())!;
    expect(Math.abs(x + width / 2 - 640)).toBeLessThan(10);
    expect(Math.abs(y + height / 2 - 400)).toBeLessThan(10);
    await page.getByRole("button", { name: "Finish" }).click();
    await expect(page.getByRole("heading", { name: "Play on this screen" })).toBeVisible();
  });
}

test("the first turn, and a reload that keeps the match", async ({ page }) => {
  await startLocal(page, ["fire", "fire"]);
  const hand = page.locator(".hand-card");
  await expect(hand).toHaveCount(5);
  await expect(page.locator(".resource-chip")).toHaveCount(4);
  const first = await page.locator(".controls strong").first().textContent();
  await page.getByRole("button", { name: /^Draw 1/ }).click();
  await expect(page.locator(".log")).toContainText(`${first} draws 1 card`);
  await expect(page.locator(".controls strong").first()).not.toHaveText(first!);
  await page.reload();
  await expect(page.locator(".log")).toContainText(`${first} draws 1 card`);
  await page.getByRole("button", { name: /^Draw 1/ }).click();
  await expect(page.locator(".log")).toContainText(`${first} gets the resource Fire`);
  await expect(page.locator(".resource-chip")).toHaveCount(6);
});

test("hands stay covered until the player shows them", async ({ page }) => {
  await startLocal(page, ["fire", "water"], true);
  await expect(page.locator(".hand-card.back")).toHaveCount(5);
  await page.getByRole("button", { name: "Show my hand" }).click();
  await expect(page.locator(".hand-card.back")).toHaveCount(0);
  await page.getByRole("button", { name: /^Draw 1/ }).click();
  await expect(page.locator(".hand-card.back")).toHaveCount(5);
});

for (const [width, height] of [[1280, 720], [1024, 768]] as const) {
  test(`everything fits at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await startLocal(page, ["fire", "water"]);
    await clickThroughMatch(page, 5, 30);
    // Real clicks fail if something covers the button. Hovering a creature opens its card.
    const usable = page.locator(".hand-card.usable").first();
    if (await usable.count()) {
      await usable.click();
      // A card with one possible use has been played already.
      const cancel = page.locator("[data-cancel]");
      if (await cancel.count()) await cancel.click();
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
    const key = "kingsbridge.local-match.2";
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

test("a click on an empty space after choosing an ability cancels it", async ({ page }) => {
  await arrange(page, [["candle", "A", "M1"], ["soldier", "B", "T2"]]);
  await page.locator("[data-creature='901']").click();
  await page.locator("[data-ability='1']").click();
  await expect(page.locator("[data-creature='902']")).toHaveClass(/target/);
  await expect(page.locator(".slot:not(:disabled)")).toHaveCount(0);
  const { x, y } = (await page.locator("[data-space='T1']").boundingBox())!;
  await page.mouse.click(x + 20, y + 20);
  await expect(page.locator("[data-creature='902']")).not.toHaveClass(/target/);
  await expect(page.locator(".space:has([data-space='M1']) [data-creature='901']")).not.toHaveClass(/tapped/);
  await expect(page.locator("[data-draw]")).toBeVisible();
});

test("the player picks where to attack from when there are several spaces", async ({ page }) => {
  // The soldier on T1 can be reached from M1 and M2.
  await arrange(page, [["candle", "A", "B1"], ["soldier", "B", "T1"]]);
  await page.locator("[data-creature='901']").click();
  await page.getByRole("group", { name: "Abilities of Candle" }).getByRole("button", { name: /Flare/ }).click();
  await page.locator("[data-creature='902']").click();
  await expect(page.locator(".controls")).toContainText("Click the space to move to");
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

test("an attack on everything around needs one click, or a move first", async ({ page }) => {
  await arrange(page, [["flash-bomb", "A", "M3"], ["soldier", "B", "T2"], ["candle", "A", "B2"]]);
  await page.locator("[data-creature='901']").click();
  // The buttons are on the card itself.
  const [card, menu] = [(await page.locator("[data-creature='901']").boundingBox())!, (await page.locator(".ability-menu").boundingBox())!];
  expect(menu.x).toBeGreaterThanOrEqual(card.x);
  expect(menu.x + menu.width).toBeLessThanOrEqual(card.x + card.width);
  expect(menu.y).toBeGreaterThan(card.y);
  expect(menu.y + menu.height).toBeLessThan(card.y + card.height + 21);
  await page.locator("[data-move-first]").last().click();
  await expect(page.locator(".preview")).toHaveCount(2);
  await expect(page.locator(".log")).not.toContainText("Bomb");
  await page.locator("[data-cancel]").click();
  await page.locator("[data-creature='901']").click();
  await page.locator("[data-ability='1']").click();
  await expect(page.locator(".log")).toContainText("uses Bomb");
});

test("a click anywhere outside the menu cancels", async ({ page }) => {
  await arrange(page, [["grunt", "A", "M3"], ["soldier", "B", "T3"]]);
  const menu = page.locator(".ability-menu");
  const spots: [string, { x: number; y: number }][] = [
    [".board", { x: 12, y: 12 }], ["[data-space='T1']", { x: 20, y: 20 }], ["[data-king='B']", { x: 20, y: 20 }], ["[data-creature='902']", { x: 20, y: 12 }],
    [".side.near .who", { x: 5, y: 5 }], ["aside", { x: 20, y: 480 }],
  ];
  for (const [selector, { x, y }] of spots) {
    await page.locator("[data-creature='901']").click({ position: { x: 20, y: 12 } });
    await expect(menu, selector).toBeVisible();
    const box = (await page.locator(selector).boundingBox())!;
    await page.mouse.click(box.x + x, box.y + y);
    await expect(menu, selector).toHaveCount(0);
  }
  // Nothing was done by it.
  await expect(page.locator("[data-space='M3'] ~ [data-creature='901']")).toHaveCount(1);
  await expect(page.locator("[data-draw]")).toBeVisible();
});

test("an ability without a target is used at once, and what it summons appears on the board", async ({ page }) => {
  await arrange(page, [["necromancer", "A", "M3"], ["soldier", "B", "T2"]]);
  await page.locator("[data-creature='901']").click();
  await page.getByRole("group", { name: "Abilities of Necromancer" }).getByRole("button", { name: /^Raise Skeletons/ }).click();
  await expect(page.locator(".creature.own")).toHaveCount(3);
  await expect(page.locator(".log")).toContainText("Skeleton appears on T3 for Ann");
  await page.locator(".creature.own", { hasText: "Skeleton" }).first().hover();
  await expect(page.locator("aside .card").first()).toContainText("Summoned");
});

/** Changes Ann's side of the match that was arranged. */
const change = (page: Page, side: { hand: string[]; resources: string[] }) => page.evaluate(({ hand, resources }) => {
  const key = "kingsbridge.local-match.2";
  const saved = JSON.parse(localStorage.getItem(key)!);
  const { players } = saved.state;
  players.A.hand = hand.map((cardId, i) => ({ id: 970 + i, cardId, owner: "A" }));
  players.A.resources = resources.map((cardId, i) => ({ card: { id: 950 + i, cardId, owner: "A" }, tapped: false }));
  localStorage.setItem(key, JSON.stringify(saved));
}, side).then(() => page.reload());

test("a card without choices is played by one click", async ({ page }) => {
  await arrange(page, []);
  await change(page, { hand: ["boost", "whale"], resources: [] });
  await page.locator(".hand-card", { hasText: "Boost" }).click();
  await expect(page.locator(".log")).toContainText("Ann plays Boost");
  await expect(page.locator(".turn")).toHaveText("Ben's turn");
});

test("a round without moves ends by itself", async ({ page }) => {
  await arrange(page, []);
  await change(page, { hand: ["whale"], resources: ["fire"] });
  await expect(page.locator(".controls")).toContainText("No moves left");
  await expect(page.locator(".log")).toContainText("Ann draws 1 card");
  await expect(page.locator(".turn")).toContainText("Ben's turn");
});

test("the king attacks the creature that is clicked, with the marked resources", async ({ page }) => {
  await arrange(page, [["soldier", "B", "B2"], ["grunt", "B", "B3"]]);
  const marked = page.locator(".resource-chip.marked");
  await page.locator(".king.usable").click();
  const all = await marked.count();
  expect(all).toBeGreaterThan(1);
  await marked.first().click();
  await expect(marked).toHaveCount(all - 1);
  await expect(page.locator("[data-creature='901'] .preview")).toHaveText(`-${all - 1}`);
  await page.locator("[data-creature='901']").click();
  await expect(page.locator(".log")).toContainText(`Soldier takes ${all - 1} damage`);
  await expect(page.locator(".resource-chip.tapped")).toHaveCount(all - 1);
});

test("the king attacks the only creature next to it after a click on it", async ({ page }) => {
  await arrange(page, [["soldier", "B", "B2"]]);
  await page.locator(".king.usable").click();
  await expect(page.locator(".log")).not.toContainText("Soldier takes");
  await page.locator("[data-creature='901']").click();
  await expect(page.locator(".log")).toContainText("Soldier takes");
});

test("an attack that can be answered is announced, and creatures show whose they are", async ({ page }) => {
  await arrange(page, [["grunt", "A", "M3"], ["soldier", "B", "T3"]]);
  await expect(page.locator(".turn")).toHaveText("Ann's turn");
  await expect(page.locator(".creature.own")).toContainText("Grunt");
  await expect(page.locator(".creature.enemy")).toContainText("Soldier");
  await page.evaluate(() => {
    const key = "kingsbridge.local-match.2";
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
  // In the corner of the board, or beside the board when a card is in the way.
  const popup = page.getByRole("group", { name: "Your answer" });
  const box = async (selector: string) => (await page.locator(selector).boundingBox())!;
  const place = async () => ({ popup: (await popup.boundingBox())!, board: await box(".board"), bar: await box(".side.near") });
  const free = await place();
  expect(free.popup.x + free.popup.width).toBeLessThanOrEqual(free.board.x + free.board.width);
  expect(free.popup.y + free.popup.height).toBeLessThanOrEqual(free.bar.y);
  await page.evaluate(() => {
    const key = "kingsbridge.local-match.2";
    const saved = JSON.parse(localStorage.getItem(key)!);
    saved.state.creatures[0].space = "B4";
    localStorage.setItem(key, JSON.stringify(saved));
  });
  await page.reload();
  await expect(popup).toBeVisible();
  const busy = await place();
  expect(busy.popup.x).toBeGreaterThanOrEqual(busy.board.x + busy.board.width);
  // The card being read isn't covered either.
  await page.locator("[data-creature='901']").hover();
  await expect(page.locator("aside .detail h3")).toHaveText("Grunt");
  const detail = await box("aside .detail");
  expect(detail.y + detail.height).toBeLessThanOrEqual(busy.popup.y);
  await popup.getByRole("button", { name: "Pass" }).click();
  await expect(popup).toHaveCount(0);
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
