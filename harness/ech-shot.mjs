#!/usr/bin/env node
// 18.12 Знімки діалогу «Підготувати реєстрацію в єЧергу» (розділ 9): WIDTHS=1440,390 THEMES=light,dark node harness/ech-shot.mjs
// Штучний сервер (fixtures.json, ключ «ech.prep:<рейс>» — той самий код сервера на вигаданих даних). Знімки — harness/out/ech_*.png.
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), out = join(root, 'harness', 'out');
const FX = JSON.parse(await readFile(join(root, 'harness', 'fixtures.json'), 'utf8'));
const SIZES = { 390: 844, 1280: 600, 1440: 790, 1536: 730, 1920: 950 };
const widths = (process.env.WIDTHS || '1440,390').split(',').map(Number), themes = (process.env.THEMES || 'light,dark').split(',');
const role = process.env.ROLE || 'логіст', trip = process.env.TRIP || '1303-101';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = await new Promise(res => { const s = createServer(async (q, r) => { const p = decodeURIComponent(q.url.split('?')[0]);
  try { const b = await readFile(join(root, p === '/' ? 'index.html' : p.slice(1))); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'text/html' }); r.end(b); } catch { r.writeHead(404); r.end(); } })
  .listen(0, '127.0.0.1', () => res({ url: 'http://127.0.0.1:' + s.address().port, close: () => s.close() })); });
await mkdir(out, { recursive: true });
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}); let errs = 0;
const R = FX.roles[role], cols = (R['list:Рейси'] || {}).columns || [];
const PUT = [];
const ans = d => { if (process.env.DBG) console.log('act', d.action, d.tripId || '');
  if (d.action === 'login.code' || d.action === 'me') return Object.assign({ token: 'mock' }, R.me, { sheets: (R.me.sheets || []).length ? R.me.sheets : [{ name: 'Рейси', columns: cols }] });
  if (d.action === 'batch') return { ok: true, results: (d.calls || []).map(ans) };
  if (d.action === 'ech.phone.save') return { ok: true, saved: true, workerId: d.workerId, phone: '+380501112233', phoneCode: '+380', phoneLocal: '501112233' };
  if (d.action === 'ech.fill.put') { PUT.push(d); return process.env.SEND === 'fail' ? { ok: false, error: 'немає такої дії' } : process.env.SEND === 'nolink' ? { ok: true, linked: false } : { ok: true, linked: true, form: 'ech', trip: d.data && d.data.trip, min: 10 }; }   // 21.12: дані розширенню без копіювання
  if (d.action === 'ech.ext.link') return { ok: true, token: 'lkxTEST' };
  if (d.action === 'ech.prep') { let r = R['ech.prep:' + d.tripId]; if (r && process.env.PAIR) { r = JSON.parse(JSON.stringify(r)); const a = r.drivers[0]; a.src = 'водій рейсу'; r.others = [Object.assign({}, a, { id: 'X2', last: 'Другий', first: 'Денис', src: 'з таблиці «Водій на авто», на машині з 05.12' })]; } return r ? Object.assign({}, r, process.env.EXT ? { extLinked: process.env.EXT !== 'off' } : {}) : { ok: false, error: 'немає в fixtures' }; }   // EXT=off — розширення не підключене (видно до кнопки)
  return R[d.action === 'list' ? 'list:' + d.sheet : d.action] || (d.action === 'list' ? { ok: true, rows: [] } : { ok: true }); };
