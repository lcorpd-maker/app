// 29.12: «Здоров'я програми» — чи не стрибає сторінка, поки картки дочитуються, і чи не лишається під картками порожнього місця. Вигадані дані.
// Запуск: CHROME=… node harness/health.mjs [папка]; SHOTS=1280x600:light,…  ROLE=адмін
import { chromium } from 'playwright';
import { readFile, mkdir } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), out = process.argv[2] || join(root, 'harness', 'out');
const FX = JSON.parse(await readFile(join(root, 'harness', 'fixtures.json'), 'utf8')), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };
const srv = await new Promise(res => { const s = createServer(async (q, r) => { const p = decodeURIComponent(q.url.split('?')[0]); try { const b = await readFile(join(root, p === '/' ? 'index.html' : p.slice(1))); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'text/html' }); r.end(b); } catch (e) { r.writeHead(404); r.end(); } }).listen(0, () => res({ url: 'http://localhost:' + s.address().port, close: () => s.close() })); });
await mkdir(out, { recursive: true });
const role = process.env.ROLE || 'адмін', shots = (process.env.SHOTS || '1280x600:light,1440x790:light,1536x730:dark,1920x950:light,390x844:light').split(',');
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined }); let bad = 0; const ok = (c, t) => { console.log((c ? '✓ ' : '✗ ') + t); if (!c) bad++; };
const R = Object.assign({}, FX.roles[role]), H = JSON.parse(JSON.stringify(R.health));
// усе працює, як на робочому: червоного немає, є швидкість, помилки й люди
H.items.forEach(x => { if (x.level === 'bad') { x.level = 'ok'; x.text = /запуск/i.test(x.group) ? 'увімкнено' : 'сьогодні о 02:10'; } });
H.speed = ['board', 'home.v2', 'list', 'trip.save', 'inv'].map((a, i) => ({ action: a, p50: 1400 + i * 300, p95: 3200 + i * 500, n: 40 + i })); H.errTop = [{ n: 3, text: 'Сервер зайнятий, спробуйте ще раз', last: '28.12 14:10' }, { n: 1, text: 'Freetrack не відповів за 20 секунд', last: '27.12 09:02' }];
H.people = ['Тест Логіст', 'Другий Логіст', 'Тест Бухгалтер', 'Тест Механік'].map((w, i) => ({ who: w, role: 'логіст', top: ['Рейси', 'Дошка'], days: 7 - i, actions: 300 - i * 50, changes: 40 - i * 9, last: H.at }));
const LATE = { 'health': 900, 'np.info': 300, 'ai.info': 700, 'order.tg': 1100, 'sw.info': 500, 'tg.info': 1500, 'cfg.logist': 900, 'cfg.drvpay': 200, 'backup.info': 1300 };
await Promise.all(shots.map(async s => {
  const [wh, theme] = s.split(':'), [w, h] = wh.split('x').map(Number), ctx = await browser.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' }), S = { n: 0, lost: '' };
  await ctx.addInitScript(t => { localStorage.setItem('theme', t); localStorage.setItem('navhint_v47', '1'); ['керівник', 'адмін'].forEach(r => { localStorage.setItem('tour1_' + r, '1'); localStorage.setItem('tour2_' + r, '1'); });
    // стрибок — картка, яку вже видно, змінила місце відносно сторінки
    window.__J = { n: 0, max: 0, L: [] }; let was = new Map(); const tick = () => { const now = new Map(); if (window.__watch) { const y0 = scrollY; document.querySelectorAll('#hlBody .card').forEach(c => { if (!c.offsetParent) return; const r = c.getBoundingClientRect(), k = (c.querySelector('h2') || c).textContent.replace(/\d+/g, ''), v = { y: r.top + y0, x: r.left }; now.set(k, v); const o = was.get(k); if (o) { const d = Math.max(Math.abs(o.y - v.y), Math.abs(o.x - v.x)); if (d > 2) { window.__J.n++; window.__J.max = Math.max(window.__J.max, Math.round(d)); window.__J.L.push(k.slice(0, 24) + ' ' + Math.round(d)); } } }); if (now.size < was.size) { window.__J.n++; window.__J.L.push('зникли картки'); } } was = now; requestAnimationFrame(tick); }; requestAnimationFrame(tick); }, theme);
  const ans = d => { const a = d.action; if (S.lost === a) return { ok: false, error: 'Сервер зайнятий, спробуйте ще раз', code: 'busy' }; if (a === 'health') { S.n++; return H; } if (a === 'login.code' || a === 'me') return Object.assign({ token: 'mock' }, R.me); if (a === 'batch') return { ok: true, results: (d.calls || []).map(ans) }; return R[a === 'list' ? 'list:' + d.sheet : a] || (a === 'list' ? { ok: true, rows: [] } : { ok: true }); };
  await ctx.route(/script\.google\.com|api\.lcorp\.com\.ua/, async r => { let d = {}; try { d = JSON.parse(r.request().postData() || '{}'); } catch (e) {} const L = d.action === 'batch' ? (d.calls || []).map(x => x.action) : [d.action]; await new Promise(z => setTimeout(z, Math.max(0, ...L.map(a => LATE[a] || 0)))); r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(ans(d)) }).catch(() => {}); });
  const page = await ctx.newPage(); page.on('pageerror', e => ok(false, 'помилка JS: ' + String(e.stack || e).slice(0, 300)));
  await page.goto(srv.url + '/', { waitUntil: 'domcontentloaded' }); await page.waitForSelector('#code', { state: 'visible' }); await page.fill('#code', '1234567890'); await page.press('#code', 'Enter'); await page.waitForFunction(() => !!document.body.dataset.role, null, { timeout: 30000 }); await page.waitForTimeout(800);
  const calm = async () => { await page.waitForFunction(() => { const L = [...document.querySelectorAll('.hl-keys .card')]; return L.length > 3 && L.every(b => b.offsetParent) && !L.some(b => /Перевіряю/.test(b.innerText)); }, null, { timeout: 15000 }); await page.waitForTimeout(1200); };
  const jump = () => page.evaluate(() => { const j = window.__J; window.__J = { n: 0, max: 0, L: [] }; return j; }), go = async () => { await page.evaluate(() => { window.__watch = true; location.hash = '#health'; }); await page.waitForSelector('#hlAgain', { timeout: 15000 }); await calm(); };
  const say = (j, t) => ok(!j.n, s + ' ' + t + (j.n ? ': ' + j.n + ' зсувів, найбільший ' + j.max + ' px — ' + [...new Set(j.L)].slice(0, 5).join('; ') : ''));
  await go(); say(await jump(), 'перше відкриття без стрибків');
  // порожнє місце всередині карток і різниця стовпців
  const g = await page.evaluate(() => { let gap = ['', 0]; document.querySelectorAll('#hlBody .hl-group').forEach(c => { const b = c.getBoundingClientRect(), last = Math.max(...[...c.children].filter(x => x.offsetParent).map(x => x.getBoundingClientRect().bottom)), e = b.bottom - last; if (e > gap[1]) gap = [c.querySelector('h2').textContent, Math.round(e)]; }); return { gap, over: document.documentElement.scrollWidth - innerWidth, h: document.documentElement.scrollHeight, cols: [...document.querySelectorAll('#hlBody .hl-cols')].map(x => [...x.children].map(k => Math.round([...k.children].reduce((n, c) => n + c.getBoundingClientRect().height + 14, -14)))) }; });
  ok(g.gap[1] <= 40, s + ' порожнє під вмістом картки: ' + g.gap.join(' ') + ' px; висота сторінки ' + g.h + '; стовпці ' + JSON.stringify(g.cols)); ok(g.over <= 0, s + ' без прокрутки вбік');
  await page.screenshot({ path: join(out, 'здоровя-' + w + (theme === 'dark' ? '-темна' : '') + '.png'), fullPage: true });
  await page.evaluate(() => { window.__watch = false; location.hash = '#home'; }); await page.waitForTimeout(700); await jump(); await go(); say(await jump(), 'повторне відкриття без стрибків');
  // «Перевірити ще раз»: місце на сторінці й введене лишаються
  await page.fill('#hlNpKey', 'чернетка'); await page.locator('#hlAgain').scrollIntoViewIfNeeded(); const y = await page.evaluate(() => scrollY), n = S.n; await page.click('#hlAgain'); await page.waitForTimeout(3200); const y2 = await page.evaluate(() => scrollY); say(await jump(), '«Перевірити ще раз» без стрибків'); ok(S.n > n && Math.abs(y - y2) < 3, s + ' місце на сторінці збережено: ' + y + ' → ' + y2); ok(await page.inputValue('#hlNpKey') === 'чернетка', s + ' введене в поле не стерто');
  S.lost = 'health'; await page.click('#hlAgain'); await page.waitForTimeout(1800); ok(await page.locator('.hl-keys .card').count() > 3 && await page.locator('#hlAgain').isEnabled(), s + ' помилка не стирає сторінку'); S.lost = '';
  await ctx.close();
}));
await browser.close(); srv.close(); console.log(bad ? '\n' + bad + ' не так' : '\nУсе гаразд'); process.exit(bad ? 1 : 0);
