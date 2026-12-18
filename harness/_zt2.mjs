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
const W = +(process.env.W || 1440), H = +(process.env.H || 790);
const roles = (process.env.ROLES || Object.keys(FX.roles).join(',')).split(',');
async function login(role) {
  const R = FX.roles[role];
  const answer = d => { if (d.action === 'login.code' || d.action === 'me') return Object.assign({ token: 'mock' }, R.me, (R.me.sheets || []).length ? {} : { sheets: Object.keys(R).filter(k => k.startsWith('list:')).map(k => ({ name: k.slice(5) })) }); if (d.action === 'batch') return { ok: true, results: (d.calls || []).map(answer) };
    const k = d.action === 'list' ? 'list:' + d.sheet : d.action === 'hist' ? 'hist:' + (d.kind || 'truck') : d.action; if (d.action === 'inv.pdf') return { ok: true, next: { inv: 'ЛК-000104', act: 'ЛК-000099' }, name: 'Рахунок ' + d.invNum + ' і акт ' + d.actNum + ' від 11.12.2026.pdf', files: [{ name: 'Рахунок ' + d.invNum + ' і акт ' + d.actNum + ' від 11.12.2026.pdf', id: 'new1' }] }; return R[k] || (d.action === 'list' ? { ok: true, rows: [] } : { ok: true }); };
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, serviceWorkers: 'block' });
  await ctx.addInitScript(r => { localStorage.setItem('navhint_v47', '1'); for (const t of ['tour1_', 'tour2_']) localStorage.setItem(t + r, '1');
    const o = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return /^news/i.test(k) ? '1' : o.call(this, k); }; }, role);
  await ctx.route(/script\.google\.com/, rt => { let d = {}; try { d = JSON.parse(rt.request().postData() || '{}'); } catch (e) {} rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(answer(d)) }); });
  const page = await ctx.newPage(), errs = []; page.on('pageerror', e => errs.push(e.message.slice(0, 120))); page.on('dialog', d => d.dismiss());
  await page.goto(srv.url + '/', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#code', { state: 'visible' }); await page.fill('#code', '1234567890'); await page.press('#code', 'Enter');
  await page.waitForFunction(() => !!document.body.dataset.role, null, { timeout: 30000 }); await page.waitForTimeout(2500);
  return { ctx, page, errs };
}
const state = p => p.evaluate(() => { const vis = [...document.querySelectorAll('main > section')].filter(s => !s.hidden).map(s => s.id).join(',');
  const extra = ['bPanel', 'tbPanel', 'c2Side'].map(id => document.getElementById(id)).filter(e => e && !e.hidden && e.offsetHeight).map(e => e.id).join(',');
  return { scr: document.body.dataset.scr, vis, extra, ask: !!document.querySelector('.ask-wrap'), toast: (document.getElementById('toast') && !document.getElementById('toast').hidden) ? document.getElementById('toast').innerText.slice(0, 80) : '',
    home: (document.getElementById('home') || {}).innerHTML ? document.getElementById('home').innerHTML.length + ':' + document.getElementById('home').innerText.length + ':' + [...document.querySelectorAll('#home [aria-expanded="true"],#home [aria-pressed="true"]')].length : '', y: scrollY, url: location.href }; });

const shots = process.env.OUT || '/tmp/zt2';
for (const [w, h, th] of [[1280, 600, 'light'], [1536, 730, 'dark'], [390, 844, 'light']]) {
  const { ctx, page, errs } = await login('бухгалтер');
  await page.setViewportSize({ width: w, height: h }); if (th === 'dark') await page.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
  const calls = []; page.on('request', q => { if (/script\.google\.com/.test(q.url())) { try { const d = JSON.parse(q.postData() || '{}'); calls.push(d.action); } catch (e) {} } });
  await page.evaluate(() => { const a = document.querySelector('#nav a[data-nav="sheet:Заявки"]'); if (a) a.click(); else navGo && navGo('sheet:Заявки'); }); await page.waitForTimeout(1800);
  await page.screenshot({ path: shots + '/list-' + w + '-' + th + '.png', fullPage: true }); { const n = await page.$('[data-zaneed]'); if (n) { await n.click(); await page.waitForTimeout(300); console.log('  фільтр:', await page.$eval('#count', e => e.innerText), await page.$$eval('#table tbody tr', r => r.length)); await page.screenshot({ path: shots + '/need-' + w + '-' + th + '.png' }); await n.click().catch(() => page.click('[data-zaneed]')); await page.waitForTimeout(300); } }
  const btn = await page.$('[data-zamk]'); console.log(w, 'кнопок «Сформувати»:', (await page.$$('[data-zamk]')).length, 'готових ✓:', (await page.$$('[data-zafile]')).length);
  if (btn) { await btn.click(); await page.waitForTimeout(400);
    console.log('  форма:', await page.$eval('#zaInv', e => e.value), await page.$eval('#zaAct', e => e.value), await page.$eval('#zaDt', e => e.value));
    await page.screenshot({ path: shots + '/form-' + w + '-' + th + '.png', fullPage: true }); await page.screenshot({ path: shots + '/view-' + w + '-' + th + '.png' });
    const hs = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth); console.log('  гортання вбік:', hs);
    await page.keyboard.press('Escape'); await page.waitForTimeout(200); console.log('  Esc закрив:', !(await page.$('#zaInv')));
    await page.click('[data-zamk]'); await page.waitForTimeout(300); await page.focus('#zaInv'); await page.keyboard.press('Enter'); await page.keyboard.press('Enter'); await page.waitForTimeout(1500);
    console.log('  після створення ✓:', (await page.$$('[data-zafile]')).length, 'виклики:', calls.filter(c => /inv/.test(c)).join(','), 'тексти ✓:', await page.$$eval('[data-zafile]', b => b.map(x => x.innerText.replace(/\s+/g, ' ')).join(' | ')));
    await page.screenshot({ path: shots + '/done-' + w + '-' + th + '.png', fullPage: true }); }
  console.log('  errs:', errs); await ctx.close();
}
await browser.close(); srv.close();
