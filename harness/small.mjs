// З-138, пункти 5, 7, 8, 9 (29.12): «Передати» без «✔» наперед, чесний напис без зв'язку, «Вийти всюди» каже про збій, питання перед «Сховати зарплату». Вигадані дані (fixtures.json).
//   CHROME=… node harness/small.mjs   — код 1, коли є вади; знімки — harness/out/small_*.png
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { mkdirSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), OUT = join(root, 'harness', 'out'); mkdirSync(OUT, { recursive: true });
const FX = JSON.parse(await readFile(join(root, 'harness', 'fixtures.json'), 'utf8'));
const TY = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = createServer(async (q, r) => { const u = decodeURIComponent(q.url.split('?')[0]), p = u === '/' ? '/index.html' : u; try { const b = await readFile(join(root, p.slice(1))); r.writeHead(200, { 'content-type': TY[extname(p)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); } });
await new Promise(res => srv.listen(0, '127.0.0.1', res));
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const part = n => !process.argv[2] || process.argv[2].split(',').includes(String(n)); let bad = 0; const ok = (c, m, x) => { if (!c) bad++; console.log((c ? '✓ ' : '✗ ') + m + (c || x === undefined ? '' : ' — ' + String(JSON.stringify(x)).slice(0, 400))); };
async function open(role, w, h, theme) {
  const R = FX.roles[role], S = { calls: [], rep: {}, wait: {}, off: false };
  const ans = d => { S.calls.push(d); if (S.rep[d.action]) return S.rep[d.action](d);
    if (d.action === 'login.code' || d.action === 'me') return Object.assign({ token: 'mock' }, R.me); if (d.action === 'batch') return { ok: true, results: (d.calls || []).map(ans) };
    if (d.action === 'save') return { ok: true, saved: true, row: d.row };
    if (d.action === 'tripdoc') return R['tripdoc:' + d.tripId] || { ok: true }; if (d.action === 'list' && d.filter) return R['list1:' + d.sheet + ':' + Object.values(d.filter)[0]] || { ok: true, rows: [] };
    return R[d.action === 'list' ? 'list:' + d.sheet : d.action] || (d.action === 'list' ? { ok: true, rows: [] } : { ok: true }); };
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block', locale: 'uk-UA', timezoneId: 'Europe/Kyiv' });
  await ctx.addInitScript(t => { localStorage.setItem('theme', t); localStorage.setItem('navhint_v47', '1'); const o = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return /^news|^tour|intro|onb/i.test(k) ? '1' : o.call(this, k); }; }, theme);
  await ctx.route(/script\.google\.com/, async r => { let d = {}; try { d = JSON.parse(r.request().postData() || '{}'); } catch (e) {} if (S.off) return r.abort(); const a = ans(d); if (S.wait[d.action]) await new Promise(x => setTimeout(x, S.wait[d.action])); r.fulfill({ status: 200, contentType: 'application/json', body: a === 'html' ? '<html>500</html>' : JSON.stringify(a) }).catch(() => {}); });
  const p = await ctx.newPage(); p.on('pageerror', e => ok(false, role + ': помилка JS', e.message)); p.S = S;
  await p.goto('http://127.0.0.1:' + srv.address().port + '/', { waitUntil: 'domcontentloaded' }); await p.waitForSelector('#code', { state: 'visible' }); await p.fill('#code', '1234567890'); await p.press('#code', 'Enter');
  await p.waitForFunction(() => !!document.body.dataset.role, null, { timeout: 30000 }); await p.waitForTimeout(900); return p;
}
const shot = (p, n) => p.screenshot({ path: join(OUT, 'small_' + n + '.png') });
const toast = p => p.evaluate(() => { const t = document.getElementById('toast'); return t && !t.hidden ? t.textContent : ''; });
const wide = p => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const go = (p, h) => p.evaluate(x => { location.hash = x; }, h);
const hands = p => p.S.calls.filter(d => d.action === 'save' && d.row && d.row['Передано в бухгалтерію']).length;

/* 5. «Передати в бухгалтерію» */
if (part(5)) for (const [w, h, th] of [[1536, 730, 'light'], [390, 844, 'dark']]) {
  const p = await open('логіст', w, h, th), t = w + ' ' + th + ': '; await go(p, '#sheet/Рейси'); await p.waitForTimeout(1500); await p.locator('button:visible, a:visible', { hasText: /передати в\s+бухгалтерію/ }).first().click(); await p.waitForTimeout(500);
  const B = '#trips2 [data-trhand]:visible'; const n0 = await p.locator(B).count(); if (!n0) { ok(false, t + 'немає кнопки «Передати»', await p.evaluate(() => location.hash)); await shot(p, 'nohand_' + w); await p.context().close(); continue; }
  const id = await p.locator(B).first().getAttribute('data-trhand'), X = `#trips2 [data-trhand="${id}"]:visible`;
  p.S.wait.save = 1700; p.S.rep.save = () => ({ ok: false, code: 'locked', error: 'Щоб передати рейс у бухгалтерію, додайте CMR' });
  await p.locator(X).first().click(); await p.waitForTimeout(300);
  ok(await p.locator(X).first().textContent() === 'Перевіряю…' && !/✔/.test(await toast(p)), t + 'поки сервер думає — «Перевіряю…», без зеленого', [await p.locator(X).first().textContent(), await toast(p)]); await shot(p, 'hand-wait_' + w);
  await go(p, '#home'); await p.waitForTimeout(200); await go(p, '#sheet/Рейси'); await p.waitForTimeout(350); ok(await p.locator(X).first().textContent() === 'Перевіряю…', t + 'повернулись до списку — і далі «Перевіряю…»', await p.locator(X).first().textContent()); await p.waitForTimeout(1500);
  ok(/ще не передано: додайте CMR\./.test(await toast(p)) && /Відкрити рейс/.test(await toast(p)), t + 'сказано, чого бракує', await toast(p)); ok(hands(p) === 1, t + 'пішов один запит', hands(p));
  const N = `#trips2 [data-handno="${id}"]:visible`; ok(/Додайте CMR ›/.test(await p.locator(N).first().textContent()), t + 'у рядку лишилось, чого бракує'); ok(await wide(p) <= 0, t + 'без гортання вбік'); await shot(p, 'hand-lack_' + w);
  p.S.wait.save = 600; const lk = p.S.rep.save, Y = p.locator(B).nth(1), idY = await Y.getAttribute('data-trhand'); p.S.rep.save = d => d.row['Рейс ID'] === idY ? lk() : { ok: true, saved: true, row: d.row }; await Y.click(); await p.waitForTimeout(1000); ok(await p.locator(`#trips2 [data-handno="${idY}"]:visible`).count() === 1 && await p.locator(N).count() === 1, t + 'дві відмови видно обидві'); await p.locator(N).first().click(); await p.waitForTimeout(900); ok(await p.locator('#trip').isVisible(), t + 'з рядка — в рейс'); await go(p, '#sheet/Рейси'); await p.waitForTimeout(500); const y0 = await p.locator(X).first().evaluate(e => e.closest('[data-tbid]').nextElementSibling.offsetTop); await p.locator(X).first().click(); await p.waitForTimeout(1100); ok(await p.evaluate(i => document.querySelector(`#trips2 [data-tbid="${i}"]`).nextElementSibling.offsetTop, id) === y0 && /✔ передано/.test(await p.textContent(`#trips2 [data-tbid="${id}"]`)), t + 'рядок на місці, «✔ передано»'); await shot(p, 'hand-row_' + w); delete p.S.rep.save; ok(/✔ Рейс .* передано в бухгалтерію/.test(await toast(p)) && !await p.locator(X).count(), t + 'згода сервера — «✔», кнопки вже немає', [await toast(p), await p.locator(X).count()]);
  p.S.wait.save = 300; const id2 = await p.locator(B).first().getAttribute('data-trhand').catch(() => ''); if (id2) { p.S.off = true; await p.locator(B).first().click(); await p.waitForTimeout(2600); ok(/Не знаю, чи рейс .* передано: зник зв'язок/.test(await toast(p)) && /Спробувати ще раз/.test(await toast(p)), t + 'обрив — «не знаю», можна повторити', await toast(p)); ok(await p.locator(B, { hasText: 'Невідомо, повторити' }).count() === 1, t + 'і в рядку «Невідомо, повторити»');
    ok(/зміни не зберігаються/.test(await p.textContent('#offline')) && await p.locator('#offline').isVisible(), t + 'чесний напис логісту', await p.textContent('#offline')); await shot(p, 'offline-office_' + w);
    p.S.off = false; p.S.wait.save = 700; await p.locator('#toast button', { hasText: 'Спробувати' }).click(); await p.waitForTimeout(250); ok(await p.locator('#trips2 button[data-h1]:visible').count() === 1, t + 'повтор з повідомлення: кнопка «Перевіряю…»'); await p.waitForTimeout(1000); ok(/✔ Рейс/.test(await toast(p)) && !await p.locator('#offline').isVisible(), t + 'повтор з повідомлення спрацював', await toast(p)); p.S.rep.save = () => 'html'; await p.locator(B).first().click(); await p.waitForTimeout(900); ok(/Не знаю, чи рейс .* передано: сервер не відповів/.test(await toast(p)), t + 'сервер не відповів — не кажемо «не передано»', await toast(p)); await shot(p, 'hand-unknown_' + w); }
  await p.context().close(); }
/* 5а. Картка рейсу: плитка «Бухгалтерія» */
if (part('5a')) { const p = await open('логіст', 1536, 730, 'light'); p.S.wait.save = 1000; p.S.rep.save = () => ({ ok: false, code: 'locked', error: 'Щоб передати рейс у бухгалтерію, додайте CMR' });
  await p.evaluate(() => { const a = document.createElement('a'); a.dataset.trip = '1808-100'; a.href = '#'; document.body.appendChild(a); a.click(); a.remove(); }); await p.waitForTimeout(1800);
  const b = p.locator('#trip button:visible', { hasText: /^Передати/ }).first(); if (await b.count() && await b.isEnabled()) { await b.click(); await p.waitForTimeout(300); ok(!/✔/.test(await toast(p)) && await p.locator('#trip button', { hasText: 'Перевіряю…' }).count() === 1, 'картка: без «✔» наперед', await toast(p)); await p.evaluate(() => { history.back(); }); await p.waitForTimeout(150); await p.evaluate(() => { const a = document.createElement('a'); a.dataset.trip = '1808-100'; a.href = '#'; document.body.appendChild(a); a.click(); a.remove(); }); await p.waitForTimeout(250); ok(await p.locator('#trip button', { hasText: 'Перевіряю…' }).count() === 1, 'картку відкрили знову — і далі «Перевіряю…»'); await p.waitForTimeout(1000);
    ok(/ще не передано: додайте CMR\./.test(await toast(p)) && !/Відкрити рейс/.test(await toast(p)), 'картка: чого бракує, без «Відкрити рейс»', await toast(p)); await shot(p, 'hand-card'); delete p.S.rep.save; await b.click(); await p.waitForTimeout(1500); ok(/✔ Рейс 1808-100 передано/.test(await toast(p)), 'картка: згода — «✔»', await toast(p)); }
  else { console.log('· картка: кнопки «Передати» немає або вона під замком', await p.locator('#trip .tk').allTextContents().catch(() => '')); await shot(p, 'card'); } await p.context().close(); }
/* 5б. Список і картка кажуть те саме: відмова → «Відкрити рейс» → передали з картки → назад; потім «Скасувати передачу» */
if (part('5b')) { const p = await open('логіст', 1536, 730, 'light'), id = '1808-100', row = `#trips2 [data-tbid="${id}"]`, tx = async () => (await p.locator(row).textContent()).replace(/\s+/g, ' '), cnt = () => p.locator('[data-tbtag="hand"] b').first().textContent(), back = async () => { await p.click('#tripBack'); await p.waitForTimeout(500); };
  await go(p, '#sheet/Рейси'); await p.waitForTimeout(1500); await p.locator('[data-tbtag="hand"]').first().click(); await p.waitForTimeout(400); const n0 = +await cnt(); p.S.rep.save = () => ({ ok: false, code: 'locked', error: 'Щоб передати рейс у бухгалтерію, додайте CMR' });
  await p.locator(row).scrollIntoViewIfNeeded(); const y0 = await p.evaluate(() => scrollY); await p.click(row + ' [data-trhand]'); await p.waitForTimeout(500); ok(/Додайте CMR/.test(await tx()), 'список: причина в рядку'); await p.locator('#toast button', { hasText: 'Відкрити рейс' }).click(); await p.waitForTimeout(1200); ok(/Рейси/.test(await p.textContent('#tripBackT')), '«Відкрити рейс» веде назад у «Рейси»');
  await back(); ok(/Передати в бухгалтерію/.test(await tx()) && Math.abs(await p.evaluate(() => scrollY) - y0) < 60, 'повернулись — знову «Передати», місце у списку те саме', [await tx(), y0, await p.evaluate(() => scrollY)]);
  delete p.S.rep.save; await p.click(row + ' .tq-rt'); await p.waitForTimeout(1200); await p.locator('#trip button:visible', { hasText: /^Передати/ }).first().click(); await p.waitForTimeout(700); await back(); ok(/✔ передано/.test(await tx()) && +await cnt() === n0 - 1, 'передали з картки — у рядку «✔ передано», лічильник менший', [await tx(), n0, await cnt()]);
  await p.click(row + ' .tq-rt'); await p.waitForTimeout(1200); await p.locator('#trip button:visible', { hasText: /^Передати/ }).first().click(); await p.waitForTimeout(700); const u = p.locator('#trip [data-tpa="unhand"]').first();   // стенд віддає рейс ще не переданим — передаємо вдруге
  if (await u.count()) { await u.evaluate(e => e.click()); await p.waitForTimeout(700); await back(); ok(/Передати в бухгалтерію/.test(await tx()) && +await cnt() === n0, 'скасували передачу — у рядку знову «Передати»', [await tx(), n0, await cnt()]); } else ok(false, 'немає «Скасувати передачу»');
  // правка примітки: сервер вертає весь рядок з порожнім «Передано в бухгалтерію» — кнопка й лічильник не міняються (рейс у дорозі й давно переданий)
  await p.locator('[data-tbtag="hand"]').first().click(); await p.waitForTimeout(500); const n1 = await cnt(); for (const [rid, pas] of [['1101-101', ''], ['1909-100', '2026-12-10T10:00:00.000Z']]) { const q = `#trips2 [data-tbid="${rid}"]`;
    p.S.rep.save = d => ({ ok: true, saved: true, row: Object.assign({}, ((FX.roles['логіст']['list1:Рейси:' + rid] || {}).rows || [{}])[0], { 'Передано в бухгалтерію': pas }, d.row) });
    if (!await p.locator(q + ':visible').count()) for (const g of await p.locator('#trips2 [data-tbgrp]:visible').all()) { if (await p.locator(q + ':visible').count()) break; await g.click().catch(() => {}); await p.waitForTimeout(150); }
    const t0 = (await p.locator(q).first().textContent()).replace(/\s+/g, ' '); await p.locator(q + ' .tq-rt').first().click(); await p.waitForTimeout(1200); await p.click('#tripEdit'); await p.waitForSelector('.tfsheet'); await p.waitForTimeout(500);
    await p.locator('.tfsheet [data-c="Примітки"]').fill('дзвонити зранку'); await p.click('.tfsheet [data-a="1"]'); await p.waitForTimeout(1200); await back(); const t1 = (await p.locator(q).first().textContent()).replace(/\s+/g, ' ');
    ok(t1 === t0 && await cnt() === n1, 'правка примітки ' + rid + ' — рядок і лічильник ті самі', [t0, t1, n1, await cnt()]); }
  // відповідь загубилась, а сервер записав: відкрили рейс — список теж знає; не записав — «Невідомо» лишається
  const down = () => ({ ok: false, code: 'server', error: 'збій' }), L = 'list1:Рейси:' + id, card = async () => { await p.click(row + ' .tq-rt'); await p.waitForTimeout(1200); }, hand = () => p.locator('#trip button:visible', { hasText: /^Передати/ }).first();
  if (!await p.locator(row + ':visible').count()) await p.locator('[data-tbtag="hand"]').first().click(); await p.waitForTimeout(400); const n2 = +await cnt(); p.S.rep.save = down;
  await card(); await hand().click(); await p.waitForTimeout(500); await back(); ok(/Невідомо, повторити/.test(await tx()), 'збій у картці — у рядку «Невідомо, повторити»', await tx());
  await card(); await back(); ok(/Невідомо, повторити/.test(await tx()) && +await cnt() === n2, 'відкрили рейс, на сервері ще не передано — «Невідомо» лишилось', await tx());
  const T0 = FX.roles['логіст'][L]; const o = JSON.parse(JSON.stringify(T0)); o.rows[0]['Передано в бухгалтерію'] = '2026-12-20T10:00:00.000Z'; FX.roles['логіст'][L] = o;
  await card(); await back(); ok(/✔ передано/.test(await tx()) && +await cnt() === n2 - 1, 'сервер таки записав — у рядку «✔ передано», лічильник менший', [await tx(), n2, await cnt()]); FX.roles['логіст'][L] = T0;
  await p.context().close(); }
if (part('5c')) { const p = await open('логіст', 1536, 730, 'light'), back = async () => { await p.click('#tripBack'); await p.waitForTimeout(500); }, tx = async q => (await p.locator(q).first().textContent()).replace(/\s+/g, ' ');
  await go(p, '#sheet/Рейси'); await p.waitForTimeout(1500); const a = '#trips2 [data-tbid="1808-100"]', b = '#trips2 [data-tbid="1909-100"]'; await p.locator('[data-tbtag="hand"]').first().click(); await p.waitForTimeout(400);
  // відмова прийшла, коли з картки вже вийшли
  p.S.wait.save = 1500; p.S.rep.save = () => ({ ok: false, code: 'locked', error: 'Щоб передати рейс у бухгалтерію, додайте CMR' });
  await p.click(a + ' .tq-rt'); await p.waitForTimeout(1200); await p.locator('#trip button:visible', { hasText: /^Передати/ }).first().click(); await p.waitForTimeout(200); await back(); await p.waitForTimeout(1700);
  ok(/Додайте CMR/.test(await tx(a)) && await p.locator('#toast button', { hasText: 'Відкрити рейс' }).count() === 1, 'відмова після виходу з картки — причина в рядку, є «Відкрити рейс»', await tx(a));
  // давно переданий: скасування не вдалося — підпис рядка той самий
  await p.locator('[data-tbtag="hand"]').first().click(); await p.waitForTimeout(500); if (!await p.locator(b + ':visible').count()) for (const g of await p.locator('#trips2 [data-tbgrp]:visible').all()) { if (await p.locator(b + ':visible').count()) break; await g.click().catch(() => {}); await p.waitForTimeout(150); }
  const t0 = await tx(b); p.S.wait.save = 0; p.S.rep.save = () => ({ ok: false, code: 'server', error: 'збій' }); await p.click(b + ' .tq-rt'); await p.waitForTimeout(1200); const u = p.locator('#trip [data-tpa="unhand"]').first();
  if (await u.count()) { await u.evaluate(e => e.click()); await p.waitForTimeout(700); await back(); ok(await tx(b) === t0, 'скасування не вдалося — рядок давно переданого той самий', [t0, await tx(b)]); } else ok(false, 'немає «Скасувати передачу» в 1909-100');
  await p.context().close(); }
/* 7. Водій без зв'язку */
if (part(7)) { const p = await open('водій', 390, 844, 'light'); p.S.off = true; await p.evaluate(() => { document.getElementById('offline').hidden = true; }); for (const n of ['Зарплата', 'Гроші']) { await p.locator('nav button:visible, nav a:visible, .drvbar button:visible', { hasText: n }).first().click().catch(() => {}); await p.waitForTimeout(2200); if (await p.locator('#offline').isVisible()) break; } const tx = await p.textContent('#offline'); ok(/Кроки рейсу, фото й витрати надішлються самі/.test(tx), 'водій: напис про його записи', tx); await shot(p, 'offline-driver'); await p.context().close(); }
/* 8. «Вийти всюди» */
if (part(8)) for (const [w, h, th] of [[1536, 730, 'light'], [390, 844, 'dark']]) { const p = await open('логіст', w, h, th), t = 'вийти всюди ' + w + ': ', dlg = () => p.locator('.ask-wrap').last(); p.S.rep['logout.all'] = () => ({ ok: false, code: 'error', error: 'Сервер зайнятий' });
  await p.evaluate(() => { document.getElementById('logoutAll').onclick(); }); await p.waitForTimeout(400); await dlg().locator('[data-a="1"]').click(); await p.waitForTimeout(700);
  ok(/Не вдалося вийти на інших пристроях/.test(await dlg().textContent()) && await p.evaluate(() => !!document.body.dataset.role && !!localStorage.getItem('token')), t + 'збій видно, вхід лишився', await dlg().textContent()); await shot(p, 'logoutall_' + w);
  delete p.S.rep['logout.all']; await dlg().locator('[data-a="1"]').click(); await p.waitForTimeout(900); ok(await p.locator('#code').isVisible() && p.S.calls.filter(d => d.action === 'logout.all').length === 2, t + 'повторили — вийшли'); await p.context().close(); }
if (part(8)) { const p = await open('логіст', 1536, 730, 'light'); p.S.rep['logout.all'] = () => ({ ok: false, code: 'auth', error: 'Сесія завершилась' }); await p.evaluate(() => { document.getElementById('logoutAll').onclick(); }); await p.waitForTimeout(300); await p.locator('.ask-wrap [data-a="1"]').click(); await p.waitForTimeout(900);
  ok(/Інші пристрої могли лишитися/.test(await p.textContent('#loginMsg')), 'вхід уже закрито — сказано про інші пристрої', await p.textContent('#loginMsg')); await p.context().close(); }
/* 9. «Сховати зарплату від водіїв» */
if (part(9)) for (const [w, h, th] of [[1280, 600, 'light'], [390, 844, 'dark']]) { const p = await open('керівник', w, h, th), t = 'зарплата ' + w + ': '; let hid = false; p.S.rep['cfg.drvpay'] = d => { if ('hide' in d) hid = d.hide; return { ok: true, hidden: hid, canSet: true }; }; const sent = () => p.S.calls.filter(d => d.action === 'cfg.drvpay' && 'hide' in d).length;
  await go(p, '#health'); await p.waitForSelector('#hlPayT', { timeout: 15000 }); await p.click('#hlPayT'); await p.waitForTimeout(300); ok(/Сховати зарплату від водіїв\?/.test(await p.locator('.ask-wrap').textContent()) && !sent(), t + 'спершу питає'); await shot(p, 'pay_' + w);
  await p.click('.ask-wrap [data-a="0"]'); await p.waitForTimeout(300); ok(!sent(), t + '«Ні, назад» — нічого не змінено'); await p.click('#hlPayT'); await p.click('.ask-wrap [data-a="1"]'); await p.waitForTimeout(700); ok(hid && sent() === 1, t + 'так — сховано'); await p.click('#hlPayT'); await p.waitForTimeout(600); ok(!hid && !await p.locator('.ask-wrap').count(), t + 'показати знову — без питання'); await p.context().close(); }
await browser.close(); srv.close(); console.log(bad ? '\nВад: ' + bad : '\nУсе гаразд'); process.exit(bad ? 1 : 0);
