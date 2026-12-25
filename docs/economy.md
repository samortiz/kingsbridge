# Coins and cards

All numbers are in `shared/src/economy.ts`.

| Event | Coins |
|---|---|
| Win against a person | 100 |
| Loss against a person | 40 |
| Win against AI with a starter deck (easy / normal / hard) | 30 / 50 / 80 |
| Win against AI with a strong deck (easy / normal / hard) | 40 / 70 / 110 |
| First win against each [ladder](ladder.md) opponent, by tier | 50 / 100 / 175 / 275 / 750 |
| Loss against AI | 15 |
| Draw | 50 |

- A match that someone gives up or leaves before round 3 pays nobody, so two friends can't farm coins by conceding.
- Walking away or running out of time never pays the loser.
- Pack: 100 coins for 5 cards: 3 common, 1 common or uncommon, 1 uncommon or rare.
- Starter deck of another type: 600 coins, about a third of what its cards cost. Only for types the player has at most 5 cards of, counting every copy of cards that cost or give that type. The player gets the cards they don't have yet, and the deck is saved ready to play. The price is more than all of a deck's cards sell for, so nobody can earn by it.
- Specific cards: common 40, uncommon 100, rare 250.
- Rarity starts from cost: 0-1 pips common, 2 uncommon, 3+ rare. Special resources are uncommon.
- Extra copies beyond 3 become coins at a quarter of the card price.
- Players can sell cards for that price too. After the sale, at least one of their saved decks must still be complete. Other decks that lose a card stay saved as unfinished, and the player is warned first. The rule goes by saved decks, because 40 free basic resources would also be a legal deck.
- Basic resources are free and unlimited, so the shop doesn't list them.
- New players start with 0 coins and the starter deck they choose ([cards.md](cards.md#starter-decks)).
- A player can keep up to 30 decks. Unfinished ones can be saved, but not played.
