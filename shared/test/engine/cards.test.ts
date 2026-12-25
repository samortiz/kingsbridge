import { describe, expect, test } from "vitest";
import { getCard, legalActions, PACE, tappedUnits, type Action, type CreatureCard, type CreatureSpace, type EnchantmentCard, type GameState } from "../../src/index.ts";
import { seedRng } from "../../src/engine/rng.ts";
import { act, creatureAt, doLegal, enchant, handCard, play, position, ref, refusal, use } from "./helpers.ts";

const RICH = ["fire", "water", "food", "electric"].flatMap((type) => Array<string>(8).fill(type));

/** One creature of A in the middle with plenty of resources, and some of B's around it. */
function duel(mine: string, theirs = "tentacular", more: Parameters<typeof position>[0]["A"] = {}): GameState {
  return position({ A: { resources: RICH, creatures: { M3: mine }, ...more }, B: { creatures: { T3: theirs } } });
}
const hpAt = (state: GameState, space: Parameters<typeof creatureAt>[1]) => creatureAt(state, space)?.hp ?? "dead";
const nextRound = (state: GameState) => {
  while (state.round === 1 && !state.winner && !state.pending) state = act(state, state.active, { type: "draw" });
  return state;
};

// Typed from the paper cards, apart from the changes agreed for the digital game.
const DAMAGE: Record<string, Record<string, number>> = {
  "fire-ball": { Hit: 2, Bowl: 4 },
  "candle": { Burn: 2, Flare: 4 },
  "campfire": { Toast: 2, Burn: 4 },
  "lava-lump": { Flow: 2, Blast: 6 },
  "flash-bomb": { Flash: 2, Bomb: 4 },
  "fire-worm": { Warm: 2, Crisp: 4, Wrap: 5 },
  "phoenix": { Flare: 2, Blast: 4, Bomb: 6 },
  "dace": { Nibble: 2, Bite: 3 },
  "trout": { Bite: 3, Chomp: 5 },
  "minnows": { Drip: 2, Leap: 3 },
  "mackerel": { Bite: 2, Slap: 4 },
  "the-spy": { Splash: 2, Slosh: 3 },
  "barracuda": { Snap: 3, Splash: 6 },
  "furry": { Bite: 2, Claws: 4 },
  "fox": { Nip: 2, Pounce: 4 },
  "chompy": { Nibble: 2, Bite: 5 },
  "parasite": { Infect: 4, Bleed: 2 },
  "leech": { Drain: 2, Bite: 4 },
  "spy-bush": { Creep: 2, Poke: 3 },
  "princess": { Slap: 2, Tear: 4, "Heal Self": 0 },
  "blob": { Ooze: 2, Swallow: 10 },
  "tree": { Tangle: 2, Crash: 5 },
  "spark": { Singe: 2, Burn: 3 },
  "electric-eel": { Zap: 2, Slap: 4 },
  "twinkle": { Sparkle: 2, Flash: 4 },
  "live-wire": { Bzap: 2, Tangle: 5 },
  "light-bulb": { Blind: 2, Explode: 7 },
  "tentacular": { Spark: 2, "Tentacle Zap": 6 },
  "lightning": { Zap: 3 },
  "fire-flower": { Smell: 2, Flame: 2, "Floral Fire": 4 },
  "burning-cheese": { Stink: 2, Reek: 5 },
  "flare-squid": { Drip: 2, "Wet Zap": 4, Zooch: 6 },
  "grunt": { Punch: 2, Kick: 3 },
  "worker": { Smack: 2, "Shovel Whack": 4 },
  "soldier": { Slash: 2, Pierce: 4, Berzerk: 6 },
  "fencer": { Stab: 2, Lunge: 4 },
  "wizard-thief": { "Magic Missile": 2, Strike: 4 },
  "catapult": { Shoot: 3 },
  // Made for the digital game.
  "matchstick": { Strike: 2, "Burn Out": 5 },
  "ember-cat": { Scratch: 2, Leap: 4 },
  "smoke-imp": { Choke: 2, Scorch: 4 },
  "fire-ants": { Bite: 2, March: 4 },
  "salamander": { Lash: 2, "Fire Spit": 4 },
  "torch-bearer": { Swing: 2, Blaze: 4 },
  "magma-golem": { Stomp: 4, Eruption: 4 },
  "dragon": { Claw: 4, "Fire Breath": 6 },
  "shrimp": { Snip: 2 },
  "crab": { Pinch: 2, Clamp: 3 },
  "jellyfish": { Sting: 2, Wrap: 4 },
  "frog": { Lick: 2, Bounce: 4, "Lay Eggs": 0 },
  "seahorse": { Nudge: 2, Charge: 4, Soothe: 0 },
  "turtle": { Snap: 2, Bite: 5 },
  "shark": { Bite: 4, Frenzy: 7 },
  "octopus": { Squeeze: 3, "Eight Arms": 4 },
  "whale": { Slap: 4, "Tidal Wave": 4 },
  "mushroom": { Spore: 2, "Spore Cloud": 4 },
  "bee": { Buzz: 2, "Last Sting": 6 },
  "hedgehog": { Roll: 2, Dash: 4 },
  "rabbit": { Kick: 2, "Double Kick": 4, "Have Babies": 0 },
  "beehive": { Swarm: 2, "Angry Swarm": 4 },
  "bear": { Swipe: 4, Maul: 7 },
  "firefly": { Blink: 2, Flash: 3 },
  "battery": { Leak: 2, "Short Circuit": 4, "Charge Up": 0 },
  "magnet": { Clank: 2, Pulse: 4 },
  "robot": { Punch: 2, "Rocket Fist": 5 },
  "toaster": { Pop: 2, Toast: 4, "Spare Sparks": 0 },
  "generator": { Jolt: 2, Surge: 4 },
  "tesla-coil": { Arc: 3, "Chain Lightning": 5 },
  "thunderbird": { Peck: 4, Thunderstorm: 4 },
  "chili-pepper": { Bite: 2, "Too Hot": 3 },
  "plasma-ball": { Glow: 2, Crackle: 2, Overload: 7 },
  "tea-kettle": { Drip: 2, Steam: 4 },
  "steam-engine": { Puff: 2, Whistle: 2, "Full Steam": 6 },
  "water-lily": { Splash: 2, Slap: 4, Bloom: 0 },
  "swamp-monster": { Grab: 2, "Drag Under": 6 },
  "potato-battery": { Bonk: 2, Buzz: 4 },
  "storm-cloud": { Rain: 2, Thunder: 4, "Lightning Show": 0 },
  "robo-chicken": { Peck: 2, "Laser Eyes": 5, "Lay Egg": 0 },
  "rat": { Gnaw: 2 },
  "drummer": { Stick: 2, "Cymbal Crash": 3, "Drum Roll": 0 },
  "knight": { Slash: 2, Charge: 6 },
  "necromancer": { "Drain Life": 3, "Raise Skeletons": 0 },
};

