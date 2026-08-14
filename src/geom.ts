// Small shared math helpers used by the figure and tree generators.

export interface Point {
  x: number;
  y: number;
}

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/** Smooth 0..1 easing (cubic Hermite), used so poses/growth don't snap linearly. */
export function smoothstep(t: number): number {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
}

/** Point reached by walking `length` from `origin` at `angle` radians, where
 * 0 = straight up and positive angles sweep toward +x (SVG's y grows downward). */
export function polarUp(origin: Point, angle: number, length: number): Point {
  return {
    x: origin.x + length * Math.sin(angle),
    y: origin.y - length * Math.cos(angle),
  };
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function fmt(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(2);
}
