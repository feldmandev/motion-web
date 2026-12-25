import { MotionElement, defineMotion, motionLevel } from './motion-core.js';
import './motion-fab.js';
import './motion-navigation.js';
import { motionNavigate } from './motion-pages.js';
import './motion-scaffold.js';
import './motion-sheet.js';

const measure = (() => { let pen; return text => { pen ??= document.createElement('canvas').getContext('2d'); pen.font = "600 12px 'Motion Feldman Font', sans-serif"; return pen.measureText(text).width; }; })();

/**
 * One set of destinations that is a floating bar in a narrow window and a rail in a wide one. What doesn't
 * fit goes into a menu beside it, but never the current one. `mode` can fix it to `bar` or `rail`.
 * Its `<motion-nav-item>`s, `items`, `value`, `change` and `reselect` are those of the bar.
 */
export class MotionAdaptiveNavigation extends MotionElement {
  static observedAttributes = ['value', 'mode', 'away', 'aria-label', 'min-items'];
  #items = null; #value = null; #ready = false; #observer = new MutationObserver(() => this.sync()); #size = new ResizeObserver(() => this.sync()); #last = '';
  constructor() {
    super(`<motion-bottom-bar><motion-navigation-bar></motion-navigation-bar><motion-fab size="small" animation="list" icon="more_horiz" label="More"></motion-fab></motion-bottom-bar>
      <motion-navigation-rail hidden><motion-fab slot="header" size="small" direction="side" icon="more_horiz" label="More"></motion-fab></motion-navigation-rail>`, `
      :host { display: contents; } motion-navigation-rail { block-size: 100%; } motion-bottom-bar { view-transition-name: var(--motion-nav-transition, none); } motion-navigation-rail { view-transition-name: var(--motion-rail-transition, none); }`);
    for (const row of ['motion-navigation-bar', 'motion-navigation-rail']) {
      this.$(row).addEventListener('change', event => { event.stopPropagation(); this.#choose(this.$(row).value); });
      this.$(row).addEventListener('reselect', event => { event.stopPropagation(); this.emit('reselect', { value: this.value }); });
    }
    for (const menu of this.shadowRoot.querySelectorAll('motion-fab')) menu.addEventListener('select', event => { event.stopPropagation(); this.#choose(event.detail.value); });
    this.$('motion-bottom-bar > motion-fab').addEventListener('toggle', event => { this.$('motion-bottom-bar').darkened = event.detail.expanded; });
  }
  connectedCallback() {
    super.connectedCallback(); this.#ready = true; this.#value ??= this.getAttribute('value');
    this.#observer.observe(this, { childList: true, subtree: true, attributes: true, attributeFilter: ['label', 'icon', 'value', 'badge', 'hidden', 'disabled'] });
    this.#size.observe(this.#room); this.sync(); document.fonts.ready.then(() => { if (this.isConnected) { this.#last = ''; this.sync(); } });
  }
  disconnectedCallback() { super.disconnectedCallback(); this.#ready = false; this.#observer.disconnect(); this.#size.disconnect(); }
  attributeChangedCallback(name, before, after) { if (!this.#ready || before === after) return; if (name === 'value') this.#value = after; this.sync(); }
  get #room() { return this.parentElement ?? this.getRootNode().host ?? document.documentElement; }
  get items() { return this.#items ?? [...this.querySelectorAll(':scope > motion-nav-item')]; }
  set items(items) { this.#items = items; this.sync(); }
  get value() { return this.#value ?? ''; }
  set value(value) { this.#value = value === null ? null : String(value); this.sync(); }
  /** `bar` or `rail`, as it is now. */
  get layout() { const mode = this.getAttribute('mode'); return mode === 'bar' || mode === 'rail' ? mode : this.#room.clientWidth >= 600 ? 'rail' : 'bar'; }
  #choose(value) { if (value === this.#value) return; this.value = value; this.dispatchEvent(new Event('change', { bubbles: true, composed: true })); }
  sync() {
    if (!this.#ready) return;
    const rail = this.layout === 'rail', all = this.items.filter(item => !item.hidden), id = item => String(item.value || item.label), room = this.#room, chosen = all.find(item => id(item) === this.#value);
    const space = rail ? room.clientHeight - 24 : room.clientWidth - 48, menu = rail ? 72 : 64;
    const pick = count => { const shown = all.slice(0, count); if (chosen && count && !shown.includes(chosen)) shown[count - 1] = chosen; return shown; };
    const fits = (shown, labels) => shown.length * (rail ? 68 : 48) + (rail || !labels ? 0 : Math.max(0, ...shown.map(item => measure(item.label) + 14))) + (shown.length < all.length ? menu : 0) <= space;
    const most = labels => { for (let count = all.length; count > 0; count--) if (fits(pick(count), labels)) return pick(count); return pick(1); };
    let shown = most(true), plain = false;
    if (!rail && shown.length < Math.min(Number(this.getAttribute('min-items')) || 3, all.length)) { shown = most(false); plain = true; }
    const rest = all.filter(item => !shown.includes(item)), row = this.$(rail ? 'motion-navigation-rail' : 'motion-navigation-bar'), bottom = this.$('motion-bottom-bar');
    const key = JSON.stringify([rail, plain, [shown, rest].map(list => list.map(item => [id(item), item.label, item.icon, item.badge, item.disabled]))]);
    bottom.hidden = rail; this.$('motion-navigation-rail').hidden = !rail || this.away; bottom.away = this.away;
    if (key !== this.#last) {
      this.#last = key;
      row.items = shown.map(item => ({ value: id(item), label: item.label, icon: item.icon, badge: item.badge, disabled: item.disabled }));
      if (plain) row.setAttribute('labels', 'none'); else row.removeAttribute('labels');
      const more = row.querySelector('motion-fab') ?? bottom.querySelector('motion-fab');
      more.hidden = !rest.length;
      more.replaceChildren(...rest.map(item => { const entry = document.createElement('motion-menu-item'); entry.label = item.label; entry.icon = item.icon ?? ''; entry.value = id(item); entry.disabled = Boolean(item.disabled); return entry; }));
    }
    row.setAttribute('aria-label', this.getAttribute('aria-label') || 'Main');
    row.value = this.value;
  }
}
MotionAdaptiveNavigation.reflect({ away: Boolean });
defineMotion('motion-adaptive-navigation', MotionAdaptiveNavigation);

/**
 * One page of a `motion-nav-flow`. A page with an `icon` and no `parent` is a tab. `pane` is `full` (default),
 * `list`, `detail`, `extra` or `sheet`; `transition` is one of `motionNavigate`'s. `immersive` puts the
 * navigation away. Dispatches `enter` (with `detail.data` from `go`) and `leave`, which don't bubble.
 */
export class MotionDest extends HTMLElement {
  static { MotionElement.reflect.call(this, { name: String, label: String, icon: String, parent: String, pane: String, transition: String, immersive: Boolean }); }
}
defineMotion('motion-dest', MotionDest);

/**
 * A whole app's pages: it keeps the way back, builds the navigation from its tabs, and shows a list beside
 * its detail when there is room. Pages stay as they were left.
 *
 * `data-go="name"` on anything inside goes there, growing out of it for `expand`; `data-back` goes back.
 * `history` ties it to the address (`#/name`) and the browser's own Back. `start` is the first page, else
 * the first tab. Dispatches `navigate` with `{from, to, back, data}`; cancel it to stay.
 */
export class MotionNavFlow extends MotionElement {
  static observedAttributes = ['start', 'no-navigation'];
  #stack = []; #ready = false; #sources = new Map(); #scrolls = new WeakMap(); #size = new ResizeObserver(() => this.#fit()); #width = 0; #hash = event => this.#travel(event);
  #observer = new MutationObserver(() => { this.#tabs(); if (!this.#stack.length) this.#begin(); });
  constructor() {
    super(`<motion-adaptive-navigation></motion-adaptive-navigation><div class="panes" part="panes"><div class="pane" data-pane="list"><slot name="flow-list"></slot></div><div class="pane" data-pane="detail"><slot name="flow-detail"></slot></div><div class="pane" data-pane="extra"><slot name="flow-extra"></slot></div></div>
      <motion-sheet><slot name="flow-sheet"></slot></motion-sheet>`, `
      :host { position: relative; display: flex; block-size: var(--motion-flow-height, 100dvh); min-inline-size: 0; overflow: clip; background: var(--mat-sys-background, var(--mat-sys-surface, #fef7ff)); color: var(--mat-sys-on-surface, #1d1b20); --motion-scaffold-height: 100%; --motion-nav-transition: motion-bar; --motion-rail-transition: motion-rail; }
      .panes { flex: 1; min-inline-size: 0; display: grid; grid-template-columns: var(--columns, minmax(0, 1fr)); gap: var(--motion-pane-gap, 0px); } .pane { min-inline-size: 0; min-block-size: 0; overflow: hidden auto; overscroll-behavior: contain; background: var(--mat-sys-background, var(--mat-sys-surface, #fef7ff)); }
      ::slotted(motion-dest) { display: block; box-sizing: border-box; min-block-size: 100%; } ::slotted(motion-dest:not([data-filled], [slot=flow-sheet])) { padding-block-end: calc(var(--under, 0px) + 8px); } ::slotted(motion-dest[data-filled]) { block-size: 100%; }`);
    this.addEventListener('click', event => {
      const target = event.composedPath().find(node => node instanceof Element && (node.hasAttribute?.('data-go') || node.hasAttribute?.('data-back')));
      if (!target || event.defaultPrevented) return;
      event.preventDefault();
      if (target.hasAttribute('data-back')) this.back(); else this.go(target.getAttribute('data-go'), { from: target });
    });
    const nav = this.$('motion-adaptive-navigation');
    nav.addEventListener('change', event => { event.stopPropagation(); this.go(nav.value, { reset: true }); });
    nav.addEventListener('reselect', event => { event.stopPropagation(); const top = this.#stack.findIndex(entry => entry.name === nav.value); if (top >= 0 && top < this.#stack.length - 1) this.#show(this.#stack.slice(0, top + 1), true); else this.#scroller(this.current)?.scrollTo({ top: 0, behavior: 'smooth' }); });
    nav.addEventListener('clearance', () => this.#fit());
    this.$('motion-sheet').addEventListener('close', event => { event.stopPropagation(); if (event.target === this.$('motion-sheet') && this.#pane(this.current) === 'sheet') this.back({ shut: true }); });
    for (const type of ['open', 'closed']) this.$('motion-sheet').addEventListener(type, event => { if (event.target === this.$('motion-sheet')) event.stopPropagation(); });
  }
  connectedCallback() {
    super.connectedCallback(); this.#ready = true;
    this.#observer.observe(this, { childList: true }); this.#size.observe(this); addEventListener('popstate', this.#hash); addEventListener('hashchange', this.#hash);
    this.#tabs(); this.#begin();
  }
  disconnectedCallback() { super.disconnectedCallback(); this.#ready = false; this.#observer.disconnect(); this.#size.disconnect(); removeEventListener('popstate', this.#hash); removeEventListener('hashchange', this.#hash); }
  attributeChangedCallback() { if (this.#ready) this.#tabs(); }

  get destinations() { return [...this.children].filter(child => child instanceof MotionDest); }
  /** The pages from the first to the one that is open. */
  get stack() { return this.#stack.map(entry => entry.name); }
  get current() { return this.#dest(this.#stack.at(-1)?.name); }
  get canGoBack() { return this.#stack.length > 1; }
  #dest(name) { return this.destinations.find(page => page.name === name) ?? null; }
  #pane(page) { return page?.pane || 'full'; }
  #tab(page) { for (let at = page, i = 0; at && i < 20; at = this.#dest(at.parent), i++) if (!at.parent) return at; return null; }

  /** Opens a page. `from` is what it grows out of, `data` reaches its `enter` event, `reset` forgets the way here. */
  async go(name, { from = null, data = null, reset = false, replace = false } = {}) {
    const page = this.#dest(name);
    if (!page) throw new Error(`motion-nav-flow has no page "${name}"`);
    if (page === this.current && !data) return;
    if (from) this.#sources.set(name, from);
    const at = this.#stack.findIndex(entry => entry.name === name);
    let stack = reset ? [{ name, data }] : at >= 0 && at < this.#stack.length - 1 ? this.#stack.slice(0, at + 1) : [...this.#stack.slice(0, replace || at === this.#stack.length - 1 ? -1 : undefined), { name, data }];
    // Picking another item beside its list replaces the one that is open.
    const under = this.current;
    if (!reset && at < 0 && under && this.#pane(page) === this.#pane(under) && this.#pane(page) === 'detail' && page.parent === under.parent) stack = [...this.#stack.slice(0, -1), { name, data }];
    await this.#show(stack, !reset && at >= 0 && at < this.#stack.length - 1, { data });
  }
  async back({ shut = false } = {}) {
    if (this.#stack.length < 2) return false;
    if (this.hasAttribute('history') && history.state?.motionFlow) { this.#shut = shut; history.back(); return true; }
    await this.#show(this.#stack.slice(0, -1), true, { shut });
    return true;
  }
  #shut = false;

  #begin() {
    if (this.#stack.length || !this.destinations.length) return;
    const wanted = this.hasAttribute('history') ? decodeURIComponent(location.hash.replace(/^#\/?/, '')) : '', page = this.#dest(wanted) ?? this.#dest(this.getAttribute('start')) ?? this.destinations[0];
    const path = [];
    for (let at = page, i = 0; at && i < 20; at = this.#dest(at.parent), i++) path.unshift({ name: at.name, data: null });
    this.#show(path, false, { still: true, travel: true });
  }
  #travel() {
    if (!this.hasAttribute('history')) return;
    const name = decodeURIComponent(location.hash.replace(/^#\/?/, '')), page = this.#dest(name), shut = this.#shut;
    this.#shut = false;
    if (!page || page === this.current) return;
    const at = this.#stack.findIndex(entry => entry.name === name);
    this.#show(at >= 0 ? this.#stack.slice(0, at + 1) : [...this.#stack, { name, data: null }], at >= 0, { travel: true, shut });
  }

  async #show(stack, back, { data = null, still = false, travel = false, shut = false } = {}) {
    const before = this.current, to = this.#dest(stack.at(-1).name);
    if (!still && !this.emit('navigate', { from: before?.name ?? null, to: to.name, back, data }, { cancelable: true })) { if (travel) history.go(1); this.#tabs(); return; }
    const moving = back ? before : to, sheet = this.#pane(moving) === 'sheet', kind = moving?.transition || 'plain', source = moving && this.#sources.get(moving.name), wide = this.#wide;
    const change = () => {
      if (before) { this.#keep(before); }
      this.#stack = stack;
      this.#place(); this.#tabs();
      if (before && before !== to) before.dispatchEvent(new CustomEvent('leave', { detail: { to: to.name, back } }));
      to.dispatchEvent(new CustomEvent('enter', { detail: { from: before?.name ?? null, data: data ?? stack.at(-1).data, back } }));
    };
    const sheetElement = this.$('motion-sheet');
    if (still) change();
    else if (sheet) {
      if (back) { if (!shut) await sheetElement.close('back'); change(); } else { change(); sheetElement.setAttribute('aria-label', to.label || to.name); sheetElement.show(source && motionLevel(this) !== 'low' && kind !== 'plain' ? source : null); }
    } else {
      const samePanes = wide && ['detail', 'extra'].includes(this.#pane(moving)) && this.#pane(before) !== 'full';
      const within = samePanes ? this.$(`.pane[data-pane=${this.#pane(moving)}]`) : this.$('.panes');
      const live = () => { const element = this.#sources.get(moving.name); return element?.isConnected ? element : null; };
      const tabs = !back && this.#tab(before) !== this.#tab(to) && !to.transition;
      await motionNavigate(change, { transition: tabs ? 'fade-through' : samePanes && kind === 'expand' ? 'plain' : kind, from: back ? live : source ?? null, landing: () => moving.querySelector('[data-landing]'), back, within, color: moving.getAttribute('color') || '' });
      if (back) this.#sources.delete(moving.name);
    }
    if (this.hasAttribute('history') && !travel) { const url = `#/${encodeURIComponent(to.name)}`; if (back) history.replaceState({ motionFlow: true }, '', url); else history[still ? 'replaceState' : 'pushState']({ motionFlow: !still }, '', url); }
    if (!still && !sheet && !(document.activeElement && to.contains(document.activeElement))) { if (!to.hasAttribute('tabindex')) to.tabIndex = -1; to.style.outline = 'none'; to.focus({ preventScroll: true }); }
  }
  get #wide() { return this.clientWidth >= 840; }
  /** Which pages are on screen and where. */
  #layout() {
    const pages = this.#stack.map(entry => this.#dest(entry.name)).filter(Boolean), sheet = this.#pane(pages.at(-1)) === 'sheet' ? pages.pop() : null, top = pages.at(-1), layout = { sheet, list: top };
    if (!top || !this.#wide) return layout;
    const kinds = ['list', 'detail', 'extra'], find = pane => pages.findLast(page => this.#pane(page) === pane);
    if (!kinds.includes(this.#pane(top))) return layout;
    const list = find('list'), detail = find('detail'), extra = this.#pane(top) === 'extra' ? top : null;
    if (extra && this.clientWidth >= 1200 && list && detail) return { sheet, list, detail, extra };
    if (extra && detail) return { sheet, list: detail, detail: extra };
    if (list && detail) return { sheet, list, detail };
    return layout;
  }
  #place() {
    const layout = this.#layout(), places = new Map(Object.entries(layout).filter(([, page]) => page).map(([place, page]) => [page, place]));
    for (const page of this.destinations) {
      const place = places.get(page), slot = place ? `flow-${place}` : 'flow-off';
      if (page.slot !== slot) page.slot = slot;
      page.toggleAttribute('data-filled', Boolean(page.querySelector(':scope > motion-scaffold')));
      page.setAttribute('aria-hidden', String(!place)); if (place) page.removeAttribute('aria-hidden');
      if (place) this.#restore(page);
    }
    for (const place of ['list', 'detail', 'extra']) this.$(`.pane[data-pane=${place}]`).hidden = !layout[place];
    const count = ['list', 'detail', 'extra'].filter(place => layout[place]).length;
    this.style.setProperty('--columns', count === 3 ? 'minmax(280px, 1fr) minmax(0, 1.5fr) minmax(280px, 1fr)' : count === 2 ? 'minmax(300px, 1fr) minmax(0, 1.5fr)' : 'minmax(0, 1fr)');
    this.toggleAttribute('data-wide', count > 1);
    this.#under();
  }
  #scroller(page) { return page?.querySelector(':scope > motion-scaffold')?.scroller ?? page?.assignedSlot?.parentElement; }
  #keep(page) { const scroller = this.#scroller(page); if (scroller) this.#scrolls.set(page, scroller.scrollTop); for (const other of this.destinations) if (other !== page && other.assignedSlot && other.slot !== 'flow-sheet') this.#scrolls.set(other, this.#scroller(other)?.scrollTop ?? 0); }
  #restore(page) { const scroller = this.#scroller(page); if (scroller) scroller.scrollTop = this.#scrolls.get(page) ?? 0; }
  #tabs() {
    const nav = this.$('motion-adaptive-navigation'), tabs = this.destinations.filter(page => !page.parent && page.icon), off = this.hasAttribute('no-navigation') || tabs.length < 2;
    nav.hidden = off; nav.style.display = off ? 'none' : '';
    if (off) { this.#under(); return; }
    nav.items = tabs.map(page => ({ value: page.name, label: page.label || page.name, icon: page.icon, badge: page.getAttribute('badge') }));
    nav.value = this.#tab(this.current)?.name ?? '';
    nav.away = Boolean(this.current?.immersive);
    this.#under();
  }
  #under() { const nav = this.$('motion-adaptive-navigation'); this.style.setProperty('--under', !nav.hidden && nav.layout === 'bar' && !nav.away ? `${nav.shadowRoot.querySelector('motion-bottom-bar').clearance}px` : '0px'); }
  #fit() { if (this.clientWidth !== this.#width) { this.#width = this.clientWidth; if (this.#stack.length) { const page = this.current; if (page) this.#keep(page); this.#place(); } } else this.#under(); }
}
defineMotion('motion-nav-flow', MotionNavFlow);
