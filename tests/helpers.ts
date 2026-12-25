import { expect, test, type Browser, type BrowserContextOptions, type Page } from "@playwright/test";

export function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
  return errors;
}

/** The same chances every time for each test, so that a failure can be repeated. */
export async function fixRandomness(page: Page): Promise<void> {
  await page.addInitScript((text) => {
    let seed = [...text].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) % 2147483647, 7);
    Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    crypto.getRandomValues = (array) => {
      if (array instanceof Uint32Array) array.forEach((_, i) => (array[i] = Math.floor(Math.random() * 2 ** 32)));
      return array;
    };
  }, test.info().title);
}

/** Plays by clicking whatever the screen offers, until the match ends. Runs inside the page, for speed. */
export async function clickThroughMatch(page: Page, seed: number, maxActions = 6000, maxWaits = 4000) {
  return page.evaluate(async ([start, maxActions, maxWaits]) => {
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
    let waits = 0;
    const oddLines = new Set<string>();
    while (actions + gaveUp < maxActions && waits < maxWaits && all("[data-finish]").length === 0) {
      for (const line of all(".log li").slice(-12)) {
        if (/Not possible|undefined|NaN|A creature/.test(line.textContent ?? "")) oddLines.add(line.textContent!);
      }
      const answers = all("[data-answer]");
      if (answers.length > 0) {
        await click(pick(answers));
        actions++;
        continue;
      }
      const draw = all("[data-draw]")[0];
      if (!draw) {
        // Someone else's turn.
        waits++;
        await new Promise((resolve) => setTimeout(resolve, 5));
        continue;
      }
      waits = 0;
      const usable = all(".usable");
      if (usable.length === 0 || random() < 0.12) {
        await click(draw);
        actions++;
        continue;
      }
      await click(pick(usable));
      let done = false;
      for (let tries = 0; tries < 10 && !done; tries++) {
        // Most things happen as soon as the last choice is made.
        if (all("[data-cancel]").length === 0) {
          done = true;
          actions++;
          break;
        }
        // The target is chosen, and only the space to attack it from is left.
        const asked = all(".slot.asked");
        if (asked.length > 0) {
          await click(pick(asked));
          continue;
        }
        const confirm = all("[data-confirm]:not(:disabled)")[0];
        if (confirm && random() < (all(".king.target:not(.chosen)").length > 0 ? 0.2 : 0.7)) {
          await click(confirm);
          done = true;
          actions++;
          break;
        }
        const abilities = all("[data-ability]:not(:disabled)");
        // A click on a space only moves, and matches need fighting to end.
        if (abilities.length > 0 && random() < 0.8) {
          await click(pick(abilities));
          continue;
        }
        const next = [...all(".slot:not(:disabled):not(.chosen)"), ...all(".target:not(.chosen)"), ...abilities, ...all(".controls input")];
        // Resources only when there is nothing better, since clicking them changes the suggested payment.
        const choices = next.length > 0 ? next : all(".resource-chip:not(:disabled):not(.marked)");
        // Going for the king keeps matches short.
        const king = all(".king.target:not(.chosen)")[0];
        const target = king ?? (random() < 0.7 ? all(".target:not(.chosen)")[0] : undefined);
        if (choices.length > 0) await click(target ?? pick(choices));
      }
      if (!done) {
        gaveUp++;
        const cancel = all("[data-cancel]")[0];
        if (cancel) await click(cancel);
      }
    }
    return { actions, gaveUp, finished: all("[data-finish]").length === 1, oddLines: [...oddLines] };
  }, [seed, maxActions, maxWaits] as const);
}

let players = 0;

/** Opens a new browser and creates an account in it. */
export async function newPlayer(browser: Browser, name: string, starter: string, path = "/", options: BrowserContextOptions = {}): Promise<{ page: Page; name: string; errors: string[] }> {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, ...options });
  const page = await context.newPage();
  const errors = watchErrors(page);
  const unique = `${name}_${test.info().workerIndex}_${++players}`;
  await page.goto(path);
  await page.getByRole("button", { name: /create an account/ }).click();
  await page.getByLabel("Name").fill(unique);
  await page.getByLabel("Password").fill("correct horse");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByRole("button", { name: `Take the ${starter} deck` }).click();
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
  // Asking who is signed in answers 401 before there is an account, which Chrome reports as an error.
  errors.length = 0;
  return { page, name: unique, errors };
}

/** Starts a match for two players on one screen, with the same cards every time. */
export async function startLocal(page: Page, decks: [string, string], cover = false) {
  await fixRandomness(page);
  await page.goto("/local");
  await page.getByLabel("Name").first().fill("Ann");
  await page.getByLabel("Name").last().fill("Ben");
  await page.getByLabel("Deck").first().selectOption(decks[0]);
  await page.getByLabel("Deck").last().selectOption(decks[1]);
  if (cover) await page.getByLabel(/Cover the hand/).check();
  await page.getByRole("button", { name: "Start" }).click();
}

/** How far the page is larger than the screen. */
export const spill = (page: Page) => page.evaluate(() => {
  const { scrollWidth, scrollHeight, clientWidth, clientHeight } = document.documentElement;
  return [scrollWidth - clientWidth, scrollHeight - clientHeight];
});

/** Pairs of spaces on the board that overlap. */
export async function overlaps(page: Page) {
  const boxes = await page.locator(".space").evaluateAll((spaces) => spaces.map((space) => space.getBoundingClientRect().toJSON() as DOMRect));
  return boxes.flatMap((a, i) => boxes.slice(i + 1).filter((b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom));
}
