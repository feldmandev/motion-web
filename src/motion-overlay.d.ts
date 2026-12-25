/** A modal layer. Dispatches `open`, `close` (cancelable) and `closed`, both with `detail.reason`. */
export class MotionOverlay extends HTMLElement {
  open: boolean;
  show(): Promise<void>;
  /** Grows out of an element, and folds back into it. */
  showFrom(source: Element): void;
  close(reason?: string): Promise<void>;
}
