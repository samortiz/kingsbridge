import { expect, test } from "@playwright/test";
import { clickThroughMatch, newPlayer } from "./helpers.ts";

test("two browsers play through a room link, a reload keeps the match, and one gives up", async ({ browser }) => {
  test.setTimeout(60_000);
  const ann = await newPlayer(browser, "Ann", "fire");
  await ann.page.getByRole("button", { name: "Create a room" }).click();
  const link = await ann.page.getByLabel("Or send this link").inputValue();
  const ben = await newPlayer(browser, "Ben", "water", new URL(link).pathname);
  await ben.page.getByRole("button", { name: "Join" }).click();
  for (const { page } of [ann, ben]) await expect(page.locator(".board")).toBeVisible();

  await Promise.all([clickThroughMatch(ann.page, 11, 15, 200), clickThroughMatch(ben.page, 12, 15, 200)]);
  const lines = await ann.page.locator(".log li").count();
  await ann.page.reload();
  await expect(ann.page.locator(".log li")).toHaveCount(lines);

  // The match goes on after it. The test against the computer plays one to the end.
  const results = await Promise.all([clickThroughMatch(ann.page, 21, 10, 200), clickThroughMatch(ben.page, 22, 10, 200)]);
  expect(results).toMatchObject([{ oddLines: [] }, { oddLines: [] }]);
  expect(results[0].actions + results[1].actions).toBeGreaterThan(0);
  ann.page.on("dialog", (dialog) => void dialog.accept());
  await ann.page.getByRole("button", { name: "Give up" }).click();
  await expect(ben.page.locator(".result")).toContainText("You win!");
  expect([...ann.errors, ...ben.errors]).toEqual([]);

  await ann.page.getByRole("button", { name: "Play again" }).click();
  await expect(ben.page.getByText("wants to play again")).toBeVisible();
  await ben.page.getByRole("button", { name: "Play again" }).click();
  await expect(ann.page.locator(".log li")).toHaveCount(1);
  await ann.page.getByRole("button", { name: "Give up" }).click();
  await ben.page.getByRole("button", { name: "Done" }).click();
  await expect(ben.page.getByRole("heading", { name: "Play a friend" })).toBeVisible();
});

test("a challenge from the online list", async ({ browser }) => {
  const cas = await newPlayer(browser, "Cas", "food");
  const dee = await newPlayer(browser, "Dee", "electric");
  // Another deck to accept with, of 37 resources and 3 Grunts.
  await dee.page.evaluate(() => fetch("/api/decks", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ name: "Second deck", cards: [...Array(37).fill("fire"), "grunt", "grunt", "grunt"] }),
  }));
  await dee.page.reload();
  await cas.page.getByRole("listitem").filter({ hasText: dee.name }).getByRole("button", { name: "Challenge" }).click();
  const challenge = dee.page.getByRole("alert").filter({ hasText: cas.name });
  await challenge.getByLabel("Play with").selectOption({ label: "Second deck" });
  await challenge.getByRole("button", { name: "Accept" }).click();
  for (const { page } of [cas, dee]) await expect(page.locator(".board")).toBeVisible();
  await expect(dee.page.locator(".hand-card .name").filter({ hasText: /^Grunt$/ })).toHaveCount(3);
  // One has the turn, and the other sees who they are waiting for.
  const isCas = (await cas.page.locator(".turn").getAttribute("data-turn")) === "mine";
  const [first, second] = isCas ? [cas, dee] : [dee, cas];
  await expect(first.page.locator(".turn")).toContainText("Your turn");
  await expect(second.page.locator(".turn.theirs")).toContainText(`${first.name}'s turn`);
  await expect(second.page.locator(".match.waiting")).toHaveCount(1);
  await first.page.locator("[data-draw]").click();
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

