// 24.12 (З-121): знімки картки «Довідка для митниці» бухгалтера на штучному сервері + перевірка натискань.
// Запуск: CHROME=/usr/bin/google-chrome node harness/cert-shot.mjs [папка]   STATES=нова,з-поділом  SIZES=1536x730,1280x600  THEMES=light,dark
import { chromium } from 'playwright';
import { readFile, mkdir } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), out = process.argv[2] || join(root, 'harness', 'out');
const FX = JSON.parse(await readFile(join(root, 'harness', 'fixtures.json'), 'utf8')), R = FX.roles['бухгалтер'];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = await new Promise(res => { const s = createServer(async (q, r) => { const p = decodeURIComponent(q.url.split('?')[0]);
  try { const b = await readFile(join(root, p === '/' ? 'index.html' : p.slice(1))); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'text/html' }); r.end(b); } catch { r.writeHead(404); r.end(); } })
  .listen(0, '127.0.0.1', () => res({ url: 'http://127.0.0.1:' + s.address().port, close: () => s.close() })); });
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined }), N = R.inv.cert.todo[0].id, D = R.inv.cert.done[0].id;
const V = (p, k) => p.$eval(k, e => e.value.replace(/\s/g, '')), T = p => p.textContent('#bcN');
// Стани (вигадані дані): act — що натиснути; повертає список невиконаних очікувань
const STATES = {
  'нова': { id: N, act: async p => [!/€ × 45,5 .НБУ/.test(await T(p)) && 'одразу в гривнях, з курсом'] },   // поділ порахувала програма
  'без-поділу': { id: N, form: f => { f.sum = 0; f.fx = 'курсу НБУ на цю дату немає: впишіть суми самі'; f.parts = null; f.std = false; }, act: async p => [!await p.isDisabled('#bcMk') && 'PDF не можна без сум'] },
  'вписано': { id: N, eur: 1, act: async p => { await p.fill('#bcP1', '1500'); const a = [await V(p, '#bcP2') !== '420' && 'друга сума = решта']; await p.fill('#bcP2', '400'); return a.concat([!/не збігається/.test(await T(p)) && 'різниця з рахунком', await V(p, '#bcP1') !== '1500' && 'перша не змінилась']); } },
  // вписане не зникає: оновлення списку («ще N ›», синхронізація) і збій сервера при зміні валюти
  'не-губить': { id: N, eur: 1, act: async p => { await p.fill('#bcTo', 'Черкаси (Україна)'); await p.fill('#bcP1', '1500'); await p.evaluate(() => { const m = document.querySelector('#bzTl .bz-lmore, .bz-side .bz-lmore'); if (m) m.click(); }); await p.waitForTimeout(6000);
    return [await V(p, '#bcTo') !== 'Черкаси(Україна)' && 'місто', await V(p, '#bcP1') !== '1500' && 'сума']; } },
  'меню-й-назад': { id: N, eur: 1, act: async p => { await p.fill('#bcTo', 'Черкаси (Україна)'); await p.fill('#bcP1', '1500'); await p.selectOption('#bcCur', 'UAH'); await p.waitForFunction(() => /НБУ/.test(document.querySelector('#bcN').textContent)); await p.selectOption('#bcCur', 'EUR'); await p.waitForFunction(() => !/НБУ|Перерах/.test(document.querySelector('#bcN').textContent));
    await p.click('nav >> text=Виїзди'); await p.waitForTimeout(800); await p.click('nav >> text=Зробити'); await p.waitForSelector('#bcTo', { timeout: 8000 }); await p.waitForTimeout(500);
    return [await V(p, '#bcTo') !== 'Черкаси(Україна)' && 'місто', await V(p, '#bcP1') !== '1500' && 'сума']; } },
  'сервер-перепитує': { id: N, eur: 1, pdf: [{ ok: false, code: 'differs', error: 'Сума довідки 1 920 не збігається із сумою рейсу 2 100' }], act: async (p, log) => { await p.click('#bcMk'); await p.waitForSelector('.askq'); await p.click('.askq [data-a="1"]'); await p.waitForTimeout(800); const L = log.filter(x => x.action === 'cert.pdf'); return [!(L.length === 2 && L[1].sumOk) && 'повтор з підтвердженням']; } },
  'збій-валюти': { id: N, fail: 'EUR', act: async p => { await p.selectOption('#bcCur', 'EUR'); await p.waitForFunction(() => document.querySelector('#bcCur').value === 'UAH', null, { timeout: 15000 }); return [!/грн/.test(await T(p)) && 'лишилась гривня', await p.isDisabled('#bcMk') && 'кнопка']; } },
  'євро': { id: N, eur: 1, act: async p => [/НБУ/.test(await T(p)) && 'без курсу'] },
  'одна-сума': { id: N, eur: 1, act: async p => { await p.check('#bcOne'); return [await V(p, '#bcSum') !== '1920' && 'уся сума']; } },
  'створити': { id: N, act: async (p, log) => { await p.click('#bcMk'); await p.waitForTimeout(700); const q = log.find(x => x.action === 'cert.pdf'); return [!q && 'запит не пішов', q && !(q.parts.join('+') === '69888+17472' && q.hand === false) && '80 / 20 без зайвих питань']; } },
  'інша-сума': { id: N, act: async p => { await p.fill('#bcP1', '70000'); await p.fill('#bcP2', '15000'); await p.click('#bcMk'); await p.waitForSelector('.askq'); return []; } },
  'рахунок-інший': { id: N, form: f => { f.inv = { t: 'У рахунку цього рейсу № 7 поділ інший: 1 440,00 + 480,00 €', p: 75, parts: [65520, 21840] }; }, act: async p => { const a = !/№ 7 поділ інший/.test(await T(p)) && 'підказка'; await p.fill('#bcP1', '65520'); const b = /№ 7/.test(await T(p)) && 'вписали як у рахунку — підказки немає'; await p.fill('#bcP1', '60000'); const c = !/№ 7/.test(await T(p)) && 'вписали інакше — підказка є'; await p.click('#bcBack'); return [a, b, c, !/^69.?888$/.test(await p.inputValue('#bcP1')) && 'повернути 80 / 20', !/№ 7/.test(await T(p)) && 'і підказка знову', await (async () => { await p.click('[data-take=inv]'); const v = await p.inputValue('#bcP2'), n = await T(p); await p.click('#bcBack'); return !(/^21.?840$/.test(v) && !/№ 7/.test(n)) && 'взяти з рахунку'; })()]; } },
  'рахунок-перепитує': { id: N, form: f => { f.inv = { t: 'У рахунку цього рейсу № 7 поділ інший: 1 440,00 + 480,00 €', p: 75, parts: [65520, 21840] }; }, act: async (p, log) => { const n = () => log.filter(x => x.action === 'cert.pdf').length; await p.click('#bcMk'); await p.waitForSelector('.askq'); const a = n() && 'спершу питаємо'; await p.click('.askq [data-a="0"]'); await p.waitForTimeout(300); const b = (n() || !/^65.?520$/.test(await p.inputValue('#bcP1'))) && '«Взяти з рахунку» — суми в полях, не створено'; await p.click('#bcBack'); await p.click('#bcMk'); await p.waitForSelector('.askq'); await p.click('.askq .dlg-x'); await p.waitForTimeout(300); if (!/^69.?888$/.test(await p.inputValue('#bcP1'))) return ['закрили вікно — суми ті самі']; await p.click('[data-take=inv]'); await p.click('#bcMk'); await p.waitForTimeout(700); return [a, b, n() !== 1 && 'як у рахунку — без питання']; } },
  'рахунок-питання': { id: N, form: f => { f.inv = { t: 'У рахунку цього рейсу № 7 поділ інший: 1 440,00 + 480,00 €', p: 75, parts: [65520, 21840] }; }, act: async p => { await p.click('#bcMk'); await p.waitForSelector('.askq'); return []; } },
  'клієнтів-поділ-зник': { id: D, inv: i => { i.cert.done[0].chg = 'маршрут змінився'; }, form: f => { f.chg = 'маршрут змінився'; f.sumDoc = 0; f.std = true; f.lost = 'У попередній довідці був поділ клієнта: 20 000,00 + 10 030,00 грн'; f.lostParts = [20000, 10030]; }, act: async p => [!/був поділ клієнта/.test(await T(p)) && 'напис'] },
  'видана': { id: D, form: f => { f.made.scan = false; }, inv: i => { i.cert.done[0].scan = false; } },
  'підписана': { id: D },
  'зміни-не-в-pdf': { id: D, act: async p => { await p.fill('#bcTo', 'Львів (Україна)'); return [!/не в PDF/.test(await p.textContent('#bcSt')) && 'попередження']; } },
  // відповідь не дійшла, PDF не створено: вписане лишається; довідку змінив хтось інший — питаємо, перш ніж показати її
  'обрив': { id: N, eur: 1, pdf: [{ ok: false, code: 'server', error: 'Сервер тимчасово не відповідає' }], act: async p => { await p.fill('#bcTo', 'Черкаси (Україна)'); await p.fill('#bcP1', '1500'); await p.click('#bcMk'); await p.waitForTimeout(1200);
    return [await V(p, '#bcTo') !== 'Черкаси(Україна)' && 'місто', await V(p, '#bcP1') !== '1500' && 'сума', await p.isDisabled('#bcMk') && 'кнопка', !/Вписане на місці/.test(await p.textContent('#bcSt')) && 'пояснення']; } },
  // відповідь не дійшла, а PDF створено: впізнаємо свою спробу за міткою
  'пізня-спроба': { id: N, eur: 1, pdf: [{ ok: false, code: 'server', error: 'x' }], form: (f, log) => { const q = log.filter(x => x.action === 'cert.pdf'); if (q.length) f.made = { no: '2', date: f.date, by: 'Тест', at: 'a1', try: q[0].try }; }, act: async p => { await p.fill('#bcTo', 'Черкаси (Україна)'); await p.fill('#bcP1', '1500'); await p.click('#bcMk'); await p.waitForTimeout(1500); return [!/створено/.test(await p.textContent('#bcSt')) && 'своя спроба — створено']; } },
  'рейс-змінили': { id: N, eur: 1, pdf: [{ ok: false, code: 'trip', error: 'Рейс щойно змінили: Гамбург → Київ' }], act: async (p, log) => { await p.fill('#bcP1', '1500'); await p.click('#bcMk'); await p.waitForSelector('.askq'); const t = await p.textContent('.askq'); await p.click('.askq [data-a="0"]'); await p.waitForTimeout(300); return [!/Тепер: Гамбург/.test(t) && 'що змінилось', await V(p, '#bcP1') !== '1500' && 'сума', await p.isDisabled('#bcMk') && 'кнопка']; } },
  'змінив-інший': { id: N, eur: 1, pdf: [{ ok: false, code: 'stale', error: 'Довідку вже змінили' }], form: (f, log) => { if (log.some(x => x.action === 'cert.pdf')) f.made = { no: '7', date: f.date, by: 'Інша людина', at: '2026-12-23T10:00:00Z' }; }, act: async (p, log) => { await p.fill('#bcP1', '1500'); await p.click('#bcMk'); await p.waitForSelector('.askq'); await p.click('.askq [data-a="0"]'); await p.waitForTimeout(300); const keep = await V(p, '#bcP1') === '1500'; await p.click('#bcMk'); await p.waitForSelector('.askq'); await p.click('.askq [data-a="1"]'); await p.waitForTimeout(700); const L = log.filter(x => x.action === 'cert.pdf');
    return [!keep && 'сума', !(L.length === 2 && L[1].seen === '2026-12-23T10:00:00Z') && 'заміна з підтвердженням']; } },
  'валюта-туди-сюди': { id: N, eur: 1, act: async p => { const to = async (c, re) => { await p.selectOption('#bcCur', c); await p.waitForFunction(c => (/НБУ/.test(document.querySelector('#bcN').textContent)) === (c === 'UAH') && !/Перерах/.test(document.querySelector('#bcN').textContent), c); }; await p.fill('#bcP1', '1440'); await to('UAH'); await to('EUR'); const a = await V(p, '#bcP1'); await p.fill('#bcP1', '960'); await p.fill('#bcP2', '960'); await to('UAH'); const b = await V(p, '#bcP1'), c = await V(p, '#bcP2'); return [a !== '1440' && 'повернулось', b !== c && 'новий поділ']; } },
  'інша-дата': { id: N, form: (f, log) => { if (log.filter(x => x.action === 'cert.form').some(x => x.date === '2026-12-20')) { f.date = '2026-12-20'; f.sum = 96000; } }, act: async p => { await p.fill('#bcP1', '65520'); await p.evaluate(() => { const d = document.querySelector('#bcDt'); d.value = '2026-12-20'; d.dispatchEvent(new Event('change', { bubbles: true })); }); await p.waitForFunction(() => /перераховано/.test(document.querySelector('#bcN').textContent), null, { timeout: 5000 }); return [await V(p, '#bcP1') !== '72000' && 'до кордону', await V(p, '#bcP2') !== '24000' && 'після']; } },
  'частка-в-гривні': { id: N, eur: 1, act: async p => { await p.fill('#bcP1', '1440'); await p.selectOption('#bcCur', 'UAH'); await p.waitForFunction(() => /НБУ/.test(document.querySelector('#bcN').textContent)); const a = +(await V(p, '#bcP1')).replace(',', '.'), b = +(await V(p, '#bcP2')).replace(',', '.'); return [Math.abs(a / (a + b) - 0.75) > 0.0001 && 'частка клієнта', !/перераховано/.test(await T(p)) && 'пояснення']; } },
  'ціна-змінилась': { id: D, inv: i => { i.cert.done[0].chg = 'ціна змінилась'; }, form: f => { f.sum = 95550; f.fx = 'у рейсі 2 100 € × 45,5 (НБУ на ' + f.fx.split('НБУ на ')[1]; f.chg = 'ціна змінилась'; f.parts = [76440, 19110]; f.sumDoc = 0; f.std = true; }, act: async p => [!/ціна змінилась/.test(await p.textContent('#bzTl')) && 'позначка в списку'] },
  'старий-сервер': { inv: i => { delete i.cert.make; }, act: async p => [!await p.$('[data-bzcert]') && 'кнопка «Видано» лишилась'] },
};
let bad = 0;
async function run(name, w, h, theme) {
  const st = STATES[name], inv = JSON.parse(JSON.stringify(R.inv)), log = []; if (st.inv) st.inv(inv);
  const answer = d => { log.push(d); if (d.action === 'login.code' || d.action === 'me') return Object.assign({ token: 'mock' }, R.me); if (d.action === 'batch') return { ok: true, results: (d.calls || []).map(answer) };
    if (d.action === 'inv') return inv; if (d.action === 'cert.pdf' && st.pdf && log.filter(x => x.action === 'cert.pdf').length <= st.pdf.length) return st.pdf[0]; if (d.action === 'cert.pdf') return { ok: true, no: d.no };
    if (d.action === 'sync') return { ok: true, res: {}, at: Date.now() };
    if (d.action === 'cert.form' && st.fail && d.cur === st.fail) return { ok: false, error: 'Збій', code: 'bad' };
    if (d.action === 'cert.form') { const f = JSON.parse(JSON.stringify(R['cert.form:' + d.tripId + (d.cur === 'EUR' ? ':EUR' : '')])); if (st.form) st.form(f, log); return f; }
    const k = d.action === 'list' ? 'list:' + d.sheet : d.action; return R[k] || (d.action === 'list' ? { ok: true, rows: [] } : { ok: true }); };
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block', deviceScaleFactor: w < 500 ? 2 : 1 });
  await ctx.addInitScript(([th]) => { localStorage.setItem('theme', th); localStorage.setItem('navhint_v47', '1');
    const o = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return /^news|^tour|intro|onb/i.test(k) ? '1' : o.call(this, k); }; }, [theme]);
  await ctx.route(/script\.google\.com/, r => { let d = {}; try { d = JSON.parse(r.request().postData() || '{}'); } catch (e) {} r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(answer(d)) }); });
  const page = await ctx.newPage(), errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto(srv.url + '/', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#code', { state: 'visible' }); await page.fill('#code', '1234567890'); await page.press('#code', 'Enter');
  try {
    await page.waitForSelector('#bzTl .bz-it', { timeout: 30000 }); await page.waitForTimeout(500);
    if (st.id) { await page.evaluate(id => document.querySelector('[data-bzct="' + id + '"]').click(), st.id); await page.waitForSelector('#bcMk', { timeout: 15000 }); }
    if (st.eur) { await page.selectOption('#bcCur', 'EUR'); await page.waitForFunction(() => !/НБУ|Перерах/.test(document.querySelector('#bcN').textContent)); }
    const miss = ((st.act && await st.act(page, log)) || []).filter(Boolean); await page.waitForTimeout(200);
    const a = await page.evaluate(() => { const de = document.documentElement; return { вбік: Math.max(0, de.scrollWidth - de.clientWidth), вниз: Math.max(0, de.scrollHeight - de.clientHeight) }; });
    const f = join(out, name + '-' + w + '-' + theme + '.png'); await page.screenshot({ path: f, fullPage: w < 500 });
    const fail = a.вбік > 0 || errs.length || miss.length; if (fail) bad++; console.log((fail ? '✗ ' : '✓ ') + f.split('/').pop(), JSON.stringify({ ...a, miss, errs }));
  } catch (e) { bad++; console.log('✗ ' + name + ' ' + w + ': ' + e.message, errs); }
  await ctx.close();
}
const S = (process.env.STATES || Object.keys(STATES).join(',')).split(','), Z = (process.env.SIZES || '1536x730,1280x600').split(','), H = (process.env.THEMES || 'light,dark').split(',');
for (const n of S) for (const z of Z) for (const th of H) { const [w, h] = z.split('x').map(Number); await run(n, w, h, th); }
await browser.close(); srv.close(); process.exit(bad ? 1 : 0);