describe("creature attacks", () => {
  test("every creature is in the table", () => {
    expect(Object.keys(DAMAGE)).toHaveLength(82);
  });
  test.each(Object.entries(DAMAGE))("%s", (id, abilities) => {
    for (const [name, amount] of Object.entries(abilities)) {
      if (amount === 0) continue;
      const area = (getCard(id) as CreatureCard).abilities.find((ability) => ability.name === name)!.target.who === "area";
      // Tentacular has 10 HP, no defence, and no type that anything here has a bonus against.
      const after = use(duel(id), "M3", name, area ? undefined : "T3");
      expect(hpAt(after, "T3"), name).toBe(amount === 10 ? "dead" : 10 - amount);
    }
  });

  test("against bonuses", () => {
    const hit = (id: string, name: string, target: string) => 9 - (hpAt(use(duel(id, target), "M3", name, "T3") as GameState, "T3") as number);
    expect(hit("candle", "Burn", "tree")).toBe(4);
    expect(hit("fire-worm", "Warm", "tree")).toBe(4);
    expect(hit("minnows", "Drip", "tree")).toBe(4);
    expect(hit("spark", "Singe", "barracuda")).toBe(4);
    expect(hit("live-wire", "Bzap", "barracuda")).toBe(3);
  });

  test("defences", () => {
    // [defender, attacker, 2-damage attack, damage that gets through]
    for (const [defender, attacker, name, left] of [
      ["fire-ball", "dace", "Nibble", 0], ["lava-lump", "dace", "Nibble", 0], ["campfire", "furry", "Bite", 0],
      ["dace", "campfire", "Toast", 0], ["trout", "campfire", "Toast", 0], ["minnows", "campfire", "Toast", 0],
      ["mackerel", "campfire", "Toast", 0], ["fox", "electric-eel", "Zap", 0], ["live-wire", "furry", "Bite", 1],
      ["princess", "electric-eel", "Zap", 1], ["princess", "campfire", "Toast", 1], ["princess", "dace", "Nibble", 2],
    ] as const) {
      const { hp } = getCard(defender) as CreatureCard;
      expect(hp - (hpAt(use(duel(attacker, defender), "M3", name, "T3"), "T3") as number), `${attacker} on ${defender}`).toBe(left);
    }
  });
});

