// What `motion-dialog` and `motion-sheet` share: a modal layer whose surface can grow out of an element.
import { MotionElement, MotionTimeline, clamp, lerp, motionLevel, smooth, visualStyle } from './motion-core.js';
import { copyLook, look } from './motion-menu-surface.js';

/** Android's `motionExpandSpec`: x, y and size each on a spring of their own. */
function expandSprings(level, closing) {
  const spring = damping => ({ dampingRatio: level === 'low' ? Math.max(1, damping) : level === 'high' ? damping * .85 : damping, stiffness: closing ? 380 : 700 });
  return closing ? [spring(.9), spring(.87), spring(.9)] : [spring(1.1), spring(1.1), spring(1.3)];
}

/**
 * Turns one surface into another: `shell` starts as the source, with the source's place, size, corners,
 * fill and content, and ends as itself. Nothing is stretched. `content` keeps its final layout inside.
 */
export class MorphBox {
  #shell; #content; #copy; #timeline; #x; #y; #size; #from = null; #rest = null; #hidden = null; #run = 0; #source = null;
  /** Called every frame with how open it is, from 0 to 1. */
  onPaint = () => {};
  constructor({ shell, content, copy }) { this.#shell = shell; this.#content = content; this.#copy = copy; }
  get active() { return this.#from !== null; }

  async open(source, level) {
    const run = ++this.#run;
    this.#timeline ??= new MotionTimeline(() => this.#paint());
    if (!this.#from) {
      this.#x = this.#timeline.track(0); this.#y = this.#timeline.track(0); this.#size = this.#timeline.track(0);
      const box = this.#shell.getBoundingClientRect(), style = getComputedStyle(this.#shell);
      this.#rest = { box, radii: ['TopLeft', 'TopRight', 'BottomRight', 'BottomLeft'].map(c => parseFloat(style[`border${c}Radius`]) || 0) };
      this.#source = source;
      this.#from = look(source);
      const copy = copyLook(source);
      for (const node of [copy, ...copy.querySelectorAll('[id]')]) node.removeAttribute('id');
      copy.setAttribute('data-morph-copy', '');
      Object.assign(copy.style, { background: 'transparent', borderColor: 'transparent', boxShadow: 'none', margin: '0', position: 'static', inlineSize: '100%', blockSize: '100%', transform: 'none', opacity: '1' });
      this.#copy.replaceChildren(copy);
      const own = source.motionMorphSource?.();
      this.#hidden = (own?.hides ?? own?.element ?? source).animate({ opacity: [0, 0] }, { duration: 1, fill: 'forwards' });
      this.#paint();
    }
    if (level === 'none') { this.#end(); return true; }
    const [x, y, size] = expandSprings(level, false);
    const done = await Promise.all([this.#x.spring(1, x), this.#y.spring(1, y), this.#size.spring(1, size)]);
    if (run !== this.#run || done.includes(false)) return false;
    this.#settle();
    return true;
  }
  /** Folds back into the source, wherever it is by now. Resolves to false when it was opened again. */
  async close(level) {
    const run = ++this.#run;
    if (!this.#from) return true;
    if (level === 'none' || !this.#source.isConnected) { this.#end(); return true; }
    this.#rest.box = this.#settled ? this.#shell.getBoundingClientRect() : this.#rest.box;
    this.#settled = false;
    this.#paint();
    const [x, y, size] = expandSprings(level, true);
    const done = await Promise.all([this.#x.spring(0, x), this.#y.spring(0, y), this.#size.spring(0, size)]);
    if (run !== this.#run || done.includes(false)) return false;
    this.#end();
    return true;
  }
  dispose() { this.#run++; this.#end(); this.#timeline?.dispose(); this.#timeline = undefined; }

  #settled = false;
  #settle() { this.#settled = true; this.#shell.style.cssText = this.#content.style.cssText = ''; this.#copy.style.opacity = '0'; this.onPaint(1); }
  #end() { this.#settle(); this.#settled = false; this.#hidden?.cancel(); this.#hidden = null; this.#copy.replaceChildren(); this.#from = null; }
  #paint() {
    if (!this.#from || this.#settled) return;
    const element = this.#source.motionMorphSource?.().element ?? this.#source;
    const source = element.getBoundingClientRect(), { box, radii } = this.#rest;
    const s = this.#size.value, p = clamp(s), grown = smooth(p);
    const width = Math.max(1, lerp(source.width, box.width, s)), height = Math.max(1, lerp(source.height, box.height, s));
    const x = lerp(source.left + source.width / 2, box.left + box.width / 2, this.#x.value) - width / 2;
    const y = lerp(source.top + source.height / 2, box.top + box.height / 2, this.#y.value) - height / 2;
    const limit = Math.min(width, height) / 2, round = this.#from.radii.every(r => r >= Math.min(source.width, source.height) / 2 - .5);
    Object.assign(this.#shell.style, {
      position: 'fixed', left: '0', top: '0', margin: '0', minWidth: '0', maxWidth: 'none', maxHeight: 'none', overflow: 'hidden', transform: `translate(${x.toFixed(2)}px,${y.toFixed(2)}px)`, width: `${width.toFixed(2)}px`, height: `${height.toFixed(2)}px`,
      borderRadius: this.#from.radii.map((r, i) => `${clamp(lerp(round ? limit : r, radii[i], grown), 0, limit).toFixed(2)}px`).join(' '),
      background: p < 1 ? `color-mix(in oklab, ${this.#from.fill}, var(--fill) ${(grown * 100).toFixed(1)}%)` : '',
    });
    this.#shell.style.setProperty('--lift', grown.toFixed(3));
    const focus = smooth((p - .3) / .6), blur = 12 * (1 - focus);
    Object.assign(this.#content.style, {
      position: 'absolute', width: `${box.width}px`, height: `${box.height}px`, maxHeight: 'none', left: `${((width - box.width) / 2).toFixed(2)}px`, top: `${((height - box.height) / 2).toFixed(2)}px`,
      opacity: smooth((p - .22) / .45).toFixed(3), filter: blur > .4 ? `blur(${blur.toFixed(1)}px)` : '', transform: `scale(${(.92 + .08 * focus).toFixed(4)})`,
    });
    const leaving = smooth(p / .55);
    Object.assign(this.#copy.style, { width: `${source.width}px`, height: `${source.height}px`, opacity: (1 - smooth(p / .42)).toFixed(3), filter: leaving > .05 ? `blur(${(10 * leaving).toFixed(1)}px)` : '' });
    this.onPaint(p);
  }
}

export const overlayStyles = `
  :host { display: contents; }
  dialog {
    position: fixed; inset: 0; inline-size: 100%; block-size: 100%; max-inline-size: none; max-block-size: none; margin: 0; padding: 0; border: 0; background: none; color: var(--mat-sys-on-surface, #1d1b20);
    overflow: hidden; overscroll-behavior: contain; outline: 0;
  }
  dialog[open] { display: grid; }
  dialog::backdrop { background: none; }
  .scrim { position: fixed; inset: 0; background: rgb(0 0 0 / var(--scrim, .32)); opacity: 0; }
  .shell {
    --tone: color-mix(in srgb, var(--mat-sys-surface-container-low, #f7f2fa) 92%, var(--mat-sys-surface-tint, var(--mat-sys-primary, #65558f)));
    --fill: var(--motion-overlay-background, var(--tone));
    position: relative; box-sizing: border-box; background: var(--fill); overflow: hidden; display: flex; flex-direction: column; min-inline-size: 0;
    box-shadow: 0 12px 40px rgb(0 0 0 / calc(.18 * var(--lift, 1))), 0 2px 8px rgb(0 0 0 / calc(.1 * var(--lift, 1)));
  }
  @supports (backdrop-filter: blur(1px)) { dialog:not([data-opaque]) .shell { --fill: color-mix(in srgb, var(--motion-overlay-background, var(--tone)) 90%, transparent); backdrop-filter: blur(32px); } }
  .copy { position: absolute; left: 50%; top: 50%; translate: -50% -50%; pointer-events: none; }
  .content { display: flex; flex-direction: column; min-block-size: 0; box-sizing: border-box; }
  .body { overflow: auto; overscroll-behavior: contain; min-block-size: 0; scrollbar-width: thin; }
  @media (forced-colors: active) { .shell { border: 1px solid CanvasText; } }
`;

let touched = { x: innerWidth / 2, y: innerHeight / 2 };
addEventListener('pointerdown', event => { touched = { x: event.clientX, y: event.clientY }; }, { capture: true, passive: true });
/** Where the last press was: the scrim grows from there. */
export const lastTouch = () => touched;

/**
 * A modal layer. `show()` brings it in, `showFrom(element)` grows it out of an element, and `for="id"`
 * does that on a click. Dispatches `open`, `close` (it is leaving; `detail.reason`) and `closed`.
 */
export class MotionOverlay extends MotionElement {
  static overlayAttributes = ['open', 'for'];
  #dialog; #for = null; #reason = ''; #run = 0;
  timeline; open_; source = null; morph;

  constructor(content, styles, focus = '') {
    super(`<dialog ${focus} class="motion-text" part="dialog"><div class="scrim"></div><div class="shell" part="surface"><div class="copy" aria-hidden="true" inert></div><div class="content">${content}</div></div></dialog>`, overlayStyles + styles);
    this.#dialog = this.$('dialog');
    this.shell = this.$('.shell'); this.scrim = this.$('.scrim');
    this.morph = new MorphBox({ shell: this.shell, content: this.$('.content'), copy: this.$('.copy') });
    this.morph.onPaint = p => { if (this.source) this.shade(p); };
    this.#dialog.addEventListener('cancel', event => { event.preventDefault(); if (event.target === this.#dialog && !this.hasAttribute('persistent')) this.close('escape'); });
    this.#dialog.addEventListener('close', event => { if (event.target === this.#dialog && this.#shown) this.#gone(); });
    this.scrim.addEventListener('click', () => { if (!this.hasAttribute('persistent')) this.close('outside'); });
    this.#dialog.addEventListener('click', event => { if (event.target === this.#dialog && !this.hasAttribute('persistent')) this.close('outside'); });
  }
  connectedCallback() {
    super.connectedCallback();
    this.timeline = new MotionTimeline(() => this.paint());
    this.setup();
    this.#attach();
    if (this.hasAttribute('open')) queueMicrotask(() => this.show());
  }
  disconnectedCallback() {
    super.disconnectedCallback();
    this.#for?.removeEventListener('click', this.#pressed);
    this.#run++;
    this.morph.dispose();
    this.timeline.dispose();
    this.#shown = false;
    if (this.#dialog.open) this.#dialog.close();
  }
  attributeChangedCallback(name, before, after) {
    if (!this.isConnected || !this.timeline) return;
    if (name === 'open' && (before === null) !== (after === null)) { if (after === null) this.close(''); else this.show(); }
    if (name === 'for') this.#attach();
  }
  #pressed = event => { event.preventDefault(); this.showFrom(event.currentTarget); };
  #attach() {
    this.#for?.removeEventListener('click', this.#pressed);
    this.#for = this.getAttribute('for') && this.getRootNode().getElementById?.(this.getAttribute('for')) || null;
    this.#for?.addEventListener('click', this.#pressed);
    this.#for?.setAttribute('aria-haspopup', 'dialog');
  }

  #shown = false;
  get open() { return this.#shown; }
  set open(value) { if (value) this.show(); else this.close(''); }
  showFrom(source) { this.show(source); }
  async show(source = null) {
    if (this.#shown || !this.isConnected) return;
    this.#shown = true;
    const run = ++this.#run, level = motionLevel(this);
    if (!this.#dialog.open) { this.source = source && level !== 'low' ? source : null; this.#dialog.toggleAttribute('data-opaque', visualStyle(this) === 'simple'); this.#dialog.showModal(); if (this.#dialog.hasAttribute('tabindex')) this.#dialog.focus({ preventScroll: true }); }
    this.toggleAttribute('open', true);
    this.#dialog.setAttribute('aria-label', this.name());
    this.emit('open');
    if (this.source) await this.morph.open(this.source, level); else await this.arrive(level);
    if (run === this.#run) this.shade(1);
  }
  /** Closes it. Resolves once it is gone, to what `closed` reports. */
  async close(reason = '') {
    if (!this.#shown) return;
    if (!this.emit('close', { reason }, { cancelable: true })) { this.toggleAttribute('open', true); return; }
    this.#shown = false; this.#reason = reason;
    this.toggleAttribute('open', false);
    const run = ++this.#run, level = motionLevel(this);
    const left = this.source ? await this.morph.close(level) : await this.leave(level);
    if (!left || run !== this.#run) return;
    this.#gone();
  }
  #gone() {
    this.#shown = false;
    this.toggleAttribute('open', false);
    this.morph.dispose();
    if (this.#dialog.open) this.#dialog.close();
    this.source = null;
    this.emit('closed', { reason: this.#reason });
  }
  shade(p) { this.scrim.style.opacity = String(clamp(p)); }
}
