import { MOTION_LEVEL_CHANGE_EVENT } from './motion-button.js';
import { MotionValue, motionLevel } from './motion-value.js';

const revealSprings = {
  low: { dampingRatio: 1, stiffness: 950 },
  medium: { dampingRatio: .78, stiffness: 550 },
  high: { dampingRatio: .70, stiffness: 430 },
};

function smooth(progress) {
  const t = Math.max(0, Math.min(1, progress));
  return t * t * (3 - 2 * t);
}

// Android blends two stretched circles, then removes both the stretch and the blend.
function splitOutline(diameter, distance, phase) {
  const radius = diameter / 2;
  const width = diameter + distance;
  const stretch = distance * (1 - smooth((phase - .25) / .5)) / 2;
  const blend = radius * .9 * smooth(phase / .2) * (1 - smooth((phase - .5) / .42));
  const signedDistance = (x, y) => {
    const first = Math.hypot(x - Math.max(radius, Math.min(x, radius + stretch)), y) - radius;
    const second = Math.hypot(x - Math.max(radius + distance - stretch, Math.min(x, radius + distance)), y) - radius;
    const overlap = Math.max(0, blend - Math.abs(first - second));
    return Math.min(first, second) - (blend ? overlap * overlap / (4 * blend) : 0);
  };

  const contours = [];
  let segment = [];
  const steps = Math.ceil(width * 2);
  for (let i = 0; i <= steps; i++) {
    const x = i * width / steps;
    if (signedDistance(x, 0) > 0) {
      if (segment.length) contours.push(segment);
      segment = [];
      continue;
    }
    let lower = 0, upper = radius;
    for (let iteration = 0; iteration < 8; iteration++) {
      const middle = (lower + upper) / 2;
      if (signedDistance(x, middle) <= 0) lower = middle;
      else upper = middle;
    }
    segment.push([x, lower]);
  }
  if (segment.length) contours.push(segment);
  const point = (x, y) => `${x.toFixed(1)} ${y.toFixed(1)}`;
  return contours.map(edge => {
    const top = edge.map(([x, y]) => point(x, radius - y));
    const bottom = edge.reverse().map(([x, y]) => point(x, radius + y));
    return 'M' + top.join('L') + 'L' + bottom.join('L') + 'Z';
  }).join('');
}

