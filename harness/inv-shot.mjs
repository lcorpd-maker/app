// 12.12 (З-039): знімки картки бухгалтера «Чернетки в BAS» у чотирьох станах на штучному сервері. Запуск: CHROME=… node harness/inv-shot.mjs [папка]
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
const R = FX.roles['бухгалтер'], inv0 = R.inv, t0 = inv0.todo.find(t => t.sent) || inv0.todo.find(t => t.id === '1909-100') || t0, id0 = t0.id;   // сайт першим показує переданий логістом рейс
const ok = t => ({ ok: true, t });
const STATES = {
  'перевірка': { st: '', checks: [ok('код клієнта є'), ok('зразок: рахунок № 150 від 20.11.2026, договір як у ньому'), ok('один рядок послуги, як у зразку'), ok('сума ' + t0.sum + ' ' + t0.cur), ok('чернетки на цей рейс у BAS ще немає')], can: true, why: '' },
  'не-можна': { st: '', checks: [ok('код клієнта є'), { ok: false, t: 'у BAS ще немає рахунків цьому клієнту — перший зробіть вручну' }, ok('сума ' + t0.sum + ' ' + t0.cur), ok('чернетки на цей рейс у BAS ще немає')], can: false, why: 'у BAS ще немає рахунків цьому клієнту — перший зробіть вручну' },
  'два-рядки': { st: '', checks: [ok('код клієнта є'), ok('зразок: рахунок № 150 від 20.11.2026, договір як у ньому'), ok('два рядки: до м/п Краківець і після'), ok('сума ' + t0.sum + ' ' + t0.cur)], can: true, why: '',
    two: { parts: [Math.round(t0.sum * 0.2 * 100) / 100, Math.round(t0.sum * 0.8 * 100) / 100], how: 'tpl', note: 'частки як у рахунку № 150 від 20.11.2026', labels: ['до м/п Краківець', 'після м/п Краківець'] } },   // 14.12: вигадані суми
  'у-черзі': { st: 'queued', checks: [], can: false },
  'чернетка': { st: 'draft', inv: { num: '1012', date: '2026-12-08', posted: false }, act: { num: '1018', date: '2026-12-08', posted: false }, checks: [], can: false },
  'проведено': { st: 'posted', inv: { num: '1012', date: '2026-12-08', posted: true }, act: { num: '1018', date: '2026-12-08', posted: true }, checks: [], can: false },
  'помилка': { st: 'error', err: 'BAS: 400 поле «Номенклатура» не заповнено', checks: [ok('код клієнта є'), ok('зразок: рахунок № 150 від 20.11.2026, договір як у ньому')], can: true, why: '' }
};
let bad = 0;
async function run(name, w, h, theme) {
  const inv = JSON.parse(JSON.stringify(inv0)); inv.bas = { mode: 'test', by: { [id0]: STATES[name] } };
  const answer = d => { if (d.action === 'login.code' || d.action === 'me') return Object.assign({ token: 'mock' }, R.me); if (d.action === 'batch') return { ok: true, results: (d.calls || []).map(answer) };
    if (d.action === 'inv') return inv; const k = d.action === 'list' ? 'list:' + d.sheet : d.action; return R[k] || (d.action === 'list' ? { ok: true, rows: [] } : { ok: true }); };
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' });
  await ctx.addInitScript(([t]) => { localStorage.setItem('theme', t); localStorage.setItem('navhint_v47', '1'); localStorage.setItem('tour1_бухгалтер', '1'); localStorage.setItem('tour2_бухгалтер', '1');
    const o = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return /^news|^tour|intro|onb/i.test(k) ? '1' : o.call(this, k); }; }, [theme]);
  await ctx.route(/script\.google\.com/, r => { let d = {}; try { d = JSON.parse(r.request().postData() || '{}'); } catch (e) {} r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(answer(d)) }); });
  const page = await ctx.newPage(), errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto(srv.url + '/', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#code', { state: 'visible' }); await page.fill('#code', '1234567890'); await page.press('#code', 'Enter');
  await page.waitForFunction(() => !!document.body.dataset.role, null, { timeout: 30000 });
  try {
    await page.waitForSelector('#bzRc .bz-sec', { timeout: 15000 }); await page.waitForTimeout(600);
    await page.evaluate(() => { const e = document.querySelector('#bzRc .bz-chk, #bzRc .bz-chk1, #bzRc .bz-doc, #bzRc .bz-note, #bzRc #bzDraft'); if (e) e.scrollIntoView({ block: 'center' }); });
    const a = await page.evaluate(() => ({ h: Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth), v: Math.max(0, document.documentElement.scrollHeight - document.documentElement.clientHeight), has: !!document.querySelector('#bzRc .bz-chk, #bzRc .bz-chk1, #bzRc .bz-doc, #bzRc .bz-note, #bzRc #bzDraft') }));
    const f = join(out, 'bas-' + name + '-' + w + '-' + theme + '.png'); await page.screenshot({ path: f });
    const fail = a.h > 0 || errs.length || !a.has; if (fail) bad++; console.log((fail ? '✗ ' : '✓ ') + f.split('/').pop(), JSON.stringify({ hScroll: a.h, vScroll: a.v, block: a.has, errs }));
  } catch (e) { bad++; console.log('✗ ' + name + ' ' + w + ': ' + e.message); }
  await ctx.close();
}
for (const n of Object.keys(STATES)) await run(n, 1536, 730, 'light');
for (const n of Object.keys(STATES)) await run(n, 1280, 600, 'light');
for (const n of ['перевірка', 'два-рядки', 'чернетка']) { await run(n, 1536, 730, 'dark'); await run(n, 390, 844, 'light'); }
await browser.close(); srv.close(); process.exit(bad ? 1 : 0);
