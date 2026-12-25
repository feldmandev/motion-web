import type {MotionLevel} from './motion-button.js';
export type MotionDensity = 'comfortable' | 'compact';
export type MotionVisualStyle = 'expressive' | 'balanced' | 'simple';
export class MotionCard extends HTMLElement {
  selected: boolean;
  position: 'alone' | 'start' | 'middle' | 'end';
  density: MotionDensity;
  visualStyle: MotionVisualStyle;
}
export class MotionShape extends HTMLElement { morphed: boolean; }
export interface MotionDropdownOption {
  value: string; label: string; disabled?: boolean;
  /** A Material Symbols name. */
  icon?: string;
  /** A second line under the label. */
  description?: string;
  /** Short text at the end of the row. */
  trailing?: string;
}
/** `transform` grows the source itself into the menu; `morph` lets the menu grow out of its edge. */
export type MotionMenuAnimation = 'transform' | 'morph' | 'standard';

/** One choice from a list. Dispatches `input` and `change`. Takes part in a form through `name`. */
export class MotionDropdown extends HTMLElement {
  options: MotionDropdownOption[];
  value: string;
  label: string;
  placeholder: string;
  /** Shown when the chosen option has no icon of its own. */
  icon: string;
  supporting: string;
  name: string;
  variant: '' | 'filled' | 'tonal' | 'outlined';
  disabled: boolean;
  readonly expanded: boolean;
  readonly form: HTMLFormElement | null;
  open(): void;
  close(focus?: boolean): void;
}

/** One row of a menu. Items placed inside it become a page of their own. */
export class MotionMenuItem extends HTMLElement {
  label: string;
  icon: string;
  description: string;
  trailing: string;
  value: string;
  href: string;
  disabled: boolean;
  destructive: boolean;
  selected: boolean;
  checked: boolean;
  /** Leaves the menu open after a click. */
  keepOpen: boolean;
  readonly items: HTMLElement[];
  readonly text: string;
}
export interface MotionMenuSelectDetail { item: MotionMenuItem; value: string; }

/** An actions menu. Dispatches `open`, `close`, `closed` and `select` ({@link MotionMenuSelectDetail}). */
export class MotionMenu extends HTMLElement {
  readonly expanded: boolean;
  open(): void;
  /** Opens from any element. */
  showFor(source: Element): void;
  /** Opens at a point of the viewport. */
  showAt(x: number, y: number): void;
  close(focus?: boolean): void;
}

declare global {
  interface HTMLElementTagNameMap {
    'motion-card': MotionCard;
    'motion-shape': MotionShape;
    'motion-dropdown': MotionDropdown;
    'motion-menu': MotionMenu;
    'motion-menu-item': MotionMenuItem;
  }
}
