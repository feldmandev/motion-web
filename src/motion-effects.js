// Movements for any element: arriving, being touched, and answering something that happened.
import { MotionElement, MotionLoop, MotionTimeline, asSpring, clamp, defineMotion, haptic, lerp, motionIsLively, motionLevel, popSpring, settleSpring, smooth, springCurve } from './motion-core.js';
import { boxShape, motionShape, shapeClip, shapePath } from './motion-shapes.js';

const curve = ([dampingRatio, stiffness]) => { const { duration, easing } = springCurve(dampingRatio, stiffness); return { duration, easing }; };
const boxOf = from => from instanceof Element ? from.getBoundingClientRect() : { left: from.x, top: from.y, width: from.width ?? 0, height: from.height ?? 0 };
const cornerOf = from => from instanceof Element ? parseFloat(getComputedStyle(from).borderTopLeftRadius) || 0 : from.corner ?? 0;
/** A colour or a custom property as something a canvas understands. */
function colour(host, value) {
  const probe = document.createElement('i');
  probe.style.cssText = `position:absolute;visibility:hidden;color:${value.startsWith('--') ? `var(${value}, #65558f)` : value}`;
  (host.isConnected && host !== document.documentElement ? host.parentElement ?? document.body : document.body).append(probe);
  const { color } = getComputedStyle(probe);
  probe.remove();
  return color;
}
const nothing = () => {};

/** A canvas over the whole page, dialogs included, for as long as something is drawn on it. */
function sky(draw, { blur = 0 } = {}) {
  const canvas = document.createElement('canvas'), scale = Math.min(2, devicePixelRatio || 1), width = innerWidth, height = innerHeight;
  canvas.width = width * scale; canvas.height = height * scale;
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = `position:fixed;inset:0;width:100%;height:100%;margin:0;padding:0;border:0;background:none;pointer-events:none;z-index:2147483000;${blur ? `filter:blur(${blur}px);` : ''}`;
  if ('popover' in canvas) canvas.popover = 'manual';
  document.body.append(canvas);
  canvas.showPopover?.();
  const paint = canvas.getContext('2d');
  let start = 0, frame = requestAnimationFrame(function tick(now) {
    start ||= now;
    paint.setTransform(1, 0, 0, 1, 0, 0); paint.clearRect(0, 0, canvas.width, canvas.height); paint.setTransform(scale, 0, 0, scale, 0, 0);
    if (draw(paint, (now - start) / 1000, width, height) === false) canvas.remove(); else frame = requestAnimationFrame(tick);
  });
  return () => { cancelAnimationFrame(frame); canvas.remove(); };
}

// ----- arriving -----

/** Lets an element rise into place out of a blur. `order` makes it wait its turn after others. */
export function motionArrive(element, { order = 0, step = 70, rise = 28, blur = 14 } = {}) {
  const level = motionLevel(element);
  if (level === 'none') return Promise.resolve();
  const lively = motionIsLively(level), frames = { opacity: [0, 1] };
  if (lively) { frames.translate = [`0 ${rise}px`, '0 0']; frames.filter = [`blur(${blur}px)`, 'blur(0px)']; }
  return element.animate(frames, { ...curve(settleSpring(level)), delay: clamp(order, 0, 10) * step, fill: 'backwards' }).finished.then(nothing, nothing);
}

/**
 * Its children arrive one after another the first time they are seen, and so does anything added later.
 * `step` is the time between two in ms.
 */
export class MotionArrive extends MotionElement {
  #known = new WeakSet(); #seen = false; #observer = new MutationObserver(() => this.#play());
  #watch = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { this.#watch.disconnect(); this.#seen = true; this.#play(); } });
  constructor() { super('<slot></slot>', ':host { display: block; } :host([data-waiting]) { opacity: 0; }'); }
  connectedCallback() {
    super.connectedCallback();
    if (!this.#seen) { this.toggleAttribute('data-waiting', motionLevel(this) !== 'none'); this.#watch.observe(this); }
    this.#observer.observe(this, { childList: true });
  }
  disconnectedCallback() { super.disconnectedCallback(); this.#watch.disconnect(); this.#observer.disconnect(); }
  /** Plays it again. */
  replay() { this.#known = new WeakSet(); this.#play(); }
  #play() {
    if (!this.#seen) return;
    this.removeAttribute('data-waiting');
    let order = Number(this.getAttribute('order')) || 0;
    for (const child of this.children) if (!this.#known.has(child)) { this.#known.add(child); motionArrive(child, { order: order++, step: Number(this.getAttribute('step')) || 70 }); }
  }
}
defineMotion('motion-arrive', MotionArrive);

/** Builds a long list over a few frames: `render(index)` for the first ones at once, then `step` more each frame. */
export async function motionStaged(total, render, { first = 6, step = 3 } = {}) {
  for (let i = 0; i < total; i++) {
    if (i >= first && (i - first) % step === 0) await new Promise(requestAnimationFrame);
    render(i);
  }
}

/**
 * Something good happened: a shape pops up and opens into what is inside. It plays when it appears
 * with `play`, or by `land()`. `shape`, `corner` and `color` choose its look. Dispatches `land`.
 */
export class MotionLanding extends MotionElement {
  static observedAttributes = ['play'];
  #timeline; #pop; #open; #on = false; #from; #to;
  constructor() { super('<div class="box" part="box"><div class="in"><slot></slot></div><div class="wash"></div></div>', ':host { display: block; } .box { position: relative; } .wash { position: absolute; inset: 0; pointer-events: none; opacity: 0; background: var(--motion-landing-color, var(--mat-sys-primary, #65558f)); }'); }
  connectedCallback() {
    this.#timeline = new MotionTimeline(() => this.#paint()); this.#pop = this.#timeline.track(1); this.#open = this.#timeline.track(1);
    super.connectedCallback();
    if (this.hasAttribute('play')) this.land();
  }
  disconnectedCallback() { super.disconnectedCallback(); this.#timeline.dispose(); this.#timeline = null; this.#rest(); }
  attributeChangedCallback(name, before, after) { if (this.#timeline && before === null && after !== null) this.land(); }
  async land() {
    const level = motionLevel(this), box = this.$('.box');
    if (!motionIsLively(level)) { this.emit('land'); return; }
    this.#on = true;
    const high = level === 'high', { offsetWidth: width, offsetHeight: height } = box;
    this.#from = this.getAttribute('shape') || 'cookie9';
    this.#to = [width, height, Math.min(Number(this.getAttribute('corner')) || parseFloat(getComputedStyle(this.firstElementChild ?? this).borderTopLeftRadius) || 24, Math.min(width, height) / 2)];
    this.$('.wash').style.background = this.getAttribute('color') || '';
    this.#pop.snap(0); this.#open.snap(0);
    this.#pop.spring(1, { dampingRatio: high ? .5 : .7, stiffness: 420 });
    if (!await this.#open.wait(240)) return;
    setTimeout(() => { haptic(this, 10); this.emit('land'); }, 110);
    if (await this.#open.spring(1, { dampingRatio: high ? .62 : .8, stiffness: 210 })) this.#rest();
  }
  #rest() { this.#on = false; for (const part of ['.box', '.in', '.wash']) this.$(part).style.cssText = ''; }
  #paint() {
    if (!this.#on) return;
    const [width, height, corner] = this.#to, open = clamp(this.#open.value), pop = this.#pop.value, away = 1 - this.#open.value, box = this.$('.box');
    const across = Math.min(Math.min(width, height) * 1.05, Math.max(width, height) * .42) / 2, grown = pop + (1 - pop) * open;
    const turn = (1 - open) * (pop - 1) * 110;
    // The shape and the box are both outlines, so one becomes the other.
    const target = boxShape(width, height, corner);
    const outline = morphOutline(this.#from, across, target, open);
    box.style.clipPath = open >= 1 ? '' : shapeClip(outline, { x: width / 2, y: height / 2, radius: Math.max(.01, grown), turn, unit: 'px' });
    box.style.scale = String(1 + Math.max(0, this.#open.value - 1) * .5);
    this.$('.in').style.cssText = `scale:${1 + clamp(away) * .12};filter:${away > .03 ? `blur(${18 * clamp(away)}px)` : 'none'}`;
    this.$('.wash').style.opacity = String(1 - clamp((open - .18) / .5));
  }
}
defineMotion('motion-landing', MotionLanding);
/** An outline in px between a shape `across` wide and a box, at `t`. */
const morphOutline = (shape, across, target, t) => motionShape(shape).map((r, i) => lerp(r * across, target[i], t));

// ----- being touched -----

/** Follows a pointer on `element` and calls back with where it is, from -1 to 1 each way. */
function touched(element, { down = nothing, move = nothing, up = nothing }) {
  const stop = new AbortController(), options = { signal: stop.signal, passive: true };
  let held = null;
  const at = event => { const box = element.getBoundingClientRect(); return [clamp((event.clientX - box.left) / box.width * 2 - 1, -1, 1), clamp((event.clientY - box.top) / box.height * 2 - 1, -1, 1)]; };
  element.addEventListener('pointerdown', event => { if (held === null) { held = event.pointerId; down(at(event), event); } }, options);
  addEventListener('pointermove', event => { if (event.pointerId === held) move(at(event), event); }, options);
  for (const type of ['pointerup', 'pointercancel']) addEventListener(type, event => { if (event.pointerId === held) { held = null; up(event); } }, options);
  return () => stop.abort();
}

/** Lets an element give way a little while it is pressed. Returns a function that undoes it. */
export function motionPressDip(element, { to = .98 } = {}) {
  const timeline = new MotionTimeline(() => { element.style.scale = scale.value === 1 ? '' : scale.value.toFixed(4); }), scale = timeline.track(1);
  const go = value => { if (motionLevel(element) === 'none') scale.snap(1); else scale.spring(value, { dampingRatio: .7, stiffness: 800 }); };
  const stop = touched(element, { down: () => go(to), up: () => go(1) });
  return () => { stop(); timeline.dispose(); element.style.scale = ''; };
}

/** A card that leans toward the finger and springs back. Returns a function that undoes it. */
export function motionLean(element, { degrees = 9 } = {}) {
  const timeline = new MotionTimeline(() => {
    const rest = !timeline.running && !held.target;
    element.style.transform = rest ? '' : `perspective(900px) rotateX(${(-y.value * degrees).toFixed(3)}deg) rotateY(${(x.value * degrees).toFixed(3)}deg) scale(${(1 - .02 * held.value).toFixed(4)})`;
  }), x = timeline.track(0), y = timeline.track(0), held = timeline.track(0);
  const lean = ([a, b], spring) => { x.spring(a, spring); y.spring(b, spring); };
  const stop = touched(element, {
    down: at => { if (!motionIsLively(motionLevel(element))) return; held.spring(1, { dampingRatio: .7, stiffness: 500 }); lean(at, { dampingRatio: .75, stiffness: 300 }); },
    move: at => { if (held.target) lean(at, { dampingRatio: .85, stiffness: 500 }); },
    up: () => { if (!held.target) return; held.spring(0, { dampingRatio: .45, stiffness: 300 }); lean([0, 0], { dampingRatio: motionLevel(element) === 'high' ? .35 : .55, stiffness: 220 }); },
  });
  return () => { stop(); timeline.dispose(); element.style.transform = ''; };
}

/** Something soft: it can be pulled a little way, stretches, and snaps home. Returns a function that undoes it. */
export function motionStretch(element, { room = 90 } = {}) {
  const timeline = new MotionTimeline(() => {
    const a = Math.abs(x.value) / 90, b = Math.abs(y.value) / 90, rest = !timeline.running && !from;
    element.style.transform = rest ? '' : `translate(${x.value.toFixed(2)}px,${y.value.toFixed(2)}px) scale(${clamp(1 + .32 * a - .2 * b, .6, 1.5).toFixed(4)},${clamp(1 + .32 * b - .2 * a, .6, 1.5).toFixed(4)})`;
  }), x = timeline.track(0), y = timeline.track(0), action = element.style.touchAction;
  let from = null;
  element.style.touchAction = 'none';
  const stop = touched(element, {
    down: (at, event) => { if (motionIsLively(motionLevel(element))) from = [event.clientX, event.clientY]; },
    move: (at, event) => {
      if (!from) return;
      const dx = event.clientX - from[0], dy = event.clientY - from[1], far = Math.hypot(dx, dy), share = far < 1 ? 0 : room / (far + room * 1.6);
      x.snap(dx * share); y.snap(dy * share);
    },
    up: () => { if (!from) return; from = null; const spring = { dampingRatio: motionLevel(element) === 'high' ? .3 : .5, stiffness: 260 }; x.spring(0, spring); y.spring(0, spring); },
  });
  return () => { stop(); timeline.dispose(); element.style.transform = ''; element.style.touchAction = action; };
}

/** The pages of a sideways scroller turn away, shrink and blur as they leave the middle. Returns a function that undoes it. */
export function motionPagerDepth(scroller) {
  let frame = 0;
  const paint = () => {
    frame = 0;
    const view = scroller.getBoundingClientRect(), middle = view.left + view.width / 2, lively = motionIsLively(motionLevel(scroller));
    const places = [...scroller.children].map(page => page.offsetLeft - scroller.scrollLeft - scroller.offsetLeft + page.offsetWidth / 2 + view.left);
    [...scroller.children].forEach((page, i) => {
      const off = clamp((places[i] - middle) / Math.max(1, page.offsetWidth), -1.5, 1.5), far = Math.min(1, Math.abs(off));
      const style = lively && far > .001 ? { transform: `perspective(800px) rotateY(${(off * -24).toFixed(2)}deg) scale(${(1 - .16 * far).toFixed(4)})`, opacity: (1 - .45 * far).toFixed(3), filter: `blur(${(6 * far).toFixed(2)}px)` } : { transform: '', opacity: '', filter: '' };
      Object.assign(page.style, style);
    });
  };
  const wake = () => { frame ||= requestAnimationFrame(paint); }, size = new ResizeObserver(wake);
  scroller.addEventListener('scroll', wake, { passive: true }); size.observe(scroller); wake();
  return () => { cancelAnimationFrame(frame); size.disconnect(); scroller.removeEventListener('scroll', wake); for (const page of scroller.children) Object.assign(page.style, { transform: '', opacity: '', filter: '' }); };
}

/** A band of light crosses what is inside once. With `tilt` it also follows the pointer, or the phone. */
export class MotionSheen extends MotionElement {
  #timeline; #lean; #stop = null;
  constructor() {
    super('<slot></slot><div class="light" aria-hidden="true"><i class="pass"></i><i class="lean"></i></div>', `
      :host { position: relative; display: block; } .light { position: absolute; inset: 0; overflow: hidden; pointer-events: none; }
      i { position: absolute; inset: 0 -60%; opacity: 0; background: linear-gradient(105deg, transparent 32%, rgb(255 255 255 / var(--strong, .34)) 50%, transparent 68%); }`);
  }
  connectedCallback() {
    super.connectedCallback();
    if (!motionIsLively(motionLevel(this))) return;
    queueMicrotask(() => { this.$('.light').style.borderRadius = getComputedStyle(this.firstElementChild ?? this).borderRadius; });
    if (!this.hasAttribute('data-swept')) { this.setAttribute('data-swept', ''); this.sweep({ delay: 620 }); }
    if (!this.hasAttribute('tilt')) return;
    this.#timeline = new MotionTimeline(() => { const at = this.#lean.value; this.$('.lean').style.cssText = `opacity:${Math.abs(at) > .01 ? 1 : 0};--strong:${Math.min(.2, Math.abs(at) * .7).toFixed(3)};translate:${(at * 60).toFixed(2)}% 0`; });
    this.#lean = this.#timeline.track(0);
    const lean = to => this.#lean.spring(to, { dampingRatio: 1, stiffness: 90 }), stop = new AbortController(), options = { signal: stop.signal, passive: true };
    addEventListener('deviceorientation', event => { if (event.gamma !== null) lean(clamp(event.gamma / 60, -1, 1)); }, options);
    this.addEventListener('pointermove', event => { const box = this.getBoundingClientRect(); lean(clamp((event.clientX - box.left) / box.width * 2 - 1, -1, 1)); }, options);
    this.addEventListener('pointerleave', () => lean(0), options);
    this.#stop = () => { stop.abort(); this.#timeline.dispose(); };
  }
  disconnectedCallback() { super.disconnectedCallback(); this.#stop?.(); this.#stop = null; }
  sweep({ delay = 0 } = {}) {
    if (!motionIsLively(motionLevel(this))) return;
    this.$('.pass').animate({ translate: ['50% 0', '-50% 0'], opacity: [1, 1] }, { duration: 900, delay, easing: 'cubic-bezier(.4,0,.2,1)' });
  }
}
defineMotion('motion-sheen', MotionSheen);

// ----- answering -----

/** A small hop, for something that was just switched on. */
export function motionPop(element, { to = 1.14 } = {}) {
  if (!motionIsLively(motionLevel(element))) return;
  element.animate({ scale: [1, to] }, { duration: 90, easing: 'ease-out' }).finished.then(() => element.animate({ scale: [to, 1] }, curve([.5, 600])), nothing);
}
/** A quick shake, for something that was wrong. */
export function motionShake(element) {
  if (!motionIsLively(motionLevel(element))) return;
  element.animate([{ translate: '0' }, { translate: '-10px', offset: .16 }, { translate: '9px', offset: .34 }, { translate: '-6px', offset: .55 }, { translate: '4px', offset: .76 }, { translate: '0' }], { duration: 380 });
}
/** Turns an element until the returned function is called, then finishes the turn it is in. */
export function motionTurn(element, { duration = 800 } = {}) {
  if (motionLevel(element) === 'none') return nothing;
  const turning = element.animate({ rotate: ['0deg', '360deg'] }, { duration, iterations: Infinity });
  return () => { const at = turning.effect.getComputedTiming().currentIteration; if (at === null) turning.cancel(); else turning.effect.updateTiming({ iterations: at + 1 }); };
}

const pieces = ['cookie9', 'clover4', 'sunny', 'circle', 'pentagon', 'pill'];
const roles = ['--mat-sys-primary', '--mat-sys-tertiary', '--mat-sys-primary-container', '--mat-sys-secondary'];
/** Shapes burst out of an element, or a point `{x, y}`, and fall away. */
export function motionBurst(from, { count = 22, colors = roles, shapes = pieces } = {}) {
  const host = from instanceof Element ? from : document.documentElement;
  if (!motionIsLively(motionLevel(host))) return;
  const box = boxOf(from), x = box.left + box.width / 2, y = box.top + box.height / 2, inks = colors.map(value => colour(host, value));
  const paths = shapes.map(shape => new Path2D(shapePath(shape, { radius: .5 }))), many = clamp(Math.round(count), 1, 60);
  const flying = Array.from({ length: many }, (_, i) => ({
    path: paths[Math.floor(Math.random() * paths.length)], ink: inks[i % inks.length], angle: (i + Math.random() * .8) / many * 2 * Math.PI,
    speed: .45 + Math.random() * .55, size: .5 + Math.random() * .5, turn: (Math.random() - .5) * 900 * Math.PI / 180,
  }));
  sky((paint, seconds) => {
    const at = seconds / 1.25;
    if (at >= 1) return false;
    const base = paint.getTransform();
    for (const { path, ink, angle, speed, size, turn } of flying) {
      const dx = Math.cos(angle), dy = Math.sin(angle), flown = speed * 330 * (1 - Math.exp(-4.2 * seconds)), lift = 40 * speed * (1 - Math.exp(-6 * seconds));
      const grown = 26 * size * Math.min(1, at / .08) * (1 - clamp((at - .55) / .45));
      if (grown < .5) continue;
      paint.setTransform(base);
      paint.translate(x + dx * box.width * .4 + dx * flown, y + dy * box.height * .4 + dy * flown - lift + 260 * seconds * seconds);
      paint.rotate(turn * at); paint.scale(grown, grown);
      paint.fillStyle = ink; paint.fill(path);
    }
  });
}

const waveAt = since => since <= 0 ? 0 : Math.exp(-6.5 * since) * Math.sin(2 * Math.PI * 2.1 * since) * 1.45;
/** Sends a push outward from an element or point. `others` move as it passes: by default, everything with `data-motion-wave`. */
export function motionWave(from, others = document.querySelectorAll('[data-motion-wave]'), { strength = 1 } = {}) {
  const box = boxOf(from), x = box.left + box.width / 2, y = box.top + box.height / 2;
  for (const element of others) {
    if (!motionIsLively(motionLevel(element))) continue;
    const it = element.getBoundingClientRect(), dx = it.left + it.width / 2 - x, dy = it.top + it.height / 2 - y, far = Math.hypot(dx, dy);
    if (far < 1) continue;
    const weight = strength / (1 + far / 520), frames = Array.from({ length: 53 }, (_, i) => {
      const push = waveAt(i / 40 - far / 1500) * weight;
      return { translate: `${(dx / far * push * 12).toFixed(2)}px ${(dy / far * push * 12).toFixed(2)}px`, scale: (1 - push * .035).toFixed(4) };
    });
    element.animate(frames, { duration: 1300, composite: 'add' });
  }
}

/** A rounded box `by` px bigger than another, on a canvas. */
const around = (paint, box, corner, by) => { paint.beginPath(); paint.roundRect(box.left - by, box.top - by, box.width + 2 * by, box.height + 2 * by, Math.max(0, corner + by)); };
/** A ring of light runs outward from an element's edge and nudges {@link motionWave}'s elements as it goes. `reach` is a share of the window. */
export function motionSplash(from, { color = '--mat-sys-primary', strength = 1, reach = 1, others } = {}) {
  const host = from instanceof Element ? from : document.documentElement;
  if (!motionIsLively(motionLevel(host))) return;
  const box = boxOf(from), corner = Math.min(cornerOf(from), Math.min(box.width, box.height) / 2), ink = colour(host, color), far = clamp(reach, .05, 1);
  motionWave(from, others, { strength });
  sky((paint, seconds, width, height) => {
    const t = seconds * 1000 / (600 + 1100 * far);
    if (t >= 1) return false;
    const at = 1 - (1 - t) ** 1.7, front = at * far * Math.hypot(width, height) * .95, thick = lerp(34, 92, at) * lerp(.35, 1, far), fade = (1 - at) ** 1.4 * strength;
    paint.strokeStyle = ink;
    for (const [place, share, wide] of [[1, .19, 1.25], [.62, .06, .9]]) for (let i = 0; i < 5; i++) {
      paint.globalAlpha = clamp(fade * share * (.2 + i * .2)); paint.lineWidth = thick * wide * (1 - i * .19);
      around(paint, box, corner, front * place); paint.stroke();
    }
  }, { blur: 12 });
}
/** Soft rings keep leaving an element, as for something that is searching or live. Returns a function that ends it. */
export function motionRadiate(element, { color = '--mat-sys-primary', strength = 1, speed = .45 } = {}) {
  if (!motionIsLively(motionLevel(element))) return nothing;
  const ink = colour(element, color);
  let phase = 0, field = 0, last = 0, ending = false;
  sky((paint, seconds) => {
    const passed = Math.min(.05, seconds - last); last = seconds;
    phase = (phase + speed * passed) % 1; field = clamp(field + passed / (ending ? -.26 : .7));
    if (ending && field === 0 || !element.isConnected) return false;
    const box = element.getBoundingClientRect(), corner = Math.min(cornerOf(element), Math.min(box.width, box.height) / 2);
    paint.strokeStyle = ink;
    for (let ring = 0; ring < 6; ring++) {
      const by = 64 * (ring + phase) ** (1 / .86), near = Math.exp(-by / 118) * smooth(by / 10);
      if (near < .02) continue;
      for (let i = 0; i < 3; i++) { paint.globalAlpha = clamp(near * .15 * field * strength * (i + 1) / 2); paint.lineWidth = 34 - i * 11; around(paint, box, corner, by); paint.stroke(); }
    }
  }, { blur: 9 });
  return () => { ending = true; };
}
