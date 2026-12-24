import { ability, attack, cost, healSelf } from "./build.ts";
import type { Ability, CreatureCard, Defence, HitsKing } from "./types.ts";

function creature(
  id: string,
  name: string,
  pips: string,
  hp: number,
  abilities: readonly Ability[],
  traits: CreatureCard["traits"] = {},
): CreatureCard {
  return { kind: "creature", id, name, cost: cost(pips), hp, abilities, traits };
}

const less = (type: Defence["type"], amount: number): Defence => ({ type, amount });
const anywhere = (king: HitsKing) => ({ target: { who: "enemy", range: "anywhere", king } }) as const;
const area = { target: { who: "area", range: 1, king: true } } as const;

const FIRE = [
  creature("fire-ball", "Fire Ball", "F", 5, [attack("Hit", "F", "2F"), attack("Bowl", "FF", "4F")], {
    defence: [less("water", 2)],
    haste: true,
  }),
  creature("candle", "Candle", "F", 5, [attack("Burn", "F", "2F"), attack("Flare", "FF", "4F")], {
    bonus: { against: "food", damage: { type: "fire", amount: 2 } },
    haste: true,
  }),
  creature("campfire", "Campfire", "F", 5, [attack("Toast", "F", "2F"), attack("Burn", "FF", "4F")], {
    defence: [less("food", 2)],
  }),
  creature("lava-lump", "Lava Lump", "FF", 7, [attack("Flow", "F", "2F"), attack("Blast", "FFF", "6F")], {
    defence: [less("water", 2)],
  }),
  creature("flash-bomb", "Flash Bomb", "FF*", 7, [attack("Flash", "F", "2F"), attack("Bomb", "FF", "4F", area)]),
  creature(
    "fire-worm",
    "Fire Worm",
    "FF*",
    9,
    [attack("Warm", "F", "2F"), attack("Crisp", "FF", "4F"), attack("Wrap", "FF*", "5F")],
    { bonus: { against: "food", damage: { type: "fire", amount: 2 } } },
  ),
  creature(
    "phoenix",
    "Phoenix",
    "FF**",
    10,
    [attack("Flare", "F", "2F"), attack("Blast", "F**", "4F"), attack("Bomb", "FF**", "6F")],
    { raise: { cost: cost("FF"), hp: 5 } },
  ),
];

const WATER = [
  creature("dace", "Dace", "W", 5, [attack("Nibble", "W", "2W"), attack("Bite", "W*", "3W")], {
    defence: [less("fire", 2)],
    haste: true,
  }),
  creature("trout", "Trout", "W", 5, [attack("Bite", "W*", "3W"), attack("Chomp", "WW*", "5W")], {
    defence: [less("fire", 2)],
    haste: true,
  }),
  creature("minnows", "Minnows", "W*", 5, [attack("Drip", "W", "2W"), attack("Leap", "W*", "3W")], {
    defence: [less("fire", 2)],
    bonus: { against: "food", damage: { type: "water", amount: 2 } },
  }),
  creature("mackerel", "Mackerel", "WW", 7, [attack("Bite", "W", "2W"), attack("Slap", "WW", "4W")], {
    defence: [less("fire", 2)],
  }),
  creature("the-spy", "The Spy", "WW", 7, [attack("Splash", "W", "2W"), attack("Slosh", "W*", "3W")], {
    sharesSpace: true,
    haste: true,
  }),
  creature("barracuda", "Barracuda", "WW*", 9, [attack("Snap", "W*", "3W"), attack("Splash", "WWW", "6W")]),
];

const FOOD = [
  creature("furry", "Furry", "G", 5, [attack("Bite", "G", "2G"), attack("Claws", "GG", "4G")], { haste: true }),
  creature("fox", "Fox", "G", 5, [attack("Nip", "G", "2G"), attack("Pounce", "G*", "4G")], {
    defence: [less("electric", 2)],
  }),
  creature("chompy", "Chompy", "G", 5, [attack("Nibble", "G", "2G"), attack("Bite", "GG*", "5G")], { moves: 2 }),
  creature("parasite", "Parasite", "G", 5, [
    attack("Infect", "GG", "4G", {
      effects: [{ op: "infect", damage: { type: "food", amount: 2 } }, { op: "killSelf" }],
    }),
    attack("Bleed", "G", "2G"),
  ]),
  creature("leech", "Leech", "GG", 7, [
    attack("Drain", "G*", "2G", { effects: [{ op: "healSelf", amount: 3 }] }),
    attack("Bite", "GG", "4G"),
  ]),
  creature(
    "spy-bush",
    "Spy Bush",
    "GG",
    7,
    [attack("Creep", "G", "2G"), attack("Poke", "**", "3G", { cost: cost("**", "mix") })],
    { rangedImmune: true, sharesSpace: true },
  ),
  creature(
    "princess",
    "Princess",
    "GG*",
    7,
    [attack("Slap", "G", "2G"), attack("Tear", "GG", "4G"), healSelf("Heal Self", "GG", 5)],
    { defence: [less("electric", 1), less("fire", 1)] },
  ),
  creature("blob", "Blob", "GG*", 9, [
    attack("Ooze", "G", "2G"),
    ability("Swallow", "G", {
      costPerTargetHp: 2,
      target: { who: "enemy", range: 1, king: false },
      effects: [{ op: "killTarget" }],
    }),
  ]),
  creature("tree", "Tree", "GG**", 9, [
    attack("Tangle", "G", "2G", { effects: [{ op: "tapTarget" }] }),
    attack("Crash", "GG*", "5G"),
  ]),
];

