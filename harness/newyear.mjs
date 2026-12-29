// З-138 (28.12): січень 2027 на вигаданих даних — «Рейси» показують обидва роки, № рахунку йде за роком дати.
// Відповіді сервера під січневою датою (у папці lcorp-server): faketime -f '@2027-01-08 10:00:00' node tools/fake-server.js > /tmp/fx27.json
// FX=/tmp/fx27.json CHROME=/usr/bin/google-chrome node harness/newyear.mjs [тека]
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), out = process.argv[2] || join(root, 'harness/out/newyear');
await mkdir(out, { recursive: true });
if (!process.env.FX) { console.error('Вкажіть FX=… — відповіді штучного сервера під датою 2027 року (див. перші рядки файлу)'); process.exit(1); }
const FX = JSON.parse(await readFile(process.env.FX, 'utf8')), now = new Date(FX.today + 'T09:00:00Z');
// описка в році, як у справжній таблиці: один завершений рейс «розвантажено» через рік
const odd = L => { const D = JSON.parse(JSON.stringify(L)), r = D.rows.find(x => (D.boss.tags[x['Рейс ID']] || []).every(k => k !== 'go' && k !== 'plan') && /^2026-12/.test(String(x['Дата завантаження'] || '')) && x['Дата розвантаження']); if (!r) return D;
  const id = r['Рейс ID']; r['Дата розвантаження'] = '2027-12-' + String(r['Дата розвантаження']).slice(8, 10); (D.boss.tags[id] = D.boss.tags[id] || []).push('date'); D.boss.counts.date = (D.boss.counts.date || 0) + 1; (D.boss.dates = D.boss.dates || {})[id] = '370 дн. у дорозі'; D.odd = Object.keys(D.boss.tags).filter(k => D.boss.tags[k].indexOf('date') >= 0).sort(); return D; };
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };
const srv = createServer(async (q, r) => { const p = decodeURIComponent(q.url.split('?')[0]);
  try { const b = await readFile(join(root, p === '/' ? 'index.html' : p.slice(1))); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'text/html' }); r.end(b); } catch { r.writeHead(404); r.end(); } });
await new Promise(r => srv.listen(0, '127.0.0.1', r));
const url = 'http://127.0.0.1:' + srv.address().port, br = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
let bad = 0; const ok = (c, m, x) => { if (!c) { bad++; console.log('✗ ' + m, x === undefined ? '' : JSON.stringify(x).slice(0, 400)); } else console.log('✓ ' + m); };

async function open(role, s, patch) {
  const [wh, theme] = s.split(':'), [w, h] = wh.split('x').map(Number), R = FX.roles[role], ctx = await br.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block', timezoneId: 'Europe/Kyiv' });
  await ctx.addInitScript(t => { localStorage.setItem('theme', t); localStorage.setItem('navhint_v47', '1'); ['логіст', 'керівник', 'бухгалтер'].forEach(r => { localStorage.setItem('tour1_' + r, '1'); localStorage.setItem('tour2_' + r, '1'); });
    localStorage.setItem('trYear', '"2026"');   // вибір року зі старої версії на пристрої — не діє
    const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return /^news/i.test(k) ? '1' : g.call(this, k); }; }, theme);
  const calls = [], ans = d => { calls.push(d); const z = patch && patch(d, R); if (z) return z;
    if (d.action === 'login.code' || d.action === 'me') return Object.assign({ token: 'mock' }, R.me);
    if (d.action === 'batch') return { ok: true, results: (d.calls || []).map(ans) };
    return R[d.action === 'list' ? 'list:' + d.sheet : d.action] || (d.action === 'list' ? { ok: true, rows: [] } : { ok: true }); };
  await ctx.route(/script\.google\.com|api\.lcorp/, r => { let d = {}; try { d = JSON.parse(r.request().postData() || '{}'); } catch { d = {}; } r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(ans(d)) }); });
  const p = await ctx.newPage(); p.setDefaultTimeout(10000); p.on('pageerror', e => ok(false, role + ' ' + s + ': ' + e.message));
  await p.clock.install({ time: now }); await p.clock.resume();
  await p.goto(url + '/', { waitUntil: 'domcontentloaded' });
  await p.waitForSelector('#code', { state: 'visible' }); await p.fill('#code', '1234567890'); await p.press('#code', 'Enter');
  await p.waitForFunction(() => !!document.body.dataset.role, null, { timeout: 15000 }); await p.waitForTimeout(500);
  return { p, ctx, calls, shot: n => p.screenshot({ path: join(out, role + '-' + s.replace(':', '-') + '-' + n + '.png') }), side: () => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth) };
}

