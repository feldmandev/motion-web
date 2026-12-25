export interface MotionSnackbarOptions {
  action?: string;
  dismissible?: boolean;
  dismissLabel?: string;
  /** Milliseconds, or `Infinity`. */
  duration?: number;
}
export type MotionSnackbarAnswer = 'action' | 'dismiss' | 'timeout';
/** Where snackbars appear, one at a time. */
export class MotionSnackbarHost extends HTMLElement { show(message: string, options?: MotionSnackbarOptions): Promise<MotionSnackbarAnswer>; }
export function showMotionSnackbar(message: string, options?: MotionSnackbarOptions): Promise<MotionSnackbarAnswer>;
declare global { interface HTMLElementTagNameMap { 'motion-snackbar-host': MotionSnackbarHost; } }
