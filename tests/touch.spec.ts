import { expect, test, type Page } from "@playwright/test";
import { clickThroughMatch, handOf, newPlayer, overlaps, spill, startBoard, watchErrors } from "./helpers.ts";

// Phones and tablets, with the room that is left below the browser's own bars.
const SCREENS = {
  "small phone": [360, 560], "iPhone": [390, 664], "small phone, sideways": [640, 290], "iPhone, sideways": [844, 340],
  "iPad": [768, 954], "small tablet, sideways": [960, 520], "iPad, sideways": [1024, 690],
} as const;
const touch = { hasTouch: true, isMobile: true };

/** Text or buttons in a match that are cut off. */
const cutOff = (page: Page) => page.evaluate(async () => {
  // Cards are fitted again just before the screen is drawn, after animation frames, so look once that has happened.
  await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)));
  const bad: string[] = [];
  // Damage previews stick out on purpose.
  const previews = [...document.querySelectorAll<HTMLElement>(".preview, .float")];
  for (const one of previews) one.style.display = "none";
  // So do the arrows that show whose creature it is.
  const noArrows = document.head.appendChild(document.createElement("style"));
  noArrows.textContent = ".board .creature::after { display: none; }";
  for (const tile of document.querySelectorAll<HTMLElement>(".board .creature, .king, .hand-card")) {
    // Lines of text are a little taller than their letters.
    if (tile.scrollHeight > tile.clientHeight + 2 || tile.scrollWidth > tile.clientWidth + 1) {
      bad.push(`${tile.className} "${tile.textContent}": ${tile.scrollWidth}x${tile.scrollHeight} in ${tile.clientWidth}x${tile.clientHeight}`);
    }
  }
  // Other choices scroll when there are many.
  for (const button of document.querySelectorAll<HTMLElement>("[data-confirm], [data-draw], .pass, .menu-button, .king")) {
    const { left, right, top, bottom } = button.getBoundingClientRect();
    if (left < 0 || top < 0 || right > innerWidth + 1 || bottom > innerHeight + 1) bad.push(`off screen: ${button.textContent}`);
  }
  for (const one of previews) one.style.display = "";
  noArrows.remove();
  return bad;
});

