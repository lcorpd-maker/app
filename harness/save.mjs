#!/usr/bin/env node
// З-051 (11.12): «Виправити рейс» → «Зберегти зміни»: кнопка під час збереження, підтвердження після, помилки, хрестик.
// CASES=saving,ok,conflict-auto,conflict-same,conflict-link,err,x WIDTHS=1440,390 THEMES=light,dark node harness/save.mjs · знімки — harness/out/save_*.png (вигадані дані)
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), out = join(root, 'harness', 'out');
const FX = JSON.parse(await readFile(join(root, 'harness', 'fixtures.json'), 'utf8'));
const SIZES = { 390: 844, 1280: 600, 1440: 790, 1536: 730, 1920: 950 };
const trip = process.env.TRIP || '1101-101', widths = (process.env.WIDTHS || '1440').split(',').map(Number), themes = (process.env.THEMES || 'light').split(',');
const role = process.env.ROLE || 'логіст';
const M = 'https://maps.google.com/?q=';
const STATES = {
  bad: { state: 'bad', label: '3 простріли треку в Польщі', sub: 'перевірено до 11.12 13:20 (час київський) · під час рейсу — кожні 1,5 год', n: 3, live: true, more: 1,
    ev: [{ when: '11.12 10:31', what: 'розрив 10 хв, 8,4 км без точок', map: M + '50.06,19.94' }, { when: '10.12 09:12', what: 'стрибок 2,5 км туди й назад, 12 хв', map: M + '51.1,17.0' }] },
  ok: { state: 'ok', label: 'простріли й розриви в Польщі не знайдено', sub: 'перевірено до 11.12 13:20 (час київський) · під час рейсу — кожні 1,5 год', n: 0, ev: [], live: true },
  ask: { state: 'ask', label: 'ще не перевірено', again: true },
  none: { state: 'none', label: 'у треку рейсу немає точок у Польщі', sub: 'перевірено до 02.12 00:00', again: true },
  off: { state: 'off', label: 'машина не підключена до Freetrack' } };

const cases = (process.env.CASES || 'saving,ok,conflict-auto,conflict-same,conflict-link,err,valid,x').split(',');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = await new Promise(res => { const s = createServer(async (q, r) => { const p = decodeURIComponent(q.url.split('?')[0]);
  try { const b = await readFile(join(root, p === '/' ? 'index.html' : p.slice(1))); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'text/html' }); r.end(b); } catch { r.writeHead(404); r.end(); } })
  .listen(0, '127.0.0.1', () => res({ url: 'http://127.0.0.1:' + s.address().port, close: () => s.close() })); });
