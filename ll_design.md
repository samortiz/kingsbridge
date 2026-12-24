# Last Liege: Detailed Design

Based on `last_liege.md`, the photos of the board and cards (in `assets/source_photos/`), and your answers on 2026-12-23 and 2026-12-24.

Rules marked **[D]** are smaller defaults I chose because neither the spec, the cards nor your answers settle them. The ones most worth testing are listed in [section 12](#12-defaults-to-confirm-while-playtesting).

## 1. Decisions

| Topic | Decision |
|---|---|
| Draw piles | Each player draws blind from their own deck. No face-up cards, so Boost is simply "draw a card" |
| King | 20 HP. Attack: spend X resources of one type for X damage of that type. Repeatable; the king never taps. Boost instants can be added |
| Creatures | Tap after they move and/or use an ability |
| Draw rule | 0 tapped: draw 3. 1-4 tapped: draw 2. 5+ tapped: draw 1 |
| After one player draws | The other keeps taking turns until they draw too |
| Black defence | Reduces damage of any type, and stacks with a typed reduction on the same card |
| Double resource cards | The whole card taps and an unused half is wasted. It counts as 2 tapped |
| Empty deck | Reshuffle the discard pile |
| Instants | The game pauses (15 s) only when a player has an instant they can play and afford |
| Decks | Exactly 40 cards, max 3 copies of each card, basic resources unlimited |
| Accounts | Username + password |
| Rewards | Coins, spent on packs or specific cards |
| Art | Your drawings, cropped from the photos, in digital card frames |
| Enchantments | Only on your own creatures, no duplicates on one creature. Abilities they add can be used every round |
| Area attacks | Hurt everyone in range, including your own creatures |
| Swap | Trades one of your resources for one the opponent has in play |
| River and bridges | Decoration only |
| Finding opponents | Room code or link, plus a list of online players you can challenge |

## 2. Rules

### 2.1 Board

There are 13 creature spaces and 2 king spaces, transcribed from the photo. Player A sits at the bottom.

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
- Distance does not pass through a king space, so T1 is not 2 away from T4 through the king. **[D]**
- River, bridges, trees and reeds are decoration and don't affect movement.
- One creature per space. The Spy and Spy Bush may share a space with one other creature, friend or enemy; creatures sharing a space are in range of each other. **[D]**

### 2.2 Setup

1. Shuffle both decks and deal 10 cards each.
2. A hand with no resource cards may be reshuffled once. **[D]**
3. Both kings start at 20 HP. A random player goes first in round 1. **[D]**

### 2.3 Turns

Players alternate, one action per turn:

| Action | Details |
|---|---|
| Play a resource | Enters untapped. No limit per round beyond one per turn |
| Play a creature | Pay its cost. Enters an empty space adjacent to your king. Enters tapped unless it has haste |
| Use a creature | It must be untapped. Move (optional), then use one ability (optional); at least one of the two. It then taps |
| Play an enchantment | Pay its cost and attach it to one of your own creatures, anywhere on the board |
| Play an effect | Pay its cost, resolve it, discard it |
| King attack | Pick one resource type and tap cards of that type. Damage equals the units of that type tapped. Hits one creature adjacent to your king |
| Draw | Draw 1-3 cards by the draw rule and take no more turns this round |

- Once a player has drawn, the other takes consecutive turns until they draw.
- You can always choose to draw, so a player is never stuck.
- The tapped count is taken at the moment you draw. Resources tapped later for instants don't change it. **[D]**
- Movement is 1 space, or 2 for Chompy and creatures with Sprint. A 2-space move can't pass through an occupied space, and movement always comes before the ability. **[D]**
- There is no hand limit. **[D]**

### 2.4 Paying costs

- A coloured pip needs that type. A black pip accepts any type, including No Type.
- All black pips in one cost must be paid with the same type, unless the cost says "mix". They don't have to match the coloured pips.
- No Type counts as its own type here, so No Type + Fire can't pay two black pips without "mix".
- `Water+Food` provides one of each. `Water OR Food` provides one, chosen when tapped.
- Resource cards tap whole. Fire x2 paying a cost of 1 wastes the other half and counts as 2 for the draw rule. `Water+Food` also counts as 2; an OR card counts as 1.
- You can't tap a card that contributes nothing to the cost.

The client suggests the payment that wastes least. The player can change it before confirming.

### 2.5 Attacks and damage

An attack holds one or more damage amounts, each with a type: fire, electric, food, water or untyped (black).

1. **Declare.** The attacker chooses creature, move, ability, target, payment, and optional extras such as Shock.
2. **Blind check.** A blinded attacker has a 50% chance to miss. Costs are still paid. **[D]**
3. **Responses.** The defender may play instants, then the attacker, alternating until both pass in a row. A shield covers one target.
4. **Bonuses.** Add instant boosts, Shock and "against" bonuses.
5. **Reductions**, per target:
   - Typed reductions lower damage of that type.
   - Black reductions form one pool that lowers whatever damage is left. The pool applies once per attack, not once per type. **[D]**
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
- Boost instants can be added to creature attacks and king attacks. This overrides the printed "creature's attack", so the digital cards say "add to an attack". The boost keeps its own type: a king's 3 food attack with Flaming Sword deals 3 food + 3 fire.
- Shields can protect creatures or kings. **[D]**
- Healing never exceeds max HP. **[D]**

### 2.6 Enchantments

- They stay until the creature dies or the enchantment is stolen, then go to their owner's discard pile.
- Passive ones (Dry, Wet, Block, Fizz Blizz, skins, Sprint) always apply.
- Ones with a cost (Drip, Heal, Napalm) add an ability to the creature. Using it is that creature's ability for the round and can be repeated every round.
- Shock adds to another attack, once per attack.
- A creature can't hold two enchantments with the same name.
- Losing a skin lowers max HP by 3; current HP drops only if it is above the new maximum. **[D]**

### 2.7 End of round

When both players have drawn:

1. Status effects resolve: Napalm burn (3 fire, once), then Infect (2 food, every round). Defences reduce this damage; instants can't respond to it. **[D]**
2. Deaths resolve, including Phoenix's Raise.
3. All resources and creatures untap.
4. The player who drew first starts the next round.

### 2.8 Discards and winning

- An empty deck is refilled by shuffling the discard pile. Cards discarded during the current round are left out until the round ends. **[D]** Without this, two Boosts and an empty deck make an endless loop.
- If no cards are available, the draw is skipped.
- A king at 0 HP loses at once. If both fall together, the game is a draw. **[D]**

## 3. Card catalogue

The photos show 81 cards. Untap and No Type appear twice, leaving 79 different cards. Adding Electric x2, which isn't in the photos, makes **80**: 13 resources, 38 creatures, 9 instants, 14 enchantments and 6 effects.

Notation: `F` fire, `E` electric, `G` food (green), `W` water, `*` any (black). `2F` in a damage column means 2 fire damage. Costs are written as pips, so `WW*` is two water and one any.

### 3.1 Resources (13)

| Basic (unlimited in decks) | Special (max 3 each) |
|---|---|
| Fire, Water, Food, Electric, No Type | Fire x2, Water x2, Food x2, Electric x2, Electric+Fire, Water+Food, Electric OR Fire, Water OR Food |

Electric x2 needs new art, made from the Electric card's symbol.

### 3.2 Creatures (38)

**Fire**

| Card | Cost | HP | Abilities (cost: effect) | Traits |
|---|---|---|---|---|
| Fire Ball | F | 5 | Hit F: 2F. Bowl FF: 4F | Def -2W. Haste |
| Candle | F | 5 | Burn F: 2F. Flare FF: 4F | +2F against food. Haste |
| Campfire | F | 5 | Toast F: 2F. Burn FF: 4F | Def -2G |
| Lava Lump | FF | 7 | Flow F: 2F. Blast FFF: 6F | Def -2W |
| Flash Bomb | FF* | 7 | Flash F: 2F. Bomb FF: 4F to all creatures within 1, including king | |
| Fire Worm | FF* | 9 | Warm F: 2F. Crisp FF: 4F. Wrap FF*: 5F | +2F against food |
| Phoenix | FF** | 10 | Flare F: 2F. Blast F**: 4F. Bomb FF**: 6F | Raise FF: when killed, return with 5 HP (out of turn) |

**Water**

| Card | Cost | HP | Abilities | Traits |
|---|---|---|---|---|
| Dace | W | 5 | Nibble W: 2W. Bite W*: 3W | Def -2F. Haste |
| Trout | W | 5 | Bite W*: 3W. Chomp WW*: 5W | Def -2F. Haste |
| Minnows | W* | 5 | Drip W: 2W. Leap W*: 3W | Def -2F. +2W against food |
| Mackerel | WW | 7 | Bite W: 2W (untyped on the paper card). Slap WW: 4W | Def -2F |
| The Spy | WW | 7 | Splash W: 2W. Slosh W*: 3W | Can share a space. Haste |
| Barracuda | WW* | 9 | Snap W*: 3W. Splash WWW: 6W | |

**Food**

| Card | Cost | HP | Abilities | Traits |
|---|---|---|---|---|
| Furry | G | 5 | Bite G: 2G. Claws GG: 4G | Haste |
| Fox | G | 5 | Nip G: 2G. Pounce G*: 4G (named for the digital game) | Def -2E |
| Chompy | G | 5 | Nibble G: 2G. Bite GG*: 5G | Moves 2 |
| Parasite | G | 5 | Bleed G: 2G. Infect GG: 4G, kills the Parasite; target takes 2G at the end of every round, including this one, until it dies | |
| Leech | GG | 7 | Drain G*: 2G and heal self 3. Bite GG: 4G | |
| Spy Bush | GG | 7 | Creep G: 2G. Poke ** (mix): 3G | Can't be hit by ranged attacks. Can share a space |
| Princess | GG* | 7 | Slap G: 2G. Tear GG: 4G. Heal Self GG: 5 HP | Def -1E and -1F |
| Blob | GG* | 9 | Ooze G: 2G. Swallow: G per 2 HP left on the target (round up), kills it, can't be reduced | |
| Tree | GG** | 9 | Tangle G: 2G and taps the target. Crash GG*: 5G | |

**Electric**

| Card | Cost | HP | Abilities | Traits |
|---|---|---|---|---|
| Spark | E | 5 | Singe E: 2E. Burn E*: 3E | +2E against water. Haste |
| Electric Eel | E | 5 | Zap E: 2E. Slap EE: 4E | Haste |
| Twinkle | E | 5 | Sparkle E: 2E. Flash EE: 4E. Jump E: move to any free space; can be combined with an attack | |
| Live Wire | EE | 7 | Bzap E: 2E. Tangle EE*: 5E | Def -1G. +1E against water |
| Light Bulb | EE* | 8 | Blind E*: 2E, target has a 50% chance to miss its next attack. Explode EE: 7E to all creatures within 1, including king; kills the Light Bulb | |
| Tentacular | EEE | 10 | Spark E: 2E. Tentacle Zap EE: 6E, costs itself 2 HP | |
| Lightning | EEE | 10 | Zap E*: 3E. Ignite E*: heal a fire creature 6 HP | Attacks and heals anywhere; must be adjacent to hit a king |

**Two types**

| Card | Cost | HP | Abilities | Traits |
|---|---|---|---|---|
| Fire Flower | GF* | 7 | Smell G: 2G. Flame F: 2F. Floral Fire FG: 2F and 2G | |
| Burning Cheese | FFE | 9 | Stink F: 2F. Reek FE*: 5E. Stick FE: heal self 5 | |
| Flare Squid | WWE* | 10 | Drip W: 2W. Wet Zap WE: 4W. Zooch WEE: 6E | |

**No type**

| Card | Cost | HP | Abilities (untyped damage) | Traits |
|---|---|---|---|---|
| Grunt | * | 5 | Punch *: 2. Kick **: 3 | Haste |
| Worker | ** | 6 | Smack *: 2. Shovel Whack **: 4. Help **: heal another creature 4 | |
| Soldier | ** | 7 | Slash *: 2. Pierce **: 4. Berzerk ***: 6 | |
| Fencer | ** | 7 | Stab *: 2. Lunge **: 4, range 2 | |
| Wizard Thief | *** | 7 | Magic Missile *: 2, anywhere, not king. Steal Enchantment **: take one into your hand. Strike **: 4 | |
| Catapult | *** | 7 | Shoot **: 3, anywhere, not king | |

The Lightning card is spelled "Lighting" in the photo; I assumed a typo.

### 3.3 Instants (9)

| Card | Cost | Effect |
|---|---|---|
| Flaming Sword | FF | +3F to an attack |
| Splash | WW | +3W to an attack |
| Rot | GG | +3G to an attack |
| Zap | EE | +3E to an attack |
| Fire Shield | FF | -2 black or -5W |
| Water Shield | WW | -2 black or -5F |
| Leaf Shield | GG | -2 black or -5E |
| Energy Shield | EE | -2 black or -5G |
| Shield | ** | -3 black |

No photographed card says "instant on-turn", but the engine supports it because the spec defines it.

### 3.4 Enchantments (14)

| Card | Cost | Effect |
|---|---|---|
| Dry | free | Def -2W and -1 black |
| Wet | free | Def -2F and -1 black |
| Fizz Blizz | free | Def -2G and -1 black |
| Block | free | Def -2E and -1 black |
| Obsidian Skin | FF | +3 max and current HP |
| Liquid Skin | WW | +3 max and current HP |
| Bark Skin | GG | +3 max and current HP |
| Resistance Skin | EE | +3 max and current HP |
| Rock Skin | ** | +3 max and current HP |
| Sprint | ** | Moves 2; the movement can't be split |
| Drip | free | Ability W*: 3W (the paper card says 5W; lowered for balance) |
| Shock | free | Pay E: +2E added to another attack |
| Heal | free | Ability GW: heal 6 HP, self or in range, not king |
| Napalm | free | Ability FF: 2F now and 3F at the end of the round |

### 3.5 Effects (6)

| Card | Cost | Effect |
|---|---|---|
| Untap | free | Untap one of your creatures |
| Restore | free | Untap 2 resource cards |
| Boost | free | Draw a card. This is not the Draw action, so your turns continue |
| Salvage | ** (mix) | Look at 5 random cards from your deck, keep one, shuffle the rest back |
| Swap | *** (mix) | Exchange one of your resource cards for one of the opponent's in play; both become tapped |
| Fire Bomb | FF* | Permanently destroy one of the opponent's resource cards: it leaves the match and can't be reshuffled |

### 3.6 Special cases

From the cards and your answers, with my defaults marked **[D]**:

| Case | Rule |
|---|---|
| Bomb and Explode | Hit every creature in range, friend or enemy, except the attacker (Explode then kills it). Both also hit any king in range, including your own **[D]** |
| Swallow | Can't target a king |
| Infect | "Successful" means at least 1 damage got through. A king takes the damage but isn't infected **[D]** |
| Tangle (Tree), Blind | The side effect doesn't affect kings **[D]** |
| Steal Enchantment | Range 1, from any creature. The card goes into the thief's hand and returns to its original owner's discard pile when used up **[D]** |
| Spy Bush | Attacks from distance 2 or more can't target it **[D]** |
| Raise | The Phoenix returns to the same space, tapped or untapped as it was, keeping its enchantments. It can happen repeatedly if paid for **[D]** |
| Leech's Drain | Heals 3 even if the damage is blocked **[D]** |
| Misses (Blind) | The target is unaffected, but the attacker still pays: resources, Tentacular's 2 HP, and the Light Bulb and Parasite still die **[D]** |
| Napalm on a king | Burns the king too: 2 now and 3 at the end of the round **[D]** |
| Infected or burned Phoenix | Raise clears infection, burns and blindness **[D]** |
| Two infections | Both count, 2 food each per round **[D]** |
| Boosts and Shock on area attacks | The extra damage hits every target **[D]** |
| Untap, Restore, Fire Bomb, Swallow | Untap and Restore work on your side only, the others on the opponent's side only **[D]** |

## 4. Architecture

The server runs the rules and holds the only full game state. Clients send intentions and receive what that player may see.

```text
Browser (Preact) ──HTTP──► accounts, collection, decks, shop ──► SQLite
        │
        └───WebSocket───► match room ──► rules engine (shared package)
                              └──► AI player (same interface as a human)
```

| Part | Choice | Why |
|---|---|---|
| Language | TypeScript, npm workspaces (`shared`, `server`, `client`) | Same layout as your `paintball_battle` project; rules and types are shared |
| Client | Vite + Preact, with DOM/CSS cards and an SVG board | Mostly text, lists and drag-and-drop; no game engine needed |
| Server | Node 22, Express, `ws` | Turn-based, so a real-time sync framework adds little |
| Database | SQLite through Node's built-in `node:sqlite` | One file, no extra service or native build |
| Tests | Vitest, Playwright | Already used in your other projects |

```text
last_liege/
  shared/src/
    cards/        card data, one file per kind
    engine/       state, legal actions, apply, damage, payment, board
    protocol.ts   message types
  server/src/
    main.ts  app.ts  api.ts  auth.ts  db.ts  store.ts  backup.ts  settings.ts
    lobby.ts  match.ts  sockets.ts  ai/
  client/
    src/          screens/  components/  match/  net.ts  sound.tsx
    public/art/   cropped drawings
  assets/
    source_photos/  board.jpg, cards_1.jpg, cards_2.jpg, cards_3.jpg
  tools/          art cropping, AI-vs-AI simulation, balance report
  tests/          browser tests (the others are in each part's own test/ folder)
```

## 5. Rules engine

A pure library: no I/O, no clock, and all randomness from a seed stored in the state. A match can therefore be replayed exactly from its seed and action list, which helps tests and bug reports.

```ts
applyAction(state, player, action): { state, events } | { error }
legalActions(state, player): Action[]
viewFor(state, player): PlayerView      // hides the opponent's hand and both decks
eventsFor(events, player)               // the opponent's drawn cards are only counted
```

- `applyAction` never changes the state it is given.
- `legalActions` lists each action once, with the least wasteful payment. Other payments for the same action are also accepted. King attacks are listed once per damage amount.
- An action's `pay` names the resource cards to tap.

### 5.1 State

```ts
interface GameState {
  rng: RngState;                     // the seeded generator's position
  round: number;
  active: PlayerId; firstToDraw: PlayerId | null;
  players: Record<PlayerId, {
    kingHp: number; hand: CardInstance[]; deck: CardInstance[];
    discard: CardInstance[]; discardedThisRound: CardInstance[]; destroyed: CardInstance[];
    kingStatuses: Status[];
    resources: { card: CardInstance; tapped: boolean }[];
    hasDrawn: boolean; canRedeal: boolean;
  }>;
  creatures: {
    card: CardInstance; space: CreatureSpace; hp: number; tapped: boolean;
    enchantments: CardInstance[]; statuses: Status[]; missChance: number;
  }[];
  pending: Pending | null;           // an attack, raise or Salvage waiting for a choice
  winner: PlayerId | "draw" | null;
}
```

`CardInstance` is `{ id, cardId, owner }`. The owner controls the creature and decides whose discard pile a card returns to.

While something is pending, `playerToAct` says who has to choose; `active` stays the player whose turn it is.

### 5.2 Cards as data

Most cards need no code of their own:

```ts
{ id: "leech", kind: "creature", name: "Leech", cost: "GG", hp: 7,
  abilities: [
    { name: "Drain", cost: "G*", damage: [{ type: "food", n: 2 }],
      effects: [{ op: "healSelf", n: 3 }] },
    { name: "Bite", cost: "GG", damage: [{ type: "food", n: 4 }] } ] }
```

Building blocks: `damage`, `range` (number or anywhere), `area`, `healSelf`, `healOther`, `selfDamage`, `killSelf`, `tapTarget`, `blind`, `infect`, `burn`, `teleport`, `stealEnchantment`, `swallow`, `defense`, `bonusAgainst`, `haste`, `move`, `canShareSpace`, `rangedImmune`, `maxHp`, `draw`, `salvage`, `swap`, `untap`, `destroyResource`.

### 5.3 Phases

```text
MAIN ──attack──► RESPONSE ──both pass──► RESOLVE ──► MAIN (next player)
                                            └─Phoenix killed─► RAISE? ──► MAIN
MAIN ──both have drawn──► END OF ROUND ──► MAIN (new round) or GAME OVER
```

The defender is asked first, then the attacker, until both pass in a row. The engine skips a player who has no affordable instant that would change the result. It doesn't know about time: the server submits a "pass" when the 15 seconds run out.

### 5.4 Events

Each action returns ordered events (`cardPlayed`, `attackDeclared`, `damageDealt`, `creatureDied`...). The client uses them for animation and the game log, so it never has to guess what changed. Private events, such as which card was drawn, go only to their owner.

## 6. Server

### 6.1 Data

| Table | Columns |
|---|---|
| `users` | id, username (unique), password_hash, coins, created_at |
| `sessions` | token_hash, user_id, expires_at |
| `collection` | user_id, card_id, count |
| `decks` | id, user_id, name, cards (JSON), updated_at |
| `matches` | id, player_a, player_b (null for AI), setup (JSON: seats, decks and seed), started_at, ended_at, winner, reason |
| `match_actions` | match_id, n, player, action (JSON) |
| `ledger` | id, user_id, change, reason, match_id |

Coin changes and the cards they buy are written in one transaction. `ledger` is unique on user + match, so a match can't pay twice.

### 6.2 HTTP API

| Route | Purpose |
|---|---|
| `POST /api/register`, `/login`, `/logout` | Accounts |
| `GET /api/me` | Coins, collection and decks. Every change below answers with the same data |
| `GET /api/invite` | Whether signing up needs an invite code |
| `POST /api/decks`, `PUT/DELETE /api/decks/:id` | Decks; the server checks legality and ownership |
| `POST /api/starter` | Choose a starter deck, once |
| `POST /api/shop/pack`, `/api/shop/card` | Purchases |

### 6.3 WebSocket messages

| Client to server | Server to client |
|---|---|
| `createRoom {deck}`, `joinRoom {code, deck}`, `leaveRoom` | `lobby {online, incoming, outgoing, room}` |
| `challenge {player, deck}`, `cancelChallenge`, `answerChallenge {player, deck or null}` | (the same `lobby` message) |
| `playBot {deck, level}` | `match {view, legal, version, events, log, clock, opponentAway, result}` |
| `action {match, version, action}` | (the same `match` message) |
| `rematch`, `leaveMatch` | `noMatch` |
| `hide {hidden}` | `me` (coins or cards changed), `error` |

The server always sends the whole current situation, not just the difference, so a browser that missed something is right again after the next message. The formats are in `shared/src/protocol.ts`. `version` rejects actions based on an outdated state, such as a double click.

### 6.4 Match rooms

- Matches with people start from a 5-character room code or link, or from a challenge in the online list.
- The online list shows signed-in players as available or in a match. A player can hide from it. **[D]**
- A challenge expires after 60 seconds, and a player can have one outgoing challenge at a time. Accepting asks for a deck, then opens a normal room. **[D]**
- Turn clock: 2 minutes, then the server draws for that player. **[D]**
- After 4 choices in a row made by the clock, that player loses. **[D]**
- Raising a creature or choosing a Salvage card has 30 seconds. **[D]**
- There is no clock against the computer, and that match waits until the player comes back. **[D]**
- A room stays open for 3 minutes while its host is disconnected. **[D]**
- If both players stay away, the match ends without a winner. **[D]**
- A disconnected player has 3 minutes to return and gets the full current view. After that they forfeit. **[D]**
- Active matches are saved as seed + actions, so they survive a server restart.

### 6.5 Security

The tunnel puts the server on the public internet, so:

- Passwords are hashed with scrypt and a per-user salt. Sessions use random tokens in `HttpOnly`, `SameSite=Lax` cookies, with `Secure` over HTTPS.
- Login, registration and challenges are rate limited. An optional invite code in the server settings restricts sign-up.
- WebSocket connections check `Origin` and the session. Messages have size limits and are validated.
- Every action is checked against the engine. Clients never receive hidden cards.
- Player names are rendered as text, never HTML.

### 6.6 Running it

| Command | Use |
|---|---|
| `npm run dev` | Development with live reload |
| `npm start` | Local only, for use behind the tunnel |
| `npm run lan` | Listens on the LAN |
| `npm run tunnel` | `cloudflared tunnel --url http://127.0.0.1:2580` |

WebSockets work through the tunnel, and the client uses the same address for both, so nothing needs configuring.

## 7. Client

| Screen | Contents |
|---|---|
| Login | Sign in, register |
| Home | Play AI, create or join a game, online players with a Challenge button, decks, collection, shop, coins |
| Starter choice | Four starter decks |
| Collection | Card grid with filters for type, kind, cost and owned; click to enlarge |
| Deck editor | Collection on one side, deck on the other; running count to 40, resource balance, live legality messages |
| Shop | Packs with an opening animation; single cards |
| Match | See below |
| Results | Winner, coins, rematch |

**Match screen**

```text
┌──────────────────────────────────────────────────────────┐
│ Opponent: name, king HP, hand count, deck, resources     │
├──────────────────────────────────────────────┬───────────┤
│                                              │ Card      │
│        Board: river, bridges, trees,         │ detail    │
│        13 spaces, 2 kings                    ├───────────┤
│                                              │ Game log  │
├──────────────────────────────────────────────┴───────────┤
│ Your resources (tapped ones turned)     [Draw 2 cards]   │
│ Your hand                                                │
└──────────────────────────────────────────────────────────┘
```

- The board is always turned so your king is at the bottom.
- Selecting a card or creature highlights its legal spaces and targets, taken from `legalActions`.
- Using a creature: click it, click a space (optional), click an ability, click a target, confirm the payment. The predicted damage is shown before confirming, leaving out cards the opponent might play.
- The Draw button always shows how many cards you would get.
- Response prompt: the incoming attack, your playable instants, the resulting damage for each, Pass, and a countdown.
- The suggested payment can be changed by clicking other resources. Enter confirms, Escape cancels.
- `MatchScreen` works from one player's view, their legal actions and a callback, so online play uses the same screen.
- On one screen (`/local`), player A stays at the bottom and the hand shown is that of whoever has to choose. Hands can be covered between turns, and the match survives a reload.
- Types have an icon as well as a colour, for colour-blind players.
- The river, bridges, trees and reeds are drawn after the paper board. Creatures slide when they move and shake when they are hit; sounds are made by the browser and can be turned off.
- Works on computers, tablets and phones, upright or sideways, from 360 pixels wide. There are three layouts, chosen by the size of the window (`client/src/screen.ts`, `style.css`):
  - Wide: the board, with the card being read and the log beside it. Computers, and tablets held sideways.
  - Upright: board, choices and hand below each other. Phones and tablets.
  - Sideways with little height: the choices are beside the board. Phones.
- The last two have no room for a panel. There, tapping a card that can't be used opens it large, a Read button opens the selected one, and the log, sound and Give up are under Menu.
- Phones cut the connection when they are locked. The page connects again as soon as it is visible, and the match goes on. During a match the screen stays on, if the browser allows it (only over HTTPS).
- Needs iOS or iPadOS 16.4, or Chrome 111, or newer.

### 7.1 Card art

1. A script straightens each card in the photos, crops the drawing area, and evens out lighting and background.
2. Frame, name, cost, HP and rules text are drawn by the client from card data, so text stays sharp and a rule change needs no new image.
3. The photos have uneven light and yellow ink is faint on white. The saved photos are 2212 x 1659, so one drawing is only about 150-200 pixels wide: fine for small cards on the board, soft when enlarged. They turned out clear enough to use. For sharper ones, scan the cards or photograph a few at a time, put the files in `assets/source_photos/`, and change the positions in `tools/crop_art.py`.
4. The result is 67 drawings in `client/public/art/`, one for every card except the 13 resources, which keep their symbols. **[D]**

## 8. AI opponent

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
- It plays with a random starter deck. **[D]**
- Its search has a time limit and runs in a worker thread, so it can't stall other matches. A short delay makes its turns readable.

## 9. Collection and rewards

You approved these coin and pack values as a starting point. The rarity and duplicate rules are **[D]**. All of them live in one settings file.

| Event | Coins |
|---|---|
| Win against a person | 100 |
| Loss against a person | 40 |
| Win against AI (easy / normal / hard) | 30 / 50 / 80 |
| Loss against AI | 15 |
| Draw | 50 |

- A match that someone gives up or leaves before round 3 pays nobody, so two friends can't farm coins by conceding. **[D]**
- Walking away or running out of time never pays the loser. **[D]**
- Pack: 100 coins for 5 cards: 3 common, 1 common or uncommon, 1 uncommon or rare.
- Specific cards: common 40, uncommon 100, rare 250.
- Rarity starts from cost: 0-1 pips common, 2 uncommon, 3+ rare. Special resources are uncommon.
- Extra copies beyond 3 become coins at a quarter of the card price.
- Basic resources are free and unlimited.

**Starter decks** (40 cards each)

| Part | Fire | Water | Food | Electric |
|---|---|---|---|---|
| Resources (18) | 14 Fire, 2 Fire x2, 2 No Type | 14 Water, 2 Water x2, 2 No Type | 14 Food, 2 Food x2, 2 No Type | 14 Electric, 2 Electric x2, 2 No Type |
| 3 copies (6) | Fire Ball, Candle | Dace, Trout | Furry, Fox | Spark, Electric Eel |
| 2 copies (8) | Campfire, Lava Lump, Fire Worm, Grunt | Minnows, Mackerel, Barracuda, Grunt | Chompy, Leech, Blob, Grunt | Twinkle, Live Wire, Light Bulb, Grunt |
| Instants, 2 each (4) | Flaming Sword, Fire Shield | Splash, Water Shield | Rot, Leaf Shield | Zap, Energy Shield |
| 1 copy (4) | Obsidian Skin, Fizz Blizz, Untap, Boost | Liquid Skin, Wet, Untap, Boost | Bark Skin, Block, Untap, Boost | Resistance Skin, Dry, Untap, Boost |

## 10. Implementation steps

Each step ends with something that can be checked.

### Step 1: Project setup (done)
Workspaces, TypeScript, Vite, Vitest, lint, git repository.
**Done when** build and an example test pass, and the client loads from the server.

### Step 2: Cards and board (done; card sheet at `/cards`)
Enter all 80 cards as data, the board graph, and validation.
**Done when** tests confirm the counts in section 3, valid costs, and a symmetrical board. You check a generated card sheet against the real cards.

### Step 3: Core engine (done)
Setup, turns, payment, resources, creatures, movement, basic attacks, king attack, draw rule, rounds, winning.
**Done when** a scripted full game passes, and thousands of random games finish with no lost or duplicated cards.

### Step 4: Every card (done)
Response windows, instants, enchantments, statuses, effects, special creatures.
**Done when** every non-resource card has a test, the section 2.5 examples pass, and random games still finish.

### Step 5: Playable match on one screen (done)
Match screen with both players on one browser, simple card frames.
**Done when** you can play a whole game with a friend at one computer. **Best moment to try the rules and the section 12 defaults, before building more.**

### Step 6: Online play (done)
Rooms by code, WebSocket messages, hidden information, timers, reconnecting.
**Done when** two browsers can finish a game, a refresh restores it, and a test confirms that no hidden card is ever sent.

### Step 7: Accounts, collection, decks and online list (done)
Database, login, starter choice, collection, deck editor, online players and challenges.
**Done when** two signed-in players can start a match by challenge, a new user can register, choose a starter, build a legal deck and play with it, and illegal decks are refused by the server.

### Step 8: AI (done)
Easy and Normal first, then Hard.
**Done when** Normal beats Easy in at least 80% of simulated games and Hard beats Normal in at least 60%.

### Step 9: Rewards and shop (done)
Coins, packs, single cards, results screen.
**Done when** tests show that rewards are paid once and coins can't go negative.

### Step 10: Art and polish (done)
Cropped drawings, board artwork, animation, sound, tablet layout.
**Done when** all cards show your art and Playwright passes at desktop and tablet sizes.

### Step 11: Hosting and balance (done, except for a real game over the internet)
Tunnel script, rate limits, backups, hosting notes. Run AI-vs-AI games to find cards that are too strong or weak.
**Done when** someone outside your network finishes a game, and you have a win-rate report per card.

## 11. Risks

| Risk | Response |
|---|---|
| **King attack is efficient.** 1 damage per resource, untapped and repeatable, so 5 resources kill most small creatures that reach the king. A +3 boost instant makes it stronger still | Watch whether attackers can ever win; king HP and attack are settings |
| **Blocked spawns.** Filling all 4 spaces by a king stops new creatures | The king attack helps clear them. All 8,000 simulated games ended with a winner or a draw |
| **First to draw** also goes first next round and draws more when idle, which may reward passivity | Not seen in simulations: whoever is more often first to draw wins only about 3 in 10 games, and having the first turn makes no difference |
| **Pausing only when you hold an instant** reveals that you have one | Accepted. A setting can switch to always pausing |

## 12. Defaults to confirm while playtesting

All earlier questions are answered and included above. These remaining defaults affect play the most. None blocks any step; try them by playing on one screen (`/local`).

| Default | Section |
|---|---|
| The tapped count is fixed when you draw, so resources used later for shields don't reduce your draw | 2.3 |
| Black reductions apply once per attack, not once per damage type | 2.5 |
| Shields can protect the king | 2.5 |
| Instants can't respond to Napalm burn or Infect damage | 2.7 |
| Bomb and Explode also hit your own king if it is in range | 3.6 |
| Steal Enchantment has range 1 | 3.6 |
| Phoenix can be raised any number of times | 3.6 |
| Misses still cost the attacker everything, including its own HP or life | 3.6 |
| Napalm burns kings at the end of the round | 3.6 |
| A 2-minute turn clock and 3 minutes to reconnect | 6.4 |

## 13. Questions to review

I chose a default for each of these so that work could continue. Change any you disagree with; most are one setting.

| # | Question | Default I chose | Where |
|---|---|---|---|
| 1 | Can people play online without an account? | No. Playing on one screen needs no account | 6.1 |
| 2 | What if someone forgets their password? There is no email address to recover it | It can't be recovered; the sign-up form says so | 6.5 |
| 3 | Should half-finished decks be saved? | No, only legal decks can be saved | 6.2 |
| 4 | How long may each choice take? | 2 minutes a turn, 15 seconds to answer an attack, 30 seconds for Raise and Salvage. Four in a row made by the clock loses the match | `server/src/settings.ts` |
| 5 | What happens to a match that both players leave? | After 3 minutes it ends without a winner | 6.4 |
| 6 | Do both players have to agree to a rematch? | Yes, with the same decks | 6.4 |
| 7 | Can signing up be limited to people you invite? | It is open. Start the server with `INVITE_CODE=something` to require a code | 6.5 |
| 8 | Which deck should the computer play with? | A random starter deck, at every level | 8 |
| 9 | Should Easy be stronger? Normal never lost to it in 60 games | Left as it is, so that beginners can win | 8 |
| 10 | Should new players start with some coins? | No, they start with 0 and the starter deck | 9 |
| 11 | Should early concessions pay the winner? | No. Before round 3 neither player is paid | 9 |
| 12 | Can cards be sold back? | No, only extra copies from packs turn into coins | 9 |
| 13 | Should resource cards show your drawings too? | No, they keep the symbols: each type has its own shape, which helps colour-blind players, and there is no photo of Electric x2 | 7.1 |
| 14 | Lightning is spelled "Lighting" on the card. Was that meant? | I used "Lightning" | 3.2 |
| 15 | Do you want better scans of the drawings? | I used the photos. They are a little soft when a card is enlarged | 7.1 |
| 16 | Should fire be weakened, or food strengthened? In simulated games the fire starter wins 60% and electric 42%. Flash Bomb, Lava Lump and Flaming Sword do best, and the food cards worst (`balance_report.md`) | Nothing changed. The computer may simply play food badly, so try it with people first | 3 |
| 17 | Should the game run all the time, at a fixed address? | No, you start it and the tunnel when you want to play. `HOSTING.md` explains a fixed address | 6.6 |
| 18 | On a phone, should tapping a card you can't use open it? | Yes, because fingers can't point at a card to read it. Cards you can use have a Read button | 7 |
