#!/usr/bin/env node
// 17.12: віконце машини з Конвеєра на головній логіста (етап 4) — на штучному сервері (вигадані дані).
// Відкриває віконце, карту, текст клієнту, форми дій на місці; перевіряє: віконце в межах екрана, без гортання вбік, контраст ≥ 4,5, без помилок JS,
// дії шлють на сервер саме ті поля. Знімки — у папку (за замовчуванням harness/out/l2x).
// CHROME=/usr/bin/google-chrome WIDTHS=1536,390 THEMES=light,dark node harness/l2x-shot.mjs
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), out = process.argv[2] || join(root, 'harness', 'out', 'l2x');
const FX = JSON.parse(await readFile(join(root, 'harness', 'fixtures.json'), 'utf8')), R = FX.roles['логіст'];
// у вигаданих даних усі причепи зайняті — додаємо один вільний, щоб перевірити вибір причепа
R.board = Object.assign({}, R.board, { trailers: (R.board.trailers || []).concat([{ id: 'P9', plate: 'BC0009XT', type: 'Тент' }]) });
const SIZES = { 390: 844, 1280: 600, 1440: 790, 1536: 730, 1920: 950 };
const widths = (process.env.WIDTHS || '1536,1280,390').split(',').map(Number), themes = (process.env.THEMES || 'light,dark').split(',');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = await new Promise(res => { const s = createServer(async (q, r) => { const p = decodeURIComponent(q.url.split('?')[0]);
  try { const b = await readFile(join(root, p === '/' ? 'index.html' : p.slice(1))); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'text/html' }); r.end(b); } catch { r.writeHead(404); r.end(); } })
  .listen(0, '127.0.0.1', () => res({ url: 'http://127.0.0.1:' + s.address().port, close: () => s.close() })); });
await mkdir(out, { recursive: true });

// перевірка віконця: межі екрана, гортання вбік, контраст тексту
const audit = () => {
  const w = document.querySelector('.l2x-pop'), res = { open: !!w, out: 0, hs: document.documentElement.scrollWidth - document.documentElement.clientWidth, low: [], wide: [] };
  if (!w) return res; const r = w.getBoundingClientRect(); res.out = Math.round(Math.max(0, -r.left, -r.top, r.right - innerWidth, r.bottom - innerHeight));
  w.querySelectorAll('*').forEach(e => { const b = e.getBoundingClientRect(); if (b.width && b.right > r.right + 2 && !e.closest('.l2x-osm')) res.wide.push((e.className || e.tagName) + ' +' + Math.round(b.right - r.right)); });
  const rgb = s => { const m = s.match(/[\d.]+/g); return m ? m.map(Number) : [0, 0, 0, 0]; };
  const lum = ([a, b, c]) => { const f = v => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; return 0.2126 * f(a) + 0.7152 * f(b) + 0.0722 * f(c); };
  const bgOf = el => { for (let e = el; e; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if ((c[3] ?? 1) > 0.5) return c; } return [255, 255, 255, 1]; };
  const tw = document.createTreeWalker(w, NodeFilter.SHOW_TEXT), seen = new Set();
  while (tw.nextNode()) { const t = tw.currentNode, el = t.parentElement; if (!t.textContent.trim() || !el || seen.has(el) || el.closest('[hidden]') || !el.getClientRects().length) continue; seen.add(el);
    const s = getComputedStyle(el), fg = rgb(s.color), bg = bgOf(el), a = fg[3] ?? 1, mix = fg.slice(0, 3).map((v, i) => v * a + bg[i] * (1 - a));
    const L1 = lum(mix), L2 = lum(bg), k = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05); if (k < 4.5) res.low.push(t.textContent.trim().slice(0, 30) + ' ' + k.toFixed(2)); }
  return res;
};

