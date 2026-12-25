# Cards

There are 159 different cards: 20 resources, 81 creatures, 19 instants, 21 enchantments and 18 effects. 78 come from the paper cards in `assets/source_photos/`; Electric x2 and 80 others were made for the digital game. In each table the paper cards come first. The game shows all of them at `/cards`.

Fire, water, food and electric have as many resources, creatures and instants each, from 1 to 4 or more symbols. The new cards fill the gaps between the paper ones: cheap and expensive creatures, every pair of types, and things that would be a lot of work with paper: see [abilities that happen by themselves](rules.md#effects-that-happen-by-themselves).

The data is in `shared/src/cards/`, one file per kind. When a card changes, change this list too, and the damage table in `shared/test/engine/cards.test.ts`.

Notation: `F` fire, `E` electric, `G` food (green), `W` water, `*` any (black). `2F` in an ability is 2 fire damage, and a plain number is untyped damage. `WW*` costs two water and one any. "Def -2W" lowers water damage by 2. Attacks reach distance 1 unless they say otherwise. [rules.md](rules.md) explains costs, attacks and special cases.

## Resources (20)

| Basic (unlimited in decks) | Special (max 3 each) |
|---|---|
| Fire, Water, Food, Electric | Fire x2, Water x2, Food x2, Electric x2, and each pair of types both as "+" (gives both) and as "OR" (gives one) |

## Creatures (81)

**Fire**

| Card | Cost | HP | Abilities (cost: effect) | Traits |
|---|---|---|---|---|
| Fire Ball | F | 5 | Hit F: 2F. Bowl FF: 4F | Def -2W. Haste |
| Candle | F | 5 | Burn F: 2F. Flare FF: 4F | +2F against food. Haste |
| Campfire | F | 5 | Toast F: 2F. Burn FF: 4F | Def -2G |
| Lava Lump | FF | 7 | Flow F: 2F. Blast FFF: 6F | Def -2W |
| Flash Bomb | FF* | 7 | Flash F: 2F. Bomb FF: 4F to all creatures within 1, including king | |
| Fire Worm | FF* | 9 | Warm F: 2F. Crisp FF: 4F. Wrap FF*: 5F | +2F against food |
| Phoenix | FF** | 10 | Flare F: 2F. Blast F**: 4F. Bomb FF**: 6F | Raise FF: when killed, return with 5 HP (out of turn) |
| Matchstick | F | 3 | Strike F: 2F. Burn Out F: 5F (dies after use) | Haste: enters untapped |
| Ember Cat | F | 4 | Scratch F: 2F. Leap FF: 4F | Can move 2 spaces. Haste: enters untapped |
| Smoke Imp | F* | 6 | Choke F: 2F (target has a 50% chance to miss its next attack). Scorch FF: 4F |  |
| Fire Ants | FF | 6 | Bite F: 2F. March FF: 4F | When it enters: Summons one Ember (2 HP) |
| Salamander | FF | 7 | Lash F: 2F. Fire Spit FF: 4F (range 2, blocked by creatures in between) | Heals 1 HP at the end of every round |
| Torch Bearer | FF* | 7 | Swing F: 2F. Blaze FF: 4F | Your other creatures within 1 do +1 damage |
| Magma Golem | FFF | 9 | Stomp FF: 4F. Eruption FFF*: 4F (hits all enemies within 1, and the king) | Thorns: 1 damage to enemies that attack it from within 1 |
| Dragon | FFFF* | 12 | Claw FF*: 4F. Fire Breath FFFF: 6F (hits all enemies within 1, and the king) | Can move 2 spaces |

**Water**

| Card | Cost | HP | Abilities | Traits |
|---|---|---|---|---|
| Dace | W | 5 | Nibble W: 2W. Bite W*: 3W | Def -2F. Haste |
| Trout | W | 5 | Bite W*: 3W. Chomp WW*: 5W | Def -2F. Haste |
| Minnows | W* | 5 | Drip W: 2W. Leap W*: 3W | Def -2F. +2W against food |
| Mackerel | WW | 7 | Bite W: 2W (untyped on the paper card). Slap WW: 4W | Def -2F |
| The Spy | WW | 7 | Splash W: 2W. Slosh W*: 3W | Can share a space. Haste |
| Barracuda | WW* | 9 | Snap W*: 3W. Splash WWW: 6W | |
| Shrimp | W | 2 | Snip W: 2W | When it enters: Draw a card. Haste: enters untapped |
| Crab | W | 5 | Pinch W: 2W. Clamp WW: 3W (taps the target) | Defence: -1 any |
| Jellyfish | W* | 6 | Sting W: 2W. Wrap WW: 4W | Thorns: 2 damage to enemies that attack it from within 1 |
| Frog | W* | 6 | Lick W: 2W. Bounce WW: 4W. Lay Eggs WW: Summons one Tadpole (2 HP) | Can move 2 spaces |
| Seahorse | WW | 7 | Nudge W: 2W. Charge WW: 4W. Soothe W*: Heals all your creatures within 1 by 2 HP |  |
| Turtle | WW* | 10 | Snap W: 2W. Bite WW*: 5W | Your other creatures within 1 have defence -1 any |
| Shark | WWW | 10 | Bite WW: 4W. Frenzy WWW: 7W |  |
| Octopus | WW** | 10 | Squeeze W*: 3W. Eight Arms WWW: 4W (taps the target; Hits all enemies within 1, and the king) |  |
| Whale | WWWW* | 13 | Slap WW*: 4W. Tidal Wave WWWW: 4W (hits all enemies within 2, and the king) |  |

**Food**

| Card | Cost | HP | Abilities | Traits |
|---|---|---|---|---|
| Furry | G | 5 | Bite G: 2G. Claws GG: 4G | Haste |
| Fox | G | 5 | Nip G: 2G. Pounce G*: 4G (named for the digital game) | Def -2E |
| Chompy | G | 5 | Nibble G: 2G. Bite GG*: 5G | Moves 2 |
| Parasite | G | 5 | Bleed G: 2G. Infect GG: 4G, kills the Parasite; target takes 2G at the end of every round, including this one, until it dies | |
| Leech | GG | 7 | Drain G*: 2G and heal self 3. Bite GG: 4G | |
| Spy Bush | GG | 7 | Creep G: 2G. Poke ** (mix): 3G | Can't be hit by ranged attacks. Can share a space |
| Princess | GG* | 7 | Slap G: 2G. Tear GG: 4G. Heal Self GG: 5 HP | Def -1E and -1F |
| Blob | GG* | 9 | Ooze G: 2G. Swallow: G per 2 HP left on the target (round up), kills it, can't be reduced | |
| Tree | GG** | 9 | Tangle G: 2G and taps the target. Crash GG*: 5G | |
| Mushroom | G | 4 | Spore G: 2G. Spore Cloud GG: 4G | When it dies: Summons one Sprout (3 HP) |
| Bee | G | 4 | Buzz G: 2G. Last Sting GG: 6G (dies after use) | Can move 2 spaces. Haste: enters untapped |
| Hedgehog | GG | 8 | Roll G: 2G. Dash GG: 4G | Thorns: 2 damage to enemies that attack it from within 1 |
| Rabbit | G* | 7 | Kick G: 2G. Double Kick GG: 4G. Have Babies G*: Summons one Bunny (3 HP) |  |
| Beehive | GG* | 8 | Swarm G: 2G. Angry Swarm GG: 4G | Every round: Summons one Little Bee (1 HP) |
| Bear | GGG* | 12 | Swipe GG: 4G. Maul GGG: 7G | Heals 1 HP at the end of every round |

**Electric**

| Card | Cost | HP | Abilities | Traits |
|---|---|---|---|---|
| Spark | E | 5 | Singe E: 2E. Burn E*: 3E | +2E against water. Haste |
| Electric Eel | E | 5 | Zap E: 2E. Slap EE: 4E | Haste |
| Twinkle | E | 5 | Sparkle E: 2E. Flash EE: 4E. Jump E: move to any free space; can be combined with an attack | |
| Live Wire | EE | 7 | Bzap E: 2E. Tangle EE*: 5E | Def -1G. +1E against water |
| Light Bulb | EE* | 8 | Blind E*: 2E, target has a 50% chance to miss its next attack. Explode EE: 7E to all creatures within 1, including king; kills the Light Bulb | |
| Tentacular | EEE | 10 | Spark E: 2E. Tentacle Zap EE: 6E, costs itself 2 HP | |
| Lightning | EEE | 10 | Zap E*: 3E. Ignite E*: heal a fire creature 6 HP | Attacks and heals anywhere; must be adjacent to hit a king |
| Firefly | E | 4 | Blink E: 2E. Flash EE: 3E (target has a 50% chance to miss its next attack) | Can move 2 spaces. Haste: enters untapped |
| Battery | E | 5 | Leak E: 2E. Short Circuit EE: 4E. Charge Up E*: +2 damage on the next attack of all your creatures within 1 |  |
| Magnet | E* | 6 | Clank E: 2E. Pulse EE: 4E (range 2, blocked by creatures in between) |  |
| Robot | EE | 7 | Punch E: 2E. Rocket Fist EE*: 5E | When it dies: 3 electric damage to all enemy creatures within 1 |
| Toaster | EE | 7 | Pop E: 2E. Toast EE: 4E. Spare Sparks E*: Summons one Sparkling (2 HP) |  |
| Generator | EE* | 8 | Jolt E: 2E. Surge EE: 4E | Every round: +1 damage on the next attack of all your creatures within 1 |
| Tesla Coil | EEE | 10 | Arc E*: 3E. Chain Lightning EEE: 5E (then 3 electric damage to other enemy creatures next to the target) |  |
| Thunderbird | EEE** | 13 | Peck EE: 4E. Thunderstorm EEEE: 4E (hits all enemies on the board) | Can move 2 spaces |

**Two types**

| Card | Cost | HP | Abilities | Traits |
|---|---|---|---|---|
| Fire Flower | GF* | 7 | Smell G: 2G. Flame F: 2F. Floral Fire FG: 2F and 2G | |
| Burning Cheese | FFE | 9 | Stink F: 2F. Reek FE*: 5E. Stick FE: heal self 5 | |
| Flare Squid | WWE* | 10 | Drip W: 2W. Wet Zap WE: 4W. Zooch WEE: 6E | |
| Chili Pepper | FG | 7 | Bite G: 2G. Too Hot FG: 3F (then 2 fire damage at the end of the round) |  |
| Plasma Ball | FE* | 9 | Glow F: 2F. Crackle E: 2E. Overload FE*: 3F and 4E (costs itself 2 HP) |  |
| Tea Kettle | FW | 6 | Drip W: 2W. Steam FW: 4W (target has a 50% chance to miss its next attack) |  |
| Steam Engine | FW* | 8 | Puff F: 2F. Whistle W: 2W. Full Steam FW*: 3F and 3W | Can move 2 spaces |
| Water Lily | WG | 7 | Splash W: 2W. Slap WG: 4G. Bloom WG: Heals all your creatures within 1 by 3 HP |  |
| Swamp Monster | WWG* | 10 | Grab G: 2G (taps the target). Drag Under WG*: 6W | When it dies: Summons 2 Tadpoles (2 HP) |
| Potato Battery | GE | 7 | Bonk G: 2G. Buzz GE: 4E | When it enters: Draw a card |
| Storm Cloud | WE* | 8 | Rain W: 2W. Thunder WE: 4E. Lightning Show WE*: 2 times 3 electric damage to a random enemy creature |  |
| Robo Chicken | GE* | 9 | Peck G: 2G. Laser Eyes GE: 5E (range 2, blocked by creatures in between). Lay Egg GE: Summons one Chick (3 HP) |  |

**No type**

| Card | Cost | HP | Abilities (untyped damage) | Traits |
|---|---|---|---|---|
| Grunt | * | 5 | Punch *: 2. Kick **: 3 | Haste |
| Worker | ** | 6 | Smack *: 2. Shovel Whack **: 4. Help **: heal another creature 4 | |
| Soldier | ** | 7 | Slash *: 2. Pierce **: 4. Berzerk ***: 6 | |
| Fencer | ** | 7 | Stab *: 2. Lunge **: 4, range 2, blocked by creatures in between | |
| Wizard Thief | *** | 7 | Magic Missile *: 2, anywhere, not king. Steal Enchantment **: take one into your hand. Strike **: 4 | |
| Catapult | *** | 7 | Shoot **: 3, anywhere, not king | |
| Rat | * | 4 | Gnaw *: 2 | Can move 2 spaces. Haste: enters untapped |
| Drummer | ** | 6 | Stick *: 2. Cymbal Crash **: 3. Drum Roll **: +2 damage on the next attack of all your creatures within 1 |  |
| Knight | *** | 8 | Slash *: 2. Charge ***: 6 | Defence: -1 any |

The paper card spells Lightning as "Lighting".

**Summoned**

Other cards bring these into play. They can't be owned or put in a deck, and are gone when they die. The type is what counts for "against" bonuses.

| Creature | Type | HP | Ability | Traits |
|---|---|---|---|---|
| Ember | F | 2 | Singe F: 2F |  |
| Tadpole | W | 2 | Nibble W: 2W |  |
| Sprout | G | 3 | Poke G: 2G |  |
| Bunny | G | 3 | Kick G: 2G | Can move 2 spaces |
| Little Bee | G | 1 | Sting G: 2G | Haste: enters untapped |
| Sparkling | E | 2 | Zap E: 2E | Haste: enters untapped |
| Chick | G | 3 | Peck *: 2 |  |

## Instants (19)

| Card | Cost | Effect |
|---|---|---|
| Flaming Sword | FF | +3F to an attack |
| Splash | WW | +3W to an attack |
| Rot | GG | +3G to an attack |
| Zap | EE | +3E to an attack |
| Fire Shield | FF | -2 black or -5W |
| Water Shield | WW | -2 black or -5F |
| Leaf Shield | GG | -2 black or -5E |
| Energy Shield | EE | -2 black or -5G |
| Shield | ** | -3 black |
| Kindle | F | +2 fire damage, added to an attack |
| Inferno | FFF | +5 fire damage, added to an attack |
| Bubble | W | -1 any or -3 fire damage |
| Tidal Force | WWW | +5 water damage, added to an attack |
| Vitamins | G | +2 food damage, added to an attack |
| Overgrowth | GGG | -4 any damage. Heals all your creatures on the board by 2 HP |
| Static | E | +2 electric damage, added to an attack |
| Force Field | EEE | -6 any damage |
| Dodge | * | -2 any damage |
| Sneak Attack | ** | +2 untyped damage, added to an attack. Draw a card |

An instant can also be limited to its owner's turn (`timing: "ownTurn"`, "instant on-turn" in the original idea). No card uses it yet.

## Enchantments (21)

| Card | Cost | Effect |
|---|---|---|
| Dry | free | Def -2W and -1 black |
| Wet | free | Def -2F and -1 black |
| Fizz Blizz | free | Def -2G and -1 black |
| Block | free | Def -2E and -1 black |
| Obsidian Skin | FF | +3 max and current HP |
| Liquid Skin | WW | +3 max and current HP |
| Bark Skin | GG | +3 max and current HP |
| Resistance Skin | EE | +3 max and current HP |
| Rock Skin | ** | +3 max and current HP |
| Sprint | ** | Moves 2; the movement can't be split |
| Drip | free | Ability W*: 3W (the paper card says 5W; lowered for balance) |
| Shock | free | Pay E: +2E added to another attack |
| Heal | free | Ability GW: heal 6 HP, self or in range, not king |
| Napalm | free | Ability FF: 2F now and 3F at the end of the round |
| Fire Cloak | F | Thorns: 2 damage to enemies that attack it from within 1 |
| Ice Armor | WW | Defence: -2 any |
| Moss | G | Heals 2 HP at the end of every round |
| Vine Whip | G | Ability Vine Whip G: 3G (range 2, blocked by creatures in between) |
| Turbo | E | Can move 3 spaces |
| Banner | ** | Your other creatures within 1 do +1 damage |
| Booby Trap | free | When it dies: 2 untyped damage to all enemy creatures within 1 |

## Effects (18)

| Card | Cost | Effect |
|---|---|---|
| Untap | free | Untap one of your creatures |
| Restore | free | Untap 2 resource cards |
| Boost | free | Draw 2 cards (1 on the paper card). This is not the Draw action, so your turns continue |
| Salvage | ** (mix) | Look at 5 random cards from your deck, keep one, shuffle the rest back |
| Swap | *** (mix) | Exchange one of your resource cards for one of the opponent's in play; both become tapped |
| Fire Bomb | FF* | Permanently destroy one of the opponent's resource cards: it leaves the match and can't be reshuffled |
| Volcano | FFF | 3 fire damage to all enemy creatures on the board |
| Fireworks | FF | 3 times 2 fire damage to a random enemy creature |
| Rain | W | Heals all your creatures on the board by 2 HP |
| Flood | WWW | 1 water damage to all enemy creatures on the board. Taps all enemy creatures on the board |
| Fishing | WW | Draw 2 cards |
| Picnic | GG | Heals all your creatures on the board by 4 HP |
| Garden | GG | Summons 2 Sprouts (3 HP) |
| Harvest | GG | Makes the resource Food x2, tapped |
| Overcharge | E | +1 damage on the next attack of all your creatures on the board |
| Lightning Strike | EE | 5 electric damage to a random enemy creature |
| Power Surge | EE | Untaps all your creatures on the board |
| Pickpocket | ** | The opponent loses a random card from the hand. Draw a card |

## Starter decks

A new player chooses one, and can buy others later ([economy.md](economy.md)). 40 cards each.

| Part | Fire | Water | Food | Electric |
|---|---|---|---|---|
| Resources (14) | 12 Fire, 2 Fire x2 | 12 Water, 2 Water x2 | 12 Food, 2 Food x2 | 12 Electric, 2 Electric x2 |
| Own creatures | 3 Fire Ball, 3 Campfire, 2 Lava Lump, 2 Candle, 1 Phoenix | 3 Dace, 3 Trout, 3 Mackerel, 2 Barracuda, 1 Shrimp | 3 Furry, 2 Leech, 3 Fox, 2 Chompy, Blob, Bee, Mushroom | 3 Electric Eel, 3 Live Wire, Spark, Twinkle, Tentacular, Firefly, Battery |
| Creatures without a type | 3 Grunt, 1 Soldier | 2 Grunt, 3 Soldier | 2 Grunt, 2 Soldier | 3 Grunt, 2 Soldier |
| Instants | 2 Flaming Sword, 2 Fire Shield, 2 Kindle | 3 Splash, 2 Water Shield, Bubble | 2 Rot, 2 Shield | 3 Zap, Static, Energy Shield |
| Enchantments and effects | 2 Obsidian Skin, Salvage, Untap, Boost | Block, Untap, Boost | 2 Moss, Wet, Untap, Boost | Fizz Blizz, Wet, Overcharge, Untap, Boost |

They are made to be even: with 1,000 simulated games for each pair, every deck won 47-54% against each other one. The [balance report](balance_report.md) plays only about 250 for each pair, so its numbers can be 6 points off by luck: it shows fire winning 61% against electric, which was 52% in 600 other games. They have 14 resources (18 before 2026-12-25), because a player sees only about 7 in a match. The matchups are easily upset by cards that work against one type. Candle and Fire Worm (+2F against food) and Fox (Def -2E) made fire beat food and food beat electric about two times in three. After a change, run `npm run balance`.

Players keep the cards and the deck they were given when they chose, so a change here only reaches new players.

## Strong decks for the computer

`STRONG_DECKS` in `shared/src/decks.ts`: seven with paper cards, and four (Embers, Reef, Hive and Machines) that show off the new ones. [computer.md](computer.md) says how they were chosen.
