import { MotionElement, MotionTimeline, asSpring, clamp, defineMotion, haptic, lerp, motionIsLively, motionLevel, popSpring } from './motion-core.js';
import { faceStyles, floatingFill } from './motion-face.js';
import { lightOf, setLight } from './motion-glass.js';
import './motion-loading.js';

/** Keeps `ariaLabel`, `disabled` and the like on the button inside. */
const named = (host, button, fallback) => button.setAttribute('aria-label', host.getAttribute('aria-label') || fallback);

/**
 * The way back: a round 48px button whose arrow follows the reading direction. It goes back in the
 * browser's history unless its click is prevented. `href` is where to go when there is no way back.
 */
export class MotionBackButton extends MotionElement {
  static observedAttributes = ['aria-label', 'disabled', 'icon'];
  constructor() {
    super('<button class="press" type="button" part="button"><span class="face glass"></span><span class="symbol" aria-hidden="true"></span></button>', `
      ${faceStyles}
      :host { display: inline-flex; --glass-fill: var(--motion-back-background, transparent); --glass-ink: var(--motion-back-color, var(--mat-sys-on-surface, #1d1b20)); }
      .press { inline-size: 48px; block-size: 48px; border-radius: 24px; --tall: 48; }
      .press:active .face { --glass-fill: color-mix(in srgb, var(--glass-ink) 12%, transparent); background-color: var(--glass-fill); }
      .symbol { transition: translate var(--press-ms) var(--press-ease); }
      .press:active .symbol { translate: calc(var(--lively) * -3px) 0; }
      :host(:dir(rtl)) .symbol { scale: -1 1; } :host(:dir(rtl)) .press:active .symbol { translate: calc(var(--lively) * 3px) 0; }
      :host([disabled]) { opacity: .38; }`);
    this.addEventListener('click', event => queueMicrotask(() => {
      if (event.defaultPrevented || this.disabled) return;
      if (globalThis.navigation ? globalThis.navigation.canGoBack : history.length > 1) history.back();
      else if (this.href) location.assign(this.href);
    }));
  }
  connectedCallback() { super.connectedCallback(); this.attributeChangedCallback(); }
  attributeChangedCallback() {
    named(this, this.$('button'), 'Back');
    this.$('button').disabled = this.disabled;
    this.$('.symbol').textContent = this.icon || 'arrow_back';
  }
  focus(options) { this.$('button').focus(options); }
}
MotionBackButton.reflect({ disabled: Boolean, href: String, icon: String });
defineMotion('motion-back-button', MotionBackButton);

/**
 * The page's one big action, floating over it: a tinted pill the page blurs through. `emphasis` is
 * `main`, `solid` or `quiet`. Set `progress` to `working` and it closes into a circle around a loading
 * shape; `done` pops a check and `''` opens it again.
 */
