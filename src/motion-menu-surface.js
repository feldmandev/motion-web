import { MotionTimeline, clamp, cubicBezier, isRtl, lerp, motionLevel, smooth, visibleFill, visualStyle } from './motion-core.js';

// Android's `dropdownMorphSpec`.
const specs = {
  medium: { open: 315, close: 215, damping: .76, stiffness: 570, menuVelocity: 80, recoil: .25, settle: [.7, .78, 570] },
  high: { open: 375, close: 245, damping: .68, stiffness: 430, menuVelocity: 130, recoil: .4, settle: [.95, .7, 533] },
};
const separated = .84;
const growShare = .82;
const grow = t => .35 * t + .65 * t * t;
const settleOut = t => 1 - (1 - t) ** 3;
const closeEasing = cubicBezier(.3, 0, .3, 1);

/** Menu geometry, the same on every platform: a 20 shell, 6 around 14 rows, 2 between them. */
export const MENU = { radius: 20, padding: 6, gap: 4, maxHeight: 320, minWidth: 112, maxWidth: 320, edge: 8 };

export const menuSurfaceStyles = `
  .popup {
    position: fixed; inset: 0 auto auto 0; inline-size: 0; block-size: 0; margin: 0; padding: 0; border: 0;
    overflow: visible; background: none; color: var(--mat-sys-on-surface, #1d1b20);
  }
  .shape {
    position: absolute; left: 0; top: 0; overflow: hidden;
    --menu-tone: color-mix(in srgb, var(--mat-sys-surface-container-low, #f7f2fa) 92%, var(--mat-sys-surface-tint, var(--mat-sys-primary, #65558f)));
    --menu-fill: var(--motion-menu-background, var(--menu-tone));
    background: var(--menu-fill); border-radius: var(--menu-radius, ${MENU.radius}px);
    box-shadow: 0 8px 24px rgb(0 0 0 / calc(.19 * var(--lift, 1))), 0 2px 6px rgb(0 0 0 / calc(.12 * var(--lift, 1)));
  }
  @supports (backdrop-filter: blur(1px)) {
    .popup:not([data-opaque]) .shape { background: color-mix(in srgb, var(--menu-fill) 92%, transparent); backdrop-filter: blur(32px); }
  }
  .panel { position: absolute; left: 0; top: 0; overflow: hidden auto; overscroll-behavior: contain; padding: ${MENU.padding}px; scrollbar-width: thin; }
  .source-copy { position: absolute; left: 50%; top: 50%; pointer-events: none; }
  .source-copy:empty { display: none; }
  @media (forced-colors: active) { .shape { outline: 1px solid CanvasText; } }
`;
export const menuSurfaceMarkup = panel => `
  <div class="popup motion-text" part="popup" popover="manual">
    <div class="shape" part="menu"><div class="source-copy" aria-hidden="true" inert></div>${panel}</div>
  </div>`;

// ----- Transform: one surface from the source to the menu -----

/** Android's `dropdownTransformBounds`: shrink a little toward the menu, then grow into it. */
export function transformBounds(progress, source, target) {
  const p = clamp(progress);
  const travel = smooth(p);
  const shrink = smooth(p / .25);
  const growth = smooth((p - .2) / .8);
  const width = source.width * (1 - .06 * shrink) + (target.width - source.width * .94) * growth;
  const height = source.height * (1 - .06 * shrink) + (target.height - source.height * .94) * growth;
  const x = lerp(source.left + source.width / 2, target.left + target.width / 2, travel);
  const y = lerp(source.top + source.height / 2, target.top + target.height / 2, travel);
  return { left: x - width / 2, top: y - height / 2, width, height };
}

// ----- Morph: the menu grows out of the source's edge and lets go of it -----

const growth = p => smooth(p / .88);
const overlap = (p, height) => height * (1 - smooth((p - .2) / .64));
const connection = p => 1 - smooth((p - .48) / .36);
const pushed = (p, spring) => spring * smooth((p - .84) / .16);

function bodyRadius(p, width, height, resting, wide) {
  const limit = Math.min(width, height) / 2;
  const bubble = wide ? Math.min(limit, resting * 1.5) : limit;
  return Math.min(limit, lerp(bubble, resting, smooth((p - .25) / .59)));
}
function distance(x, y, box, radius) {
  const qx = Math.abs(x - box.left - box.width / 2) - box.width / 2 + radius;
  const qy = Math.abs(y - box.top - box.height / 2) - box.height / 2 + radius;
  return Math.min(Math.max(qx, qy), 0) + Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) - radius;
}
function union(a, b, blend) {
  if (blend <= .01) return Math.min(a, b);
  const h = Math.max(0, (blend - Math.abs(a - b)) / blend);
  return Math.min(a, b) - h * h * blend * .25;
}

