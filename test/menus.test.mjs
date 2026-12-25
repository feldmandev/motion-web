import test from 'node:test';
import assert from 'node:assert/strict';
import { open, press } from './harness.mjs';

test('a mouse chooses any dropdown row', async () => {
  const page = await open('<motion-dropdown id="d" value="a"></motion-dropdown>', {
    script: `d.options = ['a','b','c'].map(value => ({ value, label: 'Item ' + value })); d.addEventListener('change', () => log.push(d.value))` });
  for (const value of ['c', 'a', 'b']) {
    await press(page, page.locator('#d'));
    await page.waitForTimeout(400);
    await press(page, page.locator('#d').getByRole('option', { name: `Item ${value}` }));
    await page.waitForFunction(() => !d.expanded);
    assert.equal(await page.evaluate(() => d.value), value);
  }
  assert.deepEqual(await page.evaluate(() => log), ['c', 'a', 'b']);
  assert.deepEqual(page.errors, []);
});

test('a dropdown opens, moves and closes with the keyboard', async () => {
  const page = await open('<motion-dropdown id="d" value="a"></motion-dropdown>', { script: `d.options = ['a','b','c'].map(value => ({ value, label: value }))` });
  await page.locator('#d').focus();
  for (const key of ['ArrowDown', 'End', 'Enter']) await page.keyboard.press(key);
  assert.deepEqual(await page.evaluate(() => [d.value, d.expanded]), ['c', false]);
});

test('an action menu shows all its rows and reports the chosen one', async () => {
  const rows = Array.from({ length: 8 }, (_, i) => `<motion-menu-item label="Row ${i}" value="${i}"></motion-menu-item>`).join('');
  const page = await open(`<motion-menu id="m"><button slot="trigger" id="t">Open</button>${rows}</motion-menu>`, { script: `m.addEventListener('select', event => log.push(event.detail.value))` });
  await press(page, page.locator('#t'));
  await page.waitForTimeout(400);
  assert.ok(await page.evaluate(() => { const panel = m.shadowRoot.querySelector('.panel'); return panel.scrollHeight <= panel.clientHeight + 1; }));
  await press(page, page.locator('#m').getByRole('menuitem', { name: 'Row 5' }));
  assert.deepEqual(await page.evaluate(() => log), ['5']);
});
