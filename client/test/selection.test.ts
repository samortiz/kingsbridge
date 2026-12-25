import { expect, test } from "vitest";
import {
  applyAction, CARDS, createGame, legalActions, playerToAct, viewFor, type Action, type GameState, type PlayerView,
} from "@kingsbridge/shared";
import { nextRandom, seedRng } from "../../shared/src/engine/rng.ts";
import { creatureAt, handCard, position, ref, untapped } from "../../shared/test/engine/helpers.ts";
import { decksFor } from "../../shared/test/engine/random.ts";
import {
  abilityOptions, actionFor, aim, chooseAbility, chooseBonus, chooseSpace, chooseTarget, draftFor, isPaid, isPickable, isUsable,
  kingAmounts, kingTypes, needsConfirming, onlyAction, pickResource, select, selectKing, spacesFor, targetsFor, toggleKingResource, type Selection,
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
  const moving = chooseSpace(view, legal, start, "T1");
  const move = actionFor(view, legal, moving)!;
  expect(move).toMatchObject({ type: "useCreature", moveTo: "T1", pay: [] });
  expect(needsConfirming(view, legal, moving)).toBe(false);

  const attacking = chooseAbility(start, 1);
  expect(targetsFor(view, legal, attacking)).toHaveLength(2); // the soldier and the king
  // Only targets can be clicked now, unless the player asked to move first.
  expect(spacesFor(view, legal, attacking).size).toBe(0);
  expect([...spacesFor(view, legal, { ...attacking, moving: true }).keys()]).toEqual(["T1"]);
  expect(chooseTarget(view, legal, attacking, ref(state, "T2"))).toMatchObject({ space: "T1", asking: false });
  expect(draftFor(view, legal, attacking)).toMatchObject({ pay: untapped(state, "A", "fire", 2) });
  const aimed = aim(view, legal, attacking, ref(state, "T2"));
  const action = actionFor(view, legal, aimed)!;
  expect(action).toMatchObject({ moveTo: "T1", ability: { index: 1, target: ref(state, "T2") }, pay: untapped(state, "A", "fire", 2) });
  expect(needsConfirming(view, legal, aimed)).toBe(false);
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

test("only a real choice waits for another click", () => {
  const waits = (state: GameState, space: "M3" | "B1", ability: number, target?: "T2" | "T4") => {
    const [view, legal] = seen(state);
    const chosen = chooseAbility(select({ kind: "creature", id: creatureAt(state, space).card.id }), ability);
    const selection = target ? aim(view, legal, chosen, ref(state, target)) : chosen;
    expect(actionFor(view, legal, selection)).not.toBeNull();
    return needsConfirming(view, legal, selection);
  };
  const enemy = { B: { creatures: { T2: "soldier" } } };
  // Everything in the area, a price that depends on the target, and a jump that has to be paid for.
  expect(waits(position({ A: { resources: ["fire", "fire"], creatures: { M3: "flash-bomb" } }, ...enemy }), "M3", 1)).toBe(false);
  expect(waits(position({ A: { resources: Array(6).fill("food"), creatures: { M3: "blob" } }, ...enemy }), "M3", 1, "T2")).toBe(false);
  expect(waits(position({ A: { resources: ["electric", "electric"], creatures: { B1: "twinkle" } }, B: { creatures: { T4: "soldier" } } }), "B1", 0, "T4")).toBe(false);

  // Which of two enchantments to steal.
  const steal = position({ A: { resources: Array(6).fill("food"), creatures: { M3: "wizard-thief" } }, ...enemy });
  const { enchantments } = creatureAt(steal, "T2");
  const [thief] = abilityOptions(...seen(steal), select({ kind: "creature", id: creatureAt(steal, "M3").card.id })).filter(({ ability }) => ability.target.who === "enchanted");
  enchantments.push({ id: 9000, cardId: "dry", owner: "B" });
  expect(waits(steal, "M3", thief!.index, "T2")).toBe(false);
  enchantments.push({ id: 9001, cardId: "wet", owner: "B" });
  expect(waits(steal, "M3", thief!.index, "T2")).toBe(true);
});

test("a card with one possible use needs no choice, except for a space", () => {
  const only = (state: GameState, card: string) => onlyAction(legalActions(state, "A"), { kind: "hand", id: handCard(state, "A", card) });
  const state = position({ A: { hand: ["boost", "untap", "dry", "candle"], deck: ["grunt", "grunt"], resources: ["fire"], creatures: { B1: "grunt", B2: "grunt" } } });
  creatureAt(state, "B1").tapped = true;
  expect(only(state, "boost")).toMatchObject({ type: "playEffect", choose: [] });
  expect(only(state, "untap")).toMatchObject({ choose: [creatureAt(state, "B1").card.id] });
  expect(only(state, "dry")).toBeUndefined(); // on either Grunt
  expect(only(state, "candle")).toBeUndefined(); // on B3 or B4

  // One free space to enter on, and one to walk to.
  const full = position({
    A: { hand: ["candle"], resources: ["fire"], creatures: { B1: "grunt", B2: "grunt", B3: "grunt", M1: "grunt", M2: "grunt" } }, B: { creatures: { T1: "soldier" } },
  });
  const legal = legalActions(full, "A");
  expect(legal.filter((action) => action.type === "playCreature")).toHaveLength(1);
  expect(only(full, "candle")).toBeUndefined();
  const id = creatureAt(full, "B1").card.id;
  expect(onlyAction([{ type: "useCreature", creature: id, moveTo: "B4", pay: [] }], { kind: "creature", id })).toBeUndefined();
});

test("the target of an ability is always left to the player, even if there is only one", () => {
  const choose = (state: GameState, index: number) => {
    const [view, legal] = seen(state);
    const start = select({ kind: "creature", id: creatureAt(state, "B2").card.id });
    const next = chooseAbility(start, index);
    const { moveFirst } = abilityOptions(view, legal, start)[index]!;
    return { action: actionFor(view, legal, next), waits: needsConfirming(view, legal, next), moveFirst };
  };
  // Far from the enemy king, which would be another target.
  const one = position({ A: { resources: ["fire", "fire"], creatures: { B2: "campfire" } }, B: { creatures: { M3: "soldier" } } });
  expect(choose(one, 0)).toMatchObject({ action: null, moveFirst: true });
  // Not even if that attack is all the creature can do.
  const id = creatureAt(one, "B2").card.id;
  const attack = legalActions(one, "A").find((action) => action.type === "useCreature" && action.ability && !action.moveTo)!;
  expect(onlyAction([attack], { kind: "creature", id })).toBeUndefined();
  const two = position({ A: { resources: ["fire", "fire"], creatures: { B2: "campfire" } }, B: { creatures: { M3: "soldier", B1: "grunt" } } });
  expect(choose(two, 0)).toMatchObject({ action: null, moveFirst: true });
  const far = position({ A: { resources: ["fire", "fire"], creatures: { B2: "campfire" } }, B: { creatures: { M1: "soldier" } } });
  expect(choose(far, 0)).toMatchObject({ action: null, moveFirst: false });
  // An attack on everything around has no target, so it starts at once, unless Shock could be added.
  const bomb = position({ A: { resources: ["electric", "electric", "fire", "fire", "fire"], creatures: { B2: "flash-bomb" } }, B: { creatures: { M3: "soldier" } } });
  expect(choose(bomb, 1)).toMatchObject({ waits: false, moveFirst: true });
  creatureAt(bomb, "B2").enchantments.push({ id: 9000, cardId: "shock", owner: "A" });
  expect(choose(bomb, 1)).toMatchObject({ waits: true, moveFirst: true });
});

test("Shock is added before picking the target", () => {
  const state = position({ A: { resources: ["electric", "electric"], creatures: { M3: "spark" } }, B: { creatures: { T2: "soldier" } } });
  creatureAt(state, "M3").enchantments.push({ id: 9000, cardId: "shock", owner: "A" });
  const [view, legal] = seen(state);
  const chosen = chooseBonus(view, legal, chooseAbility(select({ kind: "creature", id: creatureAt(state, "M3").card.id }), 0), true);
  const aimed = aim(view, legal, chosen, ref(state, "T2"));
  const action = actionFor(view, legal, aimed)!;
  expect(action).toMatchObject({ ability: { withBonus: true }, pay: untapped(state, "A", "electric", 2) });
  expect(needsConfirming(view, legal, aimed)).toBe(false);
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

test("the king starts with all resources of its best type, and a click on a creature attacks", () => {
  const state = position({ A: { resources: ["water", "fire", "fire"], creatures: {} }, B: { creatures: { B1: "soldier" } } });
  const [view, legal] = seen(state);
  const target = ref(state, "B1");
  const attack = (selection: Selection) => {
    const action = actionFor(view, legal, { ...selection, target });
    return action && isPaid(view, action) ? action : null;
  };
  const start = selectKing(view, legal);
  const [first, second] = untapped(state, "A", "fire", 2) as [number, number];
  const water = view.me.resources.find(({ card }) => card.cardId === "water")!;
  const fire = view.me.resources.find(({ card }) => card.id === first)!;
  expect(targetsFor(view, legal, start)).toEqual([target]);
  // Nothing happens before the target is clicked, and then no more questions are asked.
  expect(actionFor(view, legal, start)).toBeNull();
  expect(needsConfirming(view, legal, { ...start, target })).toBe(false);
  expect(attack(start)).toMatchObject({ type: "kingAttack", damageType: "fire", pay: [first, second] });
  expect(kingTypes(legal, start).sort()).toEqual(["fire", "water"]);
  expect(kingAmounts(view, legal, start).map(({ amount }) => amount)).toEqual([1, 2]);

  // With fewer resources, with none, and with another type.
  const fewer = toggleKingResource(legal, start, fire);
  expect(attack(fewer)).toMatchObject({ damageType: "fire", pay: [second] });
  expect("error" in applyAction(state, "A", attack(fewer)!)).toBe(false);
  expect(attack({ ...start, pay: [] })).toBeNull();
  expect(attack(toggleKingResource(legal, start, water))).toMatchObject({ damageType: "water", pay: [water.card.id] });
  expect(attack(selectKing(view, legal, "water"))).toMatchObject({ damageType: "water", pay: [water.card.id] });
  // Even with one possible attack, a click on the king alone doesn't start it.
  expect(onlyAction([legal.find(({ type }) => type === "kingAttack")!], { kind: "king" })).toBeUndefined();
});

test("an effect card takes any of several identical resources", () => {
  const swap = effect("swapResource");
  const state = position({
    A: { hand: [swap], resources: ["fire", "fire", "food", "food", "food", "food"] }, B: { resources: ["water", "water"] },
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

/** An ability on everything around that needs a move: a click on one of its targets, and on a space if there are several. */
function areaChoice(view: PlayerView, legal: Action[], selection: Selection, action: Action & { type: "useCreature" }): Selection {
  for (const target of targetsFor(view, legal, selection)) {
    const picked = chooseTarget(view, legal, selection, target);
    if (picked.space === action.moveTo) return picked;
    if (picked.asking && spacesFor(view, legal, picked).has(action.moveTo!)) return chooseSpace(view, legal, picked, action.moveTo);
  }
  throw new Error(`No click leads to ${JSON.stringify(action)}`);
}

/** Makes the choices that should lead to this action, checking that the screen offers each one. */
function choicesFor(view: PlayerView, legal: Action[], action: Action): Selection {
  switch (action.type) {
    case "kingAttack": {
      const selection: Selection = { ...selectKing(view, legal, action.damageType), target: { kind: "creature", id: action.target } };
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
        // After choosing an ability: by "Move first", or because the target can be attacked from several spaces.
        const { ability } = action;
        if (ability) {
          const option = abilityOptions(view, legal, selection).find(({ index }) => index === ability.index)!;
          const asked = ability.target && chooseTarget(view, legal, selection, ability.target);
          if (asked?.space === action.moveTo) return { ...asked, enchantment: ability.enchantment };
          if (option.moveFirst) selection = { ...selection, moving: true };
          else if (asked) selection = asked;
          else return areaChoice(view, legal, selection, action);
        }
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
        if (["draw", "respond", "raise", "keep", "pass"].includes(action.type)) continue;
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
  expect([...checked].sort()).toEqual(["kingAttack", "playCreature", "playEffect", "playEnchantment", "useCreature"]);
}, 30_000);
