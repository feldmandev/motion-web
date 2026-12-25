import { MotionElement, MotionTimeline, clamp, defineMotion, lerp, motionIsLively, motionLevel, smooth, visualStyle } from './motion-core.js';
import { MenuSurface, menuSurfaceMarkup, menuSurfaceStyles } from './motion-menu-surface.js';
import { MorphBox } from './motion-overlay.js';

const named = host => host.getAttribute('for') && (host.getRootNode().getElementById?.(host.getAttribute('for')) ?? document.getElementById(host.getAttribute('for'))) || null;

/**
 * Turns one element of a page into another, in the page: put it where it should end up, and it grows
 * there out of `for` (or `showFrom(element)`) and folds back into it. The page stays usable around it;
 * for something that asks for an answer use `motion-dialog`. Dispatches `open`, `close` and `closed`.
 */
export class MotionMorph extends MotionElement {
  static observedAttributes = ['open', 'for'];
  #box; #source = null; #for = null; #on = false; #ready = false; #focus = null;
  #pressed = event => { event.preventDefault(); this.open = !this.open; };
  constructor() {
    super('<div class="shell motion-text" part="surface"><div class="copy" aria-hidden="true" inert></div><div class="content"><slot></slot></div></div>', `
      :host { display: block; position: relative; z-index: var(--motion-morph-z, 10); color: var(--mat-sys-on-surface, #1d1b20); } :host(:not([data-on])) { display: none; }
      .shell { --tone: color-mix(in srgb, var(--mat-sys-surface-container-low, #f7f2fa) 92%, var(--mat-sys-surface-tint, var(--mat-sys-primary, #65558f))); --fill: color-mix(in srgb, var(--motion-morph-background, var(--tone)) 92%, transparent); position: relative; overflow: hidden; border-radius: var(--motion-morph-radius, 28px); background: var(--fill); backdrop-filter: blur(32px); box-shadow: 0 8px 28px rgb(0 0 0 / calc(.18 * var(--lift, 1))); }
      :host([flat]) .shell { box-shadow: none; } .copy { position: absolute; left: 50%; top: 50%; translate: -50% -50%; pointer-events: none; } .content { padding: var(--motion-morph-padding, 20px); }`);
    this.#box = new MorphBox({ shell: this.$('.shell'), content: this.$('.content'), copy: this.$('.copy') });
    this.addEventListener('keydown', event => { if (event.key === 'Escape' && this.open) { event.stopPropagation(); this.open = false; } });
  }
  connectedCallback() { super.connectedCallback(); this.#ready = true; this.#attach(); if (!this.#for) queueMicrotask(() => this.#attach()); if (this.open) this.#go(true); }
  disconnectedCallback() { super.disconnectedCallback(); this.#ready = false; this.#for?.removeEventListener('click', this.#pressed); this.#for = null; this.#box.dispose(); this.#on = false; }
  attributeChangedCallback(name, before, after) { if (!this.#ready) return; if (name === 'for') this.#attach(); else if ((before === null) !== (after === null)) this.#go(after !== null); }
  showFrom(source) { this.#source = source; this.open = true; }
  close() { this.open = false; }
  #attach() {
    this.#for?.removeEventListener('click', this.#pressed);
    this.#for = named(this); this.#for?.addEventListener('click', this.#pressed); this.#for?.setAttribute('aria-expanded', String(this.open));
  }
  async #go(open) {
    if (open === this.#on) return;
    this.#on = open;
    const level = motionLevel(this), source = this.#source ?? this.#for;
    this.#for?.setAttribute('aria-expanded', String(open));
    this.emit(open ? 'open' : 'close');
    if (open) {
      this.#focus = this.getRootNode().activeElement;
      this.toggleAttribute('data-on', true);
      if (!source || level === 'low') { if (level !== 'none') this.animate({ opacity: [0, 1] }, 140); return; }
      if (!this.#box.active) this.#hold();
      if (await this.#box.open(source, level)) this.#hold(false);
      return;
    }
    if (this.contains(document.activeElement)) (source ?? this.#focus)?.focus?.({ preventScroll: true });
    if (this.#box.active) { this.#hold(); if (!await this.#box.close(level)) return; } else if (level === 'low') await this.animate({ opacity: [1, 0] }, 120).finished.catch(() => {});
    if (this.#on) return;
    this.#hold(false); this.toggleAttribute('data-on', false); this.#source = null;
    this.emit('closed');
  }
  /** The surface leaves the flow while it moves, so the element keeps its room. */
  #hold(on = true) { if (on) { const { offsetWidth, offsetHeight } = this; this.style.width = `${offsetWidth}px`; this.style.height = `${offsetHeight}px`; } else this.style.width = this.style.height = ''; }
}
MotionMorph.reflect({ open: Boolean });
defineMotion('motion-morph', MotionMorph);

/**
 * Anything at all in a menu's surface, opened from `for`. `animation` is `morph` (default), `transform` or
 * `standard`. Dispatches `open`, `close` and `closed`; an element inside with `data-close` closes it.
 */
export class MotionPopup extends MotionElement {
  static observedAttributes = ['open', 'for'];
  #surface; #for = null; #ready = false;
  #size = new ResizeObserver(() => { if (this.open) this.#surface.place(); });
  // The focus may still be on what opened it.
  #escape = event => { if (event.key === 'Escape' && !event.defaultPrevented) { event.preventDefault(); this.open = false; } };
  #pressed = event => { event.preventDefault(); this.open = !this.open; };
  constructor() {
    super(menuSurfaceMarkup('<div class="panel"><div class="in"><slot></slot></div></div>'), `${menuSurfaceStyles} :host { display: contents; } .panel { padding: var(--motion-popup-padding, 16px); } .in { min-inline-size: var(--motion-popup-min-width, 208px); }`);
    this.#surface = new MenuSurface(this, this.shadowRoot);
    this.#surface.onDismiss = () => { this.open = false; };
    this.#surface.onClosed = () => { if (this.open) return; if (this.#surface.source !== this.#for) this.#surface.source = null; this.emit('closed'); };
    this.#surface.maxHeight = Infinity;
    const popup = this.$('.popup');
    popup.setAttribute('role', 'dialog');
    popup.addEventListener('keydown', event => { if (event.key === 'Escape') { event.stopPropagation(); this.open = false; } });
    this.addEventListener('click', event => { if (event.target.closest?.('[data-close]')) this.open = false; });
  }
  connectedCallback() { super.connectedCallback(); this.#ready = true; this.#attach(); if (!this.#for) queueMicrotask(() => { this.#attach(); if (this.open) this.#go(true); }); else if (this.open) this.#go(true); }
  disconnectedCallback() { super.disconnectedCallback(); this.#ready = false; this.#size.disconnect(); document.removeEventListener('keydown', this.#escape); this.#for?.removeEventListener('click', this.#pressed); this.#for = null; this.#surface.dispose(); }
  attributeChangedCallback(name, before, after) { if (!this.#ready) return; if (name === 'for') this.#attach(); else if ((before === null) !== (after === null)) this.#go(after !== null); }
  showFrom(source) { this.#surface.source = source; this.open = true; }
  close() { this.open = false; }
  #attach() {
    this.#for?.removeEventListener('click', this.#pressed);
    this.#for = named(this); this.#for?.addEventListener('click', this.#pressed);
    this.#for?.setAttribute('aria-haspopup', 'dialog'); this.#for?.setAttribute('aria-expanded', String(this.open));
  }
  #go(open) {
    const surface = this.#surface, mode = this.getAttribute('animation');
    this.#for?.setAttribute('aria-expanded', String(open));
    if (open) {
      surface.source ??= this.#for;
      if (!surface.source) return;
      surface.mode = ['transform', 'standard'].includes(mode) ? mode : 'morph'; surface.align = this.getAttribute('align') || 'auto';
      this.$('.popup').setAttribute('aria-label', this.getAttribute('aria-label') || surface.source.getAttribute('aria-label') || surface.source.textContent.trim());
      surface.open(); this.#size.observe(this.$('.in')); this.emit('open'); document.addEventListener('keydown', this.#escape);
      this.querySelector('[autofocus]')?.focus({ preventScroll: true });
    } else {
      if (!surface.isOpen) return;
      this.#size.disconnect(); document.removeEventListener('keydown', this.#escape); this.emit('close');
      if (this.contains(document.activeElement)) surface.source?.focus?.({ preventScroll: true });
      surface.close();
    }
  }
}
MotionPopup.reflect({ open: Boolean });
defineMotion('motion-popup', MotionPopup);

/** A panel in the page that unfolds the way a menu does, and moves what is below it. Dispatches `toggle`. */
export class MotionInlinePanel extends MotionElement {
  static observedAttributes = ['expanded', 'for'];
  #timeline; #open; #spring; #for = null;
  #pressed = () => { this.expanded = !this.expanded; };
  constructor() {
    super('<div class="clip" part="surface"><div class="in"><slot></slot></div></div>', `
      :host { display: block; } .clip { overflow: hidden; border-radius: var(--motion-panel-radius, 24px); background: var(--motion-panel-background, var(--mat-sys-surface-container-high, #ece6f0)); } .in { padding: var(--motion-panel-padding, 16px); display: flow-root; transform-origin: 0 0; }`);
  }
  connectedCallback() {
    this.#timeline = new MotionTimeline(() => this.#paint()); this.#open = this.#timeline.track(Number(this.expanded)); this.#spring = this.#timeline.track(0);
    super.connectedCallback(); this.#attach(); if (!this.#for) queueMicrotask(() => this.#attach()); this.#paint();
  }
  disconnectedCallback() { super.disconnectedCallback(); this.#timeline.dispose(); this.#timeline = null; this.#for?.removeEventListener('click', this.#pressed); this.#for = null; }
  attributeChangedCallback(name, before, after) {
    if (!this.#timeline) return;
    if (name === 'for') { this.#attach(); return; }
    if ((before === null) === (after === null)) return;
    const level = motionLevel(this), to = Number(this.expanded), left = Math.abs(to - this.#open.value);
    this.#for?.setAttribute('aria-expanded', String(this.expanded));
    if (level === 'none') this.#open.snap(to);
    else {
      this.#open.tween(to, (level === 'low' ? 160 : level === 'high' ? to ? 375 : 245 : to ? 315 : 215) * left, to ? t => t : undefined);
      if (to && motionIsLively(level) && visualStyle(this) !== 'simple') this.#spring.spring(0, { dampingRatio: level === 'high' ? .5 : .7, stiffness: 420, velocity: level === 'high' ? 1.1 : .7 });
    }
    this.emit('toggle', { expanded: this.expanded });
  }
  #attach() { this.#for?.removeEventListener('click', this.#pressed); this.#for = named(this); this.#for?.addEventListener('click', this.#pressed); this.#for?.setAttribute('aria-expanded', String(this.expanded)); }
  #paint() {
    if (!this.#timeline) return;
    const p = this.#open.value, clip = this.$('.clip'), inside = this.$('.in'), full = inside.offsetHeight, rest = p >= 1 && !this.#timeline.running;
    clip.hidden = p <= 0; inside.inert = !this.expanded;
    if (p <= 0) return;
    if (rest) { clip.style.cssText = inside.style.cssText = ''; return; }
    const grown = smooth(p / .88) * (1 + this.#spring.value * .4), radius = parseFloat(getComputedStyle(this).getPropertyValue('--motion-panel-radius')) || 24, height = Math.max(0, full * grown);
    const round = Math.min(height / 2, lerp(radius * 1.5, radius, smooth((p - .25) / .59))), soft = 12 * (1 - smooth((p - .35) / .65));
    clip.style.cssText = `block-size:${height.toFixed(2)}px;border-radius:${round.toFixed(2)}px`;
    inside.style.cssText = `opacity:${smooth((p - .12) / .38).toFixed(3)};filter:${soft > .4 && motionIsLively(motionLevel(this)) ? `blur(${soft.toFixed(1)}px)` : 'none'};scale:${clamp(1 + this.#spring.value * .1, .8, 1.2).toFixed(4)}`;
  }
}
MotionInlinePanel.reflect({ expanded: Boolean });
defineMotion('motion-inline-panel', MotionInlinePanel);
