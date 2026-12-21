#!/usr/bin/env node
// З-070: вкладки не «збираються наново». На штучному сервері (вигадані дані) перевіряє, скільки разів вкладка качає дані,
// чи після запису береться свіже, чи виходу не переживають копії. Запуск: node harness/speed.mjs (OUT=тека — ще й знімки).
import { chromium } from 'playwright';
import { createServer } from 'node:http'; import { readFile, mkdir } from 'node:fs/promises'; import { join, extname, dirname } from 'node:path'; import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), FX = JSON.parse(await readFile(join(root, 'harness/fixtures.json'), 'utf8')), OUT = process.env.OUT || '';
if (OUT) await mkdir(OUT, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const srv = await new Promise(res => { const s = createServer(async (q, r) => { const p = decodeURIComponent(q.url.split('?')[0]); try { const b = await readFile(join(root, p === '/' ? 'index.html' : p.slice(1))); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'text/html' }); r.end(b); } catch { r.writeHead(404); r.end(); } }).listen(0, '127.0.0.1', () => res({ url: 'http://127.0.0.1:' + s.address().port, close: () => s.close() })); });
let bad = 0; const ok = (c, t) => { console.log((c ? '✓ ' : '✗ ') + t); if (!c) bad++; };
const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
async function start(role) {
  const R = FX.roles[role], S = { calls: [], bump: 0, delay: 0, errs: [] };
  const answer = d => { if (d.action === 'login.code' || d.action === 'me') return Object.assign({ token: 'mock' }, R.me); if (d.action === 'batch') return { ok: true, results: (d.calls || []).map(answer) };
    const key = d.action === 'list' ? 'list:' + d.sheet : d.action; let r = R[key] || (d.action === 'list' ? { ok: true, columns: [], rows: [] } : { ok: true });
    if (key === 'list:Рейси' && S.bump) { r = JSON.parse(JSON.stringify(r)); r.rows.slice(-4).forEach(x => { x['Куди'] = 'Змінено ' + S.bump; }); }
    return S.edit ? S.edit(r) : r; };
  const ctx = await b.newContext({ viewport: { width: 1536, height: 730 }, deviceScaleFactor: OUT ? 2 : 1, serviceWorkers: 'block' });
  await ctx.route(/script\.google\.com/, async route => { let d = {}; try { d = JSON.parse(route.request().postData() || '{}'); } catch (e) {} S.calls.push(d.action === 'list' ? 'list:' + d.sheet : d.action); const a = answer(d); if (S.lose === d.action) return route.abort().catch(() => {}); if (S.delay && (!S.delayKey || S.calls[S.calls.length - 1] === S.delayKey)) await new Promise(r => setTimeout(r, S.delay)); route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(a) }).catch(() => {}); });
  await ctx.addInitScript(() => { delete Navigator.prototype.serviceWorker; }); const page = S.page = await ctx.newPage(); page.on('pageerror', e => S.errs.push(e.message)); await page.clock.install({ time: new Date(FX.today + 'T10:00:00') });
  await page.goto(srv.url + '/'); await page.fill('#code', '1234567890'); await page.press('#code', 'Enter'); await page.waitForFunction(() => !!document.body.dataset.role);
  await page.waitForTimeout(900); for (const t of ['Пропустити', 'Зрозуміло']) { const l = page.getByRole('button', { name: t }); if (await l.count()) await l.first().click().catch(() => {}); }
  S.n = k => S.calls.filter(c => c === k).length;
  S.go = async h => { await page.evaluate(h => { location.hash = h; }, h); await page.waitForTimeout(900); };
  S.shc = () => page.evaluate(() => new Promise(done => { const q = indexedDB.open('lcorp'); q.onsuccess = () => { const t = q.result.transaction('kv').objectStore('kv').getAllKeys(); t.onsuccess = () => done(t.result.map(String).filter(k => /^shc/.test(k))); }; }));
  S.txt = async s => (await page.textContent(s) || '').trim();
  S.shot = async n => { if (OUT) await page.screenshot({ path: join(OUT, n + '.png') }); };
  S.end = () => ctx.close();
  return S;
}
const TRIPS = '#sheet/' + encodeURIComponent('Рейси');
for (const role of (process.env.ROLES || 'керівник,логіст').split(',')) {
  console.log('— ' + role); const S = await start(role), p = S.page;
  for (const [name, hash, key, line] of [['Рейси', TRIPS, 'list:Рейси', '#viewFresh'], ['Кругорейси', '#circ', 'circles.boss', '#crFresh'], ['Парк', '#park', 'park', '#pkFresh'], ['Водії', '#drivers', 'park', '#pkFresh']]) {
    await S.go(hash); await S.go('#home'); const c = S.n(key); await S.go(hash);
    ok(S.n(key) === c, name + ': повторне відкриття без запиту'); ok(/оновлено щойно/.test(await S.txt(line)), name + ': видно свіжість — ' + await S.txt(line));
  }
  await p.clock.runFor(90000); await p.waitForTimeout(300); ok(/1 хв тому|2 хв тому/.test(await S.txt('#pkFresh')), 'вік іде сам: ' + await S.txt('#pkFresh'));
  await S.go(TRIPS); await S.go('#home'); await p.clock.runFor(200000); const c1 = S.n('list:Рейси'); S.delay = 700; S.bump = 1;
  await p.evaluate(h => { location.hash = h; }, TRIPS); await p.waitForTimeout(400);
  ok(await p.locator('#view [data-tbid], #view [data-trid], #view [data-rid]').count() > 3 && /оновлюю…/.test(await S.txt('#viewFresh')), 'старша за 3 хв: рядки вже на екрані, ' + await S.txt('#viewFresh'));
  await S.shot('рейси-оновлює-' + role);
  await p.waitForTimeout(700); ok(S.n('list:Рейси') === c1 + 1 && /змінились 4 рейси/.test(await S.txt('#viewFresh')), 'один запит, ' + await S.txt('#viewFresh')); ok(await p.locator('.row-upd').count() > 0, 'змінені рядки підсвічено'); await S.shot('рейси-підсвітка-' + role); S.delay = 0;
  S.bump = 2; await p.click('#viewFresh .fr-again'); await p.waitForTimeout(600); ok(S.n('list:Рейси') === c1 + 2 && /змінились 4 рейси/.test(await S.txt('#viewFresh')), '↻ — один запит');
  await p.click('#viewFresh .fr-ch'); await p.waitForTimeout(150); ok(await p.evaluate(() => [...document.querySelectorAll('.row-upd')].some(e => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; })), 'натиск на «змінились» показує змінений рядок'); await S.shot('рейси-натиск-' + role); { const nx = p.locator('#toast .btn'), t1 = await p.textContent('#toast'); await nx.click(); await p.waitForTimeout(150); ok(/Зміна 1 з \d/.test(t1) && /Зміна 2 з \d/.test(await p.textContent('#toast')) && await p.evaluate(() => [...document.querySelectorAll('.row-upd')].some(e => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; })), '«Наступна ›» веде до другої зміни'); await p.click('#toast .toast-x'); await p.evaluate(() => window.scrollTo(0, 0)); }
  await p.click('#viewFresh .fr-again'); await p.waitForTimeout(500); ok(/без змін/.test(await S.txt('#viewFresh')), '↻ без змін: ' + await S.txt('#viewFresh'));
  await p.click('#viewFresh .fr-again'); await p.waitForTimeout(400); S.bump = 3; await p.click('#viewFresh .fr-again'); await p.waitForTimeout(500); const q = p.locator('#search'); await q.fill('zzzz'); await p.waitForTimeout(500); ok(!/видно/.test(await S.txt('#viewFresh')), 'пошук: «видно» перераховано — ' + await S.txt('#viewFresh')); await p.click('#viewFresh .fr-ch'); await p.waitForTimeout(150); ok(/сховав пошук/.test(await p.textContent('body')), 'натиск поза фільтром пояснює, де рядки'); await q.fill('');
  await S.go('#circ'); const cid = FX.roles[role]['circles.boss'].circles.slice(-1)[0].id; S.edit = r => { if (r && r.circles) { r = JSON.parse(JSON.stringify(r)); r.circles.slice(-1)[0].start = '2026-01-01'; } return r; }; await p.click('#crFresh .fr-again'); await p.waitForTimeout(500); ok(/змінився 1 кругорейс/.test(await S.txt('#crFresh')), 'Кругорейси: ' + await S.txt('#crFresh')); await p.click('#crFresh .fr-ch'); await p.waitForTimeout(150); ok(await p.locator('.row-upd[data-crid="' + cid + '"]').count() === 1, 'натиск розгортає згорнуту групу й показує кругорейс');
  // коло 3: перехід посеред оновлення й повернення не лишають «оновлюю…»
  const idle = async s => !/оновлюю/.test(await S.txt(s)) && await p.getAttribute(s + " .fr-again", "aria-disabled") === "false";
  await S.go('#park'); const cP = S.n('park'), items = await p.locator('#pkList > *').count();
  await p.click('#pkFresh .fr-again'); ok(await p.locator('#pkList > *').count() === items && !(await p.locator('#pkList .sk').count()), 'Парк: ↻ не стирає список'); await p.waitForTimeout(500); ok(S.n('park') === cP + 1, 'Парк: ↻ — один запит');
  if (role !== 'механік') {
    await S.go('#home'); await p.clock.runFor(200000); S.delay = 1200; await p.evaluate(() => { location.hash = '#park'; }); await p.waitForTimeout(200); await S.go('#docs'); await p.waitForTimeout(700); S.delay = 0; await S.go('#park'); ok(await idle('#pkFresh'), 'Парк → Документи → Парк посеред оновлення: ' + await S.txt('#pkFresh'));
    await S.go('#home'); await p.clock.runFor(200000); S.bump = 9; S.delay = 2000; await p.evaluate(h => { location.hash = h; }, TRIPS); await p.waitForTimeout(500);
    const full = p.locator('#view [data-tbfull]').first(); if (!(await full.isVisible().catch(() => false))) await p.locator('#view [data-tbid]').first().click(); await full.click(); await p.waitForTimeout(300); S.delay = 0; await p.waitForTimeout(2400); await p.locator('#tripBack').click(); await p.waitForTimeout(400);
    ok(await p.locator('#view').isVisible() && await idle('#viewFresh'), 'Рейси → картка → Назад посеред оновлення: ' + await S.txt('#viewFresh'));
    await p.locator('#search').fill('Змінено 9'); await p.waitForTimeout(300); ok(await p.locator('#view [data-tbid]').count() + await p.locator('#view [data-tbgrp]').count() > 0, 'після «Назад» — свіжі рейси'); await p.locator('#search').fill('');
  }
  if (role === 'керівник') {   // справжній запис через програму («Доручити логісту») → усі вкладки при відкритті беруть свіже
    await S.go('#circ'); await S.go(TRIPS); const c = ['list:Рейси', 'park', 'circles.boss'].map(S.n); await S.go('#circ');
    const as = p.locator('[data-crasg]:not([disabled])').first(); if (!(await as.isVisible().catch(() => false))) await p.locator('[data-crid]').first().click(); await as.click(); await p.locator('.ask-wrap textarea, .ask-wrap input').first().fill('перевірка'); await p.locator('.ask-wrap [data-a="1"]').click(); await p.waitForTimeout(500);
    ok(S.n('note.save') === 1, 'запис пішов на сервер'); for (const h of [TRIPS, '#park', '#circ']) await S.go(h);
    ok(['list:Рейси', 'park', 'circles.boss'].every((k, i) => S.n(k) > c[i]), 'після запису вкладки беруть свіже');
    // той самий запис: під час читання; з утраченою відповіддю; F5 одразу після запису
    const write = async () => { await S.go('#circ'); if (!(await as.isVisible().catch(() => false))) await p.locator('[data-crid]').first().click(); await as.click(); await p.locator('.ask-wrap input').first().fill('перевірка'); await p.locator('.ask-wrap [data-a="1"]').click(); await p.waitForTimeout(300); };
    await p.clock.runFor(200000); S.delayKey = 'list:Рейси'; S.delay = 2600; await S.go(TRIPS); await write(); let k = S.n('list:Рейси'); await S.go(TRIPS); ok(S.n('list:Рейси') === k + 1, 'запис під час читання: нове відкриття — новий запит'); S.delay = 0; S.delayKey = ''; await p.waitForTimeout(1500);
    S.lose = 'note.save'; await write(); S.lose = ''; await p.keyboard.press('Escape'); k = S.n('list:Рейси'); await S.go(TRIPS); ok(S.n('list:Рейси') === k + 1, 'відповідь на запис загубилась: беремо свіже');
    await write(); await p.reload(); await p.waitForFunction(() => !!document.body.dataset.role); await p.waitForTimeout(900); k = S.n('list:Рейси'); await S.go(TRIPS); ok(S.n('list:Рейси') === k + 1, 'F5 одразу після запису: беремо свіже');
  }
  ok(S.errs.length === 0, 'помилок JS немає' + S.errs.join('; ')); ok((await S.shc()).length > 3, 'копії лежать окремо по таблицях');
  if (OUT) for (const [w, h, th] of [[1536, 730, 'light'], [1280, 600, 'dark'], [390, 844, 'light'], [390, 844, 'dark']]) { await p.setViewportSize({ width: w, height: h }); await p.evaluate(t => { document.documentElement.dataset.theme = t; }, th); for (const [n, x] of [['рейси', TRIPS], ['кругорейси', '#circ'], ['парк', '#park'], ['водії', '#drivers']]) { await S.go(x); await S.shot(n + '-' + role + '-' + w + '-' + th); } }
  // вихід: на пристрої не лишається жодної копії
  await p.setViewportSize({ width: 1536, height: 730 }); await p.evaluate(() => localStorage.setItem('kv_shcv|x', '1')); const lo = p.locator('#logout, [data-logout]').first(); if (!(await lo.isVisible().catch(() => false))) await p.evaluate(() => { const e = document.querySelector('#logout, [data-logout]'); e && e.click(); }); else await lo.click();
  await p.waitForTimeout(500); const yes = p.locator('.ask-wrap [data-a="1"]'); if (await yes.count()) await yes.first().click(); await p.locator('#code').waitFor({ timeout: 8000 }).catch(() => {}); await p.waitForTimeout(500);
  ok(await p.locator('#code').isVisible() && !(await S.shc()).length && !(await p.evaluate(() => localStorage.getItem('kv_shcv|x'))), 'після виходу копій немає');
  await S.end();
}
srv.close(); await b.close(); console.log(bad ? '✗ не пройшло: ' + bad : '✓ усе гаразд'); process.exit(bad ? 1 : 0);
