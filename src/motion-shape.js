import { MotionValue } from './motion-value.js';
import paths from './motion-shape-paths.js';

const shapePoints = new Map();
const sampleCount = 96;

function points(path, name) {
  if (shapePoints.has(name)) return shapePoints.get(name);
  path.setAttribute('d', paths[name]);
  const length = path.getTotalLength();
  // Align the start and winding at the right-hand edge before pairing vertices.
  const samples = Array.from({ length: sampleCount * 8 }, (_, i) => {
    const { x, y } = path.getPointAtLength(i * length / (sampleCount * 8));
    return [x, y];
  });
  const start = samples.reduce((best, [x, y], i) =>
    x > 512 && Math.abs(y - 512) < Math.abs(samples[best][1] - 512) ? i : best,
  samples.findIndex(([x]) => x > 512));
  const clockwise = samples.reduce((area, [x, y], i) => {
    const [nextX, nextY] = samples[(i + 1) % samples.length];
    return area + x * nextY - y * nextX;
  }, 0) > 0;
  const aligned = Array.from({ length: sampleCount }, (_, i) =>
    samples[(start + samples.length + i * (clockwise ? 8 : -8)) % samples.length]);
  shapePoints.set(name, aligned);
  return aligned;
}

export class MotionShape extends HTMLElement {
  static observedAttributes = ['shape', 'morph-shape', 'morphed', 'motion-level'];

  #progress;
  #path;

  constructor() {
    super();
    const root = this.attachShadow({ mode: 'open' });
    root.innerHTML = `<style>
      :host { display: inline-grid; place-items: center; position: relative; flex: none;
        width: var(--motion-shape-size, 56px); height: var(--motion-shape-size, 56px);
        color: var(--motion-shape-content, var(--mat-sys-on-tertiary-container, #24152d)); }
      svg { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none;
        fill: var(--motion-shape-color, var(--mat-sys-tertiary-container, #ffd8e4)); }
      span { position: relative; display: grid; place-items: center; }
    </style><svg viewBox="0 0 1024 1024" aria-hidden="true"><path/></svg><span><slot></slot></span>`;
    this.#path = root.querySelector('path');
  }

  get morphed() { return this.hasAttribute('morphed'); }
  set morphed(value) { this.toggleAttribute('morphed', Boolean(value)); }

  connectedCallback() {
    const value = Number(this.morphed);
    this.#progress = new MotionValue(this, value, progress => this.#render(progress));
    this.#render(value);
  }

  disconnectedCallback() {
    this.#progress?.dispose();
    this.#progress = null;
  }

  attributeChangedCallback(name) {
    if (!this.#progress) return;
    if (name === 'shape' || name === 'morph-shape') this.#render(this.#progress.value);
    else this.#progress.to(Number(this.morphed));
  }

  #render(progress) {
    const shape = this.getAttribute('shape');
    const morph = this.getAttribute('morph-shape');
    const from = Object.hasOwn(paths, shape) ? shape : 'cookie4';
    const to = Object.hasOwn(paths, morph) ? morph : 'clover4';
    if (progress === 0 || progress === 1) {
      this.#path.setAttribute('d', paths[progress ? to : from]);
      return;
    }
    const start = points(this.#path, from);
    const end = points(this.#path, to);
    const outline = start.map(([x, y], i) => {
      const [endX, endY] = end[i];
      return `${i ? 'L' : 'M'}${(x + (endX - x) * progress).toFixed(2)} ${(y + (endY - y) * progress).toFixed(2)}`;
    }).join('');
    this.#path.setAttribute('d', outline + 'Z');
  }
}

if (!customElements.get('motion-shape')) customElements.define('motion-shape', MotionShape);