test("leaving a changed deck asks to save it", async ({ browser }) => {
  const { page, errors } = await newPlayer(browser, "Kim", "fire");
  const link = (name: string) => page.getByRole("link", { name, exact: true });
  const ask = page.getByRole("dialog", { name: "Save your changes?" });
  const answer = (name: string) => ask.getByRole("button", { name, exact: true }).click();
  const heading = (name: string) => page.getByRole("heading", { name, exact: true });
  const edit = () => page.getByRole("button", { name: "Edit" }).click();
  const name = page.getByLabel("Name");

  // Nothing changed, so nothing is asked, also after a card was taken out and put back.
  await link("Decks").click();
  await edit();
  await page.getByRole("button", { name: "Remove one Boost" }).click();
  await page.locator('[data-card-id="boost"]').click();
  await link("Shop").click();
  await expect(heading("Shop")).toBeVisible();

  // Keep editing, then leave without saving.
  await link("Decks").click();
  await edit();
  await name.fill("Lost");
  await link("Shop").click();
  await answer("Keep editing");
  await expect(ask).toHaveCount(0);
  await expect(page).toHaveURL(/\/decks$/);
  await expect(name).toHaveValue("Lost");
  await link("Shop").click();
  await answer("Don't save");
  await expect(heading("Shop")).toBeVisible();

  // The back button asks too, more than once, and then goes where it was going.
  await link("Decks").click();
  await expect(heading("Fire starter")).toBeVisible();
  await edit();
  await name.fill("Kept");
  for (const choice of ["Keep editing", "Save"]) {
    await page.goBack();
    await expect(ask).toBeVisible();
    await expect(page).toHaveURL(/\/decks$/);
    await answer(choice);
  }
  await expect(heading("Shop")).toBeVisible();
  await expect(page).toHaveURL(/\/shop$/);
  await link("Decks").click();
  await expect(heading("Kept")).toBeVisible();

  // Close, and the browser's own question on a reload.
  await edit();
  await name.fill("Closed");
  let question = "";
  page.once("dialog", (dialog) => {
    question = dialog.type();
    void dialog.accept();
  });
  await page.reload();
  expect(question).toBe("beforeunload");
  await edit();
  await name.fill("Closed");
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await answer("Save");
  await expect(heading("Closed")).toBeVisible();

  await edit();
  await name.fill("Gone");
  await page.getByRole("button", { name: "Sign out" }).click();
  await answer("Don't save");
  await expect(heading("Sign in")).toBeVisible();
  expect(errors).toEqual([]);
});

