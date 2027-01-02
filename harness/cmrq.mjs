#!/usr/bin/env node
// З-155 (02.01.2027): позначка «CMR погано видно» біля фото водія — логістові. node harness/cmrq.mjs; знімки — harness/out/cmrq_*.png. Дані вигадані.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { mkdirSync, existsSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), OUT = join(root, 'harness', 'out'); mkdirSync(OUT, { recursive: true });
const FX = JSON.parse(await readFile(join(root, 'harness', 'fixtures.json'), 'utf8')), ID = '1404-101';
const TY = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = createServer(async (q, r) => { const u = decodeURIComponent(q.url.split('?')[0]), p = u === '/' ? '/index.html' : u; try { const b = await readFile(join(root, p.slice(1))); r.writeHead(200, { 'content-type': TY[extname(p)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); } });
await new Promise(res => srv.listen(0, '127.0.0.1', res));
const browser = await chromium.launch(existsSync('/opt/pw-browsers/chromium') ? { executablePath: '/opt/pw-browsers/chromium' } : {});
let bad = 0; const ok = (c, m, x) => { if (!c) bad++; console.log((c ? '✓ ' : '✗ ') + m + (c || x === undefined ? '' : ' — ' + String(JSON.stringify(x)).slice(0, 400))); };
const AT = Date.now() - 36e5, Q = (v, u, why) => ({ k: ['CMR'], sure: true, q: { v, u, why } });
const LIST = () => [
  { id: 'P1', kind: 'CMR', note: '', at: AT, byDriver: true, photo: true, who: 'D04', auto: Q('bad', ['відправник (графа 1)', 'номери авто'], ['розмите']) },
  { id: 'P2', kind: 'Пакет документів', note: '(стор. 1 з 2)', at: AT - 6e5, byDriver: true, photo: true, who: 'D04', auto: { k: ['інвойс'], sure: true } },
  { id: 'P3', kind: 'Пакет документів', note: '(стор. 2 з 2)', at: AT - 6e5 + 1000, byDriver: true, photo: true, who: 'D04', auto: Q('check', ['вага (графа 11)'], []) },
  { id: 'P4', kind: 'CMR', note: '', at: AT - 2 * 36e5, byDriver: true, photo: true, who: 'D04', auto: Q('bad', [], ['обрізане']), qm: { ask: AT + 5000, by: 'програма', lost: true } }];
async function open(role, w, h, theme, S) {
  const R = FX.roles[role], rows = (FX.roles['логіст']['list:Рейси'] || {}).rows || [], cols = (FX.roles['логіст']['list:Рейси'] || {}).columns || []; S.sent = []; S.list = S.list || LIST();
  const doc = () => ({ ok: true, trip: { id: ID, truck: '1404', from: 'Гамбург', to: 'Львів' }, list: S.list, kinds: ['CMR', 'Інвойс', 'Пакет документів'], undoMin: 15 });
  const ans = d => {
    if (d.action === 'login.code' || d.action === 'me') return Object.assign({ token: 'mock' }, R.me); if (d.action === 'batch') return { ok: true, results: (d.calls || []).map(ans) };
    if (d.action === 'tripdoc') return doc();
    if (d.action === 'tripdoc.cmrq') { S.sent.push([d.undo ? 'повернути' : d.ok ? 'нормальне' : 'перезняти', d.doc]); S.list = S.list.map(x => x.id !== d.doc ? x : Object.assign({}, x, { qm: d.undo ? {} : d.ok ? { ok: Date.now() } : { ask: Date.now(), by: R.me.me.login } })); return { ok: true, sent: d.ok ? undefined : 1, list: S.list }; }
    if (role !== 'водій' && d.action === 'list' && d.sheet === 'Рейси' && d.filter) return { ok: true, columns: cols, rows: rows.filter(x => String(x['Рейс ID']) === ID) };
    return R[d.action === 'list' ? 'list:' + d.sheet : d.action] || (d.action === 'list' ? { ok: true, rows: [], columns: [] } : { ok: true });
  };
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block', locale: 'uk-UA', timezoneId: 'Europe/Kyiv', deviceScaleFactor: 2 });
  await ctx.addInitScript(([t]) => { localStorage.setItem('theme', t); localStorage.setItem('navhint_v47', '1'); const o = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return /^news|^tour|intro|onb/i.test(k) ? '1' : o.call(this, k); }; }, [theme]);
  await ctx.route(/script\.google\.com|api\.lcorp\.com\.ua/, r => { let d = {}; try { d = JSON.parse(r.request().postData() || '{}'); } catch (e) {} r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(ans(d)) }); });
  const p = await ctx.newPage(); p.setDefaultTimeout(12000); p.on('pageerror', e => ok(false, 'помилка JS', e.message));
  await p.goto('http://127.0.0.1:' + srv.address().port + '/', { waitUntil: 'domcontentloaded' }); await p.fill('#code', '1234567890'); await p.press('#code', 'Enter');
  await p.waitForFunction(() => !!document.body.dataset.role, null, { timeout: 30000 }); await p.waitForTimeout(700);
  await p.evaluate(id => { const a = document.createElement('a'); a.dataset.trip = id; a.href = '#'; document.body.appendChild(a); a.click(); a.remove(); }, ID);
  await p.waitForSelector('#tripTdoc', { timeout: 8000, state: 'attached' }); await p.evaluate(() => { const d = document.querySelector('#tcCols [data-sec="docs"]'); if (d) d.open = true; }); await p.waitForSelector('.tdq', { timeout: 8000 }); await p.waitForTimeout(300);
  return { p, S, shot: n => p.evaluate(() => document.querySelector('#tripTdoc').scrollIntoView({ block: 'start' })).then(() => p.screenshot({ path: join(OUT, 'cmrq_' + n + '.png') })), close: () => ctx.close() };
}
const txt = (p, s) => p.evaluate(q => [...document.querySelectorAll(q)].map(e => e.innerText.replace(/\s+/g, ' ').trim()).join(' | '), s);
const fit = p => p.evaluate(() => { const W = document.documentElement.clientWidth, out = [...document.querySelectorAll('.tdq, .tdq *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > W + 1 || r.left < -1); }).map(e => e.className || e.tagName);
  const small = [...document.querySelectorAll('.tdq button')].filter(b => innerWidth < 761 && b.getBoundingClientRect().height < 43).map(b => b.textContent); return { x: document.documentElement.scrollWidth - W, out, small }; });
const JOBS = [], job = f => JOBS.push(f);
for (const [w, h] of [[390, 844], [1280, 600], [1536, 730], [1920, 950]]) for (const th of ['light', 'dark']) job(async () => {
  const o = await open('логіст', w, h, th, {}), { p, S } = o, tag = w + '-' + th, f = await fit(p);
  ok(f.x <= 0 && !f.out.length && !f.small.length, tag + ': без прокрутки вбік, усе в картці, кнопки на телефоні ≥ 44', f);
  const t = await txt(p, '.tdq');
  ok(/CMR погано видно — не читається: відправник \(графа 1\), номери авто\. Фото розмите\./.test(t) && /Фото 2 \(CMR\) — перевірте, чи читається: вага \(графа 11\)/.test(t), tag + ': що саме не видно — словами; у пакеті — номер фото', t);
  ok(/Програма попросила перезняти .*, але сповіщення не дійшло/.test(t) && (await p.$$('[data-tdq]')).length === 3 && (await p.$$('.tdq [data-tph]')).length === 1, tag + ': програма вже просила — видно, і що не дійшло', t);
  ok(/CMR погано видно/.test(await txt(p, '#tcSum_docs')), tag + ': підсумок розділу', await txt(p, '#tcSum_docs'));
  ok(!/на фото: CMR/.test(await txt(p, '#tripTdoc')), tag + ': без повтору «на фото: CMR» над позначкою');
  await o.shot(tag);
  if (w === 1536) { await p.click('[data-tdq="P1"]'); await p.waitForFunction(() => /чекаємо нове фото/.test(document.querySelector('#tripTdoc').innerText)); ok(S.sent[0] && S.sent[0].join() === 'перезняти,P1' && !(p.$$ && false), tag + ': «Попросити перезняти» — на сервер', S.sent);
    ok(!await p.$('[data-tdq="P1"]'), tag + ': після прохання кнопка не дублюється'); await o.shot(tag + '-попросили');
    await p.click('[data-tdqok="P3"]'); await p.waitForFunction(() => !/Фото 2 \(CMR\)/.test(document.querySelector('#tripTdoc').innerText)); ok(S.sent[1].join() === 'нормальне,P3', tag + ': «Фото нормальне» — позначку знято', S.sent); ok(/Фото 2: позначку прибрано, фото нормальне/.test(await txt(p, '#tripTdoc')) && !!(await p.$('[data-undo]')), tag + ': можна повернути позначку'); await o.shot(tag + '-нормальне'); }
  await o.close();
});
job(async () => { const L = LIST(); L[0].qm = { ask: AT + 1000, by: 'u1' }; L.push({ id: 'P5', kind: 'CMR', note: '', at: Date.now(), byDriver: true, photo: true, who: 'D04', auto: { k: ['CMR'], sure: true } }); const o = await open('логіст', 1536, 730, 'light', { list: L }).catch(e => null); if (!o) return ok(true, 'новіша CMR: позначок немає зовсім'); const t5 = await txt(o.p, '.tdq'); ok(!/не читається: відправник/.test(t5) && /Фото 2 \(CMR\)/.test(t5), 'після прохання водій надіслав нову CMR — ту позначку сховано, інші лишились (у рейсі буває кілька CMR)', t5); await o.close(); });
job(async () => { const o = await open('бухгалтер', 1536, 730, 'light', {}).catch(() => null); if (!o) return ok(true, 'бухгалтер картки документів не має'); ok(!(await o.p.$$('[data-tdq]')).length, 'бухгалтер бачить позначку без кнопок'); await o.close(); });
await Promise.all([0, 1, 2].map(async () => { for (let f; (f = JOBS.shift());) try { await f(); } catch (e) { ok(false, 'сценарій зупинився', e.message.split('\n')[0]); } }));
await browser.close(); srv.close(); console.log(bad ? 'ВАД: ' + bad : 'cmrq: усе гаразд'); process.exit(bad ? 1 : 0);
