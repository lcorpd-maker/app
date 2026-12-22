// З-092: кілька завантажень і розвантажень в одному рейсі — форма логіста, «Мій рейс» водія, картка рейсу (вигадані дані: fixtures.json → stops).
//   node harness/stops.mjs            — перевірка (код 1 — є вади); знімки — harness/out/stops_*.png
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { mkdirSync, existsSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), OUT = join(root, 'harness', 'out'); mkdirSync(OUT, { recursive: true });
const FX = JSON.parse(await readFile(join(root, 'harness', 'fixtures.json'), 'utf8')), SX = FX.stops, ID = '1101-101';
const TY = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = createServer(async (q, r) => { const u = decodeURIComponent(q.url.split('?')[0]), p = u === '/' ? '/index.html' : u; try { const b = await readFile(join(root, p.slice(1))); r.writeHead(200, { 'content-type': TY[extname(p)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); } });
await new Promise(res => srv.listen(0, '127.0.0.1', res));
const browser = await chromium.launch(existsSync('/opt/pw-browsers/chromium') ? { executablePath: '/opt/pw-browsers/chromium' } : {});
let bad = 0; const ok = (c, m, x) => { if (!c) bad++; console.log((c ? '✓ ' : '✗ ') + m + (c || x === undefined ? '' : ' — ' + String(JSON.stringify(x)).slice(0, 400))); };

async function open(role, w, h, theme, step) {
  const R = FX.roles[role], S = { saved: [], sent: [], step };
  const ans = d => {
    if (d.action === 'login.code' || d.action === 'me') return Object.assign({ token: 'mock' }, R.me); if (d.action === 'batch') return { ok: true, results: (d.calls || []).map(ans) };
    if (d.action === 'trip.status' && (role === 'водій' || d.tripId === ID)) return SX[role === 'водій' ? 'driver' : 'office'][S.step];
    if (d.action === 'trip.status.add') { S.sent.push(d); S.step = Math.min(S.step + 1, 2); return SX.driver[S.step]; }
    if (d.action === 'truck.state' && role === 'водій') return SX.state;
    if (d.action === 'save') { S.saved.push(d); if (S.clash) return { ok: false, code: 'conflict', error: 'змінено', current: Object.assign({}, SX.list.rows[0], S.clash, { _h: 'інший' }) }; return { ok: true, saved: true, row: Object.assign({}, SX.list.rows[0], d.row) }; }
    if (d.action === 'list' && d.sheet === 'Рейси' && d.filter && Object.values(d.filter)[0] === ID) return SX.list;
    if (d.action === 'board' && R.board) return Object.assign({}, R.board, { trucks: R.board.trucks.map(t => t.id === '1101' ? SX.truck : t) });
    if (d.action === 'list' && d.sheet === 'Шаблони рейсів') return { ok: true, rows: [{ 'Шаблон ID': 'TPL-1', 'Назва': 'Звичайний', 'Звідки': 'Львів', 'Куди': 'Відень', 'Валюта': 'EUR' }, { 'Шаблон ID': 'TPL-2', 'Назва': 'Кілька розвантажень', 'Звідки': 'Львів', 'Куди': 'Берлін', 'Валюта': 'EUR', 'Точки': JSON.stringify({ p: [{ k: 'l', city: 'Львів' }, { k: 'u', city: 'Познань', addr: 'ul. Testowa 1' }, { k: 'u', city: 'Берлін', addr: 'Teststr. 2' }] }) }] };
    if (d.action === 'tripdoc') return R['tripdoc:' + d.tripId] || { ok: true };
    if (d.action === 'list' && d.filter) return { ok: true, columns: SX.list.columns, rows: [] };
    return R[d.action === 'list' ? 'list:' + d.sheet : d.action] || (d.action === 'list' ? { ok: true, rows: [] } : { ok: true }); };
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block', locale: 'uk-UA', timezoneId: 'Europe/Kyiv', deviceScaleFactor: 2 });
  await ctx.addInitScript(t => { localStorage.setItem('theme', t); localStorage.setItem('navhint_v47', '1'); const o = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return /^news|^tour|intro|onb/i.test(k) ? '1' : o.call(this, k); }; }, theme);   // без вікон-підказок
  await ctx.route(/script\.google\.com/, r => { let d = {}; try { d = JSON.parse(r.request().postData() || '{}'); } catch (e) {} r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(ans(d)) }); });
  const p = await ctx.newPage(); p.on('pageerror', e => ok(false, role + ': помилка JS', e.message)); p.S = S;
  await p.goto('http://127.0.0.1:' + srv.address().port + '/', { waitUntil: 'domcontentloaded' }); await p.waitForSelector('#code', { state: 'visible' }); await p.fill('#code', '1234567890'); await p.press('#code', 'Enter');
  await p.waitForFunction(() => !!document.body.dataset.role, null, { timeout: 30000 }); await p.waitForTimeout(900); return p;
}
const card = async p => { await p.evaluate(id => { const a = document.createElement('a'); a.dataset.trip = id; a.href = '#'; document.body.appendChild(a); a.click(); a.remove(); }, ID); await p.waitForSelector('.tc-stops'); await p.waitForTimeout(1200); };
const wide = p => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const cut = p => p.evaluate(() => [...document.querySelectorAll('.pt, .pt *')].filter(e => e.tagName !== 'INPUT' && e.clientWidth > 1 && e.scrollWidth > e.clientWidth + 1).map(e => e.className || e.tagName));
const shot = (p, n, o) => p.screenshot(Object.assign({ path: join(OUT, 'stops_' + n + '.png') }, o));

