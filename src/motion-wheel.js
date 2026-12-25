import { MotionElement, MotionTimeline, clamp, defineMotion, haptic, motionIsLively, motionLevel } from './motion-core.js';

const turns = 41;
const springs = { low: [1, 380], medium: [.9, 240], high: [.78, 200] };

/**
 * A wheel to spin: the value in the middle, its neighbours curving away and going soft. `options` is a list
 * of strings or `{value, label}`; or give `min`, `max`, `step` and `pad`. `loops` joins the ends. Dispatches
 * `input` as it turns and `change` when it rests.
 */
export class MotionWheelPicker extends MotionElement {
  static formAssociated = true;
  static observedAttributes = ['options', 'min', 'max', 'step', 'pad', 'value', 'loops', 'visible', 'disabled', 'aria-label'];
  #options = null; #items = []; #value = null; #timeline; #track; #byHand = false; #last = -1; #rest = 0; #internals = this.attachInternals(); #size = new ResizeObserver(() => this.#place());
  constructor() {
    super('<div class="wheel motion-text" role="spinbutton" tabindex="0"><div class="fill"></div><ul role="presentation"></ul><div class="fill"></div></div>', `
      :host { --item: var(--motion-wheel-item, 52px); --shown: 5; display: block; inline-size: 100%; font-size: 28px; line-height: 36px; font-weight: 500; color: var(--mat-sys-on-surface, #1d1b20); } :host([disabled]) { opacity: .38; pointer-events: none; }
      .wheel { font: inherit; font-family: var(--motion-font-family, 'Motion Feldman Font', system-ui, sans-serif); font-variant-numeric: tabular-nums; block-size: calc(var(--item) * var(--shown)); overflow: hidden auto; overscroll-behavior: contain; scrollbar-width: none; scroll-snap-type: y mandatory; outline: 0; perspective: 900px; cursor: grab; user-select: none; -webkit-user-select: none; touch-action: pan-y; }
      .wheel[data-moved] { scroll-snap-type: none; } .fill { block-size: calc(var(--item) * (var(--shown) - 1) / 2); } ul { margin: 0; padding: 0; list-style: none; }
      li { block-size: var(--item); display: grid; place-items: center; text-align: center; white-space: nowrap; scroll-snap-align: center; }
      .wheel:focus-visible { outline: 3px solid var(--mat-sys-primary, #65558f); outline-offset: -3px; border-radius: 20px; }`);
    const wheel = this.$('.wheel');
    wheel.addEventListener('scroll', () => this.#scrolled(), { passive: true });
    // The wheel is turned by a hand when it scrolls without being told to.
    for (const type of ['wheel', 'touchstart', 'pointerdown']) wheel.addEventListener(type, event => { if (type !== 'pointerdown' || event.pointerType !== 'mouse') this.#hand(); }, { passive: true });
    wheel.addEventListener('pointerdown', event => this.#grab(event));
    wheel.addEventListener('keydown', event => this.#key(event));
  }
  connectedCallback() { this.#timeline = new MotionTimeline(() => { if (this.#track.running || this.$('.wheel').hasAttribute('data-moved')) this.$('.wheel').scrollTop = this.#track.value; if (!this.#track.running) this.#settled(); }); this.#track = this.#timeline.track(0); super.connectedCallback(); this.#fill(); this.#size.observe(this); }
  disconnectedCallback() { super.disconnectedCallback(); this.#timeline.dispose(); this.#timeline = null; this.#size.disconnect(); clearTimeout(this.#rest); }
  attributeChangedCallback(name) { if (!this.#timeline) return; if (name === 'value') { this.#value = null; this.#turnTo(this.selectedIndex); this.#say(); } else this.#fill(); }

  get options() { return this.#options ?? this.#given(); }
  set options(options) { this.#options = options.map(option => typeof option === 'object' ? { ...option, value: String(option.value) } : { value: String(option), label: String(option) }); if (this.#timeline) this.#fill(); }
  #given() {
    if (this.hasAttribute('options')) return this.getAttribute('options').split(',').map(text => ({ value: text.trim(), label: text.trim() }));
    const min = Number(this.getAttribute('min') ?? 0), max = Number(this.getAttribute('max') ?? 9), step = Number(this.getAttribute('step')) || 1, pad = Number(this.getAttribute('pad')) || 0;
    return Array.from({ length: Math.floor((max - min) / step) + 1 }, (_, i) => { const value = String(min + i * step); return { value, label: value.padStart(pad, '0') }; });
  }
  get value() { return this.#value ?? this.getAttribute('value') ?? this.#items[0]?.value ?? ''; }
  set value(value) { this.#value = String(value ?? ''); if (this.#timeline) { this.#turnTo(this.selectedIndex); this.#say(); } }
  get selectedIndex() { return Math.max(0, this.#items.findIndex(item => item.value === this.value)); }
  set selectedIndex(index) { if (this.#items[index]) this.value = this.#items[index].value; }
  formResetCallback() { this.#value = null; this.#turnTo(this.selectedIndex); this.#say(); }

  get #tall() { return this.$('li')?.offsetHeight || 52; }
  get #loops() { return this.hasAttribute('loops') && this.#items.length > 2; }
  get #at() { return this.$('.wheel').scrollTop / this.#tall; }
  #fill() {
    this.#items = this.options;
    this.style.setProperty('--shown', this.getAttribute('visible') || 5);
    const list = this.$('ul'), all = this.#loops ? Array.from({ length: turns }, () => this.#items).flat() : this.#items;
    list.replaceChildren(...all.map(item => { const element = document.createElement('li'); element.textContent = item.label ?? item.value; return element; }));
    this.#place(); this.#say();
  }
  /** Straight to the value, in the middle of the loop. */
  #place() {
    if (!this.#items.length || this.#track.running) return;
    this.$('.wheel').scrollTop = (this.selectedIndex + (this.#loops ? this.#items.length * (turns >> 1) : 0)) * this.#tall;
    this.#last = Math.round(this.#at);
    this.#paint();
  }
  #hand() { this.#byHand = true; this.#track.snap(this.$('.wheel').scrollTop); this.$('.wheel').removeAttribute('data-moved'); }
  #turnTo(index) {
    const count = this.#items.length, at = this.#at, near = Math.round(at);
    if (!count) return;
    let by = index - ((near % count) + count) % count;
    if (this.#loops) by = ((by + (count >> 1)) % count + count) % count - (count >> 1);
    const level = motionLevel(this), target = (near + by) * this.#tall;
    if (Math.abs(target - this.$('.wheel').scrollTop) < 1) return;
    this.#byHand = false;
    if (level === 'none') { this.$('.wheel').scrollTop = target; this.#place(); return; }
    this.$('.wheel').setAttribute('data-moved', '');
    if (!this.#track.running) this.#track.snap(this.$('.wheel').scrollTop);
    this.#track.spring(target, { dampingRatio: springs[level][0], stiffness: springs[level][1], threshold: .3 });
  }
  #settled() {
    const wheel = this.$('.wheel');
    if (!wheel.hasAttribute('data-moved')) return;
    wheel.removeAttribute('data-moved');
    if (this.#loops) this.#place();
  }
  #scrolled() {
    this.#paint();
    clearTimeout(this.#rest);
    if (!this.#byHand) return;
    const now = Math.round(this.#at);
    if (now !== this.#last) {
      this.#last = now;
      const count = this.#items.length, item = this.#items[(now % count + count) % count];
      if (item && item.value !== this.value) { this.#value = item.value; haptic(this, 4); this.#say(); this.dispatchEvent(new Event('input', { bubbles: true, composed: true })); }
    }
    this.#rest = setTimeout(() => {
      if (this.$('.wheel').hasAttribute('data-held')) return;
      this.#byHand = false;
      if (this.#loops) this.#place();
      if (this.#sent !== this.value) { this.#sent = this.value; this.dispatchEvent(new Event('change', { bubbles: true, composed: true })); }
    }, 160);
  }
  #sent = null;
  #say() {
    const wheel = this.$('.wheel'), index = this.selectedIndex, item = this.#items[index];
    if (this.#sent === null) this.#sent = this.value;
    wheel.setAttribute('aria-valuenow', index); wheel.setAttribute('aria-valuemin', 0); wheel.setAttribute('aria-valuemax', this.#items.length - 1); wheel.setAttribute('aria-valuetext', item?.label ?? item?.value ?? '');
    if (this.getAttribute('aria-label')) wheel.setAttribute('aria-label', this.getAttribute('aria-label'));
    this.#internals.setFormValue(this.value);
  }
  #paint() {
    const at = this.#at, half = (Number(this.getAttribute('visible')) || 5) / 2, tall = this.#tall, soft = motionIsLively(motionLevel(this)), rows = this.$('ul').children;
    for (let i = Math.max(0, Math.floor(at - half - 2)); i <= Math.min(rows.length - 1, Math.ceil(at + half + 2)); i++) {
      const away = i - at, far = clamp(Math.abs(away) / half), scale = 1 - .34 * far, blur = soft ? Math.max(0, far - .55) * 5 : 0;
      rows[i].style.cssText = `transform:translateY(${(-away * tall * .14 * far).toFixed(1)}px) rotateX(${(-58 * clamp(away / half, -1, 1)).toFixed(1)}deg) scale(${scale.toFixed(3)});opacity:${(1 - .7 * far).toFixed(3)};${blur > .2 ? `filter:blur(${blur.toFixed(1)}px);` : ''}${Math.abs(away) < .5 ? 'color:var(--motion-wheel-color,inherit)' : ''}`;
    }
  }
  /** A mouse drags the wheel, and a click on a neighbour brings it to the middle. */
  #grab(event) {
    if (event.pointerType !== 'mouse' || event.button) return;
    const wheel = this.$('.wheel'), start = event.clientY, from = wheel.scrollTop, off = new AbortController(), options = { signal: off.signal };
    let moved = false, last = event.clientY, at = event.timeStamp, speed = 0;
    addEventListener('pointermove', move => {
      if (!moved && Math.abs(move.clientY - start) < 4) return;
      if (!moved) { moved = true; this.#hand(); wheel.setAttribute('data-moved', ''); wheel.setAttribute('data-held', ''); }
      speed = .6 * (last - move.clientY) / Math.max(1, move.timeStamp - at) + .4 * speed; last = move.clientY; at = move.timeStamp;
      wheel.scrollTop = from + start - move.clientY;
    }, options);
    for (const type of ['pointerup', 'pointercancel']) addEventListener(type, up => {
      off.abort(); wheel.removeAttribute('data-held');
      if (moved) {
        const rest = Math.round((wheel.scrollTop + (up.timeStamp - at < 60 ? speed * 180 : 0)) / this.#tall), limit = this.$('ul').children.length - 1, level = motionLevel(this);
        this.#track.snap(wheel.scrollTop); this.#byHand = true;
        if (level === 'none') wheel.scrollTop = clamp(rest, 0, limit) * this.#tall; else this.#track.spring(clamp(rest, 0, limit) * this.#tall, { dampingRatio: 1, stiffness: 160, threshold: .3, velocity: speed * 1000 });
        return;
      }
      const row = Math.round(this.#at) + Math.round((up.clientY - wheel.getBoundingClientRect().top - wheel.clientHeight / 2) / this.#tall), count = this.#items.length;
      if (row >= 0 && row < this.$('ul').children.length && type === 'pointerup') this.#pick(((row % count) + count) % count);
    }, options);
  }
  #pick(index) {
    if (index === this.selectedIndex || !this.#items[index]) return;
    haptic(this);
    this.selectedIndex = index; this.#sent = this.value;
    for (const type of ['input', 'change']) this.dispatchEvent(new Event(type, { bubbles: true, composed: true }));
  }
  #key(event) {
    const step = { ArrowUp: -1, ArrowDown: 1, PageUp: -5, PageDown: 5, Home: -Infinity, End: Infinity }[event.key], count = this.#items.length;
    if (step === undefined) return;
    event.preventDefault();
    this.#pick(this.#loops && Number.isFinite(step) ? (this.selectedIndex + step + count) % count : clamp(this.selectedIndex + step, 0, count - 1));
  }
}
MotionWheelPicker.reflect({ name: String, disabled: Boolean, loops: Boolean });
defineMotion('motion-wheel-picker', MotionWheelPicker);

const two = number => String(number).padStart(2, '0');
const dayOf = date => `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
/**
 * A day, an hour and a minute on three wheels over one band. `value` is local, as in `2026-12-25T09:30`.
 * `min` is the first day (today) and `days` how many there are; `minute-step` is 5. The names of the days
 * follow the page's `lang`. Dispatches `input` and `change`.
 */
export class MotionDateTimePicker extends MotionElement {
  static formAssociated = true;
  static observedAttributes = ['value', 'min', 'days', 'minute-step', 'disabled'];
  #value = null; #internals = this.attachInternals();
  constructor() {
    super('<div class="band" part="band"></div><div class="row"><motion-wheel-picker class="day"></motion-wheel-picker><div class="time" dir="ltr"><motion-wheel-picker class="hour" min="0" max="23" pad="2" loops></motion-wheel-picker><span class="motion-text" aria-hidden="true">:</span><motion-wheel-picker class="minute" min="0" max="55" step="5" pad="2" loops></motion-wheel-picker></div></div>', `
      :host { position: relative; display: grid; align-items: center; min-inline-size: 0; --motion-wheel-color: var(--motion-date-color, var(--mat-sys-on-primary-container, #21005d)); } :host([disabled]) { opacity: .38; pointer-events: none; }
      .band { grid-area: 1 / 1; block-size: calc(var(--motion-wheel-item, 52px) + 12px); border-radius: 999px; background: var(--motion-date-band, var(--mat-sys-primary-container, #eaddff)); }
      .row { grid-area: 1 / 1; position: relative; display: flex; align-items: center; padding-inline: 12px; } .day { flex: 1; min-inline-size: 0; font-size: 22px; line-height: 28px; font-weight: 600; }
      .time { display: flex; align-items: center; } .time motion-wheel-picker { inline-size: 76px; } .time { font-size: 36px; line-height: 44px; font-weight: 700; } .time motion-wheel-picker { font: inherit; } .time span { color: var(--motion-wheel-color); }`);
    for (const type of ['input', 'change']) this.$('.row').addEventListener(type, event => { event.stopPropagation(); this.#value = `${this.$('.day').value}T${two(this.$('.hour').value)}:${two(this.$('.minute').value)}`; this.#internals.setFormValue(this.#value); this.dispatchEvent(new Event(type, { bubbles: true, composed: true })); });
  }
  connectedCallback() { super.connectedCallback(); this.#fill(); }
  attributeChangedCallback(name) { if (name === 'value') this.#value = null; if (this.isConnected) this.#fill(); }
  get value() { return this.#value ?? this.#rounded(this.getAttribute('value') || new Date()); }
  set value(value) { this.#value = this.#rounded(value); this.#show(); }
  get valueAsDate() { return new Date(this.value); }
  set valueAsDate(date) { this.value = date; }
  formResetCallback() { this.#value = null; this.#show(); }
  get #step() { return Number(this.getAttribute('minute-step')) || 5; }
  #rounded(value) {
    const date = new Date(value), step = this.#step;
    date.setMinutes(Math.floor((date.getMinutes() + step / 2) / step) * step, 0, 0);
    return `${dayOf(date)}T${two(date.getHours())}:${two(date.getMinutes())}`;
  }
  #fill() {
    const lang = this.closest('[lang]')?.lang || undefined, today = new Date(), first = this.getAttribute('min') ? new Date(`${this.getAttribute('min').slice(0, 10)}T00:00`) : today;
    const near = new Intl.RelativeTimeFormat(lang, { numeric: 'auto' }), far = new Intl.DateTimeFormat(lang, { weekday: 'short', day: 'numeric', month: 'short' });
    this.$('.day').options = Array.from({ length: Number(this.getAttribute('days')) || 14 }, (_, i) => {
      const date = new Date(first.getFullYear(), first.getMonth(), first.getDate() + i), away = Math.round((date - new Date(today.getFullYear(), today.getMonth(), today.getDate())) / 864e5), name = Math.abs(away) < 2 ? near.format(away, 'day') : far.format(date);
      return { value: dayOf(date), label: name.charAt(0).toLocaleUpperCase(lang) + name.slice(1) };
    });
    const minute = this.$('.minute'); minute.setAttribute('step', this.#step); minute.setAttribute('max', 60 - this.#step);
    this.$('.day').setAttribute('aria-label', this.getAttribute('day-label') || 'Day'); this.$('.hour').setAttribute('aria-label', this.getAttribute('hour-label') || 'Hour'); minute.setAttribute('aria-label', this.getAttribute('minute-label') || 'Minute');
    this.#show();
  }
  #show() {
    const [day, time] = this.value.split('T'), [hour, minute] = time.split(':');
    this.$('.day').value = day; this.$('.hour').value = Number(hour); this.$('.minute').value = Number(minute);
    this.#internals.setFormValue(this.value);
  }
}
MotionDateTimePicker.reflect({ name: String, disabled: Boolean });
defineMotion('motion-date-time-picker', MotionDateTimePicker);
