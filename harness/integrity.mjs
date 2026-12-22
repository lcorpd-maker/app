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
    const k = d.action === 'list' ? 'list:' + d.sheet : d.action === 'hist' ? 'hist:' + (d.kind || 'truck') : d.action; return R[k] || (d.action === 'list' ? { ok: true, rows: [] } : { ok: true }); };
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
for (const role of roles) {
  const { ctx, page, errs } = await login(role);
  const nav = await page.evaluate(() => [...new Set([...document.querySelectorAll('#nav a[data-nav]')].map(a => a.dataset.nav + '|' + a.textContent.trim()))]);
  console.log('\n### ' + role + ' — меню: ' + nav.map(n => n.split('|')[1]).join(' · '));
  const [pi, pn] = (process.env.PART || '1/1').split('/').map(Number);   // PART=2/4 — частина кліків головної (меню перевіряє перша): ролі з довгою головною ділимо на паралельні запуски
  if (pi === 1) for (const n of nav) { const [id, t] = n.split('|'); if (id === 'home') continue; const e0 = errs.length;
    await page.evaluate(id => document.querySelector('#nav a[data-nav="' + id + '"]').click(), id).catch(e => errs.push('navGo ' + e.message)); await page.waitForTimeout(1800);
    const r = await page.evaluate(() => { const s = [...document.querySelectorAll('main > section')].find(s => !s.hidden); const txt = s ? s.innerText : '';
      return { id: s && s.id, h1: s && s.querySelector('h1') ? s.querySelector('h1').innerText.slice(0, 40) : '', fail: /Не вдалося|Завантаження…|undefined|NaN|\[object/.test(txt) ? (txt.match(/.{0,40}(Не вдалося|Завантаження…|undefined|NaN|\[object).{0,40}/) || [''])[0] : '', len: txt.length,
        toast: (document.getElementById('toast') && !document.getElementById('toast').hidden) ? document.getElementById('toast').innerText.slice(0, 80) : '' }; });
    const bad = r.id === 'home' || r.fail || r.len < 30 || errs.length > e0 || /немає/.test(r.toast);
    console.log((bad ? '  ✗ ' : '  ✓ ') + t + ' → #' + r.id + ' «' + r.h1 + '»' + (r.fail ? ' [' + r.fail + ']' : '') + (r.len < 30 ? ' [порожньо]' : '') + (errs.length > e0 ? ' JS: ' + errs.slice(e0).join(' / ') : '') + (r.toast ? ' toast: ' + r.toast : ''));
  }
  // головна: кожен клікабельний елемент
  await page.evaluate(() => { const a = document.querySelector('#nav a[data-nav="home"]'); if (a) a.click(); }); await page.waitForTimeout(1500);
  const sel = '#home button:not([disabled]), #home a[href], #home [data-l2go], #home [role="button"], #home [tabindex="0"]';
  const list = await page.evaluate(sel => [...document.querySelectorAll(sel)].filter(e => e.offsetParent && !e.closest('[hidden]')).map((e, i) => ({ i, t: (e.getAttribute('aria-label') || e.title || e.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 50), a: [...e.attributes].filter(a => a.name.startsWith('data-')).map(a => a.name + '=' + a.value.slice(0, 20)).join(' ') })), sel);
  let dead = [], ok = 0;
  for (const it of list.slice(0, +(process.env.MAX || 70)).filter((x, i) => i % pn === pi - 1)) {
    await page.evaluate(() => { if (document.body.dataset.scr !== 'home' || document.querySelector('.ask-wrap')) { document.querySelectorAll('.ask-wrap').forEach(x => x.remove()); const a = document.querySelector('#nav a[data-nav="home"]'); if (a) a.click(); else location.hash = ''; } }); await page.waitForTimeout(700);
    const before = await state(page); const e0 = errs.length;
    const clicked = await page.evaluate(([sel, it]) => { const L = [...document.querySelectorAll(sel)].filter(e => e.offsetParent && !e.closest('[hidden]')); const e = L.find(x => (x.getAttribute('aria-label') || x.title || x.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 50) === it.t && [...x.attributes].filter(a => a.name.startsWith('data-')).map(a => a.name + '=' + a.value.slice(0, 20)).join(' ') === it.a) || L[it.i]; if (!e) return false; e.click(); return true; }, [sel, it]);
    if (!clicked) continue; await page.waitForTimeout(900);
    // 11.12: не «мертві» — зовнішнє посилання (нова вкладка), уже вибране (вкладка, фільтр, рядок), системний вибір дати
    const benign = await page.evaluate(([sel, it]) => { const L = [...document.querySelectorAll(sel)]; const e = L.find(x => (x.getAttribute('aria-label') || x.title || x.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 50) === it.t); if (!e) return false;
      return e.matches('a[target="_blank"], [aria-pressed="true"], [aria-selected="true"], [aria-current], .on, .sel') || /змінити/i.test(it.t) && !!e.closest('label, .bz-date, [data-date]') || !!(e.parentElement && e.parentElement.querySelector('input[type="date"]')); }, [sel, it]).catch(() => false);
    if (benign) { ok++; continue; }
    const after = await state(page);
    const changed = JSON.stringify(before) !== JSON.stringify(after);
    if (!changed || errs.length > e0) dead.push(it.t + ' {' + it.a + '}' + (errs.length > e0 ? ' JS: ' + errs.slice(e0).join(' / ') : '')); else ok++;
    if (after.scr !== 'home' || after.ask || after.extra) { await page.evaluate(() => { document.querySelectorAll('.ask-wrap').forEach(x => x.remove()); const a = document.querySelector('#nav a[data-nav="home"]'); if (a) a.click(); }); await page.waitForTimeout(900); }
  }
  console.log('  головна: елементів ' + list.length + ', спрацювали ' + ok + (dead.length ? ', БЕЗ ДІЇ/ПОМИЛКА ' + dead.length + ':\n    - ' + dead.join('\n    - ') : ''));
  if (errs.length) console.log('  JS-помилки за роль: ' + [...new Set(errs)].join(' / '));
  await ctx.close();
}
await browser.close(); srv.close();
