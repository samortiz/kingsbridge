export const GAME_NAME = "Last Liege";

/** The four coloured resource types. A black pip accepts any of them, or No Type. */
export const RESOURCE_TYPES = ["fire", "electric", "food", "water"] as const;
export type ResourceType = (typeof RESOURCE_TYPES)[number];

export function isResourceType(value: unknown): value is ResourceType {
  return (RESOURCE_TYPES as readonly unknown[]).includes(value);
}

/** Response of GET /api/health. */
export interface Health {
  ok: true;
  game: string;
}
