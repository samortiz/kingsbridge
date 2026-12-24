# KingsBridge

A two-player card battle game for the browser. How to play: [docs/rules.md](docs/rules.md). Letting others play: [docs/hosting.md](docs/hosting.md). Everything else: [docs/](docs/README.md).

Needs Node 22.13 or newer.

| Command | Use |
|---|---|
| `npm install` | First-time setup |
| `npm run dev` | Development with live reload, at http://localhost:5280 |
| `npm start` | Build and run, at http://127.0.0.1:2580 (this computer only) |
| `npm run lan` | Build and run, open to your network on port 2580 |
| `npm run tunnel` | Share a running game over the internet (needs `cloudflared`) |
| `npm run test:browser` | Plays matches in Chrome, through the real screen |
| `SAFARI=1 npm run test:browser` | The same in the engine of iPhones and iPads. Install it first: `npx playwright install --with-deps webkit` |
| `npm run reset-password -- Name` | Sets a new password for a player who forgot theirs |
| `npm run simulate -- hard normal 60` | Plays the computer against itself |
| `npm run balance` | Looks for cards that are too strong or weak, and writes [docs/balance_report.md](docs/balance_report.md) |
| `npm run check` | Type check, lint, tests and build |

To play with a friend at one computer, no account is needed: choose "Play on this screen". The browser tests use your installed Google Chrome.

The game also works on phones and tablets: run `npm run lan` and open the address of this computer there (see [docs/hosting.md](docs/hosting.md)).

`shared/` holds the cards and rules, `server/` the game server, `client/` the browser app, and `docs/` the documentation.
