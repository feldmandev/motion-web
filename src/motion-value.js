import { MOTION_LEVEL_CHANGE_EVENT, levelSpring, motionLevel, reducedMotion, stepSpring } from './motion-core.js';

export { motionLevel };

// Retargeting a spring preserves velocity so an interrupted transition can reverse smoothly.
export class MotionValue {
  constructor(host, value, render, presets = {}) {
    this.host = host;
    this.value = this.target = value;
    this.velocity = 0;
    this.frame = 0;
    this.render = render;
    this.presets = presets;
    this.changed = () => this.to(this.target);
    document.addEventListener(MOTION_LEVEL_CHANGE_EVENT, this.changed);
    reducedMotion.addEventListener('change', this.changed);
  }

  to(target) {
    this.target = target;
    if (motionLevel(this.host) === 'none') {
      cancelAnimationFrame(this.frame);
      this.frame = 0;
      this.value = target;
      this.velocity = 0;
      this.render(target);
      return;
    }
    if (this.frame || this.value === target) return;
    let previous = performance.now();
    const tick = now => {
      const level = motionLevel(this.host);
      const spec = this.presets[level] ?? levelSpring('shape', level);
      const next = stepSpring(this.value, this.velocity, this.target, Math.max(.001, Math.min(.032, (now - previous) / 1000)), spec);
      previous = now;
      this.value = next.value;
      this.velocity = next.velocity;
      this.frame = next.finished ? 0 : requestAnimationFrame(tick);
      this.render(this.value);
    };
    this.frame = requestAnimationFrame(tick);
  }

  dispose() {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    document.removeEventListener(MOTION_LEVEL_CHANGE_EVENT, this.changed);
    reducedMotion.removeEventListener('change', this.changed);
  }
}