describe("creature specials", () => {
  test("Flash Bomb and Light Bulb hit everyone nearby, friends and kings too", () => {
    const setup = (id: string) => position({
      A: { resources: RICH, creatures: { T3: id, T2: "soldier", B1: "soldier" } },
      B: { creatures: { M3: "soldier", T4: "soldier" } },
    });
    const bomb = use(setup("flash-bomb"), "T3", "Bomb");
    expect([hpAt(bomb, "T2"), hpAt(bomb, "M3"), hpAt(bomb, "T4"), hpAt(bomb, "B1"), hpAt(bomb, "T3")]).toEqual([3, 3, 3, 7, 7]);
    expect(bomb.players.B.kingHp).toBe(PACE.kingHp - 4);
    const explode = use(setup("light-bulb"), "T3", "Explode");
    expect(explode.creatures.map((c) => c.space)).toEqual(["B1"]);
    expect(explode.players.B.kingHp).toBe(PACE.kingHp - 7);
    const nearHome = position({ A: { resources: RICH, creatures: { B1: "flash-bomb" } } });
    expect(use(nearHome, "B1", "Bomb").players.A.kingHp).toBe(PACE.kingHp - 4);
  });

  test("Phoenix can be raised when killed, or left dead", () => {
    const state = position({
      A: { resources: RICH, creatures: { M3: "soldier" } },
      B: { resources: ["fire", "fire", "water"], creatures: { T3: "phoenix" } },
    });
    creatureAt(state, "T3").hp = 3;
    enchant(state, "T3", "sprint");
    const killed = use(state, "M3", "Pierce", "T3");
    expect(killed.pending).toMatchObject({ type: "raise", player: "B" });
    expect(refusal(killed, "A", { type: "draw" })).toMatch("Waiting");
    const raised = doLegal(killed, "B", (a) => a.type === "raise");
    expect(creatureAt(raised, "T3")).toMatchObject({ hp: 5, enchantments: [{ cardId: "sprint" }] });
    expect(tappedUnits(raised.players.B)).toBe(2);
    expect(raised).toMatchObject({ active: "B", pending: null });
    const dead = act(killed, "B", { type: "pass" });
    expect(dead.players.B.discardedThisRound.map((c) => c.cardId)).toEqual(["phoenix", "sprint"]);
    // Without the resources there is nothing to ask.
    state.players.B.resources = [];
    expect(use(state, "M3", "Pierce", "T3")).toMatchObject({ pending: null, active: "B" });
  });

  test("Phoenix can be raised from damage at the end of the round", () => {
    let state = position({ A: { creatures: { M3: "phoenix" }, resources: ["fire", "fire"] } });
    Object.assign(creatureAt(state, "M3"), { hp: 2, statuses: [{ type: "infect", damage: { type: "food", amount: 2 } }] });
    state = nextRound(state);
    expect(state).toMatchObject({ round: 1, pending: { type: "raise", player: "A" } });
    state = doLegal(state, "A", (a) => a.type === "raise");
    expect(state).toMatchObject({ round: 2, pending: null, active: "A" });
    expect(creatureAt(state, "M3")).toMatchObject({ hp: 5, statuses: [] });
  });

  test("Parasite infects until the target dies, and dies itself", () => {
    let state: GameState = use(duel("parasite"), "M3", "Infect", "T3");
    expect(hpAt(state, "M3")).toBe("dead");
    state = nextRound(state);
    expect(hpAt(state, "T3")).toBe(4); // 10 - 4 - 2
    state = act(state, state.active, { type: "draw" });
    state = act(state, state.active, { type: "draw" });
    expect(hpAt(state, "T3")).toBe(2);
    // Blocked completely: no infection.
    const blocked = duel("parasite");
    enchant(blocked, "T3", "fizz-blizz", "block", "dry");
    expect(creatureAt(use(blocked, "M3", "Infect", "T3"), "T3").statuses).toEqual([]);
  });

  test("Leech heals itself, up to its maximum", () => {
    const state = duel("leech");
    creatureAt(state, "M3").hp = 3;
    expect(hpAt(use(state, "M3", "Drain", "T3"), "M3")).toBe(6);
    creatureAt(state, "M3").hp = 5;
    expect(hpAt(use(state, "M3", "Drain", "T3"), "M3")).toBe(7);
  });

  test("Princess and Burning Cheese heal themselves", () => {
    for (const [id, name] of [["princess", "Heal Self"], ["burning-cheese", "Stick"]] as const) {
      const state = duel(id);
      expect(() => use(state, "M3", name)).toThrow("No such action"); // nothing to heal
      creatureAt(state, "M3").hp = 1;
      const after = use(state, "M3", name);
      expect(creatureAt(after, "M3")).toMatchObject({ hp: 6, tapped: true });
    }
  });

  test("Blob pays 1 food per 2 HP, rounded up, and ignores defences", () => {
    const state = duel("blob", "princess");
    state.players.B.hand = [{ id: 500, cardId: "shield", owner: "B" }];
    state.players.B.resources = [501, 502].map((id) => ({ card: { id, cardId: "fire", owner: "B" as const }, tapped: false }));
    const after = use(state, "M3", "Swallow", "T3");
    expect(after.pending).toBeNull(); // shields can't help
    expect(hpAt(after, "T3")).toBe("dead");
    expect(tappedUnits(after.players.A)).toBe(4); // 7 HP
    const nearKing = position({ A: { resources: RICH, creatures: { T3: "blob" } } });
    expect(() => use(nearKing, "T3", "Swallow", "KB")).toThrow("No such action");
  });

  test("Tree taps its target", () => {
    expect(creatureAt(use(duel("tree"), "M3", "Tangle", "T3"), "T3").tapped).toBe(true);
  });

  test("Twinkle jumps anywhere free, alone or with an attack", () => {
    const state = position({ A: { resources: RICH, creatures: { B1: "twinkle" } }, B: { creatures: { T4: "soldier" } } });
    const id = creatureAt(state, "B1").card.id;
    const grunt = duel("grunt");
    const jump = { type: "useCreature", creature: creatureAt(grunt, "M3").card.id, moveTo: "T1", jump: true, pay: [] } satisfies Action;
    expect(refusal(grunt, "A", jump)).toMatch("can't jump");
    const jumps = legalActions(state, "A").filter((a) => a.type === "useCreature" && a.jump && !a.ability);
    expect(jumps.map((a) => (a as { moveTo: string }).moveTo)).not.toContain("T4");
    expect(jumps).toHaveLength(8); // 12 other spaces, minus T4 and the 3 within walking distance
    const after = doLegal(state, "A", (a) =>
      a.type === "useCreature" && a.creature === id && a.moveTo === "T3" && a.ability?.index === 2 && a.ability.target?.kind === "king");
    expect(after.players.B.kingHp).toBe(PACE.kingHp - 4);
    expect(tappedUnits(after.players.A)).toBe(3); // 1 to jump, 2 for Flash
  });

  test("Light Bulb's Blind makes about half of the next attacks miss, once", () => {
    let missed = 0;
    for (let i = 1; i <= 200; i++) {
      let state = duel("light-bulb");
      state.rng = seedRng(`blind ${i}`);
      state.players.B.resources = [{ card: { id: 900, cardId: "electric", owner: "B" }, tapped: false }];
      state = use(state, "M3", "Blind", "T3");
      expect(creatureAt(state, "T3").missChance).toBe(0.5);
      state = use(state, "T3", "Spark", "M3");
      if (hpAt(state, "M3") === 8) missed++;
      expect(creatureAt(state, "T3").missChance).toBe(0);
      expect(tappedUnits(state.players.B)).toBe(1); // paid either way
    }
    expect(missed).toBeGreaterThan(70);
    expect(missed).toBeLessThan(130);
  });

  test("Tentacular's big attack costs it 2 HP, which can kill it", () => {
    const state = duel("tentacular", "tree");
    expect(hpAt(use(state, "M3", "Tentacle Zap", "T3"), "M3")).toBe(8);
    creatureAt(state, "M3").hp = 2;
    expect(hpAt(use(state, "M3", "Tentacle Zap", "T3"), "M3")).toBe("dead");
  });

  test("Lightning attacks anywhere but needs to stand by a king, and heals fire creatures", () => {
    const state = position({
      A: { resources: RICH, creatures: { B1: "lightning", B4: "fire-worm", B3: "grunt" } }, B: { creatures: { T4: "soldier" } },
    });
    expect(hpAt(use(state, "B1", "Zap", "T4"), "T4")).toBe(4);
    expect(() => use(state, "B1", "Zap", "KB")).toThrow("No such action");
    creatureAt(state, "B4").hp = creatureAt(state, "B3").hp = 1;
    expect(hpAt(use(state, "B1", "Ignite", "B4"), "B4")).toBe(7);
    expect(() => use(state, "B1", "Ignite", "B3")).toThrow("No such action");
    creatureAt(state, "B1").space = "T1";
    expect(use(state, "T1", "Zap", "KB").players.B.kingHp).toBe(PACE.kingHp - 3);
  });

  test("Worker helps another creature nearby", () => {
    const state = position({ A: { resources: RICH, creatures: { M3: "worker", B3: "soldier" } } });
    creatureAt(state, "M3").hp = creatureAt(state, "B3").hp = 1;
    expect(hpAt(use(state, "M3", "Help", "B3"), "B3")).toBe(5);
    expect(() => use(state, "M3", "Help", "M3")).toThrow("No such action");
  });

  test("Wizard Thief takes an enchantment, which returns to its owner's discards", () => {
    const state = duel("wizard-thief", "soldier");
    enchant(state, "T3", "rock-skin", "dry");
    creatureAt(state, "T3").hp = 9;
    const stolen = doLegal(state, "A", (a) => a.type === "useCreature" && !a.moveTo && a.ability?.enchantment === 1000);
    expect(creatureAt(stolen, "T3")).toMatchObject({ hp: 7, enchantments: [{ cardId: "dry" }] });
    let later = act(stolen, "B", { type: "draw" });
    later = play(later, "A", "rock-skin");
    expect(hpAt(later, "M3")).toBe(10);
    later.creatures.find((c) => c.space === "M3")!.hp = 0;
    later = act(later, "A", { type: "draw" });
    expect(later.players.B.discard.map((c) => c.cardId)).toEqual(["rock-skin"]);
  });

  test("Wizard Thief can take an enchantment from the other side of the board", () => {
    const state = position({ A: { resources: RICH, creatures: { B1: "wizard-thief" } }, B: { creatures: { T4: "soldier" } } });
    enchant(state, "T4", "dry");
    const stolen = doLegal(state, "A", (a) => a.type === "useCreature" && !a.moveTo && a.ability?.enchantment === 1000);
    expect(creatureAt(stolen, "T4")!.enchantments).toEqual([]);
    expect(stolen.players.A.hand.map(({ cardId }) => cardId)).toEqual(["dry"]);
  });

  test("Lunge reaches 2 spaces, but not through creatures", () => {
    // B2 to T2 only goes through M3; B2 to M2 through M3 or B1.
    const lunges = (blockers: Partial<Record<CreatureSpace, string>>, own: Partial<Record<CreatureSpace, string>> = {}) => {
      const state = position({ A: { resources: RICH, creatures: { B2: "fencer", ...own } }, B: { creatures: { T2: "soldier", M2: "soldier", ...blockers } } });
      const fencer = creatureAt(state, "B2").card.id;
      return legalActions(state, "A").flatMap((action) =>
        action.type === "useCreature" && action.creature === fencer && !action.moveTo && action.ability?.index === 1 && action.ability.target?.kind === "creature"
          ? [state.creatures.find(({ card }) => card.id === (action.ability!.target as { id: number }).id)!.space] : []).sort();
    };
    expect(lunges({})).toEqual(["M2", "T2"]);
    expect(lunges({ M3: "grunt" })).toEqual(["M2", "M3"]); // around it, through B1
    expect(lunges({}, { M3: "grunt" })).toEqual(["M2"]); // your own creatures block too
    expect(lunges({ M3: "grunt" }, { B1: "grunt" })).toEqual(["M3"]);

    const atKing = (blockers: Partial<Record<CreatureSpace, string>>) => {
      const state = position({ A: { resources: RICH, creatures: { M3: "fencer" } }, B: { creatures: blockers } });
      return legalActions(state, "A").some((action) => action.type === "useCreature" && !action.moveTo && action.ability?.target?.kind === "king");
    };
    expect(atKing({ T2: "grunt" })).toBe(true); // through T3
    expect(atKing({ T2: "grunt", T3: "grunt" })).toBe(false);

    // Walking away frees the space the Fencer stood on.
    const state = position({ A: { resources: RICH, creatures: { M3: "fencer" } }, B: { creatures: { T2: "soldier" } } });
    expect(hpAt(use(state, "M3", "Lunge", "T2"), "T2")).toBe(3);
    expect(legalActions(state, "A")).toContainEqual(expect.objectContaining({ moveTo: "B2", ability: { index: 1, target: ref(state, "T2") } }));
  });

  test("The Spy shares a space and is in range there", () => {
    const state = position({ A: { resources: RICH, creatures: { M3: "the-spy" } }, B: { creatures: { T3: "soldier" } } });
    const spy = creatureAt(state, "M3").card.id;
    const after = doLegal(state, "A", (a) => a.type === "useCreature" && a.moveTo === "T3" && a.ability?.target?.kind === "creature");
    expect(after.creatures.map((c) => c.space)).toEqual(["T3", "T3"]);
    expect(after.creatures.find((c) => c.card.id !== spy)!.hp).toBeLessThan(7);
  });
});

