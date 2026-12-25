# KingsBridge

A two-player card battle game for the browser, played on a home network or through a Cloudflare tunnel. TypeScript, npm workspaces.

- `shared/`: cards and rules engine, used by both sides
- `server/`: Express, WebSockets, SQLite (`node:sqlite`), computer opponent
- `client/`: Vite and Preact
- `tests/`: browser tests. The other tests are in each workspace's `test/`
- `tools/`: simulations, balance report, cropping of the card drawings

## Read before changing

| Changing | Read |
|---|---|
| Rules or the engine | [docs/rules.md](docs/rules.md), [docs/decisions.md](docs/decisions.md) |
| Cards or decks | [docs/cards.md](docs/cards.md) |
| Deck checker, deck builder | [docs/decks.md](docs/decks.md) |
| Ladder opponents and rewards | [docs/ladder.md](docs/ladder.md) |
| Coins, packs, selling | [docs/economy.md](docs/economy.md) |
| Computer opponent | [docs/computer.md](docs/computer.md) |
| Server, messages, database, security | [docs/architecture.md](docs/architecture.md) |
| Screens, layouts, drawings | [docs/client.md](docs/client.md) |
| Running it for others | [docs/hosting.md](docs/hosting.md) |

Update the document together with the code. Rules that the owner decided are in `docs/decisions.md`; ask before changing those.

## Commands

- `npm run dev`: live reload at http://localhost:5280 (the server is on 2580)
- `npm run check`: types, lint, tests and build. Run it before every commit
- `npm run test:browser`: Playwright in the installed Chrome. Run it after changes to the client or the messages. For one test: `npm run build && npx playwright test -g "name"`
- `npm run simulate -- hard normal 60`, `npm run balance`: after changes to cards, rules or the computer

## Keep in mind

- `shared/src` has no I/O, no clock and no `Math.random`. Matches are saved as a seed and actions and replayed after a restart, so randomness comes from the game state.
- `applyAction` never changes the state it gets. `legalActions` must list everything a player can do: the client and the computer choose from it.
- Never send a player hidden cards. Views and events go through `viewFor` and `eventsFor`.
- Change the database only by adding a migration to the end of the list in `server/src/db.ts`. `data/` holds real accounts: don't delete it, and use `DATABASE=` with another file for experiments.
- Check anything that comes from a browser: messages in `shared/src/protocol.ts`, requests in `server/src/api.ts`.
- Screens must work with touch and from 360 pixels wide, and in Safari 16.4.
