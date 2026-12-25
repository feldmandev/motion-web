// Moving from one page to the next, on the browser's own view transitions.
import { clamp, cubicBezier, lerp, motionLevel, smooth, springCurve } from './motion-core.js';
import { lastTouch } from './motion-overlay.js';
import { morphShape, shapePath, shapePoints } from './motion-shapes.js';

export const MOTION_PAGE_TRANSITIONS = Object.freeze(['plain', 'rise', 'zoom', 'fade-through', 'shared', 'reveal', 'focus', 'dive', 'expand', 'unfold', 'finish']);

const slow = 'cubic-bezier(0,0,.2,1)', standard = 'cubic-bezier(.4,0,.2,1)', card = cubicBezier(.2, 0, 0, 1), diving = cubicBezier(.35, 0, .1, 1);
const part = (e, from, to) => smooth((e - from) / (to - from));
const overshoot = t => { const u = t - 1; return u * u * (3.4 * u + 2.4) + 1; };
const inOut = t => t < .5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;

function styles() {
  if (document.getElementById('motion-pages')) return;
  const sheet = document.createElement('style');
  sheet.id = 'motion-pages';
  const pages = ':root[data-motion-page]::view-transition-';
  sheet.textContent = `
    ${pages}old(root), ${pages}new(root), ${pages}old(motion-page), ${pages}new(motion-page) { animation: none; mix-blend-mode: normal; }
    ${pages}image-pair(root), ${pages}image-pair(motion-page) { isolation: isolate; }
    :root[data-motion-page=back]::view-transition-old(root), :root[data-motion-page=back]::view-transition-old(motion-page) { z-index: 1; }
    :root[data-motion-page]:not([data-motion-within])::view-transition-new(motion-page) { display: none; }
    ${pages}group(motion-page) { overflow: clip; animation-duration: 1ms; }
    ${pages}group(motion-wash) { animation: none; } ${pages}old(motion-wash), ${pages}new(motion-wash) { display: none; }
    ${pages}group(motion-card) { overflow: clip; z-index: 2; } ${pages}group(motion-wash) { z-index: 1; } ${pages}old(motion-card), ${pages}new(motion-card) { animation: none; mix-blend-mode: normal; }
  `;
  document.head.append(sheet);
}

let running = null;
/** Skips to the end of the page change that is running. */
export const finishMotionNavigation = () => running?.skipTransition();

/**
 * Changes the page inside `update` and moves from the old one to the new one.
 *
 * `transition` is one of {@link MOTION_PAGE_TRANSITIONS}: `expand` grows the page out of the card in
 * `from`, `unfold` lets that card move to `landing` while the rest of the page arrives, `reveal` opens it in
 * a shape from the last touch, `dive` goes in through that point, and `finish` opens the way back out of `from`
 * when a job is done. `back: true` plays it the other way. `within` keeps it to one part of the window.
 *
 * Without view transitions, or with motion off, the page just changes. Resolves once it is still.
 */
