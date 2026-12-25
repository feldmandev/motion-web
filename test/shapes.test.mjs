import test from 'node:test';
import assert from 'node:assert/strict';
import { open } from './harness.mjs';

test('every shape has the same number of points, so any two can morph', async () => {
  const page = await open('');
  const counts = await page.evaluate(() => MOTION_SHAPES.map(name => shapePoints(name).length));
  assert.equal(new Set(counts).size, 1);
  assert.ok(await page.evaluate(() => MOTION_SHAPES.every(name => CSS.supports('clip-path', shapeClip(name)))));
});

test('progress and loading say what they are', async () => {
  const page = await open('<motion-progress value=".4" aria-label="Upload"></motion-progress><motion-loading></motion-loading><motion-shape-fill progress=".2"></motion-shape-fill>');
  const session = await page.context().newCDPSession(page);
  const { nodes } = await session.send('Accessibility.getFullAXTree');
  assert.deepEqual(nodes.filter(node => node.role?.value === 'progressbar').map(node => node.name?.value), ['Upload', 'Loading', '']);
  await page.evaluate(() => { document.querySelector('motion-shape-fill').progress = 1; });
  await page.waitForTimeout(600);
  assert.deepEqual(page.errors, []);
});

test('nothing moves on its own at the None level', async () => {
  const page = await open('<motion-hero-shape id="h"></motion-hero-shape>', { level: 'none' });
  const look = () => page.evaluate(() => h.shadowRoot.querySelector('.shape').style.cssText);
  const before = await look();
  await page.waitForTimeout(400);
  assert.ok(await look() === before);
});

test('what the package exports is typed', async () => {
  const { readFileSync } = await import('node:fs');
  const read = file => readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8');
  const typed = [...read('index.d.ts').matchAll(/from '\.\/(.+?)\.js'/g)].map(([, name]) => read(`${name}.d.ts`)).join('\n');
  const page = await open('');
  const names = await page.evaluate(async () => Object.keys(await import('/src/index.js')));
  assert.deepEqual(names.filter(name => !new RegExp(`export (declare )?(class|const|function|abstract class) ${name}\\b`).test(typed)), []);
});