/* «Рейси»: логіст і керівник */
const D = {};
for (const [role, s] of [['логіст', '1536x730:light'], ['керівник', '1280x600:light'], ['логіст', '390x844:light'], ['керівник', '1440x790:dark']]) {
  const L = D[role] = D[role] || odd(FX.roles[role]['list:Рейси']), w = await open(role, s, d => d.action === 'list' && d.sheet === 'Рейси' ? L : null), { p } = w, n = role + ' ' + s + ': ';
  await p.evaluate(() => [...document.querySelectorAll('#nav button, #nav a, [data-nav], [data-sheet]')].find(x => /^Рейси/.test(x.textContent.trim())).click()); await p.waitForSelector('#trips2 .tb-mon', { timeout: 20000 });
  if (await p.$('#tbLg')) await p.selectOption('#tbLg', '');
  const mon = () => p.$$eval('.tb-mon .tb-mh b', a => a.map(x => x.textContent)), go = () => p.$$eval('.tb-mon.tq-go .tb-ms', a => a.map(x => x.textContent.split(' · ')[0]).join('; '));
  const all = await mon(), g0 = await go();
  ok(await p.$eval('#tbYr', e => e.value) === '' && all.some(x => /2027/.test(x)) && all.some(x => /2026/.test(x)), n + 'без вибору року видно січень 2027 і грудень 2026', all);
  await w.shot('рейси-усі');
  ok(await p.$eval('[data-tbtag="date"]', e => e.textContent) === L.odd.length + ' перевірити ' + (L.odd.length === 1 ? 'дату' : 'дати'), n + 'описка в даті — у «Чекають дії»');
  await p.click('[data-tbtag="date"]'); { const ids = await p.$$eval('#trips2 .tq-r[data-tbid]', a => a.map(x => x.dataset.tbid)); ok(ids.sort().join() === L.odd.join(), n + 'натиск показує саме цей рейс', [ids, L.odd]); } await w.shot('дата');
  const over = await p.$$eval('.tq-r > .tq-d', a => a.filter(e => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect().right > e.getBoundingClientRect().right + 1; }).map(e => e.textContent));
  ok(!over.length && /\d\d\.\d\d\.26 →\d\d\.\d\d\.27/.test(await p.textContent('.tq-r[data-tbid="1101-100"] .tq-d')) && /у дорозі/.test(await p.textContent('.tq-r[data-tbid="1101-100"] .tq-rt')), n + 'обидві дати з роком у межах колонки, причина видна', over);
  await p.click('.tq-chip[data-tbtag="date"]');
  await p.selectOption('#tbYr', '2026'); const y = await mon(); ok(!y.some(x => /2027/.test(x)) && await go() === g0, n + 'рік 2026 — лише його місяці, «В дорозі» й «Заплановано» ті самі', [y, g0]);
  await p.selectOption('#tbYr', '2027'); const z = await mon(); ok(!z.some(x => /2026/.test(x)) && await go() === g0, n + 'рік 2027 — теж', z);
  { const m = await p.$$eval('.tb-mon:not(.tq-go)', a => a.map(x => x.classList.contains('open'))); ok(s.startsWith('390') || m[0], n + 'перший видимий місяць розгорнуто', m); }
  ok(await w.side() <= 0, n + 'гортання вбік немає');
  await p.selectOption('#tbYr', ''); await p.click('[data-tbtag="date"]'); await p.click('.tq-r[data-tbid="1101-100"]'); await p.waitForSelector('.tc-dup h3');
  ok(/Перевірте дати: .*\.26 → .*\.27 — 370 дн\. у дорозі/.test(await p.textContent('.tc-dup h3')) && !!(await p.$('.tc-dup [data-tcf]')), n + 'картка пояснює, що не так, і має кнопку', await p.textContent('.tc-dup')); await w.shot('картка');
  await w.ctx.close();
}

