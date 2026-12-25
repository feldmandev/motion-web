import { MotionOverlay } from './motion-overlay.js';
/** A page from the bottom edge, or the side of a wide window. */
export class MotionSheet extends MotionOverlay {}
declare global { interface HTMLElementTagNameMap { 'motion-sheet': MotionSheet; } }
