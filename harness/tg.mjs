// 29.12: картка «Бот митниці в Telegram» у «Здоров'ї програми» — усі стани, на вигаданих відповідях. Справжній Telegram не викликається.
// Запуск: CHROME=… node harness/tg.mjs [папка]; SHOTS=1280x600:light,… — лише ці екрани
import { chromium } from 'playwright';
import { readFile, mkdir } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), out = process.argv[2] || join(root, 'harness', 'out');
const FX = JSON.parse(await readFile(join(root, 'harness', 'fixtures.json'), 'utf8')), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };
const srv = await new Promise(res => { const s = createServer(async (q, r) => { const p = decodeURIComponent(q.url.split('?')[0]); try { const b = await readFile(join(root, p === '/' ? 'index.html' : p.slice(1))); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'text/html' }); r.end(b); } catch (e) { r.writeHead(404); r.end(); } }).listen(0, () => res({ url: 'http://localhost:' + s.address().port, close: () => s.close() })); });
await mkdir(out, { recursive: true });
const ago = m => new Date(Date.now() - m * 6e4).toISOString(), md = (no, sw, seen) => ({ no, sw, seen: seen || '' });
const Z = { ok: true, set: false, bot: '', customs: 'Sw_customs_UA_bot', modes: '', chat: '', adm: null, gone: false, err: '', at: '', ppl: 0, groups: [], n: 0, msgs: [] }, K = { ...Z, set: true, bot: 'lcorp_test_bot', modes: 'ok', at: ago(3) }, C = { ...K, chat: 'МД логістам', adm: true, ppl: 4 };
const M = [{ at: ago(12), got: ago(9), how: 'бот митниці', text: 'Митну декларацію 26UA000000000099Z1 оформлено.\nТранспорт: BC1101XX / BC0011XF', plates: 'BC1101XX, BC0011XF', truck: '1101', md: [md('26UA000000000099Z1', false)] },
  { at: ago(95), got: ago(92), how: 'переслано', text: 'Митну декларацію 26UA000000000098Z2 оформлено.', plates: '', truck: '', md: [md('26UA000000000098Z2', true, ago(60))] }, { at: ago(300), got: ago(298), how: 'бот митниці', text: 'Вітаємо! Сповіщення увімкнено.', plates: '', truck: '', md: [] }];
