import { MotionElement, MotionTimeline, defineMotion, motionIsLively, motionLevel } from './motion-core.js';
import './motion-loading.js';
import './motion-toolbar.js';

/** How much of the window's bottom edge floating bars cover, for snackbars. */
const shelves = new Map();
const tell = () => { const most = Math.max(0, ...shelves.values()); if (most) document.documentElement.style.setProperty('--motion-snackbar-bottom', `${most}px`); else document.documentElement.style.removeProperty('--motion-snackbar-bottom'); };

/**
 * Holds a floating bar at the bottom of its page: the page fades away behind it, `away` slides it off and
 * back, and snackbars stay above it. Give the end of the page `<motion-bottom-bar-spacer>`, or use
 * `motion-scaffold`, which leaves the room itself. `darkened` strengthens the fade behind open menus.
 */
export class MotionBottomBar extends MotionElement {
  static observedAttributes = ['away'];
  #timeline; #hidden; #size = new ResizeObserver(() => this.#measure());
  constructor() {
    super('<motion-contrast edge="bottom"></motion-contrast><div class="dark"></div><div class="bar"><slot></slot></div>', `
      :host { position: absolute; inset: auto 0 0; z-index: var(--motion-nav-z, 20); display: block; pointer-events: none; }
      :host([fixed]) { position: fixed; }
      .bar { position: relative; z-index: 1; display: flex; justify-content: center; align-items: center; gap: 8px; box-sizing: border-box; padding: 8px 16px calc(8px + env(safe-area-inset-bottom)); } :host([flush]) .bar { padding: 0; } ::slotted(*) { pointer-events: auto; }
      motion-contrast { position: absolute; z-index: 0; inset: -56px 0 0; block-size: auto; } :host([no-contrast]) motion-contrast { display: none; }
      .dark { position: absolute; inset: -116px 0 0; background: linear-gradient(transparent, rgb(0 0 0 / .5)); opacity: 0; transition: opacity var(--arrive-ms) ease; } :host([darkened]) .dark { opacity: 1; }`);
  }
  connectedCallback() {
    this.#timeline = new MotionTimeline(() => this.#paint()); this.#hidden = this.#timeline.track(Number(this.away));
    super.connectedCallback(); this.#size.observe(this.$('.bar')); this.#paint();
  }
  disconnectedCallback() { super.disconnectedCallback(); this.#size.disconnect(); this.#timeline.dispose(); this.#timeline = null; shelves.delete(this); tell(); }
  attributeChangedCallback(name, before, after) {
    if (!this.#timeline || (before === null) === (after === null)) return;
    const level = motionLevel(this), to = Number(this.away);
    if (level === 'none') this.#hidden.snap(to); else this.#hidden.spring(to, !to && motionIsLively(level) ? { dampingRatio: .6, stiffness: 900 } : { dampingRatio: 1, stiffness: 1500 });
    this.#measure();
  }
  /** The height it takes from the end of the page. */
  get clearance() { return this.away ? 0 : this.$('.bar').offsetHeight; }
  #measure() {
    const box = this.getBoundingClientRect(), covers = !this.away && box.height > 0 && box.bottom > innerHeight - 4;
    if (covers) shelves.set(this, this.clearance); else shelves.delete(this);
    tell(); this.emit('clearance', { clearance: this.clearance });
  }
  #paint() {
    const p = this.#hidden.value, bar = this.$('.bar');
    bar.style.translate = p ? `0 ${(p * (bar.offsetHeight + 24)).toFixed(2)}px` : ''; bar.inert = this.away; bar.style.visibility = p >= 1 ? 'hidden' : '';
    this.$('motion-contrast').style.opacity = String(1 - Math.min(1, Math.max(0, p)));
  }
}
MotionBottomBar.reflect({ away: Boolean, darkened: Boolean });
defineMotion('motion-bottom-bar', MotionBottomBar);

/** The room a floating bar needs at the end of a page, and at least `min` px. */
export class MotionBottomBarSpacer extends MotionElement {
  constructor() { super('', ':host { display: block; block-size: max(calc(var(--motion-snackbar-bottom, 0px) + 8px), var(--least, 8px)); }'); }
  connectedCallback() { super.connectedCallback(); if (this.hasAttribute('min')) this.style.setProperty('--least', `${parseFloat(this.getAttribute('min'))}px`); }
}
defineMotion('motion-bottom-bar-spacer', MotionBottomBarSpacer);

/**
 * A page: its `headline` on top, content that scrolls under a floating bar, and room for everything.
 * Slots: `top` (instead of the headline), `bottom`, `fab` and the page itself.
 *
 * `refreshable` adds pull to refresh (it dispatches `refresh` with `detail.waitUntil`), `column` gives the page
 * the full height so its children can share it with `flex`, `large` starts with a big title that the
 * page scrolls away, and `hide-on-scroll` puts the bar away while reading down.
 */
