import test from 'node:test';
import assert from 'node:assert/strict';
import { open, press } from './harness.mjs';

const items = '<motion-menu-item icon="edit" label="Note" value="note"></motion-menu-item><motion-menu-item icon="mic" label="Recording" value="rec"></motion-menu-item>';
const settle = page => page.waitForTimeout(800);

for (const kind of ['morph', 'list']) test(`a FAB opens into its actions and reports the chosen one (${kind})`, async () => {
  const page = await open(`<div style="position:fixed;right:20px;bottom:20px"><motion-fab id="f" animation="${kind}" label="New">${items}</motion-fab></div>`, { script: `f.addEventListener('select', event => log.push(event.detail.value)); f.querySelector('motion-menu-item').addEventListener('click', () => log.push('item'))` });
  await press(page, page.getByRole('button', { name: 'New' }));
  await settle(page);
  assert.equal(await page.getByRole('menuitem').count(), 2);
  await press(page, page.getByRole('menuitem', { name: 'Note' }));
  await settle(page);
  assert.deepEqual(await page.evaluate(() => [log, f.expanded]), [['item', 'note'], false]);
  await page.keyboard.press('ArrowUp');
  await settle(page);
  await page.keyboard.press('Escape');
  await settle(page);
  assert.deepEqual(await page.evaluate(() => [f.expanded, f.shadowRoot.activeElement?.className]), [false, 'press toggle']);
});

test('a dialog grows out of a FAB and folds back into it', async () => {
  const page = await open(`<div style="position:fixed;right:20px;bottom:20px"><motion-fab id="f" label="New"></motion-fab></div><motion-dialog id="d" for="f" headline="New note" confirm-text="Save"></motion-dialog>`);
  await press(page, page.getByRole('button', { name: 'New' }));
  await settle(page);
  assert.deepEqual(await page.evaluate(() => [d.open, getComputedStyle(f).opacity]), [true, '0']);
  await page.keyboard.press('Escape');
  await settle(page);
  assert.equal(await page.evaluate(() => getComputedStyle(f).opacity), '1');
});

test('liquid actions pour out, choose and close outside', async () => {
  const page = await open(`<div style="position:fixed;left:20px;bottom:20px"><motion-liquid-actions id="l" label="More">${items}</motion-liquid-actions></div>`, { script: `l.addEventListener('select', event => log.push(event.detail.value))` });
  await press(page, page.getByRole('button', { name: 'More' }));
  await settle(page);
  await press(page, page.getByRole('menuitem', { name: 'Recording' }));
  await settle(page);
  await press(page, page.getByRole('button', { name: 'More' }));
  await page.mouse.click(300, 100);
  await settle(page);
  assert.deepEqual(await page.evaluate(() => [log, l.expanded]), [['rec'], false]);
});

test('a floating action closes into a circle while it works, and ignores presses', async () => {
  const page = await open('<motion-floating-action id="a" label="Pay the whole fare" icon="payments"></motion-floating-action>', { script: `a.addEventListener('click', () => log.push('click'))` });
  const width = () => page.evaluate(() => a.shadowRoot.querySelector('button').getBoundingClientRect().width);
  const full = await width();
  await page.evaluate(() => { a.progress = 'working'; });
  await settle(page);
  assert.ok(Math.abs(await width() - 72) < 1);
  await press(page, page.locator('#a'));
  await page.evaluate(() => { a.progress = ''; });
  await settle(page);
  assert.ok(Math.abs(await width() - full) < 1);
  await press(page, page.locator('#a'));
  assert.deepEqual(await page.evaluate(() => log), ['click']);
});

test('a toolbar opens its panel and folds into its button', async () => {
  const page = await open('<div style="height:300px"></div><motion-toolbar id="t"><motion-button icon="undo" aria-label="Undo" width="48" height="48"></motion-button><motion-button slot="fab" icon="edit" aria-label="Edit" width="64" height="64"></motion-button><p slot="panel" style="height:100px;margin:0">Hi</p></motion-toolbar>');
  const width = () => page.evaluate(() => t.offsetWidth);
  assert.equal(await width(), 64 + 8 + 64);
  await page.evaluate(() => { t.open = true; });
  await settle(page);
  assert.equal(await width(), 64);
  assert.equal(await page.getByRole('button', { name: 'Edit' }).count(), 0);
  await page.evaluate(() => { t.open = false; t.collapsed = true; });
  await settle(page);
  assert.equal(await width(), 80);
});
