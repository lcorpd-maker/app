#!/usr/bin/env node
// Знімки «Передачі машини» (11.12, поділ зарплати): картка рейсу логіста і «Моя машина» водія на штучному сервері (вигадані дані).
// CHROME=/usr/bin/google-chrome WIDTHS=1440,390 THEMES=light,dark node harness/hv-shot.mjs /tmp/hv
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), out = process.argv[2] || join(root, 'harness', 'out');
const FX = JSON.parse(await readFile(join(root, 'harness', 'fixtures.json'), 'utf8'));
const SIZES = { 390: 844, 1280: 600, 1440: 790, 1536: 730, 1920: 950 };
const widths = (process.env.WIDTHS || '1440,390').split(',').map(Number), themes = (process.env.THEMES || 'light').split(',');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = await new Promise(res => { const s = createServer(async (q, r) => { const p = decodeURIComponent(q.url.split('?')[0]);
  try { const b = await readFile(join(root, p === '/' ? 'index.html' : p.slice(1))); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'text/html' }); r.end(b); } catch { r.writeHead(404); r.end(); } })
  .listen(0, '127.0.0.1', () => res({ url: 'http://127.0.0.1:' + s.address().port, close: () => s.close() })); });
await mkdir(out, { recursive: true });
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}); let errs = 0;
const SCENES = [{ name: 'рейс-логіст', role: 'логіст', trip: '1606-100' }, { name: 'водій-головна', role: 'водій' }, { name: 'водій-машина', role: 'водій', truck: true }, { name: 'водій-помилка', role: 'водій', truck: true, no: true }];
for (const theme of themes) for (const w of widths) for (const sc of SCENES) {
  const ctx = await browser.newContext({ viewport: { width: w, height: SIZES[w] || 800 }, serviceWorkers: 'block' });
  await ctx.addInitScript(t => { try { localStorage.setItem('theme', t); localStorage.setItem('navhint_v47', '1'); const o = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return /^news|^tour/i.test(k) ? '1' : o.call(this, k); }; } catch (e) {} }, theme);
  const R = FX.roles[sc.role], LR = FX.roles['логіст'], rows = (LR['list:Рейси'] || { rows: [] }).rows, cols = (LR['list:Рейси'] || {}).columns || [];
  const ans = d => {
    if (d.action === 'login.code' || d.action === 'me') return Object.assign({ token: 'mock' }, R.me, { sheets: (R.me.sheets || []).length ? R.me.sheets : [{ name: 'Рейси', columns: cols }] });
    if (d.action === 'batch') return { ok: true, results: (d.calls || []).map(ans) };
    if (d.action === 'tripdoc') return { ok: true, trip: { id: sc.trip }, list: [], kinds: [] };
    if (d.action === 'trip.status' && sc.trip) return { trip: null };
    if (d.action === 'handover.list' && d.trip) return { ok: true, list: (LR['handover.list'].list || []).filter(h => h.trip === d.trip), escDays: 2 };
    if (d.action === 'list' && d.sheet === 'Рейси' && d.filter) return { ok: true, columns: cols, rows: rows.filter(x => String(x['Рейс ID']) === sc.trip) };
    if (d.action === 'list' && d.filter) return { ok: true, columns: [], rows: [] };
    return R[d.action === 'list' ? 'list:' + d.sheet : d.action] || LR[d.action === 'list' ? 'list:' + d.sheet : d.action] || (d.action === 'list' ? { ok: true, rows: [] } : { ok: true }); };
  await ctx.route(/script\.google\.com/, rt => { let d = {}; try { d = JSON.parse(rt.request().postData() || '{}'); } catch (e) {} rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(ans(d)) }); });
  const page = await ctx.newPage(); const E = []; page.on('pageerror', e => E.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) E.push('console: ' + m.text().slice(0, 300)); });
  await page.goto(srv.url + '/', { waitUntil: 'domcontentloaded' }); await page.fill('#code', '1234567890'); await page.press('#code', 'Enter');
  await page.waitForFunction(() => !!document.body.dataset.role); await page.waitForTimeout(900);
  if (sc.trip) {
    await page.evaluate(id => { const a = document.createElement('a'); a.dataset.trip = id; a.href = '#'; document.body.appendChild(a); a.click(); a.remove(); }, sc.trip);
    await page.waitForSelector('#tripHov .hv', { timeout: 8000 }).catch(() => E.push('немає #tripHov'));
    await page.click('#hvAdd').catch(() => E.push('немає «Зміна водія»')); await page.waitForTimeout(400);
    await page.evaluate(() => { const t = document.getElementById('tripHov'); if (t) t.scrollIntoView({ block: 'start' }); });
  } else if (sc.truck) {
    await page.click('[data-q="truck"]').catch(() => E.push('немає стрічки водія')); await page.waitForSelector('#tkHov', { timeout: 8000 }).catch(() => E.push('немає #tkHov'));
    if (sc.no) { await page.click('[data-hvno]').catch(() => {}); await page.waitForTimeout(300); }
    await page.evaluate(() => { const t = document.getElementById('tkHov'); if (t) t.scrollIntoView({ block: 'start' }); });
  } else await page.waitForSelector('.hvalert', { timeout: 8000 }).catch(() => E.push('немає .hvalert'));
  const a = await page.evaluate(() => ({ h: document.documentElement.scrollWidth - innerWidth, over: [...document.querySelectorAll('.hv, .hv *')].filter(e => { const r = e.getBoundingClientRect(), p = e.closest('.hv').getBoundingClientRect(); return r.width && (r.right > p.right + 1 || r.left < p.left - 1); }).length }));
  if (a.h > 0) E.push('горизонтальна прокрутка ' + a.h); if (a.over) E.push('за межами картки: ' + a.over);
  const f = join(out, ['передача', sc.name, w, theme].join('-') + '.png'); await page.screenshot({ path: f, fullPage: false });
  console.log((E.length ? '✗ ' : '✓ ') + f.split('/').pop(), E.join('; ')); errs += E.length; await ctx.close();
}
await browser.close(); srv.close(); process.exit(errs ? 1 : 0);
