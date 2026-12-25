import type { GameState, Pending, PlayerState } from "./types.ts";

const copyPlayer = (player: PlayerState): PlayerState => ({
  ...player,
  hand: [...player.hand],
  deck: [...player.deck],
  resourceDeck: [...player.resourceDeck],
  discard: [...player.discard],
  discardedThisRound: [...player.discardedThisRound],
  destroyed: [...player.destroyed],
  kingStatuses: [...player.kingStatuses],
  resources: player.resources.map((resource) => ({ ...resource })),
});

function copyPending(pending: Pending): Pending {
  if (pending.type !== "attack") return { ...pending };
  const { attack } = pending;
  return {
    ...pending,
    attack: { ...attack, damage: [...attack.damage], shields: [...attack.shields] },
  };
}

/** An independent copy. Cards, damage and statuses are shared, because they are never changed in place. */
export function copyState(state: GameState): GameState {
  return {
    ...state,
    rng: [...state.rng],
    players: { A: copyPlayer(state.players.A), B: copyPlayer(state.players.B) },
    creatures: state.creatures.map((creature) => ({
      ...creature,
      enchantments: [...creature.enchantments],
      statuses: [...creature.statuses],
    })),
    pending: state.pending && copyPending(state.pending),
  };
}
