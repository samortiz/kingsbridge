import { expect, test } from "vitest";
import {
  applyAction, CARDS, createGame, legalActions, playerToAct, viewFor, type Action, type GameState, type PlayerView,
} from "@kingsbridge/shared";
import { nextRandom, seedRng } from "../../shared/src/engine/rng.ts";
import { creatureAt, handCard, position, ref, untapped } from "../../shared/test/engine/helpers.ts";
import { decksFor } from "../../shared/test/engine/random.ts";
import {
  abilityOptions, actionFor, aim, chooseAbility, chooseBonus, chooseKingTarget, chooseSpace, chooseTarget, draftFor, isPaid, isPickable, isUsable,
  kingAmounts, kingTypes, needsConfirming, pickResource, select, spacesFor, targetsFor, type Selection,
} from "../src/match/selection.ts";

const seen = (state: GameState): [PlayerView, Action[]] => [viewFor(state, "A"), legalActions(state, "A")];
const effect = (op: string) => CARDS.find((card) => card.kind === "effect" && card.use.op === op)!.id;

test("a click on a target out of reach moves the creature closer and attacks", () => {
  const state = position({ A: { resources: ["fire", "fire"], creatures: { M1: "candle" } }, B: { creatures: { T2: "soldier" } } });
  const [view, legal] = seen(state);
  const start = select({ kind: "creature", id: creatureAt(state, "M1").card.id });
  expect(actionFor(view, legal, start)).toBeNull();
  expect(abilityOptions(view, legal, start)[1]).toMatchObject({ usable: true });

  // Only a space: a move, at once.
  const move = actionFor(view, legal, chooseSpace(view, legal, start, "T1"))!;
  expect(move).toMatchObject({ type: "useCreature", moveTo: "T1", pay: [] });
  expect(needsConfirming(view, move)).toBe(false);

  const attacking = chooseAbility(start, 1);
  expect(targetsFor(view, legal, attacking)).toHaveLength(2); // the soldier and the king
  expect([...spacesFor(view, legal, attacking).keys()]).toEqual(["T1"]);
  expect(draftFor(view, legal, attacking)).toMatchObject({ pay: untapped(state, "A", "fire", 2) });
  const action = actionFor(view, legal, aim(view, legal, attacking, ref(state, "T2")))!;
  expect(action).toMatchObject({ moveTo: "T1", ability: { index: 1, target: ref(state, "T2") }, pay: untapped(state, "A", "fire", 2) });
  expect(needsConfirming(view, action)).toBe(false);
  expect("error" in applyAction(state, "A", action)).toBe(false);
});

test("a creature only moves for a target when it has to, and then away from other enemies", () => {
  const near = position({ A: { resources: ["fire"], creatures: { M3: "candle" } }, B: { creatures: { T2: "soldier" } } });
  let [view, legal] = seen(near);
  let start = chooseAbility(select({ kind: "creature", id: creatureAt(near, "M3").card.id }), 0);
  expect(aim(view, legal, start, ref(near, "T2")).space).toBeUndefined();

  // Sprint reaches T4 from M4 or T3, and an enemy waits next to T3.
  const far = position({ A: { resources: ["fire"], creatures: { B3: "candle" } }, B: { creatures: { T4: "soldier", T2: "grunt" } } });
  creatureAt(far, "B3").enchantments.push({ id: 9000, cardId: "sprint", owner: "A" });
  [view, legal] = seen(far);
  start = chooseAbility(select({ kind: "creature", id: creatureAt(far, "B3").card.id }), 0);
  const aimed = aim(view, legal, start, ref(far, "T4"));
  expect(aimed.space).toBe("M4");
  // The space came with the target, so other targets can still be picked.
  expect(targetsFor(view, legal, aimed)).toEqual(targetsFor(view, legal, start));
});

