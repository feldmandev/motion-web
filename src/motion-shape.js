import { asSpring, defineMotion, MotionElement, MotionLoop, MotionTimeline, clamp, lerp, motionIsLively, motionLevel, popSpring } from './motion-core.js';
import { motionShape, morphShape, shapeClip, shapePath } from './motion-shapes.js';
import { MotionValue } from './motion-value.js';

export { MOTION_SHAPES, boxShape, morphShape, motionShape, shapeClip, shapePath, shapePoints } from './motion-shapes.js';

/** One of Material's shapes behind an icon. `morphed` turns `shape` into `morph-shape`. */
export class MotionShape extends HTMLElement {
  static observedAttributes = ['shape', 'morph-shape', 'morphed', 'motion-level'];
  #progress; #path;

  constructor() {
    super();
    const root = this.attachShadow({ mode: 'open' });
    root.innerHTML = `<style>
      :host { display: inline-grid; place-items: center; position: relative; flex: none;
        width: var(--motion-shape-size, 56px); height: var(--motion-shape-size, 56px);
        color: var(--motion-shape-content, var(--mat-sys-on-tertiary-container, #24152d)); }
      svg { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; overflow: visible;
        fill: var(--motion-shape-color, var(--mat-sys-tertiary-container, #ffd8e4)); }
      span { position: relative; display: grid; place-items: center; }
    </style><svg viewBox="-1 -1 2 2" aria-hidden="true"><path/></svg><span><slot></slot></span>`;
    this.#path = root.querySelector('path');
  }

  get morphed() { return this.hasAttribute('morphed'); }
  set morphed(value) { this.toggleAttribute('morphed', Boolean(value)); }

