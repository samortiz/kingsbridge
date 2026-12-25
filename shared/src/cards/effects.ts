import { blast, charge, cost, drawCards, FREE, healAll, strike, summon } from "./build.ts";
import type { AutoEffect, EffectCard } from "./types.ts";

const auto = (id: string, name: string, pips: string, ...effects: AutoEffect[]): EffectCard =>
  ({ kind: "effect", id, name, cost: cost(pips), use: { op: "auto", effects } });

export const EFFECTS: readonly EffectCard[] = [
  { kind: "effect", id: "untap", name: "Untap", cost: FREE, use: { op: "untapCreature" } },
  { kind: "effect", id: "restore", name: "Restore", cost: FREE, use: { op: "untapResources", count: 2 } },
  { kind: "effect", id: "boost", name: "Boost", cost: FREE, use: { op: "draw", count: 2 } },
  { kind: "effect", id: "salvage", name: "Salvage", cost: cost("**", "mix"), use: { op: "salvage", look: 5, keep: 1 } },
  { kind: "effect", id: "swap", name: "Swap", cost: cost("***", "mix"), use: { op: "swapResource" } },
  { kind: "effect", id: "fire-bomb", name: "Fire Bomb", cost: cost("FF*"), use: { op: "destroyResource" } },
  auto("volcano", "Volcano", "FFF", blast("3F", "anywhere")),
  auto("fireworks", "Fireworks", "FF", strike("2F", 3)),
  auto("rain", "Rain", "W", healAll(2, "anywhere")),
  auto("flood", "Flood", "WWW", blast("1W", "anywhere"), { op: "tapEnemies", range: "anywhere" }),
  auto("fishing", "Fishing", "WW", drawCards(2)),
  auto("picnic", "Picnic", "GG", { op: "healKing", amount: 5 }),
  auto("garden", "Garden", "GG", summon("sprout", 2)),
  auto("harvest", "Harvest", "GG", { op: "makeResource", card: "food-x2" }),
  auto("overcharge", "Overcharge", "E", charge(1, "anywhere")),
  auto("lightning-strike", "Lightning Strike", "EE", strike("5E", 1)),
  auto("power-surge", "Power Surge", "EE", { op: "untapAll", range: "anywhere" }),
  auto("pickpocket", "Pickpocket", "**", { op: "discard", count: 1 }, drawCards(1)),
  auto("skeleton-army", "Skeleton Army", "****", summon("skeleton", 3)),
];
