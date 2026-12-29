#!/usr/bin/env node
// 29.12 (З-138, пакет 4): «Доручити» доходить до логіста, поломки в механіка першими, дивний пробіг у ТО перепитуємо. Вигадані дані.
// CHROME=/usr/bin/google-chrome node harness/tell.mjs [папка для знімків]; ONLY=слово — лише ці сценарії
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), out = process.argv[2] || join(root, 'harness', 'out');
const FX = await readFile(process.env.FIX || join(root, 'harness', 'fixtures.json'), 'utf8');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = createServer(async (q, r) => { const p = decodeURIComponent(q.url.split('?')[0]); try { const b = await readFile(join(root, p === '/' ? 'index.html' : p.slice(1))); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'text/html' }); r.end(b); } catch { r.writeHead(404); r.end(); } });
await new Promise(r => srv.listen(0, '127.0.0.1', r)); await mkdir(out, { recursive: true });
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}); let bad = 0;
async function run(name, role, w, h, theme, prep, body) {
  if (process.env.ONLY && !name.includes(process.env.ONLY)) return;
  const R = JSON.parse(FX).roles[role], S = { log: [], on: {} }; prep && prep(R, S);
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' });
  await ctx.addInitScript(([t, np]) => { try { localStorage.setItem('theme', t); const o = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return /^news|^tour|^navhint/i.test(k) ? '1' : o.call(this, k); }; if (np) { Object.defineProperty(Notification, 'permission', { get: () => 'default' }); localStorage.setItem('pushKey', 'x'); } } catch (e) {} }, [theme, S.np]);
  const ans = d => { if (d.action === 'login.code' || d.action === 'me') return Object.assign({ token: 'mock' }, R.me); if (d.action === 'batch') return { ok: true, results: d.calls.map(ans) }; S.log.push(d); if (S.on[d.action]) return S.on[d.action](d);
    return R[d.action === 'list' ? 'list:' + d.sheet : d.action] || (d.action === 'list' ? { ok: true, rows: [] } : { ok: true }); };
  await ctx.route(/script\.google\.com/, rt => { let d = {}; try { d = JSON.parse(rt.request().postData() || '{}'); } catch (e) {} rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(ans(d)) }); });
  const p = await ctx.newPage(), E = []; p.on('pageerror', e => E.push(e.message)); const ok = (c, m) => { if (!c) E.push(m); };
  await p.goto('http://127.0.0.1:' + srv.address().port + '/', { waitUntil: 'domcontentloaded' }); await p.fill('#code', '1234567890'); await p.press('#code', 'Enter'); await p.waitForFunction(() => !!document.body.dataset.role); await p.waitForTimeout(1800);
  const shot = async k => { const o = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); ok(o <= 0, k + ': вбік ' + o); await p.screenshot({ path: join(out, [name, k, w, theme].filter(Boolean).join('-') + '.png') }); };
  try { await body(p, ok, S, shot, R); } catch (e) { E.push(e.message.split('\n')[0]); await shot('збій').catch(() => {}); }
  console.log((E.length ? '✗ ' : '✓ ') + [name, role, w, theme].join(' · '), E.join('; ')); bad += E.length; await ctx.close();
}
const toast = p => p.evaluate(() => (document.querySelector('#toast') || {}).textContent || '');
const told = (T, d) => ({ ok: true, dd: '29.12', by: 'Тест Керівник', told: T });
/* керівник */
for (const [w, h, th] of [[1280, 600, 'light'], [1536, 730, 'dark'], [390, 844, 'light']]) await run('доручити', 'керівник', w, h, th, (R, S) => { S.on['boss.assign'] = () => told([{ name: 'Тест Логіст', n: 1, sent: 1 }]); S.on['boss.assignAll'] = () => told([{ name: 'Тест Логіст', n: 2, sent: 1 }, { name: 'Другий Логіст', n: 1, off: true }]); }, async (p, ok, S, shot) => {
  const g = await p.evaluate(() => [...document.querySelectorAll('#k3Need .k3-gb')].find(b => /усі/.test(b.textContent)) && [...document.querySelectorAll('#k3Need .k3-gb')].findIndex(b => /усі/.test(b.textContent))); await p.locator('#k3Need .k3-rt[data-k3g]').nth(g || 0).click(); await p.waitForTimeout(300);
  await p.locator('#k3Need [data-k3as]').first().click(); await p.waitForTimeout(300); const t = await p.textContent('.ask-wrap'); ok(/Отрима/.test(t) && !/Журнал/.test(t), 'вікно каже, хто отримає'); await shot('вікно');
  await p.fill('#af_t', 'Подзвони водієві й дізнайся, чи їде'); await p.click('.ask-wrap [data-a="1"]'); await p.waitForTimeout(500); const q = S.log.find(x => x.action === 'boss.assign'); ok(q && q.items.length === 1 && q.items[0].key === q.key && q.items[0].t, 'серверу — справа з логістом'); ok(/Доручено: Тест Логіст\. Сповіщення надіслано/.test(await toast(p)), 'тост: ' + await toast(p)); await shot('записано');
  if (await p.locator('#k3Need [data-k3ga]').count()) { await p.locator('#k3Need [data-k3ga]').first().click(); await p.fill('#af_t', 'Розберіть сьогодні'); await p.click('.ask-wrap [data-a="1"]'); await p.waitForTimeout(500); ok(/Без сповіщень на телефоні: Другий Логіст/.test(await toast(p)), 'тост групи: ' + await toast(p)); await shot('група'); } else ok(false, 'немає кнопки групи'); });
