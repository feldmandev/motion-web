import './motion-button.js';
import './motion-shape.js';
import { clamp, defineMotion, motionIsLively } from './motion-core.js';
import { MotionOverlay } from './motion-overlay.js';

const styles = `
  dialog { place-items: center; padding: 8px; box-sizing: border-box; }
  .shell { inline-size: max-content; min-inline-size: min(320px, 100%); max-inline-size: min(560px, 100%); max-block-size: 100%; border-radius: var(--motion-dialog-radius, 28px); }
  .content { --pad: var(--motion-dialog-padding, 24px); padding: var(--pad); gap: 16px; }
  motion-shape { align-self: center; --motion-shape-size: 64px; --motion-shape-color: var(--mat-sys-secondary-container, #e8def8); --motion-shape-content: var(--mat-sys-on-secondary-container, #1d192b); --symbol-size: 32px; }
  motion-shape[hidden], .title:empty, .text:empty, .actions[hidden] { display: none; }
  .title { margin: 0; font-size: 24px; line-height: 32px; font-weight: 500; text-wrap: balance; }
  .text { margin: 0; font-size: 14px; line-height: 20px; color: var(--mat-sys-on-surface-variant, #49454f); white-space: pre-line; }
  :host([icon]) :is(.title, .text) { text-align: center; }
  .body { margin-inline: calc(-1 * var(--pad)); padding-inline: var(--pad); }
  .body[data-empty] { display: none; }
  .actions { display: flex; justify-content: flex-end; gap: 12px; flex: none; }
  .actions.wide motion-button { flex: 1 1 0; min-inline-size: 0; }
  @media (max-width: 380px) { .actions.wide { flex-wrap: wrap; } .actions.wide motion-button { flex-basis: 40%; } }
`;
const roles = [['neutral', 'more_horiz'], ['dismiss', 'close'], ['confirm', 'check']];

/**
 * A dialog that can grow out of the button that asked for it: `dialog.showFrom(button)` or `for="id"`.
 *
 * `icon`, `headline`, `text` and slotted content above up to three actions: `confirm-text`,
 * `dismiss-text` and `neutral-text`, each with an `-icon`. `action-style` is `icon` (default), `text` or
 * `compact`. Dispatches `confirm`, `dismiss` and `neutral`; cancel one to keep the dialog open.
 */
