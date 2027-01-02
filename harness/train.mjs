// 26.12 (п. 18): навчальний рейс водія від початку до кінця — справжні кнопки, жодного запиту в мережу, справжнє сховище не змінене. node harness/train.mjs; знімки — harness/out/train_*.png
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
await new Promise(res => srv.listen(0, '127.0.0.1', res)); const URL0 = 'http://127.0.0.1:' + srv.address().port + '/';
const browser = await chromium.launch(existsSync('/opt/pw-browsers/chromium') ? { executablePath: '/opt/pw-browsers/chromium' } : {});
let bad = 0; const ok = (c, m, x) => { if (!c) bad++; console.log((c ? '✓ ' : '✗ ') + m + (c || x === undefined ? '' : ' — ' + String(JSON.stringify(x)).slice(0, 400))); };
const ALL = [[390, 844, 'light'], [390, 844, 'dark'], [360, 640, 'light', '1.2']], RUN = process.env.ONE ? ALL.slice(0, 1) : ALL;
await Promise.all(RUN.map(async ([w, h, th, z]) => {
  const id = w + ' ' + th + (z ? ' Аа' + z : ''), net = [], sent = [], tag = w + '_' + th; let phase = 'app';
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block', locale: 'uk-UA', timezoneId: 'Europe/Kyiv', deviceScaleFactor: 2 }); ctx.setDefaultTimeout(8000);
  await ctx.addInitScript(([t, z]) => { if (!localStorage.getItem('theme')) localStorage.setItem('theme', t); if (z) localStorage.setItem('fontScale', z); }, [th, z]);
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => { let d = {}; try { d = JSON.parse(r.request().postData() || '{}'); } catch (e) {} (phase === 'train' ? net : sent).push(d.action || r.request().url());
    const one = a => a === 'me' || a === 'login.code' ? Object.assign({ token: 'mock' }, R.me) : R[a] || { ok: true }; r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(d.action === 'batch' ? { ok: true, results: d.calls.map(c => one(c.action)) } : one(d.action)) }); });
  await ctx.route('**/config.js*', async r => r.fulfill({ status: 200, contentType: 'text/javascript', body: (await readFile(join(root, 'config.js'), 'utf8')).replace('AUTO_STAGE: true', 'AUTO_STAGE: false') }));   // навчання з кнопками; автоматичні етапи — harness/autostage.mjs
  const p = await ctx.newPage(); p.on('pageerror', e => ok(false, id + ': помилка JS', e.message));
  const shot = n => p.screenshot({ path: join(OUT, 'train_' + tag + '_' + n + '.png') });
  await p.goto(URL0, { waitUntil: 'domcontentloaded' }); await p.waitForSelector('#code', { state: 'visible' }); await p.fill('#code', '123456'); await p.press('#code', 'Enter');
  await p.waitForSelector('#trQ'); await p.waitForTimeout(500); await shot('00-запрошення');
  const before = await p.evaluate(() => JSON.stringify(Object.entries(localStorage).filter(([k]) => !/^(tour1|news|perf)/.test(k)).sort()));
  phase = 'train'; await p.click('[data-a="go"]'); await p.waitForSelector('.trainbar b'); await p.waitForSelector('#stBox .stgo'); await p.waitForTimeout(700);
  const say = () => p.evaluate(() => document.querySelector('.tr-say b').textContent), go = () => p.evaluate(() => { const g = document.querySelector('#stBox .stgo'); return g && g.textContent.trim(); });
  const look = async n => { await p.waitForTimeout(700); const q = await p.evaluate(() => { const g = document.querySelector('.train-hl'), r = g && g.getBoundingClientRect(), b = document.querySelector('.trainbar').getBoundingClientRect(), T = document.querySelector('.top').getBoundingClientRect(); return { under: b.top < T.bottom - 1, x: document.documentElement.scrollWidth - innerWidth, hl: !!g, top: r && r.top, bot: r && r.bottom, bar: b.bottom, h: innerHeight, small: [...document.querySelectorAll('.trainbar button')].some(x => x.getBoundingClientRect().height < 44) }; });
    ok(q.x <= 0 && !q.under && !q.small && q.bar < q.h * .5 && (!q.hl || (q.bot <= q.h && q.top >= q.bar - 1)), id + ' ' + n + ': кнопка видна, нічого не вилазить', q); await shot(n); };
  await look('01-старт'); ok(/^1 з 9/.test(await say()) && await go() === 'Я на завантаженні', id + ': перший крок', [await say(), await go()]);
  const tap = async () => { await p.click('#stBox .stgo'); await p.waitForTimeout(400); const y = await p.$('.ask-wrap [data-a="1"]'); if (y) await y.click(); await p.waitForTimeout(2300); };
  await tap(); await look('02-завантажився'); ok(await go() === 'Завантажився' && /^2 з 9/.test(await say()), id + ': другий крок', await say());
  await p.click('#stUndo'); await p.waitForTimeout(900); ok(await go() === 'Я на завантаженні' && /^1 з 9/.test(await say()), id + ': «Скасувати» повертає крок'); await p.waitForTimeout(1500);
  await tap(); await tap(); await look('03-митниця'); ok(await go() === 'Додати документи', id + ': на митниці — документи', await go());
  await p.click('#cuDocs'); await p.waitForSelector('[data-tr="sample"]'); await look('04-документи'); await p.click('[data-tr="sample"]'); await p.waitForSelector('#tdSave:not([disabled])'); await look('05-фото'); ok(/^Замитнився, надіслати 3/.test((await p.textContent('#tdSave')).trim()), id + ': три зразки', await p.textContent('#tdSave'));
  await p.click('#tdSave'); await p.waitForSelector('[data-tr="home"]'); await look('06-надіслано'); await p.click('[data-tr="home"]'); await p.waitForSelector('#stBox .stgo'); await look('07-черга');
  ok(await go() === 'Я на кордоні / в черзі' && await p.evaluate(() => /RMPD ще готується/.test(document.querySelector('#stBox').textContent)), id + ': RMPD ще немає, кажемо чекати', await go());
  await tap(); await look('08-rmpd'); ok(await p.evaluate(() => /перевірено/.test(document.querySelector('#stBox').textContent)), id + ': RMPD готовий');
  await p.click('[data-rmpd]'); await p.waitForSelector('.exphotobox img'); await p.waitForTimeout(300); await p.click('.exphotobox button'); await look('08а-після-rmpd'); ok(/Тепер у Польщу/.test(await say()), id + ': RMPD відкрили — далі кордон', await say());
  await tap(); await p.waitForSelector('[data-chgok]'); await look('09-змінилась-адреса'); ok(await p.evaluate(() => /Оновлено адресу рейсу/.test(document.querySelector('.chgcard').textContent) && /ul\. Nowa 9/.test(document.querySelector('.chgcard').textContent)), id + ': картка зміни'); await p.click('[data-chgok]'); await p.waitForTimeout(500); ok(!await p.$('[data-chgok]'), id + ': «Зрозумів» прибирає її');
  await tap(); await tap(); await look('10-розвантаження'); await tap(); await p.waitForSelector('#daEnd'); await look('11-cmr');
  await p.click('#daEnd'); await p.waitForSelector('[data-tr="sample"]'); await p.click('[data-tr="sample"]'); await p.waitForSelector('#tdSave:not([disabled])'); await p.click('#tdSave'); await p.waitForSelector('[data-tr="home"]'); await p.click('[data-tr="home"]'); await p.waitForSelector('[data-tr="end"]'); await look('12-кінець');
  // за бажанням: «Проблема», «Гроші»; зарплата й дзвінки вимкнені
  await p.click('#drvBar [data-q="problem"]'); await p.click('[data-pq="Довга черга"]'); await p.click('#pbSend'); await p.waitForTimeout(900); ok(await p.evaluate(() => /Довга черга/.test(document.querySelector('#stBox').textContent)), id + ': «Проблема» записується');
  await p.click('#drvBar [data-q="exp"]'); await p.waitForTimeout(900); await shot('13-гроші'); await p.click('[data-tr="home"]'); await p.waitForTimeout(500); await p.click('#drvBar [data-q="truck"]'); await p.waitForTimeout(900); await shot('14-машина'); await p.click('[data-tr="home"]'); await p.waitForTimeout(500);
  await p.click('#drvBar [data-q="pay"]'); await p.waitForTimeout(300); ok(await p.evaluate(() => document.querySelector('#mypay').hidden !== false && /зарплати немає/.test(document.querySelector('#toast').textContent)), id + ': зарплати в навчанні немає');
  await p.click('#hdrCall').catch(() => {}); await p.waitForTimeout(200); ok(/дзвінка немає/.test(await p.textContent('#toast')), id + ': дзвінок не йде');
  await p.click('[data-tr="end"]'); await p.waitForSelector('#trH'); await p.waitForTimeout(300); ok(await p.evaluate(() => { const r = document.querySelector('[data-x="again"]').getBoundingClientRect(); return r.bottom <= innerHeight && document.querySelector('#toast').hidden; }), id + ': фінальне вікно вміщується, повідомлення не заважає'); await shot('15-готово');
  ok(!net.length, id + ': жодного запиту в мережу', net); ok(!await p.evaluate(async () => (await indexedDB.databases()).length > 1), id + ': нових баз немає');
  const after = await p.evaluate(() => JSON.stringify(Object.entries(window.localStorage).filter(([k]) => !/^(tour1|news|perf)/.test(k)).sort())); ok(after === before, id + ': справжнє сховище не змінилось', [before.length, after.length]);
  phase = 'app'; await p.click('[data-x="go"]'); await p.waitForSelector('#stBox .hero, .tkwork'); await p.waitForTimeout(1200); ok(!await p.$('.trainbar') && !await p.$('#trQ') && await p.evaluate(() => !/7001/.test(document.body.textContent) && !!document.querySelector('.profile a[href="./?train=1"]')), id + ': повернулись у справжній кабінет, запрошення вдруге немає');
  await p.evaluate(() => document.querySelector('.profile').scrollIntoView({ block: 'center' })); await p.waitForTimeout(300); await shot('16-внизу');
  if (w === 390 && th === 'light') { sent.length = 0; await ctx.route('**/train.js*', r => r.abort()); await p.goto(URL0 + '?train=1', { waitUntil: 'load' }); await p.waitForSelector('#trNo'); await shot('17-не-завантажилось'); ok(!sent.length && !await p.$('#stBox .stgo'), id + ': навчання не завантажилось — справжній кабінет не відкривається', sent); }
  await ctx.close();
}));
await browser.close(); srv.close(); console.log(bad ? 'ПОМИЛОК: ' + bad : 'усе гаразд'); process.exit(bad ? 1 : 0);