for (const [w, h, th] of [[1536, 730, 'light'], [1280, 600, 'dark'], [390, 844, 'light'], [390, 844, 'dark']]) {
  const t = w + ' ' + th + ': ', p = await open('логіст', w, h, th, 2); await card(p);
  ok(/Львів → Познань → Берлін/.test(await p.textContent('.tc-t h1')), t + 'у заголовку всі міста'); ok(/розвантажено 1 з 2/.test(await p.textContent('#tripBadge')), t + 'стан «розвантажено 1 з 2»', await p.textContent('#tripBadge'));
  ok(/✓ розвантажено/.test(await p.textContent('.tc-stops [data-ptm="U1"]')) && !/✓/.test(await p.textContent('.tc-stops [data-ptm="U2"]')), t + 'видно, яку точку розвантажено'); ok(await p.evaluate(() => [...document.querySelectorAll('.tc-stops li')].map(x => +x.classList.contains('done')).join('')).then(x => /^1+0$/.test(x)), t + 'позначки пройденого — підряд, з кордоном'); ok(await wide(p) <= 0, t + 'картка без гортання вбік'); await shot(p, 'card_' + w + '_' + th, { fullPage: true });
  await p.click('#tripEdit'); await p.waitForSelector('.pt'); await p.waitForTimeout(400); ok(await p.locator('.pt').count() === 3, t + 'форма відкрилась рядками точок');
  ok(await p.evaluate(() => ['Звідки', 'Куди', 'Дата розвантаження', 'Час завантаження'].every(c => !document.querySelector('.tfsheet [data-c="' + c + '"]').offsetParent)), t + 'звичайні поля сховано');
  await p.click('.tfsheet [data-a="1"]'); await p.waitForTimeout(600); ok(!p.S.saved.length, t + 'без змін — нічого не зберігається', p.S.saved);
  await p.click('#tripEdit'); await p.waitForSelector('.pt'); await p.waitForTimeout(300); await p.click('#tfPts [data-pta="u"]'); ok(!(await cut(p)).length && await wide(p) <= 0, t + 'блоки не обрізані', await cut(p));
  if (w < 600) ok(await p.evaluate(() => [...document.querySelectorAll('#tfPts .linkbtn')].every(b => b.offsetHeight >= 44)), t + 'кнопки не менші 44');
  await p.evaluate(() => document.querySelector('.pt').scrollIntoView({ block: 'start' })); await shot(p, 'form_' + w + '_' + th); await p.evaluate(() => document.querySelector('.pt-add').scrollIntoView({ block: 'center' })); await shot(p, 'form2_' + w + '_' + th);
  await p.fill('[data-pt="3"][data-f="addr"]', 'Hafenstr. 5'); await p.click('.tfsheet [data-a="1"]'); ok(/Впишіть місто: розвантаження 3 з 3/.test(await p.textContent('#tfMsg')) && !p.S.saved.length, t + 'без міста не зберігає', await p.textContent('#tfMsg')); ok(await p.evaluate(() => { const e = document.querySelector('.tf-bad'), r = e && e.getBoundingClientRect(); return !!r && r.top > 0 && r.bottom < innerHeight && e.dataset.f === 'city' && document.activeElement === e; }), t + 'поле міста — в рамці, на екрані й у фокусі'); await shot(p, 'err_' + w + '_' + th);
  await p.fill('[data-pt="3"][data-f="city"]', 'Бремен'); ok(!await p.locator('.tf-bad').count() && !(await p.textContent('#tfMsg')), t + 'вписали місто — помилка зникла'); await p.fill('[data-pt="3"][data-f="date"]', '2020-01-01'); ok(/раніше за попередню/.test(await p.textContent('.pt-warn')), t + 'дати не по порядку — попередження');
  await p.click('[data-ptu="3"]'); await p.click('[data-ptu="2"]'); await p.waitForTimeout(200); ok(/перед пройденою/.test(await p.locator('.ask-wrap').last().textContent()), t + 'перед пройденою точкою — лише після підтвердження'); await p.locator('.ask-wrap').last().locator('.ask-btns [data-a="0"]').click(); await p.waitForTimeout(200); await p.click('[data-ptx="1"]'); await p.waitForTimeout(250); ok(/пройдену точку/.test(await p.locator('.ask-wrap').last().textContent()), t + 'пройдену точку прибирає лише після підтвердження'); await p.locator('.ask-wrap').last().locator('.ask-btns [data-a="0"]').click(); await p.waitForTimeout(250);
  await p.click('[data-ptx="2"]'); await p.waitForTimeout(150); ok(await p.locator('.pt').count() === 3 && await p.locator('[data-ptb]').count() === 1, t + 'прибрали — можна повернути'); await p.click('[data-ptb]'); ok(await p.inputValue('[data-pt="2"][data-f="city"]') === 'Бремен', t + 'повернули на те саме місце');
  await p.click('.tfsheet [data-a="1"]'); await p.waitForTimeout(700); const P = p.S.saved[0] && JSON.parse(p.S.saved[0].row['Точки']).p; ok(P && P.map(x => x.city).join() === 'Львів,Познань,Бремен,Берлін' && P[2].id === '' && P[1].id === 'U1', t + 'збережено порядок і ID точок', P); await p.context().close();
}
{ const p = await open('логіст', 1536, 730, 'light', 2); await card(p); await p.click('#tripEdit'); await p.waitForSelector('.pt'); await p.waitForTimeout(300); await p.click('[data-ptx="1"]'); await p.waitForTimeout(250); await p.locator('.ask-wrap').last().locator('.ask-btns .primary, .ask-btns [data-a="1"]').first().click(); await p.waitForTimeout(250);
  await p.click('#tfPts [data-pta="u"]'); await p.click('[data-ptx="2"]'); await p.waitForTimeout(150); await p.click('.tfsheet [data-a="1"]'); await p.waitForTimeout(700); const o = p.S.saved[0] && JSON.parse(p.S.saved[0].row['Точки'] || 'null');
  ok(o && o.p.map(x => x.id).join() === 'L1,U2', 'пройдену точку прибрали — остання лишилась собою (рейс не закриється сам)', p.S.saved[0] && p.S.saved[0].row); await p.context().close(); }
{ const p = await open('логіст', 1536, 730, 'light', 0); await p.evaluate(() => document.getElementById('bNewTrip').click()); await p.waitForSelector('.tfsheet [data-pta]'); await p.waitForTimeout(400);
  ok(await p.evaluate(() => !!document.querySelector('.tfsheet [data-c="Звідки"]').offsetParent && !document.querySelector('.pt')), 'новий рейс: спершу звичайні поля'); await p.fill('.tfsheet [data-c="Звідки"]', 'Львів'); await p.fill('.tfsheet [data-c="Куди"]', 'Берлін'); await p.click('.tfsheet [data-pta="l"] >> visible=true');
  ok(await p.inputValue('[data-pt="0"][data-f="city"]') === 'Львів' && await p.inputValue('[data-pt="2"][data-f="city"]') === 'Берлін' && await p.evaluate(() => document.activeElement.dataset.pt === '1'), 'новий рейс: вписане перейшло в блоки'); await p.click('[data-ptx="1"]');
  ok(await p.evaluate(() => !!document.querySelector('.tfsheet [data-c="Звідки"]').offsetParent && document.querySelector('.tfsheet [data-c="Куди"]').value === 'Берлін'), 'порожню точку прибрали — знову звичайні поля'); await p.context().close(); }
{ const p = await open('логіст', 1536, 730, 'light', 0); await p.evaluate(() => { document.getElementById('bNewTrip').click(); }); await p.waitForSelector('.tfsheet [data-pta]'); await p.waitForSelector('#tfSrc option[value="t:0"]', { state: 'attached' });
  const n = await p.locator('#tfSrc option').count(); if (n > 2) { const V = await p.evaluate(() => [...document.querySelectorAll('#tfSrc option')].map(o => o.value)), T = await p.evaluate(() => [...document.querySelectorAll('#tfSrc option')].map(o => o.textContent)), i = T.findIndex(x => /кілька/i.test(x)), j = T.findIndex((x, k) => k && !/кілька/i.test(x) && V[k][0] === 't');
    await p.selectOption('#tfSrc', { index: i }); ok(await p.locator('.pt').count() === 3 && await p.inputValue('[data-pt="1"][data-f="city"]') === 'Познань' && await p.inputValue('[data-pt="1"][data-f="date"]') === '', 'шаблон з кількома точками — блоками, без дат');
    await p.selectOption('#tfSrc', { index: j }); ok(await p.locator('.pt').count() === 0 && await p.evaluate(() => !!document.querySelector('.tfsheet [data-c="Куди"]').value), 'інший шаблон — знову звичайні поля'); ok(await p.inputValue('.tfsheet [data-c="Адреса розвантаження"]') === '', 'адреса з попереднього шаблону не лишилась'); } else ok(false, 'у вигаданих даних немає шаблону з точками', n); await p.context().close(); }
{ const p = await open('логіст', 1536, 730, 'light', 2); p.S.clash = { 'Час завантаження': '06:00' }; await card(p); await p.click('#tripEdit'); await p.waitForSelector('.pt'); await p.waitForTimeout(300); await p.fill('[data-pt="1"][data-f="addr"]', 'Hafenstr. 9'); await p.click('.tfsheet [data-a="1"]'); await p.waitForTimeout(700);
  ok(p.S.saved.length === 1 && /інший змінив:? Час завантаження/.test(await p.textContent('#tfMsg')), 'чужу зміну першої точки не затираємо', await p.textContent('#tfMsg')); await p.context().close(); }