export class MotionDialog extends MotionOverlay {
  static observedAttributes = [...MotionOverlay.overlayAttributes, 'icon', 'headline', 'text', 'action-style', 'confirm-disabled', 'destructive', ...roles.flatMap(([role]) => [`${role}-text`, `${role}-icon`])];
  #scale; #fade; #hold = 0;
  constructor() {
    super(`<motion-shape shape="cookie6" morph-shape="cookie12"><span class="symbol" aria-hidden="true"></span></motion-shape><h2 class="title"></h2><p class="text"></p><div class="body"><slot></slot></div>
      <div class="actions">${roles.map(([role]) => `<motion-button data-role="${role}" part="${role}"></motion-button>`).join('')}</div>`, styles);
    this.$('.actions').addEventListener('click', event => {
      const role = event.target.closest('motion-button')?.dataset.role;
      if (role && this.emit(role, undefined, { cancelable: true })) this.close(role);
    });
    this.$('slot').addEventListener('slotchange', () => this.#body());
    const shape = this.$('motion-shape');
    this.shell.addEventListener('pointerdown', event => { if (!event.target.closest('motion-button')) this.#hold = setTimeout(() => { shape.morphed = motionIsLively(this.level); }, 400); });
    for (const type of ['pointerup', 'pointercancel', 'pointerleave']) this.shell.addEventListener(type, () => { clearTimeout(this.#hold); shape.morphed = false; });
  }
  setup() { this.#scale = this.timeline.track(1); this.#fade = this.timeline.track(1); this.#sync(); this.#body(); }
  attributeChangedCallback(...change) { super.attributeChangedCallback(...change); this.#sync(); }
  #body() { this.$('.body').toggleAttribute('data-empty', !this.$('slot').assignedNodes().some(node => node.nodeType === 1 || node.textContent.trim())); }
  name() { return this.getAttribute('aria-label') || this.headline || this.text || ''; }

  #sync() {
    this.$('motion-shape').hidden = !this.icon;
    this.$('.symbol').textContent = this.icon;
    this.$('.title').textContent = this.headline;
    this.$('.text').textContent = this.text;
    const style = this.getAttribute('action-style') || 'icon', actions = this.$('.actions');
    actions.classList.toggle('wide', style === 'text');
    let any = false;
    for (const [role, icon] of roles) {
      const button = this.$(`[data-role=${role}]`), text = this.getAttribute(`${role}-text`);
      button.hidden = !text;
      any ||= Boolean(text);
      if (!text) continue;
      const main = role === 'confirm', danger = main && this.hasAttribute('destructive');
      button.icon = this.getAttribute(`${role}-icon`) || icon;
      button.label = style === 'icon' ? '' : text;
      button.setAttribute('aria-label', text);
      button.setAttribute('height', '56'); button.setAttribute('icon-size', '24'); button.setAttribute('font-size', style === 'icon' ? 20 : 16);
      if (style === 'icon') button.setAttribute('width', '72'); else button.removeAttribute('width');
      button.disabled = main && this.hasAttribute('confirm-disabled');
      // Compact actions sit in the dialog's corner, so theirs is the dialog's less the space between.
      const own = getComputedStyle(this), radius = parseFloat(own.getPropertyValue('--motion-dialog-radius')) || 28, pad = parseFloat(own.getPropertyValue('--motion-dialog-padding')) || 24;
      button.defaultState = {
        backgroundColor: main ? `var(--mat-sys-${danger ? 'error' : 'primary'}, ${danger ? '#b3261e' : '#65558f'})` : 'var(--mat-sys-surface-container-highest, #e6e0e9)',
        contentColor: main ? `var(--mat-sys-on-${danger ? 'error' : 'primary'}, #fff)` : 'var(--mat-sys-on-surface-variant, #49454f)',
        ...(style === 'compact' && { cornerRadius: clamp((radius - pad) / 56, 0, .5) * 100 }),
      };
    }
    actions.hidden = !any;
  }

  async arrive(level) {
    if (level === 'none') { this.#scale.snap(1); this.#fade.snap(1); return; }
    if (!this.#fade.running) { this.#scale.snap(.88); this.#fade.snap(0); }
    const [dampingRatio, stiffness] = { low: [.85, 1500], medium: [.72, 400], high: [.5, 400] }[level];
    this.#fade.tween(1, 140);
    await this.#scale.spring(1, { dampingRatio, stiffness });
  }
  leave(level) {
    if (level === 'none') return Promise.resolve(true);
    this.#scale.tween(.94, 130);
    return this.#fade.tween(0, 130);
  }
  paint() {
    if (this.source) return;
    this.shell.style.scale = String(this.#scale.value); this.shell.style.opacity = String(this.#fade.value);
    this.shade(this.#fade.value);
  }

  /** Asks and waits: `if (await MotionDialog.ask({headline: 'Delete it?', confirmText: 'Delete', dismissText: 'Cancel', from: button}) === 'confirm')`. */
  static ask({ from = null, parent = document.body, ...options }) {
    const dialog = document.createElement('motion-dialog');
    for (const [name, value] of Object.entries(options)) {
      const attribute = name.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`);
      if (value === true) dialog.setAttribute(attribute, ''); else if (value !== false && value != null) dialog.setAttribute(attribute, value);
    }
    parent.append(dialog);
    dialog.show(from);
    return new Promise(answer => dialog.addEventListener('closed', event => { dialog.remove(); answer(event.detail.reason || null); }, { once: true }));
  }
}
MotionDialog.reflect({ icon: String, headline: String, text: String, confirmText: String, dismissText: String, neutralText: String });
defineMotion('motion-dialog', MotionDialog);
