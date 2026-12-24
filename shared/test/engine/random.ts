import { expect, test } from "vitest";
import {
  createGame, legalActions, STARTER_DECKS,
  type Action, type PlayerId,
} from "../../src/index.ts";
import { randomInt, seedRng, type RngState } from "../../src/engine/rng.ts";
import { act, stateChecker } from "./helpers.ts";

/** Picks a kind of action first, so long lists such as king attacks don't drown out the rest. */
function randomAction(rng: RngState, actions: Action[]): Action {
  const others = actions.filter((action) => action.type !== "draw");
  // Mostly play on, so that rounds have some action in them.
  if (others.length === 0 || randomInt(rng, 8) === 0) return { type: "draw" };
  const kinds = [...new Set(others.map((action) => action.type))];
  const kind = kinds[randomInt(rng, kinds.length)];
  const choices = others.filter((action) => action.type === kind);
  return choices[randomInt(rng, choices.length)]!;
}

const deckNames = Object.keys(STARTER_DECKS) as (keyof typeof STARTER_DECKS)[];

export function decksFor(game: number) {
  return { A: STARTER_DECKS[deckNames[game % 4]!], B: STARTER_DECKS[deckNames[(game >> 2) % 4]!] };
}

export function playRandomly(game: number) {
  const rng = seedRng(`player ${game}`);
  const history: [PlayerId, Action][] = [];
  let state = createGame({ seed: `game ${game}`, decks: decksFor(game) });
  const check = stateChecker(state);
  while (!state.winner && history.length < 5000) {
    const player = state.active;
    const action = randomAction(rng, legalActions(state, player));
    state = act(state, player, action);
    history.push([player, action]);
    check(state);
  }
  return { state, history };
}

/** Plays 500 random matches. Four test files each take a part, so that they run side by side. */
export function testRandomMatches(part: number): void {
  test(`500 random matches finish with every card accounted for (part ${part})`, { timeout: 60_000 }, () => {
    const wins = { A: 0, B: 0, draw: 0 };
    for (let game = part * 500; game < (part + 1) * 500; game++) {
      const { state } = playRandomly(game);
      expect(state.winner, `game ${game} never ended`).not.toBeNull();
      wins[state.winner!]++;
    }
    expect(Math.min(wins.A, wins.B)).toBeGreaterThan(150); // neither seat is hopeless
  });
}