const styles = `
  :host {
    display: inline-block;
    max-width: 100%;
    vertical-align: middle;
  }

  :host([data-motion-level="none"]) {
    --motion-split-width-duration: 0ms;
    --motion-split-width-easing: linear;
  }

  :host([data-motion-level="low"]) {
    --motion-split-width-duration: 220ms;
    --motion-split-width-easing: cubic-bezier(.34, 1.25, .64, 1);
  }

  :host([data-motion-level="medium"]) {
    --motion-split-width-duration: 260ms;
    --motion-split-width-easing: cubic-bezier(.34, 1.4, .64, 1);
  }

  :host([data-motion-level="high"]) {
    --motion-split-width-duration: 320ms;
    --motion-split-width-easing: cubic-bezier(.34, 1.6, .64, 1);
  }

  .split {
    display: inline-flex;
    align-items: stretch;
    gap: var(--motion-split-gap, 2px);
    width: var(--motion-split-width, auto);
    max-width: 100%;
  }

  .collapsed, .bridge { display: none; }
  :host([collapsible]) {
    --split-diameter: max(48px, var(--motion-split-height, 56px));
    --split-spacing: var(--motion-split-gap, 8px);
  }
  :host([collapsible]) .split {
    position: relative;
    display: block;
    width: var(--split-live-width, var(--split-diameter));
    height: var(--split-diameter);
  }
  :host([collapsible]) motion-button {
    position: absolute;
    inset-block: 0;
    --motion-button-width: var(--split-diameter);
    --motion-button-min-width: 0px;
    --motion-button-height: var(--split-diameter);
    --motion-button-padding: 0;
    --motion-button-icon-size: var(--motion-split-icon-size, 24px);
  }
  :host([collapsible]) motion-button::part(button) { border-radius: 50%; }
  :host([collapsible]) .primary { inset-inline-start: 0; }
  :host([collapsible]) .secondary, :host([collapsible]) .collapsed { inset-inline-end: 0; }
  :host([collapsible]) .collapsed { display: block; }
  :host([collapsible]) .split[data-bridged] motion-button::part(surface) { visibility: hidden; }
  :host([collapsible]) .bridge {
    display: block;
    position: absolute;
    pointer-events: none;
    inset: 0;
    width: 100%;
    height: 100%;
    fill: var(--motion-split-background, var(--mat-sys-secondary-container, #e8def8));
  }
  :host(:not([collapsible])) .split[data-ratio] {
    width: var(--motion-split-width, 160px);
  }

  motion-button {
    --motion-button-height: var(--motion-split-height, 40px);
    --motion-button-font-size: var(--motion-split-font-size, 14px);
    --motion-button-icon-size: var(--motion-split-icon-size, 20px);
    --motion-button-content-gap: var(--motion-split-content-gap, 6px);
    --motion-split-full-radius: calc(var(--motion-split-height, 40px) / 2);
    --motion-split-resting-outer-radius: calc(var(--motion-split-height, 40px) / 2 - 2px);
    --motion-split-current-inner-radius: var(--motion-split-inner-radius, 6px);
    --motion-split-current-outer-radius: var(--motion-split-outer-radius, var(--motion-split-resting-outer-radius));
  }

  motion-button::part(button) {
    transition:
      background-color var(--motion-color-duration, 120ms) var(--motion-color-easing, cubic-bezier(.4, 0, .2, 1)),
      color var(--motion-color-duration, 120ms) var(--motion-color-easing, cubic-bezier(.4, 0, .2, 1)),
      border-color var(--motion-color-duration, 120ms) var(--motion-color-easing, cubic-bezier(.4, 0, .2, 1)),
      width var(--motion-split-width-duration, 260ms) var(--motion-split-width-easing, cubic-bezier(.2, 1.35, .35, 1));
  }

  @media (prefers-reduced-motion: reduce) {
    motion-button::part(button) { transition: none; }
  }

  .primary {
    --motion-button-min-width: var(--motion-split-primary-min-width, 58px);
    --motion-button-padding: var(--motion-split-primary-padding, 0 15px);
  }

  .primary > [data-motion-label] {
    flex-shrink: 0;
    overflow: visible;
    text-overflow: clip;
  }

  .secondary {
    --motion-button-width: var(--motion-split-secondary-width, 42px);
    --motion-button-min-width: var(--motion-split-secondary-min-width, 0px);
    --motion-button-padding: var(--motion-split-secondary-padding, 0);
  }

  .split[data-width]:not([data-ratio]) .primary {
    --motion-button-width: 100%;
    flex: 1 1 auto;
  }

  .split[data-ratio] motion-button {
    --motion-button-width: 100%;
    --motion-button-min-width: 0px;
    min-width: 0;
  }

  .primary::part(button) {
    border-start-start-radius: var(--motion-split-current-outer-radius);
    border-end-start-radius: var(--motion-split-current-outer-radius);
    border-start-end-radius: var(--motion-split-current-inner-radius);
    border-end-end-radius: var(--motion-split-current-inner-radius);
  }

  .secondary::part(button) {
    border-start-start-radius: var(--motion-split-current-inner-radius);
    border-end-start-radius: var(--motion-split-current-inner-radius);
    border-start-end-radius: var(--motion-split-current-outer-radius);
    border-end-end-radius: var(--motion-split-current-outer-radius);
  }

  :host([selected]) motion-button {
    --motion-split-current-inner-radius: var(--motion-split-selected-inner-radius, var(--motion-split-full-radius));
  }

`;

// Each half resolves its own color variables first, falling back to the
// shared split-wide ones, so the two buttons can be themed independently.
const primaryDefaultState = {
  backgroundColor: 'var(--motion-split-primary-background, var(--motion-split-background, var(--mat-sys-secondary-container, #e8def8)))',
  contentColor: 'var(--motion-split-primary-color, var(--motion-split-color, var(--mat-sys-on-secondary-container, #1d192b)))',
};

