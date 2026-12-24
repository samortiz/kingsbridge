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
  /** Every creature in range except the user, on both sides. */
  | { who: "area"; range: number; king: boolean }
  | { who: "self" }
  /** One of your own creatures. `type` limits it to creatures of that type. */
  | { who: "friend"; range: Range; self: boolean; type?: ResourceType }
  /** A creature of either side that has an enchantment. */
  | { who: "enchanted"; range: Range }
  /** Any free space on the board. */
  | { who: "space" };

export type AbilityEffect =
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
  /** Null when the card prints no name. */
  name: string | null;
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
    | { op: "untapCreature" }
    | { op: "untapResources"; count: number }
    | { op: "draw"; count: number }
    | { op: "salvage"; look: number; keep: number }
    | { op: "swapResource" }
    | { op: "destroyResource" };
}

export type Card = ResourceCard | CreatureCard | InstantCard | EnchantmentCard | EffectCard;
export type CardKind = Card["kind"];
