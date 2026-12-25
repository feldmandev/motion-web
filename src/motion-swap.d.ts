/** Its old content leaves as the new content comes in. `kind="blur"` melts them together. */
export class MotionSwap extends HTMLElement {}
declare global { interface HTMLElementTagNameMap { 'motion-swap': MotionSwap; } }
