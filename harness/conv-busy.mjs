#!/usr/bin/env node
// Конвеєр у завантажений день: багато машин «по Україні» (вигадані). Падає, якщо плашки чи назви етапів налазять одна на одну, номер обрізано або сторінка їде вбік.
// CHROME=/usr/bin/google-chrome ROLES=керівник,логіст WIDTHS=1280,1440,1536,1920 CASES=1,0,5,0;3,1,8,2 node harness/conv-busy.mjs [тека для знімків]
// CASES — скільки машин на етапах: завантаження, розмитнення, дорога, розвантаження.
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), out = process.argv[2];
const list = (k, d) => (process.env[k] || d).split(k === 'CASES' ? ';' : ',');
const roles = list('ROLES', 'керівник,логіст'), widths = list('WIDTHS', '1280,1440,1536,1920').map(Number), themes = list('THEMES', 'light');
const cases = list('CASES', '1,0,5,0;3,1,8,2').map(c => c.split(',').map(Number));
const SIZES = { 390: 844, 1280: 600, 1440: 790, 1536: 730, 1920: 950 };
const ST = [['завантаження', 'wUA'], ['розмитнення', 'cUA'], ['дорога', 'rUA'], ['розвантаження', 'wUA']];
const RT = [['Мостиська', 'Городок'], ['Бровари', 'ІФ'], ['Ізмаїл', 'Дніпро'], ['Кропивницький', 'Івано-Франківськ']];
const raw = await readFile(process.env.FIX || join(root, 'harness', 'fixtures.json'), 'utf8');
function busy(role, n) {   // відповіді ролі, де рядок «Україна» — із заданою кількістю машин
  const R = JSON.parse(raw).roles[role];
  const walk = o => { if (!o || typeof o !== 'object') return; const dom = Array.isArray(o.rows) && Array.isArray(o.free) && o.rows.find(r => r && r.lane === 'dom' && r.cells);
    if (dom) { let i = 0; const was = Object.values(dom.cells).flat().map(c => c.truck); if (o.onBase) o.onBase = o.onBase.filter(t => !was.includes(t)); dom.cells = {}; dom.stages = {}; const ids = {};
      ST.forEach(([s, k], j) => { dom.stages[s] = n[j]; ids[s] = []; for (let q = 0; q < n[j]; q++) { i++; const t = String(3000 + i * 11), [from, to] = RT[i % 4]; ids[s].push(t); (dom.cells[k] = dom.cells[k] || []).push({ truck: t, sub: s, from, to, trl: i % 2 ? 'BC' + t + 'XT' : '', body: 'тент', mv: ['go', 'stop', 'off'][i % 3] }); } });
o.free.forEach((f, q) => { if (q % 2) f.base = { stay: '5 днів' }; });   // етап «База» — за FIX (FAKE_BASE у штучному сервері)
      dom.n = i; if (o.n) o.n.dom = i;
      const v = o.view && o.view.rows.find(r => r.lane === 'dom'); if (v) { v.n = i; v.st.forEach(s => { s.t = ids[s.k] || []; s.n = s.t.length; s.t.forEach(t => { o.view.chips[t] = {}; }); }); } }
    Object.values(o).forEach(walk); };
  walk(R); return R; }
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = await new Promise(res => { const s = createServer(async (q, r) => { const p = decodeURIComponent(q.url.split('?')[0]);
  try { const b = await readFile(join(root, p === '/' ? 'index.html' : p.slice(1))); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'text/html' }); r.end(b); } catch { r.writeHead(404); r.end(); } })
  .listen(0, '127.0.0.1', () => res({ url: 'http://127.0.0.1:' + s.address().port, close: () => s.close() })); });
if (out) await mkdir(out, { recursive: true });
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}); let bad = 0;
const jobs = roles.flatMap(role => widths.flatMap(w => themes.flatMap(theme => cases.map(n => ({ role, w, theme, n })))));
async function one({ role, w, theme, n }) {
  const R = busy(role, n), ctx = await browser.newContext({ viewport: { width: w, height: SIZES[w] || 800 }, serviceWorkers: 'block' });
  await ctx.addInitScript(t => { try { localStorage.setItem('theme', t); const o = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return /^news|^tour|^navhint/i.test(k) ? '1' : o.call(this, k); }; } catch (e) {} }, theme);
  const ans = d => d.action === 'login.code' || d.action === 'me' ? Object.assign({ token: 'mock' }, R.me) : d.action === 'batch' ? { ok: true, results: (d.calls || []).map(ans) }
    : R[d.action === 'list' ? 'list:' + d.sheet : d.action] || (d.action === 'list' ? { ok: true, rows: [] } : { ok: true });
  await ctx.route(/script\.google\.com/, rt => { let d = {}; try { d = JSON.parse(rt.request().postData() || '{}'); } catch (e) {} rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(ans(d)) }); });
  const page = await ctx.newPage(), E = []; page.on('pageerror', e => E.push(e.message));
  await page.goto(srv.url + '/', { waitUntil: 'domcontentloaded' }); await page.fill('#code', '1234567890'); await page.press('#code', 'Enter');
  await page.waitForFunction(() => !!document.body.dataset.role); await page.waitForTimeout(2500);
  const check = () => page.evaluate(() => { const E = [], de = document.documentElement;
    const L = [...document.querySelectorAll('.l2-cvg .l2-cv, .l2-uas > small, .sv .sv-c, .sv .sv-h, .l2-mini .l2-cv, .l2-cvp .l2-cv')].filter(e => e.offsetParent).map(e => ({ t: e.textContent.trim().slice(0, 14), r: e.getBoundingClientRect(), e }));
    if (!L.length) E.push('плашок не знайдено');
    L.forEach((a, i) => L.slice(i + 1).forEach(b => { const x = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left), y = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top); if (x > 1 && y > 1) E.push('«' + a.t + '» на «' + b.t + '» ' + Math.round(x) + '×' + Math.round(y)); }));
    L.forEach(a => { const b = a.e.querySelector('b'); if (b && /^\d{4}$/.test(b.textContent) && b.getBoundingClientRect().right > a.r.right + 1) E.push('обрізано номер ' + b.textContent); });
    if (de.scrollWidth > de.clientWidth) E.push('вбік ' + (de.scrollWidth - de.clientWidth)); return { E, vs: de.scrollHeight - innerHeight }; });
  if (w === 390 && role === 'керівник') { await page.locator('#k3Conv button').first().click(); await page.waitForTimeout(500); }   // на телефоні керівника Конвеєр згорнуто в рядок
  const a = await check(); E.push(...a.E);
  const f = ['завантажений', role, w, theme, n.join('-')].join('-') + '.png'; if (out) await page.screenshot({ path: join(out, f), fullPage: w === 390 });
  const more = page.locator('.l2-cvm[data-l2more="conv"]:visible').first(); if (await more.count()) { await more.click(); await page.waitForTimeout(500); (await check()).E.forEach(x => E.push('розгорнуто: ' + x)); }
  console.log((E.length ? '✗ ' : '✓ ') + f, a.vs > 0 && w > 390 ? '(вниз ' + a.vs + ')' : '', [...new Set(E)].slice(0, 6).join('; ')); bad += E.length; await ctx.close(); }
await Promise.all([0, 1, 2, 3].map(async () => { while (jobs.length) await one(jobs.shift()); }));
await browser.close(); srv.close(); process.exit(bad ? 1 : 0);
