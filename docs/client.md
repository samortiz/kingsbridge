# Browser app

Preact, in `client/src/`.

| Screen | Contents |
|---|---|
| Login | Sign in, register |
| Play (home) | Choose a deck, then play the computer (level and kind of deck, with the coins for a win), create or join a room, or challenge someone who is online |
| Starter choice | Four starter decks |
| Collection (Cards) | Only the cards you own, without the free basic resources, with filters for type, kind and cost; click to enlarge or sell |
| Deck editor | Collection on one side, deck on the other; running count to 40, resource balance, live legality messages. Unfinished decks can be saved, and are marked. Leaving with unsaved changes (Close, a link, the back button, signing out, accepting a challenge) asks to save them; closing or reloading the tab shows the browser's own question. A deck check compares its numbers with the best ones and can fix them. "Build a deck for me" on the Decks page makes one from the player's cards ([decks.md](decks.md)) |
| Ladder | The named opponents in tiers ([ladder.md](ladder.md)): beaten, open or locked, with the coins for a win. Hidden while the server is older than the page |
| Shop | Packs with an opening animation; whole starter decks of types you have few cards of, at a discount; single cards, each with its rarity, how many you have and the price. Only cards you can't buy now are grey: too expensive, or already 3 copies. Basic resources are free, so they aren't listed |
| Match | See below |
| Results | Winner, coins, rematch |

A challenge from another player shows as a notice at the top of every screen except during a match, with a menu to pick a deck. It stays in sight when the page is scrolled.

## Match screen

```text
┌──────────────────────────────────────────────┬───────────┐
│ Opponent: name, hand count, deck, resources  │ Whose turn│
├──────────────────────────────────────────────┼───────────┤
│                                              │ Draw,     │
│        Board: river, bridges, trees,         │ choices   │
│        13 spaces, 2 kings                    ├───────────┤
│                                              │ Card      │
├──────────────────────────────────────────────┤ detail    │
│ You: resources (tapped ones turned)          │ Game log  │
├──────────────────────────────────────────────┴───────────┤
│ Your hand                                                │
└──────────────────────────────────────────────────────────┘
```

