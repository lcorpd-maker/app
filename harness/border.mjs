#!/usr/bin/env node
// 14.12 Знімки картки рейсу з блоком «Кордон» (пріоритет 4): WIDTHS=1536,1280,390 THEMES=light,dark node harness/border.mjs
// Штучний сервер (fixtures.json, ключі «tripdoc:<рейс>» — той самий код сервера на вигаданих даних). Знімки — harness/out/border_*.png.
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
// стан → рейс (усе вигадане): реєструвати сьогодні · уже в черзі · неприв'язана МД (імпорт) · черги застаріли · кордон позаду
const CASES = { reg: '1303-101', inq: '1101-101', free: '1202-101', stale: '1303-101', done: '1101-100', sneed: '1303-101', scheck: '1202-101', sok: '1303-101', sphoto: '1303-101' };   // 22.12: s* — рядок SENT
const pick = (process.env.STATES || Object.keys(CASES).join(',')).split(',');
const docOf = st => { const d = JSON.parse(JSON.stringify(FX.roles[role]['tripdoc:' + CASES[st]] || {}));
  if (st === 'stale' && d.border && d.border.wait) { Object.assign(d.border.wait, { stale: true, ageMin: 310, at: new Date(Date.now() - 310 * 60000).toISOString() }); if (d.border.reg) d.border.reg.stale = true; d.border.lv = 'bad'; }
  if (st === 'done' && d.border) { d.border.crossed = { at: new Date(Date.now() - 9 * 864e5).toISOString(), src: 'МД (імпорт)' }; d.border.md = [{ mrn: '26UA000000000000F9', num: 'UA000000/2026/0000F9', at: new Date(Date.now() - 9 * 864e5).toISOString() }]; d.border.lv = 'ok'; }
  if (st === 'sok' && d.sent) Object.assign(d.sent, { lv: 'ok', num: 'SENT20261222000123', t: 'Номер SENT SENT20261222000123', s: 'олії й жири · 22 000 кг' });
  if (st === 'sphoto' && d.sent) Object.assign(d.sent, { lv: 'check', photo: 'SENT20261222000123', t: 'На фото документа номер SENT20261222000123 — підтвердіть', s: 'олії й жири · 22 000 кг · номер прочитала програма, його ще не вписано' });
  return d; };
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = await new Promise(res => { const s = createServer(async (q, r) => { const p = decodeURIComponent(q.url.split('?')[0]);
  try { const b = await readFile(join(root, p === '/' ? 'index.html' : p.slice(1))); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'text/html' }); r.end(b); } catch { r.writeHead(404); r.end(); } })
  .listen(0, '127.0.0.1', () => res({ url: 'http://127.0.0.1:' + s.address().port, close: () => s.close() })); });
await mkdir(out, { recursive: true });
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}); let errs = 0;
for (const theme of themes) for (const w of widths) for (const st of pick) { const trip = CASES[st];
  const ctx = await browser.newContext({ viewport: { width: w, height: SIZES[w] || 800 }, serviceWorkers: 'block' });
  await ctx.addInitScript(t => { try { localStorage.setItem('theme', t); localStorage.setItem('navhint_v47', '1'); const o = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return /^news|^tour/i.test(k) ? '1' : o.call(this, k); }; } catch (e) {} }, theme);
  const R = FX.roles[role], rows = (R['list:Рейси'] || { rows: [] }).rows, cols = (R['list:Рейси'] || {}).columns || [];
  const ans = d => {
    if (d.action === 'login.code' || d.action === 'me') return Object.assign({ token: 'mock' }, R.me, { sheets: (R.me.sheets || []).length ? R.me.sheets : [{ name: 'Рейси', columns: cols }] });
    if (d.action === 'batch') return { ok: true, results: (d.calls || []).map(ans) };
    if (d.action === 'tripdoc') return Object.assign({ ok: true }, docOf(st));
    if (d.action === 'sw.link') return { ok: true, written: 1 };
    if (d.action === 'sent.set') return { ok: true, trip: d.trip, num: d.num || '', no: d.clear ? '' : d.no || '' };
    if (d.action === 'trip.status') return { trip: null };
    if (d.action === 'list' && d.sheet === 'Рейси' && d.filter) return { ok: true, columns: cols, rows: rows.filter(x => String(x['Рейс ID']) === trip) };
    if (d.action === 'list' && d.filter) return { ok: true, columns: [], rows: [] };
    return R[d.action === 'list' ? 'list:' + d.sheet : d.action] || (d.action === 'list' ? { ok: true, rows: [] } : { ok: true }); };
  await ctx.route(/script\.google\.com/, rt => { let d = {}; try { d = JSON.parse(rt.request().postData() || '{}'); } catch (e) {} rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(ans(d)) }); });
  const page = await ctx.newPage(); const E = []; page.on('pageerror', e => E.push(e.message)); page.on('console', m => { if (m.type() === 'error') E.push('console: ' + m.text().slice(0, 300)); });
  await page.goto(srv.url + '/', { waitUntil: 'domcontentloaded' }); await page.fill('#code', '1234567890'); await page.press('#code', 'Enter');
  await page.waitForFunction(() => !!document.body.dataset.role); await page.waitForTimeout(800);
  await page.evaluate(id => { const a = document.createElement('a'); a.dataset.trip = id; a.href = '#'; document.body.appendChild(a); a.click(); a.remove(); }, trip);
  await page.waitForSelector('#tripBrd', { timeout: 8000, state: 'attached' }).catch(() => E.push('немає #tripBrd'));
  await page.evaluate(() => { document.querySelectorAll('#trip .tc-sec').forEach(d => { d.open = true; }); const t = document.getElementById('tripBrd'); if (t) t.scrollIntoView({ block: 'start' }); scrollBy(0, -70); });
  const hs = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth); if (hs) E.push('горизонтальна прокрутка');
  const f = join(out, ['border', st, w, theme].join('_') + '.png'); await page.screenshot({ path: f });
  console.log(f, E.length ? 'JS: ' + E.join('; ') : ''); errs += E.length; await ctx.close();
}
await browser.close(); srv.close(); process.exit(errs ? 1 : 0);
