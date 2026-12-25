import test from 'node:test';
import assert from 'node:assert/strict';
import { drag, open, press } from './harness.mjs';

const wait = (page, ms = 900) => page.waitForTimeout(ms);

test('a row of colours starts at the chosen one', async () => {
  const page = await open('<motion-color-picker id="c" style="width:200px" colors="red, green, blue, orange, purple, teal, black, gray" value="gray"></motion-color-picker>');
  await page.waitForTimeout(300);
  assert.ok(await page.evaluate(() => { const row = c.shadowRoot.querySelector('.row').getBoundingClientRect(), chosen = c.shadowRoot.querySelector('[selected]').getBoundingClientRect(); return chosen.right <= row.right + 1; }));
});

test('a seed colours the page in light and dark, and is there next time', async () => {
  const page = await open('<div id="box" style="background:var(--mat-sys-primary)">x</div>');
  const look = () => page.evaluate(() => getComputedStyle(box).backgroundColor);
  await page.evaluate(() => motionTheme.start({ seed: '#6a4fa3', mode: 'light' }, { key: 'test-theme' }).catch(() => {}));
  const light = await look();
  await page.evaluate(() => motionTheme.set({ mode: 'dark' }));
  assert.notEqual(await look(), light);
  await page.evaluate(() => motionTheme.set({ mode: 'light', seed: 2 }));
  assert.notEqual(await look(), light);
  await page.evaluate(() => motionTheme.set({ visualStyle: 'simple' }));
  assert.deepEqual(await page.evaluate(() => [motionTheme.settings.level, motionTheme.settings.palette, getComputedStyle(document.documentElement).getPropertyValue('--motion-level').trim()]), ['low', 'neutral', 'low']);
});

test('text on every pair of roles can be read', async () => {
  const page = await open('');
  const worst = await page.evaluate(async () => {
    const light = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4).reduce((sum, c, i) => sum + c * [.2126, .7152, .0722][i], 0);
    let least = 99;
    for (const seed of ['#6a4fa3', '#ffcc00', '#00897b', '#ff0033']) for (const dark of [false, true]) for (const palette of ['vibrant', 'neutral', 'expressive']) {
      const s = await motionScheme(seed, { dark, palette });
      for (const [on, under] of [['onPrimary', 'primary'], ['onPrimaryContainer', 'primaryContainer'], ['onSurface', 'surfaceContainerHigh'], ['onSecondaryContainer', 'secondaryContainer']]) {
        const [a, b] = [light(s[on]), light(s[under])].sort((x, y) => y - x);
        least = Math.min(least, (a + .05) / (b + .05));
      }
    }
    return least;
  });
  assert.ok(worst >= 4.5, `contrast ${worst}`);
});

test('a colour is picked by pointer and by arrows, stays inside its page, and submits', async () => {
  const page = await open('<form id="f" style="width:260px"><motion-color-picker id="c" name="tint" colors="#ff0000, #00aa00, #0000ff, #ffaa00, #aa00ff, #00ffaa" value="#ff0000" aria-label="Colour"></motion-color-picker></form>', { script: `c.addEventListener('change', () => log.push(c.value))` });
  await press(page, page.locator('motion-color-swatch').nth(1));
  await page.keyboard.press('ArrowRight');
  assert.deepEqual(await page.evaluate(() => [log, new FormData(f).get('tint'), c.offsetWidth]), [['#00aa00', '#0000ff'], '#0000ff', 260]);
});

test('a wheel turns by drag and by keys', async () => {
  const page = await open('<form id="f"><motion-wheel-picker id="w" name="hour" min="0" max="23" value="8" aria-label="Hour" style="width:120px"></motion-wheel-picker></form>', { script: `w.addEventListener('change', () => log.push(w.value))` });
  await page.getByRole('spinbutton', { name: 'Hour' }).focus();
  await page.keyboard.press('ArrowDown');
  await wait(page);
  assert.equal(await page.evaluate(() => w.value), '9');
  await drag(page, page.locator('#w'), [.5, .6], [.5, .2]);
  await wait(page, 1200);
  const after = await page.evaluate(() => [Number(w.value), new FormData(f).get('hour'), log.at(-1)]);
  assert.ok(after[0] > 9, `turned to ${after[0]}`);
  assert.equal(after[1], String(after[0])); assert.equal(after[2], after[1]);
});

test('a date and time is one local value, on its minute step', async () => {
  const page = await open('<form id="f"><motion-date-time-picker id="d" name="when" min="2026-12-25" value="2026-12-26T09:42" minute-step="5"></motion-date-time-picker></form>', { script: `d.addEventListener('change', () => log.push(d.value))` });
  assert.equal(await page.evaluate(() => new FormData(f).get('when')), '2026-12-26T09:40');
  await page.evaluate(() => { d.value = '2026-12-27T21:15'; });
  await wait(page);
  assert.deepEqual(await page.evaluate(() => [d.value, new FormData(f).get('when'), d.valueAsDate.getHours(), log.length]), ['2026-12-27T21:15', '2026-12-27T21:15', 21, 0]);
});
