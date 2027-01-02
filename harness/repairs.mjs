#!/usr/bin/env node
// П. 39: вкладка «Ремонти», вікно «Записати ремонт» і «Поломки й ремонти» на головній механіка.
// Рейси, оплату, ремонти й зарплату рахує СПРАВЖНІЙ код сервера (../lcorp-server/src) на вигаданих таблицях у пам'яті; решта екранів — fixtures.json.
// CHROME=… SERVER=../lcorp-server OUT=harness/out node harness/repairs.mjs [частина назви]
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { readFile, mkdir } from 'node:fs/promises';
import { join, dirname, extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
process.env.TZ = 'Europe/Kyiv';   // «сьогодні» — як у браузері стенда й на сервері
const { chromium } = createRequire(import.meta.url)('playwright');
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), out = resolve(process.env.OUT || join(root, 'harness', 'out')), SRV = resolve(root, process.env.SERVER || '../lcorp-server');
const { fakeData, loadServer } = createRequire(import.meta.url)(join(SRV, 'tools', 'fake-server.js'));
const FX = JSON.parse(await readFile(join(root, 'harness', 'fixtures.json'), 'utf8')), only = process.argv[2] ? new RegExp(process.argv[2]) : /./;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = await new Promise(res => { const s = createServer(async (q, r) => { const p = decodeURIComponent(q.url.split('?')[0]);
  try { const b = await readFile(join(root, p === '/' ? 'index.html' : p.slice(1))); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'text/html' }); r.end(b); } catch { r.writeHead(404); r.end(); } })
  .listen(0, '127.0.0.1', () => res({ url: 'http://127.0.0.1:' + s.address().port, close: () => s.close() })); });
await mkdir(out, { recursive: true });

let DTP = false, MANY = false;   // сценарій «дтп»: у 1202 ще й ДТП
/** Вигадане понад звичайний штучний сервер: друга поломка, ремонт, що триває, ремонт без вартості, довгий опис. */
function more(D) {
  const day = n => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + n); return d; }, rep = (id, t, n, km, what, cost, o) => Object.assign({ 'Запис ID': id, 'Авто ID': t, 'Дата': day(n), 'Спідометр, км': km, 'Що робили': what, 'Хто вніс': 'Тест Механік', 'Записано': day(n), 'Вид': 'Ремонт', 'Вартість, грн': cost }, o);
  if (process.env.EMPTY) { D['Статуси рейсу'] = D['Статуси рейсу'].filter(r => !/^Поломка/.test(r['Текст'])); D['Обслуговування'] = D['Обслуговування'].filter(r => r['Вид'] !== 'Ремонт'); D['Відсутності'] = D['Відсутності'].filter(r => r['Тип'] !== 'ремонт'); return D; }
  D['Статуси рейсу'].push({ 'Запис ID': 'S-90', 'Рейс ID': '1303-101', 'Подія': 'проблема', 'Час': day(-3), 'Хто': 'D03', 'Роль': 'водій', 'Авто ID': '1303', 'Водій ID': 'D03', 'Текст': 'Поломка: гріється двигун', 'Скасовує': '', 'Джерело': 'водій', 'Стосується': 'логіст' });
  D['Відсутності'].push({ 'Запис ID': 'A90', 'Тип': 'ремонт', 'Авто ID': '1303', 'З': day(-2), 'До': 'триває', 'Хто вніс': 'Тест Механік' });
  D['Обслуговування'].push(rep('TO-90', '1303', -2, 503100, 'Радіатор охолодження', '', { 'Відсутність ID': 'A90', 'Поломка ID': 'S-90' }), rep('TO-91', '1808', -6, 434100, 'Заміна стартера', ''), rep('TO-92', '1101', -41, 511800, 'Ресора передня ліва, втулки стабілізатора, розвал-сходження після заміни', 21350));
  if (MANY) ['1101', '1404', '1505', '1606', '1808'].forEach((t, i) => D['Відсутності'].push({ 'Запис ID': 'AM' + i, 'Тип': 'ремонт', 'Авто ID': t, 'З': day(-1), 'До': 'триває', 'Хто вніс': 'Тест Логіст' }));
  if (DTP) D['Статуси рейсу'].push({ 'Запис ID': 'S-91', 'Рейс ID': '1202-101', 'Подія': 'проблема', 'Час': day(-1), 'Хто': 'D02', 'Роль': 'водій', 'Авто ID': '1202', 'Водій ID': 'D02', 'Текст': 'ДТП: розбите дзеркало водія', 'Скасовує': '', 'Джерело': 'водій', 'Стосується': 'логіст' });
  return D;
}

