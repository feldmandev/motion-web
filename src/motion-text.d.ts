/** Text that rolls, flaps or arrives when it changes, and can fit itself to one line. */
export class MotionText extends HTMLElement { text: string; kind: 'roll' | 'flap' | 'arrive' | ''; readonly value: string; replay(): void; }
declare global { interface HTMLElementTagNameMap { 'motion-text': MotionText; } }
