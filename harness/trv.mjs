#!/usr/bin/env node
// Знімки «Виїздів» бухгалтера — лист поїздки від стоянки до стоянки (З-047, 11.12): WIDTHS=1440,390 THEMES=light,dark node harness/trv.mjs
// Штучний сервер (fixtures.json, вигадані дані): поїздка з двома водіями (розрахунок і наказ) і поїздка, що ще триває. Знімки — harness/out/trv_*.png.
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), out = join(root, 'harness', 'out');
const FX = JSON.parse(await readFile(join(root, 'harness', 'fixtures.json'), 'utf8'));
const SIZES = { 390: 844, 1280: 600, 1440: 790, 1536: 730, 1920: 950 };
const widths = (process.env.WIDTHS || '1440').split(',').map(Number), themes = (process.env.THEMES || 'light').split(',');
const role = 'бухгалтер';
const M = 'https://maps.google.com/?q=';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = await new Promise(res => { const s = createServer(async (q, r) => { const p = decodeURIComponent(q.url.split('?')[0]);
  try { const b = await readFile(join(root, p === '/' ? 'index.html' : p.slice(1))); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'text/html' }); r.end(b); } catch { r.writeHead(404); r.end(); } })
  .listen(0, '127.0.0.1', () => res({ url: 'http://127.0.0.1:' + s.address().port, close: () => s.close() })); });
