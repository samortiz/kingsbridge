import { describe, expect, test } from "vitest";
import { createGame, damageAfter, getCard, legalActions, STARTER_DECKS, type Action } from "../../src/index.ts";
import { damage } from "../../src/cards/build.ts";
import { act, creatureAt, handCard, position, refusal, untapped } from "./helpers.ts";

const use = (creature: number, more: Partial<Action & { type: "useCreature" }>): Action => ({
  type: "useCreature", creature, pay: [], ...more,
});

describe("damage", () => {
  const dry = [{ type: "water", amount: 2 }, { type: "any", amount: 1 }] as const;
  test.each([
    ["4W", dry, 1],
    ["4F", dry, 3],
    ["2F 2G", [{ type: "any", amount: 3 }] as const, 1], // black applies once, not per type
    ["2F", [{ type: "fire", amount: 5 }] as const, 0],
    ["2F 2W", [{ type: "fire", amount: 5 }] as const, 2], // spare typed defence doesn't carry over
    ["3F 1F", [{ type: "fire", amount: 2 }] as const, 2], // same type counts together
    ["2U", dry, 1],
  ])("%s against %j leaves %i", (text, defences, left) => {
    expect(damageAfter(damage(text), defences)).toBe(left);
  });
});

describe("playing cards", () => {
  test("creatures enter next to the king, tapped unless they have haste", () => {
    const state = position({ A: { hand: ["campfire", "candle"], resources: ["fire", "fire"] } });
    const [first, second] = untapped(state, "A", "fire", 2);
    const play = (card: string, space: "B1" | "M1", pay: number[]): Action => ({
      type: "playCreature", card: handCard(state, "A", card), space, pay,
    });
    expect(creatureAt(act(state, "A", play("campfire", "B1", [first!])), "B1")).toMatchObject({ hp: 5, tapped: true });
    expect(creatureAt(act(state, "A", play("candle", "B1", [first!])), "B1").tapped).toBe(false);
    expect(refusal(state, "A", play("candle", "M1", [first!]))).toMatch("next to your king");
    expect(refusal(state, "A", play("candle", "B1", []))).toMatch("match the cost");
    expect(refusal(state, "A", play("candle", "B1", [first!, second!]))).toMatch("match the cost");
    expect(refusal(state, "A", play("candle", "B1", [first!, first!]))).toMatch("twice");
  });

  test("a full home row stops new creatures, except those that share", () => {
    const row = { B1: "grunt", B2: "grunt", B3: "grunt", B4: "grunt" };
    const state = position({ A: { hand: ["candle", "the-spy"], resources: ["fire", "water-x2"], creatures: row } });
    const played = legalActions(state, "A").filter((a) => a.type === "playCreature").map((a) => a.card);
    expect(new Set(played)).toEqual(new Set([handCard(state, "A", "the-spy")]));
    expect(played).toHaveLength(4);
  });
});

