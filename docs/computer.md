# Computer opponent

The code is in `server/src/ai/`.

The AI uses `legalActions` and receives the same restricted view as a human, so it can't see your hand.

| Level | Behaviour |
|---|---|
| Easy | Picks randomly among reasonable actions |
| Normal | Tries each legal action and picks the best-scoring result |
| Hard | Plays the 6 best actions out for 10 more actions by both sides, against up to 6 different guesses of your hidden cards |

- Score: king HP, creature value (HP, damage, enchantments, and what it does by itself), distance to the enemy king, threats to its own king, usable resources, hand size.
- It draws when no action improves its position.
- It uses a shield when that saves a creature or a significant share of king HP.
- Measured over simulated games with starter decks: Normal beat Easy in 60 of 60, and Hard beat Normal in 53 of 60. Repeat with `npm run simulate -- hard normal 60`.
- The player chooses its deck, whatever the level: a random starter, or one of the `STRONG_DECKS` (`shared/src/decks.ts`): fire, water, food, electric, fire + water, fire + food or water + electric, and one of each type with cards that act by themselves (Embers, Reef, Hive, Machines). A win against a strong deck pays more ([economy.md](economy.md)).
- The strong decks win about 64% of games against the starters when Normal plays both sides (`npm run simulate -- normal normal 1000 hard`). Against each other they win 39% (Reef) to 64% (food) overall. They have 12-14 resources instead of 18, because only a few are drawn. Pairs of types that are left out did worse in the search that found the decks.
- Its search has a time limit and runs in a worker thread, so it can't stall other matches. A short delay makes its turns readable.

- It doesn't plan around untapping, so it never plays Untap, Restore or Power Surge.

`npm run balance` plays Normal against itself with many decks and writes [balance_report.md](balance_report.md), which shows how often each card wins.
