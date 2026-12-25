import type { DamageType, ResourceType } from "../types.ts";

/** One circle in a cost. A black pip ("any") accepts every type, including No Type. */
export type Pip = ResourceType | "any";

export interface Cost {
  pips: readonly Pip[];
  /** Printed "mix": the black pips may be paid with different types. */
  mix: boolean;
}

export interface Damage {
  type: DamageType;
  amount: number;
}

/** Lowers damage of one type, or of every type ("any", printed as black). */
export interface Defence {
  type: ResourceType | "any";
  amount: number;
}

/** A distance in lines. Range 1 includes creatures sharing the space. */
export type Range = number | "anywhere";

/** Whether kings can be targeted. "adjacent": only from distance 1, whatever the range. */
export type HitsKing = boolean | "adjacent";

export type Target =
  | { who: "enemy"; range: Range; king: HitsKing }
  /** Every creature in range except the user: on both sides, or only enemies. */
  | { who: "area"; range: Range; king: boolean; enemies?: boolean }
  | { who: "self" }
  /** One of your own creatures. `type` limits it to creatures of that type. */
  | { who: "friend"; range: Range; self: boolean; type?: ResourceType }
  /** A creature of either side that has an enchantment. */
  | { who: "enchanted"; range: Range }
  /** Any free space on the board. */
  | { who: "space" }
  /** Nothing to choose: all its effects happen by themselves. */
  | { who: "none" };

/**
 * Something that happens by itself, without choices: from an ability, an effect card, or a creature that enters or dies.
 * Ranges count from the creature it comes from. Effect cards reach the whole board.
 */
export type AutoEffect =
  /** Puts creatures that aren't cards on free spaces next to the creature, or to your king. */
  | { op: "summon"; token: string; count: number }
  /** Damages every enemy creature in range. */
  | { op: "blast"; damage: Damage; range: Range }
  /** Damages an enemy creature picked at random, several times. */
  | { op: "strike"; damage: Damage; times: number }
  | { op: "tapEnemies"; range: Range }
  /** Heals all your creatures in range. */
  | { op: "healAll"; amount: number; range: Range }
  | { op: "healKing"; amount: number }
  /** All your creatures in range do more damage with their next attack. */
  | { op: "charge"; amount: number; range: Range }
  | { op: "untapAll"; range: Range }
  | { op: "draw"; count: number }
  /** The opponent loses cards from the hand, picked at random. */
  | { op: "discard"; count: number }
  /** Makes a resource card out of nothing. It enters tapped. */
  | { op: "makeResource"; card: string };

const AUTO: ReadonlySet<string> = new Set<AutoEffect["op"]>([
  "summon", "blast", "strike", "tapEnemies", "healAll", "healKing", "charge", "untapAll", "draw", "discard", "makeResource",
]);
export const isAuto = (effect: { op: string }): effect is AutoEffect => AUTO.has(effect.op);

export type AbilityEffect =
  | AutoEffect
  /** Damages the other enemy creatures next to the target. */
  | { op: "chain"; damage: Damage }
  | { op: "heal"; amount: number }
  | { op: "healSelf"; amount: number }
  | { op: "damageSelf"; amount: number }
  | { op: "killSelf" }
  | { op: "killTarget" }
  | { op: "tapTarget" }
  /** The target may miss its next attack. */
  | { op: "blind"; missChance: number }
  /** Damage at the end of every round until the target dies. */
  | { op: "infect"; damage: Damage }
  /** Damage once, at the end of this round. */
  | { op: "burn"; damage: Damage }
  | { op: "stealEnchantment" }
  | { op: "teleport" };

export interface Ability {
  name: string;
  cost: Cost;
  /** The cost is paid once for every this many HP left on the target, rounded up. */
  costPerTargetHp?: number;
  target: Target;
  damage: readonly Damage[];
  effects: readonly AbilityEffect[];
  /** Replaces the move, so another ability can still be used afterwards. */
  asMove?: boolean;
}

/** Always-on properties, from a creature or from an enchantment on it. */
export interface Traits {
  defence?: readonly Defence[];
  /** Spaces per move, normally 1. */
  moves?: number;
  /** Damage to an enemy creature that attacks it from distance 1 or less. */
  thorns?: number;
  /** HP it heals at the end of every round. */
  regrow?: number;
  /** For your other creatures within 1. */
  aura?: { damage?: number; defence?: Defence };
  /** Happens when it dies. */
  lastWish?: readonly AutoEffect[];
  /** Happens at the start of every round. Can't do damage. */
  everyRound?: readonly AutoEffect[];
}

interface CardBase {
  id: string;
  name: string;
}

export interface ResourceCard extends CardBase {
  kind: "resource";
  /** What tapping the card gives. "none" (No Type) only pays black pips. */
  gives: readonly (ResourceType | "none")[];
  /** Printed "OR": gives one of the types instead of all of them. */
  choice: boolean;
  /** Basic resources are free and unlimited in decks. */
  basic: boolean;
}

export interface CreatureCard extends CardBase {
  kind: "creature";
  cost: Cost;
  hp: number;
  abilities: readonly Ability[];
  traits: Traits & {
    haste?: boolean;
    /** Happens when it enters from the hand. */
    arrival?: readonly AutoEffect[];
    /** Extra damage on attacks against creatures of a type. */
    bonus?: { against: ResourceType; damage: Damage };
    sharesSpace?: boolean;
    /** Can't be targeted from distance 2 or more. */
    rangedImmune?: boolean;
    /** When killed, may pay to return with this much HP. */
    raise?: { cost: Cost; hp: number };
  };
}

export interface InstantCard extends CardBase {
  kind: "instant";
  /** "ownTurn" is the spec's "instant on-turn". */
  timing: "any" | "ownTurn";
  cost: Cost;
  /** A boost adds damage to an attack. A shield uses whichever one option blocks most. */
  use: { op: "boost"; damage: Damage } | { op: "shield"; options: readonly Defence[] };
  /** Happens as soon as it is played. */
  then?: readonly AutoEffect[];
}

export interface EnchantmentCard extends CardBase {
  kind: "enchantment";
  cost: Cost;
  traits: Traits & {
    /** Raises maximum and current HP. */
    maxHp?: number;
    /** Extra damage that can be bought once per attack. */
    attackBonus?: { cost: Cost; damage: Damage };
  };
  /** An ability the creature gains. */
  ability?: Ability;
}

export interface EffectCard extends CardBase {
  kind: "effect";
  cost: Cost;
  use:
    | { op: "auto"; effects: readonly AutoEffect[] }
    | { op: "untapCreature" }
    | { op: "untapResources"; count: number }
    | { op: "draw"; count: number }
    | { op: "salvage"; look: number; keep: number }
    | { op: "swapResource" }
    | { op: "destroyResource" };
}

export type Card = ResourceCard | CreatureCard | InstantCard | EnchantmentCard | EffectCard;
export type CardKind = Card["kind"];