await run('доручити-збій', 'керівник', 1280, 600, 'light', (R, S) => { S.on['boss.assign'] = () => ({ ok: false, error: 'Немає доступу', code: 'forbidden' }); }, async (p, ok) => { await p.locator('#k3Need .k3-rt[data-k3g]').nth(1).click(); await p.waitForTimeout(300); const n = await p.locator('#k3Need .k3-as').count(); if (!await p.locator('#k3Need [data-k3as]').count()) return; await p.locator('#k3Need [data-k3as]').first().click(); await p.fill('#af_t', 'х'); await p.click('.ask-wrap [data-a="1"]'); await p.waitForTimeout(500); ok(/Не збереглося/.test(await toast(p)) && await p.locator('#k3Need .k3-as').count() === n, 'збій: без «✔» і позначки'); });
/* логіст */
const ask = (id, t, o) => Object.assign({ id, kind: 'календар', type: 'завдання', truck: '1101', text: t, from: '2026-12-29', to: '', author: 'Тест Керівник', mine: false, asg: true, ask: true, done: false, seenBy: 'Тест Логіст + керівник', trip: '' }, o);
const asks = L => R => { const h = R['home.v2']; h.calEvents = (h.calEvents || []).concat(L); h.calAsk = L.length; const d = h.week.find(x => x.today); d.items = L.map(n => ({ k: 'task', id: n.id, t: n.text.slice(0, 59) + '…', full: 'завдання: ' + n.text, truck: n.truck, ask: true })).concat(d.items); };
const A1 = ask('A1', 'Подзвони водієві й дізнайся, чи їде. 1101: 2 простріли треку в Польщі');
for (const [w, h, th] of [[1536, 730, 'light'], [1536, 730, 'dark'], [390, 844, 'light']]) await run('логіст-одне', 'логіст', w, h, th, asks([A1]), async (p, ok, S, shot) => { const b = p.locator('#l2Sum .l2-ask'); ok(await b.count() === 1 && /Доручення від керівника/.test(await b.textContent()), 'рядок «Доручення від керівника»'); await shot(''); await b.click(); await p.waitForTimeout(300); const t = await p.textContent('.ask-wrap'); ok(/простріли/.test(t) && /Машина 1101/.test(t) && /Зроблено/.test(t) && !/Відкрити рейс/.test(t), 'вікно доручення'); await shot('вікно'); await p.click('[data-cf="chk"]'); await p.waitForTimeout(300); ok(S.log.some(x => x.action === 'note.check' && x.done), '«Зроблено» йде на сервер'); });
await run('логіст-три', 'логіст', 1536, 730, 'light', asks([A1, ask('A2', 'Онови паспорт водія до п\'ятниці. Водій Перший: паспорт спливає'), ask('A3', 'Передай рейс у бухгалтерію', { trip: '1101-100' })]), async (p, ok, S, shot) => { const b = p.locator('#l2Sum .l2-ask'); ok(/3 доручення/.test(await b.textContent()), 'лічильник'); await b.click(); await p.waitForTimeout(300); ok(await p.evaluate(() => document.activeElement.classList.contains('cask')), 'фокус на доручення'); await shot('календар'); });
/* механік */
for (const [w, h, th] of [[1280, 600, 'light'], [1536, 730, 'dark'], [390, 844, 'light'], [390, 844, 'dark']]) await run('механік', 'механік', w, h, th, (R, S) => { S.np = true; }, async (p, ok, S, shot) => { await shot('');
  const o = await p.evaluate(() => [...document.querySelectorAll('#mechBox h2')].map(x => x.textContent.trim())); ok(/Поломки/.test(o[0]), 'першими — ' + o.join(', ')); ok(await p.locator('.mech-brk [data-pushon]').count() === 1, 'кнопка сповіщень'); if (w >= 1200) ok(await p.evaluate(() => document.documentElement.scrollHeight - innerHeight) <= 0, 'головна гортається');
  await p.evaluate(() => { location.hash = '#board'; }); await p.waitForTimeout(1500); ok(await p.locator('#board [data-bpick]:visible').count() === 0 && !/Підібрати/.test(await p.locator('#board').innerText()), 'Дошка: «Підібрати» в механіка'); await shot('дошка'); });
