#!/usr/bin/env node
// З-100 (22.12): «Видалити рейс» і «Видалені рейси». Дані вигадані.
// CHROME=… WIDTHS=1536,390 THEMES=light,dark SCALE=1 node harness/trip-del.mjs [clear,left,hold,late,lost,conflict,norights,old,gone,renum,driver] · знімки — harness/out/tripdel_*.png
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), out = join(root, 'harness', 'out');
const FX = JSON.parse(await readFile(join(root, 'harness', 'fixtures.json'), 'utf8'));
const SIZES = { 390: 844, 1280: 600, 1440: 790, 1536: 730, 1920: 950 }, wait = ms => new Promise(r => setTimeout(r, ms));
const widths = (process.env.WIDTHS || '1536').split(',').map(Number), themes = (process.env.THEMES || 'light').split(',');
const cases = (process.argv[2] || 'clear,left,hold,late,lost,conflict,norights,old,gone,renum,driver').split(',');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = await new Promise(res => { const s = createServer(async (q, r) => { const p = decodeURIComponent(q.url.split('?')[0]);
  try { const b = await readFile(join(root, p === '/' ? 'index.html' : p.slice(1))); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'text/html' }); r.end(b); } catch { r.writeHead(404); r.end(); } })
  .listen(0, '127.0.0.1', () => res({ url: 'http://127.0.0.1:' + s.address().port, close: () => s.close() })); });
