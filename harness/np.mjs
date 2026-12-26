// 24.12 (Д12, п. 33): накладні Нової пошти — питання «до якого рейсу?», форма «Створити накладну», «Здоров'я програми». Знімки й перевірки на штучному сервері, дані вигадані.
// Запуск: CHROME=… node harness/np.mjs [папка]; SHOTS=1536x730:light,… — лише ці екрани
import { chromium } from 'playwright';
import { readFile, mkdir } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), out = process.argv[2] || join(root, 'harness', 'out');
const FX = JSON.parse(await readFile(join(root, 'harness', 'fixtures.json'), 'utf8'));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };
const srv = await new Promise(res => { const s = createServer(async (q, r) => { const p = decodeURIComponent(q.url.split('?')[0]); try { const b = await readFile(join(root, p === '/' ? 'index.html' : p.slice(1))); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'text/html' }); r.end(b); } catch { r.writeHead(404); r.end(); } }).listen(0, '127.0.0.1', () => res({ url: 'http://127.0.0.1:' + s.address().port, close: () => s.close() })); });
await mkdir(out, { recursive: true });
const day = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10), G = n => '00000000-0000-4000-8000-00000000000' + n;
const PEND = [
  { ttn: '20450000000011', date: day(-1), client: 'К-1', clientName: 'Дельта Агро', city: 'Київ', trips: [{ id: '1808-100', route: 'Львів → Франкфурт', unload: day(-16), wait: true, st: 'акт і рахунок готові' }, { id: '1909-100', route: 'Лодзь → Вінниця', unload: day(-3), st: 'у бухгалтерії' }] },
  { ttn: '20450000000022', date: day(-1), client: '', clientName: 'Транспортна компанія «Довга назва отримувача» ТОВ', city: 'Львів', trips: [{ id: '1606-080', client: 'Бета Трейд', route: 'Познань → Львів', unload: day(-9), wait: true, st: 'акт і рахунок готові' }] },
  { ttn: '20450000000033', date: day(-2), client: 'К-3', clientName: 'Гамма Трейд', city: 'Одеса', note: 'У рейсі 1707-090 уже інша накладна', trips: [] }];
const FORM = { ok: true, trip: { id: '1808-100', route: 'Львів → Франкфурт', unload: day(-16) }, more: [{ id: '1909-100', route: 'Лодзь → Вінниця', unload: day(-3) }], client: { id: 'К-1', name: 'Дельта Агро', code: '12345678' },
  to: { city: 'Київ', wh: 'Відділення №12: вул. Прикладна, 5', contact: 'Зразкова Марія', phone: '380500000001', cref: G(1), wref: G(2) }, miss: [], today: day(0), payer: 'Sender', cost: 300, from: { name: 'Л-КОРП ТОВ', contact: 'Приклад Олена', phone: '380500000009', place: 'Мостиська, Відділення №1', pay: 'Безготівка' }, twice: null };
