import { MotionElement, defineMotion, haptic, isRtl, motionLevel, springCurve } from './motion-core.js';
import { MenuKeys, MenuSurface, liveAfterMove, menuRow, menuRowStyles, menuSurfaceMarkup, menuSurfaceStyles, symbol } from './motion-menu-surface.js';

const styles = `
  :host { display: contents; color: var(--mat-sys-on-surface, #1d1b20); }
  slot:not([name]) { display: none; }
  .pages { position: relative; }
  .page { inline-size: 100%; transform-origin: 50% 0; }
  .page.leaving { position: absolute; inset: 0 0 auto; pointer-events: none; }
  .header { display: block; }
  .header::slotted(*) { padding: 10px 16px 12px; }
  .back { font-weight: 600; }
  .into { scale: 1; }
  :host(:dir(rtl)) :is(.into, .back .symbol) { scale: -1 1; }
  ${menuSurfaceStyles}${menuRowStyles}
`;

/** One row of a `<motion-menu>`. Items inside it become a page of their own. */
export class MotionMenuItem extends HTMLElement {
  static observedAttributes = ['label', 'icon', 'description', 'trailing', 'href', 'disabled', 'destructive', 'selected', 'checked', 'hidden'];
  get items() { return [...this.children].filter(child => child instanceof MotionMenuItem || child.localName === 'hr'); }
  /** The label, or the item's own words. */
  get text() {
    return this.label || [...this.childNodes].filter(node => node.nodeType === 3 || node.nodeType === 1 && !(node instanceof MotionMenuItem) && node.localName !== 'hr')
      .map(node => node.textContent).join('').trim();
  }
  static { MotionElement.reflect.call(this, {
    label: String, icon: String, description: String, trailing: String, href: String, value: String,
    disabled: Boolean, destructive: Boolean, selected: Boolean, checked: Boolean, keepOpen: Boolean,
  }); }
}
defineMotion('motion-menu-item', MotionMenuItem);

const intensities = { none: 0, low: .4, medium: .75, high: 1 };

/**
 * An actions menu from any element. Put the trigger in `slot="trigger"`, name it with `trigger="id"`,
 * or call `showFor(element)`; `showAt(x, y)` and `context-for="id"` open it at the pointer.
 *
 * Rows are `<motion-menu-item>`s with `<hr>` between groups. A click reaches the item itself, then the
 * menu dispatches `select` with `{item, value}`. `slot="header"` goes above the rows.
 */