/** Сервер з таблицею в пам'яті: читання й запис. */
function server() {
  const DATA = more(fakeData()), g = loadServer(DATA), SCHEMA = vm.runInContext('SCHEMA', g), M = {};
  const load = n => { if (!M[n] && (DATA[n] || SCHEMA[n])) { const h = SCHEMA[n] || Object.keys((DATA[n] || [])[0] || {}); M[n] = [h.slice()].concat((DATA[n] || []).map(r => h.map(c => r[c] === undefined ? '' : r[c]))); } return M[n]; };
  const sheet = n => { const S = load(n); if (!S) return null; const get = (r, c) => { const x = (S[r - 1] || [])[c - 1]; return x === undefined ? '' : x; }, W = () => Math.max(1, ...S.map(r => r.length));
    const rng = (r, c, nr = 1, nc = 1) => { const o = { getValues: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => get(r + i, c + j))), getValue: () => get(r, c),
      setValues: a => { a.forEach((q, i) => q.forEach((x, j) => { while (S.length < r + i) S.push([]); S[r + i - 1][c + j - 1] = x; })); return o; }, setValue: x => o.setValues([[x]]) }; ['setFontWeight', 'setNumberFormat', 'insertCheckboxes', 'clearContent'].forEach(k => { o[k] = () => o; }); return o; };
    return { getName: () => n, getLastRow: () => S.length, getLastColumn: W, getMaxColumns: () => 200, getMaxRows: () => 9999, getDataRange: () => rng(1, 1, S.length, W()), getRange: rng, clear: () => { S.length = 0; }, setFrozenRows() {}, appendRow: a => { S.push(a.slice()); }, deleteRow: r => { S.splice(r - 1, 1); } }; };
  g.base_ = () => ({ getSheetByName: sheet, insertSheet: n => { M[n] = [[]]; return sheet(n); } });
  g.rows_ = n => (load(n) || []).slice(1).map(r => M[n][0].reduce((o, h, i) => (o[h] = r[i] === undefined ? '' : r[i], o), {}));
  g.readTable_ = sh => sh ? g.rows_(sh.getName()) : []; g.ensureHeader_ = n => sheet(n); g.tvBump_ = () => {}; g.hotWriteThrough_ = () => {}; g.invFp_ = () => '';
  return { g, set: (id, o) => { const S = load('Рейси'), r = S.find(x => x[0] === id); Object.keys(o).forEach(k => { r[S[0].indexOf(k)] = o[k]; }); }, long: () => { const S = load('Архів рейсів'), H = S[0], r = S.find(x => x[0] === '1606-200'); r[H.indexOf('Клієнт (як записано)')] = 'Дуже' + 'ДовгаНазваКлієнта'.repeat(5); r[H.indexOf('Примітки')] = 'https://' + 'x'.repeat(90); r[H.indexOf('Валюта')] = '<img src=x onerror=alert(1)>'; return '1606-200'; }, row: id => g.rows_('Рейси').find(r => r['Рейс ID'] === id) };
}
const LIVE = ['repairs.tab', 'park', 'old.trips', 'old.import', 'unit', 'repair.save', 'driver.card', 'debts', 'debt.check', 'clients.req', 'tripdoc'], BUH = { login: 'buh@test', name: 'Тест Бухгалтер', role: 'бухгалтер' }, BOSS = { login: 'boss@test', name: 'Тест Керівник', role: 'керівник' };
const isoT = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.toLocaleDateString('sv'); };
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}); let bad = 0;
async function open(role, w, h, theme, S, E) {
  const R = FX.roles[role], me = Object.assign({ viewAs: false }, { 'керівник': BOSS, 'бухгалтер': BUH, 'логіст': { login: 'logist@test', name: 'Тест Логіст', role }, 'механік': { login: 'mech@test', name: 'Тест Механік', role } }[role]);
  const plain = o => JSON.parse(JSON.stringify(o));
  const calls = []; let fail = '';
  const ans = d => { calls.push(d); if (fail === d.action) return { ok: false, error: 'Немає зв’язку з таблицею' };
    if (d.action === 'login.code' || d.action === 'me') return Object.assign({ token: 'mock' }, R.me);
    if (d.action === 'batch') return { ok: true, results: d.calls.map(ans) };
    if (LIVE.includes(d.action) || (d.action === 'list' && d.sheet === 'Рейси')) try { return plain(S.g.route_(me, d.action, d)); } catch (e) { return plain(Object.assign({ ok: false, error: e.message, code: e.apiCode }, e)); }
    if (d.action === 'list' && d.filter) return { ok: true, columns: [], rows: [] };
    return R[d.action === 'list' ? 'list:' + d.sheet : d.action] || (d.action === 'list' ? { ok: true, rows: [] } : { ok: true }); };
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block', locale: 'uk-UA', timezoneId: 'Europe/Kyiv', deviceScaleFactor: 1.5 });
  await ctx.addInitScript(t => { localStorage.setItem('theme', t); localStorage.setItem('navhint_v47', '1'); const o = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return /^news|^tour|intro|onb/i.test(k) ? '1' : o.call(this, k); }; }, theme);
  await ctx.route(/script\.google\.com/, r => { let d = {}; try { d = JSON.parse(r.request().postData() || '{}'); } catch (e) {} if (p.cut && d.action === p.cut) return r.abort(); if (p.drop && d.action === p.drop) { ans(d); return r.abort(); } r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(ans(d)) }); });   // cut — запит не дійшов; drop — дійшов, а відповідь загубилась
  const p = await ctx.newPage(); p.on('pageerror', e => E.push('JS: ' + e.message + ' ' + String(e.stack).split('\n').slice(1, 4).join(' '))); p.setDefaultTimeout(6000);
  await p.goto(srv.url + '/', { waitUntil: 'domcontentloaded' }); await p.fill('#code', '1234567890'); await p.press('#code', 'Enter'); await p.waitForFunction(() => !!document.body.dataset.role); await p.waitForTimeout(900);
  p.unit = async (kind, id) => { await p.evaluate(([k, i]) => { const b = document.createElement('button'); b.dataset.hsgo = k; b.dataset.hsid = i; document.body.appendChild(b); b.click(); b.remove(); }, [kind, id]); await p.waitForSelector((kind === 'driver' ? '#dcBody' : '#unit') + ' .hx-t'); await p.waitForTimeout(300); };
  p.calls = calls; p.fail = a => { fail = a; }; return p;
}


