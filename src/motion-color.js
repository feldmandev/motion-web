import { MotionElement, MotionTimeline, clamp, defineMotion, haptic, motionLevel, standardEasing } from './motion-core.js';
import { morphShape, shapePath } from './motion-shapes.js';
import { MOTION_PALETTES, MOTION_SEEDS, motionScheme } from './motion-theme.js';
import './motion-dropdown.js';

const swatchShapes = ['circle', 'square', 'gem', 'cookie4', 'cookie6', 'cookie7', 'cookie9', 'cookie12', 'sunny'];
const sizes = { none: 0, low: 100, medium: 160, high: 220 };

/** Any CSS colour as [r, g, b]. */
let pixel;
function channels(color) {
  pixel ??= new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true });
  pixel.clearRect(0, 0, 1, 1); pixel.fillStyle = '#000'; pixel.fillStyle = color; pixel.fillRect(0, 0, 1, 1);
  return [...pixel.getImageData(0, 0, 1, 1).data];
}
const lightness = ([r, g, b]) => { const [x, y, z] = [r, g, b].map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * x + .7152 * y + .0722 * z; };

/** Arrow keys and roles for a row where one thing is chosen. */
function radioKeys(root, items, choose) {
  root.addEventListener('keydown', event => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const all = items(), way = event.key === 'ArrowLeft' || event.key === 'ArrowRight' ? root.matches(':dir(rtl)') ? -step : step : step;
    const next = all[(all.indexOf(root.getRootNode().activeElement) + way + all.length) % all.length];
    next.focus(); choose(next);
  });
}

/**
 * One colour: a circle that turns into a shape of its own, with a check and a ring that follows it, once
 * `selected`. It works alone as a button, and `<motion-color-picker>` is a row of them.
 */
