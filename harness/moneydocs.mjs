// 29.12 (З-138, пакет 3): гроші й документи на вигаданих даних. Запуск: CHROME=… node harness/moneydocs.mjs [папка] [SHOTS=1 — ще й усі екрани]
// 1) «Записати видані гроші»: обрив, повтор, хтось записав раніше; 2) вписані № і дата не губляться, коли список оновився сам; 3) рейс у доларах; 4) «Інше в документах» не стирає дат кордону.
import { chromium } from 'playwright';
import { readFile, mkdir } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), out = process.argv[2] || join(root, 'harness', 'out');
const FX = JSON.parse(await readFile(join(root, 'harness', 'fixtures.json'), 'utf8')), cp = x => JSON.parse(JSON.stringify(x));
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = createServer(async (q, r) => { const p = decodeURIComponent(q.url.split('?')[0]); try { const b = await readFile(join(root, p === '/' ? 'index.html' : p.slice(1))); r.writeHead(200, { 'content-type': T[extname(p)] || 'text/html' }); r.end(b); } catch { r.writeHead(404); r.end(); } });
await new Promise(r => srv.listen(0, '127.0.0.1', r)); await mkdir(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined });
let bad = 0; const ok = (c, m, x) => { if (!c) bad++; console.log((c ? '✓ ' : '✗ ') + m, !c && x !== undefined ? JSON.stringify(x) : ''); };
/** ans(d) → відповідь | 'net' (обрив після запису) | undefined (вигадані дані). */
async function open(role, w, h, ans, theme = 'light') {
  const R = FX.roles[role], calls = [], errs = [];
  const one = d => { calls.push(d); const a = ans(d); if (a !== undefined) return a; if (d.action === 'login.code' || d.action === 'me') return Object.assign({ token: 'mock' }, R.me);
    if (d.action === 'batch') return { ok: true, results: (d.calls || []).map(one) }; const k = d.action === 'list' ? 'list:' + d.sheet : d.action; return R[k] || (d.action === 'list' ? { ok: true, rows: [] } : { ok: true }); };
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' });
  await ctx.addInitScript(([t, r]) => { localStorage.setItem('theme', t); ['navhint_v47', 'tour1_' + r, 'tour2_' + r].forEach(k => localStorage.setItem(k, '1')); const o = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return /^news|^tour|intro|onb/i.test(k) ? '1' : o.call(this, k); }; }, [theme, role]);
  await ctx.route(/script\.google\.com/, r => { let d = {}; try { d = JSON.parse(r.request().postData() || '{}'); } catch (e) {} const a = one(d); if (a === 'net') return r.abort('failed'); r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(a) }); });
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto('http://127.0.0.1:' + srv.address().port + '/', { waitUntil: 'domcontentloaded' });
  await p.fill('#code', '1234567890'); await p.press('#code', 'Enter'); await p.waitForFunction(() => !!document.body.dataset.role); await p.waitForTimeout(900);
  const shot = async n => { await p.waitForTimeout(350); const hs = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); ok(hs <= 0 && !errs.length, n + ' ' + w + ' ' + theme + ': без помилок і гортання вбік', [hs, errs]); await p.screenshot({ path: join(out, n + '-' + w + '-' + theme + '.png') }); };
  return { p, calls, errs, shot, close: () => ctx.close() };
}
const DEV = { small: [1280, 600, 'light'], logist: [1536, 730, 'light'], dark: [1536, 730, 'dark'], phone: [390, 844, 'light'] }, some = process.env.SHOTS ? Object.values(DEV) : [DEV.logist, DEV.phone];

/* 1. Видані гроші */
const dlg = async t => { await t.p.evaluate(() => document.querySelector('[data-nav="drivers"]').click()); await t.p.waitForSelector('#pkList button');
  await t.p.evaluate(() => document.querySelector('#pkList [data-pko], #pkList .pk-r, #pkList li button').click()); await t.p.waitForSelector('[data-pkmg], [data-dc="money"]', { timeout: 6000 }); await t.p.click('[data-pkmg], [data-dc="money"]'); await t.p.waitForSelector('.mg-dlg [data-a="1"]'); await t.p.click('.mg-dlg [data-a="1"]'); await t.p.waitForSelector('.dm-dlg'); await t.p.waitForTimeout(500); };
