#!/usr/bin/env node
// З-096 (29.12): рядок «Нові заявки без рейсу» на головній логіста → список; сам перевіряє пошту й Telegram; картка «Заявки з пошти й Telegram» у «Здоров'ї». Усе вигадане.
// WIDTHS=1536,390 THEMES=light,dark node harness/order-home.mjs · знімки — harness/out/ordh_*.png
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), out = join(root, 'harness', 'out'), FX = JSON.parse(await readFile(join(root, 'harness', 'fixtures.json'), 'utf8'));
const SIZES = { 390: 844, 1280: 600, 1440: 790, 1536: 730 }, widths = (process.env.WIDTHS || '1536,390').split(',').map(Number), themes = (process.env.THEMES || 'light').split(',');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = await new Promise(res => { const s = createServer(async (q, r) => { const p = decodeURIComponent(q.url.split('?')[0]); try { const b = await readFile(join(root, p === '/' ? 'index.html' : p.slice(1))); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'text/html' }); r.end(b); } catch { r.writeHead(404); r.end(); } }).listen(0, '127.0.0.1', () => res({ url: 'http://127.0.0.1:' + s.address().port, close: () => s.close() })); });
await mkdir(out, { recursive: true });
const at = new Date(Date.now() - 6e5).toISOString(), C = x => JSON.parse(JSON.stringify(x)); let bad = 0;
const TG = { ok: true, set: true, on: true, bot: '@zrazok_bot', err: '', last: { at, read: 1 }, ai: true, chats: [{ id: '111', name: 'Тест Логіст' }], ask: [{ id: '222', name: 'Новий Чат' }], mail: { on: true, all: false, addr: 'zrazok+zayavka@example.test', last: { at } } };
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
for (const theme of themes) for (const w of widths) for (const role of ['логіст', 'адмін']) for (const state of role === 'адмін' ? ['on', 'off'] : ['on']) {
  const E = [], calls = [], ok = (c, t) => { if (!c) E.push(t); }, R = C(FX.roles[role]), L = R['order.list'];
  if (L) { L.mail = { on: true, addr: 'zrazok+zayavka@example.test', last: { at } }; L.tg = { on: true, last: { at } }; }
  if (role === 'адмін' && state === 'on') R['order.tg'] = TG;
  const ans = d => { calls.push(d); if (d.action === 'login.code' || d.action === 'me') return Object.assign({ token: 'mock' }, R.me); if (d.action === 'batch') return { ok: true, results: d.calls.map(ans) };
    if (d.action === 'order.mail' && d.run) { L.mail.last.at = L.tg.last.at = new Date().toISOString(); L.rows.push(Object.assign({}, L.rows[0], { id: 'OR-4', from: 'Лодзь', to: 'Одеса', src: 'Telegram · Тест Логіст' })); R['home.v2'].orders.n = L.rows.length; return { ok: true, res: { found: 2, read: 2, not: 1, left: 0, fresh: 1 } }; }
    return R[d.action === 'list' ? 'list:' + d.sheet : d.action] || (d.action === 'list' ? { ok: true, columns: [], rows: [] } : { ok: true }); };
  const ctx = await browser.newContext({ viewport: { width: w, height: SIZES[w] || 800 }, serviceWorkers: 'block', deviceScaleFactor: +(process.env.DPR || 1) });
  await ctx.addInitScript(t => { localStorage.setItem('theme', t); localStorage.setItem('navhint_v47', '1'); const o = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return /^news|^tour/i.test(k) ? '1' : o.call(this, k); }; }, theme);
  await ctx.route(/script\.google\.com|api\.lcorp/, rt => { let d = {}; try { d = JSON.parse(rt.request().postData() || '{}'); } catch (e) {} rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(ans(d)) }); });
  const page = await ctx.newPage(); page.on('pageerror', e => E.push('JS: ' + e.message)); const shot = n => page.screenshot({ path: join(out, 'ordh_' + n + '_' + w + '_' + theme + '.png') });
  const wide = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  try {
    await page.goto(srv.url + '/' + (role === 'адмін' ? '#health' : ''), { waitUntil: 'domcontentloaded' }); await page.fill('#code', '1234567890'); await page.press('#code', 'Enter'); await page.waitForFunction(() => !!document.body.dataset.role);
    if (role === 'логіст') {
      await page.waitForSelector('[data-ordopen]'); ok(/^3 · завантаження з \d\d\.\d\d · не прочитано 1/.test(await page.textContent('[data-ordopen]')), 'рядок: ' + await page.textContent('[data-ordopen]')); await shot('home');
      await page.click('[data-ordopen]'); await page.waitForFunction(() => document.querySelectorAll('.ord-list .ord-r').length === 4, null, { timeout: 8000 }); await page.waitForTimeout(400); await shot('list');
      ok(calls.filter(c => c.action === 'order.mail').length === 1, 'давно не перевіряли — перевірила сама, один раз'); ok(/Пошту й Telegram перевірено/.test(await page.textContent('.ord-list')), 'коли перевірено'); ok(await wide() <= 0, 'прокрутка вбік');
      await page.click('.ordsheet [data-a="0"]'); await page.waitForFunction(() => /^4 /.test((document.querySelector('[data-ordopen]') || {}).textContent || ''), null, { timeout: 8000 });
    } else {
      await page.waitForSelector('#hlInbKs', { state: 'attached' }); await page.evaluate(() => document.querySelector('#hlInb').scrollIntoView({ block: 'center' })); await page.waitForTimeout(300); await shot('health-' + state); ok(await wide() <= 0, 'прокрутка вбік');
      if (state === 'on') { ok(await page.$eval('.hl-inb', e => e.open), 'хтось просить дозволу — розгорнуто'); await page.click('[data-tga="222"]'); await page.waitForTimeout(300); ok(calls.some(c => c.action === 'order.tg' && c.set && c.allow === '222'), 'дозвіл чату пішов'); }
      else ok(/ключ бота не вказано/.test(await page.textContent('#hlInb')) && !await page.$('#hlInbT'), 'без ключа Telegram не ввімкнути');
    }
  } catch (e) { E.push(e.message.split('\n')[0]); await shot('err-' + role); }
  console.log((E.length ? '✗ ' : '✓ ') + role + ' ' + state + ' ' + w + ' ' + theme + (E.length ? ' — ' + E.join('; ') : '')); bad += E.length; await ctx.close();
}
await browser.close(); srv.close(); process.exit(bad ? 1 : 0);
