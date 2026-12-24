# Balance report

Made by `npm run balance -- 6000`: the Normal computer against itself, 6000 games with random two-type decks and 2000 with starter decks. It shows how the computer does with each card. People may find uses for a card that it doesn't, so treat this as a list of cards to look at, not as a verdict.

## Matches

| | Random decks | Starter decks |
|---|---|---|
| Rounds | 9.2 | 10.6 |
| Actions | 79.3 | 93.6 |
| Player with the first turn wins | 49.7% | 51.5% |
| Player who is more often first to draw wins | 31.6% | 27.9% |

Being first to draw goes with losing, but that doesn't show that it causes it: a player with nothing left to do draws first.

0 games were stopped without a winner after 3,000 actions.

## Starter decks

How often the deck on the left wins.

| Deck | against fire | against water | against food | against electric | All |
|---|---|---|---|---|---|
| fire | - | 50.4% | 69.6% | 59.8% | 60.1% |
| water | 49.6% | - | 50.8% | 41.7% | 47.5% |
| food | 30.4% | 49.2% | - | 70.2% | 49.5% |
| electric | 40.2% | 58.3% | 29.8% | - | 42.4% |

## Cards

"In deck" is how often a deck with the card wins; an average card is at 50%. "When played" is higher for most cards that take a while to afford, because longer games are won more often by whoever got to play them. Cards are marked when the difference is at least 3 points and clearly more than luck.

| Card | Kind | Type | Rarity | In deck | When played | |
|---|---|---|---|---|---|---|
| Flash Bomb | creature | fire | rare | 54.3% | 57.8% | strong |
| Lava Lump | creature | fire | uncommon | 54.0% | 58.3% | strong |
| Flaming Sword | instant | fire | uncommon | 53.8% | 61.4% | strong |
| Fire Worm | creature | fire | rare | 53.7% | 55.4% | strong |
| Flare Squid | creature | water / electric | rare | 53.6% | 55.3% |  |
| Fire Ball | creature | fire | common | 53.2% | 53.0% | strong |
| Fire x2 | resource | fire | uncommon | 53.0% | 57.0% |  |
| Soldier | creature | no type | uncommon | 52.5% | 56.4% |  |
| Fencer | creature | no type | uncommon | 52.5% | 57.5% |  |
| Phoenix | creature | fire | rare | 52.5% | 53.9% |  |
| Zap | instant | electric | uncommon | 52.4% | 58.7% |  |
| Obsidian Skin | enchantment | fire | uncommon | 52.3% | 49.4% |  |
| Candle | creature | fire | common | 52.1% | 53.7% |  |
| Burning Cheese | creature | fire / electric | rare | 52.1% | 55.1% |  |
| Fire Shield | instant | fire | uncommon | 51.9% | 48.5% |  |
| Campfire | creature | fire | common | 51.7% | 51.7% |  |
| Trout | creature | water | common | 51.6% | 52.7% |  |
| Barracuda | creature | water | rare | 51.5% | 53.9% |  |
| Fizz Blizz | enchantment | no type | common | 51.4% | - |  |
| Splash | instant | water | uncommon | 51.3% | 56.5% |  |
| Live Wire | creature | electric | uncommon | 51.2% | 53.3% |  |
| Dry | enchantment | no type | common | 51.0% | - |  |
| Water x2 | resource | water | uncommon | 50.9% | 53.9% |  |
| Fire Bomb | effect | fire | rare | 50.9% | 47.1% |  |
| Electric or Fire | resource | electric / fire | uncommon | 50.7% | 54.4% |  |
| Energy Shield | instant | electric | uncommon | 50.7% | 46.1% |  |
| Electric x2 | resource | electric | uncommon | 50.6% | 53.0% |  |
| Resistance Skin | enchantment | electric | uncommon | 50.5% | 49.3% |  |
| Grunt | creature | no type | common | 50.3% | 49.7% |  |
| Light Bulb | creature | electric | rare | 50.3% | 50.9% |  |
| Liquid Skin | enchantment | water | uncommon | 50.3% | 48.1% |  |
| Water Shield | instant | water | uncommon | 50.2% | 46.1% |  |
| Dace | creature | water | common | 50.2% | 50.1% |  |
| Boost | effect | no type | common | 50.2% | - |  |
| Heal | enchantment | no type | common | 50.1% | - |  |
| The Spy | creature | water | uncommon | 50.1% | 49.2% |  |
| Spark | creature | electric | common | 50.0% | 51.0% |  |
| Fire Flower | creature | food / fire | rare | 50.0% | 50.1% |  |
| Shield | instant | no type | uncommon | 50.0% | 45.6% |  |
| Wet | enchantment | no type | common | 49.9% | - |  |
| Twinkle | creature | electric | common | 49.8% | 50.9% |  |
| Rock Skin | enchantment | no type | uncommon | 49.8% | 49.5% |  |
| Minnows | creature | water | uncommon | 49.8% | 48.8% |  |
| Untap | effect | no type | common | 49.8% | - |  |
| Sprint | enchantment | no type | uncommon | 49.8% | - |  |
| Worker | creature | no type | uncommon | 49.8% | 50.5% |  |
| Wizard Thief | creature | no type | rare | 49.8% | 50.1% |  |
| Swap | effect | no type | rare | 49.7% | 49.4% |  |
| Salvage | effect | no type | uncommon | 49.7% | - |  |
| Electric + Fire | resource | electric / fire | uncommon | 49.7% | 49.9% |  |
| Napalm | enchantment | no type | common | 49.6% | - |  |
| Electric Eel | creature | electric | common | 49.5% | 51.6% |  |
| Mackerel | creature | water | uncommon | 49.5% | 49.5% |  |
| Tentacular | creature | electric | rare | 49.4% | 52.1% |  |
| Restore | effect | no type | common | 49.1% | - |  |
| Blob | creature | food | rare | 49.0% | 52.9% |  |
| Drip | enchantment | no type | common | 48.9% | 49.8% |  |
| Shock | enchantment | no type | common | 48.8% | - |  |
| Block | enchantment | no type | common | 48.7% | - |  |
| Rot | instant | food | uncommon | 48.6% | 56.9% |  |
| Leaf Shield | instant | food | uncommon | 48.4% | 45.6% |  |
| Fox | creature | food | common | 47.9% | 48.7% |  |
| Catapult | creature | no type | rare | 47.8% | 43.8% |  |
| Chompy | creature | food | common | 47.6% | 47.8% |  |
| Food x2 | resource | food | uncommon | 47.6% | 50.2% |  |
| Lightning | creature | electric | rare | 47.6% | 47.0% |  |
| Bark Skin | enchantment | food | uncommon | 46.9% | 48.3% |  |
| Tree | creature | food | rare | 46.8% | 48.4% | weak |
| Princess | creature | food | rare | 46.5% | 45.2% | weak |
| Furry | creature | food | common | 46.2% | 46.6% | weak |
| Parasite | creature | food | common | 45.6% | 44.1% | weak |
| Spy Bush | creature | food | uncommon | 45.5% | 47.5% | weak |
| Leech | creature | food | uncommon | 45.5% | 47.0% | weak |
| Water + Food | resource | water / food | uncommon | 43.3% | 44.8% | weak |
| Water or Food | resource | water / food | uncommon | 41.9% | 41.9% | weak |
