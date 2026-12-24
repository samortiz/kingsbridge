import { cost, FREE } from "./build.ts";
import type { EffectCard } from "./types.ts";

export const EFFECTS: readonly EffectCard[] = [
  { kind: "effect", id: "untap", name: "Untap", cost: FREE, use: { op: "untapCreature" } },
  { kind: "effect", id: "restore", name: "Restore", cost: FREE, use: { op: "untapResources", count: 2 } },
  { kind: "effect", id: "boost", name: "Boost", cost: FREE, use: { op: "draw", count: 1 } },
  { kind: "effect", id: "salvage", name: "Salvage", cost: cost("**", "mix"), use: { op: "salvage", look: 5, keep: 1 } },
  { kind: "effect", id: "swap", name: "Swap", cost: cost("***", "mix"), use: { op: "swapResource" } },
  { kind: "effect", id: "fire-bomb", name: "Fire Bomb", cost: cost("FF*"), use: { op: "destroyResource" } },
];
