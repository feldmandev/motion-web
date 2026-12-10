import { MOTION_LEVEL_CHANGE_EVENT } from './motion-button.js';
import { MotionValue } from './motion-value.js';

const cornerSprings = {
  low: { dampingRatio: .85, stiffness: 700 },
  medium: { dampingRatio: .72, stiffness: 550 },
  high: { dampingRatio: .42, stiffness: 450 },
};

const nestedControl = 'a,button,input,label,select,textarea,[role="button"],motion-button,motion-split-button,motion-dropdown';
const styles = `
  motion-card {
    display: block; box-sizing: border-box;
    background-color: var(--motion-card-background, var(--mat-sys-surface-container-low, #f7f2fa));
    color: var(--motion-card-color, var(--mat-sys-on-surface, #1d1b20));
  }
  motion-card[selected] {
    background-color: var(--motion-card-selected-background, var(--mat-sys-primary-container, #eaddff));
    color: var(--motion-card-selected-color, var(--mat-sys-on-primary-container, #21005d));
  }
  motion-card[hairline] { border: 1px solid var(--motion-card-hairline,
    color-mix(in srgb, var(--mat-sys-outline-variant, currentColor) 45%, transparent)); }
  motion-card[interactive] { cursor: pointer; }
  @media (hover: hover) {
    motion-card[interactive]:hover { box-shadow: inset 0 0 0 100vmax color-mix(in srgb, var(--mat-sys-primary, currentColor) 14%, transparent); }
  }
  motion-card[interactive]:active { box-shadow: inset 0 0 0 100vmax color-mix(in srgb, var(--mat-sys-primary, currentColor) 22%, transparent); }
  motion-card[interactive]:focus-visible { outline: 2px solid var(--mat-sys-primary, currentColor); outline-offset: 2px; }
`;

export class MotionCard extends HTMLElement {
  static observedAttributes = ['selected', 'position', 'motion-level', 'density', 'visual-style', 'hairline'];

  #top;
  #bottom;
  #abort;
  #observer;
  #origin;
  #holdTimer;
  #hoverTimer;
  #hoverHeld = false;
  #longHeld = false;
  #suppressClick = false;

  get selected() { return this.hasAttribute('selected'); }
  set selected(value) { this.toggleAttribute('selected', Boolean(value)); }
  get position() { return this.getAttribute('position') || 'alone'; }
  set position(value) { this.setAttribute('position', value); }
  get density() { return this.getAttribute('density') || this.#property('--motion-density') || 'comfortable'; }
  set density(value) { value ? this.setAttribute('density', value) : this.removeAttribute('density'); }
  get visualStyle() { return this.getAttribute('visual-style') || this.#property('--motion-visual-style') || 'expressive'; }
  set visualStyle(value) { value ? this.setAttribute('visual-style', value) : this.removeAttribute('visual-style'); }

  connectedCallback() {
    if (!this.ownerDocument.getElementById('motion-card-styles')) {
      const sheet = this.ownerDocument.createElement('style');
      sheet.id = 'motion-card-styles';
      sheet.textContent = styles;
      this.ownerDocument.head.append(sheet);
    }
    const [top, bottom] = this.#radii();
    const paint = (side, value) => {
      this.style[`border${side}LeftRadius`] = this.style[`border${side}RightRadius`] = `${Math.max(0, value)}px`;
    };
    this.#top = new MotionValue(this, top, value => paint('Top', value), cornerSprings);
    this.#bottom = new MotionValue(this, bottom, value => paint('Bottom', value), cornerSprings);
    paint('Top', top);
    paint('Bottom', bottom);

    this.#abort = new AbortController();
    const listeners = { signal: this.#abort.signal };
    this.ownerDocument.addEventListener(MOTION_LEVEL_CHANGE_EVENT, () => this.#update(), listeners);
    this.addEventListener('pointerenter', event => {
      if (event.pointerType !== 'mouse' || event.buttons) return;
      this.#hoverTimer = setTimeout(() => { this.#hoverHeld = true; this.#update(); }, 400);
    }, listeners);
    this.addEventListener('pointerleave', () => {
      clearTimeout(this.#hoverTimer);
      this.#hoverHeld = false;
      this.#release(false);
    }, listeners);
    this.addEventListener('pointerdown', event => {
      this.#suppressClick = false;
      if (event.button !== 0 || event.composedPath().slice(0, event.composedPath().indexOf(this))
        .some(node => node.matches?.(nestedControl))) return;
      this.#origin = { id: event.pointerId, x: event.clientX, y: event.clientY };
      this.#holdTimer = setTimeout(() => { this.#longHeld = true; this.#update(); }, 400);
    }, listeners);
    this.addEventListener('pointermove', event => {
      if (this.#origin?.id === event.pointerId &&
        Math.hypot(event.clientX - this.#origin.x, event.clientY - this.#origin.y) > 8) this.#release(false);
    }, listeners);
    this.addEventListener('pointerup', event => {
      if (this.#origin?.id === event.pointerId) this.#release(true);
    }, listeners);
    this.addEventListener('pointercancel', () => this.#release(false), listeners);
    this.addEventListener('click', event => {
      if (!this.#suppressClick || !event.detail) return;
      this.#suppressClick = false;
      event.preventDefault();
      event.stopImmediatePropagation();
    }, { ...listeners, capture: true });
    this.#observer = new MutationObserver(() => this.#updateShapes());
    this.#observer.observe(this, { childList: true, subtree: true });
    this.#updateShapes();
  }

  disconnectedCallback() {
    this.#abort?.abort();
    this.#observer?.disconnect();
    clearTimeout(this.#hoverTimer);
    clearTimeout(this.#holdTimer);
    this.#hoverHeld = this.#longHeld = this.#suppressClick = false;
    this.#origin = null;
    this.#top?.dispose();
    this.#bottom?.dispose();
  }

  attributeChangedCallback() {
    if (this.isConnected && this.#top) this.#update();
  }

  #property(name) { return getComputedStyle(this).getPropertyValue(name).trim(); }

  #release(activated) {
    clearTimeout(this.#holdTimer);
    this.#origin = null;
    this.#suppressClick = activated && this.#longHeld;
    this.#longHeld = false;
    this.#update();
  }

  #radii() {
    const compact = this.density === 'compact';
    const simple = this.visualStyle === 'simple';
    const defOuter = compact ? (simple ? 10 : 12) : (simple ? 12 : 20);
    const defInner = simple ? 2 : compact ? 3 : 4;
    const radius = (property, fallback) => {
      const value = Number.parseFloat(this.#property(property));
      return Number.isFinite(value) ? value : fallback;
    };
    const outer = radius('--motion-card-outer-radius', defOuter);
    const inner = radius('--motion-card-inner-radius', defInner);
    const open = this.selected || this.#hoverHeld || this.#longHeld;
    return [
      open || this.position === 'alone' || this.position === 'start' ? outer : inner,
      open || this.position === 'alone' || this.position === 'end' ? outer : inner,
    ];
  }

  #updateShapes() {
    for (const shape of this.querySelectorAll('motion-shape')) {
      if (shape.closest('motion-card') === this) shape.morphed = this.selected || this.#hoverHeld || this.#longHeld;
    }
  }

  #update() {
    const [top, bottom] = this.#radii();
    this.#top?.to(top);
    this.#bottom?.to(bottom);
    this.#updateShapes();
  }
}

if (!customElements.get('motion-card')) customElements.define('motion-card', MotionCard);
