import { MotionValue, motionLevel } from './motion-value.js';

const menuSprings = {
  low: { dampingRatio: 1, stiffness: 900 },
  medium: { dampingRatio: .76, stiffness: 570 },
  high: { dampingRatio: .68, stiffness: 430 },
};

const arrow = '<svg class="chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
const check = '<svg class="check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>';
const styles = `
  :host { display: block; min-width: 0; color: var(--mat-sys-on-surface, #1d1b20); }
  button { font: inherit; color: inherit; cursor: pointer; -webkit-tap-highlight-color: transparent; }
  .trigger {
    display: flex; align-items: center; gap: 12px; inline-size: 100%;
    min-block-size: var(--motion-dropdown-height, 56px); box-sizing: border-box;
    padding-block: 8px; padding-inline: 16px 12px;
    border: 1px solid var(--mat-sys-outline, #79747e); border-radius: var(--motion-dropdown-radius, 20px);
    background: var(--motion-dropdown-background, transparent); text-align: start;
    touch-action: manipulation;
  }
  .trigger[aria-expanded=true] { border-color: var(--mat-sys-primary, #65558f); }
  .trigger:disabled { opacity: .38; cursor: default; }
  .field { flex: 1; min-width: 0; display: grid; }
  .label { font-size: 12px; line-height: 16px; color: var(--mat-sys-on-surface-variant, #49454f); }
  .trigger[aria-expanded=true] .label { color: var(--mat-sys-primary, #65558f); }
  .value {
    font-size: var(--motion-dropdown-font-size, 14px); line-height: 20px;
    font-weight: var(--motion-dropdown-font-weight, 400);
    overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  }
  .chevron, .check { width: 20px; height: 20px; flex: none; }
  .chevron { color: var(--mat-sys-on-surface-variant, #49454f); rotate: var(--arrow-rotation, 0deg); }
  button:focus-visible { outline: 2px solid var(--mat-sys-primary, #65558f); outline-offset: 2px; }
  .popup {
    position: fixed; inset: auto; margin: 0; box-sizing: border-box;
    padding: 6px; border: 0; border-radius: 20px; overflow: hidden;
    --menu-tone: color-mix(in srgb, var(--mat-sys-surface-container-low, #f7f2fa) 92%, var(--mat-sys-primary, #65558f));
    background: var(--menu-tone);
    color: var(--mat-sys-on-surface, #1d1b20);
    box-shadow: 0 8px 24px rgb(0 0 0 / .19), 0 2px 6px rgb(0 0 0 / .12);
  }
  @supports (backdrop-filter: blur(1px)) {
    :host(:not([data-simple])) .popup {
      background: color-mix(in srgb, var(--menu-tone) 92%, transparent);
      backdrop-filter: blur(32px);
    }
  }
  .options { display: grid; gap: 2px; overflow-y: auto; overscroll-behavior: contain; scrollbar-width: thin; }
  .option {
    display: flex; align-items: center; gap: 12px; inline-size: 100%; min-block-size: 44px;
    box-sizing: border-box; padding: 12px 16px; border: 0; border-radius: 14px;
    background: transparent; text-align: start; font-size: 14px; line-height: 20px;
  }
  .option span { flex: 1; overflow-wrap: anywhere; }
  .option[aria-selected=true] {
    background: var(--mat-sys-primary-container, #eaddff);
    color: var(--mat-sys-on-primary-container, #21005d);
  }
  .option:enabled:hover { box-shadow: inset 0 0 0 100px color-mix(in srgb, currentColor 8%, transparent); }
  .option:enabled:active { box-shadow: inset 0 0 0 100px color-mix(in srgb, currentColor 12%, transparent); }
  .option:focus-visible { outline-offset: -2px; }
  .option:disabled { opacity: .38; cursor: default; }
  @media (forced-colors: active) {
    .popup { outline: 1px solid CanvasText; }
    .option[aria-selected=true] { border: 1px solid Highlight; }
  }
`;

const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const lerp = (from, to, progress) => from + (to - from) * progress;

export class MotionDropdown extends HTMLElement {
  static observedAttributes = ['label', 'aria-label', 'disabled'];

  #options = [];
  #value = '';
  #expanded = false;
  #trigger;
  #popup;
  #list;
  #label;
  #display;
  #progress;
  #abort;
  #bounds;
  #morph;

