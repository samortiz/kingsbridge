# The ladder

Named computer opponents with their own decks. The list is in `shared/src/ladder.ts`, and the page in `client/src/screens/Ladder.tsx`.

| Tier | Level | First win | Opponents |
|---|---|---|---|
| 1. The Four Gates | Easy | 50 | Cinder (fire), Brook (water), Fern (food), Sparky (electric), with the starter decks |
| 2. The Keepers | Normal | 100 | Coral (Reef), Queen Melissa (Hive), Ash (Embers), Professor Cogs (Machines): one type each, with cards that act by themselves |
| 3. The Alchemists | Hard | 175 | Steamer Sal (fire + water), Stormy Mae (water + electric), Chef Pepper (fire + food) |
| 4. The Champions | Hard | 275 | Sir Oakhart (food), Lady Scorcha (fire), Admiral Tide (water), Baron Voltaire (electric), with the best decks of one type |
| 5. The Throne | Hard | 750 | King Aldric (fire + water), with the strongest deck found |

- Everyone in a tier must be beaten before the next opens. Inside a tier the order is free. The server checks this.
- The full reward is paid once per opponent. Beating them again pays what a win against that level pays on the Play page ([economy.md](economy.md)), so the ladder can't be farmed. A loss pays 15 and can be tried again at once.
- "Play again" after a match keeps the opponent.
- Everything adds up to 2,975 coins.
- Wins are saved by the opponent's `id`. Names, decks and rewards can change freely, but keep the ids. A new opponent in a tier that someone has beaten closes the later tiers for them until they win.

## How hard it is

Matches of the Normal computer as the player, measured on 2026-12-25, with 8 to 32 matches per tier and deck, so these are rough:

| Tier | Wins with a starter deck | Wins with a strong deck |
|---|---|---|
| 1 | 100% | 100% |
| 2 | 28% | 61% |
| 3 | 13% | 11% |
| 4 | 0% | 8% |
| 5 | 0% | 13% |

People have not climbed it yet. If tiers 3 to 5 are too hard, give the third tier the Normal level first.
