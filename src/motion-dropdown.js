import { MotionElement, defineMotion } from './motion-core.js';
import { MenuKeys, MenuSurface, liveAfterMove, menuRow, menuRowStyles, menuSurfaceMarkup, menuSurfaceStyles } from './motion-menu-surface.js';

const styles = `
  :host { display: block; min-inline-size: 0; color: var(--mat-sys-on-surface, #1d1b20); }
  .above { display: block; margin: 0 4px 6px; font-size: 13px; line-height: 18px; font-weight: 500; color: var(--mat-sys-on-surface-variant, #49454f); }
  .above:empty { display: none; }
  .trigger {
    --fill: var(--motion-dropdown-background, var(--mat-sys-surface-container-highest, #e6e0e9));
    display: flex; align-items: center; gap: 12px; inline-size: 100%; margin: 0;
    min-block-size: var(--motion-dropdown-height, 56px);
    padding-block: 8px; padding-inline: 16px 14px;
    border: 0; border-radius: var(--motion-dropdown-radius, 20px);
    background: var(--fill); color: inherit; text-align: start; cursor: pointer;
    touch-action: manipulation; position: relative; overflow: hidden; --symbol-size: 22px;
  }
  :host([variant=tonal]) .trigger {
    --fill: var(--motion-dropdown-background, var(--mat-sys-secondary-container, #e8def8));
    color: var(--mat-sys-on-secondary-container, #1d192b);
  }
  :host([variant=outlined]) .trigger { --fill: var(--motion-dropdown-background, transparent); box-shadow: inset 0 0 0 1px var(--mat-sys-outline-variant, #cac4d0); }
  .trigger::before { content: ''; position: absolute; inset: 0; background: currentColor; opacity: 0; pointer-events: none; transition: opacity 120ms linear; }
  @media (hover: hover) { .trigger:enabled:hover::before { opacity: .06; } }
  .trigger:enabled:active::before { opacity: .1; }
  .trigger:active .symbol { --symbol-weight: 300; }
  .trigger:disabled { opacity: .38; cursor: default; }
  .trigger:focus-visible { outline: 3px solid var(--mat-sys-primary, #65558f); outline-offset: 2px; }
  /* A row of a motion-section: its corners and tone. */
  :host([position]) .trigger { --outer: var(--motion-section-outer, 20px); --inner: var(--motion-section-inner, 4px); --fill: var(--motion-item-background, var(--mat-sys-surface-container-high, #ece6f0)); min-block-size: var(--motion-item-height, 72px); border-radius: var(--inner); }
  :host([position=start]) .trigger { border-radius: var(--outer) var(--outer) var(--inner) var(--inner); } :host([position=end]) .trigger { border-radius: var(--inner) var(--inner) var(--outer) var(--outer); } :host([position=alone]) .trigger { border-radius: var(--outer); }
  .field { flex: 1; min-inline-size: 0; display: grid; }
  .label { font-size: 12px; line-height: 16px; font-weight: 500; color: var(--mat-sys-on-surface-variant, #49454f); }
  :host([variant=tonal]) :is(.label, .about, .trigger .symbol) { color: inherit; }
  .value {
    font-size: var(--motion-dropdown-font-size, 15px); line-height: 21px; font-weight: var(--motion-dropdown-font-weight, 500);
  }
  .about { font-size: 12px; line-height: 16px; color: var(--mat-sys-on-surface-variant, #49454f); }
  .label, .value, .about { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .value[data-empty] { color: var(--mat-sys-on-surface-variant, #49454f); font-weight: 400; }
  .field > :empty { display: none; }
  .trigger .symbol { color: var(--mat-sys-on-surface-variant, #49454f); }
  .trigger .arrow { --symbol-size: 24px; transition: rotate var(--shape-ms) var(--shape-ease), font-variation-settings var(--shape-ms) var(--shape-ease); }
  .trigger[aria-expanded=true] .arrow { rotate: 180deg; }
  :host([density=compact]) .trigger { --motion-dropdown-height: 40px; padding-block: 4px; padding-inline: 14px 10px; --symbol-size: 20px; }
  slot { display: none; }
  ${menuSurfaceStyles}${menuRowStyles}
`;

const same = (a, b) => ['value', 'label', 'disabled', 'icon', 'description', 'trailing'].every(key => a[key] === b[key]);