const today = new Date(Date.now() + 2 * 36e5).toISOString().slice(0, 10), rec = (id, sum, by) => ({ id, date: today, kind: 'аванс', sum, cur: 'UAH', prog: true, by, note: '', circle: '', worker: 'D01' });
if (!process.env.ONLY || /1/.test(process.env.ONLY)) for (const [w, h, th] of some) {
  let L = [rec('MP-261220100000-1111', 3000, 'Тест Логіст')], mode = 'net'; const done = {};
  const t = await open('логіст', w, h, d => { if (d.action === 'money.list') return { ok: true, list: cp(L) };
    if (d.action !== 'money.give') return; if (done[d.opId]) return { ok: true, added: done[d.opId], circle: '' };
    const seen = L.map(m => m.id).sort().pop(); if (d.last !== undefined && d.last < seen) return { ok: false, error: 'Поки вікно було відкрите, цьому водієві вже записали: аванс 5 000 грн (хто вніс: Інша). Якщо це інші гроші, запишіть ще раз.', code: 'stale' };
    const id = 'MP-2612291' + (10000 + L.length) + '-2222'; L.unshift(rec(id, d.sum, 'Я')); done[d.opId] = id; return mode === 'net' ? 'net' : { ok: true, added: id, circle: '' }; }, th);
  const gives = () => t.calls.filter(c => c.action === 'money.give'), msg = () => t.p.textContent('#dmMsg'), btn = '.dm-dlg [data-a="1"]';
  await dlg(t); ok(/Остання видача/.test(await t.p.textContent('.dm-dlg')), 'гроші: видно останню видачу'); await t.shot('гроші-1-вікно');
  await t.p.click(btn); ok(/Впишіть суму/.test(await msg()) && !gives().length, 'гроші: без суми не йде');
  await t.p.fill('#dmf_s', '5000'); ok(!/Впишіть суму/.test(await msg()), 'гроші: вписали суму — підказка зникла'); await t.shot('гроші-2-сума'); await t.p.click(btn); await t.p.waitForFunction(() => /двічі не запишеться/.test((document.querySelector('#dmMsg') || {}).textContent), null, { timeout: 60000 });
  ok(await t.p.$('.dm-dlg') && await t.p.inputValue('#dmf_s').then(v => v.replace(/\D/g, '')) === '5000', 'гроші: після обриву вікно й сума лишились'); await t.shot('гроші-3-обрив');
  mode = 'ok'; await t.p.click(btn); await t.p.waitForFunction(() => !document.querySelector('.dm-dlg')); ok(new Set(gives().map(c => c.opId)).size === 1 && L.length === 2, 'гроші: повтор — той самий номер, запис один', gives().map(c => c.opId));
  // хтось інший записав, поки вікно відкрите
  await t.p.waitForSelector('.mg-dlg [data-a="1"]'); await t.p.click('.mg-dlg [data-a="1"]'); await t.p.waitForSelector('.dm-dlg'); await t.p.waitForTimeout(500);
  await t.p.fill('#dmf_s', '5000'); await t.p.waitForTimeout(100); ok(/Того дня вже записано/.test(await t.p.textContent('.dm-dlg')), 'гроші: така сама сума того дня — попередження');
  L.unshift(rec('MP-261229235900-3333', 5000, 'Інша')); const n0 = L.length; await t.p.click(btn); await t.p.waitForFunction(() => /вже записали/.test((document.querySelector('#dmMsg') || {}).textContent)); ok(L.length === n0, 'гроші: інший уже записав — питаємо'); await t.p.waitForTimeout(400); ok(/Інша/.test(await t.p.textContent('.dm-dlg [data-lv="last"]')), 'гроші: видно, хто записав'); await t.shot('гроші-4-хтось-записав');
  await t.p.click(btn); await t.p.waitForFunction(() => !document.querySelector('.dm-dlg')); ok(L.length === n0 + 1, 'гроші: підтвердили — записано'); await t.close();
}
{ const t = await open('керівник', 1280, 600, d => d.action === 'money.list' ? { ok: true, list: [] } : undefined);   // з «Кругорейсів»: кілька водіїв — вибір
  await t.p.evaluate(() => document.querySelector('[data-nav="circ"]').click()); await t.p.waitForSelector('.cr-r'); await t.p.evaluate(() => { const r = document.querySelector('.cr-r[data-crid="1101-42"]'); if (!r) document.querySelector('[data-crm="now"]').click(); });
  await t.p.click('.cr-r[data-crid="1101-42"]'); await t.p.waitForSelector('[data-crmg]'); await t.p.click('[data-crmg]'); await t.p.waitForSelector('.dm-dlg'); await t.p.click('.dm-k input[value="cash"]', { force: true }); await t.p.fill('#dmf_s', '300'); await t.p.selectOption('#dmf_c', 'EUR'); await t.shot('гроші-5-кругорейс'); await t.p.click('.dm-dlg [data-a="1"]'); await t.p.waitForTimeout(600);
  const g = t.calls.find(c => c.action === 'money.give'); ok(g && g.kind === 'під звіт' && g.cur === 'EUR' && g.sum === 300 && g.circle === '1101-42', 'гроші: з кругорейсу — його номер, вид і валюта', g); await t.close(); }

