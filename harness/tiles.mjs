// З-116: плитки рейсу (картка й розгортка Дошки): кожна кнопка робить своє, замки не натискаються, після дії плитки перечитуються (вигадані дані).
//   node harness/tiles.mjs            — перевірка (код 1 — є вади); знімки — harness/out/tiles_*.png
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { mkdirSync, existsSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), OUT = join(root, 'harness', 'out'); mkdirSync(OUT, { recursive: true });
const ALL = JSON.parse(await readFile(join(root, 'harness', 'fixtures.json'), 'utf8')), FX = ALL.roles;
const TY = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = createServer(async (q, r) => { const u = decodeURIComponent(q.url.split('?')[0]), p = u === '/' ? '/index.html' : u; try { const b = await readFile(join(root, p.slice(1))); r.writeHead(200, { 'content-type': TY[extname(p)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); } });
await new Promise(res => srv.listen(0, '127.0.0.1', res));
const EXE = process.env.CHROME || (existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : ''), browser = await chromium.launch(EXE ? { executablePath: EXE } : {});
let bad = 0; const ok = (c, m, x) => { if (!c) bad++; console.log((c ? '✓ ' : '✗ ') + m + (c || x === undefined ? '' : ' — ' + String(JSON.stringify(x)).slice(0, 400))); };

async function open(role, w, h, theme) {
  const R = FX[role], S = { calls: [], tiles: {}, fail: '' };
  const ans = d => {
    if (d.action === 'login.code' || d.action === 'me') return Object.assign({ token: 'mock' }, R.me); if (d.action === 'batch') return { ok: true, results: (d.calls || []).map(ans) };
    S.calls.push(d); if (S.fail === d.action) return { ok: false, code: 'bad', error: 'Немає CMR' };
    if (d.action === 'tripdoc') { const v = structuredClone(R['tripdoc:' + d.tripId] || { ok: true, list: [], kinds: [], need: [], addr: {} }); if (S.tiles[d.tripId] && v.tiles) S.tiles[d.tripId](v.tiles); return v; }
    if (d.action === 'trip.status') return ALL.stops.office[0];
    if (/\.prep$/.test(d.action)) return R[d.action + ':' + d.tripId] || { ok: false, error: 'немає' };
    if (d.action === 'save') return { ok: true, saved: true, row: Object.assign({}, d.row) };
    const x = R[d.action === 'list' ? 'list:' + d.sheet : d.action] || (d.action === 'list' ? { ok: true, rows: [] } : { ok: true });
    if (d.action === 'list' && d.filter && x.rows) { const [c, v] = Object.entries(d.filter)[0] || []; return Object.assign({}, x, { rows: x.rows.filter(r => String(r[c]) === String(v)) }); } return x; };
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block', locale: 'uk-UA', timezoneId: 'Europe/Kyiv', permissions: ['clipboard-read', 'clipboard-write'] });
  await ctx.addInitScript(t => { localStorage.setItem('theme', t); localStorage.setItem('navhint_v47', '1'); const o = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return /^news|^tour|intro|onb/i.test(k) ? '1' : o.call(this, k); }; }, theme);
  await ctx.route(/script\.google\.com/, async r => { let d = {}; try { d = JSON.parse(r.request().postData() || '{}'); } catch (e) {} const body = JSON.stringify(ans(d)), wait = S.slow && /"tripdoc"/.test(JSON.stringify(d)); if (wait) await new Promise(k => setTimeout(k, S.slow)); r.fulfill({ status: 200, contentType: 'application/json', body }).catch(() => {}); });
  const p = await ctx.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', e => ok(false, role + ': помилка JS', e.message)); p.S = S;
  await p.goto('http://127.0.0.1:' + srv.address().port + '/', { waitUntil: 'domcontentloaded' }); await p.fill('#code', '1234567890'); await p.press('#code', 'Enter');
  await p.waitForFunction(() => !!document.body.dataset.role, null, { timeout: 30000 }); await p.waitForTimeout(700); return p;
}
const card = async (p, id) => { await p.evaluate(i => { const a = document.createElement('a'); a.dataset.trip = i; a.href = '#'; document.body.appendChild(a); a.click(); a.remove(); }, id); await p.waitForSelector('#tripTk .tk-q:not(.tk-sk)'); await p.waitForTimeout(900); };
const board = async (p, truck) => { await p.evaluate(() => { location.hash = '#board'; }); await p.waitForSelector('#bRows tr.brow'); await p.waitForTimeout(700); await p.click('#bRows tr.brow[data-truck="' + truck + '"] .bopen'); await p.waitForSelector('#bpTk .tk-q:not(.tk-sk)'); await p.waitForTimeout(700); };
const tile = k => '.tk-q[data-k="' + k + '"]', n = (p, a) => p.S.calls.filter(d => d.action === a), txt = (p, s) => p.evaluate(q => { const e = document.querySelector(q); return e ? e.innerText.replace(/\s+/g, ' ').trim() : ''; }, s);
const job = async (name, f) => { try { await f(); } catch (e) { ok(false, name + ' — зупинився', e.message.split('\n').slice(0, 3).join(' ')); } };

// 1. Замки: без CMR немає RMPD, без CMR — бухгалтерії, без рахунку — оригіналів; кнопка видна, але не натискається
await job('замки', async () => { const p = await open('логіст', 1536, 730, 'light');
  const lock = T => { const r = T.items.find(t => t.k === 'rmpd'); Object.keys(r).forEach(k => delete r[k]); Object.assign(r, { k: 'rmpd', n: 'RMPD', st: 'no', v: 'немає, потрібна CMR', h: ['до в’їзду в Польщу'], act: { a: 'rmpd', l: 'Дані для RMPD' }, off: true }); }; p.S.tiles['1808-101'] = lock; await card(p, '1808-101');
  ok(await p.isDisabled(tile('rmpd') + ' button.btn') && /потрібна CMR/.test(await txt(p, tile('rmpd'))), 'RMPD без CMR — замок і причина');
  await p.click('.tk-menu > summary'); ok(await p.isHidden('#tripRmpd'), '«Ще» не обходить замок RMPD'); await p.keyboard.press('Escape');
  await card(p, '1101-100'); ok(await p.isDisabled(tile('hand') + ' button.btn') && await p.isDisabled(tile('orig') + ' button.btn'), 'бухгалтерія без CMR і оригінали без рахунку — замок');
  p.S.tiles['1303-101'] = T => { const m = T.items[0], e = T.items[1]; Object.assign(m, { st: 'no', v: 'номер не внесено', act: { a: 'mdAdd', l: 'Внести МД' }, more: undefined }); Object.assign(e, { off: true, pri: undefined, v: 'не зареєстровано, потрібна МД' }); };
  await card(p, '1303-101'); ok(await p.isDisabled(tile('ech') + ' button.btn'), 'єЧерга без МД — замок'); await p.context().close(); });

// 2. Картка: дії плиток
await job('картка', async () => { const p = await open('логіст', 1440, 790, 'light'); await card(p, '1808-101'); let k = n(p, 'tripdoc').length;
  await p.click(tile('cmr') + ' button.btn'); await p.waitForTimeout(600); const a = n(p, 'tripdoc.ask')[0]; ok(a && a.tripId === '1808-101' && a.kinds.join() === 'CMR', '«Попросити водія» — запит CMR'); ok(n(p, 'tripdoc').length > k, 'після дії плитки перечитано');
  const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click(tile('cmr') + ' .linkbtn')]); await fc.setFiles({ name: 'a.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 test') }); await p.waitForTimeout(900); ok((n(p, 'tripdoc.add')[0] || { op: {} }).op.kind === 'CMR', '«Додати» — файл як CMR');
  await p.click(tile('md') + ' .btn'); await p.locator('.ask-wrap input, .ask-wrap textarea').first().fill('26UA000000000000F9'); await p.locator('.ask-wrap .primary').click(); await p.waitForTimeout(500); const m = n(p, 'sw.md')[0]; ok(m && m.trip === '1808-101' && m.no === '26UA000000000000F9', '«Внести МД» — номер записано');
  await p.click(tile('sent') + ' .linkbtn'); await p.locator('.ask-wrap input, .ask-wrap textarea').first().fill('12'); await p.locator('.ask-wrap .primary').click(); await p.waitForTimeout(300); ok(!n(p, 'sent.set').length && /Виправте/.test(await p.locator('.ask-wrap').last().innerText()), 'хибний SENT не записуємо');
  await p.locator('.ask-wrap input, .ask-wrap textarea').first().fill('SENT20261222000123'); await p.locator('.ask-wrap .primary').click(); await p.waitForTimeout(500); ok((n(p, 'sent.set')[0] || {}).num === 'SENT20261222000123', 'номер SENT записано');
  for (const [t, c] of [['контакт клієнта', 'Контакт клієнта'], ['№ заявки', 'Референс']]) { await p.locator('#tripTk .tk-add button', { hasText: t }).click(); await p.waitForSelector('.tfsheet'); await p.waitForTimeout(400); const f = await p.evaluate(() => document.activeElement && document.activeElement.dataset.c); ok(f === c, 'дописати «' + t + '» — курсор у потрібному полі', f); await p.click('.tfsheet .dlg-x, .tfsheet [data-a="0"]'); await p.waitForTimeout(300); }
  await p.click(tile('sent') + ' :is(.btn, .primary)'); await p.waitForSelector('.tfsheet'); await p.waitForTimeout(400); ok(await p.evaluate(() => document.activeElement.dataset.c === 'Вантаж'), '«Уточнити вантаж» — поле «Вантаж»'); await p.click('.tfsheet .dlg-x, .tfsheet [data-a="0"]'); await p.waitForTimeout(300); await card(p, '1404-101');
  await p.click('#tripTk .tk-al button'); await p.waitForTimeout(500); ok(await p.evaluate(() => { const e = document.querySelector('#tcCols [data-sec="go"]'); return !!e && e.open; }), '«Відповісти» на проблему — відкрив «Хід рейсу»'); await p.context().close(); });

