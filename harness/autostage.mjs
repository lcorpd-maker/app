// 02.01.2027: етапи рейсу записує програма — головна водія на кожному стані, «Змінити етап», «Додати CMR», навчальний рейс, картка рейсу логіста (вигадані дані: fixtures.json → autoStage).
//   node harness/autostage.mjs   — перевірка (код 1 — є вади); знімки — harness/out/auto_*.png
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { mkdirSync, existsSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), OUT = join(root, 'harness', 'out'); mkdirSync(OUT, { recursive: true });
const FX = JSON.parse(await readFile(join(root, 'harness', 'fixtures.json'), 'utf8')), AX = FX.autoStage, ID = '1101-101';
const TY = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = createServer(async (q, r) => { const u = decodeURIComponent(q.url.split('?')[0]), p = u === '/' ? '/index.html' : u; try { const b = await readFile(join(root, p.slice(1))); r.writeHead(200, { 'content-type': TY[extname(p)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); } });
await new Promise(res => srv.listen(0, '127.0.0.1', res)); const URL0 = 'http://127.0.0.1:' + srv.address().port + '/';
const browser = await chromium.launch(existsSync('/opt/pw-browsers/chromium') ? { executablePath: '/opt/pw-browsers/chromium' } : {});
let bad = 0; const ok = (c, m, x) => { if (!c) bad++; console.log((c ? '✓ ' : '✗ ') + m + (c || x === undefined ? '' : ' — ' + String(JSON.stringify(x)).slice(0, 400))); };
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAFUlEQVR42mNk+M9Qz0AEYBxVSF+FAAhKDveksOjmAAAAAElFTkSuQmCC';
const wide = p => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);

async function open(role, w, h, th, z, k) {
  const R = Object.assign({}, FX.roles[role], role === 'водій' ? { me: Object.assign({}, FX.roles[role].me, { me: Object.assign({}, FX.roles[role].me.me, { autoStage: true }) }) } : {}), S = { k, sent: [], off: false }, ua = k === 'ua';
  const ans = d => { const a = d.action;
    if (a === 'login.code' || a === 'me') return Object.assign({ token: 'mock' }, R.me); if (a === 'batch') return { ok: true, results: (d.calls || []).map(ans) };
    if (a === 'trip.status' && (role === 'водій' || d.tripId === ID)) return AX[role === 'водій' ? 'driver' : 'office'][S.k];
    if (a === 'trip.status.set') { S.sent.push(d); return AX.driver.back; } if (a === 'trip.status.add') { S.sent.push(d); S.k = d.event === 'розвантажено' ? 'done' : 'road'; return AX.driver[S.k]; }
    if (a === 'truck.state' && role === 'водій') return ua ? AX.uaState : AX.loadState;
    if (a === 'tripdoc.add') { S.sent.push(d); return { ok: true, trip: AX.driver.load.trip, trips: [], list: [{ id: d.op.id, kind: d.op.kind, note: '', at: Date.now(), byDriver: true, photo: true }], kinds: ['CMR', 'Інвойс', 'Інше'], undoMin: 15 }; }
    if (a === 'tripdoc' && role === 'водій') return { ok: true, trip: AX.driver[S.k].trip, trips: [], list: [], kinds: ['CMR', 'Інвойс', 'Накладна / ТТН', 'Митні (T1 / EX / TIR)', 'Вантаж', 'Пошкодження', 'Інше'], undoMin: 15, rmpd: null, ask: ua ? { must: ['ТТН'], ua: true } : { must: ['CMR', 'інвойс', 'митна декларація'] } };
    if (a === 'board' && R.board) return Object.assign({}, R.board, { trucks: R.board.trucks.map(t => t.id === '1101' ? AX.truck : t) });
    if (a === 'tripdoc') return R['tripdoc:' + d.tripId] || { ok: true }; if (a === 'list' && d.filter) return (FX.stops && Object.values(d.filter)[0] === ID) ? FX.stops.list : { ok: true, rows: [] };
    return R[a === 'list' ? 'list:' + d.sheet : a] || (a === 'list' ? { ok: true, rows: [] } : { ok: true }); };
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block', locale: 'uk-UA', timezoneId: 'Europe/Kyiv', deviceScaleFactor: 2 }); ctx.setDefaultTimeout(9000);
  await ctx.addInitScript(([t, z]) => { localStorage.setItem('theme', t); if (z) localStorage.setItem('fontScale', z); localStorage.setItem('navhint_v47', '1'); const o = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return /^news|^tour|intro|onb/i.test(k) ? '1' : o.call(this, k); }; }, [th, z]);
  await ctx.route(/script\.google\.com/, r => { if (S.off) return r.abort(); let d = {}; try { d = JSON.parse(r.request().postData() || '{}'); } catch (e) {} r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(ans(d)) }); });
  const p = await ctx.newPage(); p.S = S; p.on('pageerror', e => ok(false, role + ' ' + k + ': помилка JS', e.message));
  await p.goto(URL0, { waitUntil: 'domcontentloaded' }); await p.waitForSelector('#code', { state: 'visible' }); await p.fill('#code', '1234567890'); await p.press('#code', 'Enter');
  await p.waitForFunction(() => !!document.body.dataset.role, null, { timeout: 30000 }); if (role === 'водій') await p.waitForSelector('#stBox .hero'); await p.waitForTimeout(1300); return p;
}
// B64=1 — ще й у журнал запуску (рядки «IMG назва дані»): так знімки видно без скачування архіву
const shot = async (p, n, o) => { await p.screenshot(Object.assign({ path: join(OUT, 'auto_' + n + '.png') }, o)); if (process.env.B64) console.log('IMG ' + n + ' ' + (await p.screenshot(Object.assign({ type: 'jpeg', quality: 55, scale: 'css' }, o))).toString('base64')); };
const row = p => p.evaluate(() => (document.querySelector('.aurow > div') || {}).innerText || ''), big = p => p.evaluate(() => { const g = document.querySelector('#stBox .stgo'); return g ? g.textContent.trim() : ''; });

