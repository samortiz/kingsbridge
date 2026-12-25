# Balance report

Made by `npm run balance -- 6000`: the Normal computer against itself, 6000 games with random two-type decks and 2000 with starter decks. It shows how the computer does with each card. People may find uses for a card that it doesn't, so treat this as a list of cards to look at, not as a verdict.

## Matches

| | Random decks | Starter decks |
|---|---|---|
| Rounds | 9.1 | 9.0 |
| Actions | 82.7 | 85.4 |
| Player with the first turn wins | 50.1% | 50.7% |
| Player who is more often first to draw wins | 35.5% | 30.8% |

Being first to draw goes with losing, but that doesn't show that it causes it: a player with nothing left to do draws first.

0 games were stopped without a winner after 3,000 actions.

## Starter decks

How often the deck on the left wins.

| Deck | against fire | against water | against food | against electric | All |
|---|---|---|---|---|---|
| fire | - | 48.0% | 47.9% | 45.3% | 47.0% |
| water | 52.0% | - | 43.7% | 43.9% | 46.6% |
| food | 52.1% | 56.3% | - | 55.0% | 54.5% |
| electric | 54.7% | 56.1% | 45.0% | - | 51.9% |

## Cards

"In deck" is how often a deck with the card wins; an average card is at 50%. "When played" is higher for most cards that take a while to afford, because longer games are won more often by whoever got to play them. Cards are marked when the difference is at least 3 points and clearly more than luck.

