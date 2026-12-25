import { expect, test } from "vitest";
import {
  abilitiesOf, CARDS, createGame, legalActions, playerToAct, RESOURCE_TYPES, STARTER_DECKS, TOKENS,
  type Action, type Card, type GameState, type PlayerId,
} from "../../src/index.ts";
import { randomInt, seedRng, type RngState } from "../../src/engine/rng.ts";
import { act, stateChecker } from "./helpers.ts";

/** Picks a kind of action first, so long lists such as king attacks don't drown out the rest. */
function randomAction(rng: RngState, actions: Action[]): Action {
  // Answers to something pending: anything goes.
  if (!actions.some((action) => action.type === "draw")) return actions[randomInt(rng, actions.length)]!;
  const others = actions.filter((action) => action.type !== "draw");
  // Mostly play on, so that rounds have some action in them.
  if (others.length === 0 || randomInt(rng, 8) === 0) return { type: "draw" };
  const kinds = [...new Set(others.map((action) => action.type))];
  const kind = kinds[randomInt(rng, kinds.length)];
  const choices = others.filter((action) => action.type === kind);
  return choices[randomInt(rng, choices.length)]!;
}

const starters = Object.values(STARTER_DECKS);
const specials = CARDS.filter((card): card is Exclude<Card, { kind: "resource" }> => card.kind !== "resource");
const resources = CARDS.filter((card) => card.kind === "resource");

/** Any cards at all, with enough resources of every type to play them. */
function randomDeck(rng: RngState): string[] {
  const pick = (from: typeof CARDS) => from[randomInt(rng, from.length)]!.id;
  // Half of them have one type, so that the most expensive abilities get used too.
  const type = RESOURCE_TYPES[randomInt(rng, RESOURCE_TYPES.length)]!;
  if (randomInt(rng, 2) === 0) {
    const own = specials.filter((card) => card.cost.pips.every((pip) => pip === type || pip === "any"));
    return [...Array<string>(20).fill(type), ...Array.from({ length: 20 }, () => pick(own))];
  }
  return [...Array.from({ length: 20 }, () => pick(resources)), ...Array.from({ length: 20 }, () => pick(specials))];
}

/** Every fourth match uses starter decks, the others random ones. */
export function decksFor(game: number) {
  const rng = seedRng(`decks ${game}`);
  if (game % 4 === 0) return { A: starters[(game / 4) % 4]!, B: starters[(game / 16 | 0) % 4]! };
  return { A: randomDeck(rng), B: randomDeck(rng) };
}

export function playRandomly(game: number, before?: (state: GameState, action: Action) => void) {
  const rng = seedRng(`player ${game}`);
  const history: [PlayerId, Action][] = [];
  let state = createGame({ seed: `game ${game}`, decks: decksFor(game) });
  const check = stateChecker(state);
  while (!state.winner && history.length < 15_000) {
    const player = playerToAct(state);
    const action = randomAction(rng, legalActions(state, player));
    before?.(state, action);
    state = act(state, player, action);
    history.push([player, action]);
    check(state);
  }
  return { state, history };
}

/** Enough for every card and ability to be used. */
const PER_PART = 120;

/** Plays random matches. Two test files each take a part, so that they run side by side. */
export function testRandomMatches(part: number): void {
  test(`${PER_PART} random matches finish with every card accounted for (part ${part})`, { timeout: 60_000 }, () => {
    const wins = { A: 0, B: 0, draw: 0 };
    const used = new Set<string>();
    const note = (state: GameState, action: Action) => {
      if (action.type === "useCreature" && action.ability) {
        const creature = state.creatures.find((c) => c.card.id === action.creature)!;
        const ability = abilitiesOf(creature)[action.ability.index]!;
        used.add(ability.name + (action.ability.withBonus ? " with bonus" : ""));
      }
      if (action.type === "useCreature" && action.jump) used.add("Jump");
      if (action.type === "raise") used.add("Raise");
      if ("card" in action) {
        const hand = Object.values(state.players).flatMap((player) => player.hand);
        const card = hand.find((c) => c.id === action.card);
        if (card) used.add(card.cardId);
      }
    };
    for (let game = part * PER_PART; game < (part + 1) * PER_PART; game++) {
      const { state } = playRandomly(game, note);
      expect(state.winner, `game ${game} never ended`).not.toBeNull();
      wins[state.winner!]++;
    }
    expect(Math.min(wins.A, wins.B)).toBeGreaterThan(PER_PART * 0.3); // neither seat is hopeless
    // Every card was played and every ability used, so all of them take part in these checks.
    const abilities = [...CARDS, ...TOKENS].flatMap((card) => (card.kind === "creature" ? card.abilities : "ability" in card && card.ability ? [card.ability] : []));
    const wanted = [...specials.map((card) => card.id), ...abilities.map((ability) => ability.name), "Raise"];
    expect(wanted.filter((name) => !used.has(name))).toEqual([]);
    expect([...used].some((name) => name.endsWith("with bonus"))).toBe(true);
  });
}