/* 2, 3. «Зробити» бухгалтера */
if (!process.env.ONLY || /2/.test(process.env.ONLY)) for (const [w, h, th] of some) {
  const I = cp(FX.roles['бухгалтер'].inv); let ver = 0; const usd = I.todo.find(x => x.id === '1202-100'); Object.assign(usd, { cur: 'USD', files: [{ name: 'Рахунок 5 і акт 5 від 19.12.2026.pdf', id: 'old1', old: 1240, oldCur: 'UAH', asUah: true }], uah: { cur: 'UAH', sum: 52012.3, net: 52012.3, vat: 0, idle: 0, base: 52012.3, fx: { cur: 'USD', sum: 1240, rate: 41.9454, day: usd.day } } }); if (usd.two) Object.assign(usd.two, { parts: [41609.84, 10402.46], std: null, old: 0 });
  const pln = I.todo.find(x => x.id === '2011-100'); Object.assign(pln, { cur: 'PLN', files: [], noAcc: 'Рейс у злотих, а банківського рахунку Л-КОРП у цій валюті в програмі немає. Зробіть рахунок і акт у BAS і прикріпіть готовий PDF' }); delete pln.two;
  const t = await open('бухгалтер', w, h, d => d.action === 'inv' ? cp(I) : d.action === 'sync' ? { ok: true, views: (d.views || []).filter(v => v.action === 'inv').map(v => ({ k: v.k, h: 'h' + (ver), r: Object.assign(cp(I), { _v: ver }) })) } : undefined, th);
  const pick = async id => { await t.p.evaluate(i => { const e = document.querySelector('[data-bz="' + i + '"]'), d = e.closest('details'); if (d) d.open = true; e.click(); }, id); await t.p.waitForTimeout(250); if (!await t.p.isVisible('#bzNo') && await t.p.$('#bzManOn')) await t.p.click('#bzManOn'); };
  await pick('1606-100'); const s0 = await t.p.inputValue('#bzNo'); await t.p.fill('#bzNo', 'ЛК-777'); await t.p.evaluate(() => { const d = document.querySelector('#bzDt'); d.value = '2026-12-19'; d.dispatchEvent(new Event('change')); }); await t.p.focus('#bzAct'); await t.p.fill('#bzAct', 'А-5');
  await t.p.evaluate(() => { window.__o = document.querySelector('#bzNo'); }); ver++; I.todo[0].client += ' '; 
  for (let i = 0; i < 60 && await t.p.evaluate(() => window.__o === document.querySelector('#bzNo')); i++) await t.p.waitForTimeout(1000);
  await t.p.waitForTimeout(600); ok(await t.p.evaluate(() => window.__o !== document.querySelector('#bzNo')), '№: список справді оновився сам');
  const st = await t.p.evaluate(() => ({ no: document.querySelector('#bzNo').value, act: document.querySelector('#bzAct').value, d: document.querySelector('#bzDt').value, b: document.querySelector('#bzDtB').textContent, f: (document.activeElement || {}).id }));
  ok(st.no === 'ЛК-777' && st.act === 'А-5' && st.d === '2026-12-19' && st.b === '19.12.2026' && st.f === 'bzAct', '№: вписане й курсор на місці', st); await t.shot('рахунок-1-вписане');
  await t.p.keyboard.press('End'); await t.p.keyboard.type('5'); ok(await t.p.inputValue('#bzAct') === 'А-55', '№: можна далі друкувати');
  await pick('1202-100'); { const x = await t.p.textContent('#bzRc'), l = await t.p.textContent('[data-bz="1202-100"]'); ok(!await t.p.isDisabled('#bzMk') && /52\s012,30\sгрн/.test(x) && x.replace(/\s/g, ' ').includes('Ціна рейсу 1 240 $, курс НБУ на день розвантаження ' + usd.day.slice(8, 10) + '.' + usd.day.slice(5, 7) + ': 41,9454') && /1\s240\s\$/.test(l), 'долари: рахунок у гривнях, видно ціну й курс', [x.slice(0, 500), l]); ok(/У PDF 1\s240\s?грн замість 52\s012,30\sгрн/.test(await t.p.textContent('#bzWhy')), 'долари: старий PDF просить створити ще раз', await t.p.textContent('#bzWhy')); } await t.shot('рахунок-2-долари');
  await t.p.click('#bzMk'); await t.p.waitForTimeout(900); if (await t.p.$('.ask-wrap [data-a="1"]')) { await t.p.click('.ask-wrap [data-a="1"]'); await t.p.waitForTimeout(600); } { const c = t.calls.find(c => c.action === 'inv.pdf'); ok(c && c.tripId === '1202-100' && (!usd.two || Math.abs(c.parts[0] + c.parts[1] - 52012.3) < 0.01), 'долари: у PDF ідуть гривневі суми', c); }
  await pick('2011-100'); ok(await t.p.isDisabled('#bzMk') && /злотих/.test(await t.p.textContent('#bzRc')), 'злоті: PDF не створити, видно чому'); await t.shot('рахунок-3-злоті');
  await pick('1606-100'); ok(await t.p.inputValue('#bzNo') === 'ЛК-777', '№: повернулись до рейсу — вписане лишилось');
  await t.p.fill('#bzNo', s0); await pick('1202-100'); await pick('1606-100'); ok(await t.p.inputValue('#bzNo') === s0 && await t.p.inputValue('#bzAct') === 'А-55', '№: повернули підказаний — знову підказаний');
  await t.p.evaluate(() => { location.hash = '#sheet:Заявки'; }); await t.close();
}