/* Водій: стани */
const WANT = { go: [/Їдете на завантаження/, 'Я на завантаженні'], load: [/На завантаженні[\s\S]*за GPS/, 'Додати CMR'], left: [/На завантаженні/, 'Додати CMR'], queue: [/На кордоні/, 'Додати CMR'], road: [/Кордон пройдено/, 'Розмитнився'], unload: [/На розвантаженні/, 'Додати підписану CMR'], done: [/Розвантажено[\s\S]*за фото CMR/, ''], ua: [/На розвантаженні/, 'Додати підписану ТТН'] };
const SIZES = [[390, 844, 'light'], [390, 844, 'dark'], [360, 640, 'light'], [390, 844, 'light', '1.4']];
await Promise.all(Object.keys(WANT).map(async k => { for (const [w, h, th, z] of SIZES) { if ((z || w === 360) && !['load', 'left', 'queue'].includes(k)) continue;
  const id = k + ' ' + w + ' ' + th + (z ? ' Аа' + z : ''), p = await open('водій', w, h, th, z, k), rw = await row(p), g = await big(p); ok(WANT[k][0].test(rw) && g === WANT[k][1], id + ': рядок етапу й головна кнопка', [rw, g]);
  const q = await p.evaluate(() => { const g = document.querySelector('#stBox .stgo'), r = g && g.getBoundingClientRect(), f = document.querySelector('#stFix'), c = e => e.scrollWidth > e.clientWidth + 1; return { x: document.documentElement.scrollWidth - innerWidth, see: !g || (r.top >= 0 && r.bottom <= innerHeight), fix: f && f.offsetHeight, one: document.querySelectorAll('#stBox .stgo').length, cut: [...document.querySelectorAll('.aurow *, .cugo *')].filter(c).map(e => e.className || e.tagName) }; });
  ok(q.x <= 0 && q.see && q.fix >= 44 && q.one <= 1 && !q.cut.length, id + ': усе видно, одна головна кнопка', q); ok(!await p.$('#stAhead') && !await p.$('#hintYes'), id + ': зайвих запитань немає'); ok(!!await p.$('.auask') === (k === 'left' || k === 'queue'), id + ': прохання про CMR — лише коли поїхав без неї');
  await shot(p, k + '_' + w + '_' + th + (z ? '_Aa' : '')); if (w === 390 && th === 'light' && !z) await shot(p, k + '_full', { fullPage: true });

  if (k === 'left' && !z) { await p.click('#auNo'); await p.waitForTimeout(300); ok(!await p.$('.auask') && await big(p) === 'Додати CMR', id + ': «Ще ні, чекаю» — питання зникло, кнопка лишилась'); }
  if (k === 'load') {   // «Змінити етап»
    await p.click('#stFix'); await p.waitForSelector('.aufix'); await p.waitForTimeout(300); const T = await p.evaluate(() => [...document.querySelectorAll('.aufix > .aub b')].map(x => x.textContent)); ok(T.join('|') === 'Ще їду на завантаження|Завантажився, їду далі|Виправити час|Інший етап ▾', id + ': вікно «Який зараз етап?»', T);
    ok(await p.evaluate(() => [...document.querySelectorAll('.aufix button')].filter(b => b.offsetParent).every(b => b.offsetHeight >= 44)) && await wide(p) <= 0, id + ': кнопки не менші 44'); await shot(p, 'sheet_' + w + '_' + th + (z ? '_Aa' : ''));
    await p.waitForTimeout(450); await p.click('[data-x="all"]'); await p.waitForTimeout(400); await shot(p, 'sheet2_' + w + '_' + th + (z ? '_Aa' : '')); await p.click('.aufix [data-a="0"]'); ok(!p.S.sent.length && !await p.$('.aufix'), id + ': «Нічого не міняти» нічого не надсилає');
    await p.click('#stFix'); await p.waitForTimeout(450); await p.click('[data-x="back"]'); await p.waitForTimeout(900); ok(p.S.sent.length === 1 && p.S.sent[0].action === 'trip.status.set' && p.S.sent[0].step === '' && /Їдете на завантаження/.test(await row(p)), id + ': «Ще їду» — етап знято', p.S.sent); await shot(p, 'back_' + w + '_' + th + (z ? '_Aa' : ''));
  }
  if (['load', 'unload', 'ua'].includes(k) && w === 390 && !z) {   // фото = етап
    await p.evaluate(() => {}); if (k === 'load') { await p.reload(); await p.waitForSelector('#stBox .hero'); await p.waitForTimeout(1200); p.S.sent.length = 0; }
    await p.click('#auDoc'); await p.waitForSelector('#tdC', { state: 'attached' }); await p.waitForTimeout(400); const doc = k === 'ua' ? 'ТТН' : 'CMR'; ok(new RegExp('Сфотографуйте .*' + doc).test(await p.textContent('.tdform h2')), id + ': просимо саме ' + doc, await p.textContent('.tdform h2')); await shot(p, 'doc_' + k + '_' + th);
    await p.setInputFiles('#tdG', { name: 'x.png', mimeType: 'image/png', buffer: Buffer.from(PNG, 'base64') }); await p.waitForSelector('#tdSave:not([disabled])'); const did = k === 'load' ? 'Завантажився' : 'Розвантажився'; ok((await p.textContent('#tdSave')).trim().startsWith(did + ', надіслати 1'), id + ': кнопка каже, що буде записано', await p.textContent('#tdSave')); await shot(p, 'doc2_' + k + '_' + th);
    await p.click('#tdSave'); await p.waitForTimeout(1500); const A = p.S.sent.find(x => x.action === 'trip.status.add'), B = p.S.sent.find(x => x.action === 'tripdoc.add'); ok(A && A.event === did.replace('ився', 'ено').toLowerCase() && A.doc === 1 && A.docKind === doc && B && B.op.kind === (doc === 'ТТН' ? 'Накладна / ТТН' : 'CMR'), id + ': фото й етап надіслано разом', [A, B && B.op.kind]); await shot(p, 'sent_' + k + '_' + th);
  }
  await p.context().close(); } }));

