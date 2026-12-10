const feldmanFontUrl = new URL('./fonts/feldman_font.woff2', import.meta.url).href;
const materialSymbolsUrl = new URL('./fonts/material_symbols_rounded.woff2', import.meta.url).href;

function ensureMotionStyles() {
  if (document.getElementById('motion-web-fonts')) return;
  const style = document.createElement('style');
  style.id = 'motion-web-fonts';
  style.textContent = `
    @font-face {
      font-family: 'Motion Feldman Font';
      src: url('${feldmanFontUrl}') format('woff2');
      font-weight: 1 1000;
      font-stretch: 25% 151%;
      font-style: normal;
    }
    @font-face {
      font-family: 'Motion Material Symbols Rounded';
      src: url('${materialSymbolsUrl}') format('woff2');
      font-weight: 100 700;
      font-style: normal;
    }
    @property --motion-symbol-fill {
      syntax: '<number>';
      inherits: true;
      initial-value: 0;
    }
  `;
  document.head.append(style);
}

// Name of the event MotionButton/MotionSplitButton listen for to re-resolve
// the inherited `--motion-level` default at runtime.
export const MOTION_LEVEL_CHANGE_EVENT = 'motion-level-change';

// Set the site-wide default motion level by writing the inherited
// `--motion-level` custom property (declarative equivalent: a CSS rule such as
// `:root { --motion-level: high }`). Individual controls that set their own
// `motion-level` attribute keep their value. Dispatches an event so already
// rendered controls re-resolve immediately.
export function setDefaultMotionLevel(level, target = document.documentElement) {
  if (level) target.style.setProperty('--motion-level', level);
  else target.style.removeProperty('--motion-level');
  document.dispatchEvent(new CustomEvent(MOTION_LEVEL_CHANGE_EVENT));
}

const motionSpecs = {
  none: {
    corner: { type: 'snap' },
    font: { type: 'snap' },
    color: { duration: 0, easing: 'linear' },
    symbol: { duration: 0, easing: 'linear' },
  },
  low: {
    corner: { type: 'spring', dampingRatio: 0.8, stiffness: 600 },
    font: { type: 'spring', dampingRatio: 0.8, stiffness: 600 },
    color: { duration: 90, easing: 'linear' },
    symbol: { duration: 100, easing: 'cubic-bezier(0, 0, .2, 1)' },
  },
  medium: {
    corner: { type: 'spring', dampingRatio: 0.72, stiffness: 500 },
    font: { type: 'spring', dampingRatio: 0.7, stiffness: 500 },
    color: { duration: 120, easing: 'cubic-bezier(.4, 0, .2, 1)' },
    symbol: { duration: 140, easing: 'cubic-bezier(.4, 0, .2, 1)' },
  },
  high: {
    corner: { type: 'spring', dampingRatio: 0.4, stiffness: 350 },
    font: { type: 'spring', dampingRatio: 0.4, stiffness: 350 },
    color: { duration: 160, easing: 'cubic-bezier(.4, 0, .2, 1)' },
    symbol: { duration: 180, easing: 'cubic-bezier(.4, 0, .2, 1)' },
  },
};

// The contact spring governs the silhouette's scale and the relative share of a choice row.
const contactSpecs = {
  none: { type: 'snap', growth: 0 },
  low: { type: 'spring', stiffness: 240, dampingRatio: 1, growth: .023 },
  medium: { type: 'spring', stiffness: 225, dampingRatio: .64, growth: .038 },
  high: { type: 'spring', stiffness: 280, dampingRatio: .39, growth: .052 },
};

// How much Sea Glass a face shows: 0 is a flat tone, 1 the full finish. Everyday
// buttons, chips, icon buttons and choices stay quiet; only a filled primary,
// tertiary or error button between 48 and 72px tall rises toward the hero level.
// The `glass` attribute overrides it: 'quiet', 'hero' or a number from 0 to 1.
export const MOTION_GLASS = { quiet: .46, bar: .68, hero: .90 };

export function motionGlassIntensity(height, emphasized) {
  if (!emphasized) return MOTION_GLASS.quiet;
  const t = Math.min(1, Math.max(0, (height - 48) / 24));
  return MOTION_GLASS.quiet + (MOTION_GLASS.hero - MOTION_GLASS.quiet) * t * t * (3 - 2 * t);
}

