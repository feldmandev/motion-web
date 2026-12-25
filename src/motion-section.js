import { MotionElement, MotionTimeline, clamp, defineMotion, haptic, lerp, levelSpring, motionLevel, springCurve } from './motion-core.js';
import { ripple } from './motion-face.js';
import './motion-shape.js';
import './motion-switch.js';

/** How far a row's corners are opened, so that both the page and a gesture can move them. */
for (const name of ['--motion-round-top', '--motion-round-bottom']) {
  try { CSS.registerProperty({ name, syntax: '<number>', inherits: true, initialValue: '0' }); } catch { /* already there */ }
}

/** Spreads what a row is among its neighbours: `alone`, `start`, `middle` or `end`. */
const placeOf = (index, count) => count < 2 ? 'alone' : index === 0 ? 'start' : index === count - 1 ? 'end' : 'middle';
const rowOf = element => element.localName === 'motion-swipe-row' ? element.querySelector('motion-item, motion-card') ?? element : element;

/**
 * One row of a `<motion-section>`: an icon, a `label`, a `description` and whatever stands at the end.
 *
 * `kind="switch"` toggles `checked`, `kind="choice"` selects one row of the section, and `href` makes a
 * link. Any other row with the `interactive` attribute dispatches `click` like a button. `slot="end"` holds a
 * control, `slot="content"` something under the words. `icon-shape` puts the icon on a Material shape that
 * becomes `icon-morph` while the row is held or selected.
 */
