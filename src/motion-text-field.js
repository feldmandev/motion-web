import { MotionElement, clamp, defineMotion, haptic, isRtl, motionIsLively, motionLevel, springCurve } from './motion-core.js';
import { glassStyles, lightOf, setLight } from './motion-glass.js';

const styles = `
  ${glassStyles}
  :host { display: block; min-inline-size: 0; }
  .field {
    --corner-rest: var(--motion-field-corner, 16px); --corner-focus: var(--motion-field-focused-corner, max(var(--corner-rest), 28px));
    --corner: var(--corner-rest); --inset: 8px;
    --fill: var(--motion-field-background, var(--mat-sys-surface-container-high, #ece6f0)); --ink: var(--mat-sys-on-surface, #1d1b20);
    --hint: var(--mat-sys-on-surface-variant, #49454f); --caret: var(--mat-sys-primary, #65558f);
    position: relative; isolation: isolate; display: flex; align-items: center; min-block-size: 56px; cursor: text; color: var(--ink);
    border-radius: var(--corner); transition: border-radius var(--field-ms) var(--field-ease), color var(--tone-ms) linear;
  }
  .field.focused {
    --corner: var(--corner-focus); --fill: var(--motion-field-focused-background, var(--mat-sys-secondary-container, #e8def8)); --ink: var(--mat-sys-on-secondary-container, #1d192b);
    --hint: color-mix(in srgb, var(--ink) 82%, transparent);
  }
  .field.wrong { --fill: var(--mat-sys-error-container, #f9dedc); --ink: var(--mat-sys-on-error-container, #410e0b); --hint: var(--ink); --caret: var(--ink); }
  :host([variant=outlined]) .field { --fill: transparent; --ink: var(--mat-sys-on-surface, #1d1b20); --hint: var(--mat-sys-on-surface-variant, #49454f); }
  :host([variant=outlined]) .field.wrong { --hint: var(--mat-sys-error, #b3261e); --caret: var(--mat-sys-error, #b3261e); }

  .face { position: absolute; inset: 0; z-index: -1; border-radius: inherit; overflow: hidden; --glass-fill: var(--fill); --glass-ink: var(--ink); --glass: .22; transition: background-color var(--tone-ms) linear, inset var(--press-ms) var(--press-ease); }
  .field.pressed .face { inset: calc(-56px * var(--press-grow)); border-radius: calc(var(--corner) + 56px * var(--press-grow)); }
  :host([variant=outlined]) .face { box-shadow: inset 0 0 0 var(--ring, 1px) var(--ring-ink, var(--mat-sys-outline-variant, #cac4d0)); transition: box-shadow var(--tone-ms) linear, inset var(--press-ms) var(--press-ease); }
  :host([variant=outlined]) .face::before, :host([variant=outlined]) .face::after, :host([variant=outlined]) .glow { display: none; }
  :host([variant=outlined]) .focused .face { --ring: 2px; --ring-ink: var(--mat-sys-primary, #65558f); }
  :host([variant=outlined]) .wrong .face { --ring: 2px; --ring-ink: var(--mat-sys-error, #b3261e); }
  /* The light: where the finger landed, then wherever the caret goes. */
  .glow {
    position: absolute; left: 0; top: 0; z-index: 1; inline-size: 240px; block-size: 120px; margin: -60px 0 0 -120px; border-radius: 50%; opacity: 0; pointer-events: none;
    background: radial-gradient(closest-side, hsl(from var(--fill) h min(100, calc(s * 1.5)) calc(l + min((100 - l) * .5, 14)) / .9), transparent);
    transition: opacity 260ms ease, translate var(--glow-ms, 520ms) var(--glow-ease, ease);
  }
  .field:hover .glow { opacity: .3; }
  .field.focused .glow { opacity: .9; }

  .lead { --symbol-size: 24px; margin-inline-start: 16px; color: var(--hint); transition: font-variation-settings var(--shape-ms) var(--shape-ease), scale var(--press-ms) var(--press-ease), color var(--tone-ms) linear; }
  .focused .lead { --symbol-fill: 1; --symbol-weight: 600; }
  .pressed .lead { scale: calc(1 + 1.6 * var(--press-grow)); }

  .body { position: relative; flex: 1; min-inline-size: 0; display: flex; align-items: flex-start; padding: 16px; gap: 4px; font-size: var(--motion-field-font-size, 16px); line-height: 24px; }
  .lead:not(:empty) + .body { padding-inline-start: 12px; }
  .has-label .body { padding-block: 24px 8px; }
  .has-end .body { padding-inline-end: 8px; }
  .label {
    position: absolute; inset-block-start: 16px; inset-inline: inherit; inset-inline-start: 16px; max-inline-size: calc(100% - 24px); overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
    color: var(--hint); pointer-events: none; transform-origin: 0 50%; font-variation-settings: 'wght' 430, 'wdth' 100, 'ROND' var(--motion-font-round, 200);
    transition: transform var(--field-ms) var(--field-ease), font-variation-settings var(--shape-ms) var(--shape-ease), color var(--tone-ms) linear;
  }
  :host(:dir(rtl)) .label { transform-origin: 100% 50%; }
  .lead:not(:empty) + .body .label { inset-inline-start: 12px; }
  /* It rests on the first line and rises to the line above the text. */
  .floats .label { transform: translateY(-12px) scale(.75); font-variation-settings: 'wght' 560, 'wdth' 100, 'ROND' var(--motion-font-round, 200); }
  .focused .label { font-variation-settings: 'wght' 660, 'wdth' 108, 'ROND' var(--motion-font-round, 200); }

  .line { position: relative; flex: 1; min-inline-size: 0; display: grid; }
  .line > * { grid-area: 1 / 1; min-inline-size: 0; }
  input, textarea {
    display: block; inline-size: 100%; margin: 0; padding: 0; border: 0; outline: 0; background: none; color: inherit; caret-color: var(--caret); font-size: inherit; line-height: inherit; font-weight: inherit; letter-spacing: inherit;
    appearance: none; resize: none; field-sizing: content; text-align: inherit;
  }
  textarea { max-block-size: calc(24px * var(--max-lines, 1000)); scrollbar-width: thin; }
  input::-webkit-search-cancel-button, input::-ms-reveal { display: none; }
  input[type=number] { appearance: textfield; }
  /* The text and the caret wait until the label has moved out of their way. */
  .has-label .line, .has-label .affix { opacity: 0; transition: opacity 60ms linear; }
  .has-label.floats .line, .has-label.floats .affix { opacity: 1; transition: opacity 140ms linear calc(70ms * var(--lively)); }
  .affix { color: var(--hint); white-space: nowrap; }
  .affix:empty { display: none; }
  .hint { color: var(--hint); opacity: .85; pointer-events: none; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; display: grid; }
  .hint > * { grid-area: 1 / 1; overflow: hidden; text-overflow: ellipsis; }
  .filled-in .hint { visibility: hidden; }
  .mirror { white-space: pre; pointer-events: none; overflow: visible; visibility: hidden; }
  :host([multiline]) .mirror { white-space: pre-wrap; overflow-wrap: break-word; }
  .mirror > span { display: inline-block; white-space: pre; }
  /* While a character is on its way, the copy is what shows. The caret is still the field's own. */
  .typing .mirror { visibility: visible; }
  .typing :is(input, textarea) { -webkit-text-fill-color: transparent; }

  .end { display: flex; align-items: center; }
  .inner {
    display: grid; grid-template-columns: 0fr; inline-size: 0; margin: 0; padding: 0; border: 0; block-size: 40px; cursor: pointer; color: var(--hint); place-items: center; overflow: hidden; --symbol-size: 22px; --symbol-weight: 500;
    background: color-mix(in srgb, var(--ink) 8%, transparent); visibility: hidden; opacity: 0; scale: .3; position: relative;
    /* The field's corner less the space between them, so the two stay concentric as the field rounds. */
    border-radius: clamp(0px, calc(var(--corner) - var(--inset)), 20px);
    transition: border-radius var(--field-ms) var(--field-ease), inline-size var(--room-ms) var(--room-ease), opacity 140ms linear, scale var(--arrive-ms) var(--arrive-ease), visibility 0s 200ms;
  }
  .inner.shown { inline-size: 40px; grid-template-columns: 1fr; visibility: visible; opacity: 1; scale: 1; transition-delay: 0s; }
  .inner:active { --symbol-weight: 300; background: color-mix(in srgb, var(--ink) 16%, transparent); }
  .inner:focus-visible { outline: 2px solid var(--mat-sys-primary, #65558f); outline-offset: -2px; }
  .has-end .end { margin-inline-end: var(--inset); }
  .check { inline-size: 0; opacity: 0; scale: .2; rotate: -70deg; color: var(--mat-sys-primary, #65558f); --symbol-fill: 1; --symbol-weight: 600; transition: inline-size var(--room-ms) var(--room-ease), opacity 140ms linear, scale var(--arrive-ms) var(--arrive-ease), rotate var(--arrive-ms) var(--arrive-ease), margin var(--room-ms) var(--room-ease); }
  .check.shown { inline-size: 24px; margin-inline: 8px; opacity: 1; scale: 1; rotate: 0deg; }

  .under { display: grid; grid-template-rows: 0fr; transition: grid-template-rows var(--room-ms) var(--room-ease); font-size: 12px; line-height: 16px; color: var(--mat-sys-on-surface-variant, #49454f); }
  .under.open { grid-template-rows: 1fr; }
  .under > div { min-block-size: 0; overflow: hidden; display: flex; gap: 12px; padding-inline: 16px; }
  .message { flex: 1; min-inline-size: 0; padding-block-start: 4px; }
  .count { padding-block-start: 4px; font-variant-numeric: tabular-nums; direction: ltr; }
  .count:empty { display: none; }
  .under.wrong .message { color: var(--mat-sys-error, #b3261e); }
  :host([disabled]) { opacity: .38; }
  :host([density=compact]) .field { min-block-size: 44px; --corner-focus: var(--motion-field-focused-corner, max(var(--corner-rest), 22px)); --inset: 6px; }
  :host([density=compact]) .body { padding-block: 10px; font-size: 14px; }
  :host([density=compact]) .lead { --symbol-size: 20px; margin-inline-start: 14px; }
  :host([density=compact]) .inner { block-size: 32px; border-radius: clamp(0px, calc(var(--corner) - var(--inset)), 16px); }
  :host([density=compact]) .inner.shown { inline-size: 32px; }
  :host([density=compact]) .label { display: none; }
  @media (forced-colors: active) { .face { border: 1px solid ButtonText; } }
`;

