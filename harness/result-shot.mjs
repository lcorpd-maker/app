// З-027: знімки вкладки «Результат» на штучному сервері (harness/fixtures.json). Запуск: node harness/result-shot.mjs [папка]
import { chromium } from 'playwright';
import { readFile, mkdir } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), out = process.argv[2] || join(root, 'harness', 'out');
const FX = JSON.parse(await readFile(join(root, 'harness', 'fixtures.json'), 'utf8')), R = FX.roles['керівник'];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = await new Promise(res => { const s = createServer(async (q, r) => { const p = decodeURIComponent(q.url.split('?')[0]);
  try { const b = await readFile(join(root, p === '/' ? 'index.html' : p.slice(1))); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'text/html' }); r.end(b); } catch { r.writeHead(404); r.end(); } })
  .listen(0, '127.0.0.1', () => res({ url: 'http://127.0.0.1:' + s.address().port, close: () => s.close() })); });
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined });
const answer = d => { if (d.action === 'login.code' || d.action === 'me') return Object.assign({ token: 'mock' }, R.me); if (d.action === 'batch') return { ok: true, results: (d.calls || []).map(answer) };
  const k = d.action === 'list' ? 'list:' + d.sheet : d.action; return R[k] || (d.action === 'list' ? { ok: true, rows: [] } : { ok: true }); };
const shots = (process.env.SHOTS || '1440x900:light,1440x900:dark,1280x800:light,390x844:light').split(',');
let bad = 0;
for (const s of shots) {
  const [wh, theme, extra] = s.split(':'), [w, h] = wh.split('x').map(Number);
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' });
  await ctx.addInitScript(t => { localStorage.setItem('theme', t); localStorage.setItem('navhint_v47', '1'); localStorage.setItem('tour1_керівник', '1'); localStorage.setItem('tour2_керівник', '1');
    const o = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return /^news/i.test(k) ? '1' : o.call(this, k); }; }, theme);
  await ctx.route(/script\.google\.com/, r => { let d = {}; try { d = JSON.parse(r.request().postData() || '{}'); } catch (e) {} r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(answer(d)) }); });
  const page = await ctx.newPage(), errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto(srv.url + '/', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#code', { state: 'visible' }); await page.fill('#code', '1234567890'); await page.press('#code', 'Enter');
  await page.waitForFunction(() => !!document.body.dataset.role, null, { timeout: 30000 });
  if (w < 760) { await page.waitForSelector('[data-l2more="price"]', { timeout: 20000 }); await page.click('[data-l2more="price"]'); }
  try { await page.waitForSelector('[data-k3res]', { timeout: 20000 }); } catch (e) { await page.screenshot({ path: join(out, 'fail.png') }); console.log(errs, await page.evaluate(() => document.querySelector('main').innerText.slice(0, 600))); throw e; } await page.waitForTimeout(500);
  await page.click('[data-k3res=""] >> nth=0');
  await page.waitForSelector('.res-sum', { timeout: 20000 }); await page.waitForTimeout(400);
  if (extra === 'type') { await page.click('.res-ty [data-rest="Тент"]'); await page.waitForTimeout(200); }
  if (extra === 'ua') { await page.click('[data-resg="ua"]'); await page.waitForTimeout(200); }
  const a = await page.evaluate(() => { const de = document.documentElement, o = [];
    document.querySelectorAll('#result .card').forEach(c => { const cr = c.getBoundingClientRect(); if (/(auto|scroll)/.test(getComputedStyle(c).overflowX)) return;
      c.querySelectorAll('*').forEach(el => { if (el.closest('.res-tw')) return; const r = el.getBoundingClientRect(); if (r.width > 1 && (r.right - cr.right > 2 || cr.left - r.left > 2)) o.push((el.className || el.tagName) + ' ' + Math.round(r.right - cr.right)); }); });
    return { h: Math.max(0, de.scrollWidth - de.clientWidth), over: o.slice(0, 5) }; });
  const f = join(out, 'результат-' + w + '-' + theme + (extra ? '-' + extra : '') + '.png');
  await page.screenshot({ path: f, fullPage: true });
  const fail = a.h > 0 || a.over.length || errs.length; if (fail) bad++;
  console.log((fail ? '✗ ' : '✓ ') + f.split('/').pop(), JSON.stringify({ hScroll: a.h, over: a.over, errs }));
  await ctx.close();
}
await browser.close(); srv.close(); process.exit(bad ? 1 : 0);
