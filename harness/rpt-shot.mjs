// 29.12: «Звіт кругорейсу» водія — спідометр з Freetrack. Вигадані дані. Запуск: node harness/rpt-shot.mjs [папка]; THEMES=light,dark
import { chromium } from 'playwright';
import { readFile, mkdir } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), out = process.argv[2] || join(root, 'harness', 'out'), R = JSON.parse(await readFile(join(root, 'harness', 'fixtures.json'), 'utf8')).roles['водій'];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' }, H = 36e5, now = Date.now(), at = new Date(now - 60e3).toISOString();
const srv = createServer(async (q, r) => { const p = decodeURIComponent(q.url.split('?')[0]); try { const b = await readFile(join(root, p === '/' ? 'index.html' : p.slice(1))); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'text/html' }); r.end(b); } catch { r.writeHead(404); r.end(); } }); await new Promise(r => srv.listen(0, '127.0.0.1', r));
const D = { from: now - 6 * 24 * H, to: now, circle: '1101-41', truck: '1101', open: {}, got: { EUR: 300 }, adv: {}, spent: { EUR: 45 }, card: {}, xch: {}, client: {}, calc: { EUR: 255 }, odoA: null, odoB: null, odoT: now - 6 * 24 * H, km: null, trips: [{ id: '1101-101', from: 'Львів', to: 'Познань' }], last: null, bal: '',
  items: [{ at: now - 5 * 24 * H, kind: 'отримано', text: 'Видано під звіт', sum: 300, cur: 'EUR', src: 'програма' }, { at: now - 4 * 24 * H, kind: 'витрата', text: 'Парковка', sum: 45, cur: 'EUR', src: 'водій' }] };
const odo = v => ({ odo: v, at, live: true, src: 'Freetrack' }), OLD = { id: 'RP-1', from: D.from, to: now - H, status: 'надіслано', fact: { EUR: 255, UAH: 0 }, odoA: 508120, odoB: 511430 };
const CASES = { 'трекер': { o: { ok: true, a: { odo: 508120, src: 'Freetrack' }, odo: odo(511430), busy: 0 }, v: '511430', re: /508.120 км \(з трекера\)[\s\S]*Трекер: 511.430 км/ },
  'початок-у-черзі': { o: { ok: true, a: null, wait: true, odo: { ...odo(511002), at: new Date(now - 11 * H).toISOString() }, busy: 240 }, v: '511002', re: /трекер ще рахує[\s\S]*Новіше можна взяти за 4 хв/ },
  'без-звʼязку': { o: null, v: '', re: /немає даних[\s\S]*Немає зв.язку/ }, 'немає-трекера': { o: { ok: true, a: null, odo: null, busy: 0 }, v: '', re: /немає даних[\s\S]*ще не дав показань/ },
  'доповнення': { d: { odoA: 508120, odoB: null, odoT: undefined, fixes: 'RP-1' }, list: [OLD], o: { ok: true, a: null, odo: null }, v: '511430', re: /508.120 км/ } };
await mkdir(out, { recursive: true }); let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('  ❌ ' + m); } };
const br = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
await Promise.all((process.env.THEMES || 'light,dark').split(',').map(async theme => { for (const n of Object.keys(CASES)) { const C = CASES[n], sent = []; let asked = 0;
  const rep = { ok: true, draft: Object.assign({}, D, C.d), list: C.list || [], fixable: '' };
  const ans = d => { if (d.action === 'login.code' || d.action === 'me') return Object.assign({ token: 'mock' }, R.me); if (d.action === 'batch') return { ok: true, results: (d.calls || []).map(ans) }; if (d.action === 'report') return rep; if (d.action === 'report.odo') { asked++; return C.o; } if (d.action === 'report.submit') { sent.push(d); return Object.assign({}, rep, { list: [Object.assign({}, OLD, { odoB: +d.odoB })], diff: {} }); } return R[d.action === 'list' ? 'list:' + d.sheet : d.action] || { ok: true, rows: [] }; };
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: +(process.env.SCALE || 1), serviceWorkers: 'block', timezoneId: 'Europe/Kyiv' });
  await ctx.addInitScript(t => { localStorage.setItem('theme', t); const o = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return /^(news|tour|navhint)/i.test(k) ? '1' : o.call(this, k); }; }, theme);
  await ctx.route(/script\.google\.com/, r => { let d = {}; try { d = JSON.parse(r.request().postData() || '{}'); } catch (e) {} const a = ans(d); return a ? r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(a) }).catch(() => {}) : r.abort(); });
  const p = await ctx.newPage(); p.on('pageerror', e => ok(false, n + ' JS: ' + e.message)); await p.goto('http://127.0.0.1:' + srv.address().port + '/'); await p.waitForSelector('#code', { state: 'visible' }); await p.fill('#code', '1234567890'); await p.press('#code', 'Enter'); await p.waitForFunction(() => !!document.body.dataset.role); await p.waitForTimeout(600);
  await p.evaluate(() => [...document.querySelectorAll('button')].filter(b => b.offsetParent && b.innerText.trim() === 'Гроші').pop()?.click()); await p.waitForTimeout(500); if (!await p.locator('#exRpt').isVisible().catch(() => false)) { ok(false, n + ': «Гроші» не відкрились'); await p.screenshot({ path: join(out, 'звіт-збій.png') }); await ctx.close(); continue; }
  await p.click('#exRpt'); await p.waitForSelector('#rpOdo'); await p.waitForTimeout(900);
  const t = await p.innerText('#rpBody'), v = await p.inputValue('#rpOdo'), over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); ok(v === C.v, n + ': у полі «' + v + '», а мало бути «' + C.v + '»'); ok(C.re.test(t), n + ': ' + t.slice(t.indexOf('Спідометр'), t.indexOf('Коментар'))); ok(over <= 0, n + ': гортання вбік ' + over); ok(asked <= (n === 'без-звʼязку' ? 3 : 1), n + ': запитів ' + asked);
  await p.locator('#rpOdo').scrollIntoViewIfNeeded(); await p.screenshot({ path: join(out, 'звіт-' + n + '-' + theme + '.png'), fullPage: true });
  if (n === 'трекер' && theme === 'light') { // виправив з приладу — перемальовування не затирає; менше за початок — питає, а не забороняє
    await p.fill('#rpOdo', '507000'); await p.click('.odo-live'); await p.waitForTimeout(400); ok(await p.inputValue('#rpOdo') === '511430', '«Оновити з трекера» повертає показання трекера');
    await p.fill('#rpOdo', '507000'); await p.fill('#rpF_UAH', '0'); await p.fill('#rpF_EUR', '255'); await p.waitForTimeout(700); await p.click('#rpSend'); await p.waitForTimeout(300); ok(/менший, ніж на початку/.test(await p.locator('.ask').innerText()), 'менше за початок — питаємо'); await p.screenshot({ path: join(out, 'звіт-менше.png') });
    await p.locator('.ask .primary').click(); await p.waitForTimeout(400); await p.locator('.ask .primary').click(); await p.waitForTimeout(600); ok(sent.length === 1 && sent[0].odoB === '507000', 'надіслано те, що вписав водій: ' + JSON.stringify(sent)); }
  await ctx.close(); } }));
await br.close(); srv.close(); console.log(bad ? bad + ' помилок' : '✅ звіт кругорейсу: усе гаразд'); process.exit(bad ? 1 : 0);