export class MotionColorSwatch extends MotionElement {
  static observedAttributes = ['color', 'selected', 'icon', 'shape', 'selected-shape', 'vary', 'disabled', 'aria-label'];
  #timeline; #on; #pressed; #rgb = [0, 0, 0];
  constructor() {
    super('<button type="button" part="swatch"><svg viewBox="-33 -33 66 66" aria-hidden="true"><mask id="ring"><path class="far"/><path class="near"/></mask><rect class="ring" x="-33" y="-33" width="66" height="66" mask="url(#ring)"/><path class="face"/></svg><span class="symbol check" aria-hidden="true">check</span><span class="symbol side" aria-hidden="true"></span></button>', `
      :host { display: inline-block; vertical-align: middle; --size: var(--motion-swatch-size, 52px); flex: none; }
      button { all: unset; position: relative; display: grid; place-items: center; inline-size: calc(var(--size) + 14px); block-size: calc(var(--size) + 14px); cursor: pointer; border-radius: 50%; touch-action: manipulation; } button:disabled { cursor: default; opacity: .45; }
      button:focus-visible { outline: 3px solid var(--mat-sys-primary, #65558f); outline-offset: 1px; }
      svg { position: absolute; inset: 0; inline-size: 100%; block-size: 100%; } .far, .near { stroke-linejoin: round; stroke-linecap: round; } .far { fill: #fff; stroke: #fff; stroke-width: 14; } .near { fill: #000; stroke: #000; stroke-width: 10; }
      .check { --symbol-weight: 600; position: relative; } .side { position: absolute; inset: auto 4px 4px auto; --symbol-size: 20px; padding: 2px; box-sizing: content-box; border-radius: 50%; background: var(--motion-swatch-ground, var(--mat-sys-surface, #fef7ff)); --symbol-fill: 1; } .side:empty { display: none; }`);
    const button = this.$('button'), press = on => () => { if (this.#pressed) this.#go(this.#pressed, on); };
    button.addEventListener('pointerdown', press(1));
    for (const type of ['pointerup', 'pointercancel', 'pointerleave']) button.addEventListener(type, press(0));
  }
  connectedCallback() {
    this.#timeline = new MotionTimeline(() => this.#paint());
    this.#on = this.#timeline.track(Number(this.selected)); this.#pressed = this.#timeline.track(0);
    super.connectedCallback();
    this.#sync();
  }
  disconnectedCallback() { super.disconnectedCallback(); this.#timeline.dispose(); this.#timeline = null; }
  attributeChangedCallback() { if (this.#timeline) this.#sync(); }
  focus(options) { this.$('button').focus(options); }
  #go(track, value) { track.tween(value, sizes[motionLevel(this)], standardEasing); }
  #sync() {
    const button = this.$('button'), color = this.color || '#888', inRow = Boolean(this.closest('motion-color-picker') ?? this.getRootNode().host?.matches?.('motion-color-picker'));
    this.#rgb = channels(color);
    const light = lightness(this.#rgb);
    button.disabled = this.disabled; button.setAttribute('aria-label', this.getAttribute('aria-label') || color);
    button.setAttribute('role', inRow ? 'radio' : 'button'); button.setAttribute(inRow ? 'aria-checked' : 'aria-pressed', String(this.selected));
    this.$('.face').style.fill = color; this.$('.side').style.color = color; this.$('.side').textContent = this.icon;
    this.$('.ring').style.fill = `color-mix(in oklab, ${color} 78%, ${light < .18 ? '#fff' : '#000'})`;
    this.$('.check').style.color = `color-mix(in oklab, ${color} 22%, ${light < .18 ? '#fff' : '#000'})`;
    this.#go(this.#on, Number(this.selected));
    this.#paint();
  }
  #paint() {
    const on = this.#on.value, [r, g, b] = this.#rgb, own = swatchShapes[((r << 16) + (g << 8) + b) % swatchShapes.length], vary = this.hasAttribute('vary');
    const from = this.getAttribute('shape') || (vary ? own : 'circle'), to = this.getAttribute('selected-shape') || (vary ? 'circle' : own === 'circle' ? 'cookie9' : own);
    const path = shapePath(morphShape(from, to, Math.max(on, this.#pressed.value)), { radius: 26 });
    for (const element of this.shadowRoot.querySelectorAll('path')) element.setAttribute('d', path);
    this.$('.ring').style.opacity = on;
    this.$('.check').style.cssText += `;opacity:${on};scale:${.72 + .28 * on}`;
  }
}
MotionColorSwatch.reflect({ color: String, selected: Boolean, icon: String, disabled: Boolean });
defineMotion('motion-color-swatch', MotionColorSwatch);

/**
 * A row of colours that scrolls. Set `colors` to CSS colours, or leave it out for Motion's own seeds;
 * `value` is the chosen one. `dynamic` puts one more first, for a colour that comes from somewhere else.
 * Dispatches `input` and `change`. Takes part in a form through `name`.
 */
export class MotionColorPicker extends MotionElement {
  static formAssociated = true;
  static observedAttributes = ['colors', 'value', 'dynamic', 'dynamic-icon', 'disabled', 'aria-label'];
  #colors = null; #value = null; #internals = this.attachInternals();
  // In a popup the row has no size until it opens.
  #room = new ResizeObserver(() => this.#reveal());
  constructor() {
    super('<div class="row" role="radiogroup"></div>', `
      :host { display: block; min-inline-size: 0; } :host([disabled]) { opacity: .45; pointer-events: none; }
      .row { display: flex; align-items: center; gap: 2px; overflow: auto hidden; scrollbar-width: none; overscroll-behavior-x: contain; } hr { flex: none; inline-size: 5px; block-size: 24px; margin: 0 6px; border: 0; border-radius: 3px; background: color-mix(in srgb, var(--mat-sys-outline-variant, #cac4d0), var(--mat-sys-outline, #79747e) 40%); }`);
    const row = this.$('.row');
    row.addEventListener('click', event => { const swatch = event.target.closest('motion-color-swatch'); if (swatch) this.#choose(swatch); });
    radioKeys(row, () => [...row.querySelectorAll('motion-color-swatch')], swatch => this.#choose(swatch));
  }
  get colors() { return this.#colors ?? (this.getAttribute('colors')?.split(/\s*,\s*(?![^(]*\))/).filter(Boolean) ?? MOTION_SEEDS.map(seed => `light-dark(${seed.light}, ${seed.dark})`)); }
  set colors(colors) { this.#colors = colors; this.#fill(); }
  /** The chosen colour, or `dynamic`. */
  get value() { return this.#value ?? this.getAttribute('value') ?? ''; }
  set value(value) { this.#value = String(value ?? ''); this.#mark(); }
  get selectedIndex() { return this.colors.indexOf(this.value); }
  set selectedIndex(index) { this.value = this.colors[index] ?? ''; }
  connectedCallback() { super.connectedCallback(); this.#fill(); this.#room.observe(this.$('.row')); }
  disconnectedCallback() { super.disconnectedCallback(); this.#room.disconnect(); }
  attributeChangedCallback(name) { if (!this.isConnected) return; if (name === 'value') this.#value = null; if (name === 'colors' || name.startsWith('dynamic')) this.#fill(); else this.#mark(); }
  formResetCallback() { this.#value = null; this.#mark(); }
  #fill() {
    const make = (color, label, value = color) => {
      const swatch = document.createElement('motion-color-swatch');
      swatch.color = CSS.supports('color', color) && color.startsWith('light-dark') ? this.#resolve(color) : color; swatch.dataset.value = value; swatch.setAttribute('aria-label', label);
      return swatch;
    };
    const parts = this.colors.map((color, i) => make(color, `Color ${i + 1}`)), dynamic = this.getAttribute('dynamic');
    if (dynamic) { const first = make(dynamic, 'Dynamic color', 'dynamic'); first.icon = this.getAttribute('dynamic-icon') ?? ''; first.setAttribute('shape', 'cookie6'); first.setAttribute('selected-shape', 'cookie12'); parts.unshift(first, document.createElement('hr')); }
    this.$('.row').replaceChildren(...parts);
    this.#mark();
  }
  #resolve(color) { const row = this.$('.row'); row.style.accentColor = color; const shown = getComputedStyle(row).accentColor; row.style.accentColor = ''; return shown; }
  #mark() {
    const swatches = [...this.$('.row').querySelectorAll('motion-color-swatch')], chosen = swatches.find(swatch => swatch.dataset.value === this.value);
    for (const swatch of swatches) { swatch.selected = swatch === chosen; swatch.shadowRoot.querySelector('button').tabIndex = swatch === (chosen ?? swatches[0]) ? 0 : -1; }
    this.$('.row').setAttribute('aria-label', this.getAttribute('aria-label') || 'Color');
    this.#internals.setFormValue(this.value || null);
  }
  /** The chosen colour is in sight when the row first shows. */
  #reveal() {
    const row = this.$('.row'), chosen = row.querySelector('motion-color-swatch[selected]');
    if (!chosen || row.scrollWidth <= row.clientWidth) return;
    const a = chosen.getBoundingClientRect(), b = row.getBoundingClientRect();
    if (a.left < b.left || a.right > b.right) row.scrollBy({ left: a.left + a.width / 2 - b.left - b.width / 2, behavior: 'instant' });
  }
  #choose(swatch) {
    if (swatch.dataset.value === this.value) return;
    this.value = swatch.dataset.value;
    haptic(this);
    for (const type of ['input', 'change']) this.dispatchEvent(new Event(type, { bubbles: true, composed: true }));
  }
}
MotionColorPicker.reflect({ name: String, disabled: Boolean });
defineMotion('motion-color-picker', MotionColorPicker);

const palettes = { neutral: 'Neutral', tonalSpot: 'Soft', vibrant: 'Bright', expressive: 'Bold' };
/**
 * The four palette styles, each as a small picture of what it makes of `seed`. `value` is `neutral`,
 * `tonalSpot`, `vibrant` or `expressive`; `labels` renames them, in that order. Dispatches `input` and `change`.
 */
export class MotionPalettePicker extends MotionElement {
  static observedAttributes = ['seed', 'value', 'labels', 'disabled', 'aria-label'];
  #value = null; #run = 0; #scheme = matchMedia('(prefers-color-scheme: dark)'); #repaint = () => this.#paint();
  constructor() {
    super(`<div class="row motion-text" role="radiogroup">${Object.keys(palettes).map(name => `<button type="button" role="radio" data-value="${name}"><span class="frame"><span class="view"></span></span><span class="name"></span></button>`).join('')}</div>`, `
      :host { display: block; } :host([disabled]) { opacity: .45; pointer-events: none; } .row { display: flex; flex-wrap: wrap; gap: 2px; }
      button { all: unset; inline-size: 72px; padding-block: 8px; display: grid; justify-items: center; gap: 6px; cursor: pointer; touch-action: manipulation; }
      /* The picture stays concentric with the frame around it. */
      .frame { --corner: 28px; box-sizing: border-box; inline-size: 72px; block-size: 72px; padding: 5px; border: 3px solid transparent; border-radius: calc(var(--corner) + 8px); transition: border-radius var(--tone-ms) ease, border-color var(--tone-ms) linear; }
      .view { display: block; block-size: 100%; border-radius: var(--corner); transition: border-radius var(--tone-ms) ease, scale var(--press-ms) var(--press-ease); } button:active .view { scale: calc(1 - .06 * var(--lively)); }
      [aria-checked=true] .frame { --corner: 14px; border-color: var(--mat-sys-primary, #65558f); } button:focus-visible .frame { outline: 3px solid var(--mat-sys-primary, #65558f); outline-offset: 2px; }
      .name { font-size: 12px; line-height: 16px; font-weight: 500; color: var(--mat-sys-on-surface-variant, #49454f); } [aria-checked=true] .name { font-weight: 700; color: var(--mat-sys-primary, #65558f); }`);
    const row = this.$('.row');
    row.addEventListener('click', event => { const button = event.target.closest('button'); if (button) this.#choose(button); });
    radioKeys(row, () => [...row.children], button => this.#choose(button));
  }
  get value() { return this.#value ?? (this.getAttribute('value') || 'vibrant'); }
  set value(value) { this.#value = value; this.#mark(); }
  connectedCallback() { super.connectedCallback(); this.#scheme.addEventListener('change', this.#repaint); this.#mark(); this.#paint(); }
  disconnectedCallback() { super.disconnectedCallback(); this.#scheme.removeEventListener('change', this.#repaint); }
  attributeChangedCallback(name) { if (!this.isConnected) return; if (name === 'value') this.#value = null; if (name === 'seed') this.#paint(); this.#mark(); }
  #mark() {
    const names = this.getAttribute('labels')?.split(',') ?? Object.values(palettes);
    [...this.$('.row').children].forEach((button, i) => { const on = button.dataset.value === this.value; button.setAttribute('aria-checked', String(on)); button.tabIndex = on ? 0 : -1; button.lastElementChild.textContent = names[i]?.trim() ?? ''; });
    this.$('.row').setAttribute('aria-label', this.getAttribute('aria-label') || 'Palette');
  }
  async #paint() {
    const run = ++this.#run, dark = getComputedStyle(this).colorScheme.includes('dark') && (!getComputedStyle(this).colorScheme.includes('light') || this.#scheme.matches);
    const [r, g, b] = channels(this.getAttribute('seed') || getComputedStyle(this).getPropertyValue('--mat-sys-primary') || '#65558f'), seed = `#${[r, g, b].map(v => v.toString(16).padStart(2, '0')).join('')}`;
    for (const button of this.$('.row').children) {
      const palette = button.dataset.value, scheme = await motionScheme(seed, { dark, palette });
      if (run !== this.#run) return;
      const tint = name => dark ? scheme[name] : `color-mix(in srgb, ${scheme[`${name}Container`]} 65%, ${scheme[name]})`, bold = palette === 'expressive';
      const spot = (color, x, y, size) => `radial-gradient(circle ${size}px at ${x}% ${y}%, ${color}, transparent)`;
      button.querySelector('.view').style.background = bold ? `${spot(tint('secondary'), 63, 36, 35)}, ${tint('primary')}`
        : `${spot(`color-mix(in srgb, ${tint('tertiary')} 85%, transparent)`, 62, 38, 36)}, ${spot(tint('primary'), 24, 78, 59)}, ${scheme.secondaryContainer}`;
    }
  }
  #choose(button) {
    if (button.dataset.value === this.value) return;
    this.value = button.dataset.value;
    haptic(this);
    for (const type of ['input', 'change']) this.dispatchEvent(new Event(type, { bubbles: true, composed: true }));
  }
}
MotionPalettePicker.reflect({ seed: String, disabled: Boolean });
defineMotion('motion-palette-picker', MotionPalettePicker);

/** All nine palette styles in a dropdown. */
export class MotionThemeTypePicker extends MotionElement {
  static observedAttributes = ['value', 'label', 'disabled'];
  constructor() {
    super('<motion-dropdown></motion-dropdown>', ':host { display: block; }');
    const list = this.$('motion-dropdown');
    list.options = MOTION_PALETTES.map(value => ({ value, label: value.replace(/([A-Z])/g, ' $1').replace(/^./, letter => letter.toUpperCase()) }));
    list.addEventListener('change', event => { event.stopPropagation(); this.setAttribute('value', list.value); this.dispatchEvent(new Event('change', { bubbles: true, composed: true })); });
  }
  connectedCallback() { super.connectedCallback(); this.attributeChangedCallback(); }
  attributeChangedCallback() { const list = this.$('motion-dropdown'); list.value = this.value || 'vibrant'; list.label = this.label || 'Theme type'; list.disabled = this.disabled; }
}
MotionThemeTypePicker.reflect({ value: String, label: String, disabled: Boolean });
defineMotion('motion-theme-type-picker', MotionThemeTypePicker);
