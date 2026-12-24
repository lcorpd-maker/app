// 24.12: водій на митниці — «на замитненні» без запитання, головна кнопка «Додати документи». node harness/cust.mjs; знімки — harness/out/cust_*.png. Дані вигадані.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { mkdirSync, existsSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), OUT = join(root, 'harness', 'out'); mkdirSync(OUT, { recursive: true });
const R = JSON.parse(await readFile(join(root, 'harness', 'fixtures.json'), 'utf8')).roles['водій'];
const TY = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = createServer(async (q, r) => { const u = decodeURIComponent(q.url.split('?')[0]), p = u === '/' ? '/index.html' : u; try { const b = await readFile(join(root, p.slice(1))); r.writeHead(200, { 'content-type': TY[extname(p)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); } });
await new Promise(res => srv.listen(0, '127.0.0.1', res));
const browser = await chromium.launch(existsSync('/opt/pw-browsers/chromium') ? { executablePath: '/opt/pw-browsers/chromium' } : {});
const PIC = { name: 'p.png', mimeType: 'image/png', buffer: await readFile(join(root, 'icons', 'icon-192.png')).catch(() => readFile(join(root, 'icon-192.png'))) };
const PICS = process.env.PICS ? process.env.PICS.split(',') : [PIC, PIC, PIC];   // справжніші знімки для показу: PICS=a.jpg,b.jpg,c.jpg
let bad = 0; const ok = (c, m, x) => { if (!c) bad++; console.log((c ? '✓ ' : '✗ ') + m + (c || x === undefined ? '' : ' — ' + String(JSON.stringify(x)).slice(0, 300))); };
const STEPS = ['на завантаженні', 'завантажено', 'замитнення', 'на кордоні', 'кордон пройдено', 'розмитнення', 'на розвантаженні', 'розвантажено'], ago = h => new Date(Date.now() - h * 36e5).toISOString();
const CASES = { now: null, at: { place: 'Муроване', since: ago(1.2) }, left: { place: 'Муроване', since: ago(.4), left: true } };
await Promise.all(Object.entries(CASES).map(async ([name, cu]) => { for (const [w, h, th, z] of [[390, 844, 'light'], [390, 844, 'dark'], [360, 640, 'light'], [390, 844, 'light', '1.4'], [360, 640, 'light', '1.2']]) {
  const st = JSON.parse(JSON.stringify(R['trip.status'])); Object.assign(st, { points: undefined, hint: null, next: 'замитнення', cust: cu || undefined, rmpdIn: undefined, rmpd: null, last: null, docsAsk: { after: 'замитнення', have: 0, need: false, must: ['CMR', 'інвойс', 'митна декларація'] } });
  st.trip = Object.assign(st.trip || {}, { from: 'Жвирка', to: 'Лілль', crossing: 'Краківець' }); st.steps = STEPS.map((s, i) => ({ step: s, at: i < 2 ? ago(6 - i * 2) : '', id: i < 2 ? 's' + i : '' })); st.last = { event: 'завантажено', at: ago(4), id: 's1', canUndo: false };
  st.addr = { load: 'с. Жвирка, вул. Складська 1', cOut: 'с. Муроване, митний термінал', unload: 'Lille, Rue du Test 5', cIn: '' };
  let noStep = false; const sent = [], ans = d => noStep && d.action === 'trip.status.add' ? { ok: false, error: 'Немає права' } : (/^(tripdoc|trip\.status)\.add$/.test(d.action) && sent.push([d.action, d.event]), ans0(d));
  const ans0 = d => d.action === 'login.code' || d.action === 'me' ? Object.assign({ token: 'mock' }, R.me) : d.action === 'batch' ? { ok: true, results: (d.calls || []).map(ans) } : d.action === 'trip.status' ? st : /^tripdoc/.test(d.action) ? { ok: true, trip: { id: st.trip.id, truck: st.trip.truck, from: 'Жвирка', to: 'Лілль' }, list: [], kinds: ['CMR', 'Інвойс', 'Накладна / ТТН', 'Митні (T1 / EX / TIR)', 'Вантаж', 'Пошкодження', 'Інше'], undoMin: 15, rmpd: null } : R[d.action === 'list' ? 'list:' + d.sheet : d.action] || (d.action === 'list' ? { ok: true, rows: [] } : { ok: true });
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block', locale: 'uk-UA', timezoneId: 'Europe/Kyiv', deviceScaleFactor: 2 });
  await ctx.addInitScript(([t, z]) => { if (z) localStorage.setItem('fontScale', z); localStorage.setItem('theme', t); localStorage.setItem('navhint_v47', '1'); const o = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return /^news|^tour|intro|onb/i.test(k) ? '1' : o.call(this, k); }; }, [th, z]);
  await ctx.route(/script\.google\.com/, r => { let d = {}; try { d = JSON.parse(r.request().postData() || '{}'); } catch (e) {} r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(ans(d)) }); });
  ctx.setDefaultTimeout(8000); const p = await ctx.newPage(), id = name + ' ' + w + ' ' + th + (z ? ' Аа' + z : ''); p.on('pageerror', e => ok(false, id + ': помилка JS', e.message));
  await p.goto('http://127.0.0.1:' + srv.address().port + '/', { waitUntil: 'domcontentloaded' }); await p.waitForSelector('#code', { state: 'visible' }); await p.fill('#code', '1234567890'); await p.press('#code', 'Enter');
  await p.waitForSelector('#stBox .hero', { timeout: 30000 }); await p.waitForTimeout(700);
  const q = await p.evaluate(() => { const g = document.querySelector('.stgo'), r = g.getBoundingClientRect(); return { go: g.textContent.trim(), bot: Math.round(r.bottom), st: document.querySelector('#stBox .hero .st').textContent, n: document.querySelectorAll('#stBox .primary').length, x: document.documentElement.scrollWidth - innerWidth, hint: !!document.querySelector('.hintcard') }; });
  ok(cu ? q.go === 'Додати документи' && q.st === (cu.left ? 'поїхав з митниці' : 'на замитненні') && !q.hint : q.go === 'Замитнився', id + ': головна кнопка й етап', q); ok(q.x <= 0 && q.bot <= h, id + ': кнопка в першому екрані, без гортання вбік', q);
  ok(!cu || (await p.evaluate(() => { const c = document.querySelector('.cugo').getBoundingClientRect(), a = document.querySelector('#stBox .hero').getBoundingClientRect(); return c.right <= a.right + 3 && [...document.querySelectorAll('.cugo button')].every(b => b.scrollWidth <= b.clientWidth + 1 && b.getBoundingClientRect().right <= c.right + 1); })), id + ': кнопки в межах картки, слова не обрізані');
  ok(!cu || (await p.evaluate(() => !document.querySelector('.cugo .btn') && !!document.querySelector('#stAhead'))), id + ': одна кнопка (власниця 24.12), а без паперів їхати далі можна через «Пропустити крок»');
  const rt = await p.evaluate(() => [document.querySelector('.rnow').textContent, document.querySelector('.rthen').textContent]); ok(rt[0] === (name === 'at' ? 'Ви на замитненні' : 'Їдьте на замитнення') && rt[1] === 'Далі: перехід Краківець', id + ': куди їхати й що далі', rt);
  await p.screenshot({ path: join(OUT, 'cust_' + name + '_' + w + '_' + th + (z ? '_' + z : '') + '.png') }); if (name === 'at') {
    await p.click('#cuDocs'); await p.waitForSelector('#tdG', { state: 'attached' }); await p.waitForTimeout(400); await p.setInputFiles('#tdG', PICS); await p.waitForSelector('#tdSave:not([disabled])'); await p.waitForTimeout(900);
    const t = await p.evaluate(() => [document.querySelector('#tdSave').textContent, document.querySelector('#tdOnly').textContent, document.documentElement.scrollWidth - innerWidth]); ok(/^Замитнився, надіслати 3/.test(t[0]) && t[2] <= 0, id + ': кнопка надсилання каже про замитнення', t);
    await p.locator('#tdSave').scrollIntoViewIfNeeded(); await p.waitForTimeout(300); await p.screenshot({ path: join(OUT, 'cust_docs_' + w + '_' + th + (z ? '_' + z : '') + '.png') });
    await p.click(w === 360 && !z ? '#tdOnly' : '#tdSave'); await p.waitForTimeout(1500); if (await p.$('.ask.way')) ok(false, id + ': дорогу в експорті не питаємо');
    const n = sent.filter(x => x[0] === 'tripdoc.add').length, s = sent.filter(x => x[0] === 'trip.status.add'); ok(n === 3 && (w === 360 && !z ? s.length === 0 : s.length === 1 && s[0][1] === 'замитнення' && sent[0][0] === 'trip.status.add'), id + ': 3 фото й ' + (w === 360 && !z ? 'без кроку' : 'крок «замитнення»'), sent);
    ok(await p.evaluate(() => Object.keys(localStorage).some(k => /^cuSent_/.test(k))), id + ': телефон пам\'ятає, що фото додано (відмова з черги не проситиме їх удруге)');
    if (w === 360 && !z) { await p.evaluate(() => history.back()); await p.waitForTimeout(900); const g = await p.evaluate(() => { const e = document.querySelector('#stBox .stgo'); return e && e.textContent.trim(); }); ok(g === 'Замитнився', id + ': документи вже надіслано — головна кнопка «Замитнився»', g); }
  }
  if (name === 'at' && w === 390 && th === 'dark') {   // крок пішов з черги й сервер відмовив: на головній «Замитнився», не «Додати документи»
    await p.reload(); await p.waitForSelector('#stBox .stgo'); await p.waitForTimeout(1200); const g = await p.evaluate(() => document.querySelector('#stBox .stgo').textContent.trim()); ok(g === 'Замитнився', id + ': крок на сервері не записано — головна кнопка «Замитнився»', g);
  }
  if (name === 'left' && !(w === 390 && th === 'dark')) {   // перегляд фото перед надсиланням: гортання, збільшення, прибрати, «Назад» лишає фото на місці
    const tag = w + '_' + th + (z ? '_' + z : ''); await p.click('#cuDocs'); await p.waitForSelector('#tdG', { state: 'attached' }); await p.waitForTimeout(400); await p.setInputFiles('#tdG', PICS); await p.waitForSelector('#tdSave:not([disabled])'); await p.waitForTimeout(700); await p.screenshot({ path: join(OUT, 'cust_thumbs_' + tag + '.png') });
    await p.click('[data-tsee="1"]'); await p.waitForTimeout(500); const v1 = await p.evaluate(() => { const r = document.querySelector('.tdv-i img').getBoundingClientRect(); return [document.querySelector('.tdv h2').textContent, r.height > 150 && r.right <= innerWidth && r.bottom <= innerHeight, [...document.querySelectorAll('.tdv .btn')].every(b => { const q = b.getBoundingClientRect(); return q.height >= 48 && q.bottom <= innerHeight && q.right <= innerWidth && b.scrollWidth <= b.clientWidth + 1; })]; }); ok(v1[0] === 'Фото 2 з 3' && v1[1] && v1[2], id + ': фото на весь екран, кнопки видно', v1); await p.screenshot({ path: join(OUT, 'cust_view_' + tag + '.png') });
    await p.click('.tdv-i img'); await p.waitForTimeout(200); ok(await p.evaluate(() => { const b = document.querySelector('.tdv-i'); return b.scrollWidth > b.clientWidth * 1.5; }), id + ': дотик збільшує'); await p.click('.tdv-i img', { position: { x: 5, y: 5 }, force: true }).catch(() => {});
    await p.click('[data-v="1"]'); await p.click('[data-v="del"]'); await p.waitForTimeout(300); ok(await p.textContent('.tdv h2') === 'Фото 2 з 2', id + ': прибрав останнє — показано попереднє'); await p.evaluate(() => history.back()); await p.waitForTimeout(600);
    const v2 = await p.evaluate(() => [!!document.querySelector('.tdview'), document.querySelectorAll('[data-tsee]').length, document.querySelector('#tdSave').textContent, document.querySelector('main').inert]); ok(!v2[0] && v2[1] === 2 && /2/.test(v2[2]) && !v2[3], id + ': «Назад» закриває перегляд, фото лишились', v2);
  }
  if (name === 'left' && w === 390 && th === 'dark') {   // підказка про кордон лишається; сервер відмовив у кроці — не кажемо «замитнений»
    st.hint = { step: 'на кордоні', text: 'Схоже, ви на кордоні', place: 'Краківець' }; await p.reload(); await p.waitForSelector('#cuDocs'); await p.waitForTimeout(1200); ok(await p.$('.hintcard'), id + ': підказку про кордон видно');
    noStep = true; await p.click('#cuDocs'); await p.waitForSelector('#tdG', { state: 'attached' }); await p.waitForTimeout(400); await p.setInputFiles('#tdG', [PIC]); await p.waitForSelector('#tdSave:not([disabled])'); await p.waitForTimeout(700); await p.click('#tdSave'); await p.waitForTimeout(1200);
    const tt = await p.evaluate(() => document.querySelector('#toast') ? document.querySelector('#toast').textContent : document.body.innerText); ok(/не записано/.test(tt) && !/Рейс: замитнений/.test(tt), id + ': крок не записано — так і кажемо', tt);
    await p.evaluate(() => history.back()); await p.waitForTimeout(900); const g = await p.evaluate(() => { const e = document.querySelector('#stBox .stgo'), r = e.getBoundingClientRect(), x = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return [e.textContent.trim(), !document.querySelector('#toast').hidden, e.contains(x)]; }); ok(g[0] === 'Замитнився' && g[1] && g[2], id + ': після відмови кнопка «Замитнився» головна й повідомлення її не закриває', g);
  }
  await ctx.close();
} }));
await browser.close(); srv.close(); console.log(bad ? 'ВАД: ' + bad : 'cust: усе гаразд'); process.exit(bad ? 1 : 0);
