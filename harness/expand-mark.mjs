#!/usr/bin/env node
// Зв'язок рядка машини з розгорткою на Дошці: PANEL=1101,1808 WIDTHS=1536 THEMES=light,dark node harness/expand-mark.mjs (CHECK=1 — ще й перевірка поведінки)
// Штучний сервер (fixtures.json). Знімки екрана: одразу після відкриття і після гортання (SCROLL, пікселі) — harness/out/mark_*.png.
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), out = join(root, 'harness', 'out');
const FX = JSON.parse(await readFile(join(root, 'harness', 'fixtures.json'), 'utf8'));
const SIZES = { 390: 844, 1280: 600, 1440: 790, 1536: 730, 1920: 950 };
const trucks = (process.env.PANEL || '1808').split(','), widths = (process.env.WIDTHS || '1536').split(',').map(Number), themes = (process.env.THEMES || 'light').split(',');
const role = process.env.ROLE || 'логіст', TAG = process.env.TAG || '';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = await new Promise(res => { const s = createServer(async (q, r) => { const p = decodeURIComponent(q.url.split('?')[0]);
  try { const b = await readFile(join(root, p === '/' ? 'index.html' : p.slice(1))); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'text/html' }); r.end(b); } catch { r.writeHead(404); r.end(); } })
  .listen(0, '127.0.0.1', () => res({ url: 'http://127.0.0.1:' + s.address().port, close: () => s.close() })); });