// 3. Передача в бухгалтерію й відмова сервера; номер МД копіюється; адреса
await job('передача', async () => { const p = await open('логіст', 1440, 790, 'dark'); await card(p, '1808-100'); await p.click(tile('hand') + ' .primary'); await p.waitForTimeout(700); const q = p.locator('.ask-wrap .primary'); if (await q.count()) { await q.click(); await p.waitForTimeout(700); }
  const s = n(p, 'save')[0]; ok(s && s.row['Передано в бухгалтерію'], '«Передати» — записано', s && s.row); ok(/передано/.test(await txt(p, tile('hand'))) , 'плитка одразу каже «передано»', await txt(p, tile('hand')));
  await card(p, '1303-101'); await p.click(tile('md') + ' .linkbtn'); await p.waitForTimeout(300); ok(await p.evaluate(() => navigator.clipboard.readText()) === '26UA000000000000F1', 'номер МД скопійовано');
  p.S.fail = 'tripdoc.ask'; await p.click(tile('cmr') + ' .btn'); await p.waitForTimeout(500); ok(await p.isEnabled(tile('cmr') + ' .btn') && /Попросити водія/.test(await txt(p, tile('cmr') + ' .btn')), 'сервер відмовив — кнопка повернулась'); p.S.fail = '';
  await card(p, '2112-101'); await p.click('#tripTk .tk-add button:has-text("адреса розвантаження")'); await p.locator('.ask-wrap input, .ask-wrap textarea').first().fill('вул. Тестова 1, Київ'); await p.locator('.ask-wrap .primary').click(); await p.waitForTimeout(500); const ad = n(p, 'trip.addr')[0]; ok(ad && ad.addr.unload === 'вул. Тестова 1, Київ', 'адресу розвантаження вписано', ad); await p.context().close(); });

