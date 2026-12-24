import type { ResourceCard } from "./types.ts";

function resource(id: string, name: string, gives: ResourceCard["gives"], more: Partial<ResourceCard> = {}): ResourceCard {
  return { kind: "resource", id, name, gives, choice: false, basic: false, ...more };
}

export const RESOURCES: readonly ResourceCard[] = [
  resource("fire", "Fire", ["fire"], { basic: true }),
  resource("water", "Water", ["water"], { basic: true }),
  resource("food", "Food", ["food"], { basic: true }),
  resource("electric", "Electric", ["electric"], { basic: true }),
  resource("no-type", "No Type", ["none"], { basic: true }),
  resource("fire-x2", "Fire x2", ["fire", "fire"]),
  resource("water-x2", "Water x2", ["water", "water"]),
  resource("food-x2", "Food x2", ["food", "food"]),
  resource("electric-x2", "Electric x2", ["electric", "electric"]),
  resource("electric-and-fire", "Electric + Fire", ["electric", "fire"]),
  resource("water-and-food", "Water + Food", ["water", "food"]),
  resource("electric-or-fire", "Electric or Fire", ["electric", "fire"], { choice: true }),
  resource("water-or-food", "Water or Food", ["water", "food"], { choice: true }),
];
