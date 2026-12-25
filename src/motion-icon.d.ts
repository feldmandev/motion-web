/** A Material Symbol whose name, fill, weight and grade animate. */
export class MotionIcon extends HTMLElement { name: string; label: string; }
declare global { interface HTMLElementTagNameMap { 'motion-icon': MotionIcon; } }