// 4. Розгортка Дошки
await job('розгортка', async () => { const p = await open('логіст', 1536, 730, 'light'); await board(p, '1303');
  await p.click('#bpTk ' + tile('ech') + ' .primary'); await p.waitForSelector('.echsheet'); ok(true, '«Зареєструвати» — вікно єЧерги'); await p.click('.echsheet .dlg-x'); await p.waitForTimeout(300);
  await p.click('#bpTk ' + tile('sent') + ' :is(.btn, .primary)'); await p.waitForSelector('.echsheet'); ok(/SENT/.test(await txt(p, '.echsheet')), '«Дані для SENT» — вікно SENT'); await p.click('.echsheet .dlg-x'); await p.waitForTimeout(300);
  ok(await p.locator('#bpTk [data-tkfg]').count() > 0, 'біля справ є «забути»'); const c0 = p.S.calls.length; await p.locator('#bpTk [data-tkfg]').first().click(); await p.waitForTimeout(600); const w = p.locator('.ask-wrap .primary'); if (await w.count()) { await w.click(); await p.waitForTimeout(500); } ok(p.S.calls.length > c0, '«забути» — записано');
  await board(p, '1404').catch(() => {}); await p.click('#bpTk .tk-al button'); await p.waitForSelector('#trip:not([hidden]) #tripTk'); await p.waitForTimeout(900); ok(await p.evaluate(() => { const e = document.querySelector('#tcCols [data-sec="go"]'); return !!e && e.open; }), '«Відповісти» з розгортки — картка з відкритим «Ходом рейсу»');
  await board(p, '1101'); await p.click('#bpTk ' + tile('rmpd') + ' .primary'); await p.waitForSelector('.echsheet'); ok(/RMPD/.test(await txt(p, '.echsheet')), '«Дані для RMPD» — вікно RMPD'); await p.context().close(); });

