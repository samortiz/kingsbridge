import { expect, test } from "vitest";
import {
  applyAction, CARDS, createGame, legalActions, playerToAct, viewFor, type Action, type GameState, type PlayerView,
} from "@kingsbridge/shared";
import { nextRandom, seedRng } from "../../shared/src/engine/rng.ts";
import { creatureAt, handCard, position, ref, untapped } from "../../shared/test/engine/helpers.ts";
import { decksFor } from "../../shared/test/engine/random.ts";
import {
  abilityOptions, actionFor, chooseAbility, chooseKingTarget, chooseSpace, isPaid, isPickable, isUsable, kingAmounts,
  kingTypes, pickResource, select, spacesFor, targetsFor, type Selection,
} from "../src/match/selection.ts";

const seen = (state: GameState): [PlayerView, Action[]] => [viewFor(state, "A"), legalActions(state, "A")];
const effect = (op: string) => CARDS.find((card) => card.kind === "effect" && card.use.op === op)!.id;

test("a creature moves into range, then attacks", () => {
  const state = position({ A: { resources: ["fire", "fire"], creatures: { M1: "candle" } }, B: { creatures: { T2: "soldier" } } });
  const [view, legal] = seen(state);
  const start = select({ kind: "creature", id: creatureAt(state, "M1").card.id });
  expect(actionFor(view, legal, start)).toBeNull();
  expect(abilityOptions(view, legal, start)[1]).toMatchObject({ now: false, elsewhere: true });

  const moved = chooseSpace(view, legal, start, "T1");
  expect(actionFor(view, legal, moved)).toMatchObject({ type: "useCreature", moveTo: "T1", pay: [] });
  const attacking = chooseAbility(view, legal, moved, 1);
  expect(targetsFor(view, legal, attacking)).toHaveLength(2); // the soldier and the king
  expect(actionFor(view, legal, attacking)).toBeNull();
  const aimed: Selection = { ...attacking, target: ref(state, "T2") };
  const action = actionFor(view, legal, aimed)!;
  expect(action).toMatchObject({ moveTo: "T1", ability: { index: 1, target: ref(state, "T2") }, pay: untapped(state, "A", "fire", 2) });
  expect("error" in applyAction(state, "A", action)).toBe(false);

  // Moving out of range again drops the attack.
  expect(chooseSpace(view, legal, aimed, "B1")).toMatchObject({ space: "B1", ability: undefined, target: undefined });
});

test("the player can tap other resources than the suggested ones", () => {
  const state = position({ A: { hand: ["candle"], resources: ["fire", "fire", "water"] } });
  const [view, legal] = seen(state);
  const [first, second] = untapped(state, "A", "fire", 2) as [number, number];
  const water = untapped(state, "A", "water")[0]!;
  const selection = chooseSpace(view, legal, select({ kind: "hand", id: handCard(state, "A", "candle") }), "B2");
  const paid = (pay: number[]) => isPaid(view, actionFor(view, legal, { ...selection, pay })!);
  expect([paid([first]), paid([second]), paid([water]), paid([first, second]), paid([])]).toEqual([true, true, false, false, false]);
});

test("the king picks a target, a type and an amount", () => {
  const state = position({ A: { resources: ["fire", "fire", "water"], creatures: {} }, B: { creatures: { B1: "soldier" } } });
  const [view, legal] = seen(state);
  const selection = chooseKingTarget(view, legal, select({ kind: "king" }), ref(state, "B1"));
  expect(kingTypes(legal, selection).sort()).toEqual(["fire", "water"]);
  const fire = chooseKingTarget(view, legal, selection, ref(state, "B1"), "fire");
  expect(kingAmounts(view, legal, fire).map(({ amount }) => amount)).toEqual([1, 2]);
  expect(actionFor(view, legal, fire)).toMatchObject({ damageType: "fire", pay: untapped(state, "A", "fire", 2) });
  expect(isPaid(view, actionFor(view, legal, { ...fire, pay: untapped(state, "A", "water") })!)).toBe(false);
});