for (const [w, h, th] of [[1536, 730, 'light'], [1280, 600, 'dark'], [390, 844, 'light']]) { const p = await open('логіст', w, h, th, 2), t = 'Дошка ' + w + ': '; await p.waitForTimeout(600);
  await p.evaluate(() => { location.hash = '#board'; }); await p.waitForTimeout(1500); const R = w > 600 ? '#bRows tr.brow[data-truck="1101"]' : '#bCards .bcard:has(.plate:text-is("1101"))', tx = (await p.locator(R).first().textContent()).replace(/\u00a0/g, ' ');
  ok(/озвантажено 1 з 2/.test(tx), t + 'у рядку — «розвантажено 1 з 2»', tx); ok(await p.evaluate(() => [...document.querySelectorAll('#board .badge .bt')].every(e => !/1\sз\s2/.test(e.textContent) || e.scrollWidth <= e.clientWidth + 1)), t + '«1 з 2» не обрізано'); if (w > 600) ok(/Львів → Берлін/.test(tx) && /через Познань/.test(tx), t + 'усі міста в рядку', tx); ok(await wide(p) <= 0, t + 'без гортання вбік'); await shot(p, 'board_' + w + '_' + th);
  if (w > 600) { await p.click(R + ' .bopen'); await p.waitForSelector('#bpStg'); await p.waitForTimeout(900); const c = (await p.textContent('#bpStg details.cur')).replace(/\u00a0/g, ' '); ok(/Розвантаження/.test(c) && /1 з 2 → Берлін/.test(c) && /✓ 1 з 2 Познань/.test(c), t + 'етап «Розвантаження» — поточний, з точками', c); await p.locator('#bpStg').scrollIntoViewIfNeeded(); await shot(p, 'panel_' + w + '_' + th); }
  await p.context().close(); }