- The board is always turned so your king is at the bottom.
- The banner (`TurnBanner.tsx`) says whose turn it is: filled when you have to do something, dark with moving dots when you wait. The strip of whoever has to act lights up, and the hand is dimmed while waiting. Two notes call a player who was waiting.
- While an attack can be answered with an instant, for either player, the banner and the edge of the board turn red, a line runs from the attacker to its target, and the banner says who may play an instant.
- Yours is always purple and the opponent's orange, whichever side the server gave you. Creatures have their name on that colour, a tint of it as background, and an arrow pointing at the enemy side, for whoever can't tell the colours apart.
- Selecting a card or creature highlights its legal spaces and targets, taken from `legalActions`.
- The panel shows the card under the pointer, and keeps it when the pointer leaves. A clicked card comes back after pointing at others, also after the next move.
- A creature in play adds up its enchantments (`creatureMarks`): all its abilities, its total defence and its attack bonuses. The large card also lists each enchantment.
- Resources enter play by themselves at the start of a round. On larger screens each side shows how many are still to come.
- Clicking a card or creature and then a space plays it there or moves it there, at once. Moving uses the creature for this round, so to move and attack, choose the ability first.
- Using an ability: click the creature, choose one of the buttons on its card (`AbilityMenu.tsx`), click a target. The buttons show names and symbols, or only symbols where names don't fit. If those don't fit either, a popup opens on the card or against it, never further away. Every target shows the predicted damage, leaving out cards the opponent might play. A target with a dashed line is out of reach, and the creature moves closer first. If it could attack from several spaces, those light up and the player clicks one (`chooseTarget` in `selection.ts`); a paid jump is only offered there when walking isn't enough. After choosing an ability, a click on an empty space cancels it.
- **Play is as fast as possible, even if that means an accidental click now and then** (the owner's choice). A click does everything that needs no further choice:
  - A card or creature with one possible action does it at once (`onlyAction`), such as Boost, but not an ability with a target. A click on a card alone never moves it or puts it on the board, even if there is only one space for it.
  - An ability that needs no target is used at once, where the creature stands. A target is always clicked, even if there is only one (the owner's choice). The small "Move first" button next to an ability is for picking another space first.
  - The last choice starts the action. The player is only asked (`needsConfirming`) which of several enchantments to steal, and whether to add Shock to an attack on an area.
  - With no moves left, the round ends by itself after 0.7 seconds. A creature that can still walk counts as a move.
- King's attack: click the king, which marks all resources of the type that does most damage, then click the creature to attack. In between, resources can be clicked to use more, fewer or another type.
- A click on anything that isn't a choice, such as the background, cancels what was selected. So do Escape and Cancel.
- The Draw button is in the bottom right corner of the board, above the player's own bar, where no card can be. An instant (or a Phoenix to bring back) opens a red popup in the same corner (`AnswerPopup`). If a card or king is in the way there, the popup goes beside the board, over the log. On phones the popup is at the bottom, over the hand and the controls, and the Draw button is next to the hand.
- When the game is over, the result opens large in the middle of the screen, over everything else (`.game-over`).
- With touch, holding a finger on a card or creature opens it, because a tap may play it.
- The Draw button always shows how many cards you would get.
- An instant is chosen in one box (`AttackAnswer.tsx`) with everything needed to decide, for the defender and the attacker alike: the attack and the countdown, then what happens to each target without an instant, then every playable instant with its symbols, the resources it takes, the HP that would be left, and a verdict in words ("Saves it", "Still dies", "Kills it", "Dies anyway"). Instants that save or kill something come first, with a green edge. The numbers come from `forecast` in `shared/`, which assumes that nobody plays another instant; a test compares it with what really happens in random matches.
- The suggested payment is marked as soon as the price is known, and can be changed by clicking other resources before the last choice. Enter presses the Use or Play button, Escape cancels.
- `MatchScreen` works from one player's view, their legal actions and a callback, which the server sends.
- `tests/board/` is a page only for the browser tests, and not part of the game. It shows a match without a server, always from the side of whoever has to choose, and keeps it in the browser, so a test can arrange any position.
- Types have an icon as well as a colour, for colour-blind players.
- The river, bridges, trees and reeds are drawn after the paper board. Creatures slide when they move and shake when they are hit; sounds are made by the browser and can be turned off.

### Symbols on small cards

Cards in the hand and on the board show their rules as symbols, made from the card data in `client/src/components/marks.ts`. A test checks that every line of rules text has one. The large card shows each symbol next to its sentence, which is how players learn them; pointing at a symbol shows the sentence too.

| Symbol | Meaning | Symbol | Meaning |
|---|---|---|---|
| Double arrow | Haste (only in the hand) | Hourglass | Damage at the end of the round; with ∞, of every round |
| Shield | Lowers damage | Struck-out eye | May miss |
| Crossed swords | Extra damage against a type | Turning arrow | Taps, or untaps |
| Heart | HP | Skull | Kills; with a minus, itself |
| Footprints | Spaces per move | Star | The number of enchantments; with a tray, takes one |
| Diagonal arrow | Range; struck out, safe from ranged attacks | Rays | Hits everything around it |
| Crown | Kings; struck out, not kings | Two circles | Can share a space |

A card that is too full leaves things out instead of shrinking its text (`fit.ts`): first the drawing, then what abilities cost, their side effects, all but one row of the other symbols, and the abilities. If that leaves nothing, one low line shows the damage of each attack, and if even that is too wide, "•••" says that there is more to read. Only a card without any room below its name shows nothing else. On phones much of this is left out on the board. The ability menu and the large card always show everything.

## Screen sizes

- Works on computers, tablets and phones, upright or sideways, from 360 pixels wide. There are three layouts, chosen by the size of the window (`client/src/screen.ts`, `style.css`):
  - Wide: the board, with the turn, the choices, the card being read and the log beside it, and the hand below across the whole width. Computers, and tablets held sideways. Up to 860 pixels high, the log makes room for the card being read; up to 760, sound and Give up are under Menu too.
  - Upright: board, choices and hand below each other. Phones and tablets.
  - Sideways with little height: the choices are beside the board. Phones.
- The last two have no room for a panel. There, tapping a card that can't be used opens it large, a Read button opens the selected one, and the log, sound and Give up are under Menu.
- On short phones the controls scroll sooner, so that cards on the board keep a readable height. Copies of an instant share one button.
- Phones cut the connection when they are locked. The page connects again as soon as it is visible, and the match goes on. During a match the screen stays on, if the browser allows it (only over HTTPS).
- Needs iOS or iPadOS 16.4, or Chrome 111, or newer.

## Card art

- `client/public/art/` has 146 SVG drawings, one for every card and summoned creature except the resources, which keep their symbols: each type has its own shape, which helps colour-blind players.
- All have the same serious style: a dark ink outline (`#15110f`), gradients for volume, muted natural colours, a highlight, and stern faces instead of smiles (the rabbit and the bunny have soft brown eyes, because red ones looked too mean). People are helmeted or hooded busts, not stick figures. Each drawing needs a strong outline shape, because on the board it is only about 70 pixels wide. They stay sharp at any size, and together are about 600 kB (each is loaded when it is first shown).
- To change one, edit its file. Outlines are about 3 units wide in a drawing about 200 units long. The `viewBox` fits the drawing closely, and the longest side of `width` and `height` is 360. The background is transparent, because cards are tinted.
- The originals, cropped from the photos by `tools/crop_art.py`, are in `assets/photo_drawings/`. The game doesn't use them.
- Frame, name, cost, HP and rules text are drawn by the client from card data, so a rule change needs no new drawing.

### Layout of a card

As on the paper cards: cost at the top left, HP or the card's kind at the top right, name, drawing, then abilities and rules. A symbol in a circle is a resource, and a zigzag is damage. "mix" next to a cost means that its black symbols may be paid with different types.
