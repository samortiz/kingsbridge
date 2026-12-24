/** The seeded random generator (sfc32). Its state lives in the game state, so matches replay exactly. */
export type RngState = [number, number, number, number];

/** Turns any text into a starting state. */
export function seedRng(seed: string): RngState {
  let a = 1779033703, b = 3144134277, c = 1013904242, d = 2773480762;
  for (let i = 0; i < seed.length; i++) {
    const k = seed.charCodeAt(i);
    a = b ^ Math.imul(a ^ k, 597399067);
    b = c ^ Math.imul(b ^ k, 2869860233);
    c = d ^ Math.imul(c ^ k, 951274213);
    d = a ^ Math.imul(d ^ k, 2716044179);
  }
  const rng: RngState = [a >>> 0, b >>> 0, c >>> 0, d >>> 0];
  // The first few numbers of similar seeds are alike, so skip them.
  for (let i = 0; i < 15; i++) nextRandom(rng);
  return rng;
}

/** The next number from 0 up to, but not including, 1. Advances `rng`. */
export function nextRandom(rng: RngState): number {
  const [a, b, c, d] = rng;
  const sum = (a + b + d) | 0;
  rng[0] = (b ^ (b >>> 9)) >>> 0;
  rng[1] = (c + (c << 3)) >>> 0;
  rng[2] = (((c << 21) | (c >>> 11)) + sum) >>> 0;
  rng[3] = (d + 1) >>> 0;
  return (sum >>> 0) / 4294967296;
}

export function randomInt(rng: RngState, below: number): number {
  return Math.floor(nextRandom(rng) * below);
}

/** Shuffles in place. */
export function shuffle<T>(rng: RngState, items: T[]): void {
  for (let i = items.length - 1; i > 0; i--) {
    const j = randomInt(rng, i + 1);
    [items[i], items[j]] = [items[j]!, items[i]!];
  }
}