/* Без зв'язку: «Змінити етап» чекає в черзі й не губиться після перезавантаження */
{ const p = await open('водій', 390, 844, 'light', '', 'load'); p.S.off = true; await p.click('#stFix'); await p.waitForTimeout(450); await p.click('[data-x="fwd"]'); await p.waitForTimeout(7500); ok(/Завантажено/.test(await row(p)) && /завантажено/.test(await p.evaluate(() => document.querySelector('#stBox .hero .st').innerText)), 'без зв’язку: етап змінено на екрані', await row(p)); await shot(p, 'offline');
  p.S.off = false; await p.evaluate(() => window.dispatchEvent(new Event('online'))); await p.waitForTimeout(2500); ok(p.S.sent.filter(x => x.action === 'trip.status.add' && x.event === 'завантажено').length === 1, 'зв’язок з’явився — надіслано один раз', p.S.sent); await p.context().close(); }

/* Навчальний рейс */
await Promise.all([[390, 844, 'light'], [360, 640, 'dark']].map(async ([w, h, th]) => { const p = await open('водій', w, h, th, '', 'load'), id = 'навчання ' + w + ' ' + th; try { p.S.sent.length = 0; await p.goto(URL0 + '?train=1'); await p.waitForSelector('.trainbar b'); await p.waitForSelector('#stBox .hero');
  const say = () => p.evaluate(() => document.querySelector('.tr-say').innerText), till = t => p.waitForFunction(x => new RegExp(x).test(document.querySelector('.tr-say').innerText), t, { timeout: 16000 }), photo = async n => { await p.waitForSelector('[data-tr="sample"]'); await p.click('[data-tr="sample"]'); await p.waitForSelector('#tdSave:not([disabled])'); await shot(p, 'train_' + w + '_' + n); await p.click('#tdSave'); await p.waitForSelector('[data-tr="home"]'); await p.click('[data-tr="home"]'); await p.waitForTimeout(700); };
  await p.waitForTimeout(600); await shot(p, 'train_' + w + '_1'); ok(/Ви їдете на склад/.test(await say()), id + ': початок', await say()); await till('Приїзд записано'); await p.waitForTimeout(500); ok(/за GPS/.test(await row(p)) && await big(p) === 'Додати CMR', id + ': приїзд записався сам', await row(p)); await shot(p, 'train_' + w + '_2');
  await p.click('#stFix'); await p.waitForTimeout(450); await p.click('[data-x="back"]'); await p.waitForTimeout(900); ok(/Їдете/.test(await row(p)), id + ': «Змінити етап» працює', await row(p)); await till('Приїзд записано'); await p.waitForTimeout(500);
  await p.click('#auDoc'); await photo(3); await till('до митниці'); await p.click('#cuDocs'); await photo(4); await till('їдете до кордону'); await shot(p, 'train_' + w + '_5'); await till('у Польщу можна|RMPD готовий'); await p.click('#stBox [data-rmpd]'); await p.waitForSelector('.exphotobox button'); await p.click('.exphotobox button');
  await p.waitForSelector('[data-chgok]', { timeout: 16000 }); await p.waitForTimeout(600); await shot(p, 'train_' + w + '_6'); await p.click('[data-chgok]'); await till('Вас розвантажили'); await p.waitForTimeout(500); await shot(p, 'train_' + w + '_7'); await p.click('#auDoc'); await photo(8); await till('Рейс закінчено'); ok(wide && await wide(p) <= 0 && !p.S.sent.length, id + ': пройдено до кінця, на сервер нічого'); await shot(p, 'train_' + w + '_9'); } catch (e) { ok(false, id + ': не дійшло до кінця', String(e).slice(0, 200)); await shot(p, 'train_' + w + '_err').catch(() => 0); } await p.context().close(); }));

