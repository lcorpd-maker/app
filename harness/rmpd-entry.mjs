// 23.12: картка «В'їзд у Польщу» за RMPD у «Мій рейс» водія. node harness/rmpd-entry.mjs — перевірка (код 1 — є вади); знімки — harness/out/entry_*.png
// Дані вигадані: fixtures.json (водій), до trip.status додаємо rmpdIn — відповідь RmpdEntry.gs (слова ті самі, що в тесті сервера).
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { mkdirSync, existsSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), OUT = join(root, 'harness', 'out'); mkdirSync(OUT, { recursive: true });
const FX = JSON.parse(await readFile(join(root, 'harness', 'fixtures.json'), 'utf8')), R = FX.roles['водій'];
const TY = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = createServer(async (q, r) => { const u = decodeURIComponent(q.url.split('?')[0]), p = u === '/' ? '/index.html' : u; try { const b = await readFile(join(root, p.slice(1))); r.writeHead(200, { 'content-type': TY[extname(p)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); } });
await new Promise(res => srv.listen(0, '127.0.0.1', res));
const browser = await chromium.launch(existsSync('/opt/pw-browsers/chromium') ? { executablePath: '/opt/pw-browsers/chromium' } : {});
let bad = 0; const ok = (c, m, x) => { if (!c) bad++; console.log((c ? '✓ ' : '✗ ') + m + (c || x === undefined ? '' : ' — ' + String(JSON.stringify(x)).slice(0, 300))); };
const NM = 'Jędrzychowice, A4', CASES = {
  ahead: { k: 'ahead', lvl: 'ok', km: 31, title: 'В\'їзд у Польщу: ' + NM, text: 'Так записано в RMPD, до кордону ≈ 31 км. RMPD перевірено.' },
  check: { k: 'ahead', lvl: 'warn', km: 31, title: 'В\'їзд у Польщу: ' + NM, text: 'Так записано в RMPD, до кордону ≈ 31 км. RMPD ще перевіряють: без «перевірено» в Польщу не в\'їжджайте.' },
  plan: { k: 'plan', lvl: 'ok', title: 'В\'їзд у Польщу: ' + NM, text: 'Так записано в RMPD. RMPD перевірено.' },
  other: { k: 'other', lvl: 'bad', title: 'Це не той в\'їзд у Польщу', text: 'У RMPD: ' + NM + '\nВи біля: Olszyna, A18\nНе в\'їжджайте, подзвоніть логісту.' },
  wrong: { k: 'wrong', lvl: 'bad', title: 'Ви в\'їхали не там, де записано в RMPD', text: 'У RMPD: ' + NM + '\nЗа GPS: Olszyna, A18\nЗупиніться в безпечному місці й подзвоніть логісту.' }, none: null };
const STEPS = ['на завантаженні', 'завантажено', 'замитнення', 'на кордоні', 'кордон пройдено', 'розмитнення', 'на розвантаженні', 'розвантажено'];
for (const [name, x] of Object.entries(CASES)) for (const [w, h, th] of [[390, 844, 'light'], [390, 844, 'dark'], [360, 640, 'light']]) {
  if (w === 360 && name !== 'other') continue;
  const st = JSON.parse(JSON.stringify(R['trip.status'])); st.trip = Object.assign(st.trip || {}, { from: 'Берлін', to: 'Львів' }); st.points = undefined; st.hint = null; st.next = 'на кордоні'; st.rmpdIn = x || undefined;
  st.steps = STEPS.map((s, i) => ({ step: s, at: i < 3 ? new Date(Date.now() - (9 - i) * 36e5).toISOString() : '', id: i < 3 ? 's' + i : '' })); st.docsAsk = undefined; st.addr = { load: 'Берлін, Industriestraße 45', cOut: 'Берлін, Zollamt', unload: 'м. Львів, вул. Складська 12', cIn: 'м. Львів, митний пост «Західний»' }; st.last = null; st.problems = [];
  st.rmpd = { id: 'x', state: name === 'ahead' || name === 'plan' || x && x.lvl === 'bad' ? 'ok' : 'wait', label: 'RMPD є, його ще перевіряють', hint: 'Чекайте перед в\'їздом у Польщу. Якщо ви вже в Польщі — не їдьте.', file: true, ver: 'x' + name }; if (st.rmpd.state === 'ok') { st.rmpd.label = 'RMPD готовий, перевірено'; delete st.rmpd.hint; }
  const state = JSON.parse(JSON.stringify(R['truck.state'] || { ok: true })); state.logistTel = '+380000000000';
  const ans = d => d.action === 'login.code' || d.action === 'me' ? Object.assign({ token: 'mock' }, R.me) : d.action === 'batch' ? { ok: true, results: (d.calls || []).map(ans) } : d.action === 'trip.status' ? st : d.action === 'truck.state' ? state : R[d.action === 'list' ? 'list:' + d.sheet : d.action] || (d.action === 'list' ? { ok: true, rows: [] } : { ok: true });
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block', locale: 'uk-UA', timezoneId: 'Europe/Kyiv', deviceScaleFactor: 2 });
  await ctx.addInitScript(t => { localStorage.setItem('theme', t); localStorage.setItem('navhint_v47', '1'); const o = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return /^news|^tour|intro|onb/i.test(k) ? '1' : o.call(this, k); }; }, th);
  await ctx.route(/script\.google\.com/, r => { let d = {}; try { d = JSON.parse(r.request().postData() || '{}'); } catch (e) {} r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(ans(d)) }); });
  const p = await ctx.newPage(); p.on('pageerror', e => ok(false, name + ': помилка JS', e.message));
  await p.goto('http://127.0.0.1:' + srv.address().port + '/', { waitUntil: 'domcontentloaded' }); await p.waitForSelector('#code', { state: 'visible' }); await p.fill('#code', '1234567890'); await p.press('#code', 'Enter');
  await p.waitForFunction(() => !!document.body.dataset.role, null, { timeout: 30000 }); await p.waitForSelector('#stBox .hero'); await p.waitForTimeout(700);
  const q = await p.evaluate(() => { const vis = e => e && e.getClientRects().length > 0, L = [...document.querySelectorAll('#stBox .rmpdin')].filter(vis), e = L[0], a = e && e.querySelector('a'), g = document.querySelector('.stgo'), h = document.querySelector('#stBox .hero'); return { n: L.length, plates: [...document.querySelectorAll('#stBox .rmpdwait, #stBox [data-rmpd]')].filter(vis).length, up: e ? e.getBoundingClientRect().top < h.getBoundingClientRect().top : null, t: e ? e.innerText : '', all: document.querySelector('#stBox').innerText, tel: a ? a.getAttribute('href') + '|' + Math.round(a.getBoundingClientRect().height) : '', x: document.documentElement.scrollWidth - document.documentElement.clientWidth, go: g ? Math.round(g.getBoundingClientRect().bottom) : null }; });
  const id = name + ' ' + w + ' ' + th, red = x && x.lvl === 'bad';
  if (x) { ok(q.n === 1 && q.t.includes(x.title) && q.plates === (red ? 2 : 1), id + ': ' + (red ? 'червона картка й плашка RMPD' : 'в\'їзд — рядком у єдиній плашці RMPD'), [q.n, q.plates, q.t]); ok(q.up, id + ': до в\'їзду — над рейсом', q.up); ok(red ? /^tel:\+380000000000\|/.test(q.tel) && +q.tel.split('|')[1] >= 48 : !q.tel, id + ': дзвінок лише коли в\'їзд не той', q.tel); }
  else ok(q.n === 0 && q.plates === 1, id + ': без в\'їзду — плашка як досі', [q.n, q.plates]);
  ok(q.x <= 0, id + ': без гортання вбік', q.x); console.log('  кнопка кроку до ' + q.go + ' px');
  await p.screenshot({ path: join(OUT, 'entry_' + name + '_' + w + '_' + th + '.png') }); await ctx.close();
}
await browser.close(); srv.close(); console.log(bad ? 'ВАД: ' + bad : 'rmpd-entry: усе гаразд'); process.exit(bad ? 1 : 0);
