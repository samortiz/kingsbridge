# Balance report

Made by `npm run balance -- 6000`: the Normal computer against itself, 6000 games with random two-type decks and 2000 with starter decks. It shows how the computer does with each card. People may find uses for a card that it doesn't, so treat this as a list of cards to look at, not as a verdict.

## Matches

| | Random decks | Starter decks |
|---|---|---|
| Rounds | 9.2 | 10.6 |
| Actions | 79.4 | 93.6 |
| Player with the first turn wins | 49.6% | 51.5% |
| Player who is more often first to draw wins | 31.5% | 27.9% |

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
| Flash Bomb | creature | fire | rare | 54.3% | 57.7% | strong |
| Lava Lump | creature | fire | uncommon | 54.0% | 58.4% | strong |
| Flaming Sword | instant | fire | uncommon | 53.7% | 61.3% | strong |
| Fire Worm | creature | fire | rare | 53.7% | 55.2% | strong |
| Flare Squid | creature | water / electric | rare | 53.4% | 55.2% |  |
| Fire Ball | creature | fire | common | 53.1% | 53.1% | strong |
| Fire x2 | resource | fire | uncommon | 53.0% | 57.1% |  |
| Soldier | creature | no type | uncommon | 52.5% | 56.5% |  |
| Fencer | creature | no type | uncommon | 52.5% | 57.5% |  |
| Phoenix | creature | fire | rare | 52.5% | 54.0% |  |
| Zap | instant | electric | uncommon | 52.4% | 58.7% |  |
| Obsidian Skin | enchantment | fire | uncommon | 52.2% | 49.2% |  |
| Candle | creature | fire | common | 52.1% | 53.7% |  |
| Burning Cheese | creature | fire / electric | rare | 52.0% | 55.3% |  |
| Fire Shield | instant | fire | uncommon | 51.9% | 48.5% |  |
| Campfire | creature | fire | common | 51.8% | 52.1% |  |
| Fizz Blizz | enchantment | no type | common | 51.5% | - |  |
| Trout | creature | water | common | 51.4% | 52.7% |  |
| Barracuda | creature | water | rare | 51.4% | 53.8% |  |
| Splash | instant | water | uncommon | 51.2% | 56.2% |  |
| Live Wire | creature | electric | uncommon | 51.2% | 53.4% |  |
| Dry | enchantment | no type | common | 51.0% | - |  |
| Water x2 | resource | water | uncommon | 50.8% | 53.7% |  |
| Fire Bomb | effect | fire | rare | 50.8% | 46.5% |  |
| Electric x2 | resource | electric | uncommon | 50.5% | 52.9% |  |
| Electric or Fire | resource | electric / fire | uncommon | 50.5% | 54.1% |  |
| Energy Shield | instant | electric | uncommon | 50.5% | 45.8% |  |
| Fire Flower | creature | food / fire | rare | 50.3% | 50.7% |  |
| Grunt | creature | no type | common | 50.3% | 49.6% |  |
| Water Shield | instant | water | uncommon | 50.3% | 45.9% |  |
| Resistance Skin | enchantment | electric | uncommon | 50.3% | 49.2% |  |
| Light Bulb | creature | electric | rare | 50.2% | 50.8% |  |
| Liquid Skin | enchantment | water | uncommon | 50.2% | 48.2% |  |
| Dace | creature | water | common | 50.2% | 50.2% |  |
| Heal | enchantment | no type | common | 50.1% | - |  |
| The Spy | creature | water | uncommon | 50.1% | 49.4% |  |
| Boost | effect | no type | common | 50.1% | - |  |
| Rock Skin | enchantment | no type | uncommon | 49.9% | 49.3% |  |
| Shield | instant | no type | uncommon | 49.9% | 45.5% |  |
| Wet | enchantment | no type | common | 49.9% | - |  |
| Sprint | enchantment | no type | uncommon | 49.9% | - |  |
| Twinkle | creature | electric | common | 49.8% | 50.8% |  |
| Spark | creature | electric | common | 49.8% | 50.8% |  |
| Swap | effect | no type | rare | 49.8% | 49.4% |  |
| Wizard Thief | creature | no type | rare | 49.8% | 50.1% |  |
| Worker | creature | no type | uncommon | 49.7% | 50.5% |  |
| Salvage | effect | no type | uncommon | 49.7% | - |  |
| Minnows | creature | water | uncommon | 49.7% | 48.8% |  |
| Electric + Fire | resource | electric / fire | uncommon | 49.7% | 50.1% |  |
| Untap | effect | no type | common | 49.6% | - |  |
| Napalm | enchantment | no type | common | 49.6% | - |  |
| Mackerel | creature | water | uncommon | 49.5% | 49.5% |  |
| Electric Eel | creature | electric | common | 49.3% | 51.4% |  |
| Tentacular | creature | electric | rare | 49.2% | 52.0% |  |
| Blob | creature | food | rare | 49.1% | 53.0% |  |
| Restore | effect | no type | common | 49.1% | - |  |
| Drip | enchantment | no type | common | 48.9% | 50.2% |  |
| Shock | enchantment | no type | common | 48.9% | - |  |
| Rot | instant | food | uncommon | 48.8% | 57.0% |  |
| Leaf Shield | instant | food | uncommon | 48.7% | 45.6% |  |
| Block | enchantment | no type | common | 48.6% | - |  |
| Fox | creature | food | common | 48.0% | 48.9% |  |
| Chompy | creature | food | common | 47.7% | 47.9% |  |
| Catapult | creature | no type | rare | 47.7% | 43.8% |  |
| Food x2 | resource | food | uncommon | 47.7% | 50.4% |  |
| Lightning | creature | electric | rare | 47.5% | 47.0% |  |
| Bark Skin | enchantment | food | uncommon | 47.0% | 48.0% |  |
| Tree | creature | food | rare | 47.0% | 48.4% | weak |
| Princess | creature | food | rare | 46.7% | 45.5% | weak |
| Furry | creature | food | common | 46.4% | 46.9% | weak |
| Parasite | creature | food | common | 45.8% | 44.3% | weak |
| Spy Bush | creature | food | uncommon | 45.6% | 47.4% | weak |
| Leech | creature | food | uncommon | 45.6% | 47.2% | weak |
| Water + Food | resource | water / food | uncommon | 43.6% | 45.2% | weak |
| Water or Food | resource | water / food | uncommon | 42.0% | 42.0% | weak |
