#!/usr/bin/env node
// З-094 (22.12): «Новий рейс» — миттєве відкриття, номер з поясненням, вага, рейс із заявки, швидке збереження, запис у «Маршрути» у фоні. Дані вигадані.
// CHROME=… WIDTHS=1536,390 THEMES=light,dark node harness/new-trip.mjs [cold,number,save,taken,moved,typed,cancel,movededit,order,edit,old,form,swap,keep,back] · знімки — harness/out/newtrip_*.png
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), out = join(root, 'harness', 'out');
const FX = JSON.parse(await readFile(join(root, 'harness', 'fixtures.json'), 'utf8'));
const SIZES = { 390: 844, 1280: 600, 1440: 790, 1536: 730, 1920: 950 };
const widths = (process.env.WIDTHS || '1536').split(',').map(Number), themes = (process.env.THEMES || 'light').split(','), role = process.env.ROLE || 'логіст';
const cases = (process.argv[2] || 'cold,number,save,taken,moved,typed,cancel,movededit,order,edit,old,form,swap,keep,back').split(',');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = await new Promise(res => { const s = createServer(async (q, r) => { const p = decodeURIComponent(q.url.split('?')[0]);
  try { const b = await readFile(join(root, p === '/' ? 'index.html' : p.slice(1))); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'text/html' }); r.end(b); } catch { r.writeHead(404); r.end(); } })
  .listen(0, '127.0.0.1', () => res({ url: 'http://127.0.0.1:' + s.address().port, close: () => s.close() })); });
