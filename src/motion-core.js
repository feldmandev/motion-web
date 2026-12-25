// The parts every Motion component shares: fonts, motion level, springs and colour.

const fonts = {
  feldman: new URL('./fonts/feldman_font.woff2', import.meta.url).href,
  symbols: new URL('./fonts/material_symbols_rounded.woff2', import.meta.url).href,
};

export function ensureMotionStyles() {
  if (document.getElementById('motion-web-fonts')) return;
  const style = document.createElement('style');
  style.id = 'motion-web-fonts';
  style.textContent = `
    @font-face {
      font-family: 'Motion Feldman Font';
      src: url('${fonts.feldman}') format('woff2');
      font-weight: 1 1000;
      font-stretch: 25% 151%;
      font-style: normal;
    }
    @font-face {
      font-family: 'Motion Material Symbols Rounded';
      src: url('${fonts.symbols}') format('woff2');
      font-weight: 100 700;
      font-style: normal;
    }
    @property --motion-symbol-fill {
      syntax: '<number>';
      inherits: true;
      initial-value: 0;
    }
  `;
  document.head.append(style);
}

// ----- motion level -----

/** Dispatched on `document` when the inherited `--motion-level` default changes. */
export const MOTION_LEVEL_CHANGE_EVENT = 'motion-level-change';

/**
 * Sets the site-wide motion level through the inherited `--motion-level` property. A control with
 * its own `motion-level` attribute keeps it. The CSS form is `:root { --motion-level: high }`.
 */
export function setDefaultMotionLevel(level, target = document.documentElement) {
  if (level) target.style.setProperty('--motion-level', level);
  else target.style.removeProperty('--motion-level');
  document.dispatchEvent(new CustomEvent(MOTION_LEVEL_CHANGE_EVENT));
}

export const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const levels = ['none', 'low', 'medium', 'high'];

/** `none`, `low`, `medium` or `high`: the system setting, then the host's own, then the page's. */
export function motionLevel(host) {
  if (reducedMotion.matches) return 'none';
  const level = host.getAttribute?.('motion-level') || getComputedStyle(host).getPropertyValue('--motion-level').trim();
  return levels.includes(level) ? level : 'medium';
}

/** Whether the level lets shapes grow, morph and bounce, as Android's Medium and High do. */
export const motionIsLively = level => level === 'medium' || level === 'high';

export const visualStyle = host => {
  const style = host.getAttribute?.('visual-style') || getComputedStyle(host).getPropertyValue('--motion-visual-style').trim();
  return style === 'balanced' || style === 'simple' ? style : 'expressive';
};

/** Android's `defaultRoundFor`: how round Feldman Font is in each visual style. */
export const fontRound = host => ({ expressive: 200, balanced: 60, simple: 0 })[visualStyle(host)];

// ----- springs -----

