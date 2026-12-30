// 30.12: «Боржники» → «Звірка з BAS» на вигаданих даних. Запуск: node harness/recon.mjs [папка]
import { chromium } from 'playwright';
import { readFile, mkdir } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), out = process.argv[2] || join(root, 'harness', 'out'), FX = JSON.parse(await readFile(join(root, 'harness', 'fixtures.json'), 'utf8'));
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };
const srv = createServer(async (q, r) => { const p = decodeURIComponent(q.url.split('?')[0]); try { const b = await readFile(join(root, p === '/' ? 'index.html' : p.slice(1))); r.writeHead(200, { 'content-type': T[extname(p)] || 'text/html' }); r.end(b); } catch { r.writeHead(404); r.end(); } });
await new Promise(r => srv.listen(0, '127.0.0.1', r)); await mkdir(out, { recursive: true });
const t = (trip, client, sum, cur, o) => Object.assign({ trip, client, truck: trip.slice(0, 4), route: 'Львів → Познань', unload: '2026-11-04', sum, cur }, o), G = (k, label, cur, trips) => ({ k, label, n: trips.length, cur, trips });
const RC = { ok: true, at: '2026-12-15', stale: 15, groups: [
  G('closed', 'у BAS боргу немає', { UAH: 42000, EUR: 1900 }, [t('1101-090', 'ТОВ «Вигаданий Вантажовідправник Україна»', 42000, 'UAH', { act: '№112 від 05.11.2026' }), t('1202-091', 'Beispiel Transport GmbH', 1900, 'EUR', { act: '№118 від 06.11.2026', guess: true })]),
  G('rest', 'за актом боргу немає, але в договорі лишилась частка боргу', { EUR: 1600 }, [t('1303-070', 'ФОП Приклад', 1600, 'EUR', { act: '№120 від 07.11.2026', bcur: 'UAH', bsum: 80540.64, rest: 7310.85 })]),
  G('maybe', 'у BAS оплачено не всі однакові акти', { EUR: 2150 }, [t('1303-071', 'Example Pallets OÜ', 2150, 'EUR', { act: '№121 від 07.11.2026', k: 2, n: 4, lean: 'open', adv: 1120 })]),
  G('nodoc', 'документа в BAS не знайдено', { UAH: 30000 }, [t('1404-050', 'ПП «Зразок»', 30000, 'UAH', { none: true })]), G('open', 'у BAS теж не оплачено', { UAH: 55000 }, [t('1505-040', 'ТОВ «Тест»', 55000, 'UAH', { act: '№130 від 09.11.2026' })]), G('after', 'розвантажено після дати даних BAS', { UAH: 10000 }, [t('1505-044', 'ТОВ «Тест»', 10000, 'UAH', { unload: '' })])],
  odd: [t('1606-030', 'ТОВ «Тест»', 12000, 'UAH', { act: '№90 від 02.10.2026', paidAt: '2026-11-20' })] };
