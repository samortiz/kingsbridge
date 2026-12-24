# Running KingsBridge for others

## On your own network

```bash
npm run lan
```

Others open `http://<your computer's address>:2580`. `hostname -I` shows the address. Your firewall has to allow port 2580. Phones and tablets work too, on the same Wi-Fi.

## Over the internet

The tunnel makes the game public without opening your router. In two terminals:

```bash
npm start          # the game, only on this computer
npm run tunnel     # prints an address like https://some-words.trycloudflare.com
```

Send that address to your friends. It works until you stop the tunnel, and is different every time. Anyone with the address can sign up, so consider an invite code:

```bash
INVITE_CODE=pick-something npm start
```

### An address that stays the same

This needs a Cloudflare account and a domain that uses Cloudflare. Once:

```bash
cloudflared tunnel login
cloudflared tunnel create kingsbridge
cloudflared tunnel route dns kingsbridge game.your-domain.com
```

Then, instead of `npm run tunnel`:

```bash
cloudflared tunnel run --url http://127.0.0.1:2580 kingsbridge
```

## Settings

| Variable | Default | Use |
|---|---|---|
| `PORT` | 2580 | |
| `HOST` | 127.0.0.1 | `0.0.0.0` opens it to your network (`npm run lan` does this) |
| `INVITE_CODE` | none | Needed to create an account, when set |
| `DATABASE` | `data/kingsbridge.sqlite` | Accounts, cards, decks and matches |

Clocks and limits are in `server/src/settings.ts`, prices and rewards in `shared/src/economy.ts`.

## Backups

While it runs, the server copies the database to `data/backups/` when it starts and once a day, and keeps the last 14 days. Copy that folder somewhere else now and then, since it is on the same disk.

To go back to a copy, stop the server first:

```bash
rm -f data/kingsbridge.sqlite-wal data/kingsbridge.sqlite-shm
cp data/backups/kingsbridge-2027-01-31.sqlite data/kingsbridge.sqlite
```

## Updating

Stop the server, get the new version, run `npm install`, and start it again. The database is upgraded by itself, and matches that were being played continue, unless the rules changed in a way that makes a past move impossible. Such a match ends without a winner.

## Forgotten passwords

They can't be recovered, because only a scrambled form is stored, but you can set a new one:

```bash
npm run reset-password -- TheirName
```

It asks for the new password, or makes one if you just press Enter. It works while the server is running, and signs the player out on all devices. A page that is already open can stay connected until it is reloaded or loses the connection. If you use `DATABASE`, set it here too. After too many wrong tries, the player has to wait ten minutes before signing in.