const flat = s => String(s || '').replace(/\s+/g, ' '), see = async (p, s) => flat(await p.locator(s).first().innerText().catch(() => ''));
const ID = k => k === 'driver' ? 'D01' : FX.roles['керівник']['unit:' + k].id;
const go = async p => { await p.evaluate(() => [...document.querySelectorAll('#nav [data-nav]')].find(a => a.dataset.nav === 'rep').click()); await p.waitForSelector('#rep .ls-rr'); await p.waitForTimeout(300); };
const T1 = p => see(p, '#rep .ls-rr'), RR = '.hx-rf', SZ = [['механік', 1280, 600, 'light'], ['механік', 1280, 600, 'dark'], ['механік', 1536, 730, 'light'], ['механік', 390, 844, 'light'], ['механік', 390, 844, 'dark'], ['керівник', 1536, 730, 'light'], ['керівник', 390, 844, 'light']];
/* [назва, роль, ширина, висота, тема, дії(p, ok, S, shot)] */
const C = SZ.map(([r, w, h, t]) => ['вигляд-' + r + '-' + w + '-' + t, r, w, h, t, async (p, ok, S, shot) => { if (r === 'механік') { await shot('головна', w < 761); if (w >= 1200) ok(await p.evaluate(() => document.documentElement.scrollHeight <= innerHeight), 'головна гортається'); }
  await go(p); await shot('список', true); await p.click('#rep [data-rrnew]'); await p.waitForTimeout(200); await shot('вікно'); ok(w >= 761 || await p.evaluate(() => ![...document.querySelectorAll('#rep button, #rep select, .hx-rf button')].some(b => b.offsetParent && b.offsetHeight < 43 && !b.closest('.fresh'))), 'низькі кнопки'); }]).concat([
  ['дії', 'механік', 1280, 600, 'light', async (p, ok, S, shot) => {
    const w = n => p.waitForTimeout(n || 900), T = () => see(p, '#rep'), rows = () => p.locator('#rep .ls-r').count(), last = () => S.g.rows_('Обслуговування').filter(r => r['Вид'] === 'Ремонт').pop(); await go(p); const n0 = await rows(); ok(n0 > 5, 'рядки', await T());
    for (let i = 0; i < await p.locator('#rep [data-lsact]').count(); i++) { const b = p.locator('#rep [data-lsact]').nth(i), t = await b.innerText(); await b.click(); await w(200); ok(await rows() === parseInt(t, 10), 'лічильник «' + t + '», рядків ' + await rows()); await b.click(); await w(200); }
    await p.click('#rep [data-rrnew]'); await p.fill('#uxr_what', 'лампа ближнього'); await p.click(RR + ' [data-a="1"]'); ok(await p.isVisible('#rrUnitE'), 'без машини не записує'); await shot('без-машини'); await p.selectOption('#rrUnit', 'truck:1505'); await w(200); ok(await p.inputValue('#uxr_what') === 'лампа ближнього', 'вписане лишилось після вибору машини'); await p.check('#uxr_nd'); ok(await p.isDisabled('#uxr_from') && await p.inputValue('#uxr_what') === 'лампа ближнього', 'без простою'); await p.fill('#uxr_cost', '350'); await p.click(RR + ' [data-a="1"]'); await w(); ok(await rows() === n0 + 1 && last()['Авто ID'] === '1505' && +last()['Вартість, грн'] === 350, 'новий ремонт', last()); await shot('записано', true);
    await p.locator('#rep .ls-r[data-lsid="1202"] [data-rrx]').first().click(); await w(200); ok(await p.inputValue('#uxr_brk') === 'S-1', 'поломку вибрано'); await shot('за-поломкою'); await p.fill('#uxr_what', 'кран гальм'); await p.click(RR + ' [data-a="1"]'); await w(); ok(/Зараз на ремонті 3/.test(await T()) && !/Поломки без ремонту/.test((await T()).replace(/поломка без/g, '')), 'поломка стала ремонтом', await T());
    await p.locator('#rep .ls-r[data-lsid="1202"] [data-fin]').click(); await w(200); await shot('закінчено'); await p.click(RR + ' [data-a="1"]'); await w(); ok(S.g.rows_('Статуси рейсу').some(r => r['Подія'] === 'вирішено' && r['Стосується'] === 'S-1'), 'поломку закрито');
    await p.locator('#rep .ls-r[data-lsid="1808"] [data-rrx]').click(); await p.fill('#uxr_cost', '7200'); await p.click(RR + ' [data-a="1"]'); await w(); ok(/7 200 грн/.test(await T()), 'вартість дописано');
    await p.fill('#rrSearch', 'немаєтакого'); await w(300); await shot('порожньо'); await p.click('#rep [data-lsclr]'); await p.click('#rep [data-flop]'); await p.waitForTimeout(150); await shot('фільтр'); await p.click('#rep [data-flclose]'); await p.selectOption('#rrPer', '365'); await w(); ok(/за рік/.test(await see(p, '#rrSub')), 'рік');
    await p.locator('#rep .ls-r').first().click({ position: { x: 300, y: 10 } }); await w(); ok(await p.isVisible('#unit'), 'рядок веде на машину'); console.log('   назад: ' + await see(p, '#unit .back')); await p.click('#unit .back'); await w(300); ok(await p.isVisible('#rep'), 'і назад у «Ремонти»'); }],
  ['межі', 'механік', 1280, 600, 'light', async (p, ok, S, shot) => {
    const w = n => p.waitForTimeout(n || 900), N = () => S.g.rows_('Обслуговування').filter(r => r['Вид'] === 'Ремонт'), n0 = N().length; await go(p);
    await p.click('#rep [data-rrnew]'); await p.selectOption('#rrUnit', 'truck:1303'); await w(200); ok(/вже на ремонті/.test(await see(p, '.rr-w')), 'попередження: вже на ремонті'); await shot('вже-на-ремонті'); await p.selectOption('#rrUnit', 'truck:1505'); await w(200); await p.fill('#uxr_what', 'кабіна'); p.drop = 'repair.save'; await p.click(RR + ' [data-a="1"]'); await w(2600); ok(await p.isDisabled('#rrUnit'), 'після обриву машину не змінити'); await shot('обрив'); p.drop = ''; await p.click(RR + ' [data-a="1"]'); await w(); ok(N().length === n0 + 1, 'після обриву один запис', N().length - n0);
    await p.locator('#rep .ls-r[data-lsid="1707"] [data-rrx]').click(); await w(200); ok(await p.inputValue('#uxr_from') === isoT(0), 'план: сьогодні'); await shot('почати'); await p.fill('#uxr_what', 'зчеплення'); await p.click(RR + ' [data-a="1"]'); await w(); ok(/зчеплення/.test(await T1(p)) && !/Заплановано/.test(await T1(p)), 'запланований почато', await T1(p));
    // хтось інший уже закрив поломку, а список старий
    S.g.pickMemoReset_ && S.g.pickMemoReset_(); S.g.route_({ viewAs: false, login: 'mech2@test', name: 'Другий', role: 'механік' }, 'repair.save', { truck: '1202', kind: 'Ремонт', from: isoT(0), to: isoT(0), what: 'шланг', cost: '5000', brk: 'S-1', opId: 'op-other' }); const n1 = N().length; await p.locator('#rep .ls-r[data-lsid="1202"] [data-rrx]').first().click(); await p.fill('#uxr_what', 'шланг'); await p.click(RR + ' [data-a="1"]'); await w(); ok(N().length === n1 && /вже усунено/.test(await see(p, '.hx-rf .er:visible')), 'другого ремонту за тією самою поломкою немає', await see(p, '.hx-rf')); }],
  ['дтп', 'механік', 1280, 600, 'light', async (p, ok, S, shot) => { const w = n => p.waitForTimeout(n || 900), open = () => S.g.stProblems_({ role: 'керівник' }, { open: true }).list.map(x => x.id);
    await go(p); ok(/2 поломки без ремонту/.test(await see(p, '#rep .ls-acts, #rep')), 'відмінок'); await shot('до', true); const r = p.locator('#rep .ls-r', { hasText: 'ДТП' }); await r.locator('[data-rrx]').click(); await w(200); ok(await p.inputValue('#uxr_brk') === 'S-91', 'обрано саме ДТП'); await shot('вікно'); await p.fill('#uxr_what', 'нове дзеркало'); await p.check('#uxr_nd'); await p.click(RR + ' [data-a="1"]'); await w();
    ok(/після ДТП/.test(await T1(p)) && !/Поломки без ремонту 2/.test(await T1(p)), 'ДТП більше не пропонує ремонт', await T1(p)); ok(open().includes('S-1') && open().includes('S-91'), 'чужу поломку не закрито, ДТП веде офіс', open()); await shot('після', true); await p.evaluate(() => [...document.querySelectorAll('#nav [data-nav]')].find(a => a.dataset.nav === 'home').click()); await w(1200); ok(!/ДТП/.test(await see(p, '#mechBox')), 'на головній теж немає'); }],
  ['клавіатура', 'механік', 1280, 600, 'light', async (p, ok, S, shot) => { const w = n => p.waitForTimeout(n || 300), foc = () => p.evaluate(() => document.activeElement.id || document.activeElement.textContent); await go(p); await p.focus('#rep [data-rrnew]'); await p.keyboard.press('Enter'); await w(); ok(await foc() === 'rrUnit', 'фокус на списку машин', await foc());
    await p.keyboard.type('1505'); await w(1200); ok(await p.inputValue('#rrUnit') === 'truck:1505' && await p.inputValue('#uxr_from') === isoT(0) && await foc() === 'rrUnit', 'набрано машину, дата ціла', await p.inputValue('#rrUnit') + ' ' + await p.inputValue('#uxr_from') + ' ' + await foc());
    await p.keyboard.type('1202'); await p.keyboard.press('Tab'); await w(); ok(/1202/.test(await p.inputValue('#rrUnit')) && await foc() === 'uxr_from' && await p.inputValue('#uxr_brk') === '?', 'Tab: вікно під 1202, далі дата', await foc()); await p.fill('#uxr_what', 'лампа'); await p.click(RR + ' [data-a="1"]'); ok(/Оберіть поломку/.test(await see(p, RR)), 'поломку обирають самі'); await shot('поломка'); await p.selectOption('#uxr_brk', ''); p.cut = 'repair.save'; await p.click(RR + ' [data-a="1"]'); await w(2600); ok(/двічі не запишеться/.test(await see(p, RR)) && /Записати/.test(await foc()), 'обрив: що робити, фокус у вікні', await foc()); p.cut = ''; await p.keyboard.press('Escape'); await w(); ok(!await p.locator(RR).count() && /Новий ремонт/.test(await foc()), 'Esc закриває, фокус повернувся', await foc()); }],
  ['одразу', 'механік', 1280, 600, 'light', async (p, ok, S, shot) => { const w = n => p.waitForTimeout(n || 400), N = () => S.g.rows_('Обслуговування').filter(r => r['Вид'] === 'Ремонт'), n0 = N().length; await go(p);
    for (const how of ['Escape', 'Скасувати', 'хрестик']) { await p.focus('#rep [data-rrnew]'); await p.keyboard.press('Enter'); await w(150); await p.keyboard.type('1505'); if (how === 'Escape') await p.keyboard.press('Escape'); else await p.click(how === 'хрестик' ? RR + ' .dlg-x' : RR + ' [data-a="0"]'); await w(1000); ok(!await p.locator(RR).count(), how + ' одразу після набору закриває'); }
    await p.click('#rep [data-rrnew]'); await p.fill('#uxr_what', 'дзеркало'); await p.fill('#uxr_to', isoT(0)); await p.fill('#uxr_cost', '900'); await p.focus('#rrUnit'); await p.keyboard.type('1505'); await p.click(RR + ' [data-a="1"]'); await w(1200); const r = N().pop(); ok(N().length === n0 + 1 && r['Авто ID'] === '1505' && +r['Вартість, грн'] === 900, '«Записати» одразу після набору: та машина', r); ok(!/Ткаченко 02\.01 стоїть|з 02\.01/.test(await T1(p)), '«Готова» не губиться', await T1(p)); }],
  ['багато', 'механік', 1280, 600, 'light', async (p, ok, S, shot) => { await shot('головна'); ok(await p.evaluate(() => document.documentElement.scrollHeight <= innerHeight), 'головна гортається'); ok(/у «Ремонтах»/.test(await see(p, '#mechBox')), 'решта у вкладці'); await p.click('#mechBox .mech-brk .mech-more button'); await p.waitForTimeout(900); ok(await p.isVisible('#rep'), 'веде у вкладку'); }],
  ['головна', 'механік', 390, 844, 'light', async (p, ok, S, shot) => { const w = () => p.waitForTimeout(900); ok(await p.locator('#mechBox [data-rph], #mechBox [data-rrh]').count() >= 3, 'кнопки на головній'); await p.locator('#mechBox .ms-f .btn').first().click(); await w(); ok(await p.inputValue('#uxr_brk') === 'S-1', 'вікно з поломкою'); await shot('вікно'); await p.fill('#uxr_what', 'кран'); await p.click(RR + ' [data-a="1"]'); await w(); ok(/кран/.test(await see(p, '#mechBox .mech-brk')), 'рядок став ремонтом', await see(p, '#mechBox .mech-brk')); await shot('після', true); }],
  ['збій', 'механік', 1280, 600, 'light', async (p, ok, S, shot) => { p.fail('repairs.tab'); await p.evaluate(() => [...document.querySelectorAll('#nav [data-nav]')].find(a => a.dataset.nav === 'rep').click()); await p.waitForTimeout(900); ok(/Оновити/.test(await see(p, '#rep')), 'збій видно', await see(p, '#rep')); await shot(); }]
]);
for (const [n, role, w, h, th, act] of C.filter(c => only.test(c[0]))) {
  DTP = n === 'дтп'; MANY = n === 'багато'; const S = server(), E = [], ok = (c, t, x) => { if (!c) { bad++; console.log('  ✗ ' + n + ': ' + t + (x ? '\n      ' + x : '')); } }; let p;
  try { p = await open(role, w, h, th, S, E); const shot = async (k, full) => p.screenshot({ path: join(out, 'rep_' + n + (k ? '_' + k : '') + '.png'), fullPage: !!full }); await act(p, ok, S, shot);
    const hs = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); ok(hs <= 0, 'гортається вбік на ' + hs); } catch (e) { bad++; console.log('  ✗ ' + n + ': ' + e.message.split('\n').slice(0, 3).join(' ')); if (p) await p.screenshot({ path: join(out, 'rep_' + n + '_збій.png') }).catch(() => {}); }
  if (E.length) { bad++; console.log('  ✗ ' + n + ': ' + E.join('; ')); } if (p) await p.context().close(); console.log((bad ? '' : '✓ ') + n);
}
await browser.close(); srv.close(); console.log(bad ? 'Вад: ' + bad : 'Усе гаразд'); process.exit(bad ? 1 : 0);
