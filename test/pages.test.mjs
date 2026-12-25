import test from 'node:test';
import assert from 'node:assert/strict';
import { open, press } from './harness.mjs';

const wait = (page, ms = 900) => page.waitForTimeout(ms);
const tab = (name, extra = '', inside = '') => `<motion-dest name="${name.toLowerCase()}" label="${name}" icon="home" ${extra}>${inside || `<h1>${name}</h1>`}</motion-dest>`;
const flow = (extra = '') => `<style>body{margin:0!important}</style><motion-nav-flow id="f" ${extra}>
  ${tab('Home', 'pane="list"', `<motion-scaffold headline="Home"><button id="go" data-go="stop">Stop</button><div style="height:2000px"></div></motion-scaffold>`)}
  <motion-dest name="stop" parent="home" pane="detail" transition="expand"><button data-back id="back">Back</button><button data-go="ask" id="ask">Ask</button></motion-dest>
  <motion-dest name="ask" parent="home" pane="sheet"><h2>Ask</h2></motion-dest>
  ${tab('Map')}${tab('Me', 'immersive')}</motion-nav-flow>`;
const seen = page => page.evaluate(() => f.destinations.filter(page => page.offsetHeight > 0 && page.assignedSlot).map(page => page.name));

for (const kind of ['plain', 'rise', 'zoom', 'fade-through', 'shared', 'reveal', 'focus', 'dive', 'expand', 'unfold', 'finish']) test(`a page changes by ${kind}, both ways, and leaves nothing behind`, async () => {
  const page = await open('<div id="a"><div id="card" style="background:#ddd;border-radius:20px;padding:20px">Card</div></div><div id="b" hidden><div id="hero">Hero</div></div>');
  for (const back of [false, true]) {
    await page.evaluate(([kind, back]) => motionNavigate(() => { a.hidden = !back; b.hidden = back; }, { transition: kind, from: back ? () => card : card, landing: 'hero', back }), [kind, back]);
    assert.deepEqual(await page.evaluate(() => [a.hidden, b.hidden, card.style.viewTransitionName, document.querySelectorAll('body > i').length, document.documentElement.hasAttribute('data-motion-page')]), [!back, back, '', 0, false]);
  }
  assert.deepEqual(page.errors, []);
});

test('a flow goes in, asks in a sheet, and comes back to where it was', async () => {
  const page = await open(flow());
  await page.evaluate(() => { f.querySelector('motion-scaffold').scroller.scrollTop = 300; });
  await page.evaluate(() => f.go('stop')); await wait(page, 200);
  assert.deepEqual(await seen(page), ['stop']);
  await press(page, page.locator('#ask')); await wait(page);
  assert.deepEqual(await page.evaluate(() => f.stack), ['home', 'stop', 'ask']);
  await page.keyboard.press('Escape'); await wait(page);
  assert.deepEqual(await page.evaluate(() => f.stack), ['home', 'stop']);
  await press(page, page.locator('#back')); await wait(page);
  assert.deepEqual([await seen(page), await page.evaluate(() => f.querySelector('motion-scaffold').scroller.scrollTop)], [['home'], 300]);
  assert.deepEqual(page.errors, []);
});

test('with room, a list stays beside its detail', async () => {
  const page = await open(flow(), { width: 1100 });
  await press(page, page.locator('#go')); await wait(page);
  assert.deepEqual(await seen(page), ['home', 'stop']);
  await page.setViewportSize({ width: 420, height: 720 }); await wait(page, 200);
  assert.deepEqual(await seen(page), ['stop']);
});

test('tabs, immersive pages and the address follow each other', async () => {
  const page = await open(flow('history'));
  await press(page, page.getByRole('button', { name: 'Map' })); await wait(page);
  assert.deepEqual([await seen(page), new URL(page.url()).hash], [['map'], '#/map']);
  await page.evaluate(() => f.go('stop')); await wait(page);
  await page.goBack(); await wait(page);
  assert.deepEqual(await seen(page), ['map']);
  await page.evaluate(() => f.go('me', { reset: true })); await wait(page);
  assert.equal(await page.evaluate(() => f.shadowRoot.querySelector('motion-adaptive-navigation').away), true);
});

test('a cancelled navigation stays', async () => {
  const page = await open(flow(), { script: `f.addEventListener('navigate', event => { log.push(event.detail.to); event.preventDefault(); })` });
  await page.evaluate(() => f.go('map')); await wait(page, 200);
  assert.deepEqual([await seen(page), await page.evaluate(() => log)], [['home'], ['map']]);
});

test('navigation that does not fit goes into a menu, but not the current page', async () => {
  const names = ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];
  const page = await open(`<motion-adaptive-navigation id="n" value="nine">${names.map(name => `<motion-nav-item value="${name.toLowerCase()}" label="${name}" icon="home"></motion-nav-item>`).join('')}</motion-adaptive-navigation>`, { script: `n.addEventListener('change', () => log.push(n.value))` });
  await wait(page, 200);
  const parts = () => page.evaluate(() => { const bar = n.shadowRoot.querySelector('motion-navigation-bar'); return [bar.items.map(item => item.value), [...n.shadowRoot.querySelectorAll('motion-bottom-bar motion-menu-item')].map(item => item.value)]; });
  const [shown, rest] = await parts();
  assert.ok(shown.includes('nine') && rest.length && shown.length + rest.length === 9);
  await press(page, page.getByRole('button', { name: 'More' })); await wait(page);
  await press(page, page.getByRole('menuitem').first()); await wait(page);
  const [now] = await parts();
  assert.ok(now.includes(rest[0]));
  assert.deepEqual(await page.evaluate(() => log), [rest[0]]);
});

test('a scaffold keeps its last row above the bar, and hides the bar while reading', async () => {
  const page = await open(`<style>body{margin:0!important}</style><motion-scaffold id="s" headline="Title" hide-on-scroll>${'<p>Row</p>'.repeat(60)}<p id="last">Last</p><motion-navigation-bar slot="bottom"><motion-nav-item label="A" icon="home"></motion-nav-item><motion-nav-item label="B" icon="map"></motion-nav-item></motion-navigation-bar></motion-scaffold>`);
  await page.evaluate(() => s.scroller.scrollTo(0, 400)); await wait(page);
  assert.equal(await page.evaluate(() => s.barHidden), true);
  await page.evaluate(() => { s.removeAttribute('hide-on-scroll'); s.barHidden = false; }); await wait(page);
  await page.evaluate(() => s.scroller.scrollTo(0, 99999)); await wait(page, 200);
  assert.ok(await page.evaluate(() => last.getBoundingClientRect().bottom <= s.querySelector('motion-navigation-bar').getBoundingClientRect().top));
});