/** The outline of the source and menu as one shape, traced a row at a time. */
function joinedContours(source, sourceRadius, body, radius, blend, step = 1) {
  const at = (x, y) => union(distance(x, y, source, sourceRadius), distance(x, y, body, radius), blend);
  const contours = [];
  let left = [], right = [];
  const finish = () => {
    if (left.length > 1) contours.push([...left, ...right.reverse()]);
    left = []; right = [];
  };
  const minX = Math.min(source.left, body.left) - blend - step;
  const maxX = Math.max(source.left + source.width, body.left + body.width) + blend + step;
  const top = Math.min(source.top, body.top) - blend / 4 - step;
  const bottom = Math.max(source.top + source.height, body.top + body.height) + blend / 4 + step;
  const middles = [source.left + source.width / 2, body.left + body.width / 2].sort((a, b) => a - b);
  for (let y = top; y <= bottom; y += step) {
    let [low, high] = middles;
    if (low !== high) for (let i = 0; i < 14; i++) {
      const a = low + (high - low) / 3, b = high - (high - low) / 3;
      if (at(a, y) < at(b, y)) high = b; else low = a;
    }
    const center = (low + high) / 2;
    if (at(center, y) > 0) { finish(); continue; }
    const edge = (outside, inside) => {
      for (let i = 0; i < 12; i++) { const mid = (outside + inside) / 2; if (at(mid, y) > 0) outside = mid; else inside = mid; }
      return (outside + inside) / 2;
    };
    left.push([edge(minX, center), y]);
    right.push([edge(maxX, center), y]);
  }
  finish();
  return contours;
}
const roundedPath = ({ left, top, width, height }, radius) => {
  const r = Math.min(radius, width / 2, height / 2);
  return `M${left + r} ${top}h${width - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${height - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - width}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - height}a${r} ${r} 0 0 1 ${r} ${-r}z`;
};

const looks = ['display', 'flex', 'flexDirection', 'flexWrap', 'alignItems', 'alignSelf', 'justifyContent', 'justifySelf', 'placeItems', 'gap', 'gridTemplateColumns', 'gridTemplateRows',
  'gridArea', 'width', 'height', 'minWidth', 'minHeight', 'boxSizing', 'padding', 'margin', 'position', 'inset', 'color', 'fill', 'stroke', 'strokeWidth', 'backgroundColor', 'backgroundImage',
  'backgroundSize', 'backgroundPosition', 'borderRadius', 'borderStyle', 'borderWidth', 'borderColor', 'font', 'fontVariationSettings', 'fontFeatureSettings', 'letterSpacing', 'lineHeight',
  'textAlign', 'textTransform', 'textDecoration', 'textOverflow', 'whiteSpace', 'overflow', 'opacity', 'objectFit', 'transform', 'rotate', 'scale', 'translate', 'direction', 'verticalAlign', 'WebkitTextFillColor'];

/** A copy of an element that keeps its look outside the page's stylesheets. */
export function copyLook(source) {
  if (source.motionMorphCopy) return source.motionMorphCopy();
  const copy = source.cloneNode(true);
  const from = [source, ...source.querySelectorAll('*')];
  const to = [copy, ...copy.querySelectorAll('*')];
  // Read everything before writing, so the page is laid out once.
  const styles = from.slice(0, 60).map(node => { const style = getComputedStyle(node); return looks.map(name => style[name]); });
  styles.forEach((style, i) => {
    looks.forEach((name, j) => { to[i].style[name] = style[j]; });
    to[i].style.transition = to[i].style.animation = 'none';
  });
  return copy;
}

/** Where a source is, what it is filled with and how it is rounded. */
export function look(source) {
  const own = source.motionMorphSource?.();
  const element = own?.element ?? source;
  const style = getComputedStyle(element);
  const rect = element.getBoundingClientRect();
  const limit = Math.min(rect.width, rect.height) / 2;
  const radius = corner => {
    const value = style[`border${corner}Radius`];
    return Math.min(limit, value.includes('%') ? parseFloat(value) / 100 * rect.width : parseFloat(value) || 0);
  };
  return { rect, fill: own?.fill ?? visibleFill(element), radii: ['TopLeft', 'TopRight', 'BottomRight', 'BottomLeft'].map(radius) };
}

