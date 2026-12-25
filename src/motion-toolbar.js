import { MotionElement, MotionTimeline, clamp, cubicBezier, defineMotion, lerp, motionIsLively, motionLevel, smooth } from './motion-core.js';
import { neck, pill } from './motion-face.js';

const emergence = cubicBezier(.25, 0, .31, 1);

/** The element that scrolls around `host`: the nearest one, or the window. */
function scrollerOf(host) {
  for (let at = host.parentElement ?? host.getRootNode().host; at; at = at.parentElement ?? at.getRootNode().host) {
    if (/auto|scroll/.test(getComputedStyle(at).overflowY) && at.scrollHeight > at.clientHeight + 1) return at === document.scrollingElement || at === document.body ? window : at;
  }
  return window;
}

/**
 * A floating bar of actions, drawn as one body. `slot="fab"` holds a button that buds off its end;
 * `slot="panel"` holds something the bar swells up into while `open`, taking the button back in.
 * `slot="leading"` and `slot="trailing"` fold away while `collapsed`; with a fab the whole bar does.
 *
 * `vibrant` tints it, `fixed` floats it over the page and `hide-on-scroll` sends it off while reading.
 */
export class MotionToolbar extends MotionElement {
  static observedAttributes = ['collapsed', 'open', 'aria-label'];
  #timeline; #split; #grow; #arrive; #fold; #ready = false; #size = new ResizeObserver(() => this.#paint()); #scroller = null; #last = 0;
  constructor() {
    super(`<div class="body" aria-hidden="true" part="body"></div><div class="panel" part="panel"><slot name="panel"></slot></div>
      <div class="row motion-text" role="toolbar" part="bar"><span class="side"><span><slot name="leading"></slot></span></span><slot></slot><span class="side"><span><slot name="trailing"></slot></span></span></div><div class="fab"><slot name="fab"></slot></div>`, `
      :host { --bar: var(--motion-toolbar-background, var(--mat-sys-surface-container, #f3edf7)); --ink: var(--motion-toolbar-color, var(--mat-sys-on-surface, #1d1b20)); --act: var(--motion-toolbar-fab-background, var(--mat-sys-primary-container, #eaddff)); --act-ink: var(--motion-toolbar-fab-color, var(--mat-sys-on-primary-container, #21005d));
        position: relative; display: inline-block; block-size: 64px; vertical-align: middle; color: var(--ink); max-inline-size: 100%; transition: translate var(--arrive-ms) var(--arrive-ease); }
      :host([vibrant]) { --bar: var(--motion-toolbar-background, var(--mat-sys-primary-container, #eaddff)); --ink: var(--motion-toolbar-color, var(--mat-sys-on-primary-container, #21005d)); --act: var(--motion-toolbar-fab-background, var(--mat-sys-tertiary-container, #ffd8e4)); --act-ink: var(--motion-toolbar-fab-color, var(--mat-sys-on-tertiary-container, #31111d)); }
      :host([fixed]) { position: fixed; z-index: 20; inset: auto auto calc(16px + env(safe-area-inset-bottom)) 50%; transform: translateX(-50%); }
      :host([fixed]:dir(rtl)) { inset: auto 50% calc(16px + env(safe-area-inset-bottom)) auto; transform: translateX(50%); }
      :host([away]) { translate: 0 calc(100% + 40px); }
      .body { position: absolute; inset: auto 0 0; backdrop-filter: blur(20px); }
      .row { --motion-button-background: transparent; --motion-button-color: currentColor; position: absolute; inset-block-end: 0; inset-inline-start: 0; inline-size: max-content; block-size: 64px; display: flex; align-items: center; gap: 4px; padding: 0 8px; }
      .side { display: inline-grid; grid-template-columns: 1fr; transition: grid-template-columns var(--room-ms) var(--room-ease), opacity var(--room-ms) ease, margin var(--room-ms) var(--room-ease); } .side > span { overflow: hidden; min-inline-size: 0; display: flex; gap: 4px; align-items: center; }
      .side[data-empty] { display: none; } .side[data-shut] { grid-template-columns: 0fr; opacity: 0; margin-inline: -2px; }
      .fab { --motion-button-background: transparent; --motion-button-color: var(--act-ink); position: absolute; inset-block-end: 0; inset-inline-end: 0; inline-size: 64px; block-size: 64px; display: grid; place-items: center; color: var(--act-ink); }
      .panel { position: absolute; inset: auto 0 64px; overflow: hidden; transform-origin: 50% 0; }
      @media (forced-colors: active) { .body { border: 1px solid CanvasText; } }`);
    this.shadowRoot.addEventListener('slotchange', () => this.#paint());
  }
  connectedCallback() {
    this.#timeline = new MotionTimeline(() => this.#paint());
    const open = Number(this.open);
    this.#split = this.#timeline.track(1 - open); this.#grow = this.#timeline.track(open); this.#arrive = this.#timeline.track(open); this.#fold = this.#timeline.track(Number(this.collapsed));
    super.connectedCallback();
    this.$('.row').setAttribute('aria-label', this.getAttribute('aria-label') || 'Actions');
    this.#size.observe(this.$('.row')); this.#size.observe(this.$('.panel'));
    if (this.hasAttribute('hide-on-scroll')) queueMicrotask(() => { this.#scroller = scrollerOf(this); this.#scroller.addEventListener('scroll', this.#scrolled, { passive: true }); });
    this.#paint();
  }
  disconnectedCallback() { super.disconnectedCallback(); this.#size.disconnect(); this.#timeline.dispose(); this.#timeline = null; this.#scroller?.removeEventListener('scroll', this.#scrolled); }
  attributeChangedCallback(name, before, after) {
    if (name === 'aria-label') { this.$('.row').setAttribute('aria-label', after || 'Actions'); return; }
    if (this.#timeline && (before === null) !== (after === null)) this.#go();
  }
  #scrolled = () => {
    const at = this.#scroller === window ? scrollY : this.#scroller.scrollTop, by = at - this.#last;
    if (Math.abs(by) < 8) return;
    this.#last = at;
    this.toggleAttribute('away', by > 0 && at > 40 && !this.open && !this.matches(':focus-within'));
  };
  #go() {
    const level = motionLevel(this), open = Number(this.open), fold = Number(this.collapsed);
    if (level === 'none') { this.#split.snap(1 - open); this.#grow.snap(open); this.#arrive.snap(open); this.#fold.snap(fold); }
    else {
      const duration = level === 'low' ? 190 : open ? (level === 'high' ? 575 : 510) : level === 'high' ? 545 : 465;
      if (this.#split.target !== 1 - open) this.#split.tween(1 - open, duration * Math.abs(this.#split.value - (1 - open)), open ? cubicBezier(.22, .46, .54, .79) : t => t);
      this.#grow.spring(open, level === 'low' ? { dampingRatio: 1, stiffness: 420 } : { dampingRatio: (level === 'high' ? .68 : .74) + .1 * open, stiffness: level === 'high' ? 380 : 400 });
      this.#arrive.spring(open, open && motionIsLively(level) ? { dampingRatio: level === 'high' ? .48 : .56, stiffness: 300 } : { dampingRatio: 1, stiffness: 520 });
      this.#fold.spring(fold, level === 'high' ? { dampingRatio: .7, stiffness: 380 } : { dampingRatio: level === 'low' ? 1 : .82, stiffness: 420 });
    }
    this.#paint();
  }
  #paint() {
    if (!this.#timeline) return;
    const slotted = name => this.$(`slot[name=${name}]`).assignedElements();
    const fab = slotted('fab').length > 0, panel = slotted('panel').length > 0, row = this.$('.row'), hold = this.$('.fab'), rtl = this.matches(':dir(rtl)'), level = this.level;
    this.shadowRoot.querySelectorAll('.side').forEach((side, i) => {
      side.toggleAttribute('data-empty', !slotted(i ? 'trailing' : 'leading').length);
      side.toggleAttribute('data-shut', this.collapsed && !fab); side.inert = this.collapsed && !fab;
    });
    hold.hidden = !fab;
    const high = 64, natural = row.offsetWidth, fold = fab ? this.#fold.value : 0, grow = panel ? this.#grow.value : 0, open = clamp(grow);
    // Swelling into the panel takes the button back in at once.
    const split = fab ? this.#split.value * (1 - smooth(open / .15)) : 0, out = fab ? emergence(clamp(split)) : 0;
    const bar = Math.max(0, natural * (1 - fold)), gap = 8 * (1 - clamp(fold)), side = high + 16 * clamp(fold, 0, 1.2);
    const width = Math.max(high, bar + (side + gap) * out);
    this.style.inlineSize = `${width}px`;
    const panelBox = this.$('.panel'), rise = panel ? panelBox.firstElementChild.assignedElements().reduce((sum, element) => sum + element.offsetHeight, 0) * open : 0, over = rise * clamp(grow - 1, 0, .2);
    const total = high + rise + over + 20, y = total - high;
    const dome = Math.min(18 * Math.sin(Math.PI * smooth(open)), rise / 2), left = 0;
    let path = '';
    if (bar > 1) {
      const top = y - rise - over + dome + over * .45, r = Math.min(32, bar / 2), full = total - top;
      if (rise > .5 && dome - over * .55 > .1) {
        const middle = bar / 2, reach = middle - r, peak = y - rise - over, f = v => v.toFixed(2);
        path = `M${f(left)} ${f(top + r)}A${r} ${r} 0 0 1 ${f(r)} ${f(top)}C${f(r + reach * .4)} ${f(top)} ${f(middle - reach * .45)} ${f(peak)} ${f(middle)} ${f(peak)}C${f(middle + reach * .45)} ${f(peak)} ${f(bar - r - reach * .4)} ${f(top)} ${f(bar - r)} ${f(top)}A${r} ${r} 0 0 1 ${f(bar)} ${f(top + r)}V${f(total - r)}A${r} ${r} 0 0 1 ${f(bar - r)} ${f(total)}H${f(r)}A${r} ${r} 0 0 1 0 ${f(total - r)}Z`;
      } else path = pill(left, top, bar, full, r);
    }
    if (fab && out > .001) {
      const swell = smooth(split / .34) * (1 - smooth((split - .37) / .23)), size = lerp(high * (1 - .1 * swell), side, clamp(split));
      const button = { x: width - size, y: total - side + (side - size) / 2, width: size, height: size };
      const base = { x: 0, y, width: bar, height: high };
      path += pill(button.x, button.y, size, size, size / 2) + (bar > high ? neck(base, button, true) : '');
    }
    const flip = rtl ? `scaleX(-1)` : '', tint = 1 - (1 - clamp(split / .62)) ** 2, edge = bar, soft = 40 * (1 - smooth((split - .36) / .53)) + 2;
    const glassy = color => `color-mix(in srgb, ${color} 88%, transparent)`;
    Object.assign(this.$('.body').style, {
      height: `${total}px`, clipPath: `path('${path}')`, transform: flip,
      background: fab ? `linear-gradient(90deg, ${glassy('var(--bar)')} ${edge - soft}px, ${glassy(`color-mix(in oklab, var(--bar), var(--act) ${tint * 100}%)`)} ${edge + soft}px)` : glassy('var(--bar)'),
    });
    const away = clamp(fold * 2);
    Object.assign(row.style, { opacity: 1 - away, filter: away > .02 && away < 1 ? `blur(${away * 6}px)` : '', visibility: away >= 1 ? 'hidden' : '', inlineSize: '' });
    const shown = smooth((split - .51) / .31), blur = (level === 'high' ? 4 : level === 'medium' ? 2 : 0) * (1 - shown) ** 2;
    Object.assign(hold.style, { opacity: shown, visibility: shown ? '' : 'hidden', filter: blur > .05 ? `blur(${blur}px)` : '', inlineSize: `${side}px`, blockSize: `${side}px` });
    const arrive = this.#arrive.value, far = 1 - arrive, strength = { none: 0, low: .4, medium: .8, high: 1 }[level], fog = (1 - smooth(arrive / .9)) * 14;
    panelBox.inert = !this.open;
    Object.assign(panelBox.style, {
      visibility: panel && (this.open || grow > .01) ? '' : 'hidden', inlineSize: `${bar}px`, blockSize: `${rise}px`, opacity: smooth(arrive / .7),
      transform: `translateY(${far * rise * .3 * strength}px) scale(${1 - far * .12 * strength},${1 - far * .2 * strength})`, filter: motionIsLively(level) && fog > .5 ? `blur(${fog}px)` : '',
      borderRadius: '32px 32px 0 0',
    });
    this.#ready = true;
  }
}
MotionToolbar.reflect({ open: Boolean, collapsed: Boolean, vibrant: Boolean });
defineMotion('motion-toolbar', MotionToolbar);

/** The page fading and blurring away toward an edge, so a floating bar or a title stays readable. `edge` is `bottom` or `top`. */
export class MotionContrast extends MotionElement {
  constructor() {
    super('<span></span><span></span><span></span>', `
      :host { position: fixed; inset: auto 0 0; block-size: var(--motion-contrast-size, 140px); z-index: 10; pointer-events: none; --way: to bottom; }
      :host([edge=top]) { inset: 0 0 auto; --way: to top; }
      span { position: absolute; inset: 0; mask-image: linear-gradient(var(--way), transparent var(--from), #000 var(--to)); }
      span:nth-child(1) { --from: 0%; --to: 65%; backdrop-filter: blur(4px); }
      span:nth-child(2) { --from: 25%; --to: 85%; backdrop-filter: blur(10px); }
      span:nth-child(3) { --from: 0%; --to: 60%; background: linear-gradient(var(--way), transparent, color-mix(in srgb, var(--mat-sys-surface, #fef7ff) 34%, transparent) 45%, color-mix(in srgb, var(--mat-sys-surface, #fef7ff) 92%, transparent)); }
      :host([no-blur]) span { backdrop-filter: none; }`);
    this.ariaHidden = 'true';
  }
}
defineMotion('motion-contrast', MotionContrast);
