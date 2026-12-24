import { expect, test, type Page } from "@playwright/test";

async function start(page: Page, decks: [string, string], cover = false) {
  // The same deal every time for each test, so that a failure can be repeated.
  const title = test.info().title;
  await page.addInitScript((text) => {
    let seed = [...text].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) % 2147483647, 7);
    Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    crypto.getRandomValues = (array) => {
      if (array instanceof Uint32Array) array.forEach((_, i) => (array[i] = Math.floor(Math.random() * 2 ** 32)));
      return array;
    };
  }, title);
  await page.goto("/local");
  await page.getByLabel("Name").first().fill("Ann");
  await page.getByLabel("Name").last().fill("Ben");
  await page.getByLabel("Deck").first().selectOption(decks[0]);
  await page.getByLabel("Deck").last().selectOption(decks[1]);
  if (cover) await page.getByLabel(/Cover the hand/).check();
  await page.getByRole("button", { name: "Start" }).click();
}

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
  return errors;
}

/** Plays by clicking whatever the screen offers, until the match ends. Runs inside the page, for speed. */
async function clickThroughMatch(page: Page, seed: number, maxActions = 6000) {
  return page.evaluate(async ([start, maxActions]) => {
    let seed = start;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const all = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)];
    const pick = (items: HTMLElement[]) => items[Math.floor(random() * items.length)]!;
    const click = async (item: HTMLElement) => {
      item.click();
      await new Promise((resolve) => setTimeout(resolve, 0));
    };
    let actions = 0;
    let gaveUp = 0;
    const oddLines = new Set<string>();
    const checkLog = () => {
      for (const line of all(".log li").slice(-12)) {
        if (/Not possible|undefined|NaN|A creature/.test(line.textContent ?? "")) oddLines.add(line.textContent!);
      }
    };
    while (actions + gaveUp < maxActions && all("[data-finish]").length === 0) {
      checkLog();
      const answers = all("[data-answer]");
      if (answers.length > 0) {
        await click(pick(answers));
        actions++;
        continue;
      }
      const usable = all(".usable");
      if (usable.length === 0 || random() < 0.12) {
        await click(all("[data-draw]")[0]!);
        actions++;
        continue;
      }
      await click(pick(usable));
      let done = false;
      for (let tries = 0; tries < 10 && !done; tries++) {
        const confirm = all("[data-confirm]:not(:disabled)")[0];
        if (confirm && random() < 0.7) {
          await click(confirm);
          done = true;
          actions++;
          break;
        }
        const next = [...all(".slot:not(:disabled):not(.chosen)"), ...all(".target:not(.chosen)"), ...all("[data-ability]:not(:disabled):not(.on)"), ...all(".controls input")];
        // Resources only when there is nothing better, since clicking them changes the suggested payment.
        const choices = next.length > 0 ? next : all(".resource-chip:not(:disabled):not(.marked)");
        if (choices.length > 0) await click(pick(choices));
      }
      if (!done) {
        gaveUp++;
        const cancel = all("[data-cancel]")[0];
        if (cancel) await click(cancel);
      }
    }
    return { actions, gaveUp, finished: all("[data-finish]").length === 1, oddLines: [...oddLines] };
  }, [seed, maxActions] as const);
}

for (const [i, decks] of ([["fire", "water"], ["food", "electric"], ["random", "random"], ["random", "random"], ["random", "random"]] as [string, string][]).entries()) {
  test(`a whole match by mouse, ${decks.join(" against ")} (${i + 1})`, async ({ page }) => {
    test.setTimeout(60_000);
    const errors = watchErrors(page);
    await start(page, decks);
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
  await start(page, ["fire", "fire"]);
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
  await start(page, ["fire", "water"], true);
  await expect(page.locator(".hand-card.back")).toHaveCount(10);
  await page.getByRole("button", { name: "Show my hand" }).click();
  await expect(page.locator(".hand-card.back")).toHaveCount(0);
  await page.getByRole("button", { name: /^Draw 3/ }).click();
  await expect(page.locator(".hand-card.back")).toHaveCount(10);
});

for (const [width, height] of [[1280, 720], [1920, 1080], [1024, 768]] as const) {
  test(`everything fits at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await start(page, ["fire", "water"]);
    await clickThroughMatch(page, 5, 60);
    // Real clicks fail if something covers the button. Hovering a creature opens its card.
    const usable = page.locator(".hand-card.usable").first();
    if (await usable.count()) {
      await usable.click();
      await page.locator("[data-cancel]").click();
    }
    await page.locator(".board .creature").first().hover();
    await expect(page.locator("aside .card").first()).toBeVisible();
    const spill = await page.evaluate(() => {
      const { scrollWidth, scrollHeight, clientWidth, clientHeight } = document.documentElement;
      return [scrollWidth - clientWidth, scrollHeight - clientHeight];
    });
    expect(spill).toEqual([0, 0]);
    // No two spaces on the board overlap.
    const boxes = await page.locator(".space").evaluateAll((spaces) => spaces.map((space) => space.getBoundingClientRect().toJSON() as DOMRect));
    const overlaps = boxes.flatMap((a, i) => boxes.slice(i + 1).filter((b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom));
    expect(overlaps).toEqual([]);
  });
}
