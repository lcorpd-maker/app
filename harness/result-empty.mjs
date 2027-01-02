// 30.12: «Результат», за період немає рейсів з ціною за км — перемикач працює й пояснює причину. Запуск: node harness/result-empty.mjs [папка]
import { chromium } from 'playwright';
import { readFile, mkdir } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), out = process.argv[2] || join(root, 'harness', 'out');
const R = JSON.parse(await readFile(join(root, 'harness', 'fixtures.json'), 'utf8')).roles['керівник'], full = R['km.price'];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = createServer(async (q, r) => { const p = decodeURIComponent(q.url.split('?')[0]); try { const b = await readFile(join(root, p === '/' ? 'index.html' : p.slice(1))); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'text/html' }); r.end(b); } catch { r.writeHead(404); r.end(); } });
await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
await mkdir(out, { recursive: true });
let bad = 0; const ok = (c, m, x) => { console.log((c ? '✓ ' : '✗ ') + m, c ? '' : x ?? ''); if (!c) bad++; };
const none = cur => ({ cur, rows: [], n: 0, avg: null, km: 0, kmL: 0, fr: 0, empty: null, emptyKm: 0, gps: 0, estN: 0, loId: '', hiId: '', chk: 0, prof: null });
const ua = full.trips.filter(t => t.grp === 'ua' && t.profCur === 'UAH'), one = full.trips.find(t => t.grp === 'intl' && t.st === 'chk');
const chkT = { ...one, U: '2026-12-30', L: '2026-12-26', fr: 1500, frCur: 'EUR', frG: 1500, kmL: 1490, empty: 1800, all: 3290, v: .46, prof: -1358, profShare: -1358, profPure: -1316, roadsF: undefined, why: [{ k: 'out', t: 'ціна 0,46 €/км — більш ніж у 3 рази нижча за звичайну для типу (1,46 €); перевірте км і фрахт' }] };
const prof = { sum: -1358, n: 1, chk: 1, circles: 1, perCircle: -1358, perKm: -.41, perDay: -123, perTrip: -1358, idle: -42, pure: { sum: -1316, perKm: -.4, perDay: -120, perTrip: -1316 } };
const week = { ...full, factsP: { ...full.factsP, trips: 1, intl: 1, roads: 0, fuel: 0, salary: 0, chk: 1 }, pDays: 7, pFrom: '2026-12-23', today: '2026-12-30' };
const CASES = {   // відповідь сервера за тиждень; за рік — повна. mix — лише рейс по Україні в міжнародному кругорейсі, ще й з помилкою
  none: { ...week, factsP: { ...week.factsP, intl: 0, chk: 0 }, uta: { ...full.uta }, intl: none('EUR'), trips: ua },
  mix: { ...week, intl: { ...none('EUR'), prof }, trips: [...ua, { ...chkT, grp: 'ua', cur: 'UAH', from: 'Львів', to: 'Київ', fr: 15000, frCur: 'UAH', frG: 12500, kmL: 540, empty: 60, all: 600, v: 21, why: [{ k: 'dates', t: 'завантаження 10.12.26, розвантаження 30.12.26 — 20 дн.; схоже на помилку в даті' }] }].map(t => t.profCur === 'EUR' ? { ...t, st: 'short', all: 250, kmL: 250, empty: 0, v: 50 } : t), factsP: { ...week.factsP, intl: 0 } },
  shbad: { ...week, intl: { ...none('EUR'), prof }, trips: [...ua, { ...chkT, st: 'short', all: 250, kmL: 250, empty: 0, v: 6, why: [{ k: 'dates', t: 'завантаження 01.12.26, розвантаження 30.12.26 — 29 дн.; схоже на помилку в даті' }] }] }, chk: { ...week, intl: { ...none('EUR'), chk: 1, prof }, trips: [...ua, chkT] },
  short: { ...week, intl: none('EUR'), trips: [...ua, { ...one, st: 'short', why: undefined, profShare: null, prof: null, profPure: null }] }, uabad: { ...week, ua: none('UAH'), trips: [...full.trips.filter(t => t.grp === 'intl'), { ...chkT, grp: 'ua', cur: 'UAH', st: 'short', all: 250, kmL: 250, empty: 0, v: 50 }, { ...chkT, id: '1404-001', grp: 'ua', cur: 'UAH', profCur: 'UAH', v: 9 }] },
  ua0: { ...week, ua: none('UAH'), trips: full.trips.filter(t => t.grp === 'intl') }, both: { ...week, intl: none('EUR'), ua: none('UAH'), trips: [], factsP: { ...week.factsP, intl: 0 } } };
