#!/usr/bin/env node
// Знімки «Довантаження» в картці рейсу і поля у формі (15.12, З-040): WIDTHS=1536,1280,390 THEMES=light,dark node harness/xload-shot.mjs
// Штучний сервер (fixtures.json) + підставна відповідь trip.status → xload для кожного стану (вигадані дані). Знімки — harness/out/xload_*.png.
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), out = join(root, 'harness', 'out');
const FX = JSON.parse(await readFile(join(root, 'harness', 'fixtures.json'), 'utf8'));
const SIZES = { 390: 844, 1280: 600, 1440: 790, 1536: 730, 1920: 950 };
const widths = (process.env.WIDTHS || '1536').split(',').map(Number), themes = (process.env.THEMES || 'light').split(','), role = process.env.ROLE || 'логіст';
const R = FX.roles[role], rows0 = (R['list:Рейси'] || { rows: [] }).rows, cols = (R['list:Рейси'] || {}).columns || [];
const base = rows0.find(x => x['Рейс ID'] === '1101-101');
const XTRA = Object.assign({}, base, { 'Рейс ID': '1101-103', 'Номер': 103, 'Звідки': 'Самбір', 'Куди': 'Познань', 'Клієнт ID': 'K4', 'Клієнт (як записано)': 'ТОВ «Дельта Агро»', 'Фрахт': 9000, 'Валюта': 'UAH', 'Примітки': 'Довантаження до рейсу 1101-101. 4 палети, верхнє завантаження' });
const NONUM = Object.assign({}, base, { 'Рейс ID': '1101-104', 'Номер': 104, 'Звідки': 'Київ', 'Куди': 'Львів', 'Клієнт (як записано)': 'ПП «Бета Трейд»', 'Примітки': 'Тент 22т ДОВАНТАЖЕННЯ | Фото CMR протягом 24 год' });
const rows = rows0.concat([XTRA, NONUM]);
const br = r => ({ id: r['Рейс ID'], num: String(r['Номер']), from: r['Звідки'], to: r['Куди'], client: r['Клієнт (як записано)'], load: String(r['Дата завантаження'] || '').slice(0, 10) });
const STATES = {
  main: { trip: '1101-101', x: { mark: false, of: null, noNum: false, extras: [br(XTRA)] } },
  extra: { trip: '1101-103', x: { mark: true, of: br(base), noNum: false, extras: [] } },
  nonum: { trip: '1101-104', x: { mark: true, of: null, noNum: true, extras: [] } },
  missing: { trip: '1101-103', x: { mark: true, of: { num: '99', missing: true }, noNum: false, extras: [], num: '99', raw: 'Довантаження до рейсу 1101-99' } },
  form: { trip: '1101-104', x: { mark: true, of: null, noNum: true, extras: [] }, form: true } };
const pick = (process.env.STATES || Object.keys(STATES).join(',')).split(',');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = await new Promise(res => { const s = createServer(async (q, r) => { const p = decodeURIComponent(q.url.split('?')[0]);
  try { const b = await readFile(join(root, p === '/' ? 'index.html' : p.slice(1))); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'text/html' }); r.end(b); } catch { r.writeHead(404); r.end(); } })
  .listen(0, '127.0.0.1', () => res({ url: 'http://127.0.0.1:' + s.address().port, close: () => s.close() })); });