const shots = (process.env.SHOTS || '1536x730:light,1280x600:light,1536x730:dark,390x844:light').split(',');
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined }); let bad = 0;
const ok = (c, t) => { console.log((c ? '✓ ' : '✗ ') + t); if (!c) bad++; };
async function open(s, role, S) {
  const [wh, theme] = s.split(':'), [w, h] = wh.split('x').map(Number), R = FX.roles[role], ctx = await browser.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' });
  await ctx.addInitScript(([t]) => { localStorage.setItem('theme', t); localStorage.setItem('navhint_v47', '1'); ['логіст', 'керівник', 'адмін'].forEach(r => { localStorage.setItem('tour1_' + r, '1'); localStorage.setItem('tour2_' + r, '1'); }); const o = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return /^news/i.test(k) ? '1' : o.call(this, k); }; }, [theme]);
  const ans = d => { const a = d.action; if (a.slice(0, 3) === 'np.') S.calls.push(d);
    if (a === 'login.code' || a === 'me') return Object.assign({ token: 'mock' }, R.me); if (a === 'batch') return { ok: true, results: (d.calls || []).map(ans) };
    if (a === 'np.pending') return { ok: true, items: S.pend }; if (a === 'np.link') return S.fail ? { ok: false, error: 'Рейсу 1-1 немає — перевірте номер' } : { ok: true, n: d.trips.length }; if (a === 'np.skip') return { ok: true };
    if (a === 'np.recent') return { ok: true, items: [], make: true }; if (a === 'np.new.form') return Object.assign({}, FORM, S.form || {});
    if (a === 'np.new.create') return S.fail ? { ok: false, error: 'Нова пошта: телефон отримувача вказано неправильно' } : { ok: true, ttn: '20450000000099', n: d.trips.length, sum: 95, can: true }; if (a === 'np.new.del') return { ok: true, n: 1, trips: ['1808-100', '1909-100'].map(id => ({ id, act: day(-1), handed: day(-3) })) }; if (a === 'np.new.cfg') { S.make = Object.assign({}, S.make, d.on === undefined ? {} : { on: d.on }, d.payer ? { payer: d.payer } : {}); return { ok: true }; }
    if (a === 'np.city') return { ok: true, items: [{ ref: G(3), name: 'Львів', area: 'Львівська' }] }; if (a === 'np.wh') return { ok: true, items: [{ ref: G(4), name: 'Відділення №3: вул. Вигадана, 7', num: '3' }, { ref: G(5), name: 'Поштомат №900', postomat: true }] };
    if (a === 'np.info') return { ok: true, set: true, make: Object.assign({}, S.make, S.make && S.make.on ? { n: 12, sum: 1080, last: { who: 'Тест Логіст', at: new Date().toISOString() } } : {}), st: {} };
    if (a === 'tripdoc') return R['tripdoc:' + d.tripId] || { ok: true, list: [], kinds: [], need: [], addr: {} };
    if (a === 'list' && d.filter && R['list1:' + d.sheet + ':' + d.filter['Рейс ID']]) { const x = R['list1:' + d.sheet + ':' + d.filter['Рейс ID']]; return S.row ? Object.assign({}, x, { rows: x.rows.map(r => Object.assign({}, r, S.row)) }) : x; }
    const x = R[a === 'list' ? 'list:' + d.sheet : a] || (a === 'list' ? { ok: true, rows: [] } : { ok: true }); if (a === 'list' && d.filter && x.rows) { const [c, v] = Object.entries(d.filter)[0] || []; return Object.assign({}, x, { rows: x.rows.filter(r => String(r[c]) === String(v)) }); } return x; };
  await ctx.route(/script\.google\.com/, r => { let d = {}; try { d = JSON.parse(r.request().postData() || '{}'); } catch (e) {} r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(ans(d)) }); });
  const page = await ctx.newPage(); page.on('pageerror', e => ok(false, 'помилка JS: ' + String(e.stack || e).slice(0, 300)));
  await page.goto(srv.url + '/', { waitUntil: 'domcontentloaded' }); await page.waitForSelector('#code', { state: 'visible' }); await page.fill('#code', '1234567890'); await page.press('#code', 'Enter');
  await page.waitForFunction(() => !!document.body.dataset.role, null, { timeout: 30000 }); await page.waitForTimeout(1500);
  const shot = async (name) => { await page.waitForTimeout(250); const o = await page.evaluate(() => { const de = document.documentElement, L = []; document.querySelectorAll('.ask, #l2Md').forEach(c => { const cr = c.getBoundingClientRect(); c.querySelectorAll('*').forEach(e => { const r = e.getBoundingClientRect(); if (r.width > 1 && !e.closest('.sr') && (r.right - cr.right > 2 || cr.left - r.left > 2)) L.push(e.className || e.tagName); }); }); return { h: de.scrollWidth - de.clientWidth, L }; });
    ok(o.h <= 0 && !o.L.length, name + ' ' + s + (o.h > 0 || o.L.length ? ' ' + JSON.stringify(o) : '')); await page.screenshot({ path: join(out, 'np-' + name + '-' + w + '-' + theme + '.png') }); };
  return { page, ctx, shot, w, h }; }