export class MotionScaffold extends MotionElement {
  static observedAttributes = ['headline', 'refreshable', 'refreshing', 'bar-hidden'];
  #last = 0; #observer = new MutationObserver(() => this.#sync());
  constructor() {
    super(`<header part="top"><slot name="top"><div class="headline motion-text" role="heading" aria-level="1"><slot name="leading"></slot><span></span><slot name="trailing"></slot></div></slot></header>
      <div class="scroll" part="scroll"><motion-refresh><h1 class="large motion-text" aria-hidden="true"></h1><div class="page" part="page"><slot></slot></div></motion-refresh></div>
      <div class="fab" part="fab"><slot name="fab"></slot></div><motion-bottom-bar><slot name="bottom"></slot></motion-bottom-bar>`, `
      :host { --end: calc(var(--clear, 0px) + var(--under, 0px)); position: relative; display: grid; grid-template-rows: auto minmax(0, 1fr); block-size: var(--motion-scaffold-height, 100dvh); min-inline-size: 0; overflow: clip; background: var(--motion-scaffold-background, var(--mat-sys-background, var(--mat-sys-surface, #fef7ff))); color: var(--mat-sys-on-background, var(--mat-sys-on-surface, #1d1b20)); }
      header { position: relative; z-index: 2; min-inline-size: 0; } header[hidden] { display: none; }
      .headline { display: grid; grid-template-columns: minmax(48px, 1fr) minmax(0, auto) minmax(48px, 1fr); align-items: center; gap: 8px; min-block-size: 64px; padding: env(safe-area-inset-top) 8px 0; background: var(--motion-scaffold-top, var(--mat-sys-surface-container, #f3edf7)); font-size: 22px; line-height: 28px; font-weight: 500; }
      .headline > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; grid-column: 2; } slot[name=leading] { display: flex; grid-column: 1; } slot[name=trailing] { display: flex; justify-content: end; gap: 4px; grid-column: 3; }
      :host([large]) .headline { background: none; } :host([large]) .headline > span { opacity: 0; transition: opacity var(--tone-ms) linear; } :host([large][data-moved]) .headline { background: var(--motion-scaffold-top, var(--mat-sys-surface-container, #f3edf7)); } :host([large][data-moved]) .headline > span { opacity: 1; } .headline { transition: background-color var(--tone-ms) linear; }
      .large { display: none; margin: 0; padding: 8px 20px 20px; font-size: var(--motion-scaffold-title-size, 40px); line-height: 1.12; font-weight: 700; } :host([large]) .large { display: block; padding-block-start: calc(32px + env(safe-area-inset-top)); } :host([large][data-sides]) .large { padding-block-start: calc(72px + env(safe-area-inset-top)); }
      :host([large]) header { position: absolute; inset: 0 0 auto; pointer-events: none; } :host([large]) header slot::slotted(*) { pointer-events: auto; }
      .scroll { grid-row: 2; overflow: hidden auto; overscroll-behavior: contain; min-block-size: 0; outline: 0; scrollbar-width: thin; scroll-padding-block-end: calc(var(--end) + 12px); } motion-refresh { min-block-size: 100%; }
      .page { box-sizing: border-box; padding: var(--motion-scaffold-padding, 0 16px); } .scroll::after { content: ''; display: block; block-size: calc(var(--end) + 8px); }
      :host([column]) motion-refresh { block-size: calc(100% - var(--end) - 8px); min-block-size: 0; } :host([column]) .page { display: flex; flex-direction: column; block-size: 100%; }
      .fab { position: absolute; z-index: 3; inset: auto 16px calc(16px + max(var(--end), env(safe-area-inset-bottom))) auto; transition: inset-block-end var(--arrive-ms) var(--arrive-ease); } :host(:dir(rtl)) .fab { inset-inline: 16px auto; right: auto; left: 16px; } :host([fab=start]) .fab { inset-inline-end: auto; inset-inline-start: 16px; }`);
    this.$('.scroll').addEventListener('scroll', () => this.#scrolled(), { passive: true });
    this.$('motion-bottom-bar').addEventListener('clearance', event => { event.stopPropagation(); this.#room(); });
    this.$('slot[name=bottom]').addEventListener('slotchange', () => this.#sync());
    this.$('motion-refresh').addEventListener('refresh', event => { if (!this.hasAttribute('refreshable')) event.stopPropagation(); });
    this.$('motion-refresh').addEventListener('touchstart', event => { if (!this.hasAttribute('refreshable')) event.stopImmediatePropagation(); }, { capture: true });
  }
  connectedCallback() { super.connectedCallback(); this.#observer.observe(this, { childList: true }); this.#sync(); }
  disconnectedCallback() { super.disconnectedCallback(); this.#observer.disconnect(); }
  attributeChangedCallback() { if (this.isConnected) this.#sync(); }
  /** What scrolls. */
  get scroller() { return this.$('.scroll'); }
  refresh() { return this.$('motion-refresh').refresh(); }
  #sync() {
    const has = name => [...this.children].some(child => child.slot === name);
    this.$('.headline > span').textContent = this.$('.large').textContent = this.headline;
    this.toggleAttribute('data-sides', has('leading') || has('trailing'));
    this.$('header').hidden = !this.headline && !has('top') && !has('leading') && !has('trailing');
    this.$('motion-refresh').refreshing = this.refreshing;
    const bar = this.$('motion-bottom-bar');
    bar.hidden = !has('bottom'); bar.away = this.barHidden;
    this.#room();
  }
  #room() { const bar = this.$('motion-bottom-bar'); this.style.setProperty('--clear', `${bar.hidden ? 0 : bar.clearance}px`); }
  #scrolled() {
    const at = this.$('.scroll').scrollTop, by = at - this.#last;
    this.toggleAttribute('data-moved', at > 44);
    if (Math.abs(by) < 8) return;
    this.#last = at;
    if (this.hasAttribute('hide-on-scroll')) this.barHidden = by > 0 && at > 64;
  }
}
MotionScaffold.reflect({ headline: String, barHidden: Boolean, refreshing: Boolean });
defineMotion('motion-scaffold', MotionScaffold);