test("an effect card takes any of several identical resources", () => {
  const swap = effect("swapResource");
  const state = position({
    A: { hand: [swap], resources: ["fire", "fire", "no-type", "no-type", "no-type", "no-type"] }, B: { resources: ["water", "water"] },
  });
  const [view, legal] = seen(state);
  const mine = untapped(state, "A", "fire", 2)[1]!;
  const theirs = untapped(state, "B", "water", 2)[1]!;
  let selection = select({ kind: "hand", id: handCard(state, "A", swap) });
  expect(isUsable(legal, selection.source)).toBe(true);
  expect(view.opponent.resources.every((resource) => isPickable(view, selection, resource))).toBe(true);
  // Their resource first: the order of clicking doesn't matter.
  selection = pickResource(view, selection, theirs);
  expect(actionFor(view, legal, selection)).toBeNull();
  selection = pickResource(view, selection, mine);
  const action = actionFor(view, legal, selection)!;
  expect(action).toMatchObject({ type: "playEffect", choose: [mine, theirs] });
});

/** Makes the choices that should lead to this action, checking that the screen offers each one. */
function choicesFor(view: PlayerView, legal: Action[], action: Action): Selection {
  switch (action.type) {
    case "kingAttack": {
      const selection = chooseKingTarget(view, legal, select({ kind: "king" }), { kind: "creature", id: action.target }, action.damageType);
      const amount = kingAmounts(view, legal, selection).find(({ pay }) => String(pay) === String(action.pay));
      return { ...selection, pay: amount!.pay };
    }
    case "useCreature": {
      let selection = select({ kind: "creature", id: action.creature });
      if (action.moveTo) {
        expect(spacesFor(legal, selection).has(action.moveTo)).toBe(true);
        selection = chooseSpace(view, legal, selection, action.moveTo);
      }
      if (!action.ability) return selection;
      const { index, target, enchantment, withBonus } = action.ability;
      expect(abilityOptions(view, legal, selection).find((option) => option.index === index)?.now).toBe(true);
      selection = chooseAbility(view, legal, selection, index);
      if (target) expect(targetsFor(view, legal, selection)).toContainEqual(target);
      return { ...selection, target, enchantment, withBonus: Boolean(withBonus) };
    }
    case "playCreature":
      return chooseSpace(view, legal, select({ kind: "hand", id: action.card }), action.space);
    case "playEnchantment":
      return { ...select({ kind: "hand", id: action.card }), target: { kind: "creature", id: action.creature } };
    case "playEffect": {
      const selection = select({ kind: "hand", id: action.card });
      const isCreature = view.creatures.some(({ card }) => card.id === action.choose[0]);
      if (isCreature) return { ...selection, target: { kind: "creature", id: action.choose[0]! } };
      return action.choose.reduce((chosen, id) => pickResource(view, chosen, id), selection);
    }
    case "playResource":
      return select({ kind: "hand", id: action.card });
    default:
      throw new Error(`${action.type} isn't made with a selection`);
  }
}

test("every legal action can be reached by clicking", () => {
  const checked = new Set<string>();
  for (let match = 0; match < 12; match++) {
    const rng = seedRng(`selection-${match}`);
    let state = createGame({ seed: `selection-${match}`, decks: decksFor(match) });
    for (let turn = 0; turn < 150 && !state.winner; turn++) {
      const player = playerToAct(state);
      const view = viewFor(state, player);
      const legal = legalActions(state, player);
      for (const action of legal) {
        if (["draw", "redeal", "respond", "raise", "keep", "pass"].includes(action.type)) continue;
        const made = actionFor(view, legal, choicesFor(view, legal, action));
        expect(made).toEqual(action);
        expect(isPaid(view, made!)).toBe(true);
        checked.add(action.type);
      }
      const result = applyAction(state, player, legal[Math.floor(nextRandom(rng) * legal.length)]!);
      if ("error" in result) throw new Error(result.error);
      state = result.state;
    }
  }
  expect([...checked].sort()).toEqual(["kingAttack", "playCreature", "playEffect", "playEnchantment", "playResource", "useCreature"]);
}, 30_000);
