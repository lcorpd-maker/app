#!/usr/bin/env node
// З-135: сторінки машини, причепа, водія й клієнта з усією історією.
// Рейси, оплату, ремонти й зарплату рахує СПРАВЖНІЙ код сервера (../lcorp-server/src) на вигаданих таблицях у пам'яті; решта екранів — fixtures.json.
// CHROME=… SERVER=../lcorp-server OUT=harness/out node harness/unit.mjs [частина назви]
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

/** Сервер з таблицею в пам'яті: читання й запис. */
function server() {
  const DATA = fakeData(), g = loadServer(DATA), SCHEMA = vm.runInContext('SCHEMA', g), M = {};
  const load = n => { if (!M[n] && (DATA[n] || SCHEMA[n])) { const h = SCHEMA[n] || Object.keys((DATA[n] || [])[0] || {}); M[n] = [h.slice()].concat((DATA[n] || []).map(r => h.map(c => r[c] === undefined ? '' : r[c]))); } return M[n]; };
  const sheet = n => { const S = load(n); if (!S) return null; const get = (r, c) => { const x = (S[r - 1] || [])[c - 1]; return x === undefined ? '' : x; }, W = () => Math.max(1, ...S.map(r => r.length));
    const rng = (r, c, nr = 1, nc = 1) => { const o = { getValues: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => get(r + i, c + j))), getValue: () => get(r, c),
      setValues: a => { a.forEach((q, i) => q.forEach((x, j) => { while (S.length < r + i) S.push([]); S[r + i - 1][c + j - 1] = x; })); return o; }, setValue: x => o.setValues([[x]]) }; ['setFontWeight', 'setNumberFormat', 'insertCheckboxes', 'clearContent'].forEach(k => { o[k] = () => o; }); return o; };
    return { getName: () => n, getLastRow: () => S.length, getLastColumn: W, getMaxColumns: () => 200, getMaxRows: () => 9999, getDataRange: () => rng(1, 1, S.length, W()), getRange: rng, clear: () => { S.length = 0; }, setFrozenRows() {}, appendRow: a => { S.push(a.slice()); }, deleteRow: r => { S.splice(r - 1, 1); } }; };
  g.base_ = () => ({ getSheetByName: sheet, insertSheet: n => { M[n] = [[]]; return sheet(n); } });
  g.rows_ = n => (load(n) || []).slice(1).map(r => M[n][0].reduce((o, h, i) => (o[h] = r[i] === undefined ? '' : r[i], o), {}));
  g.readTable_ = sh => sh ? g.rows_(sh.getName()) : []; g.ensureHeader_ = n => sheet(n); g.tvBump_ = () => {}; g.hotWriteThrough_ = () => {}; g.invFp_ = () => '';
  return { g, set: (id, o) => { const S = load('Рейси'), r = S.find(x => x[0] === id); Object.keys(o).forEach(k => { r[S[0].indexOf(k)] = o[k]; }); }, row: id => g.rows_('Рейси').find(r => r['Рейс ID'] === id) };
}
const LIVE = ['unit', 'repair.save', 'driver.card', 'debts', 'debt.check', 'clients.req', 'tripdoc'], BUH = { login: 'buh@test', name: 'Тест Бухгалтер', role: 'бухгалтер' }, BOSS = { login: 'boss@test', name: 'Тест Керівник', role: 'керівник' };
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
  await ctx.route(/script\.google\.com/, r => { let d = {}; try { d = JSON.parse(r.request().postData() || '{}'); } catch (e) {} r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(ans(d)) }); });
  const p = await ctx.newPage(); p.on('pageerror', e => E.push('JS: ' + e.message + ' ' + String(e.stack).split('\n').slice(1, 4).join(' '))); p.setDefaultTimeout(6000);
  await p.goto(srv.url + '/', { waitUntil: 'domcontentloaded' }); await p.fill('#code', '1234567890'); await p.press('#code', 'Enter'); await p.waitForFunction(() => !!document.body.dataset.role); await p.waitForTimeout(900);
  p.unit = async (kind, id) => { await p.evaluate(([k, i]) => { const b = document.createElement('button'); b.dataset.hsgo = k; b.dataset.hsid = i; document.body.appendChild(b); b.click(); b.remove(); }, [kind, id]); await p.waitForSelector((kind === 'driver' ? '#dcBody' : '#unit') + ' .hx-t'); await p.waitForTimeout(300); };
  p.calls = calls; p.fail = a => { fail = a; }; return p;
}


