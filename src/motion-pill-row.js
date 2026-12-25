// The row behind `motion-picker`, `motion-navigation-bar` and `motion-navigation-rail`.
import { MotionTimeline, clamp, haptic, isRtl, lerp, motionIsLively, motionLevel, pressGrowth } from './motion-core.js';
import { glassStyles, lightOf, setLight } from './motion-glass.js';

const edges = {
  leading: { low: [.86, 700], medium: [.70, 560], high: [.44, 440] },
  trailing: { low: [.9, 520], medium: [.80, 360], high: [.68, 280] },
  settle: { low: [.9, 650], medium: [.72, 480], high: [.46, 360] },
  contained: { low: [1, 900], medium: [1, 950], high: [1, 900] },
};
const edgeSpring = (kind, level) => { const [dampingRatio, stiffness] = edges[kind][level]; return { dampingRatio, stiffness, threshold: .05 }; };
const pressSpring = {
  low: [{ dampingRatio: 1, stiffness: 265 }, { dampingRatio: 1, stiffness: 225 }],
  medium: [{ dampingRatio: .66, stiffness: 205 }, { dampingRatio: .60, stiffness: 170 }],
  high: [{ dampingRatio: .40, stiffness: 230 }, { dampingRatio: .40, stiffness: 200 }],
};

export const pillRowStyles = `
  ${glassStyles}
  .viewport { position: relative; border-radius: inherit; overflow: auto hidden; scrollbar-width: none; overscroll-behavior-x: contain; }
  .viewport::-webkit-scrollbar { display: none; }
  .row, .over { display: flex; gap: 4px; }
  .row { position: relative; isolation: isolate; inline-size: 100%; min-inline-size: max-content; }
  .over { position: absolute; inset: 0; z-index: 3; pointer-events: none; color: var(--pill-ink); }
  .item {
    position: relative; display: grid; place-items: center; margin: 0; padding: 0; border: 0; background: none; color: inherit; font: inherit;
    block-size: var(--item-height); min-inline-size: var(--item-min, 48px); border-radius: calc(var(--item-height) / 2);
    cursor: pointer; text-decoration: none; touch-action: manipulation; user-select: none; -webkit-user-drag: none;
  }
  .item[data-selected] { cursor: default; touch-action: pan-y; }
  .item:focus { outline: none; }
  .item:focus-visible { outline: 2px solid var(--focus, currentColor); outline-offset: -4px; }
  .touch {
    position: absolute; inset: calc(-1px * var(--item-px) * var(--press-grow)); border-radius: 999px; z-index: 0; pointer-events: none; opacity: 0; scale: .8;
    --glass-fill: color-mix(in srgb, var(--pill) 24%, transparent); --glass-flow: .9; --glass-press: 1; --glass: .68;
    transition: opacity 160ms linear, scale var(--press-ms) var(--press-ease);
  }
  .item[data-held]:not([data-selected]) .touch { opacity: 1; scale: 1; }
  @media (hover: hover) { .item:hover:not([data-selected], [data-held], :disabled) .touch { opacity: .5; scale: .94; } }
  .pill {
    position: absolute; left: 0; top: 0; z-index: 1; border-radius: 999px; pointer-events: none;
    --glass-fill: var(--pill); --glass-ink: var(--pill-ink); --glass: .5;
  }
  .in {
    position: relative; z-index: 2; display: flex; align-items: center; justify-content: center; padding-inline: var(--item-padding);
    --symbol-size: var(--item-icon); transition: scale var(--press-ms) var(--press-ease);
  }
  [data-held] .in { scale: calc(1 + 1.4 * var(--press-grow)); }
  .text { display: grid; justify-items: center; overflow: hidden; margin: -4px 0; padding: 4px 0; font-size: var(--item-font); line-height: 1.43; white-space: nowrap; min-inline-size: 0; }
  .text > * { grid-area: 1 / 1; }
  .text > .widest { visibility: hidden; font-variation-settings: 'wght' 660, 'wdth' var(--widest, 108), 'ROND' var(--motion-font-round, 200); }
  .word { font-variation-settings: 'wght' var(--w, 520), 'wdth' var(--x, 98), 'ROND' var(--motion-font-round, 200); transition: font-variation-settings var(--shape-ms) var(--shape-ease); }
  .in .symbol { margin-inline-end: var(--item-gap); --symbol-fill: var(--rest-fill, 0); }
  .in .symbol.alone { margin-inline-end: 0; }
  [data-selected] { --w: 660; --x: 106; }
  [data-selected] .symbol { --symbol-weight: 600; --symbol-fill: 1; }
  [data-held]:not([data-selected]) { --w: 580; --x: calc(98 + 10 * var(--lively)); }
  [data-held]:not([data-selected]) .symbol { --symbol-weight: 580; --symbol-fill: .35; --symbol-grad: 60; }
  [data-squeezed] { --w: calc(660 - 60 * var(--lively)); --x: calc(106 - 9 * var(--lively)); }
  [data-squeezed] .symbol { --symbol-weight: 430; }
  .badge {
    position: absolute; inset-block-start: -8px; inset-inline-start: calc(var(--item-padding) + var(--item-icon) - 8px); min-inline-size: 16px; block-size: 16px; padding: 0 4px; border-radius: 8px;
    background: var(--mat-sys-error, #b3261e); color: var(--mat-sys-on-error, #fff); font-size: 11px; line-height: 16px; text-align: center; font-weight: 600; pointer-events: none;
  }
  .badge:empty { min-inline-size: 8px; inline-size: 8px; block-size: 8px; padding: 0; }
  @media (forced-colors: active) { .pill { background: Highlight; } .over { color: HighlightText; forced-color-adjust: none; } }
`;

