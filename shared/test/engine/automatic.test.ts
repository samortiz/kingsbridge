import { describe, expect, test } from "vitest";
import { getCard, isToken, legalActions, PACE, viewFor, type CreatureSpace, type GameState } from "../../src/index.ts";
import { act, creatureAt, enchant, handCard, play, position, use } from "./helpers.ts";

// Effects that happen by themselves: summoning, groups, luck, thorns, auras, arrivals, last wishes and rounds.

const RICH = ["fire", "water", "food", "electric"].flatMap((type) => Array<string>(8).fill(type));
const names = (state: GameState, owner: "A" | "B") =>
  state.creatures.filter(({ card }) => card.owner === owner).map(({ card, space }) => `${card.cardId} ${space}`).toSorted();
const hp = (state: GameState, space: CreatureSpace) => creatureAt(state, space)?.hp ?? "dead";
/** Passes on every question, and draws until the next round. */
const endRound = (state: GameState) => {
  const { round } = state;
  while (state.round === round && !state.winner) {
    const player = state.pending?.player ?? state.active;
    state = act(state, player, state.pending ? { type: "pass" } : { type: "draw" });
  }
  return state;
};

describe("summoning", () => {
  test("goes to free spaces near the creature, nearest to the enemy king first", () => {
    const state = position({ A: { resources: RICH, creatures: { M3: "rabbit", T2: "grunt" } }, B: {} });
    const after = use(state, "M3", "Have Babies");
    expect(names(after, "A")).toEqual(["bunny T3", "grunt T2", "rabbit M3"]);
    expect(creatureAt(after, "T3")).toMatchObject({ hp: 3, tapped: true });
  });

  test("isn't offered without room, and an effect card fills only what is free", () => {
    const crowded = position({
      A: { resources: RICH, hand: ["garden"], creatures: { M1: "rabbit", T1: "grunt", B1: "grunt", B2: "grunt", B3: "grunt" } },
    });
    const rabbit = creatureAt(crowded, "M1").card.id;
    expect(legalActions(crowded, "A").some((a) => a.type === "useCreature" && a.creature === rabbit && !a.moveTo && a.ability?.index === 2)).toBe(false);
    const after = play(crowded, "A", "garden");
    expect(names(after, "A").filter((name) => name.startsWith("sprout"))).toEqual(["sprout B4"]);
  });

  test("summoned creatures fight like others, but don't become cards", () => {
    let state = position({ A: { hand: ["fire-ants"], resources: RICH }, B: { resources: RICH, creatures: { M1: "soldier" } } });
    state = play(state, "A", "fire-ants", (a) => a.type === "playCreature" && a.space === "B2");
    const ember = state.creatures.find(({ card }) => card.cardId === "ember")!;
    expect(isToken(ember.card.cardId)).toBe(true);
    expect(ember.space).toBe("M3");
    state = position({ A: { resources: RICH, creatures: { M3: "soldier" } }, B: { creatures: { T3: "ember" } } });
    const dead = use(state, "M3", "Slash", "T3");
    expect(names(dead, "B")).toEqual([]);
    expect(dead.players.B.discardedThisRound).toEqual([]);
  });
});

