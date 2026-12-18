#!/usr/bin/env node
// З-071 (15.12) Знімки вікна «Дані для RMPD» з картки рейсу: WIDTHS=1536,1280,390 THEMES=light,dark node harness/rmpd.mjs
// Штучний сервер (fixtures.json, ключі «rmpd.prep:<рейс>»; усе вигадане). FULL=1 — висока сторінка, щоб видно все вікно. Знімки — harness/out/rmpd_*.png.
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), out = join(root, 'harness', 'out');
const FX = JSON.parse(await readFile(join(root, 'harness', 'fixtures.json'), 'utf8'));
const SIZES = { 390: 844, 1280: 600, 1440: 790, 1536: 730, 1920: 950 };
const widths = (process.env.WIDTHS || '1440').split(',').map(Number), themes = (process.env.THEMES || 'light').split(',');
const role = process.env.ROLE || 'логіст';
// стан → рейс: CMR прочитала програма · фото є, не прочитане · після «Прочитати CMR з фото» (імітація) · фото немає · картка в «Здоров'ї» (ROLE=адмін)
const CASES = { cmr: '1101-101', photo: '1606-101', read: '1606-101', nocmr: '1303-101', health: '' };
const pick = (process.env.STATES || Object.keys(CASES).join(',')).split(',');
const docOf = st => (FX.roles[role]['tripdoc:' + CASES[st]] || {});
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = await new Promise(res => { const s = createServer(async (q, r) => { const p = decodeURIComponent(q.url.split('?')[0]);
  try { const b = await readFile(join(root, p === '/' ? 'index.html' : p.slice(1))); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'text/html' }); r.end(b); } catch { r.writeHead(404); r.end(); } })
  .listen(0, '127.0.0.1', () => res({ url: 'http://127.0.0.1:' + s.address().port, close: () => s.close() })); });
await mkdir(out, { recursive: true });
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}); let errs = 0;
// вигадане «фото CMR» (лише текст-заглушка, без справжніх даних) — для tripdoc.photo
const PHOTO = await (async () => { const pg = await browser.newPage({ viewport: { width: 900, height: 1200 } });
  await pg.setContent('<body style="margin:0;font:22px serif;background:#f4f1e8;color:#222"><div style="padding:40px;border:3px solid #a33;margin:20px;height:1060px">' +
    '<h1 style="color:#a33">CMR · ВИГАДАНИЙ ЗРАЗОК</h1>' + ['1 Sender / Відправник: ТОВ «Тестовий Вигад», вул. Вигадана 1, 79000 Тестове, UA', '2 Consignee: Alfa Test Sp. z o.o., ul. Probna 5, Warszawa', '3 Place of delivery: DE', '4 Place of taking over: UA', '18 Carrier: …', '25 Tractor: BC0000AA'].map(x => '<p style="border-bottom:1px solid #a33;padding:14px 0">' + x + '</p>').join('') + '</div></body>');
  const b = await pg.screenshot({ type: 'jpeg', quality: 60 }); await pg.close(); return b.toString('base64'); })();