test("the player picks the space when a target can be attacked from several", () => {
  const state = position({ A: { resources: ["fire"], creatures: { B3: "candle" } }, B: { creatures: { T4: "soldier", M3: "grunt" } } });
  creatureAt(state, "B3").enchantments.push({ id: 9000, cardId: "sprint", owner: "A" });
  const [view, legal] = seen(state);
  const start = chooseAbility(select({ kind: "creature", id: creatureAt(state, "B3").card.id }), 0);

  // Next to it already: no question.
  expect(chooseTarget(view, legal, start, ref(state, "M3"))).toMatchObject({ target: ref(state, "M3"), asking: false });

  const open = position({ A: { resources: ["fire"], creatures: { B3: "candle" } }, B: { creatures: { T4: "soldier" } } });
  creatureAt(open, "B3").enchantments.push({ id: 9000, cardId: "sprint", owner: "A" });
  const [clear, moves] = seen(open);
  const asked = chooseTarget(clear, moves, chooseAbility(select({ kind: "creature", id: creatureAt(open, "B3").card.id }), 0), ref(open, "T4"));
  expect(asked.asking).toBe(true);
  expect(actionFor(clear, moves, asked)).toBeNull();
  expect([...spacesFor(clear, moves, asked).keys()].sort()).toEqual(["M4", "M5", "T3"]);
  for (const space of ["M4", "M5", "T3"] as const) {
    expect(actionFor(clear, moves, chooseSpace(clear, moves, asked, space))).toMatchObject({ moveTo: space, ability: { target: ref(open, "T4") } });
  }
  // Another target can still be picked, and a space picked first is not asked for again.
  expect(targetsFor(clear, moves, asked)).toContainEqual(ref(open, "T4"));
  const first = chooseSpace(clear, moves, { ...asked, asking: false, target: undefined }, "T3");
  expect(actionFor(clear, moves, chooseTarget(clear, moves, first, ref(open, "T4")))).toMatchObject({ moveTo: "T3" });
});

test("what a click doesn't make clear has to be confirmed", () => {
  const confirms = (state: GameState, space: "M3" | "B1", ability: number, target?: "T2" | "T4") => {
    const [view, legal] = seen(state);
    const chosen = chooseAbility(select({ kind: "creature", id: creatureAt(state, space).card.id }), ability);
    return needsConfirming(view, actionFor(view, legal, target ? aim(view, legal, chosen, ref(state, target)) : chosen)!);
  };
  const food = Array(6).fill("food") as string[];
  const enemy = { B: { creatures: { T2: "soldier" } } };
  // Everything in the area, and a price that depends on the target.
  expect(confirms(position({ A: { resources: ["fire", "fire"], creatures: { M3: "flash-bomb" } }, ...enemy }), "M3", 1)).toBe(true);
  expect(confirms(position({ A: { resources: food, creatures: { M3: "blob" } }, ...enemy }), "M3", 1, "T2")).toBe(true);
  expect(confirms(position({ A: { resources: food, creatures: { M3: "blob" } }, ...enemy }), "M3", 0, "T2")).toBe(false);
  // A jump that has to be paid for.
  const jumper = position({ A: { resources: ["electric", "electric"], creatures: { B1: "twinkle" } }, B: { creatures: { T4: "soldier" } } });
  expect(confirms(jumper, "B1", 0, "T4")).toBe(true);
});

test("Shock is added before picking the target", () => {
  const state = position({ A: { resources: ["electric", "electric"], creatures: { M3: "spark" } }, B: { creatures: { T2: "soldier" } } });
  creatureAt(state, "M3").enchantments.push({ id: 9000, cardId: "shock", owner: "A" });
  const [view, legal] = seen(state);
  const chosen = chooseBonus(view, legal, chooseAbility(select({ kind: "creature", id: creatureAt(state, "M3").card.id }), 0), true);
  const action = actionFor(view, legal, aim(view, legal, chosen, ref(state, "T2")))!;
  expect(action).toMatchObject({ ability: { withBonus: true }, pay: untapped(state, "A", "electric", 2) });
  expect(needsConfirming(view, action)).toBe(false);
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
      if (action.ability) {
        const { index } = action.ability;
        expect(abilityOptions(view, legal, selection).find((option) => option.index === index)?.usable).toBe(true);
        selection = chooseAbility(selection, index);
        if (action.ability.withBonus) selection = chooseBonus(view, legal, selection, true);
      }
      if (action.moveTo) {
        expect(spacesFor(view, legal, selection).has(action.moveTo)).toBe(true);
        selection = chooseSpace(view, legal, selection, action.moveTo);
      }
      const target = action.ability?.target;
      if (!target) return selection;
      expect(targetsFor(view, legal, selection)).toContainEqual(target);
      return { ...aim(view, legal, selection, target), enchantment: action.ability!.enchantment };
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
