/** One shape that keeps becoming the next. With `progress` it follows a known share instead. */
export class MotionLoading extends HTMLElement { progress: number | null; }
/** A wavy line, or a ring with `circular`. `null` keeps it running. */
export class MotionProgress extends HTMLElement { value: number | null; }
/** Quiet rows that hold a list's place. */
export class MotionLoadingRows extends HTMLElement {}
export interface MotionRefreshDetail { /** Keeps the shape turning until the work is done. */ waitUntil(work: Promise<unknown>): void; }
/** Pull down to refresh. Dispatches `refresh` ({@link MotionRefreshDetail}). */
export class MotionRefresh extends HTMLElement { refreshing: boolean; refresh(): void; }

declare global {
  interface HTMLElementTagNameMap {
    'motion-loading': MotionLoading;
    'motion-progress': MotionProgress;
    'motion-loading-rows': MotionLoadingRows;
    'motion-refresh': MotionRefresh;
  }
}
