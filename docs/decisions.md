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
| Resources | A pile of their own. One enters play every round by itself, two in round 1 |
| Draw rule | 5 cards to start, then 1 a round in rounds 1-2, 2 in rounds 3-4 and 3 after that. Tapped resources no longer matter |

## Cards made for the digital game

| Question | Decision |
|---|---|
| How many? | 80 (82 before the skeletons left), about as many as there were, spread evenly over the types and from weak to strong |
| What may they do? | Also things that only a computer keeps track of easily: summoning, groups, luck, and effects that happen by themselves |
| The paper cards | Not changed, except that No Type resources are gone (2026-12-25): basic resources of every type are free, so nobody needs them |
| Undead | None (2026-12-25). Necromancer, Skeleton Army and the Skeletons were removed, and whoever owned them got the full price back |
| Do groups and random strikes hit kings? | No. Only an attack can hit a king |

## Rules

| Question | Decision |
|---|---|
| King | 14 HP (12 until 2026-12-25). 1 damage per resource, as often as you like. HP is in `PACE` in `shared/src/engine/rules.ts` |
| When are instants played? | Only in answer to an attack. The game pauses only for a player who has a useful one that they can pay for |
| Does pausing reveal that someone has an instant? | Yes, and that is accepted |
| Do shields played after drawing lower the draw? | No, the count is fixed when you draw |
| Can the Fencer lunge past other creatures? | No, a creature in between blocks it, yours or the enemy's |
| How often do black reductions apply? | Once per attack |
| Can shields protect a king? | Yes |
| Can kings be healed? | No (2026-12-25). Picnic and Overgrowth heal creatures instead, and Water Lily only heals creatures |
| Can instants answer Napalm burn or Infect? | No |
| Do Bomb and Explode hit your own king? | Yes, if it is in range |
| How often can the Phoenix be raised? | Any number of times |
| Does a miss still cost everything? | Yes, HP and life too |
| Does Napalm burn kings at the end of the round? | Yes |
| River and bridges | Decoration only |
| Confirming | Never without a real choice: play should be smooth and fast, even if a click sometimes does something by accident |
| Targets of creatures | The player always clicks the target of an ability, even if there is only one (2026-12-25) |
| Moving | A click on a card alone never moves it, even if it is the only move. After choosing an ability, a click on a target moves and attacks; the player only picks the space if there are several. A click on an empty space then cancels |
| No moves left | The round ends by itself |

## Pace (on trial since 2026-12-24)

The owner wants matches that speed up steadily and end after 6 rounds on average, mostly within 4-8. The first idea was a king with 15 HP and one resource a round from the start. The computer needed 9-10 rounds for that, so two numbers were changed: 12 HP, and 2 resources in round 1.

| Played by the computer | Rounds on average | Standard deviation | Within 4-8 rounds |
|---|---|---|---|
| Starter decks, Normal | 5.4 | 2.0 | 92% |
| Random decks, Normal | 7.2 | 3.0 | 78% |
| Starter decks, Hard (40 matches) | 6.0 | 1.6 | 93% |
| As first proposed, starter decks | 8.9 | 3.2 | 56% |
| As first proposed, random decks | 10.5 | 5.1 | 39% |

Those were measured with 12 HP. On 2026-12-25 kings stopped healing and No Type resources left, which shortened matches to 4.9 rounds with starter decks and 6.8 with random ones. The owner then raised the king to 14 HP:

| Played by the computer, 14 HP | Rounds on average | Standard deviation | Within 4-8 rounds |
|---|---|---|---|
| Starter decks, Normal | 5.8 | 2.0 | 90% |
| Random decks, Normal | 7.7 | 2.7 | 74% |

- The king's HP changes the length most: each point is about half a round.
- More cards or more resources in later rounds don't shorten matches, because they help the defender as much.

## Online play

| Question | Decision |
|---|---|
| Time limits | 1 minute a turn, 10 seconds to answer an attack, 20 seconds for Raise and Salvage |
| Coming back after losing the connection | Within 3 minutes. If both stay away, nobody wins |
| Playing without an account | Not possible |
| Two players on one screen | Removed on 2026-12-25: everyone plays on their own device |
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
| Moving to another type | A whole starter deck at a discount, only for players with very few cards of that type (2026-12-25). The price of 600 and the limit of 5 cards were not chosen by the owner |
| Starter decks | 14 resources of the 40 cards (2026-12-25). There were 18, but a player sees only about 7 in a match |
| Unfinished decks | Can be saved, but not played |
| Easy computer | Stays weak, so that beginners can win |
| The computer's deck | The player chooses at every level: a random starter, or a stronger deck |
| Ladder | Named opponents with their own decks. One of each basic type comes first, then harder ones, and the coins rise with the difficulty |
| Coins against the computer | More for a harder level and for a stronger deck |

## Drawings

| Question | Decision |
|---|---|
| Resource cards | Keep their symbols instead of drawings |
| Drawings of the other cards | SVG in a serious style with dark outlines and shading, chosen on 2026-12-24. They were first redrawn like the paper cards, which looked too childish |
| Tapping a card you can't use on a phone | Opens it, because a finger can't point at a card to read it |

## To watch

- **The starter decks are even for the computer, not yet for people.** They were changed until each won about 45-55% against each other one with Normal playing. Kings with 14 HP made fire weak (43%); the new decks with 14 resources are even again, at 47-54% ([cards.md](cards.md#starter-decks)). Try them with people.
- **The king's attack is efficient.** 5 resources kill most small creatures next to the king, and a boost makes it stronger still.
- **Few resource cards make a deck stronger.** Only about 7 are drawn in a match, and Fire x2 and its like count double, so a deck with 3 Fire and 3 Fire x2 draws doubles half the time. It won 81% against the starters, and a similar deck with 18 resources 66%. A minimum number of resource cards would stop it. Later measurements with better decks show a smaller effect ([decks.md](decks.md)).
- **Four enemies next to a king stop new creatures.** The king's attack helps to clear them. All simulated games ended with a winner or a draw.
- **Drawing first gives the first turn of the next round,** which could reward waiting. Simulations don't show it: whoever is more often first to draw wins only 4 in 10 games with random decks, and half with starter decks.
- **10 seconds to answer an attack** may be short on a phone.

## Not tried yet

- A match with someone outside the network, through the tunnel.
- A real phone or tablet. Only their screen sizes, touch and browser engines were tested.