const b = await chromium.launch({ executablePath: process.env.CHROME || undefined }); let bad = 0; const ok = (c, m, x) => { if (!c) bad++; console.log((c ? '✓ ' : '✗ ') + m, c ? '' : JSON.stringify(x)); };
for (const [role, w, h, th] of [['керівник', 1280, 600, 'light'], ['адмін', 1536, 730, 'dark'], ['керівник', 390, 844, 'light'], ['логіст', 1536, 730, 'light']]) {
  const R = FX.roles[role], calls = [], errs = []; let fail = false;
  const one = d => { calls.push(d.action); if (d.action === 'debt.recon') return fail ? { ok: false, error: 'Сервер не відповів' } : RC; if (d.action === 'debts') return FX.roles['керівник'].debts; if (d.action === 'login.code' || d.action === 'me') return Object.assign({ token: 'm' }, R.me); if (d.action === 'batch') return { ok: true, results: (d.calls || []).map(one) }; return R[d.action === 'list' ? 'list:' + d.sheet : d.action] || { ok: true, rows: [] }; };
  const ctx = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' });
  await ctx.addInitScript(([x, r]) => { localStorage.setItem('theme', x); ['navhint_v47', 'tour1_' + r, 'tour2_' + r].forEach(k => localStorage.setItem(k, '1')); const o = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return /^news|^tour|intro|onb/i.test(k) ? '1' : o.call(this, k); }; }, [th, role]);
  await ctx.route(/script\.google\.com|api\.lcorp\.com\.ua/, r => { let d = {}; try { d = JSON.parse(r.request().postData() || '{}'); } catch (e) {} r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(one(d)) }); });
  const p = await ctx.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', e => errs.push(e.message)); await p.goto('http://127.0.0.1:' + srv.address().port + '/', { waitUntil: 'domcontentloaded' });
  await p.fill('#code', '1234567890'); await p.press('#code', 'Enter'); await p.waitForFunction(() => !!document.body.dataset.role); await p.waitForTimeout(800);
  const nav = await p.$('[data-nav="debts"]'); if (role === 'логіст') { ok(!nav || !(await nav.isVisible()), 'логіст: пункту «Боржники» в меню немає'); await ctx.close(); continue; }
  const t0 = role + ' ' + w + ': '; if (nav) await p.evaluate(() => document.querySelector('[data-nav="debts"]').click()); else await p.evaluate(() => document.querySelector('[data-buh="debts"]').click()); await p.waitForSelector('#dbChips .chip'); await p.waitForTimeout(500);
  await p.click('#dbChips .chip:last-child'); await p.waitForSelector('.rc-g'); await p.evaluate(() => document.querySelector('#dbChips').scrollIntoView()); await p.waitForTimeout(200);
  const x = await p.evaluate(() => ({ n: document.querySelectorAll('.rc-g').length, t: document.querySelector('#dbList').innerText, act: document.querySelectorAll('#dbList .dbpaid, #dbList [data-remind]').length, hs: document.documentElement.scrollWidth - document.documentElement.clientWidth }));
  ok(x.n === 7 && /15\sднів тому/.test(x.t) && /№112/.test(x.t), t0 + 'групи, дата BAS і перша розгорнута', x); ok(!x.act, t0 + 'жодної кнопки, що міняє борг'); ok(x.hs <= 0, t0 + 'без гортання вбік', x.hs);
  await p.screenshot({ path: join(out, 'звірка-' + w + '-' + th + '.png') });
  await p.click('[data-rcg="maybe"]'); ok(/відкрито 2 з 4 однакових актів, цей імовірно не оплачено/.test(await p.innerText('#dbList')), t0 + 'однакові акти пояснено');
  await p.fill('#dbSearch', '1606-030'); await p.waitForTimeout(200); ok(await p.$$eval('.rc-g', L => L.length === 1 && /оплачено 20\.11\.2026/.test(L[0].innerText)), t0 + 'пошук знаходить і зворотну розбіжність'); await p.fill('#dbSearch', '');
  await p.click('#dbChips .chip:first-child'); await p.waitForTimeout(200); ok(!(await p.$('.rc-g')) && await p.$('#dbList .dgroup'), t0 + 'назад до звичайних боргів');
  fail = true; await p.click('#dbChips .chip:last-child'); await p.waitForTimeout(700); ok(/Оновити не вдалося/.test(await p.innerText('#dbList')) && await p.$('.rc-g'), t0 + 'збій: старе лишається, причину видно', await p.innerText('#dbList').then(s => s.slice(0, 200)));
  ok(!calls.some(a => /^debt\.(check|paid)$/.test(a)), t0 + 'жодного запису'); ok(!errs.length, t0 + 'без помилок JS', errs); await ctx.close();
}
await b.close(); srv.close(); console.log(bad ? '✗ ' + bad : 'Усе гаразд'); process.exit(bad ? 1 : 0);
