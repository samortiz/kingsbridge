import {
  applyAction, legalActions, playerToAct, randomInt, seedRng,
  type Action, type BotLevel, type GameState, type PlayerId, type PlayerView, type RngState,
} from "@kingsbridge/shared";
import { evaluate } from "./evaluate.ts";
import { guessState } from "./guess.ts";

/** What a computer player gets to see: the same as a person. */
export interface Question {
  view: PlayerView;
  legal: Action[];
  /** Its own deck list. */
  deck: readonly string[];
  level: BotLevel;
  seed: string;
  /** Milliseconds Hard may think. Leave out for an answer that depends on nothing but the question. */
  time?: number;
}

/** How Hard searches: the most promising actions, tried against several guesses, a number of actions ahead. */
const SEARCH = { actions: 6, guesses: 6, ahead: 10 };

function after(state: GameState, player: PlayerId, action: Action): GameState {
  const result = applyAction(state, player, action);
  if ("error" in result) throw new Error(`The computer tried something impossible: ${result.error}`);
  return result.state;
}

/** Finishes whatever is waiting, as if nobody responds to attacks. */
function settle(state: GameState): GameState {
  while (state.pending && !state.winner) {
    const { player, type } = state.pending;
    if (type === "attack") state = after(state, player, { type: "pass" });
    // For a raise the paid choice comes first; for Salvage any card will do.
    else state = after(state, player, legalActions(state, player)[0]!);
  }
  return state;
}

/** Leaves out actions that can't be better than another one on the list, to save time. */
function worthTrying(actions: Action[]): Action[] {
  const kingAttacks = new Map<string, number>();
  for (const action of actions) {
    if (action.type !== "kingAttack") continue;
    const key = `${action.damageType}/${action.target}`;
    kingAttacks.set(key, Math.max(kingAttacks.get(key) ?? 0, action.pay.length));
  }
  return actions.filter((action) => {
    if (action.type !== "kingAttack" || actions.length < 40) return true;
    const most = kingAttacks.get(`${action.damageType}/${action.target}`)!;
    return action.pay.length === most || action.pay.length % 2 === 0;
  });
}

interface Scored {
  action: Action;
  /** Gain over drawing now, which is always possible. */
  gain: number;
}

/** Every action with what it gains at once. Drawing counts as nothing gained, because it can always be done later. */
function score(state: GameState, player: PlayerId, actions: Action[]): Scored[] {
  const now = evaluate(settle(state), player);
  return worthTrying(actions).map((action) => ({
    action,
    gain: action.type === "draw" ? 0.05 : evaluate(settle(after(state, player, action)), player) - now,
  }));
}

const best = (scored: Scored[]): Scored => scored.reduce((a, b) => (b.gain > a.gain ? b : a));

/** Plays on for both sides, each taking what looks best at once. */
function playOn(state: GameState, count: number): GameState {
  for (let i = 0; i < count && !state.winner; i++) {
    const player = playerToAct(state);
    state = after(state, player, best(score(state, player, legalActions(state, player))).action);
  }
  return settle(state);
}

function easy(state: GameState, player: PlayerId, legal: Action[], rng: RngState): Action {
  const sensible = score(state, player, legal).filter(({ gain, action }) => gain > -1 && action.type !== "draw");
  if (sensible.length === 0 || randomInt(rng, 6) === 0) {
    return legal.find(({ type }) => type === "draw" || type === "pass") ?? legal[randomInt(rng, legal.length)]!;
  }
  return sensible[randomInt(rng, sensible.length)]!.action;
}

function hard(question: Question, first: GameState, canRedeal: boolean): Action {
  const { view, legal, deck, seed, time } = question;
  const { you } = view;
  const start = performance.now();
  const promising = score(first, you, legal).sort((a, b) => b.gain - a.gain).slice(0, SEARCH.actions);
  const draw = legal.find(({ type }) => type === "draw");
  if (draw && !promising.some(({ action }) => action === draw)) promising.push({ action: draw, gain: 0 });
  if (promising.length === 1) return promising[0]!.action;
  // Each guess is tried with every action, so that all of them face the same luck.
  const totals = promising.map(() => 0);
  let guesses = 0;
  while (guesses < SEARCH.guesses && (guesses === 0 || time === undefined || performance.now() - start < time)) {
    const state = guesses === 0 ? first : guessState(view, deck, canRedeal, `${seed}/${guesses}`);
    promising.forEach(({ action }, i) => {
      totals[i]! += evaluate(playOn(after(state, you, action), SEARCH.ahead), you);
    });
    guesses++;
  }
  const values = promising.map(({ gain }, i) => totals[i]! / guesses + gain * 0.3);
  return promising[values.indexOf(Math.max(...values))]!.action;
}

/** Picks one of the legal actions. */
export function chooseAction(question: Question): Action {
  const { view, legal, deck, level, seed } = question;
  if (legal.length === 1) return legal[0]!;
  const redeal = legal.find(({ type }) => type === "redeal");
  if (redeal) return redeal;
  const state = guessState(view, deck, false, seed);
  if (level === "easy") return easy(state, view.you, legal, seedRng(seed));
  if (level === "hard") return hard(question, state, false);
  return best(score(state, view.you, legal)).action;
}