describe("creatures", () => {
  test("move, then attack, then are tapped", () => {
    const state = position({ A: { resources: ["fire"], creatures: { B1: "candle" } }, B: { creatures: { T1: "grunt" } } });
    const candle = creatureAt(state, "B1").card.id;
    const target = { kind: "creature", id: creatureAt(state, "T1").card.id } as const;
    const after = act(state, "A", use(candle, { moveTo: "M1", ability: { index: 0, target }, pay: untapped(state, "A", "fire") }));
    expect(creatureAt(after, "M1").tapped).toBe(true);
    expect(creatureAt(after, "T1").hp).toBe(3);
    expect(after.events.map((e) => e.type)).toEqual(["creatureMoved", "resourcesTapped", "attacked", "damaged"]);
    after.active = "A";
    expect(refusal(after, "A", use(candle, { moveTo: "B1" }))).toMatch("tapped");
  });

  test("move one space along lines, not through others", () => {
    const state = position({ A: { creatures: { B1: "chompy", B4: "grunt" } }, B: { creatures: { B2: "grunt" } } });
    const moves = (space: "B1" | "B4") =>
      legalActions(state, "A")
        .filter((a) => a.type === "useCreature" && a.creature === creatureAt(state, space).card.id && !a.ability)
        .map((a) => (a as { moveTo: string }).moveTo)
        .sort();
    expect(moves("B4")).toEqual(["B3", "M4", "M5"]);
    expect(moves("B1")).toEqual(["M1", "M2", "M3", "T1"]); // 2 spaces, but B2 blocks the way to B3
  });

  test("respect range, and Spy Bush can't be hit from afar", () => {
    const state = position({
      A: { resources: ["water", "water", "water"], creatures: { M3: "fencer", B1: "catapult" } },
      B: { creatures: { T3: "grunt", T4: "spy-bush", M1: "soldier" } },
    });
    const targets = (space: "M3" | "B1", ability: number) =>
      legalActions(state, "A").flatMap((a) =>
        a.type === "useCreature" && a.creature === creatureAt(state, space).card.id && !a.moveTo && a.ability?.index === ability
          ? [a.ability.target!.kind === "king" ? "king" : state.creatures.find((c) => c.card.id === (a.ability!.target as { id: number }).id)!.space]
          : []).sort();
    expect(targets("M3", 0)).toEqual(["T3"]); // Stab, range 1
    expect(targets("M3", 1)).toEqual(["T3", "king"]); // Lunge, range 2: M1 is too far, the bush immune
    expect(targets("B1", 0)).toEqual(["M1", "T3"]); // Shoot: anywhere but kings and the bush
  });

  test("bonuses and defences apply", () => {
    const state = position({
      A: { resources: ["fire"], creatures: { M3: "candle" } },
      B: { creatures: { T2: "fox", T3: "dace" } },
    });
    const candle = creatureAt(state, "M3").card.id;
    const burn = (space: "T2" | "T3") => {
      const target = { kind: "creature", id: creatureAt(state, space).card.id } as const;
      return creatureAt(act(state, "A", use(candle, { ability: { index: 0, target }, pay: untapped(state, "A", "fire") })), space).hp;
    };
    expect(burn("T2")).toBe(1); // 2 fire + 2 against food
    expect(burn("T3")).toBe(5); // 2 fire - 2
  });

  test("dead creatures leave the board and wait out the round", () => {
    const state = position({
      A: { resources: ["fire", "fire"], creatures: { M3: "candle" } },
      B: { creatures: { T2: "fox" } },
    });
    const target = { kind: "creature", id: creatureAt(state, "T2").card.id } as const;
    const flare = use(creatureAt(state, "M3").card.id, { ability: { index: 1, target }, pay: untapped(state, "A", "fire", 2) });
    const after = act(state, "A", flare);
    expect(after.creatures).toHaveLength(1);
    expect(after.players.B.discardedThisRound.map((c) => c.cardId)).toEqual(["fox"]);
    expect(after.players.B.discard).toEqual([]);
  });
});

describe("the king", () => {
  const state = position({
    A: { resources: ["fire-x2", "fire", "water", "electric-and-fire"], creatures: { B4: "grunt" } },
    B: { creatures: { B1: "soldier", M3: "soldier" } },
  });
  const [double, single, water, both] = state.players.A.resources.map((r) => r.card.id) as [number, number, number, number];
  const attack = (pay: number[], space: "B1" | "M3" | "B4" = "B1"): Action => ({
    type: "kingAttack", damageType: "fire", target: creatureAt(state, space).card.id, pay,
  });

  test("deals 1 damage per resource of one type", () => {
    expect(creatureAt(act(state, "A", attack([double, single])), "B1").hp).toBe(4);
    expect(creatureAt(act(state, "A", attack([both])), "B1").hp).toBe(6); // the electric half is wasted
    expect(refusal(state, "A", attack([single, water]))).toMatch("same type");
    expect(refusal(state, "A", attack([]))).toMatch("Choose resources");
  });

  test("only reaches enemies next to it", () => {
    expect(refusal(state, "A", attack([single], "M3"))).toMatch("next to it");
    expect(refusal(state, "A", attack([single], "B4"))).toMatch("next to it");
  });

  test("can attack again the same round", () => {
    const once = act(state, "A", attack([single]));
    const passed = act(once, "B", { type: "draw" });
    expect(creatureAt(act(passed, "A", attack([double])), "B1").hp).toBe(4);
  });
});

