export type MotionPageTransition = 'plain' | 'rise' | 'zoom' | 'fade-through' | 'shared' | 'reveal' | 'focus' | 'dive' | 'expand' | 'unfold' | 'finish';
type Found = Element | string | null | (() => Element | string | null);
export interface MotionNavigateOptions {
  transition?: MotionPageTransition;
  /** The card or button it grows out of, an id, or a function that finds it. A point works for the others. */
  from?: Found | { x: number; y: number };
  /** For `unfold`: where the card ends up in the new page. */
  landing?: Found;
  /** Plays it the other way. */
  back?: boolean;
  /** Keeps it to this part of the window. */
  within?: HTMLElement | null;
  /** The shape of `reveal` and `finish`. */
  shape?: string;
  color?: string;
}
export const MOTION_PAGE_TRANSITIONS: readonly MotionPageTransition[];
/** Changes the page in `update` and moves from the old one to the new one. */
export function motionNavigate(update: () => unknown, options?: MotionNavigateOptions): Promise<void>;
export function finishMotionNavigation(): void;