/**
 * How a typed character comes to its place. `move` places it for a progress from 0 to 1, which a bouncy
 * spring carries past 1: `(t, box) => ({ translate, scale, rotate, origin })`, in CSS values.
 */
export const MotionTyping = {
  /** Up from under the line. */
  rise: { spring: [.56, 420], move: (t, box) => ({ translate: `0 ${(1 - t) * box.height * .6}px` }) },
  /** Swells out of the caret. */
  pop: { spring: [.46, 460], move: t => ({ scale: `${.2 + .8 * t}`, origin: '50% 75%' }) },
  /** Falls from above and lands. */
  drop: { spring: [.42, 380], move: (t, box) => ({ translate: `0 ${(t - 1) * box.height * .8}px` }) },
  /** Swings in from its foot, as if hung on the line. */
  swing: { spring: [.40, 300], move: t => ({ rotate: `${(1 - t) * 38}deg`, origin: '0 100%' }) },
};

const inputAttributes = ['type', 'inputmode', 'autocomplete', 'autocapitalize', 'spellcheck', 'enterkeyhint', 'pattern', 'min', 'max', 'step', 'minlength', 'maxlength', 'readonly', 'dir'];

/**
 * A text field in the Material 3 Expressive shape: filled and round, its label inside, no line under it.
 * A tap lights it and it rounds into a pill; the light then follows the caret. `error` recolours it,
 * shakes it once and takes the place of `supporting`.
 *
 * `typing="rise | pop | drop | swing"` moves each character as it is typed, for a field that is the
 * point of its page. Set the `typing` property to an object like those in {@link MotionTyping} to write
 * your own. `hints="One|Two"` lets placeholders take turns.
 */
