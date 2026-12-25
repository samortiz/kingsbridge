import type { CreatureSpace } from "../board.ts";
import type { AbilityEffect, Damage, Defence } from "../cards/index.ts";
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

/** Damage that comes at the end of the round: once (burn), or every round (infect). */
export interface Status {
  type: "burn" | "infect";
  damage: Damage;
}

export interface Creature {
  card: CardInstance;
  space: CreatureSpace;
  hp: number;
  tapped: boolean;
  enchantments: CardInstance[];
  statuses: Status[];
  /** Chance that its next attack misses. */
  missChance: number;
  /** Extra damage for its next attack. */
  charge?: number;
}

export interface PlayerState {
  kingHp: number;
  hand: CardInstance[];
  /** The next card to draw is last. */
  deck: CardInstance[];
  discard: CardInstance[];
  /** Kept out of reshuffles until the round ends, so cards can't loop. */
  discardedThisRound: CardInstance[];
  /** Permanently destroyed: out of the match. */
  destroyed: CardInstance[];
  resources: ResourceInPlay[];
  /** Burns on the king. */
  kingStatuses: Status[];
  /** Has drawn, and takes no more turns this round. */
  hasDrawn: boolean;
  /** Can still swap an opening hand without resources. Ends with their first action. */
  canRedeal: boolean;
}

export type TargetRef = { kind: "creature"; id: number } | { kind: "king"; player: PlayerId };

/** A declared attack, before it lands. */
export interface Attack {
  attacker: PlayerId;
  source: TargetRef;
  ability: string;
  targets: TargetRef[];
  /** For every target. Boosts are added here; "against" bonuses depend on the target and are not. */
  damage: Damage[];
  effects: readonly AbilityEffect[];
  shields: { target: TargetRef; options: readonly Defence[] }[];
}

/** Something that waits for a choice. `player` is who has to choose. */
export type Pending =
  /** May play an instant. The attack lands once both players have passed in a row. */
  | { type: "attack"; player: PlayerId; attack: Attack; passes: number }
  /** May pay to bring back a creature that was just killed. */
  | { type: "raise"; player: PlayerId; creature: number; during: "turn" | "roundEnd" }
  /** Keeps some of these cards. */
  | { type: "salvage"; player: PlayerId; cards: CardInstance[] };

/** The whole match, including hidden cards. Plain data, so it can be copied and saved. */
export interface GameState {
  rng: RngState;
  round: number;
  active: PlayerId;
  firstToDraw: PlayerId | null;
  players: Record<PlayerId, PlayerState>;
  creatures: Creature[];
  pending: Pending | null;
  winner: PlayerId | "draw" | null;
  /** How many cards were made during the match, such as summoned creatures. */
  made?: number;
}

export interface AbilityUse {
  /** Position among the creature's own abilities, followed by those from its enchantments. */
  index: number;
  /** Left out for abilities that affect the user or a whole area. */
  target?: TargetRef;
  /** The enchantment to steal. */
  enchantment?: number;
  /** Also pay for the extra damage of an enchantment (Shock). */
  withBonus?: boolean;
}

/** The part of a match that everyone sees. Rules about the board also work on a player's view. */
export type Board = Pick<GameState, "creatures">;

/** Card and creature ids are CardInstance ids. `pay` lists the resource cards to tap. */
export type Action =
  | { type: "redeal" }
  | { type: "playResource"; card: number }
  | { type: "playCreature"; card: number; space: CreatureSpace; pay: number[] }
  /** Move, use an ability, or both. `pay` covers everything together. */
  | {
      type: "useCreature";
      creature: number;
      moveTo?: CreatureSpace;
      /** Pays for a jump (Twinkle) instead of walking. */
      jump?: boolean;
      ability?: AbilityUse;
      pay: number[];
    }
  | { type: "playEnchantment"; card: number; creature: number; pay: number[] }
  /** `choose` depends on the card: a creature, resources, or for Swap yours and then theirs. */
  | { type: "playEffect"; card: number; choose: number[]; pay: number[] }
  | { type: "kingAttack"; damageType: DamageType; target: number; pay: number[] }
  | { type: "draw" }
  // Answers to something pending:
  /** Plays an instant. A shield names the target it protects. */
  | { type: "respond"; card: number; protect?: TargetRef; pay: number[] }
  | { type: "raise"; pay: number[] }
  | { type: "keep"; card: number }
  | { type: "pass" }
  /** Allowed at any time, and never listed as a legal action. */
  | { type: "concede" };

