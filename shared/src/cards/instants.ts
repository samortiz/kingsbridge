import type { DamageType, ResourceType } from "../types.ts";
import { cost, healAll } from "./build.ts";
import type { AutoEffect, Defence, InstantCard } from "./types.ts";

function boost(id: string, name: string, pips: string, type: DamageType, amount = 3): InstantCard {
  return { kind: "instant", id, name, timing: "any", cost: cost(pips), use: { op: "boost", damage: { type, amount } } };
}

function shield(id: string, name: string, pips: string, strongAgainst: ResourceType): InstantCard {
  const options = [{ type: "any", amount: 2 }, { type: strongAgainst, amount: 5 }] as const;
  return { kind: "instant", id, name, timing: "any", cost: cost(pips), use: { op: "shield", options } };
}

function guard(id: string, name: string, pips: string, options: readonly Defence[], ...then: AutoEffect[]): InstantCard {
  return { kind: "instant", id, name, timing: "any", cost: cost(pips), use: { op: "shield", options }, ...(then.length > 0 ? { then } : {}) };
}

export const INSTANTS: readonly InstantCard[] = [
  boost("flaming-sword", "Flaming Sword", "FF", "fire"),
  boost("splash", "Splash", "WW", "water"),
  boost("rot", "Rot", "GG", "food"),
  boost("zap", "Zap", "EE", "electric"),
  shield("fire-shield", "Fire Shield", "FF", "water"),
  shield("water-shield", "Water Shield", "WW", "fire"),
  shield("leaf-shield", "Leaf Shield", "GG", "electric"),
  shield("energy-shield", "Energy Shield", "EE", "food"),
  {
    kind: "instant",
    id: "shield",
    name: "Shield",
    timing: "any",
    cost: cost("**"),
    use: { op: "shield", options: [{ type: "any", amount: 3 }] },
  },
  boost("kindle", "Kindle", "F", "fire", 2),
  boost("inferno", "Inferno", "FFF", "fire", 5),
  guard("bubble", "Bubble", "W", [{ type: "any", amount: 1 }, { type: "fire", amount: 3 }]),
  boost("tidal-force", "Tidal Force", "WWW", "water", 5),
  boost("vitamins", "Vitamins", "G", "food", 2),
  guard("overgrowth", "Overgrowth", "GGG", [{ type: "any", amount: 4 }], healAll(2, "anywhere")),
  boost("static", "Static", "E", "electric", 2),
  guard("force-field", "Force Field", "EEE", [{ type: "any", amount: 6 }]),
  guard("dodge", "Dodge", "*", [{ type: "any", amount: 2 }]),
  { ...boost("sneak-attack", "Sneak Attack", "**", "untyped", 2), then: [{ op: "draw", count: 1 }] },
];