const flat = s => String(s || '').replace(/\s+/g, ' '), see = async (p, s) => flat(await p.locator(s).first().innerText().catch(() => ''));
const ID = k => k === 'driver' ? 'D01' : FX.roles['керівник']['unit:' + k].id;
/* [назва, роль, ширина, висота, тема, дії(p, ok, S, shot)] */
const C = [
  ['парк', 'логіст', 1536, 730, 'light', async (p, ok, S, shot) => {
    ok(!await p.locator('[data-nav="hist"]').count(), '«Історії» в меню немає'); await p.click('[data-nav="park"]'); await p.waitForSelector('#park [data-pko], #park [data-pdo]'); await p.waitForTimeout(400); await shot('список');
    const b = p.locator('#park [data-hsgo]').first(); ok(await b.count(), 'у «Парку» є перехід на сторінку'); await b.click(); await p.waitForSelector('#unit .hx-t'); ok(/← Парк/.test(await see(p, '#unit .back')), 'назад — у «Парк»', await see(p, '#unit .hx-top'));
    await p.locator('#unit .hx-hd [data-hsgo="trailer"]').first().click(); await p.waitForFunction(() => /Причіп/.test(document.querySelector('#unit h1').textContent)); await p.waitForSelector('#unit .hx-t'); ok(!/Прибуток/.test(await see(p, '#unit')), 'логіст прибутку не бачить');
    await p.locator('#unit .hx-r .ph [data-hsgo="driver"]').first().click(); await p.waitForSelector('#dcBody .hx-t'); await p.locator('#dcBody [data-uxrow] [data-trip]').first().click(); await p.waitForSelector('#trip:not([hidden])'); await p.waitForTimeout(500); await p.click('#tripBack'); await p.waitForSelector('#dcBody .hx-t');
    await p.click('#dcBack'); ok(/Причіп/.test(await see(p, '#unit h1')), 'з водія — до причепа'); await p.goBack(); await p.waitForTimeout(400); ok(/Машина/.test(await see(p, '#unit h1')), 'кнопка «Назад» телефона — до машини', await see(p, '#unit h1')); await p.click('#unit .back'); await p.waitForTimeout(400); ok(await p.isVisible('#park'), 'і в «Парк»'); }],
  ['фільтр', 'керівник', 1440, 790, 'light', async (p, ok, S, shot) => {
    await p.unit('truck', ID('truck')); await p.click('#unit [data-flop]'); await p.waitForTimeout(150); await p.selectOption('#unit [data-flk="prof"]', 'minus'); await p.waitForTimeout(500); const t = await see(p, '#unit .hx-trs'); ok(/3 з 8 рейсів/.test(t) && /за відбором/.test(t), 'лише збиткові, підсумок за відбором', t.slice(0, 300)); await shot('збиткові', true);
    ok(p.calls.filter(c => c.action === 'unit').pop().only === 'trips', 'відбір питає лише рейси'); await p.click('#unit [data-uxcal="1"]'); await p.waitForTimeout(200); ok(await p.locator('#unit .dc-map .bx').count(), 'календар'); await p.click('#unit [data-uxcal=""]');
    await p.fill('#unit [data-flk="from"]', 'Щщщ'); await p.waitForTimeout(700); ok(/за цим відбором немає/.test(await see(p, '#unit .hx-emp')), 'порожній відбір'); await shot('порожньо'); await p.click('#unit [data-uxclr]'); await p.waitForTimeout(500); ok(/8 рейсів/.test(await see(p, '#unit .hx-bh')), 'скинуто');
    await p.click('#unit [data-uxp="0"]'); await p.waitForTimeout(200); await shot('період'); await p.click('#unit [data-uxp="365"]'); await p.waitForTimeout(500); ok(await p.locator('#unit [data-uxp="365"][aria-pressed="true"]').count(), 'рік'); }],
  ['календар', 'керівник', 1440, 790, 'light', async (p, ok, S, shot) => { for (const k of ['truck', 'trailer', 'driver']) { await p.unit(k, ID(k)); await p.click('[data-uxcal="1"]:visible'); await p.waitForTimeout(200); ok(await p.locator('.dc-map:visible .bx').count() > 0, k + ': рейси в календарі'); await shot(k, true); } }],
  ['ремонт', 'механік', 1280, 600, 'light', async (p, ok, S, shot) => {
    await p.unit('truck', ID('truck')); await p.click('#unit [data-uxrep]'); await p.waitForTimeout(200); await shot('вікно'); ok(await p.locator('.hx-rf input').count() >= 5, 'поля'); await p.fill('#uxr_from', ''); await p.click('.hx-rf [data-a="1"]'); await p.waitForTimeout(400); await shot('помилка'); ok(await p.locator('.hx-rf .er:visible').count() === 1, 'помилка біля поля', await see(p, '.hx-rf'));
    await p.fill('#uxr_from', isoT(-1)); await p.fill('#uxr_cost', '4 500'); await p.fill('#uxr_what', 'гальмівні колодки'); await p.click('.hx-rf [data-a="1"]'); await p.waitForTimeout(900); const t = await see(p, '#unit'); ok(/гальмівні колодки/.test(t) && /4 500 грн/.test(t), 'ремонт у списку', t.slice(0, 500)); await shot('після', true);
    await p.click('#unit [data-uxrep]'); await p.click('.hx-rf [data-rk="ТО"]'); await p.waitForTimeout(150); await shot('то'); await p.click('.hx-rf [data-a="0"]'); }],
  ['ремонт-логіст', 'логіст', 390, 844, 'light', async (p, ok, S, shot) => { await p.unit('trailer', ID('trailer')); await p.click('#unit [data-uxrep]'); await p.waitForTimeout(200); await shot('вікно'); await p.fill('#uxr_what', 'гальма'); await p.click('.hx-rf [data-a="1"]'); await p.waitForTimeout(900); ok(/ще триває/.test(await see(p, '#unit')), 'ремонт триває', await see(p, '.ask-wrap')); await shot('після', true);
    await p.locator('#unit .hx-bt [data-fin]').click(); await p.waitForTimeout(200); await shot('готовий'); ok(/Ремонт закінчено/.test(await see(p, '.hx-rf h2')) && await p.inputValue('#uxr_to') === isoT(0), '«Готовий…»: сьогодні вже вписано'); await p.click('.hx-rf [data-a="1"]'); await p.waitForTimeout(900); ok(!await p.locator('#unit [data-fin]').count() && /закінчено/.test(await see(p, '#unit .hx-now')), 'ремонт закінчено, кнопки «Готовий…» вже немає', await see(p, '#unit .hx-now')); await shot('закінчено'); }],
  ['оплата', 'бухгалтер', 1440, 790, 'light', async (p, ok, S, shot) => {
    await p.unit('client', ID('client')); const n0 = await p.locator('#unit [data-uxpaid]').count(); await p.click('#unit [data-uxst="wait"]'); await p.waitForTimeout(500); await p.locator('#unit [data-uxpaid]').first().click(); await p.waitForTimeout(250); await shot('вікно'); await p.locator('.ask-wrap .primary').click(); await p.waitForTimeout(1200);
    ok(/✔ оплачено/.test(await see(p, '#unit .hx-trs')), 'рядок лишився з позначкою', await see(p, '#unit .hx-trs')); await shot('після'); await p.locator('#unit [data-uxun]').first().click(); await p.waitForTimeout(1200); ok(!/✔ оплачено/.test(await see(p, '#unit .hx-trs')), 'повернуто'); await p.click('#unit [data-uxst=""]'); await p.waitForTimeout(500); ok(await p.locator('#unit [data-uxpaid]').count() === n0, 'як було');
    await p.click('#unit [data-uxreq]'); await p.waitForTimeout(600); await shot('реквізити'); ok(await p.locator('.ask-wrap').count() === 1, 'реквізити у вікні'); await p.locator('.ask-wrap .primary').click();
    await p.locator('#unit [data-uxinv]').first().click(); await p.waitForTimeout(900); ok(await p.isVisible('#home'), '«Рахунок і акт» — у «Зробити»'); await shot('зробити'); await p.goBack(); await p.waitForTimeout(500); ok(await p.isVisible('#unit'), '«Назад» браузера з головної — до клієнта'); }],
  ['нагадати', 'логіст', 1536, 730, 'light', async (p, ok, S, shot) => { await p.click('[data-nav="clients"]'); await p.waitForSelector('#c2Body [data-c2o]'); await p.waitForTimeout(500); await shot('список'); await p.unit('client', ID('client')); if (await p.locator('#unit [data-uxrem]').count()) { await p.click('#unit [data-uxrem]'); await p.waitForTimeout(700); await shot('вікно'); } await p.keyboard.press('Escape'); ok(/← Клієнти/.test(await see(p, '#unit .back')), 'назад — «Клієнти»'); }],
  ['збій', 'керівник', 1280, 600, 'light', async (p, ok, S, shot) => {
    for (const k of ['driver', 'truck', 'client']) { await p.unit(k, ID(k)); const H = k === 'driver' ? '#dcBody' : '#unit'; p.fail('unit'); await p.click(H + ' [data-uxp="365"]'); await p.waitForTimeout(500); const t = await see(p, H); ok(/«Рік» не завантажилось, показано «90 днів»/.test(t) && await p.getAttribute(H + ' [data-uxp="90"]', 'aria-pressed') === 'true', k + ': збій видно, кнопка — на показаному періоді', t.slice(0, 300)); if (k === 'driver') await shot('водій');
      p.fail(''); await p.click(H + ' [data-retry]'); await p.waitForTimeout(700); ok(await p.getAttribute(H + ' [data-uxp="365"]', 'aria-pressed') === 'true' && !/не завантажилось/.test(await see(p, H)), k + ': «Повторити» — рік'); ok(await p.isVisible(H), k + ': після «Повторити» сторінка на місці'); }
    await p.unit('client', ID('client')); p.fail('unit'); await p.click('#unit [data-uxst="wait"]'); await p.waitForTimeout(500); ok(/Новий відбір не завантажився/.test(await see(p, '#unit .hx-trs')) && await p.getAttribute('#unit [data-uxst=""]', 'aria-pressed') === 'true', 'збій відбору — біля рейсів', await see(p, '#unit .hx-trs')); await shot('відбір'); p.fail(''); await p.click('#unit .hx-trs [data-retry]'); await p.waitForTimeout(700); ok(await p.getAttribute('#unit [data-uxst="wait"]', 'aria-pressed') === 'true', 'відбір застосовано'); }],
  ['повернення', 'керівник', 1440, 790, 'light', async (p, ok, S, shot) => {
    const back = async (sel, scr) => { await p.locator('#unit ' + sel).first().click(); await p.waitForTimeout(700); ok(await p.isVisible(scr) && /← Машина 1606|← 1606/.test(await see(p, '#uxRet')), sel + ': «← Машина» у розділі', await see(p, '#uxRet')); };
    await p.unit('truck', '1606'); await p.click('#unit [data-uxp="365"]'); await p.waitForTimeout(500); await back('[data-uxdocs]', '#park'); await shot('документи'); await p.click('#uxRet'); await p.waitForTimeout(400); ok(await p.isVisible('#unit') && await p.getAttribute('#unit [data-uxp="365"]', 'aria-pressed') === 'true', 'повернулись на ту саму сторінку з тим самим періодом');
    await back('[data-uxcirc]', '#circ'); await p.goBack(); await p.waitForTimeout(400); ok(await p.isVisible('#unit') && !await p.isVisible('#uxRet'), '«Назад» браузера — теж на сторінку'); await back('[data-uxcirc]', '#circ'); await p.click('[data-nav="board"]'); await p.waitForTimeout(400); ok(!await p.isVisible('#uxRet'), 'інший розділ — кнопки немає');
    await p.unit('truck', '1606'); await back('[data-uxdocs]', '#park'); await p.evaluate(() => { const b = document.createElement('button'); b.dataset.hsgo = 'driver'; b.dataset.hsid = document.querySelector('#park') && 'D1'; b.id = 'tstGo'; document.querySelector('#park').append(b); }); await p.evaluate(() => document.getElementById('tstGo').click()); await p.waitForTimeout(500); if (await p.isVisible('#dcard')) { await p.click('#dcBack'); await p.waitForTimeout(400); ok(await p.isVisible('#park') && await p.isVisible('#uxRet'), 'розділ → картка → розділ: «← Машина» лишається'); } else ok(false, 'картка з розділу не відкрилась');
    // пішли, не дочекавшись відповіді, й повернулись
    await p.unit('truck', '1606'); await p.evaluate(() => { document.querySelector('#unit [data-uxp="365"]').click(); document.querySelector('#unit .hx-r .ph [data-hsgo="driver"]').click(); }); await p.waitForTimeout(500); await p.click('#dcBack'); await p.waitForTimeout(900); ok(!await p.locator('#unit .hx-dim').count() && await p.getAttribute('#unit [data-uxp="365"]', 'aria-pressed') === 'true', 'незавершене завантаження продовжено'); }],
  ['клієнти', 'логіст', 1536, 730, 'light', async (p, ok, S, shot) => {
    await p.click('[data-nav="clients"]'); await p.waitForSelector('#c2Body [data-c2o]'); await p.waitForTimeout(500); await p.locator('#c2Body [data-c2o="K2"]').first().click(); await p.waitForSelector('#unit .hx-t'); const t = await see(p, '#unit .hx-sum'); ok(/Прострочено сьогодні 1 940 €/.test(t) && /1 180 € давнє/.test(t), 'прострочено — як у «Клієнтах»', t); await shot('прострочено');
    await p.click('#unit [data-uxrem]'); await p.waitForTimeout(700); ok(await p.locator('.ask-wrap').count() === 1, 'нагадування: вікно з текстом'); await shot('нагадування'); await p.keyboard.press('Escape'); await p.locator('.ask-wrap [data-a="0"]').first().click().catch(() => {}); await p.waitForTimeout(200);
    await p.locator('#unit [data-uxpaid]').first().click(); await p.waitForTimeout(250); await p.locator('.ask-wrap .primary').click(); await p.waitForTimeout(1200); await p.click('#unit .back'); await p.waitForTimeout(1200); await p.locator('#c2Body [data-c2o="K4"]').first().click(); await p.waitForSelector('#unit .hx-t'); ok(/Дельта/.test(await see(p, '#unit h1')), 'після оплати клієнти відкриваються'); ok(/без рахунку/.test(await see(p, '#unit .hx-sum')), 'строк минув, рахунку ще немає — видно');
    await p.unit('client', 'K1'); await p.click('#unit [data-go]'); await p.waitForTimeout(800); ok(/BAS бачить оплату/.test(await see(p, '#unit .hx-trs')) && await p.locator('#unit [data-uxowe]').count(), 'давній борг: одразу до рейсу, з підказкою BAS', await see(p, '#unit .hx-trs')); await shot('давній'); }],
  ['водій-деталі', 'керівник', 1440, 790, 'light', async (p, ok, S, shot) => { await p.unit('driver', ID('driver')); await p.click('[data-uxshow]'); await p.click('[data-dc="open"]'); await p.waitForTimeout(400); await shot('', true); }],
  ['пошук', 'логіст', 1536, 730, 'light', async (p, ok, S, shot) => { await p.fill('#gsIn', 'крав'); await p.waitForTimeout(400); await shot(); await p.locator('#gsList [data-gs]').first().click(); await p.waitForTimeout(700); ok(await p.isVisible('#dcard'), 'водій з пошуку — на свою сторінку'); }],
];
const PG = [['керівник', 1280, 600], ['керівник', 1536, 730], ['логіст', 1536, 730], ['механік', 1280, 600], ['бухгалтер', 1440, 790], ['керівник', 390, 844], ['логіст', 390, 844], ['механік', 390, 844]];
if (process.env.PAGES) PG.forEach(([role, w, h]) => ['truck', 'trailer', 'driver', 'client'].forEach(k => { if (FX.roles[role]['unit:' + k]) (process.env.THEMES || 'light').split(',').forEach(t => C.push(['стор-' + k + '-' + role + '-' + w + '-' + t, role, w, h, t, async (p, ok, S, shot) => { await p.unit(k, ID(k)); await shot('', true); }])); }));
for (const [n, role, w, h, th, act] of C.filter(c => only.test(c[0]))) {
  const S = server(), E = [], ok = (c, t, x) => { if (!c) { bad++; console.log('  ✗ ' + n + ': ' + t + (x ? '\n      ' + x : '')); } }; let p;
  try { p = await open(role, w, h, th, S, E); const shot = async (k, full) => p.screenshot({ path: join(out, 'unit_' + n + (k ? '_' + k : '') + '.png'), fullPage: !!full }); await act(p, ok, S, shot);
    const hs = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); ok(hs <= 0, 'гортається вбік на ' + hs); } catch (e) { bad++; console.log('  ✗ ' + n + ': ' + e.message.split('\n').slice(0, 3).join(' ')); if (p) await p.screenshot({ path: join(out, 'unit_' + n + '_збій.png') }).catch(() => {}); }
  if (E.length) { bad++; console.log('  ✗ ' + n + ': ' + E.join('; ')); } if (p) await p.context().close(); console.log((bad ? '' : '✓ ') + n);
}
await browser.close(); srv.close(); console.log(bad ? 'Вад: ' + bad : 'Усе гаразд'); process.exit(bad ? 1 : 0);
