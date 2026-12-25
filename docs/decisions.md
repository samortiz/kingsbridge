# Decisions

Why the game is the way it is, where the paper cards and the original idea left a choice. Settled on 2026-12-23 and 2026-12-24.

## Different from the paper game

| Topic | Decision |
|---|---|
| Drip | 3 damage; the paper card says 5, which is too much for its cost |
| Mackerel's Bite | Water damage; untyped on the paper card |
| Fox | Its attacks had no names, and got Nip and Pounce |
| Boost (the effect card) | Draws 2 cards; the paper card says 1, which only replaced itself and cost a turn |
| Boost instants | Can be added to a king's attack too; the paper cards say "creature's attack" |
| Steal Enchantment | Reaches the whole board |
| Electric x2 | Added; it isn't among the photographed cards |
| Lightning | Spelled "Lighting" on the paper card |
| Draw rule | The original idea gave both 2 cards and 1 card for 4 tapped resources. 4 gives 2, and 5 or more gives 1 |

## Cards made for the digital game

| Question | Decision |
|---|---|
| How many? | 82, about as many as there were, spread evenly over the types and from weak to strong |
| What may they do? | Also things that only a computer keeps track of easily: summoning, groups, luck, and effects that happen by themselves |
| The paper cards | Not changed |
| Do groups and random strikes hit kings? | No. Only an attack can hit a king |

## Rules

| Question | Decision |
|---|---|
| King | 20 HP. 1 damage per resource, as often as you like. HP is `KING_HP` in `shared/src/engine/rules.ts` |
| When are instants played? | Only in answer to an attack. The game pauses only for a player who has a useful one that they can pay for |
| Does pausing reveal that someone has an instant? | Yes, and that is accepted |
| Do shields played after drawing lower the draw? | No, the count is fixed when you draw |
| Can the Fencer lunge past other creatures? | No, a creature in between blocks it, yours or the enemy's |
| How often do black reductions apply? | Once per attack |
| Can shields protect a king? | Yes |
| Can instants answer Napalm burn or Infect? | No |
| Do Bomb and Explode hit your own king? | Yes, if it is in range |
| How often can the Phoenix be raised? | Any number of times |
| Does a miss still cost everything? | Yes, HP and life too |
| Does Napalm burn kings at the end of the round? | Yes |
| River and bridges | Decoration only |

## Online play

| Question | Decision |
|---|---|
| Time limits | 1 minute a turn, 10 seconds to answer an attack, 20 seconds for Raise and Salvage |
| Coming back after losing the connection | Within 3 minutes. If both stay away, nobody wins |
| Playing online without an account | Not possible. Playing on one screen needs none |
| Signing up | Open to anyone, unless `INVITE_CODE` is set |
| Forgotten passwords | Whoever runs the server sets a new one. There is no email address to send anything to |
| Running all the time at a fixed address | No, only when someone wants to play. [hosting.md](hosting.md) explains how to do it anyway |
| Rematch | Both agree, with the same decks |

## Coins, decks and the computer

| Question | Decision |
|---|---|
| Coins for new players | None |
| Giving up before round 3 | Pays nobody |
| Selling cards | For a quarter of the price, if a complete deck is left. At half, packs would earn more than they cost |
| Unfinished decks | Can be saved, but not played |
| Easy computer | Stays weak, so that beginners can win |
| The computer's deck | The player chooses at every level: a random starter, or a stronger deck |
| Coins against the computer | More for a harder level and for a stronger deck |

## Drawings

| Question | Decision |
|---|---|
| Resource cards | Keep their symbols instead of drawings |
| Drawings of the other cards | SVG in a serious style with dark outlines and shading, chosen on 2026-12-24. They were first redrawn like the paper cards, which looked too childish |
| Tapping a card you can't use on a phone | Opens it, because a finger can't point at a card to read it |

## To watch

- **The starter decks are even for the computer, not yet for people.** They were changed until each won about 43-57% against each other one with Normal playing ([balance_report.md](balance_report.md)). With Hard playing there are fewer games to go by: totals of 46-53%, and fire may have an edge over water. Try them with people.
- **The king's attack is efficient.** 5 resources kill most small creatures next to the king, and a boost makes it stronger still.
- **Four enemies next to a king stop new creatures.** The king's attack helps to clear them. All 8,000 simulated games ended with a winner or a draw.
- **Drawing first gives the first turn of the next round,** which could reward waiting. Simulations don't show it: whoever is more often first to draw wins only about 3 in 10 games.
- **10 seconds to answer an attack** may be short on a phone.

## Not tried yet

- A match with someone outside the network, through the tunnel.
- A real phone or tablet. Only their screen sizes, touch and browser engines were tested.
