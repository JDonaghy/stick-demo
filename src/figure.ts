// The stick figure: proportions, poses (walk / crouch / stand), and the SVG
// fragment renderer. Angles are all "hang" angles — 0 means the limb points
// straight down from its joint, positive sweeps toward +x (the direction of
// travel).

import type { Point } from "./geom";
import { lerp } from "./geom";
import type { Rng } from "./random";

const HEAD_R = 9;
const NECK_LEN = 4;
const TORSO_LEN = 32;
const SHOULDER_DROP = 3;
const SHOULDER_HALF_W = 6;
const UPPER_ARM = 15;
const LOWER_ARM = 14;
const UPPER_LEG = 19;
const LOWER_LEG = 19;

/** Vertical distance from the ground to the hip when standing upright. */
export const STAND_HIP_HEIGHT = UPPER_LEG + LOWER_LEG - 2;
/** Total height of the figure standing upright, hip to head top — used to
 * keep the walk clear of the frame edges. */
export const FIGURE_HEIGHT = STAND_HIP_HEIGHT + TORSO_LEN + NECK_LEN + HEAD_R * 2;

export interface LimbAngles {
  upper: number;
  lower: number;
}

export interface FigurePose {
  hip: Point;
  neckLean: number;
  armL: LimbAngles;
  armR: LimbAngles;
  legL: LimbAngles;
  legR: LimbAngles;
}

export interface GaitParams {
  legAmp: number;
  kneeAmp: number;
  armAmp: number;
  bounceAmp: number;
  cyclesPerWalk: number;
}

export function rollGait(rng: Rng): GaitParams {
  return {
    legAmp: rng.float(0.45, 0.62),
    kneeAmp: rng.float(0.55, 0.8),
    armAmp: rng.float(0.4, 0.55),
    bounceAmp: rng.float(1.6, 2.6),
    cyclesPerWalk: rng.pick([3, 3, 4, 4, 5]),
  };
}

function down(origin: Point, angle: number, length: number): Point {
  return {
    x: origin.x + length * Math.sin(angle),
    y: origin.y + length * Math.cos(angle),
  };
}

/** One step of the walk cycle. `stride` is the fraction of the walk covered
 * so far (0..1); the gait completes `cyclesPerWalk` full strides over it. */
export function walkPose(hip: Point, stride: number, gait: GaitParams): FigurePose {
  const theta = stride * gait.cyclesPerWalk * Math.PI * 2;
  const swing = Math.sin(theta);
  const bounce = gait.bounceAmp * Math.abs(swing);
  return {
    hip: { x: hip.x, y: hip.y - bounce },
    neckLean: 1.5 + gait.armAmp * 1.5 * Math.sin(theta * 2),
    legL: {
      upper: gait.legAmp * swing,
      lower: gait.kneeAmp * Math.max(0, Math.sin(theta + 0.6)),
    },
    legR: {
      upper: gait.legAmp * Math.sin(theta + Math.PI),
      lower: gait.kneeAmp * Math.max(0, Math.sin(theta + Math.PI + 0.6)),
    },
    armL: { upper: -gait.armAmp * swing, lower: 0.35 },
    armR: { upper: -gait.armAmp * Math.sin(theta + Math.PI), lower: 0.35 },
  };
}

export function standPose(hip: Point): FigurePose {
  return {
    hip,
    neckLean: 0,
    armL: { upper: 0.1, lower: 0.15 },
    armR: { upper: -0.1, lower: 0.15 },
    legL: { upper: 0, lower: 0 },
    legR: { upper: 0, lower: 0 },
  };
}

/**
 * Crouch/plant pose. `crouch` is how low the figure has settled (0 = standing,
 * 1 = fully crouched) and `reach` is how far the lead arm has extended toward
 * the ground to place the seed (0 = tucked in, 1 = fully reached).
 */
export function crouchPose(standHip: Point, crouch: number, reach: number): FigurePose {
  const hipY = standHip.y + crouch * 15;
  return {
    hip: { x: standHip.x, y: hipY },
    neckLean: crouch * 6,
    legL: { upper: crouch * 0.22, lower: crouch * 1.1 },
    legR: { upper: -crouch * 0.15, lower: crouch * 0.95 },
    armL: { upper: crouch * 0.3, lower: crouch * 0.9 },
    armR: {
      upper: lerp(crouch * 0.3, 1.55, reach),
      lower: lerp(0.4, 0.75, reach),
    },
  };
}

interface RenderOptions {
  color: string;
  limbWidth: number;
}

export function renderFigure(pose: FigurePose, opts: RenderOptions): string {
  const hip = pose.hip;
  const neck: Point = { x: hip.x + pose.neckLean, y: hip.y - TORSO_LEN };
  const head: Point = { x: neck.x, y: neck.y - NECK_LEN - HEAD_R };
  const shoulderL: Point = { x: neck.x - SHOULDER_HALF_W, y: neck.y + SHOULDER_DROP };
  const shoulderR: Point = { x: neck.x + SHOULDER_HALF_W, y: neck.y + SHOULDER_DROP };

  const elbowL = down(shoulderL, pose.armL.upper, UPPER_ARM);
  const handL = down(elbowL, pose.armL.upper + pose.armL.lower, LOWER_ARM);
  const elbowR = down(shoulderR, pose.armR.upper, UPPER_ARM);
  const handR = down(elbowR, pose.armR.upper + pose.armR.lower, LOWER_ARM);

  const kneeL = down(hip, pose.legL.upper, UPPER_LEG);
  const footL = down(kneeL, pose.legL.upper + pose.legL.lower, LOWER_LEG);
  const kneeR = down(hip, pose.legR.upper, UPPER_LEG);
  const footR = down(kneeR, pose.legR.upper + pose.legR.lower, LOWER_LEG);

  const w = opts.limbWidth;
  const c = opts.color;
  const path = (a: Point, b: Point, cc: Point) =>
    `<path d="M ${a.x.toFixed(1)} ${a.y.toFixed(1)} L ${b.x.toFixed(1)} ${b.y.toFixed(1)} L ${cc.x.toFixed(1)} ${cc.y.toFixed(1)}" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;

  return [
    // back limbs first so the torso/front limbs overlap them believably
    path(shoulderL, elbowL, handL),
    path(hip, kneeL, footL),
    `<path d="M ${hip.x.toFixed(1)} ${hip.y.toFixed(1)} L ${neck.x.toFixed(1)} ${neck.y.toFixed(1)}" stroke="${c}" stroke-width="${(w * 1.3).toFixed(1)}" fill="none" stroke-linecap="round"/>`,
    path(shoulderR, elbowR, handR),
    path(hip, kneeR, footR),
    `<circle cx="${head.x.toFixed(1)}" cy="${head.y.toFixed(1)}" r="${HEAD_R}" fill="${c}"/>`,
  ].join("");
}