/**
 * One sliding pill over a row of items. It stretches toward a choice, can be dragged along the row and
 * swells under a finger; the ink changes exactly at its edge.
 */
export class PillRow {
  #host; #row; #over; #pill; #viewport; #vertical;
  #items = []; #data = []; #index = -1; #before = -1;
  #timeline; #near; #far; #swell; #flow; #lean;
  #held = -1; #drag = null; #arriving = 0; #just = false; #covered = false; #lights = [];
  #observer; #abort = null; #place = null;
  onSelect = () => {};
  disabled = false;
  /** Which part of an item the pill covers. */
  target = item => item;

  constructor(host, { row, viewport = null, vertical = false }) {
    this.#host = host; this.#row = row; this.#viewport = viewport; this.#vertical = vertical;
    this.#pill = document.createElement('span');
    this.#pill.className = 'pill glass';
    this.#over = document.createElement('div');
    this.#over.className = 'over';
    this.#over.setAttribute('aria-hidden', 'true');
    this.#observer = new ResizeObserver(() => this.#aim(!this.#place));
  }

  connect() {
    const timeline = this.#timeline = new MotionTimeline(() => this.#paint());
    this.#near = timeline.track(0); this.#far = timeline.track(0);
    this.#swell = timeline.track(0); this.#flow = timeline.track(0); this.#lean = timeline.track(1);
    this.#place = null;
    this.#observer.observe(this.#row);
    for (const item of this.#items) this.#observer.observe(item);
    this.#abort = new AbortController();
    const options = { signal: this.#abort.signal };
    this.#row.addEventListener('pointerdown', event => this.#down(event), options);
    this.#row.addEventListener('pointermove', event => this.#move(event), options);
    this.#row.addEventListener('pointerup', event => this.#up(event, true), options);
    this.#row.addEventListener('pointercancel', event => this.#up(event, false), options);
    this.#row.addEventListener('pointerleave', event => { if (!this.#drag?.moved) this.#up(event, false); }, options);
    this.#row.addEventListener('click', event => this.#click(event), options);
    this.#row.addEventListener('keydown', event => this.#key(event), options);
    this.#aim(true);
  }
  disconnect() {
    this.#abort?.abort();
    this.#observer.disconnect();
    this.#timeline?.dispose();
    clearTimeout(this.#arriving);
    this.#drag = null; this.#held = -1; this.#place = null;
  }

  get index() { return this.#index; }
  get items() { return this.#items; }

  /** `data` is `[{label, icon, badge, disabled, href}]`; `make` returns each item's element, without its content. */
  setItems(data, make, fill = this.#content) {
    this.#observer.disconnect();
    this.#data = data;
    this.#items = data.map((entry, index) => {
      const item = make(entry, index);
      item.classList.add('item');
      const touch = document.createElement('span');
      touch.className = 'touch glass';
      item.append(touch, ...fill(entry));
      return item;
    });
    this.#lights = data.map((entry, index) => lightOf(entry.label, index + 1));
    this.#lights.forEach((light, i) => setLight(this.#items[i].querySelector('.touch'), light));
    this.#over.replaceChildren(...data.map((entry, index) => {
      const copy = document.createElement('span');
      copy.className = `item ${this.#items[index].className.replace(/\bitem\b/, '')}`.trim();
      copy.append(...fill(entry));
      return copy;
    }));
    this.#row.replaceChildren(this.#pill, ...this.#items, this.#over);
    this.#mark();
    if (this.#abort && !this.#abort.signal.aborted) { this.#observer.observe(this.#row); this.#items.forEach(item => this.#observer.observe(item)); this.#aim(true); }
  }
  #content = entry => {
    const inside = document.createElement('span');
    inside.className = 'in';
    if (entry.icon) {
      const icon = document.createElement('span');
      icon.className = `symbol${entry.label && !entry.iconOnly ? '' : ' alone'}`;
      icon.setAttribute('aria-hidden', 'true');
      icon.textContent = entry.icon;
      inside.append(icon);
    }
    if (entry.label && !entry.iconOnly) {
      const text = document.createElement('span');
      text.className = 'text';
      const widest = document.createElement('span');
      widest.className = 'widest';
      widest.setAttribute('aria-hidden', 'true');
      const word = document.createElement('span');
      word.className = 'word';
      widest.textContent = word.textContent = entry.label;
      text.append(widest, word);
      inside.append(text);
    }
    if (entry.badge !== undefined && entry.badge !== null && entry.badge !== false) {
      const badge = document.createElement('span');
      badge.className = 'badge';
      badge.textContent = entry.badge === true ? '' : entry.badge;
      inside.append(badge);
    }
    return [inside];
  };

