// Serves the repository and opens small pages in Chromium. `CHROMIUM` can name the browser to use.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { after } from 'node:test';
import { chromium } from 'playwright-core';

const root = path.resolve(import.meta.dirname, '..');
const types = { '.js': 'text/javascript', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.css': 'text/css' };
const pages = new Map();
const server = http.createServer((request, response) => {
  const url = decodeURIComponent(request.url.split('?')[0]);
  if (pages.has(url)) return response.writeHead(200, { 'content-type': 'text/html;charset=utf-8' }).end(pages.get(url));
  fs.readFile(path.join(root, path.normalize(url)), (error, data) => {
    if (error) return response.writeHead(404).end();
    response.writeHead(200, { 'content-type': types[path.extname(url)] ?? 'application/octet-stream' }).end(data);
  });
});
await new Promise(ready => server.listen(0, '127.0.0.1', ready));
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
after(async () => { await browser.close(); server.close(); });

/** Opens `body` in a page where everything the package exports is on `window`. */
export async function open(body, { script = '', rtl = false, level = 'medium', width = 420, height = 720, touch = false } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch });
  const page = await context.newPage();
  page.errors = [];
  page.on('pageerror', error => page.errors.push(error.stack));
  const url = `/${pages.size}.html`;
  pages.set(url, `<!doctype html><meta charset="utf-8"><html dir="${rtl ? 'rtl' : 'ltr'}"><body style="margin:20px;--motion-level:${level}">${body}
    <script type="module">import * as M from '/src/index.js'; Object.assign(window, M); window.log = []; ${script}; window.ready = true;</script>`);
  await page.goto(`http://127.0.0.1:${server.address().port}${url}`);
  await page.waitForFunction(() => window.ready);
  await page.evaluate(() => document.fonts.ready);
  return page;
}
/** A real mouse press on the middle of an element, or on a point of it. */
export async function press(page, locator, { hold = 40, x = .5, y = .5 } = {}) {
  const box = await locator.boundingBox();
  await page.mouse.move(box.x + box.width * x, box.y + box.height * y, { steps: 3 });
  await page.mouse.down();
  await page.waitForTimeout(hold);
  await page.mouse.up();
}
export async function drag(page, locator, from, to) {
  const box = await locator.boundingBox();
  const at = ([x, y]) => [box.x + box.width * x, box.y + box.height * y];
  await page.mouse.move(...at(from));
  await page.mouse.down();
  await page.mouse.move(...at(to), { steps: 12 });
  await page.waitForTimeout(40);
  await page.mouse.up();
}
