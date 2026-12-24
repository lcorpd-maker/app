// 24.12: картка «Дороги за рахунками UTA» у «Результаті» — стани на штучному сервері. Запуск: UTA_XLSX=файл OTHER_XLSX=не-UTA XLSX_JS=xlsx.full.min.js node harness/uta-shot.mjs [папка]
import { chromium } from 'playwright';
import { readFile, mkdir } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), out = process.argv[2] || join(root, 'harness', 'out'), E = process.env;
const FX = JSON.parse(await readFile(join(root, 'harness', 'fixtures.json'), 'utf8')), R = FX.roles['керівник'];
const SV = createRequire(import.meta.url)(join(root, '..', 'lcorp-server', 'tools', 'fake-server.js')), g = SV.loadServer(SV.fakeData());   // підсумок файлу рахує справжній код сервера
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = await new Promise(res => { const s = createServer(async (q, r) => { const p = decodeURIComponent(q.url.split('?')[0]);
  try { const b = await readFile(join(root, p === '/' ? 'index.html' : p.slice(1))); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'text/html' }); r.end(b); } catch { r.writeHead(404); r.end(); } })
  .listen(0, '127.0.0.1', () => res({ url: 'http://127.0.0.1:' + s.address().port, close: () => s.close() })); });
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ executablePath: E.CHROME || undefined }); let bad = 0;
const U0 = R['km.price'].uta;
for (const s of (E.SHOTS || '1280x800:light,1536x900:dark,390x844:light').split(',')) {
  const [wh, theme] = s.split(':'), [w, h] = wh.split('x').map(Number); let empty = true, slow = 0, down = false; R['km.price'].uta = U0;
  const answer = d => { if (d.action === 'login.code' || d.action === 'me') return Object.assign({ token: 'mock' }, R.me); if (d.action === 'batch') return { ok: true, results: (d.calls || []).map(answer) };
    if (d.action === 'uta.import') { if (d.dry) return g.utaImport_({ role: 'керівник' }, d); empty = false; down = !!E.LATE; { const z = g.utaImport_({ role: 'керівник' }, Object.assign({}, d, { dry: true })); R['km.price'].uta = { last: '2026-12-31', gaps: [], sum: { all: Math.round(z.sum.sum), inTrips: z.inTrips, lost: z.lost, unknown: z.unknown, noId: z.noId, miss: z.miss } }; } return { ok: true, fresh: d.ops.length, was: 0, avg: {} }; }
    if (d.action === 'km.price' && empty) return Object.assign({}, R['km.price'], { uta: { last: '', gaps: [] }, trips: R['km.price'].trips.map(t => Object.assign({}, t, { roadsF: undefined })) });
    const k = d.action === 'list' ? 'list:' + d.sheet : d.action; return R[k] || (d.action === 'list' ? { ok: true, rows: [] } : { ok: true }); };
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, serviceWorkers: 'block' });
  await ctx.addInitScript(t => { localStorage.setItem('theme', t); localStorage.setItem('navhint_v47', '1'); localStorage.setItem('tour1_керівник', '1'); localStorage.setItem('tour2_керівник', '1');
    const o = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return /^news/i.test(k) ? '1' : o.call(this, k); }; }, theme);
  await ctx.route(/script\.google\.com/, async r => { let d = {}; try { d = JSON.parse(r.request().postData() || '{}'); } catch (e) {} if (d.action === 'uta.import' && slow) await new Promise(z => setTimeout(z, slow)); if (d.action === 'km.price' && down) return r.abort(); r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(answer(d)) }); });
  if (E.XLSX_JS) await ctx.route(/cdnjs/, async r => r.fulfill({ contentType: 'text/javascript', body: await readFile(E.XLSX_JS, 'utf8') }));
  const page = await ctx.newPage(), errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto(srv.url + '/', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#code', { state: 'visible' }); await page.fill('#code', '1234567890'); await page.press('#code', 'Enter');
  if (w < 760) { await page.waitForSelector('[data-l2more="price"]', { timeout: 20000 }); await page.click('[data-l2more="price"]'); }
  await page.waitForSelector('[data-k3res]', { timeout: 20000 }); await page.waitForTimeout(400); await page.click('[data-k3res=""] >> nth=0');
  await page.waitForSelector('#resUta', { timeout: 20000 });
  const pick = async f => { const [c] = await Promise.all([page.waitForEvent('filechooser'), page.locator('[data-uta="pick"]').press('Enter')]); await c.setFiles(f); };   // з клавіатури
  const shot = async n => { await page.waitForTimeout(250); const c = await page.evaluate(() => ({ h: document.documentElement.scrollWidth - document.documentElement.clientWidth, t: document.getElementById('resUta').innerText.slice(0, 700) }));
    if (c.h > 0) bad++; await page.locator('#resUta').screenshot({ path: join(out, 'uta-' + n + '-' + w + '-' + theme + '.png') }); console.log(n, w, theme, JSON.stringify(c)); };
  await shot('1-немає');
  if (E.OTHER_XLSX) { await pick(E.OTHER_XLSX); await page.waitForSelector('#resUta .res-bad'); await shot('2-не-той-файл'); }
  if (E.UTA_XLSX) { await pick(E.UTA_XLSX); await page.waitForSelector('[data-uta="save"]'); await shot('3-перегляд'); await page.screenshot({ path: join(out, 'uta-сторінка-' + w + '-' + theme + '.png'), fullPage: true });
    slow = 1500; await page.click('[data-uta="save"]'); await page.waitForTimeout(150); await shot('3а-зберігаю'); slow = 0; await page.waitForSelector('#resUta .res-ok');
    if (E.LATE) { await page.waitForFunction(() => /перерахунок не вдався/.test(document.getElementById('resUta').innerText)); await shot('3б-прибуток-старий'); down = false; await page.click('#resUta [data-resfr]'); }
    await page.waitForFunction(() => !/Перераховую/.test(document.getElementById('resUta').innerText)); await shot('4-записано'); await page.click('#resUta [data-resq="pre"]'); await page.waitForTimeout(700); await page.locator('#resList').screenshot({ path: join(out, 'uta-5-попередні-' + w + '-' + theme + '.png') }); await page.screenshot({ path: join(out, 'uta-сторінка-після-' + w + '-' + theme + '.png'), fullPage: true }); }
  if (errs.length) { bad++; console.log('✗', errs); } await ctx.close();
}
await browser.close(); srv.close(); process.exit(bad ? 1 : 0);
