import test from 'node:test';
import assert from 'node:assert/strict';
import { drag, open, press } from './harness.mjs';

const listen = names => names.map(name => `${name}.addEventListener('change', () => log.push(${name}.value ?? ${name}.checked));`).join('');

test('a picker chooses by press, drag and arrow, and submits', async () => {
  const page = await open(`<form id="f"><motion-picker id="p" name="unit" value="b" style="width:360px"></motion-picker></form>`, { script: `p.options = ['a','b','c'];${listen(['p'])}` });
  const at = i => page.locator('#p').getByRole('radio').nth(i);
  await press(page, at(2));
  await page.waitForTimeout(500);
  await drag(page, page.locator('#p'), [.83, .5], [.17, .5]);
  await page.waitForTimeout(100);
  await page.keyboard.press('ArrowRight');
  assert.deepEqual(await page.evaluate(() => log), ['c', 'a', 'b']);
  assert.equal(await page.evaluate(() => new FormData(f).get('unit')), 'b');
  assert.equal(await at(1).getAttribute('aria-checked'), 'true');
});

test('the pill of a picker stays round and inside its row', async () => {
  const page = await open(`<motion-picker id="p" value="a" style="width:360px"></motion-picker>`, { script: `p.options = ['a','b','c'];`, level: 'high' });
  await press(page, page.locator('#p').getByRole('radio').nth(2));
  const seen = await page.evaluate(async () => {
    const all = [];
    for (let i = 0; i < 40; i++) {
      await new Promise(requestAnimationFrame);
      const pill = p.shadowRoot.querySelector('.pill').getBoundingClientRect(), row = p.shadowRoot.querySelector('.picker').getBoundingClientRect();
      all.push([pill.left - row.left, row.right - pill.right, pill.width - pill.height]);
    }
    return all;
  });
  for (const [start, end, longer] of seen) assert.ok(start > -.5 && end > -.5 && longer > -1, `${start} ${end} ${longer}`);
});

test('a navigation bar reports a change, a second press and lets links go', async () => {
  const page = await open(`<motion-navigation-bar id="n" value="home"><motion-nav-item value="home" label="Home" icon="home"></motion-nav-item><motion-nav-item value="map" label="Map" icon="map"></motion-nav-item><motion-nav-item value="off" label="Link" icon="link" href="#there"></motion-nav-item></motion-navigation-bar>`,
    { script: `${listen(['n'])}n.addEventListener('reselect', event => log.push('again ' + event.detail.value))` });
  const tab = name => page.locator('#n').getByRole(name === 'Link' ? 'link' : 'button', { name });
  await press(page, tab('Map'));
  await press(page, tab('Map'));
  await press(page, tab('Link'));
  assert.deepEqual(await page.evaluate(() => log), ['map', 'again map', 'off']);
  assert.equal(await page.evaluate(() => location.hash), '#there');
  assert.equal(await tab('Link').getAttribute('aria-current'), 'page');
});

test('a navigation bar turns into a toolbar and back', async () => {
  const page = await open(`<motion-navigation-bar id="n" value="a"><motion-nav-item value="a" label="A" icon="home"></motion-nav-item><motion-nav-item value="b" label="B" icon="map"></motion-nav-item><button slot="toolbar" id="x">Delete</button></motion-navigation-bar>`);
  assert.equal(await page.locator('#x').isVisible(), false);
  await page.evaluate(() => n.toggleAttribute('toolbar', true));
  await page.waitForTimeout(500);
  assert.equal(await page.locator('#x').isVisible(), true);
  await page.evaluate(() => n.toggleAttribute('toolbar', false));
  await page.waitForTimeout(600);
  await press(page, page.locator('#n').getByRole('button', { name: 'B' }));
  assert.equal(await page.evaluate(() => n.value), 'b');
});

test('a rail opens to show labels beside its icons', async () => {
  const page = await open(`<motion-navigation-rail id="n" value="a" style="height:500px"><motion-nav-item value="a" label="Home" icon="home"></motion-nav-item><motion-nav-item value="b" label="Map" icon="map"></motion-nav-item></motion-navigation-rail>`);
  const width = () => page.evaluate(() => n.shadowRoot.querySelector('.rail').offsetWidth);
  const small = await width();
  await page.evaluate(() => { n.expanded = true; });
  await page.waitForTimeout(700);
  assert.ok(await width() > small + 100);
  await press(page, page.locator('#n').getByRole('button', { name: 'Map' }));
  assert.equal(await page.evaluate(() => n.value), 'b');
});

test('a floating rail names only its current place, and fits the name', async () => {
  const page = await open(`<motion-navigation-rail id="n" floating value="a" style="height:500px"><motion-nav-item value="a" label="Home" icon="home"></motion-nav-item><motion-nav-item value="b" label="Components" icon="map"></motion-nav-item></motion-navigation-rail>`);
  const items = () => page.evaluate(() => [...n.shadowRoot.querySelectorAll('.row > .item')].map(item => ({ height: item.offsetHeight, name: item.querySelector('.widest').offsetWidth, shown: getComputedStyle(item.querySelector('.text')).opacity })));
  await page.waitForTimeout(700);
  assert.deepEqual((await items()).map(({ height, shown }) => [height, shown]), [[96, '1'], [64, '0']]);
  await press(page, page.locator('#n').getByRole('button', { name: 'Components' }));
  await page.waitForTimeout(900);
  assert.deepEqual((await items()).map(({ height, shown }) => [height, shown]), [[64, '0'], [96, '1']]);
  assert.ok((await items()).every(({ name }) => name <= 57));
});