export class MotionFloatingAction extends MotionElement {
  static formAssociated = true;
  static observedAttributes = ['label', 'icon', 'caption', 'emphasis', 'progress', 'disabled', 'aria-label'];
  #timeline; #closed; #check; #full = 0; #internals = this.attachInternals();
  constructor() {
    super(`<button class="press motion-text" type="button" part="button"><span class="face glass"></span><span class="words"><span class="symbol" aria-hidden="true"></span><span class="lines"><b></b><small></small></span></span>
      <motion-loading hidden aria-hidden="true"></motion-loading><span class="symbol check" aria-hidden="true" hidden>check</span></button>`, `
      ${faceStyles}
      :host { display: inline-flex; justify-content: center; vertical-align: middle; --high: 72px; --tint: var(--motion-action-background, light-dark(var(--mat-sys-primary-container, #eaddff), var(--mat-sys-primary, #d0bcff))); }
      :host([fixed]) { position: fixed; inset: auto 16px calc(16px + env(safe-area-inset-bottom)); z-index: 15; pointer-events: none; }
      .press { pointer-events: auto; block-size: var(--high); max-inline-size: 100%; border-radius: calc(var(--high) / 2); --tall: 72; --glass: .68; --glass-ink: var(--motion-action-color, var(--mat-sys-on-surface, #1d1b20)); --glass-fill: ${floatingFill('var(--tint)')}; }
      .face { backdrop-filter: blur(24px); box-shadow: 0 4px 18px rgb(0 0 0 / .1); }
      .words { display: flex; align-items: center; justify-content: center; gap: 12px; padding-inline: 28px; min-inline-size: 0; white-space: nowrap; --symbol-size: 28px; --symbol-fill: 1; }
      .lines { display: grid; justify-items: center; min-inline-size: 0; } b, small { overflow: hidden; text-overflow: ellipsis; max-inline-size: 100%; } b { font-size: 22px; line-height: 28px; font-weight: 700; } small { font-size: 12px; line-height: 16px; } small:empty { display: none; }
      :host([emphasis=quiet]) { --high: 52px; } :host([emphasis=quiet]) .press { --tall: 52; --glass: .46; --glass-fill: ${floatingFill('var(--mat-sys-on-surface, #1d1b20)', .08, .6)}; } :host([emphasis=quiet]) .words { --symbol-size: 22px; } :host([emphasis=quiet]) b { font-size: 16px; line-height: 24px; font-weight: 700; }
      :host([emphasis=solid]) .press, .press[data-done] { --glass-fill: var(--motion-action-background, var(--mat-sys-primary, #65558f)); --glass-ink: var(--motion-action-color, var(--mat-sys-on-primary, #fff)); }
      .press[data-off] { --glass-fill: ${floatingFill('var(--mat-sys-on-surface, #1d1b20)', .08, .6)} !important; color: color-mix(in srgb, var(--mat-sys-on-surface, #1d1b20) 45%, transparent); }
      motion-loading, .check { position: absolute !important; inset: 0; margin: auto; } motion-loading { --motion-loading-size: calc(var(--high) * .72); inline-size: var(--motion-loading-size); block-size: var(--motion-loading-size); --motion-loading-color: var(--mat-sys-primary, #65558f); }
      :host([emphasis=solid]) motion-loading { --motion-loading-color: var(--glass-ink); }
      .check { --symbol-size: calc(var(--high) * .56); --symbol-weight: 600; }
      @supports not (backdrop-filter: blur(1px)) { .press { --glass-fill: color-mix(in srgb, var(--tint) 42%, var(--mat-sys-surface, #fef7ff)); } }`);
    this.$('button').addEventListener('click', event => {
      if (this.progress) { event.stopImmediatePropagation(); return; }
      if (this.getAttribute('type') === 'submit') this.#internals.form?.requestSubmit();
    });
  }
  connectedCallback() {
    this.#timeline = new MotionTimeline(() => this.#paint());
    this.#closed = this.#timeline.track(Number(Boolean(this.progress))); this.#check = this.#timeline.track(Number(this.progress === 'done'));
    super.connectedCallback();
    this.#sync();
  }
  disconnectedCallback() { super.disconnectedCallback(); this.#timeline.dispose(); this.#timeline = null; }
  attributeChangedCallback(name, before, after) { if (this.#timeline && before !== after) this.#sync(name === 'progress'); }
  focus(options) { this.$('button').focus(options); }
  #sync(moved) {
    const button = this.$('button'), level = motionLevel(this), busy = Boolean(this.progress), done = this.progress === 'done';
    this.$('.words .symbol').textContent = this.icon; this.$('b').textContent = this.label; this.$('small').textContent = this.caption;
    named(this, button, [this.label, this.caption].filter(Boolean).join(', '));
    button.disabled = this.disabled && !busy;
    button.toggleAttribute('data-off', button.disabled); button.toggleAttribute('data-done', done);
    button.setAttribute('aria-busy', String(this.progress === 'working'));
    setLight(this.$('.face'), lightOf(this.label));
    if (moved) {
      if (done) haptic(this, [10, 40, 16]);
      if (busy && !this.#closed.value) { this.#full = button.offsetWidth; this.style.inlineSize = `${this.offsetWidth}px`; }
      const go = (track, on, spring) => level === 'none' ? track.snap(Number(on)) : level === 'low' ? track.tween(Number(on), 180) : track.spring(Number(on), spring);
      go(this.#closed, busy, { dampingRatio: level === 'high' ? .72 : .9, stiffness: 380 });
      if (motionIsLively(level)) this.#check.spring(Number(done), { dampingRatio: .42, stiffness: 420 }); else this.#check.snap(Number(done));
    }
    this.#paint();
  }
  #paint() {
    const button = this.$('button'), closed = this.#closed.value, check = this.#check.value, words = this.$('.words'), high = button.offsetHeight;
    const resting = closed <= .002 && !this.progress;
    if (resting) { button.style.inlineSize = this.style.inlineSize = ''; words.style.cssText = ''; }
    else {
      this.#full ||= high * 3;
      button.style.inlineSize = `${Math.max(high, lerp(this.#full, high, closed))}px`;
      const out = clamp(closed * 1.8);
      words.style.cssText = `position:absolute;opacity:${1 - out};filter:blur(${out * 10}px)`;
    }
    const loading = this.$('motion-loading'), tick = this.$('.check'), on = clamp((closed - .3) / .7) * clamp(1 - check);
    loading.hidden = on <= .02; loading.style.opacity = on; loading.style.scale = on;
    tick.hidden = check <= .02; tick.style.scale = check; tick.style.rotate = `${(1 - check) * -60}deg`;
    button.style.scale = String(1 + .14 * check * Math.max(0, 2 - check) * Number(check > 0));
  }
}
MotionFloatingAction.reflect({ label: String, icon: String, caption: String, emphasis: String, progress: String, disabled: Boolean });
defineMotion('motion-floating-action', MotionFloatingAction);

let goo = 0;
/** The `<motion-menu-item>`s of a control that shows them as buttons of its own. */
export const actionsOf = host => [...host.querySelectorAll(':scope > motion-menu-item')].filter(item => !item.hidden);
/** Lets a click reach the item itself, then says which one it was. */
export function choose(host, item, detail) {
  const click = new MouseEvent('click', { bubbles: false, cancelable: true });
  if (item.dispatchEvent(click) && item.href) location.assign(item.href);
  host.emit('select', { item, value: item.value || item.text, ...detail });
}

/**
 * A round button that pours its actions out like drops: one to four `<motion-menu-item>`s, upward or
 * toward `direction="side"`. Dispatches `toggle` and `select` (`{item, value}`).
 */
export class MotionLiquidActions extends MotionElement {
  static observedAttributes = ['expanded', 'icon', 'label', 'direction'];
  #timeline; #out = []; #turn; #items = []; #observer = new MutationObserver(() => this.#read());
  #outside = event => { if (!event.composedPath().includes(this)) this.expanded = false; };
  constructor() {
    const id = `goo${goo++}`;
    super(`<svg width="0" height="0" aria-hidden="true"><filter id="${id}" x="-50%" y="-50%" width="200%" height="200%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="6"/><feColorMatrix values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 24 -11"/></filter></svg>
      <div class="mass" aria-hidden="true"></div><div class="drops" role="menu"></div><button type="button" class="home" part="button" aria-haspopup="menu"><span class="symbol" aria-hidden="true"></span></button>`, `
      :host { --size: var(--motion-liquid-size, 64px); position: relative; display: inline-block; inline-size: var(--size); block-size: var(--size); vertical-align: middle; color: var(--motion-liquid-color, var(--mat-sys-on-primary, #fff)); --fill: var(--motion-liquid-background, var(--mat-sys-primary, #65558f)); }
      svg { position: absolute; } .mass { position: absolute; inset: 0; pointer-events: none; } .mass[data-wet] { filter: url(#${id}); }
      .mass i { position: absolute; inset: 0; border-radius: 50%; background: var(--fill); }
      button { all: unset; box-sizing: border-box; position: absolute; inset: 0; border-radius: 50%; display: grid; place-items: center; cursor: pointer; touch-action: manipulation; }
      button:focus-visible { outline: 3px solid var(--fill); outline-offset: 3px; } button[tabindex="-1"] { pointer-events: none; }
      .home { --symbol-size: 28px; } .symbol { transition: scale var(--press-ms) var(--press-ease); } button:active .symbol { scale: .86; }`);
    this.$('.home').addEventListener('click', event => { event.stopPropagation(); this.expanded = !this.expanded; });
    this.shadowRoot.addEventListener('keydown', event => this.#key(event));
  }
  connectedCallback() {
    this.#timeline = new MotionTimeline(() => this.#paint());
    this.#turn = this.#timeline.track(Number(this.expanded));
    super.connectedCallback();
    this.#observer.observe(this, { childList: true, subtree: true, attributes: true, attributeFilter: ['label', 'icon', 'hidden', 'disabled'] });
    this.#read();
    this.#go();
  }
  disconnectedCallback() { super.disconnectedCallback(); this.#observer.disconnect(); this.#timeline.dispose(); this.#timeline = null; removeEventListener('pointerdown', this.#outside, true); }
  attributeChangedCallback(name, before, after) {
    if (!this.#timeline || before === after) return;
    if (name === 'expanded') { this.#go(); this.emit('toggle', { expanded: this.expanded }); if (!this.expanded && this.shadowRoot.activeElement) this.$('.home').focus({ preventScroll: true }); } else this.#read();
  }
  #read() {
    this.#items = actionsOf(this);
    const home = this.$('.home');
    home.querySelector('.symbol').textContent = this.icon || 'add';
    home.setAttribute('aria-label', this.label || 'More');
    this.$('.mass').innerHTML = '<i></i>'.repeat(this.#items.length + 1);
    this.$('.drops').replaceChildren(...this.#items.map((item, i) => {
      const button = document.createElement('button');
      button.type = 'button'; button.role = 'menuitem'; button.disabled = item.disabled; button.setAttribute('aria-label', item.text); button.title = item.text;
      button.innerHTML = '<span class="symbol" aria-hidden="true"></span>';
      button.firstChild.textContent = item.icon;
      button.addEventListener('click', event => { event.stopPropagation(); this.expanded = false; choose(this, item, { source: this }); });
      this.#out[i] ??= this.#timeline.track(Number(this.expanded));
      return button;
    }));
    this.#paint();
  }
  #go() {
    const level = motionLevel(this), on = Number(this.expanded);
    this.$('.home').setAttribute('aria-expanded', String(this.expanded));
    this.#out.forEach((track, i) => {
      if (level === 'none') track.snap(on);
      else track.spring(on, level === 'low' ? { dampingRatio: 1, stiffness: 700 } : { dampingRatio: on ? .62 : .9, stiffness: on ? 260 - i * 26 : 300 + i * 40 });
    });
    if (level === 'none') this.#turn.snap(on); else this.#turn.spring(on, asSpring(popSpring(level)));
    if (on) addEventListener('pointerdown', this.#outside, true); else removeEventListener('pointerdown', this.#outside, true);
    this.#paint();
  }
  #paint() {
    const size = this.offsetHeight || 64, step = size + 12, side = this.getAttribute('direction') === 'side', way = side ? this.matches(':dir(rtl)') ? -1 : 1 : -1;
    const at = by => side ? `translate(${way * by}px,0)` : `translate(0,${way * by}px)`;
    const mass = this.$('.mass'), balls = mass.children, drops = this.$('.drops').children;
    let open = 0, wet = false;
    this.#items.forEach((item, i) => {
      const out = this.#out[i].value, sharp = clamp((out - .45) / .55);
      open = Math.max(open, clamp(out)); wet ||= out > .002 && Math.abs(out - 1) > .002 || this.#out[i].running;
      balls[i].style.cssText = out > .002 ? `transform:${at(step * (i + 1) * out)} scale(${.55 + .4 * clamp(out, 0, 1.1)})` : 'display:none';
      Object.assign(drops[i].style, { transform: `${at(step * (i + 1) * out)} scale(${.5 + .5 * sharp})`, opacity: sharp, visibility: out > .02 ? 'visible' : 'hidden' });
      drops[i].tabIndex = this.expanded ? 0 : -1;
    });
    if (balls.length) balls[this.#items.length].style.transform = `scale(${1 - .1 * Math.sin(open * Math.PI)})`;
    mass.toggleAttribute('data-wet', wet);
    this.$('.home .symbol').style.rotate = `${this.#turn.value * 45}deg`;
  }
  #key(event) {
    if (event.key === 'Escape' && this.expanded) { event.stopPropagation(); this.expanded = false; return; }
    const step = { ArrowUp: 1, ArrowDown: -1, ArrowRight: this.matches(':dir(rtl)') ? -1 : 1, ArrowLeft: this.matches(':dir(rtl)') ? 1 : -1 }[event.key];
    if (!step || !this.expanded) return;
    event.preventDefault();
    const all = [this.$('.home'), ...this.$('.drops').children].filter(button => !button.disabled);
    all[clamp(all.indexOf(this.shadowRoot.activeElement) + step, 0, all.length - 1)].focus();
  }
}
MotionLiquidActions.reflect({ expanded: Boolean, icon: String, label: String });
defineMotion('motion-liquid-actions', MotionLiquidActions);
