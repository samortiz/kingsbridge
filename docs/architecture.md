# Architecture

The server runs the rules and holds the only full game state. Clients send intentions and receive what that player may see.

```text
Browser (Preact) ──HTTP──► accounts, collection, decks, shop ──► SQLite
        │
        └───WebSocket───► match room ──► rules engine (shared package)
                              └──► AI player (same interface as a human)
```

| Part | Choice | Why |
|---|---|---|
| Language | TypeScript, npm workspaces (`shared`, `server`, `client`) | Rules and types are shared by both sides |
| Client | Vite + Preact, with DOM/CSS cards and an SVG board | Mostly text, lists and clicking; no game engine needed |
| Server | Node 22, Express, `ws` | Turn-based, so a real-time sync framework adds little |
| Database | SQLite through Node's built-in `node:sqlite` | One file, no extra service or native build |
| Tests | Vitest, Playwright | Fast unit tests, and whole matches in a real browser |

```text
kingsbridge/
  shared/src/
    cards/        card data, one file per kind
    engine/       state, legal actions, apply, damage, payment
    board.ts      spaces and lines
    decks.ts      deck rules, starter decks, the computer's strong decks
    economy.ts    coins, packs, prices, selling
    protocol.ts   message types, and checking what browsers send
  server/src/
    main.ts  app.ts  api.ts  auth.ts  db.ts  store.ts  backup.ts  settings.ts
    reset-password.ts
    lobby.ts  match.ts  sockets.ts  ai/
  client/
    src/          screens/  components/  match/  net.ts  sound.tsx
    public/art/   drawings of the cards, as SVG
  assets/
    source_photos/  board.jpg, cards_1.jpg, cards_2.jpg, cards_3.jpg
    photo_drawings/ the drawings cropped from those photos, not used by the game
  tools/          art cropping, AI-vs-AI simulation, balance report
  docs/           this documentation
  tests/          browser tests (the others are in each part's own test/ folder)
```

## Rules engine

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

### State

```ts
interface GameState {
  rng: RngState;                     // the seeded generator's position
  round: number;
  active: PlayerId; firstToDraw: PlayerId | null;
  players: Record<PlayerId, {
    kingHp: number; hand: CardInstance[]; deck: CardInstance[]; resourceDeck: CardInstance[];
    discard: CardInstance[]; discardedThisRound: CardInstance[]; destroyed: CardInstance[];
    kingStatuses: Status[];
    resources: { card: CardInstance; tapped: boolean }[];
    hasDrawn: boolean;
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

### Cards as data

Most cards need no code of their own:

```ts
creature("leech", "Leech", "GG", 7, [
  attack("Drain", "G*", "2G", { effects: [{ op: "healSelf", amount: 3 }] }),
  attack("Bite", "GG", "4G"),
])
```

The building blocks are in `shared/src/cards/types.ts`: who an ability can target, its damage and side effects, and always-on traits such as defence, haste or sharing a space. A card with a new kind of effect needs a new `op` there and in `engine/apply.ts`.

### Phases

```text
MAIN ──attack──► RESPONSE ──both pass──► RESOLVE ──► MAIN (next player)
                                            └─Phoenix killed─► RAISE? ──► MAIN
