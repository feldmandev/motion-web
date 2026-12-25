/** A few words about an element, grown out of its edge. */
export class MotionTooltip extends HTMLElement { text: string; headline: string; }
declare global { interface HTMLElementTagNameMap { 'motion-tooltip': MotionTooltip; } }
