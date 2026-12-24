# Browser app

Preact, in `client/src/`.

| Screen | Contents |
|---|---|
| Login | Sign in, register |
| Play (home) | Choose a deck, then play the computer, create or join a room, or challenge someone who is online |
| Starter choice | Four starter decks |
| Collection | Card grid with filters for type, kind, cost and owned; click to enlarge or sell |
| Deck editor | Collection on one side, deck on the other; running count to 40, resource balance, live legality messages. Unfinished decks can be saved, and are marked |
| Shop | Packs with an opening animation; single cards |
| Match | See below |
| Results | Winner, coins, rematch |

A challenge from another player shows as a notice at the top of every screen except during a match, with a menu to pick a deck. It stays in sight when the page is scrolled.

## Match screen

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

## Screen sizes

- Works on computers, tablets and phones, upright or sideways, from 360 pixels wide. There are three layouts, chosen by the size of the window (`client/src/screen.ts`, `style.css`):
  - Wide: the board, with the card being read and the log beside it. Computers, and tablets held sideways.
  - Upright: board, choices and hand below each other. Phones and tablets.
  - Sideways with little height: the choices are beside the board. Phones.
- The last two have no room for a panel. There, tapping a card that can't be used opens it large, a Read button opens the selected one, and the log, sound and Give up are under Menu.
- Phones cut the connection when they are locked. The page connects again as soon as it is visible, and the match goes on. During a match the screen stays on, if the browser allows it (only over HTTPS).
- Needs iOS or iPadOS 16.4, or Chrome 111, or newer.

## Card art

1. A script straightens each card in the photos, crops the drawing area, and evens out lighting and background.
2. Frame, name, cost, HP and rules text are drawn by the client from card data, so text stays sharp and a rule change needs no new image.
3. The photos have uneven light and yellow ink is faint on white. The saved photos are 2212 x 1659, so one drawing is only about 150-200 pixels wide: fine for small cards on the board, soft when enlarged. They turned out clear enough to use. For sharper ones, scan the cards or photograph a few at a time, put the files in `assets/source_photos/`, and change the positions in `tools/crop_art.py`.
4. The result is 67 drawings in `client/public/art/`, one for every card except the 13 resources, which keep their symbols: each type has its own shape, which helps colour-blind players.

### Layout of a card

As on the paper cards: cost at the top left, HP or the card's kind at the top right, name, drawing, then abilities and rules. A symbol in a circle is a resource, and a zigzag is damage. "mix" next to a cost means that its black symbols may be paid with different types.
