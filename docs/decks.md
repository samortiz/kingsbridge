# Checking and building decks

`shared/src/deckBuilder.ts` checks decks and makes them. It has no screen of its own: `client/src/components/DeckTools.tsx` shows both on the Decks page. Nothing here is a rule. A deck with other numbers is still legal ([rules.md](rules.md)).

## The best numbers (`IDEAL`)

| Cards | Best | The builder aims for |
|---|---|---|
| Resources | 13-19 | 16 |
| Creatures | 10-17 | 13 |
| Instants, enchantments and effects | 7-17 | 11 |
| Cards that cost 3 or more | up to 7 | 5 |

They come from `npm run decks`, which builds decks of eight type combinations from all cards, changing one number at a time, and lets the Normal computer play them against the starter decks and four strong decks. Measured on 2026-12-24, with about 1,000 to 1,300 matches for each number, so differences under 3 points can be luck:

| Resources | 7 | 10 | 13 | 16 | 19 | 22 |
|---|---|---|---|---|---|---|
| Wins | 67% | 69% | 73% | 73% | 73% | 68% |

| Creatures | 6 | 10 | 13 | 16 | 20 | 24 |
|---|---|---|---|---|---|---|
| Wins | 69% | 75% | 77% | 69% | 58% | 46% |

| Style | balanced | fast | big |
|---|---|---|---|
| Wins | 68% | 67% | 57% |

The numbers for other cards follow from the first two. The limit on expensive cards comes from how the "big" style does; it wasn't measured by itself. This is what works for the computer, and people may play differently.

## The checker (`checkDeck`)

Compares a deck with these numbers, and warns about more than two types, a type that nothing pays for, resources that no card needs, resources that don't match the costs, and many No Type resources. It also offers up to three swaps for stronger cards of the same kind that the player owns. `improveDeck` fixes the numbers and keeps as many of the deck's cards as it can.

## The builder (`buildDeck`)

Takes the player's collection, and optionally one or two types, a style (balanced, fast or big), cards to keep, and the numbers of resources and creatures. Without types it tries all ten combinations. It picks the cards with the best rating, with a limit on expensive ones, and then resources in the proportions that those cards cost, double ones first. If a player owns too few cards of the type that was asked for, it adds a second type and says so.

Ratings are in `shared/src/ratings.ts`: how often random decks with the card win. `npm run balance` writes them together with [balance_report.md](balance_report.md), so run it after changing cards.

Against the starter decks, a deck built from a starter's own cards wins about 52%, and with 5 to 15 packs more about 60%. `improveDeck` brings random decks from 21% to 42%.