/**
 * One choice from a list. The trigger itself becomes the menu and folds back into itself.
 *
 * Set `options` to `[{value, label, icon, description, trailing, disabled}]`, or put `<option>`s
 * inside. Dispatches `change`. With a `name` it takes part in its form.
 */
export class MotionDropdown extends MotionElement {
  static formAssociated = true;
  static observedAttributes = ['label', 'aria-label', 'disabled', 'placeholder', 'icon', 'supporting', 'label-position', 'value', 'name'];

  #options = []; #value = ''; #started = false; #given = false; #inert = false;
  #internals = this.attachInternals();
  #trigger; #list; #surface; #keys;

  constructor() {
    super(`
      <span class="above motion-text" id="above"></span>
      <button part="trigger" class="trigger" type="button" aria-haspopup="listbox" aria-controls="options" aria-expanded="false">
        <span class="symbol lead" aria-hidden="true"></span>
        <span class="field"><span class="label" part="label"></span><span class="value" part="value"></span><span class="about"></span></span>
        <span class="symbol arrow" aria-hidden="true">expand_more</span>
      </button>
      ${menuSurfaceMarkup('<div class="panel"><div id="options" class="list" role="listbox"></div></div>')}
      <slot></slot>`, styles, { delegatesFocus: true });
    const root = this.shadowRoot;
    this.#trigger = root.querySelector('.trigger');
    this.#list = root.querySelector('.list');
    this.#surface = new MenuSurface(this, root);
    this.#surface.source = this.#trigger;
    this.#surface.coverWidth = true;
    this.#surface.align = 'start';
    this.#surface.copySource = source => source.cloneNode(true);
    this.#surface.onDismiss = () => this.close(false);
    this.#keys = new MenuKeys(() => this.#enabled(), row => this.#focus(row));
    this.#trigger.addEventListener('click', () => this.#surface.isOpen ? this.close() : this.open());
    root.addEventListener('keydown', event => this.#key(event));
    root.addEventListener('focusout', event => {
      // Between two rows no element has the focus for a moment, which is not leaving.
      if (root.contains(event.relatedTarget) || !event.relatedTarget && !document.hasFocus()) return;
      queueMicrotask(() => { if (this.isConnected && !root.activeElement) this.close(false); });
    });
    this.#list.addEventListener('click', event => {
      const row = event.target.closest('.menu-row');
      if (!row || row.disabled || !this.#surface.isOpen) return;
      this.#choose(String(this.#options[Number(row.dataset.index)].value));
      this.close();
    });
    root.querySelector('slot').addEventListener('slotchange', () => this.#readChildren());
  }

  connectedCallback() {
    super.connectedCallback();
    if (!this.#started) { this.#started = true; if (this.hasAttribute('value') && !this.#value) this.#value = this.getAttribute('value'); }
    this.#readChildren();
    this.#renderSelection();
  }
  disconnectedCallback() {
    super.disconnectedCallback();
    this.#surface.dispose();
    this.#trigger.setAttribute('aria-expanded', 'false');
  }
  attributeChangedCallback(name, before, after) {
    if (name === 'value' && this.#started && before !== after) this.#value = after ?? '';
    this.#renderSelection();
    if (this.disabled) this.close(false);
  }
  formDisabledCallback(disabled) { this.#inert = disabled; this.#renderSelection(); if (disabled) this.close(false); }
  formResetCallback() { this.value = this.getAttribute('value') ?? ''; }
  formStateRestoreCallback(state) { this.value = state; }

  get options() { return this.#options; }
  set options(items) { this.#given = true; this.#setOptions(items); }
  get value() { return this.#value; }
  set value(value) { this.#value = String(value ?? ''); this.#renderSelection(); }
  get form() { return this.#internals.form; }
  get expanded() { return this.#surface.isOpen; }

  #readChildren() {
    const children = [...this.querySelectorAll(':scope > option')];
    if (this.#given || !children.length) return;
    this.#setOptions(children.map(option => ({
      value: option.value, label: option.label, disabled: option.disabled,
      icon: option.dataset.icon, description: option.dataset.description, trailing: option.dataset.trailing,
    })));
    const chosen = children.find(option => option.hasAttribute('selected'));
    if (chosen && !this.#value) this.value = chosen.value;
  }

  #setOptions(items) {
    const next = Array.isArray(items) ? items : [];
    const previous = this.#options;
    if (previous.length === next.length && previous.every((item, i) => same(item, next[i]))) return;
    this.#options = next.map(item => ({ ...item }));
    const active = previous[Number(this.shadowRoot.activeElement?.dataset.index)]?.value;
    this.#list.replaceChildren(...this.#options.map((item, index) => {
      const row = menuRow({ ...item, mark: true }, 'option');
      row.part.add('option');
      row.dataset.index = String(index);
      return row;
    }));
    this.#renderSelection();
    if (!next.length) this.close();
    if (!this.#surface.isOpen) return;
    this.#surface.place();
    if (active !== undefined) this.#focus(this.#enabled().find(row => this.#options[Number(row.dataset.index)].value === active) ?? this.#preferred());
  }

  #renderSelection() {
    const selected = this.#options.find(item => String(item.value) === this.#value);
    const place = this.getAttribute('label-position') || 'inside';
    const name = this.getAttribute('aria-label') || this.label || this.placeholder || 'Select';
    const about = selected?.description ?? this.supporting;
    this.$('.above').textContent = place === 'above' ? this.label : '';
    this.$('.label').textContent = place === 'inside' ? this.label : '';
    const value = this.$('.trigger .value');
    value.textContent = selected?.label ?? (this.placeholder || 'Select');
    value.toggleAttribute('data-empty', !selected);
    this.$('.trigger .about').textContent = this.hasAttribute('show-description') ? about : this.supporting;
    this.$('.lead').textContent = selected?.icon || this.icon;
    this.#trigger.disabled = this.disabled || this.#inert;
    this.#trigger.setAttribute('aria-label', selected ? `${name}: ${selected.label}` : name);
    this.#list.setAttribute('aria-label', name);
    [...this.#list.children].forEach((row, index) => row.setAttribute('aria-selected', String(this.#options[index] === selected)));
    this.#internals.setFormValue(this.#value || null);
  }

  #choose(value) {
    if (value === this.#value) return;
    this.value = value;
    this.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
    this.dispatchEvent(new Event('change', { bubbles: true, composed: true }));
  }

  open() {
    if (!this.isConnected || this.#trigger.disabled || this.#surface.isOpen || !this.#options.length) return;
    const mode = this.getAttribute('animation');
    this.#surface.mode = mode === 'morph' || mode === 'standard' ? mode : 'transform';
    this.#list.inert = false;
    liveAfterMove(this.#list);
    // The copy of the trigger is taken before its arrow turns.
    this.#surface.open();
    this.#trigger.setAttribute('aria-expanded', 'true');
    this.#focus(this.#preferred());
  }

  close(focus = true) {
    if (!this.#surface.isOpen) return;
    this.#trigger.setAttribute('aria-expanded', 'false');
    if (focus) this.#trigger.focus({ preventScroll: true });
    this.#list.inert = true;
    this.#surface.close();
  }

  #enabled() { return [...this.#list.querySelectorAll('.menu-row:enabled')]; }
  #preferred() {
    const rows = this.#enabled();
    return rows.find(row => row.getAttribute('aria-selected') === 'true') ?? rows[0];
  }
  #focus(row) {
    if (!row) return;
    row.focus({ preventScroll: true });
    const panel = this.$('.panel');
    const top = row.offsetTop - 6, bottom = row.offsetTop + row.offsetHeight + 6;
    if (top < panel.scrollTop) panel.scrollTop = top;
    else if (bottom > panel.scrollTop + panel.clientHeight) panel.scrollTop = bottom - panel.clientHeight;
  }

  #key(event) {
    const open = this.#surface.isOpen;
    if (open && event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      this.close();
    } else if (open && event.key === 'Tab') {
      this.close();
    } else if (open) {
      this.#keys.key(event, this.shadowRoot.activeElement);
    } else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key) && !this.#trigger.disabled) {
      event.preventDefault();
      this.open();
      const rows = this.#enabled();
      if (event.key === 'Home') this.#focus(rows[0]);
      else if (event.key === 'End' || event.key === 'ArrowUp' && this.#preferred() === rows[0]) this.#focus(rows.at(-1));
    }
  }
}
MotionDropdown.reflect({ label: String, placeholder: String, icon: String, supporting: String, name: String, variant: String, disabled: Boolean });

defineMotion('motion-dropdown', MotionDropdown);
