// П. 25 (26.12): «Кругорейси» → «Порівняти» (лише керівник і адмін) на вигаданих даних.
// CHROME=/usr/bin/google-chrome node harness/circ-cmp.mjs [тека] — падає на помилці сторінки, гортанні вбік, виході за картку чи кнопці «Порівняти» в логіста.
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), out = process.argv[2] || join(root, 'harness/out/circ-cmp');
await mkdir(out, { recursive: true });
const FX = JSON.parse(await readFile(join(root, 'harness/fixtures.json'), 'utf8'));
// сім порівнюваних кругорейсів з одного штучного; числа — такі, які дав би circCmp_
const seven = D => {
  const base = D.circles.find(c => c.cmp && !c.cmp.why && c.kind === 'i'), no = JSON.parse(JSON.stringify(D.circles.filter(c => c.cmp && c.cmp.why).slice(0, 3)));
  const V = [620, 560, 520, 500, 430, 390, 300], K = [1.9, null, 1.5, 1.44, 1.4, 1.1, 1.0], kv = K.filter(Boolean), dif = (v, m) => Math.round((v / m - 1) * 100), m = base.cmp.m;
  const L = V.map((v, i) => {
    const c = JSON.parse(JSON.stringify(base)); c.id = base.truck + '-9' + i; c.money.perDay = v; c.money.frN = v * c.money.days; if (K[i]) c.money.perKm = K[i];
    c.cmp = { m, day: { v, n: i + 1, of: 7, dif: dif(v, 500) }, wait: i === 2 ? 3 : undefined };
    if (K[i]) c.cmp.km = { v: K[i], n: kv.indexOf(K[i]) + 1, of: 6, dif: dif(K[i], 1.42) };
    else Object.assign(c.cmp, { whyKm: ['у рейсі ціна за км у кілька разів інша, ніж зазвичай'], chk: 'незвична ціна', fixK: c.trips[0].id });
    return c;
  });
  no.forEach(c => { c.cmp.m = m; c.kind = 'i'; });
  return Object.assign({}, D, { circles: L.concat(no), cmp: { [m]: { i: { cur: 'EUR', all: 7 + no.length, n: 7, day: 500, nKm: 6, km: 1.42, nOut: 1, max: 1.34 } } } });
};
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };
const srv = createServer(async (q, r) => {
  const p = decodeURIComponent(q.url.split('?')[0]);
  try { const b = await readFile(join(root, p === '/' ? 'index.html' : p.slice(1))); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'text/html' }); r.end(b); } catch { r.writeHead(404); r.end(); }
});
await new Promise(r => srv.listen(0, '127.0.0.1', r));
const url = 'http://127.0.0.1:' + srv.address().port, br = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
let bad = 0;
const fail = t => { bad++; console.log('✗ ' + t); };
const shots = (process.env.SHOTS || '1280x600:light,1536x730:dark,1440x790:light,390x844:light').split(',').map(s => ['керівник', s]).concat([['логіст', '1536x730:light']]);
for (const [role, s] of shots) {
  const [wh, theme] = s.split(':'), [w, h] = wh.split('x').map(Number), R = FX.roles[role], name = role + ' ' + s.replace(':', ' ');
  const ctx = await br.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' });
  await ctx.addInitScript(t => {
    localStorage.setItem('theme', t); localStorage.setItem('navhint_v47', '1');
    ['логіст', 'керівник'].forEach(r => { localStorage.setItem('tour1_' + r, '1'); localStorage.setItem('tour2_' + r, '1'); });
    const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return /^news/i.test(k) ? '1' : g.call(this, k); };
  }, theme);
  const ans = d => {
    if (d.action === 'login.code' || d.action === 'me') return Object.assign({ token: 'mock' }, R.me);
    if (d.action === 'batch') return { ok: true, results: (d.calls || []).map(ans) };
    if (d.action === 'circles.boss') return role === 'керівник' ? seven(R[d.action]) : R[d.action];
    return R[d.action === 'list' ? 'list:' + d.sheet : d.action] || (d.action === 'list' ? { ok: true, rows: [] } : { ok: true });
  };
  await ctx.route(/script\.google\.com/, r => { let d = {}; try { d = JSON.parse(r.request().postData() || '{}'); } catch { d = {}; } r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(ans(d)) }); });
  const p = await ctx.newPage();
  p.on('pageerror', e => fail(name + ': ' + e.message));
  await p.goto(url + '/', { waitUntil: 'domcontentloaded' });
  await p.waitForSelector('#code', { state: 'visible' }); await p.fill('#code', '1234567890'); await p.press('#code', 'Enter');
  await p.waitForFunction(() => !!document.body.dataset.role, null, { timeout: 30000 }); await p.waitForTimeout(600);
  await p.evaluate(() => document.querySelector('[data-nav="circ"]').click()); await p.waitForSelector('#circ .cr-l', { timeout: 20000 });
  if (role === 'логіст') { if (await p.$('[data-crvw]')) fail('логіст бачить «Порівняти»'); await ctx.close(); continue; }
  await p.click('[data-crvw="1"]');
  if ((await p.$$('.cc-r')).length !== 7) fail(name + ': рядків не 7');
  await p.click('[data-ccs="day"]');
  if (!/^300/.test(await p.textContent('.cc-r .cc-m b'))) fail(name + ': «спершу менші» не працює');
  await p.click('[data-ccs="day"]'); await p.click('.cc-r'); await p.click('[data-ccx]'); await p.waitForTimeout(200);
  const a = await p.evaluate(() => {
    const o = [], L = document.querySelector('.cc-l'), cr = L.getBoundingClientRect();
    L.querySelectorAll('*').forEach(el => { const r = el.getBoundingClientRect(); if (r.width > 1 && (r.right - cr.right > 2 || cr.left - r.left > 2)) o.push(String(el.className) || el.tagName); });
    return { h: document.documentElement.scrollWidth - document.documentElement.clientWidth, o: [...new Set(o)].slice(0, 5) };
  });
  if (a.h > 0) fail(name + ': гортання вбік ' + a.h);
  if (a.o.length) fail(name + ': за межами картки ' + a.o.join(', '));
  await p.screenshot({ path: join(out, name.replace(/ /g, '-') + '.png'), fullPage: true });
  await ctx.close();
}
await br.close(); srv.close();
console.log(bad ? 'Вад: ' + bad : 'Порівняння кругорейсів: зелено');
process.exit(bad ? 1 : 0);
