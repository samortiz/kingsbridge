import type { CreatureSpace } from "../board.ts";
import type { DamageType } from "../types.ts";
import type { RngState } from "./rng.ts";

export type PlayerId = "A" | "B";

/** One physical card in a match. `owner` decides whose discard pile it goes to. */
export interface CardInstance {
  id: number;
  cardId: string;
  owner: PlayerId;
}

export interface ResourceInPlay {
  card: CardInstance;
  tapped: boolean;
}

export interface Creature {
  card: CardInstance;
  space: CreatureSpace;
  hp: number;
  tapped: boolean;
}

export interface PlayerState {
  kingHp: number;
  hand: CardInstance[];
  /** The next card to draw is last. */
  deck: CardInstance[];
  discard: CardInstance[];
  /** Kept out of reshuffles until the round ends, so cards can't loop. */
  discardedThisRound: CardInstance[];
  resources: ResourceInPlay[];
  /** Has drawn, and takes no more turns this round. */
  hasDrawn: boolean;
  /** Can still swap an opening hand without resources. Ends with their first action. */
  canRedeal: boolean;
}

/** The whole match, including hidden cards. Plain data, so it can be copied and saved. */
export interface GameState {
  rng: RngState;
  round: number;
  active: PlayerId;
  firstToDraw: PlayerId | null;
  players: Record<PlayerId, PlayerState>;
  creatures: Creature[];
  winner: PlayerId | "draw" | null;
}

export type TargetRef = { kind: "creature"; id: number } | { kind: "king"; player: PlayerId };

/** Card and creature ids are CardInstance ids. `pay` lists the resource cards to tap. */
export type Action =
  | { type: "redeal" }
  | { type: "playResource"; card: number }
  | { type: "playCreature"; card: number; space: CreatureSpace; pay: number[] }
  /** Move, use an ability, or both. `ability` is its position on the card. */
  | {
      type: "useCreature";
      creature: number;
      moveTo?: CreatureSpace;
      ability?: { index: number; target: TargetRef };
      pay: number[];
    }
  | { type: "kingAttack"; damageType: DamageType; target: number; pay: number[] }
  | { type: "draw" }
  /** Allowed at any time, and never listed as a legal action. */
  | { type: "concede" };

/** What happened, in order. The client animates these and writes the game log from them. */
export type GameEvent =
  | { type: "redealt"; player: PlayerId; cards: CardInstance[] }
  | { type: "resourcePlayed"; player: PlayerId; card: CardInstance }
  | { type: "creaturePlayed"; player: PlayerId; card: CardInstance; space: CreatureSpace }
  | { type: "resourcesTapped"; player: PlayerId; cards: number[] }
  /** `path` includes the starting space. */
  | { type: "creatureMoved"; creature: number; path: CreatureSpace[] }
  | {
      type: "attacked";
      player: PlayerId;
      source: TargetRef;
      ability: string;
      target: TargetRef;
    }
  | { type: "damaged"; target: TargetRef; amount: number; blocked: number; hp: number }
  | { type: "creatureDied"; card: CardInstance; space: CreatureSpace }
  | { type: "deckReshuffled"; player: PlayerId }
  | { type: "cardsDrawn"; player: PlayerId; cards: CardInstance[] }
  | { type: "roundStarted"; round: number; first: PlayerId }
  | { type: "gameOver"; winner: PlayerId | "draw" };

export type ActionResult = { state: GameState; events: GameEvent[] } | { error: string };