/** One exact step of a damped spring, so the result does not depend on the frame rate. */
export function stepSpring(value, velocity, target, elapsed, spec) {
  if (spec.type === 'snap') return { value: target, velocity: 0, finished: true };
  // The first RAF timestamp can precede the event that started the spring.
  if (elapsed <= 0) return { value, velocity, finished: value === target && velocity === 0 };
  const omega = Math.sqrt(Math.max(0.01, spec.stiffness));
  const damping = Math.max(0.01, spec.dampingRatio);
  const displacement = value - target;
  let nextDisplacement;
  let nextVelocity;

  if (damping < 1) {
    const decay = damping * omega;
    const frequency = omega * Math.sqrt(1 - damping * damping);
    const a = displacement;
    const b = (velocity + decay * displacement) / frequency;
    const envelope = Math.exp(-decay * elapsed);
    const cosine = Math.cos(frequency * elapsed);
    const sine = Math.sin(frequency * elapsed);
    const wave = a * cosine + b * sine;
    nextDisplacement = envelope * wave;
    nextVelocity = envelope * (-decay * wave - a * frequency * sine + b * frequency * cosine);
  } else if (damping === 1) {
    const b = velocity + omega * displacement;
    const envelope = Math.exp(-omega * elapsed);
    nextDisplacement = envelope * (displacement + b * elapsed);
    nextVelocity = envelope * (velocity - omega * b * elapsed);
  } else {
    const root = Math.sqrt(damping * damping - 1);
    const slow = -omega * (damping - root);
    const fast = -omega * (damping + root);
    const slowAmount = (velocity - fast * displacement) / (slow - fast);
    const fastAmount = displacement - slowAmount;
    nextDisplacement = slowAmount * Math.exp(slow * elapsed) + fastAmount * Math.exp(fast * elapsed);
    nextVelocity = slow * slowAmount * Math.exp(slow * elapsed) + fast * fastAmount * Math.exp(fast * elapsed);
  }

  const still = spec.threshold ?? .01;
  const finished = Math.abs(nextDisplacement) < still && Math.abs(nextVelocity) < still * (spec.threshold ? 10 : 1);
  return finished
    ? { value: target, velocity: 0, finished: true }
    : { value: target + nextDisplacement, velocity: nextVelocity, finished: false };
}

export const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
export const lerp = (from, to, t) => from + (to - from) * t;
/** Smoothstep, clamped: Android's `dropdownSmooth`. */
export const smooth = value => { const t = clamp(value); return t * t * (3 - 2 * t); };

/** A CSS cubic-bezier as a function, for the few tweens Motion uses. */
export function cubicBezier(x1, y1, x2, y2) {
  const at = (a, b, t) => ((1 - 3 * b + 3 * a) * t + (3 * b - 6 * a)) * t * t + 3 * a * t;
  return x => {
    if (x <= 0 || x >= 1) return clamp(x);
    let low = 0, high = 1, t = x;
    for (let i = 0; i < 18; i++) {
      if (at(x1, x2, t) < x) low = t; else high = t;
      t = (low + high) / 2;
    }
    return at(y1, y2, t);
  };
}
export const standardEasing = cubicBezier(.4, 0, .2, 1);

