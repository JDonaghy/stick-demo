// Composes the whole story — ground, figure, seed, tree — into one SVG per
// frame. Everything here is a pure function of a story-progress value `s` in
// [0, 1], so the same code renders every in-between frame during playback
// and the single held final frame for prefers-reduced-motion.

import type { Point } from "./geom";
import { clamp, lerp, smoothstep } from "./geom";
import {
  crouchPose,
  renderFigure,
  rollGait,
  STAND_HIP_HEIGHT,
  standPose,
  walkPose,
  type GaitParams,
} from "./figure";
import { buildTree, MAX_TREE_HEIGHT, renderTree, type TreeBlueprint } from "./tree";
import type { Rng } from "./random";

// Fraction of the timeline spent on each beat. Grow gets the most frames —
// it's the payoff shot.
const WALK_FRAC = 0.27;
const PLANT_FRAC = 0.21;
const GROW_FRAC = 1 - WALK_FRAC - PLANT_FRAC;

export const WALK_FRAMES = 20;
export const PLANT_FRAMES = 15;
export const GROW_FRAMES = 34;
export const TOTAL_FRAMES = WALK_FRAMES + PLANT_FRAMES + GROW_FRAMES;

interface GrassBlade {
  x: number;
  len: number;
  angle: number;
}

export interface Scene {
  viewW: number;
  viewH: number;
  groundY: number;
  gait: GaitParams;
  walkStartX: number;
  walkStopX: number;
  plant: Point;
  tree: TreeBlueprint;
  figureColor: string;
  seedColor: string;
  groundColor: string;
  grass: GrassBlade[];
  grassColor: string;
}

/** Pick a viewBox aspect close to the window's so the object isn't cropped by
 * the camera's fixed FOV, while keeping the box a fixed, frame-stable size. */
export function pickViewport(windowW: number, windowH: number): { w: number; h: number } {
  const rawAspect = windowW / Math.max(windowH, 1);
  const aspect = clamp(rawAspect, 0.6, 1.5);
  const w = 480;
  const h = Math.round(w / aspect);
  return { w, h };
}

export function buildScene(rng: Rng, viewport: { w: number; h: number }): Scene {
  const viewW = viewport.w;
  const viewH = viewport.h;
  const groundY = Math.round(viewH * 0.74);

  const walkStopX = Math.round(viewW * rng.float(0.38, 0.48));
  const plantOffsetX = rng.float(16, 24);
  const plant: Point = { x: walkStopX + plantOffsetX, y: groundY };

  // The ASCII Object caps at 64 traced shapes per frame, largest-area first;
  // grass blades are the cheapest to lose so their budget stays small even
  // on a wide viewport.
  const grassCount = clamp(Math.round(viewW / 40), 8, 14);
  const grass: GrassBlade[] = Array.from({ length: grassCount }, () => ({
    x: rng.float(-10, viewW + 10),
    len: rng.float(4, 9),
    angle: rng.float(-0.5, 0.5),
  }));

  return {
    viewW,
    viewH,
    groundY,
    gait: rollGait(rng),
    walkStartX: -40,
    walkStopX,
    plant,
    tree: buildTree(rng, plant),
    figureColor: rng.pick(["#161616", "#1c1712", "#141820"]),
    seedColor: "#8a6a3a",
    groundColor: rng.pick(["#3a2a1a", "#33281c", "#3d2e1e"]),
    grass,
    grassColor: rng.pick(["#3f6b32", "#4a7a3a", "#3a6b40"]),
  };
}

function groundSvg(scene: Scene): string {
  const { viewW, groundY, groundColor, grass, grassColor } = scene;
  const line = `<line x1="-20" y1="${groundY}" x2="${viewW + 20}" y2="${groundY}" stroke="${groundColor}" stroke-width="3" stroke-linecap="round"/>`;
  const blades = grass
    .map((b) => {
      const tipX = b.x + b.len * Math.sin(b.angle);
      const tipY = groundY - b.len * Math.cos(b.angle);
      return `<path d="M ${b.x.toFixed(1)} ${groundY} L ${tipX.toFixed(1)} ${tipY.toFixed(1)}" stroke="${grassColor}" stroke-width="1.4" fill="none" stroke-linecap="round"/>`;
    })
    .join("");
  return line + blades;
}

