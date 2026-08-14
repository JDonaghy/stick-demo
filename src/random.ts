// Deterministic PRNG: everything about a scene (tree shape, seed placement,
// walk gait, ASCII styling) derives from one seed chosen at page load, so a
// refresh replays the same story with visibly different details.

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Rng {
  private next: () => number;

  constructor(seed: number) {
    this.next = mulberry32(seed);
  }

  /** Random float in [min, max). */
  float(min = 0, max = 1): number {
    return min + this.next() * (max - min);
  }

  /** Random integer in [min, max] (inclusive on both ends). */
  int(min: number, max: number): number {
    return Math.floor(this.float(min, max + 1));
  }

  /** Random element of a non-empty array. */
  pick<T>(items: readonly T[]): T {
    return items[this.int(0, items.length - 1)];
  }

  /** Coin flip. */
  chance(p = 0.5): boolean {
    return this.next() < p;
  }

  /** +1 or -1. */
  sign(): 1 | -1 {
    return this.chance() ? 1 : -1;
  }
}

/** A fresh, unpredictable seed for this page load. */
export function freshSeed(): number {
  return (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
}