for (const theme of themes) for (const w of widths) for (const st of pick) { const trip = CASES[st];
  const ctx = await browser.newContext({ viewport: { width: w, height: process.env.FULL ? 3200 : (SIZES[w] || 800) }, serviceWorkers: 'block' });
  await ctx.addInitScript(t => { try { localStorage.setItem('theme', t); localStorage.setItem('navhint_v47', '1'); const o = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return /^news|^tour/i.test(k) ? '1' : o.call(this, k); }; } catch (e) {} }, theme);
  const R = FX.roles[role], rows = (R['list:Рейси'] || { rows: [] }).rows, cols = (R['list:Рейси'] || {}).columns || [];
  const ans = d => {
    if (d.action === 'login.code' || d.action === 'me') return Object.assign({ token: 'mock' }, R.me, { sheets: (R.me.sheets || []).length ? R.me.sheets : [{ name: 'Рейси', columns: cols }] });
    if (d.action === 'batch') return { ok: true, results: (d.calls || []).map(ans) };
    if (d.action === 'tripdoc') return Object.assign({ ok: true }, docOf(st));
    if (d.action === 'rmpd.prep' && (d.read || d.strong)) { const q = JSON.parse(JSON.stringify(FX.roles[role]['rmpd.prep:1101-101'])); q.tripId = d.tripId; q.fill.trip = d.tripId; q.cmr.photo = FX.roles[role]['rmpd.prep:' + d.tripId].cmr.photo; return q; }   // імітація прочитаного CMR
    if (d.action === 'rmpd.prep') return FX.roles[role]['rmpd.prep:' + d.tripId] || { ok: false, error: 'немає' };
    if (d.action === 'tripdoc.photo') return { ok: true, mime: 'image/jpeg', data: PHOTO };
    if (d.action === 'trip.status') return { trip: null };
    if (d.action === 'list' && d.sheet === 'Рейси' && d.filter) return { ok: true, columns: cols, rows: rows.filter(x => String(x['Рейс ID']) === trip) };
    if (d.action === 'list' && d.filter) return { ok: true, columns: [], rows: [] };
    return R[d.action === 'list' ? 'list:' + d.sheet : d.action] || (d.action === 'list' ? { ok: true, rows: [] } : { ok: true }); };
  await ctx.route(/script\.google\.com/, rt => { let d = {}; try { d = JSON.parse(rt.request().postData() || '{}'); } catch (e) {} rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(ans(d)) }); });
  const page = await ctx.newPage(); const E = []; page.on('pageerror', e => E.push(e.message)); page.on('console', m => { if (m.type() === 'error') E.push('console: ' + m.text().slice(0, 300)); });
  await page.goto(srv.url + '/' + (st === 'health' ? '#health' : ''), { waitUntil: 'domcontentloaded' }); await page.fill('#code', '1234567890'); await page.press('#code', 'Enter');
  await page.waitForFunction(() => !!document.body.dataset.role); await page.waitForTimeout(800);
  if (st === 'health') { await page.waitForSelector('#hlAi .hl-npf', { timeout: 8000 }).catch(() => E.push('немає картки «Читання CMR»')); await page.evaluate(() => document.getElementById('hlAi').scrollIntoView({ block: 'start' })); }
  else {
  await page.evaluate(id => { const a = document.createElement('a'); a.dataset.trip = id; a.href = '#'; document.body.appendChild(a); a.click(); a.remove(); }, trip);
  await page.waitForSelector('#tripRmpd', { timeout: 8000 }).catch(() => E.push('немає кнопки «Дані для RMPD»'));
  await page.click('#tripRmpd').catch(() => {}); await page.waitForSelector('.echsheet', { timeout: 8000 }).catch(() => E.push('вікно не відкрилось')); await page.waitForTimeout(500);
  if (st === 'read') { await page.click('#rpRead').catch(() => E.push('немає «Прочитати CMR з фото»')); await page.waitForSelector('.ef-new', { timeout: 8000 }).catch(() => E.push('після читання немає позначок «нове з CMR»')); await page.waitForTimeout(500); }
  }
  const ov = await page.evaluate(() => [...document.querySelectorAll('.echsheet .ef')].filter(e => e.scrollWidth > e.clientWidth + 1).length); if (ov) E.push(ov + ' рядків виходять за межі');
  const hs = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth); if (hs) E.push('горизонтальна прокрутка');
  if (st !== 'health') { const lost = await page.evaluate(() => { const d = document.querySelector('.echsheet'); return d && d.getBoundingClientRect().right > innerWidth + 1; }); if (lost) E.push('вікно ширше за екран'); }
  const f = join(out, ['rmpd', st, w, theme].concat(process.env.FULL ? ['full'] : []).join('_') + '.png'); await page.screenshot({ path: f });
  console.log(f, E.length ? 'JS: ' + E.join('; ') : ''); errs += E.length; await ctx.close();
}
await browser.close(); srv.close(); process.exit(errs ? 1 : 0);