await mkdir(out, { recursive: true });
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}); let errs = 0;
for (const theme of themes) for (const w of widths) for (const cs of cases) {
  const ctx = await browser.newContext({ viewport: { width: w, height: SIZES[w] || 800 }, serviceWorkers: 'block' });
  await ctx.addInitScript(t => { try { localStorage.setItem('theme', t); localStorage.setItem('navhint_v47', '1'); const o = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return /^news|^tour/i.test(k) ? '1' : o.call(this, k); }; } catch (e) {} }, theme);
  const R = FX.roles[role], rows = (R['list:Рейси'] || { rows: [] }).rows, cols = (R['list:Рейси'] || {}).columns || [];
  const row0 = Object.assign({}, rows.find(x => String(x['Рейс ID']) === trip) || {}, { _h: 'h1' });
  const saves = [];
  const ans = d => {
    if (d.action === 'login.code' || d.action === 'me') return Object.assign({ token: 'mock' }, R.me, { sheets: (R.me.sheets || []).length ? R.me.sheets : [{ name: 'Рейси', columns: cols }] });
    if (d.action === 'batch') return { ok: true, results: (d.calls || []).map(ans) };
    if (d.action === 'save') { saves.push(d);
      if (cs === 'err') return { ok: false, error: 'Зараз хтось інший зберігає дані — спробуйте ще раз за кілька секунд', code: 'busy' };
      if ((cs === 'conflict-auto' || cs === 'conflict-same' || cs === 'conflict-link') && d.ifHash === 'h1') return { ok: false, code: 'conflict', error: 'змінив хтось інший', current: Object.assign({}, row0, cs === 'conflict-auto' ? { 'Напрям': 'імпорт' } : cs === 'conflict-link' ? { 'Фрахт': 7777 } : { 'Вантаж': 'інший вантаж' }, { _h: 'h2' }) };
      return { ok: true, saved: true, created: false, row: Object.assign({}, row0, d.row) }; }
    if (d.action === 'trip.status') return { trip: null };
    if (d.action === 'tripdoc') return { ok: true, trip: { id: trip }, list: [], kinds: [], addr: {}, need: [] };
    if (d.action === 'list' && d.sheet === 'Рейси' && d.filter && d.filter['Рейс ID'] === trip) return { ok: true, columns: cols, rows: [row0] };
    if (d.action === 'list' && d.filter && d.sheet !== 'Рейси') return { ok: true, columns: [], rows: [] };
    return R[d.action === 'list' ? 'list:' + d.sheet : d.action] || (d.action === 'list' ? { ok: true, rows: [] } : { ok: true }); };
  await ctx.route(/script\.google\.com/, async rt => { let d = {}; try { d = JSON.parse(rt.request().postData() || '{}'); } catch (e) {}
    if (d.action === 'save') await new Promise(r => setTimeout(r, 1500));
    rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(ans(d)) }); });
  const page = await ctx.newPage(); const E = []; page.on('pageerror', e => E.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) E.push('console: ' + m.text().slice(0, 300)); });
  await page.goto(srv.url + '/', { waitUntil: 'domcontentloaded' }); await page.fill('#code', '1234567890'); await page.press('#code', 'Enter');
  await page.waitForFunction(() => !!document.body.dataset.role); await page.waitForTimeout(800);
  await page.evaluate(id => { const a = document.createElement('a'); a.dataset.trip = id; a.href = '#'; document.body.appendChild(a); a.click(); a.remove(); }, trip);
  await page.waitForSelector('#tripEdit:not([disabled])', { timeout: 8000 });
  await page.click('#tripEdit'); await page.waitForSelector('.tfsheet');
  const shot = async n => { const f = join(out, ['save', cs, n, w, theme].join('_') + '.png'); await page.screenshot({ path: f }); console.log(f); };
  if (cs === 'x') { await shot('open'); await page.click('.tfsheet > .dlg-x'); await page.waitForTimeout(300); if (await page.$('.tfsheet')) E.push('хрестик не закрив вікно'); await shot('closed'); }
  else {
    if (cs !== 'valid') await page.selectOption('[data-c="Оплата"]', 'безгот');
    await page.fill('[data-c="Вантаж"]', 'брезент у контейнері 40');
    if (cs === 'valid') await page.fill('#tfWt', 'багато');   // помилка заповнення: раніше тут чекали порожню «Оплату», але в зразку вона вже є
    await page.click('.tfsheet [data-a="1"]'); await page.waitForTimeout(400);
    const lbl = await page.textContent('.tfsheet [data-a="1"]'); if (cs !== 'valid' && !/Зберігаю/.test(lbl)) E.push('кнопка під час збереження: ' + lbl);
    if (cs === 'saving') await shot('during');
    await page.waitForTimeout(cs.startsWith('conflict-auto') ? 3600 : 1800);
    if (cs === 'saving' || cs === 'ok' || cs === 'conflict-auto') { if (await page.$('.tfsheet')) E.push('вікно не закрилось'); const t = await page.textContent('#toast'); if (!/збережено/.test(t || '') || await page.$eval('#toast', x => x.hidden)) E.push('немає підтвердження: ' + t); }
    if (cs === 'conflict-auto' && !(saves.length === 2 && saves[1].ifHash === 'h2' && !('Напрям' in saves[1].row))) E.push('автоповтор неправильний: ' + JSON.stringify(saves.map(s => [s.ifHash, Object.keys(s.row)])));
    if (cs === 'err' || cs === 'conflict-same' || cs === 'conflict-link' || cs === 'valid') { const m = await page.textContent('#tfMsg'); if (cs !== 'valid' && !/Не збережено/.test(m)) E.push('немає помилки: ' + m);
      const vis = await page.$eval('#tfMsg', el => { const r = el.getBoundingClientRect(), b = el.closest('.tfsheet').getBoundingClientRect(); const k = el.closest('.tfsheet').querySelector('.ask-btns').getBoundingClientRect(); return r.height > 0 && r.top >= b.top && r.bottom <= Math.min(b.bottom, innerHeight) && r.top >= k.top; }); if (!vis) E.push('помилка поза екраном'); }
    await shot('after');
  }
  const hs = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth); if (hs) E.push('горизонтальна прокрутка');
  console.log(cs, w, theme, E.length ? 'ПОМИЛКИ: ' + E.join('; ') : 'ok'); errs += E.length; await ctx.close();
}
await browser.close(); srv.close(); process.exit(errs ? 1 : 0);
