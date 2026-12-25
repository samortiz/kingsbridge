import { ability, attack, blast, charge, cost, doing, drawCards, healAll, healSelf, strike, summon } from "./build.ts";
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
/** Every enemy near, but no friends. */
const sweep = { target: { who: "area", range: 1, king: true, enemies: true } } as const;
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
  creature("matchstick", "Matchstick", "F", 3, [attack("Strike", "F", "2F"), attack("Burn Out", "F", "5F", { effects: [{ op: "killSelf" }] })], {
    haste: true,
  }),
  creature("ember-cat", "Ember Cat", "F", 4, [attack("Scratch", "F", "2F"), attack("Leap", "FF", "4F")], { moves: 2, haste: true }),
  creature("smoke-imp", "Smoke Imp", "F*", 6, [
    attack("Choke", "F", "2F", { effects: [{ op: "blind", missChance: 0.5 }] }),
    attack("Scorch", "FF", "4F"),
  ]),
  creature("fire-ants", "Fire Ants", "FF", 6, [attack("Bite", "F", "2F"), attack("March", "FF", "4F")], { arrival: [summon("ember")] }),
  creature("salamander", "Salamander", "FF", 7, [
    attack("Lash", "F", "2F"),
    attack("Fire Spit", "FF", "4F", { target: { who: "enemy", range: 2, king: true } }),
  ], { regrow: 1 }),
  creature("torch-bearer", "Torch Bearer", "FF*", 7, [attack("Swing", "F", "2F"), attack("Blaze", "FF", "4F")], { aura: { damage: 1 } }),
  creature("magma-golem", "Magma Golem", "FFF", 9, [attack("Stomp", "FF", "4F"), attack("Eruption", "FFF*", "4F", sweep)], { thorns: 1 }),
  creature("dragon", "Dragon", "FFFF*", 12, [attack("Claw", "FF*", "4F"), attack("Fire Breath", "FFFF", "6F", sweep)], { moves: 2 }),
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
  creature("shrimp", "Shrimp", "W", 2, [attack("Snip", "W", "2W")], { haste: true, arrival: [drawCards(1)] }),
  creature("crab", "Crab", "W", 5, [attack("Pinch", "W", "2W"), attack("Clamp", "WW", "3W", { effects: [{ op: "tapTarget" }] })], {
    defence: [less("any", 1)],
  }),
  creature("jellyfish", "Jellyfish", "W*", 6, [attack("Sting", "W", "2W"), attack("Wrap", "WW", "4W")], { thorns: 2 }),
  creature("frog", "Frog", "W*", 6, [attack("Lick", "W", "2W"), attack("Bounce", "WW", "4W"), doing("Lay Eggs", "WW", summon("tadpole"))], { moves: 2 }),
  creature("seahorse", "Seahorse", "WW", 7, [attack("Nudge", "W", "2W"), attack("Charge", "WW", "4W"), doing("Soothe", "W*", healAll(2, 1))]),
  creature("turtle", "Turtle", "WW*", 10, [attack("Snap", "W", "2W"), attack("Bite", "WW*", "5W")], { aura: { defence: less("any", 1) } }),
  creature("shark", "Shark", "WWW", 10, [attack("Bite", "WW", "4W"), attack("Frenzy", "WWW", "7W")]),
  creature("octopus", "Octopus", "WW**", 10, [
    attack("Squeeze", "W*", "3W"),
    attack("Eight Arms", "WWW", "4W", { ...sweep, effects: [{ op: "tapTarget" }] }),
  ]),
  creature("whale", "Whale", "WWWW*", 13, [
    attack("Slap", "WW*", "4W"),
    attack("Tidal Wave", "WWWW", "4W", { target: { who: "area", range: 2, king: true, enemies: true } }),
  ]),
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
  creature("mushroom", "Mushroom", "G", 4, [attack("Spore", "G", "2G"), attack("Spore Cloud", "GG", "4G")], { lastWish: [summon("sprout")] }),
  creature("bee", "Bee", "G", 4, [attack("Buzz", "G", "2G"), attack("Last Sting", "GG", "6G", { effects: [{ op: "killSelf" }] })], {
    moves: 2, haste: true,
  }),
  creature("hedgehog", "Hedgehog", "GG", 8, [attack("Roll", "G", "2G"), attack("Dash", "GG", "4G")], { thorns: 2 }),
  creature("rabbit", "Rabbit", "G*", 7, [attack("Kick", "G", "2G"), attack("Double Kick", "GG", "4G"), doing("Have Babies", "G*", summon("bunny"))]),
  creature("beehive", "Beehive", "GG*", 8, [attack("Swarm", "G", "2G"), attack("Angry Swarm", "GG", "4G")], { everyRound: [summon("little-bee")] }),
  creature("bear", "Bear", "GGG*", 12, [attack("Swipe", "GG", "4G"), attack("Maul", "GGG", "7G")], { regrow: 1 }),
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
  creature("firefly", "Firefly", "E", 4, [
    attack("Blink", "E", "2E"),
    attack("Flash", "EE", "3E", { effects: [{ op: "blind", missChance: 0.5 }] }),
  ], { moves: 2, haste: true }),
  creature("battery", "Battery", "E", 5, [attack("Leak", "E", "2E"), attack("Short Circuit", "EE", "4E"), doing("Charge Up", "E*", charge(2, 1))]),
  creature("magnet", "Magnet", "E*", 6, [
    attack("Clank", "E", "2E"),
    attack("Pulse", "EE", "4E", { target: { who: "enemy", range: 2, king: true } }),
  ]),
  creature("robot", "Robot", "EE", 7, [attack("Punch", "E", "2E"), attack("Rocket Fist", "EE*", "5E")], { lastWish: [blast("3E", 1)] }),
  creature("toaster", "Toaster", "EE", 7, [attack("Pop", "E", "2E"), attack("Toast", "EE", "4E"), doing("Spare Sparks", "E*", summon("sparkling"))]),
  creature("generator", "Generator", "EE*", 8, [attack("Jolt", "E", "2E"), attack("Surge", "EE", "4E")], { everyRound: [charge(1, 1)] }),
  creature("tesla-coil", "Tesla Coil", "EEE", 10, [
    attack("Arc", "E*", "3E"),
    attack("Chain Lightning", "EEE", "5E", { effects: [{ op: "chain", damage: { type: "electric", amount: 3 } }] }),
  ]),
  creature("thunderbird", "Thunderbird", "EEE**", 13, [
    attack("Peck", "EE", "4E"),
    attack("Thunderstorm", "EEEE", "4E", { target: { who: "area", range: "anywhere", king: false, enemies: true } }),
  ], { moves: 2 }),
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
  creature("chili-pepper", "Chili Pepper", "FG", 7, [
    attack("Bite", "G", "2G"),
    attack("Too Hot", "FG", "3F", { effects: [{ op: "burn", damage: { type: "fire", amount: 2 } }] }),
  ]),
  creature("plasma-ball", "Plasma Ball", "FE*", 9, [
    attack("Glow", "F", "2F"),
    attack("Crackle", "E", "2E"),
    attack("Overload", "FE*", "3F 4E", { effects: [{ op: "damageSelf", amount: 2 }] }),
  ]),
  creature("tea-kettle", "Tea Kettle", "FW", 6, [attack("Drip", "W", "2W"), attack("Steam", "FW", "4W", { effects: [{ op: "blind", missChance: 0.5 }] })]),
  creature("steam-engine", "Steam Engine", "FW*", 8, [attack("Puff", "F", "2F"), attack("Whistle", "W", "2W"), attack("Full Steam", "FW*", "3F 3W")], {
    moves: 2,
  }),
  creature("water-lily", "Water Lily", "WG", 7, [attack("Splash", "W", "2W"), attack("Slap", "WG", "4G"), doing("Bloom", "WG", healAll(3, 1), { op: "healKing", amount: 1 })]),
  creature("swamp-monster", "Swamp Monster", "WWG*", 10, [
    attack("Grab", "G", "2G", { effects: [{ op: "tapTarget" }] }),
    attack("Drag Under", "WG*", "6W"),
  ], { lastWish: [summon("tadpole", 2)] }),
  creature("potato-battery", "Potato Battery", "GE", 7, [attack("Bonk", "G", "2G"), attack("Buzz", "GE", "4E")], { arrival: [drawCards(1)] }),
  creature("storm-cloud", "Storm Cloud", "WE*", 8, [
    attack("Rain", "W", "2W"),
    attack("Thunder", "WE", "4E"),
    doing("Lightning Show", "WE*", strike("3E", 2)),
  ]),
  creature("robo-chicken", "Robo Chicken", "GE*", 9, [
    attack("Peck", "G", "2G"),
    attack("Laser Eyes", "GE", "5E", { target: { who: "enemy", range: 2, king: true } }),
    doing("Lay Egg", "GE", summon("chick")),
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
  creature("rat", "Rat", "*", 4, [attack("Gnaw", "*", "2U")], { moves: 2, haste: true }),
  creature("drummer", "Drummer", "**", 6, [attack("Stick", "*", "2U"), attack("Cymbal Crash", "**", "3U"), doing("Drum Roll", "**", charge(2, 1))]),
  creature("knight", "Knight", "***", 8, [attack("Slash", "*", "2U"), attack("Charge", "***", "6U")], { defence: [less("any", 1)] }),
  creature("necromancer", "Necromancer", "***", 9, [
    attack("Drain Life", "**", "3U", { effects: [{ op: "healSelf", amount: 2 }] }),
    doing("Raise Skeletons", "***", summon("skeleton", 2)),
  ]),
];

export const CREATURES: readonly CreatureCard[] = [
  ...FIRE,
  ...WATER,
  ...FOOD,
  ...ELECTRIC,
  ...TWO_TYPES,
  ...NO_TYPE,
];
