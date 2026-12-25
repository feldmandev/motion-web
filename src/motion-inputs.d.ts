export interface MotionPickerOption {
  value: string;
  label?: string;
  /** A Material Symbols name. */
  icon?: string;
  /** The name of an option that has only an icon. */
  ariaLabel?: string;
  disabled?: boolean;
}
/** One choice out of two to five, under a sliding pill. Dispatches `input` and `change`. */
export class MotionPicker extends HTMLElement {
  get options(): MotionPickerOption[];
  set options(options: (MotionPickerOption | string)[]);
  value: string;
  selectedIndex: number;
  label: string;
  name: string;
  disabled: boolean;
}

/** One destination. A `click` on it can be prevented; `href` makes it a link. */
export class MotionNavItem extends HTMLElement {
  value: string;
  label: string;
  icon: string;
  href: string;
  /** A count, or an empty string for a dot. */
  get badge(): string | null;
  set badge(badge: string | number | boolean | null);
  disabled: boolean;
}
export interface MotionNavEntry { value?: string; label: string; icon?: string; href?: string; badge?: string | number | boolean | null; disabled?: boolean; hidden?: boolean; }
/** Dispatches `change`, and `reselect` when the current destination is chosen again. */
declare class MotionNavigation extends HTMLElement {
  /** Instead of `<motion-nav-item>` children. */
  items: (MotionNavEntry | MotionNavItem)[];
  value: string;
}
export class MotionNavigationBar extends MotionNavigation {}
export class MotionNavigationRail extends MotionNavigation { expanded: boolean; floating: boolean; }

/** Dispatches `input` and `change`. */
export class MotionSwitch extends HTMLElement { checked: boolean; disabled: boolean; name: string; }

export interface MotionTypingMove {
  /** `[dampingRatio, stiffness]`. */
  spring?: [number, number];
  /** Where a character is at progress `t`, from 0 to 1 and a little past it. */
  move(t: number, box: { width: number; height: number }): { translate?: string; scale?: string; rotate?: string; origin?: string };
}
export type MotionTypingName = 'rise' | 'pop' | 'drop' | 'swing';
export const MotionTyping: Record<MotionTypingName, MotionTypingMove>;
/** A Material 3 Expressive text field. Dispatches `input` and `change`, and submits its form on Enter. */
export class MotionTextField extends HTMLElement {
  value: string;
  label: string;
  placeholder: string;
  icon: string;
  supporting: string;
  error: string;
  name: string;
  type: string;
  variant: '' | 'filled' | 'outlined';
  clearable: boolean;
  secret: boolean;
  multiline: boolean;
  done: boolean;
  disabled: boolean;
  required: boolean;
  typing: MotionTypingName | MotionTypingMove | null;
  readonly input: HTMLInputElement | HTMLTextAreaElement;
  readonly form: HTMLFormElement | null;
  readonly validity: ValidityState;
  readonly validationMessage: string;
  checkValidity(): boolean;
  reportValidity(): boolean;
  select(): void;
}

/** Dispatches `input`, and `complete` (`detail.value`) with the last digit. */
export class MotionCodeField extends HTMLElement { value: string; length: number; failed: boolean; done: boolean; disabled: boolean; name: string; }

declare global {
  interface HTMLElementTagNameMap {
    'motion-picker': MotionPicker;
    'motion-nav-item': MotionNavItem;
    'motion-navigation-bar': MotionNavigationBar;
    'motion-navigation-rail': MotionNavigationRail;
    'motion-switch': MotionSwitch;
    'motion-text-field': MotionTextField;
    'motion-code-field': MotionCodeField;
  }
}
