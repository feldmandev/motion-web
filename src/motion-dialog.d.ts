import { MotionOverlay } from './motion-overlay.js';
export type MotionDialogAnswer = 'confirm' | 'dismiss' | 'neutral' | 'outside' | 'escape' | '';
export interface MotionDialogOptions {
  icon?: string; headline?: string; text?: string;
  confirmText?: string; dismissText?: string; neutralText?: string;
  confirmIcon?: string; dismissIcon?: string; neutralIcon?: string;
  actionStyle?: 'icon' | 'text' | 'compact';
  destructive?: boolean; persistent?: boolean;
  /** The element it grows out of. */
  from?: Element | null;
  parent?: Element;
}
/** Dispatches `confirm`, `dismiss` and `neutral`; cancel one to keep the dialog open. */
export class MotionDialog extends MotionOverlay {
  icon: string; headline: string; text: string;
  confirmText: string; dismissText: string; neutralText: string;
  /** Shows a dialog once and resolves to the answer. */
  static ask(options: MotionDialogOptions): Promise<MotionDialogAnswer>;
}
declare global { interface HTMLElementTagNameMap { 'motion-dialog': MotionDialog; } }