export async function motionNavigate(update, { transition = 'plain', from = null, landing = null, back = false, within = null, shape = 'cookie9', color = '' } = {}) {
  const root = document.documentElement, level = motionLevel(within ?? root);
  if (level === 'none' || !document.startViewTransition || document.visibilityState === 'hidden') { await update(); return; }
  styles(); running?.skipTransition();
  const high = level === 'high', low = level === 'low', asked = MOTION_PAGE_TRANSITIONS.includes(transition) ? transition : 'plain';
  const kind = low && !['plain', 'fade-through', 'shared'].includes(asked) ? 'fade' : asked;
  const page = () => within?.getBoundingClientRect() ?? { left: 0, top: 0, width: innerWidth, height: innerHeight };
  const rect = element => { const box = element.getBoundingClientRect(), at = page(); return { left: box.left - at.left, top: box.top - at.top, width: box.width, height: box.height, corner: parseFloat(getComputedStyle(element).borderTopLeftRadius) || 0, fill: getComputedStyle(element).backgroundColor }; };
  const resolve = value => typeof value === 'function' ? value() : typeof value === 'string' ? document.getElementById(value) : value;
  const cards = kind === 'expand' || kind === 'unfold', at = lastTouch(), origin = resolve(from), first = origin instanceof Element ? rect(origin) : null, touch = origin && !(origin instanceof Element) ? origin : at;
  const area = page(), point = first && !back ? { x: first.left + first.width / 2, y: first.top + first.height / 2 } : { x: touch.x - area.left, y: touch.y - area.top };
  let named = [], start = first, end = null;
  const name = (element, as) => { if (!element) return; named.push([element, element.style.viewTransitionName]); element.style.viewTransitionName = as; };
  const unname = () => { named.forEach(([element, before]) => { element.style.viewTransitionName = before; }); named = []; };
  const wash = document.createElement('i');
  wash.setAttribute('aria-hidden', 'true');
  wash.style.cssText = `position:fixed;pointer-events:none;left:${area.left}px;top:${area.top}px;width:${area.width}px;height:${area.height}px;view-transition-name:motion-wash;`;

  root.setAttribute('data-motion-page', back ? 'back' : 'forward'); root.toggleAttribute('data-motion-within', Boolean(within));
  // `from` is looked up again after the change when going back, since that is where it returns.
  const source = back ? kind === 'unfold' ? resolve(landing) : null : cards ? origin : null;
  if (source instanceof Element) { start = rect(source); name(source, 'motion-card'); }
  if (within) name(within, 'motion-page');
  if (!['plain', 'fade', 'rise', 'zoom', 'fade-through', 'shared', 'focus'].includes(kind)) document.body.append(wash);
  const change = running = document.startViewTransition(async () => {
    await update();
    for (const [element, before] of named) if (element !== within) element.style.viewTransitionName = before;
    named = named.filter(([element]) => element === within);
    const target = !cards ? null : back ? resolve(from) : kind === 'unfold' ? resolve(landing) : null;
    if (target instanceof Element && target.isConnected) { end = rect(target); name(target, 'motion-card'); }
  });
  const target = within ? 'motion-page' : 'root', pseudo = which => `::view-transition-${which}(${target})`;
  const play = (which, frames, options) => root.animate(frames, { fill: 'both', pseudoElement: which.includes('(') ? `::view-transition-${which}` : pseudo(which), ...options });
  const spring = springCurve(high ? .86 : 1, high ? 260 : 340), sprung = { duration: spring.duration, easing: spring.easing };
  /** Several values that depend on one progress, in as many steps as there are frames. */
  const sampled = (which, duration, frame) => {
    const steps = Math.max(12, Math.round(duration / 14));
    play(which, Array.from({ length: steps + 1 }, (_, i) => frame(back ? 1 - i / steps : i / steps)), { duration });
  };
  const upper = back ? 'old' : 'new', lower = back ? 'new' : 'old', { width, height } = area;
  try {
    await change.ready;
    const ground = 'var(--mat-sys-background, var(--mat-sys-surface, Canvas))', tone = color || 'var(--mat-sys-primary, #65558f)';
    const reach = Math.max(Math.hypot(point.x, point.y), Math.hypot(width - point.x, point.y), Math.hypot(point.x, height - point.y), Math.hypot(width - point.x, height - point.y));
    const small = Math.min(width, height) * .3, blur = high ? 26 : 16;
    /** The opening of a reveal: a shape pops up, turns, and becomes round as it fills the page. */
    const opening = (p, begin, pop, turnWay) => {
      const q = clamp((p - pop) / (1 - pop)), round = clamp(p < pop ? turnWay ? 1 - p / pop * 1.6 : 0 : (q - .15) / .6);
      return { shape: morphShape(shape, 'circle', round), radius: p < pop ? begin + (small - begin) * overshoot(p / pop) : small + (reach * 1.12 - small) * inOut(q), turn: high ? 150 * (1 - (1 - p) ** 2) : 60 * p, x: point.x, y: point.y };
    };
    const inside = place => `polygon(${shapePoints(place.shape, place).map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(',')})`;
    switch (kind) {
      case 'fade': play('new', { opacity: [0, 1] }, { duration: 180 }); play('old', { opacity: [1, 0] }, { duration: 180 }); break;
      case 'plain':
        if (back) play('old', { opacity: [1, 0], translate: ['0 0', low ? '0 0' : `0 ${height / 24}px`] }, { duration: 180, easing: slow });
        else { play('new', { opacity: [0, 1] }, { duration: 110, easing: slow }); if (!low) play('new', { translate: [`0 ${height / 24}px`, '0 0'] }, { duration: 200, easing: slow }); }
        break;
      case 'rise':
        play(upper, { translate: back ? ['0 0', '0 100%'] : ['0 100%', '0 0'] }, sprung);
        play(lower, { scale: back ? [.94, 1] : [1, .94], opacity: back ? [.5, 1] : [1, .5] }, sprung);
        break;
      case 'zoom':
        play('new', { scale: [back ? 1.06 : .86, 1] }, sprung); play('new', { opacity: [0, 1] }, { duration: 200, delay: 40, easing: slow });
        play('old', { scale: [1, back ? .86 : 1.06] }, sprung); play('old', { opacity: [1, 0] }, { duration: 140, easing: standard });
        break;
      case 'fade-through':
        play('new', { opacity: [0, 1], scale: [low ? 1 : .92, 1] }, { duration: 210, delay: 90, easing: slow }); play('old', { opacity: [1, 0] }, { duration: 90, easing: standard });
        break;
      case 'shared':
        play('new', { opacity: [0, 1] }, { duration: 260, delay: 40, easing: slow }); play('old', { opacity: [1, 0] }, { duration: 220, delay: 80 });
        break;
      case 'focus':
        play('new', { scale: [back ? 1.1 : .9, 1], filter: [`blur(${blur}px)`, 'blur(0px)'] }, sprung); play('new', { opacity: [0, 1] }, { duration: 240, delay: 110, easing: slow });
        play('old', { scale: [1, back ? .9 : 1.1], filter: ['blur(0px)', `blur(${blur}px)`] }, sprung); play('old', { opacity: [1, 0] }, { duration: 200, delay: back ? 60 : 200 });
        break;
      case 'reveal': {
        const duration = high ? 760 : 560;
        sampled(upper, duration, p => ({ clipPath: inside(opening(p, 0, .4)) }));
        sampled('group(motion-wash)', duration, p => ({ clipPath: inside(opening(p, 0, .4)), background: tone, opacity: 1 - clamp((p - .46) / .4) }));
        sampled(lower, duration, p => ({ scale: lerp(1, .92, p), filter: `blur(${(blur * part(p, 0, .7)).toFixed(1)}px)` }));
        break;
      }
      case 'finish': {
        const duration = high ? 760 : 560, begin = Math.min(first?.width ?? 48, first?.height ?? 48) / 2;
        play('old', { zIndex: [1, 1] }, { duration });
        const steps = Math.round(duration / 14), frames = Array.from({ length: steps + 1 }, (_, i) => opening(i / steps, begin, .34, true));
        play('old', frames.map((place, i) => ({ clipPath: `path(evenodd, "M-99 -99H${width + 99}V${height + 99}H-99Z${shapePath(place.shape, place)}")`, filter: `blur(${(18 * clamp(i / steps / .34)).toFixed(1)}px)` })), { duration });
        play('group(motion-wash)', frames.map((place, i) => ({ clipPath: inside(place), background: tone, opacity: 1 - clamp((i / steps - .44) / .4) })), { duration });
        play('new', frames.map(place => ({ clipPath: inside({ ...place, radius: place.radius * 1.04 }) })), { duration });
        break;
      }
      case 'dive': {
        const duration = high ? 540 : 460, middle = `${point.x}px ${point.y}px`;
        const hole = (p, scale) => { const radius = Math.max(1, reach * 1.7 * clamp((p - .06) / .8)) / scale; return { maskImage: 'radial-gradient(closest-side, #000 60%, transparent)', maskRepeat: 'no-repeat', maskClip: 'no-clip', maskSize: `${2 * radius}px ${2 * radius}px`, maskPosition: `${point.x - radius}px ${point.y - radius}px` }; };
        // The page is smaller than its opening at first; its own colour fills the rest.
        sampled(upper, duration, t => { const p = diving(t), scale = lerp(.7, 1, p); return { transformOrigin: middle, scale, filter: `blur(${(8 * (1 - p)).toFixed(1)}px)`, boxShadow: `0 0 0 100vmax ${ground}`, ...hole(p, scale) }; });
        sampled('group(motion-wash)', duration, t => { const p = diving(t); return { background: 'var(--mat-sys-primary-container, #eaddff)', opacity: clamp((.75 - p) / .6), ...hole(p, 1) }; });
        sampled(lower, duration, t => { const p = diving(t); return { transformOrigin: middle, scale: 1 + 1.9 * p * p, filter: `blur(${(12 * p).toFixed(1)}px)` }; });
        break;
      }
      default: {
        // expand and unfold
        const duration = high ? 420 : 360, whole = { left: 0, top: 0, width, height, corner: 0 }, half = 80;
        const small = (back ? end : start) ?? { left: point.x - half, top: point.y - 28, width: 2 * half, height: 56, corner: 28, fill: '' };
        const between = (a, b, e) => ({ left: lerp(a.left, b.left, e), top: lerp(a.top, b.top, e), width: lerp(a.width, b.width, e), height: lerp(a.height, b.height, e) });
        const plain = !small.fill || /^rgba\(.*, 0\)$|^transparent$/.test(small.fill) ? 'var(--mat-sys-primary-container, #eaddff)' : small.fill;
        const put = box => ({ transform: `translate(${(box.left + area.left).toFixed(2)}px,${(box.top + area.top).toFixed(2)}px)`, width: `${box.width.toFixed(2)}px`, height: `${box.height.toFixed(2)}px` });
        if (kind === 'expand') {
          const corner = e => lerp(small.corner, 0, part(e, .6, 1));
          sampled(upper, duration, t => {
            const e = card(t), box = between(small, whole, e), scale = box.width / width;
            return { opacity: clamp(e / .08), transformOrigin: '0 0', transform: `translate(${box.left.toFixed(2)}px,${box.top.toFixed(2)}px) scale(${scale.toFixed(4)})`, clipPath: `inset(0 0 ${(height - box.height / scale).toFixed(2)}px round ${(corner(e) / scale).toFixed(2)}px)` };
          });
          sampled('group(motion-wash)', duration, t => { const e = card(t), box = between(small, whole, e); return { ...put(box), borderRadius: `${corner(e).toFixed(2)}px`, background: `color-mix(in oklab, ${plain}, ${ground} ${(100 * part(e, 0, .5)).toFixed(0)}%)`, opacity: 1 - part(e, .15, .6) }; });
          sampled(lower, duration, t => ({ filter: `brightness(${(1 - .32 * card(t)).toFixed(3)})` }));
          if (back ? end : start) {
            const which = back ? 'new' : 'old';
            sampled('group(motion-card)', duration, t => { const e = card(t); return { ...put(between(small, whole, e)), borderRadius: `${corner(e).toFixed(2)}px` }; });
            sampled(`${which}(motion-card)`, duration, t => ({ opacity: 1 - part(card(t), 0, .3), width: `${small.width}px`, height: `${small.height}px`, left: `${((between(small, whole, card(t)).width - small.width) / 2).toFixed(2)}px` }));
          }
        } else {
          const big = (back ? start : end) ?? whole;
          sampled(upper, duration, t => { const e = card(t); return { opacity: part(e, .38, .9), translate: `0 ${(40 * (1 - e)).toFixed(1)}px` }; });
          sampled(lower, duration, t => ({ opacity: 1 - part(card(t), 0, .42) }));
          sampled('group(motion-card)', duration, t => { const e = card(t); return { ...put(between(small, big, e)), borderRadius: `${lerp(small.corner, big.corner, e).toFixed(2)}px` }; });
          sampled('old(motion-card)', duration, t => ({ opacity: back ? part(card(t), .3, .7) : 1 - part(card(t), .1, .5), height: 'auto' }));
          sampled('new(motion-card)', duration, t => ({ opacity: back ? 1 - part(card(t), .1, .5) : part(card(t), .1, .5), height: 'auto' }));
        }
      }
    }
  } catch { /* skipped, or the browser would not: the page has changed all the same */ }
  await change.finished.catch(() => {});
  unname(); wash.remove();
  if (running === change) { running = null; root.removeAttribute('data-motion-page'); root.removeAttribute('data-motion-within'); }
}
