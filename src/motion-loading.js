import { MotionElement, MotionLoop, MotionTimeline, clamp, cubicBezier, defineMotion, haptic, lerp, levelSpring, motionIsLively, motionLevel, springCurve } from './motion-core.js';
import { morphShape, shapeClip } from './motion-shapes.js';

const turning = ['softBurst', 'cookie9', 'pentagon', 'pill', 'sunny', 'cookie4', 'oval'];

/**
 * Material's loading indicator: one shape that keeps becoming the next while it turns. `contained` puts
 * it on a round surface. With `progress` (0 to 1) it follows a pull or a known share instead.
 */
export class MotionLoading extends MotionElement {
  static observedAttributes = ['progress', 'aria-label'];
  #moves = []; #internals = this.attachInternals();
  constructor() {
    super('<div class="box" part="container"><div class="turn"><div class="shape" part="shape"></div></div></div>', `
      :host { display: inline-block; vertical-align: middle; --size: var(--motion-loading-size, 48px); }
      .box { inline-size: var(--size); block-size: var(--size); display: grid; place-items: center; border-radius: 50%; color: var(--motion-loading-color, var(--mat-sys-primary, #65558f)); }
      :host([contained]) .box { background: var(--motion-loading-container, var(--mat-sys-primary-container, #eaddff)); color: var(--motion-loading-color, var(--mat-sys-on-primary-container, #21005d)); }
      .turn, .shape { inline-size: 79%; aspect-ratio: 1; } .shape { inline-size: 100%; background: currentColor; }
      :host([contained]) .turn { inline-size: 68%; }`);
    this.#internals.role = 'progressbar';
    this.#internals.ariaLabel = 'Loading';
  }
  levelChanged() { this.#play(); }
  disconnectedCallback() { super.disconnectedCallback(); this.#stop(); }
  attributeChangedCallback(name, before, after) {
    if (name === 'progress' && this.isConnected) { if (before === null || after === null) this.#play(); else this.#follow(); }
  }
  get progress() { return this.hasAttribute('progress') ? clamp(Number(this.getAttribute('progress'))) : null; }
  set progress(value) { if (value === null || value === undefined) this.removeAttribute('progress'); else this.setAttribute('progress', value); }
  #stop() { this.#moves.forEach(move => move.cancel()); this.#moves = []; }
  #follow() {
    const t = this.progress, shape = this.$('.shape').style;
    this.#internals.ariaValueNow = String(Math.round(t * 100));
    shape.clipPath = shapeClip(morphShape('circle', 'softBurst', t));
    shape.rotate = `${-180 * t}deg`;
  }
  #play() {
    this.#stop();
    if (this.progress !== null) return this.#follow();
    this.#internals.ariaValueNow = null;
    const shape = this.$('.shape'), turn = this.$('.turn');
    shape.style.rotate = '';
    shape.style.clipPath = shapeClip('softBurst');
    if (this.level === 'none') { this.#moves = [shape.animate({ opacity: [1, .45, 1] }, { duration: 1800, iterations: Infinity, easing: 'ease-in-out' })]; return; }
    const { easing } = springCurve(.6, 200);
    this.#moves = [
      shape.animate([...turning, turning[0]].map(name => ({ clipPath: shapeClip(name), easing })), { duration: turning.length * 650, iterations: Infinity }),
      shape.animate(Array.from({ length: 29 }, (_, i) => ({ rotate: `${i * 90}deg`, easing })), { duration: 28 * 650, iterations: Infinity }),
      turn.animate({ rotate: ['0deg', '360deg'] }, { duration: 4666, iterations: Infinity }),
    ];
  }
}
defineMotion('motion-loading', MotionLoading);

const segment = cubicBezier(.2, 0, .2, 1);

/**
 * A wavy progress line, or a ring with `circular`. `value` goes from 0 to 1; without it the line keeps
 * running. The wave lies flat near both ends, at `flat`, and at the Low and None levels.
 */
export class MotionProgress extends MotionElement {
  static observedAttributes = ['value', 'circular', 'flat', 'aria-label'];
  #timeline; #at; #wave; #loop; #phase = 0; #time = 0; #internals = this.attachInternals(); #size = new ResizeObserver(() => this.#paint());
  constructor() {
    super('<svg part="line" aria-hidden="true"><path class="track"/><path class="track two"/><path class="go"/><path class="go two"/><circle/></svg>', `
      :host { display: block; block-size: 10px; } :host([circular]) { display: inline-block; vertical-align: middle; inline-size: var(--motion-progress-size, 48px); block-size: var(--motion-progress-size, 48px); }
      svg { display: block; inline-size: 100%; block-size: 100%; overflow: visible; } path { fill: none; stroke-linecap: round; stroke-linejoin: round; stroke-width: var(--motion-progress-width, 4px); }
      :host(:dir(rtl):not([circular])) svg { scale: -1 1; }
      .track { stroke: var(--motion-progress-track, var(--mat-sys-secondary-container, #e8def8)); } .go { stroke: var(--motion-progress-color, var(--mat-sys-primary, #65558f)); } circle { fill: var(--motion-progress-color, var(--mat-sys-primary, #65558f)); }`);
    this.#internals.role = 'progressbar';
  }
  connectedCallback() {
    this.#timeline = new MotionTimeline(() => this.#paint());
    this.#at = this.#timeline.track(this.value ?? 0); this.#wave = this.#timeline.track(0);
    this.#loop = new MotionLoop(this, seconds => { this.#phase += seconds; this.#time += seconds; this.#paint(); });
    super.connectedCallback();
    this.#size.observe(this);
  }
  disconnectedCallback() { super.disconnectedCallback(); this.#timeline.dispose(); this.#timeline = null; this.#loop.stop(); this.#size.disconnect(); }
  levelChanged() { this.#sync(); }
  attributeChangedCallback() { if (this.#timeline) this.#sync(); }
  get value() { return this.hasAttribute('value') ? clamp(Number(this.getAttribute('value'))) : null; }
  set value(value) { if (value === null || value === undefined) this.removeAttribute('value'); else this.setAttribute('value', value); }
  #sync() {
    const level = motionLevel(this), value = this.value, lively = motionIsLively(level) && !this.hasAttribute('flat');
    this.#internals.ariaValueNow = value === null ? null : String(Math.round(value * 100));
    this.#internals.ariaValueMin = '0'; this.#internals.ariaValueMax = '100';
    if (value !== null) { if (level === 'none') this.#at.snap(value); else this.#at.spring(value, { dampingRatio: 1, stiffness: 170 }); }
    const wavy = lively && (value === null || value > .1 && value < .95);
    if (level === 'none') this.#wave.snap(0); else this.#wave.spring(Number(wavy), { dampingRatio: 1, stiffness: 120 });
    if (value === null || wavy) this.#loop.start(); else this.#loop.stop();
    this.#paint();
  }
  #paint() {
    const width = this.clientWidth, height = this.clientHeight;
    if (!width || !this.#at) return;
    const [track, trackTwo, go, goTwo] = this.shadowRoot.querySelectorAll('path'), dot = this.$('circle');
    const thick = parseFloat(getComputedStyle(go).strokeWidth) || 4, value = this.value, wave = this.#wave.value;
    if (this.hasAttribute('circular')) {
      const r = Math.min(width, height) / 2 - thick / 2 - 1.6, waves = Math.max(5, Math.round(2 * Math.PI * r / 15));
      const arc = (from, to, tall) => {
        if (to - from <= .001) return '';
        const steps = Math.ceil((to - from) * 160);
        return `M${Array.from({ length: steps + 1 }, (_, i) => {
          const a = (from + (to - from) * i / steps) * 2 * Math.PI - Math.PI / 2, far = r + Math.sin(a * waves - this.#phase * 5) * tall;
          return `${(width / 2 + Math.cos(a) * far).toFixed(2)} ${(height / 2 + Math.sin(a) * far).toFixed(2)}`;
        }).join('L')}`;
      };
      const gap = (thick + 4) / (2 * Math.PI * r);
      let from = 0, to = this.#at.value;
      if (value === null) { const cycle = this.#time / 1.4 % 2; to = .1 + .77 * (cycle < 1 ? segment(cycle) : 1 - segment(cycle - 1)); from = this.#time / 2.2 + (cycle < 1 ? 0 : .77 * segment(cycle - 1)) + Math.floor(this.#time / 2.8) * .77; to += from; }
      go.setAttribute('d', arc(from, to, 1.6 * wave)); goTwo.setAttribute('d', ''); trackTwo.setAttribute('d', '');
      track.setAttribute('d', arc(to + (to > from + .001 ? gap : 0), from + 1 - (to > from + .001 ? gap : 0), 0));
      dot.setAttribute('r', 0);
      return;
    }
    const y = height / 2, inner = width - thick, long = value === null ? 20 : 40;
    const line = (from, to, tall) => {
      const a = thick / 2 + from * inner, b = thick / 2 + to * inner;
      if (b - a < .5) return b > a ? `M${a} ${y}h.01` : '';
      if (tall < .05) return `M${a.toFixed(2)} ${y}H${b.toFixed(2)}`;
      const steps = Math.ceil((b - a) / 2.5);
      return `M${Array.from({ length: steps + 1 }, (_, i) => { const x = a + (b - a) * i / steps; return `${x.toFixed(2)} ${(y + Math.sin((x / long - this.#phase) * 2 * Math.PI) * tall).toFixed(2)}`; }).join('L')}`;
    };
    const gap = (thick + 4) / inner;
    if (value !== null) {
      const at = this.#at.value;
      go.setAttribute('d', at > .001 ? line(0, at, 3 * wave) : ''); goTwo.setAttribute('d', ''); trackTwo.setAttribute('d', '');
      track.setAttribute('d', line(at > .001 ? at + gap : 0, 1, 0));
      dot.setAttribute('cx', width - thick / 2); dot.setAttribute('cy', y); dot.setAttribute('r', at < 1 - gap ? thick / 2 : 0);
      return;
    }
    dot.setAttribute('r', 0);
    const now = this.#time * 1000 % 1750, part = (from, to) => segment(clamp((now - from) / (to - from)));
    const one = [part(250, 1250), part(0, 1000)], two = [part(900, 1750), part(650, 1500)];
    go.setAttribute('d', one[1] > one[0] ? line(...one, 3 * wave) : ''); goTwo.setAttribute('d', two[1] > two[0] ? line(...two, 3 * wave) : '');
    const free = [[0, 1]];
    for (const [a, b] of [one, two]) if (b > a) for (let i = free.length - 1; i >= 0; i--) { const [x, z] = free[i]; if (b + gap > x && a - gap < z) free.splice(i, 1, ...[[x, a - gap], [b + gap, z]].filter(([p, q]) => q > p)); }
    track.setAttribute('d', free.map(([a, b]) => line(a, b, 0)).join(''));
  }
}
defineMotion('motion-progress', MotionProgress);

/** Quiet rows that hold a list's place while it loads. `count`, `height`, `first-height`, `label`. */
export class MotionLoadingRows extends MotionElement {
  static observedAttributes = ['count', 'height', 'first-height', 'label'];
  constructor() {
    super('<div class="rows"></div>', `
      :host { display: block; --outer: var(--motion-section-outer-radius, 20px); --inner: var(--motion-section-inner-radius, 4px); } .rows { display: grid; gap: 2px; animation: show 220ms linear 120ms both, breathe 900ms ease-in-out 340ms infinite alternate; }
      .rows > div { block-size: var(--row, 72px); border-radius: var(--inner); background: var(--motion-section-background, var(--mat-sys-surface-container-high, #ece6f0)); }
      .rows > div:first-child { block-size: var(--first, var(--row, 72px)); border-start-start-radius: var(--outer); border-start-end-radius: var(--outer); } .rows > div:last-child { border-end-start-radius: var(--outer); border-end-end-radius: var(--outer); }
      @keyframes show { from { opacity: 0; } } @keyframes breathe { to { opacity: .55; } } :host([data-still]) .rows { animation: none; }`);
    const internals = this.attachInternals();
    internals.role = 'status'; this.internals = internals;
  }
  levelChanged(level) { this.toggleAttribute('data-still', level === 'none'); this.attributeChangedCallback(); }
  attributeChangedCallback() {
    this.internals.ariaLabel = this.getAttribute('label') || 'Loading';
    const rows = this.$('.rows'), size = value => value && (/^\d+$/.test(value) ? `${value}px` : value);
    rows.style.setProperty('--row', size(this.getAttribute('height')) || '72px');
    if (this.hasAttribute('first-height')) rows.style.setProperty('--first', size(this.getAttribute('first-height')));
    rows.replaceChildren(...Array.from({ length: Number(this.getAttribute('count')) || 4 }, () => document.createElement('div')));
  }
}
defineMotion('motion-loading-rows', MotionLoadingRows);

const room = 84;

/**
 * Pull down to refresh. The page opens a gap at its top and the shape grows into it out of a blur with
 * the finger; letting go past the line dispatches `refresh`. Hand it the work:
 *
 * `el.addEventListener('refresh', event => event.detail.waitUntil(load()))`
 *
 * Works inside a scrolling element or for the whole page. `refresh()` starts it from a button.
 */
export class MotionRefresh extends MotionElement {
  static observedAttributes = ['refreshing'];
  #timeline; #open; #touch = null; #ready = false; #abort;
  constructor() {
    super('<div class="spot" part="indicator"><motion-loading contained progress="0"></motion-loading></div><div class="content"><slot></slot></div>', `
      :host { display: block; position: relative; overflow-x: clip; overscroll-behavior-y: contain; }
      .spot { position: absolute; inset: var(--motion-refresh-inset, 0px) 0 auto; block-size: ${room}px; display: grid; place-items: center; pointer-events: none; visibility: hidden; --motion-loading-size: 56px; }
      .content { min-block-size: 100%; }`);
  }
  connectedCallback() {
    this.#timeline = new MotionTimeline(() => this.#paint());
    this.#open = this.#timeline.track(0);
    super.connectedCallback();
    this.#abort = new AbortController();
    const { signal } = this.#abort;
    this.addEventListener('touchstart', event => this.#start(event), { passive: true, signal });
    this.addEventListener('touchmove', event => this.#move(event), { passive: false, signal });
    for (const type of ['touchend', 'touchcancel']) this.addEventListener(type, () => this.#end(type === 'touchend'), { signal });
    if (this.refreshing) this.#go(1);
  }
  disconnectedCallback() { super.disconnectedCallback(); this.#abort.abort(); this.#timeline.dispose(); }
  attributeChangedCallback() { if (this.#open && this.isConnected) this.#go(Number(this.refreshing)); }
  get refreshing() { return this.hasAttribute('refreshing'); }
  set refreshing(value) { this.toggleAttribute('refreshing', Boolean(value)); }

  /** Runs the work, and shows it for at least 700 ms so it never only flashes. */
  async refresh() {
    if (this.refreshing) return;
    this.refreshing = true;
    const work = [];
    this.emit('refresh', { waitUntil: promise => work.push(promise) });
    if (!work.length) return;
    await Promise.allSettled([...work, new Promise(done => setTimeout(done, 700))]);
    this.refreshing = false;
  }

  /** Whether everything between the finger and the page is at its top. */
  #atTop(target) {
    for (let at = target; at; at = at.assignedSlot ?? at.parentElement ?? at.getRootNode().host) {
      if (at.scrollTop > 0 && at.scrollHeight > at.clientHeight) return false;
    }
    return (document.scrollingElement?.scrollTop ?? 0) <= 0;
  }
  #start(event) {
    this.#touch = event.touches.length === 1 && !this.refreshing && this.#atTop(event.composedPath()[0])
      ? { x: event.touches[0].clientX, y: event.touches[0].clientY, going: false } : null;
    this.#ready = false;
  }
  #move(event) {
    const touch = this.#touch;
    if (!touch) return;
    const by = event.touches[0].clientY - touch.y, across = Math.abs(event.touches[0].clientX - touch.x);
    if (!touch.going) {
      if (by < -4 || across > 12 && across > by) { this.#touch = null; return; }
      if (by < 8) return;
      touch.going = true; touch.y += 8;
      return;
    }
    if (event.cancelable) event.preventDefault();
    const raw = Math.max(0, event.touches[0].clientY - touch.y) * .5 / room;
    const over = clamp(raw - 1, 0, 2);
    this.#open.snap(raw <= 1 ? raw : 1 + over - over * over / 4);
    if (raw >= 1 && !this.#ready) haptic(this, 10);
    this.#ready = raw >= 1;
  }
  #end(released) {
    const going = this.#touch?.going;
    this.#touch = null;
    if (!going) return;
    if (released && this.#ready) this.refresh(); else this.#go(0);
  }
  #go(to) {
    const level = motionLevel(this);
    if (level === 'none') this.#open.snap(to); else this.#open.spring(to, to ? levelSpring('arrive', level) : { dampingRatio: 1, stiffness: 420 });
    this.#paint();
  }
  #paint() {
    const pulled = Math.max(0, this.#open.value), open = pulled <= 1 ? pulled : 1 + (pulled - 1) * .25;
    this.$('.content').style.transform = open > .001 ? `translateY(${(open * room).toFixed(2)}px)` : '';
    const spot = this.$('.spot').style, blur = clamp(1 - open) * 10;
    spot.visibility = open > .01 ? 'visible' : '';
    spot.transform = `translateY(${((open - 1) * room / 2).toFixed(2)}px) scale(${Math.min(open, 1.15).toFixed(4)})`;
    spot.opacity = String(clamp(open * 1.6));
    spot.filter = blur > .5 ? `blur(${blur.toFixed(2)}px)` : '';
    const loader = this.$('motion-loading');
    loader.progress = this.refreshing ? null : clamp(pulled).toFixed(3);
  }
}
defineMotion('motion-refresh', MotionRefresh);