// 4а. Зв'язок: дія записалась, а плитки не перечитались — кнопка повертається; стара відповідь нову не затирає; картка без плиток каже чому
await job('звʼязок', async () => { const p = await open('логіст', 1440, 790, 'light'); await card(p, '1808-101'); p.S.fail = 'tripdoc'; await p.click(tile('cmr') + ' button.btn'); await p.waitForTimeout(1500);
  ok(n(p, 'tripdoc.ask').length === 1 && await p.isEnabled(tile('cmr') + ' button.btn') && /не оновилась/.test(await txt(p, '#toast')), 'дія записалась, плитки не прийшли — кнопка повернулась і сказано', await txt(p, '#toast')); p.S.fail = '';
  p.S.slow = 1500; await p.click(tile('md') + ' .btn'); await p.locator('.ask-wrap input, .ask-wrap textarea').first().fill('26UA000000000000F9'); await p.locator('.ask-wrap .primary').click(); await p.waitForTimeout(500); p.S.slow = 0;
  p.S.tiles['1808-101'] = T => { T.items[0].v = 'НОВЕ'; }; await p.click(tile('cmr') + ' button.btn'); await p.waitForTimeout(2500); ok(/НОВЕ/.test(await txt(p, tile('md'))), 'запізніла стара відповідь нову не затирає', await txt(p, tile('md'))); await p.context().close();
  const q = await open('логіст', 1440, 790, 'light'); q.S.fail = 'tripdoc'; await q.evaluate(() => { const a = document.createElement('a'); a.dataset.trip = '1808-101'; a.href = '#'; document.body.appendChild(a); a.click(); a.remove(); }); await q.waitForSelector('#tripTk .tk-er'); q.S.fail = ''; await q.click('#tripTk .tk-er button'); await q.waitForSelector('#tripTk .tk-q:not(.tk-sk)'); ok(true, 'плитки не завантажились — «Спробувати ще раз» працює'); await q.context().close(); });

// 4б'. МД записано, картка не оновилась; «Ще» закривається; фокус лишається в плитці; замок з іншої кнопки веде в рейс; готівка — форма надсилання
await job('краї', async () => { const p = await open('логіст', 1440, 790, 'light'); await card(p, '1808-101'); p.S.fail = 'tripdoc'; await p.click(tile('md') + ' .btn'); await p.locator('.ask-wrap input, .ask-wrap textarea').first().fill('26UA000000000000F9'); await p.locator('.ask-wrap .primary').click(); await p.waitForTimeout(1500);
  ok(await p.isEnabled(tile('md') + ' .btn') && !/Зберігаю/.test(await txt(p, tile('md'))) && /не оновилась/.test(await txt(p, '#toast')), 'МД записано без оновлення картки — кнопка не зависла', await txt(p, tile('md'))); p.S.fail = '';
  const op = () => p.evaluate(() => !!document.querySelector('.tk-menu[open]')); await p.click('.tk-menu > summary'); const o1 = await op(); await p.keyboard.press('Escape'); const o2 = await op(), f = await p.evaluate(() => document.activeElement.matches('.tk-menu > summary')); await p.click('.tk-menu > summary'); await p.click('.tk-h1 h1'); ok(o1 && !o2 && f && !await op(), '«Ще» закривається Esc і кліком повз');
  await p.focus(tile('cmr') + ' button.btn'); await p.keyboard.press('Enter'); await p.waitForTimeout(1500); ok(await p.evaluate(() => { const q = document.activeElement.closest('.tk-q'); return !!q && q.dataset.k === 'cmr'; }), 'після дії фокус лишається в плитці');
  p.S.tiles['1808-100'] = T => { const o = T.items.find(t => t.k === 'orig'); o.st = 'no'; delete o.off; o.act = { a: 'send', l: 'Надіслати' }; }; await card(p, '1808-100'); await p.click(tile('orig') + ' button.btn'); await p.waitForTimeout(600); ok(await p.isVisible('#tpSend #tpTtn'), 'готівковий рейс: «Надіслати» відкриває форму ТТН'); await p.context().close(); });

