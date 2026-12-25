# Rules

Two players each bring a deck of exactly 40 cards. They take turns playing cards and using creatures, and win by bringing the enemy king to 0 HP. `shared/src/engine/` is the code for all of this; [cards.md](cards.md) lists the cards, and [decisions.md](decisions.md) says why some rules are as they are.

- **Resource types:** fire, electric, food, water. No Type pays only for black ("any") symbols.
- **Card kinds:** resource, creature, effect, enchantment, instant.
- **Decks:** at most 3 copies of a card. Basic resources are free and unlimited.

## Board

There are 13 creature spaces and 2 king spaces, copied from the hand-drawn board (`assets/source_photos/board.jpg`). Player A sits at the bottom.

```text
                    KING B
          /       /        \       \
        T1 ----- T2 ------ T3 ----- T4
       /  \        \      /        /  \
     M1    M2 ====== M3 ====== M4      M5
       \  /        /      \        \  /
        B1 ----- B2 ------ B3 ----- B4
          \       \        /       /
                    KING A
```

| Group | Edges |
|---|---|
| King B | T1, T2, T3, T4 |
| Top row | T1-T2, T2-T3, T3-T4 |
| Top to middle | T1-M1, T1-M2, T2-M3, T3-M3, T4-M4, T4-M5 |
| Middle | M2-M3, M3-M4 (there is no M1-M2 or M4-M5 line) |
| Middle to bottom | M1-B1, M2-B1, M3-B2, M3-B3, M4-B4, M5-B4 |
| Bottom row | B1-B2, B2-B3, B3-B4 |
| King A | B1, B2, B3, B4 |

- Distance is the number of lines between two spaces. "Adjacent" or "in range" means distance 1 unless a card says otherwise.
- An attack with range 2 (Lunge) needs a free space in between, on any route. Creatures of both players block it, the Spy and Spy Bush too. Attacks that reach anywhere on the board are never blocked.
- Distance does not pass through a king space, so T1 is not 2 away from T4 through the king.
- River, bridges, trees and reeds are decoration and don't affect movement.
- One creature per space. The Spy and Spy Bush may share a space with one other creature, friend or enemy; creatures sharing a space are in range of each other.

## Setup

1. Split each deck into two piles, resources and everything else, and shuffle both.
2. Deal 5 cards each from the second pile, and put 2 resources each into play, untapped.
3. Both kings start at 12 HP. A random player goes first in round 1.

## Pace

| | Round 1 | Round 2 | Rounds 3-4 | Round 5 and later |
|---|---|---|---|---|
| Resources that enter play at the start | 2 | 1 | 1 | 1 |
| Cards from the Draw action | 1 | 1 | 2 | 3 |

These numbers and the king's HP are `PACE` in `shared/src/engine/rules.ts`. They are meant to end most matches in 4-8 rounds; [decisions.md](decisions.md) has the measurements.

## Turns

Players alternate, one action per turn:

| Action | Details |
|---|---|
| Play a creature | Pay its cost. Enters an empty space adjacent to your king. Enters tapped unless it has haste |
| Use a creature | It must be untapped. Move (optional), then use one ability (optional); at least one of the two. It then taps |
| Play an enchantment | Pay its cost and attach it to one of your own creatures, anywhere on the board |
| Play an effect | Pay its cost, resolve it, discard it |
| King attack | Pick one resource type and tap cards that give it, or No Type for untyped damage. Damage equals the units of that type tapped. Hits one enemy creature adjacent to your king. The king never taps, so it can attack again on a later turn |
| Draw | Draw cards and take no more turns this round. How many depends only on the round (see Pace) |

- Once a player has drawn, the other takes consecutive turns until they draw.
- You can always choose to draw, so a player is never stuck.
- Resources are never in your hand. They come from their own pile, untapped, without using a turn.
- Movement is 1 space, or 2 for Chompy and creatures with Sprint. A 2-space move can't pass through an occupied space, and movement always comes before the ability.
- There is no hand limit.

## Paying costs

- A coloured pip needs that type. A black pip accepts any type, including No Type.
- All black pips in one cost must be paid with the same type, unless the cost says "mix". They don't have to match the coloured pips.
- No Type counts as its own type here, so No Type + Fire can't pay two black pips without "mix".
- `Water+Food` provides one of each. `Water OR Food` provides one, chosen when tapped.
- Resource cards tap whole. Fire x2 paying a cost of 1 wastes the other half.
- You can't tap a card that contributes nothing to the cost.

The client suggests the payment that wastes least. The player can change it before confirming.

## Attacks and damage

An attack holds one or more damage amounts, each with a type: fire, electric, food, water or untyped (black).

1. **Declare.** The attacker chooses creature, move, ability, target, payment, and optional extras such as Shock.
2. **Blind check.** A blinded attacker has a 50% chance to miss. Costs are still paid.
3. **Responses.** Instants are only played here, in answer to an attack. The defender may play them, then the attacker, alternating until both pass in a row. A shield covers one target. The game skips a player who has no instant that they can pay for and that would change anything.
4. **Bonuses.** Add instant boosts, Shock and "against" bonuses.
5. **Reductions**, per target:
   - Typed reductions lower damage of that type.
   - Black reductions form one pool that lowers whatever damage is left. The pool applies once per attack, not once per type.
   - "And" cards use both parts. "Or" cards (the shields) use the better part.
   - Damage can't go below 0.
