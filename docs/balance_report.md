# Balance report

Made by `npm run balance -- 6000`: the Normal computer against itself, 6000 games with random two-type decks and 2000 with starter decks. It shows how the computer does with each card. People may find uses for a card that it doesn't, so treat this as a list of cards to look at, not as a verdict.

## Matches

| | Random decks | Starter decks |
|---|---|---|
| Rounds | 9.5 | 9.2 |
| Actions | 81.4 | 84.0 |
| Player with the first turn wins | 49.7% | 50.5% |
| Player who is more often first to draw wins | 31.0% | 30.5% |

Being first to draw goes with losing, but that doesn't show that it causes it: a player with nothing left to do draws first.

0 games were stopped without a winner after 3,000 actions.

## Starter decks

How often the deck on the left wins.

| Deck | against fire | against water | against food | against electric | All |
|---|---|---|---|---|---|
| fire | - | 50.8% | 43.2% | 48.4% | 47.4% |
| water | 49.2% | - | 45.2% | 50.4% | 48.2% |
| food | 56.8% | 54.8% | - | 54.5% | 55.4% |
| electric | 51.6% | 49.6% | 45.5% | - | 48.9% |

## Cards

"In deck" is how often a deck with the card wins; an average card is at 50%. "When played" is higher for most cards that take a while to afford, because longer games are won more often by whoever got to play them. Cards are marked when the difference is at least 3 points and clearly more than luck.

| Card | Kind | Type | Rarity | In deck | When played | |
|---|---|---|---|---|---|---|
| Flare Squid | creature | water / electric | rare | 54.5% | 56.9% |  |
| Lava Lump | creature | fire | uncommon | 53.9% | 58.5% | strong |
| Flash Bomb | creature | fire | rare | 53.9% | 56.9% | strong |
| Flaming Sword | instant | fire | uncommon | 53.8% | 61.0% | strong |
| Fire Worm | creature | fire | rare | 53.5% | 55.3% | strong |
| Fire Ball | creature | fire | common | 53.3% | 52.7% | strong |
| Zap | instant | electric | uncommon | 53.1% | 60.5% |  |
| Phoenix | creature | fire | rare | 53.1% | 55.1% | strong |
| Fire x2 | resource | fire | uncommon | 52.9% | 56.7% |  |
| Soldier | creature | no type | uncommon | 52.6% | 56.7% |  |
| Obsidian Skin | enchantment | fire | uncommon | 52.6% | 49.9% |  |
| Candle | creature | fire | common | 52.3% | 53.6% |  |
| Burning Cheese | creature | fire / electric | rare | 52.1% | 54.8% |  |
| Barracuda | creature | water | rare | 52.0% | 54.1% |  |
| Splash | instant | water | uncommon | 51.8% | 56.9% |  |
| Campfire | creature | fire | common | 51.8% | 52.2% |  |
| Energy Shield | instant | electric | uncommon | 51.7% | 47.3% |  |
| Fencer | creature | no type | uncommon | 51.6% | 55.2% |  |
| Live Wire | creature | electric | uncommon | 51.6% | 54.1% |  |
| Fire Shield | instant | fire | uncommon | 51.4% | 47.6% |  |
| Electric or Fire | resource | electric / fire | uncommon | 51.1% | 54.7% |  |
| Resistance Skin | enchantment | electric | uncommon | 51.1% | 49.1% |  |
| Trout | creature | water | common | 51.0% | 51.7% |  |
| Water x2 | resource | water | uncommon | 50.9% | 54.0% |  |
| Fire Bomb | effect | fire | rare | 50.9% | 47.3% |  |
| Fizz Blizz | enchantment | no type | common | 50.9% | - |  |
| Electric x2 | resource | electric | uncommon | 50.9% | 53.7% |  |
| Dry | enchantment | no type | common | 50.9% | - |  |
| Light Bulb | creature | electric | rare | 50.8% | 51.8% |  |
| Twinkle | creature | electric | common | 50.7% | 51.6% |  |
| Grunt | creature | no type | common | 50.7% | 50.5% |  |
| Water Shield | instant | water | uncommon | 50.6% | 46.3% |  |
| Shield | instant | no type | uncommon | 50.4% | 46.1% |  |
| The Spy | creature | water | uncommon | 50.4% | 50.3% |  |
| Liquid Skin | enchantment | water | uncommon | 50.4% | 47.5% |  |
| Tentacular | creature | electric | rare | 50.1% | 53.2% |  |
| Boost | effect | no type | common | 50.1% | - |  |
| Spark | creature | electric | common | 50.1% | 51.0% |  |
| Heal | enchantment | no type | common | 50.0% | - |  |
| Worker | creature | no type | uncommon | 50.0% | 50.6% |  |
| Wet | enchantment | no type | common | 50.0% | - |  |
| Untap | effect | no type | common | 50.0% | - |  |
| Fire Flower | creature | food / fire | rare | 49.9% | 49.4% |  |
| Rock Skin | enchantment | no type | uncommon | 49.9% | 48.6% |  |
| Minnows | creature | water | uncommon | 49.9% | 49.0% |  |
| Electric + Fire | resource | electric / fire | uncommon | 49.8% | 49.9% |  |
| Napalm | enchantment | no type | common | 49.8% | - |  |
| Sprint | enchantment | no type | uncommon | 49.7% | - |  |
| Salvage | effect | no type | uncommon | 49.7% | - |  |
| Electric Eel | creature | electric | common | 49.6% | 51.5% |  |
| Dace | creature | water | common | 49.6% | 49.5% |  |
| Mackerel | creature | water | uncommon | 49.6% | 49.5% |  |
| Wizard Thief | creature | no type | rare | 49.4% | 50.0% |  |
| Swap | effect | no type | rare | 49.4% | 49.6% |  |
| Drip | enchantment | no type | common | 49.2% | 48.1% |  |
| Blob | creature | food | rare | 48.7% | 52.7% |  |
| Restore | effect | no type | common | 48.6% | - |  |
| Block | enchantment | no type | common | 48.5% | - |  |
| Shock | enchantment | no type | common | 48.4% | - |  |
| Leaf Shield | instant | food | uncommon | 48.2% | 45.1% |  |
| Catapult | creature | no type | rare | 47.9% | 44.0% |  |
| Rot | instant | food | uncommon | 47.9% | 55.6% |  |
| Fox | creature | food | common | 47.4% | 48.0% |  |
| Lightning | creature | electric | rare | 47.4% | 47.8% |  |
| Food x2 | resource | food | uncommon | 47.3% | 50.0% |  |
| Bark Skin | enchantment | food | uncommon | 47.0% | 47.2% |  |
| Tree | creature | food | rare | 47.0% | 48.7% | weak |
| Chompy | creature | food | common | 46.9% | 46.8% | weak |
| Princess | creature | food | rare | 46.4% | 45.8% | weak |
| Furry | creature | food | common | 46.2% | 47.0% | weak |
| Leech | creature | food | uncommon | 45.4% | 47.4% | weak |
| Parasite | creature | food | common | 45.3% | 44.3% | weak |
| Spy Bush | creature | food | uncommon | 45.3% | 47.1% | weak |
| Water + Food | resource | water / food | uncommon | 43.0% | 44.7% | weak |
| Water or Food | resource | water / food | uncommon | 41.8% | 41.5% | weak |