const secondaryDefaultState = {
  backgroundColor: 'var(--motion-split-secondary-background, var(--motion-split-background, var(--mat-sys-secondary-container, #e8def8)))',
  contentColor: 'var(--motion-split-secondary-color, var(--motion-split-color, var(--mat-sys-on-secondary-container, #1d192b)))',
};

const primarySelectedState = {
  backgroundColor: 'var(--motion-split-primary-selected-background, var(--motion-split-selected-background, var(--mat-sys-primary, #6750a4)))',
  contentColor: 'var(--motion-split-primary-selected-color, var(--motion-split-selected-color, var(--mat-sys-on-primary, #fff)))',
  // Keep the label at its resting width so the split never changes size on selection.
  fontAxes: { width: 100 },
};

const secondarySelectedState = {
  backgroundColor: 'var(--motion-split-secondary-selected-background, var(--motion-split-selected-background, var(--mat-sys-primary, #6750a4)))',
  contentColor: 'var(--motion-split-secondary-selected-color, var(--motion-split-selected-color, var(--mat-sys-on-primary, #fff)))',
  fontAxes: { width: 100 },
};

export class MotionSplitButton extends HTMLElement {
  static observedAttributes = [
    'label', 'icon', 'menu-icon', 'aria-label', 'menu-aria-label',
    'selected', 'disabled', 'motion-level', 'haptics-enabled', 'icon-trailing',
    'width', 'height', 'font-size', 'icon-size', 'gap', 'content-gap',
    'primary-width', 'secondary-width', 'primary-padding', 'secondary-padding',
    'primary-ratio', 'secondary-ratio', 'collapsible', 'expanded', 'collapsed-icon', 'collapsed-aria-label',
  ];

  #split;
  #primary;
  #secondary;
  #collapsed;
  #bridge;
  #reveal;
  #resize;
  #focusNext = false;
  #measureKey = null;
  #fontsListener = null;
  #levelListener = null;

