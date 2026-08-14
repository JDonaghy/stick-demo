// The tree: a randomized branch blueprint built once per load, then revealed
// progressively as the "grow" beat plays. Growth is modeled as a window of
// the overall grow-phase timeline per branch depth, so the trunk shoots up
// first and each generation of branches follows it outward — the geometry is
// recomputed fresh each frame from the current growth fraction, not animated
// by CSS/DOM tweening.

import type { Point } from "./geom";
import { clamp, polarUp, smoothstep } from "./geom";
import type { Rng } from "./random";

interface Branch {
  parent: number; // -1 for the trunk
  depth: number;
  angle: number; // absolute angle, 0 = straight up
  length: number;
  width: number;
  windowStart: number;
  windowEnd: number;
  leaf: boolean;
  hue: number; // 0..1, used to pick a shade of green/brown
}

export interface TreeBlueprint {
  branches: Branch[];
  plant: Point;
  leafRadius: number;
}

const LEAF_WINDOW: [number, number] = [0.76, 1];

// Upper bound on how tall the tree can ever get above the seed: worst case is
// trunk (max 78) plus three more levels each at their max length factor
// (0.74), plus room for the leaf clusters at the tips. Real trees always land
// under this — branch angles are never perfectly vertical past the trunk, so
// their vertical contribution is strictly less than their full length — but
// the bound only needs to hold, not be tight. scene.ts uses it to place a
// framing anchor a fixed distance above the ground regardless of viewport
// shape, so the camera doesn't drift as the tree grows in.
export const MAX_TREE_HEIGHT = 78 + 78 * 0.74 + 78 * 0.74 ** 2 + 78 * 0.74 ** 3 + 12;

function levelWindow(depth: number, maxDepth: number): [number, number] {
  const span = 0.72 / (maxDepth + 1);
  const start = depth * span * 0.8;
  const end = start + span * 1.5;
  return [Math.min(start, 0.7), Math.min(end, 0.78)];
}

// The ASCII Object traces at most 64 shapes out of the whole rastered frame
// (largest-area first); everything past that is silently dropped. Ground,
// grass, the figure, and the seed already spend a couple dozen of that
// budget, so the tree — by far the biggest contributor — is deliberately
// kept to a narrow, mostly-binary branching factor rather than the 2-3
// children-per-level a "realistic" recursive tree would use. Worst case here
// (3-wide root, binary after that, 4 levels) tops out at 34 shapes.
export function buildTree(rng: Rng, plant: Point): TreeBlueprint {
  const branches: Branch[] = [];
  const maxDepth = rng.int(2, 3);
  const trunkLean = rng.float(-0.05, 0.05);
  const trunkLength = rng.float(58, 78);

  function addBranch(
    parent: number,
    depth: number,
    angle: number,
    length: number,
    width: number,
  ): number {
    const [windowStart, windowEnd] = levelWindow(depth, maxDepth);
    const idx = branches.length;
    branches.push({
      parent,
      depth,
      angle,
      length,
      width,
      windowStart,
      windowEnd,
      leaf: depth === maxDepth,
      hue: rng.float(0, 1),
    });
    if (depth < maxDepth) {
      const childCount = depth === 0 ? rng.int(2, 3) : 2;
      const spreadBase = rng.float(0.4, 0.75);
      for (let i = 0; i < childCount; i++) {
        const side = i % 2 === 0 ? 1 : -1;
        const spread = spreadBase * (1 + rng.float(-0.15, 0.25)) * (0.6 + i * 0.15);
        const childAngle = angle + side * spread + rng.float(-0.08, 0.08);
        const childLength = length * rng.float(0.58, 0.74);
        const childWidth = Math.max(width * rng.float(0.55, 0.7), 1.2);
        addBranch(idx, depth + 1, childAngle, childLength, childWidth);
      }
    }
    return idx;
  }

  addBranch(-1, 0, trunkLean, trunkLength, rng.float(7, 10));

  return { branches, plant, leafRadius: rng.float(6, 9) };
}

interface GrowFrame {
  end: Point;
  fraction: number;
}

function growBranch(
  blueprint: TreeBlueprint,
  index: number,
  t: number,
  cache: Map<number, GrowFrame>,
): GrowFrame {
  const cached = cache.get(index);
  if (cached) return cached;
  const b = blueprint.branches[index];
  const start = b.parent === -1 ? blueprint.plant : growBranch(blueprint, b.parent, t, cache).end;
  const raw = (t - b.windowStart) / (b.windowEnd - b.windowStart);
  const fraction = smoothstep(clamp(raw, 0, 1));
  const end = polarUp(start, b.angle, b.length * fraction);
  const frame = { end, fraction };
  cache.set(index, frame);
  return frame;
}

function branchColor(b: Branch): string {
  if (b.depth === 0) return "#4a3222";
  const woodiness = Math.max(0, 1 - b.depth / 3);
  const greenLightness = 30 + b.hue * 18;
  if (woodiness > 0.5) return "#5a3d26";
  return `hsl(${96 + b.hue * 28}, ${46 + b.hue * 10}%, ${greenLightness}%)`;
}

function leafColor(hue: number): string {
  return `hsl(${88 + hue * 40}, ${50 + hue * 15}%, ${30 + hue * 16}%)`;
}

export function renderTree(blueprint: TreeBlueprint, t: number): string {
  if (t <= 0) return "";
  const cache = new Map<number, GrowFrame>();
  const parts: string[] = [];
  for (let i = 0; i < blueprint.branches.length; i++) {
    const b = blueprint.branches[i];
    const start = b.parent === -1 ? blueprint.plant : growBranch(blueprint, b.parent, t, cache).end;
    const frame = growBranch(blueprint, i, t, cache);
    if (frame.fraction <= 0.001) continue;
    const w = Math.max(b.width * (0.35 + 0.65 * frame.fraction), 0.6);
    parts.push(
      `<path d="M ${start.x.toFixed(1)} ${start.y.toFixed(1)} L ${frame.end.x.toFixed(1)} ${frame.end.y.toFixed(1)}" stroke="${branchColor(b)}" stroke-width="${w.toFixed(1)}" fill="none" stroke-linecap="round"/>`,
    );
    if (b.leaf) {
      const [leafStart, leafEnd] = LEAF_WINDOW;
      const leafRaw = (t - leafStart) / (leafEnd - leafStart);
      const leafT = smoothstep(clamp(leafRaw, 0, 1)) * clamp(frame.fraction * 4, 0, 1);
      if (leafT > 0.02) {
        const r = blueprint.leafRadius * leafT;
        const jitterX = (b.hue - 0.5) * 6;
        const jitterY = (b.hue - 0.5) * -4;
        parts.push(
          `<circle cx="${(frame.end.x + jitterX).toFixed(1)}" cy="${(frame.end.y + jitterY).toFixed(1)}" r="${r.toFixed(1)}" fill="${leafColor(b.hue)}" fill-opacity="${(0.75 + leafT * 0.25).toFixed(2)}"/>`,
        );
      }
    }
  }
  return parts.join("");
}