/**
 * Opens a panel out of a source and folds it back, for every Motion menu.
 *
 * - `transform`: the source itself shrinks slightly and grows into the panel. For buttons and fields.
 * - `morph`: the panel stretches out of the source's edge and separates. For rows, cards and FABs.
 * - `standard`: it fades and scales from the source, as every menu does at the Low level.
 */
export class MenuSurface {
  #host; #popup; #shape; #copy; #panel; #timeline; #progress; #spring; #recoil; #settle;
  #hidden = null; #abort = null; #placed = null; #opened = null; #run = 0;
  source = null; mode = 'transform'; align = 'auto'; point = null;
  /** Never narrower than the source, as for a field. */
  coverWidth = false;
  /** A list of choices scrolls past this height; actions use the room there is. */
  maxHeight = MENU.maxHeight;
  /** The panel's corner and its distance from the source. */
  radius = MENU.radius; gap = MENU.gap;
  isOpen = false;
  /** Called when a tap or scroll elsewhere should close the menu, and once it has gone. */
  onDismiss = () => {}; onClosed = () => {};
  /** Returns the source's content for the first frames of `transform`. */
  copySource = copyLook;

  constructor(host, root) {
    this.#host = host;
    this.#popup = root.querySelector('.popup');
    this.#shape = root.querySelector('.shape');
    this.#copy = root.querySelector('.source-copy');
    this.#panel = root.querySelector('.panel');
  }