/** One animated number. Starting something new keeps its position, and a spring its speed. */
class Track {
  #timeline; #mode = null; #done = null;
  constructor(timeline, value) { this.#timeline = timeline; this.value = this.target = value; this.velocity = 0; }
  get running() { return this.#mode !== null; }
  #start(mode) {
    this.#done?.(false);
    this.#mode = mode;
    const result = new Promise(resolve => { this.#done = resolve; });
    this.#timeline.wake();
    return result;
  }
  /** Resolves to true when it arrives and false when something else takes over. */
  spring(target, { dampingRatio = 1, stiffness = 500, velocity, threshold = .001 } = {}) {
    if (velocity !== undefined) this.velocity = velocity;
    this.target = target;
    if (this.value === target && this.velocity === 0) { this.snap(target); return Promise.resolve(true); }
    return this.#start({ spec: { dampingRatio, stiffness, threshold } });
  }
  tween(target, duration, easing = standardEasing) {
    this.target = target;
    if (!(duration > 0) || this.value === target) { this.snap(target); return Promise.resolve(true); }
    return this.#start({ from: this.value, duration, easing, elapsed: 0 });
  }
  wait(duration) { return this.#start({ from: this.value, duration, easing: () => 0, elapsed: 0, still: true }); }
  snap(value) {
    this.#done?.(false);
    this.#done = this.#mode = null;
    this.value = this.target = value;
    this.velocity = 0;
    this.#timeline.wake();
  }
  step(seconds) {
    const mode = this.#mode;
    if (!mode) return;
    let finished;
    if (mode.spec) {
      const next = stepSpring(this.value, this.velocity, this.target, seconds, mode.spec);
      this.value = next.value; this.velocity = next.velocity; finished = next.finished;
    } else {
      mode.elapsed += seconds * 1000;
      const t = clamp(mode.elapsed / mode.duration);
      const before = this.value;
      if (!mode.still) this.value = lerp(mode.from, this.target, mode.easing(t));
      this.velocity = (this.value - before) / Math.max(.001, seconds);
      finished = t === 1;
      if (finished) { if (!mode.still) this.value = this.target; this.velocity = 0; }
    }
    if (finished) {
      const done = this.#done;
      this.#done = this.#mode = null;
      done?.(true);
    }
  }
}

/** Several tracks drawn together: `render` runs once a frame while any of them moves. */
export class MotionTimeline {
  #tracks = new Set(); #frame = 0; #last = 0; #render; #disposed = false;
  constructor(render = () => {}) { this.#render = render; }
  track(value = 0) { const track = new Track(this, value); this.#tracks.add(track); return track; }
  get running() { return this.#frame !== 0; }
  wake() {
    if (this.#frame || this.#disposed) return;
    this.#last = performance.now();
    this.#frame = requestAnimationFrame(now => this.#tick(now));
  }
  #tick(now) {
    // A long stall must not jump the animation to its end.
    const seconds = clamp((now - this.#last) / 1000, .001, .034);
    this.#last = now;
    for (const track of this.#tracks) track.step(seconds);
    this.#frame = 0;
    if ([...this.#tracks].some(track => track.running)) this.#frame = requestAnimationFrame(next => this.#tick(next));
    this.#render();
  }
  dispose() { this.#disposed = true; cancelAnimationFrame(this.#frame); this.#frame = 0; }
}

/** A picture that keeps moving, drawn once a frame while it can be seen. `draw(seconds, now)`. */
export class MotionLoop {
  #host; #draw; #frame = 0; #last = 0; #wanted = false; #seen = true; #observer;
  constructor(host, draw) { this.#host = host; this.#draw = draw; }
  get running() { return this.#wanted; }
  start() {
    if (this.#wanted) return;
    this.#wanted = true;
    this.#observer ??= new IntersectionObserver(([entry]) => { this.#seen = entry.isIntersecting; this.#wake(); });
    this.#observer.observe(this.#host);
    this.#wake();
  }
  stop() { this.#wanted = false; this.#observer?.disconnect(); cancelAnimationFrame(this.#frame); this.#frame = 0; }
  #wake() {
    if (this.#frame || !this.#wanted || !this.#seen) return;
    this.#last = performance.now();
    const tick = now => {
      this.#frame = 0;
      this.#draw(clamp((now - this.#last) / 1000, 0, .05), now);
      this.#last = now;
      if (this.#wanted && this.#seen) this.#frame = requestAnimationFrame(tick);
    };
    this.#frame = requestAnimationFrame(tick);
  }
}

/** Android's `MotionArrivalDefaults`: something popping up, and something settling into place. */
export const popSpring = level => ({ low: [1, 400], medium: [.55, 520], high: [.4, 380] })[level] ?? [1, 900];
export const settleSpring = level => ({ low: [1, 1500], medium: [.85, 500], high: [.7, 450] })[level] ?? [1, 900];
export const asSpring = ([dampingRatio, stiffness]) => ({ dampingRatio, stiffness });

const springCurves = new Map();
/**
 * The same spring for CSS: `transition: scale var(--d) var(--e)`. Returns `{duration, easing}` with
 * the easing written as `linear()`. For values that need to keep their speed when interrupted, use
 * a [MotionTimeline] instead.
 */
export function springCurve(dampingRatio, stiffness) {
  const key = `${dampingRatio}/${stiffness}`;
  if (springCurves.has(key)) return springCurves.get(key);
  let state = { value: 0, velocity: 0, finished: false };
  const points = [0];
  while (!state.finished && points.length < 160) {
    state = stepSpring(state.value, state.velocity, 1, 1 / 60, { dampingRatio, stiffness, threshold: .002 });
    points.push(state.value);
  }
  points[points.length - 1] = 1;
  const curve = { duration: Math.round((points.length - 1) * 1000 / 60), easing: `linear(${points.map(p => +p.toFixed(4)).join(',')})` };
  springCurves.set(key, curve);
  return curve;
}

/** Motion's named springs at each level: [damping ratio, stiffness]. */
export const motionSprings = {
  /** Corners, sizes and places. */
  shape: { low: [.8, 600], medium: [.72, 500], high: [.4, 350] },
  /** A press: Android's `buttonPressSpring`. */
  press: { low: [1, 245], medium: [.63, 188], high: [.4, 215] },
  /** Something arriving. */
  arrive: { low: [1, 420], medium: [.74, 380], high: [.52, 320] },
  /** A field's corners, label and ring. */
  field: { low: [1, 700], medium: [.78, 520], high: [.62, 420] },
  /** A switch's thumb. */
  thumb: { low: [.85, 800], medium: [.67, 600], high: [.55, 500] },
  /** Room opening and closing, with nothing to bounce against. */
  room: { low: [1, 900], medium: [1, 700], high: [1, 520] },
};
export const levelSpring = (kind, level) => {
  const [dampingRatio, stiffness] = (motionSprings[kind] ?? motionSprings.shape)[level] ?? [1, 900];
  return { dampingRatio, stiffness };
};

/** How far a face grows under a finger, as a share of its height. */
export const pressGrowth = { none: 0, low: .023, medium: .038, high: .052 };

const levelSheets = new Map();
/** The springs as `--name-ms` and `--name-ease`, and the font's roundness, shared by every component. */
function levelSheet(level, round) {
  const key = `${level}/${round}`;
  if (!levelSheets.has(key)) {
    const rules = Object.keys(motionSprings).map(kind => {
      const { dampingRatio, stiffness } = levelSpring(kind, level);
      const curve = level === 'none' ? { duration: 0, easing: 'linear' } : springCurve(dampingRatio, stiffness);
      return `--${kind}-ms:${curve.duration}ms;--${kind}-ease:${curve.easing};`;
    });
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(`:host{${rules.join('')}--motion-font-round:${round};--tone-ms:${{ none: 0, low: 90, medium: 140, high: 180 }[level]}ms;--press-grow:${pressGrowth[level]};--lively:${Number(motionIsLively(level))};}`);
    levelSheets.set(key, sheet);
  }
  return levelSheets.get(key);
}

// ----- surfaces -----

/** Android's `glassSeed`: a stable number from what a surface says and where it is, never 0. */
export function glassSeed(content, place = 0) {
  let hash = Math.imul(place, -0x61c88647);
  let words = 0;
  for (const char of String(content ?? '')) words = (Math.imul(words, 31) + char.codePointAt(0)) | 0;
  hash = (hash + words) | 0;
  hash = Math.imul(hash ^ (hash >>> 16), -0x7a143595);
  hash = Math.imul(hash ^ (hash >>> 13), -0x3d4d51cb);
  hash ^= hash >>> 16;
  return hash || 1;
}

/** `count` numbers from -1 to 1 that always belong to `seed`. */
export function seededSpread(seed, count) {
  let state = seed >>> 0;
  return Array.from({ length: count }, () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2147483648 - 1;
  });
}

const parentOf = element => element.parentElement ?? element.getRootNode().host ?? null;
const opaque = color => {
  if (color === 'transparent') return false;
  const alpha = /^rgba\(.*,\s*([\d.]+)\)$|\/\s*([\d.]+)\)$/.exec(color);
  return !alpha || Number(alpha[1] ?? alpha[2]) > .02;
};

/** The colour an element shows: its own fill, or that of whatever is behind it. */
export function visibleFill(element) {
  for (let at = element; at; at = parentOf(at)) {
    const color = getComputedStyle(at).backgroundColor;
    if (opaque(color)) return color;
  }
  return 'Canvas';
}

/** A soft tap where the device has one. Silent settings are the browser's to respect. */
export const haptic = (host, pattern = 8) => {
  if (host.getAttribute('haptics-enabled') !== 'false' && globalThis.navigator?.userActivation?.hasBeenActive !== false) globalThis.navigator?.vibrate?.(pattern);
};

export const isRtl = element => getComputedStyle(element).direction === 'rtl';

// ----- elements -----

/** The text and colours every component's shadow root starts from. */
export const baseStyles = `
  :host { -webkit-tap-highlight-color: transparent; }
  :host([hidden]), [hidden] { display: none !important; }
  * { box-sizing: border-box; }
  .motion-text, button, input, textarea {
    font-family: var(--motion-font-family, 'Motion Feldman Font', system-ui, sans-serif);
    font-variation-settings: 'ROND' var(--motion-font-round, 200);
  }
  .symbol {
    display: inline-grid; place-items: center; flex: none; overflow: hidden;
    inline-size: var(--symbol-size, 24px); block-size: var(--symbol-size, 24px);
    font: normal calc(var(--symbol-size, 24px) * .92)/1 'Motion Material Symbols Rounded';
    letter-spacing: normal; text-transform: none; white-space: nowrap;
    font-feature-settings: 'liga'; -webkit-font-smoothing: antialiased; user-select: none;
    font-variation-settings: 'FILL' var(--symbol-fill, 0), 'wght' var(--symbol-weight, 400), 'GRAD' var(--symbol-grad, 0), 'opsz' 24;
    transition: font-variation-settings var(--shape-ms, 300ms) var(--shape-ease, ease);
  }
  .symbol:empty { display: none; }
  @media (prefers-reduced-motion: reduce) { * { transition: none !important; } }
`;

/** Registers an element once, so the package can be loaded twice. */
export function defineMotion(name, type) {
  if (!customElements.get(name)) customElements.define(name, type);
  return type;
}

/** A component that knows its motion level and keeps string and boolean properties in attributes. */
export class MotionElement extends HTMLElement {
  #levelChanged = () => this.#readLevel();
  level = 'medium';

  constructor(markup, styles = '', options = {}) {
    super();
    ensureMotionStyles();
    if (markup === undefined) return;
    this.attachShadow({ mode: 'open', ...options }).innerHTML = `<style>${baseStyles}${styles}</style>${markup}`;
  }
  connectedCallback() {
    this.#readLevel();
    document.addEventListener(MOTION_LEVEL_CHANGE_EVENT, this.#levelChanged);
    reducedMotion.addEventListener('change', this.#levelChanged);
  }
  disconnectedCallback() {
    document.removeEventListener(MOTION_LEVEL_CHANGE_EVENT, this.#levelChanged);
    reducedMotion.removeEventListener('change', this.#levelChanged);
  }
  #readLevel() {
    this.level = motionLevel(this);
    if (this.shadowRoot) this.shadowRoot.adoptedStyleSheets = [levelSheet(this.level, fontRound(this))];
    this.levelChanged?.(this.level);
  }
  $(selector) { return this.shadowRoot.querySelector(selector); }
  emit(name, detail, options = {}) {
    return this.dispatchEvent(new CustomEvent(name, { bubbles: true, composed: true, detail, ...options }));
  }

  /** Defines properties that mirror attributes: `reflect(X, {label: String, disabled: Boolean})`. */
  static reflect(properties) {
    for (const [name, type] of Object.entries(properties)) {
      const attribute = name.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`);
      Object.defineProperty(this.prototype, name, {
        configurable: true, enumerable: true,
        get() {
          if (type === Boolean) return this.hasAttribute(attribute);
          const value = this.getAttribute(attribute);
          return type === Number ? (value === null ? null : Number(value)) : value ?? '';
        },
        set(value) {
          if (type === Boolean) this.toggleAttribute(attribute, Boolean(value));
          else if (value === null || value === undefined) this.removeAttribute(attribute);
          else this.setAttribute(attribute, String(value));
        },
      });
    }
  }
}