const ST = { '1-немає-ключа': Z, '2-ключ-є': K, '3-групу-знайдено': { ...K, groups: [{ id: '-100', title: 'МД логістам', cust: true }, { id: '-200', title: 'Дуже довга назва іншої групи логістів і бухгалтерів', cust: false }] }, '4-чекаємо-повідомлень': C, '5-прочитано': { ...C, n: 3, msgs: M }, '6-не-адміністратор': { ...C, adm: false }, '7-помилка': { ...C, err: 'бота вже читає інша програма' }, '8-перемикачі-вручну': { ...K, modes: 'both' } };
const shots = (process.env.SHOTS || '1440x790:light,1536x730:dark,1280x600:light,390x844:light,390x844:dark').split(',');
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined }); let bad = 0; const ok = (c, t) => { console.log((c ? '✓ ' : '✗ ') + t); if (!c) bad++; };
await Promise.all(shots.map(async s => {
  const [wh, theme] = s.split(':'), [w, h] = wh.split('x').map(Number), R = FX.roles['керівник'], S = { tg: Z, calls: [] }, ctx = await browser.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' });
  await ctx.addInitScript(t => { localStorage.setItem('theme', t); localStorage.setItem('navhint_v47', '1'); ['логіст', 'керівник', 'адмін'].forEach(r => { localStorage.setItem('tour1_' + r, '1'); localStorage.setItem('tour2_' + r, '1'); }); }, theme);
  const ans = d => { const a = d.action; if (a.slice(0, 3) === 'tg.') { S.calls.push(d); if (S.fail && a !== 'tg.info') return { ok: false, error: S.fail }; if (a === 'tg.key') S.tg = d.key ? K : Z; if (a === 'tg.group') S.tg = d.id ? C : K; if (a === 'tg.check' && S.next) S.tg = S.next; return S.tg; }
    if (a === 'login.code' || a === 'me') return Object.assign({ token: 'mock' }, R.me); if (a === 'batch') return { ok: true, results: (d.calls || []).map(ans) }; return R[a === 'list' ? 'list:' + d.sheet : a] || (a === 'list' ? { ok: true, rows: [] } : { ok: true }); };
  const put = r => { let d = {}; try { d = JSON.parse(r.request().postData() || '{}'); } catch (e) {} if (/api\.lcorp/.test(r.request().url())) S.node = (S.node || []).concat(d.action); r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(ans(d)) }); };
  await ctx.route(/script\.google\.com|api\.lcorp\.com\.ua/, put);
  const page = await ctx.newPage(); page.on('pageerror', e => ok(false, 'помилка JS: ' + String(e.stack || e).slice(0, 300)));
  await page.goto(srv.url + '/', { waitUntil: 'domcontentloaded' }); await page.waitForSelector('#code', { state: 'visible' }); await page.fill('#code', '1234567890'); await page.press('#code', 'Enter'); await page.waitForFunction(() => !!document.body.dataset.role, null, { timeout: 30000 }); await page.waitForTimeout(1200);
  const open = async st => { S.tg = st; S.calls = []; S.next = null; S.fail = ''; await page.evaluate(() => { location.hash = '#health'; }); await page.waitForSelector('#hlAgain', { timeout: 15000 }); await page.click('#hlAgain'); await page.waitForTimeout(300); await page.waitForFunction(() => { const b = document.querySelector('#hlTg'); return b && !/Перевіряю/.test(b.innerText); }, null, { timeout: 15000 }); await page.locator('#hlTg').scrollIntoViewIfNeeded(); };
  const snap = async n => { const o = await page.evaluate(() => { const b = document.querySelector('#hlTg'), r = b.getBoundingClientRect(); return { page: document.documentElement.scrollWidth - innerWidth, L: [...b.querySelectorAll('*')].filter(x => x.offsetParent && x.getBoundingClientRect().right > r.right + 1).map(x => x.className || x.tagName).slice(0, 4) }; }); ok(o.page <= 0 && !o.L.length, n + ' ' + s + (o.page > 0 || o.L.length ? ' ' + JSON.stringify(o) : '')); await page.locator('#hlTg').screenshot({ path: join(out, 'tg-' + n + '-' + w + '-' + theme + '.png') }); };
  for (const n of Object.keys(ST)) { await open(ST[n]); await snap(n); }
  await page.screenshot({ path: join(out, 'tg-екран-' + w + '-' + theme + '.png') });
  await open(ST['5-прочитано']); await page.locator('#hlTg details').evaluateAll(L => L.forEach(d => { d.open = true; })); await snap('9-усе-розгорнуто');
  await open(Z); await page.click('#hlTgSave'); ok(!S.calls.some(c => c.action === 'tg.key'), 'порожній ключ не надсилається'); S.fail = 'Telegram не прийняв цей ключ. Скопіюйте його з @BotFather ще раз'; await page.fill('#hlTgKey', 'хибний'); await page.click('#hlTgSave'); await page.waitForTimeout(400); ok(await page.inputValue('#hlTgKey') === 'хибний', 'ключ не прийнято — поле не стерто'); await page.screenshot({ path: join(out, 'tg-хибний-ключ-' + w + '-' + theme + '.png') });
  S.fail = ''; await page.fill('#hlTgKey', '1234567890:тест'); await page.click('#hlTgSave'); await page.waitForSelector('#hlTgNow'); S.next = ST['3-групу-знайдено']; await page.click('#hlTgNow'); await page.waitForSelector('[data-tgg]'); await page.click('[data-tgg]'); await page.waitForFunction(() => /Читає групу/.test(document.querySelector('#hlTg').innerText)); ok(S.calls.some(c => c.action === 'tg.group' && c.id === '-100'), 'шлях: ключ → перевірити → наша група');
  ok(!(await page.content()).includes('1234567890:тест'), 'ключа на сторінці не лишилось'); ok(!(S.node || []).some(a => /^tg\.(check|key|group)$/.test(a)), 'перевірка й зміни йдуть на основний сервер');
  await page.click('.hl-tgk > summary'); await page.click('#hlTgDel'); await page.waitForTimeout(300); await page.keyboard.press('Escape'); await page.waitForTimeout(300); ok(!S.calls.some(c => c.key === ''), 'Esc у запитанні ключа не прибирає');
  await ctx.close();
}));
await browser.close(); srv.close(); console.log(bad ? '\n' + bad + ' не так' : '\nУсе гаразд'); process.exit(bad ? 1 : 0);