describe("instants", () => {
  /** A's soldier hits B's soldier for 4 while both hold instants. */
  const fight = (mine: string[], theirs: string[], attacker = "soldier") => position({
    A: { resources: RICH, creatures: { M3: attacker }, hand: mine },
    B: { resources: RICH, creatures: { T3: "tentacular" }, hand: theirs },
  });
  const respond = (state: GameState, player: "A" | "B", card: string) => play(state, player, card, (a) => a.type === "respond");

  test.each([["flaming-sword"], ["splash"], ["rot"], ["zap"]])("%s adds 3 damage", (card) => {
    const waiting = use(fight([card], []), "M3", "Pierce", "T3");
    expect(waiting.pending).toMatchObject({ type: "attack", player: "A" });
    const after = respond(waiting, "A", card);
    expect(hpAt(after, "T3")).toBe(3);
    expect(after.players.A.discardedThisRound.map((c) => c.cardId)).toEqual([card]);
    expect(after).toMatchObject({ pending: null, active: "B" });
  });

  test.each([
    ["shield", "soldier", "Pierce", 9], // 4 - 3
    ["fire-shield", "soldier", "Pierce", 8], // 4 - 2 any
    ["water-shield", "campfire", "Burn", 10], // 4 fire - 5
    ["fire-shield", "mackerel", "Slap", 10],
    ["leaf-shield", "electric-eel", "Slap", 10],
    ["energy-shield", "furry", "Claws", 10],
    ["leaf-shield", "furry", "Claws", 8],
  ] as const)("%s against %s's %s leaves %i HP", (card, attacker, name, hp) => {
    const waiting = use(fight([], [card], attacker), "M3", name, "T3");
    expect(waiting).toMatchObject({ active: "A", pending: { player: "B" } });
    expect(hpAt(respond(waiting, "B", card), "T3")).toBe(hp);
    expect(hpAt(act(waiting, "B", { type: "pass" }), "T3")).toBe(6);
  });

  test("players answer each other until both pass", () => {
    let state = use(fight(["splash"], ["water-shield", "shield"], "campfire"), "M3", "Burn", "T3");
    state = respond(state, "B", "water-shield"); // 4 fire: all blocked
    expect(state.pending?.player).toBe("A");
    expect(refusal(state, "B", { type: "pass" })).toMatch("Waiting");
    state = respond(state, "A", "splash"); // + 3 water. The shield: 7 - 2 = 5, or 0 + 3 = 3
    expect(state.pending?.player).toBe("B");
    expect(hpAt(act(state, "B", { type: "pass" }), "T3")).toBe(7);
    expect(hpAt(respond(state, "B", "shield"), "T3")).toBe(10);
  });

  test("no pause for a shield that can't be paid for or wouldn't help", () => {
    const state = fight([], ["shield"]);
    state.players.B.resources.splice(1);
    expect(use(state, "M3", "Pierce", "T3").pending).toBeNull();
    const defended = fight([], ["shield"], "campfire");
    enchant(defended, "T3", "wet");
    expect(use(defended, "M3", "Toast", "T3").pending).toBeNull(); // 2 fire is already blocked
  });

  test("shields work after drawing, for kings and against kings; boosts help kings", () => {
    const state = position({
      A: { resources: RICH, creatures: { T3: "soldier" }, hand: ["zap"] },
      B: { resources: RICH, hand: ["shield"], creatures: { B1: "soldier" } },
    });
    state.players.B.hasDrawn = true;
    const onKing = use(state, "T3", "Pierce", "KB");
    expect(act(play(onKing, "B", "shield"), "A", { type: "pass" }).players.B.kingHp).toBe(PACE.kingHp - 1);
    let byKing = doLegal(state, "A", (a) => a.type === "kingAttack" && a.damageType === "food" && a.pay.length === 2);
    byKing = act(byKing, "B", { type: "pass" });
    byKing = play(byKing, "A", "zap");
    expect(hpAt(act(byKing, "B", { type: "pass" }), "B1")).toBe(2); // 2 food + 3 electric
  });

  test("a shield covers one target of an area attack", () => {
    const state = position({
      A: { resources: RICH, creatures: { M3: "flash-bomb" } },
      B: { resources: RICH, creatures: { T3: "soldier", T2: "soldier" }, hand: ["shield"] },
    });
    const target = ref(state, "T2");
    const after = play(use(state, "M3", "Bomb"), "B", "shield", (a) => a.type === "respond" && JSON.stringify(a.protect) === JSON.stringify(target));
    expect([hpAt(after, "T3"), hpAt(after, "T2")]).toEqual([3, 6]);
  });

  test("can't be played outside an attack, by the wrong side, or on others", () => {
    const state = fight(["shield"], ["zap", "shield"]);
    const card = (player: "A" | "B", id: string) => handCard(state, player, id);
    expect(refusal(state, "A", { type: "respond", card: card("A", "shield"), pay: [] })).toMatch("when an attack");
    const waiting = use(state, "M3", "Pierce", "T3");
    const pay = waiting.players.B.resources.filter((r) => r.card.cardId === "electric").slice(0, 2).map((r) => r.card.id);
    expect(refusal(waiting, "B", { type: "respond", card: card("B", "zap"), pay })).toMatch("your own attack");
    expect(refusal(waiting, "B", { type: "respond", card: card("B", "shield"), pay })).toMatch("Choose a target");
    expect(refusal(waiting, "B", { type: "draw" })).toMatch("instant or pass");
  });
});

