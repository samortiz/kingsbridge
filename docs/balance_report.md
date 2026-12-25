# Balance report

Made by `npm run balance -- 6000`: the Normal computer against itself, 6000 games with random two-type decks and 2000 with starter decks. It shows how the computer does with each card. People may find uses for a card that it doesn't, so treat this as a list of cards to look at, not as a verdict.

## Matches

| | Random decks | Starter decks |
|---|---|---|
| Rounds | 7.8 | 5.7 |
| Actions | 63.2 | 44.4 |
| Player with the first turn wins | 50.7% | 51.4% |
| Player who is more often first to draw wins | 37.9% | 43.6% |

Being first to draw goes with losing, but that doesn't show that it causes it: a player with nothing left to do draws first.

0 games were stopped without a winner after 3,000 actions.

## Starter decks

How often the deck on the left wins.

| Deck | against fire | against water | against food | against electric | All |
|---|---|---|---|---|---|
| fire | - | 51.6% | 51.8% | 60.9% | 54.8% |
| water | 48.4% | - | 46.8% | 46.9% | 47.4% |
| food | 48.2% | 53.2% | - | 50.0% | 50.5% |
| electric | 39.1% | 53.1% | 50.0% | - | 47.1% |

## Cards

"In deck" is how often a deck with the card wins; an average card is at 50%. "When played" is higher for most cards that take a while to afford, because longer games are won more often by whoever got to play them. Cards are marked when the difference is at least 3 points and clearly more than luck.