export class MotionMenu extends MotionElement {
  static observedAttributes = ['trigger', 'context-for'];
  #surface; #pages; #page = null; #folder = null; #triggers = new AbortController(); #keys;
  #observer = new MutationObserver(records => {
    if (records.every(record => record.target === this && record.type === 'attributes')) return;
    if (this.#surface.isOpen) this.#refresh();
  });
  #trigger = null; #focusBack = null;

  constructor() {
    super(`<slot name="trigger"></slot><slot></slot>
      ${menuSurfaceMarkup('<div class="panel"><div class="pages"></div></div>')}`, styles);
    this.#pages = this.$('.pages');
    this.#surface = new MenuSurface(this, this.shadowRoot);
    this.#surface.maxHeight = Infinity;
    this.#surface.onDismiss = () => this.close(false);
    this.#surface.onClosed = () => { if (!this.#surface.isOpen) { this.#folder = null; this.#pages.replaceChildren(); this.#page = null; this.emit('closed'); } };
    this.#keys = new MenuKeys(() => this.#rows(), row => row.focus());
    const popup = this.$('.popup');
    popup.addEventListener('keydown', event => this.#key(event));
    popup.addEventListener('click', event => this.#click(event));
    popup.addEventListener('contextmenu', event => event.preventDefault());
    this.$('slot[name=trigger]').addEventListener('slotchange', () => this.#bind());
  }

  connectedCallback() {
    super.connectedCallback();
    this.#observer.observe(this, { childList: true, subtree: true, attributes: true, characterData: true });
    this.#bind();
    // An element named by id may come later in the page.
    if (!this.#trigger && this.hasAttribute('trigger')) queueMicrotask(() => { if (this.isConnected) this.#bind(); });
  }
  disconnectedCallback() {
    super.disconnectedCallback();
    this.#observer.disconnect();
    this.#triggers.abort();
    this.#surface.dispose();
  }
  attributeChangedCallback() { if (this.isConnected) this.#bind(); }

  get expanded() { return this.#surface.isOpen; }

  #named(attribute) {
    const id = this.getAttribute(attribute);
    return id ? this.getRootNode().getElementById?.(id) ?? document.getElementById(id) : null;
  }
  #bind() {
    this.#triggers.abort();
    this.#triggers = new AbortController();
    const options = { signal: this.#triggers.signal };
    this.#trigger = this.$('slot[name=trigger]').assignedElements()[0] ?? this.#named('trigger');
    if (this.#trigger) {
      this.#trigger.setAttribute('aria-haspopup', 'menu');
      this.#trigger.setAttribute('aria-expanded', String(this.expanded));
      this.#trigger.addEventListener('click', event => {
        event.preventDefault();
        this.expanded ? this.close() : this.showFor(this.#trigger);
      }, options);
      this.#trigger.addEventListener('keydown', event => {
        if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp' || this.expanded) return;
        event.preventDefault();
        this.showFor(this.#trigger);
        if (event.key === 'ArrowUp') this.#rows().at(-1)?.focus();
      }, options);
    }
    this.#named('context-for')?.addEventListener('contextmenu', event => {
      event.preventDefault();
      const keyboard = event.button !== 2 && !event.clientX && !event.clientY;
      if (keyboard) this.showFor(event.target); else this.showAt(event.clientX, event.clientY);
    }, options);
  }

  /** Opens from the trigger. */
  open() { if (this.#trigger) this.showFor(this.#trigger); }
  /** Opens from any element: a button or field becomes the menu, a card or row lets it grow out. */
  showFor(source) {
    const mode = this.getAttribute('animation');
    this.#show(() => {
      this.#surface.point = null;
      this.#surface.source = source;
      this.#surface.mode = mode === 'morph' || mode === 'standard' ? mode : 'transform';
      this.#surface.align = this.getAttribute('align') || 'auto';
    }, source);
  }
  /** Opens at a point on screen, for a right click. */
  showAt(x, y) { this.#show(() => { this.#surface.point = { x, y }; this.#surface.source = null; }); }

  #show(aim, source) {
    if (this.expanded) this.#surface.dispose();
    aim();
    this.#focusBack = this.getRootNode().activeElement ?? document.activeElement;
    this.#folder = null;
    this.#page = this.#build(null);
    this.#pages.replaceChildren(this.#page);
    this.#surface.open();
    source?.setAttribute('aria-expanded', 'true');
    haptic(this);
    this.#first();
    this.emit('open');
  }

  close(focus = true) {
    if (!this.expanded) return;
    this.#surface.source?.setAttribute('aria-expanded', 'false');
    if (focus) (this.#surface.source ?? this.#focusBack)?.focus?.({ preventScroll: true });
    this.#pages.inert = true;
    this.#surface.close();
    this.emit('close');
  }

  // ----- pages -----

  #build(folder) {
    const page = document.createElement('div');
    page.className = 'page list';
    page.setAttribute('role', 'menu');
    page.setAttribute('aria-label', folder?.text || this.getAttribute('aria-label') || 'Menu');
    if (folder) {
      const back = menuRow({ label: folder.text, icon: 'arrow_back' }, 'menuitem');
      back.classList.add('back');
      back.dataset.back = '';
      page.append(back);
    } else if (this.querySelector(':scope > [slot=header]')) {
      const header = document.createElement('slot');
      header.name = 'header';
      header.className = 'header';
      page.append(header);
    }
    const source = folder ? folder.items : [...this.children].filter(child => child instanceof MotionMenuItem || child.localName === 'hr');
    const choice = source.some(item => item.hasAttribute('checked') || item.hasAttribute('checkable'));
    for (const item of source) {
      if (item.hidden) continue;
      if (item.localName === 'hr') { const line = document.createElement('div'); line.className = 'divider'; line.setAttribute('role', 'separator'); page.append(line); continue; }
      const checkable = item.hasAttribute('checked') || item.hasAttribute('checkable');
      const row = menuRow({
        label: item.text, icon: item.icon, description: item.description, trailing: item.trailing, disabled: item.disabled,
        destructive: item.destructive, href: item.disabled ? '' : item.href, submenu: item.items.length > 0, mark: choice && checkable,
      }, checkable ? 'menuitemcheckbox' : 'menuitem');
      if (checkable) row.setAttribute('aria-checked', String(item.checked));
      if (item.selected) row.setAttribute('aria-current', 'true');
      row.part.add('item');
      row.motionItem = item;
      page.append(row);
    }
    this.#pages.inert = false;
    liveAfterMove(page);
    return page;
  }
  #refresh() {
    const at = this.#rows().indexOf(this.shadowRoot.activeElement);
    const page = this.#build(this.#folder);
    page.toggleAttribute('data-live', true);
    this.#page.replaceWith(page);
    this.#page = page;
    this.#surface.resize({ dampingRatio: 1, stiffness: 600 });
    if (at >= 0) this.#rows()[at]?.focus({ preventScroll: true });
  }

  /** Android's `MotionDropdownFolder`: deeper pages push toward the reading end and come back from it. */
  #go(folder, forward) {
    const level = motionLevel(this);
    const intensity = intensities[level];
    const old = this.#page;
    const from = this.#folder;
    this.#folder = folder;
    const page = this.#page = this.#build(folder);
    this.$('.panel').scrollTop = 0;
    // The page on its way out keeps its own width, so its words don't wrap as the menu narrows.
    old.style.inlineSize = `${old.offsetWidth}px`;
    this.#pages.append(page);
    old.classList.add('leaving');
    old.inert = true;
    const damping = base => level === 'high' ? base : level === 'medium' ? base + (1 - base) * .35 : 1;
    this.#surface.resize(intensity ? { dampingRatio: damping(.55), stiffness: 400 } : null);
    const row = forward ? this.#rows()[1] ?? this.#rows()[0] : this.#rows().find(row => row.motionItem === from);
    row?.focus({ preventScroll: true });
    if (!intensity) return old.remove();
    const width = this.#pages.offsetWidth;
    const sign = (forward ? 1 : -1) * (isRtl(this) ? -1 : 1);
    const depth = .08 * intensity;
    const spring = (ratio, stiffness) => { const { duration, easing } = springCurve(ratio, stiffness); return { duration, easing, fill: 'backwards' }; };
    page.animate({ translate: [`${width * sign * intensity / 4}px`, '0px'] }, spring(damping(.65), 460));
    page.animate({ scale: [forward ? 1 + depth : 1 - depth, 1] }, spring(damping(.55), 420));
    page.animate({ opacity: [0, 1] }, { duration: 200, delay: 60, fill: 'backwards' });
    page.animate({ filter: [`blur(${16 * intensity}px)`, 'blur(0px)'] }, { duration: 260, easing: 'ease' });
    old.animate({ translate: ['0px', `${-width * sign * intensity / 4}px`] }, { ...spring(1, 520), fill: 'forwards' });
    old.animate({ scale: [1, forward ? 1 - depth : 1 + depth] }, { ...spring(1, 520), fill: 'forwards' });
    old.animate({ filter: ['blur(0px)', `blur(${16 * intensity}px)`] }, { duration: 260, easing: 'ease', fill: 'forwards' });
    old.animate({ opacity: [1, 0] }, { duration: 140, fill: 'forwards' }).finished.then(() => old.remove(), () => {});
    this.$('.shape').animate({ transformOrigin: ['50% 0', '50% 0'], scale: [`${1 + .03 * intensity} ${1 - .04 * intensity}`, '1 1'] }, spring(damping(.6), 340));
  }

  // ----- input -----

  #rows() { return this.#page ? [...this.#page.querySelectorAll('a.menu-row, .menu-row:enabled')] : []; }
  #first() {
    const rows = this.#rows();
    (rows.find(row => row.getAttribute('aria-current') === 'true') ?? rows[0])?.focus({ preventScroll: true });
  }
  #click(event) {
    const row = event.composedPath().find(node => node.classList?.contains('menu-row'));
    if (!row || !this.expanded || row.closest('.leaving')) return;
    if (row.dataset.back !== undefined) return this.#go(this.#parent(), false);
    const item = row.motionItem;
    if (item.items.length) return this.#go(item, true);
    event.stopPropagation();
    const click = new MouseEvent('click', { bubbles: true, cancelable: true, composed: true, ctrlKey: event.ctrlKey, metaKey: event.metaKey, shiftKey: event.shiftKey });
    if (item.hasAttribute('checked') || item.hasAttribute('checkable')) { item.setAttribute('checkable', ''); item.checked = !item.checked; }
    if (!item.dispatchEvent(click)) event.preventDefault();
    this.emit('select', { item, value: item.value || item.text });
    if (!item.keepOpen) this.close();
  }
  #parent() {
    const parent = this.#folder?.parentElement;
    return parent instanceof MotionMenuItem ? parent : null;
  }
  #key(event) {
    const active = this.shadowRoot.activeElement;
    const into = isRtl(this) ? 'ArrowLeft' : 'ArrowRight';
    const out = isRtl(this) ? 'ArrowRight' : 'ArrowLeft';
    if (event.key === 'Escape' || event.key === out && this.#folder) {
      event.preventDefault();
      event.stopPropagation();
      if (this.#folder) this.#go(this.#parent(), false); else this.close();
    } else if (event.key === 'Tab') this.close();
    else if (event.key === into && active?.motionItem?.items.length) { event.preventDefault(); this.#go(active.motionItem, true); }
    else this.#keys.key(event, active);
  }
}
defineMotion('motion-menu', MotionMenu);