const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}); let bad = 0;
for (const theme of themes) for (const w of widths) {
  const ctx = await browser.newContext({ viewport: { width: w, height: SIZES[w] || 800 }, serviceWorkers: 'block' });
  await ctx.addInitScript(t => { try { localStorage.setItem('theme', t); const o = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return /^news|^tour|^navhint/i.test(k) ? '1' : o.call(this, k); }; } catch (e) {} }, theme);
  const calls = [];
  const ans = d => {
    if (d.action === 'login.code' || d.action === 'me') return Object.assign({ token: 'mock' }, R.me);
    if (d.action === 'batch') return { ok: true, results: (d.calls || []).map(ans) };
    if (/^(save|np\.link|park\.file\.add)$/.test(d.action)) { calls.push(d); return { ok: true }; }
    if (d.action === 'list' && d.sheet === 'Заявки') return { ok: true, rows: [{ 'Заявка ID': 'Z-1', 'Звідки': 'Познань', 'Куди': 'Львів', 'Дата завантаження': '2026-12-19', 'Клієнт': 'ТОВ «Альфа Логістик»' }] };
    if (d.action === 'rmpd.prep') return R['rmpd.prep:' + d.tripId] || { ok: false, error: 'немає у fixtures: rmpd.prep:' + d.tripId };
    return R[d.action === 'list' ? 'list:' + d.sheet : d.action] || (d.action === 'list' ? { ok: true, rows: [] } : { ok: true }); };
  await ctx.route(/script\.google\.com/, rt => { let d = {}; try { d = JSON.parse(rt.request().postData() || '{}'); } catch (e) {} rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(ans(d)) }); });
  const page = await ctx.newPage(), E = []; page.on('pageerror', e => { E.push('JS: ' + e.message); console.log('  JS: ' + e.message); });
  await page.goto(srv.url + '/', { waitUntil: 'domcontentloaded' }); await page.fill('#code', '1234567890'); await page.press('#code', 'Enter');
  await page.waitForFunction(() => !!document.body.dataset.role); await page.waitForTimeout(2500);
  const tag = [w, theme].join('-'), shot = async n => page.screenshot({ path: join(out, n + '-' + tag + '.png') });
  const check = async n => { const a = await page.evaluate(audit); const P = [];
    if (!a.open) P.push('віконце не відкрилось'); if (a.out > 1) P.push('за межами екрана ' + a.out + ' px'); if (a.hs > 0) P.push('вбік ' + a.hs);
    if (a.wide.length) P.push('ширше за віконце: ' + a.wide.slice(0, 3).join(', ')); if (a.low.length) P.push('контраст: ' + a.low.slice(0, 4).join('; '));
    console.log((P.length ? '✗ ' : '✓ ') + n + ' ' + tag + (P.length ? ' — ' + P.join(' · ') : '')); bad += P.length; await shot(n); await b64(n); };
  // знімок самого віконця в журнал (base64 JPEG): артефакти GitHub не завжди можна завантажити
  const b64 = async n => { if (!process.env.L2X_B64) return; try { const el = page.locator('.l2x-pop'); const buf = await (await el.count() ? el.first() : page).screenshot({ type: 'jpeg', quality: 55 }); console.log('B64 ' + n + '-' + tag + ' ' + buf.toString('base64')); } catch (e) {} };
  const why = async sel => console.log('  ? ' + sel + ' ' + JSON.stringify(await page.evaluate(q => { const e = document.querySelector(q); if (!e) return 'нема'; const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, h = document.elementFromPoint(x, y);
    return { r: [r.left, r.top, r.width, r.height].map(Math.round), vw: innerWidth, vh: innerHeight, hit: h ? (h.className || h.tagName) + (h.closest('.l2x-pop') ? ' (у віконці)' : '') : null }; }, sel)));
  const tap = async sel => { try { await page.click(sel, { timeout: 5000 }); } catch (e) { await why(sel); throw e; } };
  const conv = async id => { if (w <= 760 && !(await page.locator('#l2Conv [data-l2truck="' + id + '"]').count())) { const m = page.locator('#l2Conv [data-l2more="conv"]'); if (await m.count()) await m.first().click(); }
    await page.locator('#l2Conv [data-l2truck="' + id + '"]').first().click(); await page.waitForTimeout(700); };
  try {
    // 1. Віконце машини в рейсі (1303: GPS, документи, Що зробити)
    await conv('1303'); await check('1-vikontse');
    await page.click('.l2x-pop [data-l2xmap]'); await page.waitForTimeout(400); await check('2-karta');
    await page.click('.l2x-pop [data-l2xcli]'); await page.waitForTimeout(300); await check('3-klientu');
    // 2. Закрити рейс — у віконці
    await page.keyboard.press('Escape'); await conv('1303');
    const cl = page.locator('.l2x-pop [data-l2a="trip"]', { hasText: 'Закрити рейс' }); if (await cl.count()) { await cl.first().click(); await page.waitForTimeout(300); await check('4-zakryty'); await tap('.l2x-pop [data-l2xgo="close"]'); await page.waitForTimeout(800); await check('5-zakryto'); }
    else console.log('· немає «Закрити рейс» у віконці 1303 ' + tag);
    // 3. Документ (техогляд причепа) і Нова пошта — у «Терміновому»
    await page.keyboard.press('Escape');
    for (const [lab, n, grp] of [['Документ', '6-dokument', 'Документи машин'], ['Нова пошта', '7-np', 'Закрити рейси'], ['Подати RMPD', '8-rmpd', 'Кордон']]) {
      if (!(await page.locator('#l2Urg button[data-l2a]:visible', { hasText: lab }).count())) {   // «Термінове» згруповане — розгортаємо «ще N» і групу
        const m = page.locator('#l2Urg [data-l2more="urg"]:visible'); if (await m.count() && (await m.first().getAttribute('aria-expanded')) !== 'true') { await m.first().click(); await page.waitForTimeout(400); }
        const g = page.locator('#l2Urg [data-l2g]:visible', { hasText: grp }); if (await g.count()) { await g.first().click(); await page.waitForTimeout(400); } }
      const b = page.locator('#l2Urg button[data-l2a]:visible', { hasText: lab });
      if (await b.count()) console.log('  кнопка: ' + (await b.first().evaluate(x => x.outerHTML.slice(0, 160)))); if (!(await b.count())) { console.log('· немає «' + lab + '» у Терміновому ' + tag + ': є ' + JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('#l2Urg button')].map(x => x.textContent.trim().slice(0, 24)).slice(0, 14)))); continue; }
      await b.first().scrollIntoViewIfNeeded(); await b.first().click(); await page.waitForTimeout(60);
      console.log('  після натиску: ' + JSON.stringify(await page.evaluate(() => ({ f: document.querySelectorAll('#l2Urg .l2x-f').length, home: !document.getElementById('home').hidden, vis: [...document.querySelectorAll('main > section, #main > section')].filter(x => !x.hidden).map(x => x.id).join(','), np: [...document.querySelectorAll('#l2Urg [data-l2a="np"]')].map(x => x.dataset.trip + (x.offsetParent ? '' : ' схов')).join(' ') }))));
      await page.waitForTimeout(340);
      if (lab === 'Подати RMPD') {   // З-085: відкриває вікно «Дані для RMPD» (не форму на місці)
        await page.waitForSelector('.rpsheet .ef', { timeout: 3000 }).catch(() => {});
        const q = await page.evaluate(() => { const x = document.querySelector('.rpsheet'); if (!x) return null; const r = x.getBoundingClientRect(); return { right: r.right - innerWidth, n: x.querySelectorAll('.ef').length, txt: x.textContent.slice(0, 80) }; });
        const ok = q && q.n > 0 && q.right <= 1; console.log((ok ? '✓ ' : '✗ ') + n + ' ' + tag + (q ? ' — полів ' + q.n + ': ' + q.txt.replace(/\s+/g, ' ') : ' — вікно «Дані для RMPD» не відкрилось')); if (!ok) bad++;
        await page.screenshot({ path: join(out, n + '-' + tag + '.png') }); await page.keyboard.press('Escape'); await page.waitForTimeout(300);
        if (await page.locator('.rpsheet').count()) { console.log('✗ ' + n + ' ' + tag + ' — вікно не закрилось клавішею Esc'); bad++; }
        continue;
      }
      const f = await page.evaluate(() => { const x = document.querySelector('#l2Urg .l2x-f'); if (!x) return null; const r = x.getBoundingClientRect(); return { right: r.right - innerWidth, txt: x.textContent.slice(0, 120) }; });
      if (!f) { console.log('✗ ' + n + ' ' + tag + ' — форма не відкрилась (url ' + page.url() + ')'); bad++; if (!page.url().endsWith('/')) await page.goBack(); continue; }
      console.log((f.right > 1 ? '✗ ' : '✓ ') + n + ' ' + tag + ' — ' + f.txt.replace(/\s+/g, ' ')); if (f.right > 1) bad++;
      await page.screenshot({ path: join(out, n + '-' + tag + '.png') }); if (process.env.L2X_B64) { const buf = await page.locator('#l2Urg .l2x-f').first().screenshot({ type: 'jpeg', quality: 55 }); console.log('B64 ' + n + '-' + tag + ' ' + buf.toString('base64')); }
      if (lab === 'Нова пошта') { await page.fill('#l2Urg .l2x-f [data-l2xv="ttn"]', '20450000000000'); await page.click('#l2Urg [data-l2xgo="np"]'); await page.waitForTimeout(500); }
      else { const c = page.locator('#l2Urg .l2x-f [data-l2xno]'); if (await c.count()) await c.first().click(); }
    }
    // 4. Машина без причепа (2011) — вказати причіп; підібрати вантаж
    await conv('2011'); await check('9-bez-prychepa');
    if (await page.locator('.l2x-pop [data-l2xtrl]').count()) { await page.click('.l2x-pop [data-l2xtrl]'); await page.waitForTimeout(300); await check('10-prychip'); const ts = await page.evaluate(() => [...document.querySelectorAll('.toast')].map(t => t.textContent.trim()).join(' | ')); if (ts) console.log('  toast: ' + ts); await tap('.l2x-pop [data-l2xgo="trl"]'); await page.waitForTimeout(600); await check('11-prychip-ok'); }
    if (await page.locator('.l2x-pop [data-l2xnext]').count()) { await page.click('.l2x-pop [data-l2xnext]'); await page.waitForTimeout(300); await check('12-vantazh'); }
  } catch (e) { E.push('сценарій: ' + e.message.split('\n')[0]); await shot('zbij'); }
  for (const c of calls) console.log('  → ' + c.action + ' ' + JSON.stringify(c.sheet ? { sheet: c.sheet, row: c.row } : Object.assign({}, c, { action: undefined, data: c.data ? '[файл]' : undefined, token: undefined })));
  if (E.length) { console.log('✗ ' + tag + ' — ' + E.join('; ')); bad += E.length; }
  await ctx.close();
}
await browser.close(); srv.close(); process.exit(bad ? 1 : 0);
