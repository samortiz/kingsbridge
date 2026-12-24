import { expect, test } from "@playwright/test";
import { clickThroughMatch, newPlayer } from "./helpers.ts";

test("two browsers play a whole match through a room link, and a reload keeps it", async ({ browser }) => {
  test.setTimeout(120_000);
  const ann = await newPlayer(browser, "Ann", "fire");
  await ann.page.getByRole("button", { name: "Create a room" }).click();
  const link = await ann.page.getByLabel("Or send this link").inputValue();
  const ben = await newPlayer(browser, "Ben", "water", new URL(link).pathname);
  await ben.page.getByRole("button", { name: "Join" }).click();
  for (const { page } of [ann, ben]) await expect(page.locator(".board")).toBeVisible();

  await Promise.all([clickThroughMatch(ann.page, 11, 15), clickThroughMatch(ben.page, 12, 15)]);
  const lines = await ann.page.locator(".log li").count();
  await ann.page.reload();
  await expect(ann.page.locator(".log li")).toHaveCount(lines);

  const results = await Promise.all([clickThroughMatch(ann.page, 21), clickThroughMatch(ben.page, 22)]);
  expect(results).toMatchObject([{ finished: true, oddLines: [] }, { finished: true, oddLines: [] }]);
  await expect(ann.page.locator(".result")).toHaveText(/win/);
  expect([...ann.errors, ...ben.errors]).toEqual([]);

  // Again, then one gives up.
  await ann.page.getByRole("button", { name: "Play again" }).click();
  await expect(ben.page.getByText("wants to play again")).toBeVisible();
  await ben.page.getByRole("button", { name: "Play again" }).click();
  await expect(ann.page.locator(".log li")).toHaveCount(1);
  ann.page.on("dialog", (dialog) => void dialog.accept());
  await ann.page.getByRole("button", { name: "Give up" }).click();
  await expect(ben.page.locator(".result")).toContainText("You win!");
  await ben.page.getByRole("button", { name: "Done" }).click();
  await expect(ben.page.getByRole("heading", { name: "Play a friend" })).toBeVisible();
});

test("a challenge from the online list", async ({ browser }) => {
  const cas = await newPlayer(browser, "Cas", "food");
  const dee = await newPlayer(browser, "Dee", "electric");
  // Another deck to accept with, of 40 fire cards.
  await dee.page.evaluate(() => fetch("/api/decks", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ name: "Second deck", cards: Array(40).fill("fire") }),
  }));
  await dee.page.reload();
  await cas.page.getByRole("listitem").filter({ hasText: dee.name }).getByRole("button", { name: "Challenge" }).click();
  const challenge = dee.page.getByRole("alert").filter({ hasText: cas.name });
  await challenge.getByLabel("Play with").selectOption({ label: "Second deck" });
  await challenge.getByRole("button", { name: "Accept" }).click();
  for (const { page } of [cas, dee]) await expect(page.locator(".board")).toBeVisible();
  await expect(dee.page.locator(".hand-card .name").filter({ hasText: /^Fire$/ })).toHaveCount(10);
  // One has the turn, and the other sees who they are waiting for.
  const isCas = (await cas.page.locator(".turn").getAttribute("data-turn")) === "mine";
  const [first, second] = isCas ? [cas, dee] : [dee, cas];
  await expect(first.page.locator(".turn")).toContainText("Your turn");
  await expect(second.page.locator(".turn.theirs")).toContainText(`${first.name}'s turn`);
  await expect(second.page.locator(".match.waiting")).toHaveCount(1);
  await first.page.locator(".hand-card").filter({ hasText: "Resource" }).first().click();
  await expect(second.page.locator(".turn")).toContainText("Your turn");
  await expect(first.page.locator(".turn.theirs")).toContainText(`${second.name}'s turn`);
  // Each sits at the bottom of their own screen.
  for (const { page, name } of [cas, dee]) {
    const heights = await page.locator(".king").evaluateAll((kings) => kings.map((king) => [king.getBoundingClientRect().y, king.textContent] as const));
    expect(heights.sort((a, b) => b[0] - a[0])[0]![1]).toContain(name);
  }
});

