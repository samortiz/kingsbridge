import type { ResourceType } from "../types.ts";
import { cost } from "./build.ts";
import type { InstantCard } from "./types.ts";

function boost(id: string, name: string, pips: string, type: ResourceType): InstantCard {
  return { kind: "instant", id, name, timing: "any", cost: cost(pips), use: { op: "boost", damage: { type, amount: 3 } } };
}

function shield(id: string, name: string, pips: string, strongAgainst: ResourceType): InstantCard {
  const options = [{ type: "any", amount: 2 }, { type: strongAgainst, amount: 5 }] as const;
  return { kind: "instant", id, name, timing: "any", cost: cost(pips), use: { op: "shield", options } };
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
];