const styles = `
  :host {
    display: inline-block;
    max-width: 100%;
    vertical-align: middle;
  }

  .choice-sizer { display: none; }
  :host([data-choice]) { position: relative; }
  :host([data-choice]) .choice-sizer {
    display: flex;
    align-items: center;
    box-sizing: border-box;
    inline-size: max-content;
    min-inline-size: 48px;
    block-size: max(48px, var(--motion-button-height, 48px));
    padding: var(--motion-button-padding, 0 8px);
    visibility: hidden;
    white-space: pre;
    font: var(--motion-button-font-size, 14px) 'Motion Feldman Font';
    font-variation-settings: 'wght' 700, 'wdth' 115, 'ROND' 200;
  }
  :host([data-choice][icon]:not([icon=""])) .choice-sizer::before {
    content: '';
    inline-size: var(--motion-button-icon-size, 20px);
    flex: none;
  }
  :host([data-choice][icon]:not([icon=""])[label]:not([label=""])) .choice-sizer {
    column-gap: var(--motion-button-content-gap, 6px);
  }
  :host([data-choice]) button {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    min-width: 0;
    --choice-cap: calc(max(48px, var(--motion-button-height, 48px)) / 2);
    --choice-inner: calc(4px + (var(--choice-cap) - 4px) * var(--choice-round, 0));
    border-start-start-radius: var(--choice-start, var(--choice-inner));
    border-end-start-radius: var(--choice-start, var(--choice-inner));
    border-start-end-radius: var(--choice-end, var(--choice-inner));
    border-end-end-radius: var(--choice-end, var(--choice-inner));
  }
  :host([data-choice-custom]) .choice-sizer { display: none; }
  :host([data-choice-custom]) ::slotted(*) { position: relative; z-index: 1; }
  :host([data-choice-custom]) button {
    position: relative;
    min-inline-size: 48px;
    block-size: max(48px, var(--motion-button-height, 48px));
  }

  :host([data-choice-start]) button { --choice-start: var(--choice-cap); }
  :host([data-choice-end]) button { --choice-end: var(--choice-cap); }

  button {
    position: relative;
    isolation: isolate;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--motion-button-content-gap, 8px);
    box-sizing: border-box;
    width: var(--motion-held-width, var(--motion-button-width, auto));
    /* Never let the min-width force the button wider than an explicit width. */
    min-width: min(var(--motion-button-min-width, 58px), var(--motion-button-width, 9999px));
    max-width: 100%;
    height: var(--motion-button-height, 80px);
    margin: 0;
    overflow: clip;
    border-style: solid;
    border-width: var(--motion-outline-width, 0px);
    border-color: transparent;
    border-radius: var(--motion-radius, 999px);
    padding: var(--motion-button-padding, 0 20px);
    color: var(--motion-fg, var(--mat-sys-on-primary, #fff));
    background-color: transparent;
    cursor: pointer;
    appearance: none;
    -webkit-tap-highlight-color: transparent;
    touch-action: manipulation;
    transition:
      background-color var(--motion-color-duration, 120ms) var(--motion-color-easing, cubic-bezier(.4, 0, .2, 1)),
      color var(--motion-color-duration, 120ms) var(--motion-color-easing, cubic-bezier(.4, 0, .2, 1)),
      border-color var(--motion-color-duration, 120ms) var(--motion-color-easing, cubic-bezier(.4, 0, .2, 1));
  }

  :host(:not([label]):not([data-choice])) button,
  :host([label=""]:not([data-choice])) button { padding: var(--motion-button-padding, 0 12px); }

  :host([icon]:not([label]):not([data-choice])) button,
  :host([icon][label=""]:not([data-choice])) button {
    width: var(--motion-held-width, var(--motion-button-width, var(--motion-button-height, 80px)));
  }

  /* A single painted face grows inside the native control's stable hit box. */
  .surface {
    position: absolute;
    inset: calc(-1 * var(--motion-outline-width, 0px));
    overflow: hidden;
    border: var(--motion-outline-width, 0px) solid var(--motion-outline-color, transparent);
    border-radius: inherit;
    background-color: var(--motion-bg, var(--mat-sys-primary, #65558f));
    pointer-events: none;
    isolation: isolate;
    scale: var(--motion-face-x, 1) var(--motion-press-scale, 1);
    transition:
      background-color var(--motion-color-duration, 120ms) var(--motion-color-easing, cubic-bezier(.4, 0, .2, 1)),
      border-color var(--motion-color-duration, 120ms) var(--motion-color-easing, cubic-bezier(.4, 0, .2, 1));
  }
  :host([data-choice]) button,
  :host([data-choice]) .surface { transition: none; }
  :host([data-choice]) button {
    --glass-press: 0;
    --optics: calc((.12 + .88 * var(--choice-light, 0)) * var(--choice-contrast-room, 1));
    --grain: calc((.006 + .026 * var(--choice-light, 0)) * var(--choice-contrast-room, 1));
  }
  :host([data-choice]) .ink { opacity: var(--choice-contrast-room, 1); }
  :host([data-choice-release]) { z-index: 2; }
  :host([data-choice-release]) button { overflow: visible; }
  .choice-release-hit {
    position: absolute;
    width: 12px;
    height: 12px;
    transform: translate(-50%, -50%);
    z-index: 2;
  }
  button:disabled > .surface { visibility: hidden; }

  /* Broad, uneven pools preserve the fill's hue. Limit the lightness gain
     on an already bright tonal role so it never blooms to white. */
  .surface::before, .surface::after {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: inherit;
    mask-image: linear-gradient(rgb(from var(--motion-bg) 0 0 0 / alpha) 0 0);
  }
  /* The level rests at --glass and a press brings part of the remaining finish up with the flow. */
  button {
    --glass-level: calc(var(--glass, .46) + (1 - var(--glass, .46)) * .36
      * var(--glass-press, 1) * min(1, max(0, var(--motion-contact, 0))));
  }
  button:not(:disabled) .surface::before {
    opacity: calc(var(--optics, 1) * var(--glass-level));
    z-index: -2;
    --glass-light: hsl(from var(--motion-bg) h min(100, calc(s * 1.40)) calc(l + min((100 - l) * .38, clamp(5, 32 - s * .35, 14))) / calc(alpha * .98));
    --glass-soft-light: hsl(from var(--motion-bg) h min(100, calc(s * 1.32)) calc(l + min((100 - l) * .34, clamp(4, 30 - s * .34, 12))) / calc(alpha * .96));
    --glass-depth: hsl(from var(--motion-bg) h calc(s * .97) max(0, calc(l - 2.7)) / calc(alpha * .86));
    --glass-clear: hsl(from var(--motion-bg) h s l / 0);
    --flow: var(--motion-light-flow, 0);
    --bend: var(--motion-light-bend, 0);
    --glass-pool-x: calc(86% - 32% * var(--flow) + 7% * var(--bend));
    --glass-pool-y: calc(78% + 6% * var(--flow) - 12% * var(--bend));
    /* A dark ink needs a lightly lit reading area; a light ink needs depth.
       Feather it into the pools instead of putting a plate behind the text. */
    --glass-under-ink: oklch(from var(--motion-fg) clamp(0, (.63 - l) * 12, 1) 0 0 / calc(.085 + .20 * l * l));
    background-image:
      radial-gradient(ellipse 65% 58% at 51% 50%,
        var(--glass-under-ink) 44%, transparent 100%),
      radial-gradient(ellipse calc(32% + 9% * var(--flow)) calc(65% - 12% * var(--bend)) at var(--glass-pool-x) var(--glass-pool-y),
        var(--glass-light) 6%, var(--glass-clear) 100%),
      radial-gradient(ellipse calc(48% - 12% * var(--bend)) calc(60% + 24% * var(--flow))
        at calc(34% + 45% * var(--flow) + 7% * var(--bend)) calc(23% + 13% * var(--flow) - 13% * var(--bend)),
        var(--glass-soft-light) 8%, var(--glass-clear) 100%),
      radial-gradient(ellipse 73% 94% at calc(39% - 14% * var(--flow)) calc(75% - 9% * var(--bend)),
        var(--glass-depth) 5%, var(--glass-clear) 100%);
  }
  button[data-still][data-contact] .surface::before { opacity: calc(.78 * var(--optics, 1) * var(--glass-level)); }

  /* A stationary tile of near-transparent light/dark samples. The source
     alpha follows the distance from midgray, so most texels do very little. */
  .surface::after {
    z-index: -1;
    opacity: calc(var(--grain, .032) * (.25 + .75 * var(--glass-level)));
    background-size: 36px 36px;
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='72' height='72'%3E%3Cfilter id='n' x='0' y='0' width='100%25' height='100%25' color-interpolation-filters='sRGB'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.74' seed='7' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0'/%3E%3CfeComponentTransfer%3E%3CfeFuncR type='discrete' tableValues='0 1'/%3E%3CfeFuncG type='discrete' tableValues='0 1'/%3E%3CfeFuncB type='discrete' tableValues='0 1'/%3E%3CfeFuncA type='table' tableValues='1 0 1'/%3E%3C/feComponentTransfer%3E%3C/filter%3E%3Crect width='72' height='72' filter='url(%23n)'/%3E%3C/svg%3E");
  }
  @media (forced-colors: active) {
    .surface { background-color: ButtonFace; }
    :host([data-choice][selected]) button:not(:disabled) { color: HighlightText; forced-color-adjust: none; }
    :host([data-choice][selected]) button:not(:disabled) > .surface { background-color: Highlight; }
    button:focus-visible { outline-color: Highlight; }
    .surface::before, .surface::after { display: none; }
  }

  :host([vertical]) button { flex-direction: column; }

  :host([icon-trailing]:not([vertical])) button { flex-direction: row-reverse; }

  button:focus-visible {
    outline: 3px solid var(--motion-button-focus-color, var(--mat-sys-primary, light-dark(#65558f, #d0bcff)));
    outline-offset: 3px;
  }

  button:disabled {
    color: color-mix(in srgb, var(--mat-sys-surface, #fff) 62%, var(--mat-sys-on-surface-variant, #49454f) 38%);
    background-color: color-mix(in srgb, var(--mat-sys-surface, #fff) 90%, var(--mat-sys-on-surface, #1d1b20) 10%);
    border-color: color-mix(in srgb, var(--mat-sys-surface, #fff) 62%, var(--motion-outline-color, transparent) 38%);
    cursor: default;
  }

  ::slotted([hidden]) { display: none !important; }

  ::slotted(.icon), ::slotted(.label) {
    position: relative;
    z-index: 1;
    pointer-events: none;
    scale: var(--motion-press-scale, 1);
    translate: 0 calc(-.45px * var(--motion-contact, 0));
  }

  ::slotted(.icon) {
    scale: calc(1 + .072 * var(--motion-contact, 0));
    translate: 0 calc(-.85px * var(--motion-contact, 0));
    flex: 0 0 auto;
    display: grid;
    place-items: center;
    width: var(--motion-button-icon-size, 24px);
    height: var(--motion-button-icon-size, 24px);
    font-family: 'Motion Material Symbols Rounded';
    font-size: calc(var(--motion-button-icon-size, 24px) * .92);
    font-style: normal;
    font-weight: normal;
    line-height: 1;
    letter-spacing: normal;
    text-transform: none;
    white-space: nowrap;
    font-feature-settings: 'liga';
    font-variation-settings:
      'FILL' var(--motion-symbol-fill, 0),
      'wght' var(--motion-symbol-weight, 400),
      'GRAD' var(--motion-symbol-grad, 100),
      'opsz' var(--motion-symbol-opsz, 24);
    -webkit-font-smoothing: antialiased;
    transition: --motion-symbol-fill var(--motion-symbol-duration, 140ms) var(--motion-symbol-easing, cubic-bezier(.4, 0, .2, 1));
  }

  ::slotted(.label) {
    overflow: visible;
    font-family: 'Motion Feldman Font';
    font-size: var(--motion-button-font-size, 24px);
    font-style: normal;
    line-height: 1.15;
    text-align: start;
    text-overflow: clip;
    white-space: nowrap;
    font-variation-settings:
      'wght' var(--motion-font-weight, 600),
      'wdth' var(--motion-font-width, 100),
      'ROND' var(--motion-font-round, 200);
  }

  :host(:not([vertical])) ::slotted(.label) {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  :host([vertical]) ::slotted(.label) {
    text-align: center;
    white-space: normal;
  }

  /* Keep contact feedback visible around the text while preserving its
     reading contrast. A transparent control gets the full ripple. */
  .ink {
    position: absolute;
    inset: 0;
    mask-image: radial-gradient(ellipse 66% 60% at 51% 50%,
      rgb(from var(--motion-bg) 0 0 0 / calc(1 - .88 * alpha)) 44%, black 100%);
  }

  .ripple {
    position: absolute;
    z-index: 0;
    left: calc(50% + var(--ripple-dx) / var(--motion-face-x, 1));
    top: calc(50% + var(--ripple-dy) / var(--motion-press-scale, 1));
    translate: -50% -50%;
    border-radius: 50%;
    background: currentColor;
    pointer-events: none;
    animation: motion-ripple 520ms cubic-bezier(.2, 0, 0, 1) forwards;
  }

  @keyframes motion-ripple {
    from { opacity: .08; transform: scale(0); }
    to { opacity: 0; transform: scale(1); }
  }

  button[data-still], button[data-still] > .surface,
  button[data-still] ::slotted(.icon) { transition: none; }

  @media (prefers-reduced-motion: reduce) {
    button, .surface, ::slotted(.icon) { transition: none; }
    .ripple { animation-duration: .01ms; }
  }
`;