describe("groups", () => {
  test("a volcano hits every enemy creature, less their defences, and no king", () => {
    const state = position({
      A: { hand: ["volcano"], resources: RICH, creatures: { B1: "grunt" } }, B: { creatures: { T1: "soldier", M4: "dace" } },
    });
    const after = play(state, "A", "volcano");
    expect([hp(after, "T1"), hp(after, "M4"), hp(after, "B1"), after.players.B.kingHp]).toEqual([4, 4, 5, PACE.kingHp]);
  });

  test("a sweeping attack spares friends", () => {
    const state = position({ A: { resources: RICH, creatures: { T3: "dragon", T2: "soldier" } }, B: { creatures: { M3: "soldier", T4: "tentacular" } } });
    const after = use(state, "T3", "Fire Breath");
    expect([hp(after, "T2"), hp(after, "M3"), hp(after, "T4"), after.players.B.kingHp]).toEqual([7, 1, 4, PACE.kingHp - 6]);
  });

  test("a storm reaches everyone, but no king", () => {
    const state = position({ A: { resources: RICH, creatures: { B1: "thunderbird" } }, B: { creatures: { T4: "soldier", M2: "soldier" } } });
    const after = use(state, "B1", "Thunderstorm");
    expect([hp(after, "T4"), hp(after, "M2"), after.players.B.kingHp]).toEqual([3, 3, PACE.kingHp]);
  });

  test("Flood taps and hurts, Rain heals, and Power Surge untaps", () => {
    const state = position({
      A: { hand: ["flood", "rain", "power-surge"], resources: RICH, creatures: { B1: "soldier", B2: "soldier" } }, B: { creatures: { T1: "soldier" } },
    });
    for (const space of ["B1", "B2"] as const) Object.assign(creatureAt(state, space), { hp: 3, tapped: true });
    const flood = play(state, "A", "flood");
    expect(creatureAt(flood, "T1")).toMatchObject({ hp: 6, tapped: true });
    const rain = play(state, "A", "rain");
    expect([hp(rain, "B1"), hp(rain, "B2"), hp(rain, "T1")]).toEqual([5, 5, 7]);
    expect(play(state, "A", "power-surge").creatures.every(({ tapped }) => !tapped)).toBe(true);
  });

  test("a chain jumps to enemies next to the target, once each", () => {
    const state = position({
      A: { resources: RICH, creatures: { M3: "tesla-coil", B2: "grunt" } }, B: { creatures: { T3: "tentacular", T2: "tentacular", T4: "tentacular", M5: "tentacular" } },
    });
    const after = use(state, "M3", "Chain Lightning", "T3");
    expect([hp(after, "T3"), hp(after, "T2"), hp(after, "T4"), hp(after, "M5"), hp(after, "B2")]).toEqual([5, 7, 7, 10, 5]);
  });
});

describe("luck", () => {
  test("Fireworks strikes three times, at random", () => {
    const state = position({ A: { hand: ["fireworks"], resources: RICH }, B: { creatures: { T1: "tentacular", T4: "tentacular" } } });
    const after = play(state, "A", "fireworks");
    expect((hp(after, "T1") as number) + (hp(after, "T4") as number)).toBe(14);
    expect(after.events.filter(({ type }) => type === "damaged")).toHaveLength(3);
  });

  test("a pickpocket takes a random card, and both see which", () => {
    const state = position({ A: { hand: ["pickpocket"], deck: ["fire"], resources: RICH }, B: { hand: ["grunt", "soldier"] } });
    const after = play(state, "A", "pickpocket");
    expect(after.players.B.hand).toHaveLength(1);
    expect(after.players.B.discardedThisRound).toHaveLength(1);
    expect(viewFor(after, "A").opponent.discard).toHaveLength(1);
    expect(after.players.A.hand.map(({ cardId }) => cardId)).toEqual(["fire"]);
  });
});

describe("thorns, auras and charges", () => {
  test("thorns hurt an attacker nearby, but not one from afar or a king", () => {
    const near = position({ A: { resources: RICH, creatures: { M3: "soldier" } }, B: { creatures: { T3: "hedgehog" } } });
    expect(hp(use(near, "M3", "Pierce", "T3"), "M3")).toBe(5);
    const far = position({ A: { resources: RICH, creatures: { M3: "catapult" } }, B: { creatures: { T4: "hedgehog" } } });
    expect(hp(use(far, "M3", "Shoot", "T4"), "M3")).toBe(7);
  });

  test("thorns add up, and can kill", () => {
    const state = position({ A: { resources: RICH, creatures: { M3: "rat" } }, B: { creatures: { T3: "jellyfish" } } });
    enchant(state, "T3", "fire-cloak");
    expect(hp(use(state, "M3", "Gnaw", "T3"), "M3")).toBe("dead");
  });

  test("an aura helps the others next to it, not itself", () => {
    const state = position({ A: { resources: RICH, creatures: { M3: "soldier", B2: "torch-bearer", B4: "soldier" } }, B: { creatures: { T3: "tentacular", M4: "tentacular" } } });
    expect(hp(use(state, "M3", "Slash", "T3"), "T3")).toBe(7);
    expect(hp(use(state, "B4", "Slash", "M4"), "M4")).toBe(8);
    const guarded = position({ A: { resources: RICH, creatures: { M3: "soldier" } }, B: { creatures: { T3: "soldier", T2: "turtle" } } });
    expect(hp(use(guarded, "M3", "Pierce", "T3"), "T3")).toBe(4);
    expect(hp(use(guarded, "M3", "Pierce", "T2"), "T2")).toBe(6);
  });

  test("a charge strengthens one attack", () => {
    let state = position({ A: { resources: RICH, creatures: { B2: "battery", M3: "soldier" } }, B: { creatures: { T3: "tentacular" } } });
    state = use(state, "B2", "Charge Up");
    expect(state.creatures.map(({ charge }) => charge ?? 0).toSorted()).toEqual([0, 2, 2]);
    state = act(state, "B", { type: "draw" });
    state = use(state, "M3", "Slash", "T3");
    expect(hp(state, "T3")).toBe(6);
    expect(creatureAt(state, "M3").charge).toBe(0);
  });
});

