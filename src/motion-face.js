// Faces for the controls that aren't a `motion-button`: how they are filled, pressed and joined.
import { glassStyles } from './motion-glass.js';
import { clamp, smooth } from './motion-core.js';

/** Put `<span class="face glass">` first in a button and set its `--tall` in px. A press grows it by the same amount on every side. */
export const faceStyles = `
  ${glassStyles}
  .press { all: unset; box-sizing: border-box; position: relative; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; touch-action: manipulation; user-select: none; -webkit-user-select: none; font-family: var(--motion-font-family, 'Motion Feldman Font', system-ui, sans-serif); color: var(--glass-ink); }
  .press:disabled { cursor: default; }
  .face { position: absolute; inset: 0; border-radius: inherit; transition: inset var(--press-ms) var(--press-ease), background-color var(--tone-ms) linear; }
  .face::before { transition: opacity var(--press-ms) ease; }
  .press:not(:disabled):active > .face, .press[data-pressed] > .face { inset: calc(var(--tall) * var(--press-grow) * -.5px); --glass-press: 1; }
  .press > :not(.face) { position: relative; }
  .press:focus-visible { outline: 3px solid var(--mat-sys-primary, #65558f); outline-offset: 3px; }
  @media (hover: hover) { .press:not(:disabled):hover > .face { background-image: linear-gradient(color-mix(in srgb, var(--glass-ink) 7%, transparent) 0 0); } }
  @media (forced-colors: active) { .press { border: 1px solid ButtonText; } }
`;

/** A colour as Motion's floating surfaces show it: `share` of it, over a surface the page blurs through. */
export const floatingFill = (color, share = .53, alpha = .64) =>
  `color-mix(in srgb, color-mix(in srgb, ${color} ${share * 100}%, var(--mat-sys-surface, #fef7ff)) ${alpha * 100}%, transparent)`;

// iOS shows `:active` only where something listens for touches.
globalThis.document?.addEventListener('touchstart', () => {}, { passive: true });

const n = value => value.toFixed(2);
/** Pieces of one silhouette, all drawn clockwise so that they join. */
export const pill = (x, y, width, height, radius) => {
  const r = clamp(radius, 0, Math.min(width, height) / 2);
  return `M${n(x + r)} ${n(y)}H${n(x + width - r)}A${n(r)} ${n(r)} 0 0 1 ${n(x + width)} ${n(y + r)}V${n(y + height - r)}A${n(r)} ${n(r)} 0 0 1 ${n(x + width - r)} ${n(y + height)}H${n(x + r)}A${n(r)} ${n(r)} 0 0 1 ${n(x)} ${n(y + height - r)}V${n(y + r)}A${n(r)} ${n(r)} 0 0 1 ${n(x + r)} ${n(y)}Z`;
};
/**
 * The neck between two rounded pieces that are parting along the vertical axis, or along the other one
 * with `across`. It thins as the gap opens and lets go at 3.5px, like Android's `glassOutline`.
 */
export function neck(upper, lower, across = false) {
  const flip = box => across ? { x: box.y, y: box.x, width: box.height, height: box.width } : box;
  const a = flip(upper), b = flip(lower), gap = b.y - (a.y + a.height);
  if (gap <= -15 || gap >= 3.5) return '';
  const left = Math.max(a.x, b.x), right = Math.min(a.x + a.width, b.x + b.width);
  const reach = (right - left) / 2, centre = left + reach, half = reach * (1 - smooth((gap + 8) / 11.5));
  if (reach <= 0) return '';
  const top = a.y + a.height / 2, bottom = b.y + b.height / 2, mid = (a.y + a.height + b.y) / 2;
  const p = (x, y) => across ? `${n(y)} ${n(x)}` : `${n(x)} ${n(y)}`;
  const right_ = `${p(centre + reach, top)}C${p(centre + reach, mid)} ${p(centre + half, mid - 6)} ${p(centre + half, mid)}C${p(centre + half, mid + 6)} ${p(centre + reach, mid)} ${p(centre + reach, bottom)}`;
  const left_ = `L${p(centre - reach, bottom)}C${p(centre - reach, mid)} ${p(centre - half, mid + 6)} ${p(centre - half, mid)}C${p(centre - half, mid - 6)} ${p(centre - reach, mid)} ${p(centre - reach, top)}Z`;
  if (!across) return `M${right_}${left_}`;
  // Swapping the axes turns the direction around, so walk the other way.
  return `M${p(centre - reach, top)}C${p(centre - reach, mid)} ${p(centre - half, mid - 6)} ${p(centre - half, mid)}C${p(centre - half, mid + 6)} ${p(centre - reach, mid)} ${p(centre - reach, bottom)}L${p(centre + reach, bottom)}C${p(centre + reach, mid)} ${p(centre + half, mid + 6)} ${p(centre + half, mid)}C${p(centre + half, mid - 6)} ${p(centre + reach, mid)} ${p(centre + reach, top)}Z`;
}

/** A soft light that spreads from where the finger landed and leaves with it. `surface` needs a position and clips it. */
export function ripple(surface, event, level = 'medium') {
  if (level === 'none') return;
  const box = surface.getBoundingClientRect(), x = event.detail === 0 && !event.clientX ? box.width / 2 : event.clientX - box.left, y = event.detail === 0 && !event.clientY ? box.height / 2 : event.clientY - box.top;
  const far = Math.hypot(Math.max(x, box.width - x), Math.max(y, box.height - y)), light = document.createElement('span');
  light.style.cssText = `position:absolute;left:${x - far}px;top:${y - far}px;width:${far * 2}px;height:${far * 2}px;border-radius:50%;pointer-events:none;background:radial-gradient(circle,color-mix(in srgb,currentColor 14%,transparent) 55%,transparent 72%)`;
  surface.append(light);
  light.animate({ transform: ['scale(.12)', 'scale(1.35)'] }, { duration: 480, easing: 'cubic-bezier(.2,.6,.2,1)', fill: 'forwards' });
  light.animate({ opacity: [0, 1] }, { duration: 80 });
  const leave = () => { off.abort(); light.animate({ opacity: 0 }, { duration: 260, delay: 90, fill: 'forwards' }).finished.then(() => light.remove(), () => light.remove()); }, off = new AbortController();
  for (const type of ['pointerup', 'pointercancel', 'blur']) addEventListener(type, leave, { signal: off.signal });
  if (event.type !== 'pointerdown') leave();
}