const fontAxes = {
  default: () => ({ weight: 600, width: 100, round: 200 }),
  defaultPressed: level => level === 'high'
    ? { weight: 500, width: 115, round: 200 }
    : level === 'medium'
      ? { weight: 550, width: 110, round: 200 }
      : level === 'low'
        ? { weight: 500, width: 105, round: 200 }
        : { weight: 600, width: 100, round: 200 },
  selected: () => ({ weight: 600, width: 110, round: 200 }),
  selectedPressed: level => level === 'high'
    ? { weight: 500, width: 85, round: 200 }
    : level === 'medium'
      ? { weight: 550, width: 90, round: 200 }
      : level === 'low'
        ? { weight: 500, width: 95, round: 200 }
        : { weight: 600, width: 110, round: 200 },
};

const symbolAxes = {
  default: () => ({ weight: 400, fill: 0, grad: 100, opsz: 24 }),
  defaultPressed: level => level === 'high'
    ? { weight: 200, fill: 0, grad: 50, opsz: 30 }
    : level === 'medium'
      ? { weight: 300, fill: 0, grad: 70, opsz: 10 }
      : level === 'low'
        ? { weight: 700, fill: 0, grad: 40, opsz: 12 }
        : { weight: 400, fill: 0, grad: 100, opsz: 24 },
  selected: level => level === 'none'
    ? { weight: 700, fill: 1, grad: 100, opsz: 24 }
    : level === 'low'
      ? { weight: 600, fill: 1, grad: 100, opsz: 12 }
      : { weight: 500, fill: 1, grad: 100, opsz: 24 },
  selectedPressed: level => level === 'high'
    ? { weight: 200, fill: 1, grad: -30, opsz: 16 }
    : level === 'medium'
      ? { weight: 300, fill: 1, grad: 0, opsz: 20 }
      : level === 'low'
        ? { weight: 300, fill: 1, grad: 20, opsz: 24 }
        : { weight: 700, fill: 1, grad: 100, opsz: 24 },
};

export class MotionButton extends HTMLElement {
  static observedAttributes = [
    'icon', 'label', 'aria-label', 'selected', 'toggle', 'disabled', 'vertical',
    'haptics-enabled', 'motion-level', 'width', 'height', 'font-size',
    'icon-size', 'content-padding', 'content-gap', 'data-choice', 'data-choice-tabstop', 'glass',
  ];