await mkdir(out, { recursive: true });
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}); let errs = 0;
for (const theme of themes) for (const w of widths) for (const st of pick) {
  const S = STATES[st], trip = S.trip;
  const ctx = await browser.newContext({ viewport: { width: w, height: SIZES[w] || 800 }, serviceWorkers: 'block' });
  await ctx.addInitScript(t => { try { localStorage.setItem('theme', t); localStorage.setItem('navhint_v47', '1'); const o = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return /^news|^tour/i.test(k) ? '1' : o.call(this, k); }; } catch (e) {} }, theme);
  const ans = d => {
    if (d.action === 'login.code' || d.action === 'me') return Object.assign({ token: 'mock' }, R.me, { sheets: (R.me.sheets || []).length ? R.me.sheets : [{ name: 'Рейси', columns: cols }] });
    if (d.action === 'batch') return { ok: true, results: (d.calls || []).map(ans) };
    if (d.action === 'tripdoc') return { ok: true, trip: { id: trip }, list: [], kinds: [], addr: {}, need: [], trace: null };
    if (d.action === 'trip.status') return { ok: true, trip: { id: trip, truck: '1101', from: '', to: '', crossing: '' }, steps: [{ step: 'виїхав на завантаження', at: '2026-12-10T06:00:00Z' }, { step: 'завантажено', at: '' }], problems: [], next: 'завантажено', last: null, xload: S.x };
    if (d.action === 'list' && d.sheet === 'Рейси' && d.filter) { const [k, v] = Object.entries(d.filter)[0]; return { ok: true, columns: cols, rows: rows.filter(x => String(x[k]) === String(v)) }; }
    if (d.action === 'list' && d.filter) return { ok: true, columns: [], rows: [] };
    return R[d.action === 'list' ? 'list:' + d.sheet : d.action] || (d.action === 'list' ? { ok: true, rows: [] } : { ok: true }); };
  await ctx.route(/script\.google\.com/, rt => { let d = {}; try { d = JSON.parse(rt.request().postData() || '{}'); } catch (e) {} rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(ans(d)) }); });
  const page = await ctx.newPage(); const E = []; page.on('pageerror', e => E.push(e.message)); page.on('console', m => { if (m.type() === 'error') E.push('console: ' + m.text().slice(0, 300)); });
  await page.goto(srv.url + '/', { waitUntil: 'domcontentloaded' }); await page.fill('#code', '1234567890'); await page.press('#code', 'Enter');
  await page.waitForFunction(() => !!document.body.dataset.role); await page.waitForTimeout(800);
  await page.evaluate(id => { const a = document.createElement('a'); a.dataset.trip = id; a.href = '#'; document.body.appendChild(a); a.click(); a.remove(); }, trip);
  await page.waitForSelector('#tripXl > *', { timeout: 8000 }).catch(() => E.push('немає блоку «Довантаження»'));
  await page.waitForTimeout(300);
  if (S.form) {
    await page.click('#tripXlFix').catch(() => E.push('немає кнопки «Вказати основний рейс»'));
    await page.waitForSelector('#tfXl option[value="101"]', { state: 'attached', timeout: 8000 }).catch(() => E.push('у полі немає рейсу № 101'));
    await page.$eval('#tfExtra', e => { e.open = true; }).catch(() => {}); await page.selectOption('#tfXl', '101').catch(() => {});
    const note = await page.$eval('[data-c="Примітки"]', e => e.value).catch(() => '');
    if (!/^Довантаження до рейсу 1101-101\. Тент 22т ДОВАНТАЖЕННЯ/.test(note)) E.push('примітки: ' + note);
    const hn = await page.$eval('#tfXlNote', e => e.textContent).catch(() => ''); if (!/дописано/.test(hn)) E.push('немає «дописано»: ' + hn);
    if (process.env.TRUCKSWAP) { await page.selectOption('[data-c="Авто ID"]', '1202'); await page.waitForTimeout(300); const n2 = await page.$eval('[data-c="Примітки"]', e => e.value); if (/Довантаження до/.test(n2)) E.push('зміна машини не прибрала позначку: ' + n2); }
    await page.$eval('#tfXl', e => e.scrollIntoView({ block: 'center' }));
    await page.waitForTimeout(200);
  }
  const hs = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth); if (hs) E.push('горизонтальна прокрутка');
  const f = join(out, ['xload', st, w, theme].join('_') + '.png'); await page.screenshot({ path: f, fullPage: w < 600 && !S.form });
  console.log(f, E.length ? 'JS: ' + E.join('; ') : ''); errs += E.length; await ctx.close();
}
await browser.close(); srv.close(); process.exit(errs ? 1 : 0);