  constructor() {
    super();
    const root = this.attachShadow({ mode: 'open' });
    root.innerHTML = `
      <style>${styles}</style>
      <div class="split" role="group">
        <svg class="bridge" aria-hidden="true"><path/></svg>
        <motion-button class="collapsed"></motion-button>
        <motion-button class="primary"></motion-button>
        <motion-button class="secondary"></motion-button>
      </div>
    `;
    this.#split = root.querySelector('.split');
    this.#primary = root.querySelector('.primary');
    this.#secondary = root.querySelector('.secondary');
    this.#collapsed = root.querySelector('.collapsed');
    this.#bridge = root.querySelector('.bridge');
    this.#collapsed.addEventListener('click', event => {
      event.stopPropagation();
      this.#focusNext = true;
      this.expanded = true;
    });

    this.#primary.addEventListener('click', event => {
      event.stopPropagation();
      this.dispatchEvent(new CustomEvent('primary-action', {
        bubbles: true,
        composed: true,
        detail: { source: 'primary' },
      }));
    });
    this.#secondary.addEventListener('click', event => {
      event.stopPropagation();
      this.dispatchEvent(new CustomEvent('secondary-action', {
        bubbles: true,
        composed: true,
        detail: { source: 'secondary' },
      }));
    });
  }

  connectedCallback() {
    this.#reveal = new MotionValue(this, Number(this.expanded), progress => this.#paintReveal(progress), revealSprings);
    this.#resize = new ResizeObserver(() => this.#paintReveal(this.#reveal.value));
    this.#resize.observe(this.#collapsed);
    this.#sync();
    this.#fontsListener = () => this.#updatePrimaryWidth(true);
    document.fonts?.addEventListener('loadingdone', this.#fontsListener);
    document.fonts?.ready.then(() => {
      if (this.isConnected) this.#updatePrimaryWidth(true);
    });
    this.#levelListener = () => this.#sync();
    document.addEventListener(MOTION_LEVEL_CHANGE_EVENT, this.#levelListener);
  }

  disconnectedCallback() {
    this.#resize?.disconnect();
    this.#reveal?.dispose();
    this.#reveal = null;
    this.#focusNext = false;
    document.fonts?.removeEventListener('loadingdone', this.#fontsListener);
    document.removeEventListener(MOTION_LEVEL_CHANGE_EVENT, this.#levelListener);
  }

  attributeChangedCallback(name, previous, value) {
    if (name === 'expanded' && value === null && previous !== null && this.shadowRoot.activeElement) this.#focusNext = true;
    this.#sync();
  }

  #updatePrimaryWidth(force = false) {
    if (!this.isConnected) return;
    if (this.hasAttribute('collapsible') || this.#split.hasAttribute('data-ratio') || this.#split.hasAttribute('data-width')
      || this.hasAttribute('primary-width')) {
      this.#primary.style.removeProperty('--motion-button-width');
      this.#measureKey = null;
      return;
    }
    const key = ['label', 'icon', 'font-size', 'icon-size', 'height', 'primary-padding', 'content-gap']
      .map(name => this.getAttribute(name) ?? '').join('|');
    if (!force && key === this.#measureKey) return;
    this.#measureKey = key;
    // Pin the primary to its natural resting width (the widest pose) plus a
    // small cushion for spring overshoot, so axis bounces never move layout.
    // Content changes re-measure and the width transition animates the jump.
    this.#primary.style.removeProperty('--motion-button-width');
    const natural = this.#primary.getBoundingClientRect().width;
    if (natural > 0) {
      this.#primary.style.setProperty('--motion-button-width', `${Math.ceil(natural) + 2}px`);
    }
  }

  get label() { return this.getAttribute('label') ?? ''; }
  set label(value) { this.#setStringAttribute('label', value); }
  get icon() { return this.getAttribute('icon') ?? ''; }
  set icon(value) { this.#setStringAttribute('icon', value); }
  get menuIcon() { return this.getAttribute('menu-icon') ?? 'expand_more'; }
  set menuIcon(value) { this.#setStringAttribute('menu-icon', value); }
  get expanded() { return this.hasAttribute('expanded'); }
  set expanded(value) { this.toggleAttribute('expanded', Boolean(value)); }
  get selected() { return this.hasAttribute('selected'); }
  set selected(value) { this.toggleAttribute('selected', Boolean(value)); }
  get disabled() { return this.hasAttribute('disabled'); }
  set disabled(value) { this.toggleAttribute('disabled', Boolean(value)); }
  get motionLevel() {
    const own = this.getAttribute('motion-level');
    if (own) return own;
    const inherited = this.isConnected
      ? getComputedStyle(this).getPropertyValue('--motion-level').trim()
      : '';
    return inherited || 'low';
  }
  set motionLevel(value) { this.#setStringAttribute('motion-level', value); }
  get width() { return this.getAttribute('width') ?? ''; }
  set width(value) { this.#setStringAttribute('width', value); }
  get height() { return this.getAttribute('height') ?? ''; }
  set height(value) { this.#setStringAttribute('height', value); }
  get fontSize() { return this.getAttribute('font-size') ?? ''; }
  set fontSize(value) { this.#setStringAttribute('font-size', value); }
  get iconSize() { return this.getAttribute('icon-size') ?? ''; }
  set iconSize(value) { this.#setStringAttribute('icon-size', value); }
  get gap() { return this.getAttribute('gap') ?? ''; }
  set gap(value) { this.#setStringAttribute('gap', value); }
  get contentGap() { return this.getAttribute('content-gap') ?? ''; }
  set contentGap(value) { this.#setStringAttribute('content-gap', value); }
  get primaryWidth() { return this.getAttribute('primary-width') ?? ''; }
  set primaryWidth(value) { this.#setStringAttribute('primary-width', value); }
  get secondaryWidth() { return this.getAttribute('secondary-width') ?? ''; }
  set secondaryWidth(value) { this.#setStringAttribute('secondary-width', value); }
  get primaryPadding() { return this.getAttribute('primary-padding') ?? ''; }
  set primaryPadding(value) { this.#setStringAttribute('primary-padding', value); }
  get secondaryPadding() { return this.getAttribute('secondary-padding') ?? ''; }
  set secondaryPadding(value) { this.#setStringAttribute('secondary-padding', value); }
  get primaryRatio() { return Number(this.getAttribute('primary-ratio') ?? 1); }
  set primaryRatio(value) { this.#setStringAttribute('primary-ratio', value); }
  get secondaryRatio() { return Number(this.getAttribute('secondary-ratio') ?? 1); }
  set secondaryRatio(value) { this.#setStringAttribute('secondary-ratio', value); }

  #sync() {
    if (!this.#primary || !this.#secondary) return;

    const level = this.motionLevel;
    const collapsible = this.hasAttribute('collapsible');
    // Width changes honor the resolved level, including inherited settings.
    this.dataset.motionLevel = level;

    this.#primary.label = collapsible && this.icon ? '' : this.label;
    this.#primary.icon = this.icon;
    this.#primary.toggleAttribute('icon-trailing', this.hasAttribute('icon-trailing'));
    this.#primary.selected = this.selected;
    this.#primary.disabled = this.disabled;
    this.#primary.motionLevel = level;
    this.#primary.defaultState = primaryDefaultState;
    this.#primary.selectedState = primarySelectedState;
    if (collapsible) this.#primary.removeAttribute('height');
    else this.#syncAttribute(this.#primary, 'height', 'height');
    this.#syncAttribute(this.#primary, 'font-size', 'font-size');
    this.#syncAttribute(this.#primary, 'icon-size', 'icon-size');
    this.#syncAttribute(this.#primary, 'content-padding', 'primary-padding');
    this.#syncAttribute(this.#primary, 'content-gap', 'content-gap');
    this.#primary.setAttribute(
      'aria-label',
      this.getAttribute('aria-label') || this.label || this.icon || 'Primary action',
    );

    this.#secondary.icon = this.menuIcon;
    this.#secondary.disabled = this.disabled;
    this.#secondary.motionLevel = level;
    this.#secondary.defaultState = secondaryDefaultState;
    this.#secondary.selectedState = secondarySelectedState;
    if (collapsible) this.#secondary.removeAttribute('height');
    else this.#syncAttribute(this.#secondary, 'height', 'height');
    this.#syncAttribute(this.#secondary, 'font-size', 'font-size');
    this.#syncAttribute(this.#secondary, 'icon-size', 'icon-size');
    this.#syncAttribute(this.#secondary, 'content-padding', 'secondary-padding');
    this.#syncAttribute(this.#secondary, 'content-gap', 'content-gap');
    this.#secondary.setAttribute(
      'aria-label',
      this.getAttribute('menu-aria-label') || `More ${this.label || 'actions'}`,
    );

    const hasRatio = !collapsible && (this.hasAttribute('primary-ratio') || this.hasAttribute('secondary-ratio'));
    this.#split.toggleAttribute('data-ratio', hasRatio);
    this.#split.toggleAttribute('data-width', this.hasAttribute('width'));
    this.#setSizeProperty(this, 'width', this.getAttribute('width'));
    this.#setSizeProperty(this, '--motion-split-width', this.getAttribute('width'));
    this.#setSizeProperty(this, '--motion-split-height', this.getAttribute('height'));
    this.#setSizeProperty(this.#split, '--motion-split-gap', this.getAttribute('gap'));

    if (hasRatio) {
      this.#primary.removeAttribute('width');
      this.#secondary.removeAttribute('width');
      this.#primary.style.flex = `${this.#ratio('primary-ratio')} 1 0px`;
      this.#secondary.style.flex = `${this.#ratio('secondary-ratio')} 1 0px`;
    } else {
      this.#primary.style.removeProperty('flex');
      this.#secondary.style.removeProperty('flex');
      if (collapsible) {
        this.#primary.removeAttribute('width');
        this.#secondary.removeAttribute('width');
      } else {
        this.#syncAttribute(this.#primary, 'width', 'primary-width');
        this.#syncAttribute(this.#secondary, 'width', 'secondary-width');
      }
    }

    const hapticsEnabled = this.getAttribute('haptics-enabled');
    if (hapticsEnabled === null) {
      this.#primary.removeAttribute('haptics-enabled');
      this.#secondary.removeAttribute('haptics-enabled');
    } else {
      this.#primary.setAttribute('haptics-enabled', hapticsEnabled);
      this.#secondary.setAttribute('haptics-enabled', hapticsEnabled);
    }

    this.#collapsed.icon = this.getAttribute('collapsed-icon') || this.menuIcon;
    this.#collapsed.setAttribute('aria-label', this.getAttribute('collapsed-aria-label') || 'Show actions');
    this.#collapsed.motionLevel = level;
    this.#collapsed.defaultState = secondaryDefaultState;
    this.#collapsed.disabled = this.disabled;
    this.#collapsed.shadowRoot.querySelector('button').setAttribute('aria-expanded', String(this.expanded));
    if (this.#reveal) {
      this.#reveal.to(Number(this.expanded));
      this.#paintReveal(this.#reveal.value);
    }
    this.#updatePrimaryWidth();
  }

  #paintReveal(progress) {
    if (!this.hasAttribute('collapsible')) {
      for (const action of [this.#primary, this.#secondary]) {
        action.inert = false;
        action.style.removeProperty('opacity');
        action.style.removeProperty('filter');
      }
      this.#collapsed.inert = true;
      return;
    }
    const diameter = this.#collapsed.offsetHeight;
    if (!diameter) return;
    const t = Math.max(0, Math.min(1, progress));
    const gap = Number.parseFloat(getComputedStyle(this.#split).getPropertyValue('--split-spacing')) || 0;
    const distance = (diameter + gap) * Math.max(0, progress);
    const width = diameter + distance;
    this.#split.style.setProperty('--split-live-width', `${width}px`);
    const level = motionLevel(this);
    const expressive = level === 'high' || level === 'medium';
    const visible = smooth((t - .2) / .55);
    const active = this.expanded && t >= .84;
    for (const action of [this.#primary, this.#secondary]) {
      action.inert = !active;
      action.style.opacity = String(visible);
      action.style.filter = expressive && visible < 1 ? `blur(${8 * (1 - visible)}px)` : '';
    }
    this.#collapsed.inert = this.expanded || t >= .16;
    this.#collapsed.style.opacity = String(1 - smooth(t / .65));
    this.#bridge.setAttribute('viewBox', `0 0 ${width} ${diameter}`);
    const bridged = !this.disabled && expressive && t > 0 && t < .92;
    this.#split.toggleAttribute('data-bridged', bridged);
    this.#bridge.querySelector('path').setAttribute('d', bridged ? splitOutline(diameter, distance, t) : '');
    if (this.#focusNext && (active || !this.expanded && t < .16)) {
      this.#focusNext = false;
      (active ? this.#primary : this.#collapsed).shadowRoot.querySelector('button').focus({ preventScroll: true });
    }
  }

  #setStringAttribute(name, value) {
    if (value === null || value === undefined || value === '') this.removeAttribute(name);
    else this.setAttribute(name, String(value));
  }

  #syncAttribute(element, targetName, sourceName) {
    const value = this.getAttribute(sourceName);
    if (value === null || value === '') element.removeAttribute(targetName);
    else element.setAttribute(targetName, value);
  }

  #setSizeProperty(element, property, value) {
    if (value === null || value === '') {
      element.style.removeProperty(property);
      return;
    }
    const normalized = /^-?\d*\.?\d+$/.test(value) ? `${value}px` : value;
    element.style.setProperty(property, normalized);
  }

  #ratio(attribute) {
    const value = Number(this.getAttribute(attribute) ?? 1);
    return Number.isFinite(value) && value > 0 ? value : 1;
  }
}

if (!customElements.get('motion-split-button')) {
  customElements.define('motion-split-button', MotionSplitButton);
}