| Card | Kind | Type | Rarity | In deck | When played | |
|---|---|---|---|---|---|---|
| Steam Engine | creature | fire / water | rare | 57.2% | 60.1% | strong |
| Force Field | instant | electric | rare | 54.9% | 53.7% | strong |
| Zap | instant | electric | uncommon | 54.6% | 67.2% | strong |
| Twinkle | creature | electric | common | 54.5% | 58.0% | strong |
| Overgrowth | instant | food | rare | 54.3% | 53.4% | strong |
| Thunderbird | creature | electric | rare | 54.3% | 56.0% | strong |
| Whale | creature | water | rare | 53.8% | 57.2% | strong |
| Soldier | creature | no type | uncommon | 53.6% | 56.8% | strong |
| Potato Battery | creature | food / electric | uncommon | 53.5% | 58.5% |  |
| Water Shield | instant | water | uncommon | 53.3% | 51.4% |  |
| Firefly | creature | electric | common | 53.2% | 56.2% |  |
| Static | instant | electric | common | 53.2% | 61.8% |  |
| Energy Shield | instant | electric | uncommon | 53.1% | 52.1% |  |
| Flaming Sword | instant | fire | uncommon | 53.0% | 67.6% |  |
| Kindle | instant | fire | common | 53.0% | 62.9% |  |
| Trout | creature | water | common | 52.7% | 57.7% |  |
| Robo Chicken | creature | food / electric | rare | 52.6% | 54.7% |  |
| Plasma Ball | creature | fire / electric | rare | 52.6% | 54.1% |  |
| Sneak Attack | instant | no type | uncommon | 52.3% | 55.6% |  |
| Splash | instant | water | uncommon | 52.2% | 67.7% |  |
| Candle | creature | fire | common | 52.2% | 55.2% |  |
| Spark | creature | electric | common | 52.0% | 52.8% |  |
| Grunt | creature | no type | common | 52.0% | 54.5% |  |
| Battery | creature | electric | common | 51.9% | 55.4% |  |
| Food + Electric | resource | food / electric | uncommon | 51.8% | - |  |
| Garden | effect | food | uncommon | 51.6% | 52.7% |  |
| Harvest | effect | food | uncommon | 51.6% | 51.3% |  |
| Furry | creature | food | common | 51.5% | 54.1% |  |
| Boost | effect | no type | common | 51.5% | 51.7% |  |
| Lightning Strike | effect | electric | uncommon | 51.5% | 50.0% |  |
| Shield | instant | no type | uncommon | 51.5% | 48.9% |  |
| Rat | creature | no type | common | 51.5% | 53.0% |  |
| Dodge | instant | no type | common | 51.4% | 50.1% |  |
| Rot | instant | food | uncommon | 51.4% | 64.7% |  |
| Electric x2 | resource | electric | uncommon | 51.4% | - |  |
| Electric + Fire | resource | electric / fire | uncommon | 51.4% | - |  |
| Tesla Coil | creature | electric | rare | 51.3% | 50.5% |  |
| Tidal Force | instant | water | rare | 51.3% | 72.7% |  |
| Electric Eel | creature | electric | common | 51.3% | 55.2% |  |
| Chompy | creature | food | common | 51.2% | 53.9% |  |
| Fire or Water | resource | fire / water | uncommon | 51.2% | - |  |
| Vitamins | instant | food | common | 51.1% | 59.5% |  |
| Mushroom | creature | food | common | 51.1% | 54.3% |  |
| Leaf Shield | instant | food | uncommon | 51.1% | 49.6% |  |
| Fencer | creature | no type | uncommon | 51.0% | 53.5% |  |
| The Spy | creature | water | uncommon | 51.0% | 51.6% |  |
| Pickpocket | effect | no type | uncommon | 51.0% | 46.5% |  |
| Inferno | instant | fire | rare | 50.9% | 69.8% |  |
| Salamander | creature | fire | uncommon | 50.9% | 51.1% |  |
| Generator | creature | electric | rare | 50.8% | 51.9% |  |
| Jellyfish | creature | water | uncommon | 50.8% | 51.6% |  |
| Overcharge | effect | electric | common | 50.8% | 53.1% |  |
| Fire Ball | creature | fire | common | 50.8% | 52.7% |  |
| Dace | creature | water | common | 50.8% | 54.4% |  |
| Rock Skin | enchantment | no type | uncommon | 50.8% | 43.3% |  |
| Fire + Water | resource | fire / water | uncommon | 50.7% | - |  |
| Robot | creature | electric | uncommon | 50.7% | 52.0% |  |
| Rabbit | creature | food | uncommon | 50.6% | 51.4% |  |
| Beehive | creature | food | rare | 50.6% | 50.4% |  |
| Ember Cat | creature | fire | common | 50.6% | 52.4% |  |
| Shark | creature | water | rare | 50.5% | 49.5% |  |
| Electric or Fire | resource | electric / fire | uncommon | 50.5% | - |  |
| Water x2 | resource | water | uncommon | 50.5% | - |  |
| Knight | creature | no type | rare | 50.5% | 52.3% |  |
| Power Surge | effect | electric | uncommon | 50.4% | - |  |
| Fire x2 | resource | fire | uncommon | 50.4% | - |  |
| Resistance Skin | enchantment | electric | uncommon | 50.4% | 47.8% |  |
| Tentacular | creature | electric | rare | 50.4% | 50.4% |  |
| Drummer | creature | no type | uncommon | 50.4% | 50.8% |  |
| Tea Kettle | creature | fire / water | uncommon | 50.4% | 48.4% |  |
| Bubble | instant | water | common | 50.2% | 48.2% |  |
| Fox | creature | food | common | 50.2% | 52.5% |  |
| Frog | creature | water | uncommon | 50.1% | 51.3% |  |
| Food or Electric | resource | food / electric | uncommon | 50.1% | - |  |
| Block | enchantment | no type | common | 50.1% | - |  |
| Water + Electric | resource | water / electric | uncommon | 50.1% | - |  |
| Campfire | creature | fire | common | 50.0% | 51.7% |  |
| Shrimp | creature | water | common | 50.0% | 48.6% |  |
| Light Bulb | creature | electric | rare | 49.9% | 50.0% |  |
| Matchstick | creature | fire | common | 49.9% | 51.9% |  |
| Mackerel | creature | water | uncommon | 49.9% | 50.7% |  |
| Volcano | effect | fire | rare | 49.9% | 45.8% |  |
| Crab | creature | water | common | 49.9% | 48.4% |  |
| Restore | effect | no type | common | 49.8% | - |  |
| Lava Lump | creature | fire | uncommon | 49.8% | 50.5% |  |
| Burning Cheese | creature | fire / electric | rare | 49.7% | 49.9% |  |
| Swap | effect | no type | rare | 49.6% | 51.3% |  |
| Toaster | creature | electric | uncommon | 49.6% | 51.1% |  |
| Booby Trap | enchantment | no type | common | 49.6% | 48.8% |  |
| Worker | creature | no type | uncommon | 49.5% | 50.2% |  |
| Hedgehog | creature | food | uncommon | 49.5% | 49.4% |  |
| Magnet | creature | electric | uncommon | 49.5% | 50.9% |  |
| Food x2 | resource | food | uncommon | 49.5% | - |  |
| Fire Bomb | effect | fire | rare | 49.4% | 43.5% |  |
| Turtle | creature | water | rare | 49.4% | 46.4% |  |
| Untap | effect | no type | common | 49.3% | - |  |
| Napalm | enchantment | no type | common | 49.3% | - |  |
| Flash Bomb | creature | fire | rare | 49.3% | 49.4% |  |
| Princess | creature | food | rare | 49.3% | 48.2% |  |
| Seahorse | creature | water | uncommon | 49.3% | 49.6% |  |
| Live Wire | creature | electric | uncommon | 49.3% | 51.4% |  |
| Rain | effect | water | common | 49.3% | 54.6% |  |
| Water or Electric | resource | water / electric | uncommon | 49.3% | - |  |
| Fishing | effect | water | uncommon | 49.2% | 40.4% |  |
| Parasite | creature | food | common | 49.2% | 49.9% |  |
| Fire Shield | instant | fire | uncommon | 49.2% | 47.1% |  |
| Magma Golem | creature | fire | rare | 49.2% | 46.7% |  |
| Wet | enchantment | no type | common | 49.2% | - |  |
| Banner | enchantment | no type | uncommon | 49.1% | 40.3% |  |
| Flare Squid | creature | water / electric | rare | 49.1% | 48.4% |  |
| Water + Food | resource | water / food | uncommon | 49.0% | - |  |
| Drip | enchantment | no type | common | 49.0% | 49.9% |  |
| Dragon | creature | fire | rare | 48.9% | 49.2% |  |
| Phoenix | creature | fire | rare | 48.9% | 45.7% |  |
| Heal | enchantment | no type | common | 48.7% | - |  |
| Smoke Imp | creature | fire | uncommon | 48.7% | 49.2% |  |
| Fire Worm | creature | fire | rare | 48.6% | 48.0% |  |
| Water Lily | creature | water / food | uncommon | 48.6% | 48.7% |  |
| Spy Bush | creature | food | uncommon | 48.6% | 48.6% |  |
| Fire Ants | creature | fire | uncommon | 48.6% | 48.3% |  |
| Wizard Thief | creature | no type | rare | 48.5% | 48.0% |  |
| Bark Skin | enchantment | food | uncommon | 48.5% | 46.7% |  |
| Fire Cloak | enchantment | fire | common | 48.5% | 41.1% |  |
| Vine Whip | enchantment | food | common | 48.5% | 47.7% |  |
| Torch Bearer | creature | fire | rare | 48.4% | 49.0% |  |
| Fireworks | effect | fire | uncommon | 48.4% | 39.8% |  |
| Sprint | enchantment | no type | uncommon | 48.3% | 49.0% |  |
| Minnows | creature | water | uncommon | 48.2% | 48.7% |  |
| Fizz Blizz | enchantment | no type | common | 48.2% | - |  |
| Water or Food | resource | water / food | uncommon | 48.2% | - |  |
| Octopus | creature | water | rare | 48.2% | 46.1% |  |
| Bear | creature | food | rare | 48.1% | 47.8% |  |
| Salvage | effect | no type | uncommon | 48.1% | - |  |
| Barracuda | creature | water | rare | 47.9% | 47.7% |  |
| Liquid Skin | enchantment | water | uncommon | 47.8% | 43.3% |  |
| Turbo | enchantment | electric | common | 47.6% | 45.2% |  |
| Shock | enchantment | no type | common | 47.5% | - |  |
| Catapult | creature | no type | rare | 47.4% | 44.1% |  |
| Flood | effect | water | rare | 47.4% | 36.4% |  |
| Dry | enchantment | no type | common | 47.2% | - |  |
| Chili Pepper | creature | fire / food | uncommon | 47.2% | 53.3% |  |
| Bee | creature | food | common | 47.2% | 48.7% |  |
| Obsidian Skin | enchantment | fire | uncommon | 47.1% | 38.8% |  |
| Lightning | creature | electric | rare | 47.1% | 45.4% |  |
| Leech | creature | food | uncommon | 46.8% | 46.2% |  |
| Ice Armor | enchantment | water | uncommon | 46.8% | 40.4% |  |
| Picnic | effect | food | uncommon | 46.8% | 49.2% |  |
| Fire + Food | resource | fire / food | uncommon | 46.5% | - |  |
| Moss | enchantment | food | common | 46.2% | 43.4% |  |
| Storm Cloud | creature | water / electric | rare | 45.7% | 42.9% |  |
| Tree | creature | food | rare | 45.1% | 42.1% | weak |
| Blob | creature | food | rare | 44.9% | 43.1% | weak |
| Fire or Food | resource | fire / food | uncommon | 44.8% | - | weak |
| Swamp Monster | creature | water / food | rare | 44.7% | 44.0% |  |
| Fire Flower | creature | food / fire | rare | 43.5% | 45.1% | weak |