const ELECTRIC = [
  creature("spark", "Spark", "E", 5, [attack("Singe", "E", "2E"), attack("Burn", "E*", "3E")], {
    bonus: { against: "water", damage: { type: "electric", amount: 2 } },
    haste: true,
  }),
  creature("electric-eel", "Electric Eel", "E", 5, [attack("Zap", "E", "2E"), attack("Slap", "EE", "4E")], {
    haste: true,
  }),
  creature("twinkle", "Twinkle", "E", 5, [
    attack("Sparkle", "E", "2E"),
    ability("Jump", "E", { target: { who: "space" }, effects: [{ op: "teleport" }], asMove: true }),
    attack("Flash", "EE", "4E"),
  ]),
  creature("live-wire", "Live Wire", "EE", 7, [attack("Bzap", "E", "2E"), attack("Tangle", "EE*", "5E")], {
    defence: [less("food", 1)],
    bonus: { against: "water", damage: { type: "electric", amount: 1 } },
  }),
  creature("light-bulb", "Light Bulb", "EE*", 8, [
    attack("Blind", "E*", "2E", { effects: [{ op: "blind", missChance: 0.5 }] }),
    attack("Explode", "EE", "7E", { ...area, effects: [{ op: "killSelf" }] }),
  ]),
  creature("tentacular", "Tentacular", "EEE", 10, [
    attack("Spark", "E", "2E"),
    attack("Tentacle Zap", "EE", "6E", { effects: [{ op: "damageSelf", amount: 2 }] }),
  ]),
  creature("lightning", "Lightning", "EEE", 10, [
    attack("Zap", "E*", "3E", anywhere("adjacent")),
    ability("Ignite", "E*", {
      target: { who: "friend", range: "anywhere", self: false, type: "fire" },
      effects: [{ op: "heal", amount: 6 }],
    }),
  ]),
];

const TWO_TYPES = [
  creature("fire-flower", "Fire Flower", "GF*", 7, [
    attack("Smell", "G", "2G"),
    attack("Flame", "F", "2F"),
    attack("Floral Fire", "FG", "2F 2G"),
  ]),
  creature("burning-cheese", "Burning Cheese", "FFE", 9, [
    attack("Stink", "F", "2F"),
    attack("Reek", "FE*", "5E"),
    healSelf("Stick", "FE", 5),
  ]),
  creature("flare-squid", "Flare Squid", "WWE*", 10, [
    attack("Drip", "W", "2W"),
    attack("Wet Zap", "WE", "4W"),
    attack("Zooch", "WEE", "6E"),
  ]),
];

const NO_TYPE = [
  creature("grunt", "Grunt", "*", 5, [attack("Punch", "*", "2U"), attack("Kick", "**", "3U")], { haste: true }),
  creature("worker", "Worker", "**", 6, [
    attack("Smack", "*", "2U"),
    attack("Shovel Whack", "**", "4U"),
    ability("Help", "**", {
      target: { who: "friend", range: 1, self: false },
      effects: [{ op: "heal", amount: 4 }],
    }),
  ]),
  creature("soldier", "Soldier", "**", 7, [
    attack("Slash", "*", "2U"),
    attack("Pierce", "**", "4U"),
    attack("Berzerk", "***", "6U"),
  ]),
  creature("fencer", "Fencer", "**", 7, [
    attack("Stab", "*", "2U"),
    attack("Lunge", "**", "4U", { target: { who: "enemy", range: 2, king: true } }),
  ]),
  creature("wizard-thief", "Wizard Thief", "***", 7, [
    attack("Magic Missile", "*", "2U", anywhere(false)),
    ability("Steal Enchantment", "**", {
      target: { who: "enchanted", range: "anywhere" },
      effects: [{ op: "stealEnchantment" }],
    }),
    attack("Strike", "**", "4U"),
  ]),
  creature("catapult", "Catapult", "***", 7, [attack("Shoot", "**", "3U", anywhere(false))]),
];

export const CREATURES: readonly CreatureCard[] = [
  ...FIRE,
  ...WATER,
  ...FOOD,
  ...ELECTRIC,
  ...TWO_TYPES,
  ...NO_TYPE,
];