// 4б. «Вже зареєстровано» — позначка в рейс
await job('реєстрація', async () => { const p = await open('логіст', 1440, 790, 'light'); await card(p, '1303-101'); await p.click(tile('ech') + ' .linkbtn'); await p.locator('.ask-wrap .primary').click(); await p.waitForTimeout(500); const s = n(p, 'save')[0]; ok(s && s.row['Черга'] === 'зареєстровано' && s.row['Дата реєстрації в черзі'], '«Вже зареєстровано» — записано', s && s.row); await p.context().close(); });

// 4в. Керівник доручає з розгортки: текст — з плиток
await job('доручити', async () => { const p = await open('керівник', 1280, 600, 'light'); await board(p, '1303'); ok(!await p.locator('#bpTk [data-tkfg]').count(), 'керівник — без «забути»'); await p.click('#bpAsg'); await p.waitForSelector('#tcAsg:not([hidden])'); await p.waitForTimeout(400); const v = await p.inputValue('#tcAsgT'); ok(/техогляд/.test(v) && /єЧерга/.test(v), 'доручення вже з текстом', v); await p.context().close(); });

// 4г. Після «Зареєструвати» й Esc фокус не на «забути»; бухгалтер: одна кнопка готовності
await job('фокус', async () => { const p = await open('логіст', 1280, 600, 'light'); await board(p, '1303'); await p.focus('#bpTk .tk-q[data-k="ech"] button.primary'); await p.keyboard.press('Enter'); await p.waitForSelector('.echsheet'); await p.keyboard.press('Escape'); await p.waitForTimeout(1500);
  ok(!await p.evaluate(() => document.activeElement.classList.contains('tk-fg')), 'фокус не на «забути»', await p.evaluate(() => document.activeElement.outerHTML.slice(0, 120))); await p.context().close(); });

// 5. Права: бухгалтер і керівник не бачать кнопок логіста; водій — стара картка
await job('ролі', async () => { let p = await open('керівник', 1280, 600, 'light'); await card(p, '1404-101'); ok(!await p.locator('#tripTk .tk-bt').count(), 'керівник — стан без кнопок логіста'); await p.context().close();
  p = await open('бухгалтер', 1280, 600, 'light'); await card(p, '1808-100'); ok(!await p.locator(tile('hand') + ' .tk-bt').count(), 'бухгалтер не «передає»'); await p.context().close(); });