await run('механік-порожньо', 'механік', 1280, 600, 'light', R => { R.park.brk = []; }, async (p, ok, S, shot) => shot(''));
await run('логіст-дошка', 'логіст', 1536, 730, 'light', null, async (p, ok) => { await p.evaluate(() => { location.hash = '#board'; }); await p.waitForTimeout(1500); ok(await p.locator('#board [data-bpick]').count() > 0, 'у логіста «Підібрати» лишилось'); });
/* дивний пробіг */
const ODD = { ok: false, code: 'odd', error: 'Ви вписали 7 013 000 км, а на спідометрі машини 27.12 було 701 200 км.' };
for (const [w, h] of [[1280, 600], [390, 844]]) await run('пробіг', 'механік', w, h, 'light', (R, S) => { S.on['svc.add'] = d => d.sure ? { ok: true, svc: null } : ODD; }, async (p, ok, S, shot) => { const b = p.locator('#mechBox [data-svc]').first(); await b.click(); await p.fill('#af_km', '7013000'); await p.fill('#af_what', 'ТО-2'); await p.click('.ask-wrap [data-a="1"]'); await p.waitForTimeout(500); ok(/Перевірте спідометр/.test(await p.textContent('.askq')), 'питання'); await shot('питання');
  await p.click('.askq [data-a="0"]'); await p.waitForTimeout(300); ok(await p.inputValue('#af_km') === '7013000', '«Виправити» — форма з тим, що ввели'); await p.click('.ask-wrap [data-a="1"]'); await p.waitForTimeout(400); await p.click('.askq [data-a="1"]'); await p.waitForTimeout(400); ok(/ТО внесено/.test(await toast(p)) && S.log.filter(x => x.action === 'svc.add' && x.sure).length === 1, 'підтвердили — записано'); });
await browser.close(); srv.close(); process.exit(bad ? 1 : 0);
