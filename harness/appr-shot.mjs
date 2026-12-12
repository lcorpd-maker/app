// 12.12: знімки «Затвердити» зарплату (гроші водіїв, ч.2) на штучному сервері. Запуск: CHROME=… node harness/money-shot.mjs [папка]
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
    if (d.action === 'pay.approve') return { ok: true, id: 'AP-X', total: 11210.2, analytics: 'записано: Аналітика 1303, AY20' };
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
    const f = join(out, 'затвердити-' + name + '-' + w + '-' + theme + '.png'); await page.screenshot({ path: f });
    const fail = a.h > 0 || errs.length; if (fail) bad++; console.log((fail ? '✗ ' : '✓ ') + f.split('/').pop(), JSON.stringify({ hScroll: a.h, errs })); };
  try { await steps(page, shot); } catch (e) { bad++; console.log('✗ ' + role + ' ' + w + ': ' + e.message); await page.screenshot({ path: join(out, 'затвердити-помилка-' + role + '-' + w + '.png') }); }
  await ctx.close();
}
const openAll = async page => { await page.evaluate(() => document.querySelector('[data-nav="circ"]').click()); await page.waitForSelector('.cr-r');
  for (let k = 0; k < 6; k++) { const n = await page.evaluate(() => { const b = [...document.querySelectorAll('.tb-mh[aria-expanded="false"]')][0]; if (b) { b.click(); return 1; } return 0; }); if (!n) break; await page.waitForTimeout(150); } };
const circ = async (page, shot) => {
  await openAll(page);
  await page.click('.cr-r[data-crid="C1101-1"]'); await page.waitForSelector('[data-crapx]');
  await page.evaluate(() => document.querySelector('[data-crapx]').scrollIntoView({ block: 'center' })); await shot('затверджено');
  await page.click('.cr-r[data-crid="C1101-1"]');
  await page.click('.cr-r[data-crid="C1303-1"]'); await page.waitForSelector('[data-crap]');
  await page.evaluate(() => document.querySelector('[data-crap]').scrollIntoView({ block: 'center' })); await shot('кнопка');
  await page.click('[data-crap]'); await page.waitForSelector('.ap-dlg'); await shot('вікно-порожнє');
  await page.click('[data-apadd]'); await page.fill('[data-ap="s"][data-i="0"]', '+1500'); await page.fill('[data-ap="y"][data-i="0"]', 'простій на кордоні 2 дні');
  await page.click('[data-apadd]'); await page.fill('[data-ap="s"][data-i="1"]', '−500'); await page.fill('[data-ap="y"][data-i="1"]', 'штраф за паркування');
  await shot('вікно');
  await page.click('.ap-dlg [data-a="1"]'); await page.waitForSelector('.ap-dlg', { state: 'detached' }); await page.waitForSelector('[data-crapx]');
  await page.evaluate(() => document.querySelector('[data-crapx]').scrollIntoView({ block: 'center' })); await shot('після');
};
const pair = async (page, shot) => { await openAll(page); await page.click('.cr-r[data-crid="C1707-1"]'); await page.waitForSelector('[data-crap]');
  await page.click('[data-crap]'); await page.waitForSelector('.ap-dlg'); await page.click('[data-apadd]'); await shot('вікно-пара'); };
for (const [w, h, t] of [[1280, 600, 'light'], [1440, 790, 'dark'], [1536, 730, 'light'], [390, 844, 'light']]) await run('керівник', w, h, t, circ);
for (const [w, h, t] of [[1440, 790, 'light'], [390, 844, 'dark']]) await run('керівник', w, h, t, pair);
const drvPay = async (page, shot) => { await page.evaluate(() => { const b = document.querySelector('[data-q="pay"]'); if (b) b.click(); });
  await page.waitForSelector('.pyc', { timeout: 10000 }); await page.evaluate(() => { const d = [...document.querySelectorAll('.pyc')].find(x => /C1101-1/.test(x.textContent)); if (d) { d.open = true; d.scrollIntoView(); } }); await shot('водій'); };
for (const [w, h, t] of [[390, 844, 'light'], [390, 844, 'dark']]) await run('водій', w, h, t, drvPay);
await browser.close(); srv.close(); process.exit(bad ? 1 : 0);