describe("drawing and rounds", () => {
  test("a match starts with resources in play and none in hand", () => {
    const { players } = createGame({ seed: "start", decks: { A: STARTER_DECKS.fire, B: STARTER_DECKS.water } });
    const isResource = ({ cardId }: { cardId: string }) => getCard(cardId).kind === "resource";
    for (const player of Object.values(players)) {
      expect(player).toMatchObject({ hand: { length: 5 }, deck: { length: 17 }, resources: [{ tapped: false }, { tapped: false }], resourceDeck: { length: 16 } });
      expect([...player.hand, ...player.deck].some(isResource)).toBe(false);
      expect(player.resourceDeck.every(isResource)).toBe(true);
    }
  });

  test("the draw grows with the rounds, whatever is tapped, and each round brings a resource", () => {
    let state = position({
      A: { deck: Array(20).fill("grunt"), resourceDeck: ["fire", "water"], tapped: ["fire-x2", "fire-x2", "fire-x2"] },
      B: { deck: Array(20).fill("grunt") },
    });
    const drawn: number[] = [];
    for (let round = 1; round <= 6; round++) {
      const before = state.players.A.hand.length;
      state = act(act(state, state.active, { type: "draw" }), state.active === "A" ? "B" : "A", { type: "draw" });
      drawn.push(state.players.A.hand.length - before);
    }
    expect(drawn).toEqual([1, 1, 2, 2, 3, 3]);
    // In order, and nothing happens once they run out.
    expect(state.players.A.resources.slice(3)).toMatchObject([{ card: { cardId: "fire" }, tapped: false }, { card: { cardId: "water" }, tapped: false }]);
    expect(state.players.A.resources).toHaveLength(5);
  });

  test("the other player keeps going, then a new round starts", () => {
    const deck = ["furry", "bee", "fox"];
    let state = position({ A: { deck, tapped: ["fire"], creatures: { B1: "grunt" } }, B: { deck, resources: ["water", "water"], hand: ["dace", "dace"] } });
    creatureAt(state, "B1").tapped = true;
    state = act(state, "A", { type: "draw" });
    expect(state.players.A.hand.map((c) => c.cardId)).toEqual(["furry"]);
    for (const space of ["T1", "T2"] as const) {
      expect(state.active).toBe("B");
      state = act(state, "B", { type: "playCreature", card: handCard(state, "B", "dace"), space, pay: untapped(state, "B", "water") });
    }
    expect(refusal(state, "A", { type: "draw" })).toMatch("your turn");
    state = act(state, "B", { type: "draw" });
    expect(state).toMatchObject({ round: 2, active: "A", firstToDraw: null });
    expect(state.players.A.resources[0]!.tapped).toBe(false);
    expect(creatureAt(state, "B1").tapped).toBe(false);
  });

  test("an empty deck takes the discards, but not this round's", () => {
    const state = position({ A: { deck: ["furry"] } });
    state.round = 5; // draws 3
    const card = (id: number, cardId: string) => ({ id, cardId, owner: "A" as const });
    state.players.A.discard = [card(90, "grunt")];
    state.players.A.discardedThisRound = [card(91, "candle")];
    const after = act(state, "A", { type: "draw" });
    expect(after.players.A.hand.map((c) => c.cardId)).toEqual(["furry", "grunt"]); // wanted 3, only 2 there
    expect(after.players.A.discardedThisRound).toHaveLength(1);
  });
});

describe("winning", () => {
  test("a king at 0 HP loses at once", () => {
    const state = position({ A: { resources: ["fire"], creatures: { T1: "candle" } }, B: { kingHp: 2 } });
    const strike = use(creatureAt(state, "T1").card.id, {
      ability: { index: 0, target: { kind: "king", player: "B" } }, pay: untapped(state, "A", "fire"),
    });
    const after = act(state, "A", strike);
    expect(after.winner).toBe("A");
    expect(after.events.at(-1)).toEqual({ type: "gameOver", winner: "A" });
    expect(legalActions(after, "B")).toEqual([]);
    expect(refusal(after, "B", { type: "draw" })).toMatch("over");
  });

  test("either player can concede at any time", () => {
    expect(act(position({}), "B", { type: "concede" }).winner).toBe("A");
  });
});
