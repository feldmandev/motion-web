/** Cards under each other that fan out into a list. Dispatches `toggle`. */
export class MotionCardPile extends HTMLElement { expanded: boolean; }
declare global { interface HTMLElementTagNameMap { 'motion-card-pile': MotionCardPile; } }
