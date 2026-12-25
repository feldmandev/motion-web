import { glassSeed, seededSpread } from './motion-core.js';

/**
 * The Sea Glass finish for a face that isn't a `motion-button`: a pill, a field, a card.
 * Put `glass` on an empty layer that has the face's shape and set `--glass-fill`, `--glass-ink` and
 * `--glass` (0 to 1). `--glass-flow` moves the light and `--glass-press` brings more of it up.
 */
export const glassStyles = `
  .glass { background-color: var(--glass-fill); isolation: isolate; }
  .glass::before, .glass::after { content: ''; position: absolute; inset: 0; border-radius: inherit; pointer-events: none; }
  .glass::before {
    --flow: var(--glass-flow, 0); --bend: var(--glass-bend, 0);
    opacity: calc(var(--glass, .46) + (1 - var(--glass, .46)) * .36 * var(--glass-press, 0));
    --glass-light: hsl(from var(--glass-fill) h min(100, calc(s * 1.40)) calc(l + min((100 - l) * .38, clamp(5, 32 - s * .35, 14))) / calc(alpha * .98));
    --glass-soft-light: hsl(from var(--glass-fill) h min(100, calc(s * 1.32)) calc(l + min((100 - l) * .34, clamp(4, 30 - s * .34, 12))) / calc(alpha * .96));
    --glass-depth: hsl(from var(--glass-fill) h calc(s * .97) max(0, calc(l - 2.7)) / calc(alpha * .86));
    --glass-clear: hsl(from var(--glass-fill) h s l / 0);
    background-image:
      radial-gradient(ellipse calc(32% + 9% * var(--flow)) calc(65% - 12% * var(--bend)) at calc(86% + 7% * var(--light-a, 0) - 32% * var(--flow) + 7% * var(--bend)) calc(78% + 9% * var(--light-b, 0) + 6% * var(--flow) - 12% * var(--bend)),
        var(--glass-light) 6%, var(--glass-clear) 100%),
      radial-gradient(ellipse calc(48% - 12% * var(--bend)) calc(60% + 24% * var(--flow)) at calc(34% + 9% * var(--light-c, 0) + 45% * var(--flow) + 7% * var(--bend)) calc(23% + 6% * var(--light-d, 0) + 13% * var(--flow) - 13% * var(--bend)),
        var(--glass-soft-light) 8%, var(--glass-clear) 100%),
      radial-gradient(ellipse 73% 94% at calc(39% + 8% * var(--light-b, 0) - 14% * var(--flow)) calc(75% - 9% * var(--bend)),
        var(--glass-depth) 5%, var(--glass-clear) 100%);
  }
  .glass::after {
    opacity: calc(var(--grain, .032) * (.25 + .75 * var(--glass, .46))); background-size: 36px 36px;
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='72' height='72'%3E%3Cfilter id='n' x='0' y='0' width='100%25' height='100%25' color-interpolation-filters='sRGB'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.74' seed='7' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0'/%3E%3CfeComponentTransfer%3E%3CfeFuncR type='discrete' tableValues='0 1'/%3E%3CfeFuncG type='discrete' tableValues='0 1'/%3E%3CfeFuncB type='discrete' tableValues='0 1'/%3E%3CfeFuncA type='table' tableValues='1 0 1'/%3E%3C/feComponentTransfer%3E%3C/filter%3E%3Crect width='72' height='72' filter='url(%23n)'/%3E%3C/svg%3E");
  }
  @media (forced-colors: active) { .glass::before, .glass::after { display: none; } }
`;

/** The four small offsets that give a face a light of its own. */
export const lightOf = (content, place = 0) => seededSpread(glassSeed(content, place), 4);
export const setLight = (element, light) => light.forEach((amount, i) => element.style.setProperty(`--light-${'abcd'[i]}`, amount.toFixed(3)));
