// 14.12: «Рейси» (вигляд керівника) і «Кругорейси» в кабінеті логіста — знімки на штучному сервері. Запуск: CHROME=… node harness/logist-shot.mjs [папка]
import { chromium } from 'playwright';
import { readFile, mkdir } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), out = process.argv[2] || join(root, 'harness', 'out');
const FX = JSON.parse(await readFile(join(root, 'harness', 'fixtures.json'), 'utf8')), ROLE = process.env.ROLE || 'логіст', R = FX.roles[ROLE];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = await new Promise(res => { const s = createServer(async (q, r) => { const p = decodeURIComponent(q.url.split('?')[0]);
  try { const b = await readFile(join(root, p === '/' ? 'index.html' : p.slice(1))); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'text/html' }); r.end(b); } catch { r.writeHead(404); r.end(); } })
  .listen(0, '127.0.0.1', () => res({ url: 'http://127.0.0.1:' + s.address().port, close: () => s.close() })); });
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined });
const answer = d => { if (d.action === 'login.code' || d.action === 'me') return Object.assign({ token: 'mock' }, R.me); if (d.action === 'batch') return { ok: true, results: (d.calls || []).map(answer) };
  const k = d.action === 'list' ? 'list:' + d.sheet : d.action; return R[k] || (d.action === 'list' ? { ok: true, rows: [] } : { ok: true }); };
const shots = (process.env.SHOTS || '1536x730:light,1536x730:dark,1280x600:light,1440x790:dark,390x844:light,390x844:dark').split(',');
let bad = 0;
const audit = async (page, sel) => page.evaluate(s => { const de = document.documentElement, o = [];
  document.querySelectorAll(s).forEach(c => { const cr = c.getBoundingClientRect(); c.querySelectorAll('*').forEach(el => { const r = el.getBoundingClientRect(); if (r.width > 1 && (r.right - cr.right > 2 || cr.left - r.left > 2)) o.push((el.className || el.tagName) + ''); }); });
  return { h: Math.max(0, de.scrollWidth - de.clientWidth), over: [...new Set(o)].slice(0, 5), nav: [...document.querySelectorAll('[data-nav]')].map(a => a.dataset.nav) }; }, sel);
