import { MotionElement, MotionTimeline, clamp, cubicBezier, defineMotion, haptic, lerp, motionLevel, smooth } from './motion-core.js';
import { actionsOf, choose } from './motion-actions.js';
import { faceStyles, neck, pill } from './motion-face.js';
import { lightOf, setLight } from './motion-glass.js';

const closed = 80, opened = 56, rowHeight = 56, actionGap = 4, toggleGap = 8;
const phase = (t, from, to) => smooth((t - from) / (to - from));

/** Android's `fabLobes`: the button first, then the actions as they rise out of it and spread. */
function fabLobes(progress, shrink, widths, press, energy) {
  const diameter = lerp(closed, opened, shrink), joined = phase(progress, .04, .22) - phase(progress, .40, .56);
  const lobes = [{ width: diameter, height: diameter, rise: closed - diameter / 2, radius: lerp(20, 28, shrink), reveal: 1, face: 1 - joined, inset: 0 }];
  let rise = closed / 2;
  widths.forEach((width, i) => {
    const t = progress - i * (widths.length >= 4 ? .1 : .15), lift = phase(t, .01, .57), spread = phase(t, .21, .59);
    rise += lift * (i ? rowHeight + actionGap : closed / 2 + toggleGap + rowHeight / 2);
    const settle = (phase(t, .38, .59) - phase(t, .59, .70)) * energy, drift = phase(t, .01, .24) - phase(t, .24, .58);
    const height = lerp(opened, rowHeight, spread);
    lobes.push({
      width: lerp(opened, width, spread) + settle * 2 + press[i + 1] * 2 - Math.max(press[i], press[i + 2] ?? 0) * 2, height, rise: rise + 1.5 * settle, radius: height / 2,
      reveal: phase(t, .35, .56), face: phase(t, .35, .59), inset: (closed - opened) / 2 * (1 - phase(progress, 0, .24)) - 3 * drift,
    });
  });
  return lobes;
}

/**
 * A floating action button. With `<motion-menu-item>`s inside, it opens into them: up to four rise out
 * of it as one body that parts into pills (`animation="morph"`), or any number unroll one after another
 * (`"list"`, the default from five). `direction="side"` puts a list beside the button.
 *
 * Dispatches `toggle` and `select` (`{item, value, source}`); `source` is what a dialog can grow out of.
 */
