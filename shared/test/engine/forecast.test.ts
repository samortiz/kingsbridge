import { expect, test } from "vitest";
import { applyAction, forecast, getCard, legalActions, playerToAct, sameTarget, viewFor, type GameEvent, type GameState, type InstantCard } from "../../src/index.ts";
import { creatureAt, position, ref, use } from "./helpers.ts";
import { playRandomly } from "./random.ts";

/** Plays an answer and then passes until the attack has landed. */
function landed(state: GameState, answer: Parameters<typeof applyAction>[2]): GameEvent[] {
  const events: GameEvent[] = [];
  let action = answer;
  for (;;) {
    const result = applyAction(state, playerToAct(state), action);
    if ("error" in result) throw new Error(result.error);
    events.push(...result.events);
    state = result.state;
    if (state.pending?.type !== "attack") return events;
    action = { type: "pass" };
  }
}

test("what the screen says about an instant is what happens", { timeout: 30_000 }, () => {
  let [checked, saved, killed] = [0, 0, 0];
  for (let game = 0; game < 30; game++) {
    playRandomly(game, (state) => {
      if (state.pending?.type !== "attack") return;
      const { attack } = state.pending;
      const player = playerToAct(state);
      const view = viewFor(state, player);
      const without = forecast(view, attack);
      for (const action of legalActions(state, player)) {
        if (action.type !== "respond" && action.type !== "pass") continue;
        const card = action.type === "respond" ? (getCard(state.players[player].hand.find(({ id }) => id === action.card)!.cardId) as InstantCard) : null;
        const fates = card && action.type === "respond" ? forecast(view, attack, { card, protect: action.protect }) : without;
        const events = landed(state, action);
        fates.forEach((fate, i) => {
          const hit = events.find((event) => event.type === "damaged" && event.cause === "attack" && sameTarget(event.target, fate.target));
          expect(hit, JSON.stringify(action)).toMatchObject({ hp: fate.left, amount: fate.damage });
          checked++;
          if (fate.isMine && without[i]!.dies && !fate.dies) saved++;
          if (!fate.isMine && !without[i]!.dies && fate.dies) killed++;
        });
      }
    });
  }
  expect(checked).toBeGreaterThan(500);
  expect(Math.min(saved, killed)).toBeGreaterThan(10);
});

test("a shield that also heals can save a creature twice over", () => {
  const start = position({
    A: { hand: ["overgrowth"], resources: ["food", "food", "food"], creatures: { M3: "grunt" } },
    B: { resources: ["fire", "fire"], creatures: { T2: "campfire" } },
  });
  start.active = "B";
  creatureAt(start, "M3").hp = 1;
  const state = use(start, "T2", "Burn", "M3");
  if (state.pending?.type !== "attack") throw new Error("Nobody was asked");
  const view = viewFor(state, "A");
  const { attack } = state.pending;
  expect(forecast(view, attack)).toMatchObject([{ isMine: true, hp: 1, damage: 4, dies: true }]);
  const card = getCard("overgrowth") as InstantCard;
  expect(forecast(view, attack, { card, protect: ref(state, "M3") })).toMatchObject([{ hp: 3, damage: 0, left: 3, dies: false }]);
});