const last = (S, a) => S.calls.filter(c => c.action === a).pop();
for (const s of shots) {
  { const S = { calls: [], pend: PEND.slice() }, { page, ctx, shot, w, h } = await open(s, 'логіст', S);
    ok(await page.locator('.np-g').isVisible(), 'на головній є рядок накладних'); await shot('1-головна');
    if (w >= 1200) ok(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight) <= 1, 'головна на один екран');
    if (w >= 760) { const pick = async i => { await page.click('#l2Md [data-npl]'); await page.click('.np-pick >> nth=' + i); }, left = () => page.innerText('#l2Md .np-g'); await page.click('#l2Md [data-npl]'); await shot('2-список'); await page.click('.np-pick >> nth=0'); await page.waitForSelector('.np-dlg'); await shot('3-до-якого-рейсу');
      ok(await page.locator('.np-dlg input:checked').count() === 1, 'позначено лише рейс, що чекає'); await page.keyboard.press('Escape'); await page.waitForTimeout(300); ok(!last(S, 'np.skip') && await page.locator('.np-dlg').count() === 0, 'Esc — просто закрити, питання лишається'); await pick(0); await page.waitForSelector('.np-dlg'); await page.click('.np-dlg .dlg-x'); await page.waitForTimeout(300); ok(!last(S, 'np.skip'), 'хрестик — просто закрити'); await pick(0); await page.waitForSelector('.np-dlg'); S.fail = true; await page.click('.np-dlg [data-a="ok"]'); await page.waitForTimeout(300); ok(/немає/.test(await page.innerText('.np-dlg .msg')), 'помилка видна у вікні'); S.fail = false;
      await page.click('.np-dlg [data-a="ok"]'); await page.waitForTimeout(400); ok(await page.locator('.np-dlg').count() === 0 && last(S, 'np.link').trips.join() === '1808-100' && /без рейсу:\s*2/.test(await left()), 'прив\'язано, з рядка зникла');
      await pick(0); await page.waitForSelector('.np-dlg'); await shot('3-немає-в-клієнтах'); ok(await page.locator('.np-dlg input:checked').count() === 0, 'чужому отримувачу наперед нічого не позначено'); await page.click('.np-dlg [data-a="who"]'); ok(!last(S, 'np.skip'), 'перед «ніколи» перепитує'); await page.click('.np-dlg [data-a="who"]'); await page.waitForTimeout(400); ok(last(S, 'np.skip').who === true && /без рейсу:\s*1/.test(await left()), 'більше не питати про отримувача'); }
    else { await page.click('[data-npl]'); await page.waitForTimeout(200); await shot('2-список'); await page.click('.np-pick >> nth=1'); await page.waitForSelector('.np-dlg'); await shot('3-немає-в-клієнтах'); await page.click('.np-dlg [data-a="x"]'); }
    await ctx.close(); }
  { const S = { calls: [], pend: [], row: { 'Передано в бухгалтерію': day(-3), 'Акт і рахунок готові': day(-1), 'Пакет надіслано': '', 'Спосіб надсилання': '', 'ТТН НП': '', 'На перевірці в клієнта': '', 'Отримано клієнтом': '' } }, { page, ctx, shot, w } = await open(s, 'логіст', S);
    ok(await page.locator('#l2Md .np-g').count() === 0, 'немає накладних — немає рядка'); await shot('0-головна-без-накладних');
    await page.evaluate(() => { const a = document.createElement('button'); a.dataset.trip = '1808-100'; document.body.appendChild(a); a.click(); a.remove(); }); await page.waitForSelector('#trip:not([hidden]) .tc-sec'); await page.waitForTimeout(900);
    await page.evaluate(() => { const d = document.querySelector('#tcCols [data-sec="pay"]'); if (d && !d.open) d.querySelector('summary').click(); });   // З-116: «Рахунок і оплата» може бути згорнуто
    await page.click('[data-tpa="send"]'); await page.waitForSelector('[data-npnew]'); await page.locator('[data-npnew]').scrollIntoViewIfNeeded(); await shot('4-картка-рейсу');
    await page.click('[data-npnew]'); await page.waitForSelector('#npn_city'); await shot('5-форма'); ok(await page.locator('#npnKeep').isHidden(), 'адресу не міняли — не питаємо, чи запам\'ятати');
    if (w === 390) { await page.locator('.npn [data-a="go"]').scrollIntoViewIfNeeded(); await page.evaluate(() => { const a = document.querySelector('.npn'); a.scrollTop = 9999; }); await shot('5-форма-низ'); }
    await page.fill('#npn_city', 'Льв'); await page.waitForSelector('[data-pk="city"]'); await page.click('.npn [data-a="go"]'); ok(/місто зі списку/.test(await page.innerText('.npn .msg')), 'без міста зі списку не створює'); await page.click('[data-pk="city"]'); await page.waitForSelector('[data-pk="wh"]'); ok(await page.locator('[data-pk="wh"]').count() === 1, 'поштомати не пропонуються'); await shot('6-вибір-відділення'); await page.click('[data-pk="wh"]');
    ok(await page.locator('#npnKeep').isVisible(), 'змінили адресу — пропонує запам\'ятати'); await page.check('input[name="npt"][value="1909-100"]');
    S.fail = true; await page.click('.npn [data-a="go"]'); await page.waitForTimeout(400); await shot('7-помилка'); const op = last(S, 'np.new.create').opId; S.fail = false; await page.click('.npn [data-a="go"]'); await page.waitForSelector('.npn-t'); const c = last(S, 'np.new.create');
    ok(c.opId === op, 'повтор — з тим самим номером дії'); ok(c.trips.join() === '1808-100,1909-100' && c.to.wref === G(4) && c.payer === 'Sender' && c.keep === true, 'на сервер пішло те, що у формі'); await shot('8-створено');
    if (w === 390) { await page.click('.npn [data-a="del"]'); await page.click('.npn [data-a="del"]'); await page.waitForTimeout(400); ok(last(S, 'np.new.del') && await page.locator('.npn').count() === 0, 'скасування — з другого натиску'); }
    else { await page.click('.npn .primary'); await page.waitForSelector('#tripBody [data-npdel]'); await page.locator('[data-npdel]').scrollIntoViewIfNeeded(); await shot('8-картка-після'); await page.click('[data-npdel]'); await page.click('.askq [data-a="1"]'); await page.waitForTimeout(500); ok(last(S, 'np.new.del').ttn === '20450000000099' && await page.locator('[data-npdel]').count() === 0 && await page.locator('[data-tpa="send"]').count() === 1, 'скасували з картки — рейс знову чекає відправки'); }
    await ctx.close(); }
  if (/^1536.*light/.test(s)) { const S = { calls: [], pend: [], make: { on: false, payer: 'Sender' } }, { page, ctx, shot } = await open(s, 'керівник', S);
    await page.evaluate(() => { const a = document.querySelector('[data-nav="health"]'); if (a) a.click(); }); await page.waitForSelector('#hlNpOn', { timeout: 15000 }).catch(() => ok(false, 'немає вмикача в «Здоров\'ї програми»'));
    if (await page.$('#hlNpOn')) { await page.locator('#hlNpOn').scrollIntoViewIfNeeded(); await shot('9-здоровя'); await page.click('#hlNpOn'); ok(!last(S, 'np.new.cfg'), 'перед увімкненням перепитує'); await page.click('.askq [data-a="1"]'); await page.waitForTimeout(500); ok(/Вимкнути/.test(await page.innerText('#hlNpOn')), 'вмикається'); await page.locator('#hlNpOn').scrollIntoViewIfNeeded(); await shot('9-здоровя-увімкнено'); } await ctx.close(); }
}
await browser.close(); srv.close(); console.log(bad ? '✗ ' + bad : '✓ усе'); process.exit(bad ? 1 : 0);
