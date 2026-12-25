/** Any of Material's shapes, by name. */
export type MotionShapeName =
  | 'circle' | 'oval' | 'square' | 'slanted' | 'arch' | 'fan' | 'arrow' | 'semiCircle' | 'pill' | 'triangle' | 'diamond' | 'clamShell' | 'pentagon' | 'gem'
  | 'sunny' | 'verySunny' | 'cookie4' | 'cookie6' | 'cookie7' | 'cookie9' | 'cookie12' | 'ghostish' | 'clover4' | 'clover8' | 'burst' | 'softBurst'
  | 'boom' | 'softBoom' | 'flower' | 'puffy' | 'puffyDiamond' | 'pixelCircle' | 'pixelTriangle' | 'bun' | 'heart' | (string & {});
/** A shape as its distance from the middle, all the way around. Any two can become each other. */
export type MotionOutline = readonly number[];
export type MotionShapeSource = MotionShapeName | MotionOutline;
export interface MotionShapePlace { x?: number; y?: number; radius?: number; /** Degrees. */ turn?: number; }

export const MOTION_SHAPES: readonly string[];
export function motionShape(name: MotionShapeSource): MotionOutline;
/** A rounded box as an outline, to morph a shape into a card. */
export function boxShape(width: number, height: number, corner?: number): MotionOutline;
/** The outline between two shapes at `t`, which may go past 0 and 1. */
export function morphShape(from: MotionShapeSource, to: MotionShapeSource, t: number): number[];
export function shapePoints(shape: MotionShapeSource, place?: MotionShapePlace): [x: number, y: number][];
/** For an SVG path's `d`. */
export function shapePath(shape: MotionShapeSource, place?: MotionShapePlace): string;
/** For CSS `clip-path`. Every shape has the same number of points, so CSS can animate between them. */
export function shapeClip(shape: MotionShapeSource, place?: MotionShapePlace & { unit?: string }): string;

/** `shape` behind an icon, which becomes `morph-shape` while `morphed`. */
export class MotionShape extends HTMLElement { morphed: boolean; }
export const MotionHeroShapes: Record<'welcome' | 'soft' | 'bright', string[]>;
/** One big shape that keeps becoming the next. */
export class MotionHeroShape extends HTMLElement { readonly shapes: string[]; }
/** A shape that fills like water, from 0 to 1. */
export class MotionShapeFill extends HTMLElement { progress: number; }
/** An icon whose square becomes a cookie when it is selected. */
export class MotionShapeTile extends HTMLElement { selected: boolean; icon: string; }

/** Places and sizes are shares of the element, speeds are pixels a frame. */
export interface MotionShapeBody {
  shape?: MotionShapeName;
  x?: number; y?: number; size?: number;
  vx?: number; vy?: number; turn?: number; spin?: number; gravity?: number;
  /** It stays, gives way under a landing and throws it back. */
  trampoline?: boolean;
  fixed?: boolean;
  orbit?: { x?: number; y?: number; speed: number };
  /** The shapes it becomes, one with each hit. */
  morph?: MotionShapeName[];
  /** A colour, or the name of a custom property. */
  color?: string;
  filled?: boolean;
  fade?: number;
}
/** Shapes in motion behind a page. */
export class MotionShapes extends HTMLElement {
  get shapes(): MotionShapeBody[];
  set shapes(shapes: MotionShapeBody[] | null);
}

declare global {
  interface HTMLElementTagNameMap {
    'motion-shape': MotionShape;
    'motion-hero-shape': MotionHeroShape;
    'motion-shape-fill': MotionShapeFill;
    'motion-shape-tile': MotionShapeTile;
    'motion-shapes': MotionShapes;
  }
}
