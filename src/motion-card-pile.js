import { MotionElement, MotionTimeline, clamp, defineMotion, motionLevel } from './motion-core.js';

/** Cards that lie under each other, with `peek` px of the next two showing, and fan out into a list while `expanded`. */
export class MotionCardPile extends MotionElement {
  static observedAttributes = ['expanded', 'peek', 'spacing'];
  #timeline; #spread; #size = new ResizeObserver(() => this.#paint());
  constructor() {
    super('<slot></slot>', ':host { position: relative; display: block; } ::slotted(*) { position: absolute !important; inset-inline: 0; inset-block-start: 0; margin-block: 0 !important; box-sizing: border-box; transform-origin: 50% 100%; }');
    this.$('slot').addEventListener('slotchange', () => { this.#size.disconnect(); for (const card of this.children) this.#size.observe(card); this.#paint(); });
  }
  connectedCallback() { this.#timeline = new MotionTimeline(() => this.#paint()); this.#spread = this.#timeline.track(Number(this.expanded)); super.connectedCallback(); this.#paint(); }
  disconnectedCallback() { super.disconnectedCallback(); this.#size.disconnect(); this.#timeline.dispose(); this.#timeline = null; }
  attributeChangedCallback(name, before, after) {
    if (!this.#timeline) return;
    if (name !== 'expanded') { this.#paint(); return; }
    if ((before === null) === (after === null)) return;
    const level = motionLevel(this), to = Number(this.expanded);
    if (level === 'none') this.#spread.snap(to); else this.#spread.spring(to, level === 'low' ? { dampingRatio: 1, stiffness: 600 } : { dampingRatio: level === 'high' ? .68 : .82, stiffness: 240 });
    this.emit('toggle', { expanded: this.expanded });
  }
  #paint() {
    const cards = [...this.children].filter(card => !card.hidden), count = cards.length;
    if (!this.#timeline || !count) return;
    const peek = Number(this.getAttribute('peek') ?? 10), spacing = Number(this.getAttribute('spacing') ?? 8), p = this.#spread.value, heights = cards.map(card => card.offsetHeight);
    const closed = heights[0] + Math.min(count - 1, 2) * peek, open = heights.reduce((sum, height) => sum + height, 0) + spacing * (count - 1);
    this.style.blockSize = `${Math.max(0, closed + (open - closed) * p).toFixed(2)}px`;
    let below = 0;
    cards.forEach((card, i) => {
      // The first ones leave before the ones under them.
      const wait = count < 2 ? 0 : .28 * i / (count - 1), mine = Math.max(0, (p - wait) / (1 - wait)), depth = Math.min(i, 2), piled = heights[0] + depth * peek - heights[i];
      Object.assign(card.style, { zIndex: String(count - i), transform: `translateY(${(piled + (below - piled) * mine).toFixed(2)}px) scale(${(1 - depth * .06 * clamp(1 - mine)).toFixed(4)})`, opacity: i <= 2 ? '' : clamp(mine * 3).toFixed(3) });
      card.inert = i > 0 && !this.expanded;
      below += heights[i] + spacing;
    });
  }
}
MotionCardPile.reflect({ expanded: Boolean });
defineMotion('motion-card-pile', MotionCardPile);
