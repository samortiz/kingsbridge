import type { PlayerId, Space } from "@kingsbridge/shared";

/** Where each space is, in percent of the board, with player A at the bottom. */
const PLACES: Record<Space, readonly [number, number]> = {
  KB: [50, 7],
  T1: [18, 27], T2: [39.5, 27], T3: [60.5, 27], T4: [82, 27],
  M1: [9.5, 50], M2: [29.75, 50], M3: [50, 50], M4: [70.25, 50], M5: [90.5, 50],
  B1: [18, 73], B2: [39.5, 73], B3: [60.5, 73], B4: [82, 73],
  KA: [50, 93],
};

/** A space in percent of the board as this player sees it. */
export const place = (space: Space, bottom: PlayerId): readonly [number, number] => {
  const [x, y] = PLACES[space];
  return bottom === "A" ? [x, y] : [100 - x, 100 - y];
};
