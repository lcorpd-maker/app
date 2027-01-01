// 15.12: знімки картки рахунку бухгалтера («Рахунок з BAS») на штучному сервері — ПК і телефон, світла й темна.
// Запуск: CHROME=/usr/bin/google-chrome node harness/invcard-shot.mjs [папка]   STATES=немає-коду,з-назви  SIZES=1536x730,390x844  THEMES=light,dark
import { chromium } from 'playwright';
import { readFile, mkdir } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), out = process.argv[2] || join(root, 'harness', 'out');
const FX = JSON.parse(await readFile(join(root, 'harness', 'fixtures.json'), 'utf8'));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = await new Promise(res => { const s = createServer(async (q, r) => { const p = decodeURIComponent(q.url.split('?')[0]);
  try { const b = await readFile(join(root, p === '/' ? 'index.html' : p.slice(1))); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'text/html' }); r.end(b); } catch { r.writeHead(404); r.end(); } })
  .listen(0, '127.0.0.1', () => res({ url: 'http://127.0.0.1:' + s.address().port, close: () => s.close() })); });
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined });
const R = FX.roles['бухгалтер'], inv0 = R.inv, pk0 = R['pack.list'], id0 = (pk0.list[0] || inv0.todo[0]).id;   // сайт першим показує переданий логістом рейс
// Стани першого рейсу (вигадані дані). «немає-коду» — як на знімку власниці 15.12: у назві є ЄДРПОУ, у «Клієнтах» коду немає.
const STATES = {
  'немає-коду': (t, P, no, inv) => { t.code = ''; t.check = 'немає ЄДРПОУ клієнта'; t.full = 'ВИГАДАНИЙ КЛІЄНТ, ЄДРПОУ 12345671'; },
  'з-назви': (t, P, no, inv) => { t.code = '12345678'; t.check = ''; t.note = 'код взято з назви клієнта — допишіть його в «Клієнти»'; t.full = 'ВИГАДАНИЙ КЛІЄНТ, ЄДРПОУ 12345678'; },
  'вид-не-обрано': (t) => { t.check = ''; t.rate = '0%'; t.net = t.sum; t.vat = 0; t.text = String(t.text || '').replace('Транспортне перевезення вантажу по маршруту', 'Міжнародне перевезення вантажу за маршрутом'); t.note = 'логіст ще не обрав вид рейсу: ставка ПДВ може змінитися'; },   // 01.01.2027 (З-096)
  'створено': (t, P, no, inv) => { t.check = ''; t.files = P.files = [{ id: 'f1', name: 'Рахунок ' + inv.pdf.inv + ' і акт ' + inv.pdf.act + '.pdf' }]; },
  // 22.12: проба чернеток на тестовій базі BAS — ручний № і PDF лишаються; дані з BAS тижневої давнини — «звірте №»
  'проба-готово': (t, P, no, inv) => { t.check = ''; inv.pdf.basAt = new Date(Date.now() - 7 * 864e5).toISOString(); inv.bas = inv.bas || { by: {} }; inv.bas.mode = 'test'; inv.bas.by[t.id] = { st: '', can: true, why: '', checks: [{ ok: true, t: 'зразок: рахунок № 101 від 10.11.2026, договір як у ньому' }] }; },
  'проба-чернетка': (t, P, no, inv) => { t.check = ''; inv.bas = inv.bas || { by: {} }; inv.bas.mode = 'test'; inv.bas.by[t.id] = { st: 'draft', can: true, checks: [], inv: { num: '190', date: '2026-12-10', posted: false }, act: { num: '191', date: '2026-12-10', posted: false } }; },
  'проба-стара': (t, P, no, inv) => { STATES['проба-чернетка'](t, P, no, inv); Object.assign(inv.bas.by[t.id], { was: true, inv: { num: '190', date: '', posted: false }, act: { num: '191', date: '', posted: false } }); },
  'проба-черга': (t, P, no, inv) => { t.check = ''; inv.bas = inv.bas || { by: {} }; inv.bas.mode = 'test'; inv.bas.by[t.id] = { st: 'queued', can: false, checks: [], late: true }; },
  'проба-помилка-два-рядки': (t, P, no, inv) => { t.check = ''; t.sum = 2100; t.cur = 'EUR'; inv.bas = inv.bas || { by: {} }; inv.bas.mode = 'test'; inv.bas.by[t.id] = { st: 'error', err: 'BAS: 400', can: true, checks: [{ ok: true, t: 'сума' }], two: { parts: [1680, 420], how: 'std', note: '80 % до кордону і 20 % після', labels: ['до м/п Краківець', 'після м/п Краківець'] } }; },
  // 24.12: рахунок ділиться як довідка — два рядки, суми клієнта, розбіжність з довідкою, один рядок
  'поділ': (t, P) => { t.check = ''; },
  'поділ-клієнт': (t, P) => { t.check = ''; if (t.two) t.two = Object.assign({}, t.two, { parts: [t.sum * 0.7, t.sum - t.sum * 0.7], how: 'cert', src: 'як у довідці для митниці № 1 від 10.12.2026', cert: { no: '1', p: 70 } }); },
  'поділ-не-як-довідка': (t, P) => { t.check = ''; if (t.two) t.two = Object.assign({}, t.two, { cert: { no: '1', p: 70, parts: [t.sum * 0.7, t.sum - t.sum * 0.7] } }); },
  'поділ-узяли-з-довідки': (t, P, no) => { STATES['поділ-не-як-довідка'](t, P); no.cert = 1; no.mk = 1; },
  'поділ-два-рейси': (t, P, no) => { t.check = ''; no.two = ['940']; no.hop = 1; no.mk = 1; },   // вписали, глянули інший рейс, повернулись
  'поділ-питання-узяти': (t, P, no) => { STATES['поділ-не-як-довідка'](t, P); no.mk = 1; no.dlg = '[data-a="0"]'; },
  'поділ-узяти-відмова': (t, P, no) => { STATES['поділ-питання-узяти'](t, P, no); no.fail = 1; },   // № зайнятий: у полях і в тексті — ті самі суми
  'поділ-питання-хрестик': (t, P, no) => { STATES['поділ-не-як-довідка'](t, P); no.mk = 1; no.dlg = '.dlg-x'; },
  'поділ-інше-вікно': (t, P, no) => { t.check = ''; no.mk = 1; no.leave = 1; },   // під час створення відкрили інше — без помилок
  'поділ-стара-ціна': (t, P, no, inv) => { t.check = ''; const x = inv0.todo.find(y => y.two); t.two = Object.assign({}, x.two, { parts: [t.sum * 0.8, t.sum * 0.2], old: 900 }); t.files = P.files = [{ id: 'f1', name: 'Рахунок 7 і акт 8.pdf' }]; no.gate = 1; },   // ціну рейсу змінили після PDF — «Готово» чекає нового
  'поділ-двічі': (t, P, no) => { t.check = ''; no.two = ['940']; no.mk = 1; no.twice = 1; },
  'поділ-один-рядок': (t, P) => { t.check = ''; if (t.two) t.two = Object.assign({}, t.two, { on: false }); },
  'поділ-вписано': (t, P, no) => { t.check = ''; no.two = ['700,5']; no.mk = 1; },   // суми клієнта → PDF: що піде на сервер, друкуємо в журнал
  'поділ-хибно': (t, P, no) => { t.check = ''; no.two = ['5000']; },
  'поділ-повернуто': (t, P, no) => { t.check = ''; no.two = ['700']; no.back = 1; no.mk = 1; },
  'поділ-питання': (t, P, no) => { STATES['поділ-не-як-довідка'](t, P); no.mk = 1; },
  'поділ-зняли': (t, P, no) => { t.check = ''; no.off = 1; no.mk = 1; },
  'поділ-простій': (t, P) => { t.check = ''; if (t.two) { t.idle = 100; t.base = t.sum; t.sum += 100; t.net = t.sum; t.idleText = 'Простій автомобіля, 1 день'; } },
  // 24.12: рейс ще в логіста, PDF уже є — картка показує його і його №; новий № — питання; сума в PDF уже інша — «Готово» чекає
  'у-логіста-з-pdf': (t, P, no, inv) => { t.check = ''; t.files = [{ id: 'f1', name: 'Рахунок 7 і акт 8 від 20.12.2026.pdf' }]; no.lg = 1; no.gate = 1; },
  'другий-рахунок': (t, P, no, inv) => { STATES['у-логіста-з-pdf'](t, P, no, inv); no.v = '9'; no.act = '10'; no.again = 1; no.mk = 1; },
  'другий-замінити': (t, P, no, inv) => { STATES['другий-рахунок'](t, P, no, inv); no.dlg = '[data-a="0"]'; },
  'другий-створити': (t, P, no, inv) => { STATES['другий-рахунок'](t, P, no, inv); no.dlg = '[data-a="1"]'; },
  'другий-хрестик': (t, P, no, inv) => { STATES['другий-рахунок'](t, P, no, inv); no.dlg = '.dlg-x'; },
  'сума-змінилась': (t, P, no, inv) => { STATES['у-логіста-з-pdf'](t, P, no, inv); t.files[0].old = t.sum - 100; t.files[0].oldCur = t.cur; },
  'акт-інший': (t, P, no, inv) => { STATES['у-логіста-з-pdf'](t, P, no, inv); no.act = '10'; },
  'рахунок-інший': (t, P, no, inv) => { STATES['у-логіста-з-pdf'](t, P, no, inv); no.v = '77'; },
  'два-pdf': (t, P, no, inv) => { STATES['у-логіста-з-pdf'](t, P, no, inv); t.files.push({ id: 'f2', name: 'Рахунок 9 і акт 10 від 20.12.2026.pdf' }); no.v = '7'; no.act = '8'; },
  'дата-інша': (t, P, no, inv) => { STATES['у-логіста-з-pdf'](t, P, no, inv); no.day = '2026-12-14'; },
  // 26.12: «Не проведено в BAS» — свіжі дані, застарілі, розгорнуто
  'непроведені': (t, P, no, inv) => { t.check = ''; inv.unposted.at = new Date().toISOString(); },
  'непроведені-старі': (t, P, no, inv) => { t.check = ''; no.unS = 1; inv.unposted.at = new Date(Date.now() - 11 * 864e5).toISOString(); },
  'непроведені-список': (t, P, no, inv) => { STATES['непроведені-старі'](t, P, no, inv); no.un = no.unS = 1; inv.unposted.list[0].opts = ['1606-080']; inv.unposted.list[0].alien = true; inv.unposted.list[1].like = true; },
  'непроведені-варіанти': (t, P, no, inv) => { STATES['непроведені-список'](t, P, no, inv); inv.unposted.list[0].opts = ['1606-080', '1606-081']; delete inv.unposted.list[0].alien; },
  'непроведені-нуль': (t, P, no, inv) => { STATES['непроведені-старі'](t, P, no, inv); Object.assign(inv.unposted, { inv: 0, act: 0, list: [] }); no.un = no.unS = 1; },
  'старий-сервер': (t, P, no, inv) => { delete inv.pdf; },   // сайт новий, сервер ще старий: як було, лише рівно
};
let bad = 0;
async function run(name, w, h, theme) {
  const inv = JSON.parse(JSON.stringify(inv0)), pk = JSON.parse(JSON.stringify(pk0)), no = {};
  inv.back = []; inv.todo.forEach(t => { delete t.ret; });   // тут — звичайна картка; «Повернуто на правки» перевіряє payfix.mjs
  if (inv.pdf && inv.pdf.act === '1') inv.pdf.act = 'ЛК-000088';   // у штучних даних актів немає
  inv.todo.forEach(t => STATES[name](t, pk.list.find(x => x.id === t.id) || {}, no, inv));   // стан — кожному рейсу: сайт сам вибирає, який показати першим
  if (no.lg) pk.list = [];
  const answer = d => { if (d.action === 'login.code' || d.action === 'me') return Object.assign({ token: 'mock' }, R.me); if (d.action === 'batch') return { ok: true, results: (d.calls || []).map(answer) };
    if (d.action === 'inv.pdf') { console.log('  → inv.pdf', JSON.stringify({ inv: d.invNum, more: d.more, parts: d.parts, hand: d.hand, one: d.one })); if (no.again && d.invNum !== '7' && !d.more) return { ok: false, code: 'again', error: 'У рейсу вже є рахунок № 7', current: { inv: '7', act: '8' } }; if (no.fail) return { ok: false, error: 'Рахунок № у BAS уже є', code: 'bad' }; return { ok: true, files: [{ id: 'f1', name: 'Рахунок ' + d.invNum + ' і акт ' + d.actNum + '.pdf' }] }; }
    if (d.action === 'inv') return inv; if (d.action === 'pack.list') return pk; const k = d.action === 'list' ? 'list:' + d.sheet : d.action; return R[k] || (d.action === 'list' ? { ok: true, rows: [] } : { ok: true }); };
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block', deviceScaleFactor: w < 500 ? 2 : 1 });
  await ctx.addInitScript(([th]) => { localStorage.setItem('theme', th); localStorage.setItem('navhint_v47', '1');
    const o = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return /^news|^tour|intro|onb/i.test(k) ? '1' : o.call(this, k); }; }, [theme]);
  await ctx.route(/script\.google\.com/, async r => { let d = {}; try { d = JSON.parse(r.request().postData() || '{}'); } catch (e) {} if (d.action === 'inv.pdf') await new Promise(k => setTimeout(k, 400)); r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(answer(d)) }); });
  const page = await ctx.newPage(), errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto(srv.url + '/', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#code', { state: 'visible' }); await page.fill('#code', '1234567890'); await page.press('#code', 'Enter');
  await page.waitForFunction(() => !!document.body.dataset.role, null, { timeout: 30000 });
  try {
    if (no.lg) { await page.waitForSelector('#bzTl', { timeout: 15000 }); await page.waitForTimeout(600); console.log('  перелік:', await page.evaluate(() => document.querySelector('#bzTl').innerText.slice(0, 200).replace(/\n/g, ' / '))); await page.evaluate(id => { const e = document.querySelector('#bzTl [data-bz="' + id + '"]'); if (e) e.click(); }, process.env.TRIP); }
    await page.waitForSelector('#bzRc #bzNo', { timeout: 15000 }); await page.waitForTimeout(500);
    if (process.env.TRIP) await page.evaluate(id => { const e = document.querySelector('#bzTl [data-bz="' + id + '"]'); if (e) e.click(); }, process.env.TRIP);
    if (no.un) await page.click('#bzTl .bz-un > summary');
    if (no.unS) await page.evaluate(() => document.querySelector('#bzTl .bz-un').scrollIntoView({ block: 'center' }));
    if (no.v) { await page.fill('#bzNo', no.v); } if (no.act) await page.fill('#bzAct', no.act); if (no.day) await page.evaluate(v => { const e = document.querySelector('#bzDt'); e.value = v; e.dispatchEvent(new Event('change')); }, no.day);
    for (const [i, v] of (no.two || []).entries()) { await page.click('#bzT' + (i + 1)); await page.fill('#bzT' + (i + 1), v); }
    if (no.gate) console.log('  готово вимкнено:', await page.evaluate(() => document.querySelector('#bzDone').disabled + ' · ' + document.querySelector('#bzWhy').textContent + ' | ' + document.querySelector('#bzGh').textContent));
    if (no.off) await page.click('#bzTw');
    if (no.cert) await page.click('#bzTwCert');
    if (no.hop) for (const k of ['2011-100', process.env.TRIP]) { await page.evaluate(id => document.querySelector('#bzTl [data-bz="' + id + '"]').click(), k); if (k !== process.env.TRIP) await page.fill('#bzT1', '111'); }
    if (no.back) await page.click('#bzTwBack');
    if (no.mk) { await page.click('#bzMk'); if (no.twice) { await page.fill('#bzT1', '900'); await page.click('#bzMk', { force: true, timeout: 500 }).catch(() => {}); } if (no.leave) await page.evaluate(() => { const e = document.querySelector('#bzTl [data-bzct]'); if (e) e.click(); else document.querySelector('#bzTl [data-bz="2314-100"]').click(); }); if (no.dlg) await page.waitForTimeout(1300); if (no.dlg) await page.click('.ask-wrap ' + no.dlg); await page.waitForTimeout(900); const tt = await page.evaluate(() => { const e = document.querySelector('#toast'); return e && !e.hidden ? e.textContent : ''; }); if (no.dlg || no.leave) console.log('  toast:', tt, '| поля:', await page.evaluate(() => ['bzT1', 'bzT2'].map(i => (document.getElementById(i) || {}).value).join('+'))); }
    if (!no.unS) await page.evaluate(() => document.querySelector('#bzRc').scrollIntoView({ block: 'start' }));
    const a = await page.evaluate(() => { const r = q => { const e = document.querySelector(q); if (!e || e.offsetParent === null) return null; const b = e.getBoundingClientRect(); return [Math.round(b.top), Math.round(b.height)]; };
      return { v: document.documentElement.scrollHeight - document.documentElement.clientHeight, h: Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth), no: r('#bzNo'), dt: r('#bzDtB'), pdf: r('#bzRc .bz-bas label'), done: r('#bzDone') }; });
    const f = join(out, name + '-' + w + '-' + theme + '.png');
    await (await page.$('#bzRc')).screenshot({ path: f });
    if (no.unS) await page.evaluate(() => document.querySelector('#bzTl .bz-un').scrollIntoView({ block: 'center' }));
    if (process.env.FULL) await page.screenshot({ path: f.replace('.png', '-екран.png') });
    const same = a.no && a.dt && a.pdf && a.no[0] === a.dt[0] && a.dt[0] === a.pdf[0] && a.no[1] === a.dt[1] && a.dt[1] === a.pdf[1];
    const fail = a.h > 0 || errs.length; if (fail) bad++; console.log((fail ? '✗ ' : '✓ ') + f.split('/').pop(), JSON.stringify({ ...a, рівно: !!same, errs }));
  } catch (e) { bad++; console.log('✗ ' + name + ' ' + w + ': ' + e.message); }
  await ctx.close();
}
const S = (process.env.STATES || Object.keys(STATES).join(',')).split(','), Z = (process.env.SIZES || '1536x730,1280x600,390x844').split(','), T = (process.env.THEMES || 'light,dark').split(',');
for (const n of S) for (const z of Z) for (const th of T) { const [w, h] = z.split('x').map(Number); await run(n, w, h, th); }
await browser.close(); srv.close(); process.exit(bad ? 1 : 0);