  #button;
  #icon;
  #label;
  #toneStart = 0;
  #toneElapsed = 0;
  #paintedTone = null;
  #darkInk;
  #palette = matchMedia('(prefers-color-scheme: dark)');
  #onPaletteChange = () => {
    this.#paintedTone = null;
    if (this.#button) this.#renderGlass();
    if (this.hasAttribute('data-choice')) this.#renderNumericState();
  };
  #pressTimer = null;
  #choiceIntent = null;
  #activationTimer = null;
  #choicePointer = null;
  #activePointer = null;
  #activeKey = null;
  #beganCheckedChoice = false;
  #contactTime = 0;
  #pulseTimer = null;
  #tapPulse = false;
  #lightHeld = false;
  #radiusPercent = 50;
  #rippleTimer = null;
  #frame = null;
  #lastFrameTime = 0;
  #visuallyPressed = false;
  #initialized = false;
  #ready = false;
  #hasSelectionState = false;
  #resizeObserver;
  #defaultState = {};
  #defaultPressedState = {};
  #selectedState = {};
  #selectedPressedState = {};
  #motionSpec = null;
  #values = {};
  #targets = {};
  #velocities = {};
  #resolvedLevel = 'medium';
  #reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  #onReducedMotionChange = () => this.#syncTargetState();
  #onLevelChange = () => {
    if (this.hasAttribute('motion-level')) return;
    this.#resolveLevel();
    this.#syncTargetState();
  };

  constructor() {
    super();
    ensureMotionStyles();
    const root = this.attachShadow({ mode: 'open' });
    root.innerHTML = `
      <style>${styles}</style>
      <span class="choice-sizer" aria-hidden="true"></span>
      <button part="button" type="button" disabled>
        <span class="surface" part="surface" aria-hidden="true"><span class="ink"></span></span>
        <slot name="icon"></slot>
        <slot name="label"></slot>
      </button>
    `;
    this.#button = root.querySelector('button');
    root.addEventListener('slotchange', () => { if (this.hasAttribute('data-choice')) this.#sync(); });
    this.#resizeObserver = new ResizeObserver(() => {
      this.#renderRadius();
      this.#renderNumericState();
    });

    this.#button.addEventListener('pointerdown', event => this.#onPointerDown(event));
    this.#button.addEventListener('pointerup', event => {
      if (this.#activePointer !== event.pointerId) return;
      if (event.pointerType === 'touch' && this.#choicePointer) this.#retainTouchPoint(event);
      this.#endPress(true);
    });
    this.#button.addEventListener('pointermove', event => {
      const tracking = this.#choicePointer;
      if (!tracking || event.pointerId !== tracking.id) return;
      // A compressed choice may move out from beneath a stationary contact.
      // Cancel a real drag once it leaves both the original and current target.
      const inside = rect => event.clientX >= rect.left && event.clientX <= rect.right &&
        event.clientY >= rect.top && event.clientY <= rect.bottom;
      if (!inside(tracking.bounds) && !inside(this.#button.getBoundingClientRect())) this.#endPress();
    });
    for (const type of ['pointercancel', 'pointerleave', 'lostpointercapture']) {
      this.#button.addEventListener(type, event => {
        // Browsers release implicit touch capture after pointerup, including
        // when a short tap's visual response is still settling.
        if (this.#activePointer === event.pointerId) this.#endPress();
      });
    }
    this.#button.addEventListener('blur', () => this.#endPress());
    this.#button.addEventListener('keydown', event => this.#onKeyDown(event));
    this.#button.addEventListener('keyup', event => {
      if (this.#activeKey === event.key) this.#endPress(true);
    });
  }

  connectedCallback() {
    this.#ensureContent();
    this.#resizeObserver.observe(this.#button);
    document.addEventListener(MOTION_LEVEL_CHANGE_EVENT, this.#onLevelChange);
    this.#reducedMotion.addEventListener('change', this.#onReducedMotionChange);
    this.#palette.addEventListener('change', this.#onPaletteChange);
    this.#initialized = false;
    queueMicrotask(() => {if (!this.isConnected) return; this.#ready = true; this.#resolveLevel(); this.#sync();});
  }

  disconnectedCallback() {
    this.#ready = false;
    this.#endPress();
    this.#resizeObserver.disconnect();
    document.removeEventListener(MOTION_LEVEL_CHANGE_EVENT, this.#onLevelChange);
    this.#reducedMotion.removeEventListener('change', this.#onReducedMotionChange);
    this.#palette.removeEventListener('change', this.#onPaletteChange);
    clearTimeout(this.#rippleTimer);
    cancelAnimationFrame(this.#frame);
    this.#frame = null;
    this.#button.style.removeProperty('--motion-held-width');
  }

  attributeChangedCallback(name, before, after) {
    if (name === 'selected') this.#hasSelectionState = true;
    if ((name === 'selected' && (before === null) !== (after === null)) ||
        (name === 'data-choice' && before !== after)) this.#clearChoiceIntent();
    if (name === 'disabled' && this.disabled) this.#endPress();
    this.#resolveLevel();
    this.#sync();
  }

  // Own `motion-level` attribute wins; otherwise inherit the `--motion-level`
  // custom property (the site-wide default); otherwise 'medium'.
  #resolveLevel() {
    const own = this.getAttribute('motion-level');
    this.#resolvedLevel = own
      || (this.isConnected ? getComputedStyle(this).getPropertyValue('--motion-level').trim() : '')
      || 'medium';
  }

  get icon() { return this.getAttribute('icon') ?? ''; }
  set icon(value) { this.#setStringAttribute('icon', value); }
  get label() { return this.getAttribute('label') ?? ''; }
  set label(value) { this.#setStringAttribute('label', value); }
  get selected() { return this.hasAttribute('selected'); }
  set selected(value) { this.toggleAttribute('selected', Boolean(value)); }
  get disabled() { return this.hasAttribute('disabled'); }
  set disabled(value) { this.toggleAttribute('disabled', Boolean(value)); }
  get motionLevel() { return this.#resolvedLevel; }
  set motionLevel(value) { this.#setStringAttribute('motion-level', value); }
  get motionSpec() { return this.#motionSpec; }
  set motionSpec(value) { this.#motionSpec = value; this.#syncTargetState(); }
  get defaultState() { return this.#defaultState; }
  set defaultState(value) { this.#defaultState = value ?? {}; this.#syncTargetState(); }
  get defaultPressedState() { return this.#defaultPressedState; }
  set defaultPressedState(value) { this.#defaultPressedState = value ?? {}; this.#syncTargetState(); }
  get selectedState() { return this.#selectedState; }
  set selectedState(value) { this.#selectedState = value ?? {}; this.#syncTargetState(); }
  get selectedPressedState() { return this.#selectedPressedState; }
  set selectedPressedState(value) { this.#selectedPressedState = value ?? {}; this.#syncTargetState(); }

  focus(options) {
    this.#button.focus(options);
  }

  #sync() {
    if (!this.#ready || !this.#button || !this.#icon || !this.#label) return;
    const icon = this.icon;
    const label = this.label;
    this.#icon.textContent = icon;
    this.#icon.hidden = !icon;
    this.#label.textContent = label;
    this.#label.hidden = !label;
    this.#button.disabled = this.disabled;
    this.#button.setAttribute('aria-label', this.getAttribute('aria-label') || label || icon);
    const choice = this.getAttribute('data-choice');
    this.toggleAttribute('data-choice-custom', Boolean(choice && this.querySelector(
      ':scope > [slot="label"]:not([data-motion-label]), :scope > [slot="icon"]:not([data-motion-icon])',
    )));
    const radio = choice === 'single';
    this.#button.role = radio ? 'radio' : null;
    if (radio) {
      this.#button.setAttribute('aria-checked', String(this.selected));
      this.#button.removeAttribute('aria-pressed');
    } else {
      this.#button.removeAttribute('aria-checked');
      if (choice || this.hasAttribute('toggle') || this.#hasSelectionState) {
        this.#button.setAttribute('aria-pressed', String(this.selected));
      } else {
        this.#button.removeAttribute('aria-pressed');
      }
    }
    this.#button.tabIndex = radio && !this.hasAttribute('data-choice-tabstop') ? -1 : 0;
    const sizer = this.shadowRoot.querySelector('.choice-sizer');
    sizer.textContent = choice ? label : '';

    this.#setSize('--motion-button-width', this.getAttribute('width'));
    this.#setSize('--motion-button-height', this.getAttribute('height'));
    this.#setSize('--motion-button-font-size', this.getAttribute('font-size'));
    this.#setSize('--motion-button-icon-size', this.getAttribute('icon-size'));
    this.#setSize('--motion-button-content-gap', this.getAttribute('content-gap'));
    const contentPadding = this.getAttribute('content-padding');
    if (contentPadding === null) this.#button.style.removeProperty('--motion-button-padding');
    else this.#button.style.setProperty('--motion-button-padding', contentPadding);
    if (choice) {
      for (const key of ['height', 'font-size', 'icon-size', 'content-gap', 'padding']) {
        const property = `--motion-button-${key}`;
        sizer.style.setProperty(property, this.#button.style.getPropertyValue(property));
      }
    }
    this.#syncTargetState();
  }

  #ensureContent() {
    this.#icon = this.querySelector('[data-motion-icon]');
    if (!this.#icon) {
      this.#icon = document.createElement('span');
      this.#icon.dataset.motionIcon = '';
      this.#icon.className = 'icon';
      this.#icon.slot = 'icon';
      this.#icon.setAttribute('aria-hidden', 'true');
      this.append(this.#icon);
    }
    this.#label = this.querySelector('[data-motion-label]');
    if (!this.#label) {
      this.#label = document.createElement('span');
      this.#label.dataset.motionLabel = '';
      this.#label.className = 'label';
      this.#label.slot = 'label';
      this.append(this.#label);
    }
  }

  #syncTargetState() {
    if (!this.#ready) return;
    if (!this.#button) return;
    const resting = this.selected ? this.#resolveSelected() : this.#resolveDefault();
    const reduceMotion = this.disabled || this.#reducedMotion.matches || this.motionLevel === 'none';
    const contact = this.#button.hasAttribute('data-contact');
    const pressFeedback = !reduceMotion && (contact || this.#tapPulse);
    if (reduceMotion) this.#clearChoiceIntent();
    const pressed = this.selected ? this.#resolveSelectedPressed(resting) : this.#resolveDefaultPressed(resting);
    const state = this.#visuallyPressed ? pressed : resting;
    const axes = pressFeedback ? pressed : resting;
    const grouped = this.hasAttribute('data-choice');
    const pressedFont = (this.selected ? this.#selectedPressedState : this.#defaultPressedState).fontAxes;
    // Choice rows reserve room for variable-width labels. An action's pinned
    // hit box has no extra room for wider type during its press.
    const labelAxes = pressFeedback && !grouped
      ? { ...resting.fontAxes, ...pressedFont }
      : axes.fontAxes;
    const spec = this.#currentSpec();
    // Corners belong to the semantic state, including when selection changes
    // during a press. Set the new radius directly, outside the spring system.
    this.#radiusPercent = Math.min(100, Math.max(0, resting.cornerRadius));
    this.#renderRadius();
    this.#button.toggleAttribute('data-still', reduceMotion);
    this.#paintedTone = null;
    if (grouped) {
      const off = this.selected ? this.#resolveDefault() : resting;
      const on = this.selected ? resting : this.#resolveSelected();
      const swatches = this.shadowRoot.querySelector('.choice-sizer');
      swatches.style.color = off.contentColor;
      swatches.style.backgroundColor = on.contentColor;
      const style = this.#button.style;
      style.setProperty('--choice-bg-off', off.backgroundColor);
      style.setProperty('--choice-bg-on', on.backgroundColor);
      style.setProperty('--choice-ink-off', off.contentColor);
      style.setProperty('--choice-ink-on', on.contentColor);
      style.setProperty('--motion-bg', 'color-mix(in oklab, var(--choice-bg-on) var(--choice-tint, 0%), var(--choice-bg-off))');
    } else {
      this.#button.style.setProperty('--motion-bg', state.backgroundColor);
      this.#button.style.setProperty('--motion-fg', state.contentColor);
    }
    this.#button.style.setProperty('--motion-outline-color', state.outlineColor);
    this.#button.style.setProperty('--motion-color-duration', `${spec.color.duration}ms`);
    this.#button.style.setProperty('--motion-color-easing', spec.color.easing);
    this.#button.style.setProperty('--motion-symbol-duration', `${spec.symbol.duration}ms`);
    this.#button.style.setProperty('--motion-symbol-easing', spec.symbol.easing);
    const visualStyle = getComputedStyle(this).getPropertyValue('--motion-visual-style').trim();
    const roundness = visualStyle === 'simple' ? 0 : visualStyle === 'balanced' ? 60 : labelAxes.round;
    this.#button.style.setProperty('--motion-font-round', String(roundness));
    this.#button.style.setProperty('--motion-symbol-fill', String(axes.symbolAxes.fill));

    // Contact heads toward the next crest. Release carries it forward to the
    // next resting phase instead of abruptly reversing the light’s direction.
    let flowTarget = this.#targets.flow ?? 0;
    if (reduceMotion) {
      flowTarget = 0;
    } else if (pressFeedback !== this.#lightHeld) {
      const phase = this.#values.flow ?? 0;
      const cycle = 2 * Math.floor(phase / 2);
      const crest = cycle + 1;
      flowTarget = pressFeedback ? (phase <= crest ? crest : crest + 2) : cycle + 2;
    }
    this.#lightHeld = pressFeedback;
    const choiceSelected = this.selected && (grouped || this.parentElement?.localName === 'motion-button-group');
    const committed = choiceSelected ? 1 : 0;
    const preview = this.#choiceIntent !== null && !reduceMotion && (contact || this.#activationTimer !== null);
    const tone = preview ? committed + .34 * (this.#choiceIntent - committed) : committed;
    if (tone !== this.#targets.choiceTone) {
      for (const key of ['choiceRound', 'choiceLight']) {
        if (this.#velocities[key] * (tone - this.#values[key]) < 0) this.#velocities[key] = 0;
      }
      this.#toneStart = this.#values.choiceTone ?? tone;
      this.#toneElapsed = 0;
    }

    const single = this.getAttribute('data-choice') === 'single';
    let share = single && this.selected ? .57 : 0;
    if (preview) {
      if (this.#choiceIntent === 1) share = single ? .32 : .27;
      else if (contact) share = -.20;
    }
    // Reverse a checked choice's width immediately on release or re-press.
    // Keep its current width; discard only velocity pointing away from the new target.
    if (this.#beganCheckedChoice && this.#targets.share !== share &&
        this.#velocities.share * (share - this.#values.share) < 0) this.#velocities.share = 0;
    this.#targets = {
      contact: pressFeedback ? 1 : 0,
      share,
      // Initialize from semantic state before slot assignment so a restored
      // selection renders at rest on the first frame.
      choiceRound: tone,
      choiceLight: tone,
      choiceTone: tone,
      flow: flowTarget,
      outlineWidth: state.outlineWidth,
      fontWeight: labelAxes.weight,
      fontWidth: labelAxes.width,
      symbolWeight: axes.symbolAxes.weight,
      symbolGrad: axes.symbolAxes.grad,
      symbolOpsz: axes.symbolAxes.opsz,
    };

    if (!this.#initialized || reduceMotion) {
      this.#values = { ...this.#targets };
      this.#velocities = Object.fromEntries(Object.keys(this.#targets).map(key => [key, 0]));
      this.#initialized = true;
      this.#renderNumericState();
      this.#releaseWidth();
      return;
    }

    if (!this.#frame) {
      this.#lastFrameTime = performance.now();
      this.#frame = requestAnimationFrame(time => this.#animate(time));
    }
  }

  #animate(time) {
    const elapsed = Math.min((time - this.#lastFrameTime) / 1000, 1 / 20);
    this.#lastFrameTime = time;
    const spec = this.#currentSpec();
    const press = this.#motionSpec?.corner ?? contactSpecs[this.motionLevel] ?? contactSpecs.medium;
    const boundedWidth = this.getAttribute('data-choice') === 'single' || this.#beganCheckedChoice;
    const choiceWidth = boundedWidth && press.type === 'spring'
      ? { ...press, stiffness: press.stiffness * (this.#beganCheckedChoice ? 1.85 : 1), dampingRatio: 1 } : press;
    const selectionLight = press.type === 'snap' ? press : {
      type: 'spring', stiffness: press.stiffness * .47, dampingRatio: 1,
    };
    const liquid = spec.corner.type === 'snap' ? spec.corner : {
      type: 'spring', stiffness: spec.corner.stiffness * .082, dampingRatio: 1,
    };
    // While held, carry the crest on a slow circuit through the colored
    // material. The same spring follows this moving goal without a handoff.
    const roll = this.#lightHeld && liquid.type !== 'snap';
    if (roll) this.#targets.flow += Math.max(0, elapsed) * .54;
    let moving = roll;

    for (const key of Object.keys(this.#targets)) {
      if (key === 'choiceTone') {
        if (this.#values.choiceTone === this.#targets.choiceTone) continue;
        this.#toneElapsed += Math.max(0, elapsed) * 1000;
        const duration = this.#motionSpec?.color.duration ?? { low: 150, medium: 195, high: 230 }[this.motionLevel] ?? 195;
        const t = duration ? Math.min(1, this.#toneElapsed / duration) : 1;
        const ease = t * t * (3 - 2 * t);
        this.#values.choiceTone = t === 1 ? this.#targets.choiceTone : this.#toneStart + (this.#targets.choiceTone - this.#toneStart) * ease;
        if (t < 1) moving = true;
        continue;
      }
      let spring = spec.font;
      if (key === 'flow') spring = liquid;
      else if (key === 'choiceLight') spring = selectionLight;
      else if (key === 'share') spring = choiceWidth;
      else if (key === 'contact' || key === 'choiceRound') spring = press;
      else if (key === 'outlineWidth') spring = spec.corner;
      const next = stepSpring(this.#values[key], this.#velocities[key], this.#targets[key], elapsed, spring);
      this.#values[key] = next.value;
      this.#velocities[key] = next.velocity;
      if (!next.finished) moving = true;
    }

    this.#renderNumericState();
    if (moving) {
      this.#frame = requestAnimationFrame(nextTime => this.#animate(nextTime));
    } else {
      this.#frame = null;
      if (!this.#lightHeld) this.#values.flow = this.#targets.flow = 0;
      this.#releaseWidth();
    }
  }

  #releaseWidth() {
    // Reduced motion can snap synchronously, before the long-press timer exists.
    if (!this.#button.hasAttribute('data-contact') && !this.#tapPulse) {
      this.#button.style.removeProperty('--motion-held-width');
    }
  }

  #renderRadius() {
    const edge = Math.min(this.#button.clientWidth, this.#button.clientHeight);
    this.#button.style.setProperty('--motion-radius', `${edge * this.#radiusPercent / 100}px`);
    this.#renderGlass();
  }

  #glassKey = null;

  // One intensity from size and emphasis, unless the `glass` attribute names one.
  #renderGlass() {
    const authored = this.getAttribute('glass');
    const background = (this.selected ? this.#resolveSelected() : this.#resolveDefault()).backgroundColor;
    const height = this.#button.clientHeight;
    const key = `${authored}|${background}|${height}|${this.#palette.matches}`;
    if (key === this.#glassKey) return;
    this.#glassKey = key;
    let glass;
    if (authored !== null && authored !== '') {
      glass = MOTION_GLASS[authored] ?? Math.min(1, Math.max(0, Number(authored) || 0));
    } else {
      const probe = this.shadowRoot.querySelector('.choice-sizer');
      const resolve = value => {
        probe.style.outlineColor = value;
        return getComputedStyle(probe).outlineColor;
      };
      const fill = resolve(background);
      const emphasized = !this.hasAttribute('data-choice') && ['primary', 'tertiary', 'error']
        .some(role => resolve(`var(--mat-sys-${role}, ${role === 'primary' ? '#65558f' : 'transparent'})`) === fill);
      probe.style.outlineColor = '';
      glass = motionGlassIntensity(height || 48, emphasized);
    }
    this.#button.style.setProperty('--glass', String(glass));
  }

  #renderNumericState() {
    if (!this.#initialized) return;
    const width = this.#button.clientWidth;
    const height = this.#button.clientHeight;
    const contact = Math.max(-.5, this.#values.contact);
    const grow = contact * (contactSpecs[this.motionLevel] ?? contactSpecs.medium).growth / 2;
    if (this.hasAttribute('data-choice')) {
      this.style.setProperty('--motion-peer-grow', String(1 + Math.max(-.25, this.#values.share)));
    }
    const outline = Math.max(0, this.#values.outlineWidth);
    this.#button.style.overflowClipMargin = `${Math.ceil(Math.max(width, height) * Math.max(0, grow) + outline)}px`;
    this.#button.style.setProperty('--motion-press-scale', String(1 + 2 * grow));
    // The row already lends real width. Keep its painted faces inside the 3px seam.
    const choice = this.getAttribute('data-choice');
    let horizontal = 2 * grow;
    if (choice === 'single' || (choice && this.#beganCheckedChoice)) horizontal = 0;
    else if (choice) horizontal = Math.min(horizontal, 2 / Math.max(1, width));
    this.#button.style.setProperty('--motion-face-x', String(1 + horizontal));
    const grouped = this.hasAttribute('data-choice');
    const light = grouped ? Math.min(1, Math.max(0, this.#values.choiceLight)) : 0;
    if (grouped) {
      this.#button.style.setProperty('--choice-round', String(Math.min(1, Math.max(0, this.#values.choiceRound))));
      this.#button.style.setProperty('--choice-light', String(light));
      this.#renderChoiceTone(this.#values.choiceTone);
    }
    const phase = Math.PI * (this.#values.flow + .38 * light);
    const flow = (1 - Math.cos(phase)) / 2;
    this.#button.style.setProperty('--motion-contact', String(contact));
    this.#button.style.setProperty('--motion-light-flow', String(flow));
    this.#button.style.setProperty('--motion-light-bend', String(Math.sin(phase)));
    this.#button.style.setProperty('--motion-outline-width', `${outline}px`);
    this.#button.style.setProperty('--motion-font-weight', String(Math.round(this.#values.fontWeight)));
    this.#button.style.setProperty('--motion-font-width', String(this.#values.fontWidth));
    this.#button.style.setProperty('--motion-symbol-weight', String(Math.round(this.#values.symbolWeight)));
    this.#button.style.setProperty('--motion-symbol-grad', String(this.#values.symbolGrad));
    this.#button.style.setProperty('--motion-symbol-opsz', String(this.#values.symbolOpsz));
  }

  #renderChoiceTone(tone) {
    if (tone === this.#paintedTone) return;
    this.#paintedTone = tone;
    const style = this.#button.style;
    style.setProperty('--choice-tint', `${100 * tone}%`);
    const swatches = getComputedStyle(this.shadowRoot.querySelector('.choice-sizer'));
    const off = choiceColor(swatches.color);
    const on = choiceColor(swatches.backgroundColor);
    const background = choiceColor(getComputedStyle(this.#button.querySelector('.surface')).backgroundColor);
    // Composite a translucent role on its actual solid ancestors.
    let ancestor = this;
    while (background[3] < .999 && ancestor) {
      const back = choiceColor(getComputedStyle(ancestor).backgroundColor);
      const opacity = background[3] + back[3] * (1 - background[3]);
      if (opacity) {
        for (let i = 0; i < 3; i++) background[i] = (background[i]*background[3] + back[i]*back[3]*(1-background[3])) / opacity;
      }
      background[3] = opacity;
      ancestor = ancestor.parentElement ?? ancestor.getRootNode().host;
    }
    const backdrop = this.#palette.matches ? 0 : 1;
    const linear = rgb => rgb.slice(0, 3).map((v, i) => srgbToLinear(v * rgb[3] + background[i] * (1 - rgb[3])));
    for (let i = 0; i < 3; i++) background[i] = background[i] * background[3] + backdrop * (1 - background[3]);
    const fill = luminance(background.slice(0, 3).map(srgbToLinear));
    const darkRatio = (fill + .05) / .05;
    const lightRatio = 1.05 / (fill + .05);
    // There is a small real overlap where both inks exceed 4.5:1. Keep the
    // current polarity there so a retarget near the crossover doesn't flicker.
    if (this.#darkInk === undefined || (this.#darkInk ? darkRatio : lightRatio) < 4.55) {
      this.#darkInk = darkRatio >= lightRatio;
    }
    const dark = this.#darkInk;
    const a = linear(off), b = linear(on);
    const aMatches = (luminance(a) <= fill) === dark;
    const bMatches = (luminance(b) <= fill) === dark;
    let rgb = aMatches && bMatches ? a.map((v, i) => v + (b[i] - v) * tone)
      : aMatches ? a : bMatches ? b : [Number(!dark), Number(!dark), Number(!dark)];
    const authored = luminance(rgb);
    const safest = dark ? darkRatio : lightRatio;
    const target = Math.min(safest, 4.72);
    const limit = dark ? (fill + .05) / target - .05 : target * (fill + .05) - .05;
    if (dark && authored > limit && authored > 0) rgb = rgb.map(v => v * Math.max(0, limit) / authored);
    if (!dark && authored < limit && authored < 1) rgb = rgb.map(v => v + (1 - v) * (limit - authored) / (1 - authored));
    const endpoint = tone === 0 || tone === 1;
    const original = luminance(tone === 0 ? a : b);
    const endpointRatio = (Math.max(fill, original) + .05) / (Math.min(fill, original) + .05);
    const retainRole = endpoint && endpointRatio >= 4.55;
    style.setProperty('--motion-fg', retainRole ? 'var(--choice-ink-' + (tone === 0 ? 'off)' : 'on)')
      : `rgb(${rgb.map(v => Math.round(255 * linearToSrgb(v))).join(' ')})`);
    const ink = retainRole ? original : luminance(rgb);
    const contrast = (Math.max(fill, ink) + .05) / (Math.min(fill, ink) + .05);
    // At the polarity crossover the base itself uses nearly all the contrast
    // budget. Ease down the optical modulation, grain and ripple together.
    const room = Math.max(0, Math.min(1, (contrast - 4.62) / 1.15));
    style.setProperty('--choice-contrast-room', String(room * room * (3 - 2 * room)));
  }

  #resolveDefault() {
    return mergeState({
      backgroundColor: 'var(--motion-button-background, var(--mat-sys-primary, #65558f))',
      contentColor: 'var(--motion-button-color, var(--mat-sys-on-primary, #fff))',
      cornerRadius: 50,
      fontAxes: fontAxes.default(),
      symbolAxes: symbolAxes.default(),
      haptic: 'toggle-on',
      outlineWidth: 0,
      outlineColor: 'var(--motion-button-outline-color, transparent)',
    }, this.#defaultState);
  }

  #resolveDefaultPressed(base) {
    return mergeState({
      ...base,
      fontAxes: fontAxes.defaultPressed(this.motionLevel),
      symbolAxes: symbolAxes.defaultPressed(this.motionLevel),
      haptic: 'long-press',
    }, this.#defaultPressedState);
  }

  #resolveSelected() {
    return mergeState({
      backgroundColor: 'var(--motion-button-selected-background, var(--mat-sys-secondary, #625b71))',
      contentColor: 'var(--motion-button-selected-color, var(--mat-sys-on-secondary, #fff))',
      cornerRadius: 25,
      fontAxes: fontAxes.selected(this.motionLevel),
      symbolAxes: symbolAxes.selected(this.motionLevel),
      haptic: 'long-press',
      outlineWidth: 0,
      outlineColor: 'var(--motion-button-selected-outline-color, transparent)',
    }, this.#selectedState);
  }

  #resolveSelectedPressed(base) {
    return mergeState({
      ...base,
      fontAxes: fontAxes.selectedPressed(this.motionLevel),
      symbolAxes: symbolAxes.selectedPressed(this.motionLevel),
      haptic: 'toggle-off',
    }, this.#selectedPressedState);
  }

  #currentSpec() {
    return this.#motionSpec ?? motionSpecs[this.motionLevel] ?? motionSpecs.medium;
  }

  #onPointerDown(event) {
    if (this.disabled || event.button !== 0 || this.#button.hasAttribute('data-contact')) return;
    const bounds = this.#button.getBoundingClientRect();
    this.#beginPress(event.clientX - bounds.left, event.clientY - bounds.top, bounds);
    this.#activePointer = event.pointerId;
    if (event.isTrusted && this.#choiceIntent === 0) {
      this.#choicePointer = { id: event.pointerId, bounds };
      this.#button.setPointerCapture(event.pointerId);
    }
  }

  #onKeyDown(event) {
    if (this.disabled || event.repeat || this.#button.hasAttribute('data-contact') || (event.key !== ' ' && event.key !== 'Enter')) return;
    const bounds = this.#button.getBoundingClientRect();
    this.#beginPress(bounds.width / 2, bounds.height / 2, bounds);
    this.#activeKey = event.key;
  }

  #beginPress(x, y, bounds) {
    this.#endPress();
    // Only intrinsic widths can move as the label's font axes change. Leave
    // explicitly sized controls (including fluid split buttons) responsive.
    const style = getComputedStyle(this.#button);
    const width = style.getPropertyValue('--motion-button-width').trim();
    if (!this.hasAttribute('data-choice') && (!width || width === 'auto')) {
      // CSS serializes a used width to fewer decimals than DOMRect. Preserve
      // the exact box when unscaled and use CSS pixels under a parent transform.
      const used = parseFloat(style.width);
      const pinned = Math.abs(used - bounds.width) < .001 ? bounds.width : used;
      this.#button.style.setProperty('--motion-held-width', `${pinned}px`);
    }
    const choice = this.getAttribute('data-choice');
    this.#beganCheckedChoice = this.selected && Boolean(choice);
    // A required radio cannot deselect itself. Only potential state changes
    // get a partial selection or deselection treatment before native activation.
    this.#choiceIntent = !choice ? null : !this.selected ? 1 : choice === 'multiple' ? 0 : null;
    this.#contactTime = performance.now();
    this.#button.setAttribute('data-contact', '');
    this.#syncTargetState();
    this.#performHaptic(this.#resolveDefault().haptic);
    this.#pressTimer = setTimeout(() => {
      this.#setVisuallyPressed(true);
      this.#pressTimer = null;
    }, 175);

    if (this.#button.hasAttribute('data-still')) return;
    const size = Math.hypot(Math.max(x, bounds.width - x), Math.max(y, bounds.height - y)) * 2;
    this.#button.querySelector('.ripple')?.remove();
    const ripple = document.createElement('span');
    ripple.className = 'ripple';
    ripple.part = 'ripple';
    ripple.style.cssText = `width:${size}px;height:${size}px;--ripple-dx:${x - bounds.width / 2}px;--ripple-dy:${y - bounds.height / 2}px`;
    this.#button.querySelector('.ink').append(ripple);
    clearTimeout(this.#rippleTimer);
    this.#rippleTimer = setTimeout(() => ripple.remove(), 540);
  }

  #retainTouchPoint(event) {
    // Touch browsers synthesize their trusted click after releasing pointer
    // capture. Keep the original contact hittable during that event dispatch.
    const rect = this.#button.getBoundingClientRect();
    const hit = document.createElement('span');
    hit.className = 'choice-release-hit';
    hit.setAttribute('aria-hidden', 'true');
    hit.style.left = `${(event.clientX - rect.left) * this.#button.offsetWidth / rect.width}px`;
    hit.style.top = `${(event.clientY - rect.top) * this.#button.offsetHeight / rect.height}px`;
    this.setAttribute('data-choice-release', '');
    this.#button.append(hit);
    setTimeout(() => {
      hit.remove();
      this.removeAttribute('data-choice-release');
    }, 0);
  }

  #clearChoiceIntent() {
    clearTimeout(this.#activationTimer);
    this.#activationTimer = null;
    this.#choiceIntent = null;
  }

  #endPress(quickTap = false) {
    this.#activeKey = null;
    this.#activePointer = null;
    const hadContact = this.#button.hasAttribute('data-contact');
    if (quickTap && hadContact && this.#choiceIntent !== null) {
      // Native click follows pointerup/keyup. Keep the partial color and
      // shape until it commits; if no click occurs, restore the real state.
      this.#activationTimer = setTimeout(() => {
        this.#clearChoiceIntent();
        this.#syncTargetState();
      }, 0);
    } else {
      this.#clearChoiceIntent();
    }
    this.#button.removeAttribute('data-contact');
    if (this.#choicePointer) {
      const { id } = this.#choicePointer;
      this.#choicePointer = null;
      if (!quickTap && this.#button.hasPointerCapture(id)) this.#button.releasePointerCapture(id);
    }
    if (this.#pressTimer !== null) {
      clearTimeout(this.#pressTimer);
      this.#pressTimer = null;
      // Deliver the action immediately. Keep a short visual impulse even when
      // down and up happened between the same two animation frames.
      if (quickTap && !this.#reducedMotion.matches && this.motionLevel !== 'none') {
        this.#tapPulse = true;
        this.#syncTargetState();
        clearTimeout(this.#pulseTimer);
        this.#pulseTimer = setTimeout(() => {
          this.#pulseTimer = null;
          this.#tapPulse = false;
          this.#syncTargetState();
        }, Math.max(0, 165 - (performance.now() - this.#contactTime)));
        return;
      }
    }
    clearTimeout(this.#pulseTimer);
    this.#pulseTimer = null;
    const hadPulse = this.#tapPulse;
    this.#tapPulse = false;
    if (this.#visuallyPressed) this.#setVisuallyPressed(false);
    else if (hadContact || hadPulse) this.#syncTargetState();
  }

  #setVisuallyPressed(value) {
    if (this.#visuallyPressed === value) return;
    this.#visuallyPressed = value;
    this.toggleAttribute('pressed', value);
    this.#syncTargetState();
  }

  #performHaptic(haptic) {
    if (this.getAttribute('haptics-enabled') === 'false' || !haptic || !('vibrate' in navigator)) return;
    const pattern = haptic === 'toggle-on' ? 10 : haptic === 'toggle-off' ? [8, 24, 8] : 18;
    navigator.vibrate(pattern);
  }

  #setStringAttribute(name, value) {
    if (value === null || value === undefined || value === '') this.removeAttribute(name);
    else this.setAttribute(name, String(value));
  }

  #setSize(property, value) {
    if (!value) {
      this.#button.style.removeProperty(property);
      return;
    }
    const normalized = /^-?\d+(\.\d+)?$/.test(value) ? `${value}px` : value;
    this.#button.style.setProperty(property, normalized);
  }
}

let colorContext;
function choiceColor(cssColor) {
  colorContext ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  colorContext.clearRect(0, 0, 1, 1);
  colorContext.fillStyle = cssColor;
  colorContext.fillRect(0, 0, 1, 1);
  return Array.from(colorContext.getImageData(0, 0, 1, 1).data, v => v / 255);
}
function srgbToLinear(v) { return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }
function linearToSrgb(v) { return v <= .0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - .055; }
function luminance(rgb) { return .2126 * rgb[0] + .7152 * rgb[1] + .0722 * rgb[2]; }

function mergeState(base, state = {}) {
  return {
    backgroundColor: state.backgroundColor ?? base.backgroundColor,
    contentColor: state.contentColor ?? base.contentColor,
    cornerRadius: state.cornerRadius ?? base.cornerRadius,
    fontAxes: { ...base.fontAxes, ...state.fontAxes },
    symbolAxes: { ...base.symbolAxes, ...state.symbolAxes },
    haptic: state.haptic === undefined ? base.haptic : state.haptic,
    outlineWidth: state.outlineWidth ?? base.outlineWidth,
    outlineColor: state.outlineColor ?? base.outlineColor,
  };
}

export function stepSpring(value, velocity, target, elapsed, spec) {
  if (spec.type === 'snap') return { value: target, velocity: 0, finished: true };
  // The first RAF timestamp can precede the event that started the spring.
  if (elapsed <= 0) return { value, velocity, finished: value === target && velocity === 0 };
  const omega = Math.sqrt(Math.max(0.01, spec.stiffness));
  const damping = Math.max(0.01, spec.dampingRatio);
  const displacement = value - target;
  let nextDisplacement;
  let nextVelocity;

  if (damping < 1) {
    const decay = damping * omega;
    const frequency = omega * Math.sqrt(1 - damping * damping);
    const a = displacement;
    const b = (velocity + decay * displacement) / frequency;
    const envelope = Math.exp(-decay * elapsed);
    const cosine = Math.cos(frequency * elapsed);
    const sine = Math.sin(frequency * elapsed);
    const wave = a * cosine + b * sine;
    nextDisplacement = envelope * wave;
    nextVelocity = envelope * (-decay * wave - a * frequency * sine + b * frequency * cosine);
  } else if (damping === 1) {
    const b = velocity + omega * displacement;
    const envelope = Math.exp(-omega * elapsed);
    nextDisplacement = envelope * (displacement + b * elapsed);
    nextVelocity = envelope * (velocity - omega * b * elapsed);
  } else {
    const root = Math.sqrt(damping * damping - 1);
    const slow = -omega * (damping - root);
    const fast = -omega * (damping + root);
    const slowAmount = (velocity - fast * displacement) / (slow - fast);
    const fastAmount = displacement - slowAmount;
    nextDisplacement = slowAmount * Math.exp(slow * elapsed) + fastAmount * Math.exp(fast * elapsed);
    nextVelocity = slow * slowAmount * Math.exp(slow * elapsed) + fast * fastAmount * Math.exp(fast * elapsed);
  }

  const finished = Math.abs(nextDisplacement) < 0.01 && Math.abs(nextVelocity) < 0.01;
  return finished
    ? { value: target, velocity: 0, finished: true }
    : { value: target + nextDisplacement, velocity: nextVelocity, finished: false };
}

/** Connected peer choices share available row width. Split actions remain independent controls. */
export class MotionButtonGroup extends HTMLElement {
  static observedAttributes = ['selection'];
  #slot;
  #peers = [];
  #geometry = new ResizeObserver(() => this.#markLineEnds());
  #observer = new MutationObserver(records => {
    const chosen = records.filter(r => r.target.parentElement === this &&
      r.attributeName === 'selected' && r.target.hasAttribute('selected')).at(-1)?.target;
    this.#sync(chosen);
  });

  constructor() {
    super();
    const root = this.attachShadow({ mode: 'open' });
    root.innerHTML = `
      <style>
        :host { display: block; min-inline-size: 0; }
        .row { display: flex; flex-wrap: wrap; gap: 3px; overflow: auto; padding: 7px; margin: -7px; }
        ::slotted(motion-button) {
          /* Equal baseline shares when labels fit. Only the last 40px per
             peer participates in lending, even on a very wide desktop row. */
          flex: var(--motion-peer-grow, 1) 0 max(0px, calc((100% + 3px) / var(--peer-count, 1) - 43px));
          min-inline-size: max-content;
          --motion-button-height: var(--motion-group-height, 48px);
          --motion-button-padding: var(--motion-group-padding, 0 8px);
          --motion-button-font-size: var(--motion-group-font-size, 14px);
          --motion-button-icon-size: var(--motion-group-icon-size, 20px);
          --motion-button-content-gap: 6px;
        }
        ::slotted([hidden]) { display: none; }
      </style>
      <div class="row"><slot></slot></div>`;
    this.#slot = root.querySelector('slot');
    this.#slot.addEventListener('slotchange', () => this.#sync());
    this.addEventListener('click', event => {
      if (this.#peers.includes(event.target) && !event.target.disabled) this.#choose(event.target);
    });
    this.addEventListener('keydown', event => this.#key(event));
  }

  get selection() { return this.getAttribute('selection') === 'multiple' ? 'multiple' : 'single'; }
  set selection(value) { this.setAttribute('selection', value); }

  connectedCallback() {
    this.#geometry.observe(this.shadowRoot.querySelector('.row'));
    this.#observer.observe(this, { subtree: true, attributes: true, attributeFilter: ['selected', 'disabled', 'hidden'] });
    this.#sync();
  }
  disconnectedCallback() {
    this.#observer.disconnect();
    this.#geometry.disconnect();
    this.#peers.forEach(peer => this.#forget(peer));
    this.#peers = [];
  }
  attributeChangedCallback() { if (this.isConnected) this.#sync(); }

  #sync(preferred) {
    const peers = this.#slot.assignedElements().filter(el => el instanceof MotionButton && !el.hidden);
    for (const old of this.#peers) {
      if (!peers.includes(old)) this.#forget(old);
    }
    for (const peer of peers) {
      if (!this.#peers.includes(peer)) this.#geometry.observe(peer.shadowRoot.querySelector('.choice-sizer'));
    }
    this.#peers = peers;
    this.style.setProperty('--peer-count', String(Math.max(1, peers.length)));
    const single = this.selection === 'single';
    this.setAttribute('role', single ? 'radiogroup' : 'group');
    const selected = preferred && peers.includes(preferred) ? preferred : peers.find(b => b.selected);
    const tabstop = selected && !selected.disabled ? selected : peers.find(b => !b.disabled);
    for (const peer of peers) {
      if (single && peer.selected && peer !== selected) peer.selected = false;
      if (peer.getAttribute('data-choice') !== this.selection) peer.setAttribute('data-choice', this.selection);
      peer.toggleAttribute('data-choice-tabstop', single && peer === tabstop);
    }
    this.#markLineEnds();
  }

  #forget(peer) {
    this.#geometry.unobserve(peer.shadowRoot.querySelector('.choice-sizer'));
    if (peer.parentElement instanceof MotionButtonGroup && peer.parentElement !== this) return;
    for (const key of ['data-choice', 'data-choice-tabstop', 'data-choice-start', 'data-choice-end']) {
      peer.removeAttribute(key);
    }
    peer.style.removeProperty('--motion-peer-grow');
  }

  #markLineEnds() {
    const rows = this.#peers.map(peer => peer.offsetTop);
    this.#peers.forEach((peer, i) => {
      peer.toggleAttribute('data-choice-start', i === 0 || rows[i - 1] !== rows[i]);
      peer.toggleAttribute('data-choice-end', i === rows.length - 1 || rows[i + 1] !== rows[i]);
    });
  }

  #choose(peer) {
    if (this.selection === 'single' && peer.selected) return;
    peer.selected = this.selection === 'single' || !peer.selected;
    this.#sync(peer);
    this.dispatchEvent(new Event('change', { bubbles: true, composed: true }));
  }

  #key(event) {
    const peers = this.#peers.filter(p => !p.disabled);
    const index = peers.indexOf(event.target);
    if (index < 0 || event.altKey || event.ctrlKey || event.metaKey) return;
    const rtl = getComputedStyle(this).direction === 'rtl';
    let next;
    switch (event.key) {
      case 'Home': next = 0; break;
      case 'End': next = peers.length - 1; break;
      case 'ArrowLeft': next = index + (rtl ? 1 : -1); break;
      case 'ArrowRight': next = index + (rtl ? -1 : 1); break;
      case 'ArrowUp': next = index - 1; break;
      case 'ArrowDown': next = index + 1; break;
      default: return;
    }
    event.preventDefault();
    const peer = peers[(next + peers.length) % peers.length];
    peer.focus();
    if (this.selection === 'single') this.#choose(peer);
  }
}

if (!customElements.get('motion-button')) {
  customElements.define('motion-button', MotionButton);
}

if (!customElements.get('motion-button-group')) {
  customElements.define('motion-button-group', MotionButtonGroup);
}