function seedSvg(scene: Scene): string {
  const { x, y } = scene.plant;
  return `<ellipse cx="${x.toFixed(1)}" cy="${(y - 1).toFixed(1)}" rx="3.2" ry="2.2" fill="${scene.seedColor}"/>`;
}

/**
 * A tiny, near-invisible mark fixed at the same point in every frame.
 *
 * ASCII Object doesn't use the SVG viewBox to frame the shot — it fits the
 * camera to the traced geometry's own bounding box each time `src` changes.
 * The ground line pins the bottom and (being nearly the full width) the
 * sides, but with no tree yet the top of that box is the figure's head, and
 * once the tree grows past it the top becomes the canopy — so the box's
 * height, and therefore the camera's framing, would drift across the walk →
 * plant → grow beats even with an identical viewBox. This anchor sits above
 * where the tree ever reaches, so the top of the box — and the framing — stays
 * put for the whole story.
 */
function anchorSvg(scene: Scene): string {
  const x = scene.viewW / 2;
  // A fixed distance above the ground, not the viewport top — on a tall
  // portrait phone that keeps the frame tight around the story instead of
  // stretching it across empty headroom the tree never grows into.
  const y = Math.max(4, scene.groundY - MAX_TREE_HEIGHT);
  return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="1.4" fill="${scene.groundColor}"/>`;
}

interface PlantBeat {
  crouch: number;
  reach: number;
  seedVisible: boolean;
}

function plantBeat(localT: number): PlantBeat {
  if (localT < 0.32) {
    return { crouch: smoothstep(localT / 0.32), reach: 0, seedVisible: false };
  }
  if (localT < 0.62) {
    const reachT = clamp((localT - 0.32) / 0.12, 0, 1);
    return { crouch: 1, reach: smoothstep(reachT), seedVisible: localT > 0.4 };
  }
  const upT = clamp((localT - 0.62) / 0.38, 0, 1);
  const eased = smoothstep(upT);
  return { crouch: 1 - eased, reach: 1 - eased, seedVisible: true };
}

/** Render the frame at story progress `s` (0..1) as a standalone SVG string. */
export function renderScene(scene: Scene, s: number): string {
  const progress = clamp(s, 0, 1);
  const standHip: Point = { x: scene.walkStopX, y: scene.groundY - STAND_HIP_HEIGHT };

  let figureSvg: string;
  let treeT = 0;
  let seedVisible = false;

  const walkEnd = WALK_FRAC;
  const plantEnd = WALK_FRAC + PLANT_FRAC;

  if (progress < walkEnd) {
    const localT = progress / walkEnd;
    const hip: Point = {
      x: lerp(scene.walkStartX, scene.walkStopX, localT),
      y: standHip.y,
    };
    figureSvg = renderFigure(walkPose(hip, localT, scene.gait), {
      color: scene.figureColor,
      limbWidth: 3,
    });
  } else if (progress < plantEnd) {
    const localT = (progress - walkEnd) / PLANT_FRAC;
    const beat = plantBeat(localT);
    figureSvg = renderFigure(crouchPose(standHip, beat.crouch, beat.reach), {
      color: scene.figureColor,
      limbWidth: 3,
    });
    seedVisible = beat.seedVisible;
  } else {
    const localT = (progress - plantEnd) / GROW_FRAC;
    figureSvg = renderFigure(standPose(standHip), {
      color: scene.figureColor,
      limbWidth: 3,
    });
    seedVisible = true;
    treeT = localT;
  }

  const body = [
    anchorSvg(scene),
    groundSvg(scene),
    seedVisible ? seedSvg(scene) : "",
    renderTree(scene.tree, treeT),
    figureSvg,
  ].join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${scene.viewW}" height="${scene.viewH}" viewBox="0 0 ${scene.viewW} ${scene.viewH}">${body}</svg>`;
}
