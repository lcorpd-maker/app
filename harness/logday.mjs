// «Логіст щодня» (02.01.2027): чернетка нового рейсу, «Змінити водія», передача кількох рейсів, одна дата звільнення. Вигадані дані.
//   CHROME=… node harness/logday.mjs [1,2,3,4]   — код 1, коли є вади; знімки — harness/out/logday_*.png
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { mkdirSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), OUT = join(root, 'harness', 'out'); mkdirSync(OUT, { recursive: true });
const FX = JSON.parse(await readFile(join(root, 'harness', 'fixtures.json'), 'utf8'));
const TY = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = createServer(async (q, r) => { const u = decodeURIComponent(q.url.split('?')[0]), p = u === '/' ? '/index.html' : u; try { const b = await readFile(join(root, p.slice(1))); r.writeHead(200, { 'content-type': TY[extname(p)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); } });
await new Promise(res => srv.listen(0, '127.0.0.1', res));
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const part = n => !process.argv[2] || process.argv[2].split(',').includes(String(n)); let bad = 0; const ok = (c, m, x) => { if (!c) bad++; console.log((c ? '✓ ' : '✗ ') + m + (c || x === undefined ? '' : ' — ' + String(JSON.stringify(x)).slice(0, 400))); };
async function open(role, w, h, theme) {
  const R = FX.roles[role], S = { calls: [], rep: {}, wait: {}, off: false };
  const ans = d => { S.calls.push(d); if (S.rep[d.action]) return S.rep[d.action](d);
    if (d.action === 'login.code' || d.action === 'me') return Object.assign({ token: 'mock' }, R.me); if (d.action === 'batch') return { ok: true, results: (d.calls || []).map(ans) };
    if (d.action === 'handover.list' && d.trip) return { ok: true, list: R['handover.list'].list.filter(x => x.trip === d.trip) };
    if (d.action === 'save') return { ok: true, saved: true, row: d.row };
    if (d.action === 'tripdoc') return R['tripdoc:' + d.tripId] || { ok: true }; if (d.action === 'list' && d.filter) return R['list1:' + d.sheet + ':' + Object.values(d.filter)[0]] || { ok: true, rows: [] };
    return R[d.action === 'list' ? 'list:' + d.sheet : d.action] || (d.action === 'list' ? { ok: true, rows: [] } : { ok: true }); };
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block', locale: 'uk-UA', timezoneId: 'Europe/Kyiv' });
  await ctx.addInitScript(t => { localStorage.setItem('theme', t); localStorage.setItem('navhint_v47', '1'); const o = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return /^news|^tour|intro|onb/i.test(k) ? '1' : o.call(this, k); }; }, theme);
  await ctx.route(/script\.google\.com/, async r => { let d = {}; try { d = JSON.parse(r.request().postData() || '{}'); } catch (e) {} if (S.off) return r.abort(); const a = ans(d); if (S.wait[d.action]) await new Promise(x => setTimeout(x, S.wait[d.action])); r.fulfill({ status: 200, contentType: 'application/json', body: a === 'html' ? '<html>500</html>' : JSON.stringify(a) }).catch(() => {}); });
  const p = await ctx.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', e => ok(false, role + ': помилка JS', e.message)); p.S = S;
  await p.goto('http://127.0.0.1:' + srv.address().port + '/', { waitUntil: 'domcontentloaded' }); await p.waitForSelector('#code', { state: 'visible' }); await p.fill('#code', '1234567890'); await p.press('#code', 'Enter');
  await p.waitForFunction(() => !!document.body.dataset.role, null, { timeout: 30000 }); await p.waitForTimeout(900); return p;
}
const shot = (p, n) => p.screenshot({ path: join(OUT, 'logday_' + n + '.png') });
const toast = p => p.evaluate(() => { const t = document.getElementById('toast'); return t && !t.hidden ? t.textContent : ''; });
const wide = p => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const go = (p, h) => p.evaluate(x => { location.hash = x; }, h);
const hands = p => p.S.calls.filter(d => d.action === 'save' && d.row && d.row['Передано в бухгалтерію']).length;

const trip = (p, id) => p.evaluate(id => { const a = document.createElement('a'); a.dataset.trip = id; a.href = '#'; document.body.appendChild(a); a.click(); a.remove(); }, id);
const F = (p, o) => Object.entries(o).reduce((q, [k, v]) => q.then(async () => { const e = p.locator('.tfsheet [data-c="' + k + '"]'); if (await e.evaluate(x => x.tagName) === 'SELECT') await e.selectOption(v); else await e.fill(v); }), Promise.resolve());
const val = (p, k) => p.inputValue('.tfsheet [data-c="' + k + '"]'), newTrip = p => p.evaluate(() => document.getElementById('bNewTrip').click());
const saves = p => p.S.calls.filter(d => d.action === 'save' && d.sheet === 'Рейси');

/* 1. Чернетка нового рейсу */
if (part(1)) for (const [w, h, th] of [[1536, 730, 'light'], [390, 844, 'dark']]) {
  const p = await open('логіст', w, h, th), t = w + ': '; await p.waitForTimeout(800); await newTrip(p); await p.waitForSelector('#tfWt'); await p.waitForTimeout(500);
  ok(await p.locator('#tfDraft').isHidden(), t + 'чернеток немає — смужки немає');
  await F(p, { 'Авто ID': '1202', 'Звідки': 'Ковель', 'Куди': 'Познань', 'Дата завантаження': '2027-02-03', 'Вантаж': 'піддони', 'Фрахт': '1500' }); await p.fill('#tfWt', '21,5');
  p.S.off = true; await p.click('.tfsheet [data-a="1"]'); await p.waitForFunction(() => /чернеткою/.test((document.getElementById('tfMsg') || {}).textContent || ''), null, { timeout: 15000 }).catch(() => {});
  ok(/чернеткою/.test(await p.textContent('#tfMsg')), t + 'без зв\'язку: не створено, лежить чернеткою', await p.textContent('#tfMsg')); await shot(p, 'off_' + w);
  await p.click('.tfsheet > .ask-btns [data-a="0"]'); await p.waitForSelector('.askq'); ok(/лишиться чернеткою/.test(await p.textContent('.askq')), t + 'закриття каже, що нічого не пропаде'); await p.click('.askq [data-a="1"]'); await p.waitForSelector('.tfsheet', { state: 'detached' });
  p.S.off = false; await p.reload(); await p.waitForFunction(() => !!document.body.dataset.role); await p.waitForTimeout(1200); await newTrip(p); await p.waitForSelector('#tfDraft:not([hidden])', { timeout: 6000 });
  ok(/1202 · Ковель → Познань/.test(await p.textContent('#tfDraft')), t + 'після перезавантаження чернетка є', await p.textContent('#tfDraft')); ok(await wide(p) <= 0, t + 'без гортання вбік'); await shot(p, 'draft_' + w);
  await p.click('[data-dfx]'); await p.waitForTimeout(400); ok(await p.locator('[data-dfgo]').count() === 0 && /Чернетку видалено/.test(await p.textContent('#tfDraft')), t + 'видалили — так і каже'); await p.click('[data-dfu]'); await p.waitForSelector('[data-dfgo]');
  await p.click('[data-dfgo]'); await p.waitForFunction(() => { const e = document.querySelector('.tfsheet [data-c="Звідки"]'); return e && e.value === 'Ковель'; }); await p.waitForTimeout(700);
  ok(await val(p, 'Авто ID') === '1202' && await val(p, 'Дата завантаження') === '2027-02-03' && await val(p, 'Вантаж') === 'піддони' && await p.inputValue('#tfWt') === '21,5' && await val(p, 'Фрахт') === '1500', t + 'усе введене на місці');
  ok(/^\d+$/.test(await val(p, 'Номер')), t + 'номер рейсу підставився свіжий', await val(p, 'Номер'));
  p.S.rep.save = d => d.sheet === 'Рейси' ? { ok: true, saved: true, created: true, row: Object.assign({ 'Рейс ID': '1202-555' }, d.row) } : { ok: true, row: d.row };
  await p.click('.tfsheet [data-a="1"]'); await p.waitForSelector('.tfsheet', { state: 'detached', timeout: 8000 }).catch(() => {}); ok(saves(p).length >= 1 && /піддони — 21,5 т/.test(saves(p).pop().row['Вантаж']), t + 'рейс створено з чернетки', saves(p).pop());
  await p.waitForTimeout(500); await newTrip(p); await p.waitForSelector('#tfWt'); await p.waitForTimeout(600); ok(await p.locator('#tfDraft').isHidden(), t + 'після створення чернетки немає'); await p.context().close();
}

/* 1а. Вхід скінчився посеред нового рейсу: чернетка лишається цій людині; свідомий вихід — стирає. Кілька чернеток видно всі */
if (part(1)) { const p = await open('логіст', 1536, 730, 'light'); await p.waitForTimeout(600); const one = async a => { await newTrip(p); await p.waitForSelector('#tfWt'); await p.waitForTimeout(500); await F(p, { 'Авто ID': a, 'Звідки': 'Ковель', 'Куди': 'Познань', 'Дата завантаження': '2027-02-03' }); };
  await one('1202'); await p.click('.tfsheet > .ask-btns [data-a="0"]'); await p.waitForSelector('.askq'); await p.click('.askq [data-a="1"]'); await p.waitForTimeout(500);
  await one('1303'); p.S.rep.save = () => ({ ok: false, code: 'auth', error: 'Увійдіть' }); await p.click('.tfsheet [data-a="1"]'); await p.waitForSelector('#code', { state: 'visible' }); ok(!await p.locator('.tfsheet').count(), 'вхід скінчився: форма не лишається над входом'); delete p.S.rep.save;
  await p.fill('#code', '1234567890'); await p.press('#code', 'Enter'); await p.waitForFunction(() => !!document.body.dataset.role); await p.waitForTimeout(1200); await newTrip(p); await p.waitForSelector('[data-dfgo]'); ok(/1303/.test(await p.textContent('#tfDraft')) && /Ще 1/.test(await p.textContent('#tfDraft')), 'після входу чернетка є, і видно, що їх дві', await p.textContent('#tfDraft'));
  await p.click('[data-dfm]'); await p.waitForTimeout(200); ok(await p.locator('[data-dfgo]').count() === 2, '«Ще 1» показує обидві'); await shot(p, 'two'); await p.context().close(); }

const R0 = JSON.stringify(FX.roles['логіст']['list1:Рейси:1303-101'].rows[0]);
/* 2. «Змінити водія» */
if (part(2)) for (const [w, h, th] of [[1536, 730, 'light'], [390, 844, 'dark']]) {
  const p = await open('логіст', w, h, th), t = w + ': '; FX.roles['логіст']['list1:Рейси:1303-101'].rows = [JSON.parse(R0)]; await trip(p, '1303-101'); await p.waitForSelector('#tkDrvCh'); await p.waitForTimeout(900); await shot(p, 'card_' + w); await p.click('#tkDrvCh'); await p.waitForSelector('#dwTo');
  ok(await p.locator('[name="dwK"]').count() === 2 && !await p.locator('[name="dwK"]:checked').count(), t + 'рейс почався — питаємо, що сталося'); await p.click('.drvw [data-a="1"]'); ok(/Оберіть нового водія/.test(await p.textContent('#dwE')), t + 'без водія не зберігає');
  const ids = await p.$$eval('#dwTo option', o => o.map(x => x.value).filter(Boolean)); ok(ids.length > 3 && !ids.includes("D03"), t + 'теперішнього водія в списку немає', ids); await p.selectOption('#dwTo', 'D02'); ok(/Зараз на машині 1202/.test(await p.textContent('#dwAt')), t + 'видно, де він зараз', await p.textContent('#dwAt'));
  await p.click('.drvw [data-a="1"]'); ok(/що сталося/.test(await p.textContent('#dwE')), t + 'без причини не зберігає'); await p.check('[value="mid"]'); ok(await p.locator('#dwW').isVisible(), t + 'передача: коли й де'); await shot(p, 'drv_' + w); ok(await wide(p) <= 0, t + 'без гортання вбік');
  p.S.rep['handover.add'] = () => ({ ok: false, error: 'збій', code: 'server' }); await p.click('.drvw [data-a="1"]'); await p.waitForTimeout(500); ok(/Не збережено/.test(await p.textContent('#dwE')), t + 'збій видно у вікні'); p.S.rep['handover.add'] = () => ({ ok: true, list: [] }); await p.click('.drvw [data-a="1"]'); await p.waitForSelector('.drvw', { state: 'detached' });
  const H = p.S.calls.filter(d => d.action === 'handover.add'); ok(H.length === 2 && H[0].opId === H[1].opId && H[1].to === 'D02' && H[1].trip === '1303-101', t + 'повтор — той самий запис', H);
  await p.waitForTimeout(600); await p.click('#tkDrvCh'); await p.waitForSelector('#dwTo'); await p.selectOption('#dwTo', 'D04'); p.S.rep.save = d => { const L = FX.roles['логіст']['list1:Рейси:1303-101'], r = Object.assign({}, L.rows[0], d.row); FX.roles['логіст']['list1:Рейси:1303-101'] = Object.assign({}, L, { rows: [r] }); return { ok: true, saved: true, row: r }; }; await p.check('[value="all"]'); await p.click('.drvw [data-a="1"]'); await p.waitForSelector('.drvw', { state: 'detached' });
  const s = saves(p).pop(); ok(s && s.row['Водій ID'] === 'D04' && Object.keys(s.row).length === 3, t + 'помилка: міняється лише водій рейсу', s); await p.waitForTimeout(500); ok(/Бондаренко/.test(await p.textContent('#tkDrvNow')), t + 'картка показує нового', await p.textContent('#tkDrvNow')); await p.context().close();
  const q = await open('логіст', w, h, th); await trip(q, '1101-101'); await q.waitForSelector('#tkDrvCh'); await q.waitForTimeout(1200); await q.click('#tkDrvCh'); await q.waitForSelector('#dwTo'); ok(/Уже записано: машину прийняв/.test(await q.textContent('.drvw')), t + 'передачу вже записано — так і кажемо'); await q.click('.drvw [data-hv]'); await q.waitForTimeout(900); ok(await q.evaluate(() => { const r = document.getElementById('tripHov').getBoundingClientRect(); return r.top > -5 && r.top < innerHeight - 100; }), t + 'з картки веде до самої передачі', await q.evaluate(() => document.getElementById('tripHov').getBoundingClientRect().top)); await q.context().close();
}
if (part(3)) { const p = await open('логіст', 1536, 730, 'light'); await go(p, '#board'); await p.waitForSelector('#bRows tr.brow'); await p.waitForTimeout(600); await p.locator('#bRows tr.brow[data-truck="1101"]').click(); await p.waitForSelector('#bpDrvCh'); await p.waitForTimeout(700); await shot(p, 'panel'); await p.click('#bpDrvCh'); await p.waitForSelector('#dwTo'); ok(true, 'Дошка: «Змінити водія» у два кліки');
  ok(/Уже записано: машину прийняв/.test(await p.textContent('.drvw')) && !await p.locator('[name="dwK"][value="all"]').count(), 'Дошка: записану передачу видно, водія всього рейсу не міняємо'); await shot(p, 'hv'); await p.setViewportSize({ width: 1280, height: 600 }); await p.waitForTimeout(200); ok(await p.evaluate(() => { const d = document.querySelector('.drvw'); return d.scrollHeight <= d.clientHeight + 1; }), '1280×600: вікно вміщається', await p.evaluate(() => [document.querySelector('.drvw').scrollHeight, document.querySelector('.drvw').clientHeight])); await p.setViewportSize({ width: 1536, height: 730 });
  await p.keyboard.press('Escape'); await p.waitForTimeout(200); ok(!await p.locator('.drvw').count(), 'Esc закриває');
  await p.click('#bpDrvCh'); await p.click('.drvw [data-hv]'); await p.waitForSelector('#tripHov .hv', { timeout: 6000 }); ok(await p.locator('#tripHov .hv').first().isVisible(), 'звідси веде в «Водій» картки'); await go(p, '#board'); await p.waitForSelector('#bRows tr.brow'); await p.waitForTimeout(500); if (!await p.locator('#bpDrvCh').isVisible().catch(() => false)) { await p.locator('#bRows tr.brow[data-truck="1101"]').click(); await p.waitForSelector('#bpDrvCh'); }
  p.S.rep['handover.list'] = () => ({ ok: false, code: 'server', error: 'збій' }); await p.click('#bpDrvCh'); await p.waitForTimeout(600); ok(!await p.locator('.drvw').count() && /не відкрилось/.test(await toast(p)), 'передачі не завантажились — вікна немає, кажемо про це', await toast(p)); await p.context().close(); }

/* 4. Передати кілька рейсів */
if (part(4)) for (const [w, h, th] of [[1536, 730, 'light'], [390, 844, 'dark']]) {
  const p = await open('логіст', w, h, th), t = w + ': '; await go(p, '#sheet/Рейси'); await p.waitForTimeout(1300); await p.locator('#trips2 [data-tbtag="hand"]').first().click(); await p.waitForTimeout(400); const B = p.locator('[data-hall]'); ok(await B.count() === 1, t + 'є кнопка «Передати всі»'); await shot(p, 'hall_' + w); ok(await wide(p) <= 0, t + 'без гортання вбік');
  const ids = (await B.getAttribute('data-hall')).split(','); let n = 0; p.S.rep.save = d => ++n === 2 ? { ok: false, code: 'locked', error: 'Щоб передати рейс у бухгалтерію, додайте CMR' } : { ok: true, saved: true, row: d.row }; p.S.wait.save = 60;
  await B.click(); await p.waitForSelector('.askq'); await p.click('.askq [data-a="1"]'); await p.waitForFunction(() => /Передано \d+ рейс/.test((document.getElementById('toast') || {}).textContent || ''), null, { timeout: 15000 }).catch(() => {});
  const H = saves(p).map(d => d.row['Рейс ID']); ok(H.length === ids.length && new Set(H).size === ids.length, t + 'кожен рейс — один раз', [H.length, ids.length]); ok(/Не передано \S+: додайте CMR/.test(await toast(p)) && !/✔/.test(await toast(p)), t + 'підсумок чесний', await toast(p)); ok(await p.locator('[data-handno="' + ids[1] + '"]').count() > 0, t + 'причина — у рядку'); ok(/Не передано 1:.*CMR/.test(await p.textContent('.tq-hnl')), t + 'і над списком'); await shot(p, 'hdone_' + w); await p.locator('#trips2 [data-tbtag]').last().click(); await p.waitForTimeout(300); await p.locator('#trips2 [data-tbtag="hand"]').first().click(); await p.waitForTimeout(300); ok(await p.locator('.tq-hnl li').count() === 1, t + 'зміна відбору причину не стирає');
  await p.context().close();
  const p2 = await open('логіст', w, h, th); await go(p2, '#sheet/Рейси'); await p2.waitForTimeout(1300); await p2.locator('#trips2 [data-tbtag="hand"]').first().click(); await p2.waitForTimeout(400); p2.S.rep.save = () => ({ ok: false, code: 'forbidden', error: 'Немає доступу' });
  await p2.click('[data-hall]'); await p2.waitForSelector('.askq'); await p2.click('.askq [data-a="1"]'); await p2.waitForTimeout(900); ok(saves(p2).length === 1 && /зупинилось/.test(await toast(p2)), t + 'немає прав — далі не йдемо', await toast(p2)); await p2.context().close();
}
await browser.close(); srv.close(); console.log(bad ? 'ВАД: ' + bad : 'Усе гаразд'); process.exit(bad ? 1 : 0);
