// «Документи парку» / «Документи водіїв» (п. 15): знімки на штучному сервері; строки вигадані, густі — як у справжньому парку.
// CHROME=/usr/bin/google-chrome node harness/pdocs-shot.mjs [папка]   (ONLY=частина назви)
import { chromium } from 'playwright';
import { readFile, mkdir } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), out = process.argv[2] || join(root, 'harness', 'out', 'pdocs'); await mkdir(out, { recursive: true });
const FX = JSON.parse(await readFile(join(root, 'harness', 'fixtures.json'), 'utf8'));
const iso = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const T = ['Зелена картка', 'Автоцивілка', 'Техогляд', 'Білий сертифікат', 'Митне свідоцтво', 'Легалізація тахографа', 'CMR-страхування', 'Ліцензійна картка'], P = ['Техогляд', 'Страхування'], W = ['Закордонний паспорт', 'Посвідчення водія', 'Код 95', 'Свідоцтво АДР', 'Страхування (закордон)'];
let n = 0; const mk = (types, i, bad) => types.map((t, j) => { if ((i * 7 + j * 3) % 19 === 5) return { type: t, missing: true }; const left = bad[i + '|' + t] ?? 60 + (i * 97 + j * 131) % 640;
  return { id: 'T' + ++n, type: t, num: (i + j) % 3 ? String(100000 + (i * 7919 + j * 104729) % 899999) : '', until: iso(left), left, lvl: '', file: (i + j) % 2 === 0, h: 'h0', src: j % 2 ? 'Маршрути → зелена карта' : 'програма · Ольга', pass: t === 'Закордонний паспорт' || undefined }; });
