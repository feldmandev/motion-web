/** Holds a floating bar over the end of a page. Dispatches `clearance`. */
export class MotionBottomBar extends HTMLElement { away: boolean; darkened: boolean; readonly clearance: number; }
export class MotionBottomBarSpacer extends HTMLElement {}
/** A page with a headline, a floating bar and room for both. Slots: `top`, `leading`, `trailing`, `bottom`, `fab`. */
export class MotionScaffold extends HTMLElement { headline: string; barHidden: boolean; refreshing: boolean; readonly scroller: HTMLElement; refresh(): Promise<void>; }
declare global { interface HTMLElementTagNameMap { 'motion-bottom-bar': MotionBottomBar; 'motion-bottom-bar-spacer': MotionBottomBarSpacer; 'motion-scaffold': MotionScaffold; } }