for (const th of ['light', 'dark']) for (const st of [0, 1, 2]) {
  const p = await open('водій', 390, 844, th, st), t = 'водій ' + st + ' ' + th + ': ', b = (await p.textContent('.next-action .stgo')).trim().replace(/\u00a0/g, ' '), n = st === 2 ? 2 : 1;
  ok(b === (st === 1 ? 'Розвантажився 1 з 2' : 'Я на розвантаженні ' + n + ' з 2'), t + 'кнопка', b); ok((await p.textContent('.hero')).includes('Розвантаження ' + n + ' з 2') && (await p.textContent('.hero .city')) === (n === 2 ? 'Берлін' : 'Познань'), t + 'куди їде');
  ok((await p.textContent('.drvroute')).includes((st === 1 ? 'Зараз — ' : 'Їдете до ') + 'розвантаження ' + n + ' з 2'), t + 'адреса точки', await p.textContent('.drvroute')); ok((await p.textContent('.drvinstr')).includes(n === 2 ? 'BE-2040' : 'PZ-771'), t + 'референс точки'); ok(await wide(p) <= 0, t + 'без гортання вбік'); await shot(p, 'drv' + st + '_' + th);
  if (st === 2) { await p.click('#rAll'); await p.waitForTimeout(250); ok(await p.evaluate(() => { const x = document.querySelector('.rallw .dlg-x, .rallw h2').getBoundingClientRect(); return x.top >= 0 && x.bottom < innerHeight / 3; }), t + 'заголовок і хрестик на місці'); ok(await p.locator('.rpt').count() === 6, t + 'усі адреси — 6'); ok(await p.evaluate(() => { const r = document.querySelector('.rpt.rnext').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && /їдете сюди/.test(document.querySelector('.rpt.rnext').textContent); }), t + 'поточну адресу видно одразу'); await shot(p, 'drvall_' + th); }
  if (st === 1) { await p.click('.next-action .stgo'); await p.waitForTimeout(250); ok(/Познань — розвантажили\?/.test(await p.locator('.ask-wrap').textContent()), t + 'перепитує про цю точку'); ok(/далі Берлін/.test(await p.locator('.ask-wrap').textContent()), t + 'каже, куди далі'); await shot(p, 'drvask_' + th); await p.click('.ask-wrap .primary'); await p.waitForTimeout(700); ok(p.S.sent[0] && p.S.sent[0].point === 'U1' && p.S.sent[0].event === 'розвантажено', t + 'на сервер іде саме ця точка', p.S.sent); ok(!(await p.evaluate(() => localStorage.getItem('cmrAsk'))), t + 'CMR просимо лише після останньої'); }
  await p.context().close(); }
await browser.close(); srv.close(); console.log(bad ? '\nВад: ' + bad : '\nУсе гаразд'); process.exit(bad ? 1 : 0);
