import test from 'node:test';
import assert from 'node:assert/strict';
import { drag, open, press } from './harness.mjs';

const settle = page => page.waitForTimeout(700);
const row = name => `<motion-item label="${name}"></motion-item>`;

test('rows know their place, and move up when one leaves', async () => {
  const page = await open(`<motion-section id="s">${['A', 'B', 'C'].map(row).join('')}</motion-section>`);
  const places = () => page.evaluate(() => [...s.children].map(item => item.getAttribute('position')));
  assert.deepEqual(await places(), ['start', 'middle', 'end']);
  await page.evaluate(() => s.firstElementChild.remove());
  assert.deepEqual(await places(), ['start', 'end']);
  await page.evaluate(() => { s.firstElementChild.hidden = true; });
  assert.equal((await places())[1], 'alone');
});

test('a switch row toggles anywhere, by mouse and keyboard, and submits', async () => {
  const page = await open('<form id="f"><motion-section><motion-item id="i" kind="switch" name="alerts" label="Alerts"></motion-item></motion-section></form>', { script: `i.addEventListener('change', () => log.push(i.checked))` });
  await press(page, page.getByRole('switch', { name: 'Alerts' }), { x: .2 });
  await press(page, page.getByRole('switch', { name: 'Alerts' }), { x: .95 });
  await page.keyboard.press('Space');
  assert.deepEqual(await page.evaluate(() => [log, new FormData(f).get('alerts')]), [[true, false, true], 'on']);
});

test('one choice of a section is chosen, and a button in a row is its own', async () => {
  const page = await open('<motion-section id="s"><motion-item kind="choice" selected label="Fast"></motion-item><motion-item kind="choice" label="Scenic"></motion-item><motion-item id="i" interactive label="About"><motion-button slot="end" icon="info" aria-label="Info" width="48" height="48"></motion-button></motion-item></motion-section>', { script: `s.addEventListener('click', event => log.push(event.target.localName))` });
  await press(page, page.getByRole('radio', { name: 'Scenic' }));
  assert.deepEqual(await page.evaluate(() => [...s.querySelectorAll('[selected]')].map(item => item.label)), ['Scenic']);
  await press(page, page.getByRole('button', { name: 'Info' }));
  assert.equal(await page.evaluate(() => log.at(-1)), 'motion-button');
  assert.equal(await page.evaluate(() => { const b = s.querySelector('motion-button').getBoundingClientRect(), i = document.querySelector('#i').getBoundingClientRect(); return Math.round(i.right - b.right); }), 16);
});

test('a swipe acts only once it has come loose', async () => {
  const page = await open(`<motion-section id="s"><motion-swipe-row end-icon="delete" start-icon="check">${row('A')}</motion-swipe-row>${row('B')}</motion-section>`, { script: `s.addEventListener('swipe', event => log.push(event.detail.side))` });
  const first = page.locator('motion-swipe-row');
  await drag(page, first, [.7, .5], [.55, .5]);
  await settle(page);
  await drag(page, first, [.8, .5], [.3, .5]);
  await settle(page);
  await drag(page, first, [.2, .5], [.7, .5]);
  await settle(page);
  assert.deepEqual((await page.evaluate(() => log)).slice(-2), ['end', 'start']);
  assert.equal(await page.evaluate(() => s.lastElementChild.style.translate), '');
});

test('rows are reordered by hand and by keyboard', async () => {
  const page = await open(`<motion-section id="s" reorderable>${['A', 'B', 'C'].map(name => `<motion-item interactive label="${name}"></motion-item>`).join('')}</motion-section>`, { script: `s.addEventListener('reorder', event => log.push([event.detail.from, event.detail.to])); s.addEventListener('click', () => log.push('click'))` });
  const order = () => page.evaluate(() => [...s.children].map(item => item.label + item.getAttribute('position')).join());
  const box = await page.getByRole('button', { name: 'A' }).boundingBox();
  await page.mouse.move(200, box.y + 30);
  await page.mouse.down();
  await page.waitForTimeout(450);
  await page.mouse.move(200, box.y + 170, { steps: 8 });
  await page.mouse.up();
  await settle(page);
  assert.equal(await order(), 'Bstart,Cmiddle,Aend');
  assert.deepEqual(await page.evaluate(() => log), [[0, 2]]);
  await page.evaluate(() => s.lastElementChild.focus());
  await page.keyboard.press('Alt+ArrowUp');
  assert.equal(await order(), 'Bstart,Amiddle,Cend');
});