await mkdir(out, { recursive: true });
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}); let bad = 0;
const U = 'https://docs.google.com/spreadsheets/d/zrazok/edit#gid=1&range=A96';
for (const theme of themes) for (const w of widths) for (const cs of cases) {
  const role = cs === 'driver' ? 'водій' : cs === 'norights' ? 'бухгалтер' : 'логіст', R = FX.roles[role], E = [], calls = [], ok = (c, t) => { if (!c) E.push(t); };
  const T0 = JSON.parse(JSON.stringify(R['list:Рейси'] || FX.roles['логіст']['list:Рейси'])), row0 = T0.rows.find(x => /^1101-/.test(x['Рейс ID'])), id = row0['Рейс ID']; let lost = cs === 'lost', back = '';
  Object.assign(row0, { 'Звідки': 'Львів', 'Куди': 'Стрий', 'Дата завантаження': '2026-12-28', 'Дата розвантаження': '', 'Клієнт (як записано)': 'Зразок Логістик', 'Водій (як записано)': 'Зразковий', _h: 'h1' });
  if (T0.boss) T0.boss.gone = cs !== 'old';
  const gone = [{ id: '1202-88', k: '77', at: '2026-12-19T07:41:00Z', who: 'Ірина (керівник)', trip: { 'Звідки': 'Одеса', 'Куди': 'Гданськ', 'Дата завантаження': '2026-12-21', 'Клієнт (як записано)': 'Gamma GmbH', 'Фрахт': 1450, 'Валюта': 'EUR', 'Вантаж': 'зерно — 20 т' }, line: { state: 'лишився', sheet: '1202', row: 88, url: U } }];
  const dead = { on: false };
  const ans = d => { calls.push(d);
    if (d.action === 'login.code' || d.action === 'me') return Object.assign({ token: 'mock' }, R.me);
    if (d.action === 'batch') return { ok: true, results: d.calls.map(ans) };
    if (d.action === 'sync') return { ok: false, error: 'нема', code: 'bad' };
    if (d.action === 'truck.state' && cs === 'driver') return Object.assign({}, R['truck.state'], { logistTel: '+380 00 000 00 00', gone: [{ id: '1101-100', text: 'Львів → Стрий, 28.12' }] });
    if (d.action === 'trip.delcheck') return cs === 'hold' ? { ok: true, id, hold: [{ t: 'рахунок', go: 'питання до бухгалтера' }, { t: 'RMPD', go: 'спершу скасуйте його' }] } : { ok: true, id, hold: [], line: cs === 'left' ? { kind: 'left', why: 'людина змінила «фрахт»', sheet: '1101', row: 96, url: U } : { kind: 'clear', sheet: '1101', row: 96, url: U }, order: true, driver: cs === 'left' ? 'app' : 'push', circle: cs === 'left' ? '1101-12' : '' };
    if (d.action === 'trip.del') { if (cs === 'late') return { ok: false, code: 'hold', error: 'ні', hold: [{ t: 'фото документів водія', go: 'рейс уже їде або проїхав' }] }; if (cs === 'conflict') return { ok: false, code: 'conflict', error: 'змінили' };
      const rep = dead.on; if (!rep) { T0.rows = T0.rows.filter(x => x !== row0); gone.unshift({ id, k: '99', at: new Date().toISOString(), who: 'Олена (логіст)', trip: Object.assign({}, row0), line: { state: 'очищено' } }); dead.on = true; } return { ok: true, id, repeated: rep, k: '99', line: { state: cs === 'left' ? 'лишився' : 'очищено', sheet: '1101', row: 96, url: U } }; }
    if (d.action === 'trip.gone') return { ok: true, days: 90, list: gone };
    if (d.action === 'trip.undel') { const g = gone.find(x => x.id === d.id && x.k === d.k), nid = cs === 'renum' ? '1202-901' : d.id; back = nid; gone.splice(gone.indexOf(g), 1); T0.rows.push(Object.assign({}, row0, g.trip, { 'Рейс ID': nid, 'Авто ID': nid.split('-')[0] })); return { ok: true, id: nid, from: d.id, orders: { back: 0, taken: cs === 'renum' ? 1 : 0 }, routes: { pending: true } }; }
    if (d.action === 'routes.flush') return { ok: true, routes: { [d.ids[0]]: { written: 5, row: 40, state: { s: 'ok' } } } };
    if (d.action === 'trip.status') return R['trip.status'] || { trip: null, steps: [] };
    if (d.action === 'tripdoc' && role !== 'водій') return { ok: true, trip: { id: d.tripId }, list: [], kinds: [], addr: {}, need: [] };
    if (d.action === 'list' && d.sheet === 'Рейси') { const f = d.filter || {}, k = Object.keys(f)[0]; return k ? { ok: true, columns: T0.columns, rows: T0.rows.filter(x => String(x[k]) === String(f[k])), dupDrop: true, tripDel: role === 'логіст' && cs !== 'old' } : T0; }
    return R[d.action === 'list' ? 'list:' + d.sheet : d.action] || (d.action === 'list' ? { ok: true, columns: [], rows: [] } : { ok: true }); };
  const ctx = await browser.newContext({ viewport: { width: w, height: SIZES[w] || 800 }, serviceWorkers: 'block', deviceScaleFactor: +process.env.SCALE || 1 });
  await ctx.addInitScript(t => { localStorage.setItem('theme', t); localStorage.setItem('navhint_v47', '1'); const o = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return /^news|^tour/i.test(k) ? '1' : o.call(this, k); }; }, theme);
  await ctx.route(/script\.google\.com/, async rt => { let d = {}; try { d = JSON.parse(rt.request().postData() || '{}'); } catch (e) {}
    const a = ans(d); await wait(/^trip\.(del|undel)$/.test(d.action) ? 900 : d.action === 'trip.delcheck' ? 400 : 40); if (d.action === 'trip.del' && lost) { lost = false; return rt.fulfill({ status: 500, contentType: 'text/html', body: '<html>' }); }
    rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(a) }); });
  const page = await ctx.newPage(); page.on('pageerror', e => E.push('JS: ' + e.message + ' ' + String(e.stack).split('\n').slice(1, 3).join(' ')));
  const shot = async n => { await page.waitForTimeout(200); const h = await page.evaluate(() => { const b = document.querySelector('.tdel'); return Math.max(document.documentElement.scrollWidth - innerWidth, b ? b.scrollWidth - b.clientWidth : 0); }); if (h > 1) E.push(n + ': горизонтальна прокрутка ' + h); await page.screenshot({ path: join(out, ['tripdel', cs, n, w, theme].join('_') + '.png') }); };
  const txt = s => page.evaluate(s => (document.querySelector(s) || {}).textContent || '', s), n = a => calls.filter(c => c.action === a).length;
  const card = async i => { await page.evaluate(i => { const a = document.createElement('a'); a.dataset.trip = i; a.href = '#'; document.body.appendChild(a); a.click(); a.remove(); }, i); await page.waitForSelector('#tripEdit:not([disabled]), .tc-acts'); await page.waitForTimeout(700); };
  const trips = async () => { await page.evaluate(() => { const x = [...document.querySelectorAll('a,button')].find(x => /^\s*Рейси\W*$/.test(x.textContent)); x.click(); }); await page.waitForSelector('#trips2 .tq-l'); await page.waitForTimeout(500); };
  try {
    await page.goto(srv.url + '/', { waitUntil: 'domcontentloaded' }); await page.fill('#code', '1234567890'); await page.press('#code', 'Enter'); await page.waitForFunction(() => !!document.body.dataset.role); await page.waitForTimeout(700);
    if (cs === 'driver') {
      await page.waitForSelector('[data-goneok]'); ok(/Львів → Стрий, 28.12 скасовано/.test(await txt('.chgcard')), 'водій не бачить, що скасовано'); await shot('водій'); await page.click('[data-goneok]'); await page.waitForTimeout(400);
      ok(!(await txt('[data-goneok]')) && calls.some(c => c.action === 'trip.seen' && c.trip === '1101-100'), '«Зрозуміло» не прибрало картку або не дійшло');
    } else if (cs === 'gone' || cs === 'renum') {
      await trips(); await shot('рейси'); await page.click('[data-tbgone]'); await page.waitForSelector('.tg-r'); ok(/Одеса → Гданськ/.test(await txt('.tg-r')) && /аркуш 1202, рядок 88/.test(await txt('.tg-r')) && /1 450/.test((await txt('.tg-r')).replace(/\s/g, ' ')), 'рядок видаленого неповний: ' + await txt('.tg-r'));
      await page.click('[data-tbgx]'); ok(/зерно/.test(await txt('.tg-d')) && /19.12 о \d\d:41/.test(await txt('.tg-r')) && /€/.test(await txt('.tg-r')), 'вміст рейсу не розгорнувся'); await shot('видалені');
      await page.click('[data-tbback]'); await page.waitForFunction(() => /повернуто/.test((document.getElementById('toast') || {}).textContent)); await page.waitForTimeout(500); await shot('повернуто');
      ok(n('routes.flush') === 1 && calls.find(c => c.action === 'routes.flush').ids[0] === back && !(await page.isHidden('#trip')), 'після повернення: рядок не дописано або картку не відкрито');
      if (cs === 'renum') ok(/1202-901.*уже зайнято.*інший рейс/.test(await txt('#toast')), 'не сказано про новий номер чи заявку: ' + await txt('#toast'));
      else { await page.evaluate(() => document.getElementById('tripBack').onclick()); await page.waitForTimeout(400); ok(!(await txt('.tg-h')) && await txt('.tq-l'), 'після повернення список лишився на «Видалених»'); }
    } else {
      if (cs === 'clear') await trips();
      if (cs === 'clear') { await page.fill('#search', id); await page.waitForTimeout(400); await page.click('[data-tbid="' + id + '"]'); await page.waitForTimeout(700); } else await card(id); await page.evaluate(() => { const m = document.querySelector('#trip .tk-menu'); if (m) m.open = true; }); const btn = await page.$('#tripDel');
      if (cs === 'norights' || cs === 'old') ok(!btn, 'кнопка видна там, де не мусить'); else {
        ok(btn, 'немає кнопки'); await shot('картка'); await btn.click(); await page.waitForTimeout(100); ok(/Перевіряю/.test(await txt('.tdel')) && await page.isDisabled('.tdel [data-a="1"]'), 'поки перевіряє — «Видалити» активна'); await page.waitForTimeout(700); await shot('вікно'); const t = await txt('.tdel');
        if (cs === 'hold') { ok(/рахунок: питання до бухгалтера/.test(t) && !(await page.$('.tdel [data-a="1"]')), 'перешкоди: ' + t); await page.click('.tdel [data-a="0"]'); ok(n('trip.del') === 0 && !(await page.$('.tdel')), 'вікно не закрилось'); }
        else { ok(cs === 'left' ? /лишиться/.test(t) && /змінила «фрахт»/.test(t) && /подзвоніть/.test(t) && /1101-12/.test(t) : /очиститься/.test(t) && /Заявка/.test(t) && /сповіщення/.test(t), 'текст вікна: ' + t);
          await page.click('.tdel [data-a="1"]'); await page.waitForTimeout(250); ok(await page.isDisabled('.tdel [data-a="0"]') && /Видаляю/.test(await txt('.tdel')), 'немає «Видаляю…»'); await page.keyboard.press('Escape'); await page.mouse.click(5, 5); ok(await page.$('.tdel'), 'вікно закрилось посеред видалення'); if (cs === 'clear') await shot('видаляю'); await page.waitForTimeout(1300);
          if (cs === 'late') ok(/фото документів/.test(await txt('.tdel')) && /видалити не можна/.test(await txt('.tdel')), 'пізня перешкода не показана');
          else if (cs === 'conflict') { ok(/рейс змінили/.test(await txt('.tdel')), 'конфлікт не пояснено'); await shot('змінили'); await page.click('.tdel [data-a="1"]'); await page.waitForTimeout(600); ok(!(await page.$('.tdel')) && n('trip.del') === 1, '«Оновити рейс» не відкрило рейс'); }
          else { if (cs === 'lost') { await page.waitForSelector('.td-e'); ok(/невідомо/.test(await txt('.tdel')), 'втрачена відповідь: ' + await txt('.tdel')); await shot('немає_відповіді'); await page.click('.tdel [data-a="1"]'); await page.waitForTimeout(1300); }
            const m = await txt('#toast'); ok(!(await page.$('.tdel')) && m.indexOf(id) >= 0 && (cs === 'left' ? /лишився/.test(m) : /очищено/.test(m)), 'повідомлення: ' + m); await shot('готово');
            ok(await page.isHidden('#trip'), 'картка видаленого рейсу лишилась відкритою');
            if (cs === 'clear') { ok(!(await page.$('[data-tbid="' + id + '"]')) && !(await page.inputValue('#search')) && await page.$('[data-tbid]'), 'рейс ще в списку або пошук не очищено'); await page.click('#toast .btn'); await page.waitForFunction(() => /повернуто/.test(document.getElementById('toast').textContent)); await page.waitForTimeout(400); ok(back === id && !(await page.isHidden('#trip')), '«Повернути» в повідомленні не спрацювало'); } }
        } } }
  } catch (e) { E.push('ERR ' + String(e.message).split('\n')[0]); await page.screenshot({ path: join(out, 'tripdel_err_' + cs + '.png') }); }
  console.log((E.length ? '✗ ' : '✓ ') + [cs, w, theme].join(' ') + (E.length ? '\n   ' + E.join('\n   ') : '')); bad += E.length ? 1 : 0; await ctx.close();
}
await browser.close(); srv.close(); process.exit(bad ? 1 : 0);
