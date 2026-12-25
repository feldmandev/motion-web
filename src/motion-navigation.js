import { MotionElement, clamp, defineMotion, motionLevel, visualStyle } from './motion-core.js';
import { PillRow, pillRowStyles } from './motion-pill-row.js';

/** One destination of a `<motion-navigation-bar>` or `<motion-navigation-rail>`. Clicks reach it, so router links work. */
export class MotionNavItem extends HTMLElement {
  static { MotionElement.reflect.call(this, { value: String, label: String, icon: String, href: String, disabled: Boolean }); }
  get badge() { return this.getAttribute('badge'); }
  set badge(value) { if (value === null || value === undefined || value === false) this.removeAttribute('badge'); else this.setAttribute('badge', value === true ? '' : value); }
}
defineMotion('motion-nav-item', MotionNavItem);

const colours = `
  .bar, .rail {
    --pill: var(--motion-nav-pill, var(--mat-sys-on-primary, #fff)); --pill-ink: var(--motion-nav-pill-color, var(--mat-sys-primary, #65558f));
    background: var(--motion-nav-background, var(--mat-sys-primary, #65558f)); color: var(--motion-nav-color, var(--mat-sys-on-primary, #fff));
  }
  .plain {
    --pill: var(--motion-nav-pill, var(--mat-sys-secondary-container, #e8def8)); --pill-ink: var(--motion-nav-pill-color, var(--mat-sys-on-secondary-container, #1d192b));
    background: var(--motion-nav-background, var(--mat-sys-surface-container, #f3edf7)); color: var(--motion-nav-color, var(--mat-sys-on-surface-variant, #49454f));
  }
`;

