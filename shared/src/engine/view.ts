import { drawCount, opponentOf, playerToAct } from "./rules.ts";
import type {
  CardInstance, Creature, GameEvent, GameState, Pending, PlayerId, PlayerState, ResourceInPlay, Status,
} from "./types.ts";

interface PublicSide {
  kingHp: number;
  kingStatuses: Status[];
  handCount: number;
  deckCount: number;
  /** Resources left to come. */
  resourceDeckCount: number;
  discard: CardInstance[];
  destroyed: CardInstance[];
  resources: ResourceInPlay[];
  hasDrawn: boolean;
  /** Cards the Draw action would give now. */
  drawCount: number;
}

/** Salvage cards are only shown to the player choosing. */
export type VisiblePending =
  | Exclude<Pending, { type: "salvage" }>
  | { type: "salvage"; player: PlayerId; count: number; cards?: CardInstance[] };

/** What one player may see. */
export interface PlayerView {
  you: PlayerId;
  round: number;
  /** Whose turn it is. */
  active: PlayerId;
  /** Who has to act now. */
  toAct: PlayerId;
  pending: VisiblePending | null;
  winner: GameState["winner"];
  hand: CardInstance[];
  me: PublicSide;
  opponent: PublicSide;
  creatures: Creature[];
}

// Built field by field, so anything added to the state stays hidden until it is listed here.
const publicSide = (player: PlayerState, round: number): PublicSide => ({
  kingHp: player.kingHp,
  kingStatuses: player.kingStatuses,
  handCount: player.hand.length,
  deckCount: player.deck.length,
  resourceDeckCount: player.resourceDeck.length,
  discard: [...player.discard, ...player.discardedThisRound],
  destroyed: player.destroyed,
  resources: player.resources,
  hasDrawn: player.hasDrawn,
  drawCount: drawCount(round),
});

function visiblePending(pending: Pending | null, player: PlayerId): VisiblePending | null {
  if (pending?.type !== "salvage") return pending;
  const { cards, ...rest } = pending;
  return { ...rest, count: cards.length, ...(pending.player === player ? { cards } : {}) };
}

export function viewFor(state: GameState, player: PlayerId): PlayerView {
  return {
    you: player,
    round: state.round,
    active: state.active,
    toAct: playerToAct(state),
    pending: visiblePending(state.pending, player),
    winner: state.winner,
    hand: state.players[player].hand,
    me: publicSide(state.players[player], state.round),
    opponent: publicSide(state.players[opponentOf(player)], state.round),
    creatures: state.creatures,
  };
}

const HIDDEN = ["cardsDrawn", "cardsSeen", "cardsKept"] as const;

type HidesCards<E> = E extends { type: (typeof HIDDEN)[number] }
  ? Omit<E, "cards"> & { count: number; cards?: CardInstance[] }
  : E;

const hidesCards = (event: GameEvent): event is GameEvent & { type: (typeof HIDDEN)[number] } =>
  (HIDDEN as readonly string[]).includes(event.type);

/** An event as one player sees it: cards that go to the opponent's hand are only counted. */
export type VisibleEvent = HidesCards<GameEvent>;

export function eventsFor(events: readonly GameEvent[], player: PlayerId): VisibleEvent[] {
  return events.map((event) => {
    if (!hidesCards(event)) return event;
    const { cards, ...rest } = event;
    return { ...rest, count: cards.length, ...(event.player === player ? { cards } : {}) };
  });
}