  connectedCallback() {
    const value = Number(this.morphed);
    this.#progress = new MotionValue(this, value, progress => this.#render(progress));
    this.#render(value);
  }
  disconnectedCallback() { this.#progress?.dispose(); this.#progress = null; }
  attributeChangedCallback(name) {
    if (!this.#progress) return;
    if (name === 'shape' || name === 'morph-shape') this.#render(this.#progress.value);
    else this.#progress.to(Number(this.morphed));
  }
  #render(t) {
    this.#path.setAttribute('d', shapePath(morphShape(this.getAttribute('shape') || 'cookie4', this.getAttribute('morph-shape') || 'clover4', t)));
  }
}
defineMotion('motion-shape', MotionShape);

const list = (host, name, fallback) => host.getAttribute(name)?.split(/[\s,]+/).filter(Boolean) ?? fallback;

/** The shape sets Android's `MotionHeroShapes` has. */
export const MotionHeroShapes = {
  welcome: ['cookie9', 'clover4', 'sunny', 'pentagon', 'flower', 'gem'],
  soft: ['ghostish', 'cookie7', 'clover8', 'square'],
  bright: ['sunny', 'burst', 'flower', 'verySunny', 'softBurst'],
};

/**
 * One big shape for the top of a page: it pops in out of a blur, turns slowly and becomes the next
 * shape every second and a half. A press squeezes it. Put an icon or a picture inside.
 *
 * `shapes` is `welcome`, `soft`, `bright` or names in a list. `still` keeps it from changing, `no-glow`
 * leaves out the light around it.
 */
export class MotionHeroShape extends MotionElement {
  static observedAttributes = ['shapes', 'still', 'delay'];
  #timeline; #pop; #push; #step; #loop; #spin = 0; #clock = 0; #arrived = false;
  constructor() {
    super(`<div class="glow"></div><div class="shape" part="shape"></div><div class="in"><slot></slot></div>`, `
      :host { --size: var(--motion-hero-size, 184px); --color: var(--motion-hero-color, var(--mat-sys-primary-container, #eaddff)); position: relative; display: inline-grid; place-items: center; inline-size: var(--size); block-size: var(--size); color: var(--mat-sys-on-primary-container, #21005d); touch-action: manipulation; }
      .shape { position: absolute; inset: 0; background: var(--motion-hero-fill, var(--color)); will-change: transform; }
      .glow { position: absolute; inset: calc(-15% - 52px); border-radius: 50%; pointer-events: none;
        background: radial-gradient(closest-side, color-mix(in srgb, var(--color) 50%, transparent), color-mix(in srgb, var(--color) 44%, transparent) 42%, color-mix(in srgb, var(--color) 17%, transparent) 68%, color-mix(in srgb, var(--color) 4%, transparent) 86%, transparent); }
      :host([no-glow]) .glow { display: none; }
      .in { position: relative; display: grid; place-items: center; }`);
    this.addEventListener('click', () => this.#squeeze());
  }
  connectedCallback() {
    this.#timeline = new MotionTimeline(() => this.#paint());
    this.#pop = this.#timeline.track(1); this.#push = this.#timeline.track(0); this.#step = this.#timeline.track(0);
    this.#loop = new MotionLoop(this, seconds => { this.#spin = (this.#spin + seconds * 12) % 360; this.#paint(); });
    super.connectedCallback();
    if (!this.#arrived && motionIsLively(this.level)) {
      this.#pop.snap(0);
      setTimeout(() => this.#pop?.spring(1, { dampingRatio: this.level === 'high' ? .42 : .7, stiffness: 170 }), Number(this.getAttribute('delay') ?? 420));
    }
    this.#arrived = true;
    this.#paint();
  }
  disconnectedCallback() { super.disconnectedCallback(); this.#timeline.dispose(); this.#loop.stop(); clearInterval(this.#clock); }
  levelChanged() { this.#sync(); }
  attributeChangedCallback() { if (this.#timeline && this.isConnected) this.#sync(); }
  get shapes() { const name = this.getAttribute('shapes') || 'welcome'; return MotionHeroShapes[name] ?? list(this, 'shapes'); }
  #sync() {
    const lively = motionIsLively(motionLevel(this)) && !this.hasAttribute('still');
    clearInterval(this.#clock);
    if (lively) this.#loop.start(); else this.#loop.stop();
    if (lively && this.shapes.length > 1) this.#clock = setInterval(() => { if (!document.hidden) this.#next(); }, 1900);
    this.#paint();
  }
  #next() { this.#step.spring(Math.round(this.#step.target) + 1, { dampingRatio: this.level === 'high' ? .5 : .8, stiffness: 200 }); }
  async #squeeze() {
    if (!motionIsLively(this.level)) return;
    await this.#push.tween(1, 90);
    this.#push.spring(0, { dampingRatio: .3, stiffness: 220 });
    if (this.shapes.length > 1) this.#next();
  }
  #paint() {
    if (!this.#pop) return;
    const shapes = this.shapes, at = Math.max(0, this.#step.value), index = Math.floor(at), pop = this.#pop.value, push = this.#push.value;
    const shape = morphShape(shapes[index % shapes.length], shapes[(index + 1) % shapes.length], at - index);
    this.$('.shape').style.clipPath = shapeClip(shape);
    this.$('.shape').style.transform = `rotate(${this.#spin + at * 90 - (1 - pop) * 120 + push * 30}deg)`;
    this.style.setProperty('scale', String(Math.max(0, pop * (1 - .12 * push))));
    const blur = clamp(1 - pop) * 24;
    this.style.filter = blur > .5 ? `blur(${blur}px)` : '';
  }
}
defineMotion('motion-hero-shape', MotionHeroShape);

/** A shape that fills with `progress` (0 to 1) like water, then hops and becomes another once full. */
export class MotionShapeFill extends MotionElement {
  static observedAttributes = ['progress', 'shape', 'done-shape', 'aria-label'];
  #timeline; #level; #done; #hop; #loop; #drift = 0; #was = null; #internals = this.attachInternals();
  constructor() {
    super(`<svg viewBox="-1 -1 2 2" aria-hidden="true"><clipPath id="edge"><path/></clipPath><path class="track"/><g clip-path="url(#edge)"><path class="water back"/><path class="water"/></g></svg><div class="in"><slot></slot></div>`, `
      :host { --size: var(--motion-fill-size, 144px); position: relative; display: inline-grid; place-items: center; inline-size: var(--size); block-size: var(--size); color: var(--mat-sys-on-primary-container, #21005d); }
      svg { position: absolute; inset: 0; overflow: visible; } .in { position: relative; }
      .track { fill: var(--motion-fill-track, var(--mat-sys-primary-container, #eaddff)); } .water { fill: var(--motion-fill-color, var(--mat-sys-primary, #65558f)); } .back { opacity: .4; }`);
    this.#internals.role = 'progressbar';
  }
  connectedCallback() {
    this.#timeline = new MotionTimeline(() => this.#paint());
    this.#level = this.#timeline.track(this.progress); this.#done = this.#timeline.track(Number(this.progress >= 1)); this.#hop = this.#timeline.track(0);
    this.#loop = new MotionLoop(this, seconds => { this.#drift = (this.#drift + seconds / 1.5) % 1; this.#paint(); });
    super.connectedCallback();
  }
  disconnectedCallback() { super.disconnectedCallback(); this.#timeline.dispose(); this.#timeline = null; this.#loop.stop(); }
  levelChanged() { this.#sync(); }
  attributeChangedCallback() { if (this.#timeline) this.#sync(); }
  get progress() { return clamp(Number(this.getAttribute('progress')) || 0); }
  set progress(value) { this.setAttribute('progress', value); }
  #sync() {
    const level = motionLevel(this), lively = motionIsLively(level), now = this.progress, done = now >= 1;
    Object.assign(this.#internals, { ariaValueNow: String(Math.round(now * 100)), ariaValueMin: '0', ariaValueMax: '100' });
    if (level === 'none') { this.#level.snap(now); this.#done.snap(Number(done)); }
    else {
      this.#level.spring(now, { dampingRatio: 1, stiffness: 60 });
      this.#done.spring(Number(done), asSpring(popSpring(level)));
      if (done && this.#was === false && lively) this.#hop.tween(1, 140).then(on => on && this.#hop.spring(0, { dampingRatio: .35, stiffness: 260 }));
    }
    this.#was = done;
    if (lively && now > 0 && !done) this.#loop.start(); else this.#loop.stop();
    this.#paint();
  }
  #paint() {
    const shape = morphShape(this.getAttribute('shape') || 'cookie9', this.getAttribute('done-shape') || 'sunny', this.#done.value);
    this.$('.track').setAttribute('d', shapePath(shape));
    this.$('clipPath path').setAttribute('d', shapePath(shape));
    const full = this.#level.value, height = this.#loop.running ? .07 : 0;
    [...this.shadowRoot.querySelectorAll('.water')].forEach((water, k) => {
      const way = k ? 1 : -1, tall = height * (k ? 1 : 1.4);
      const top = 1 - 2 * full;
      water.setAttribute('d', full <= .001 ? '' : full >= .999 ? 'M-1.1-1.1h2.2v2.2h-2.2z' : `M-1 1.1${Array.from({ length: 25 }, (_, i) => `L${i / 12 - 1} ${(top + Math.sin((i / 24 * 1.4 + this.#drift * way) * 2 * Math.PI) * tall).toFixed(4)}`).join('')}L1 1.1Z`);
    });
    this.style.scale = String(1 + this.#hop.value * .14);
  }
}
defineMotion('motion-shape-fill', MotionShapeFill);

/** An icon in a rounded square that hops and becomes a cookie when it is `selected`. */
export class MotionShapeTile extends MotionElement {
  static observedAttributes = ['selected', 'icon', 'selected-shape'];
  #timeline; #on; #hop; #was = false;
  constructor() {
    super('<div class="tile" part="tile"><span class="symbol" aria-hidden="true"></span><slot></slot></div>', `
      :host { display: inline-block; vertical-align: middle; --size: var(--motion-tile-size, 48px); }
      .tile { inline-size: var(--size); block-size: var(--size); display: grid; place-items: center; --symbol-size: calc(var(--size) / 2); background: var(--motion-tile-background, var(--mat-sys-secondary-container, #e8def8)); color: var(--motion-tile-color, var(--mat-sys-on-secondary-container, #1d192b)); transition: background-color var(--tone-ms) linear, color var(--tone-ms) linear; }
      :host([selected]) .tile { background: var(--motion-tile-selected-background, var(--mat-sys-primary, #65558f)); color: var(--motion-tile-selected-color, var(--mat-sys-on-primary, #fff)); --symbol-fill: 1; }`);
  }
  connectedCallback() {
    this.#was = this.selected;
    this.#timeline = new MotionTimeline(() => this.#paint());
    this.#on = this.#timeline.track(Number(this.selected)); this.#hop = this.#timeline.track(0);
    super.connectedCallback();
    this.$('.symbol').textContent = this.icon;
    this.#paint();
  }
  disconnectedCallback() { super.disconnectedCallback(); this.#timeline.dispose(); this.#timeline = null; }
  attributeChangedCallback() {
    this.$('.symbol').textContent = this.icon;
    if (!this.#timeline) return;
    const level = motionLevel(this);
    if (level === 'none') this.#on.snap(Number(this.selected)); else this.#on.spring(Number(this.selected), asSpring(popSpring(level)));
    if (this.selected && !this.#was && motionIsLively(level)) this.#hop.tween(1, 110).then(on => on && this.#hop.spring(0, asSpring(popSpring(level))));
    this.#was = this.selected;
    this.#paint();
  }
  #paint() {
    const hop = this.#hop.value, tile = this.$('.tile').style;
    tile.clipPath = shapeClip(morphShape('square', this.getAttribute('selected-shape') || 'cookie9', this.#on.value));
    tile.transform = hop ? `translateY(${-hop * (this.level === 'high' ? 7 : 5)}px) scale(${1 + hop * .06})` : '';
  }
}
MotionShapeTile.reflect({ selected: Boolean, icon: String });
defineMotion('motion-shape-tile', MotionShapeTile);

const presets = {
  // Something falling on a springy oval, as on Android's `MotionShapes`.
  bounce: () => [
    { shape: 'oval', x: .4, y: .8, size: 1.5, turn: 90, trampoline: true },
    { shape: 'cookie12', x: .62, y: -.15, vx: 4, vy: 2, spin: .3, morph: ['sunny', 'pill', 'square', 'triangle', 'circle'] },
  ],
  // Three large quiet shapes that drift, as on `MotionMorphingShapes`.
  drift: () => [0, 1, 2].map(i => ({
    shape: ['circle', 'cookie4', 'sunny'][i], x: .5 + .25 * Math.cos(i * 2 * Math.PI / 3), y: .5 + .25 * Math.sin(i * 2 * Math.PI / 3), size: 1.2, turn: i * 15, spin: [.1, -.1, .08][i],
    vx: [.2, -.25, .15][i], vy: [.25, -.12, -.22][i], gravity: 0, filled: true, fade: [.96, .98, .97][i], morph: ['circle', 'square', 'pill', 'cookie4', 'sunny', 'triangle'],
  })),
};

/**
 * Shapes in motion behind a page. `kind="bounce"` (outlines, one jumping on another) or `"drift"`; or set
 * `shapes` to your own: `{shape, x, y, size, vx, vy, turn, spin, gravity, trampoline, fixed, orbit: {x, y, speed}, morph, color, filled}`.
 * Places and sizes are shares of the element, speeds are pixels a frame.
 */
export class MotionShapes extends MotionElement {
  static observedAttributes = ['kind'];
  #shapes = null; #bodies = []; #loop; #size = [0, 0]; #resize = new ResizeObserver(() => this.#fit());
  constructor() {
    super('<canvas aria-hidden="true"></canvas><slot></slot>', `:host { position: relative; display: block; overflow: hidden; color: var(--mat-sys-on-surface, #1d1b20); } canvas { position: absolute; inset: 0; inline-size: 100%; block-size: 100%; } ::slotted(*) { position: relative; }`);
  }
  get shapes() { return this.#shapes ?? presets[this.getAttribute('kind') === 'drift' ? 'drift' : 'bounce'](); }
  set shapes(shapes) { this.#shapes = shapes; this.#fill(); }
  connectedCallback() { this.#loop = new MotionLoop(this, seconds => { this.#step(seconds * 60); this.#draw(); }); super.connectedCallback(); this.#resize.observe(this); }
  disconnectedCallback() { super.disconnectedCallback(); this.#loop.stop(); this.#resize.disconnect(); }
  attributeChangedCallback() { this.#fill(); }
  levelChanged(level) { if (motionIsLively(level)) this.#loop.start(); else { this.#loop.stop(); this.#draw(); } }
  #fit() {
    const canvas = this.$('canvas'), scale = Math.min(2, devicePixelRatio), empty = !this.#size[0];
    this.#size = [this.clientWidth, this.clientHeight];
    canvas.width = this.#size[0] * scale; canvas.height = this.#size[1] * scale;
    canvas.getContext('2d').scale(scale, scale);
    if (empty) this.#fill();
    this.#draw();
  }
  #fill() {
    const [width, height] = this.#size, small = Math.min(width, height);
    if (!small) return;
    this.#bodies = this.shapes.map(spec => ({
      ...spec, gravity: spec.gravity ?? .2, homeX: width * (spec.x ?? .5), homeY: height * (spec.y ?? .5), x: width * (spec.x ?? .5), y: height * (spec.y ?? .5), vx: spec.vx ?? 0, vy: spec.vy ?? 0,
      radius: small * (spec.size ?? .75) / 2, turn: spec.turn ?? 0, from: motionShape(spec.shape ?? 'circle'), to: motionShape(spec.shape ?? 'circle'), t: 1, next: 0,
      still: Boolean(spec.trampoline || spec.fixed || spec.orbit), offset: 0, offsetV: 0, kick: 0, kickV: 0, angle: 0,
    }));
    this.#draw();
  }
  /** How far a body reaches in a direction, so uneven shapes touch where they are seen to. */
  #reach(body, angle) {
    const at = ((angle - (body.turn + body.kick) * Math.PI / 180) / (2 * Math.PI) % 1 + 1) % 1 * body.to.length, i = Math.floor(at) % body.to.length;
    return lerp(body.from[i], body.to[i], clamp(body.t)) * body.radius;
  }
  #morph(body) {
    if (!body.morph?.length || body.t < 1) return;
    body.from = body.to; body.to = motionShape(body.morph[body.next++ % body.morph.length]); body.t = 0;
  }
  #step(frames) {
    const [width, height] = this.#size, extra = Math.min(width, height) * .25;
    for (const body of this.#bodies) {
      body.turn += (body.spin ?? 0) * frames;
      body.t = Math.min(1, body.t + .06 * frames);
      if (body.still) {
        if (body.orbit) {
          body.angle += body.orbit.speed * Math.PI / 180 * frames;
          const cx = width * (body.orbit.x ?? .5), cy = height * (body.orbit.y ?? .5), from = Math.atan2(body.homeY - cy, body.homeX - cx) + body.angle, far = Math.hypot(body.homeX - cx, body.homeY - cy);
          body.x = cx + Math.cos(from) * far; body.y = cy + Math.sin(from) * far;
        }
        // The oval gives way under a landing and throws it back.
        body.offsetV = (body.offsetV - body.offset * .025 * frames) * .94 ** frames; body.offset += body.offsetV * frames;
        body.kickV = (body.kickV - body.kick * .05 * frames) * .95 ** frames; body.kick += body.kickV * frames;
        if (!body.orbit) body.y = body.homeY + body.offset;
        continue;
      }
      if (body.gravity) { body.vy = clamp(body.vy + body.gravity * frames, -15, 15); body.vx = clamp((body.vx + (width / 2 - body.x) * .00015 * frames) * .995 ** frames, -12, 12); }
      body.x += body.vx * frames; body.y += body.vy * frames;
      const r = body.radius * (body.gravity ? .9 : .3), wall = body.gravity ? .4 : 1;
      if (body.x - r < -extra && body.vx < 0 || body.x + r > width + extra && body.vx > 0) { body.vx *= -wall; this.#morph(body); }
      if (body.y - r < -extra * (body.gravity ? 4 : 1) && body.vy < 0) { body.vy *= -wall; this.#morph(body); }
      if (body.y + r > height + extra && body.vy > 0) {
        if (body.gravity) { body.y = -body.radius; body.vy = 0; body.vx = (this.shapes[this.#bodies.indexOf(body)]?.vx ?? 0); }
        else { body.vy *= -wall; this.#morph(body); }
      }
    }
    this.#bodies.forEach((a, i) => this.#bodies.slice(i + 1).forEach(b => {
      if (a.still && b.still) return;
      const dx = b.x - a.x, dy = b.y - a.y, far = Math.hypot(dx, dy) || 1, angle = Math.atan2(dy, dx);
      const deep = this.#reach(a, angle) + this.#reach(b, angle + Math.PI) - far;
      if (deep <= 0) return;
      const nx = dx / far, ny = dy / far, share = a.still ? 0 : b.still ? 1 : .5;
      a.x -= nx * deep * share; a.y -= ny * deep * share; b.x += nx * deep * (1 - share); b.y += ny * deep * (1 - share);
      const into = (b.vx - (a.still ? 0 : a.vx)) * nx + (b.vy - (a.still ? a.offsetV : a.vy)) * ny;
      if (into >= 0) return;
      const [mover, base, way] = a.still ? [b, a, 1] : b.still ? [a, b, -1] : [null];
      if (mover) {
        const speed = mover.vx * nx * way + mover.vy * ny * way;
        const throwing = base.trampoline ? Math.max(11, -speed * 1.05) : -speed * .9;
        mover.vx += nx * way * (throwing - speed); mover.vy += ny * way * (throwing - speed);
        if (base.trampoline) { base.offsetV += Math.min(9, -speed) * -ny * way * -1 * Math.sign(ny * way) || 0; base.kickV += clamp((mover.x - base.x) / base.radius, -1, 1) * 1.2; }
        this.#morph(mover);
      } else { a.vx += into * nx; a.vy += into * ny; b.vx -= into * nx; b.vy -= into * ny; this.#morph(a); this.#morph(b); }
    }));
  }
  #draw() {
    const context = this.$('canvas').getContext('2d'), [width, height] = this.#size;
    context.clearRect(0, 0, width, height);
    const style = getComputedStyle(this);
    for (const body of this.#bodies) {
      const path = new Path2D(shapePath(morphShape(body.from, body.to, smoothStep(body.t)), { x: body.x, y: body.y, radius: body.radius, turn: body.turn + body.kick }));
      const color = body.color ? body.color.startsWith('--') ? style.getPropertyValue(body.color) : body.color : style.color;
      context.globalAlpha = body.color ? 1 : body.filled ? 1 - (body.fade ?? .9) : .14;
      if (body.filled) { context.fillStyle = color; context.fill(path); }
      else { context.strokeStyle = color; context.lineWidth = Math.max(1.5, body.radius * .017); context.stroke(path); }
    }
    context.globalAlpha = 1;
  }
}
const smoothStep = t => t * t * (3 - 2 * t);
defineMotion('motion-shapes', MotionShapes);
