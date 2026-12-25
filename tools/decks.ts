import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  applyAction, buildDeck, CARDS, createGame, DECK_STYLES, legalActions, MAX_COPIES, playerToAct, STARTER_DECKS, STRONG_DECKS, viewFor, type ResourceType,
} from "../shared/src/index.ts";
import { chooseAction } from "../server/src/ai/choose.ts";

// Finds the best numbers for the deck builder and checker, by playing decks that only differ in one of them:
// npm run decks -- resources 7,10,13,16,19,22 [games]
// npm run decks -- creatures 6,10,13,16,20
// npm run decks -- style

const [axis = "resources", list, games = "20", part] = process.argv.slice(2);
const PARTS = 3;
const values = axis === "style" ? [...DECK_STYLES] : (list ?? (axis === "creatures" ? "6,10,13,16,20" : "7,10,13,16,19,22")).split(",");
const everything = Object.fromEntries(CARDS.map(({ id }) => [id, MAX_COPIES]));
const TYPES: ResourceType[][] = [["fire"], ["water"], ["food"], ["electric"], ["fire", "water"], ["food", "electric"], ["fire", "food"], ["water", "electric"]];
const opponents = [...Object.values(STARTER_DECKS), STRONG_DECKS.fire, STRONG_DECKS.water, STRONG_DECKS.food, STRONG_DECKS.electric];

type Result = [value: string, types: number, isStarter: boolean, won: boolean];

function build(value: string, types: ResourceType[]): string[] {
  const number = Number(value);
  const numbers = axis === "resources" ? { resources: number, creatures: Math.round((40 - number) * 0.55) } : axis === "creatures" ? { creatures: number } : {};
  return buildDeck({ collection: everything, types, ...numbers, ...(axis === "style" ? { style: value as (typeof DECK_STYLES)[number] } : {}) }).cards;
}

function firstWins(first: readonly string[], second: readonly string[], seed: string): boolean {
  const decks = { A: [...first], B: [...second] };
  let state = createGame({ seed, decks });
  for (let i = 0; !state.winner && i < 3000; i++) {
    const player = playerToAct(state);
    const action = chooseAction({ view: viewFor(state, player), legal: legalActions(state, player), deck: decks[player], level: "normal", seed: `${seed}/${i}` });
    const result = applyAction(state, player, action);
    if ("error" in result) throw new Error(result.error);
    state = result.state;
  }
  return state.winner === "A";
}

if (part !== undefined) {
  const results: Result[] = [];
  let job = 0;
  for (const value of values) {
    for (const types of TYPES) {
      const deck = build(value, types);
      opponents.forEach((opponent, i) => {
        for (let game = 0; game < Number(games); game++) {
          if (job++ % PARTS === Number(part)) results.push([value, types.length, i < 4, firstWins(deck, opponent, `${value} ${types.join()} ${i} ${game}`)]);
        }
      });
    }
  }
  console.log(JSON.stringify(results));
} else {
  const results = (await Promise.all(Array.from({ length: PARTS }, (_, i) => new Promise<Result[]>((resolve, reject) => {
    const child = spawn(process.execPath, ["--import", "tsx", fileURLToPath(import.meta.url), axis, values.join(), games, String(i)], { stdio: ["ignore", "pipe", "inherit"] });
    let text = "";
    child.stdout.on("data", (data) => (text += String(data)));
    child.on("close", (code) => (code === 0 ? resolve(JSON.parse(text) as Result[]) : reject(new Error(`Stopped with code ${code}`))));
  })))).flat();
  const rate = (some: Result[]) => `${((100 * some.filter(([, , , won]) => won).length) / some.length).toFixed(1)}%`;
  console.table(Object.fromEntries(values.map((value) => {
    const own = results.filter(([one]) => one === value);
    return [`${axis} ${value}`, {
      wins: rate(own), "one type": rate(own.filter(([, types]) => types === 1)), "two types": rate(own.filter(([, types]) => types === 2)),
      "against starters": rate(own.filter(([, , isStarter]) => isStarter)), "against strong": rate(own.filter(([, , isStarter]) => !isStarter)), games: own.length,
    }];
  })));
}
