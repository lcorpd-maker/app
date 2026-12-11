// Додаткові знімки для оцінки кабінетів (11.12): нижня стрічка водія, таблиці ▦, картка рейсу, панель машини. Штучний сервер.
import { chromium } from 'playwright';
import { readFile, mkdir } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), out = process.env.OUT || join(root, 'harness', 'out-extra');
await mkdir(out, { recursive: true });
const FX = JSON.parse(await readFile(join(root, 'harness', 'fixtures.json'), 'utf8'));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = await new Promise(res => { const s = createServer(async (q, r) => { const p = decodeURIComponent(q.url.split('?')[0]);
  try { const b = await readFile(join(root, p === '/' ? 'index.html' : p.slice(1))); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'text/html' }); r.end(b); } catch { r.writeHead(404); r.end(); } })
  .listen(0, '127.0.0.1', () => res({ url: 'http://127.0.0.1:' + s.address().port })); });
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined });
const SIZES = { 390: 844, 1280: 600, 1440: 790, 1536: 730 };
async function login(role, w, theme) {
  const R = FX.roles[role];
  const answer = d => { if (d.action === 'login.code' || d.action === 'me') return Object.assign({ token: 'mock' }, R.me, (R.me.sheets || []).length ? {} : { sheets: Object.keys(R).filter(k => k.startsWith('list:')).map(k => ({ name: k.slice(5) })) }); if (d.action === 'batch') return { ok: true, results: (d.calls || []).map(answer) };
    const k = d.action === 'list' ? 'list:' + d.sheet : d.action; return R[k] || (d.action === 'list' ? { ok: true, rows: [] } : { ok: true }); };
  const ctx = await browser.newContext({ viewport: { width: w, height: SIZES[w] }, serviceWorkers: 'block', colorScheme: theme });
  await ctx.addInitScript(([r, t]) => { localStorage.setItem('navhint_v47', '1'); localStorage.setItem('theme', t); for (const x of ['tour1_', 'tour2_']) localStorage.setItem(x + r, '1');
    const o = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return /^news/i.test(k) ? '1' : o.call(this, k); }; }, [role, theme]);
  await ctx.route(/script\.google\.com/, rt => { let d = {}; try { d = JSON.parse(rt.request().postData() || '{}'); } catch (e) {} rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(answer(d)) }); });
  const page = await ctx.newPage(); page.on('dialog', d => d.dismiss()); page.on('pageerror', e => console.log('JS', role, (e.stack||e.message).slice(0, 600)));
  await page.goto(srv.url + '/', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#code', { state: 'visible' }); await page.fill('#code', role === 'водій' ? '123456' : '1234567890'); await page.press('#code', 'Enter');
  await page.waitForFunction(() => !!document.body.dataset.role, null, { timeout: 30000 }); await page.waitForTimeout(2500);
  return { ctx, page };
}
const shot = (page, name) => page.screenshot({ path: join(out, name + '.png'), fullPage: true });
for (const theme of (process.env.THEMES || 'light').split(',')) {
  // водій 390: кожен пункт нижньої стрічки
  { const { ctx, page } = await login('водій', 390, theme);
    await shot(page, `водій_home_390_${theme}`);
    const n = await page.evaluate(() => [...document.querySelectorAll('#drvBar a,#drvBar button')].map(a => a.innerText.trim().replace(/\s+/g, ' ')));
    console.log('водій стрічка:', n.join(' | '));
    for (let i = 0; i < n.length; i++) { await page.evaluate(i => [...document.querySelectorAll('#drvBar a,#drvBar button')][i].click(), i); await page.waitForTimeout(1500);
      await shot(page, `водій_bar${i}-${n[i].replace(/[^\p{L}\d]+/gu, '')}_390_${theme}`); await page.evaluate(() => { const b = document.querySelector('.back, [data-nav="home"], #backBtn'); if (b) b.click(); }); await page.waitForTimeout(800); }
    await ctx.close(); }
  // таблиці ▦ і картки
  for (const [role, w] of [['логіст', 1536], ['керівник', 1280], ['адмін', 1440], ['механік', 1280], ['механік', 390], ['керівник', 390]]) {
    const { ctx, page } = await login(role, w, theme);
    const nav = await page.evaluate(() => [...new Set([...document.querySelectorAll('#nav a[data-nav]')].filter(a => /▦/.test(a.textContent)).map(a => a.dataset.nav + '|' + a.textContent.trim().replace('▦', '')))]);
    for (const x of nav) { const [id, t] = x.split('|'); await page.evaluate(id => document.querySelector('#nav a[data-nav="' + id + '"]').click(), id); await page.waitForTimeout(1800); await shot(page, `${role}_view-${t.replace(/[^\p{L}\d]+/gu, '')}_${w}_${theme}`); }
    // Дошка: панель першої машини
    if (await page.$('#nav a[data-nav="board"]')) { await page.evaluate(() => document.querySelector('#nav a[data-nav="board"]').click()); await page.waitForTimeout(2000);
      const ok = await page.evaluate(() => { const r = document.querySelector('#board tr[data-truck], #board [data-truck], #board tbody tr'); if (r) { r.click(); return true; } return false; }); await page.waitForTimeout(1800);
      if (ok) await shot(page, `${role}_board-panel_${w}_${theme}`); }
    await ctx.close(); }
}
console.log('готово', out); process.exit(0);