describe("enchantments", () => {
  const holding = (card: string, creature = "soldier") => duel(creature, "tentacular", { hand: [card], creatures: { M3: creature } });

  test.each([["dry", "dace", "Nibble"], ["wet", "campfire", "Toast"], ["fizz-blizz", "furry", "Bite"], ["block", "electric-eel", "Zap"]])(
    "%s blocks 2 of its type and 1 of anything",
    (card, attacker, name) => {
      const played = play(holding(card), "A", card);
      expect(creatureAt(played, "M3").enchantments).toMatchObject([{ cardId: card }]);
      const against = (id: string, ability: string) => {
        const state = duel(id, "soldier");
        enchant(state, "T3", card);
        return hpAt(use(state, "M3", ability, "T3"), "T3");
      };
      expect(against(attacker, name)).toBe(7);
      expect(against("soldier", "Pierce")).toBe(4);
    },
  );

  test("typed and black parts add up", () => {
    const state = duel("mackerel", "soldier");
    enchant(state, "T3", "dry");
    expect(hpAt(use(state, "M3", "Slap", "T3"), "T3")).toBe(6); // 4 - 2 - 1
  });

  test.each([["obsidian-skin"], ["liquid-skin"], ["bark-skin"], ["resistance-skin"], ["rock-skin"]])("%s gives 3 HP", (card) => {
    const state = holding(card);
    creatureAt(state, "M3").hp = 2;
    const after = play(state, "A", card);
    expect(hpAt(after, "M3")).toBe(5);
    expect(tappedUnits(after.players.A)).toBe((getCard(card) as EnchantmentCard).cost.pips.length);
  });

  test("Sprint moves 2, and doesn't add to Chompy's", () => {
    const spaces = (state: GameState) => legalActions(state, "A").filter((a) => a.type === "useCreature" && a.creature === creatureAt(state, "B1").card.id && !a.ability).length;
    const state = position({ A: { creatures: { B1: "soldier" } } });
    expect(spaces(state)).toBe(3);
    enchant(state, "B1", "sprint");
    const chompy = position({ A: { creatures: { B1: "chompy" } } });
    expect(spaces(state)).toBe(spaces(chompy));
    enchant(chompy, "B1", "sprint");
    expect(spaces(state)).toBe(spaces(chompy));
  });

  test("Drip, Heal and Napalm add abilities that can be used every round", () => {
    const drip = duel("soldier");
    enchant(drip, "M3", "drip");
    let state = nextRound(use(drip, "M3", "Drip", "T3"));
    state.active = "A";
    state = use(state, "M3", "Drip", "T3");
    expect(hpAt(state, "T3")).toBe(4);

    const heal = position({ A: { resources: RICH, creatures: { M3: "soldier", B3: "soldier", B1: "soldier" } } });
    enchant(heal, "M3", "heal");
    for (const creature of heal.creatures) creature.hp = 2;
    expect(hpAt(use(heal, "M3", "Heal", "M3"), "M3")).toBe(7);
    expect(hpAt(use(heal, "M3", "Heal", "B3"), "B3")).toBe(7);
    expect(() => use(heal, "M3", "Heal", "B1")).toThrow("No such action");
  });

  test("Napalm burns once more at the end of the round, kings included", () => {
    const state = duel("soldier");
    enchant(state, "M3", "napalm");
    let after: GameState = use(state, "M3", "Napalm", "T3");
    expect(hpAt(after, "T3")).toBe(8);
    after = nextRound(after);
    expect(creatureAt(after, "T3")).toMatchObject({ hp: 5, statuses: [] });

    const atKing = position({ A: { resources: RICH, creatures: { T3: "soldier" } }, B: { kingHp: 5 } });
    enchant(atKing, "T3", "napalm");
    const burning = use(atKing, "T3", "Napalm", "KB");
    expect(burning.players.B.kingHp).toBe(3);
    expect(nextRound(burning).winner).toBe("A");
  });

  test("Shock adds damage to an attack for 1 electric", () => {
    const state = duel("soldier");
    enchant(state, "M3", "shock");
    const after = use(state, "M3", "Slash", "T3", true);
    expect(hpAt(after, "T3")).toBe(6);
    expect(tappedUnits(after.players.A)).toBe(2);
  });

  test("go only on your own creatures, once each", () => {
    const state = holding("dry");
    const dry = handCard(state, "A", "dry");
    const on = (space: "M3" | "T3"): Action => ({ type: "playEnchantment", card: dry, creature: creatureAt(state, space).card.id, pay: [] });
    expect(refusal(state, "A", on("T3"))).toMatch("your own creatures");
    enchant(state, "M3", "dry");
    expect(refusal(state, "A", on("M3"))).toMatch("once each");
  });
});