await mkdir(out, { recursive: true });
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}); let bad = 0;
const R = FX.roles[role], T0 = R['list:Рейси'], cols = [...new Set([...T0.columns, 'Тонн'])], wait = ms => new Promise(r => setTimeout(r, ms));
const Z = { 'Заявка ID': 'Z-9', 'Звідки': 'Ковель', 'Куди': 'Познань', 'Дата завантаження': '2026-12-28', 'Клієнт (як записано)': '', 'Вантаж': 'піддони 21,5 т', 'Фрахт': 1150, 'Валюта': 'EUR', 'Оплата': 'безгот', 'Статус': 'нова', _h: 'zh1' };
for (const theme of themes) for (const w of widths) for (const cs of cases) {
  const E = [], calls = [], T = JSON.parse(JSON.stringify(T0)); T.columns = cols; const old = cs === 'old';
  const ok = (c, t) => { if (!c) E.push(t); };
  const row0 = T.rows.find(x => /^1101-/.test(x['Рейс ID'])); row0['Вантаж'] = 'метал — 22 т'; row0._h = 'h1'; if (cs === 'keep') Object.assign(row0, { 'Водій ID': '', 'Водій (як записано)': 'Колишній Водій', 'Клієнт ID': 'K1', 'Клієнт (як записано)': 'Стара назва клієнта', 'Відстрочка, днів': '' }); if (cs === 'back') Object.assign(row0, { 'Клієнт ID': 'K1', 'Клієнт (як записано)': 'тов «альфа логістик»', 'Відстрочка, днів': 45 });
  const maxN = Math.max(...T.rows.filter(x => String(x['Авто ID']) === '1101').map(x => +x['Номер'] || +String(x['Рейс ID']).split('-')[1]));
  let taken = cs === 'taken';
  const ans = d => { calls.push(d);
    if (d.action === 'login.code' || d.action === 'me') return Object.assign({ token: 'mock' }, R.me);
    if (d.action === 'batch') return { ok: true, results: d.calls.map(ans) };
    if (d.action === 'board') return Object.assign({}, R.board, { waiting: cs === 'number' || cs === 'order' ? [{ id: 'Z-9', from: 'Ковель', to: 'Познань', load: '2026-12-28', client: 'Зразок' }] : [] });
    if (d.action === 'sync') return { ok: false, error: 'нема', code: 'bad' };
    if (d.action === 'trip.next') return old ? { ok: false, error: 'Невідома дія', code: 'bad' } : { ok: true, truck: d.truck, routes: true, skip: [], n: maxN + (taken === false && cs === 'taken' ? 4 : 3), last: { src: 'Маршрути', n: maxN + 2, from: 'Львів', to: 'Берлін', load: '2026-12-21' } };
    if (d.action === 'routes.flush') { const id = d.ids[0]; if (cs === 'typed' && !d.renum) return { ok: true, routes: { [id]: { other: true, free: 901, state: { s: 'not', why: 'інший рейс' } } } }; if (/^moved|typed/.test(cs)) { const x = T.rows.find(x => x['Рейс ID'] === id); x['Рейс ID'] = '1101-' + (+id.split('-')[1] + 1); x['Номер'] = +id.split('-')[1] + 1; } return { ok: true, routes: { [id]: /^moved|typed/.test(cs) ? { written: 1, state: { s: 'ok' }, moved: { from: id, to: '1101-' + (+id.split('-')[1] + 1) } } : { written: 5, row: 40, state: { s: 'ok' } } } }; }
    if (d.action === 'save' && d.sheet === 'Рейси') { if (taken) { taken = false; return { ok: false, code: 'num', error: 'Рейс уже є' }; }
      const r = Object.assign({ 'Рейс ID': d.row['Авто ID'] + '-' + d.row['Номер'] }, d.row['Рейс ID'] ? row0 : {}, d.row, { _h: 'n1' });
      if (!d.row['Рейс ID']) T.rows.push(Object.assign({}, r));
      return Object.assign({ ok: true, saved: true, created: !d.row['Рейс ID'], row: r }, old ? {} : { routes: { pending: true, state: { s: 'wait', why: 'записую зараз' } }, order: d.order ? { ok: true } : undefined }); }
    if (d.action === 'save') return { ok: true, saved: true, row: Object.assign({ 'Шаблон ID': 'T-1' }, d.row) };
    if (d.action === 'trip.status') return { trip: null, steps: [] };
    if (d.action === 'tripdoc') return { ok: true, trip: { id: d.tripId }, list: [], kinds: [], addr: {}, need: [] };
    if (d.action === 'list' && d.sheet === 'Шаблони рейсів' && cs === 'form') return { ok: true, columns: [], rows: [{ 'Шаблон ID': 'T-1', 'Назва': 'Зразок · Одеса → Гданськ', 'Звідки': 'Одеса', 'Куди': 'Гданськ', 'Вантаж': 'зерно — 20 т', 'Використано': 3, _h: 't1' }, { 'Шаблон ID': 'T-2', 'Назва': 'Зразок 2', 'Клієнт (як записано)': 'Gamma GmbH', 'Відстрочка, днів': 45, 'Використано': 2, _h: 't2' }, { 'Шаблон ID': 'T-3', 'Назва': 'Зразок 3', 'Клієнт (як записано)': 'Gamma GmbH', 'Використано': 1, _h: 't3' }] };
    if (d.action === 'list' && d.sheet === 'Заявки' && d.filter) return { ok: true, columns: Object.keys(Z), rows: d.filter['Заявка ID'] ? [Z] : [] };
    if (d.action === 'list' && d.sheet === 'Рейси') { const f = d.filter || {}, k = Object.keys(f)[0]; return { ok: true, columns: cols, rows: k ? T.rows.filter(x => String(x[k]) === String(f[k])) : T.rows }; }
    return R[d.action === 'list' ? 'list:' + d.sheet : d.action] || (d.action === 'list' ? { ok: true, columns: [], rows: [] } : { ok: true }); };
  const ctx = await browser.newContext({ viewport: { width: w, height: SIZES[w] || 800 }, serviceWorkers: 'block' });
  await ctx.addInitScript(t => { localStorage.setItem('theme', t); localStorage.setItem('navhint_v47', '1'); const o = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return /^news|^tour/i.test(k) ? '1' : o.call(this, k); }; }, theme);
  let slow = cs === 'cold' || cs === 'cancel' ? 2500 : 0;
  await ctx.route(/script\.google\.com/, async rt => { let d = {}; try { d = JSON.parse(rt.request().postData() || '{}'); } catch (e) {}
    const a = ans(d); if (d.action === 'save' || d.action === 'trip.next') await wait(700); else if (d.action === 'routes.flush') await wait(1500); else if (d.action === 'batch') await wait(slow || 50);
    rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(a) }); });
  const page = await ctx.newPage(); page.on('pageerror', e => E.push('JS: ' + e.message + ' ' + String(e.stack).split('\n').slice(1, 3).join(' ')));
  const shot = async n => { await page.waitForTimeout(150); const h = await page.evaluate(() => { const b = document.querySelector('.tfsheet'); return Math.max(document.documentElement.scrollWidth - innerWidth, b ? b.scrollWidth - b.clientWidth : 0); }); if (h > 1) E.push(n + ': горизонтальна прокрутка ' + h); await page.screenshot({ path: join(out, ['newtrip', cs, n, w, theme].join('_') + '.png') }); };
  const txt = s => page.evaluate(s => (document.querySelector(s) || {}).textContent || '', s), val = c => page.inputValue('.tfsheet [data-c="' + c + '"]');
  const open = () => page.evaluate(() => document.getElementById('bNewTrip').click());
  const fill = async (o) => { for (const [k, x] of Object.entries(o)) { const s = '.tfsheet [data-c="' + k + '"]'; if (await page.evaluate(s => document.querySelector(s).tagName === 'SELECT', s)) await page.selectOption(s, x); else await page.fill(s, x); } };
  try {
    await page.goto(srv.url + '/', { waitUntil: 'domcontentloaded' }); await page.fill('#code', '1234567890'); await page.press('#code', 'Enter');
    await page.waitForFunction(() => !!document.body.dataset.role); await page.waitForTimeout(slow ? 100 : 700);
    if (cs === 'keep') {   // виправили лише примітку — водія, клієнта й відстрочку не чіпаємо, навіть коли водія немає в рейсі, а назви клієнта — в довіднику
      await page.evaluate(id => { const a = document.createElement('a'); a.dataset.trip = id; a.href = '#'; document.body.appendChild(a); a.click(); a.remove(); }, row0['Рейс ID']);
      await page.waitForSelector('#tripEdit:not([disabled])'); await page.click('#tripEdit'); await page.waitForSelector('#tfWt', { timeout: 6000 }); await page.waitForTimeout(500);
      ok(await val('Водій ID') === '' && !await txt('#tfTk'), 'водія підставлено або зайва підказка: ' + await txt('#tfTk')); await fill({ 'Примітки': 'нова примітка' }); await page.click('.tfsheet [data-a="1"]'); await page.waitForSelector('.tfsheet', { state: 'detached', timeout: 5000 });
      const s = calls.filter(c => c.action === 'save' && c.sheet === 'Рейси').pop(), k = Object.keys(s.row).filter(x => x !== 'Рейс ID' && x !== 'Тип').join(); ok(k === 'Примітки', 'разом із приміткою збереглось: ' + JSON.stringify(s.row));
    } else if (cs === 'back') {   // клієнта змінили й повернули — ID, назва й відстрочка знову ті, що в рейсі
      await page.evaluate(id => { const a = document.createElement('a'); a.dataset.trip = id; a.href = '#'; document.body.appendChild(a); a.click(); a.remove(); }, row0['Рейс ID']);
      await page.waitForSelector('#tripEdit:not([disabled])'); await page.click('#tripEdit'); await page.waitForSelector('#tfWt', { timeout: 6000 }); await page.waitForTimeout(300);
      await fill({ 'Клієнт (як записано)': 'Gamma GmbH' }); ok(await val('Відстрочка, днів') === '30' && await page.inputValue('[data-c="Клієнт ID"]') === 'K3', 'новий клієнт: ' + await val('Відстрочка, днів')); await fill({ 'Клієнт (як записано)': '' }); ok(await val('Відстрочка, днів') === '', 'клієнта стерли — відстрочка лишилась'); await fill({ 'Клієнт (як записано)': 'тов «альфа логістик»' }); ok(await val('Відстрочка, днів') === '45', 'повернули клієнта, а строк не з рейсу'); await fill({ 'Відстрочка, днів': '' });
      for (const [n, t] of [['Gamma GmbH', '30'], ['ПП «Бета Трейд»', '7'], ['ТОВ «Дельта Агро»', '14'], ['тов «альфа логістик»', '45']]) { await fill({ 'Клієнт (як записано)': n }); ok(await val('Відстрочка, днів') === t, 'строк для ' + n + ': ' + await val('Відстрочка, днів')); }
      await fill({ 'Авто ID': '1202' }); ok(/перенесіть/.test(await txt('#tfMsg')), 'немає застереження про аркуш'); await fill({ 'Авто ID': '1101' }); ok(!await txt('#tfMsg'), 'застереження лишилось після повернення машини');
      await fill({ 'Клієнт (як записано)': 'тов «альфа логістик»', 'Примітки': 'нова примітка' }); await page.click('.tfsheet [data-a="1"]'); await page.waitForSelector('.tfsheet', { state: 'detached', timeout: 5000 });
      const s = calls.filter(c => c.action === 'save' && c.sheet === 'Рейси').pop(), k = Object.keys(s.row).filter(x => x !== 'Рейс ID' && x !== 'Тип').join(); ok(k === 'Примітки', 'разом із приміткою збереглось: ' + JSON.stringify(s.row));
    } else if (cs === 'edit') {
      await page.evaluate(id => { const a = document.createElement('a'); a.dataset.trip = id; a.href = '#'; document.body.appendChild(a); a.click(); a.remove(); }, row0['Рейс ID']);
      await page.waitForSelector('#tripEdit:not([disabled])'); await page.click('#tripEdit'); await page.waitForSelector('#tfWt', { timeout: 6000 });
      ok(await val('Вантаж') === 'метал' && await page.inputValue('#tfWt') === '22', 'вага не відділилась: ' + await val('Вантаж') + ' / ' + await page.inputValue('#tfWt'));
      await page.fill('#tfWt', '21500'); await page.dispatchEvent('#tfWt', 'change'); ok(await page.inputValue('#tfWt') === '21,5', 'кг не переведено: ' + await page.inputValue('#tfWt'));
      if (!await val('Оплата')) await page.selectOption('.tfsheet [data-c="Оплата"]', 'безгот'); await shot('form');
      await page.click('.tfsheet [data-a="1"]'); await page.waitForTimeout(1200); const s = calls.find(c => c.action === 'save'); ok(s && s.row['Вантаж'] === 'метал — 21,5 т' && s.row['Тонн'] === '21.5', 'збережено не те: ' + JSON.stringify(s && s.row) + await txt('#tfMsg'));
      ok(s && s.routesLater === true, 'routesLater не надіслано');
    } else if (cs === 'cancel') {
      await open(); await page.click('.tfsheet [data-a="0"]'); await page.waitForTimeout(100); ok(!await page.$('.tfsheet'), 'не закрилось'); await open(); await page.waitForTimeout(200); ok(await page.$('.tfsheet'), 'після «Скасувати» кнопка мертва');
      await page.waitForSelector('#tfWt', { timeout: 9000 }); await page.waitForTimeout(500); ok((await page.$$('.tfsheet')).length === 1, 'два вікна');
    } else {
      const t0 = Date.now(); await open(); await page.waitForSelector('.tfsheet'); const ms = Date.now() - t0; ok(ms < 600, 'вікно відкрилось за ' + ms + ' мс');
      if (cs === 'cold') { ok(await page.$('.tfwait'), 'немає вікна очікування'); await shot('wait'); }
      await page.waitForSelector('#tfWt', { timeout: 9000 }); ok(await page.$('.tfsheet > .dlg-x'), 'немає хрестика');
      if (cs === 'form') {   // 22.12: вигляд рядками — усе на одному екрані, помилка біля поля й кнопки, «Ще», контейнер, шаблон
        const over = () => page.evaluate(() => { const b = document.querySelector('.tform'); return b.scrollHeight - b.clientHeight; });
        if (w >= 1280) ok(await over() <= 1, 'звичайний рейс не вміщається на екран: ' + await over());
        ok(await page.waitForFunction(() => document.activeElement.dataset.c === 'Авто ID', null, { timeout: 1500 }).catch(() => 0), 'вікно відкрилось не на полі «Машина»');
        await page.click('.tfsheet [data-a="1"]'); ok(/Не вистачає: машина, місто завантаження, дата завантаження, місто розвантаження/.test(await txt('#tfMsg')), 'помилка: ' + await txt('#tfMsg')); ok(await page.evaluate(() => document.querySelectorAll('.tf-bad').length === 4 && document.activeElement.dataset.c === 'Авто ID'), 'порожні поля не позначено'); await shot('empty_err');
        await page.waitForSelector('#tfSrc option[value="t:0"]', { state: 'attached' }); await page.fill('#tfWt', '23'); await page.check('#tf_adr'); await page.selectOption('#tfSrc', 't:0'); await page.waitForSelector('.askq', { timeout: 2000 }); await page.click('.askq [data-a="0"]'); await page.waitForTimeout(200); ok(await page.inputValue('#tfWt') === '23' && await page.isChecked('#tf_adr'), 'шаблон затер вагу чи АДР'); await page.fill('#tfWt', ''); await page.uncheck('#tf_adr');
        await fill({ 'Авто ID': '1101' }); await page.waitForTimeout(1300); if (w >= 1280) ok(await over() <= 1, 'після вибору машини не вміщається: ' + await over());
        await fill({ 'Звідки': 'Львів', 'Куди': 'Краків', 'Дата завантаження': '2026-12-29', 'Дата розвантаження': '2026-12-28', 'Фрахт': '1450' }); ok(!await page.$('.tf-bad') && !await txt('#tfMsg'), 'помилка лишилась після виправлення');
        await page.click('.tfsheet [data-a="1"]'); ok(/раніше за завантаження/.test(await txt('#tfMsg')), 'дати не перевірено'); await fill({ 'Дата завантаження': '2026-12-27' }); ok(!await page.$('.tf-bad') && !await txt('#tfMsg'), 'помилка дат лишилась'); await fill({ 'Дата завантаження': '2026-12-29' }); await fill({ 'Дата розвантаження': '2026-12-30', 'Оплата': 'безгот + готівка', 'Готівкою': '450', 'Сума для рахунку': '1200' }).catch(() => {});
        await page.evaluate(() => { document.getElementById('tfExtra').open = true; }); await fill({ 'Сума для рахунку': '1200' }); await page.evaluate(() => { document.getElementById('tfExtra').open = false; }); await page.click('.tfsheet [data-a="1"]');
        ok(/причину різниці/.test(await txt('#tfMsg')) && await page.evaluate(() => document.getElementById('tfExtra').open && document.activeElement.dataset.c === 'Причина різниці'), '«Ще» не відкрилось на помилці'); ok(await page.evaluate(() => { const e = document.activeElement.getBoundingClientRect(), k = document.querySelector('.tfsheet .ask-btns').getBoundingClientRect(); return e.top > 0 && e.bottom <= k.top && k.bottom <= innerHeight + 1; }), 'поле з помилкою за межами екрана'); await shot('extra');
        await fill({ 'Перехід': 'Контейнеровоз' }); await page.fill('#tfMore', '02.01, 03.01'); ok(await txt('.tfsheet [data-a="1"]') === 'Створити 3 рейси', 'кнопка: ' + await txt('.tfsheet [data-a="1"]')); ok(await page.isVisible('#tfCont'), 'немає контейнера'); await page.evaluate(() => document.querySelector('.tform').scrollTo(0, 0)); await shot('container');
        await fill({ 'Перехід': 'Краківець' }); ok(await txt('.tfsheet [data-a="1"]') === 'Створити рейс', 'кнопка не повернулась');
        await page.waitForSelector('#tfSrc option[value="t:0"]', { state: 'attached' }); await page.selectOption('#tfSrc', 't:0'); await page.waitForSelector('.askq'); await page.click('.askq [data-a="0"]'); await page.waitForTimeout(200); ok(await val('Звідки') === 'Львів' && await page.inputValue('#tfSrc') === '', 'шаблон затер вписане');
        await page.selectOption('#tfSrc', 't:0'); await page.waitForSelector('.askq'); await page.click('.askq [data-a="1"]'); await page.waitForTimeout(200); ok(await val('Звідки') === 'Одеса' && await page.inputValue('#tfWt') === '20', 'шаблон не підставився');
        await fill({ 'Відстрочка, днів': '60' }); for (const [t, d] of [['t:2', '30'], ['t:1', '45'], ['t:2', '30'], ['t:1', '45']]) { await page.selectOption('#tfSrc', t); await page.waitForTimeout(200); if (await page.$('.askq')) await page.click('.askq [data-a="1"]'); await page.waitForTimeout(200); ok(await val('Відстрочка, днів') === d, 'строк із шаблону ' + t + ': ' + await val('Відстрочка, днів')); }
        await fill({ 'Клієнт (як записано)': 'Gamma Gmb' }); await fill({ 'Клієнт (як записано)': 'Gamma GmbH' }); ok(await val('Відстрочка, днів') === '45', 'виправили літеру в назві — строк скинувся'); await fill({ 'Клієнт (як записано)': 'ПП «Бета Трейд»' }); ok(await val('Відстрочка, днів') === '7', 'після шаблону строк чужий: ' + await val('Відстрочка, днів'));
      } else if (cs === 'swap') {   // передумали: інша машина, інший клієнт, не контейнер — старе не лишається мовчки, вписане людиною — лишається
        const more = () => page.evaluate(() => { document.getElementById('tfExtra').open = true; });
        await fill({ 'Авто ID': '1101' }); await page.waitForTimeout(300); ok(await val('Водій ID') === 'D01', 'водія не підставлено'); await fill({ 'Авто ID': '1202' }); await page.waitForTimeout(300); ok(await val('Водій ID') === 'D02', 'лишився водій попередньої машини: ' + await val('Водій ID'));
        await fill({ 'Водій ID': 'D03' }); ok(/На 1202 зараз Петренко — перевірте/.test(await txt('#tfTk')), 'немає поради про водія: ' + await txt('#tfTk')); await fill({ 'Авто ID': '1101' }); await page.waitForTimeout(1300); ok(await val('Водій ID') === 'D03', 'затерто обраного водія'); await shot('driver');
        await fill({ 'Клієнт (як записано)': 'ТОВ «Альфа Логістик»' }); ok(await val('Відстрочка, днів') === '14', 'відстрочка першого клієнта'); await fill({ 'Клієнт (як записано)': 'Gamma GmbH' }); ok(await val('Відстрочка, днів') === '30', 'лишилась відстрочка попереднього клієнта: ' + await val('Відстрочка, днів'));
        await fill({ 'Клієнт (як записано)': '' }); ok(await val('Відстрочка, днів') === '', 'клієнта стерли, а відстрочка лишилась'); await fill({ 'Фрахт': '100', 'Оплата': 'готівка' }); ok(/рахунок не виставляється/.test(await txt('#tfInv')), 'обіцяє рахунок при готівці'); await fill({ 'Оплата': '' }); ok(!await txt('#tfInv'), 'порожня оплата: ' + await txt('#tfInv')); await fill({ 'Оплата': 'безгот' });
        await fill({ 'Клієнт (як записано)': 'ТОВ «Альфа Логістик»', 'Відстрочка, днів': '' }); await fill({ 'Клієнт (як записано)': 'Gamma GmbH' }); ok(await val('Відстрочка, днів') === '30', 'після стертої відстрочки новий клієнт без строку');
        await fill({ 'Відстрочка, днів': '21', 'Клієнт (як записано)': 'ТОВ «Альфа Логістик»' }); ok(await val('Відстрочка, днів') === '21', 'затерто вписану відстрочку');
        await fill({ 'Звідки': 'Львів', 'Куди': 'Краків', 'Дата завантаження': '2026-12-29', 'Фрахт': '1450', 'Перехід': 'Контейнеровоз', 'Контейнер': 'MSKU 1' }); ok(/на 1.450 EUR/.test(await txt('#tfInv')), 'сума без валюти: ' + await txt('#tfInv'));
        await page.fill('#tfMore', '29.12, 31.12'); ok(await txt('.tfsheet [data-a="1"]') === 'Створити 2 рейси', 'кнопка: ' + await txt('.tfsheet [data-a="1"]')); await page.fill('#tfMore', ''); await fill({ 'Перехід': 'Краківець' });
        await more(); ok(await page.isVisible('#tfSaveTpl'), '«Зберегти як шаблон» не видно'); await page.click('.tfsheet [data-a="1"]'); await page.waitForSelector('.tfsheet', { state: 'detached', timeout: 6000 });
        const s = calls.filter(c => c.action === 'save' && c.sheet === 'Рейси').pop(); ok(!s.row['Контейнер'] && s.row['Водій ID'] === 'D03' && s.row['Клієнт ID'] === 'K1', 'збереглось не те: ' + JSON.stringify(s.row));
      } else if (cs !== 'cold') {
        if (cs === 'number') { await page.waitForSelector('#tfSrc option[value="o:Z-9"]', { state: 'attached' }); await shot('empty'); }
        await fill({ 'Авто ID': '1101' }); await page.waitForTimeout(1300);
        const want = maxN + (old ? 1 : 3); ok(await val('Номер') === String(want), 'номер ' + await val('Номер') + ', а має бути ' + want); const why = await txt('#tfNo'); ok(why.includes('Тому новий — № ' + want), 'немає пояснення: ' + why);
        if (cs === 'number') { await shot('why'); await fill({ 'Номер': '900' }); ok((await txt('#tfNo')).includes('Поставити ' + want), 'немає поради'); await shot('own'); await page.click('#tfNoSet'); ok(await val('Номер') === String(want), 'порада не спрацювала'); await page.fill('#tfWt', '30'); ok(/перевірте/.test(await txt('#tfWtH')), 'немає підказки про вагу'); }
        else if (cs === 'order' || cs === 'old') { if (cs === 'order') { await page.selectOption('#tfSrc', 'o:Z-9'); await page.waitForFunction(() => /З заявки/.test((document.querySelector('.tfsheet') || {}).textContent || '')); }
          if (cs === 'order') { await page.waitForTimeout(1000); ok(await val('Куди') === 'Познань' && await val('Авто ID') === '1101' && await page.inputValue('#tfWt') === '21,5', 'із заявки підставлено не все'); await shot('form'); ok(await val('Номер') === String(want), 'номер у рейсі із заявки: ' + await val('Номер')); await fill({ 'Авто ID': '1202' }); await page.waitForTimeout(300); ok(await val('Водій ID') === 'D02', 'після заявки водій не змінився за машиною'); await fill({ 'Авто ID': '1101' }); await page.waitForTimeout(1300); }
        }
        if (cs !== 'number') {
          if (cs !== 'order') await fill({ 'Звідки': 'Львів', 'Куди': 'Краків', 'Дата завантаження': '2026-12-29', 'Вантаж': 'метал' }), await page.fill('#tfWt', cs === 'taken' ? '20' : '22');
          if (cs === 'taken') { await fill({ 'Вантаж': 'метал 22 т' }); await page.press('.tfsheet [data-c="Вантаж"]', 'Tab'); ok(await val('Вантаж') === 'метал' && await page.inputValue('#tfWt') === '22', 'вага з «Вантажу» не перейшла у своє поле'); }
          if (cs === 'typed') await fill({ 'Номер': '900' });
          await page.evaluate(() => document.getElementById('tfWt').scrollIntoView({ block: 'center' })); await shot('filled'); const t1 = Date.now(); await page.click('.tfsheet [data-a="1"]'); await page.waitForSelector('.tfsheet', { state: 'detached', timeout: 6000 }).catch(async () => E.push('не збереглось: ' + await txt('#tfMsg')));
          await page.waitForFunction(() => /1101-\d+/.test((document.getElementById('tripBody') || {}).textContent || ''), null, { timeout: 4000 }).catch(() => E.push('картка не відкрилась')); const dt = Date.now() - t1; if (cs !== 'taken') ok(dt < 1300, 'збереження до картки: ' + dt + ' мс (сервер 700)');
          await shot('card'); const s = calls.filter(c => c.action === 'save' && c.sheet === 'Рейси').pop();
          if (cs !== 'order') ok(s.row['Вантаж'] === 'метал — 22 т' && s.row['Тонн'] === '22', 'вага: ' + JSON.stringify(s.row));
          if (cs === 'taken') ok(s.row['Номер'] === String(maxN + 4), 'повтор з наступним номером: ' + s.row['Номер']);
          if (cs === 'order') { ok(s.order && s.order.id === 'Z-9' && s.order.h === 'zh1', 'заявку не передано'); ok(!calls.some(c => c.action === 'save' && c.sheet === 'Заявки'), 'зайвий запис заявки'); }
          if (cs === 'movededit') { await page.waitForSelector('#tripEdit:not([disabled])'); await page.click('#tripEdit'); await page.waitForSelector('#tfWt'); await page.waitForTimeout(2000); const was = s.row['Авто ID'] + '-' + s.row['Номер'], to = '1101-' + (+s.row['Номер'] + 1);
            await page.fill('#tfWt', '20'); await page.click('.tfsheet [data-a="1"]'); await page.waitForTimeout(1200); const s2 = calls.filter(c => c.action === 'save').pop(); ok(s2.row['Рейс ID'] === to, 'відкрите вікно зберегло старий № ' + was + ': ' + s2.row['Рейс ID']); }
          await page.waitForTimeout(1800); const fl = calls.filter(c => c.action === 'routes.flush'); ok(old ? !fl.length : fl.length >= 1, 'routes.flush: ' + fl.length);
          ok(old || s.numAuto === (cs !== 'typed'), 'numAuto: ' + s.numAuto);
          if (cs === 'typed') { ok(/уже зайнятий/.test(await txt('.ask-wrap')), 'немає питання про номер'); await shot('ask'); await page.click('.ask-wrap [data-a="1"]'); await page.waitForTimeout(1900); ok(calls.some(c => c.action === 'routes.flush' && c.renum) && /тепер/.test(await txt('#toast')), 'номер не змінено'); }
          if (cs === 'moved') { ok(/тепер/.test(await txt('#toast')), 'немає повідомлення про новий номер'); await shot('toast'); }
        } } }
  } catch (e) { E.push(String(e.message).split('\n')[0]); await page.screenshot({ path: join(out, 'newtrip_' + cs + '_ERR_' + w + '.png') }); }
  if (E.length) bad++; console.log((E.length ? '✗ ' : '✓ ') + [cs, w, theme].join(' ') + (E.length ? '\n   ' + E.join('\n   ') : '')); await ctx.close();
}
await browser.close(); srv.close(); process.exit(bad ? 1 : 0);