const YEAR = { ...full, pDays: 365, pFrom: '2025-12-30', intl: { ...full.intl, prof: { ...full.intl.prof, chk: full.trips.filter(t => t.why && t.why.length && t.profCur === 'EUR').length + 1 } }, trips: [...full.trips, { ...chkT, id: '1404-000', st: 'short', all: 250, kmL: 250, empty: 0, v: 6, why: week.trips.find(t => t.why && t.why.length).why }] };
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined });
for (const s of (process.env.SHOTS || 'none:1280x600:light,chk:1280x600:light,none:1536x730:dark,none:390x844:light,chk:390x844:dark,mix:1280x600:light,shbad:1280x600:light,short:1280x600:light,ua0:1280x600:light,uabad:1280x600:light,both:1280x600:light').split(',')) {
  const [k, wh, theme] = s.split(':'), [w, h] = wh.split('x').map(Number), ctx = await browser.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' });
  await ctx.addInitScript(t => { localStorage.setItem('theme', t); localStorage.setItem('navhint_v47', '1'); localStorage.setItem('tour1_керівник', '1'); localStorage.setItem('tour2_керівник', '1');
    const o = Storage.prototype.getItem; Storage.prototype.getItem = function (x) { return /^news/i.test(x) ? '1' : o.call(this, x); }; }, theme);
  const answer = d => { if (d.action === 'login.code' || d.action === 'me') return Object.assign({ token: 'mock' }, R.me); if (d.action === 'batch') return { ok: true, results: (d.calls || []).map(answer) };
    if (d.action === 'km.price') return d.days === 365 ? YEAR : CASES[k]; const a = d.action === 'list' ? 'list:' + d.sheet : d.action; return R[a] || (d.action === 'list' ? { ok: true, rows: [] } : { ok: true }); };
  await ctx.route(/script\.google\.com/, r => { let d = {}; try { d = JSON.parse(r.request().postData() || '{}'); } catch (e) {} r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(answer(d)) }); });
  const page = await ctx.newPage(), errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto('http://127.0.0.1:' + srv.address().port + '/', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#code', { state: 'visible' }); await page.fill('#code', '1234567890'); await page.press('#code', 'Enter');
  await page.waitForFunction(() => !!document.body.dataset.role, null, { timeout: 30000 });
  if (w < 760) { await page.waitForSelector('[data-l2more="price"]', { timeout: 20000 }); await page.click('[data-l2more="price"]'); }
  await page.waitForSelector('[data-k3res=""]', { timeout: 20000 }); await page.waitForTimeout(400); await page.click('[data-k3res=""] >> nth=0'); await page.waitForSelector('.res-sum', { timeout: 15000 }).catch(e => { console.log(errs); throw e; }); await page.waitForTimeout(300);
  const g = /^ua/.test(k) ? 'ua' : 'intl', st = () => page.evaluate(() => ({ on: (document.querySelector('.res-tab[aria-pressed="true"]') || { dataset: {} }).dataset.resg, none: (document.querySelector('.res-none') || {}).innerText || '', side: document.documentElement.scrollWidth > innerWidth }));
  const a = await st(); ok(k === 'both' || (a.on !== g && !a.none), s + ': спершу відкрито перевезення, де є ціна', a);
  if (k === 'short') {   // «Рік» з міжнародними → «Тиждень», перемикача не торкались: лишаються «Міжнародні»
    const go = n => page.click('[data-resd="' + n + '"]').then(() => page.waitForFunction(n => document.querySelector('.res-per [data-resd="' + n + '"]').getAttribute('aria-pressed') === 'true' && document.querySelector('.res-sum'), n));
    await page.reload(); await page.waitForSelector('[data-k3res=""]', { timeout: 20000 }); await page.waitForTimeout(400); await page.evaluate(() => localStorage.setItem('k3kmd', '365')); await page.click('[data-k3res=""] >> nth=0'); await page.waitForSelector('.res-types'); const y = await st(); await go(7); const x = await st(); ok(y.on === 'intl' && x.on === 'intl' && x.none, s + ': «Рік» → «Тиждень» не міняє перевезення', [y, x]); }
  if (k === 'mix') {   // короткий рейс по Україні з помилкою, прибуток якого в міжнародному кругорейсі, — на «Міжнародних», не тут
    const x = await page.evaluate(() => document.querySelector('.res-sum').innerText); ok(!/лише в прибутку/.test(x) && /1 рейс з помилкою — на вкладці «Міжнародні»/.test(x), s + ': прибуток в іншій валюті не приписано «Україні»', x); }
  if (k === 'none' && w > 760) {   // обрали тип кузова в «Україні» — зміна періоду не перекидає на «Міжнародні»
    const b0 = page.locator('.res-trn').first(); await b0.click(); await page.click('[data-resd="365"]'); await page.waitForFunction(() => document.querySelector('.res-per [data-resd="365"]').getAttribute('aria-pressed') === 'true' && document.querySelector('.res-types')); const x = await st(); ok(x.on === 'ua', s + ': після зміни періоду — те саме перевезення', x);
    await page.click('[data-resd="7"]'); await page.waitForFunction(() => document.querySelector('.res-per [data-resd="7"]').getAttribute('aria-pressed') === 'true' && document.querySelector('.res-types')); }
  await page.click('[data-resg="' + g + '"]'); await page.waitForTimeout(200); const b = await st();
  ok(b.on === g && b.none, s + ': перемикач перемкнувся й пояснює', b); console.log('   ' + b.none.replace(/\n+/g, ' | ')); ok(!b.side, s + ': без прокрутки вбік');
  await page.screenshot({ path: join(out, 'result-empty-' + k + '_' + w + '_' + theme + '.png'), fullPage: true });
  if (k === 'uabad') { const x = await page.evaluate(() => [document.querySelector('.res-none'), document.querySelector('#resChk')].map(e => /1 рейс з помилкою — на вкладці «Міжнародні»/.test((e || {}).innerText || ''))); ok(x[0] && x[1], s + ': про помилку на сусідній вкладці сказано в поясненні й у списку', x); }
  if (/^(chk|mix|shbad)$/.test(k)) { await page.click('[data-resgo="chk"] >> nth=0'); ok(await page.isVisible('#resChk'), s + ': «з помилкою в даних» веде до списку'); }
  await page.click('.res-none [data-resd="365"]'); await page.waitForSelector('.res-types', { timeout: 20000 }); const c = await st();
  if (k === 'mix') {   // ціна є, а помилки ще й у рейсі до 300 км: скільки в сумі, стільки й у списку
    const n = await page.evaluate(() => ({ sum: (document.querySelector('.res-kl2 [data-resgo="chk"]') || {}).textContent, list: document.querySelectorAll('#resChk .res-ci').length })); ok(+((n.sum || '').match(/є (\d+)/) || [])[1] === n.list, s + ': «у сумі є N» = рейсів у списку', n); }
  ok(c.on === g && !c.none, s + ': за рік — те саме перевезення з числами', c);
  ok(!errs.length, s + ': без помилок JS', errs); await ctx.close();
}
await browser.close(); srv.close(); console.log(bad ? 'ВАДИ: ' + bad : 'Усе гаразд'); process.exit(bad ? 1 : 0);