test("a deck is built from the player's cards, checked, and fixed", async ({ browser }) => {
  const { page, errors } = await newPlayer(browser, "Ivy", "fire");
  await page.getByRole("link", { name: "Decks" }).click();
  await page.getByRole("button", { name: "Build a deck for me" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Fire" }).click();
  await page.getByRole("button", { name: "Build", exact: true }).click();
  await expect(page.getByLabel("Name")).toHaveValue("Fire deck");
  await expect(page.locator("[data-count]")).toContainText("40 / 40");

  const check = page.getByRole("region", { name: "Deck check" });
  for (let i = 0; i < 5; i++) await page.getByRole("button", { name: "Remove one Fire", exact: true }).click();
  await page.locator(".deck-list li", { hasText: "Fire Ball" }).getByRole("button", { name: "Remove" }).click();
  for (let i = 0; i < 6; i++) await page.locator('[data-card-id="water"]').click();
  await expect(check).toContainText("No card needs Water, but your resources give 6.");
  await check.getByRole("button", { name: "Fix it with my cards" }).click();
  await expect(page.locator("[data-count]")).toContainText("40 / 40");
  await expect(check).not.toContainText("No card needs Water");
  await check.getByRole("button", { name: "Undo the fix" }).click();
  await expect(check).toContainText("No card needs Water");
  await check.getByRole("button", { name: "Fix it with my cards" }).click();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Fire deck" })).toBeVisible();
  await expect(page.locator(".problem")).toHaveCount(0);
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
  const won = Number((await page.locator(".game-over .coins").textContent())!.match(/\d+/)![0]);
  expect([15, 40, 50]).toContain(won);
  await page.getByRole("button", { name: "Done" }).click();
  await expect(page.locator(".top .coins")).toHaveText(`${300 + won} coins`);

  await page.getByRole("link", { name: "Shop" }).click();
  await page.getByRole("button", { name: /Open a pack/ }).click();
  await expect(page.locator(".opened")).toHaveCount(5);
  // Cards that can be bought are in colour, also those the player doesn't have. Basic resources are free, so the shop leaves them out.
  await expect(page.locator('[data-card-id="mackerel"]')).not.toHaveClass(/grey/);
  await expect(page.locator('[data-card-id="fire"]')).toHaveCount(0);
  await page.locator('[data-card-id="mackerel"]').click();
  const dialog = page.getByRole("dialog");
  const before = Number((await dialog.getByText(/owned,/).textContent())!.match(/^\d+/)![0]);
  await dialog.getByRole("button", { name: "Buy for 100 coins" }).click();
  await expect(dialog.getByText(/owned,/)).toContainText(`${before + 1} owned`);
  await dialog.getByRole("button", { name: "Close" }).click();

  await page.getByRole("link", { name: "Cards", exact: true }).click();
  await expect(page.locator('[data-card-id="mackerel"]')).toBeVisible();
  await expect(page.locator(".card-button.grey")).toHaveCount(0);
  await expect(page.locator('[data-card-id="fire"]')).toHaveCount(0);
  await expect(page.locator(".card-button .caption").filter({ hasText: /^0 owned/ })).toHaveCount(0);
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
      const mine = [950, 951].map((id) => ({ card: { id, cardId: "fire", owner: view.you }, tapped: false }));
      send = (hasEnemy) => socket.send(JSON.stringify({
        ...message,
        version: message.version + (hasEnemy ? 1 : 2),
        view: {
          ...view, active: view.you, toAct: view.you, me: { ...view.me, resources: mine },
          creatures: hasEnemy ? [{ card: { id: 901, cardId: "grunt", owner: enemy }, space, hp: 5, tapped: false, enchantments: [], statuses: [], missChance: 0 }] : [],
        },
        // Something that can be done stays possible, or the round would end by itself.
        legal: [...(hasEnemy ? [[950], [950, 951]].map((pay) => ({ type: "kingAttack", damageType: "fire", target: 901, pay })) : [{ type: "playCreature", card: view.hand[0].id, space: "B1", pay: [950] }]), { type: "draw" }],
      }));
      send(true);
    });
  });
  await page.reload();
  await page.getByRole("button", { name: "Easy" }).click();
  await page.locator(".king.usable").click();
  await expect(page.locator(".creature.target")).toBeVisible();
  await expect(page.locator(".resource-chip.marked")).toHaveCount(2);
  send!(false);
  await expect(page.locator(".creature")).toHaveCount(0);
  await expect(page.locator(".resource-chip.marked")).toHaveCount(0);
  await expect(page.locator("[data-draw]")).toBeVisible();
  expect(errors).toEqual([]);
});

test("the ladder shows who can be fought, and what a win led to", async ({ browser }) => {
  const { page, errors } = await newPlayer(browser, "Lia", "food");
  // Winning takes long, so the end is changed on its way here. The server's own tests check real wins.
  await page.routeWebSocket(/\/ws$/, (socket) => {
    const server = socket.connectToServer();
    server.onMessage((text) => {
      const message = JSON.parse(String(text));
      if (message.type === "me") message.me.ladder = ["cinder"];
      if (message.type === "match" && message.result) {
        message.view.winner = message.view.you;
        message.result.coins = 50;
      }
      socket.send(JSON.stringify(message));
    });
  });
  await page.goto("/ladder");
  await expect(page.getByText("0 of 16 beaten")).toBeVisible();
  await expect(page.getByRole("button", { name: "Fight Coral" })).toBeDisabled();
  await page.getByRole("button", { name: "Fight Cinder" }).click();
  await expect(page.locator(".board")).toBeVisible();
  await expect(page.getByText("Cinder").first()).toBeVisible();
  page.on("dialog", (dialog) => void dialog.accept());
  await page.getByRole("button", { name: "Give up" }).click();
  const end = page.getByRole("alertdialog");
  await expect(end).toContainText("50 coins");
  await expect(end).toContainText("3 more to beat in The Four Gates.");
  await expect(end).toHaveCSS("opacity", "1");
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/ladder-win.png` });
  await page.getByRole("button", { name: "Back to the ladder" }).click();
  await expect(page.getByText("1 of 16 beaten")).toBeVisible();
  await expect(page.locator('[data-opponent="cinder"]')).toContainText("Beaten");
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/ladder.png`, fullPage: true });
  expect(errors).toEqual([]);
});
