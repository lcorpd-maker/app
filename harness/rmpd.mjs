#!/usr/bin/env node
// З-071 (15.12) Знімки вікна «Дані для RMPD» з картки рейсу: WIDTHS=1536,1280,390 THEMES=light,dark node harness/rmpd.mjs
// Штучний сервер (fixtures.json, ключі «rmpd.prep:<рейс>»; усе вигадане). FULL=1 — висока сторінка, щоб видно все вікно. Знімки — harness/out/rmpd_*.png.
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), out = join(root, 'harness', 'out');
const FX = JSON.parse(await readFile(join(root, 'harness', 'fixtures.json'), 'utf8'));
const SIZES = { 390: 844, 1280: 600, 1440: 790, 1536: 730, 1920: 950 };
const widths = (process.env.WIDTHS || '1440').split(',').map(Number), themes = (process.env.THEMES || 'light').split(',');
const role = process.env.ROLE || 'логіст';
// стан → рейс: CMR прочитала програма · фото є, не прочитане · після «Звірити з CMR» (імітація) · фото немає · картка в «Здоров'ї» (ROLE=адмін)
// done — RMPD уже є; nokey — фото є, ключа немає; notcmr — на фото не CMR; healthbad / healthnokey — картка з помилкою ключа / без ключа
const CASES = { cmr: '1101-101', photo: '1606-101', read: '1606-101', nocmr: '1303-101', done: '1101-101', nokey: '1606-101', notcmr: '1606-101', multi: '1101-101', multiread: '1101-101', add: '1303-101', sent: '1101-101', sentadd: '1101-101', sentno: '1303-101', health: '', healthbad: '', healthnokey: '', healthord: '' };
const isH = st => /^health/.test(st);
const J = o => JSON.parse(JSON.stringify(o));
// стан вікна для випадку (лише вигадані дані з fixtures.json)
const prepOf = (st, id) => { const q = J(FX.roles[role]['rmpd.prep:' + id] || { ok: false, error: 'немає' }); if (!q.cmr) return q;
  if (st !== 'done' && q.rmpd && q.rmpd.state === 'ok') q.rmpd = { state: 'none', label: 'RMPD ще немає' };   // у штучних даних рейс 1606 уже має RMPD — для інших станів показуємо «ще немає»
  if (st === 'done') q.rmpd = { state: 'ok', label: 'перевірено вручну', who: 'Тест', when: '17.12 10:00', has: true, linked: true };
  if (st === 'nokey') { q.cmr.keySet = false; q.cmr.canRead = false; q.cmr.off = 'nokey'; q.tips = ['Читання фото CMR вимкнено — скажіть керівнику або адміну. Поки що відправника, одержувача й номер CMR впишіть з фото.']; }
  if (st === 'notcmr') { q.cmr.notCmr = true; q.cmr.canRead = false; q.tips = []; q.warn.unshift('На останньому фото не CMR — натисніть «Додати інше фото CMR».'); }
  if (st === 'multi' || st === 'multiread') { const pk = q.cmr.photo || 'TD-M1', no = (q.fields.find(f => f.k === 'cmr') || {}).val || '0000001';   // кілька CMR (23.12), вигадані номери й ваги
    Object.assign(q.cmr, { note: 'Do przewozu dołączono również inne listy przewozowe CMR: nr 0000002; CMR bez numeru – 2 000 kg.', unread: 1, more: true,
      list: [{ id: pk, num: no, kg: 18000, sender: 'TOV TESTOVYI VYHAD', main: true }, { id: 'TD-M2', num: '0000002', kg: 5400, sender: 'TOV TESTOVYI VYHAD', unsure: true }, { id: 'TD-M3', num: '', kg: 2000, sender: 'ALFA TEST SP. Z O.O.', photos: 2 }] });
    q.tips = ['Заповнено з CMR № ' + no + ' (18 000 кг), інші 2 — у коментарі польською. Фото без номера з однаковою вагою вважаємо однією CMR — якщо це різні, допишіть у коментар.']; q.cmr.unread = 0; q.cmr.more = false;
    if (st === 'multiread') { q.cmr.unread = 1; q.cmr.more = true; q.cmr.note = 'Do przewozu dołączono również inne listy przewozowe CMR: nr 0000002; CMR bez numeru – 2 000 kg.'; q.cmr.list.forEach(m => { m.main = false; }); q.cmr.list[0].now = true; q.tips = ['Ще 1 фото CMR не прочитано — поки форму заповнено з CMR № ' + no + ', після читання програма обере найважчу.']; } }
  return q; };
