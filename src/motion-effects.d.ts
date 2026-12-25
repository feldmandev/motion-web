/** Where something starts: an element, or a place in the window. */
export type MotionPlace = Element | { x: number; y: number; width?: number; height?: number; corner?: number };
/** Undoes an effect that stays on an element. */
export type MotionStop = () => void;

/** Rises into place out of a blur. */
export function motionArrive(element: Element, options?: { order?: number; step?: number; rise?: number; blur?: number }): Promise<void>;
/** Builds a long list over a few frames. */
export function motionStaged(total: number, render: (index: number) => void, options?: { first?: number; step?: number }): Promise<void>;
/** Gives way while it is pressed. */
export function motionPressDip(element: HTMLElement, options?: { to?: number }): MotionStop;
/** Leans toward the finger. */
export function motionLean(element: HTMLElement, options?: { degrees?: number }): MotionStop;
/** Can be pulled a little way, and snaps home. */
export function motionStretch(element: HTMLElement, options?: { room?: number }): MotionStop;
/** Pages of a sideways scroller turn away as they leave the middle. */
export function motionPagerDepth(scroller: HTMLElement): MotionStop;
/** A small hop, for something switched on. */
export function motionPop(element: Element, options?: { to?: number }): void;
/** For something that was wrong. */
export function motionShake(element: Element): void;
/** Turns until it is stopped, then finishes the turn. */
export function motionTurn(element: Element, options?: { duration?: number }): MotionStop;
/** Shapes burst out and fall away. Colours may be custom properties. */
export function motionBurst(from: MotionPlace, options?: { count?: number; colors?: string[]; shapes?: string[] }): void;
/** A push that moves `others`, by default everything with `data-motion-wave`. */
export function motionWave(from: MotionPlace, others?: Iterable<Element>, options?: { strength?: number }): void;
/** A ring of light, with a {@link motionWave}. */
export function motionSplash(from: MotionPlace, options?: { color?: string; strength?: number; reach?: number; others?: Iterable<Element> }): void;
/** Soft rings keep leaving an element. */
export function motionRadiate(element: Element, options?: { color?: string; strength?: number; speed?: number }): MotionStop;

/** Its children arrive one after another, and so does anything added later. */
export class MotionArrive extends HTMLElement { replay(): void; }
/** A shape pops up and opens into what is inside. Dispatches `land`. */
export class MotionLanding extends HTMLElement { land(): Promise<void>; }
/** A band of light crosses what is inside. */
export class MotionSheen extends HTMLElement { sweep(options?: { delay?: number }): void; }
declare global { interface HTMLElementTagNameMap { 'motion-arrive': MotionArrive; 'motion-landing': MotionLanding; 'motion-sheen': MotionSheen; } }