/* 3а. Доларовий рейс: «Готово» шле ціну рейсу (її звіряє сервер), а не гривні */
if (!process.env.ONLY || /3/.test(process.env.ONLY)) { const I = cp(FX.roles['бухгалтер'].inv), u = I.todo.find(x => x.id === '1202-100'); delete u.two; Object.assign(u, { cur: 'USD', files: [{ name: 'Рахунок 5 і акт 5 від 19.12.2026.pdf', id: 'n1' }], uah: { cur: 'UAH', sum: 52012.3, net: 52012.3, vat: 0, idle: 0, base: 52012.3, fx: { cur: 'USD', sum: 1240, rate: 41.9454, day: '2026-12-19' } } });
  const t = await open('бухгалтер', 1536, 730, d => d.action === 'inv' ? cp(I) : d.action === 'inv.mark' ? { ok: true } : undefined);
  await t.p.evaluate(() => { const e = document.querySelector('[data-bz="1202-100"]'), d = e.closest('details'); if (d) d.open = true; e.click(); }); await t.p.waitForTimeout(300); if (await t.p.$('#bzManOn') && !await t.p.isVisible('#bzNo')) await t.p.click('#bzManOn');
  await t.p.fill('#bzNo', '5'); await t.p.fill('#bzAct', '5'); await t.p.evaluate(() => { const d = document.querySelector('#bzDt'); d.value = '2026-12-19'; d.dispatchEvent(new Event('change')); }); await t.p.waitForTimeout(150);
  ok(!await t.p.isDisabled('#bzDone'), 'долари: «Готово» доступне', await t.p.textContent('#bzRc')); if (!await t.p.isDisabled('#bzDone')) await t.p.click('#bzDone'); await t.p.waitForTimeout(600); const c = t.calls.find(c => c.action === 'inv.mark'); ok(c && c.sum === 1240 && c.num === '5', 'долари: «Готово» шле 1240, ціну рейсу', c); await t.close(); }
