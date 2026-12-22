// 14.12: «Рейси» (вигляд керівника) і «Кругорейси» в кабінеті логіста — знімки на штучному сервері. Запуск: CHROME=… node harness/logist-shot.mjs [папка]
import { chromium } from 'playwright';
import { readFile, mkdir } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), out = process.argv[2] || join(root, 'harness', 'out');
const FX = JSON.parse(await readFile(join(root, 'harness', 'fixtures.json'), 'utf8')), ROLE = process.env.ROLE || 'логіст', R = FX.roles[ROLE];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = await new Promise(res => { const s = createServer(async (q, r) => { const p = decodeURIComponent(q.url.split('?')[0]);
  try { const b = await readFile(join(root, p === '/' ? 'index.html' : p.slice(1))); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'text/html' }); r.end(b); } catch { r.writeHead(404); r.end(); } })
  .listen(0, '127.0.0.1', () => res({ url: 'http://127.0.0.1:' + s.address().port, close: () => s.close() })); });
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined });
const answer = d => { if (d.action === 'login.code' || d.action === 'me') return Object.assign({ token: 'mock' }, R.me); if (d.action === 'batch') return { ok: true, results: (d.calls || []).map(answer) };
  if (d.action === 'tripdoc') return R['tripdoc:' + d.tripId] || { ok: true, list: [], kinds: [], need: [], addr: {} };
  const k = d.action === 'list' ? 'list:' + d.sheet : d.action, x = R[k] || (d.action === 'list' ? { ok: true, rows: [] } : { ok: true });
  if (d.action === 'list' && d.filter && R['list1:' + d.sheet + ':' + d.filter['Рейс ID']]) return R['list1:' + d.sheet + ':' + d.filter['Рейс ID']];
  if (d.action === 'list' && d.filter && x.rows) { const [c, v] = Object.entries(d.filter)[0] || []; return Object.assign({}, x, { rows: x.rows.filter(r => String(r[c]) === String(v)) }); }   // 21.12: картка рейсу — лише свій рядок
  return x; };
const shots = (process.env.SHOTS || '1536x730:light,1536x730:dark,1280x600:light,1440x790:dark,390x844:light,390x844:dark').split(',');
let bad = 0;
const audit = async (page, sel) => page.evaluate(s => { const de = document.documentElement, o = [];
  document.querySelectorAll(s).forEach(c => { const cr = c.getBoundingClientRect(); c.querySelectorAll('*').forEach(el => { const r = el.getBoundingClientRect(); if (r.width > 1 && (r.right - cr.right > 2 || cr.left - r.left > 2)) o.push((el.className || el.tagName) + ''); }); });
  return { h: Math.max(0, de.scrollWidth - de.clientWidth), over: [...new Set(o)].slice(0, 5), nav: [...document.querySelectorAll('[data-nav]')].map(a => a.dataset.nav) }; }, sel);
