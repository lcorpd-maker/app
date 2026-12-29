// 29.12 (З-138, пакет «Водій»): «Здати машину», дві черги надсилання, оновлення програми й незбережена форма, слабкий зв'язок, низький екран, «Зарплата».
// Вигадані дані, справжній сервер не викликається. CHROME=/usr/bin/google-chrome node harness/driver-start.mjs [папка для знімків]
import { chromium } from 'playwright'; import { createServer } from 'node:http'; import { readFile, mkdir } from 'node:fs/promises'; import { join, extname, dirname } from 'node:path'; import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), OUT = process.argv[2] || '', R = JSON.parse(await readFile(join(root, 'harness/fixtures.json'), 'utf8')).roles['водій'];
if (OUT) await mkdir(OUT, { recursive: true });
let bad = 0; const ok = (c, m, x) => { if (!c) bad++; console.log((c ? '✓ ' : '✗ ') + m + (c || x === undefined ? '' : ' ' + JSON.stringify(x))); };
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' }, cur = (await readFile(join(root, 'sw.js'), 'utf8')).match(/VERSION = 'v([\d.]+)/)[1], cl = o => JSON.parse(JSON.stringify(o));
const S = ['на завантаженні', 'завантажено', 'замитнення', 'на кордоні', 'кордон пройдено', 'розмитнення', 'на розвантаженні', 'розвантажено'];
const stage = n => { const v = cl(R['trip.status']), now = Date.now(); v.steps = S.map((s, i) => ({ step: s, at: i < n ? new Date(now - (n - i) * 36e5).toISOString() : '', id: i < n ? 'S-' + i : '' })); v.next = S[n]; v.last = { event: S[n - 1], at: new Date(now - 6e4).toISOString(), id: 'S-' + (n - 1), who: 'D01', canUndo: true }; v.hint = null; delete v.far; return v; };
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
async function open({ w = 390, h = 844, theme = 'light', over = {}, sw = false } = {}) {
  const X = { ver: cur, noFiles: false, down: false, calls: [], done: [], errs: [], navs: 0 };
  const srv = createServer(async (q, r) => { const p = decodeURIComponent(q.url.split('?')[0]); if (X.down || (X.noFiles && !/^\/(index\.html)?$/.test(p))) return q.socket.destroy();
    try { let b = await readFile(join(root, p === '/' ? 'index.html' : p.slice(1))); if (/sw\.js$|index\.html$|^\/$/.test(p)) b = Buffer.from(String(b).replaceAll(cur, X.ver)); r.writeHead(200, { 'content-type': T[extname(p)] || 'text/html', 'cache-control': 'max-age=0' }); r.end(b); } catch { r.writeHead(404); r.end(); } });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, serviceWorkers: sw ? 'allow' : 'block', hasTouch: true, locale: 'uk-UA' });
  await ctx.addInitScript(t => { try { localStorage.setItem('theme', t); ['tour1_водій', 'tour2_водій', 'navhint_v47', 'news_v49', 'news_v48'].forEach(k => localStorage.setItem(k, '1')); } catch (e) {} }, theme);
  const ans = async d => { if (over[d.action]) { const z = await over[d.action](d); if (z !== undefined) return z; } if (d.action === 'login.code' || d.action === 'me') return Object.assign({ token: 'mock' }, R.me); if (d.action === 'batch') return { ok: true, results: await Promise.all(d.calls.map(ans)) }; const id = d.trip || d.tripId; return R[d.action + ':' + id] || R[d.action] || { ok: true }; };
  await ctx.route(/script\.google\.com/, async rt => { if (X.down) return rt.abort(); const d = JSON.parse(rt.request().postData() || '{}'); X.calls.push(d); const a = await ans(d); X.done.push(d); (a === 'net' ? rt.abort('failed') : rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(a) })).catch(() => {}); });
  const p = X.p = await ctx.newPage(); p.on('pageerror', e => X.errs.push(e.message)); p.on('framenavigated', f => { if (f === p.mainFrame()) X.navs++; });
  await p.goto('http://127.0.0.1:' + srv.address().port + '/'); await p.fill('#code', '123456'); await p.press('#code', 'Enter'); await p.waitForFunction(() => !!document.body.dataset.role); await p.waitForSelector('.next-action'); await p.waitForTimeout(700);
  X.bar = q => p.evaluate(q => document.querySelector('#drvBar [data-q="' + q + '"]').click(), q); X.shot = n => OUT ? p.screenshot({ path: join(OUT, n + '.png') }) : 0;
  X.close = async () => { await ctx.close(); srv.closeAllConnections(); srv.close(); }; return X;
}
const own = cl(R['truck.state']); own.current = { truck: '1101', trailer: 'P1', at: new Date(Date.now() - 864e5).toISOString(), odo: 512300 };
const acts = L => L.map(c => c.action).filter(a => /add|give|take|submit/.test(a)), sleep = ms => new Promise(r => setTimeout(r, ms));
const J = {
  async give() {
    const t = await open({ over: { 'truck.state': () => own, 'truck.give': () => ({ ok: true, state: Object.assign(cl(own), { current: null }) }) } }), p = t.p;
    await t.bar('truck'); await p.waitForSelector('#tkGive'); await p.fill('#tkOdo', '513000'); await p.click('#tkGive'); await p.waitForSelector('.ask-wrap [data-a="1"]'); await t.shot('здати-питання'); await p.click('.ask-wrap [data-a="1"]'); await p.waitForTimeout(900); await t.shot('здати-готово');
    const c = t.calls.filter(x => x.action === 'truck.give'); ok(c.length === 1 && c[0].odo === '513000' && !t.errs.length, '«Здати машину»: питання → запит зі спідометром, без помилок', [c.length, t.errs]); ok(/здано/.test(await p.innerText('#tkBody')), '«Машину здано» видно'); await t.close();
  },
  async queue() {   // записи ставимо в чергу напряму (як після роботи без зв'язку) і дивимось порядок
    let photo = 'slow'; const t = await open({ over: { 'truck.state': () => own, 'trip.status': () => stage(4), 'tripdoc.add': async () => { if (photo === 'slow') { await sleep(4000); return { ok: true, list: [], trip: null }; } return photo === 'err' ? { ok: false, code: 'busy', error: 'зайнято' } : { ok: true, list: [], trip: null }; }, 'expense.add': async d => { if (d.op.photo) await sleep(1500); return { ok: true }; } } }), p = t.p;
    const put = async L => { await p.evaluate(async L => { const m = JSON.parse(localStorage.getItem('me')).me, db = await new Promise(r => { const q = indexedDB.open('lcorp'); q.onsuccess = () => r(q.result); }), x = db.transaction('ob', 'readwrite'); L.forEach(([action, data], i) => x.objectStore('ob').put({ id: 'x' + i, action, login: m.login, at: Date.now() + i, label: action, data: Object.assign({ opId: 'x' + i, clientAt: Date.now() - 6e4 + i * 1000 }, data) })); await new Promise(r => { x.oncomplete = r; }); db.close(); }, L); t.calls.length = 0; t.done.length = 0; await p.reload(); };
    const doc = (kind = 'CMR') => ['tripdoc.add', { op: { id: 'd', kind, note: 'BC0001XT', photo: 'AAAA' } }], st = e => ['trip.status.add', { event: e, tripId: '1101-101' }], exp = ph => ['expense.add', { op: { id: 'e', type: 'Інше', sum: 5, cur: 'EUR', photo: ph ? 'AAAA' : '' } }];
    await put([doc(), doc(), st('на кордоні'), st('кордон пройдено')]); await p.waitForTimeout(3500);
    ok(acts(t.done).join() === 'trip.status.add,trip.status.add' && t.done.filter(c => c.event).map(c => c.event).join() === 'на кордоні,кордон пройдено', 'фото ще летить, а обидва кроки вже в логіста, по порядку', acts(t.done)); ok(acts(t.calls).filter(a => a === 'tripdoc.add').length === 1, 'фото йдуть по одному');
    await p.waitForTimeout(7000); ok(acts(t.done).filter(a => a === 'tripdoc.add').length === 2 && await p.evaluate(() => !document.querySelector('#outboxBar') || document.querySelector('#outboxBar').hidden), 'далі дійшли й фото, черга порожня', acts(t.done));
    photo = 'err'; await put([doc(), exp(), st('на кордоні')]); await p.waitForTimeout(3000); ok(['expense.add', 'trip.status.add'].every(a => acts(t.done).includes(a)) && /1/.test(await p.innerText('#outboxBar')), 'фото не приймається — крок і гроші пройшли, фото лишилось чекати', acts(t.done));
    photo = 'ok'; await p.click('[data-ob="send"]'); await p.waitForTimeout(900); ok(await p.evaluate(() => document.querySelector('#outboxBar').hidden), '«Надіслати зараз» — фото дійшло');
    await put([exp(true), ['truck.give', {}], ['report.submit', {}], st('на кордоні')]); await p.waitForTimeout(4500); ok(acts(t.done).join() === 'expense.add,truck.give,report.submit,trip.status.add' || acts(t.done).join() === 'expense.add,truck.give,trip.status.add,report.submit', 'чек із фото — раніше за здачу машини й звіт (сервер бере машину водія сам)', acts(t.done));
    photo = 'slow'; await put([['truck.take', { truck: '1101' }], doc('Причіп'), st('на кордоні')]); await p.waitForTimeout(3000); ok(acts(t.done).join() === 'truck.take,trip.status.add' && acts(t.calls).includes('tripdoc.add'), 'прийняти машину — раніше за фото її причепа; крок фото не чекає', [acts(t.done), acts(t.calls)]);
    ok(!t.errs.length, 'без помилок', t.errs); await t.close();
  },
  async weak() {
    const t = await open({ sw: true }), p = t.p; await p.reload(); await p.waitForTimeout(1200); t.ver = '99.01'; t.noFiles = true; await p.reload(); await p.waitForTimeout(3500);
    const see = () => p.evaluate(() => [document.body.dataset.role || '', !!document.querySelector('.next-action'), document.querySelector('script[src^="app.js"]').getAttribute('src')]);
    let v = await see(); ok(v[0] && v[1] && v[2].endsWith(cur), 'нова версія ще не докачалась — відкрилась стара ціла, не порожній екран', v);
    t.down = true; await p.reload(); await p.waitForTimeout(2500); v = await see(); ok(v[0] && v[1], 'зовсім без зв\'язку — теж відкрилась', v);
    t.down = t.noFiles = false; await p.reload(); await p.waitForTimeout(5000); v = await see(); ok(v[2].endsWith('99.01') && v[1], 'зв\'язок є — нова версія стала сама', v); ok(!t.errs.length, 'без помилок', t.errs); await t.close();
  },
  async form() {
    const t = await open({ sw: true, over: { 'truck.state': () => own, 'truck.give': () => ({ ok: true, state: Object.assign(cl(own), { current: null }) }) } }), p = t.p; await p.reload(); await p.waitForTimeout(1500);
    await t.bar('truck'); await p.waitForSelector('#tkOdo'); await p.fill('#tkOdo', '512340'); await p.fill('#tkNote', 'стоїть у Стрию'); await p.evaluate(() => document.activeElement.blur()); const n = t.navs; t.ver = '99.02';
    await p.evaluate(async () => { await (await navigator.serviceWorker.getRegistration()).update(); }); await p.waitForTimeout(5000);
    ok((await p.evaluate(() => caches.keys())).includes('v99.02') && t.navs === n && await p.inputValue('#tkNote') === 'стоїть у Стрию', 'нова версія вже є, але вписане (без курсора в полі) не стерто'); await t.shot('форма-і-оновлення');
    await p.evaluate(() => { document.querySelector('#toast').hidden = true; document.querySelector('#tkGive').click(); }); await p.click('.ask-wrap [data-a="1"]'); await p.waitForTimeout(16500); ok(t.navs === n + 1 || t.navs > n, 'форму надіслано — програма оновилась сама', t.navs - n); await t.close();
  },
  async screen() {
    for (const [w, h, th] of [[360, 640, 'light'], [390, 844, 'dark'], [320, 568, 'light']]) {
      const t = await open({ w, h, theme: th, over: { 'trip.status': () => stage(4), 'trip.status.add': () => ({ ok: false, code: 'bad', error: 'Рейс закрито. Подзвоніть логісту.' }), 'my.pay': () => Object.assign(cl(R['my.pay']), { crossAsk: [{ qid: 'q1', text: 'Коли ви перетнули кордон на виїзд?', hint: 'Рейс 1101-101 Львів → Познань', from: '2026-12-20', kind: 'go' }] }) } }), p = t.p, box = q => p.evaluate(q => { const b = document.querySelector(q).getBoundingClientRect(); return { t: b.top, b: b.bottom, l: b.left, r: b.right }; }, q);
      const na = await box('.next-action'), und = await box('#stUndo'); ok(h > 700 || na.b - na.t < 90, w + '×' + h + ': над кнопкою кроку нічого не закриває адресу', na); ok(und.r <= w && und.b - und.t >= 44, w + '×' + h + ': «Скасувати» видно цілим', und); await t.shot('головна-' + w + '-' + th);
      await p.evaluate(() => document.querySelector('.stgo').click()); await p.click('.ask-wrap [data-a="1"]'); await p.waitForTimeout(900); const to = await box('#toast'), go = await box('.stgo'); ok(to.b <= go.t, w + '×' + h + ': помилка — над кнопкою кроку, а не на ній', [to.b, go.t]); await t.shot('помилка-' + w + '-' + th);
      await p.click('#toast .toast-x'); await t.bar('pay'); await p.waitForSelector('.pysum'); await p.waitForTimeout(600); const s = await box('.pysum'), q = await box('.pyxask'), tx = await p.innerText('#mypay'); ok(s.t < q.t && s.b < h, w + '×' + h + ': «До виплати» — перше на «Зарплаті»'); ok(!/UAH/.test(tx), 'на «Зарплаті» «грн», не «UAH»'); await t.shot('зарплата-' + w + '-' + th);
      ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth) && !t.errs.length, 'без гортання вбік і помилок', t.errs); await t.close();
    }
  }
};
const only = (process.env.ONLY || '').split(',').filter(Boolean);
await Promise.all(Object.keys(J).filter(k => !only.length || only.includes(k)).map(k => J[k]().catch(e => { bad++; console.log('✗ ' + k + ': ' + e.message.split('\n')[0]); })));
await browser.close(); console.log(bad ? '\n' + bad + ' помилок' : '\nУсе гаразд'); process.exit(bad ? 1 : 0);