class NavigationBase extends MotionElement {
  static observedAttributes = ['value', 'labels', 'aria-label', 'visual-style', 'expanded', 'floating', 'toolbar'];
  #items = null; #value = null;
  #observer = new MutationObserver(records => {
    if (records.some(record => record.target !== this || record.type === 'childList')) this.read();
  });
  row;

  start(options) {
    this.row = new PillRow(this, options);
    this.row.onSelect = (index, event) => this.#choose(index, event);
    this.row.onMark = () => this.row.items.forEach((item, i) => {
      if (i === this.row.index) item.setAttribute('aria-current', 'page'); else item.removeAttribute('aria-current');
    });
  }
  connectedCallback() {
    super.connectedCallback();
    this.#value ??= this.getAttribute('value');
    this.#observer.observe(this, { childList: true, subtree: true, attributes: true });
    this.read();
    this.row.connect();
    this.sync();
  }
  disconnectedCallback() { super.disconnectedCallback(); this.#observer.disconnect(); this.row.disconnect(); }
  attributeChangedCallback(name, before, after) {
    if (before === after || !this.isConnected) return;
    if (name === 'value') this.#value = after;
    if (name === 'labels' || name === 'expanded' || name === 'floating') this.read();
    this.sync();
  }
  levelChanged() { if (this.row) this.sync(); }

  /** `[{value, label, icon, href, badge, disabled}]`, instead of `<motion-nav-item>` children. */
  get items() { return this.#items ?? [...this.querySelectorAll(':scope > motion-nav-item')]; }
  set items(items) { this.#items = items; this.read(); this.sync(); }
  get value() { return this.#value ?? ''; }
  set value(value) { this.#value = value === null || value === undefined ? null : String(value); this.sync(); }

  shape(item) { return item; }
  read() {
    this.entries = this.items.filter(item => !item.hidden).map(item => this.shape({
      source: item, value: String(item.value || item.label), label: item.label, icon: item.icon, href: item.href, badge: item.badge, disabled: item.disabled,
    }));
    this.row.setItems(this.entries, entry => {
      const element = document.createElement(entry.href ? 'a' : 'button');
      if (entry.href) element.href = entry.href; else { element.type = 'button'; element.disabled = Boolean(entry.disabled); }
      element.setAttribute('aria-label', entry.badge ? `${entry.source.label}, ${entry.badge}` : entry.source.label);
      element.part.add('item');
      return element;
    }, this.fill);
    this.sync();
  }
  sync() {
    if (!this.entries) return;
    this.surface.classList.toggle('plain', visualStyle(this) !== 'expressive');
    const docked = visualStyle(this) === 'simple' && !this.hasAttribute('floating');
    this.surface.classList.toggle('docked', docked);
    this.toggleAttribute('data-docked', docked);
    this.surface.setAttribute('aria-label', this.getAttribute('aria-label') || 'Main');
    this.row.select(this.entries.findIndex(entry => entry.value === this.#value));
  }
  #choose(index, event) {
    const entry = this.entries[index];
    if (entry.source instanceof MotionNavItem) {
      event.stopPropagation();
      const click = new MouseEvent('click', { bubbles: true, cancelable: true, composed: true, ctrlKey: event.ctrlKey, metaKey: event.metaKey, shiftKey: event.shiftKey });
      if (!entry.source.dispatchEvent(click)) event.preventDefault();
    }
    // A new tab leaves this page where it is.
    if (event.ctrlKey || event.metaKey || event.shiftKey) return;
    const again = entry.value === this.#value;
    this.value = entry.value;
    if (!again) this.dispatchEvent(new Event('change', { bubbles: true, composed: true }));
    else this.emit('reselect', { value: entry.value });
  }
}

const barStyles = `
  :host { display: flex; justify-content: center; align-items: center; gap: 8px; max-inline-size: 100%; }
  :host([fixed]) {
    position: fixed; inset: auto 0 0; z-index: var(--motion-nav-z, 20); pointer-events: none;
    padding: 8px 16px calc(8px + env(safe-area-inset-bottom)); box-sizing: border-box;
  }
  /* The page fades and blurs away behind a floating bar, more toward the edge. */
  .contrast { display: none; }
  :host([fixed]) .contrast { display: block; position: absolute; inset: -56px 0 0; z-index: -1; pointer-events: none; }
  .contrast > span { position: absolute; inset: 0; mask-image: linear-gradient(transparent var(--from), #000 var(--to)); }
  .contrast > span:nth-child(1) { --from: 0%; --to: 65%; backdrop-filter: blur(4px); }
  .contrast > span:nth-child(2) { --from: 25%; --to: 85%; backdrop-filter: blur(10px); }
  .contrast > span:nth-child(3) {
    --from: 0%; --to: 100%; background: linear-gradient(transparent, color-mix(in srgb, var(--mat-sys-surface, #fef7ff) 34%, transparent) 45%, color-mix(in srgb, var(--mat-sys-surface, #fef7ff) 92%, transparent));
  }
  .bar {
    --item-height: 48px; --item-px: 48; --item-icon: 20px; --item-gap: 6px; --item-padding: 16px; --item-font: 12px;
    position: relative; pointer-events: auto; border-radius: 32px; overflow: hidden; max-inline-size: 100%;
    box-shadow: 0 6px 18px rgb(0 0 0 / .16), 0 1px 4px rgb(0 0 0 / .1); transition: inline-size var(--room-ms) var(--room-ease);
  }
  .bar .viewport { padding: 8px; transition: opacity 180ms linear, filter 220ms ease, translate 260ms ease; }
  .tools {
    position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; gap: 4px; padding: 8px; box-sizing: border-box; inline-size: max-content; margin-inline: auto;
    opacity: 0; filter: blur(8px); translate: 0 6px; visibility: hidden; transition: opacity 180ms linear, filter 220ms ease, translate var(--shape-ms) var(--shape-ease), visibility 0s 220ms;
  }
  :host([toolbar]) .tools { opacity: 1; filter: none; translate: 0; visibility: visible; transition-delay: 20ms, 20ms, 20ms, 0s; }
  :host([toolbar]) .viewport { opacity: 0; filter: blur(8px); translate: 0 -6px; }
  .in { min-inline-size: var(--item-height); }
  /* Only the chosen tab says its name; the others open when it is their turn. */
  .bar.short .text { display: inline-grid; grid-template-columns: 0fr; transition: grid-template-columns var(--room-ms) var(--room-ease), opacity var(--room-ms) ease; opacity: 0; }
  .bar.short .text > * { min-inline-size: 0; }
  .bar.short .in { padding-inline: 14px; transition: scale var(--press-ms) var(--press-ease), padding var(--room-ms) var(--room-ease); }
  .bar.short .symbol { margin-inline-end: 0; transition: margin var(--room-ms) var(--room-ease), font-variation-settings var(--shape-ms) var(--shape-ease); }
  .bar.short [data-selected] .text { grid-template-columns: 1fr; opacity: 1; }
  .bar.short [data-selected] .in { padding-inline: 16px; }
  .bar.short [data-selected] .symbol { margin-inline-end: var(--item-gap); }
  /* Five tabs with a long name still fit the smallest phones. */
  @media (max-width: 379px) {
    :host([fixed]) { padding-inline: 8px; }
    .bar.short .row, .bar.short .over { gap: 0; }
    .bar.short [data-selected] .in { padding-inline: 11px; }
  }
  /* Simple style docks the bar to the edge, with every name under its icon. */
  .bar.docked { border-radius: 0; box-shadow: none; inline-size: 100%; --item-height: 56px; --item-px: 32; --item-gap: 0px; --item-font: 11.5px; }
  .bar.docked .viewport { padding: 6px 4px; }
  .bar.docked :is(.row, .over) { gap: 0; }
  .bar.docked .item { flex: 1 1 0; min-inline-size: 0; border-radius: 16px; }
  .bar.docked .touch { inset: 2px calc(50% - 28px) auto; block-size: 32px; }
  .bar.docked .in { flex-direction: column; gap: 3px; padding: 0; inline-size: 100%; min-inline-size: 0; }
  .bar.docked .symbol { inline-size: 56px; block-size: 32px; margin: 0; font-size: 22px; border-radius: 16px; }
  .bar.docked [data-selected] .text { color: var(--motion-nav-color, var(--mat-sys-on-surface, #1d1b20)); }
  .bar.docked .over .text { visibility: hidden; }
  .bar.docked .badge { inset-block-start: 0; inset-inline: calc(50% + 4px) auto; }
  @media (max-width: 379px) { .bar.docked { --item-font: 11px; } }
  :host([data-docked]) { gap: 0; }
  :host([data-docked][fixed]) { padding: 0; }
  :host([data-docked][fixed]) .bar { padding-block-end: env(safe-area-inset-bottom); }
  :host([data-docked][fixed]) .contrast { display: none; }
  slot[name=fab] { display: contents; pointer-events: auto; }
  .items { display: none; }
`;

/**
 * The floating navigation bar: a pill of destinations with the current one marked. It is the row
 * `motion-picker` uses. Dispatches `change`; choosing the current tab again dispatches `reselect`.
 *
 * `labels` is `selected` (default), `always` or `none`. `fixed` floats it over the page's bottom edge.
 * With `toolbar` set, the pill holds `slot="toolbar"` instead. `slot="fab"` stands beside it.
 */
export class MotionNavigationBar extends NavigationBase {
  #size = new ResizeObserver(() => this.#fit());
  constructor() {
    super(`<span class="contrast" aria-hidden="true"><span></span><span></span><span></span></span>
      <nav class="bar motion-text" part="bar"><div class="viewport"><div class="row"></div></div><div class="tools"><slot name="toolbar"></slot></div></nav><slot name="fab"></slot><slot class="items"></slot>`, pillRowStyles + colours + barStyles);
    this.surface = this.$('.bar');
    this.start({ row: this.$('.row'), viewport: this.$('.viewport') });
    this.row.target = item => this.hasAttribute('data-docked') ? item.querySelector('.symbol') ?? item : item;
  }
  connectedCallback() { super.connectedCallback(); this.#size.observe(this.$('.tools')); }
  disconnectedCallback() { super.disconnectedCallback(); this.#size.disconnect(); }
  shape(entry) { return { ...entry, iconOnly: this.getAttribute('labels') === 'none' && entry.icon }; }
  sync() {
    super.sync();
    this.surface.classList.toggle('short', !this.hasAttribute('data-docked') && !['always', 'none'].includes(this.getAttribute('labels')) && this.entries?.some(entry => entry.icon));
    this.#fit();
  }
  #fit() {
    const tools = this.hasAttribute('toolbar');
    this.$('.viewport').inert = tools;
    this.$('.tools').inert = !tools;
    const bar = this.surface;
    if (tools) {
      if (!bar.style.inlineSize) { bar.style.inlineSize = `${bar.offsetWidth}px`; bar.offsetWidth; }
      bar.style.inlineSize = `${this.$('.tools').offsetWidth}px`;
    } else if (bar.style.inlineSize) {
      bar.style.inlineSize = `${this.$('.row').scrollWidth + 16}px`;
      setTimeout(() => { if (!this.hasAttribute('toolbar')) bar.style.inlineSize = ''; }, motionLevel(this) === 'none' ? 0 : 420);
    }
  }
}
defineMotion('motion-navigation-bar', MotionNavigationBar);

const railStyles = `
  :host { display: block; block-size: 100%; }
  .rail {
    --item-height: 64px; --item-px: 32; --item-icon: 24px; --item-gap: 0px; --item-font: 12px; --item-min: 0;
    display: flex; flex-direction: column; box-sizing: border-box; block-size: 100%; inline-size: 96px; padding: 12px;
    transition: inline-size var(--arrive-ms) var(--arrive-ease); overflow: hidden auto; scrollbar-width: none;
    background: var(--motion-nav-background, var(--mat-sys-surface-container, #f3edf7)); color: var(--motion-nav-color, var(--mat-sys-on-surface-variant, #49454f));
    --pill: var(--motion-nav-pill, var(--mat-sys-secondary-container, #e8def8)); --pill-ink: var(--motion-nav-pill-color, var(--mat-sys-on-secondary-container, #1d192b));
  }
  .row { display: flex; flex-direction: column; min-inline-size: 0; gap: 4px; }
  .over { flex-direction: column; }
  .middle { margin-block: auto; }
  :host([align=start]) .middle { margin-block: 16px auto; }
  :host([align=end]) .middle { margin-block: auto 16px; }
  .rail .item { inline-size: 100%; border-radius: 20px; }
  .rail .touch { inset: 4px calc(50% - 28px) auto; block-size: 32px; }
  .rail .in { flex-direction: column; gap: 4px; padding: 0; inline-size: 100%; }
  .rail .symbol { inline-size: 56px; block-size: 32px; font-size: 22px; border-radius: 16px; }
  .rail .badge { inset-block-start: 0; inset-inline-start: calc(50% + 4px); }
  .rail [data-selected] .text { color: var(--motion-nav-color, var(--mat-sys-on-surface, #1d1b20)); }
  .over .text { visibility: hidden; }
  :host([expanded]) .rail { inline-size: var(--motion-rail-width, 240px); --item-height: 56px; --item-px: 56; --item-font: 14px; }
  :host([expanded]) .rail .touch { inset: 0; block-size: auto; }
  :host([expanded]) .rail .in { flex-direction: row; justify-content: flex-start; gap: 12px; padding-inline: 16px; }
  :host([expanded]) .rail .symbol { inline-size: 24px; }
  :host([expanded]) .rail .item { border-radius: 28px; }
  :host([expanded]) .over .text { visibility: visible; color: inherit; }
  :host([expanded]) .rail .text { justify-items: start; }
  :host([expanded]) .rail .badge { inset-inline-start: auto; inset-inline-end: 16px; inset-block-start: calc(50% - 8px); }
  /* The destinations stand on a pill of their own. The chosen one grows and says its name. */
  :host([floating]:not([expanded])) .rail { background: none; inline-size: 100%; min-inline-size: 80px; padding-inline: 0; align-items: center; }
  :host([floating]:not([expanded])) .middle { box-sizing: border-box; inline-size: 80px; padding: 8px; border-radius: 40px; background: var(--motion-nav-background, var(--mat-sys-surface-container, #f3edf7)); }
  :host([floating]:not([expanded])) .item { block-size: 64px; border-radius: 32px; --widest: var(--fit, 100); --item-font: 10.5px; transition: block-size var(--room-ms) var(--room-ease); }
  :host([floating]:not([expanded])) [data-selected] { block-size: 96px; --x: var(--fit, 100); }
  :host([floating]:not([expanded])) .touch { inset: 0; block-size: auto; }
  :host([floating]:not([expanded])) .in { gap: 0; }
  :host([floating]:not([expanded])) .symbol { inline-size: 32px; block-size: 32px; font-size: 24px; }
  :host([floating]:not([expanded])) .text { grid-template-rows: 0fr; margin: 0; padding: 0; opacity: 0; transition: grid-template-rows var(--room-ms) var(--room-ease), opacity var(--room-ms) ease; }
  :host([floating]:not([expanded])) .text > * { min-block-size: 0; overflow: hidden; }
  :host([floating]:not([expanded])) [data-selected] .text { grid-template-rows: 1fr; opacity: 1; }
  :host([floating]:not([expanded])) .over .text { visibility: visible; color: inherit; }
  :host([floating]:not([expanded])) .badge { inset-block-start: -4px; }
  .items { display: none; }
  slot[name=header], slot[name=end] { display: grid; justify-items: center; gap: 8px; }
  :host([expanded]) :is(slot[name=header], slot[name=end]) { justify-items: start; }
`;

/**
 * The same destinations down the side of a wider window. `expanded` puts the labels beside the icons;
 * `floating` stands them on a pill, where only the current one says its name.
 */
export class MotionNavigationRail extends NavigationBase {
  constructor() {
    super(`<nav class="rail motion-text" part="rail"><slot name="header"></slot><div class="middle"><div class="row"></div></div><slot name="end"></slot><slot class="items"></slot></nav>`, pillRowStyles + colours + railStyles);
    this.surface = this.$('.rail');
    this.start({ row: this.$('.row'), vertical: true });
    this.row.target = item => this.expanded || this.floating ? item : item.querySelector('.symbol') ?? item;
  }
  get expanded() { return this.hasAttribute('expanded'); }
  set expanded(value) { this.toggleAttribute('expanded', Boolean(value)); }
  get floating() { return this.hasAttribute('floating'); }
  set floating(value) { this.toggleAttribute('floating', Boolean(value)); }
  connectedCallback() { super.connectedCallback(); document.fonts?.ready.then(() => { if (this.isConnected) this.#fit(); }); }
  read() { super.read(); this.#fit(); }
  sync() { super.sync(); this.surface.classList.remove('plain'); }
  /** A long name on the floating pill is set in narrower letters, not cut. */
  #fit() {
    if (!this.floating || this.expanded) return;
    const copies = [...this.shadowRoot.querySelectorAll('.over > .item')];
    let wide = this.row.items.map((item, i) => [item.querySelector('.widest'), item, copies[i]]).filter(([word]) => word);
    for (let width = 100; wide.length && width >= 25; width -= 15) {
      for (const [, ...both] of wide) for (const item of both) item.style.setProperty('--fit', width);
      wide = wide.filter(([word]) => word.offsetWidth > 57);
    }
  }
}
defineMotion('motion-navigation-rail', MotionNavigationRail);
