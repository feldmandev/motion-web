export interface MotionWheelOption { value: string; label: string; }
/** A wheel of values to spin. Dispatches `input` while it turns and `change` when it rests. */
export class MotionWheelPicker extends HTMLElement {
  get options(): MotionWheelOption[];
  set options(options: (MotionWheelOption | string | number)[]);
  value: string; selectedIndex: number; name: string; disabled: boolean; loops: boolean;
}
/** A day and a time in one band. `value` is local, as in `2026-12-27T08:40`. */
export class MotionDateTimePicker extends HTMLElement {
  get value(): string;
  set value(value: string | Date);
  valueAsDate: Date; name: string; disabled: boolean;
}
declare global { interface HTMLElementTagNameMap { 'motion-wheel-picker': MotionWheelPicker; 'motion-date-time-picker': MotionDateTimePicker; } }