for (const rtl of [false, true]) test(`a switch flips by press and by drag${rtl ? ', right to left' : ''}`, async () => {
  const page = await open('<form id="f"><motion-switch id="s" name="on"></motion-switch></form>', { rtl, script: `s.addEventListener('change', () => log.push(s.checked))` });
  const button = page.locator('#s').getByRole('switch');
  await press(page, button);
  await page.waitForTimeout(400);
  await drag(page, button, rtl ? [.2, .5] : [.8, .5], rtl ? [.9, .5] : [.1, .5]);
  await page.waitForTimeout(50);
  assert.deepEqual(await page.evaluate(() => [...log, new FormData(f).get('on')]), [true, false, null]);
});

test('a text field types, clears, hides, reports an error and resets', async () => {
  const page = await open(`<form id="f"><motion-text-field id="t" name="mail" label="Email" value="a" clearable typing="pop"></motion-text-field><motion-text-field id="u" label="Password" secret></motion-text-field></form>`, { script: listen(['t']) });
  await press(page, page.locator('#t'));
  await page.keyboard.press('End');
  await page.keyboard.type('bc');
  assert.equal(await page.evaluate(() => new FormData(f).get('mail')), 'abc');
  await press(page, page.locator('#t').getByRole('button', { name: 'Clear' }));
  assert.equal(await page.evaluate(() => t.value), '');
  await page.evaluate(() => { t.error = 'Wrong'; });
  assert.equal(await page.evaluate(() => t.checkValidity()), false);
  assert.equal(await page.locator('#t').getByRole('status').textContent(), 'Wrong');
  await page.evaluate(() => { t.error = null; f.reset(); });
  assert.deepEqual(await page.evaluate(() => [t.value, t.checkValidity()]), ['a', true]);
  assert.equal(await page.evaluate(() => u.input.type), 'password');
  await press(page, page.locator('#u').getByRole('button', { name: 'Show' }));
  assert.equal(await page.evaluate(() => u.input.type), 'text');
  assert.deepEqual(page.errors, []);
});

test('a field keeps its inner button concentric as it rounds', async () => {
  const page = await open(`<motion-text-field id="t" label="Email" value="abc" clearable></motion-text-field>`);
  await press(page, page.locator('#t'));
  await page.waitForTimeout(900);
  const [field, inner, gap] = await page.evaluate(() => {
    const field = t.shadowRoot.querySelector('.field'), button = t.shadowRoot.querySelector('.clear');
    return [parseFloat(getComputedStyle(field).borderTopRightRadius), parseFloat(getComputedStyle(button).borderTopRightRadius), field.getBoundingClientRect().right - button.getBoundingClientRect().right];
  });
  assert.ok(Math.abs(field - gap - inner) < .6, `${field} - ${gap} = ${inner}`);
});

test('a code field completes once, and clears its failure on the next digit', async () => {
  const page = await open('<motion-code-field id="c" length="4"></motion-code-field>', { script: `c.addEventListener('complete', event => log.push(event.detail.value))` });
  await page.locator('#c').click();
  await page.keyboard.type('12x34');
  assert.deepEqual(await page.evaluate(() => log), ['1234']);
  await page.evaluate(() => { c.failed = true; });
  await page.keyboard.press('Backspace');
  assert.deepEqual(await page.evaluate(() => [c.failed, c.value]), [false, '123']);
});

test('a fixed bar is centred, and five tabs fit a small phone', async () => {
  const tabs = [['Home', 'home'], ['Foundations', 'map'], ['Styles', 'palette'], ['Components', 'widgets'], ['Develop', 'code']];
  const page = await open(`<motion-navigation-bar fixed id="n" value="Components">${tabs.map(([label, icon]) => `<motion-nav-item value="${label}" label="${label}" icon="${icon}"></motion-nav-item>`).join('')}</motion-navigation-bar>`);
  for (const width of [360, 412]) {
    await page.setViewportSize({ width, height: 700 });
    await page.waitForTimeout(500);
    const [left, right, spare] = await page.evaluate(() => { const view = n.shadowRoot.querySelector('.viewport'), box = view.getBoundingClientRect(); return [box.left, innerWidth - box.right, view.clientWidth - view.scrollWidth]; });
    assert.ok(Math.abs(left - right) < 1, `centred at ${width}: ${left} and ${right}`);
    assert.equal(spare, 0, `fits at ${width}`);
  }
});

test('Simple docks the bar to the edges, with a name under every icon', async () => {
  const page = await open(`<motion-navigation-bar fixed id="n" value="map" style="--motion-visual-style: simple"><motion-nav-item value="home" label="Home" icon="home"></motion-nav-item><motion-nav-item value="map" label="Map" icon="map"></motion-nav-item></motion-navigation-bar>`);
  await page.waitForTimeout(500);
  const [bar, page_, names, below] = await page.evaluate(() => {
    const root = n.shadowRoot, box = root.querySelector('.bar').getBoundingClientRect(), items = [...root.querySelectorAll('.row > .item')];
    return [[box.left, box.right, box.bottom], [innerWidth, innerHeight], items.map(item => item.querySelector('.text').getBoundingClientRect().width > 10), items.every(item => { const middle = part => { const box = item.querySelector(part).getBoundingClientRect(); return box.top + box.height / 2; }; return middle('.text') - middle('.symbol') > 20; })];
  });
  assert.deepEqual(bar, [0, ...page_]);
  assert.deepEqual(names, [true, true]);
  assert.ok(below);
});