export class MotionItem extends MotionElement {
  static formAssociated = true;
  static observedAttributes = ['label', 'description', 'icon', 'icon-shape', 'icon-morph', 'kind', 'checked', 'selected', 'disabled', 'href', 'interactive', 'position'];
  #internals = this.attachInternals(); #hold = 0; #ready = false;
  constructor() {
    super(`<div class="row motion-text" part="row"><span class="light"></span><span class="badge" part="icon" hidden><motion-shape></motion-shape><span class="symbol" aria-hidden="true"></span></span><slot name="start"></slot>
      <span class="words"><span class="label"></span><span class="description"></span><slot></slot></span><slot name="end"></slot><motion-switch inert aria-hidden="true" hidden></motion-switch><slot name="content"></slot></div>`, `
      :host { display: block; position: relative; --outer: var(--motion-section-outer, 20px); --inner: var(--motion-section-inner, 4px); --motion-round-top: 1; --motion-round-bottom: 1; transition: --motion-round-top var(--shape-ms) var(--shape-ease), --motion-round-bottom var(--shape-ms) var(--shape-ease); color: var(--motion-item-color, var(--mat-sys-on-surface, #1d1b20)); }
      :host(:is([position=middle], [position=end])) { --motion-round-top: 0; } :host(:is([position=middle], [position=start])) { --motion-round-bottom: 0; }
      :host(:is([selected], [data-held], [data-dragged])) { --motion-round-top: 1; --motion-round-bottom: 1; }
      .row {
        --top: calc(var(--inner) + (var(--outer) - var(--inner)) * max(var(--motion-round-top), var(--swipe-top, 0))); --bottom: calc(var(--inner) + (var(--outer) - var(--inner)) * max(var(--motion-round-bottom), var(--swipe-bottom, 0)));
        all: unset; position: relative; display: grid; grid-template-columns: auto auto 1fr auto auto; align-items: center; box-sizing: border-box; inline-size: 100%; min-block-size: var(--motion-item-height, 72px); padding: 10px 16px; overflow: hidden;
        border-radius: max(0px, var(--top)) max(0px, var(--top)) max(0px, var(--bottom)) max(0px, var(--bottom)); background: var(--motion-item-background, var(--mat-sys-surface-container-high, #ece6f0)); transition: background-color var(--tone-ms) linear, color var(--tone-ms) linear;
      }
      :host([selected]) .row { background: var(--motion-item-selected-background, var(--mat-sys-primary, #65558f)); color: var(--motion-item-selected-color, var(--mat-sys-on-primary, #fff)); }
      .row[data-live] { cursor: pointer; touch-action: manipulation; user-select: none; -webkit-user-select: none; } :host([disabled]) { opacity: .38; pointer-events: none; }
      .light { position: absolute; inset: 0; overflow: hidden; border-radius: inherit; color: var(--mat-sys-primary, #65558f); pointer-events: none; transition: background-color var(--tone-ms) linear; } :host([selected]) .light { color: inherit; }
      @media (hover: hover) { .row[data-live]:hover .light { background: color-mix(in srgb, currentColor 10%, transparent); } }
      .row:focus-visible { outline: 3px solid var(--mat-sys-primary, #65558f); outline-offset: -3px; } :host([selected]) .row:focus-visible { outline-color: currentColor; }
      .badge { position: relative; display: grid; place-items: center; inline-size: 48px; block-size: 48px; margin-inline-end: 16px; color: var(--motion-item-icon-color, var(--mat-sys-on-secondary-container, #1d192b)); }
      .badge motion-shape { position: absolute; inset: 0; --motion-shape-size: 48px; --motion-shape-color: var(--motion-item-icon-background, var(--mat-sys-secondary-container, #e8def8)); } .badge .symbol { position: relative; }
      .badge[data-plain] { inline-size: 36px; } .badge[data-plain] motion-shape { display: none; } .badge[data-plain] { color: var(--motion-item-icon-color, var(--mat-sys-on-surface-variant, #49454f)); }
      :host([selected]) .badge { color: var(--mat-sys-primary, #65558f); --motion-item-icon-background: var(--mat-sys-on-primary, #fff); --symbol-fill: 1; } :host([selected]) .badge[data-plain] { color: inherit; }
      .badge { grid-column: 1; } slot[name=start]::slotted(*) { grid-column: 2; } .words { grid-column: 3; } slot[name=end]::slotted(*) { grid-column: 4; } motion-switch { grid-column: 5; }
      .words { display: grid; gap: 2px; min-inline-size: 0; } .label { font-size: 16px; line-height: 20px; font-weight: 500; } .description { font-size: 14px; line-height: 18px; color: var(--motion-item-description-color, var(--mat-sys-on-surface-variant, #49454f)); } :host([selected]) .description { color: inherit; opacity: .8; } .label:empty, .description:empty { display: none; }
      slot[name=end]::slotted(*), motion-switch { margin-inline-start: 16px; } slot[name=start]::slotted(*) { margin-inline-end: 16px; } slot[name=content] { grid-column: 1 / -1; } slot[name=content]::slotted(*) { grid-column: 1 / -1; margin-block-start: 10px; }`);
    const row = this.$('.row');
    row.addEventListener('pointerdown', event => {
      if (!this.#live || event.button || this.#inner(event)) return;
      ripple(this.$('.light'), event, motionLevel(this));
      this.#hold = setTimeout(() => this.toggleAttribute('data-held', this.level !== 'none'), 400);
    });
    for (const type of ['pointerup', 'pointercancel', 'pointerleave']) row.addEventListener(type, () => { clearTimeout(this.#hold); this.removeAttribute('data-held'); });
    this.addEventListener('click', event => { if (this.#live && !this.#inner(event)) queueMicrotask(() => { if (!event.defaultPrevented) this.#act(); }); });
    row.addEventListener('keydown', event => { if (event.target === row && row.localName === 'div' && this.#live && (event.key === 'Enter' || event.key === ' ') && !event.repeat) { event.preventDefault(); this.click(); } });
  }
  /** Whether a control placed in the row got the event, and not the row. */
  #inner(event) {
    const path = event.composedPath();
    return path.slice(0, path.indexOf(this)).some(node => node !== this.$('.row') && node.matches?.('a,button,input,select,textarea,label,[role=button],[contenteditable],motion-button,motion-switch,motion-picker,motion-dropdown,motion-menu,motion-text-field,motion-slider'));
  }
  get #live() { return !this.disabled && (this.kind === 'switch' || this.kind === 'choice' || this.interactive || Boolean(this.href)); }
  connectedCallback() { super.connectedCallback(); this.#sync(); this.#ready = true; }
  attributeChangedCallback(name, before, after) { if (before !== after && this.#ready) this.#sync(); }
  formResetCallback() { this.checked = this.hasAttribute('default-checked'); }
  focus(options) { this.$('.row').focus(options); }
  #act() {
    if (this.kind === 'switch') { this.checked = !this.checked; haptic(this); this.dispatchEvent(new Event('input', { bubbles: true, composed: true })); this.dispatchEvent(new Event('change', { bubbles: true, composed: true })); }
    else if (this.kind === 'choice') {
      if (this.selected) return;
      for (const other of this.closest('motion-section')?.querySelectorAll('motion-item[kind=choice][selected]') ?? []) if (other !== this) other.selected = false;
      this.selected = true;
      haptic(this);
      this.dispatchEvent(new Event('change', { bubbles: true, composed: true }));
    } else if (this.href) location.assign(this.href);
  }
  #sync() {
    const row = this.$('.row'), live = this.#live, toggle = this.$('motion-switch'), badge = this.$('.badge'), shape = this.$('motion-shape');
    this.$('.label').textContent = this.label; this.$('.description').textContent = this.description;
    row.toggleAttribute('data-live', live);
    if (live) row.tabIndex = 0; else row.removeAttribute('tabindex');
    const role = this.kind === 'switch' ? 'switch' : this.kind === 'choice' ? 'radio' : this.href ? 'link' : live ? 'button' : null;
    if (role) row.setAttribute('role', role); else row.removeAttribute('role');
    if (role === 'switch' || role === 'radio') row.setAttribute('aria-checked', String(role === 'switch' ? this.checked : this.selected)); else row.removeAttribute('aria-checked');
    if (role && this.label) row.setAttribute('aria-label', [this.label, this.description].filter(Boolean).join(', ')); else row.removeAttribute('aria-label');
    toggle.hidden = this.kind !== 'switch'; toggle.checked = this.checked;
    badge.hidden = !this.icon; badge.querySelector('.symbol').textContent = this.icon;
    badge.toggleAttribute('data-plain', !this.iconShape && !this.selected);
    shape.setAttribute('shape', this.iconShape || 'circle'); shape.setAttribute('morph-shape', this.iconMorph || 'cookie9');
    shape.morphed = this.selected || this.hasAttribute('data-held');
    this.#internals.setFormValue(this.kind === 'switch' ? this.checked ? this.getAttribute('value') || 'on' : null : this.kind === 'choice' && this.selected ? this.getAttribute('value') || this.label : null);
  }
}
MotionItem.reflect({ label: String, description: String, icon: String, iconShape: String, iconMorph: String, kind: String, href: String, name: String, value: String, checked: Boolean, selected: Boolean, disabled: Boolean, interactive: Boolean });
defineMotion('motion-item', MotionItem);

/**
 * Rows that belong together: 2px apart, round on the outside and nearly square where they face each other.
 * Its children can be `<motion-item>`, `<motion-card>`, `<motion-swipe-row>` or anything else; `headline`
 * names it. `horizontal` lays them in a row that scrolls. `columns` puts that many side by side.
 *
 * `reorderable` lets a long press, or `[data-handle]`, move a row; it dispatches `reorder` with
 * `{from, to, item}` and moves the element unless that is prevented. With the keyboard, Alt and an arrow.
 */
export class MotionSection extends MotionElement {
  static observedAttributes = ['headline', 'horizontal', 'reorderable', 'columns'];
  #observer = new MutationObserver(records => { if (records.some(record => record.type === 'childList' || record.target.parentElement === this)) this.sync(); }); #drag = null;
  constructor() {
    super('<div class="title motion-text" part="headline" role="heading" aria-level="2" hidden></div><div class="rows" part="rows"><slot></slot></div>', `
      :host { display: block; --gap: var(--motion-section-gap, 2px); } .title { padding: 16px 12px 5px; font-size: 16px; line-height: 24px; font-weight: 600; color: var(--motion-section-headline-color, var(--mat-sys-primary, #65558f)); }
      .rows { display: flex; flex-direction: column; gap: var(--gap); position: relative; }
      :host([columns]) .rows { display: grid; grid-template-columns: repeat(var(--columns, 2), minmax(0, 1fr)); }
      :host([horizontal]) .rows { flex-direction: row; overflow: auto hidden; scrollbar-width: none; border-radius: var(--motion-section-outer, 20px); } :host([horizontal]) ::slotted(*) { flex: none; }
      ::slotted([data-dragged]) { z-index: 5; box-shadow: 0 12px 28px rgb(0 0 0 / .2); border-radius: var(--motion-section-outer, 20px); }`);
    this.addEventListener('swiping', event => this.#pull(event));
    this.addEventListener('pointerdown', event => this.#press(event));
    this.addEventListener('keydown', event => this.#key(event));
    this.addEventListener('contextmenu', event => { if (this.#drag) event.preventDefault(); });
  }
  connectedCallback() { super.connectedCallback(); this.#observer.observe(this, { childList: true, attributes: true, attributeFilter: ['hidden'], subtree: true }); this.sync(); }
  disconnectedCallback() { super.disconnectedCallback(); this.#observer.disconnect(); this.#drag?.stop?.(); }
  attributeChangedCallback() { if (this.isConnected) this.sync(); }
  get rows() { return [...this.children].filter(row => !row.hidden && !row.hasAttribute('data-leaving')); }
  sync() {
    const title = this.$('.title'), headline = this.getAttribute('headline');
    title.hidden = !headline; title.textContent = headline ?? '';
    this.style.setProperty('--columns', this.getAttribute('columns') || '');
    if (this.querySelector(':scope > motion-item[kind=choice]')) this.role = 'radiogroup';
    if (headline && this.role) this.ariaLabel = headline;
    if (!this.#drag) this.#place(this.rows);
  }
  #place(rows) {
    if (this.hasAttribute('horizontal')) { rows.forEach(row => rowOf(row).setAttribute('position', 'middle')); return; }
    rows.forEach((row, i) => { const inner = rowOf(row), place = this.hasAttribute('columns') ? 'alone' : placeOf(i, rows.length); if (inner.getAttribute('position') !== place) inner.setAttribute('position', place); });
  }
  /** While a row is swiped its neighbours lean after it, and the corners that face it open. */
  #pull(event) {
    const rows = this.rows, at = rows.findIndex(row => row === event.target || row.contains(event.target));
    if (at < 0) return;
    const { offset, detached, corner } = event.detail;
    rows.forEach((row, i) => {
      const far = Math.abs(i - at), share = far === 1 ? .12 : far === 2 ? .04 : 0;
      const inner = rowOf(row);
      if (far === 1) inner.style.setProperty(i < at ? '--swipe-bottom' : '--swipe-top', corner.toFixed(3));
      if (!share || row.localName === 'motion-swipe-row' && row.swiping) return;
      const { duration, easing } = springCurve(.7, 420);
      row.style.transition = offset && !detached ? 'none' : `translate ${this.level === 'none' ? 0 : duration}ms ${easing}`;
      row.style.translate = offset && !detached && this.level !== 'none' ? `${(offset * share).toFixed(1)}px 0` : '';
    });
  }

  // ----- reordering -----
  #press(event) {
    if (!this.hasAttribute('reorderable') || event.button || this.#drag) return;
    const path = event.composedPath(), row = this.rows.find(child => path.includes(child));
    if (!row) return;
    const handle = path.some(node => node.hasAttribute?.('data-handle')), start = { x: event.clientX, y: event.clientY };
    const off = new AbortController(), options = { signal: off.signal };
    const begin = () => { off.abort(); this.#start(row, event.pointerId, start.y); };
    if (handle) { event.preventDefault(); begin(); return; }
    const clock = setTimeout(begin, 380);
    off.signal.addEventListener('abort', () => clearTimeout(clock));
    addEventListener('pointermove', move => { if (Math.hypot(move.clientX - start.x, move.clientY - start.y) > 8) off.abort(); }, options);
    for (const type of ['pointerup', 'pointercancel']) addEventListener(type, () => off.abort(), options);
  }
  #start(row, pointer, y) {
    const rows = this.rows, from = rows.indexOf(row), boxes = rows.map(element => ({ top: element.offsetTop, height: element.offsetHeight })), gap = parseFloat(getComputedStyle(this.$('.rows')).rowGap) || 0;
    const level = motionLevel(this), off = new AbortController(), options = { signal: off.signal }, scroller = this.#scroller(), startScroll = this.#scrollOf(scroller);
    let last = y, by = 0, to = from, frame = 0;
    haptic(this, 14);
    const spring = level === 'none' ? { duration: 0, easing: 'linear' } : springCurve(...({ low: [1, 950], medium: [.8, 650], high: [.65, 500] })[level]);
    row.setAttribute('data-dragged', ''); rowOf(row).setAttribute('data-dragged', '');
    row.style.transition = `scale ${spring.duration}ms ${spring.easing}`; row.style.scale = level === 'low' || level === 'none' ? '1.015' : '1.035';
    rows.forEach(other => { if (other !== row) other.style.transition = `translate ${spring.duration}ms ${spring.easing}`; });
    const layout = () => {
      by = last - y + this.#scrollOf(scroller) - startScroll;
      row.style.translate = `0 ${by}px`;
      const mine = boxes[from], top = mine.top + by, bottom = top + mine.height;
      const next = boxes.reduce((found, box, i) => { const centre = box.top + box.height / 2; return i < from && top < centre ? Math.min(found, i) : i > from && bottom > centre ? Math.max(found, i) : found; }, from);
      if (next === to) return;
      to = next; haptic(this, 5);
      rows.forEach((other, i) => { if (other !== row) other.style.translate = `0 ${i >= to && i < from ? mine.height + gap : i <= to && i > from ? -mine.height - gap : 0}px`; });
      const order = [...rows]; order.splice(to, 0, ...order.splice(from, 1));
      this.#place(order);
    };
    // The page scrolls while a row is held near its edge.
    let before = performance.now();
    const edge = now => {
      frame = requestAnimationFrame(edge);
      const box = scroller === window ? { top: 0, bottom: innerHeight } : scroller.getBoundingClientRect(), near = 72;
      const speed = last < box.top + near ? (last - box.top - near) / near : last > box.bottom - near ? (last - box.bottom + near) / near : 0;
      if (speed) { scroller.scrollBy(0, clamp(speed, -1, 1) * 900 * Math.min(.05, (now - before) / 1000)); layout(); }
      before = now;
    };
    frame = requestAnimationFrame(edge);
    const finish = cancelled => {
      off.abort(); cancelAnimationFrame(frame);
      if (cancelled) { to = from; rows.forEach(other => { if (other !== row) other.style.translate = ''; }); this.#place(rows); }
      const target = to === from ? 0 : to > from ? boxes[to].top + boxes[to].height - boxes[from].top - boxes[from].height : boxes[to].top - boxes[from].top;
      row.style.transition = `translate ${spring.duration}ms ${spring.easing}, scale ${spring.duration}ms ${spring.easing}`;
      row.style.translate = `0 ${target}px`; row.style.scale = '';
      this.#drag = { stop: done };
      const clock = setTimeout(done, spring.duration);
      const that = this;
      function done() {
        clearTimeout(clock);
        that.#drag = null;
        for (const other of rows) { other.style.transition = 'none'; other.style.translate = other.style.scale = ''; }
        row.removeAttribute('data-dragged'); rowOf(row).removeAttribute('data-dragged');
        if (to !== from) that.#move(rows, from, to);
        row.offsetWidth;
        for (const other of rows) other.style.transition = '';
        that.sync();
      }
    };
    addEventListener('pointermove', event => { if (event.pointerId === pointer) { last = event.clientY; layout(); } }, options);
    addEventListener('pointerup', event => { if (event.pointerId === pointer) finish(false); }, options);
    addEventListener('pointercancel', event => { if (event.pointerId === pointer) finish(true); }, options);
    addEventListener('keydown', event => { if (event.key === 'Escape') finish(true); }, options);
    addEventListener('touchmove', event => event.preventDefault(), { ...options, passive: false });
    addEventListener('click', event => { event.preventDefault(); event.stopPropagation(); }, { capture: true, once: true, signal: AbortSignal.timeout(10000) });
    this.#drag = { stop: () => { off.abort(); cancelAnimationFrame(frame); } };
  }
  #move(rows, from, to) {
    const item = rows[from];
    if (!this.emit('reorder', { from, to, item }, { cancelable: true })) return;
    if (to > from) rows[to].after(item); else rows[to].before(item);
  }
  #scroller() {
    for (let at = this.parentElement; at && at !== document.body && at !== document.documentElement; at = at.parentElement) if (/auto|scroll/.test(getComputedStyle(at).overflowY) && at.scrollHeight > at.clientHeight) return at;
    return window;
  }
  #scrollOf(scroller) { return scroller === window ? scrollY : scroller.scrollTop; }
  #key(event) {
    if (!this.hasAttribute('reorderable') || !event.altKey || event.key !== 'ArrowUp' && event.key !== 'ArrowDown' || this.#drag) return;
    const rows = this.rows, from = rows.findIndex(row => row.contains(event.target)), to = from + (event.key === 'ArrowUp' ? -1 : 1);
    if (from < 0 || !rows[to]) return;
    event.preventDefault();
    const tops = new Map(rows.map(row => [row, row.offsetTop])), focused = event.target;
    this.#move(rows, from, to);
    focused.focus();
    if (this.level === 'none') return;
    const { dampingRatio, stiffness } = levelSpring('shape', this.level), { duration, easing } = springCurve(dampingRatio, stiffness);
    for (const row of rows) { const by = tops.get(row) - row.offsetTop; if (by) row.animate({ translate: [`0 ${by}px`, '0 0'] }, { duration, easing }); }
  }
}
defineMotion('motion-section', MotionSection);

/**
 * A row with an action behind each side. A swipe first drags it heavily, then it comes loose with a snap;
 * letting go then dispatches `swipe` with `{side: 'start' | 'end'}` and the row returns. Remove or change it
 * there. `start-icon`, `end-icon`, `start-label` and `end-label` describe the actions; leave out an icon to
 * keep that side shut. `Delete` on a focused row runs the end action.
 */
export class MotionSwipeRow extends MotionElement {
  #timeline; #offset; #loose; #detached = false; #dragging = false; #free = false;
  constructor() {
    super('<div class="action" aria-hidden="true"><span class="symbol"></span></div><div class="front"><slot></slot></div>', `
      :host { position: relative; display: block; touch-action: pan-y; } .front { position: relative; will-change: translate; }
      .action { position: absolute; inset-block: 0; display: grid; place-items: center; border-radius: 67px; overflow: hidden; visibility: hidden; --symbol-fill: 1; }
      .action[data-side=start] { background: var(--motion-swipe-start-background, #6ed58c); color: var(--motion-swipe-start-color, #053d16); } .action[data-side=end] { background: var(--motion-swipe-end-background, #ff716d); color: var(--motion-swipe-end-color, #4a0206); }`);
    this.addEventListener('pointerdown', event => this.#down(event));
    this.addEventListener('selectstart', event => { if (this.#dragging) event.preventDefault(); });
    this.addEventListener('keydown', event => { if (event.key === 'Delete' && this.hasAttribute('end-icon') && !event.target.matches?.('input,textarea')) { event.preventDefault(); this.#act('end'); } });
  }
  get swiping() { return this.#dragging || Math.abs(this.#offset?.value ?? 0) > .5; }
  connectedCallback() { super.connectedCallback(); this.#timeline = new MotionTimeline(() => this.#paint()); this.#offset = this.#timeline.track(0); this.#loose = this.#timeline.track(0); }
  disconnectedCallback() { super.disconnectedCallback(); this.#timeline.dispose(); }
  #spring() { return { low: { dampingRatio: .95, stiffness: 900 }, medium: { dampingRatio: .78, stiffness: 700 }, high: { dampingRatio: .6, stiffness: 550 } }[this.level]; }
  #go(track, value, velocity) { if (this.level === 'none') track.snap(value); else track.spring(value, { ...this.#spring(), velocity }); }
  #act(side) { haptic(this, 14); this.emit('swipe', { side }); }
  #down(event) {
    if (event.button || this.#dragging) return;
    const start = { x: event.clientX, y: event.clientY, at: this.#offset.value }, rtl = this.matches(':dir(rtl)'), off = new AbortController(), options = { signal: off.signal };
    const open = side => this.hasAttribute(`${side}-icon`), sides = { 1: rtl ? 'end' : 'start', '-1': rtl ? 'start' : 'end' };
    let speed = 0, lastX = event.clientX, lastAt = event.timeStamp;
    addEventListener('pointermove', move => {
      if (move.pointerId !== event.pointerId) return;
      const dx = move.clientX - start.x, dy = move.clientY - start.y;
      if (!this.#dragging) {
        if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { off.abort(); return; }
        if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy)) return;
        this.#dragging = true; this.#free = false;
        getSelection()?.removeAllRanges();
        try { this.setPointerCapture(event.pointerId); } catch { /* the pointer is gone */ }
      }
      const gone = Math.max(1, move.timeStamp - lastAt);
      speed = lerp(speed, (move.clientX - lastX) / gone * 1000, .6); lastX = move.clientX; lastAt = move.timeStamp;
      const by = start.at + dx, side = sides[Math.sign(by)];
      this.#offset.snap(side && !open(side) ? by * .12 : by);
      const loose = side && open(side) && (this.#detached ? Math.abs(by) > 72 : Math.abs(by) >= 96);
      if (loose !== this.#detached) { this.#detached = Boolean(loose); haptic(this, 10); this.#go(this.#loose, Number(this.#detached)); }
    }, options);
    const end = cancelled => up => {
      if (up.pointerId !== event.pointerId) return;
      off.abort();
      if (!this.#dragging) return;
      this.#dragging = false;
      addEventListener('click', click => { click.preventDefault(); click.stopPropagation(); }, { capture: true, once: true, signal: AbortSignal.timeout(60) });
      const by = this.#offset.value, side = sides[Math.sign(by)], fling = Math.abs(speed) >= 500 && Math.sign(speed) === Math.sign(by) && up.timeStamp - lastAt < 80;
      const acts = !cancelled && side && open(side) && (this.#detached || fling);
      // The neighbours have let go: they don't lean again on the way back.
      this.#free = this.#detached; this.#detached = false;
      this.#go(this.#offset, 0, speed * .4); this.#go(this.#loose, 0);
      if (acts) this.#act(side);
    };
    addEventListener('pointerup', end(false), options); addEventListener('pointercancel', end(true), options);
  }
  #paint() {
    const raw = this.#offset.value, loose = this.#loose.value, by = raw * (.5 + .5 * loose), front = this.$('.front'), action = this.$('.action');
    const corner = clamp(Math.max(Math.abs(raw) / 96, loose)), side = by > 0 === !this.matches(':dir(rtl)') ? 'start' : 'end', gap = this.closest('motion-section') ? 4 : 8;
    front.style.translate = by ? `${by.toFixed(2)}px 0` : '';
    const room = Math.max(0, Math.abs(by) - gap);
    action.dataset.side = side; action.style.visibility = room > .5 && this.hasAttribute(`${side}-icon`) ? 'visible' : 'hidden';
    action.style.inlineSize = `${room}px`; action.style.left = by > 0 ? '0' : 'auto'; action.style.right = by > 0 ? 'auto' : '0';
    const symbol = action.firstElementChild;
    symbol.textContent = this.getAttribute(`${side}-icon`) ?? '';
    symbol.style.setProperty('--symbol-size', `${clamp(Math.min(room, this.offsetHeight) * .5, 20, 56)}px`);
    const row = rowOf(this);
    if (row !== this) for (const name of ['--swipe-top', '--swipe-bottom']) row.style.setProperty(name, corner.toFixed(3));
    this.emit('swiping', { offset: this.#dragging || this.#timeline.running ? raw : 0, detached: loose > .5 || this.#free, corner }, { composed: false });
  }
}
defineMotion('motion-swipe-row', MotionSwipeRow);
