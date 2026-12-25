import type { MotionLevel } from './motion-button.js';

export interface MotionSpring { dampingRatio: number; stiffness: number; }

/** One animated number. Starting something new keeps its place, and a spring its speed. */
export interface MotionTrack {
  value: number;
  target: number;
  velocity: number;
  readonly running: boolean;
  /** Resolves to true on arrival, or false when something else took over. */
  spring(target: number, spring?: Partial<MotionSpring> & { velocity?: number; threshold?: number }): Promise<boolean>;
  tween(target: number, duration: number, easing?: (t: number) => number): Promise<boolean>;
  wait(duration: number): Promise<boolean>;
  snap(value: number): void;
}
/** Several tracks drawn together: `render` runs once a frame while any of them moves. */
export class MotionTimeline {
  constructor(render?: () => void);
  readonly running: boolean;
  track(value?: number): MotionTrack;
  dispose(): void;
}

/** The level that applies to an element, after the reduced-motion setting. */
export function motionLevel(host: Element): MotionLevel;
/** Medium and High: shapes may grow, morph and bounce. */
export function motionIsLively(level: MotionLevel): boolean;
export type MotionSpringKind = 'shape' | 'press' | 'arrive' | 'field' | 'thumb' | 'room';
export const motionSprings: Record<MotionSpringKind, Record<'low' | 'medium' | 'high', [dampingRatio: number, stiffness: number]>>;
export function levelSpring(kind: MotionSpringKind, level: MotionLevel): MotionSpring;
/** A spring as a CSS `linear()` easing and the time it needs. */
export function springCurve(dampingRatio: number, stiffness: number): { duration: number; easing: string };
export function cubicBezier(x1: number, y1: number, x2: number, y2: number): (x: number) => number;
export function clamp(value: number, min?: number, max?: number): number;
export function lerp(from: number, to: number, t: number): number;
export function smooth(value: number): number;
/** A stable number from what a surface says and where it is. */
export function glassSeed(content: string, place?: number): number;
export function seededSpread(seed: number, count: number): number[];
/** Draws once a frame while `host` can be seen. */
export class MotionLoop {
  constructor(host: Element, draw: (seconds: number, now: number) => void);
  readonly running: boolean;
  start(): void;
  stop(): void;
}