for (const [name, [width, height]] of Object.entries(SCREENS)) {
  test.describe(name, () => {
    test.use({ viewport: { width, height }, ...touch });
    test("a match fits and can be played by touch", async ({ page }, info) => {
      const errors = watchErrors(page);
      await startBoard(page, ["food", "water"]);
      await expect(page.locator(".hand-card")).toHaveCount(5);

      // A card from the hand to the board, only by tapping.
      const first = (await page.locator(".hand").getAttribute("aria-label"))!;
      await page.locator(".hand-card.usable").first().tap();
      await page.locator(".slot:not(:disabled)").first().tap();
      await expect(page.locator(".board .creature")).toHaveCount(1);
      await expect(page.locator(".hand")).not.toHaveAttribute("aria-label", first);

      for (let round = 0; round < 3; round++) {
        await clickThroughMatch(page, 5 + round, 14);
        await page.locator("[data-cancel]").tap({ timeout: 300 }).catch(() => undefined);
        if (process.env.SHOTS && round === 2) await page.waitForTimeout(500).then(() => page.screenshot({ path: `${process.env.SHOTS}/${info.project.name}-${width}x${height}.png` }));
        expect(await spill(page)).toEqual([0, 0]);
        expect(await overlaps(page)).toEqual([]);
        await expect.poll(() => cutOff(page), { timeout: 1000 }).toEqual([]);
        // The result covers the board.
        if (await page.locator("[data-finish]").count()) return expect(errors).toEqual([]);
      }
      // A creature can be read: beside the board, or on top of it.
      const isCompact = (await page.locator("aside").count()) === 0;
      const creature = page.locator(".board .creature").first();
      await creature.tap();
      if (isCompact) {
        const dialog = page.getByRole("dialog");
        if (!(await dialog.count())) await page.locator("[data-read]").tap();
        await expect(dialog.locator(".card").first()).toBeVisible();
        if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${info.project.name}-${width}x${height}-read.png` });
        await dialog.getByRole("button", { name: "Close" }).tap();
        await expect(dialog).toHaveCount(0);
        await page.locator(".menu-button").tap();
        await expect(dialog.locator(".log li").last()).toBeVisible();
        await dialog.getByRole("button", { name: "Close" }).tap();
      } else await expect(page.locator("aside .card").first()).toBeVisible();
      expect(errors).toEqual([]);
    });
  });
}

for (const [i, [width, height]] of ([[375, 553], [667, 320]] as const).entries()) {
  test.describe(`${width}x${height}`, () => {
    test.use({ viewport: { width, height }, ...touch });
    test("nothing is cut off during a long match", async ({ page }) => {
      test.setTimeout(60_000);
      await startBoard(page, ["random", "random"]);
      for (let part = 0; part < 10 && !(await page.locator("[data-finish]").count()); part++) {
        await clickThroughMatch(page, 100 * (i + 1) + part, 10);
        // Nothing appears by itself after a move and pushes the board away.
        const height = () => page.locator(".board").evaluate((board) => board.clientHeight);
        const before = await height();
        await page.waitForTimeout(200);
        expect(await height()).toBe(before);
        expect(await spill(page)).toEqual([0, 0]);
        expect(await overlaps(page)).toEqual([]);
        await expect.poll(() => cutOff(page), { timeout: 1000 }).toEqual([]);
      }
    });

    test("two creatures in one space, and choosing a card to keep", async ({ page }, info) => {
      await startBoard(page, ["water", "fire"]);
      const change = (what: "creatures" | "salvage") => page.evaluate((what) => {
        const key = "kingsbridge.test-match";
        const saved = JSON.parse(localStorage.getItem(key)!);
        const { state } = saved;
        const creature = (id: number, cardId: string, owner: string, space: string) =>
          ({ card: { id, cardId, owner }, space, hp: 7, tapped: false, enchantments: [], statuses: [], missChance: 0 });
        state.active = "A";
        if (what === "salvage") state.pending = { type: "salvage", player: "A", cards: state.players.A.deck.splice(-5) };
        else {
          state.creatures = [
            ["the-spy", "A", "M3"], ["burning-cheese", "B", "M3"], ["the-spy", "A", "M1"], ["electric-eel", "B", "M1"], ["tentacular", "B", "M2"], ["wizard-thief", "A", "T1"],
          ].map(([card, owner, space], i) => creature(901 + i, card!, owner!, space!));
        }
        localStorage.setItem(key, JSON.stringify(saved));
      }, what).then(() => page.reload());
      const shot = (name: string) => process.env.SHOTS && page.screenshot({ path: `${process.env.SHOTS}/${info.project.name}-${width}-${name}.png` });

      await change("creatures");
      await expect(page.locator(".space.shared")).toHaveCount(2);
      await shot("shared");
      expect(await overlaps(page)).toEqual([]);
      await expect.poll(() => cutOff(page), { timeout: 1000 }).toEqual([]);
      // Both can be reached with a finger.
      await page.locator("[data-creature='902']").tap();
      await expect(page.getByRole("dialog")).toContainText("Burning Cheese");
      await page.getByRole("dialog").getByRole("button", { name: "Close" }).tap();
      await page.locator("[data-creature='901']").tap();
      await expect(page.locator("[data-read]")).toHaveText("Read The Spy");
      // Its abilities open on the card or against it.
      const [card, menu] = [(await page.locator("[data-creature='901']").boundingBox())!, (await page.locator(".ability-menu").boundingBox())!];
      expect(Math.max(menu.x - card.x - card.width, card.x - menu.x - menu.width, menu.y - card.y - card.height, card.y - menu.y - menu.height)).toBeLessThan(5);
      // No space that the creature can move to is hidden.
      for (const slot of await page.locator(".slot:not(:disabled)").all()) {
        const box = (await slot.boundingBox())!;
        const covered = Math.max(0, Math.min(menu.x + menu.width, box.x + box.width) - Math.max(menu.x, box.x))
          * Math.max(0, Math.min(menu.y + menu.height, box.y + box.height) - Math.max(menu.y, box.y));
        expect(covered / (box.width * box.height)).toBeLessThan(0.7);
      }

      await change("salvage");
      await expect(page.locator(".offer")).toHaveCount(5);
      await shot("salvage");
      expect(await spill(page)).toEqual([0, 0]);
      // The board is still worth looking at.
      expect((await page.locator(".board").boundingBox())!.height).toBeGreaterThan(150);
      // Reading a card doesn't choose it.
      await page.locator(".offer").last().getByRole("button", { name: "Read" }).tap();
      await expect(page.getByRole("dialog").locator(".card")).toBeVisible();
      await page.getByRole("dialog").getByRole("button", { name: "Close" }).tap();
      await page.locator("[data-answer]").last().tap();
      await expect(page.locator(".offer")).toHaveCount(0);
    });
  });
}

test("a creature with more on it than fits never becomes an empty box", async ({ browser }, info) => {
  for (const [width, height] of [[360, 560], [640, 290]] as const) {
    const context = await browser.newContext({ viewport: { width, height }, ...touch });
    const page = await context.newPage();
    await startBoard(page, ["water", "fire"]);
    await page.evaluate(() => {
      const key = "kingsbridge.test-match";
      const saved = JSON.parse(localStorage.getItem(key)!);
      saved.state.active = "A";
      saved.state.players.A.resources = [951, 952, 953].map((id) => ({ card: { id, cardId: "fire", owner: "A" }, tapped: false }));
      saved.state.creatures = ([["phoenix", "T1"], ["princess", "T2"], ["generator", "M1"], ["fire-flower", "M2"], ["plasma-ball", "M3"], ["candle", "M4"], ["fire-ball", "B1"]] as const)
        .map(([cardId, space], i) => ({ card: { id: 901 + i, cardId, owner: "A" }, space, hp: 5, tapped: false, enchantments: [], statuses: [], missChance: 0 }));
      localStorage.setItem(key, JSON.stringify(saved));
    });
    await page.reload();
    await expect(page.locator(".board .creature")).toHaveCount(7);
    await expect.poll(() => cutOff(page), { timeout: 1000 }).toEqual([]);
    const empty = await page.locator(".board .creature").evaluateAll((tiles) => tiles
      .filter((tile) => [...tile.querySelectorAll<HTMLElement>(".uses, .marks")].every((one) => one.offsetHeight === 0)).map((tile) => tile.textContent));
    expect(empty, `${width}x${height}`).toEqual([]);
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${info.project.name}-${width}-full.png` });
    // Its abilities can still be chosen.
    await page.locator("[data-creature='901']").tap();
    await expect(page.locator(".ability-menu [data-ability]")).toHaveCount(3);
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${info.project.name}-${width}-full-menu.png` });
    await context.close();
  }
});

test("the other pages fit on a phone, and a deck can be made there", async ({ browser }, info) => {
  const { page, errors } = await newPlayer(browser, "Gus", "food", "/", { viewport: { width: 360, height: 560 }, ...touch });
  const shot = (name: string) => process.env.SHOTS && page.screenshot({ path: `${process.env.SHOTS}/${info.project.name}-page-${name}.png` });
  for (const name of ["Play", "Ladder", "Shop", "Cards", "Decks"]) {
    await page.getByRole("link", { name, exact: true }).tap();
    expect((await spill(page))[0], name).toBe(0);
    await shot(name);
  }
  await page.getByRole("button", { name: "Copy" }).tap();
  await page.getByText("Cards in this deck").tap();
  await page.getByRole("button", { name: "Remove one Fox" }).tap();
  await page.getByText("Cards in this deck").tap();
  await page.locator('[data-card-id="food"]').tap();
  // Still in sight, though the page has scrolled.
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await shot("editor");
  await expect(page.locator("[data-count]")).toContainText("40 / 40");
  await expect(page.locator("[data-count]")).toBeInViewport();
  await page.getByRole("button", { name: "Save" }).tap();
  await expect(page.getByRole("heading", { name: "copy" })).toBeVisible();

  await page.getByRole("link", { name: "Cards", exact: true }).tap();
  await page.locator('[data-card-id="fox"]').tap();
  expect((await spill(page))[0]).toBe(0);
  await page.getByRole("dialog").getByRole("button", { name: "Close" }).tap();
  expect(errors).toEqual([]);
});

test("holding a finger on a card opens it, and a tap plays it", async ({ browser }) => {
  const page = await (await browser.newContext({ viewport: { width: 390, height: 664 }, ...touch })).newPage();
  await startBoard(page, ["fire", "water"]);
  await page.evaluate(() => {
    const key = "kingsbridge.test-match";
    const saved = JSON.parse(localStorage.getItem(key)!);
    saved.state.active = "A";
    saved.state.players.A.hand = [{ id: 970, cardId: "boost", owner: "A" }];
    localStorage.setItem(key, JSON.stringify(saved));
  });
  await page.reload();
  const card = page.locator(".hand-card");
  const { x, y } = (await card.boundingBox())!;
  const finger = await page.context().newCDPSession(page);
  await finger.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: x + 20, y: y + 20 }] });
  await expect(page.getByRole("dialog")).toContainText("Boost");
  await finger.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await page.getByRole("dialog").getByRole("button", { name: "Close" }).tap();
  await expect(card).toHaveCount(1);
  await card.tap();
  await expect(handOf(page, "Ben")).toBeVisible();
});

test("a phone that was locked gets back into its match", async ({ browser }) => {
  const { page, errors } = await newPlayer(browser, "Hal", "fire", "/", { viewport: { width: 390, height: 664 }, ...touch });
  await page.getByRole("button", { name: "Easy" }).tap();
  await expect(page.locator(".board")).toBeVisible();
  // As after a minute with the screen off: the page still believes in its old connection.
  const reconnected = page.waitForEvent("websocket");
  await page.evaluate(() => {
    let state = "hidden";
    Object.defineProperty(document, "visibilityState", { get: () => state, configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
    const now = Date.now;
    Date.now = () => now() + 60_000;
    state = "visible";
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await reconnected;
  await expect(page.getByText("The connection was lost")).toHaveCount(0);
  await expect(page.locator("[data-draw]")).toBeVisible();
  await page.locator("[data-draw]").tap();
  await page.locator(".menu-button").tap();
  await expect(page.locator(".log")).toContainText(/draws \d cards?/);
  expect(errors).toEqual([]);
});

test("a challenge stays in sight on a page that was scrolled down", async ({ browser }) => {
  const ivy = await newPlayer(browser, "Ivy", "fire");
  const { page, name } = await newPlayer(browser, "Jon", "food", "/", { viewport: { width: 360, height: 560 }, ...touch });
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await ivy.page.getByRole("listitem").filter({ hasText: name }).getByRole("button", { name: "Challenge" }).click();
  const challenge = page.getByRole("alert").filter({ hasText: ivy.name });
  await expect(challenge.getByLabel("Play with")).toBeInViewport({ ratio: 1 });
  await expect(challenge.getByRole("button", { name: "Decline" })).toBeInViewport({ ratio: 1 });
  expect((await spill(page))[0]).toBe(0);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/challenge.png` });
  await challenge.getByRole("button", { name: "Accept" }).tap();
  await expect(page.locator(".board")).toBeVisible();
});

