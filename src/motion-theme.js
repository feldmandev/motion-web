// Colour schemes from one seed, the way Motion Android makes them, and the settings that choose them.
import { setDefaultMotionLevel } from './motion-core.js';

/** Motion's eleven seeds, each with a light and a dark form. */
export const MOTION_SEEDS = Object.freeze([
  ['#CA656B', '#FFB3B7'], ['#BA7412', '#FFB86A'], ['#A97B40', '#ECBE8A'], ['#9F8001', '#E7C349'], ['#60913F', '#A0D57B'], ['#588F70', '#A4D1B4'],
  ['#3589C9', '#7CAFFF'], ['#6E84B3', '#B7C6ED'], ['#8777CF', '#CABEFE'], ['#827EB1', '#C7C1ED'], ['#AE6CB6', '#F6ADFE'],
].map(([light, dark]) => Object.freeze({ light, dark })));
/** Lively grounds for icon tiles; dark text and icons read on all of them. */
export const MOTION_ICON_COLORS = Object.freeze(['#F76969', '#F65696', '#9D85FF', '#8E9AE6', '#3399FF', '#00BAD6', '#00A399', '#47B84F', '#FFBB00', '#FF9800', '#B28675', '#839AA5']);
export const MOTION_VIBRANT_ICON_COLORS = Object.freeze(['#FFB4AB', '#FFB1C8', '#E1C4FF', '#B9C6FF', '#9DCCFF', '#8EEAFF', '#79F5DE', '#91E58B', '#D9F47C', '#FFE27A', '#FFC47D', '#E8C5B3']);

/** The palette styles. The first four are the ones a palette picker offers. */
export const MOTION_PALETTES = Object.freeze(['neutral', 'tonalSpot', 'vibrant', 'expressive', 'monochrome', 'fidelity', 'content', 'rainbow', 'fruitSalad']);
const kebab = name => name.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`);

let maker;
/** Google's colour engine is 90 KB, so it loads with the first scheme. */
const engine = () => maker ??= import('./vendor/material-color.js');

const schemes = new Map();
/** A Material 3 scheme from one colour: `{primary, onPrimary, …}` as hex. */
export async function motionScheme(seed, { dark = false, palette = 'vibrant' } = {}) {
  const key = `${seed}/${dark}/${palette}`;
  if (!schemes.has(key)) {
    const { scheme } = await engine();
    schemes.set(key, { ...scheme(seed, dark, kebab(palette).replace('-', '_').toUpperCase(), palette === 'expressive' ? .5 : 0), errorContainer: '#ff7165', onErrorContainer: '#490002' });
  }
  return { ...schemes.get(key) };
}

/** Up to `count` seeds from a picture, such as a cover: the colours it is about, the best first. */
export async function motionSeedsFrom(image, count = 4) {
  const { seeds } = await engine();
  await image.decode?.();
  const width = image.naturalWidth ?? image.videoWidth ?? image.width, height = image.naturalHeight ?? image.videoHeight ?? image.height, scale = Math.min(1, 112 / Math.max(width, height));
  const canvas = new OffscreenCanvas(Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale))), context = canvas.getContext('2d');
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height), pixels = [];
  for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 250) pixels.push(((255 << 24) | (data[i] << 16) | (data[i + 1] << 8) | data[i + 2]) >>> 0);
  return seeds(pixels, count);
}

/**
 * Puts a scheme on an element, the whole page by default, as `--mat-sys-*` properties that follow light
 * and dark. `seed` is a colour or `{light, dark}`. `mode` is `system`, `light` or `dark`; `oled` makes the dark page black.
 */
export async function applyMotionScheme({ seed = MOTION_SEEDS[6], palette = 'vibrant', mode = 'system', oled = false, target = document.documentElement } = {}) {
  const [light, dark] = await Promise.all([motionScheme(seed.light ?? seed, { palette }), motionScheme(seed.dark ?? seed, { palette, dark: true })]);
  if (oled) dark.background = dark.surface = dark.surfaceContainerLowest = '#000000';
  target.style.colorScheme = mode === 'system' ? 'light dark' : mode;
  for (const role of Object.keys(light)) target.style.setProperty(`--mat-sys-${kebab(role)}`, `light-dark(${light[role]}, ${dark[role]})`);
  return { light, dark };
}

const defaults = { seed: 6, mode: 'system', palette: 'vibrant', level: 'medium', visualStyle: 'expressive', density: 'comfortable', oled: false };
/** What a visual style brings along when it is chosen, as on Android. */
const styles = { expressive: { palette: 'vibrant', level: 'medium' }, balanced: { palette: 'tonalSpot', level: 'medium' }, simple: { palette: 'neutral', level: 'low' } };

/**
 * The page's theme settings, kept between visits: `{seed, mode, palette, level, visualStyle, density, oled}`.
 * `seed` is a colour or a place in {@link MOTION_SEEDS}. Dispatches `change` with `detail.settings`.
 *
 * `await motionTheme.start({seed: '#6a4fa3'})` early on shows the saved theme, or yours the first time.
 */
class ThemeStore extends EventTarget {
  #settings = { ...defaults }; #key = 'motion-theme'; #started = false;
  get settings() { return { ...this.#settings }; }
  start(first = {}, { key = 'motion-theme' } = {}) {
    this.#key = key; this.#started = true;
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(key)) ?? {}; } catch { /* no storage here */ }
    this.#settings = { ...defaults, ...first, ...saved };
    addEventListener('storage', event => { if (event.key === key && event.newValue) { this.#settings = { ...this.#settings, ...JSON.parse(event.newValue) }; this.#show(); } });
    return this.#show();
  }
  set(changes) {
    this.#settings = { ...this.#settings, ...(changes.visualStyle && changes.visualStyle !== this.#settings.visualStyle ? styles[changes.visualStyle] : {}), ...changes };
    if (this.#started) try { localStorage.setItem(this.#key, JSON.stringify(this.#settings)); } catch { /* private */ }
    return this.#show();
  }
  async #show() {
    const { seed, mode, palette, level, visualStyle, density, oled } = this.#settings, root = document.documentElement;
    root.style.setProperty('--motion-visual-style', visualStyle);
    root.style.setProperty('--motion-density', density);
    setDefaultMotionLevel(level);
    await applyMotionScheme({ seed: MOTION_SEEDS[seed] ?? seed, palette, mode, oled });
    this.dispatchEvent(new CustomEvent('change', { detail: { settings: this.settings } }));
  }
}
export const motionTheme = new ThemeStore();