const park = R => { const p = JSON.parse(JSON.stringify(R.park)); delete p.docs;
  p.trucks.filter(t => t.active).forEach((t, i) => { t.docs = mk(T, i, { '0|Техогляд': -3, '2|Зелена картка': 6, '3|Автоцивілка': 12, '5|Зелена картка': 21, '5|CMR-страхування': 24, '7|Митне свідоцтво': 14, '1|Легалізація тахографа': 28 }); });
  p.trailers.forEach((t, i) => { t.docs = mk(P, i, { '1|Техогляд': -9, '3|Страхування': 17 }); }); p.drivers.forEach((t, i) => { t.docs = mk(W, i, { '1|Код 95': -3, '2|Закордонний паспорт': 25, '4|Страхування (закордон)': 9, '6|Посвідчення водія': 13 }); }); return p; };
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = await new Promise(res => { const s = createServer(async (q, r) => { const p = decodeURIComponent(q.url.split('?')[0]); try { const b = await readFile(join(root, p === '/' ? 'index.html' : p.slice(1))); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'text/html' }); r.end(b); } catch { r.writeHead(404); r.end(); } }).listen(0, '127.0.0.1', () => res({ url: 'http://127.0.0.1:' + s.address().port, close: () => s.close() })); });
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--lang=uk-UA'], env: { ...process.env, LANGUAGE: 'uk', LANG: 'uk_UA.UTF-8' } }); let bad = 0;
async function run([role, W_, H, theme]) {
  const R = JSON.parse(JSON.stringify(FX.roles[role])), PK = park(R), sent = [];
  const BT = R.board && R.board.trucks || [], bA = BT.find(x => PK.trucks.some(t => t.active && t.id === x.id)), wB = PK.drivers.find(w => w.docs.some(d => d.type === 'Код 95' && d.left < 0)), pB = PK.trailers.find(t => t.docs.some(d => d.type === 'Техогляд' && d.left < 0));
  if (bA) { bA.trailer = pB.plate; wB.truck = bA.id; PK.drivers.forEach(w => { if (w !== wB && w.truck === bA.id) w.truck = ''; }); bA.problems = [{ k: 'doc', left: -9, urgent: true, t: 'Причіп: Техогляд — прострочено з 13.12.2026' }, { k: 'doc', left: -3, urgent: true, t: 'Код 95 — прострочено з 19.12.2026' }, { k: 'tir', left: 3, urgent: true, t: 'ТІР 123 — до 25.12.2026' }]; }
  let slow = 0;
  const answer = d => { if (d.action === 'login.code' || d.action === 'me') return Object.assign({ token: 'mock' }, R.me, (R.me.sheets || []).length ? {} : { sheets: Object.keys(R).filter(k => k.startsWith('list:')).map(k => ({ name: k.slice(5) })) }); if (d.action === 'batch') return { ok: true, results: (d.calls || []).map(answer) }; if (d.action === 'park') return PK.down ? { ok: false, error: 'Сервер не відповідає' } : PK;
    if (d.action === 'save') { if (PK.fail) return { ok: false, error: 'Зараз хтось інший зберігає дані — спробуйте ще раз за кілька секунд', code: 'busy' }; if (d.ifHash) { const y = [].concat(PK.trucks, PK.trailers, PK.drivers).flatMap(x => x.docs).find(z => z.id === d.row['Документ ID']); if (y && y.h !== d.ifHash) return { ok: false, code: 'conflict', error: 'Поки ви редагували, цей запис змінив хтось інший. Перегляньте нову версію.' }; } sent.push(d); [].concat(PK.trucks, PK.trailers, PK.drivers).forEach(x => x.docs.forEach(y => { if (y.id === d.row['Документ ID']) { if (d.row['Діє до']) y.until = d.row['Діє до']; if ('Номер' in d.row) y.num = d.row['Номер']; y.src = 'програма · Тест'; y.h = 'h' + sent.length; } })); return { ok: true, row: d.row }; }
    const k = d.action === 'list' ? 'list:' + d.sheet : d.action === 'hist' ? 'hist:' + (d.kind || 'truck') : d.action; return R[k] || (d.action === 'list' ? { ok: true, rows: [] } : { ok: true }); };
  const ctx = await browser.newContext({ viewport: { width: W_, height: H }, serviceWorkers: 'block', locale: 'uk-UA' });
  await ctx.addInitScript(([t, r]) => { localStorage.setItem('theme', t); localStorage.setItem('navhint_v47', '1'); for (const x of ['tour1_', 'tour2_']) localStorage.setItem(x + r, '1'); const o = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return /^news/i.test(k) ? '1' : o.call(this, k); }; }, [theme, role]);
  await ctx.route(/script\.google\.com/, async rt => { let d = {}; try { d = JSON.parse(rt.request().postData() || '{}'); } catch (e) {} if (slow && /park/.test(JSON.stringify(d))) await new Promise(z => setTimeout(z, slow)); rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(answer(d)) }); });
  const page = await ctx.newPage(), errs = []; page.on('pageerror', e => errs.push(e.message)); await page.goto(srv.url + '/', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#code', { state: 'visible' }); await page.fill('#code', '1234567890'); await page.press('#code', 'Enter'); await page.waitForFunction(() => !!document.body.dataset.role, null, { timeout: 30000 }); await page.waitForTimeout(1200);
  const pre = [role, W_, theme].join('-'), snap = async nm => { await page.waitForTimeout(250); const r = await page.evaluate(() => { const o = []; document.querySelectorAll('.pd-c,.pd-c em,.pd-h span,.pd-st,.pd-dn,.pd-who').forEach(e => { if (e.offsetParent && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).textOverflow !== 'ellipsis') o.push(e.className + ':' + e.textContent.slice(0, 24)); }); return { hs: document.documentElement.scrollWidth - document.documentElement.clientWidth, o: o.slice(0, 5) }; });
    if (r.hs > 0 || r.o.length || errs.length) bad++; console.log((r.hs > 0 || r.o.length || errs.length ? '✗ ' : '✓ ') + pre + '-' + nm, JSON.stringify(r), errs.join('|')); await page.screenshot({ path: join(out, pre + '-' + nm + '.png') }); };
  const nav = async id => { await page.evaluate(id => { location.hash = '#' + id; }, id); await page.waitForTimeout(500); if (await page.evaluate(() => document.querySelector('#park').hidden)) await page.evaluate(id => { const b = [...document.querySelectorAll('[data-nav]')].find(x => x.dataset.nav === id); b && b.click(); }, id); await page.waitForSelector('#park:not([hidden]) #pkTabs button'); };
  await nav('park'); await snap('0-вкладка'); await page.click('[data-pdtab="docs"]'); await snap('1-парк');
  await page.click('.pd-r:not(.pd-h) .pd-who'); await snap('2-панель');
  await page.fill('#pkEdUntil', iso(362)); await page.click('[data-pdsave]'); await page.waitForTimeout(900); await snap('3-збережено'); if (!sent.length || sent[0].row['Діє до'] !== iso(362)) { bad++; console.log('✗ не збережено', JSON.stringify(sent)); }
  if (W_ < 1024) await page.click('.back[data-pdx]');
  await page.click('[data-pkk="trailers"]'); await snap('4-причепи');
  await nav('drivers'); await page.waitForTimeout(300); if (!await page.$('.pd-mx')) await page.click('[data-pdtab="docs"]'); await snap('5-водії'); await page.click('.pd-r:not(.pd-h) .pd-who'); await snap('6-водій-панель');
  // поведінка: чернетка, скан, помилка, перехід між вкладками меню
  const chk = (c, m) => { if (!c) bad++; console.log((c ? '✓ ' : '✗ ') + pre + ' ' + m); }, wide = W_ >= 1024;
  await nav('park'); chk(await page.evaluate(() => !document.querySelector('#park').classList.contains('pd-open') && document.querySelector('#pkTabs').offsetParent), 'після переходу в меню вкладки видно');
  await page.click('[data-pdtab="docs"]'); await page.click('.pd-r:not(.pd-h) .pd-who'); await page.fill('#pkEdUntil', iso(1500)); await page.setInputFiles('#pkEdFile', { name: 'техогляд.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('x') });
  chk((await page.textContent('.pd-file')).includes('техогляд.jpg'), 'назву вибраного скану видно'); await snap('7-скан');
  if (wide) { await page.fill('#pkSearch', 'а'); await page.fill('#pkSearch', ''); } await page.click('.pd-panel [data-pded]');
  const other = await page.$('.pd-panel .pd-dh .btn:text("Продовжити")'); chk(!!other, 'чернетка лишилась'); if (other) await other.click();
  chk(await page.inputValue('#pkEdUntil') === iso(1500) && await page.evaluate(() => document.querySelector('#pkEdFile').files.length === 1), 'дата й скан на місці');
  PK.fail = true; await page.click('[data-pdsave]'); await page.waitForTimeout(700); chk(await page.inputValue('#pkEdUntil') === iso(1500) && await page.isEnabled('[data-pdsave]'), 'помилка: внесене лишилось'); await snap('8-помилка'); PK.fail = false;
  const n0 = sent.length; await page.click('[data-pdsave]'); await page.waitForTimeout(900); chk(sent.length === n0 + 1 && !('Номер' in sent[n0].row), 'надіслано лише змінене поле'); chk(!await page.$('.pd-dr'), 'після збереження чернетки немає');
  await page.click('[data-pdx]'); if (wide) { await page.fill('#pkSearch', 'щщщ'); await snap('9-порожньо'); await page.fill('#pkSearch', ''); }
  await nav('drivers'); await page.click('[data-pdtab="docs"]'); if (wide) { await page.click('[data-pdt="ees"]'); chk(!!await page.$('#pdEes.on') && !await page.$('#pkEdUntil'), '«Дні в ЄС» веде до EES'); }
  if (wide) for (const re of [false, true]) {   // колега змінив номер, поки я вношу дату (re — і список встиг оновитися)
    if (await page.$('.pd-panel')) await page.click('[data-pdx]'); const row = page.locator('.pd-r:not(.pd-h)').nth(2); await row.locator('.pd-c').nth(2).click(); const id = await row.getAttribute('data-pdr'), t = await page.getAttribute('[data-pdsave]', 'data-pdsave'), y = PK.drivers.find(x => x.id === id).docs.find(z => z.type === t);
    await page.fill('#pkEdUntil', iso(re ? 800 : 700)); y.num = 'NEW77' + +re; y.h = 'чужий' + +re; if (re) { await page.click('#pkFresh button'); await page.waitForTimeout(600); }
    const m = sent.length; await page.click('[data-pdsave]'); await page.waitForTimeout(900); chk(sent.length === m && (await page.textContent('.pd-cf')).includes('NEW77' + +re), 'чужу зміну показано'); if (!re) await snap('11-двоє');
    await page.click('[data-pdsave]'); await page.waitForTimeout(900); chk(sent.length === m + 1 && !('Номер' in sent[m].row) && y.num === 'NEW77' + +re && y.until === iso(re ? 800 : 700), 'чужий номер не стерто, моя дата записана'); }
  if (wide) { await page.locator('.pd-panel [data-pded]').last().click(); chk(await page.evaluate(() => { const b = document.querySelector('[data-pdsave]').getBoundingClientRect(), x = document.querySelector('.pd-x').getBoundingClientRect(); return b.bottom <= innerHeight && b.top > 60 && x.top >= 60 && x.bottom < innerHeight; }), '«Зберегти» і ✕ у полі зору'); await snap('12-нижній'); }
  if (wide && PK.can && PK.can.eu && PK.can.passKeep) {   // паспорт: записано, а список не перечитався — на екрані вже нова дата
    await page.click('[data-pdx]'); await page.locator('.pd-r:not(.pd-h)').nth(1).locator('.pd-c').first().click(); await page.fill('#pkEdUntil', iso(3000)); if (!await page.inputValue('#pkEdNum') && !/зараз/.test(await page.getAttribute('#pkEdNum', 'placeholder'))) await page.fill('#pkEdNum', 'AB123456'); PK.down = true; await page.click('[data-pdsave]'); await page.waitForTimeout(1500);
    const dt = iso(3000).split('-').reverse().join('.'); chk((await page.textContent('.pd-panel')).includes('до ' + dt + '✔ оновлено') && /збережено/.test(await page.textContent('.toast')), 'паспорт: нова дата на екрані й без перечитування'); PK.down = false; }
  else if (wide) console.log('· паспорт не перевірено: у зразкових даних немає права');
  await page.keyboard.press('Escape'); chk(!await page.$('.pd-panel'), 'Esc закриває панель');
  await nav('park'); await page.click('[data-pdtab="docs"]'); await page.click('[data-pkk="trucks"]'); const deep = page.locator('.pd-r:not(.pd-h) .pd-who').nth(9); await deep.scrollIntoViewIfNeeded(); await page.evaluate(() => scrollBy(0, 200)); const y0 = await page.evaluate(() => scrollY); await deep.click(); await snap('10-гортання');
  chk(await page.evaluate(() => { const b = [...document.querySelectorAll('[data-pdx]')].find(y => y.offsetParent), r = b.getBoundingClientRect(), h = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !!h && !!h.closest('[data-pdx]'); }), 'закриття панелі не під шапкою');
  await page.click('[data-pdx]:visible'); chk(Math.abs(await page.evaluate(() => scrollY) - y0) < 60, 'список лишився на тому ж місці');
  // «Оновити дату» з Дошки: причіп і водій — свої панелі, ТІР — «Дозволи»; не тягач
  if (wide && bA) { const st = () => page.evaluate(() => ({ h: document.querySelector('#pkH').textContent, seg: (document.querySelector('#pkSeg [aria-pressed="true"]') || {}).textContent || '', who: (document.querySelector('.pd-pt h2') || {}).textContent || '', t: (document.querySelector('[data-pdsave]') || { dataset: {} }).dataset.pdsave || '', hid: document.querySelector('#park').hidden }));
    for (const [n, ok] of [[0, x => x.who === pB.plate && x.t === 'Техогляд'], [1, x => x.h === 'Водії' && x.who === wB.name && x.t === 'Код 95'], [2, x => /Дозволи/.test(x.seg) && !x.who]]) {
      await page.evaluate(() => { location.hash = '#board'; }); await page.waitForTimeout(900);
      await page.evaluate(id => { const e = [...document.querySelectorAll('#board [data-truck],#board [data-bsel],#board [data-t],#board [data-id],#board [data-btr]')].find(x => Object.values(x.dataset).includes(id)); if (e && !document.querySelector('[data-bpdoc]')) e.click(); }, bA.id); await page.waitForTimeout(600);
      const b = page.locator('[data-bpdoc]').nth(n); if (!await b.count()) { bad++; console.log('✗ ' + pre + ' на Дошці немає «Оновити дату» №' + n); continue; } await b.evaluate(x => x.click()); await page.waitForTimeout(700); const x = await st(); chk(ok(x), '«Оновити дату» з Дошки №' + n + ' ' + JSON.stringify(x)); } }
  // недописана дата не зникає під час фонового оновлення
  if (wide) { await nav('park'); if (!await page.$('.pd-mx')) await page.click('[data-pdtab="docs"]'); slow = 1200; await page.click('#pkFresh button'); await page.click('.pd-r:not(.pd-h) .pd-who'); await page.focus('#pkEdUntil'); await page.keyboard.type('12'); await page.waitForTimeout(1900); slow = 0;
    chk(await page.evaluate(() => { const u = document.querySelector('#pkEdUntil'); return !!u && document.activeElement === u && u.validity.badInput; }), 'недописана дата лишилась після фонового оновлення'); await page.keyboard.press('Escape'); }
  // старі посилання на «Документи» ведуть у нові вкладки; у меню окремого пункту немає
  chk(!await page.$('#nav [data-nav="docs"]'), 'пункту «Документи» в меню немає');
  await page.evaluate(() => { location.hash = '#home'; }); await page.waitForTimeout(500); await page.evaluate(() => { location.hash = '#docs'; }); await page.waitForTimeout(700);
  chk(await page.evaluate(() => !document.querySelector('#park').hidden && document.querySelector('[data-pdtab="docs"]').getAttribute('aria-pressed') === 'true'), 'адреса #docs відкриває «Документи парку»');
  const go2 = await page.$('[data-pdgo]'); if (go2) { await go2.click(); await page.waitForTimeout(400); chk(await page.textContent('#pkH') === 'Водії' && !!await page.$('.pd-mx'), 'посилання «у водіїв прострочено» веде до водіїв'); await snap('13-перехід'); }
  await ctx.close();
}
await Promise.all([['логіст', 1536, 730, 'light'], ['логіст', 1536, 730, 'dark'], ['керівник', 1280, 600, 'light'], ['керівник', 390, 844, 'light']].filter(x => !process.env.ONLY || x.join('-').includes(process.env.ONLY)).map(x => run(x).catch(e => { bad++; console.log('✗', x.join('-'), e.message.slice(0, 300)); })));
await browser.close(); srv.close(); process.exit(bad ? 1 : 0);
