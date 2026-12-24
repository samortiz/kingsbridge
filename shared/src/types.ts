export const GAME_NAME = "KingsBridge";

/** The four coloured resource types. */
export const RESOURCE_TYPES = ["fire", "water", "food", "electric"] as const;
export type ResourceType = (typeof RESOURCE_TYPES)[number];

export type DamageType = ResourceType | "untyped";

/** Response of GET /api/health. */
export interface Health {
  ok: true;
  game: string;
}
