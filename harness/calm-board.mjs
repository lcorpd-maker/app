#!/usr/bin/env node
// Дошка: код 95 і страхування водія — нагадування (З-115, 24.12). Не червоні, останні в «Що зробити», машину вгору не піднімають.
// node harness/calm-board.mjs — штучний сервер, дані вигадані; навмисно ставимо код 95 першим у відповіді сервера.
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), FX = JSON.parse(await readFile(join(root, 'harness', 'fixtures.json'), 'utf8')), R = FX.roles['логіст'];
let bad = 0; const ok = (c, m, x) => { if (!c) bad++; console.log((c ? '✓ ' : '✗ ') + m + (c || x === undefined ? '' : ' ' + JSON.stringify(x).slice(0, 400))); };
const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return [d.getDate(), d.getMonth() + 1, d.getFullYear()].map(x => String(x).padStart(2, '0')).join('.'); };
const calm = (t, n) => ({ k: 'doc', calm: true, left: n, t: t + (n < 0 ? ' — прострочено з ' : ' — до ') + day(n), urgent: false, old: n < -365 }), pass = { k: 'doc', left: 9, t: 'Закордонний паспорт — до ' + day(9), urgent: true, old: false };
const T = R.board.trucks, trip = T.find(x => x.id === '1606'), free = T.find(x => x.status === 'free');
T.forEach(x => { x.problems = x.problems.filter(p => p.k !== 'doc'); });
trip.problems.unshift(calm('Код 95', -3), pass); free.problems.unshift(calm('Страхування (закордон)', -3), pass);
const only = T.filter(x => x.status === 'trip' && x !== trip).pop(); only.problems.push(calm('Код 95', -800));
const noDate = T.filter(x => x.status === 'trip' && x !== trip && x !== only).pop(); noDate.unload = ''; if (noDate.trip) noDate.trip.unload = ''; noDate.problems = [calm('Код 95', -3)];   // звичайна справа рівня info проти нагадування
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = createServer(async (q, r) => { const p = decodeURIComponent(q.url.split('?')[0]); try { const b = await readFile(join(root, p === '/' ? 'index.html' : p.slice(1))); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'text/html' }); r.end(b); } catch { r.writeHead(404); r.end(); } });
await new Promise(res => srv.listen(0, '127.0.0.1', res));
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const ans = d => d.action === 'login.code' || d.action === 'me' ? Object.assign({ token: 'mock' }, R.me) : d.action === 'batch' ? { ok: true, results: (d.calls || []).map(ans) } : R[d.action === 'list' ? 'list:' + d.sheet : d.action] || (d.action === 'list' ? { ok: true, rows: [] } : { ok: true });
await Promise.all([1440, 390].map(async w => {
  const ctx = await browser.newContext({ viewport: { width: w, height: w === 390 ? 844 : 790 }, serviceWorkers: 'block' }), page = await ctx.newPage(), E = []; page.on('pageerror', e => E.push(e.message));
  await ctx.addInitScript(() => { try { localStorage.setItem('navhint_v47', '1'); const o = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return /^news|^tour/i.test(k) ? '1' : o.call(this, k); }; } catch (e) {} });
  await ctx.route(/script\.google\.com/, rt => { let d = {}; try { d = JSON.parse(rt.request().postData() || '{}'); } catch (e) {} rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(ans(d)) }); });
  await page.goto('http://127.0.0.1:' + srv.address().port + '/', { waitUntil: 'domcontentloaded' }); await page.fill('#code', '1234567890'); await page.press('#code', 'Enter');
  await page.waitForFunction(() => !!document.body.dataset.role); await page.evaluate(() => { location.hash = '#board'; }); await page.waitForTimeout(1500);
  if (w > 1000) { const rows = await page.evaluate(() => [...document.querySelectorAll('#bRows tr.brow[data-truck]')].map(r => ({ id: r.dataset.truck, t: (r.querySelector('.c-prob') || {}).textContent || '', bad: r.classList.contains('s-urg') })));
    const o = rows.find(r => r.id === only.id), m = rows.find(r => r.id === trip.id); ok(o && !/Код 95/.test(o.t), w + ': дуже давня дата — не справа в рядку', o); ok(m && !/^\s*Код 95/.test(m.t), w + ': у рядку машини код 95 не перший', m);
    const n = rows.find(r => r.id === noDate.id); ok(n && /Код 95/.test(n.t) && !n.bad && !/розвантаження не/.test(n.t), w + ': без дати розвантаження — дати не просимо (З-116), код 95 спокійно', n); }
  for (const x of [trip, free]) { await page.evaluate(id => { const b = [...document.querySelectorAll('#bRows .bopen, #m51List [data-mid], .bcard .bopen')].find(e => (e.getAttribute('aria-label') || '').startsWith('Машина ' + id) || e.dataset.mid === id); b && b.click(); }, x.id); await page.waitForTimeout(900);
    const L = await page.evaluate(() => [...document.querySelectorAll('#bPanel .bp-open li:not(.bp-moreli)')].map(li => ({ t: li.textContent, red: !!li.querySelector('.bpr') }))), i = L.findIndex(z => /Код 95|Страхування/.test(z.t)), p = L.findIndex(z => /паспорт/.test(z.t));
    if (!L.length && x === trip) { console.log('– ' + w + ' ' + x.id + ': машина з рейсом — справи плитками й «дописати» (З-116), перевіряє harness/tiles.mjs і tests/triptiles24.js'); continue; }
    if (w === 390 && !L.length) { console.log('– ' + w + ' ' + x.id + ': списку в панелі на телефоні немає, не перевіряється'); continue; }
    ok(i >= 0 && p >= 0 && i > p && i === L.length - 1 && !L[i].red && /нагадати водію/.test(L[i].t), w + ' ' + x.id + ': нагадування — останнє, не червоне, з підписом', L); }
  ok(!E.length, w + ': без помилок JS', E); await ctx.close(); }));
await browser.close(); srv.close(); console.log(bad ? 'calm-board: помилок ' + bad : 'calm-board: усе гаразд'); process.exit(bad ? 1 : 0);