/** What happened, in order. The client animates these and writes the game log from them. */
export type GameEvent =
  | { type: "redealt"; player: PlayerId; cards: CardInstance[] }
  | { type: "resourcePlayed"; player: PlayerId; card: CardInstance }
  | { type: "creaturePlayed"; player: PlayerId; card: CardInstance; space: CreatureSpace }
  | { type: "resourcesTapped"; player: PlayerId; cards: number[] }
  /** `path` includes the starting space. */
  | { type: "creatureMoved"; creature: number; path: CreatureSpace[]; jump: boolean }
  | {
      type: "attacked";
      player: PlayerId;
      source: TargetRef;
      ability: string;
      targets: TargetRef[];
    }
  | { type: "missed"; creature: number }
  | { type: "instantPlayed"; player: PlayerId; card: CardInstance; protect?: TargetRef }
  | { type: "damaged"; target: TargetRef; amount: number; blocked: number; hp: number; cause: "attack" | "cost" | "thorns" | "blast" | Status["type"] }
  | { type: "healed"; creature: number; amount: number; hp: number }
  | { type: "kingHealed"; player: PlayerId; amount: number; hp: number }
  /** `amount` is what its next attack gets in total. */
  | { type: "charged"; creature: number; amount: number }
  | { type: "creatureSummoned"; player: PlayerId; card: CardInstance; space: CreatureSpace }
  | { type: "resourceMade"; player: PlayerId; card: CardInstance }
  /** Cards lost from the hand. Everyone sees the discards. */
  | { type: "cardsDiscarded"; player: PlayerId; cards: CardInstance[] }
  /** A creature does something by itself. */
  | { type: "triggered"; card: CardInstance; when: "arrival" | "lastWish" | "everyRound" }
  | { type: "abilityUsed"; player: PlayerId; creature: number; ability: string }
  | { type: "creatureTapped"; creature: number }
  | { type: "creatureUntapped"; creature: number }
  | { type: "blinded"; creature: number }
  | { type: "statusAdded"; target: TargetRef; status: Status["type"] }
  | { type: "creatureDied"; card: CardInstance; space: CreatureSpace; enchantments: CardInstance[] }
  | { type: "creatureRaised"; creature: number; hp: number }
  | { type: "enchantmentPlayed"; player: PlayerId; card: CardInstance; creature: number }
  | { type: "enchantmentStolen"; player: PlayerId; card: CardInstance; creature: number }
  | { type: "effectPlayed"; player: PlayerId; card: CardInstance }
  | { type: "resourcesUntapped"; player: PlayerId; cards: number[] }
  | { type: "resourcesSwapped"; player: PlayerId; gave: CardInstance; got: CardInstance }
  | { type: "resourceDestroyed"; player: PlayerId; card: CardInstance }
  /** Salvage: the cards looked at, then the one kept. */
  | { type: "cardsSeen"; player: PlayerId; cards: CardInstance[] }
  | { type: "cardsKept"; player: PlayerId; cards: CardInstance[] }
  | { type: "deckReshuffled"; player: PlayerId }
  | { type: "cardsDrawn"; player: PlayerId; cards: CardInstance[] }
  | { type: "roundStarted"; round: number; first: PlayerId }
  | { type: "gameOver"; winner: PlayerId | "draw" };

export type ActionResult = { state: GameState; events: GameEvent[] } | { error: string };