6. **Damage and side effects**, then deaths.

| Example | Result |
|---|---|
| 4 water against a creature with Dry (-2 water and -1 black) | 4 - 2 - 1 = **1** |
| 4 fire against the same creature | 4 - 1 = **3** |
| Floral Fire (2 fire + 2 food) against Shield (-3 black) | 4 - 3 = **1** |
| 4 fire + Splash (+3 water) against Water Shield (-2 black or -5 fire) | Black: 7 - 2 = 5. Fire: 0 + 3 = 3. Uses the better: **3** |

- A creature's types are the coloured pips in its play cost. Minnows are water; Flare Squid is water and electric; Soldier has no type. "Against" bonuses check this. Kings have no type.
- Creatures can attack an enemy king from any space adjacent to it.
- Boost instants can be added to creature attacks and king attacks. The boost keeps its own type: a king's 3 food attack with Flaming Sword deals 3 food + 3 fire.
- Shields can protect creatures or kings.
- Healing never exceeds max HP.

## Effects that happen by themselves

Some cards of the digital game do things that would be a lot of work with paper. Nobody has to choose anything, and instants can't respond.

| Effect | Rule |
|---|---|
| When it happens | When an ability is used (after its damage), when an effect card or instant is played, when a creature enters from the hand or dies, or at the start of every round |
| "Within 1" | Counted from the creature it comes from. For an effect card and "on the board", distance doesn't matter |
| Summon | Each new creature goes to a free space on or next to the summoner, the one nearest to the enemy king first. From an effect card, next to your own king. Without room it doesn't come. It enters tapped unless it has haste |
| Summoned creatures | Act like any other, and can be enchanted. They aren't cards: when they die they are gone |
| Damage to a group, or at random | Hits enemy creatures only, never kings. Defences reduce it. A random target is picked again for each strike, among all enemies on the board |
| Next attack +N | The extra damage has the type of the attack and stays until the creature uses an attack, even one that misses. Several add up |
| "Your other creatures within 1" | Always on, while they stand next to it. The creature itself doesn't benefit. Several add up |
| Thorns | An enemy creature that attacks it from distance 1 or less takes the damage, even when its attack was blocked, but not when it missed. Defences don't reduce it. Kings and attacks from further away aren't hurt |
| Chain | After the attack, the other enemy creatures next to the target take the damage once each |
| When it dies | Counts from where it stood. It can set off others. A Phoenix that is raised hasn't died |
| Heals every round | After burn and infection, so it can't save a creature from those |
| Making a resource | The new card enters tapped and stays for the rest of the match |

An ability or effect card that would change nothing can't be used.

## Enchantments

- They go on your own creatures, anywhere on the board, and stay until the creature dies or the enchantment is stolen, then go to their owner's discard pile.
- Passive ones (Dry, Wet, Block, Fizz Blizz, skins, Sprint) always apply.
- Ones with a cost (Drip, Heal, Napalm) add an ability to the creature. Using it is that creature's ability for the round and can be repeated every round.
- Shock adds to another attack, once per attack.
- A creature can't hold two enchantments with the same name.
- Losing a skin lowers max HP by 3; current HP drops only if it is above the new maximum.

## End of round

When both players have drawn:

1. Status effects resolve: Napalm burn (3 fire, once), then Infect (2 food, every round). Defences reduce this damage; instants can't respond to it.
2. Deaths resolve, including Phoenix's Raise.
3. Creatures that heal every round do so, and all resources and creatures untap.
4. The next round starts: each player's next resource enters play, and creatures that do something every round do it. The player who drew first has the first turn.

## Discards and winning

- An empty deck is refilled by shuffling the discard pile. Cards discarded during the current round are left out until the round ends. Without this, two Boosts and an empty deck make an endless loop.
- If no cards are available, the draw is skipped. When the resource pile is empty, no more resources come; it is never refilled.
- A king at 0 HP loses at once. If both fall together, the game is a draw.

## Special cases

| Case | Rule |
|---|---|
| Bomb and Explode | Hit every creature in range, friend or enemy, except the attacker (Explode then kills it). Both also hit any king in range, including your own |
| Swallow | Can't target a king |
| Infect | "Successful" means at least 1 damage got through. A king takes the damage but isn't infected |
| Tangle (Tree), Blind | The side effect doesn't affect kings |
| Steal Enchantment | Any creature on the board. The card goes into the thief's hand and returns to its original owner's discard pile when used up |
| Spy Bush | Attacks from distance 2 or more can't target it |
| Raise | The Phoenix returns to the same space, tapped or untapped as it was, keeping its enchantments. It can happen repeatedly if paid for |
| Leech's Drain | Heals 3 even if the damage is blocked |
| Misses (Blind) | The target is unaffected, but the attacker still pays: resources, Tentacular's 2 HP, and the Light Bulb and Parasite still die |
| Napalm on a king | Burns the king too: 2 now and 3 at the end of the round |
| Infected or burned Phoenix | Raise clears infection, burns and blindness |
| Two infections | Both count, 2 food each per round |
| Boosts and Shock on area attacks | The extra damage hits every target |
| Untap, Restore, Fire Bomb, Swallow | Untap and Restore work on your side only, the others on the opponent's side only |
