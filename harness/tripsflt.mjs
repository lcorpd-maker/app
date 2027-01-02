// «Рейси» на спільному фільтрі (З-134): те саме, що було до переходу, — свої машини логіста, збережені відбори старої версії, панель, фокус.
// CHROME=… node harness/tripsflt.mjs [тека]
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), out = process.argv[2] || join(root, 'harness/out/tripsflt');
await mkdir(out, { recursive: true });
const FX = JSON.parse(await readFile(process.env.FX || join(root, 'harness/fixtures.json'), 'utf8')), now = new Date(FX.today + 'T09:00:00Z');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };
const srv = createServer(async (q, r) => { const p = decodeURIComponent(q.url.split('?')[0]);
  try { const b = await readFile(join(root, p === '/' ? 'index.html' : p.slice(1))); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'text/html' }); r.end(b); } catch { r.writeHead(404); r.end(); } });
await new Promise(r => srv.listen(0, '127.0.0.1', r));
const url = 'http://127.0.0.1:' + srv.address().port, br = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
let bad = 0; const ok = (c, m, x) => { if (!c) { bad++; console.log('✗ ' + m, x === undefined ? '' : JSON.stringify(x).slice(0, 400)); } else console.log('✓ ' + m); };

async function open(role, s, patch, ls) {
  const [wh, theme] = s.split(':'), [w, h] = wh.split('x').map(Number), R = FX.roles[role], ctx = await br.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block', timezoneId: 'Europe/Kyiv' });
  await ctx.addInitScript(([t, ls]) => { localStorage.setItem('theme', t); if (!localStorage.getItem('_ls')) { localStorage.setItem('_ls', '1'); Object.keys(ls).forEach(k => localStorage.setItem(k, ls[k])); } localStorage.setItem('navhint_v47', '1'); ['логіст', 'керівник', 'бухгалтер'].forEach(r => { localStorage.setItem('tour1_' + r, '1'); localStorage.setItem('tour2_' + r, '1'); });
    const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return /^news/i.test(k) ? '1' : g.call(this, k); }; }, [theme, ls || {}]);
  const calls = [], ans = d => { calls.push(d); const z = patch && patch(d, R); if (z) return z;
    if (d.action === 'login.code' || d.action === 'me') return Object.assign({ token: 'mock' }, R.me);
    if (d.action === 'batch') return { ok: true, results: (d.calls || []).map(ans) };
    return R[d.action === 'list' ? 'list:' + d.sheet : d.action] || (d.action === 'list' ? { ok: true, rows: [] } : { ok: true }); };
  await ctx.route(/script\.google\.com|api\.lcorp/, r => { let d = {}; try { d = JSON.parse(r.request().postData() || '{}'); } catch { d = {}; } r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(ans(d)) }); });
  const p = await ctx.newPage(); p.setDefaultTimeout(10000); p.on('pageerror', e => ok(false, role + ' ' + s + ': ' + e.message));
  await p.clock.install({ time: now }); await p.clock.resume();
  await p.goto(url + '/', { waitUntil: 'domcontentloaded' });
  await p.waitForSelector('#code', { state: 'visible' }); await p.fill('#code', '1234567890'); await p.press('#code', 'Enter');
  await p.waitForFunction(() => !!document.body.dataset.role, null, { timeout: 15000 }); await p.waitForTimeout(500);
  return { p, ctx, calls, shot: n => p.screenshot({ path: join(out, role + '-' + s.replace(':', '-') + '-' + n + '.png') }), side: () => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth) };
}


