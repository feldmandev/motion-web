import type { MotionPageTransition } from './motion-pages.js';
export interface MotionAdaptiveItem { value?: string; label: string; icon?: string; badge?: string | null; disabled?: boolean; hidden?: boolean; }
/** A bar in a narrow window, a rail in a wide one, and a menu for what doesn't fit. Dispatches `change` and `reselect`. */
export class MotionAdaptiveNavigation extends HTMLElement {
  get items(): MotionAdaptiveItem[];
  set items(items: MotionAdaptiveItem[] | null);
  value: string; away: boolean; readonly layout: 'bar' | 'rail';
}
/** One page of a {@link MotionNavFlow}. Dispatches `enter` and `leave`. */
export class MotionDest extends HTMLElement {
  name: string; label: string; icon: string; parent: string;
  pane: 'full' | 'list' | 'detail' | 'extra' | 'sheet' | '';
  transition: MotionPageTransition | '';
  immersive: boolean;
}
export interface MotionNavigateDetail { from: string | null; to: string; back: boolean; data: unknown; }
/** An app's pages, the way back and its navigation. Dispatches `navigate` ({@link MotionNavigateDetail}). */
export class MotionNavFlow extends HTMLElement {
  readonly destinations: MotionDest[];
  readonly stack: string[];
  readonly current: MotionDest | null;
  readonly canGoBack: boolean;
  go(name: string, options?: { from?: Element | null; data?: unknown; reset?: boolean; replace?: boolean }): Promise<void>;
  back(): Promise<boolean>;
}
declare global { interface HTMLElementTagNameMap { 'motion-adaptive-navigation': MotionAdaptiveNavigation; 'motion-dest': MotionDest; 'motion-nav-flow': MotionNavFlow; } }
