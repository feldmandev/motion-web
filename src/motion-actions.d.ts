import type { MotionMenuItem, MotionMenuSelectDetail } from './motion-surfaces.js';

/** Goes to `href`, or back a page. Cancel its `click` to do it yourself. */
export class MotionBackButton extends HTMLElement { href: string; icon: string; disabled: boolean; }
/** A see-through action over the page. It becomes its own loading shape, then a check. */
export class MotionFloatingAction extends HTMLElement {
  label: string; icon: string; caption: string; disabled: boolean;
  emphasis: 'main' | 'solid' | 'quiet' | '';
  progress: 'working' | 'done' | '';
}
/** A round button that pours its actions out like drops. Dispatches `toggle` and `select` ({@link MotionMenuSelectDetail}). */
export class MotionLiquidActions extends HTMLElement { expanded: boolean; icon: string; label: string; }

declare global {
  interface HTMLElementTagNameMap {
    'motion-back-button': MotionBackButton;
    'motion-floating-action': MotionFloatingAction;
    'motion-liquid-actions': MotionLiquidActions;
  }
}