/* 3б. Курсу НБУ немає, а старий PDF надруковано гривнями: «Готово» вимкнене, видно чому */
if (!process.env.ONLY || /3/.test(process.env.ONLY)) { const I = cp(FX.roles['бухгалтер'].inv), u = I.todo.find(x => x.id === '1202-100'); delete u.two; Object.assign(u, { cur: 'USD', noRate: true, noAcc: 'Немає курсу НБУ на 19.12.2026. Оновіть сторінку за кілька хвилин', files: [{ name: 'Рахунок 5 і акт 5 від 19.12.2026.pdf', id: 'o1', old: 1240, oldCur: 'UAH', asUah: true }] });
  const t = await open('бухгалтер', 1280, 600, d => d.action === 'inv' ? cp(I) : undefined); await t.p.evaluate(() => { const e = document.querySelector('[data-bz="1202-100"]'), d = e.closest('details'); if (d) d.open = true; e.click(); }); await t.p.waitForTimeout(300); if (await t.p.$('#bzManOn') && !await t.p.isVisible('#bzNo')) await t.p.click('#bzManOn');
  await t.p.fill('#bzNo', '5'); await t.p.fill('#bzAct', '5'); await t.p.waitForTimeout(150); ok(await t.p.isDisabled('#bzDone') && /Дочекайтесь курсу/.test(await t.p.textContent('#bzWhy')), 'долари без курсу: зі старим PDF «Готово» вимкнене', await t.p.textContent('#bzRc')); await t.shot('рахунок-4-без-курсу'); await t.close(); }
/* 1а. Останні видачі не завантажились: вікно каже про це й перепитує */
if (!process.env.ONLY || /3/.test(process.env.ONLY)) { const t = await open('керівник', 1280, 600, d => d.action === 'money.list' ? { ok: false, code: 'server', error: 'збій' } : d.action === 'money.give' ? { ok: true, added: 'MP-1', list: [] } : undefined);
  await t.p.evaluate(() => document.querySelector('[data-nav="circ"]').click()); await t.p.waitForSelector('.cr-r'); await t.p.evaluate(() => { if (!document.querySelector('.cr-r[data-crid="1101-42"]')) document.querySelector('[data-crm="now"]').click(); });
  await t.p.click('.cr-r[data-crid="1101-42"]'); await t.p.waitForSelector('[data-crmg]'); await t.p.click('[data-crmg]'); await t.p.waitForSelector('.dm-dlg'); await t.p.waitForTimeout(2500); ok(/не завантажились/.test(await t.p.textContent('.dm-dlg')), 'гроші: сказано, що останні видачі не завантажились');
  await t.p.fill('#dmf_s', '300'); await t.p.click('.dm-dlg [data-a="1"]'); await t.p.waitForFunction(() => document.querySelectorAll('.ask-wrap').length > 1, null, { timeout: 15000 }); ok(!t.calls.some(c => c.action === 'money.give'), 'гроші: без перевірки не записує, перепитує'); await t.shot('гроші-6-без-списку');
  await t.p.evaluate(() => [...document.querySelectorAll('.ask-wrap')].pop().querySelector('[data-a="1"]').click()); await t.p.waitForTimeout(600); ok(t.calls.filter(c => c.action === 'money.give').length === 1, 'гроші: «Записати все одно» — один запис'); await t.close(); }

