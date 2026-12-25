import test from 'node:test';
import assert from 'node:assert/strict';
import { drag, open, press } from './harness.mjs';

const settle = page => page.waitForTimeout(900);
const button = '<motion-button id="b" label="Open" height="56"></motion-button>';

test('a dialog grows out of its button and gives the focus back', async () => {
  const page = await open(`${button}<motion-dialog id="d" for="b" headline="Delete?" confirm-text="Delete" dismiss-text="Cancel"></motion-dialog>`, {
    script: `for (const type of ['open','confirm','dismiss','close','closed']) d.addEventListener(type, event => log.push(type + (event.detail?.reason ?? '')))` });
  const surface = () => page.evaluate(() => { const box = d.shadowRoot.querySelector('.shell').getBoundingClientRect(); return [box.width, box.height]; });
  const small = await page.evaluate(() => { const width = b.getBoundingClientRect().width; b.click(); return [width, d.shadowRoot.querySelector('.shell').getBoundingClientRect().width]; });
  assert.ok(Math.abs(small[0] - small[1]) < 2, String(small));
  await settle(page);
  assert.ok((await surface())[0] >= 320);
  assert.equal(await page.locator('#d').getByRole('button').count(), 2);
  await press(page, page.locator('#d').getByRole('button', { name: 'Cancel' }));
  await settle(page);
  assert.deepEqual(await page.evaluate(() => log), ['open', 'dismiss', 'closedismiss', 'closeddismiss']);
  await page.evaluate(() => { log.length = 0; d.show(); });
  await settle(page);
  await page.keyboard.press('Escape');
  await settle(page);
  assert.deepEqual(await page.evaluate(() => [log.at(-1), d.open]), ['closedescape', false]);
});

test('a dialog that is asked waits for its answer', async () => {
  const page = await open(button);
  await page.evaluate(() => { MotionDialog.ask({ headline: 'Go?', confirmText: 'Go', dismissText: 'Stay', from: b }).then(answer => log.push(answer)); });
  await settle(page);
  await press(page, page.getByRole('button', { name: 'Go', exact: true }));
  await page.waitForFunction(() => log.length);
  assert.deepEqual(await page.evaluate(() => [log[0], document.querySelectorAll('motion-dialog').length]), ['confirm', 0]);
});

test('closing a dialog on its way in turns it around', async () => {
  const page = await open(`${button}<motion-dialog id="d" for="b" headline="Hi" confirm-text="Ok"></motion-dialog>`);
  await page.evaluate(() => b.click());
  await page.waitForTimeout(90);
  await page.evaluate(() => { d.close(); });
  await settle(page);
  assert.equal(await page.evaluate(() => d.shadowRoot.querySelector('dialog').open), false);
  assert.equal(await page.evaluate(() => getComputedStyle(b.shadowRoot.querySelector('.surface') ?? b).opacity), '1');
  await page.evaluate(() => b.click());
  await settle(page);
  assert.equal(await page.evaluate(() => d.open), true);
});

test('a sheet closes by a long drag and returns after a short one', async () => {
  const page = await open('<motion-sheet id="s"><div style="height:300px">Hello</div></motion-sheet>', { script: `s.addEventListener('closed', event => log.push(event.detail.reason))` });
  await page.evaluate(() => { s.show(); });
  await settle(page);
  const handle = page.locator('#s').getByRole('button', { name: 'Close' });
  const pull = async by => { const box = await handle.boundingBox(); await page.mouse.move(200, box.y + 14); await page.mouse.down(); for (let i = 1; i <= 20; i++) { await page.mouse.move(200, box.y + 14 + by * i / 20); await page.waitForTimeout(16); } await page.waitForTimeout(120); await page.mouse.move(200, box.y + 14 + by + .5); await page.mouse.up(); await settle(page); };
  await pull(40);
  assert.equal(await page.evaluate(() => s.open), true);
  await pull(220);
  assert.deepEqual(await page.evaluate(() => [s.open, log]), [false, ['drag']]);
});

test('a tooltip shows on hover and hides on leaving', async () => {
  const page = await open(`<motion-tooltip id="t" text="About zones"><button id="q">?</button></motion-tooltip>`);
  await page.locator('#q').hover();
  await page.waitForTimeout(900);
  assert.equal(await page.evaluate(() => t.open), true);
  assert.equal(await page.locator('#q').getAttribute('aria-description'), 'About zones');
  await page.mouse.move(400, 600);
  await page.waitForTimeout(500);
  assert.equal(await page.evaluate(() => t.open), false);
});

test('snackbars take turns and report the answer', async () => {
  const page = await open('');
  await page.evaluate(() => { for (const name of ['One', 'Two']) showMotionSnackbar(name, { action: 'Undo', duration: 1500 }).then(answer => log.push(name + answer)); });
  await page.waitForTimeout(400);
  assert.equal(await page.getByText('Two').count(), 0);
  await press(page, page.getByRole('button', { name: 'Undo' }));
  await page.mouse.move(10, 10);
  await page.getByText('Two').waitFor();
  await page.waitForFunction(() => log.length === 2);
  assert.deepEqual(await page.evaluate(() => log), ['Oneaction', 'Twotimeout']);
});

test('pulling down past the line refreshes once', async () => {
  const page = await open('<motion-refresh id="r"><div style="height:400px">Rows</div></motion-refresh>', { touch: true, script: `r.addEventListener('refresh', event => { log.push('go'); event.detail.waitUntil(Promise.resolve()); })` });
  const client = await page.context().newCDPSession(page);
  const touch = (type, y) => client.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: 200, y }] });
  const pull = async by => { await touch('touchStart', 60); for (let y = 60; y <= 60 + by; y += 10) await touch('touchMove', y); await touch('touchEnd'); };
  await pull(80);
  await page.waitForTimeout(300);
  assert.deepEqual(await page.evaluate(() => log), []);
  await pull(240);
  assert.deepEqual(await page.evaluate(() => [log, r.refreshing]), [['go'], true]);
  await page.waitForTimeout(900);
  assert.equal(await page.evaluate(() => r.refreshing), false);
});
