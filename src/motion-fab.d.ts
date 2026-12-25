/** The main action. With `<motion-menu-item>`s inside it opens into them; dispatches `toggle` and `select`. */
export class MotionFab extends HTMLElement { expanded: boolean; icon: string; label: string; }
declare global { interface HTMLElementTagNameMap { 'motion-fab': MotionFab; } }