/* 5. «Рахунок ще не виставлено» в боргах: окремо й не червоним */
if (!process.env.ONLY || /5/.test(process.env.ONLY)) for (const [w, h, th] of some) for (const role of ['керівник', 'логіст']) {
  if (!FX.roles[role] || !FX.roles[role].debts && role === 'керівник') { ok(false, 'немає вигаданих боргів: ' + role); continue; }
  const t = await open(role, w, h, () => undefined, th);
  const nav = async n => { await t.p.evaluate(x => { const b = document.querySelector('[data-nav="' + x + '"]') || [...document.querySelectorAll('[data-nav]')].find(e => e.textContent.trim().startsWith(x)); if (b) b.click(); else throw new Error('немає розділу ' + x); }, n); await t.p.waitForTimeout(900); };
  if (role === 'керівник') { await nav('debts'); const x = await t.p.evaluate(() => ({ t: document.querySelector('#dbTiles').innerText, p: [...document.querySelectorAll('#dbList .pill')].filter(e => /рахунок ще не виставлено/.test(e.textContent)).map(e => e.className) }));
    ok(/рахунок ще не виставлено/i.test(x.t) && x.p.length && !x.p.some(c => /bad/.test(c)), 'борги: окрема плитка й рядок без червоного', x); await t.shot('борги-1');
    { const sum = (await t.p.textContent('#dbTiles [data-dbinv] b')).replace(/\D/g, ''); await t.p.click('#dbTiles [data-dbinv]'); await t.p.waitForTimeout(900); const l = await t.p.innerText('#inv'); ok(l.replace(/[\s\u00a0]/g, '').includes(sum + '€') && !/1202-100/.test(l), 'борги: плитка відкриває ті самі рейси на ту саму суму', [sum, l.slice(0, 700)]); await t.shot('борги-5-до-виставлення'); }
    await nav('Клієнти'); await t.shot('борги-2-клієнти'); await nav('home'); await t.shot('борги-3-головна'); }
  else { await nav('Клієнти'); await t.p.evaluate(() => { const b = document.querySelector('[data-c2f="all"]'); if (b) b.click(); }); await t.p.waitForTimeout(300); await t.shot('борги-4-логіст'); }
  await t.close(); }

/* 4. «Виїзди»: «Інше в документах» */
{ const src = await readFile(join(root, 'app.js'), 'utf8'); const t = await open('бухгалтер', 1536, 730, d => { if (d.action === 'trv.list') { const r = cp(FX.roles['бухгалтер']['trv.list']); [...(r.exits || []), ...(r.trips2 || [])].forEach(e => { const ov = { cross: '0:out=2026-12-02', adv: 'x', city: 'Львів' }; e.saved = Object.assign({ no: '', gen: '', done: false }, e.saved, { ov }); e.ov = ov; }); return r; } });
  await t.p.evaluate(() => document.querySelector('[data-nav="trv"]').click()); await t.p.waitForTimeout(1200);
  await t.p.evaluate(() => { const b = [...document.querySelectorAll('#trv button')].find(x => /Оформити|Чернетки/.test(x.textContent)); if (b) b.click(); }); await t.p.waitForTimeout(400);
  if (!await t.p.$('#tvOvB')) { await t.p.evaluate(() => { const e = document.querySelector('#trv [data-tv], #trv [data-tvid], #trv [data-id]'); if (e) e.click(); }); await t.p.waitForTimeout(400); }
  if (await t.p.$('#tvOvB')) { await t.p.click('#tvOvB'); await t.p.waitForSelector('#af_norm'); await t.p.fill('#af_norm', '0.31'); await t.p.click('.ask-wrap [data-a="1"]'); await t.p.waitForTimeout(500); const s = t.calls.find(c => c.action === 'trv.save'); ok(s && s.ov.norm === '0.31' && s.ov.cross === '0:out=2026-12-02' && s.ov.adv === 'x', 'виїзд: дати кордону лишились', s && s.ov); }
  else ok(false, 'виїзд: кнопки «Інше в документах» не знайдено'); await t.close(); }
