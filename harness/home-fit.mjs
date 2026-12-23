#!/usr/bin/env node
// Головна на один екран (принцип 2 «Основ»): міряє вертикальну й горизонтальну прокрутку головних на штучному сервері (вигадані дані).
// CHROME=/usr/bin/google-chrome ROLES=керівник,механік WIDTHS=1536,1280,390 THEMES=light node harness/home-fit.mjs /tmp/fit
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), out = process.argv[2] || join(root, 'harness', 'out');
const FX = JSON.parse(await readFile(process.env.FIX || join(root, 'harness', 'fixtures.json'), 'utf8'));
const SIZES = { 390: 844, 1280: 600, 1440: 790, 1536: 730, 1920: 950 };
const widths = (process.env.WIDTHS || '1536,1280,390').split(',').map(Number), themes = (process.env.THEMES || 'light').split(','), roles = (process.env.ROLES || 'керівник,механік').split(',');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = await new Promise(res => { const s = createServer(async (q, r) => { const p = decodeURIComponent(q.url.split('?')[0]);
  try { const b = await readFile(join(root, p === '/' ? 'index.html' : p.slice(1))); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'text/html' }); r.end(b); } catch { r.writeHead(404); r.end(); } })
  .listen(0, '127.0.0.1', () => res({ url: 'http://127.0.0.1:' + s.address().port, close: () => s.close() })); });
await mkdir(out, { recursive: true });
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}); let bad = 0;
for (const theme of themes) for (const role of roles) for (const w of widths) {
  const ctx = await browser.newContext({ viewport: { width: w, height: SIZES[w] || 800 }, serviceWorkers: 'block' });
  await ctx.addInitScript(([t, hint]) => { try { localStorage.setItem('theme', t); const o = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return (hint ? /^news|^tour/i : /^news|^tour|^navhint/i).test(k) ? '1' : o.call(this, k); }; } catch (e) {} }, [theme, !!process.env.HINT]);   // HINT=1 — з разовою підказкою «Розділи в меню», як у людей, що її не закрили
  const R = FX.roles[role];
  const ans = d => {
    if (d.action === 'login.code' || d.action === 'me') return Object.assign({ token: 'mock' }, R.me);
    if (d.action === 'batch') return { ok: true, results: (d.calls || []).map(ans) };
    return R[d.action === 'list' ? 'list:' + d.sheet : d.action] || (d.action === 'list' ? { ok: true, rows: [] } : { ok: true }); };
  await ctx.route(/script\.google\.com/, rt => { let d = {}; try { d = JSON.parse(rt.request().postData() || '{}'); } catch (e) {} rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(ans(d)) }); });
  const page = await ctx.newPage(); const E = []; page.on('pageerror', e => E.push(e.message));
  await page.goto(srv.url + '/', { waitUntil: 'domcontentloaded' }); await page.fill('#code', '1234567890'); await page.press('#code', 'Enter');
  await page.waitForFunction(() => !!document.body.dataset.role); await page.waitForTimeout(2500);
  const a = await page.evaluate(() => { const de = document.documentElement; return { hs: de.scrollWidth - de.clientWidth, vs: de.scrollHeight - innerHeight }; });
  const cut = await page.evaluate(() => [...document.querySelectorAll('.l2-bs .l2-cv1, .l2-bb, .sv-c .sv-1')].filter(e => e.offsetParent).flatMap(e => { const s = e.querySelector('.l2-stay, .sv-r'); if (!s) return []; const b = (e.closest('button') || e).getBoundingClientRect(), r = s.getBoundingClientRect(); return r.right > b.right - 1 || s.scrollWidth > s.clientWidth + 1 && s.clientWidth ? [e.textContent.trim().slice(0, 20)] : []; })); if (cut.length) E.push('дні обрізано: ' + cut.join(', '));   // на базі видно, скільки стоїть
  const cutN = await page.evaluate(() => [...document.querySelectorAll('.sv-c .sv-n')].filter(e => e.offsetParent && e.scrollWidth > e.clientWidth + 1 && !/—$/.test(e.textContent)).map(e => e.textContent)); if (cutN.length) E.push('номер чи причіп обрізано: ' + cutN.join(', '));
  if (a.hs > 0) E.push('вбік ' + a.hs); if (a.vs > 0) E.push('вниз ' + a.vs);
  const f = join(out, ['головна', role, w, theme].join('-') + '.png'); await page.screenshot({ path: f, fullPage: !!process.env.FULL });
  console.log((E.length ? '✗ ' : '✓ ') + f.split('/').pop(), E.join('; ')); bad += E.length; await ctx.close();
}
await browser.close(); srv.close(); process.exit(bad ? 1 : 0);