export class MotionFab extends MotionElement {
  static observedAttributes = ['expanded', 'icon', 'label', 'animation', 'direction', 'size'];
  #timeline; #clock; #shrink; #press = []; #items = []; #widths = []; #observer = new MutationObserver(() => this.#read()); #seen = new ResizeObserver(() => this.#measure());
  #outside = event => { if (!event.composedPath().includes(this)) this.expanded = false; };
  constructor() {
    super('<div class="body" aria-hidden="true"></div><i class="probe" hidden></i><div class="list motion-text" role="menu"></div><button type="button" class="press toggle" part="button"><span class="face glass"></span><span class="symbol" aria-hidden="true"></span><span class="plus" aria-hidden="true"></span></button>', `
      ${faceStyles}
      :host { position: relative; display: inline-block; inline-size: 80px; block-size: 80px; vertical-align: middle; --one: var(--motion-fab-background, var(--mat-sys-primary-container, #eaddff)); --one-ink: var(--motion-fab-color, var(--mat-sys-on-primary-container, #21005d)); --two: var(--motion-fab-open-background, var(--mat-sys-primary, #65558f)); --two-ink: var(--motion-fab-open-color, var(--mat-sys-on-primary, #fff)); }
      :host([size=small]) { inline-size: 56px; block-size: 56px; }
      .body { position: absolute; pointer-events: none; backdrop-filter: blur(16px); }
      .press { position: absolute; --glass: .9; --glass-fill: transparent; } .press .face { opacity: var(--shown, 1); }
      .row { block-size: 56px; border-radius: 28px; font-size: 16px; font-weight: 600; white-space: nowrap; gap: 8px; padding-inline: 24px; --tall: 56; --glass-ink: var(--one-ink); }
      .row { justify-content: flex-start; } .row .label { overflow: hidden; } .row .symbol { --symbol-weight: 500; }
      .row > :not(.face) { opacity: var(--reveal, 1); } .row[hidden] { display: inline-flex !important; visibility: hidden; }
      .toggle { --tall: 80; --glass-ink: color-mix(in oklab, var(--one-ink), var(--two-ink) calc(var(--on, 0) * 100%)); }
      .toggle .symbol { --symbol-size: 28px; } .plus { position: absolute !important; inline-size: 28px; block-size: 28px; background: linear-gradient(currentColor 0 0) 50%/72% 9% no-repeat, linear-gradient(currentColor 0 0) 50%/9% 72% no-repeat; }
      .list { position: absolute; inset: 0; pointer-events: none; } .list .press { pointer-events: auto; } .list[data-off] .press { pointer-events: none; }
      /* A list unrolls beside or above its button. */
      :host([data-list]) .list { inset: auto 0 calc(100% - 16px) auto; direction: ltr; display: flex; flex-direction: column; align-items: flex-end; gap: 4px; max-block-size: calc(100dvh - 120px); overflow: auto; scrollbar-width: none; }
      :host([data-list][data-left]) .list { right: auto; left: 0; align-items: flex-start; }
      :host([data-list][direction=side]) .list { inset: 0 100% auto auto; margin: 0 8px; align-items: flex-end; } :host([data-list][direction=side][data-left]) .list { right: auto; left: 100%; align-items: flex-start; }
      :host([data-list]) .row { position: relative; flex: none; --glass-fill: var(--two); --glass-ink: var(--two-ink); overflow: clip; min-inline-size: 0; transition: opacity var(--tone-ms) linear, filter var(--tone-ms) linear, visibility 0s; }
      :host([data-list]) .row[hidden] { opacity: 0; filter: blur(calc(var(--lively) * 6px)); transition: opacity var(--tone-ms) linear, filter var(--tone-ms) linear, visibility 0s var(--tone-ms); }
      
      @supports not (backdrop-filter: blur(1px)) { .body { opacity: 1 !important; } }`);
    this.$('.toggle').addEventListener('click', event => { if (!this.#items.length) return; event.stopPropagation(); this.expanded = !this.expanded; });
    this.shadowRoot.addEventListener('keydown', event => this.#key(event));
  }
  get #list() { return this.getAttribute('animation') === 'list' || this.#items.length > 4 && this.getAttribute('animation') !== 'morph' || this.getAttribute('direction') === 'side'; }
  /** What a dialog or a menu grows out of. */
  motionMorphSource() { return { element: this.$('.toggle'), fill: getComputedStyle(this.$('.probe')).backgroundColor, hides: this }; }
  motionMorphCopy() {
    const copy = document.createElement('span'), mark = this.$(this.$('.plus').hidden ? '.toggle .symbol' : '.plus').cloneNode(true), look = getComputedStyle(this.$(this.$('.plus').hidden ? '.toggle .symbol' : '.plus'));
    for (const name of ['inlineSize', 'blockSize', 'font', 'color', 'background', 'rotate']) mark.style[name] = look[name];
    Object.assign(copy.style, { display: 'grid', placeItems: 'center' });
    mark.style.position = 'static';
    copy.append(mark);
    return copy;
  }
  connectedCallback() {
    this.#timeline = new MotionTimeline(() => this.#paint());
    this.#clock = this.#timeline.track(Number(this.expanded)); this.#shrink = this.#timeline.track(Number(this.expanded));
    super.connectedCallback();
    this.#observer.observe(this, { childList: true, subtree: true, attributes: true, attributeFilter: ['label', 'icon', 'hidden', 'disabled'] });
    this.#read();
    this.#go();
  }
  disconnectedCallback() { super.disconnectedCallback(); this.#observer.disconnect(); this.#seen.disconnect(); this.#timeline.dispose(); this.#timeline = null; removeEventListener('pointerdown', this.#outside, true); }
  attributeChangedCallback(name, before, after) {
    if (!this.#timeline || before === after) return;
    if (name === 'expanded') { this.#go(); this.emit('toggle', { expanded: this.expanded }); if (!this.expanded && this.$('.list').contains(this.shadowRoot.activeElement)) this.$('.toggle').focus({ preventScroll: true }); } else this.#read();
  }
  focus(options) { this.$('.toggle').focus(options); }
  #read() {
    this.#items = actionsOf(this);
    const toggle = this.$('.toggle'), plus = !this.icon || this.icon === 'add';
    toggle.querySelector('.symbol').textContent = plus ? '' : this.icon; toggle.querySelector('.plus').hidden = !plus;
    toggle.setAttribute('aria-label', this.label || 'Add');
    if (this.#items.length) toggle.setAttribute('aria-haspopup', 'menu'); else toggle.removeAttribute('aria-haspopup');
    this.toggleAttribute('data-list', this.#list);
    this.$('.list').replaceChildren(...this.#items.map((item, i) => {
      const row = document.createElement('button');
      row.type = 'button'; row.role = 'menuitem'; row.className = 'press row'; row.dir = this.matches(':dir(rtl)') ? 'rtl' : 'ltr'; row.disabled = item.disabled; row.part.add('action');
      row.innerHTML = '<span class="face glass"></span><span class="symbol" aria-hidden="true"></span><span class="label"></span>';
      row.children[1].textContent = item.icon; row.children[2].textContent = item.text;
      setLight(row.firstChild, lightOf(item.text, i));
      row.addEventListener('click', event => { event.stopPropagation(); if (!item.keepOpen) this.expanded = false; choose(this, item, { source: this }); });
      return row;
    }));
    setLight(toggle.firstChild, lightOf(this.label));
    // The first action stands on top, so the last one leaves the button first.
    this.#press = [toggle, ...[...this.$('.list').children].reverse()].map((button, i) => {
      const track = this.#press[i] ?? this.#timeline.track(0);
      const press = on => { const level = motionLevel(this); if (level === 'none') track.snap(0); else if (level === 'low') track.tween(on, 85); else track.spring(on, { dampingRatio: level === 'high' ? .58 : .78, stiffness: 540 }); };
      if (!button.motionPress) { button.motionPress = true; button.addEventListener('pointerdown', () => press(1)); for (const type of ['pointerup', 'pointercancel', 'pointerleave']) button.addEventListener(type, () => press(0)); }
      return track;
    });
    this.#measure();
    this.#seen.disconnect();
    if (!this.#list) for (const row of this.$('.list').children) for (const part of [...row.children].slice(1)) this.#seen.observe(part);
  }
  #measure() {
    this.#widths = this.#list ? [] : [...this.$('.list').children].reverse().map(row => {
      const [, symbol, label] = row.children;
      return Math.min(innerWidth - 32, Math.ceil(label.scrollWidth) + (symbol.textContent ? 32 : 0) + 48);
    });
    this.#paint();
  }
  #go() {
    const level = motionLevel(this), on = Number(this.expanded);
    this.$('.toggle').setAttribute('aria-expanded', String(this.expanded));
    if (!this.#items.length) this.$('.toggle').removeAttribute('aria-expanded');
    haptic(this);
    if (on) { const box = this.getBoundingClientRect(); this.toggleAttribute('data-left', box.left + box.width / 2 < innerWidth / 2); }
    const duration = { none: 0, low: 120, medium: on ? 400 : 440, high: on ? 455 : 490 }[level];
    this.#shrink.tween(on, duration * .62 * Math.abs(this.#shrink.value - on), cubicBezier(.3, 0, .25, 1));
    this.#clock.tween(on, duration * Math.abs(this.#clock.value - on), on ? t => t : cubicBezier(.2, .55, .4, .86));
    if (on) addEventListener('pointerdown', this.#outside, true); else removeEventListener('pointerdown', this.#outside, true);
    if (this.#list) this.#unroll(on, { none: 0, low: 90, medium: 140, high: 220 }[level]);
    this.#paint();
  }
  /** A list's rows open one after another, nearest the button first. */
  #unroll(on, time) {
    const rows = [...this.$('.list').children], side = this.getAttribute('direction') === 'side', step = time / Math.max(1, rows.length);
    if (!side) rows.reverse();
    rows.forEach((row, i) => {
      clearTimeout(row.clock);
      row.clock = setTimeout(() => {
        row.hidden = !on;
        if (!time || !on || !row.animate) return;
        const full = row.offsetWidth, style = getComputedStyle(this);
        row.animate({ width: ['56px', `${full}px`], scale: [.9, 1] }, { duration: parseFloat(style.getPropertyValue('--shape-ms')) || 300, easing: style.getPropertyValue('--shape-ease') || 'ease' });
      }, (on ? i : rows.length - 1 - i) * step);
    });
  }
  #paint() {
    if (!this.#timeline) return;
    const scale = this.getAttribute('size') === 'small' ? .7 : 1, left = this.hasAttribute('data-left'), list = this.#list, level = motionLevel(this);
    const lobes = fabLobes(this.#clock.value, this.#shrink.value, this.#widths, this.#press.map(track => track.value), level === 'high' ? 1 : 0);
    // A small button starts at the size it opens to, so it only turns.
    if (scale < 1) { const by = 1 - this.#shrink.value; Object.assign(lobes[0], { width: 56, height: 56, rise: closed - 28, radius: lerp(16, 28, 1 - by) }); lobes.slice(1).forEach(lobe => { lobe.inset *= 0; }); }
    const wide = Math.max(closed, ...lobes.map(lobe => lobe.width + Math.max(0, lobe.inset))) + 12, tall = Math.max(closed, ...lobes.map(lobe => lobe.rise + lobe.height / 2)) + 12;
    const body = this.$('.body'), toggle = this.$('.toggle'), rows = [...this.$('.list').children].reverse(), low = scale < 1 ? 24 : 0;
    const boxes = lobes.map(lobe => ({ x: left ? 6 + lobe.inset : wide - 6 - lobe.width - lobe.inset, y: tall - 6 - lobe.rise - lobe.height / 2 + low, width: lobe.width, height: lobe.height }));
    const shown = lobes.map((lobe, i) => i === 0 || this.#clock.value > 0);
    let path = '';
    boxes.forEach((box, i) => { if (shown[i]) { const grow = this.#press[i]?.value ?? 0; path += pill(box.x - grow, box.y - grow, box.width + 2 * grow, box.height + 2 * grow, lobes[i].radius + grow) + (i && shown[i - 1] ? neck(box, boxes[i - 1]) : ''); } });
    const toggled = phase(this.#shrink.value, .08, .87) * (this.#items.length ? 1 : 0), seam = boxes[0].y, spread = 6 + 18 * (1 - lobes[0].face);
    const fill = `color-mix(in oklab, var(--one), var(--two) ${(toggled * 100).toFixed(1)}%)`;
    const glassy = color => `color-mix(in srgb, ${color} 86%, transparent)`;
    Object.assign(body.style, {
      width: `${wide}px`, height: `${tall}px`, [left ? 'right' : 'left']: 'auto', [left ? 'left' : 'right']: '-6px', bottom: '-6px', clipPath: `path('${path}')`,
      background: `linear-gradient(${glassy('var(--one)')} ${(seam - spread).toFixed(1)}px, ${glassy(fill)} ${(seam + spread).toFixed(1)}px)`,
    });
    this.$('.probe').style.backgroundColor = fill;
    const place = (button, box, lobe) => Object.assign(button.style, { width: `${box.width}px`, height: `${box.height}px`, borderRadius: `${lobe.radius}px`, [left ? 'right' : 'left']: 'auto', [left ? 'left' : 'right']: `${lobe.inset}px`, bottom: `${lobe.rise - lobe.height / 2 - low}px` });
    place(toggle, boxes[0], lobes[0]);
    toggle.style.setProperty('--shown', lobes[0].face); toggle.style.setProperty('--on', toggled); toggle.style.setProperty('--glass-fill', 'transparent');
    const mark = this.#shrink.value * 45, icon = lerp(28, 20, this.#shrink.value) * (scale < 1 ? .86 : 1);
    toggle.querySelector('.plus').style.cssText = `rotate:${mark}deg;inline-size:${icon}px;block-size:${icon}px`;
    toggle.querySelector('.symbol').style.setProperty('--symbol-size', `${icon}px`);
    this.$('.list').toggleAttribute('data-off', !this.expanded);
    if (list) { rows.forEach(row => { row.tabIndex = this.expanded ? 0 : -1; if (!this.expanded && this.#clock.value === 0) row.hidden = true; }); return; }
    rows.forEach((row, i) => {
      const lobe = lobes[i + 1];
      place(row, boxes[i + 1], lobe);
      row.hidden = lobe.reveal === 0; row.tabIndex = this.expanded ? 0 : -1;
      row.style.setProperty('--reveal', lobe.reveal); row.style.setProperty('--shown', lobe.face);
    });
  }
  #key(event) {
    if (event.key === 'Escape' && this.expanded) { event.stopPropagation(); this.expanded = false; this.$('.toggle').focus(); return; }
    const step = { ArrowUp: -1, ArrowDown: 1, Home: -99, End: 99 }[event.key];
    if (!step || !this.#items.length) return;
    event.preventDefault();
    if (!this.expanded) this.expanded = true;
    const all = [...[...this.$('.list').children].filter(button => !button.disabled), this.$('.toggle')];
    if (this.getAttribute('direction') === 'side') all.unshift(all.pop());
    all[clamp(all.indexOf(this.shadowRoot.activeElement) + step, 0, all.length - 1)].focus();
  }
}
MotionFab.reflect({ expanded: Boolean, icon: String, label: String });
defineMotion('motion-fab', MotionFab);
