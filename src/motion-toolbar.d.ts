/** A floating bar drawn as one body, with `leading`, `trailing`, `fab` and `panel` slots. */
export class MotionToolbar extends HTMLElement { open: boolean; collapsed: boolean; vibrant: boolean; }
/** Fades and blurs a page's `top` or `bottom` edge behind floating controls. */
export class MotionContrast extends HTMLElement {}
declare global { interface HTMLElementTagNameMap { 'motion-toolbar': MotionToolbar; 'motion-contrast': MotionContrast; } }