/* 6. Той самий № рахунку в іншого рейсу (п. 11): перепитати, не заборонити */
if (!process.env.ONLY || /6/.test(process.env.ONLY)) for (const [w, h, th] of some) {
  let other = false; const I = cp(FX.roles['бухгалтер'].inv), T = I.todo.find(x => x.id === '1606-100'); T.files = [{ name: 'Рахунок 900 і акт 900 від ' + T.day.split('-').reverse().join('.') + '.pdf', id: 'f1' }]; delete T.check;
  const same = d => ({ ok: false, code: 'same', error: '№ ' + d.num + ' уже записано за рейсом 1202-100', current: { id: d.tripId, num: d.num, date: d.date, client: T.client, n: 1, trips: [{ id: '1202-100', client: other === true ? 'ТОВ «Інша»' : T.client, date: other === 'd' ? '2026-12-01' : d.date, route: 'Київ → Вроцлав' }] } });
  const t = await open('бухгалтер', w, h, d => d.action === 'list' && d.sheet === 'Рейси' && d.filter && d.filter['Рейс ID'] ? (x => Object.assign(cp(x), { rows: x.rows.filter(r => r['Рейс ID'] === d.filter['Рейс ID']) }))(FX.roles['бухгалтер']['list:Рейси']) : d.action === 'tripdoc' ? (r => { r.tiles.items.find(x => x.k === 'invacc').act = { a: 'accNo', l: 'Вписати №', sum: 1000, cur: 'EUR', day: '2026-12-19' }; if (r.trip) r.trip.id = d.tripId; return r; })(cp(FX.roles['бухгалтер']['tripdoc:1101-101'])) : d.action === 'inv' ? cp(I) : d.action === 'inv.mark' ? (d.dup === 'ask' && !d.undo && d.num === '900' ? same(d) : { ok: true, id: d.tripId, num: d.num }) : undefined, th);
  const marks = () => t.calls.filter(c => c.action === 'inv.mark'), ask = '.ask-wrap .askq', pick = async () => { await t.p.evaluate(() => { const e = document.querySelector('[data-bz="1606-100"]'), d = e.closest('details'); if (d) d.open = true; e.click(); }); await t.p.waitForTimeout(250); if (!await t.p.isVisible('#bzNo') && await t.p.$('#bzManOn')) await t.p.click('#bzManOn'); };
  await pick(); await t.p.click('#bzDone'); await t.p.waitForSelector(ask); ok(/№ 900 уже є в іншого рейсу/.test(await t.p.innerText(ask)) && /1202-100/.test(await t.p.innerText(ask)) && await t.p.evaluate(() => document.querySelector('#busy').hidden), 'той самий №: питаємо, видно рейс', await t.p.innerText(ask)); await t.shot('номер-1-той-самий-клієнт');
  await t.p.waitForTimeout(450); await t.p.click(ask + ' [data-a="0"]'); await t.p.waitForTimeout(400); ok(marks().length === 1 && !t.calls.some(c => c.action === 'save') && await t.p.evaluate(() => document.activeElement.id === 'bzNo' && document.querySelector('#busy').hidden), '«Виправити №»: нічого не записано, курсор у №', marks());
  other = 'd'; await t.p.click('#bzDone'); await t.p.waitForSelector(ask); ok(/Але дата там/.test(await t.p.innerText(ask)), 'той самий клієнт, інша дата: кажемо', await t.p.innerText(ask)); await t.shot('номер-5-інша-дата'); await t.p.waitForTimeout(450); await t.p.click(ask + ' [data-a="0"]'); await t.p.waitForTimeout(300);
  other = true; await t.p.click('#bzDone'); await t.p.waitForSelector(ask); ok(/Клієнт там: ТОВ.«Інша», а в рейсу 1606-100/.test(await t.p.innerText(ask)), 'інший клієнт: кажемо'); await t.shot('номер-2-інший-клієнт');
  await t.p.click(ask + ' [data-a="1"]'); await t.p.waitForTimeout(700); ok(marks().slice(-1)[0].dup === 'ok' && marks().length === 4, '«Записати»: один рахунок на кілька рейсів записано', marks());
  await t.p.evaluate(() => { location.hash = '#inv'; }); await t.p.waitForSelector('[data-imark]', { state: 'attached', timeout: 6000 }).catch(() => {});
  if (await t.p.$('[data-imark]')) { const n = marks().length; await t.p.evaluate(() => document.querySelector('[data-imark]').click()); await t.p.waitForSelector('#af_num'); await t.p.fill('#af_num', '900'); await t.p.click('.ask-wrap [data-a="1"]'); await t.p.waitForSelector(ask); ok(await t.p.evaluate(() => !document.querySelector('#toast') || document.querySelector('#toast').hidden) && !await t.p.$('.bg-gone'), '«До виставлення»: питаємо без «Не збереглося», рядок на місці'); await t.shot('номер-3-список');
    await t.p.waitForTimeout(450); await t.p.click(ask + ' [data-a="0"]'); await t.p.waitForSelector('#af_num'); ok(await t.p.inputValue('#af_num') === '900', '«Виправити №»: вікно знову з уписаним'); await t.p.fill('#af_num', '901'); await t.p.click('.ask-wrap [data-a="1"]'); await t.p.waitForTimeout(600); ok(marks().length === n + 2 && marks().slice(-1)[0].num === '901', 'виправлений № записано', marks().slice(-2)); }
  else ok(false, '«До виставлення»: кнопки «Позначити» не знайдено');
  await t.p.evaluate(() => { document.querySelector('[data-itrip]').click(); }); await t.p.waitForFunction(() => [...document.querySelectorAll('button')].some(b => b.offsetParent && b.textContent.trim() === 'Вписати №'), null, { timeout: 8000 });
  { const n = marks().length; await t.p.evaluate(() => [...document.querySelectorAll('button')].find(b => b.offsetParent && b.textContent.trim() === 'Вписати №').click()); await t.p.waitForSelector('#af_n'); await t.p.fill('#af_n', '900'); await t.p.click('.ask-wrap [data-a="1"]'); await t.p.waitForSelector(ask); await t.shot('номер-4-картка-рейсу'); ok((await t.p.textContent('#trip')).includes('Рейс ' + marks().slice(-1)[0].tripId) && marks().slice(-1)[0].tripId !== '1101-100', 'картка рейсу: № іде саме цьому рейсу', [marks().slice(-1)[0], (await t.p.textContent('#trip')).slice(0, 80)]);
    await t.p.waitForTimeout(450); await t.p.click(ask + ' [data-a="0"]'); await t.p.waitForSelector('#af_n'); ok(await t.p.inputValue('#af_n') === '900' && /ще не записано/.test(await t.p.innerText('.ask-wrap')), 'картка рейсу: «Виправити №» повертає у вікно'); await t.p.click('.ask-wrap [data-a="1"]'); await t.p.waitForSelector(ask); await t.p.waitForTimeout(450); await t.p.click(ask + ' [data-a="1"]'); await t.p.waitForTimeout(700); ok(marks().length === n + 3 && marks().slice(-1)[0].dup === 'ok', 'картка рейсу: підтвердили — записано', marks().slice(-3)); }
  await t.close();
}
await browser.close(); srv.close(); console.log(bad ? '\n✗ вад: ' + bad : '\nусе гаразд'); process.exit(bad ? 1 : 0);
