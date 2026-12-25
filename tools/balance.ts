import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { CARDS, isBasic, opponentOf, rarityOf, STARTER_DECKS, typesOf, type Card, type PlayerId } from "../shared/src/index.ts";
import { simulate, type GameResult } from "./simulate.ts";

// Looks for cards that are too strong or too weak: npm run balance -- [games]

const games = Number(process.argv[2] ?? 6000);
const PLAYERS = ["A", "B"] as const;

interface Tally { wins: number; total: number }
const newTally = (): Tally => ({ wins: 0, total: 0 });
const add = (tally: Tally, won: boolean) => {
  tally.total++;
  if (won) tally.wins++;
};
const rate = ({ wins, total }: Tally) => (total === 0 ? 0 : wins / total);
const percent = (tally: Tally) => (tally.total === 0 ? "-" : `${(100 * rate(tally)).toFixed(1)}%`);
/** Differences smaller than this are probably luck: two standard errors. */
const margin = ({ total }: Tally) => (total === 0 ? 1 : 1 / Math.sqrt(total));

const typeOf = (card: Card) =>
  card.kind === "resource" ? [...new Set(card.gives)].join(" / ") : typesOf(card.cost).join(" / ") || "no type";

function measure(results: GameResult[]) {
  const [inDeck, played] = [new Map<string, Tally>(), new Map<string, Tally>()];
  const [first, drawer] = [newTally(), newTally()];
  const count = (map: Map<string, Tally>, ids: Iterable<string>, won: boolean) => {
    for (const id of new Set(ids)) {
      if (!map.has(id)) map.set(id, newTally());
      add(map.get(id)!, won);
    }
  };
  for (const { winner, decks, played: used, openedBy, drewFirst } of results) {
    if (winner === null || winner === "draw") continue;
    for (const player of PLAYERS) {
      count(inDeck, decks[player], winner === player);
      count(played, used[player], winner === player);
    }
    add(first, winner === openedBy);
    if (drewFirst.A !== drewFirst.B) add(drawer, winner === (drewFirst.A > drewFirst.B ? "A" : "B"));
  }
  return { inDeck, played, first, drawer };
}

function starterTable(results: GameResult[]): string[] {
  const names = Object.keys(STARTER_DECKS) as (keyof typeof STARTER_DECKS)[];
  const keyOf = (deck: string[]) => names.find((name) => String(STARTER_DECKS[name]) === String(deck))!;
  const table = new Map<string, Tally>();
  for (const { winner, decks } of results) {
    if (winner === null || winner === "draw") continue;
    for (const player of PLAYERS) {
      const [mine, theirs] = [keyOf(decks[player]), keyOf(decks[opponentOf(player)])];
      if (mine === theirs) continue;
      for (const key of [`${mine}/${theirs}`, mine]) {
        if (!table.has(key)) table.set(key, newTally());
        add(table.get(key)!, winner === (player as PlayerId));
      }
    }
  }
  return [
    `| Deck | ${names.map((name) => `against ${name}`).join(" | ")} | All |`,
    `|---|${names.map(() => "---|").join("")}---|`,
    ...names.map((name) => `| ${name} | ${names.map((other) => percent(table.get(`${name}/${other}`) ?? newTally())).join(" | ")} | ${percent(table.get(name) ?? newTally())} |`),
  ];
}

const start = performance.now();
const random = await simulate(["normal", "normal"], games, "random");
const starters = await simulate(["normal", "normal"], Math.round(games / 3), "starter");
const { inDeck, played, first, drawer } = measure(random);
const average = (results: GameResult[], of: (result: GameResult) => number) => (results.reduce((sum, one) => sum + of(one), 0) / results.length).toFixed(1);
const undecided = [...random, ...starters].filter(({ winner }) => winner === null).length;

const rows = CARDS.filter((card) => !isBasic(card))
  .map((card) => ({ card, deck: inDeck.get(card.id) ?? newTally(), use: played.get(card.id) ?? newTally() }))
  .sort((a, b) => rate(b.deck) - rate(a.deck));
const verdict = (tally: Tally) => {
  const off = rate(tally) - 0.5;
  // Clearly more than luck, and enough to matter.
  if (Math.abs(off) < 0.03 || Math.abs(off) < 1.5 * margin(tally)) return "";
  return off > 0 ? "strong" : "weak";
};

const report = `# Balance report

Made by \`npm run balance -- ${games}\`: the Normal computer against itself, ${random.length} games with random two-type decks and ${starters.length} with starter decks. It shows how the computer does with each card. People may find uses for a card that it doesn't, so treat this as a list of cards to look at, not as a verdict.

## Matches

| | Random decks | Starter decks |
|---|---|---|
| Rounds | ${average(random, (r) => r.rounds)} | ${average(starters, (r) => r.rounds)} |
| Actions | ${average(random, (r) => r.actions)} | ${average(starters, (r) => r.actions)} |
| Player with the first turn wins | ${percent(first)} | ${percent(measure(starters).first)} |
| Player who is more often first to draw wins | ${percent(drawer)} | ${percent(measure(starters).drawer)} |

Being first to draw goes with losing, but that doesn't show that it causes it: a player with nothing left to do draws first.

${undecided} games were stopped without a winner after 3,000 actions.

## Starter decks

How often the deck on the left wins.

${starterTable(starters).join("\n")}

## Cards

"In deck" is how often a deck with the card wins; an average card is at 50%. "When played" is higher for most cards that take a while to afford, because longer games are won more often by whoever got to play them. Cards are marked when the difference is at least 3 points and clearly more than luck.

| Card | Kind | Type | Rarity | In deck | When played | |
|---|---|---|---|---|---|---|
${rows.map(({ card, deck, use }) => `| ${card.name} | ${card.kind} | ${typeOf(card)} | ${rarityOf(card)} | ${percent(deck)} | ${percent(use)} | ${verdict(deck)} |`).join("\n")}
`;
writeFileSync(fileURLToPath(new URL("../docs/balance_report.md", import.meta.url)), report);

// For the deck builder and the deck checker.
writeFileSync(fileURLToPath(new URL("../shared/src/ratings.ts", import.meta.url)), `// Written by \`npm run balance\`: don't edit it by hand.

/** How often a random deck with this card wins, in percent, when the computer plays itself. An average card is at 50. */
export const CARD_RATINGS: Readonly<Record<string, number>> = {
${rows.map(({ card, deck }) => `  "${card.id}": ${(100 * rate(deck)).toFixed(1)},`).join("\n")}
};
`);
console.log(`Wrote docs/balance_report.md and shared/src/ratings.ts in ${((performance.now() - start) / 1000).toFixed(0)} s`);