for (const theme of themes) for (const w of widths) {
  const ctx = await browser.newContext({ viewport: { width: w, height: SIZES[w] || 800 }, serviceWorkers: 'block', ...(process.env.PHONE ? { userAgent: 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36' } : {}) });
  await ctx.addInitScript(t => { try { localStorage.setItem('theme', t); localStorage.setItem('navhint_v47', '1'); const o = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return /^news|^tour/i.test(k) ? '1' : o.call(this, k); }; } catch (e) {} }, theme);
  await ctx.route(/script\.google\.com/, rt => { let d = {}; try { d = JSON.parse(rt.request().postData() || '{}'); } catch (e) {} rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(ans(d)) }); });
  const page = await ctx.newPage(); const E = []; page.on('pageerror', e => E.push(e.message)); page.on('console', m => { if (process.env.DBG) console.log('c', m.type(), m.text().slice(0,200)); if (m.type() === 'error') E.push('console: ' + m.text().slice(0, 300)); });
  await page.goto(srv.url + '/', { waitUntil: 'domcontentloaded' }); await page.fill('#code', '1234567890'); await page.press('#code', 'Enter');
  await page.waitForFunction(() => !!document.body.dataset.role); await page.waitForSelector('#l2', { timeout: 8000 }).catch(() => E.push('немає #l2'));
  await page.waitForTimeout(1200);
  await page.evaluate(id => { const w = document.createElement('div'); w.id = 'l2Urg'; w.hidden = true; const b = document.createElement('button'); b.dataset.l2a = 'ech'; b.dataset.trip = id; w.appendChild(b); document.getElementById('l2').appendChild(w); b.click(); setTimeout(() => w.remove(), 50); }, trip);
  if (!(await page.$('.echsheet'))) { const b = page.getByRole('button', { name: 'Підготувати реєстрацію в єЧергу' }).first(); await b.waitFor({ timeout: 8000 }).catch(() => {}); if (await b.count()) await b.click(); }
  await page.waitForSelector('.echsheet', { timeout: 8000 }).catch(async () => { E.push('немає діалогу .echsheet: ' + await page.evaluate(() => (document.getElementById('l2') ? 'l2 є, onclick=' + !!document.getElementById('l2').onclick + ', n=' + document.querySelectorAll('#l2').length : 'l2 немає') + ' · role=' + document.body.dataset.role + ' · ' + (document.querySelector('.toast') || {}).textContent)); });
  await page.waitForTimeout(300);
  const hs = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth); if (hs) E.push('горизонтальна прокрутка');
  const over = await page.evaluate(() => [...document.querySelectorAll('.echsheet *')].filter(e => { const r = e.getBoundingClientRect(), p = e.closest('.echsheet').getBoundingClientRect(); return r.width && (r.right > p.right + 1 || r.left < p.left - 1); }).length); if (over) E.push(over + ' елементів за межами діалогу');
  if (E.length) { console.log('ВАДИ: ' + E.join('; ')); errs++; await ctx.close(); continue; }
  // З-079: «Змінити» прямо у вікні — марка (лише для цієї реєстрації), телефон (у картку водія), «з вантажем» (список) і скопійовані дані
  if (process.env.EDIT) {
    const edit = async (k, v, sel) => { await page.click('[data-eed="' + k + '"]'); if (sel) await page.selectOption('[data-eform] [name=v]', v); else await page.fill('[data-eform] [name=v]', v); if (k === 'truck.brand') await page.locator('.echsheet').screenshot({ path: join(out, ['ech', w, theme, 'edit'].join('_') + '.png') }); await page.click('[data-eform] [type=submit]'); await page.waitForSelector('[data-eform]', { state: 'detached' }); };
    await edit('truck.brand', 'Тестмарка'); await edit('d0.phone', '050 111 22 33'); await edit('cargo.has', 'Так', true);
    await page.click('[data-eed="d0.phone"]'); await page.fill('[data-eform] [name=v]', 'abc'); await page.click('[data-eform] [type=submit]');
    if (!(await page.$('[data-eform] .ef-note.bad'))) E.push('поганий телефон не відхилено'); await page.click('[data-ecancel]');
    const J = await page.evaluate(async () => { let t = ''; navigator.clipboard.writeText = async x => { t = x; }; document.getElementById('ecAll').click(); await new Promise(r => setTimeout(r, 300)); return t; });
    let o = {}; try { o = JSON.parse(J); } catch (e) { E.push('дані для розширення не JSON'); }
    if (!(o.truck && o.truck.brand === 'Тестмарка' && o.drivers[0].phone === '+380501112233' && o.drivers[0].phoneCode === '+380' && o.cargo.has === true && /для вантажівок/.test(o.checkpoint.queue) && o.v === 1)) E.push('змінене не потрапило в дані для розширення: ' + J.slice(0, 300));
    const txt = await page.locator('.echsheet').innerText(); if (!/лише для цієї реєстрації/.test(txt) || !/збережено в картці водія/.test(txt)) E.push('немає позначок «лише для цієї реєстрації» / «збережено в картці водія»');
    await page.evaluate(() => document.querySelectorAll('.toast, .toasts > *').forEach(x => x.remove()));
  }
  // 21.12: «Передати розширенню й відкрити єЧергу» — те саме, що показано у вікні, йде на сервер; вікно пише, що передано (SEND=1) або що розширення не підключене (SEND=nolink)
  if (process.env.SEND) {
    PUT.length = 0;
    await page.evaluate(() => { window.__opened = []; window.open = () => { const t = { location: {}, close() { t.closed = true; } }; window.__opened.push(t); return t; }; document.querySelector('.ec-go').click(); });
    await page.waitForFunction(() => /ok|warn/.test(document.querySelector('.ec-sent').className), null, { timeout: 4000 }).catch(() => E.push('немає відповіді під кнопкою'));
    const cls = await page.evaluate(() => document.querySelector('.ec-sent').className), st = await page.evaluate(() => document.querySelector('.ec-sent').textContent);
    const J = await page.evaluate(async () => { let t = ''; navigator.clipboard.writeText = async x => { t = x; }; document.getElementById('ecAll').click(); await new Promise(r => setTimeout(r, 300)); return t; });
    await page.evaluate(() => document.querySelectorAll('.toast, .toasts > *').forEach(x => x.remove()));
    const a = PUT[0] && PUT[0].data, b = JSON.parse(J || '{}'); if (a) delete a.at; delete b.at;
    if (PUT.length !== 1 || PUT[0].form !== 'ech' || JSON.stringify(a) !== JSON.stringify(b)) E.push('розширенню передано не те, що копіює кнопка: ' + JSON.stringify(PUT[0] || null).slice(0, 200));
    const tabs = await page.evaluate(() => window.__opened.map(t => ({ href: t.location.href || '', closed: !!t.closed })));
    if (process.env.SEND !== '1' ? !(tabs.length === 1 && tabs[0].closed && !tabs[0].href) : !(tabs.length === 1 && /echerha\.gov\.ua/.test(tabs[0].href) && !tabs[0].closed)) E.push('вкладка єЧерги: ' + JSON.stringify(tabs));
    if ((await page.locator('.ec-go').count()) !== 2) E.push('кнопка має бути і над даними, і під ними');
    if (process.env.SEND === 'fail') { if (!(/warn/.test(cls) && /Не вдалося передати/.test(st))) E.push('після відмови сервера немає попередження: ' + st);
      const np = await page.evaluate(() => { const a = document.querySelector('.ec-go'); let prevented = null; a.addEventListener('click', e => { setTimeout(() => {}, 0); queueMicrotask(() => { prevented = e.defaultPrevented; e.preventDefault(); }); }); a.click(); return new Promise(r => setTimeout(() => r(prevented), 100)); });
      if (np !== false) E.push('після відмови другий клік має просто відкрити єЧергу'); }
    else if (process.env.SEND === '1' && process.env.CHG) {   // CHG=1: правка після передачі — «передано» вже неправда
      await page.click('[data-eed="truck.brand"]'); await page.fill('[data-eform] [name=v]', 'Іншамарка'); await page.click('[data-eform] [type=submit]'); await page.waitForTimeout(200);
      const st2 = await page.evaluate(() => [...document.querySelectorAll('.ec-sent')].map(x => x.className + '|' + x.textContent).join(' ## '));
      if (!/warn\|Дані змінено/.test(st2) || /✔ Дані рейсу/.test(st2)) E.push('після правки стан досі «передано»: ' + st2.slice(0, 200)); }
    if (process.env.SEND === 'fail') {} else if (process.env.SEND === 'nolink' ? !(/warn/.test(cls) && /не підключене/.test(st)) : !(/ok/.test(cls) && /передано розширенню/.test(st))) E.push('не той підсумок під кнопкою: ' + cls + ' · ' + st);
    await page.evaluate(() => { const s = document.querySelector('.echsheet'); if (s) s.scrollTop = 0; });
  }
  if (process.env.HARD) {   // HARD=1: вкладку заблоковано → правка → клік передає НОВІ дані; незбережене поле не дає передати старе
    PUT.length = 0; await page.evaluate(() => { window.open = () => null; document.addEventListener('click', e => { const a = e.target.closest('.ec-go'); if (a) queueMicrotask(() => { window.__plain = !e.defaultPrevented; e.preventDefault(); }); }); });
    await page.click('.ec-go'); await page.waitForFunction(() => /Вкладка не відкрилась/.test(document.querySelector('.ec-sent').textContent));
    await page.click('[data-eed="truck.brand"]'); await page.fill('[data-eform] [name=v]', 'Новамарка');
    await page.click('.ec-go'); await page.waitForTimeout(200);
    if (PUT.length !== 1 || !(await page.evaluate(() => document.activeElement && document.activeElement.name === 'v'))) E.push('незбережена правка: передано старе або фокус не в полі');
    await page.evaluate(() => document.querySelectorAll('.toast, .toasts > *').forEach(x => x.remove()));
    await page.click('[data-eform] [type=submit]'); await page.click('.ec-go'); await page.waitForTimeout(300);
    if (PUT.length !== 2 || PUT[1].data.truck.brand !== 'Новамарка') E.push('після заблокованої вкладки й правки нові дані не передано');
    await page.click('.ec-go'); await page.waitForTimeout(200); if (PUT.length !== 2 || !(await page.evaluate(() => window.__plain))) E.push('без правок другий клік має просто відкрити єЧергу'); }
  if (process.env.SEND === 'fail') {   // Ctrl+клік із відмовою: вкладка вже відкрита без даних; після правки обіцяємо передачу, а не «без даних»
    const s0 = () => page.evaluate(() => document.querySelector('.ec-sent').textContent);
    await page.evaluate(() => document.addEventListener('click', e => { if (e.target.closest('.ec-go')) queueMicrotask(() => e.preventDefault()); }));
    await page.click('.ec-go'); await page.waitForTimeout(300); if (!/Наступне натискання відкриє/.test(await s0())) E.push('відмова: не той текст: ' + await s0());
    await page.click('[data-eed="truck.brand"]'); await page.fill('[data-eform] [name=v]', 'Щемарка'); await page.click('[data-eform] [type=submit]'); if (!/Натисніть кнопку ще раз/.test(await s0())) E.push('відмова й правка: не той текст: ' + await s0());
    await page.click('.ec-go', { modifiers: ['Control'] }); await page.waitForTimeout(300); if (!/відкрито без даних/.test(await s0())) E.push('Ctrl і відмова: не той текст: ' + await s0()); }
  if (process.env.PAIR) {   // PAIR=1: другого водія лише пропонуємо; додати й прибрати можна; прибраний не йде в розширення
    const send = async () => { PUT.length = 0; await page.evaluate(() => { window.open = () => ({ location: {}, document: { body: {} }, close() {} }); }); await page.click('.ec-go'); await page.waitForTimeout(250); return PUT[0].data.drivers.map(x => x.last).join(); };
    const pic = async n => { await page.locator('#ecb2').scrollIntoViewIfNeeded(); await page.locator('[data-doff]').first().scrollIntoViewIfNeeded(); await page.locator('.echsheet').screenshot({ path: join(out, ['ech', w, theme, n].join('_') + '.png') }); };
    await pic('pair'); if (/Другий/.test(await send())) E.push('другого водія передано без згоди логіста');
    if (!/Другий водій\?/.test(await page.locator('.echsheet').innerText())) E.push('другого водія не запропоновано');
    await page.click('[data-doff="1"]'); if (!/,Другий$/.test(await send())) E.push('доданого водія не передано'); await pic('pair-on'); if (!/Водій 1: ім'я/.test(await page.locator('.echsheet').innerText())) E.push('«Бракує» не розрізняє двох водіїв');
    await page.click('[data-doff="1"]'); if (/Другий/.test(await send())) E.push('прибраний водій лишився в даних');
    await page.click('[data-doff="1"]'); await page.click('[data-doff="0"]'); if ((await send()) !== 'Другий' || await page.locator('[data-doff]').count() !== 1) E.push('прибрано водія рейсу: має лишитись другий, останнього прибрати не можна'); await page.click('[data-doff="0"]'); }
  if (process.env.PHONE) { const t = await page.locator('.echsheet').innerText(); if (!/лише в Chrome на комп/.test(t) || /Передати розширенню|Скопіювати все|Підключити/.test(t)) E.push('на телефоні не має бути кнопок розширення'); }
  if (process.env.LINK) {   // LINK=1: «Підключити розширення» не закриває вікно й не губить правок
    await page.click('[data-eed="truck.brand"]'); await page.fill('[data-eform] [name=v]', 'Тестмарка'); await page.click('[data-eform] [type=submit]');
    await page.click('#ecExt'); await page.getByRole('button', { name: 'Показати код' }).click(); await page.waitForSelector('#ecCode');
    await page.locator('.ask-wrap').last().locator('[data-a="0"]').click();
    await page.waitForTimeout(100); if (!(await page.evaluate(() => document.activeElement && document.activeElement.id === 'ecExt'))) E.push('після підключення фокус не на кнопці');
    const t = await page.locator('.echsheet').innerText(); if (!/Тестмарка/.test(t) || !/Передати розширенню й відкрити/.test(t) || /не підключене/.test(t)) E.push('після підключення вікно з даними мало лишитись і стати готовим до передачі'); }
  if (process.env.EXT === 'off' && !process.env.LINK && !process.env.PHONE) { const t = await page.locator('.echsheet').innerText(); if (!/Розширення не підключене/.test(t) || /Передати розширенню й відкрити/.test(t) || !/Відкрити єЧергу/.test(t)) E.push('без підключення: має бути попередження до кнопки і проста «Відкрити єЧергу»'); }
  const f = join(out, ['ech', w, theme].join('_') + '.png'); await page.locator('.echsheet').screenshot({ path: f });
  const f2 = join(out, ['ech', w, theme, 'full'].join('_') + '.png');
  await page.evaluate(() => { const s = document.querySelector('.echsheet'); s.style.maxHeight = 'none'; s.style.overflow = 'visible'; const w = s.closest('.ask-wrap'); if (w) { w.style.position = 'absolute'; w.style.overflow = 'visible'; } });
  await page.locator('.echsheet').screenshot({ path: f2 });
  console.log(f, E.length ? 'ВАДИ: ' + E.join('; ') : 'ok'); errs += E.length; await ctx.close();
}
await browser.close(); srv.close(); process.exit(errs ? 1 : 0);
