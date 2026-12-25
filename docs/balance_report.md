# Balance report

Made by `npm run balance -- 6000`: the Normal computer against itself, 6000 games with random two-type decks and 2000 with starter decks. It shows how the computer does with each card. People may find uses for a card that it doesn't, so treat this as a list of cards to look at, not as a verdict.

## Matches

| | Random decks | Starter decks |
|---|---|---|
| Rounds | 7.2 | 5.4 |
| Actions | 56.3 | 39.8 |
| Player with the first turn wins | 50.5% | 50.0% |
| Player who is more often first to draw wins | 39.6% | 52.2% |

Being first to draw goes with losing, but that doesn't show that it causes it: a player with nothing left to do draws first.

0 games were stopped without a winner after 3,000 actions.

## Starter decks

How often the deck on the left wins.

| Deck | against fire | against water | against food | against electric | All |
|---|---|---|---|---|---|
| fire | - | 48.4% | 45.1% | 54.7% | 49.4% |
| water | 51.6% | - | 52.4% | 50.0% | 51.4% |
| food | 54.9% | 47.6% | - | 49.2% | 50.6% |
| electric | 45.3% | 50.0% | 50.8% | - | 48.6% |

## Cards

"In deck" is how often a deck with the card wins; an average card is at 50%. "When played" is higher for most cards that take a while to afford, because longer games are won more often by whoever got to play them. Cards are marked when the difference is at least 3 points and clearly more than luck.