await mkdir(out, { recursive: true });
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}); let errs = 0;
for (const theme of themes) for (const w of widths) {
  const ctx = await browser.newContext({ viewport: { width: w, height: SIZES[w] || 800 }, serviceWorkers: 'block' });
  await ctx.addInitScript(t => { try { localStorage.setItem('theme', t); localStorage.setItem('navhint_v47', '1'); const o = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return /^news|^tour/i.test(k) ? '1' : o.call(this, k); }; } catch (e) {} }, theme);
  if (process.env.LS) await ctx.addInitScript(j => { const o = JSON.parse(j); Object.keys(o).forEach(k => localStorage.setItem(k, o[k])); }, process.env.LS);
  const R = FX.roles[role], ans = d => d.action === 'login.code' || d.action === 'me' ? Object.assign({ token: 'mock' }, R.me) : d.action === 'batch' ? { ok: true, results: (d.calls || []).map(ans) } : R['tripdoc:' + d.tripId] && d.action === 'tripdoc' ? R['tripdoc:' + d.tripId] : R[d.action === 'list' ? 'list:' + d.sheet : d.action] || (d.action === 'list' ? { ok: true, rows: [] } : { ok: true });
  await ctx.route(/script\.google\.com/, rt => { let d = {}; try { d = JSON.parse(rt.request().postData() || '{}'); } catch (e) {} if (d.action === 'client.err') console.log('client.err:', d.msg, '|', (d.stack || '').split('\n').slice(0, 3).join(' / ')); rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(ans(d)) }); });
  const page = await ctx.newPage(); const E = []; page.on('pageerror', e => E.push(e.message)); page.on('console', m => { if (m.type() === 'error' || /Error/.test(m.text())) E.push('console: ' + m.text().slice(0, 300)); });
  await page.goto(srv.url + '/', { waitUntil: 'domcontentloaded' }); await page.fill('#code', '1234567890'); await page.press('#code', 'Enter');
  await page.waitForFunction(() => !!document.body.dataset.role); await page.evaluate(() => { location.hash = '#board'; }); await page.waitForTimeout(1500);
  for (const id of trucks) {
    await page.evaluate(id => { const b = [...document.querySelectorAll('#bRows .bopen, #m51List [data-mid]')].find(e => (e.getAttribute('aria-label') || '').startsWith('Машина ' + id + ',') || (e.getAttribute('aria-label') || '').startsWith('Машина ' + id + ':') || e.dataset.mid === id); b && b.click(); }, id);
    await page.waitForTimeout(1200);
    if (process.env.EVAL) console.log(await page.evaluate(process.env.EVAL));
    const f = join(out, ['mark', id, w, theme].join('_') + TAG + '.png');
    await page.screenshot({ path: f });
    await page.mouse.wheel(0, +(process.env.SCROLL || 320)); await page.waitForTimeout(400); await page.screenshot({ path: f.replace('.png', '_гортання.png') });
    console.log(f, E.length ? 'JS: ' + E.join('; ') : ''); errs += E.length; E.length = 0;
    if (process.env.CHECK) {   // CHECK=1: рядок тримається вгорі, відпускає в кінці розгортки, «Згорнути», ›, автооновлення
      const ok = (c, t, v) => { console.log((c ? '✓ ' : '✗ ') + t, c ? '' : JSON.stringify(v)); if (!c) errs++; };
      const G = () => page.evaluate(() => { const r = document.querySelector('#bRows tr.sel'), x = document.getElementById('bxRow'), t = document.querySelector('#board .bcompact th'); const q = e => e && e.getBoundingClientRect(); return { id: r && r.dataset.truck, r: r && q(r.cells[0]).top, rb: r && q(r.cells[0]).bottom, x: x && q(x).top, xb: x && q(x).bottom, th: q(t).bottom, bg: r && x && getComputedStyle(r.cells[1]).backgroundColor === getComputedStyle(x.cells[0]).backgroundColor, n: x && x.querySelector('#bpTitle .plate').textContent, side: document.documentElement.scrollWidth > innerWidth }; });
      await page.mouse.move(5, 400); await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(100);
      await page.evaluate(() => { const t = document.querySelector('#board .bcompact th').getBoundingClientRect().height + 60, x = document.getElementById('bxRow'); scrollBy(0, x.getBoundingClientRect().top - t + 60); }); await page.waitForTimeout(200); let g = await G();
      ok(Math.abs(g.r - g.th) < 2 && g.x < g.rb - 20, 'рядок тримається під заголовком', g); ok(g.bg && g.n === id && g.id === id, 'один колір, номер у заголовку', g); ok(!g.side, 'без гортання вбік', g); ok(await page.evaluate(() => [...document.querySelectorAll('#bRows tr.sel .bx-fold button')].every(e => { const q = e.getBoundingClientRect(); return e.contains(document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2)); })), '«Згорнути» і ‹ › видно й після гортання');
      await page.evaluate(() => { const t = document.querySelector('#board .bcompact th').getBoundingClientRect().bottom, x = document.getElementById('bxRow'); scrollBy(0, x.getBoundingClientRect().bottom - t - 20); }); await page.waitForTimeout(200); g = await G(); ok(g.rb <= g.xb + 2, 'у кінці розгортки рядок не накриває наступну машину', g);
      await page.evaluate(() => document.getElementById('bRefresh').click()); await page.waitForTimeout(1500); g = await G(); ok(g.id === id && g.rb <= g.xb + 2, 'після оновлення Дошки розгортка й рядок на місці', g);
      await page.evaluate(() => document.querySelector('[data-bpnav="1"]').click()); await page.waitForTimeout(700); g = await G(); ok(g.id !== id && g.n === g.id && g.r >= g.th - 2 && g.r < g.th + 40, '› — наступна машина, рядок угорі', g); await page.keyboard.press('ArrowUp'); await page.waitForTimeout(500); g = await G(); ok(g.id === id, '↑ одразу після › — назад', g);
      await page.evaluate(() => { const t = document.querySelector('#board .bcompact th').getBoundingClientRect().height + 60, x = document.getElementById('bxRow'); scrollBy(0, x.getBoundingClientRect().top - t + 60); }); await page.waitForTimeout(200); await page.click('#bRows tr.sel .bx-fold [data-bpnav="1"]'); await page.waitForTimeout(500); ok((await G()).id !== id, '› у рядку — наступна машина'); await page.keyboard.press('ArrowUp'); await page.waitForTimeout(500); await page.evaluate(() => { const t = document.querySelector('#board .bcompact th').getBoundingClientRect().height + 60, x = document.getElementById('bxRow'); scrollBy(0, x.getBoundingClientRect().top - t + 60); }); await page.waitForTimeout(200); await page.click('#bRows tr.sel .bx-fold button:nth-child(2)'); await page.waitForTimeout(400); ok(await page.evaluate(() => !document.getElementById('bxRow')), '«Згорнути» після гортання згортає'); await page.click('#bRows tr[data-truck="' + id + '"] .bopen'); await page.waitForTimeout(500);
      await page.click('.bpx-cl'); await page.waitForTimeout(300); const c = await page.evaluate(() => { const a = document.activeElement, t = document.querySelector('#board .bcompact th').getBoundingClientRect().bottom; return { gone: !document.getElementById('bxRow'), f: a.className, top: a.getBoundingClientRect().top - t, on: document.body.classList.contains('bexp-on') }; }); ok(c.gone && !c.on && c.f === 'bopen' && c.top >= -2, '«Згорнути» — рядок видно, фокус на ньому', c);
    }
    await page.evaluate(() => { const x = document.querySelector('.bp-x'); x && x.click(); }); await page.waitForTimeout(300);
  }
  await ctx.close();
}
await browser.close(); srv.close(); process.exit(errs ? 1 : 0);