for (const s of shots) {
  const [wh, theme] = s.split(':'), [w, h] = wh.split('x').map(Number);
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' });
  await ctx.addInitScript(t => { localStorage.setItem('theme', t); localStorage.setItem('navhint_v47', '1'); ['логіст', 'керівник'].forEach(r => { localStorage.setItem('tour1_' + r, '1'); localStorage.setItem('tour2_' + r, '1'); });
    const o = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return /^news/i.test(k) ? '1' : o.call(this, k); }; }, theme);
  await ctx.route(/script\.google\.com/, r => { let d = {}; try { d = JSON.parse(r.request().postData() || '{}'); } catch (e) {} r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(answer(d)) }); });
  const page = await ctx.newPage(), errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 300)); });
  await page.goto(srv.url + '/', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#code', { state: 'visible' }); await page.fill('#code', '1234567890'); await page.press('#code', 'Enter');
  await page.waitForFunction(() => !!document.body.dataset.role, null, { timeout: 30000 });
  await page.waitForTimeout(800);
  const check = async (name, sel, full) => { await page.waitForTimeout(350); const a = await audit(page, sel);
    const f = join(out, (ROLE === 'логіст' ? name : name.replace('логіст', ROLE)) + '-' + w + '-' + theme + '.png'); await page.screenshot({ path: f, fullPage: !!full });
    const fail = a.h > 0 || a.over.length || errs.length; if (fail) bad++;
    console.log((fail ? '✗ ' : '✓ ') + f.split('/').pop(), JSON.stringify({ hScroll: a.h, over: a.over, errs })); return a; };
  // «Рейси»
  await page.evaluate(() => { const a = document.querySelector('[data-nav="sheet:Рейси"]'); if (a) a.click(); });
  await page.waitForSelector('.tb-r', { timeout: 20000 }).catch(async e => { console.log('ERRS', JSON.stringify(errs), (await page.evaluate(() => (document.querySelector('#view') || document.body).innerText.slice(0, 400)))); throw e; });
  const a = await check('рейси-логіст', '#trips2 .tb-l', w < 760);
  { const g = await page.$$eval('[data-tbgrp]', x => x.length); console.log((g || w < 760 ? '✓' : '✗') + ' групи однакових рейсів на сторінці: ' + g); if (!g && w >= 760) bad++; if (g && w === 1536) { await page.$eval('[data-tbgrp]', e => e.scrollIntoView({ block: 'center' })); await page.waitForTimeout(200); await page.screenshot({ path: join(out, 'рейси-логіст-групи-' + w + '-' + theme + '.png') }); await page.evaluate(() => scrollTo(0, 0)); } }
  if (!a.nav.includes('circ')) { bad++; console.log('✗ «Кругорейси» немає в меню логіста', a.nav); }
  if (await page.$('[data-tbasg]')) { bad++; console.log('✗ у логіста є «Доручити логісту»'); }
  await page.click('.tb-r'); await page.waitForSelector('.tb-p');
  await check('рейси-логіст-панель', '#trips2 .tb-l', w < 760);
  if (w === 1536) { const okc = await page.evaluate(() => { const r = [...document.querySelectorAll('#trips2 .tb-r:not(.tb-g)')].find(x => /без кругорейсу/.test(x.textContent)); if (r) { r.click(); return true; } }); if (okc) { await page.waitForTimeout(300); const b = await page.$('[data-tbcirc]'); if (b) { await b.click(); await page.waitForTimeout(600); await check('рейси-логіст-обрати-кругорейс', '#trips2 .tb-l', false); } else { bad++; console.log('✗ немає «Обрати кругорейс…» у панелі рейсу без кругорейсу'); } } }
  { await page.evaluate(() => { const x = document.querySelector('[data-tbx]'); if (x) x.click(); }); const ok = await page.evaluate(() => { const x = document.querySelector('#trips2 [data-tbtag]:not([disabled])'); if (x) { x.click(); return true; } }); if (ok) { await page.waitForTimeout(300); await check('рейси-логіст-ваша-дія', '#trips2 .tb-l', w < 760); await page.evaluate(() => { const x = document.querySelector('#trips2 [data-tbtag].on'); if (x) x.click(); }); } }
  // «Кругорейси»
  await page.evaluate(() => { const a = document.querySelector('[data-nav="circ"]'); if (a) a.click(); });
  await page.waitForSelector('.cr-r', { timeout: 20000 });
  await check('кругорейси-логіст', '#circ .tb-l, #circ .card', w < 760);
  const txt = await page.evaluate(() => document.getElementById('circ').innerText);
  if (/Прибуток|Зарплата|Звіт водія|Видані гроші|Доручити/.test(txt)) { bad++; console.log('✗ у «Кругорейсах» логіста видно гроші керівника:', (txt.match(/Прибуток|Зарплата|Звіт водія|Видані гроші|Доручити/g) || []).join(',')); }
  const id = await page.evaluate(() => { const r = [...document.querySelectorAll('.cr-r')].find(x => /рейс/.test(x.innerText) && x.querySelector('.cr-k b, .cr-k')); return r ? r.dataset.crid : document.querySelector('.cr-r').dataset.crid; });
  await page.click('.cr-r[data-crid="' + id + '"]'); await page.waitForSelector('.cr-x');
  await page.evaluate(() => document.querySelector('.cr-r.on').scrollIntoView({ block: 'start' }));
  await check('кругорейси-логіст-розгортка', '#circ .tb-l, #circ .card', w < 760);
  const tx2 = await page.evaluate(() => document.getElementById('circ').innerText);
  if (/Прибуток|Зарплата|Звіт водія|Видані гроші|Доручити/.test(tx2)) { bad++; console.log('✗ у розгортці видно гроші керівника'); }
  if ((w === 1536 || w === 390) && theme === 'light' && await page.$('[data-crnoc]')) { await page.click('.cr-r.on'); await page.click('[data-crnoc]'); await page.evaluate(() => window.scrollTo(0, 0)); await check('кругорейси-логіст-без-номера', '#circ .tb-l, #circ .card', true); }
  await ctx.close();
}
await browser.close(); srv.close(); process.exit(bad ? 1 : 0);
