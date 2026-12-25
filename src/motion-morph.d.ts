/** One element of the page becomes another. Dispatches `open`, `close` and `closed`. */
export class MotionMorph extends HTMLElement { open: boolean; showFrom(source: Element): void; close(): void; }
/** Anything in a menu's surface. Dispatches `open`, `close` and `closed`. */
export class MotionPopup extends HTMLElement { open: boolean; showFrom(source: Element): void; close(): void; }
/** A panel that unfolds in the page. Dispatches `toggle`. */
export class MotionInlinePanel extends HTMLElement { expanded: boolean; }
declare global { interface HTMLElementTagNameMap { 'motion-morph': MotionMorph; 'motion-popup': MotionPopup; 'motion-inline-panel': MotionInlinePanel; } }
