import { drawCount, opponentOf } from "./rules.ts";
import type { CardInstance, Creature, GameEvent, GameState, PlayerId, PlayerState, ResourceInPlay } from "./types.ts";

interface PublicSide {
  kingHp: number;
  handCount: number;
  deckCount: number;
  discard: CardInstance[];
  resources: ResourceInPlay[];
  hasDrawn: boolean;
  /** Cards the Draw action would give now. */
  drawCount: number;
}

/** What one player may see. */
export interface PlayerView {
  you: PlayerId;
  round: number;
  active: PlayerId;
  winner: GameState["winner"];
  hand: CardInstance[];
  me: PublicSide;
  opponent: PublicSide;
  creatures: Creature[];
}

// Built field by field, so anything added to the state stays hidden until it is listed here.
const publicSide = (player: PlayerState): PublicSide => ({
  kingHp: player.kingHp,
  handCount: player.hand.length,
  deckCount: player.deck.length,
  discard: [...player.discard, ...player.discardedThisRound],
  resources: player.resources,
  hasDrawn: player.hasDrawn,
  drawCount: drawCount(player),
});

export function viewFor(state: GameState, player: PlayerId): PlayerView {
  return {
    you: player,
    round: state.round,
    active: state.active,
    winner: state.winner,
    hand: state.players[player].hand,
    me: publicSide(state.players[player]),
    opponent: publicSide(state.players[opponentOf(player)]),
    creatures: state.creatures,
  };
}

type HidesCards<E> = E extends { type: "cardsDrawn" | "redealt" }
  ? Omit<E, "cards"> & { count: number; cards?: CardInstance[] }
  : E;

/** An event as one player sees it: the opponent's drawn cards are only counted. */
export type VisibleEvent = HidesCards<GameEvent>;

export function eventsFor(events: readonly GameEvent[], player: PlayerId): VisibleEvent[] {
  return events.map((event) => {
    if (event.type !== "cardsDrawn" && event.type !== "redealt") return event;
    const { cards, ...rest } = event;
    return { ...rest, count: cards.length, ...(event.player === player ? { cards } : {}) };
  });
}