| Card | Kind | Type | Rarity | In deck | When played | |
|---|---|---|---|---|---|---|
| Twinkle | creature | electric | common | 56.6% | 62.0% | strong |
| Steam Engine | creature | fire / water | rare | 55.9% | 62.3% |  |
| Chompy | creature | food | common | 55.4% | 58.5% | strong |
| Static | instant | electric | common | 55.2% | 66.7% | strong |
| Picnic | effect | food | uncommon | 54.7% | 39.0% | strong |
| Electric Eel | creature | electric | common | 54.4% | 57.6% | strong |
| Shield | instant | no type | uncommon | 54.0% | 52.1% | strong |
| Whale | creature | water | rare | 53.9% | 59.6% | strong |
| Tidal Force | instant | water | rare | 53.5% | 73.9% |  |
| Dodge | instant | no type | common | 53.4% | 50.0% | strong |
| Overgrowth | instant | food | rare | 53.4% | 53.5% |  |
| Overcharge | effect | electric | common | 53.3% | 55.2% |  |
| Soldier | creature | no type | uncommon | 53.3% | 56.9% | strong |
| Force Field | instant | electric | rare | 53.3% | 53.2% |  |
| Vitamins | instant | food | common | 53.2% | 62.2% |  |
| Thunderbird | creature | electric | rare | 53.2% | 55.0% |  |
| Spark | creature | electric | common | 53.2% | 57.5% |  |
| Kindle | instant | fire | common | 52.9% | 61.7% |  |
| Inferno | instant | fire | rare | 52.8% | 75.7% |  |
| Zap | instant | electric | uncommon | 52.7% | 68.9% |  |
| Magnet | creature | electric | uncommon | 52.6% | 54.2% |  |
| Electric + Fire | resource | electric / fire | uncommon | 52.5% | - |  |
| Food or Electric | resource | food / electric | uncommon | 52.5% | - |  |
| Fencer | creature | no type | uncommon | 52.5% | 54.3% |  |
| Flaming Sword | instant | fire | uncommon | 52.3% | 67.8% |  |
| Turbo | enchantment | electric | common | 52.2% | 52.6% |  |
| Energy Shield | instant | electric | uncommon | 52.2% | 48.8% |  |
| Splash | instant | water | uncommon | 52.1% | 70.2% |  |
| Plasma Ball | creature | fire / electric | rare | 52.0% | 51.5% |  |
| Robo Chicken | creature | food / electric | rare | 51.9% | 52.6% |  |
| Generator | creature | electric | rare | 51.8% | 55.8% |  |
| Food + Electric | resource | food / electric | uncommon | 51.8% | - |  |
| Water Shield | instant | water | uncommon | 51.7% | 49.9% |  |
| Candle | creature | fire | common | 51.6% | 54.5% |  |
| Trout | creature | water | common | 51.5% | 55.3% |  |
| Furry | creature | food | common | 51.4% | 54.6% |  |
| Fire Ball | creature | fire | common | 51.4% | 55.9% |  |
| Leaf Shield | instant | food | uncommon | 51.4% | 45.8% |  |
| Electric x2 | resource | electric | uncommon | 51.4% | - |  |
| Robot | creature | electric | uncommon | 51.3% | 51.0% |  |
| Lightning Strike | effect | electric | uncommon | 51.3% | 48.4% |  |
| Parasite | creature | food | common | 51.2% | 52.4% |  |
| The Spy | creature | water | uncommon | 51.2% | 51.2% |  |
| Mushroom | creature | food | common | 51.2% | 53.9% |  |
| Beehive | creature | food | rare | 51.1% | 51.9% |  |
| Hedgehog | creature | food | uncommon | 51.1% | 53.4% |  |
| Firefly | creature | electric | common | 51.0% | 52.4% |  |
| Knight | creature | no type | rare | 50.9% | 53.7% |  |
| Grunt | creature | no type | common | 50.9% | 52.6% |  |
| Burning Cheese | creature | fire / electric | rare | 50.9% | 50.7% |  |
| Dace | creature | water | common | 50.9% | 51.3% |  |
| Boost | effect | no type | common | 50.8% | 51.0% |  |
| Bee | creature | food | common | 50.8% | 52.8% |  |
| Fire Cloak | enchantment | fire | common | 50.7% | 46.2% |  |
| Frog | creature | water | uncommon | 50.7% | 55.7% |  |
| Fox | creature | food | common | 50.7% | 52.6% |  |
| Barracuda | creature | water | rare | 50.6% | 50.3% |  |
| Battery | creature | electric | common | 50.6% | 54.1% |  |
| Electric or Fire | resource | electric / fire | uncommon | 50.6% | - |  |
| Potato Battery | creature | food / electric | uncommon | 50.6% | 48.4% |  |
| Fire + Water | resource | fire / water | uncommon | 50.5% | - |  |
| Fire x2 | resource | fire | uncommon | 50.5% | - |  |
| Bark Skin | enchantment | food | uncommon | 50.5% | 44.3% |  |
| Fireworks | effect | fire | uncommon | 50.5% | 43.0% |  |
| Sneak Attack | instant | no type | uncommon | 50.4% | 57.3% |  |
| Salamander | creature | fire | uncommon | 50.3% | 51.0% |  |
| Lava Lump | creature | fire | uncommon | 50.3% | 51.0% |  |
| Ember Cat | creature | fire | common | 50.2% | 54.1% |  |
| Fizz Blizz | enchantment | no type | common | 50.1% | - |  |
| Campfire | creature | fire | common | 50.1% | 49.7% |  |
| Spy Bush | creature | food | uncommon | 50.0% | 48.2% |  |
| Garden | effect | food | uncommon | 49.9% | 52.0% |  |
| Food x2 | resource | food | uncommon | 49.9% | - |  |
| Toaster | creature | electric | uncommon | 49.9% | 52.8% |  |
| Dry | enchantment | no type | common | 49.9% | - |  |
| Resistance Skin | enchantment | electric | uncommon | 49.8% | 46.7% |  |
| Bubble | instant | water | common | 49.8% | 44.5% |  |
| Harvest | effect | food | uncommon | 49.8% | 46.3% |  |
| Jellyfish | creature | water | uncommon | 49.7% | 49.4% |  |
| Shrimp | creature | water | common | 49.7% | 53.0% |  |
| Light Bulb | creature | electric | rare | 49.7% | 52.0% |  |
| Crab | creature | water | common | 49.7% | 51.4% |  |
| Shock | enchantment | no type | common | 49.6% | - |  |
| Drummer | creature | no type | uncommon | 49.5% | 50.3% |  |
| Live Wire | creature | electric | uncommon | 49.5% | 49.9% |  |
| Fire Bomb | effect | fire | rare | 49.5% | 42.7% |  |
| Power Surge | effect | electric | uncommon | 49.5% | - |  |
| Flash Bomb | creature | fire | rare | 49.5% | 48.4% |  |
| Fire or Water | resource | fire / water | uncommon | 49.5% | - |  |
| Water or Food | resource | water / food | uncommon | 49.4% | - |  |
| Water x2 | resource | water | uncommon | 49.3% | - |  |
| Smoke Imp | creature | fire | uncommon | 49.3% | 47.8% |  |
| Worker | creature | no type | uncommon | 49.3% | 50.3% |  |
| Flood | effect | water | rare | 49.2% | 45.4% |  |
| Water + Electric | resource | water / electric | uncommon | 49.2% | - |  |
| Wizard Thief | creature | no type | rare | 49.2% | 48.8% |  |
| Leech | creature | food | uncommon | 49.2% | 49.1% |  |
| Rat | creature | no type | common | 49.1% | 50.1% |  |
| Moss | enchantment | food | common | 49.1% | 46.6% |  |
| Rain | effect | water | common | 49.1% | 49.6% |  |
| Drip | enchantment | no type | common | 49.0% | 47.2% |  |
| Fire Shield | instant | fire | uncommon | 48.9% | 45.1% |  |
| Block | enchantment | no type | common | 48.9% | - |  |
| Pickpocket | effect | no type | uncommon | 48.9% | 41.2% |  |
| Tea Kettle | creature | fire / water | uncommon | 48.9% | 48.8% |  |
| Salvage | effect | no type | uncommon | 48.8% | - |  |
| Wet | enchantment | no type | common | 48.8% | - |  |
| Dragon | creature | fire | rare | 48.8% | 47.2% |  |
| Sprint | enchantment | no type | uncommon | 48.8% | 43.8% |  |
| Water + Food | resource | water / food | uncommon | 48.8% | - |  |
| Rot | instant | food | uncommon | 48.7% | 61.1% |  |
| Napalm | enchantment | no type | common | 48.7% | - |  |
| Lightning | creature | electric | rare | 48.6% | 48.1% |  |
| Fishing | effect | water | uncommon | 48.6% | 44.3% |  |
| Bear | creature | food | rare | 48.6% | 46.6% |  |
| Fire Worm | creature | fire | rare | 48.6% | 46.2% |  |
| Princess | creature | food | rare | 48.6% | 46.5% |  |
| Heal | enchantment | no type | common | 48.5% | - |  |
| Tentacular | creature | electric | rare | 48.5% | 47.1% |  |
| Seahorse | creature | water | uncommon | 48.5% | 47.2% |  |
| Mackerel | creature | water | uncommon | 48.4% | 49.8% |  |
| Skeleton Army | effect | no type | rare | 48.4% | 49.7% |  |
| Booby Trap | enchantment | no type | common | 48.4% | 47.6% |  |
| Vine Whip | enchantment | food | common | 48.4% | 42.4% |  |
| Tesla Coil | creature | electric | rare | 48.3% | 48.1% |  |
| Torch Bearer | creature | fire | rare | 48.2% | 46.4% |  |
| Shark | creature | water | rare | 48.2% | 48.8% |  |
| Matchstick | creature | fire | common | 48.2% | 48.7% |  |
| Rabbit | creature | food | uncommon | 48.2% | 47.3% |  |
| Octopus | creature | water | rare | 48.1% | 48.9% |  |
| Rock Skin | enchantment | no type | uncommon | 48.1% | 44.6% |  |
| Swap | effect | no type | rare | 48.1% | 24.5% |  |
| Untap | effect | no type | common | 48.1% | - |  |
| Water Lily | creature | water / food | uncommon | 48.1% | 50.2% |  |
| Tree | creature | food | rare | 48.0% | 45.8% |  |
| Turtle | creature | water | rare | 48.0% | 47.1% |  |
| Minnows | creature | water | uncommon | 48.0% | 48.8% |  |
| Fire + Food | resource | fire / food | uncommon | 47.9% | - |  |
| Blob | creature | food | rare | 47.9% | 44.2% |  |
| Swamp Monster | creature | water / food | rare | 47.9% | 47.0% |  |
| Magma Golem | creature | fire | rare | 47.9% | 44.1% |  |
| Restore | effect | no type | common | 47.8% | - |  |
| Ice Armor | enchantment | water | uncommon | 47.7% | 44.0% |  |
| Storm Cloud | creature | water / electric | rare | 47.7% | 47.1% |  |
| Banner | enchantment | no type | uncommon | 47.7% | 40.2% |  |
| Obsidian Skin | enchantment | fire | uncommon | 47.6% | 37.8% |  |
| Volcano | effect | fire | rare | 47.4% | 42.8% |  |
| Phoenix | creature | fire | rare | 47.3% | 42.6% |  |
| Fire or Food | resource | fire / food | uncommon | 47.3% | - |  |
| Catapult | creature | no type | rare | 47.2% | 43.7% |  |
| Fire Flower | creature | food / fire | rare | 47.2% | 46.0% |  |
| Chili Pepper | creature | fire / food | uncommon | 47.2% | 47.4% |  |
| Liquid Skin | enchantment | water | uncommon | 47.2% | 46.8% |  |
| Water or Electric | resource | water / electric | uncommon | 46.9% | - |  |
| Flare Squid | creature | water / electric | rare | 46.3% | 46.9% |  |
| Fire Ants | creature | fire | uncommon | 46.2% | 45.2% | weak |
| Necromancer | creature | no type | rare | 45.3% | 39.3% | weak |