  get visible() { return this.#popup.matches(':popover-open'); }
  get placedAbove() { return Boolean(this.#placed?.above); }

  open() {
    if (this.isOpen) return;
    this.isOpen = true;
    const run = ++this.#run;
    const level = motionLevel(this.#host);
    this.#timeline ??= this.#makeTimeline();
    const spec = specs[level];
    const wasVisible = this.visible;
    if (!wasVisible) {
      this.#progress.snap(0); this.#spring.snap(0); this.#recoil.snap(0); this.#settle.snap(1);
      this.lively = Boolean(spec) && this.mode !== 'standard' && !this.point;
      this.#popup.toggleAttribute('data-opaque', visualStyle(this.#host) === 'simple');
      this.#popup.showPopover();
      this.#look = this.point ? null : look(this.source);
      if (this.#look && this.mode === 'transform') {
        this.#makeCopy();
        this.#hideSource();
      }
    }
    this.#popup.style.pointerEvents = '';
    this.#shape.style.setProperty('--menu-radius', `${this.radius}px`);
    this.#listen();
    this.place();
    if (level === 'none') { this.#progress.snap(1); return; }
    if (!this.lively) {
      this.#progress.spring(1, level === 'low' ? { dampingRatio: 1, stiffness: 620 } : { dampingRatio: level === 'high' ? .6 : .8, stiffness: level === 'high' ? 700 : 900 });
    } else if (this.mode === 'transform') {
      this.#progress.spring(1, { dampingRatio: spec.damping, stiffness: spec.stiffness / 1.5 });
    } else this.#release(run, spec);
    this.#paint();
  }

  /** Android's grow, let go and settle, for `morph`. */
  async #release(run, spec) {
    const current = () => this.isOpen && run === this.#run;
    if (this.#progress.value === 0) this.#recoil.spring(0, { dampingRatio: spec.damping, stiffness: spec.stiffness, velocity: -spec.recoil * 3, threshold: .0002 });
    if (this.#progress.value < separated) {
      await this.#progress.tween(separated, spec.open * growShare * (1 - this.#progress.value / separated), grow);
      if (!current()) return;
    }
    const [velocity, damping, stiffness] = spec.settle;
    this.#recoil.spring(0, { dampingRatio: spec.damping, stiffness: spec.stiffness, velocity: spec.recoil, threshold: .0002 });
    this.#spring.spring(0, { dampingRatio: spec.damping, stiffness: spec.stiffness, velocity: spec.menuVelocity, threshold: .02 });
    this.#settle.spring(1, { dampingRatio: damping, stiffness, velocity, threshold: .0005 });
    await this.#progress.tween(1, spec.open * (1 - growShare) * (1 - this.#progress.value) / (1 - separated), settleOut);
    if (current()) this.#spring.snap(0);
  }

  async close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    // On its way out it no longer stands between a finger and what is under it.
    this.#popup.style.pointerEvents = 'none';
    const run = ++this.#run;
    this.#abort?.abort();
    const level = motionLevel(this.#host);
    const spec = specs[level];
    if (level === 'none' || !this.visible) { this.#progress.snap(0); this.#gone(); return; }
    this.#settle.spring(1, { stiffness: 500 });
    this.#spring.spring(0, { dampingRatio: .8, stiffness: 500 });
    const finished = this.lively && spec
      ? await this.#progress.tween(0, spec.close * clamp(this.#progress.value), closeEasing)
      : await this.#progress.tween(0, level === 'low' ? 160 : 165);
    if (!finished || run !== this.#run) return;
    this.#gone();
    // The menu is wholly inside the source before the source feels it.
    if (this.lively && spec && this.mode === 'morph') this.#recoil.spring(0, { dampingRatio: spec.damping, stiffness: spec.stiffness, velocity: spec.recoil, threshold: .0002 });
  }

  /** Ends at once, for a host that is leaving the page. */
  dispose() {
    this.isOpen = false;
    this.#run++;
    this.#abort?.abort();
    this.#timeline?.dispose();
    this.#timeline = undefined;
    this.#gone();
    if (this.source) this.source.style.scale = '';
  }

  #look = null; #wide = false; #from = null; #fit;
  #makeTimeline() {
    const timeline = new MotionTimeline(() => this.#paint());
    this.#progress = timeline.track(0); this.#spring = timeline.track(0);
    this.#recoil = timeline.track(0); this.#settle = timeline.track(1);
    this.#fit = timeline.track(1);
    return timeline;
  }
  #gone() {
    if (this.visible) this.#popup.hidePopover();
    this.#hidden?.cancel();
    this.#hidden = null;
    this.#copy.replaceChildren();
    this.#placed = null;
    this.onClosed();
  }
  /** The popup shows the source's surface now. An animation hides the real one without touching its styles or focus. */
  #hideSource() {
    const own = this.source.motionMorphSource?.();
    this.#hidden = (own?.hides ?? own?.element ?? this.source).animate({ opacity: [0, 0] }, { duration: 1, fill: 'forwards' });
  }
  #makeCopy() {
    const copy = this.copySource(this.source);
    for (const node of [copy, ...copy.querySelectorAll('[id]')]) node.removeAttribute('id');
    copy.setAttribute('data-morph-copy', '');
    copy.setAttribute('aria-hidden', 'true');
    Object.assign(copy.style, { background: 'transparent', borderColor: 'transparent', boxShadow: 'none', margin: '0', position: 'static', inlineSize: '100%', blockSize: '100%', transform: 'none', opacity: '1' });
    this.#copy.replaceChildren(copy);
  }

  #listen() {
    this.#abort?.abort();
    this.#abort = new AbortController();
    const options = { signal: this.#abort.signal, capture: true };
    const document = this.#host.ownerDocument;
    const inside = event => event.composedPath().some(node => node === this.#popup || node === this.source && !this.point);
    document.addEventListener('pointerdown', event => { if (!inside(event)) this.onDismiss(event); }, options);
    document.addEventListener('scroll', event => {
      if (event.composedPath().includes(this.#popup)) return;
      const now = this.#anchor();
      if (Math.abs(now.top - this.#opened.top) > 6 || Math.abs(now.left - this.#opened.left) > 6) this.onDismiss(event);
      else this.place();
    }, options);
    addEventListener('resize', () => this.place(), options);
    visualViewport?.addEventListener('resize', () => this.place(), options);
    document.addEventListener('close', event => { if (event.target.contains?.(this.#host)) this.onDismiss(event); }, options);
    this.#opened = this.#anchor();
  }

  #anchor() {
    if (this.point) return { left: this.point.x, top: this.point.y, width: 0, height: 0, right: this.point.x, bottom: this.point.y };
    const element = this.source.motionMorphSource?.().element ?? this.source;
    return element.getBoundingClientRect();
  }

  /** After the panel changed page: the top edge stays where it is and the size follows on a spring. */
  resize(spring) {
    if (!this.visible || !this.#placed) return;
    const { target } = this.#placed;
    const from = this.#from && this.#fit.running ? this.#fitted() : target;
    this.place(target.top);
    if (!spring || motionLevel(this.#host) === 'none') return;
    this.#from = from;
    this.#fit.snap(0);
    this.#fit.spring(1, spring);
    this.#paint();
  }
  #fitted() {
    const { target } = this.#placed;
    if (!this.#from || !this.#fit.running) return target;
    const t = this.#fit.value;
    return Object.fromEntries(['left', 'top', 'width', 'height'].map(key => [key, lerp(this.#from[key], target[key], t)]));
  }

  /** Measures the panel and decides where it goes. Called again when its content changes. */
  place(keepTop) {
    if (!this.visible) return;
    const anchor = this.#anchor();
    const view = globalThis.visualViewport;
    const area = {
      left: (view?.offsetLeft ?? 0) + MENU.edge, top: (view?.offsetTop ?? 0) + MENU.edge,
      right: (view?.offsetLeft ?? 0) + (view?.width ?? innerWidth) - MENU.edge, bottom: (view?.offsetTop ?? 0) + (view?.height ?? innerHeight) - MENU.edge,
    };
    const covers = this.mode === 'transform' && !this.point;
    const gap = covers ? 0 : this.gap;
    const spaceBelow = area.bottom - (covers ? anchor.top : anchor.bottom + gap);
    const spaceAbove = (covers ? anchor.bottom : anchor.top - gap) - area.top;
    const style = this.#panel.style;
    const room = area.right - area.left;
    style.cssText = 'transition:none';
    const own = getComputedStyle(this.#host);
    const limit = parseFloat(own.getPropertyValue('--motion-menu-max-height')) || this.maxHeight;
    const least = Math.min(room, Math.max(parseFloat(own.getPropertyValue('--motion-menu-min-width')) || MENU.minWidth, this.coverWidth ? anchor.width : 0));
    const most = Math.min(room, parseFloat(own.getPropertyValue('--motion-menu-max-width')) || Math.max(MENU.maxWidth, least));
    style.width = 'max-content'; style.minWidth = `${least}px`; style.maxWidth = `${most}px`; style.maxHeight = limit === Infinity ? 'none' : `${limit}px`;
    const width = Math.min(Math.ceil(this.#panel.getBoundingClientRect().width), room);
    style.width = `${width}px`;
    const wanted = this.#panel.offsetHeight;
    const kept = keepTop !== undefined && this.#placed;
    const above = kept ? this.#placed.above : wanted > spaceBelow && spaceAbove > spaceBelow;
    const height = Math.min(wanted, Math.max(0, kept ? area.bottom - area.top : above ? spaceAbove : spaceBelow));
    const rtl = isRtl(this.#host);
    const middle = (anchor.left + anchor.right) / 2;
    let align = this.align;
    // Grow into the room there is: a button at the far end opens back across the page.
    if (align === 'auto') align = (middle > innerWidth / 2) === rtl ? 'start' : anchor.width > innerWidth / 2 ? 'start' : 'end';
    const atRight = (align === 'end') !== rtl;
    let left = align === 'center' || this.point ? middle - width / 2 : atRight ? anchor.right - width : anchor.left;
    if (align === 'window') left = (innerWidth - width) / 2;
    left = clamp(left, area.left, Math.max(area.left, area.right - width));
    let top = covers ? (above ? anchor.bottom - height : anchor.top) : above ? anchor.top - gap - height : anchor.bottom + gap;
    if (kept) top = Math.min(keepTop, area.bottom - height);
    this.#wide = Math.abs(width - anchor.width) < 1;
    style.minWidth = style.maxWidth = ''; style.height = `${height}px`; style.maxHeight = 'none';
    // Only a long list scrolls. Otherwise the shell clips, and a page on its way out isn't cut short.
    style.overflow = wanted > height + .5 || this.#panel.scrollHeight > height + 1 ? '' : 'visible';
    // The page may have moved the anchor into view before the menu: keep whole pixels for sharp text.
    this.#placed = { target: { left: Math.round(left), top: Math.round(top), width, height }, above, anchor };
    this.#paint();
  }

  #paint() {
    if (this.source && !this.point && this.mode === 'morph' && this.#recoil) {
      const recoil = this.#recoil.value * (this.#wide ? (this.isOpen ? .8 : .35) : 1);
      this.source.style.transformOrigin = recoil ? `50% ${this.placedAbove ? 0 : 100}%` : '';
      this.source.style.scale = recoil ? `${this.#wide ? 1 : 1 + recoil * .5} ${1 - recoil}` : '';
    }
    if (!this.#placed || !this.visible) return;
    const p = clamp(this.#progress.value);
    if (!this.lively) this.#paintStandard(this.#progress.value);
    else if (this.mode === 'transform') this.#paintTransform(p);
    else this.#paintMorph(p);
  }

  #box({ left, top, width, height }) {
    const style = this.#shape.style;
    style.transform = `translate(${left}px,${top}px)`;
    style.width = `${width}px`; style.height = `${height}px`;
  }
  #reset() {
    const shape = this.#shape.style, panel = this.#panel.style;
    for (const name of ['clipPath', 'filter', 'background', 'borderRadius', 'opacity', 'scale', 'transformOrigin', 'backdropFilter']) shape[name] = '';
    this.#popup.style.filter = '';
    shape.setProperty('--lift', '1');
    panel.opacity = panel.filter = panel.transform = panel.scale = panel.translate = '';
    this.#copy.style.opacity = '0';
  }

  #paintStandard(value) {
    const { target, above } = this.#placed;
    this.#reset();
    this.#box(this.#fitted());
    if (value === 1) return;
    const style = this.#shape.style;
    style.opacity = String(clamp(value));
    style.transformOrigin = `50% ${above ? 100 : 0}%`;
    style.scale = String(lerp(motionLevel(this.#host) === 'low' ? .92 : .9, 1, value));
  }

  #paintTransform(p) {
    const { target, above } = this.#placed;
    // The source can move under the menu, so its place is read again each frame.
    const source = p < 1 ? this.#anchor() : this.#placed.anchor;
    this.#reset();
    if (p >= 1) return this.#box(this.#fitted());
    const box = transformBounds(p, source, target);
    this.#box(box);
    const shape = this.#shape.style, panel = this.#panel.style;
    const grown = smooth(p);
    const limit = Math.min(box.width, box.height) / 2;
    const round = this.#look.radii.every(r => r >= Math.min(source.width, source.height) / 2 - .5);
    shape.borderRadius = this.#look.radii.map(r => `${clamp(lerp(round ? limit : r, this.radius, grown), 0, limit)}px`).join(' ');
    shape.background = `color-mix(in oklab, ${this.#look.fill}, var(--menu-fill) ${grown * 100}%)`;
    shape.backdropFilter = 'none';
    shape.setProperty('--lift', String(grown));

    const focus = smooth((p - .35) / .65);
    const unsettled = 1 - focus;
    const toward = clamp((source.left + source.width / 2 - target.left) / Math.max(1, target.width));
    const slide = Math.min(target.height * .18, 40) * (1 - smooth((p - .63) / .37));
    const y = above ? box.height - target.height - slide : slide;
    panel.translate = `${target.left - box.left + (1 - 2 * toward) * 24 * unsettled}px ${y}px`;
    panel.transform = `scale(${1 + .06 * unsettled}, ${1 + .1 * unsettled})`;
    panel.transformOrigin = `50% ${above ? 100 : 0}%`;
    panel.opacity = String(smooth((p - .25) / .4));
    panel.filter = unsettled > .05 ? `blur(${10 * unsettled}px)` : '';

    const leaving = smooth((p - .2) / .65);
    const copy = this.#copy.style;
    copy.width = `${source.width}px`; copy.height = `${source.height}px`;
    copy.transform = `translate(-50%,-50%) scale(${1 - leaving * .06})`;
    copy.opacity = String(1 - smooth((p - .2) / .5));
    copy.filter = leaving > .04 ? `blur(${12 * leaving}px)` : '';
  }

  #paintMorph(p) {
    const { target, above } = this.#placed;
    this.#reset();
    const shape = this.#shape.style, panel = this.#panel.style;
    if (p >= 1) {
      this.#box(this.#fitted());
      const settle = this.#settle.value;
      if (settle !== 1) shape.scale = String(settle);
      return;
    }
    const anchor = this.#anchor();
    // Work as if the menu opens downward, then mirror the result.
    const flip = y => above ? -y : y;
    const upright = box => ({ ...box, top: above ? -(box.top + box.height) : box.top });
    const source = upright({ left: anchor.left, top: anchor.top, width: anchor.width, height: anchor.height });
    const menu = upright(target);
    const g = growth(p);
    const spring = pushed(p, this.#spring.value);
    const over = overlap(p, source.height);
    const wide = this.#wide;
    const start = Math.min(source.width, menu.width);
    const width = wide ? menu.width : lerp(start, menu.width, g);
    const height = menu.height * g * (1 + spring * .006) + over;
    const middle = source.left + source.width / 2;
    const left = wide ? menu.left : clamp(middle - width / 2, menu.left, menu.left + menu.width - width);
    const joined = connection(p);
    const away = smooth((p - .84) / .16);
    const gap = wide ? this.gap * away : lerp(this.gap / 3 * (1 - joined), this.gap, away);
    const body = { left, top: source.top + source.height + gap + spring - over, width, height };
    const radius = bodyRadius(p, width, height, this.radius, wide);
    const sourceRadius = Math.min(...(above ? this.#look.radii.slice(0, 2) : this.#look.radii.slice(2)));

    const reach = 40;
    const region = {
      left: Math.min(source.left, menu.left) - reach, right: Math.max(source.left + source.width, menu.left + menu.width) + reach,
      top: source.top - reach, bottom: menu.top + menu.height + reach,
    };
    const size = { width: region.right - region.left, height: region.bottom - region.top };
    const originY = above ? -region.bottom : region.top;
    this.#box({ left: region.left, top: originY, ...size });
    const point = ([x, y]) => `${(x - region.left).toFixed(2)} ${(flip(y) - originY).toFixed(2)}`;
    let path;
    if (joined === 0) path = roundedPath({ left: body.left - region.left, top: (above ? -(body.top + body.height) : body.top) - originY, width, height }, radius);
    else {
      const emerged = smooth((1 - over / Math.max(1, source.height)) / .55);
      const blend = (wide ? 24 * joined : (32 - 20 * (1 - joined)) * (1 - smooth((p - .84) / .12))) * emerged;
      path = joinedContours(source, sourceRadius, body, radius, blend).map(points => `M${points.map(point).join('L')}Z`).join('');
      // The source is still itself: leave a hole where it shows.
      path += roundedPath({ left: anchor.left - region.left + .5, top: anchor.top - originY + .5, width: anchor.width - 1, height: anchor.height - 1 }, sourceRadius);
    }
    shape.clipPath = `path(evenodd, "${path || 'M0 0'}")`;
    shape.borderRadius = '0';
    shape.setProperty('--lift', '0');
    shape.backdropFilter = 'none';
    // The shadow belongs to the traced shape, so it is drawn from the outside.
    this.#popup.style.filter = `drop-shadow(0 6px 12px rgb(0 0 0 / ${.2 * (1 - joined)}))`;
    // The source's colour stays around the join and out of the rows.
    const neck = `color-mix(in oklab, ${this.#look.fill}, var(--menu-fill) ${(1 - joined) * 100}%)`;
    const edge = above ? anchor.top - originY : anchor.bottom - originY;
    const extent = Math.max(1, Math.min(menu.height * g, source.height * (.35 + joined)));
    shape.background = above
      ? `linear-gradient(to top, ${neck} ${size.height - edge}px, var(--menu-fill) ${size.height - edge + extent}px)`
      : `linear-gradient(to bottom, ${neck} ${edge}px, var(--menu-fill) ${edge + extent}px)`;

    const focus = smooth((p - .35) / .65);
    panel.translate = `${target.left - region.left}px ${target.top - originY}px`;
    panel.opacity = String(this.isOpen ? smooth((p - .12) / .38) : smooth((p - .08) / .3));
    panel.filter = focus < .95 ? `blur(${16 * (1 - focus)}px)` : '';
  }
}

// ----- rows -----

export const menuRowStyles = `
  .list { display: grid; gap: 2px; }
  .menu-row {
    display: flex; align-items: center; gap: 12px; inline-size: 100%; min-block-size: 48px; margin: 0;
    padding: 8px 16px; border: 0; border-radius: ${MENU.radius - MENU.padding}px;
    background: transparent; color: inherit; text-align: start; text-decoration: none; cursor: pointer;
    font-size: 14px; line-height: 20px; font-weight: 450; --symbol-size: 20px; position: relative; overflow: hidden; touch-action: manipulation;
  }
  .menu-row::before {
    content: ''; position: absolute; inset: 0; background: currentColor; opacity: 0; pointer-events: none;
    transition: opacity 120ms linear;
  }
  .menu-row .symbol { color: var(--mat-sys-on-surface-variant, #49454f); --symbol-weight: 400; }
  .menu-row .words { flex: 1; min-inline-size: 0; display: grid; gap: 1px; }
  .menu-row .words > span { overflow-wrap: anywhere; }
  .menu-row .about { font-size: 12px; line-height: 16px; color: var(--mat-sys-on-surface-variant, #49454f); }
  .menu-row .trailing { font-size: 12px; color: var(--mat-sys-on-surface-variant, #49454f); }
  .menu-row .mark { opacity: 0; scale: .5; --symbol-weight: 600; transition: opacity var(--tone-ms) linear, scale var(--shape-ms) var(--shape-ease); }
  .menu-row[aria-selected=true] .mark, .menu-row[aria-checked=true] .mark { opacity: 1; scale: 1; }
  .menu-row[aria-selected=true], .menu-row[aria-checked=true], .menu-row[aria-current=true] {
    background: var(--mat-sys-secondary-container, #e8def8); color: var(--mat-sys-on-secondary-container, #1d192b); --symbol-fill: 1;
  }
  :is(.menu-row[aria-selected=true], .menu-row[aria-checked=true], .menu-row[aria-current=true]) :is(.symbol, .about, .trailing) { color: inherit; }
  .menu-row[data-destructive], .menu-row[data-destructive] .symbol { color: var(--mat-sys-error, #b3261e); }
  .list[data-live] .menu-row:enabled:hover::before, .list[data-live] a.menu-row:hover::before { opacity: .08; }
  .menu-row:enabled:active::before, a.menu-row:active::before { opacity: .14; }
  .menu-row:active .symbol { --symbol-weight: 300; }
  .menu-row:focus { outline: none; }
  .menu-row:focus-visible { outline: 2px solid var(--mat-sys-primary, #65558f); outline-offset: -2px; }
  .menu-row:disabled { opacity: .38; cursor: default; }
  .divider { block-size: 1px; margin: 4px 16px; border: 0; background: var(--mat-sys-outline-variant, #cac4d0); }
  :host([density=compact]) .menu-row { min-block-size: 36px; padding: 8px 12px; }
  @media (forced-colors: active) { .menu-row[aria-selected=true] { border: 1px solid Highlight; } }
`;

export const symbol = (name, extra = '') => {
  const icon = document.createElement('span');
  icon.className = `symbol ${extra}`.trim();
  icon.setAttribute('aria-hidden', 'true');
  icon.textContent = name ?? '';
  return icon;
};

/** One row: `{label, icon, description, trailing, mark, submenu, disabled, destructive, href}`. */
export function menuRow(item, role) {
  const row = document.createElement(item.href ? 'a' : 'button');
  if (item.href) row.href = item.href; else { row.type = 'button'; row.disabled = Boolean(item.disabled); }
  row.className = 'menu-row';
  row.setAttribute('role', role);
  row.tabIndex = -1;
  if (item.icon) row.append(symbol(item.icon));
  const words = document.createElement('span');
  words.className = 'words';
  const label = document.createElement('span');
  label.textContent = item.label;
  words.append(label);
  if (item.description) {
    const about = document.createElement('span');
    about.className = 'about';
    about.textContent = item.description;
    words.append(about);
  }
  row.append(words);
  if (item.trailing) {
    const trailing = document.createElement('span');
    trailing.className = 'trailing';
    trailing.textContent = item.trailing;
    row.append(trailing);
  }
  if (item.mark) row.append(symbol('check', 'mark'));
  if (item.submenu) { row.append(symbol('chevron_right', 'into')); row.setAttribute('aria-haspopup', 'menu'); }
  if (item.destructive) row.dataset.destructive = '';
  return row;
}

/** Arrow keys, Home, End and typing the start of a label, for a column of rows. */
export class MenuKeys {
  #typed = ''; #at = 0;
  constructor(rows, focus) { this.rows = rows; this.focus = focus; }
  /** Handles the key, or returns false. */
  key(event, active) {
    const rows = this.rows();
    if (!rows.length || event.ctrlKey || event.metaKey || event.altKey) return false;
    const at = rows.indexOf(active);
    let next;
    if (event.key === 'ArrowDown') next = rows[(at + 1) % rows.length];
    else if (event.key === 'ArrowUp') next = rows[at <= 0 ? rows.length - 1 : at - 1];
    else if (event.key === 'Home') next = rows[0];
    else if (event.key === 'End') next = rows.at(-1);
    else if (event.key.length === 1 && (event.key !== ' ' || this.#typed && event.timeStamp - this.#at < 600)) {
      this.#typed = event.timeStamp - this.#at < 600 ? this.#typed + event.key : event.key;
      this.#at = event.timeStamp;
      const words = this.#typed.toLocaleLowerCase();
      // One letter pressed again goes to the next match.
      const same = [...words].every(letter => letter === words[0]);
      const from = same ? at + 1 : Math.max(0, at);
      const order = [...rows.slice(from), ...rows.slice(0, from)];
      next = order.find(row => row.querySelector('.words').textContent.trim().toLocaleLowerCase().startsWith(same ? words[0] : words));
      if (!next && event.key === ' ') return false;
    } else return false;
    event.preventDefault();
    if (next) this.focus(next);
    return true;
  }
}

/** Rows light up only once the pointer really moves, so none is lit where the menu happens to appear. */
export function liveAfterMove(list) {
  let first = null;
  list.removeAttribute('data-live');
  list.onpointermove = event => {
    first ??= [event.screenX, event.screenY];
    if (event.pointerType === 'mouse' && Math.hypot(event.screenX - first[0], event.screenY - first[1]) > 2) {
      list.setAttribute('data-live', '');
      list.onpointermove = null;
    }
  };
}
