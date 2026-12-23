// 12.12: знімки «Видали гроші водію» (гроші водіїв, ч.1) на штучному сервері. Запуск: CHROME=… node harness/money-shot.mjs [папка]
import { chromium } from 'playwright';
import { readFile, mkdir } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), out = process.argv[2] || join(root, 'harness', 'out');
const FX = JSON.parse(await readFile(join(root, 'harness', 'fixtures.json'), 'utf8'));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = await new Promise(res => { const s = createServer(async (q, r) => { const p = decodeURIComponent(q.url.split('?')[0]);
  try { const b = await readFile(join(root, p === '/' ? 'index.html' : p.slice(1))); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'text/html' }); r.end(b); } catch { r.writeHead(404); r.end(); } })
  .listen(0, '127.0.0.1', () => res({ url: 'http://127.0.0.1:' + s.address().port, close: () => s.close() })); });
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined });
let bad = 0;
async function run(role, w, h, theme, steps) {
  const R = FX.roles[role];
  const answer = d => { if (d.action === 'login.code' || d.action === 'me') return Object.assign({ token: 'mock' }, R.me); if (d.action === 'batch') return { ok: true, results: (d.calls || []).map(answer) };
    if (d.action === 'money.list' && d.sum) { const k = 'money.list:' + (process.env.WID || d.worker); if (R[k]) return R[k]; }   // WID=D01|D02|D05|D06 — чий підсумок показати
    if (d.action === 'money.list') return { ok: true, list: (((FX.roles['керівник']['circles.boss'] || {}).circles || []).find(c => c.given) || {}).given || [] };
    const k = d.action === 'list' ? 'list:' + d.sheet : d.action; return R[k] || (d.action === 'list' ? { ok: true, rows: [] } : { ok: true }); };
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' });
  await ctx.addInitScript(([t, r]) => { localStorage.setItem('theme', t); localStorage.setItem('navhint_v47', '1'); localStorage.setItem('tour1_' + r, '1'); localStorage.setItem('tour2_' + r, '1');
    const o = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return /^news|^tour|intro|onb/i.test(k) ? '1' : o.call(this, k); }; }, [theme, role]);
  await ctx.route(/script\.google\.com/, r => { let d = {}; try { d = JSON.parse(r.request().postData() || '{}'); } catch (e) {} r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(answer(d)) }); });
  const page = await ctx.newPage(), errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto(srv.url + '/', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#code', { state: 'visible' }); await page.fill('#code', '1234567890'); await page.press('#code', 'Enter');
  await page.waitForFunction(() => !!document.body.dataset.role, null, { timeout: 30000 });
  await page.waitForTimeout(800);
  const shot = async name => { await page.waitForTimeout(400);
    const a = await page.evaluate(() => ({ h: Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth) }));
    const f = join(out, 'гроші-' + name + '-' + w + '-' + theme + '.png'); await page.screenshot({ path: f });
    const fail = a.h > 0 || errs.length; if (fail) bad++; console.log((fail ? '✗ ' : '✓ ') + f.split('/').pop(), JSON.stringify({ hScroll: a.h, errs })); };
  try { await steps(page, shot); } catch (e) { bad++; console.log('✗ ' + role + ' ' + w + ': ' + e.message); await page.screenshot({ path: join(out, 'гроші-помилка-' + role + '-' + w + '.png') }); }
  await ctx.close();
}
const circ = async (page, shot) => {
  await page.evaluate(() => document.querySelector('[data-nav="circ"]').click()); await page.waitForSelector('.cr-r');
  const m = await page.evaluate(() => { const r = document.querySelector('.cr-r[data-crid="1101-42"]'); return !!r; });
  if (!m) await page.evaluate(() => { const b = document.querySelector('[data-crm="now"]'); if (b) b.click(); });
  await page.click('.cr-r[data-crid="1101-42"]'); await page.waitForSelector('[data-crmg]');
  await page.evaluate(() => document.querySelector('[data-crmg]').scrollIntoView({ block: 'center' })); await shot('кругорейс');
  await page.click('[data-crmg]'); await page.waitForSelector('.ask-wrap'); await shot('вікно');
};
const drivers = async (page, shot) => {
  await page.evaluate(() => document.querySelector('[data-nav="drivers"]').click()); await page.waitForSelector('#pkList button');
  await page.evaluate(() => { const b = document.querySelector('#pkList [data-pko], #pkList .pk-r, #pkList li button'); if (b) b.click(); });
  await page.waitForSelector('[data-pkmg]', { timeout: 10000 }); await shot('водії-панель');
  await page.click('[data-pkmg]'); await page.waitForSelector('.mg-dlg'); await shot('водії-вікно');
};
const driver = async (page, shot) => {
  await page.evaluate(() => { const b = document.querySelector('[data-q="exp"]'); if (b) b.click(); });
  await page.waitForSelector('[data-em="got"]', { timeout: 10000 }); await page.click('[data-em="got"]'); await shot('водій-під-звіт');
  await page.click('[data-exgk="av"]'); await shot('водій-аванс');
};
if (!process.env.WID) for (const [w, h, t] of [[1280, 600, 'light'], [1440, 790, 'dark'], [1536, 730, 'light'], [390, 844, 'light']]) await run('керівник', w, h, t, circ);
for (const [w, h, t] of [[1536, 730, 'light'], [390, 844, process.env.WID ? 'dark' : 'light']]) await run('логіст', w, h, t, drivers);
if (process.env.WID) for (const [w, h, t] of [[1280, 600, 'light'], [390, 844, 'dark']]) await run('керівник', w, h, t, drivers);   // керівник бачить і гроші під звіт
if (!process.env.WID) for (const [w, h, t] of [[390, 844, 'light'], [390, 844, 'dark']]) await run('водій', w, h, t, driver);
await browser.close(); srv.close(); process.exit(bad ? 1 : 0);
