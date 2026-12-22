#!/usr/bin/env node
// З-095 (22.12): доплата клієнта за простій — форма рейсу, «Гроші» картки, «Зробити» бухгалтера, нагадування керівнику.
// Рейси, збереження й рахунки рахує СПРАВЖНІЙ код сервера (../lcorp-server/src) на вигаданих таблицях у пам'яті; решта екранів — fixtures.json.
// CHROME=… SERVER=../lcorp-server OUT=harness/out node harness/idle.mjs [частина назви]
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { readFile, mkdir } from 'node:fs/promises';
import { join, dirname, extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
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
  M['До виставлення'] = undefined; DATA['До виставлення'] = [];
  return { g, set: (id, o) => { const S = load('Рейси'), r = S.find(x => x[0] === id); Object.keys(o).forEach(k => { r[S[0].indexOf(k)] = o[k]; }); }, row: id => g.rows_('Рейси').find(r => r['Рейс ID'] === id) };
}
const LIVE = ['inv', 'inv.mark', 'save'], T = '1707-101', BUH = { login: 'buh@test', name: 'Тест Бухгалтер', role: 'бухгалтер' }, BOSS = { login: 'boss@test', name: 'Тест Керівник', role: 'керівник' };
const isoT = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}); let bad = 0;
async function open(role, w, h, theme, S, E) {
  const R = FX.roles[role], me = Object.assign({ viewAs: false }, { 'керівник': BOSS, 'бухгалтер': BUH, 'логіст': { login: 'logist@test', name: 'Тест Логіст', role } }[role]);
  const plain = o => JSON.parse(JSON.stringify(o));
  const ans = d => {
    if (d.action === 'login.code' || d.action === 'me') return Object.assign({ token: 'mock' }, R.me);
    if (d.action === 'batch') return { ok: true, results: d.calls.map(ans) };
    if (LIVE.includes(d.action) || (d.action === 'list' && d.sheet === 'Рейси')) try { return plain(S.g.route_(me, d.action, d)); } catch (e) { return plain(Object.assign({ ok: false, error: e.message, code: e.apiCode }, e)); }
    if (d.action === 'list' && d.filter) return { ok: true, columns: [], rows: [] };
    return R[d.action === 'list' ? 'list:' + d.sheet : d.action] || (d.action === 'list' ? { ok: true, rows: [] } : { ok: true }); };
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block', locale: 'uk-UA', deviceScaleFactor: 2 });
  await ctx.addInitScript(t => { localStorage.setItem('theme', t); localStorage.setItem('navhint_v47', '1'); const o = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return /^news|^tour|intro|onb/i.test(k) ? '1' : o.call(this, k); }; }, theme);
  await ctx.route(/script\.google\.com/, r => { let d = {}; try { d = JSON.parse(r.request().postData() || '{}'); } catch (e) {} r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(ans(d)) }); });
  const p = await ctx.newPage(); p.on('pageerror', e => E.push('JS: ' + e.message));
  await p.goto(srv.url + '/', { waitUntil: 'domcontentloaded' }); await p.fill('#code', '1234567890'); await p.press('#code', 'Enter'); await p.waitForFunction(() => !!document.body.dataset.role); await p.waitForTimeout(900);
  p.trip = async id => { await p.evaluate(id => { const a = document.createElement('a'); a.dataset.trip = id; a.href = '#'; document.body.appendChild(a); a.click(); a.remove(); }, id); await p.waitForTimeout(900); };
  p.form = async id => { await p.trip(id); await p.click('#tripEdit'); await p.waitForSelector('.tfsheet .tf-idle'); await p.waitForTimeout(300); };
  p.f = c => p.locator('.tfsheet [data-c="' + c + '"]'); p.hint = () => p.textContent('#tfIdT'); return p;
}
const D = 'Простій, днів', H = 'Оплата простою', SM = 'Доплата за простій', clean = { [D]: '', [H]: '', [SM]: '', 'Причина простою': '' };
const show = async (p, s) => { await p.evaluate(s => { const e = document.querySelector(s); if (e) e.scrollIntoView({ block: 'center' }); }, s); await p.waitForTimeout(200); };
const mark = (S, num) => { S.g.invGet_(BUH); S.g.invMark_(BUH, { tripId: T, num, date: isoT(-1) }); };
const pay = (S, sum, d, why) => S.g.save_(BOSS, 'Рейси', { 'Рейс ID': T, [D]: d || 2, [H]: 'безготівка', [SM]: sum }, '', '', why);
/* [назва, роль, ширина, висота, тема, підготовка(S), дії(p, ok, S)] */
const C = [
  ['керівник-вписує', 'керівник', 1536, 730, 'light', S => S.set(T, clean), async (p, ok, S) => { await p.form(T); ok(await p.locator('#tfIdHow').isHidden(), 'без днів спосіб оплати сховано'); await p.f(D).fill('2'); await p.f('Причина простою').selectOption('клієнт / склад');
    ok(/Поки не вирішено/.test(await p.hint()), 'підказка «не вирішено»'); await p.f(H).selectOption('безготівка'); ok(/Впишіть суму/.test(await p.hint()), 'просить суму'); await p.click('.tfsheet [data-a="1"]'); ok(/впишіть суму/.test(await p.textContent('#tfMsg')), 'без суми не зберігається'); await p.fill('.tfsheet [data-c="' + SM + '"]', '200');
    ok(/2 100 € \+ простій 200 € = 2 300 €/.test((await p.hint()).replace(/\s/g, ' ')), 'рядок рахунку', await p.hint()); ok(/2 300/.test((await p.textContent('#tfInv')).replace(/\s/g, ' ')), '#tfInv разом із простоєм', await p.textContent('#tfInv')); await show(p, '.tf-idle'); return async () => { await p.click('.tfsheet [data-a="1"]'); await p.waitForTimeout(700); const r = S.row(T); ok(r[SM] === 200 && r[H] === 'безготівка' && r[D] === 2, 'записано', [r[SM], r[H], r[D]]); }; }],
  ['керівник-готівкою', 'керівник', 1280, 600, 'light', S => S.set(T, { [H]: 'готівка' }), async (p, ok) => { await p.form(T); await show(p, '.tf-idle'); ok(/готівкою, у рахунок не йде/.test(await p.hint()), 'готівкою'); }],
  ['керівник-фрахт-готівкою', 'керівник', 1536, 730, 'dark', S => S.set(T, { 'Оплата': 'готівка' }), async (p, ok) => { await p.form(T); await show(p, '.tf-idle'); ok(/лише простій/.test(await p.hint()) && /лише за простій/.test(await p.textContent('#tfInv')), 'лише простій'); }],
  ['керівник-без-доплати', 'керівник', 1536, 730, 'light', S => {}, async (p, ok, S) => { await p.form(T); await p.f(H).selectOption('без доплати'); ok(await p.locator('#tfIdSum').isHidden(), 'суму сховано'); await show(p, '.tf-idle'); return async () => { await p.click('.tfsheet [data-a="1"]'); await p.waitForTimeout(700); const r = S.row(T); ok(r[SM] === '' && r[H] === 'без доплати', 'сума зникла', [r[SM], r[H]]); }; }],
  ['керівник-прибирає-дні', 'керівник', 1536, 730, 'light', S => {}, async (p, ok, S) => { await p.form(T); await p.f(D).fill(''); ok(/теж зникне/.test(await p.hint()), 'попередження', await p.hint()); await show(p, '.tf-idle'); return async () => { await p.click('.tfsheet [data-a="1"]'); await p.waitForTimeout(700); const r = S.row(T); ok(r[SM] === '' && r[H] === '' && r[D] === '', 'усе прибрано', [r[SM], r[H], r[D]]); }; }],
  ['керівник-причина-після-рахунку', 'керівник', 1536, 730, 'light', S => mark(S, '512'), async (p, ok, S) => { await p.form(T); await p.f(SM).fill('300'); await p.click('.tfsheet [data-a="1"]'); await p.waitForTimeout(600); ok(/Чому змінюється доплата за простій/.test(await p.textContent('body')), 'питає причину'); return async () => { await p.locator('.ask-wrap').last().locator('input, textarea').first().fill('ще один день'); await p.locator('.ask-wrap').last().locator('.primary').click(); await p.waitForTimeout(700); ok(S.row(T)[SM] === 300, 'збережено з причиною', S.row(T)[SM]); }; }],
  ['керівник-телефон', 'керівник', 390, 844, 'light', S => {}, async p => { await p.form(T); await show(p, '.tf-idle'); }],
  ['керівник-картка', 'керівник', 1280, 600, 'light', S => { mark(S, '512'); }, async (p, ok) => { await p.trip(T); await p.click('[data-sec="money"] summary').catch(() => {}); await show(p, '.tc-mt'); }],
  ['керівник-нагадування', 'керівник', 1536, 730, 'light', S => {}, async (p, ok) => { const b = p.locator('button, summary', { hasText: 'Доплата за простій' }).first(); ok(await b.count() > 0, 'є група'); return async () => { await b.click(); const k = p.locator('[data-k3act]', { hasText: 'простій' }).first(); await p.waitForTimeout(400); if (!await p.locator('.tfsheet').count()) await k.click({ timeout: 4000 }); await p.waitForSelector('.tfsheet .tf-idle', { timeout: 5000 }).catch(() => ok(false, 'форма не відкрилась')); await p.waitForTimeout(400); ok(await p.evaluate(() => (document.activeElement.dataset || {}).c) === H, 'курсор на «Як клієнт платить»'); }; }],
  ['логіст-доплата-є', 'логіст', 1536, 730, 'light', S => {}, async (p, ok, S) => { await p.form(T); ok(await p.f(SM).count() === 0 && /вписав керівник/.test(await p.hint()), 'лише читає'); await show(p, '.tf-idle'); return async () => { await p.f(D).fill('3'); await p.click('.tfsheet [data-a="1"]'); await p.waitForTimeout(700); ok(S.row(T)[D] === 3 && S.row(T)[SM] === 200, 'дні змінює, доплата лишається'); }; }],
  ['логіст-ще-не-вирішено', 'логіст', 390, 844, 'dark', S => S.set(T, { [H]: '', [SM]: '' }), async (p, ok) => { await p.form(T); await show(p, '.tf-idle'); ok(/програма йому нагадає/.test(await p.hint()), 'нагадає'); }],
  ['логіст-новий-рейс', 'логіст', 1536, 730, 'light', S => {}, async (p, ok) => { await p.evaluate(() => { const b = document.createElement('button'); b.dataset.hnew = '1101'; }); await p.evaluate(() => [...document.querySelectorAll('button')].find(b => /Новий рейс/.test(b.textContent)).click()); await p.waitForSelector('.tfsheet .tf-idle', { timeout: 5000 }); await show(p, '.tf-idle'); }],
  ['бухгалтер-зробити', 'бухгалтер', 1280, 600, 'light', S => {}, async (p, ok) => { await p.waitForSelector('[data-bz="' + T + '"]', { state: 'attached' }); await p.evaluate(id => document.querySelector('[data-bz="' + id + '"]').click(), T); await p.waitForTimeout(300); ok(/Простій автомобіля, 2 дні/.test(await p.textContent('#bzRc')) && /2 300/.test((await p.textContent('#bzRc')).replace(/\s/g, ' ')), 'два рядки послуги'); }],
  ['бухгалтер-лишилось-виставити', 'бухгалтер', 1536, 730, 'light', S => { S.set(T, { [H]: '', [SM]: '' }); mark(S, '512'); pay(S, 200); }, async (p, ok) => { await p.evaluate(id => document.querySelector('[data-bz="' + id + '"]').click(), T + '/простій'); await p.waitForTimeout(300); ok(/лише простій/.test(await p.textContent('#bzTl')), 'позначка в черзі'); ok(!/простій</.test(await p.innerHTML('#bzRc h2')) && /Простій автомобіля/.test(await p.textContent('#bzRc')), 'послуга — простій'); }],
  ['бухгалтер-картка-лишилось', 'бухгалтер', 1536, 730, 'light', S => { S.set(T, { [H]: '', [SM]: '' }); mark(S, '512'); pay(S, 200); S.g.invGet_(BUH); }, async (p, ok) => { await p.trip(T); await show(p, '.tc-mt'); ok(/Лишилось виставити/.test(await p.textContent('.tc-mt')) && /№ 512/.test(await p.textContent('.tc-mt')), 'лишилось', await p.textContent('.tc-mt')); }],
  ['бухгалтер-зайве', 'бухгалтер', 1536, 730, 'dark', S => { mark(S, '512'); pay(S, 150, 2, 'менше'); S.g.invGet_(BUH); }, async (p, ok, S) => { ok(/зайвий простій 50/.test(await p.textContent('#bzTl')), 'видно в роботі'); await show(p, '[data-bzfix]'); return async () => { await p.trip(T); await show(p, '.tc-mt'); await p.screenshot({ path: join(out, 'idle_бухгалтер-картка-зайве.png') }); ok(/У рахунку зайві/.test(await p.textContent('.tc-mt')) && /2 250/.test((await p.textContent('.tc-idw')).replace(/\s/g, ' ')), 'картка', await p.textContent('.tc-idw')); await p.goBack(); await p.waitForTimeout(700); await p.evaluate(() => { const b = document.querySelector('[data-bzfix]'); if (b) b.click(); }); await p.waitForTimeout(900); ok(!/зайвий/.test(await p.textContent('#bzTl')), 'після «виправлено» зникло'); }; }],
  ['бухгалтер-картка-разом', 'бухгалтер', 1280, 600, 'light', S => {}, async (p, ok) => { await p.trip(T); await show(p, '.tc-mt'); ok(/Разом у рахунок/.test(await p.textContent('.tc-mt')), 'разом'); }],
  ['бухгалтер-картка-не-вирішено', 'бухгалтер', 1536, 730, 'light', S => S.set(T, { [H]: '', [SM]: '' }), async (p, ok) => { await p.trip(T); await show(p, '.tc-mt'); ok(/керівник ще не вирішив/.test(await p.textContent('.tc-mt')), 'не вирішив'); }],
  ['бухгалтер-картка-фрахт-готівкою', 'бухгалтер', 1536, 730, 'light', S => S.set(T, { 'Оплата': 'готівка' }), async (p, ok) => { await p.trip(T); await show(p, '.tc-mt'); }]
].filter(c => only.test(c[0]));
const run = async () => { for (let c; c = C.shift();) { const [name, role, w, h, th, prep, act] = c, E = [], ok = (x, m, v) => { if (!x) E.push(m + (v === undefined ? '' : ': ' + JSON.stringify(v))); }; let p;
  try { const S = server(); prep(S); p = await open(role, w, h, th, S, E); const after = await act(p, ok, S);
    const o = await p.evaluate(() => { const L = []; if (document.documentElement.scrollWidth > innerWidth) L.push('гортання вбік'); document.querySelectorAll('.tf-idle *, .tc-mt *, #bzRc *, #bzTl *').forEach(e => { if (!/INPUT|TEXTAREA|SELECT/.test(e.tagName) && e.clientWidth && e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).textOverflow !== 'ellipsis') L.push('не вміщається: ' + e.tagName + '.' + e.className); }); return L; }); E.push(...o);
    await p.screenshot({ path: join(out, 'idle_' + name + '.png') }); if (after) await after(); } catch (e) { E.push('ПОМИЛКА ' + e.message.slice(0, 300)); }
  if (p) await p.context().close(); bad += E.length ? 1 : 0; console.log((E.length ? '✗ ' : '✓ ') + name + (E.length ? ' — ' + E.join('; ') : '')); } };
await Promise.all([run(), run(), run(), run()]); await browser.close(); srv.close(); process.exit(bad ? 1 : 0);