// 5а. Бухгалтер: № рахунку з плитки, файли рахунку в «Рахунок і оплата», «Виправити рахунок» — рядок у «Зробити»; Дошка: адреса наступного рейсу
await job('рахунок', async () => { const p = await open('бухгалтер', 1440, 790, 'light'), I = FX['бухгалтер'].inv, L = FX['бухгалтер']['list:Рейси'].rows.find(r => r['Рейс ID'] === '1808-100'), keep = { ...L }; Object.assign(L, { 'Передано в бухгалтерію': '2026-12-22', 'Акт і рахунок готові': '2026-12-23', 'Файли акта': 'Рахунок 7 і акт 8.pdf|f1' });
  p.S.tiles['1808-100'] = T => { const t = T.items.find(q => q.k === 'invacc'); ['off', 'alt', 'due'].forEach(k => delete t[k]); Object.assign(t, { st: 'ok', v: 'готовий 23.12', h: ['№ не внесено'], act: { a: 'accInv', l: 'Виправити рахунок' }, more: { a: 'accNo', l: 'Вписати №', sum: 1640, cur: 'EUR', no: '7', day: '2026-12-08' }, alt: { a: 'pay', l: 'Рахунок і файли' } }); }; await card(p, '1808-100');
  p.S.fail = 'inv.mark'; await p.click(tile('invacc') + ' .linkbtn'); await p.waitForSelector('.ask-wrap #af_n'); ok(await p.inputValue('.ask-wrap #af_n') === '7' && await p.inputValue('.ask-wrap #af_d') === '2026-12-08', '№ і дата підставлені з PDF, а не сьогоднішні'); await p.fill('.ask-wrap #af_n', 'ЛК-9'); await p.locator('.ask-wrap .primary').click(); await p.waitForTimeout(500); ok(await p.inputValue('.ask-wrap #af_n') === 'ЛК-9' && /1.640/.test(await p.locator('.ask-wrap').last().innerText()) === false && /Ще не записано/.test(await p.locator('.ask-wrap').last().innerText()), 'відмова — вікно лишилось з уписаним №'); p.S.fail = '';
  await p.locator('.ask-wrap .primary').click(); await p.waitForTimeout(500); const m = n(p, 'inv.mark')[1]; ok(m && m.sum === 1640 && m && m.num === 'ЛК-9' && m.tripId === '1808-100' && /^\d{4}-\d\d-\d\d$/.test(m.date), '«Вписати №» — номер і дата в реєстр', m);
  await p.locator(tile('invacc') + ' .linkbtn').nth(1).click(); await p.waitForTimeout(400); ok(await p.isVisible('#tcCols [data-tpfl="f1"]') && await p.locator('#tcCols [data-tpup]').count() === 1, 'у «Рахунок і оплата» — файли й «Прикріпити файл»');
  await p.setInputFiles('#tcCols [data-tpup]', { name: 'новий.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 t') }); await p.waitForTimeout(500); ok((n(p, 'pack.file.add')[0] || {}).tripId === '1808-100', 'файл прикріплено');
  const w0 = I.work, d0 = I.todo; I.todo = d0.filter(t => t.id !== '1808-100'); I.work = [{ id: '1808-100', trip: '1808-100', client: 'Тест', num: '7', date: '2026-12-23', sum: 1, cur: 'EUR', over: 'простій має бути 0', label: 'в роботі' }]; I.canMark = true; await p.click(tile('invacc') + ' .btn'); await p.waitForSelector('[data-bzfix="1808-100"]'); await p.waitForTimeout(400);
  ok(await p.evaluate(() => document.activeElement.dataset.bzfix === '1808-100') && !/немає/.test(await txt(p, '#toast')), '«Виправити рахунок» — той самий рейс у «Зробити»', await txt(p, '#toast')); I.work = w0; I.todo = d0; Object.keys(L).forEach(k => delete L[k]); Object.assign(L, keep); await p.context().close();
  const B = FX['логіст'].board, x = B.trucks.find(t => t.id === '2112'), P = x.problems, q0 = P.slice(); P.splice(0, P.length, { k: 'addr', t: 'водію бракує адрес', urgent: true, trip: x.next.id }); const q = await open('логіст', 1536, 730, 'light'); await board(q, '2112'); const row = await txt(q, '#bRows tr.brow[data-truck="2112"]'), nx = await txt(q, '.tk-xk');
  ok(/Наступний рейс: немає адреси/.test(row) && /адресу завантаження не вписано/.test(nx), 'адреса наступного рейсу — названо, чия вона', [row, nx]); await q.screenshot({ path: join(OUT, 'tiles_next.png') }); await q.click('[data-bpnxa]'); await q.waitForSelector('.tfsheet'); await q.waitForTimeout(500); ok(await q.evaluate(() => document.activeElement.dataset.c === 'Адреса завантаження'), '«Вписати» — поле адреси наступного рейсу'); P.splice(0, P.length, ...q0); await q.context().close(); });

// 6. Телефон: місце натиску ≥ 44, без гортання вбік
await job('телефон', async () => { const p = await open('логіст', 390, 844, 'light'); await card(p, '1303-101'); const s = await p.evaluate(() => [...document.querySelectorAll('.tk-h button, .tk-h summary, .tk-now button, .tk-c button')].filter(e => e.offsetParent && e.offsetHeight < 43.5).map(e => e.textContent + ' ' + e.offsetHeight)); ok(!s.length, 'кнопки не менші 44', s); ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'без гортання вбік'); await p.screenshot({ path: join(OUT, 'tiles_390.png'), fullPage: true }); await p.context().close(); });

await browser.close(); srv.close(); console.log(bad ? '\nВад: ' + bad : '\nУсе гаразд'); process.exit(bad ? 1 : 0);