/* бухгалтер: № на рік дати */
for (const s of ['1280x600:light', '390x844:light']) {
  const I = FX.roles['бухгалтер'].inv, P = I.pdf, w = await open('бухгалтер', s), { p } = w, n = 'бухгалтер ' + s + ': ', dec = I.todo.find(t => /^2026/.test(t.day)).id, jan = I.todo.find(t => /^2027/.test(t.day)).id;
  const val = () => p.evaluate(() => [document.getElementById('bzNo').value, document.getElementById('bzAct').value].join()), pick = async id => { await p.waitForSelector('[data-bz="' + id + '"]', { state: 'attached' }); await p.evaluate(i => document.querySelector('[data-bz="' + i + '"]').click(), id); await p.waitForSelector('#bzNo', { state: 'attached' }); await p.evaluate(() => { const b = document.getElementById('bzManOn'); if (b) b.click(); }); };
  const day = v => p.evaluate(x => { const e = document.getElementById('bzDt'); e.value = x; e.dispatchEvent(new Event('input')); }, v);
  await pick(dec); ok(await val() === P.prev.inv + ',' + P.prev.act, n + 'грудневий рейс — № далі за 2026 рік', await val()); await w.shot('грудень');
  await day('2027-01-08'); ok(await val() === P.inv + ',' + P.act, n + 'дату перенесли в січень — № з ряду 2027 року', await val());
  await p.fill('#bzNo', 'ВР-7'); await day('2026-12-30'); ok(await val() === 'ВР-7,' + P.prev.act, n + 'вписаний № лишається, підказаний акт — свого року', await val());
  await day('2025-12-30'); ok(/^ВР-7,$/.test(await val()) && /2025 рік програма не підказує/.test(await p.textContent('#bzNoY')), n + 'рік без підказки — порожньо й пояснення', [await val(), await p.textContent('#bzNoY')]);
  await pick(jan); ok(await val() === P.inv + ',' + P.act, n + 'січневий рейс — № 1', await val()); ok(/№ — перший за 2027 рік/.test(await p.textContent('#bzNoY')), n + 'пояснення: № — перший за рік'); await w.shot('січень');
  ok(await w.side() <= 0, n + 'гортання вбік немає'); await w.ctx.close();
}
{ // стара версія сервера (без prev): як було — порожньо й пояснення
  const I = JSON.parse(JSON.stringify(FX.roles['бухгалтер'].inv)); delete I.pdf.prev; const dec = I.todo.find(t => /^2026/.test(t.day)).id, w = await open('бухгалтер', '1280x600:light', d => d.action === 'inv' ? I : null), { p } = w;
  await p.waitForSelector('[data-bz="' + dec + '"]', { state: 'attached' }); await p.evaluate(i => document.querySelector('[data-bz="' + i + '"]').click(), dec); await p.waitForSelector('#bzNo', { state: 'attached' });
  ok(await p.$eval('#bzNo', e => e.value) === '' && /2026 рік програма не підказує/.test(await p.textContent('#bzNoY')), 'старий сервер: грудневому рейсу чужий № 1 не підставляємо'); await w.ctx.close(); }
await br.close(); srv.close();
console.log(bad ? 'Вад: ' + bad : 'Новий рік: зелено'); process.exit(bad ? 1 : 0);
