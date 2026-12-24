# Computer opponent

The code is in `server/src/ai/`.

The AI uses `legalActions` and receives the same restricted view as a human, so it can't see your hand.

| Level | Behaviour |
|---|---|
| Easy | Picks randomly among reasonable actions |
| Normal | Tries each legal action and picks the best-scoring result |
| Hard | Plays the 6 best actions out for 10 more actions by both sides, against up to 6 different guesses of your hidden cards |

- Score: king HP, creature value (HP, damage, enchantments), distance to the enemy king, threats to its own king, usable resources, hand size.
- It draws when no action beats the value of the extra cards. This matters because tapping more means drawing fewer.
- It uses a shield when that saves a creature or a significant share of king HP.
- Measured over simulated games with starter decks: Normal beat Easy in 60 of 60, and Hard beat Normal in 57 of 60. Repeat with `npm run simulate -- hard normal 60`.
- Easy and Normal play with a random starter deck. Hard picks one of the decks in `HARD_DECKS` (`shared/src/decks.ts`): fire, water, food, electric, fire + water, fire + food or water + electric. They win 75% of 1,000 games against the starters when Normal plays both sides (`npm run simulate -- normal normal 1000 hard`), and 76% of 336 when Hard does. The other pairs are left out: fire + electric reached 64%, and food + electric and water + food did no better than 59% in the search that found the decks.
- Its search has a time limit and runs in a worker thread, so it can't stall other matches. A short delay makes its turns readable.

`npm run balance` plays Normal against itself with many decks and writes [balance_report.md](balance_report.md), which shows how often each card wins.
