import test from 'node:test';
import assert from 'node:assert/strict';
import { drag, open, press } from './harness.mjs';

const wait = (page, ms = 800) => page.waitForTimeout(ms);

test('text says its new value at once, whatever it looks like', async () => {
  const page = await open('<motion-text id="a">12 min</motion-text><motion-text id="b" kind="flap">08:41</motion-text><motion-text id="c" kind="arrive">Your bus is here</motion-text>');
  await wait(page);
  await page.evaluate(() => { a.textContent = '9 min'; b.textContent = '19:05'; c.textContent = 'It left'; });
  await wait(page);
  const seen = await page.evaluate(() => [a, b, c].map(text => { const show = text.shadowRoot.querySelector('.show'); return [show.textContent, show.getAttribute('aria-hidden')]; }));
  assert.deepEqual(seen, [['9 min', 'true'], ['19:05', 'true'], ['It left', 'true']]);
});

test('text shrinks to the room it has, and grows back', async () => {
  const page = await open('<div id="room" style="width:120px"><motion-text id="t" fit style="font-size:30px">Petah Tikva Central</motion-text></div>');
  await wait(page, 200);
  const look = () => page.evaluate(() => { const span = t.shadowRoot.querySelector('.show > span'); return [span.getBoundingClientRect().width, parseFloat(getComputedStyle(span).fontSize)]; });
  const [wide, size] = await look();
  assert.ok(wide <= 121 && size < 30, `${wide}px at ${size}`);
  await page.evaluate(() => { room.style.width = '400px'; });
  await wait(page, 200);
  assert.equal((await look())[1], 30);
});

test('a swap leaves only its new content', async () => {
  const page = await open('<motion-swap id="s" kind="blur"><b>One</b></motion-swap>');
  await page.evaluate(() => { s.innerHTML = '<b>Two</b>'; });
  await wait(page, 60);
  assert.equal(await page.evaluate(() => s.children.length), 2);
  await page.evaluate(() => { s.innerHTML = '<b>Three</b>'; });
  await wait(page);
  assert.equal(await page.evaluate(() => s.innerHTML), '<b>Three</b>');
});

test('a pile holds the cards under it still until it opens', async () => {
  const page = await open(`<motion-card-pile id="p">${'<div style="height:60px;background:#ddd">x</div>'.repeat(4)}</motion-card-pile>`);
  assert.deepEqual(await page.evaluate(() => [p.offsetHeight, p.children[1].inert]), [80, true]);
  await page.evaluate(() => { p.expanded = true; });
  await wait(page, 1200);
  assert.deepEqual(await page.evaluate(() => [p.offsetHeight, p.children[1].inert, p.children[3].getBoundingClientRect().top - p.getBoundingClientRect().top]), [264, false, 204]);
});

test('touch effects return to nothing and can be taken off', async () => {
  const page = await open('<div id="card" style="width:200px;height:120px;background:#ddd">x</div>', { script: 'window.stops = [motionStretch(card)]' });
  const box = page.locator('#card');
  await drag(page, box, [.5, .5], [.9, .5]);
  assert.notEqual(await page.evaluate(() => card.style.transform), '');
  await wait(page, 1500);
  assert.equal(await page.evaluate(() => card.style.transform), '');
  await page.evaluate(() => { stops.forEach(stop => stop()); motionBurst(card); motionSplash(card); });
  await wait(page, 2300);
  assert.equal(await page.evaluate(() => document.querySelectorAll('canvas').length), 0);
});

test('nothing moves at the None level', async () => {
  const page = await open('<div id="card" data-motion-wave>x</div><motion-landing id="l"><div>Paid</div></motion-landing>', { level: 'none', script: `l.addEventListener('land', () => log.push('land'))` });
  assert.deepEqual(await page.evaluate(() => { motionBurst(card); motionWave({ x: 0, y: 0 }); motionPop(card); motionShake(card); motionArrive(card); l.land(); return [document.getAnimations().length, document.querySelectorAll('canvas').length, log.join()]; }), [0, 0, 'land']);
});

test('one element becomes another in the page and folds back', async () => {
  const page = await open('<div id="card" style="padding:20px;background:#ddd;border-radius:20px">Card</div><motion-morph id="m" for="card"><button id="in">Inside</button></motion-morph>', { script: `for (const type of ['open', 'close', 'closed']) m.addEventListener(type, () => log.push(type))` });
  await press(page, page.locator('#card'));
  await wait(page, 1000);
  assert.ok(await page.locator('#in').isVisible());
  assert.equal(await page.evaluate(() => m.style.width + m.shadowRoot.querySelector('.shell').style.cssText), '');
  await page.locator('#in').focus(); await page.keyboard.press('Escape');
  await wait(page, 1000);
  assert.deepEqual(await page.evaluate(() => [log, getComputedStyle(card).opacity, m.offsetHeight]), [['open', 'close', 'closed'], '1', 0]);
});

test('a popup opens from its button, holds anything, and closes outside', async () => {
  const page = await open('<motion-button id="b" label="Details" height="48"></motion-button><motion-popup id="o" for="b"><input id="field"></motion-popup>');
  await press(page, page.locator('#b')); await wait(page);
  await page.locator('#field').fill('hello');
  assert.equal(await page.evaluate(() => b.getAttribute('aria-expanded')), 'true');
  await page.mouse.click(400, 700); await wait(page);
  assert.deepEqual(await page.evaluate(() => [o.open, b.getAttribute('aria-expanded')]), [false, 'false']);
});

test('a popup opened from an element folds back into it', async () => {
  const page = await open('<motion-button id="b" label="Details" height="48"></motion-button><motion-popup id="o"><p>Words</p></motion-popup>', { script: `for (const type of ['open', 'close', 'closed']) o.addEventListener(type, () => log.push(type)); b.addEventListener('click', () => o.showFrom(b))` });
  for (let i = 0; i < 2; i++) {
    await press(page, page.locator('#b')); await wait(page);
    await page.keyboard.press('Escape'); await wait(page);
  }
  assert.deepEqual(await page.evaluate(() => log), ['open', 'close', 'closed', 'open', 'close', 'closed']);
});

test('an inline panel takes its own height and gives it back', async () => {
  const page = await open('<motion-inline-panel id="i"><div style="height:100px"></div></motion-inline-panel><p id="below">Below</p>');
  const closed = await page.evaluate(() => i.offsetHeight);
  await page.evaluate(() => { i.expanded = true; }); await wait(page);
  assert.deepEqual([closed, await page.evaluate(() => i.offsetHeight)], [0, 132]);
  await page.evaluate(() => { i.expanded = false; }); await wait(page);
  assert.equal(await page.evaluate(() => i.offsetHeight), 0);
});

test('a clearable choice can be put back', async () => {
  const page = await open('<motion-button-group clearable id="g"><motion-button label="Bus"></motion-button><motion-button label="Train"></motion-button></motion-button-group>');
  const chosen = () => page.evaluate(() => [...g.children].filter(button => button.selected).map(button => button.label));
  await press(page, page.locator('motion-button').first()); assert.deepEqual(await chosen(), ['Bus']);
  await press(page, page.locator('motion-button').first()); assert.deepEqual(await chosen(), []);
});