await mkdir(out, { recursive: true });
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}); let errs = 0;
const VIEWS = process.env.ONLY === 'rows' ? [['rows', 0, 'rows']]   /* правка рядків: усі поля видно без гортання вбік (З-138, п. 10) */ : process.env.ONLY ? [['gps-fuel', 0, 'fuel']] : [['two-fuel', 0, 'fuel'], ['two-adv', 0, 'adv'], ['two-ord', 0, 'ord'], ['two-ord2', 0, 'ord', 1], ['open', 1, 'fuel'], ['gps-fuel', 0, 'fuel']];   // gps-fuel — З-039 (12.12): заправки з датчика
for (const theme of themes) for (const w of widths) for (const [nm, k, view, pi] of VIEWS) {
  const ctx = await browser.newContext({ viewport: { width: w, height: SIZES[w] || 800 }, serviceWorkers: 'block' });
  await ctx.addInitScript(t => { try { localStorage.setItem('theme', t); localStorage.setItem('navhint_v47', '1'); const o = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return /^news|^tour/i.test(k) ? '1' : o.call(this, k); }; } catch (e) {} }, theme);
  const R = JSON.parse(JSON.stringify(FX.roles[role]));
  if (nm === 'two-adv' || nm === 'rows') { const x = (R['trv.list'].trips2 || []).find(x => (x.parts || []).length > 1); if (x) x.status = 'todo'; }   // правки дат — лише в чернетці
  if (nm === 'gps-fuel') { const x = (R['trv.list'].trips2 || []).find(x => (x.parts || []).length > 1); if (x) x.fuel = { days: [[x.from, 604], [x.to || x.from, 418]], rf: 1022, dr: 0, use: 900, f0: 180, f1: 247, n: 5, of: 6 }; }   // вигадані літри датчика
  const saves = []; const ans = d => { if (d.action === 'trv.save') saves.push(d);
    if (d.action === 'login.code' || d.action === 'me') return Object.assign({ token: 'mock' }, R.me);
    if (d.action === 'batch') return { ok: true, results: (d.calls || []).map(ans) };
    return R[d.action === 'list' ? 'list:' + d.sheet : d.action] || (d.action === 'list' ? { ok: true, rows: [] } : { ok: true }); };
  await ctx.route(/script\.google\.com/, rt => { let d = {}; try { d = JSON.parse(rt.request().postData() || '{}'); } catch (e) {} rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(ans(d)) }); });
  const page = await ctx.newPage(); const E = []; page.on('pageerror', e => E.push(e.message)); page.on('console', m => { if (m.type() === 'error') E.push('console: ' + m.text().slice(0, 300)); });
  await page.goto(srv.url + '/', { waitUntil: 'domcontentloaded' }); await page.fill('#code', '1234567890'); await page.press('#code', 'Enter');
  await page.waitForFunction(() => !!document.body.dataset.role); await page.waitForTimeout(800);
  await page.evaluate(() => { location.hash = '#trv'; }); await page.waitForSelector('#tvR', { timeout: 8000 }).catch(() => E.push('немає #tvR'));
  const T2 = R['trv.list'].trips2 || [], id = (k === 1 ? T2.find(x => x.open) : T2.find(x => (x.parts || []).length > 1) || {}).id;
  if (!(await page.$('[data-tvx="' + id + '"]'))) await page.click('[data-tvt="sug"]').catch(() => {});
  await page.click('[data-tvx="' + id + '"]').catch(() => E.push('немає ' + id));
  if (nm === 'rows') await page.waitForSelector('[data-tvv="rows"]').catch(() => E.push('немає «Виправити»'));
  if (view !== 'fuel') await page.click('[data-tvv="' + view + '"]');
  if (pi) await page.click('[data-tvpi="' + pi + '"]').catch(() => E.push('немає чипа водія'));
  await page.waitForTimeout(300);
  await page.evaluate(() => { const t = document.getElementById('tvR'); if (t) t.scrollIntoView({ block: 'start' }); });
  const hs = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth); if (hs) E.push('горизонтальна прокрутка');
  if (nm === 'rows') E.push(...await page.evaluate(() => { const box = document.querySelector('.tv-ed'); if (!box) return ['немає рядків']; const r = box.getBoundingClientRect(), bad = [];
    box.querySelectorAll('input, select, button').forEach(e => { const q = e.getBoundingClientRect(); if (q.right > r.right + 1 || q.left < r.left - 1 || q.right > innerWidth) bad.push('за краєм: ' + (e.dataset.tvk || e.title)); });
    for (let p = box; p; p = p.parentElement) if (p.scrollWidth > p.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(p).overflowX)) bad.push('гортання вбік: ' + (p.className || p.id));
    if (!box.querySelector('[data-tvk="km"]')) bad.push('немає «Км»'); return bad.concat([]); }));
  if (nm === 'rows') { const n = await page.$$eval('.tv-rw', x => x.length), g = async () => { if (!await page.$('.tv-rw')) await page.click('[data-tvv="rows"]'); };   // правка «Км» і новий рядок
    await page.fill('[data-tvi="0"][data-tvk="km"]', '1200'); await page.press('[data-tvi="0"][data-tvk="km"]', 'Tab'); await page.waitForTimeout(200); if (await page.evaluate(() => document.activeElement.dataset.tvk) !== 'x') E.push('Tab загубив місце');
    await page.fill('[data-tvi="0"][data-tvk="t"]', 'м.Краків'); await page.click('.tv-rw [data-tvins="0"]'); await page.waitForTimeout(200); if (await page.$$eval('.tv-rw', x => x.length) !== n + 1 || await page.inputValue('[data-tvi="0"][data-tvk="t"]') !== 'м.Краків') E.push('натиск на «＋» одразу після вводу загубився'); await page.click('[data-tvdel="1"]'); await page.waitForTimeout(100); await g(); if (await page.inputValue('[data-tvi="0"][data-tvk="km"]') !== '1200' || !await page.$('#tvEdSave')) E.push('«Км» не записався');
    await page.click('.tv-rw [data-tvins="0"]'); await page.waitForTimeout(150); if (await page.$$eval('.tv-rw', x => x.length) !== n + 1 || !await page.$('.tf-km .tv-q')) E.push('новий рядок: немає або порожній «Км» не позначено'); await page.click('[data-tvdel="1"]'); await page.waitForTimeout(150); await page.click('#toast .btn'); if (await page.$$eval('.tv-rw', x => x.length) !== n + 1) E.push('«Повернути» не повернуло рядок'); await page.click('[data-tvdel="1"]'); await page.waitForTimeout(100); await page.evaluate(() => { document.querySelector('#toast').hidden = true; }); }
  if (nm === 'rows') { await page.fill('[data-tvi="1"][data-tvk="km"]', ''); await page.evaluate(() => { const e = document.querySelector('[data-tvi="1"][data-tvk="km"]'); e.dispatchEvent(new Event('change')); document.querySelector('#tvPrint').disabled = false; document.querySelector('#tvPrint').click(); }); await page.waitForTimeout(200); if (!/Спершу/.test(await page.textContent('#toast'))) E.push('друк обійшов перевірку «немає км»'); await page.fill('[data-tvi="1"][data-tvk="km"]', '1390'); await page.press('[data-tvi="1"][data-tvk="km"]', 'Tab'); await page.waitForTimeout(150); await page.evaluate(() => { document.querySelector('#toast').hidden = true; });
    if (w === 1440) { await page.click('.tv-chk [data-tvv="adv"]'); await page.waitForTimeout(900); if (saves.length !== 1 || !saves[0].L || String(saves[0].L[0].km) !== '1200' || !await page.$('.tv-xsrc')) E.push('перехід у «Дні» не зберіг рядки: ' + JSON.stringify(saves).slice(0, 200)); await page.click('[data-tvv="fuel"]'); await page.waitForTimeout(200); await page.click('[data-tvv="rows"]'); await page.waitForTimeout(200);
      await page.selectOption('[data-tvi="0"][data-tvk="x"]', await page.inputValue('[data-tvi="0"][data-tvk="x"]') === 'in' ? 'out' : 'in'); await page.waitForTimeout(200); if (!await page.$('[data-tvi="0"][data-tvk="bd"]') || !/Уточніть дату кордону — рядок 1/.test(await page.textContent('.tv-chk'))) E.push('новий перетин: немає поля дати або нагадування'); } }
  const f = join(out, ['trv', nm, w, theme].join('_') + '.png'); await page.screenshot({ path: f, fullPage: nm === 'gps-fuel' || nm === 'two-adv' || nm === 'rows' });
  console.log(f, E.length ? 'JS: ' + E.join('; ') : ''); errs += E.length; await ctx.close();
}
await browser.close(); srv.close(); process.exit(errs ? 1 : 0);