for (const s of shots) {
  const [wh, theme] = s.split(':'), [w, h] = wh.split('x').map(Number);
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' });
  await ctx.addInitScript(t => { localStorage.setItem('theme', t); localStorage.setItem('navhint_v47', '1'); ['логіст', 'керівник', 'бухгалтер'].forEach(r => { localStorage.setItem('tour1_' + r, '1'); localStorage.setItem('tour2_' + r, '1'); });
    const o = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return /^news/i.test(k) ? '1' : o.call(this, k); }; }, theme);
  await ctx.route(/script\.google\.com/, r => { let d = {}; try { d = JSON.parse(r.request().postData() || '{}'); } catch (e) {} r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(answer(d)) }); });
  const page = await ctx.newPage(), errs = []; page.on('pageerror', e => errs.push(String(e.stack || e.message).slice(0, 300))); page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 300)); });
  await page.goto(srv.url + '/', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#code', { state: 'visible' }); await page.fill('#code', '1234567890'); await page.press('#code', 'Enter');
  await page.waitForFunction(() => !!document.body.dataset.role, null, { timeout: 30000 });
  await page.waitForTimeout(800);
  const check = async (name, sel, full) => { await page.waitForTimeout(350); const a = await audit(page, sel);
    const f = join(out, (ROLE === 'логіст' ? name : name.replace('логіст', ROLE)) + '-' + w + '-' + theme + '.png'); await page.screenshot({ path: f, fullPage: !!full });
    const fail = a.h > 0 || a.over.length || errs.length; if (fail) bad++;
    console.log((fail ? '✗ ' : '✓ ') + f.split('/').pop(), JSON.stringify({ hScroll: a.h, over: a.over, errs })); return a; };
  // 21.12: повна картка за посиланням, коли вкладку «Рейси» ще не відкривали (так заходять з Дошки, головної, «Заявок») — для кожної ролі
  for (const id of ['1808-100', '1909-100']) {
    await page.evaluate(x => { const a = document.createElement('button'); a.dataset.trip = x; document.body.appendChild(a); a.click(); a.remove(); }, id);
    const okC = await page.waitForSelector('#trip:not([hidden]) .tc-sec', { timeout: 9000 }).catch(() => null); if (!okC) { bad++; console.log('✗ картка за посиланням не відкрилась: ' + id, JSON.stringify(errs)); break; }
    await page.waitForTimeout(900); await check('картка-за-посиланням-' + id, '#tripBody', true); }
  if (ROLE === 'бухгалтер') { await ctx.close(); continue; }   // вигляду «Рейси» в меню бухгалтера немає
  // «Рейси»
  await page.evaluate(() => { const a = document.querySelector('[data-nav="sheet:Рейси"]'); if (a) a.click(); });
  await page.waitForSelector('.tq-r', { timeout: 20000 }).catch(async e => { console.log('ERRS', JSON.stringify(errs), (await page.evaluate(() => (document.querySelector('#view') || document.body).innerText.slice(0, 400)))); throw e; });
  const a = await check('рейси-логіст', '#trips2 .tq-l', w < 760);
  { const g = await page.$$eval('[data-tbgrp]', x => x.length); console.log((g || w < 760 ? '✓' : '✗') + ' групи однакових рейсів на сторінці: ' + g); if (!g && w >= 760 && ROLE === 'логіст') bad++; }
  if (!a.nav.includes('circ')) { bad++; console.log('✗ «Кругорейси» немає в меню логіста', a.nav); }
  if (ROLE === 'логіст' && await page.$('#tripAsg')) { bad++; console.log('✗ у логіста є «Доручити логісту»'); }
  // 21.12: фільтр
  await page.click('[data-tbfopen]'); await page.waitForSelector('.tq-fp'); await page.selectOption('[data-tbf="kind"]', 'i'); await page.waitForTimeout(200);
  await check('рейси-логіст-фільтр', '#trips2 .tq-l', w < 760);
  // 21.12: дата з клавіатури, «Готово» з першого натиску
  { await page.focus('[data-tbf="d1"]'); await page.keyboard.type('12012026'); await page.click('[data-tbfclose]'); await page.waitForTimeout(500);
    const st = await page.evaluate(() => ({ open: !!document.querySelector('.tq-fp'), chip: (document.querySelector('.tq-chips') || {}).innerText || '' }));
    const okD = !st.open && /01\.12|12\.01/.test(st.chip); if (!okD) bad++; console.log((okD ? '✓' : '✗') + ' дата з клавіатури й «Готово»', JSON.stringify(st)); }
  await page.click('[data-tbclr]'); await page.evaluate(() => { const x = document.querySelector('[data-tbfclose]'); if (x) x.click(); });
  // 21.12: повна картка рейсу на весь екран — у дорозі й розвантажений
  for (const [nm, sel] of [['в-дорозі', '.tq-go .tq-r'], ['розвантажений', '.tb-mon:not(.tq-go) .tq-r:not(.tq-g)']]) {
    const ok = await page.evaluate(s => { const x = document.querySelector('#trips2 ' + s); if (x) { x.click(); return true; } }, sel); if (!ok) { if (w >= 760) { console.log('✗ немає рядка ' + nm); bad++; } continue; }
    await page.waitForSelector('#trip:not([hidden]) .tc-sec', { timeout: 20000 }); await page.waitForTimeout(900);
    await check('картка-рейсу-' + nm, '#tripBody', true);
    if (w === 1536 && theme === 'light' && nm === 'в-дорозі') { await page.click('#tripEdit'); await page.waitForSelector('.tfsheet', { timeout: 20000 }); await page.waitForTimeout(300); await check('картка-рейсу-виправити', '.tfsheet', false); await page.click('.tfsheet [data-a="0"]'); }
    await page.click('#tripBack'); await page.waitForSelector('.tq-r', { timeout: 20000 });
  }
  // 21.12: рейс з можливим дублем і простроченою оплатою — стрічка рейсів машини і «Нагадати» в картці
  { await page.evaluate(() => { const a = document.createElement('button'); a.dataset.trip = '1808-100'; document.body.appendChild(a); a.click(); a.remove(); }); await page.waitForSelector('#trip:not([hidden]) .tc-sec', { timeout: 20000 }); await page.waitForTimeout(900);
    await check('картка-рейсу-дубль-і-борг', '#tripBody', true);
    const t = await page.evaluate(() => ({ dup: !!document.querySelector('#tripDup [data-tcdok]'), drop: !!document.querySelector('#tripDup [data-tcdrop]'), rem: !!document.querySelector('#tripRemind') }));
    if (!t.dup) { bad++; console.log('✗ у картці немає стрічки дублів з «Окремі рейси»'); }
    if (t.drop !== (ROLE === 'керівник' || ROLE === 'адмін')) { bad++; console.log('✗ «прибрати дубль» — лише адміну й керівнику: ' + ROLE + ' → ' + t.drop); }   // 22.12: до проби власниці
    // «Нагадати» — лише коли рахунок уже міг бути в клієнта: давній борг 1606-080
    await page.evaluate(() => { const a = document.createElement('button'); a.dataset.trip = '1606-080'; document.body.appendChild(a); a.click(); a.remove(); }); await page.waitForTimeout(1200); await check('картка-рейсу-борг', '#tripBody', true);
    if (!await page.$('#tripRemind')) { bad++; console.log('✗ у картці немає «Нагадати клієнту»'); }
    else if (w === 1536) { await page.click('#tripRemind'); await page.waitForTimeout(300); await check('нагадати-клієнту', '.l2-rm', false); await page.click('[data-rm="close"]'); }
    await page.click('#tripBack'); await page.waitForTimeout(500);
    await page.evaluate(() => { const a = document.querySelector('[data-nav="sheet:Рейси"]'); if (a) a.click(); });
    await page.waitForSelector('.tq-r', { timeout: 20000 }); }
  if (w === 1536 && theme === 'light' && ROLE === 'логіст') { await page.click('#viewNewTrip'); await page.waitForSelector('.tfsheet', { timeout: 20000 }); await page.waitForTimeout(300); await check('новий-рейс', '.tfsheet', false); await page.click('.tfsheet [data-a="0"]'); }
  // «Кругорейси»
  await page.evaluate(() => { const a = document.querySelector('[data-nav="circ"]'); if (a) a.click(); });
  await page.waitForSelector('.cr-r', { timeout: 20000 });
  await check('кругорейси-логіст', '#circ .tb-l, #circ .card', w < 760);
  const txt = await page.evaluate(() => document.getElementById('circ').innerText);
  if (ROLE === 'логіст' && /Прибуток|Зарплата|Звіт водія|Видані гроші|Доручити/.test(txt)) { bad++; console.log('✗ у «Кругорейсах» логіста видно гроші керівника:', (txt.match(/Прибуток|Зарплата|Звіт водія|Видані гроші|Доручити/g) || []).join(',')); }
  const id = await page.evaluate(() => { const r = [...document.querySelectorAll('.cr-r')].find(x => /рейс/.test(x.innerText) && x.querySelector('.cr-k b, .cr-k')); return r ? r.dataset.crid : document.querySelector('.cr-r').dataset.crid; });
  await page.click('.cr-r[data-crid="' + id + '"]'); await page.waitForSelector('.cr-x');
  await page.evaluate(() => document.querySelector('.cr-r.on').scrollIntoView({ block: 'start' }));
  await check('кругорейси-логіст-розгортка', '#circ .tb-l, #circ .card', w < 760);
  const tx2 = await page.evaluate(() => document.getElementById('circ').innerText);
  if (ROLE === 'логіст' && /Прибуток|Зарплата|Звіт водія|Видані гроші|Доручити/.test(tx2)) { bad++; console.log('✗ у розгортці видно гроші керівника'); }
  if ((w === 1536 || w === 390) && theme === 'light' && await page.$('[data-crnoc]')) { await page.click('.cr-r.on'); await page.click('[data-crnoc]'); await page.evaluate(() => window.scrollTo(0, 0)); await check('кругорейси-логіст-без-номера', '#circ .tb-l, #circ .card', true); }
  await ctx.close();
}
await browser.close(); srv.close(); process.exit(bad ? 1 : 0);