test("a starter deck of another type can be bought and is ready to play", async ({ browser }, info) => {
  const { page, errors } = await newPlayer(browser, "Rich", "fire", "/", { viewport: { width: 360, height: 560 }, ...touch });
  await page.getByRole("link", { name: "Shop" }).tap();
  const buy = (name: string) => page.getByRole("button", { name: `Buy the ${name} deck for 600 coins` });
  // Not for a type the player already has.
  await expect(buy("water")).toBeEnabled();
  await expect(buy("fire")).toHaveCount(0);
  await buy("water").scrollIntoViewIfNeeded();
  expect((await spill(page))[0]).toBe(0);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${info.project.name}-buy-deck.png` });
  // The first answer is no.
  page.once("dialog", (dialog) => void dialog.dismiss());
  await buy("water").tap();
  await expect(page.locator(".top .coins")).toHaveText("700 coins");
  page.once("dialog", (dialog) => void dialog.accept());
  await buy("water").tap();
  await expect(page.locator(".top .coins")).toHaveText("100 coins");
  await expect(page.getByRole("status")).toContainText("Your Water starter deck is ready to play");
  await expect(page.getByRole("status")).toBeInViewport();
  await expect(buy("water")).toHaveCount(0);
  await expect(buy("food")).toBeDisabled();
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${info.project.name}-bought-deck.png` });
  await page.getByRole("link", { name: "Play", exact: true }).tap();
  await expect(page.getByRole("option", { name: "Water starter" }).first()).toBeEnabled();
  expect(errors).toEqual([]);
});
