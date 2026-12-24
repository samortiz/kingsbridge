/**
 * The board: 13 creature spaces and 2 king spaces, joined by lines.
 * T, M and B are the top, middle and bottom rows. Player A's king is at the bottom.
 */
export const CREATURE_SPACES = [
  "T1", "T2", "T3", "T4",
  "M1", "M2", "M3", "M4", "M5",
  "B1", "B2", "B3", "B4",
] as const;
export const KING_SPACES = ["KA", "KB"] as const;

export type CreatureSpace = (typeof CREATURE_SPACES)[number];
export type KingSpace = (typeof KING_SPACES)[number];
export type Space = CreatureSpace | KingSpace;

export const SPACES: readonly Space[] = [...CREATURE_SPACES, ...KING_SPACES];

export const LINES: readonly (readonly [Space, Space])[] = [
  ["KB", "T1"], ["KB", "T2"], ["KB", "T3"], ["KB", "T4"],
  ["T1", "T2"], ["T2", "T3"], ["T3", "T4"],
  ["T1", "M1"], ["T1", "M2"], ["T2", "M3"], ["T3", "M3"], ["T4", "M4"], ["T4", "M5"],
  ["M2", "M3"], ["M3", "M4"],
  ["M1", "B1"], ["M2", "B1"], ["M3", "B2"], ["M3", "B3"], ["M4", "B4"], ["M5", "B4"],
  ["B1", "B2"], ["B2", "B3"], ["B3", "B4"],
  ["KA", "B1"], ["KA", "B2"], ["KA", "B3"], ["KA", "B4"],
];

export function isKingSpace(space: Space): space is KingSpace {
  return space === "KA" || space === "KB";
}

const NEIGHBOURS = new Map<Space, Space[]>(SPACES.map((space) => [space, []]));
for (const [a, b] of LINES) {
  NEIGHBOURS.get(a)!.push(b);
  NEIGHBOURS.get(b)!.push(a);
}

/** The spaces one line away. */
export function neighbours(space: Space): readonly Space[] {
  return NEIGHBOURS.get(space)!;
}

function distancesFrom(start: Space): Map<Space, number> {
  const found = new Map<Space, number>([[start, 0]]);
  const queue: Space[] = [start];
  for (const space of queue) {
    // A route may start or end at a king, but can't pass through one.
    if (isKingSpace(space) && space !== start) continue;
    for (const next of neighbours(space)) {
      if (found.has(next)) continue;
      found.set(next, found.get(space)! + 1);
      queue.push(next);
    }
  }
  return found;
}

const DISTANCES = new Map(SPACES.map((space) => [space, distancesFrom(space)]));

/** The number of lines between two spaces, not counting routes through a king. */
export function distance(from: Space, to: Space): number {
  return DISTANCES.get(from)!.get(to)!;
}
