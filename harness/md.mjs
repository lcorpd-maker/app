#!/usr/bin/env node
// 23.12 «МД готова»: головна логіста, вибір рейсу, Дошка з розгорткою, «Рейси», картка рейсу (готова / чекаємо / без рейсу). Лише вигадані дані.
// FAKE_MD=1 node ../lcorp-server/tools/fake-server.js > /tmp/fx.json; FIX=/tmp/fx.json CHROME=… WIDTHS=1536,390 THEMES=light node harness/md.mjs /tmp/out
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), out = process.argv[2] || join(root, 'harness', 'out');
const FX = JSON.parse(await readFile(process.env.FIX || join(root, 'harness', 'fixtures.json'), 'utf8')), R = FX.roles['логіст'];
const SIZES = { 390: 844, 1280: 600, 1440: 790, 1536: 730, 1920: 950 }, widths = (process.env.WIDTHS || '1536,390').split(',').map(Number), themes = (process.env.THEMES || 'light').split(',');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = await new Promise(res => { const s = createServer(async (q, r) => { const p = decodeURIComponent(q.url.split('?')[0]);
  try { const b = await readFile(join(root, p === '/' ? 'index.html' : p.slice(1))); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'text/html' }); r.end(b); } catch { r.writeHead(404); r.end(); } })
  .listen(0, '127.0.0.1', () => res({ url: 'http://127.0.0.1:' + s.address().port, close: () => s.close() })); });
await mkdir(out, { recursive: true });
const rows = (R['list:Рейси'] || {}).rows || [], cols = (R['list:Рейси'] || {}).columns || []; let bad = 0;
const doc = st => { const d = structuredClone(R['tripdoc:1303-101']), b = d.border; if (st === 'ready') return d;
  b.md = []; if (b.reg) Object.assign(b.reg, { md: false }); b.lv = '';
  if (st === 'wait') { b.mdSt = { st: 'wait' }; b.mdNoTruck = [{ mrn: '26UA000000000000F4', num: 'UA000000/2026/0000F4', at: b.sw.at || new Date().toISOString() }]; }
  if (st === 'pick') { b.mdSt = { st: 'pick' }; b.mdFree = [{ mrn: '26UA000000000001G1', num: 'UA000000/2026/0017', at: new Date().toISOString(), why: 'підходить кільком рейсам' }]; b.lv = 'warn'; }
  if (st === 'man') { b.mdSt = { st: 'ready', no: 'XF12345678', doc: 'книжка ТІР', man: true }; b.md = [{ mrn: 'XF12345678', num: '', at: '', man: true }]; if (b.reg) b.reg.md = true; }
  return d; };
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
for (const theme of themes) for (const w of widths) {
  const ctx = await browser.newContext({ viewport: { width: w, height: SIZES[w] || 800 }, serviceWorkers: 'block' }); let cur = 'ready'; const sent = [];
  await ctx.addInitScript(t => { try { localStorage.setItem('theme', t); localStorage.setItem('navhint_v47', '1'); const o = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return /^news|^tour/i.test(k) ? '1' : o.call(this, k); }; } catch (e) {} }, theme);
  const ans = d => { if (d.action === 'login.code' || d.action === 'me') return Object.assign({ token: 'mock' }, R.me);
    if (d.action === 'batch') return { ok: true, results: (d.calls || []).map(ans) };
    if (d.action === 'tripdoc') return Object.assign({ ok: true }, doc(cur)); if (d.action === 'trip.status') return { ok: true };
    if (/^sw\./.test(d.action)) { sent.push(d); return { ok: true, written: 1 }; }
    if (d.action === 'list' && d.filter) return { ok: true, columns: cols, rows: d.sheet === 'Рейси' ? rows.filter(x => String(x['Рейс ID']) === '1303-101') : [] };
    return R[d.action === 'list' ? 'list:' + d.sheet : d.action] || (d.action === 'list' ? { ok: true, rows: [] } : { ok: true }); };
  await ctx.route(/script\.google\.com/, rt => { let d = {}; try { d = JSON.parse(rt.request().postData() || '{}'); } catch (e) {} rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(ans(d)) }); });
  const page = await ctx.newPage(), E = []; page.on('pageerror', e => E.push(e.message));
  const shot = async n => { const hs = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (hs > 0) E.push(n + ': вбік ' + hs); await page.evaluate(() => document.querySelectorAll('.toast, #toast').forEach(t => { t.style.visibility = 'hidden'; })); await page.screenshot({ path: join(out, [n, w, theme].join('-') + '.png') }); };
  await page.goto(srv.url + '/', { waitUntil: 'domcontentloaded' }); await page.fill('#code', '1234567890'); await page.press('#code', 'Enter');
  await page.waitForFunction(() => !!document.body.dataset.role); await page.waitForSelector('#l2Md:not([hidden])', { timeout: 9000 }).catch(() => E.push('немає рядка МД')); await page.waitForTimeout(900);
  await shot('1-головна');
  const pk = page.locator('[data-mdpick]').first();
  if (await pk.count()) { await pk.click(); await page.waitForSelector('.md-dlg'); await page.locator('input[name="mdt"]').first().check(); await shot('2-вибір-рейсу'); await page.click('.md-dlg [data-a="1"]'); await page.waitForTimeout(300);
    if (!sent.some(d => d.action === 'sw.link' && d.trip && d.mrn)) E.push('вибір рейсу не надіслано'); }
  const go = async id => { await page.evaluate(s => { const b = [...document.querySelectorAll('[data-go="' + s + '"], [data-nav="' + s + '"], a[href="#' + s + '"]')].find(e => e); if (b) b.click(); else throw new Error('немає пункту меню ' + s); }, id).catch(e => E.push(e.message)); await page.waitForTimeout(900); };
  // «Рейси» одразу після головної, без Дошки: мітки МД мають з'явитись самі
  await go(process.env.TRIPS || 'sheet:Рейси'); await page.waitForTimeout(900); if (!await page.locator('.tq-s .mdt').count()) E.push('«Рейси» без Дошки: міток МД немає');
  await go('board'); await shot('3-дошка');
  if (w > 900) { await page.locator('#bRows tr.brow[data-truck="1303"]').click().catch(() => {}); await page.waitForTimeout(900); await shot('4-дошка-розгортка'); }
  await go(process.env.TRIPS || 'sheet:Рейси'); await shot('5-рейси');
  for (const st of ['ready', 'wait', 'pick', 'man']) { cur = st;
    await page.evaluate(() => { const a = document.createElement('a'); a.dataset.trip = '1303-101'; a.href = '#'; document.body.appendChild(a); a.click(); a.remove(); }); await page.waitForTimeout(900);
    await page.evaluate(() => document.querySelectorAll('#trip .tc-sec').forEach(d => { d.open = true; })); const c = page.locator('#tripBrd'); if (await c.count()) await c.screenshot({ path: join(out, ['6-картка-' + st, w, theme].join('-') + '.png') }); else E.push('немає «Кордону» ' + st); }
  console.log(E.length ? '✗' : '✓', w, theme, E.join('; ')); bad += E.length; await ctx.close();
}
await browser.close(); srv.close(); process.exit(bad ? 1 : 0);
