#!/usr/bin/env node
// З-147: прибуток за прямими витратами — картка рейсу, дні кругорейсу з перенесенням, «Результат», калькулятор «проти стоянки», позначки логіста.
// Відповіді — fixtures.json (вигадані); записи days.move / days.mark перевіряємо за тим, що пішло на сервер.
// CHROME=… OUT=… node harness/profit3.mjs [частина назви]
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { join, dirname, extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), out = resolve(process.env.OUT || join(root, 'harness', 'out')), only = process.argv[2] ? new RegExp(process.argv[2]) : /./;
const FX = JSON.parse(await readFile(process.env.FX || join(root, 'harness', 'fixtures.json'), 'utf8'));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = createServer(async (q, r) => { const p = decodeURIComponent(q.url.split('?')[0]); try { const b = await readFile(join(root, p === '/' ? 'index.html' : p.slice(1))); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'text/html' }); r.end(b); } catch { r.writeHead(404); r.end(); } });
await new Promise(ok => srv.listen(0, '127.0.0.1', ok)); await mkdir(out, { recursive: true });
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}); let bad = 0;
const J = o => JSON.parse(JSON.stringify(o)), PH = [390, 844], PC = [1536, 730], LT = [1280, 600];
async function open(role, [w, h], theme, calc) {
  const R = J(FX.roles[role]), sent = [], fail = {}, ans = d => {
    if (d.action === 'login.code' || d.action === 'me') return Object.assign({ token: 'mock' }, R.me); if (d.action === 'batch') return { ok: true, results: d.calls.map(ans) };
    if (/^days\./.test(d.action)) { if (fail.on) return { ok: false, error: 'Рейс змінив інший користувач, оновіть сторінку' }; sent.push(d); if (d.action === 'days.move' && !d.off) { const c = R['circles.boss'].circles.find(x => x.id === '1101-40'); R['circles.boss'].moved[d.truck + '|' + d.day] = { t: d.trip, who: 'Тест Керівник', at: d.day, why: d.why }; const t = c.trips.find(x => x.id === '1101-083'); t.profPure += 38; t.st3.wait += 38; t.st3.nW--; c.money.prof += 38; c.money.st3.wait += 38; c.money.st3.nW--; t.runs = [].concat(...t.runs.map(r => r[0] <= d.day && d.day <= r[1] ? [[r[0], d.day, r[2], 0], [d.day, r[1], r[2], 0]].map((x, i) => { const q = new Date(Date.parse(d.day) + (i ? 864e5 : -864e5)).toISOString().slice(0, 10); x[i ? 0 : 1] = q; return x; }).filter(x => x[0] <= x[1]) : [r])); R['circles.boss'].free.push([d.truck, d.day, d.day, 'n', 0]); } return { ok: true }; }
    if (d.action === 'calc') { sent.push(d); return FX.calc[role][calc]; }
    if (d.action === 'list' && d.filter) return R['list1:' + d.sheet + ':' + d.filter['Рейс ID']] || { ok: true, columns: [], rows: [] };
    return R[d.action === 'list' ? 'list:' + d.sheet : d.action] || (d.action === 'list' ? { ok: true, rows: [] } : { ok: true }); };
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block', deviceScaleFactor: +process.env.DPR || 1 });
  await ctx.addInitScript(([t, r, dr]) => { localStorage.setItem('theme', t); if (dr) localStorage.setItem('calcDraft', dr); ['tour1_', 'tour2_'].forEach(k => localStorage.setItem(k + r, '1')); localStorage.setItem('navhint_v47', '1'); localStorage.setItem('k3kmd', '91'); const o = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return /^news|^tour|intro|onb/i.test(k) ? '1' : o.call(this, k); }; }, [theme, role, calc ? JSON.stringify(FX.calc.cases[calc]) : '']);
  await ctx.route(u => !/127\.0\.0\.1/.test(u.hostname), r => { let d = {}; try { d = JSON.parse(r.request().postData() || '{}'); } catch {} r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(ans(d)) }); });
  const p = await ctx.newPage(); p.errs = []; p.sent = sent; p.fail = fail; p.on('pageerror', e => p.errs.push(e.message));
  await p.goto('http://127.0.0.1:' + srv.address().port + '/'); await p.waitForSelector('#code', { state: 'visible' }); await p.fill('#code', '1234567890'); await p.press('#code', 'Enter'); await p.waitForFunction(() => !!document.body.dataset.role); await p.waitForTimeout(500);
  return p;
}
const nav = (p, k) => p.evaluate(k => document.querySelector('[data-nav="' + k + '"]').click(), k);
const circ = async (p, id) => { await nav(p, 'circ'); await p.waitForSelector('#crSearch'); await p.fill('#crSearch', id); await p.waitForSelector('[data-crid="' + id + '"]'); if (await p.getAttribute('[data-crid="' + id + '"]', 'aria-expanded') !== 'true') await p.click('[data-crid="' + id + '"]'); await p.waitForTimeout(200); };
const trip = async (p, c, id) => { await circ(p, c); await p.click('[data-crtrip="' + id + '"]'); await p.waitForSelector('#tripBody .tk-c'); await p.waitForTimeout(500); };
const need = (c, m) => { if (!c) throw new Error(m); };
const txt = (p, s) => p.locator(s).first().innerText();
const S = [
  ...[['', PC, 'light'], ['-темна', PC, 'dark'], ['-ноут', LT, 'light'], ['-тел', PH, 'light']].map(([n, v, t]) => ['рейс-експорт' + n, 'керівник', v, t, '', async p => { await trip(p, '1101-40', '1101-083'); need(/після всіх витрат/.test(await txt(p, '#p3Trip')), 'немає картки прибутку'); return '#p3Trip'; }]),
  ['рейс-україна', 'керівник', PC, 'light', '', async p => { await trip(p, '1101-40', '1101-084'); need(/зекономив/.test(await txt(p, '#p3Trip')), 'немає «зекономив»'); return '#p3Trip'; }],
  ...[['', PC, 'light'], ['-темна', PC, 'dark'], ['-тел', PH, 'light']].map(([n, v, t]) => ['логіст-позначки' + n, 'логіст', v, t, '', async p => { await trip(p, '1101-40', '1101-083'); need(!await p.locator('#p3Trip').count(), 'логіст бачить прибуток'); await p.click('[data-sec="days"] summary'); await p.selectOption('#p3Lt', '1202'); need(await p.isVisible('#p3Ld'), 'немає дня');
    await p.click('[data-p3save="wait"]'); await p.waitForTimeout(400); need(p.sent.length === 1 && p.sent[0].what === 'wait' && p.sent[0].trip === '1101-083' && p.sent[0].day && p.sent[0].why, 'позначка не пішла: ' + JSON.stringify(p.sent)); need(/чекає з/.test(await txt(p, '#tcSum_days')), 'немає стану'); return '[data-sec="days"]'; }]),
  ...[['', PC, 'light'], ['-темна', PC, 'dark'], ['-ноут', LT, 'light'], ['-тел', PH, 'light']].map(([n, v, t]) => ['кругорейс' + n, 'керівник', v, t, '', async p => { await circ(p, '1101-40'); need(await p.locator('.p3-d').count() > 10, 'немає днів'); await p.locator('.p3-d.w').first().click(); await p.waitForSelector('#p3mT'); return v === PC ? '.cr-x' : '.p3-cr'; }]),
  ['перенесення', 'керівник', PC, 'light', '', async p => { await circ(p, '1101-40'); await p.locator('.p3-d.w').first().click(); await p.click('[data-p3mv]'); need(/причину/.test(await txt(p, '.p3-mvb .p3-er')), 'без причини пропустило'); await p.selectOption('#p3mT', ''); await p.fill('#p3mW', 'машина була на СТО'); await p.click('[data-p3mv]'); await p.waitForTimeout(900); need(p.sent.length === 1 && p.sent[0].trip === '' && p.sent[0].why, 'не пішло'); need(/→/.test(await txt(p, '.p3-pv')), 'немає «було → стало»: ' + await txt(p, '.p3-cr')); return '.p3-cr'; }],
  ...[['', PC, 'light'], ['-темна', PC, 'dark'], ['-ноут', LT, 'light'], ['-тел', PH, 'light']].map(([n, v, t]) => ['результат' + n, 'керівник', v, t, '', async p => { await nav(p, 'result'); await p.waitForSelector('.p3-res'); return '.p3-res'; }]),
  ['результат-темна-ноут', 'керівник', LT, 'dark', '', async p => { await nav(p, 'result'); await p.waitForSelector('.p3-res'); await p.click('[data-p3ft]'); await p.click('[data-p3tr]'); return '.p3-res'; }],
  ['результат-темна-тел', 'керівник', PH, 'dark', '', async p => { await nav(p, 'result'); await p.waitForSelector('.p3-res'); return '.p3-res'; }],
  ['збій-запису', 'керівник', PC, 'light', '', async p => { await circ(p, '1101-40'); await p.locator('.p3-d.w').first().click(); p.fail.on = 1; await p.fill('#p3mW', 'на СТО'); await p.press('#p3mW', 'Enter'); await p.waitForTimeout(700); need(/Рейс змінив/.test(await txt(p, '#p3mE')) && await p.inputValue('#p3mW') === 'на СТО', 'помилка не показана або текст зник'); return '.p3-cr'; }],
  ...[['', PC], ['-тел', PH]].map(([n, v]) => ['результат-список' + n, 'керівник', v, 'light', '', async p => { await nav(p, 'result'); await p.waitForSelector('.p3-res'); await p.click('[data-p3g="bad"]'); await p.waitForSelector('#p3List'); const b = p.locator('[data-p3at]').first(); await b.click(); await p.click('[data-p3do]'); need(/причину/.test(await txt(p, '.p3-mv .p3-er')) || p.sent.length, 'без причини'); return '.p3-res'; }]),
  ['результат-вся', 'керівник', PC, 'light', '', async p => { await nav(p, 'result'); await p.waitForSelector('.p3-res'); return '#resBody'; }],
  ...['логіст', 'керівник'].flatMap(r => ['чекає', 'чекає-ледь', 'чекає-мало', 'чекає-без-ставки', 'україна', 'фрахт'].flatMap(c => [[PC, 'light', ''], ...(c === 'чекає-мало' ? [[PC, 'dark', '-темна'], [PH, 'light', '-тел']] : [])].map(([v, t, n]) => ['калькулятор-' + r + '-' + c + n, r, v, t, c, async p => { await nav(p, 'calc'); await p.click('#cGo'); await p.waitForSelector('#cOut .cres'); const x = await txt(p, '#cOut'); need(/^чекає/.test(c) === /вільна, поки/.test(x), 'стан «чекає»'); if (r === 'логіст') need(!/Прибутковість|Зарплата водія/.test(x), 'логіст бачить прибутковість чи зарплату'); return '#cOut'; }]))),
];
const Q = S.filter(x => only.test(x[0]));
await Promise.all([0, 1, 2].map(async () => { while (Q.length) { const [n, role, v, t, c, f] = Q.shift(); let p; try { p = await open(role, v, t, c); const sel = await f(p); await p.evaluate(() => document.querySelectorAll('.toast').forEach(x => x.remove()));
    const a = await p.evaluate(s => { const b = document.querySelector(s); const wide = [...b.querySelectorAll('.p3-t')].filter(t => t.getBoundingClientRect().right > t.parentElement.getBoundingClientRect().right + 1).length; return { h: wide || document.documentElement.scrollWidth - innerWidth, cut: [...b.querySelectorAll('*')].filter(e => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline' && getComputedStyle(e).overflowX !== 'visible' && !/SELECT|INPUT/.test(e.tagName)).map(e => e.className).slice(0, 4), bad: (b.innerText.match(/undefined|NaN|null|\[object/) || [])[0] }; }, sel);
    await p.setViewportSize({ width: v[0], height: 3000 }); await p.waitForTimeout(150); await p.locator(sel).first().screenshot({ path: join(out, 'п3-' + n + '.png') }); const no = a.h > 0 || a.bad || a.cut.length || p.errs.length; if (no) bad++; console.log((no ? '✗ ' : '✓ ') + n, no ? JSON.stringify(a) + p.errs.join(';') : ''); }
  catch (e) { bad++; console.log('✗ ' + n + ': ' + e.message.slice(0, 260) + ((p && p.errs) || []).join(';')); } if (p) await p.context().close(); } }));
await browser.close(); srv.close(); process.exit(bad ? 1 : 0);