MAIN ──both have drawn──► END OF ROUND ──► MAIN (new round) or GAME OVER
```

The defender is asked first, then the attacker, until both pass in a row. The engine skips a player who has no affordable instant that would change the result. It doesn't know about time: the server submits a "pass" when the time to answer runs out.

### Events

Each action returns ordered events (`creaturePlayed`, `attacked`, `damaged`, `creatureDied`...). The client uses them for animation and the game log, so it never has to guess what changed. Private events, such as which card was drawn, go only to their owner.

## Server

### Data

| Table | Columns |
|---|---|
| `users` | id, username (unique), password_hash, coins, starter, hidden, created_at |
| `sessions` | token_hash, user_id, expires_at |
| `collection` | user_id, card_id, count |
| `decks` | id, user_id, name, cards (JSON), updated_at |
| `matches` | id, player_a, player_b (null for AI), setup (JSON: seats, decks and seed), started_at, ended_at, winner, reason |
| `match_actions` | match_id, n, player, action (JSON) |
| `ladder_wins` | user_id, opponent (id from `shared/src/ladder.ts`), won_at |
| `ledger` | id, user_id, change, reason, match_id, created_at |

The tables are in `server/src/db.ts`. Change them only by adding a migration to the end of its list.

Coin changes and the cards they buy are written in one transaction. `ledger` is unique on user + match, so a match can't pay twice.

### HTTP API

| Route | Purpose |
|---|---|
| `POST /api/register`, `/login`, `/logout` | Accounts |
| `GET /api/me` | Coins, collection, decks and beaten ladder opponents. Every change below answers with the same data |
| `GET /api/invite` | Whether signing up needs an invite code |
| `POST /api/decks`, `PUT/DELETE /api/decks/:id` | Decks, which may be unfinished. Legality and ownership are checked when a match starts |
| `POST /api/starter` | Choose a starter deck, once |
| `POST /api/shop/pack`, `/api/shop/card`, `/api/shop/deck`, `/api/shop/sell` | Buying packs, cards and starter decks, and selling cards |

### WebSocket messages

| Client to server | Server to client |
|---|---|
| `createRoom {deck}`, `joinRoom {code, deck}`, `leaveRoom` | `lobby {online, incoming, outgoing, room}` |
| `challenge {player, deck}`, `cancelChallenge`, `answerChallenge {player, deck or null}` | (the same `lobby` message) |
| `playBot {deck, level, botDeck}`, `playLadder {deck, opponent}` | `match {view, legal, version, events, log, clock, opponentAway, result}` |
| `action {match, version, action}` | (the same `match` message) |
| `rematch`, `leaveMatch` | `noMatch` |
| `hide {hidden}` | `me` (coins or cards changed), `error` |

The server always sends the whole current situation, not just the difference, so a browser that missed something is right again after the next message. The formats are in `shared/src/protocol.ts`. `version` rejects actions based on an outdated state, such as a double click.

### Match rooms

- Matches with people start from a 5-character room code or link, or from a challenge in the online list.
- The online list shows signed-in players as available or in a match. A player can hide from it.
- A challenge expires after 60 seconds, and a player can have one outgoing challenge at a time. Accepting asks for a deck, then starts the match.
- Turn clock: 1 minute, then the server draws for that player.
- After 4 choices in a row made by the clock, that player loses.
- Answering an attack has 10 seconds, then the server passes.
- Raising a creature or choosing a Salvage card has 20 seconds.
- There is no clock against the computer, and that match waits until the player comes back.
- A room stays open for 3 minutes while its host is disconnected.
- If both players stay away, the match ends without a winner.
- A disconnected player has 3 minutes to return and gets the full current view. After that they forfeit.
- These times are in `server/src/settings.ts`.
- A rematch needs both players and uses the same decks.
- Active matches are saved as seed + actions, so they survive a server restart.

### Security

The tunnel puts the server on the public internet, so:

- Passwords are hashed with scrypt and a per-user salt. Sessions use random tokens in `HttpOnly`, `SameSite=Lax` cookies, with `Secure` over HTTPS.
- Login, registration and challenges are rate limited. An optional invite code in the server settings restricts sign-up.
- WebSocket connections check `Origin` and the session. Messages have size limits and are validated.
- Every action is checked against the engine. Clients never receive hidden cards.
- Player names are rendered as text, never HTML.
- A new password (`npm run reset-password`) deletes the player's sessions. A tab that is already open stays connected until it next reconnects.

## Tests

| Command | Checks |
|---|---|
| `npm run check` | Types, lint, all unit and server tests, and the build |
| `npm run test:browser` | Whole matches and every screen in Chrome, at computer, tablet and phone sizes |
| `SAFARI=1 npm run test:browser` | The same in WebKit, the engine of iPhones and iPads |

The engine tests cover every card, and play a few hundred random matches to check that each one finishes and no card is lost or doubled. `server/test/online.test.ts` checks that no hidden card is ever sent.
