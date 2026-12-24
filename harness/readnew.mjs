#!/usr/bin/env node
// 22.12: перегляд із нового сервера (CFG.READ_URL), запасний — старий. Обидва сервери штучні, дані вигадані. node harness/readnew.mjs
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), FX = JSON.parse(await readFile(join(root, 'harness', 'fixtures.json'), 'utf8')), LOG = FX.roles['логіст'];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = await new Promise(res => { const s = createServer(async (q, r) => { const p = decodeURIComponent(q.url.split('?')[0]);
  try { let b = await readFile(join(root, p === '/' ? 'index.html' : p.slice(1))); if (/config\.js$/.test(p)) b = String(b).replace("location.hostname === 'app.lcorp.com.ua'", 'true');   // тут — ніби справжня адреса сайту
     r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'text/html' }); r.end(b); } catch { r.writeHead(404); r.end(); } }).listen(0, '127.0.0.1', () => res({ url: 'http://127.0.0.1:' + s.address().port, close: () => s.close() })); });
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}); let bad = 0;
const ok = (c, m) => { if (!c) bad++; console.log((c ? '✓ ' : '✗ ') + m); };
async function open(stage, fresh, R = LOG) {   // fresh(d) → відповідь нового сервера: об'єкт, або { http: 503 }, або 'net'
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 790 }, serviceWorkers: 'block' }), N = [], O = []; let mode = fresh;
  await ctx.addInitScript(t => { localStorage.setItem('theme', 'light'); if (t) Object.getPrototypeOf(localStorage).setItem.call(localStorage, 'STAGE', 'test'); }, stage);
  const ans = d => d.action === 'login.code' || d.action === 'me' ? Object.assign({ token: 'mock' }, R.me) : d.action === 'batch' ? { ok: true, results: (d.calls || []).map(ans) } : d.action === 'save' ? { ok: true, saved: true, row: Object.assign({}, d.row) } : R[d.action === 'list' ? 'list:' + d.sheet : d.action] || { ok: true, rows: [] };
  const body = rt => { try { return JSON.parse(rt.request().postData() || '{}'); } catch (e) { return {}; } }, H = { 'access-control-allow-origin': '*' };
  await ctx.route(/script\.google\.com/, rt => { const d = body(rt); O.push(d.action); rt.fulfill({ status: 200, headers: H, contentType: 'application/json', body: JSON.stringify(ans(d)) }); });
  await ctx.route(/api\.lcorp\.com\.ua/, rt => { const d = body(rt); N.push(d.action + (d.perf ? '+perf' : '')); const r = mode(d, ans); if (r === 'net') return rt.abort(); rt.fulfill({ status: r.http || 200, headers: H, contentType: 'application/json', body: JSON.stringify(r) }); });
  const page = await ctx.newPage(), E = []; page.on('pageerror', e => E.push(e.message));
  await page.goto(srv.url + '/', { waitUntil: 'domcontentloaded' }); await page.fill('#code', '1234567890'); await page.press('#code', 'Enter');
  await page.waitForFunction(() => !!document.body.dataset.role); await page.waitForTimeout(1500);
  return { page, N, O, E, set: f => { mode = f; }, zero: () => { N.length = 0; O.length = 0; }, end: () => ctx.close(), logged: () => page.evaluate(() => !!document.body.dataset.role && !document.querySelector('#code')?.offsetParent) };
}
const reload = async x => { x.zero(); await x.page.reload({ waitUntil: 'domcontentloaded' }); await x.page.waitForFunction(() => !!document.body.dataset.role); await x.page.waitForTimeout(1500); };
const good = (d, ans) => ans(d);
{ const x = await open(true, good); ok(!x.N.length && x.O.length > 2, 'тестовий режим: новий сервер (робоча база) не чіпаємо'); await x.end(); }
{ const x = await open(false, good); ok(x.N.length > 1 && x.O.every(a => /^(login|push|client|notes\.|trip\.seen)/.test(a)), 'звичайний: перегляд — з нового (старий: ' + x.O + '; новий: ' + x.N + ')'); ok(!x.N.some(a => /login|perf|save/.test(a)), 'вхід і заміри — не на новий'); ok(!x.E.length, 'без помилок ' + x.E);
  await x.page.evaluate(() => localStorage.setItem('wrAt', String(Date.now()))); await reload(x); ok(!x.N.length && x.O.length > 1, 'після запису 2 хв — старий, і після перезавантаження сторінки теж');
  await x.page.evaluate(() => localStorage.setItem('wrAt', String(Date.now() - 121000))); await reload(x); ok(x.N.length > 1, 'через 2 хв — знову новий');
  await x.end(); }
{ // 24.12: картка рейсу не чекає старого сервера. Пакет відмовляє в діях поза переліком, як справжній (BATCH_OK у src/API.js сервера — тримати однаковим).
  const BATCH_OK = ['me', 'truck.state', 'trip.status', 'board', 'list', 'calc.init', 'tacho', 'tripdoc', 'board.moves'], extra = {};
  const strict = (d, ans) => d.action !== 'batch' ? ans(d) : { ok: true, results: d.calls.map(c => BATCH_OK.indexOf(c.action) < 0 ? (extra[c.action] = 1, { ok: false, error: 'Дія не для пакета: ' + c.action }) : ans(c)) };
  const id = LOG['list:Рейси'].rows[0]['Рейс ID'], x = await open(false, strict); x.zero();
  await x.page.evaluate(id => { const a = document.createElement('button'); a.dataset.trip = id; document.body.appendChild(a); a.click(); a.remove(); }, id); await x.page.waitForTimeout(2000);
  ok(x.N.includes('batch') && x.N.includes('handover.list') && !x.O.some(a => a === 'batch' || a === 'handover.list') && !Object.keys(extra).length, 'картка рейсу — лише з нового сервера (старий: ' + x.O + '; поза переліком пакета: ' + Object.keys(extra) + ')');
  ok(await x.page.evaluate(() => !!document.querySelector('#tripHov #hvAdd')) && !x.E.length, 'картка рейсу: «Зміна водія» прийшла окремо, без помилок ' + x.E); await x.end(); }
{ // 24.12: «Здоров'я» лише читає, тож перегляд після нього лишається на новому сервері
  const x = await open(false, good, FX.roles['керівник']); await x.page.evaluate(() => localStorage.removeItem('wrAt')); x.zero(); await x.page.evaluate(() => { location.hash = '#health'; }); await x.page.waitForTimeout(1500);
  const w = () => x.page.evaluate(() => localStorage.getItem('wrAt')); ok(x.O.includes('cfg.logist') && !(await w()), '«Здоров\'я» не вважається записом (старий: ' + x.O + ')');
  await x.page.evaluate(() => document.querySelector('[data-lsave]').click()); await x.page.waitForTimeout(400); ok(+(await w()) > 0, 'а збереження номера логіста звідти ж — запис'); await x.end(); }
for (const [name, f, max] of [['немає мережі', () => 'net', 4], ['503', () => ({ http: 503, ok: false, code: 'old' }), 4], ['«немає входу»', () => ({ ok: false, code: 'auth', error: 'x' }), 99], ['помилка розрахунку', () => ({ ok: false, code: 'error', error: 'x' }), 99], ['дії ще немає', () => ({ ok: false, code: 'old', error: 'x' }), 99]]) {
  const x = await open(false, f); ok(x.N.length >= 1 && x.N.length <= max && x.O.some(a => !/^login/.test(a)) && await x.logged() && !x.E.length, name + ': відповів старий, людина лишилась у програмі (новий питали ' + x.N.length + ')'); await x.end(); }
await browser.close(); srv.close(); process.exit(bad ? 1 : 0);