  select(index) {
    if (index === this.#index) return;
    this.#before = this.#index;
    this.#index = index;
    this.#covered = false;
    if (this.#abort) {
      // A new choice carries the press along until the pill is nearly there.
      const level = motionLevel(this.#host);
      clearTimeout(this.#arriving);
      this.#just = this.#held === index;
      this.#arriving = setTimeout(() => { this.#arriving = 0; this.#press(); }, level === 'low' ? 90 : 210);
    }
    this.#mark();
    this.#aim(this.#before < 0 || index < 0);
    this.#press();
    this.reveal();
  }

  /** Brings the choice to the middle of a row that scrolls. */
  reveal() {
    const item = this.#items[this.#index];
    const view = this.#viewport;
    if (!item || !view || view.scrollWidth <= view.clientWidth + 1) return;
    const a = item.getBoundingClientRect(), b = view.getBoundingClientRect();
    view.scrollBy({ left: a.left + a.width / 2 - b.left - b.width / 2, behavior: motionLevel(this.#host) === 'none' ? 'instant' : 'smooth' });
  }

  #mark() {
    this.#items.forEach((item, i) => {
      const held = i === this.#held || i === this.#index && Boolean(this.#drag?.moved);
      const squeezed = held && i === this.#index && !this.#just;
      for (const node of [item, this.#over.children[i]]) {
        node?.toggleAttribute('data-selected', i === this.#index);
        node?.toggleAttribute('data-held', held);
        node?.toggleAttribute('data-squeezed', squeezed);
      }
    });
    this.onMark?.();
  }

  #rect(item) {
    if (!item) return null;
    const a = this.target(item).getBoundingClientRect(), b = this.#row.getBoundingClientRect();
    const scale = this.#row.offsetWidth / (b.width || 1);
    const across = { x: (a.left - b.left) * scale, y: (a.top - b.top) * scale, width: a.width * scale, height: a.height * scale };
    return this.#vertical ? { near: across.y, far: across.y + across.height, side: across.x, breadth: across.width }
      : { near: across.x, far: across.x + across.width, side: across.y, breadth: across.height };
  }

  #aim(snap = false) {
    if (!this.#timeline || !this.#row.offsetWidth) return;
    const level = motionLevel(this.#host);
    const rects = this.#items.map(item => this.#rect(item));
    const own = rects[this.#index];
    this.#place = own ? { rects, own, least: Math.min(...rects.map(r => r.near)), most: Math.max(...rects.map(r => r.far)) } : null;
    if (!own) { this.#paint(); return; }
    let { near, far } = own;
    if (this.#drag?.moved) {
      const centres = rects.map(r => (r.near + r.far) / 2);
      const centre = clamp(this.#drag.centre + this.#drag.by, Math.min(...centres), Math.max(...centres));
      const order = rects.map((r, i) => ({ ...r, centre: centres[i] })).sort((a, b) => a.centre - b.centre);
      const from = order.findLast(r => r.centre <= centre) ?? order[0];
      const to = order.find(r => r.centre >= centre) ?? order.at(-1);
      const t = to.centre === from.centre ? 0 : (centre - from.centre) / (to.centre - from.centre);
      near = lerp(from.near, to.near, t); far = lerp(from.far, to.far, t);
      snap = true;
    } else if (this.#held >= 0 && this.#held !== this.#index && motionIsLively(level)) {
      // A finger on another item draws the pill's near edge toward it.
      const other = rects[this.#held];
      const away = (other.near + other.far - near - far) / 2;
      const reach = Math.min(Math.abs(away) * .1, 10);
      if (away > 0) far += reach; else near -= reach;
    }
    if (snap || level === 'none') { this.#near.snap(near); this.#far.snap(far); this.#paint(); return; }
    const first = Math.abs(own.near - this.#place.least) < 1, last = Math.abs(own.far - this.#place.most) < 1;
    const before = rects[this.#before];
    const heading = before ? Math.sign(own.near - before.near) : 0;
    const kind = side => (side === 'near' ? first : last) ? 'contained' : (side === 'near' ? last : first) ? 'trailing'
      : heading === 0 ? 'settle' : (heading < 0) === (side === 'near') ? 'leading' : 'trailing';
    this.#near.spring(near, edgeSpring(kind('near'), level));
    this.#far.spring(far, edgeSpring(kind('far'), level));
    this.#paint();
  }

  #press() {
    if (!this.#timeline) return;
    const level = motionLevel(this.#host);
    const held = this.#index >= 0 && (this.#held === this.#index || this.#drag?.moved || this.#arriving);
    if (level === 'none') this.#swell.snap(0);
    else this.#swell.spring(held ? 1 : 0, pressSpring[level][held ? 0 : 1]);
  }

  #paint() {
    const place = this.#place;
    this.#pill.style.visibility = this.#over.style.visibility = place ? '' : 'hidden';
    if (!place) return;
    const { own, least, most } = place;
    const level = motionLevel(this.#host);
    // The pill stays inside the row: overshoot past its ends reads as a smear.
    let near = Math.max(this.#near.value, least), far = Math.min(this.#far.value, most);
    if (this.#drag?.moved) this.#covered = false;
    else {
      // Once it has covered its item it never uncovers it again.
      if (near <= own.near + 3 && far >= own.far - 3) this.#covered = true;
      if (this.#covered) { near = Math.min(near, own.near + 3); far = Math.max(far, own.far - 3); }
    }
    const breadth = own.breadth;
    const length = Math.max(far - near, Math.min(breadth, most - least));
    if (near + length > most) near = most - length;
    const grow = clamp(this.#swell.value * pressGrowth[level] * breadth, -3, 3);
    const away = this.#near.target + this.#far.target - this.#near.value - this.#far.value;
    const moving = clamp(Math.abs(away / 2) / Math.max(1, length)) * .6;
    const flow = Math.max(moving, clamp(this.#swell.value));
    const x = near - grow, y = own.side - grow, w = length + 2 * grow, h = breadth + 2 * grow;
    const box = this.#vertical ? [y, x, h, w] : [x, y, w, h];
    const style = this.#pill.style;
    style.transform = `translate(${box[0].toFixed(2)}px,${box[1].toFixed(2)}px)`;
    style.width = `${box[2].toFixed(2)}px`; style.height = `${box[3].toFixed(2)}px`;
    style.setProperty('--glass-flow', flow.toFixed(3));
    style.setProperty('--glass-bend', Math.sin(Math.PI * flow).toFixed(3));
    style.setProperty('--glass-press', clamp(this.#swell.value).toFixed(3));
    const total = [this.#row.offsetWidth, this.#row.offsetHeight];
    this.#over.style.clipPath = `inset(${box[1]}px ${total[0] - box[0] - box[2]}px ${total[1] - box[1] - box[3]}px ${box[0]}px round 999px)`;
    // Each item has its own light. The pill turns from one into the other on its way.
    const centre = near + length / 2;
    const stops = place.rects.map((r, i) => [(r.near + r.far) / 2, i]).sort((a, b) => a[0] - b[0]);
    const from = stops.findLast(stop => stop[0] <= centre) ?? stops[0];
    const to = stops.find(stop => stop[0] > centre) ?? from;
    const t = to[0] === from[0] ? 0 : (centre - from[0]) / (to[0] - from[0]);
    setLight(this.#pill, this.#lights[from[1]].map((v, i) => lerp(v, this.#lights[to[1]][i], t)));
  }

  // ----- input -----

  #at(event) { return this.#items.findIndex(item => event.composedPath().includes(item)); }
  #down(event) {
    if (this.disabled || event.button !== 0) return;
    const index = this.#at(event);
    if (index < 0 || this.#items[index].disabled) return;
    this.#held = index;
    this.#just = false;
    haptic(this.#host);
    if (index === this.#index && this.#place) {
      const { own } = this.#place;
      this.#drag = { id: event.pointerId, start: this.#vertical ? event.clientY : event.clientX, by: 0, moved: false, centre: (own.near + own.far) / 2 };
    }
    this.#mark(); this.#press(); this.#aim();
  }
  #move(event) {
    const drag = this.#drag;
    if (!drag || drag.id !== event.pointerId) return;
    const by = (this.#vertical ? event.clientY : event.clientX) - drag.start;
    if (!drag.moved) {
      if (Math.abs(by) < 6) return;
      drag.moved = true;
      this.#row.setPointerCapture(event.pointerId);
      this.#mark(); this.#press();
    }
    drag.by = by;
    this.#aim();
  }
  #up(event, chosen) {
    const drag = this.#drag;
    this.#drag = null;
    const had = this.#held;
    this.#held = -1;
    if (drag?.moved) {
      // The click that ends a drag belongs to the drag.
      this.#row.addEventListener('click', click => { click.stopImmediatePropagation(); click.preventDefault(); }, { capture: true, once: true, signal: AbortSignal.timeout(60) });
      if (chosen && this.#place) {
        const centre = (this.#near.value + this.#far.value) / 2;
        let best = this.#index;
        this.#place.rects.forEach((r, i) => {
          const now = this.#place.rects[best];
          if (!this.#items[i].disabled && Math.abs((r.near + r.far) / 2 - centre) < Math.abs((now.near + now.far) / 2 - centre)) best = i;
        });
        if (best !== this.#index) { this.onSelect(best, event); this.#items[best].focus({ preventScroll: true }); }
      }
    }
    if (had < 0 && !drag) return;
    this.#mark(); this.#press(); this.#aim();
  }
  #click(event) {
    const index = this.#at(event);
    if (this.disabled || index < 0) { event.preventDefault(); return; }
    this.onSelect(index, event);
  }
  #key(event) {
    const forward = this.#vertical ? 'ArrowDown' : isRtl(this.#host) ? 'ArrowLeft' : 'ArrowRight';
    const back = this.#vertical ? 'ArrowUp' : isRtl(this.#host) ? 'ArrowRight' : 'ArrowLeft';
    const step = event.key === forward ? 1 : event.key === back ? -1 : 0;
    if (!step && event.key !== 'Home' && event.key !== 'End' || event.ctrlKey || event.altKey || event.metaKey) return;
    event.preventDefault();
    const count = this.#items.length;
    let next = event.key === 'Home' ? 0 : event.key === 'End' ? count - 1 : (this.#at(event) + step + count) % count;
    for (let i = 0; i < count && this.#items[next].disabled; i++) next = (next + (step || (event.key === 'End' ? -1 : 1)) + count) % count;
    this.#items[next].focus();
    this.onArrow?.(next, event);
  }
}