/* Логіст */
for (const [w, h, th] of [[1536, 730, 'light'], [1536, 730, 'dark'], [390, 844, 'light']]) { const p = await open('логіст', w, h, th, '', 'queue'); await shot(p, 'logist_home_' + w + '_' + th);
  await p.evaluate(id => { const a = document.createElement('a'); a.dataset.trip = id; a.href = '#'; document.body.appendChild(a); a.click(); a.remove(); }, ID); await p.waitForSelector('#trip .tk-rt'); await p.evaluate(() => document.querySelectorAll('#trip .tc-sec').forEach(d => { d.open = true; })); await p.waitForTimeout(1300);
  const T = await p.evaluate(() => (document.querySelector('#tripSt .tl') || {}).innerText || ''); ok(/за GPS/.test(T) && await wide(p) <= 0, 'логіст ' + w + ' ' + th + ': видно, що етап записано за GPS', T); ok(/виїхав, CMR немає/.test(T) && await p.$('#tripStBack') && await p.$('[data-stm]'), 'логіст ' + w + ' ' + th + ': видно, що CMR немає; можна відмітити й зняти етап', T); await p.evaluate(() => { const e = document.querySelector('#tripSt'); if (e) e.scrollIntoView({ block: 'center' }); }); await shot(p, 'logist_trip_' + w + '_' + th);
  if (w === 1536 && th === 'light') { await p.click('#tripStBack'); await p.waitForSelector('.ask-wrap .primary'); await p.click('.ask-wrap .primary'); await p.waitForTimeout(700); const x = p.S.sent.find(y => y.action === 'trip.status.set'); ok(x && x.step === 'на завантаженні' && (x.seen || []).length === 2, 'логіст зняв хибний етап', p.S.sent); } await p.context().close(); }
await browser.close(); srv.close(); console.log(bad ? 'ПОМИЛОК: ' + bad : 'усе гаразд'); process.exit(bad ? 1 : 0);