| Card | Kind | Type | Rarity | In deck | When played | |
|---|---|---|---|---|---|---|
| Whale | creature | water | rare | 54.1% | 69.2% | strong |
| Bear | creature | food | rare | 53.9% | 61.5% | strong |
| Garden | effect | food | uncommon | 53.8% | 52.8% |  |
| Dragon | creature | fire | rare | 53.7% | 66.0% | strong |
| Knight | creature | no type | rare | 53.6% | 57.7% | strong |
| Burning Cheese | creature | fire / electric | rare | 53.4% | 51.6% |  |
| Boost | effect | no type | common | 53.3% | 54.8% | strong |
| Beehive | creature | food | rare | 53.2% | 57.1% |  |
| Robo Chicken | creature | food / electric | rare | 53.2% | 56.9% |  |
| Generator | creature | electric | rare | 53.1% | 56.3% |  |
| Tesla Coil | creature | electric | rare | 53.1% | 60.7% |  |
| Zap | instant | electric | uncommon | 52.9% | 60.1% |  |
| Candle | creature | fire | common | 52.9% | 51.9% |  |
| Soldier | creature | no type | uncommon | 52.8% | 55.1% |  |
| Flaming Sword | instant | fire | uncommon | 52.7% | 61.9% |  |
| Plasma Ball | creature | fire / electric | rare | 52.5% | 58.9% |  |
| Steam Engine | creature | fire / water | rare | 52.4% | 53.2% |  |
| Fire Worm | creature | fire | rare | 52.3% | 52.8% |  |
| Robot | creature | electric | uncommon | 52.3% | 54.7% |  |
| Inferno | instant | fire | rare | 52.3% | 67.2% |  |
| Twinkle | creature | electric | common | 52.0% | 51.9% |  |
| Force Field | instant | electric | rare | 51.9% | 49.8% |  |
| Swamp Monster | creature | water / food | rare | 51.9% | 58.9% |  |
| Shark | creature | water | rare | 51.9% | 57.4% |  |
| Vitamins | instant | food | common | 51.8% | 56.4% |  |
| Fireworks | effect | fire | uncommon | 51.8% | 49.7% |  |
| Picnic | effect | food | uncommon | 51.7% | 41.8% |  |
| Octopus | creature | water | rare | 51.7% | 51.8% |  |
| Fire or Water | resource | fire / water | uncommon | 51.6% | 54.7% |  |
| Booby Trap | enchantment | no type | common | 51.6% | 49.5% |  |
| Salamander | creature | fire | uncommon | 51.5% | 51.7% |  |
| Moss | enchantment | food | common | 51.5% | 50.2% |  |
| Skeleton Army | effect | no type | rare | 51.5% | 52.8% |  |
| Blob | creature | food | rare | 51.5% | 53.1% |  |
| Overgrowth | instant | food | rare | 51.5% | 50.1% |  |
| Phoenix | creature | fire | rare | 51.5% | 51.1% |  |
| Ember Cat | creature | fire | common | 51.3% | 48.2% |  |
| Potato Battery | creature | food / electric | uncommon | 51.3% | 50.8% |  |
| Barracuda | creature | water | rare | 51.3% | 50.3% |  |
| Splash | instant | water | uncommon | 51.2% | 61.2% |  |
| Magma Golem | creature | fire | rare | 51.2% | 52.6% |  |
| Tidal Force | instant | water | rare | 51.2% | 69.1% |  |
| Fire x2 | resource | fire | uncommon | 51.2% | 53.6% |  |
| Fox | creature | food | common | 51.2% | 50.9% |  |
| Electric x2 | resource | electric | uncommon | 51.2% | 54.7% |  |
| Volcano | effect | fire | rare | 51.2% | 47.4% |  |
| Food x2 | resource | food | uncommon | 51.2% | 54.1% |  |
| Mushroom | creature | food | common | 51.1% | 53.2% |  |
| The Spy | creature | water | uncommon | 51.1% | 49.5% |  |
| Fire Cloak | enchantment | fire | common | 51.0% | 50.1% |  |
| Pickpocket | effect | no type | uncommon | 51.0% | 52.6% |  |
| Fishing | effect | water | uncommon | 51.0% | 60.1% |  |
| Hedgehog | creature | food | uncommon | 50.8% | 52.6% |  |
| Salvage | effect | no type | uncommon | 50.8% | - |  |
| Lava Lump | creature | fire | uncommon | 50.8% | 52.3% |  |
| Rain | effect | water | common | 50.8% | 54.0% |  |
| Fire + Water | resource | fire / water | uncommon | 50.7% | 50.1% |  |
| Dodge | instant | no type | common | 50.7% | 45.8% |  |
| Bark Skin | enchantment | food | uncommon | 50.6% | 48.2% |  |
| Food + Electric | resource | food / electric | uncommon | 50.6% | 52.7% |  |
| Kindle | instant | fire | common | 50.6% | 51.7% |  |
| Thunderbird | creature | electric | rare | 50.5% | 59.4% |  |
| Fencer | creature | no type | uncommon | 50.5% | 51.9% |  |
| Chompy | creature | food | common | 50.5% | 50.3% |  |
| Electric + Fire | resource | electric / fire | uncommon | 50.4% | 49.5% |  |
| Overcharge | effect | electric | common | 50.4% | 66.3% |  |
| Turtle | creature | water | rare | 50.4% | 51.6% |  |
| Water x2 | resource | water | uncommon | 50.3% | 54.8% |  |
| Lightning Strike | effect | electric | uncommon | 50.3% | 49.3% |  |
| Trout | creature | water | common | 50.2% | 49.7% |  |
| Sprint | enchantment | no type | uncommon | 50.2% | 51.9% |  |
| Bubble | instant | water | common | 50.2% | 47.3% |  |
| Tea Kettle | creature | fire / water | uncommon | 50.2% | 47.5% |  |
| Grunt | creature | no type | common | 50.2% | 49.9% |  |
| Sneak Attack | instant | no type | uncommon | 50.1% | 51.5% |  |
| Drip | enchantment | no type | common | 50.1% | 47.9% |  |
| Mackerel | creature | water | uncommon | 50.1% | 51.9% |  |
| Frog | creature | water | uncommon | 50.0% | 51.2% |  |
| Water Lily | creature | water / food | uncommon | 50.0% | 49.5% |  |
| Water or Food | resource | water / food | uncommon | 49.9% | 49.9% |  |
| Harvest | effect | food | uncommon | 49.8% | 54.2% |  |
| Static | instant | electric | common | 49.8% | 52.8% |  |
| Tree | creature | food | rare | 49.8% | 49.0% |  |
| Rock Skin | enchantment | no type | uncommon | 49.8% | 46.5% |  |
| Firefly | creature | electric | common | 49.8% | 50.4% |  |
| Flare Squid | creature | water / electric | rare | 49.8% | 55.6% |  |
| Torch Bearer | creature | fire | rare | 49.7% | 48.1% |  |
| Electric or Fire | resource | electric / fire | uncommon | 49.7% | 52.0% |  |
| Seahorse | creature | water | uncommon | 49.6% | 48.0% |  |
| Liquid Skin | enchantment | water | uncommon | 49.6% | 48.7% |  |
| Dry | enchantment | no type | common | 49.6% | - |  |
| Turbo | enchantment | electric | common | 49.6% | 47.9% |  |
| Flash Bomb | creature | fire | rare | 49.6% | 48.7% |  |
| Fizz Blizz | enchantment | no type | common | 49.6% | - |  |
| Rot | instant | food | uncommon | 49.5% | 58.4% |  |
| Energy Shield | instant | electric | uncommon | 49.5% | 45.1% |  |
| Live Wire | creature | electric | uncommon | 49.5% | 51.3% |  |
| Necromancer | creature | no type | rare | 49.4% | 48.1% |  |
| Fire Bomb | effect | fire | rare | 49.4% | 47.8% |  |
| Spark | creature | electric | common | 49.3% | 50.2% |  |
| Water + Food | resource | water / food | uncommon | 49.3% | 50.8% |  |
| Flood | effect | water | rare | 49.3% | 35.8% |  |
| Shield | instant | no type | uncommon | 49.3% | 45.6% |  |
| Magnet | creature | electric | uncommon | 49.3% | 48.2% |  |
| Food or Electric | resource | food / electric | uncommon | 49.3% | 51.1% |  |
| Block | enchantment | no type | common | 49.3% | - |  |
| Tentacular | creature | electric | rare | 49.2% | 53.2% |  |
| Untap | effect | no type | common | 49.2% | - |  |
| Chili Pepper | creature | fire / food | uncommon | 49.2% | 50.7% |  |
| Leaf Shield | instant | food | uncommon | 49.0% | 43.5% |  |
| Water Shield | instant | water | uncommon | 49.0% | 43.1% |  |
| Furry | creature | food | common | 49.0% | 48.4% |  |
| Ice Armor | enchantment | water | uncommon | 49.0% | 50.0% |  |
| Heal | enchantment | no type | common | 48.9% | - |  |
| Electric Eel | creature | electric | common | 48.9% | 50.2% |  |
| Worker | creature | no type | uncommon | 48.9% | 50.4% |  |
| Princess | creature | food | rare | 48.9% | 49.2% |  |
| Shrimp | creature | water | common | 48.9% | 49.7% |  |
| Light Bulb | creature | electric | rare | 48.9% | 50.0% |  |
| Rat | creature | no type | common | 48.8% | 45.6% |  |
| Crab | creature | water | common | 48.8% | 45.7% |  |
| Power Surge | effect | electric | uncommon | 48.8% | - |  |
| Battery | creature | electric | common | 48.6% | 48.8% |  |
| Shock | enchantment | no type | common | 48.6% | - |  |
| Wet | enchantment | no type | common | 48.6% | - |  |
| Jellyfish | creature | water | uncommon | 48.6% | 50.0% |  |
| Toaster | creature | electric | uncommon | 48.5% | 49.8% |  |
| Dace | creature | water | common | 48.4% | 47.2% |  |
| Banner | enchantment | no type | uncommon | 48.4% | 51.1% |  |
| Water + Electric | resource | water / electric | uncommon | 48.3% | 50.8% |  |
| Rabbit | creature | food | uncommon | 48.1% | 45.6% |  |
| Drummer | creature | no type | uncommon | 48.1% | 47.0% |  |
| Napalm | enchantment | no type | common | 48.0% | - |  |
| Bee | creature | food | common | 48.0% | 47.5% |  |
| Minnows | creature | water | uncommon | 48.0% | 45.1% |  |
| Fire + Food | resource | fire / food | uncommon | 48.0% | 48.4% |  |
| Wizard Thief | creature | no type | rare | 47.9% | 47.7% |  |
| Storm Cloud | creature | water / electric | rare | 47.9% | 47.5% |  |
| Leech | creature | food | uncommon | 47.9% | 45.5% |  |
| Water or Electric | resource | water / electric | uncommon | 47.8% | 48.6% |  |
| Resistance Skin | enchantment | electric | uncommon | 47.8% | 48.4% |  |
| Parasite | creature | food | common | 47.8% | 47.0% |  |
| Fire Ball | creature | fire | common | 47.7% | 47.0% |  |
| Fire or Food | resource | fire / food | uncommon | 47.7% | 51.3% |  |
| Campfire | creature | fire | common | 47.6% | 47.4% |  |
| Matchstick | creature | fire | common | 47.5% | 46.1% |  |
| Smoke Imp | creature | fire | uncommon | 47.5% | 47.4% |  |
| Lightning | creature | electric | rare | 47.4% | 48.2% |  |
| Swap | effect | no type | rare | 47.4% | 44.5% |  |
| Fire Ants | creature | fire | uncommon | 47.4% | 45.6% |  |
| Restore | effect | no type | common | 47.4% | - |  |
| Catapult | creature | no type | rare | 47.3% | 44.5% |  |
| Vine Whip | enchantment | food | common | 47.2% | 51.8% |  |
| Fire Shield | instant | fire | uncommon | 47.1% | 43.4% |  |
| Spy Bush | creature | food | uncommon | 46.9% | 47.5% |  |
| Obsidian Skin | enchantment | fire | uncommon | 46.8% | 38.3% |  |
| Fire Flower | creature | food / fire | rare | 46.0% | 47.9% |  |