export class MotionTextField extends MotionElement {
  static formAssociated = true;
  static observedAttributes = ['label', 'placeholder', 'icon', 'supporting', 'error', 'prefix', 'suffix', 'clearable', 'secret', 'done', 'disabled', 'hints',
    'multiline', 'value', 'rows', 'max-rows', 'aria-label', 'required', ...inputAttributes];
  #internals = this.attachInternals(); #input; #field; #typing = null; #last = ''; #revealed = false; #turn = 0; #clock = 0; #off = false; #initial = null; #arrivals = 0; #light = false; #edited = false;

  constructor() {
    super(`
      <div class="field motion-text" part="field">
        <span class="face glass" aria-hidden="true"><span class="glow"></span></span><span class="symbol lead" aria-hidden="true"></span>
        <div class="body"><span class="label" id="label" part="label"></span><span class="affix prefix"></span>
          <div class="line"><span class="hint" aria-hidden="true"></span><input part="input"><span class="mirror" aria-hidden="true"></span></div><span class="affix suffix"></span></div>
        <div class="end"><button type="button" class="inner clear" tabindex="-1" aria-label="Clear"><span class="symbol" aria-hidden="true">close</span></button>
          <button type="button" class="inner reveal" aria-label="Show"><span class="symbol" aria-hidden="true">visibility</span></button><span class="symbol check" aria-hidden="true">check_circle</span><slot name="trailing"></slot></div>
      </div>
      <div class="under motion-text"><div><span class="message" id="message" role="status"></span><span class="count"></span></div></div>`, styles, { delegatesFocus: true });
    this.#field = this.$('.field');
    this.#adopt(this.$('input'));
    this.#field.addEventListener('pointerdown', event => this.#touch(event));
    const up = () => this.#field.classList.remove('pressed');
    for (const type of ['pointerup', 'pointercancel', 'pointerleave']) this.#field.addEventListener(type, up);
    // Keep the field's focus while its own buttons are used.
    for (const button of this.shadowRoot.querySelectorAll('.inner')) button.addEventListener('pointerdown', event => event.preventDefault());
    this.$('.clear').addEventListener('click', () => { this.#edit(''); this.focus(); });
    this.$('.reveal').addEventListener('click', () => { this.#revealed = !this.#revealed; this.#sync(); });
    this.$('slot[name=trailing]').addEventListener('slotchange', () => this.#sync());
  }

  connectedCallback() {
    super.connectedCallback();
    if (this.#initial === null) { this.#initial = this.getAttribute('value') ?? ''; if (!this.value) this.value = this.#initial; }
    const { left, top } = this.getBoundingClientRect();
    if (!this.#light) { this.#light = true; setLight(this.$('.face'), lightOf(this.label || this.placeholder, Math.round(left / 8) * 31 + Math.round(top / 8))); }
    this.#sync();
    this.#hints();
  }
  disconnectedCallback() { super.disconnectedCallback(); clearInterval(this.#clock); }
  attributeChangedCallback(name, before, after) {
    if (before === after) return;
    if (name === 'value') { if (!this.#edited && this.#initial !== null) this.value = after ?? ''; return; }
    if (name === 'multiline') this.#swap();
    if (name === 'hints' || name === 'placeholder') { this.#turn = 0; this.#hints(); }
    if (name === 'error' && after && !before && this.isConnected && this.#initial !== null) this.#shake();
    this.#sync();
  }
  levelChanged(level) {
    const glow = springCurve(.8, 130);
    this.#field.style.setProperty('--glow-ms', level === 'none' ? '0ms' : `${glow.duration}ms`);
    this.#field.style.setProperty('--glow-ease', glow.easing);
    this.#hints();
  }
  formDisabledCallback(disabled) { this.#off = disabled; this.#sync(); }
  formResetCallback() { this.#edited = false; this.value = this.#initial ?? ''; }
  formStateRestoreCallback(state) { this.value = state; }

  /** The native input or textarea, for a selection, a mask or a listener of your own. */
  get input() { return this.#input; }
  get value() { return this.#input.value; }
  set value(value) { this.#input.value = value ?? ''; this.#last = this.#input.value; this.#sync(); }
  get form() { return this.#internals.form; }
  get validity() { return this.#internals.validity; }
  get validationMessage() { return this.#internals.validationMessage; }
  checkValidity() { return this.#internals.checkValidity(); }
  reportValidity() { return this.#internals.reportValidity(); }
  /** `'rise'`, `'pop'`, `'drop'`, `'swing'`, or `{spring: [dampingRatio, stiffness], move(t, box)}`. */
  get typing() { return this.#typing ?? this.getAttribute('typing'); }
  set typing(value) { this.#typing = value && typeof value === 'object' ? value : null; if (typeof value === 'string') this.setAttribute('typing', value); }
  select() { this.#input.select(); }

  #adopt(input) {
    this.#input = input;
    input.addEventListener('focus', () => { this.#field.classList.add('focused'); this.#sync(); this.#follow(); });
    input.addEventListener('blur', () => { this.#field.classList.remove('focused'); this.#sync(); });
    input.addEventListener('input', () => { this.#edited = true; this.#type(); this.#sync(); this.#follow(); });
    input.addEventListener('change', () => this.dispatchEvent(new Event('change', { bubbles: true, composed: true })));
    input.addEventListener('keydown', event => { if (event.key === 'Enter' && !this.hasAttribute('multiline') && !event.isComposing) this.#submit(); });
    input.addEventListener('scroll', () => { this.$('.mirror').replaceChildren(); this.#field.classList.remove('typing'); });
    for (const type of ['keyup', 'pointerup', 'select']) input.addEventListener(type, () => this.#follow());
  }
  #swap() {
    const next = document.createElement(this.hasAttribute('multiline') ? 'textarea' : 'input');
    next.part.add('input');
    next.value = this.#input.value;
    this.#input.replaceWith(next);
    this.#adopt(next);
  }
  #submit() {
    const form = this.form;
    if (!form) return;
    const button = form.querySelector('button:not([type]), [type=submit]');
    if (button) button.click(); else form.requestSubmit();
  }
  #edit(value) {
    this.#input.value = this.#last = value;
    this.#edited = true;
    this.#sync(); this.#follow();
    this.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
    this.dispatchEvent(new Event('change', { bubbles: true, composed: true }));
  }

  #sync() {
    const input = this.#input, field = this.#field;
    for (const name of inputAttributes) {
      const value = this.getAttribute(name);
      if (value === null) input.removeAttribute(name); else input.setAttribute(name, value);
    }
    const secret = this.hasAttribute('secret');
    if (secret) input.setAttribute('type', this.#revealed ? 'text' : 'password');
    const multiline = this.hasAttribute('multiline');
    if (multiline) { input.rows = Number(this.getAttribute('rows')) || 1; input.style.setProperty('--max-lines', this.getAttribute('max-rows') || 1000); }
    input.disabled = this.disabled || this.#off;
    input.required = this.hasAttribute('required');
    const error = this.error, length = input.value.length, focused = field.classList.contains('focused');
    const label = this.getAttribute('density') === 'compact' ? '' : this.label;
    input.setAttribute('aria-label', this.getAttribute('aria-label') || this.label || this.placeholder || '');
    input.setAttribute('aria-invalid', String(Boolean(error)));
    input.setAttribute('aria-describedby', 'message');
    this.$('.label').textContent = label;
    this.$('.lead').textContent = this.icon;
    this.$('.prefix').textContent = this.getAttribute('prefix') ?? '';
    this.$('.suffix').textContent = this.getAttribute('suffix') ?? '';
    const clear = this.hasAttribute('clearable') && length > 0 && !input.disabled && !input.readOnly && (focused || !secret);
    this.$('.clear').classList.toggle('shown', clear);
    const reveal = this.$('.reveal');
    reveal.classList.toggle('shown', secret);
    reveal.setAttribute('aria-label', this.#revealed ? 'Hide' : 'Show');
    reveal.firstElementChild.textContent = this.#revealed ? 'visibility_off' : 'visibility';
    const done = this.hasAttribute('done') && !error;
    this.$('.check').classList.toggle('shown', done);
    field.classList.toggle('has-label', Boolean(label));
    field.classList.toggle('has-end', clear || secret || done || this.$('slot[name=trailing]').assignedElements().length > 0);
    field.classList.toggle('floats', focused || length > 0);
    field.classList.toggle('filled-in', length > 0);
    field.classList.toggle('wrong', Boolean(error));
    const max = Number(this.getAttribute('maxlength'));
    this.$('.count').textContent = max ? `${length} / ${max}` : '';
    this.#say(error || this.supporting, Boolean(error), Boolean(max));
    this.#internals.setFormValue(input.value);
    if (error) this.#internals.setValidity({ customError: true }, error, input);
    else this.#internals.setValidity(input.validity, input.validationMessage, input);
  }

  #say(text, wrong, counted) {
    const under = this.$('.under'), message = this.$('.message');
    under.classList.toggle('open', Boolean(text) || counted);
    if (text) {
      under.classList.toggle('wrong', wrong);
      if (message.textContent !== text) {
        const had = message.textContent;
        message.textContent = text;
        // The new line drops in from the field it belongs to.
        if (had && motionLevel(this) !== 'none') { const { duration, easing } = springCurve(.7, 420); message.animate({ translate: ['0 -8px', '0 0'], opacity: [0, 1] }, { duration, easing }); }
      }
    } else if (counted) message.textContent = '';
  }
  #shake() {
    haptic(this, [12, 40, 12]);
    if (motionLevel(this) === 'none') return;
    this.#field.animate({ translate: [0, -9, 8, -6, 4, -2, 0].map(x => `${x}px`) }, { duration: 420, easing: 'ease-out' });
  }

  // ----- light -----

  #touch(event) {
    if (event.button || this.#input.disabled || event.target.closest?.('.inner')) return;
    this.#field.classList.add('pressed');
    const box = this.#field.getBoundingClientRect();
    this.#shine(event.clientX - box.left, event.clientY - box.top, !this.#field.classList.contains('focused'));
    if (event.composedPath()[0] !== this.#input && !event.composedPath().some(node => node.slot === 'trailing')) { event.preventDefault(); this.#input.focus(); }
  }
  #shine(x, y, now = false) {
    const glow = this.$('.glow');
    if (now) { glow.style.transitionProperty = 'opacity'; glow.style.translate = `${x}px ${y}px`; glow.offsetWidth; glow.style.transitionProperty = ''; }
    else glow.style.translate = `${x}px ${y}px`;
  }
  #follow() {
    if (!this.#field.classList.contains('focused')) return;
    requestAnimationFrame(() => {
      const caret = this.#boxOf(this.#input.selectionEnd ?? this.value.length);
      if (!caret) return;
      const box = this.#field.getBoundingClientRect();
      this.#shine(clamp(caret.left - box.left, 0, box.width), clamp(caret.top + caret.height / 2 - box.top, 0, box.height));
    });
  }

  /** The text laid out once more, to find where its characters stand. A native input won't say. */
  #lay(parts) {
    const mirror = this.$('.mirror');
    const secret = this.#input.type === 'password';
    mirror.replaceChildren(...parts.map(([text, marked]) => {
      const shown = secret ? '•'.repeat(text.length) : text;
      if (!marked) return document.createTextNode(shown);
      const span = document.createElement('span');
      span.textContent = shown;
      return span;
    }));
    return mirror;
  }
  #boxOf(at) {
    const text = this.value;
    if (this.#field.classList.contains('typing')) { const last = [...this.$('.mirror').querySelectorAll('span')].at(-1)?.getBoundingClientRect(); return last && { left: isRtl(this) ? last.left : last.right, top: last.top, height: last.height }; }
    const mirror = this.#lay([[text.slice(0, at)], ['\u200b', true], [text.slice(at)]]);
    const box = mirror.querySelector('span').getBoundingClientRect();
    const result = { left: box.left - this.#input.scrollLeft, top: box.top - this.#input.scrollTop, height: box.height };
    mirror.replaceChildren();
    return result;
  }

  // ----- typing -----

  #type() {
    const before = this.#last, now = this.value;
    this.#last = now;
    const typing = this.#typing ?? MotionTyping[this.getAttribute('typing')];
    if (!typing || !motionIsLively(motionLevel(this))) return;
    let head = 0;
    while (head < before.length && head < now.length && before[head] === now[head]) head++;
    let tail = 0;
    while (tail < before.length - head && tail < now.length - head && before.at(-1 - tail) === now.at(-1 - tail)) tail++;
    const added = now.length - head - tail;
    const input = this.#input;
    // Pasted text and text longer than the field stay still.
    const still = added < 1 || added > 2 || input.scrollWidth > input.clientWidth + 1 || input.scrollHeight > input.clientHeight + 1
      || /[\u0600-\u06ff\u0900-\u0dff]/.test(now) || !now.slice(head, head + added).trim();
    if (still) { this.#rest(); return; }
    const going = this.#field.classList.contains('typing') ? this.#moving.filter(move => move.at < head).map(move => ({ ...move, time: move.animation.currentTime })) : [];
    const parts = [];
    let at = 0;
    for (const move of [...going, { at: head, count: added, time: 0 }].sort((a, b) => a.at - b.at)) {
      if (move.at < at) continue;
      parts.push([now.slice(at, move.at)], [now.slice(move.at, move.at + move.count), true]);
      at = move.at + move.count;
      move.part = parts.length - 1;
    }
    parts.push([now.slice(at)]);
    const mirror = this.#lay(parts);
    this.#field.classList.add('typing');
    const spans = [...mirror.querySelectorAll('span')];
    const moves = [...going, { at: head, count: added, time: 0 }].sort((a, b) => a.at - b.at);
    this.#moving = spans.map((span, i) => {
      const { width, height } = span.getBoundingClientRect();
      const { frames, options } = this.#frames(typing, { width, height });
      const animation = span.animate(frames, options);
      animation.currentTime = moves[i].time ?? 0;
      return { at: moves[i].at, count: moves[i].count, animation };
    });
    const run = ++this.#arrivals;
    Promise.all(this.#moving.map(move => move.animation.finished)).then(() => { if (run === this.#arrivals) this.#rest(); }, () => {});
  }
  #moving = [];
  #rest() { this.#arrivals++; this.#moving = []; this.#field.classList.remove('typing'); this.$('.mirror').replaceChildren(); }
  #frames(typing, box) {
    if (typing.keyframes) return { frames: typing.keyframes, options: { duration: typing.duration ?? 320, easing: typing.easing ?? 'ease-out' } };
    const { duration, easing } = springCurve(...(typing.spring ?? [.56, 420]));
    const values = easing.slice(7, -1).split(',').map(Number);
    const steps = values.filter((_, i) => i % 2 === 0 || i === values.length - 1);
    const frames = steps.map(t => {
      const { origin, ...place } = typing.move(t, box);
      return { ...place, ...(origin && { transformOrigin: origin }), opacity: clamp(t * 2.2) };
    });
    return { frames, options: { duration } };
  }

  // ----- hints -----

  #hints() {
    clearInterval(this.#clock);
    const all = [this.placeholder, ...(this.getAttribute('hints') ?? '').split('|')].map(hint => hint.trim()).filter(Boolean);
    const box = this.$('.hint');
    const show = (text, animated) => {
      const next = document.createElement('span');
      next.textContent = text ?? '';
      const old = [...box.children];
      box.append(next);
      if (!animated) { old.forEach(node => node.remove()); return; }
      const { duration, easing } = springCurve(.78, 420);
      next.animate({ translate: ['0 12px', '0 0'], opacity: [0, 1] }, { duration, easing });
      old.forEach(node => node.animate({ translate: ['0 0', '0 -12px'], opacity: [1, 0] }, { duration: 200, fill: 'forwards' }).finished.then(() => node.remove(), () => node.remove()));
    };
    show(all[this.#turn % Math.max(1, all.length)], false);
    if (all.length < 2 || !this.isConnected || !motionIsLively(motionLevel(this))) return;
    this.#clock = setInterval(() => {
      if (this.value || document.hidden) return;
      this.#turn = (this.#turn + 1) % all.length;
      show(all[this.#turn], true);
    }, 2800);
  }
}
MotionTextField.reflect({
  label: String, placeholder: String, icon: String, supporting: String, error: String, name: String, type: String, variant: String,
  clearable: Boolean, secret: Boolean, multiline: Boolean, done: Boolean, disabled: Boolean, required: Boolean,
});
defineMotion('motion-text-field', MotionTextField);
