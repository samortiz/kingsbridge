import { deck, STARTER_DECKS, STRONG_DECKS } from "./decks.ts";
import type { BotLevel } from "./economy.ts";
import type { ResourceType } from "./types.ts";

// The ladder: named computer opponents, from easy to hard (docs/ladder.md).

export interface LadderOpponent {
  id: string;
  name: string;
  /** What it says about itself. */
  motto: string;
  types: readonly ResourceType[];
  /** The card whose drawing is its portrait. */
  portrait: string;
  deck: readonly string[];
}

export interface LadderTier {
  name: string;
  level: BotLevel;
  /** Coins for the first win against each opponent. */
  reward: number;
  opponents: readonly LadderOpponent[];
}

/** Everyone in a tier has to be beaten before the next one opens. Inside a tier, the order is free. */
export const LADDER: readonly LadderTier[] = [
  {
    name: "The Four Gates", level: "easy", reward: 50,
    opponents: [
      { id: "cinder", name: "Cinder", motto: "Mind the sparks.", types: ["fire"], portrait: "candle", deck: STARTER_DECKS.fire },
      { id: "brook", name: "Brook", motto: "I just go with the flow.", types: ["water"], portrait: "dace", deck: STARTER_DECKS.water },
      { id: "fern", name: "Fern", motto: "Everything grows, if you wait.", types: ["food"], portrait: "furry", deck: STARTER_DECKS.food },
      { id: "sparky", name: "Sparky", motto: "Don't touch the wires!", types: ["electric"], portrait: "spark", deck: STARTER_DECKS.electric },
    ],
  },
  {
    name: "The Keepers", level: "normal", reward: 100,
    opponents: [
      { id: "coral", name: "Coral", motto: "My reef is never empty.", types: ["water"], portrait: "octopus", deck: STRONG_DECKS.reef },
      { id: "melissa", name: "Queen Melissa", motto: "One sting is nothing. Try a hundred.", types: ["food"], portrait: "beehive", deck: STRONG_DECKS.hive },
      { id: "ash", name: "Ash", motto: "What burns comes back as embers.", types: ["fire"], portrait: "ember-cat", deck: STRONG_DECKS.embers },
      { id: "cogsworth", name: "Professor Cogs", motto: "My machines don't get tired.", types: ["electric"], portrait: "robot", deck: STRONG_DECKS.machines },
    ],
  },
  {
    name: "The Alchemists", level: "hard", reward: 175,
    opponents: [
      { id: "sal", name: "Steamer Sal", motto: "Fire and water? That's called steam.", types: ["fire", "water"], portrait: "steam-engine", deck: STRONG_DECKS.fireWater },
      { id: "mae", name: "Stormy Mae", motto: "Never swim in a thunderstorm.", types: ["water", "electric"], portrait: "electric-eel", deck: STRONG_DECKS.waterElectric },
      { id: "pepper", name: "Chef Pepper", motto: "You're on the menu.", types: ["fire", "food"], portrait: "burning-cheese", deck: STRONG_DECKS.fireFood },
    ],
  },
  {
    name: "The Champions", level: "hard", reward: 275,
    opponents: [
      {
        id: "oakhart", name: "Sir Oakhart", motto: "Roots run deeper than walls.", types: ["food"], portrait: "bear",
        deck: STRONG_DECKS.food,
      },
      {
        id: "scorcha", name: "Lady Scorcha", motto: "Kneel, or burn.", types: ["fire"], portrait: "dragon",
        deck: deck({ "fire-x2": 3, "fire": 13, "candle": 3, "fire-ball": 3, "soldier": 3, "fencer": 3, "campfire": 1, "shield": 3, "dodge": 3, "kindle": 3, "flaming-sword": 2 }),
      },
      {
        id: "tide", name: "Admiral Tide", motto: "The sea has never lost.", types: ["water"], portrait: "whale",
        deck: deck({ "water-x2": 3, "water": 13, "whale": 3, "soldier": 3, "fencer": 3, "trout": 3, "the-spy": 1, "shield": 3, "tidal-force": 2, "dodge": 3, "splash": 3 }),
      },
      {
        id: "voltaire", name: "Baron Voltaire", motto: "You won't even see the flash.", types: ["electric"], portrait: "thunderbird",
        deck: deck({ "electric-x2": 3, "electric": 13, "twinkle": 3, "electric-eel": 3, "soldier": 3, "spark": 3, "thunderbird": 1, "static": 3, "shield": 3, "dodge": 3, "force-field": 2 }),
      },
    ],
  },
  {
    name: "The Throne", level: "hard", reward: 750,
    opponents: [
      {
        id: "aldric", name: "King Aldric", motto: "Every bridge in the land is mine. So is this one.", types: ["fire", "water"], portrait: "knight",
        deck: deck({
          "fire-and-water": 3, "fire-x2": 3, "water-x2": 3, "fire-or-water": 3, "fire": 3, "water": 1,
          "steam-engine": 3, "whale": 2, "soldier": 3, "fencer": 3, "candle": 2, "shield": 3, "dodge": 3, "kindle": 3, "flaming-sword": 2,
        }),
      },
    ],
  },
];

export function findOpponent(id: string): { tier: LadderTier; opponent: LadderOpponent } | undefined {
  for (const tier of LADDER) {
    const opponent = tier.opponents.find((one) => one.id === id);
    if (opponent) return { tier, opponent };
  }
  return undefined;
}

export const isTierBeaten = (tier: LadderTier, beaten: readonly string[]): boolean => tier.opponents.every(({ id }) => beaten.includes(id));

/** How many tiers are open to someone who has beaten these opponents. */
export function openTiers(beaten: readonly string[]): number {
  const first = LADDER.findIndex((tier) => !isTierBeaten(tier, beaten));
  return first < 0 ? LADDER.length : first + 1;
}

export const canFight = (id: string, beaten: readonly string[]): boolean =>
  LADDER.slice(0, openTiers(beaten)).some(({ opponents }) => opponents.some((one) => one.id === id));
