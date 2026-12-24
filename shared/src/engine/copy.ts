import type { GameState, PlayerState } from "./types.ts";

const copyPlayer = (player: PlayerState): PlayerState => ({
  ...player,
  hand: [...player.hand],
  deck: [...player.deck],
  discard: [...player.discard],
  discardedThisRound: [...player.discardedThisRound],
  resources: player.resources.map((resource) => ({ ...resource })),
});

/** An independent copy. Card instances are shared, because they never change. */
export function copyState(state: GameState): GameState {
  return {
    ...state,
    rng: [...state.rng],
    players: { A: copyPlayer(state.players.A), B: copyPlayer(state.players.B) },
    creatures: state.creatures.map((creature) => ({ ...creature })),
  };
}