describe("arriving, dying and every round", () => {
  test("Shrimp and Potato Battery draw a card when they enter", () => {
    const state = position({ A: { hand: ["shrimp"], deck: ["water", "fire"], resources: RICH } });
    expect(play(state, "A", "shrimp").players.A.hand.map(({ cardId }) => cardId)).toEqual(["water"]);
  });

  test("a mushroom leaves a sprout for its owner, where it stood", () => {
    const state = position({ A: { resources: RICH, creatures: { M3: "soldier" } }, B: { creatures: { T3: "mushroom" } } });
    creatureAt(state, "T3").hp = 1;
    const after = use(state, "M3", "Slash", "T3");
    expect(after.creatures.find(({ card }) => card.cardId === "sprout")!.card.owner).toBe("B");
    expect(after.players.B.discardedThisRound.map(({ cardId }) => cardId)).toEqual(["mushroom"]);
  });

  test("one last wish can set off another", () => {
    const state = position({ A: { resources: RICH, creatures: { M3: "robot", M2: "robot" } }, B: { resources: RICH, creatures: { T3: "robot", T2: "grunt" } } });
    for (const space of ["T3", "M3", "M2"] as const) creatureAt(state, space).hp = 2;
    const after = use(state, "M3", "Punch", "T3");
    // B's robot blows up A's one next to it, which then takes B's grunt along; the other robot is too far away.
    expect(names(after, "A")).toEqual(["robot M2"]);
    expect(hp(after, "T2")).toBe(2);
  });

  test("a booby trap goes off with the creature that carries it", () => {
    const state = position({ A: { resources: RICH, creatures: { M3: "soldier" } }, B: { creatures: { T3: "grunt" } } });
    enchant(state, "T3", "booby-trap");
    creatureAt(state, "T3").hp = 1;
    expect(hp(use(state, "M3", "Slash", "T3"), "M3")).toBe(5);
  });

  test("a beehive makes a bee every round, and a bear heals", () => {
    const state = position({ A: { creatures: { B1: "beehive", B4: "bear" } } });
    creatureAt(state, "B4").hp = 5;
    const second = endRound(state);
    expect(names(second, "A").filter((name) => name.startsWith("little-bee"))).toHaveLength(1);
    expect(hp(second, "B4")).toBe(6);
    expect(names(endRound(second), "A").filter((name) => name.startsWith("little-bee"))).toHaveLength(2);
  });
});

test("Picnic heals creatures but never a king, and resources can be made", () => {
  const state = position({ A: { hand: ["picnic", "harvest"], kingHp: PACE.kingHp - 5, resources: RICH, creatures: { M3: "soldier" } } });
  const picnic = handCard(state, "A", "picnic");
  // A hurt king alone is no reason to play it.
  expect(legalActions(state, "A").some((a) => "card" in a && a.card === picnic)).toBe(false);
  creatureAt(state, "M3").hp = 1;
  const after = play(state, "A", "picnic");
  expect(hp(after, "M3")).toBe(5);
  expect(after.players.A.kingHp).toBe(PACE.kingHp - 5);
  const made = play(state, "A", "harvest").players.A.resources.at(-1)!;
  expect([made.card.cardId, made.tapped]).toEqual(["food-x2", true]);
});

test("an instant can do more than protect", () => {
  let state = position({
    A: { resources: RICH, creatures: { T3: "soldier" } },
    B: { hand: ["overgrowth"], kingHp: 10, resources: RICH, creatures: { T1: "soldier" } },
  });
  creatureAt(state, "T1").hp = 1;
  state = use(state, "T3", "Berzerk", "KB");
  const overgrowth = handCard(state, "B", "overgrowth");
  const action = legalActions(state, "B").find((a) => a.type === "respond" && a.card === overgrowth)!;
  const after = act(state, "B", action);
  // Hit for 6 - 4, and not healed.
  expect(after.players.B.kingHp).toBe(8);
  expect(hp(after, "T1")).toBe(3);
  expect(getCard("overgrowth").kind).toBe("instant");
});