  constructor() {
    super();
    const root = this.attachShadow({ mode: 'open' });
    root.innerHTML = `<style>${styles}</style>
      <button part="trigger" class="trigger" type="button" aria-haspopup="listbox" aria-controls="options" aria-expanded="false">
        <span class="field"><span class="label"></span><span class="value"></span></span>${arrow}
      </button>
      <div class="popup" part="popup" popover="manual">
        <div id="options" class="options" role="listbox"></div>
      </div>`;
    this.#trigger = root.querySelector('.trigger');
    this.#popup = root.querySelector('.popup');
    this.#list = root.querySelector('.options');
    this.#label = root.querySelector('.label');
    this.#display = root.querySelector('.value');
    this.#trigger.addEventListener('click', () => this.#expanded ? this.close() : this.open());
    root.addEventListener('keydown', event => this.#key(event));
    root.addEventListener('focusout', () => queueMicrotask(() => {
      if (this.isConnected && !root.activeElement) this.close(false);
    }));
    this.#list.addEventListener('click', event => {
      const option = event.target.closest('.option');
      if (!option || option.disabled || !this.#expanded) return;
      const value = String(this.#options[Number(option.dataset.index)].value);
      if (value !== this.value) {
        this.value = value;
        this.dispatchEvent(new Event('change', { bubbles: true, composed: true }));
      }
      this.close();
    });
  }

  connectedCallback() {
    this.#progress = new MotionValue(this, 0, value => this.#paint(value), menuSprings);
    this.#abort = new AbortController();
    const options = { signal: this.#abort.signal };
    this.ownerDocument.addEventListener('pointerdown', event => {
      if (!event.composedPath().includes(this)) this.close(false);
    }, options);
    window.addEventListener('resize', () => this.#position(), options);
    window.visualViewport?.addEventListener('resize', () => this.#position(), options);
    this.ownerDocument.addEventListener('scroll', event => {
      if (!event.composedPath().includes(this)) this.#position();
    }, { ...options, capture: true });
    this.closest('dialog')?.addEventListener('close', () => this.close(false), options);
    this.#renderSelection();
  }

  disconnectedCallback() {
    this.#abort?.abort();
    this.#progress?.dispose();
    this.#progress = null;
    this.#expanded = false;
    this.#trigger.setAttribute('aria-expanded', 'false');
    this.#trigger.style.removeProperty('--arrow-rotation');
    if (this.#popup.matches(':popover-open')) this.#popup.hidePopover();
  }

  get options() { return this.#options; }
  set options(items) {
    const next = Array.isArray(items) ? items : [];
    const previous = this.#options;
    if (previous.length === next.length && previous.every((item, i) =>
      item.value === next[i].value && item.label === next[i].label && item.disabled === next[i].disabled)) return;
    this.#options = next.map(item => ({ ...item }));
    const active = this.shadowRoot.activeElement;
    const activeValue = previous[Number(active?.dataset.index)]?.value;
    this.#list.replaceChildren(...this.#options.map((item, index) => {
      const button = this.ownerDocument.createElement('button');
      button.type = 'button';
      button.className = 'option';
      button.part.add('option');
      button.dataset.index = String(index);
      button.tabIndex = -1;
      button.setAttribute('role', 'option');
      button.disabled = Boolean(item.disabled);
      button.innerHTML = `<span></span>${check}`;
      button.firstElementChild.textContent = item.label;
      return button;
    }));
    this.#renderSelection();
    if (!next.length) this.close();
    if (this.#expanded) {
      this.#position();
      if (activeValue !== undefined) {
        this.#focus(this.#enabled().find(button => this.#options[Number(button.dataset.index)].value === activeValue)
          ?? this.#preferred());
      }
    }
  }

  get value() { return this.#value; }
  set value(value) {
    this.#value = String(value ?? '');
    this.#renderSelection();
  }
  get label() { return this.getAttribute('label') ?? ''; }
  set label(value) { this.setAttribute('label', value ?? ''); }
  get disabled() { return this.hasAttribute('disabled'); }
  set disabled(value) { this.toggleAttribute('disabled', Boolean(value)); }

  attributeChangedCallback() {
    this.#renderSelection();
    if (this.disabled) this.close(false);
  }

  #renderSelection() {
    const selected = this.#options.find(item => String(item.value) === this.value);
    const name = this.getAttribute('aria-label') || this.label || 'Select';
    this.#label.textContent = this.label;
    this.#label.hidden = !this.label;
    this.#display.textContent = selected?.label ?? 'Select';
    this.#trigger.disabled = this.disabled;
    this.#trigger.setAttribute('aria-label', selected ? `${name}: ${selected.label}` : name);
    this.#list.setAttribute('aria-label', name);
    for (const [index, option] of Array.from(this.#list.children).entries()) {
      const checked = this.#options[index] === selected;
      option.setAttribute('aria-selected', String(checked));
      option.querySelector('.check').style.visibility = checked ? 'visible' : 'hidden';
    }
  }

  open() {
    if (!this.#progress || this.disabled || this.#expanded || !this.#options.length) return;
    const level = motionLevel(this);
    this.#morph = level === 'medium' || level === 'high';
    this.toggleAttribute('data-simple', getComputedStyle(this).getPropertyValue('--motion-visual-style').trim() === 'simple');
    this.#expanded = true;
    this.#trigger.setAttribute('aria-expanded', 'true');
    this.#list.inert = false;
    if (!this.#popup.matches(':popover-open')) this.#popup.showPopover();
    this.#position();
    this.#progress.to(1);
    this.#focus(this.#preferred());
  }

  close(focus = true) {
    if (!this.#expanded) return;
    this.#expanded = false;
    this.#trigger.setAttribute('aria-expanded', 'false');
    if (focus) this.#trigger.focus({ preventScroll: true });
    this.#list.inert = true;
    this.#progress.to(0);
  }

  #position() {
    if (!this.#expanded) return;
    const anchor = this.#trigger.getBoundingClientRect();
    const viewport = window.visualViewport;
    const viewportHeight = viewport?.height ?? document.documentElement.clientHeight;
    const viewportWidth = viewport?.width ?? document.documentElement.clientWidth;
    const leftEdge = (viewport?.offsetLeft ?? 0) + 8;
    const topEdge = (viewport?.offsetTop ?? 0) + 8;
    const rightEdge = leftEdge + viewportWidth - 16;
    const bottomEdge = topEdge + viewportHeight - 16;
    const gap = 4;
    const below = bottomEdge - anchor.bottom - gap;
    const above = anchor.top - topEdge - gap;
    const maxWidth = Math.max(0, rightEdge - leftEdge);
    const width = Math.min(maxWidth, Math.max(112, anchor.width));
    const start = getComputedStyle(this).direction === 'rtl' ? anchor.right - width : anchor.left;
    const left = clamp(start, leftEdge, rightEdge - width);
    this.#popup.style.width = `${width}px`;
    this.#list.style.maxHeight = '308px';
    const preferredHeight = this.#popup.offsetHeight;
    const opensAbove = below < preferredHeight && above > below;
    this.#list.style.maxHeight = `${clamp((opensAbove ? above : below) - 12, 0, 308)}px`;
    const height = this.#popup.offsetHeight;
    const top = opensAbove ? anchor.top - gap - height : anchor.bottom + gap;
    this.#bounds = {
      anchor, left, width, height, top, opensAbove,
      radius: parseFloat(getComputedStyle(this.#trigger).borderTopLeftRadius) || 20,
    };
    this.#paint(this.#progress.value);
  }

  #paint(value) {
    if (!this.#bounds) return;
    const t = clamp(value);
    const { anchor, left, width, top, height, radius, opensAbove } = this.#bounds;
    const menuReveal = this.#morph ? clamp((t - .2) / .65) : t;
    if (this.#morph && t < 1) {
      const shift = lerp(anchor.left, left, t) - left;
      const currentWidth = Math.min(width, lerp(anchor.width, width, t));
      const hiddenHeight = Math.max(0, height - lerp(anchor.height, height, t));
      const offset = opensAbove ? anchor.bottom - (top + height) : anchor.top - top;
      this.#popup.style.clipPath = `inset(${opensAbove ? hiddenHeight : 0}px ${Math.max(0, width - currentWidth)}px ${opensAbove ? 0 : hiddenHeight}px 0 round ${lerp(radius, 20, t)}px)`;
      this.#popup.style.transform = `translate(${shift}px, ${offset * (1 - t)}px)`;
    } else {
      this.#popup.style.clipPath = '';
      this.#popup.style.transform = '';
    }
    this.#popup.style.left = `${left}px`;
    this.#popup.style.top = `${top}px`;
    this.#popup.style.opacity = String(this.#morph ? clamp(t * 5) : t);
    this.#list.style.opacity = String(menuReveal);
    this.#list.style.filter = this.#morph && menuReveal < 1 ? `blur(${16 * (1 - menuReveal)}px)` : '';
    this.#trigger.style.setProperty('--arrow-rotation', `${180 * t}deg`);
    if (!this.#expanded && t === 0 && this.#popup.matches(':popover-open')) this.#popup.hidePopover();
  }

  #enabled() { return Array.from(this.#list.querySelectorAll('.option:enabled')); }
  #preferred() {
    const options = this.#enabled();
    return options.find(option => option.getAttribute('aria-selected') === 'true') ?? options[0];
  }
  #focus(option) {
    option?.focus({ preventScroll: true });
    if (!option) return;
    const top = option.offsetTop - this.#list.offsetTop;
    if (top < this.#list.scrollTop) this.#list.scrollTop = top;
    else if (top + option.offsetHeight > this.#list.scrollTop + this.#list.clientHeight) {
      this.#list.scrollTop = top + option.offsetHeight - this.#list.clientHeight;
    }
  }

  #key(event) {
    if (this.#expanded && event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      this.close();
      return;
    }
    if (this.#expanded && event.key === 'Tab') {
      this.close();
      return;
    }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key) || this.disabled) return;
    event.preventDefault();
    const wasExpanded = this.#expanded;
    this.open();
    const buttons = this.#enabled();
    const index = buttons.indexOf(this.shadowRoot.activeElement);
    if (!wasExpanded && (event.key === 'ArrowDown' || event.key === 'ArrowUp') && this.#preferred()?.getAttribute('aria-selected') === 'true') return;
    if (event.key === 'Home' || (!wasExpanded && event.key === 'ArrowDown')) this.#focus(buttons[0]);
    else if (event.key === 'End' || (!wasExpanded && event.key === 'ArrowUp')) this.#focus(buttons.at(-1));
    else this.#focus(buttons[clamp(index + (event.key === 'ArrowDown' ? 1 : -1), 0, buttons.length - 1)]);
  }
}

if (!customElements.get('motion-dropdown')) customElements.define('motion-dropdown', MotionDropdown);
