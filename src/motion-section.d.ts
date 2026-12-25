/** A row or card of a section. `kind` makes the whole of it a switch or a choice; it dispatches `input` and `change`. */
export class MotionItem extends HTMLElement {
  label: string; description: string; icon: string; iconShape: string; iconMorph: string;
  kind: 'switch' | 'choice' | '';
  href: string; name: string; value: string;
  checked: boolean; selected: boolean; disabled: boolean; interactive: boolean;
}
export interface MotionReorderDetail { from: number; to: number; item: Element; }
/** Connected rows. With `reorderable` they can be picked up; dispatches `reorder` ({@link MotionReorderDetail}). */
export class MotionSection extends HTMLElement { readonly rows: Element[]; sync(): void; }
/** A row that swipes to either side. Dispatches `swipe` with `detail.side`. */
export class MotionSwipeRow extends HTMLElement { readonly swiping: boolean; }
declare global { interface HTMLElementTagNameMap { 'motion-item': MotionItem; 'motion-section': MotionSection; 'motion-swipe-row': MotionSwipeRow; } }
