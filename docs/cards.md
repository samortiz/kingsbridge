# Cards

There are 80 different cards: 13 resources, 38 creatures, 9 instants, 14 enchantments and 6 effects. 79 come from the paper cards in `assets/source_photos/`; Electric x2 was added. The game shows all of them at `/cards`.

The data is in `shared/src/cards/`, one file per kind. When a card changes, change this list too, and the damage table in `shared/test/engine/cards.test.ts`.

Notation: `F` fire, `E` electric, `G` food (green), `W` water, `*` any (black). `2F` in an ability is 2 fire damage, and a plain number is untyped damage. `WW*` costs two water and one any. "Def -2W" lowers water damage by 2. Attacks reach distance 1 unless they say otherwise. [rules.md](rules.md) explains costs, attacks and special cases.

## Resources (13)

| Basic (unlimited in decks) | Special (max 3 each) |
|---|---|
| Fire, Water, Food, Electric, No Type | Fire x2, Water x2, Food x2, Electric x2, Electric+Fire, Water+Food, Electric OR Fire, Water OR Food |

## Creatures (38)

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

**Water**

| Card | Cost | HP | Abilities | Traits |
|---|---|---|---|---|
| Dace | W | 5 | Nibble W: 2W. Bite W*: 3W | Def -2F. Haste |
| Trout | W | 5 | Bite W*: 3W. Chomp WW*: 5W | Def -2F. Haste |
| Minnows | W* | 5 | Drip W: 2W. Leap W*: 3W | Def -2F. +2W against food |
| Mackerel | WW | 7 | Bite W: 2W (untyped on the paper card). Slap WW: 4W | Def -2F |
| The Spy | WW | 7 | Splash W: 2W. Slosh W*: 3W | Can share a space. Haste |
| Barracuda | WW* | 9 | Snap W*: 3W. Splash WWW: 6W | |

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

**Two types**

| Card | Cost | HP | Abilities | Traits |
|---|---|---|---|---|
| Fire Flower | GF* | 7 | Smell G: 2G. Flame F: 2F. Floral Fire FG: 2F and 2G | |
| Burning Cheese | FFE | 9 | Stink F: 2F. Reek FE*: 5E. Stick FE: heal self 5 | |
| Flare Squid | WWE* | 10 | Drip W: 2W. Wet Zap WE: 4W. Zooch WEE: 6E | |

**No type**

| Card | Cost | HP | Abilities (untyped damage) | Traits |
|---|---|---|---|---|
| Grunt | * | 5 | Punch *: 2. Kick **: 3 | Haste |
| Worker | ** | 6 | Smack *: 2. Shovel Whack **: 4. Help **: heal another creature 4 | |
| Soldier | ** | 7 | Slash *: 2. Pierce **: 4. Berzerk ***: 6 | |
| Fencer | ** | 7 | Stab *: 2. Lunge **: 4, range 2, blocked by creatures in between | |
| Wizard Thief | *** | 7 | Magic Missile *: 2, anywhere, not king. Steal Enchantment **: take one into your hand. Strike **: 4 | |
| Catapult | *** | 7 | Shoot **: 3, anywhere, not king | |

The paper card spells Lightning as "Lighting".

## Instants (9)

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

An instant can also be limited to its owner's turn (`timing: "ownTurn"`, "instant on-turn" in the original idea). No card uses it yet.

## Enchantments (14)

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

## Effects (6)

| Card | Cost | Effect |
|---|---|---|
| Untap | free | Untap one of your creatures |
| Restore | free | Untap 2 resource cards |
| Boost | free | Draw a card. This is not the Draw action, so your turns continue |
| Salvage | ** (mix) | Look at 5 random cards from your deck, keep one, shuffle the rest back |
| Swap | *** (mix) | Exchange one of your resource cards for one of the opponent's in play; both become tapped |
| Fire Bomb | FF* | Permanently destroy one of the opponent's resource cards: it leaves the match and can't be reshuffled |

## Starter decks

A new player chooses one. 40 cards each.

| Part | Fire | Water | Food | Electric |
|---|---|---|---|---|
| Resources (18) | 14 Fire, 2 Fire x2, 2 No Type | 14 Water, 2 Water x2, 2 No Type | 14 Food, 2 Food x2, 2 No Type | 14 Electric, 2 Electric x2, 2 No Type |
| Own creatures | 3 Fire Ball, 3 Campfire, 2 Lava Lump, 1 Phoenix | 3 Dace, 3 Trout, 2 Mackerel, 2 Barracuda | 3 Furry, 3 Leech, 2 Fox, 1 Chompy, 1 Blob, 1 Princess | 3 Electric Eel, 3 Live Wire, 1 Spark, 1 Twinkle, 1 Tentacular |
| Creatures without a type | 3 Grunt, 2 Soldier | 2 Grunt, 2 Soldier | 2 Grunt, 2 Soldier | 3 Grunt, 2 Soldier |
| Instants | 2 Flaming Sword, 2 Fire Shield | 2 Splash, 2 Water Shield | 2 Rot, 1 Shield | 3 Zap, 1 Energy Shield |
| Enchantments and effects | Obsidian Skin, Salvage, Untap, Boost | Liquid Skin, Block, Untap, Boost | 2 Wet, Untap, Boost | Fizz Blizz, Wet, Untap, Boost |

They are made to be even: in simulated games each wins about 43-57% against each other one ([balance_report.md](balance_report.md)). The matchups are easily upset by cards that work against one type. Candle and Fire Worm (+2F against food) and Fox (Def -2E) made fire beat food and food beat electric about two times in three. After a change, run `npm run balance`.

Players keep the cards and the deck they were given when they chose, so a change here only reaches new players.

## Strong decks for the computer

`STRONG_DECKS` in `shared/src/decks.ts`. [computer.md](computer.md) says how they were chosen.