describe("effects", () => {
  test("Untap readies one of your creatures", () => {
    const state = duel("soldier", "grunt", { hand: ["untap"], creatures: { M3: "soldier" } });
    expect(() => play(state, "A", "untap")).toThrow("No such action"); // nothing is tapped
    creatureAt(state, "M3").tapped = true;
    const after = play(state, "A", "untap");
    expect(creatureAt(after, "M3").tapped).toBe(false);
    expect(after.players.A.discardedThisRound.map((c) => c.cardId)).toEqual(["untap"]);
  });

  test("Restore untaps 2 resource cards", () => {
    const state = position({ A: { hand: ["restore"], tapped: ["fire-x2", "fire", "fire"] } });
    const choices = legalActions(state, "A").filter((a) => a.type === "playEffect");
    expect(choices).toHaveLength(2); // the double and a single, or two singles
    expect(act(state, "A", choices[0]!).players.A.resources.filter((r) => r.tapped)).toHaveLength(1);
    const [same] = state.players.A.resources.map((r) => r.card.id);
    expect(refusal(state, "A", { type: "playEffect", card: handCard(state, "A", "restore"), choose: [same!, same!], pay: [] })).toMatch("different");
  });

  test("Boost draws two cards without ending your turns", () => {
    const after = play(position({ A: { hand: ["boost"], deck: ["fire", "water", "food"] } }), "A", "boost");
    expect(after.players.A.hand.map((c) => c.cardId)).toEqual(["fire", "water"]);
    expect(after.players.A.hasDrawn).toBe(false);
  });

  test("Salvage shows 5 cards and keeps one", () => {
    const deck = ["fire", "water", "food", "electric", "grunt", "candle", "dace"];
    const state = position({ A: { hand: ["salvage"], deck, resources: ["fire", "water"] } });
    const looking = play(state, "A", "salvage");
    expect(looking.pending).toMatchObject({ type: "salvage", player: "A", cards: deck.slice(0, 5).map((cardId) => ({ cardId })) });
    const kept = doLegal(looking, "A", (a) => a.type === "keep" && a.card === (looking.pending as { cards: { id: number }[] }).cards[4]!.id);
    expect(kept.players.A.hand.map((c) => c.cardId)).toEqual(["grunt"]);
    expect(kept.players.A.deck).toHaveLength(6);
    expect(kept.active).toBe("B");
    expect(act(looking, "B", { type: "concede" }).players.A.deck).toHaveLength(7);
  });

  test("Swap trades resources in play, and both end up tapped", () => {
    const state = position({ A: { hand: ["swap"], resources: ["fire", "water", "food", "no-type"] }, B: { resources: ["water-x2"] } });
    const give = state.players.A.resources[3]!.card.id;
    const after = play(state, "A", "swap", (a) => a.type === "playEffect" && a.choose[0] === give);
    expect(after.players.A.resources[3]).toMatchObject({ card: { cardId: "water-x2", owner: "B" }, tapped: true });
    expect(after.players.B.resources).toMatchObject([{ card: { cardId: "no-type", owner: "A" }, tapped: true }]);
  });

  test("Fire Bomb destroys an opposing resource for good", () => {
    const state = position({ A: { hand: ["fire-bomb"], resources: ["fire-x2", "water"] }, B: { resources: ["water-x2", "food"] } });
    const target = state.players.B.resources[0]!.card.id;
    const after = play(state, "A", "fire-bomb", (a) => a.type === "playEffect" && a.choose[0] === target);
    expect(after.players.B.resources).toHaveLength(1);
    expect(after.players.B.destroyed.map((c) => c.cardId)).toEqual(["water-x2"]);
    expect(refusal(state, "A", {
      type: "playEffect", card: handCard(state, "A", "fire-bomb"), choose: [state.players.A.resources[0]!.card.id],
      pay: state.players.A.resources.map((r) => r.card.id),
    })).toMatch("isn't there");
  });
});
