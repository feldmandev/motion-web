import type { MotionPalette } from './motion-theme.js';
/** One colour in a shape that changes when it is chosen. */
export class MotionColorSwatch extends HTMLElement { color: string; icon: string; selected: boolean; disabled: boolean; }
/** A row of colours. Dispatches `input` and `change`. */
export class MotionColorPicker extends HTMLElement {
  get colors(): string[];
  set colors(colors: string[] | null);
  value: string; selectedIndex: number; name: string; disabled: boolean;
}
/** Shows what each palette makes of `seed`. */
export class MotionPalettePicker extends HTMLElement { value: MotionPalette; seed: string; disabled: boolean; }
/** Every palette in one dropdown. */
export class MotionThemeTypePicker extends HTMLElement { value: MotionPalette; label: string; disabled: boolean; }
declare global {
  interface HTMLElementTagNameMap {
    'motion-color-swatch': MotionColorSwatch;
    'motion-color-picker': MotionColorPicker;
    'motion-palette-picker': MotionPalettePicker;
    'motion-theme-type-picker': MotionThemeTypePicker;
  }
}
