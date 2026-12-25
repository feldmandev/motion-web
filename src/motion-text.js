import { MotionElement, defineMotion, isRtl, motionIsLively, motionLevel, springCurve } from './motion-core.js';
import { motionArrive } from './motion-effects.js';

const spring = (damping, stiffness) => { const { duration, easing } = springCurve(damping, stiffness); return { duration, easing }; };

/**
 * Text that moves when it changes. `kind` is `roll` (default: the old value slides off as the new one
 * comes, `down` turns it around), `flap` (a station board, for times and numbers) or `arrive` (word by word).
 * With `fit` it stays on one line and shrinks to the room it has, down to `min` px.
 */
export class MotionText extends MotionElement {
  static observedAttributes = ['text', 'kind', 'fit', 'min', 'order'];
  #now = null; #run = 0; #font = 0;
  #observer = new MutationObserver(() => this.#sync());
  #size = new ResizeObserver(() => this.#fit());
  constructor() {
    super('<span class="say"><slot></slot></span><span class="show" dir="auto" aria-hidden="true"></span>', `
      :host { position: relative; display: inline-block; vertical-align: bottom; max-inline-size: 100%; } :host([fit]) { display: block; min-inline-size: 0; }
      .say { position: absolute; inset: 0; overflow: hidden; opacity: 0; pointer-events: none; white-space: nowrap; }
      .show { display: inline-grid; } .show > span { grid-area: 1/1; white-space: pre; }
      :host([kind=arrive]) .show { display: block; } .word { display: inline-block; white-space: pre; }
      :host([kind=flap]) .show { display: inline-flex; direction: ltr; font-feature-settings: 'tnum'; }
      :host([kind=flap]) .show > .flap { position: relative; display: inline-block; perspective: 240px; }
      .flap > b { font-weight: inherit; display: inline-block; } .flap > b:not(:first-child) { position: absolute; inset: 0; } .flap .top { clip-path: inset(0 -4px 50%); } .flap .low { clip-path: inset(50% -4px 0); }
      .flap .hide { visibility: hidden; }
      :host(:not([kind=arrive], [kind=flap])) .show { font-feature-settings: 'tnum'; transition: inline-size var(--room-ms) var(--room-ease); }
      :host([fit]) .show, :host([fit]) .show > span { white-space: pre; }`);
  }
  get value() { return (this.getAttribute('text') ?? this.textContent).replace(/\s+/g, ' ').trim(); }
  connectedCallback() { super.connectedCallback(); this.#observer.observe(this, { childList: true, characterData: true, subtree: true }); this.#size.observe(this); this.#sync(); document.fonts.ready.then(() => this.#fit()); }
  disconnectedCallback() { super.disconnectedCallback(); this.#observer.disconnect(); this.#size.disconnect(); this.#run++; }
  attributeChangedCallback(name) { if (this.#now === null) return; if (name === 'kind') { this.#now = null; this.$('.show').replaceChildren(); } this.#sync(); if (name !== 'text') this.#fit(); }
  /** Plays the way it arrived again. */
  replay() { const show = this.$('.show'); this.#now = null; show.replaceChildren(); this.#sync(); }
  #sync() {
    const next = this.value, before = this.#now;
    if (next === before) return;
    this.#now = next;
    if (this.hasAttribute('text')) { this.setAttribute('aria-label', next); this.setAttribute('role', 'text'); }
    const kind = this.getAttribute('kind');
    if (kind === 'arrive') this.#arrive(next); else if (kind === 'flap') this.#flap(before, next); else this.#roll(before, next);
    this.#fit();
  }
  #arrive(text) {
    const order = Number(this.getAttribute('order')) || 0, words = text.split(' ');
    this.$('.show').replaceChildren(...words.map((word, i) => { const span = document.createElement('span'); span.className = 'word'; span.textContent = i < words.length - 1 ? `${word} ` : word; return span; }));
    // Words keep the order of their own language; the block stays on the page's side.
    if (getComputedStyle(this).textAlign === 'start') this.$('.show').style.textAlign = isRtl(this) ? 'right' : 'left';
    [...this.$('.show').children].forEach((word, i) => motionArrive(word, { order: order + i, step: 60 }));
  }
  #roll(before, text) {
    const show = this.$('.show'), old = show.lastElementChild, now = document.createElement('span'), was = show.offsetWidth;
    now.textContent = text;
    if (old && before !== null && motionLevel(this) !== 'none') {
      const way = this.hasAttribute('down') ? -1 : 1, half = now.offsetHeight / 2 || show.offsetHeight / 2, curve = spring(1, 700);
      for (const extra of [...show.children].slice(0, -1)) extra.remove();
      old.style.position = 'absolute';
      show.append(now);
      old.animate({ translate: ['0 0', `0 ${-way * half}px`] }, { ...curve, fill: 'forwards' });
      old.animate({ opacity: [1, 0] }, { duration: 90, fill: 'forwards' }).finished.finally(() => old.remove());
      now.animate({ translate: [`0 ${way * half}px`, '0 0'] }, curve); now.animate({ opacity: [0, 1] }, { duration: 160, delay: 30, fill: 'backwards' });
      const full = now.offsetWidth;
      if (Math.abs(full - was) > .5) show.animate({ width: [`${was}px`, `${full}px`] }, curve);
    } else show.replaceChildren(now);
  }
  async #flap(before, text) {
    const show = this.$('.show'), run = ++this.#run, lively = motionIsLively(motionLevel(this)), order = Number(this.getAttribute('order')) || 0, first = before === null;
    while (show.children.length > text.length) show.lastChild.remove();
    [...text].forEach(async (to, i) => {
      let cell = show.children[i];
      if (!cell) { cell = document.createElement('span'); cell.className = 'flap'; cell.at = first && lively && /\d/.test(to) ? '0' : lively && !first ? ' ' : to; cell.innerHTML = '<b></b>'; cell.firstChild.textContent = cell.at; show.append(cell); }
      const from = cell.at;
      if (from === to) return;
      if (!lively) { cell.at = to; cell.innerHTML = '<b></b>'; cell.firstChild.textContent = to; return; }
      if (first) await new Promise(done => setTimeout(done, order * 90 + i * 45));
      let steps = [to];
      if (/\d/.test(from) && /\d/.test(to)) { const a = Number(from), up = (Number(to) - a + 10) % 10; steps = Array.from({ length: Math.min(4, up) }, (_, k) => String(up <= 4 || k < 3 ? (a + k + 1) % 10 : Number(to))); }
      for (const next of steps) { if (run !== this.#run || !this.isConnected) return; await this.#turn(cell, cell.at, next, steps.length > 1 ? 85 : 170); }
    });
  }
  /** One card falls: its top half folds down over the old bottom. */
  async #turn(cell, from, to, duration) {
    cell.at = to;
    cell.innerHTML = '<b class="hide"></b><b class="top"></b><b class="low"></b><b class="top"></b><b class="low"></b>';
    const [hold, top, low, falling, landing] = cell.children;
    hold.textContent = top.textContent = landing.textContent = to; low.textContent = falling.textContent = from;
    falling.animate({ transform: ['rotateX(0deg)', 'rotateX(-90deg)', 'rotateX(-90deg)'] }, { duration, fill: 'forwards' });
    await landing.animate({ transform: ['rotateX(90deg)', 'rotateX(90deg)', 'rotateX(0deg)'] }, { duration, fill: 'backwards' }).finished.catch(() => {});
    if (cell.at === to) { cell.innerHTML = '<b></b>'; cell.firstChild.textContent = to; }
  }
  #fit() {
    const show = this.$('.show');
    if (!this.hasAttribute('fit')) { if (this.#font) { show.style.fontSize = ''; this.#font = 0; } return; }
    show.style.fontSize = '';
    const full = parseFloat(getComputedStyle(show).fontSize), least = Math.min(full, Number(this.getAttribute('min')) || 10), wide = (show.lastElementChild ?? show).getBoundingClientRect().width, room = this.clientWidth;
    this.#font = wide > room && room > 0 ? Math.max(least, Math.floor(full * room / wide * 2) / 2) : full;
    show.style.fontSize = this.#font < full ? `${this.#font}px` : '';
  }
}
MotionText.reflect({ text: String, kind: String });
defineMotion('motion-text', MotionText);