for (const [role, s] of [['логіст', '1536x730:light'], ['керівник', '1280x600:dark'], ['логіст', '390x844:light']]) {
  const n = role + ' ' + s + ': ', me = FX.roles[role].me, login = String((me.me || me).login || ''), T = FX.roles[role]['list:Рейси'], own = (T.boss || {}).me || '', truck = String(T.rows.find(r => /^\d{3,4}$/.test(String(r['Авто ID']))) ['Авто ID']);
  const w = await open(role, s, null, { ['tbSaved_' + login]: JSON.stringify([{ name: 'Старий', f: { kind: 'i' }, truck, tag: '', log: '' }]) }), { p } = w;
  await p.evaluate(() => document.querySelector('[data-nav="sheet:Рейси"]').click()); await p.waitForSelector('#trips2 [data-flop]'); await p.waitForTimeout(400);
  const st = () => p.evaluate(() => ({ tk: document.querySelector('#tbTk').value, lg: document.querySelector('#tbLg').value, chips: [...document.querySelectorAll('#trips2 .tq-chip')].map(x => x.innerText.trim()), btn: document.querySelector('#trips2 [data-flop]').innerText, rows: document.querySelectorAll('#trips2 [data-tbid]').length, n: (document.querySelector('#trips2 .tq-chips') || {}).innerText || '' }));
  let x = await st(); const x0 = x;
  ok(x.lg === (role === 'логіст' ? own : '') && !x.chips.length, n + 'на старті — ' + (role === 'логіст' ? 'свої машини' : 'усі') + ', без чипів', x);
  await w.shot('звичайно');
  await p.click('#trips2 [data-flop]'); await p.waitForSelector('#trips2 .tq-fp'); ok(await p.evaluate(() => !Object.keys(localStorage).some(k => /^tbLogL_|^tbLog$|^tbTruck$/.test(k))), n + 'відкрити фільтр — ще не вибір: нічого не запам’ятовуємо'); ok(await p.evaluate(() => !!document.activeElement.closest('.tq-fp')), n + 'фокус у першому полі панелі');
  ok(await p.$eval('#trips2 .tq-svs', e => /Старий/.test(e.innerText)), n + 'збережений у старій версії відбір видно');
  await w.shot('панель');
  await p.click('#trips2 [data-flsv="0"]'); await p.waitForTimeout(200); x = await st();
  ok(x.tk === truck && x.lg === '' && x.btn === 'Фільтр · 1' && x.chips.some(c => /міжнар/i.test(c)), n + 'старий відбір: машина, усі логісти й тип', x);
  await p.click('#trips2 [data-flclr]'); await p.waitForTimeout(200); x = await st(); ok(x.tk === '' && x.lg === x0.lg && !x.chips.length && x.rows === x0.rows, n + '«скинути все» вертає як на старті', [x, x0]);
  // дата посимвольно: панель не перемальовується, фокус лишається
  const d1 = await p.$('#trips2 [data-flk="d1"]'); await d1.focus(); await p.keyboard.type('12012026'); await p.waitForTimeout(500); ok(await p.evaluate(e => e.isConnected && document.activeElement === e, d1), n + 'поле дати на місці, фокус лишився');
  await p.click('#trips2 [data-flk="from"]'); await p.keyboard.type('льв', { delay: 30 }); await p.waitForTimeout(600); ok(await p.evaluate(() => document.activeElement.dataset.flk === 'from' && document.activeElement.value === 'льв'), n + 'текст не губиться');
  await p.click('#trips2 [data-flclr]');
  // позначка «Чекають дії» зберігається разом з відбором
  const tg = await p.$('#trips2 .tq-a[data-tbtag]');
  if (tg) { await tg.click(); await p.waitForTimeout(200); x = await st(); ok(x.chips.length === 1, n + 'позначка — чипом', x);
    await p.click('#trips2 [data-flsave]'); await p.fill('#atx', 'Мітка'); await p.click('.ask .primary'); await p.waitForTimeout(400);
    await p.click('#trips2 [data-flclr]'); await p.waitForTimeout(200); await p.click('#trips2 [data-flsv="0"]'); await p.waitForTimeout(200); const y = await st(); ok(JSON.stringify(y.chips) === JSON.stringify(x.chips) && y.rows === x.rows, n + 'збережена позначка повертається', [x, y]);
    await p.click('#trips2 [data-flxx]'); await p.waitForTimeout(200); ok(!(await st()).chips.length, n + 'хрестик чипа знімає позначку'); } else ok(false, n + 'немає жодної позначки');
  await p.keyboard.press('Escape'); await p.waitForTimeout(150); if (await p.$('#trips2 .tq-fp')) { await p.focus('#trips2 [data-flk="drv"]'); await p.keyboard.press('Escape'); await p.waitForTimeout(150); } ok(!(await p.$('#trips2 .tq-fp')), n + 'Esc закриває панель');
  // машина пам'ятається після перезавантаження
  await p.evaluate(() => Object.keys(localStorage).filter(k => /^tbLog/.test(k)).forEach(k => localStorage.removeItem(k)));
  await p.selectOption('#tbTk', truck); await p.waitForTimeout(200); x = await st(); ok(x.tk === truck && x.chips.length === 1, n + 'машина — у списку й чипом', x); await w.shot('машина');
  ok(await p.evaluate(() => !Object.keys(localStorage).some(k => /^tbLog/.test(k))), n + 'вибір машини не записує логіста'); await p.reload(); await p.waitForFunction(() => !!document.body.dataset.role); await p.waitForTimeout(600); if (!(await p.$('#trips2 #tbTk'))) await p.evaluate(() => document.querySelector('[data-nav="sheet:Рейси"]').click()); await p.waitForSelector('#trips2 #tbTk'); ok((await st()).tk === truck, n + 'після перезавантаження машина та сама');
  // машину збережено → відбір без машини → «скинути все» → після перезавантаження машини немає
  await p.evaluate(k => { const L = JSON.parse(localStorage.getItem(k)); L.unshift({ name: 'Без машини', v: { kind: 'i' }, x: { tag: '', log: '' } }); localStorage.setItem(k, JSON.stringify(L)); }, 'flt_trips_' + login);
  await p.click('#trips2 [data-flop]'); await p.click('#trips2 [data-flsv="0"]'); await p.waitForTimeout(150); await p.click('#trips2 [data-flclr]'); await p.waitForTimeout(150); ok(await p.evaluate(() => !localStorage.getItem('tbTruck')), n + '«скинути все» забуває й збережену машину');
  ok(await w.side() <= 0, n + 'без гортання вбік'); await w.ctx.close();
}
await br.close(); srv.close(); console.log(bad ? '✗ вад: ' + bad : '✓ усе гаразд'); process.exit(bad ? 1 : 0);