// «Звірити з CMR» (імітація): поля, які дає CMR, — з прочитаного рейсу 1101-101, решта — свої
const readOf = id => { const q = prepOf('read', id), r = FX.roles[role]['rmpd.prep:1101-101'];
  q.fields = q.fields.map(f => { const o = r.fields.find(x => x.k === f.k); return o && (o.from === 'cmr' || o.from === 'ref') ? Object.assign({}, o) : f; });
  q.todo = q.fields.filter(f => f.todo).length; q.unsure = q.fields.filter(f => f.unsure).length; q.warn = r.warn.filter(w => !/Причіп/.test(w)); q.tips = [];
  q.cmr = Object.assign({}, r.cmr, { photo: q.cmr.photo }); return q; };
const pick = (process.env.STATES || Object.keys(CASES).filter(k => !isH(k)).join(',')).split(',');
const docOf = st => { const d = J(FX.roles[role]['tripdoc:' + CASES[st]] || {}); if (/^sent/.test(st) && d.sent && d.sent.lv === 'no') Object.assign(d.sent, { lv: 'need', t: 'Потрібен номер SENT — його ще немає', s: 'За МД (фото водія): пальне, мастила, нафтохімія, 17 434 кг' }); return d; };
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = await new Promise(res => { const s = createServer(async (q, r) => { const p = decodeURIComponent(q.url.split('?')[0]);
  try { const b = await readFile(join(root, p === '/' ? 'index.html' : p.slice(1))); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'text/html' }); r.end(b); } catch { r.writeHead(404); r.end(); } })
  .listen(0, '127.0.0.1', () => res({ url: 'http://127.0.0.1:' + s.address().port, close: () => s.close() })); });
await mkdir(out, { recursive: true });
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}); let errs = 0;
// вигадане «фото CMR» (лише текст-заглушка, без справжніх даних) — для tripdoc.photo
const PHOTO = await (async () => { const pg = await browser.newPage({ viewport: { width: 900, height: 1200 } });
  await pg.setContent('<body style="margin:0;font:22px serif;background:#f4f1e8;color:#222"><div style="padding:40px;border:3px solid #a33;margin:20px;height:1060px">' +
    '<h1 style="color:#a33">CMR · ВИГАДАНИЙ ЗРАЗОК</h1>' + ['1 Sender / Відправник: ТОВ «Тестовий Вигад», вул. Вигадана 1, 79000 Тестове, UA', '2 Consignee: Alfa Test Sp. z o.o., ul. Probna 5, Warszawa', '3 Place of delivery: DE', '4 Place of taking over: UA', '18 Carrier: …', '25 Tractor: BC0000AA'].map(x => '<p style="border-bottom:1px solid #a33;padding:14px 0">' + x + '</p>').join('') + '</div></body>');
  const b = await pg.screenshot({ type: 'jpeg', quality: 60 }); await pg.close(); return b.toString('base64'); })();
const PHOTO_NOT = await (async () => { const pg = await browser.newPage({ viewport: { width: 900, height: 1200 } });   // «не CMR»: вигаданий чек
  await pg.setContent('<body style="margin:0;font:26px monospace;background:#fff;color:#222"><div style="padding:60px 120px"><h1>ЧЕК · ВИГАДАНИЙ ЗРАЗОК</h1><p>АЗС «Тест» №0</p><p>ДП ............ 100,00</p><p>РАЗОМ ......... 100,00</p></div></body>');
  const b = await pg.screenshot({ type: 'jpeg', quality: 60 }); await pg.close(); return b.toString('base64'); })();
