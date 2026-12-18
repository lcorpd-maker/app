// Цілісність продукту (11.12, власниця): кожна роль — усі пункти меню відкриваються без помилок; на головній кожна кнопка/посилання щось робить (екран, панель, вікно, розгортка). Штучний сервер (fixtures.json).
// Запуск: CHROME=/usr/bin/google-chrome node harness/integrity.mjs   (ROLES=керівник,логіст  W=1440 H=790  MAX=70). «Без дії» — перевірити вручну: зовнішні посилання, уже вибраний фільтр, вибір дати — норма.
import { chromium } from 'playwright';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const FX = JSON.parse(await readFile(join(root, 'harness', 'fixtures.json'), 'utf8'));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = await new Promise(res => { const s = createServer(async (q, r) => { const p = decodeURIComponent(q.url.split('?')[0]);
  try { const b = await readFile(join(root, p === '/' ? 'index.html' : p.slice(1))); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'text/html' }); r.end(b); } catch { r.writeHead(404); r.end(); } })
  .listen(0, '127.0.0.1', () => res({ url: 'http://127.0.0.1:' + s.address().port, close: () => s.close() })); });
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined });


async function login(role, W, H, theme) {
  const R = FX.roles[role];
  const answer = d => { if (d.action === 'login.code' || d.action === 'me') return Object.assign({ token: 'mock' }, R.me, (R.me.sheets || []).length ? {} : { sheets: Object.keys(R).filter(k => k.startsWith('list:')).map(k => ({ name: k.slice(5) })) }); if (d.action === 'batch') return { ok: true, results: (d.calls || []).map(answer) };
    const k = d.action === 'list' ? 'list:' + d.sheet : d.action === 'hist' ? 'hist:' + (d.kind || 'truck') : d.action; return R[k] || (d.action === 'list' ? { ok: true, rows: [] } : { ok: true }); };
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, serviceWorkers: 'block' }); await ctx.addInitScript(t => localStorage.setItem('theme', t), theme);
  await ctx.addInitScript(r => { localStorage.setItem('navhint_v47', '1'); for (const t of ['tour1_', 'tour2_']) localStorage.setItem(t + r, '1');
    const o = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return /^news/i.test(k) ? '1' : o.call(this, k); }; }, role);
  await ctx.route(/script\.google\.com/, rt => { let d = {}; try { d = JSON.parse(rt.request().postData() || '{}'); } catch (e) {} rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(answer(d)) }); });
  const page = await ctx.newPage(), errs = []; page.on('pageerror', e => errs.push(e.message.slice(0, 120))); page.on('dialog', d => d.dismiss());
  await page.goto(srv.url + '/', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#code', { state: 'visible' }); await page.fill('#code', '1234567890'); await page.press('#code', 'Enter');
  await page.waitForFunction(() => !!document.body.dataset.role, null, { timeout: 30000 }); await page.waitForTimeout(2500);
  return { ctx, page, errs };
}

// 18.12: «Документи» — рядок розгортає документи з новою датою (не перехід у «Парк»). Штучний сервер.
// CHROME=/usr/bin/google-chrome node harness/d2ed-shot.mjs [папка]
const out = process.argv[2] || join(root, 'harness', 'out', 'd2ed'); await (await import('node:fs/promises')).mkdir(out, { recursive: true });
let bad = 0;
for (const [w, h, theme, kind] of [[1536, 730, 'light', 'trucks'], [1280, 600, 'light', 'drivers'], [1440, 790, 'dark', 'trucks'], [390, 844, 'dark', 'trucks'], [390, 844, 'light', 'drivers']]) {
  const { ctx, page, errs } = await login('логіст', w, h, theme);
  await page.evaluate(() => { const b = [...document.querySelectorAll('nav button, nav a, [data-nav]')].find(x => /Документи/.test(x.textContent)); b && b.click(); });
  await page.waitForSelector('#docs2:not([hidden]) .d2-r[data-d2o]', { timeout: 15000 }).catch(e => { console.log('JS:', errs.join(' | ')); throw e; });
  await page.evaluate(k => { const b = document.querySelector('[data-d2k="' + k + '"]'); b && b.click(); }, kind);
  await page.click('.d2-r[data-d2o]'); await page.waitForTimeout(300);
  const r = await page.evaluate(() => ({ docs: !document.querySelector('#docs2').hidden, ed: !!document.querySelector('.d2-ed'), lines: document.querySelectorAll('.d2-el').length, hs: document.documentElement.scrollWidth - document.documentElement.clientWidth }));
  await page.locator('.d2-ed').scrollIntoViewIfNeeded().catch(() => {});
  const name = 'docs-' + kind + '-' + w + '-' + theme + '.png'; await page.screenshot({ path: join(out, name) });
  const ok = r.docs && r.ed && r.lines > 0 && r.hs <= 0 && !errs.length; if (!ok) bad++;
  console.log((ok ? '✓ ' : '✗ ') + name + ' ' + JSON.stringify(r) + (errs.length ? ' JS: ' + errs.join(' | ') : ''));
  if (w === 1536) { const sent = []; page.on('request', q => { if (/script\.google/.test(q.url())) try { sent.push(JSON.parse(q.postData() || '{}')); } catch (e) {} });
    await page.fill('.d2-el [data-d2v="until"]', '2027-12-31'); await page.click('.d2-ed [data-d2save]'); await page.waitForTimeout(800);
    const sv = sent.find(d => d.action === 'save'); console.log(sv && sv.sheet === 'Терміни документів' && sv.row['Діє до'] === '2027-12-31' ? '✓ збереження шле «Терміни документів»' : (bad++, '✗ збереження: ' + JSON.stringify(sent).slice(0, 300))); }
  await ctx.close();
}
await browser.close(); srv.close(); process.exit(bad ? 1 : 0);
