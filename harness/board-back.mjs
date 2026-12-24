#!/usr/bin/env node
// Д5 (24.12): «Назад» з картки рейсу — на ту саму машину Дошки. CHROME=/usr/bin/google-chrome node harness/board-back.mjs
// Штучний сервер, парк розмножено до ~40 машин. Перевіряє: «Повна картка» з розгортки, «Назад» браузера, після змін у рейсі, телефон 390, рейс не з Дошки.
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = process.env.ROOT || join(dirname(fileURLToPath(import.meta.url)), '..'), FX = JSON.parse(await readFile(join(dirname(fileURLToPath(import.meta.url)), 'fixtures.json'), 'utf8'));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = createServer(async (q, r) => { const p = decodeURIComponent(q.url.split('?')[0]); try { let b = await readFile(join(root, p === '/' ? 'index.html' : p.slice(1))); if (p === '/app.js') b = String(b).replace('  function boardStale() {', '  window.__stale = () => { syncMem = {}; boardStale(); };\n  function boardStale() {');   // доступ до boardStale — лише в цій перевірці
  r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'text/html' }); r.end(b); } catch { r.writeHead(404); r.end(); } });
await new Promise(r => srv.listen(0, '127.0.0.1', r)); const url = 'http://127.0.0.1:' + srv.address().port + '/';
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}); let bad = 0;
const ok = (c, t, x) => { console.log((c ? '✓ ' : '✗ ') + t + (c ? '' : ' ' + JSON.stringify(x))); if (!c) bad++; };
for (const [w, hgt] of [[1440, 790], [390, 844]]) {
  const R = JSON.parse(JSON.stringify(FX.roles['логіст'])), T = R.board.trucks, n0 = T.length;
  for (let k = 1; k < 4; k++) for (let i = 0; i < n0; i++) { const c = JSON.parse(JSON.stringify(T[i])); c.id = String(+c.id + k * 3000); T.push(c); }
  const ctx = await browser.newContext({ viewport: { width: w, height: hgt }, serviceWorkers: 'block' });
  await ctx.addInitScript(() => { try { localStorage.setItem('navhint_v47', '1'); const o = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return /^news|^tour/i.test(k) ? '1' : o.call(this, k); }; } catch (e) {} });
  let boards = 0; const ans = d => { if (d.action === 'board') boards++; return d.action === 'login.code' || d.action === 'me' ? Object.assign({ token: 'mock' }, R.me) : d.action === 'batch' ? { ok: true, results: (d.calls || []).map(ans) } : R[d.action === 'list' ? 'list:' + d.sheet : d.action] || (d.action === 'list' ? { ok: true, rows: [] } : { ok: true }); };
  await ctx.route(/script\.google\.com/, async rt => { let d = {}; try { d = JSON.parse(rt.request().postData() || '{}'); } catch (e) {} if (d.action === 'board') await new Promise(r => setTimeout(r, 500)); rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(ans(d)) }); });
  const page = await ctx.newPage(), E = []; page.on('pageerror', e => E.push(e.message));
  await page.goto(url, { waitUntil: 'domcontentloaded' }); await page.fill('#code', '1234567890'); await page.press('#code', 'Enter');
  await page.waitForFunction(() => !!document.body.dataset.role); await page.evaluate(() => { location.hash = '#board'; }); await page.waitForTimeout(1500);
  const sel = w < 760 ? '#bCards .bcard' : '#bRows tr.brow', btn = w < 760 ? 'summary' : '.bopen';
  const row = id => page.evaluate(([id, sel]) => { const r = [...document.querySelectorAll(sel)].find(x => x.dataset.truck === id), b = r && r.getBoundingClientRect(), p = document.getElementById('bPanel'); return { board: !document.getElementById('board').hidden, home: !document.getElementById('home').hidden, top: b && Math.round(b.top), vis: !!b && b.top >= 0 && b.bottom <= innerHeight, y: Math.round(scrollY), open: !p.hidden && 1, sel: !p.hidden && (r.classList.contains('sel') || p.innerText.includes(id)) }; }, [id, sel]);
  // машина з рейсом ближче до кінця списку
  const any = await page.evaluate(([sel, trips]) => { const L = [...document.querySelectorAll(sel)].filter(x => trips.includes(x.dataset.truck)); return L[Math.floor(L.length * 0.6)].dataset.truck; }, [sel, T.filter(x => x.trip && !x.trip.order).map(x => x.id)]);
  const at = async () => { await page.evaluate(([id, sel]) => { [...document.querySelectorAll(sel)].find(x => x.dataset.truck === id).scrollIntoView({ block: 'center' }); }, [any, sel]); await page.waitForTimeout(100); };
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT + w + '.png' });
  const inTrip = () => page.waitForFunction(() => !document.getElementById('trip').hidden, null, { timeout: 4000 });
  const full = async () => { await at(); if (!(await row(any)).sel) await page.click(sel + '[data-truck="' + any + '"] ' + btn); await page.waitForTimeout(900); const has = await page.$('#bpFull'); if (!has) return null; const a = await row(any); await page.evaluate(() => document.getElementById('bpFull').click()); await inTrip(); await page.waitForTimeout(300); return a; };
  const a = await full(); if (a) { await page.click('#tripBack'); await page.waitForTimeout(500); const b = await row(any); ok(b.board && b.open && b.sel && (w < 1200 || Math.abs(a.top - b.top) <= 2), w + ': «Повна картка» → «Назад» — розгортка тієї самої машини', [a, b]); } else { ok(false, w + ': немає #bpFull'); await ctx.close(); continue; }
  await full(); await page.goBack(); await page.waitForTimeout(500); { const b = await row(any); ok(b.board && b.open && b.sel, w + ': «Назад» браузера — те саме', b); }
  // у картці щось змінили — дошку треба перечитати: людина все одно повертається до тієї самої машини, а не на головну
  await full(); await page.evaluate(() => __stale()); await page.click('#tripBack'); await page.waitForTimeout(1300); { const b = await row(any); const fo = await page.evaluate(() => document.activeElement !== document.body); ok(b.board && b.open && b.sel && !b.home && fo, w + ': після змін у рейсі → «Назад» — та сама машина', b); }
  // розгортку закрили — список стоїть на тій самій машині
  await page.keyboard.press('Escape'); await page.waitForTimeout(300); { const b = await row(any); ok(b.board && !b.open && b.vis, w + ': закрили розгортку — машина на екрані', b); }
  // рейс відкрито не з Дошки — повертає туди, звідки відкрили
  await page.evaluate(() => { location.hash = '#home'; }); await page.waitForTimeout(800); const hb = await page.evaluate(() => { const b = document.querySelector('#home [data-l2trip], #home [data-ptrip]'); if (!b) return false; b.click(); return true; });
  if (hb) { await page.waitForTimeout(500); if (await page.evaluate(() => !document.getElementById('trip').hidden)) { await page.click('#tripBack'); await page.waitForTimeout(400); const b = await row(any); ok(b.home && !b.board, w + ': рейс з головної → «Назад» — головна', b); } }
  ok(!E.length, w + ': без помилок JS', E); await ctx.close();
}
await browser.close(); srv.close(); console.log(bad ? bad + ' помилок' : 'board-back: усе гаразд'); process.exit(bad ? 1 : 0);