for (const theme of themes) for (const w of widths) for (const st of pick) { const trip = CASES[st];
  const ctx = await browser.newContext({ viewport: { width: w, height: process.env.FULL ? 3200 : (SIZES[w] || 800) }, serviceWorkers: 'block' });
  await ctx.addInitScript(t => { try { localStorage.setItem('theme', t); localStorage.setItem('navhint_v47', '1'); const o = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return /^news|^tour/i.test(k) ? '1' : o.call(this, k); }; } catch (e) {} }, theme);
  const R = FX.roles[role], rows = (R['list:Рейси'] || { rows: [] }).rows, cols = (R['list:Рейси'] || {}).columns || [];
  const ADDS = []; let PDFS = 0, PUT = null;
  const ans = d => {
    if (d.action === 'login.code' || d.action === 'me') return Object.assign({ token: 'mock' }, R.me, { sheets: (R.me.sheets || []).length ? R.me.sheets : [{ name: 'Рейси', columns: cols }] });
    if (d.action === 'batch') return { ok: true, results: (d.calls || []).map(ans) };
    if (d.action === 'tripdoc.add') { ADDS.push(d.op && d.op.kind); if (d.op && d.op.mime === 'application/pdf') PDFS++; return Object.assign({ ok: true }, docOf(st)); }
    if (d.action === 'tripdoc') return Object.assign({ ok: true }, docOf(st));
    if (d.action === 'rmpd.read') return readOf(d.tripId);
    if (d.action === 'rmpd.prep') return prepOf(st, d.tripId);
    if (d.action === 'sent.prep') return J(FX.roles[role]['sent.prep:' + d.tripId]);   // 24.12: «Дані для SENT»
    if (d.action === 'ech.fill.put') { PUT = d; return { ok: true, linked: true, min: 10 }; }
    if (d.action === 'ai.info') { const a = J(R['ai.info'] || { ok: true }); if (st === 'healthbad') a.err = { at: '2026-12-18T08:00:00Z', code: 'ключ', text: 'Ключ Claude не підходить — скажіть керівнику або адміну' }; if (st === 'healthnokey') Object.assign(a, { set: false, read30: 0, req30: 0, email: '' }); return a; }
    if (d.action === 'order.measure' && st === 'healthord') { const z = (ok, flag, bad, miss) => ({ ok, flag, bad, miss, none: 0 }); return { ok: true, max: 40, left: 28, n: 11, failed: 1, cost: 0.31, money: 0.026, sec: 14, by: { 'Фрахт': z(10, 1, 0, 0), 'Валюта': z(11, 0, 0, 0), 'Дата завантаження': z(9, 1, 1, 0), 'Дата розвантаження': z(7, 2, 0, 2), 'Звідки': z(11, 0, 0, 0), 'Куди': z(11, 0, 0, 0), 'Клієнт': z(8, 3, 0, 0), 'Авто ID': z(10, 0, 0, 1) } }; }   // З-096: замір читання заявок (вигадано)
    if (d.action === 'tripdoc.photo') return { ok: true, mime: 'image/jpeg', data: st === 'notcmr' ? PHOTO_NOT : PHOTO };
    if (d.action === 'trip.status') return { trip: null };
    if (d.action === 'list' && d.sheet === 'Рейси' && d.filter) return { ok: true, columns: cols, rows: rows.filter(x => String(x['Рейс ID']) === trip) };
    if (d.action === 'list' && d.filter) return { ok: true, columns: [], rows: [] };
    return R[d.action === 'list' ? 'list:' + d.sheet : d.action] || (d.action === 'list' ? { ok: true, rows: [] } : { ok: true }); };
  await ctx.route(/script\.google\.com/, rt => { let d = {}; try { d = JSON.parse(rt.request().postData() || '{}'); } catch (e) {} rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(ans(d)) }); });
  const page = await ctx.newPage(); const E = []; page.on('pageerror', e => E.push(e.message)); page.on('console', m => { if (m.type() === 'error') E.push('console: ' + m.text().slice(0, 300)); });
  await page.goto(srv.url + '/' + (isH(st) ? '#health' : ''), { waitUntil: 'domcontentloaded' }); await page.fill('#code', '1234567890'); await page.press('#code', 'Enter');
  await page.waitForFunction(() => !!document.body.dataset.role); await page.waitForTimeout(800);
  if (isH(st)) { await page.waitForSelector('#hlAi .hl-npf', { timeout: 8000 }).catch(() => E.push('немає картки «Дані для RMPD: читання CMR і пошта»')); await page.evaluate(() => { const o = document.getElementById('hlOrd'), h = o && o.firstChild ? o : document.getElementById('hlAi'); if (h) { h.scrollIntoView({ block: 'start' }); window.scrollBy(0, -80); } }); await page.waitForTimeout(300); }
  else {
  await page.evaluate(id => { const a = document.createElement('a'); a.dataset.trip = id; a.href = '#'; document.body.appendChild(a); a.click(); a.remove(); }, trip);
  if (/^sent/.test(st)) { await page.waitForSelector('[data-sprep]', { timeout: 8000, state: 'attached' }).catch(() => {}); await page.evaluate(() => document.querySelectorAll('#trip .tc-sec').forEach(d => { d.open = true; })); await page.waitForSelector('[data-sprep]', { timeout: 8000 }).catch(() => E.push('немає кнопки «Дані для SENT»')); if (process.env.CARD) await page.locator('.tbrd').first().screenshot({ path: join(out, 'sentcard_' + st + '_' + w + '_' + theme + '.png') }); await page.click('[data-sprep]').catch(() => {}); }
  else await page.waitForSelector('#tripRmpd', { timeout: 8000, state: 'attached' }).catch(() => E.push('немає кнопки «Дані для RMPD»'));
  await page.evaluate(() => document.querySelectorAll('#trip .tc-sec, #trip .tk-menu').forEach(d => { d.open = true; })); if (!/^sent/.test(st)) await page.evaluate(() => document.getElementById('tripRmpd').click()).catch(() => {}); await page.waitForSelector('.echsheet', { timeout: 8000 }).catch(() => E.push('вікно не відкрилось')); await page.waitForTimeout(500);
  if (st === 'add') {   // 23.12: кілька фото CMR за раз; PDF — підказка, не додається
    await page.setInputFiles('#rpFile', [{ name: 'a.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(PHOTO, 'base64') }, { name: 'b.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(PHOTO, 'base64') }, { name: 'c.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 test') }]).catch(e => E.push('немає поля файлу: ' + e.message));
    await page.waitForFunction(() => /Додано CMR: 3/.test(document.querySelector('.echsheet').textContent), null, { timeout: 15000 }).catch(() => E.push('немає «Додано CMR: 3»'));
    if (ADDS.length !== 3 || ADDS.some(k => k !== 'CMR') || PDFS !== 1) E.push('tripdoc.add: ' + JSON.stringify(ADDS) + ' pdf ' + PDFS); }
  if (st === 'sentadd') {   // 24.12: правки товарів ідуть у розширення; клік по кнопці одразу після поля не губиться
    await page.fill('[data-sgi="4"] [data-sg="qty"]', '1 230,5'); await page.click('[data-sgadd]'); await page.selectOption('[data-sgi="5"] [data-sg="cn"]', '6100'); await page.fill('[data-sgi="5"] [data-sg="name"]', 'ODZIEZ'); await page.click('[data-sgdel="0"]');
    const n = await page.locator('.sgd-r').count(); if (n !== 5) E.push('рядків товарів ' + n + ', а не 5');
    if (w >= 1100) { ctx.on('page', x => x.close().catch(() => {})); await page.click('#rpExt'); await page.waitForTimeout(600); const G = PUT && PUT.data && PUT.data.goods || []; if (!PUT || PUT.form !== 'sent' || G.length !== 5 || G[3].qty !== '1230.5' || G[4].cn !== '6100' || G[4].name !== 'ODZIEZ') E.push('у розширення пішло не те: ' + JSON.stringify(G)); } }
  if (st === 'read') { await page.click('#rpRead').catch(() => E.push('немає «Звірити з CMR»')); await page.waitForSelector('.ef-new', { timeout: 8000 }).catch(() => E.push('після читання немає позначок «нове з CMR»')); await page.waitForTimeout(500); }
  }
  const ov = await page.evaluate(() => [...document.querySelectorAll('.echsheet .ef, .echsheet .sgd-r')].filter(e => e.scrollWidth > e.clientWidth + 1).length); if (ov) E.push(ov + ' рядків виходять за межі');
  const hs = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth); if (hs) E.push('горизонтальна прокрутка');
  if (!isH(st)) { const nx = await page.evaluate(() => !document.querySelector('.rpsheet .dlg-x')); if (nx) E.push('у вікні немає хрестика «Закрити»');
    const lost = await page.evaluate(() => { const d = document.querySelector('.echsheet'); return d && d.getBoundingClientRect().right > innerWidth + 1; }); if (lost) E.push('вікно ширше за екран'); }
  if (process.env.DUMP) console.log(await page.evaluate(() => [...document.querySelectorAll('.rp-main > *')].map(e => { const r = e.getBoundingClientRect(), c = getComputedStyle(e); return e.tagName + '.' + e.className + ' h=' + Math.round(r.height) + ' mt=' + c.marginTop + ' mb=' + c.marginBottom + ' fs=' + c.fontSize; }).join('\n')));
  const f = join(out, ['rmpd', st, w, theme].concat(process.env.FULL ? ['full'] : []).join('_') + '.png'); await page.screenshot({ path: f });
  console.log(f, E.length ? 'JS: ' + E.join('; ') : ''); errs += E.length; await ctx.close();
}
await browser.close(); srv.close(); process.exit(errs ? 1 : 0);
