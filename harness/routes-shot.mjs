#!/usr/bin/env node
// Знімки картки рейсу з рядком «Маршрути» (12.12, З-058): WIDTHS=1536,1280,390 THEMES=light,dark node harness/routes-shot.mjs
// Штучний сервер (fixtures.json) + підставна відповідь trip.status → routes для кожного стану (вигадані дані). Знімки — harness/out/routes_*.png.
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
  not: { s: 'not', why: 'фрахт: у програмі 1200, у таблиці 1100 — змінено в обох місцях; перевірте, яке правильне, і виправте там, де помилка', url: 'https://docs.google.com/spreadsheets/d/x/edit#gid=1&range=A14:Z14', at: '2026-12-12T08:10:00Z', row: 14, sheet: '1101' },
  formula: { s: 'not', why: 'валюта: у клітинці таблиці формула — не вписуйте поверх неї; перевірте, чи вона показує PLN, якщо ні — скажіть керівнику', at: '2026-12-12T08:10:00Z', row: 9, sheet: '1101' },
  wait: { s: 'wait', why: 'допише нічна звірка о 03:00, робити нічого не треба', at: '2026-12-12T08:10:00Z', sheet: '1101' },
  ok: { s: 'ok', why: '', at: '2026-12-12T08:10:00Z', row: 14, sheet: '1101' } };
const pick = (process.env.STATES || Object.keys(STATES).join(',')).split(',');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = await new Promise(res => { const s = createServer(async (q, r) => { const p = decodeURIComponent(q.url.split('?')[0]);
  try { const b = await readFile(join(root, p === '/' ? 'index.html' : p.slice(1))); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'text/html' }); r.end(b); } catch { r.writeHead(404); r.end(); } })
  .listen(0, '127.0.0.1', () => res({ url: 'http://127.0.0.1:' + s.address().port, close: () => s.close() })); });
await mkdir(out, { recursive: true });
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}); let errs = 0;
for (const theme of themes) for (const w of widths) for (const st of pick) {
  const ctx = await browser.newContext({ viewport: { width: w, height: SIZES[w] || 800 }, serviceWorkers: 'block' });
  await ctx.addInitScript(t => { try { localStorage.setItem('theme', t); localStorage.setItem('navhint_v47', '1'); const o = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return /^news|^tour/i.test(k) ? '1' : o.call(this, k); }; } catch (e) {} }, theme);
  const R = FX.roles[role], rows = (R['list:Рейси'] || { rows: [] }).rows, cols = (R['list:Рейси'] || {}).columns || [];
  const ans = d => {
    if (d.action === 'login.code' || d.action === 'me') return Object.assign({ token: 'mock' }, R.me, { sheets: (R.me.sheets || []).length ? R.me.sheets : [{ name: 'Рейси', columns: cols }] });
    if (d.action === 'batch') return { ok: true, results: (d.calls || []).map(ans) };
    if (d.action === 'tripdoc') return { ok: true, trip: { id: trip }, list: [], kinds: [], rmpd: { state: 'ok', label: 'RMPD перевірено', who: 'Логіст', when: '07.12 09:10', file: false, ver: 'x' }, addr: {}, need: [], trace: null };
    if (d.action === 'ft.trip') return { ok: true, trace: { state: 'bad', label: '6 прострілів треку в Польщі', sub: 'перевірено до 02.12 00:00 (час київський) · у Польщі ≈ 870 км треку', n: 6, again: true,
      ev: Array.from({ length: 6 }, (_, i) => ({ when: (30 - i) + '.11 1' + i + ':0' + i, what: i % 2 ? 'стрибок 2,5 км туди й назад, 12 хв' : 'розрив 10 хв, 8,4 км без точок', map: M + '51.1,17.' + i })) } };
    if (d.action === 'trip.status') return { ok: true, trip: { id: trip, truck: '1101', from: '', to: '', crossing: '' }, steps: [{ step: 'виїхав на завантаження', at: '2026-12-10T06:00:00Z' }, { step: 'завантажено', at: '' }], problems: [], next: 'завантажено', last: null, routes: STATES[st] };
    if (d.action === 'list' && d.sheet === 'Рейси' && d.filter) return { ok: true, columns: cols, rows: rows.filter(x => String(x['Рейс ID']) === trip) };
    if (d.action === 'list' && d.filter) return { ok: true, columns: [], rows: [] };
    return R[d.action === 'list' ? 'list:' + d.sheet : d.action] || (d.action === 'list' ? { ok: true, rows: [] } : { ok: true }); };
  await ctx.route(/script\.google\.com/, rt => { let d = {}; try { d = JSON.parse(rt.request().postData() || '{}'); } catch (e) {} rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(ans(d)) }); });
  const page = await ctx.newPage(); const E = []; page.on('pageerror', e => E.push(e.message)); page.on('console', m => { if (m.type() === 'error') E.push('console: ' + m.text().slice(0, 300)); });
  await page.goto(srv.url + '/', { waitUntil: 'domcontentloaded' }); await page.fill('#code', '1234567890'); await page.press('#code', 'Enter');
  await page.waitForFunction(() => !!document.body.dataset.role); await page.waitForTimeout(800);
  await page.evaluate(id => { const a = document.createElement('a'); a.dataset.trip = id; a.href = '#'; document.body.appendChild(a); a.click(); a.remove(); }, trip);
  await page.waitForSelector('#trip .trs', { timeout: 8000 }).catch(() => E.push('немає рядка «Маршрути»'));
  await page.waitForTimeout(300);
  const hs = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth); if (hs) E.push('горизонтальна прокрутка');
  const f = join(out, ['routes', st, w, theme].join('_') + '.png'); await page.screenshot({ path: f });
  console.log(f, E.length ? 'JS: ' + E.join('; ') : ''); errs += E.length; await ctx.close();
}
await browser.close(); srv.close(); process.exit(errs ? 1 : 0);
