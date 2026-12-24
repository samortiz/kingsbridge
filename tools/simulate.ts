import { availableParallelism } from "node:os";
import { fileURLToPath } from "node:url";
import { isMainThread, parentPort, workerData } from "node:worker_threads";
import {
  applyAction, createGame, legalActions, playerToAct, randomDeck, nextRandom, seedRng, STARTER_DECKS, viewFor,
  type BotLevel, type PlayerId,
} from "../shared/src/index.ts";
import { chooseAction } from "../server/src/ai/choose.ts";
import { startThread } from "../server/src/ai/thread.ts";

// Plays the computer against itself: npm run simulate -- normal easy 200 [starter|random]

export interface GameResult {
  game: number;
  /** Which player used the first level. */
  first: PlayerId;
  winner: PlayerId | "draw" | null;
  rounds: number;
  actions: number;
  decks: Record<PlayerId, string[]>;
  /** Who drew first most often, and whether they won, says if passivity pays. */
  openedBy: PlayerId;
  /** Cards each player got to use. */
  played: Record<PlayerId, string[]>;
  slowest: number;
}

interface Job { levels: [BotLevel, BotLevel]; from: number; to: number; step: number; decks: string }

const MAX_ACTIONS = 3000;

export function playGame(game: number, levels: readonly [BotLevel, BotLevel], decks: string): GameResult {
  const rng = seedRng(`simulation ${game >> 1}`);
  const starters = Object.values(STARTER_DECKS);
  const deck = () => (decks === "random" ? randomDeck(() => nextRandom(rng)) : [...starters[Math.floor(nextRandom(rng) * 4)]!]);
  const pair = { A: deck(), B: deck() };
  // Every pair of games has the same decks and cards, with the levels swapped.
  const first: PlayerId = game % 2 === 0 ? "A" : "B";
  let state = createGame({ seed: `simulation ${game >> 1}`, decks: pair });
  const openedBy = state.active;
  const played: Record<PlayerId, string[]> = { A: [], B: [] };
  let actions = 0;
  let slowest = 0;
  while (!state.winner && actions < MAX_ACTIONS) {
    const player = playerToAct(state);
    const start = performance.now();
    const action = chooseAction({
      view: viewFor(state, player), legal: legalActions(state, player), deck: pair[player],
      level: player === first ? levels[0] : levels[1], seed: `${game}/${actions}`,
    });
    slowest = Math.max(slowest, performance.now() - start);
    if ("card" in action && action.type !== "keep") played[player].push(state.players[player].hand.find(({ id }) => id === action.card)!.cardId);
    const result = applyAction(state, player, action);
    if ("error" in result) throw new Error(result.error);
    state = result.state;
    actions++;
  }
  return { game, first, winner: state.winner, rounds: state.round, actions, decks: pair, openedBy, played, slowest };
}

/** Plays many games at once, leaving some of the computer free. */
export async function simulate(levels: [BotLevel, BotLevel], games: number, decks = "starter"): Promise<GameResult[]> {
  const threads = Math.max(1, Math.min(games, Math.floor(availableParallelism() / 2)));
  const results = await Promise.all(Array.from({ length: threads }, (_, from) => new Promise<GameResult[]>((resolve, reject) => {
    const job: Job = { levels, from, to: games, step: threads, decks };
    startThread(import.meta.url, job).once("message", resolve).once("error", reject);
  })));
  return results.flat().sort((a, b) => a.game - b.game);
}

if (!isMainThread && parentPort) {
  const { levels, from, to, step, decks } = (workerData as { data: Job }).data;
  const results: GameResult[] = [];
  for (let game = from; game < to; game += step) results.push(playGame(game, levels, decks));
  parentPort.postMessage(results);
} else if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [a = "normal", b = "easy", games = "100", decks = "starter"] = process.argv.slice(2);
  const start = performance.now();
  const results = await simulate([a as BotLevel, b as BotLevel], Number(games), decks);
  const wins = results.filter(({ first, winner }) => winner === first).length;
  const undecided = results.filter(({ winner }) => winner === null || winner === "draw").length;
  const average = (of: (result: GameResult) => number) => (results.reduce((sum, result) => sum + of(result), 0) / results.length).toFixed(1);
  console.log(`${a} won ${wins} of ${results.length} games against ${b} (${((100 * wins) / results.length).toFixed(0)}%), ${undecided} undecided`);
  console.log(`Rounds ${average((r) => r.rounds)}, actions ${average((r) => r.actions)}, slowest choice ${Math.max(...results.map((r) => r.slowest)).toFixed(0)} ms`);
  console.log(`Took ${((performance.now() - start) / 1000).toFixed(0)} s`);
}