test("building a deck and playing with it", async ({ browser }) => {
  const { page, errors } = await newPlayer(browser, "Eli", "fire");
  await page.getByRole("link", { name: "Decks" }).click();
  await page.getByRole("button", { name: "Copy" }).click();
  await page.getByLabel("Name").fill("Hot stuff");
  await page.getByRole("button", { name: "Remove one Boost" }).click();
  await expect(page.locator("[data-count]")).toContainText("39");
  await page.getByRole("button", { name: "Save unfinished" }).click();
  await expect(page.getByText("Unfinished: A deck needs 40 cards; this one has 39")).toBeVisible();
  await page.getByRole("link", { name: "Play", exact: true }).click();
  await expect(page.getByRole("option", { name: "Hot stuff (unfinished)" })).toBeDisabled();

  await page.getByRole("link", { name: "Decks" }).click();
  await page.getByRole("button", { name: "Edit" }).last().click();
  await page.locator('[data-card-id="fire"]').click();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Hot stuff" })).toBeVisible();

  // The new deck has no Boost, so the only one can be sold, after a warning about the starter deck.
  await page.getByRole("link", { name: "Cards", exact: true }).click();
  await page.locator('[data-card-id="boost"]').click();
  let warning = "";
  page.once("dialog", (dialog) => {
    warning = dialog.message();
    void dialog.accept();
  });
  await page.getByRole("button", { name: "Sell one for 10 coins" }).click();
  await expect(page.locator(".coins")).toHaveText("310 coins");
  expect(warning).toContain("unfinished without it: Fire starter");
  await page.getByRole("dialog").getByRole("button", { name: "Close" }).click();
  await page.locator('[data-card-id="fire-ball"]').click();
  await expect(page.getByRole("button", { name: "Sell one" })).toBeDisabled();
  await page.getByRole("dialog").getByRole("button", { name: "Close" }).click();

  await page.getByRole("link", { name: "Play", exact: true }).click();
  await page.getByLabel("Play with").selectOption({ label: "Hot stuff" });
  await page.reload();
  await expect(page.getByLabel("Play with").locator("option:checked")).toHaveText("Hot stuff");
  await page.getByRole("button", { name: "Create a room" }).click();
  await expect(page.locator(".code")).toHaveText(/^[A-Z0-9]{5}$/);

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("beating or losing to the computer pays coins, which buy cards", async ({ browser }) => {
  test.setTimeout(60_000);
  const { page, errors } = await newPlayer(browser, "Fox", "electric");
  await expect(page.getByRole("button", { name: "Easy" })).toContainText("30 coins");
  await page.getByLabel("It plays with").selectOption("strong");
  await expect(page.getByRole("button", { name: "Easy" })).toContainText("40 coins");
  await page.getByRole("button", { name: "Easy" }).click();
  await expect(page.locator(".board")).toBeVisible();
  expect(await clickThroughMatch(page, 31)).toMatchObject({ finished: true, oddLines: [] });
  const won = Number((await page.locator(".controls .coins").textContent())!.match(/\d+/)![0]);
  expect([15, 30, 50]).toContain(won);
  await page.getByRole("button", { name: "Done" }).click();
  await expect(page.locator(".top .coins")).toHaveText(`${300 + won} coins`);

  await page.getByRole("link", { name: "Shop" }).click();
  await page.getByRole("button", { name: /Open a pack/ }).click();
  await expect(page.locator(".opened")).toHaveCount(5);
  await page.locator('[data-card-id="mackerel"]').click();
  const dialog = page.getByRole("dialog");
  const before = Number((await dialog.getByText(/owned,/).textContent())!.match(/^\d+/)![0]);
  await dialog.getByRole("button", { name: "Buy for 100 coins" }).click();
  await expect(dialog.getByText(/owned,/)).toContainText(`${before + 1} owned`);
  expect(errors).toEqual([]);
});

test("a choice is forgotten when the position changes before it is confirmed", async ({ browser }) => {
  const { page, errors } = await newPlayer(browser, "Gil", "fire");
  // Real messages, with an enemy next to the king that is gone in the second one, as when the time runs out.
  let send: ((hasEnemy: boolean) => void) | undefined;
  await page.routeWebSocket(/.*/, (socket) => {
    const server = socket.connectToServer();
    server.onMessage((text) => {
      const message = JSON.parse(String(text));
      if (message.type !== "match") return socket.send(text);
      // The computer may move first, which would change the position again.
      if (send) return;
      const { view } = message;
      const [enemy, space] = view.you === "A" ? ["B", "B2"] : ["A", "T2"];
      const mine = { card: { id: 950, cardId: "fire", owner: view.you }, tapped: false };
      send = (hasEnemy) => socket.send(JSON.stringify({
        ...message,
        version: message.version + (hasEnemy ? 1 : 2),
        view: {
          ...view, active: view.you, toAct: view.you, me: { ...view.me, resources: [mine] },
          creatures: hasEnemy ? [{ card: { id: 901, cardId: "grunt", owner: enemy }, space, hp: 5, tapped: false, enchantments: [], statuses: [], missChance: 0 }] : [],
        },
        legal: [...(hasEnemy ? [{ type: "kingAttack", damageType: "fire", target: 901, pay: [950] }] : []), { type: "draw" }],
      }));
      send(true);
    });
  });
  await page.reload();
  await page.getByRole("button", { name: "Easy" }).click();
  await page.locator(".king.usable").click();
  await expect(page.locator("[data-confirm]")).toBeVisible();
  send!(false);
  await expect(page.locator(".creature")).toHaveCount(0);
  await expect(page.locator("[data-confirm]")).toHaveCount(0);
  await expect(page.locator("[data-draw]")).toBeVisible();
  expect(errors).toEqual([]);
});
