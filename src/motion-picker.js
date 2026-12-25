import { MotionElement, defineMotion, visualStyle } from './motion-core.js';
import { PillRow, pillRowStyles } from './motion-pill-row.js';

const styles = `
  :host { display: inline-block; max-inline-size: 100%; vertical-align: middle; }
  .picker {
    --item-height: var(--motion-picker-height, 56px); --item-px: 56; --item-icon: 22px; --item-gap: 8px; --item-padding: 18px; --item-font: 14px;
    border-radius: calc(var(--item-height) / 2 + 4px); overflow: hidden;
    --pill: var(--motion-picker-pill, var(--mat-sys-on-primary, #fff)); --pill-ink: var(--motion-picker-pill-color, var(--mat-sys-primary, #65558f));
    background: var(--motion-picker-background, var(--mat-sys-primary, #65558f)); color: var(--motion-picker-color, var(--mat-sys-on-primary, #fff));
  }
  .picker.plain {
    --pill: var(--motion-picker-pill, var(--mat-sys-secondary-container, #e8def8)); --pill-ink: var(--motion-picker-pill-color, var(--mat-sys-on-secondary-container, #1d192b));
    background: var(--motion-picker-background, var(--mat-sys-surface-container, #f3edf7)); color: var(--motion-picker-color, var(--mat-sys-on-surface-variant, #49454f));
  }
  /* The space around the options scrolls with them, so a pressed pill at either end has room to grow. */
  .viewport { padding: 4px; }
  /* Equal cells in a given width; each its own width otherwise. */
  .item { flex: 1 0 0; min-inline-size: max-content; }
  .in { min-inline-size: var(--item-height); }
  :host([density=compact]) .picker { --item-height: var(--motion-picker-height, 40px); --item-px: 40; --item-icon: 20px; --item-gap: 6px; --item-padding: 14px; --item-font: 13px; }
  .picker[aria-disabled=true] { opacity: .38; }
  .picker[aria-disabled=true] .item { cursor: default; }
  slot { display: none; }
`;

/**
 * One choice out of two to five, always visible. A pill slides to the choice, can be dragged along the
 * row and swells under a finger; labels and icons change weight, width and fill.
 *
 * Set `options` to `[{value, label, icon, disabled}]` or strings, or put `<option>`s inside.
 * Dispatches `change`.
 */
export class MotionPicker extends MotionElement {
  static formAssociated = true;
  static observedAttributes = ['value', 'disabled', 'aria-label', 'label', 'visual-style'];
  #options = []; #value = null; #row; #given = false; #off = false;
  #internals = this.attachInternals();

  constructor() {
    super(`<div class="picker motion-text" part="picker" role="radiogroup"><div class="viewport"><div class="row"></div></div></div><slot></slot>`, pillRowStyles + styles, { delegatesFocus: true });
    this.#row = new PillRow(this, { row: this.$('.row'), viewport: this.$('.viewport') });
    this.#row.onSelect = (index, event) => { event.preventDefault(); this.#choose(index); };
    this.#row.onArrow = index => this.#choose(index);
    this.#row.onMark = () => this.#row.items.forEach((item, i) => {
      item.setAttribute('aria-checked', String(i === this.#row.index));
      item.tabIndex = i === Math.max(0, this.#row.index) ? 0 : -1;
    });
    this.$('slot').addEventListener('slotchange', () => this.#children());
  }
  connectedCallback() {
    super.connectedCallback();
    this.#value ??= this.getAttribute('value');
    this.#children();
    this.#row.connect();
    this.#sync();
  }
  disconnectedCallback() { super.disconnectedCallback(); this.#row.disconnect(); }
  attributeChangedCallback(name, before, after) {
    if (name === 'value' && before !== after && this.isConnected) this.#value = after;
    this.#sync();
  }
  levelChanged() { this.#sync(); }
  formDisabledCallback(disabled) { this.#off = disabled; this.#sync(); }
  formResetCallback() { this.value = this.getAttribute('value') ?? ''; }

  get options() { return this.#options; }
  set options(items) { this.#given = true; this.#set(items); }
  get value() { return this.#value ?? ''; }
  set value(value) { this.#value = value === null || value === undefined ? null : String(value); this.#sync(); }
  get selectedIndex() { return this.#options.findIndex(option => option.value === this.#value); }
  set selectedIndex(index) { this.value = this.#options[index]?.value ?? null; }

  #children() {
    const children = [...this.querySelectorAll(':scope > option')];
    if (this.#given || !children.length) return;
    this.#value ??= children.find(option => option.hasAttribute('selected'))?.value ?? null;
    this.#set(children.map(option => ({ value: option.value, label: option.label, icon: option.dataset.icon, disabled: option.disabled })));
  }
  #set(items) {
    this.#options = (items ?? []).map(item => typeof item === 'string' ? { value: item, label: item } : { ...item, value: String(item.value ?? item.label) });
    this.#row.setItems(this.#options, option => {
      const item = document.createElement('button');
      item.type = 'button';
      item.disabled = Boolean(option.disabled);
      item.setAttribute('role', 'radio');
      if (!option.label) item.setAttribute('aria-label', option.ariaLabel || option.value);
      item.part.add('option');
      return item;
    });
    this.#sync();
  }
  #sync() {
    const root = this.$('.picker');
    root.classList.toggle('plain', visualStyle(this) !== 'expressive');
    const disabled = this.disabled || this.#off;
    root.setAttribute('aria-disabled', String(disabled));
    root.setAttribute('aria-label', this.getAttribute('aria-label') || this.label || 'Options');
    this.#row.disabled = disabled;
    this.#row.select(this.selectedIndex);
    this.#internals.setFormValue(this.#value);
  }
  #choose(index) {
    if (index === this.selectedIndex) return;
    this.selectedIndex = index;
    this.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
    this.dispatchEvent(new Event('change', { bubbles: true, composed: true }));
  }
}
MotionPicker.reflect({ label: String, name: String, disabled: Boolean });
defineMotion('motion-picker', MotionPicker);
