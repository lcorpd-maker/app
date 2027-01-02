// З-118: знімки калькулятора (логіст, керівник) на штучному сервері. Запуск: CHROME=… node harness/calc.mjs [папка]; FX — інший файл відповідей, ONLY — «логіст:фрахт»
import { chromium } from 'playwright';
import { readFile, mkdir } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = process.env.ROOT || join(dirname(fileURLToPath(import.meta.url)), '..'), out = process.argv[2] || join(root, 'harness', 'out');
const FX = JSON.parse(await readFile(process.env.FX || join(root, 'harness', 'fixtures.json'), 'utf8'));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const s = createServer(async (q, r) => { const p = decodeURIComponent(q.url.split('?')[0]); try { const b = await readFile(join(root, p === '/' ? 'index.html' : p.slice(1))); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'text/html' }); r.end(b); } catch { r.writeHead(404); r.end(); } });
await new Promise(res => s.listen(0, '127.0.0.1', res));
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined });
let bad = 0;
async function run(role, w, h, theme, cs) {
  const R = FX.roles[role], C = Object.assign({ 'адмін': FX.calc['керівник'] }, FX.calc); let sent = null;
  const answer = d => { if (d.action === 'login.code' || d.action === 'me') return Object.assign({ token: 'mock' }, R.me); if (d.action === 'batch') return { ok: true, results: (d.calls || []).map(answer) };
    if (d.action === 'calc') { sent = d; return C[role][cs]; } if (d.action === 'calc.market') return { ok: true, n: 0 };
    if (d.action === 'calc.init' && /^без-(курсу|долара)/.test(cs)) return Object.assign({}, R[d.action], { rates: C[role][cs].rates });   // Д11: у рядку курсу — те саме попередження
    return R[d.action === 'list' ? 'list:' + d.sheet : d.action] || (d.action === 'list' ? { ok: true, rows: [] } : { ok: true }); };
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' });
  await ctx.addInitScript(([t, r, dr]) => { localStorage.setItem('theme', t); localStorage.setItem('calcDraft', dr); localStorage.setItem('navhint_v47', '1'); localStorage.setItem('tour1_' + r, '1'); localStorage.setItem('tour2_' + r, '1');
    const o = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return /^news|^tour|intro|onb/i.test(k) ? '1' : o.call(this, k); }; }, [theme, role, JSON.stringify(C.cases[cs])]);
  await ctx.route(/script\.google\.com/, r => { let d = {}; try { d = JSON.parse(r.request().postData() || '{}'); } catch (e) {} r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(answer(d)) }); });
  const page = await ctx.newPage(), errs = []; page.on('pageerror', e => errs.push(e.message));
  try {
    await page.goto('http://127.0.0.1:' + s.address().port + '/', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#code', { state: 'visible' }); await page.fill('#code', '1234567890'); await page.press('#code', 'Enter');
    await page.waitForFunction(() => !!document.body.dataset.role, null, { timeout: 30000 }); await page.waitForTimeout(500);
    await page.evaluate(() => document.querySelector('[data-nav="calc"]').click()); await page.waitForSelector('#cGo', { state: 'visible' }); await page.waitForTimeout(400);
    await page.click('#cGo'); await page.waitForSelector('#cOut .cres'); await page.waitForTimeout(300);
    const name = x => join(out, 'калькулятор-' + role + '-' + cs + x + '-' + w + '-' + theme + '.png');
    await page.evaluate(() => { document.querySelectorAll('.toast').forEach(t => t.remove()); scrollTo(0, 0); }); if (w > 760) await page.screenshot({ path: name('') });
    await page.evaluate(() => document.querySelectorAll('#cOut details').forEach(d => d.open = true)); await page.setViewportSize({ width: w, height: 2600 }); await page.waitForTimeout(200);
    await page.locator('#cOut').screenshot({ path: name('-деталі') });
    if (w < 760) { await page.setViewportSize({ width: w, height: h }); await page.evaluate(() => document.querySelector('#cOut').scrollIntoView()); await page.screenshot({ path: name('') }); await page.evaluate(() => scrollTo(0, 0)); await page.screenshot({ path: name('-верх') }); }
    const warn = await page.evaluate(() => [!!document.querySelector('#cOut > .crate'), !!document.querySelector('#cSub .cs-warn')].join()), wOk = warn === (/^без-(курсу|долара)/.test(cs) ? 'true,true' : 'false,false');
    const a = await page.evaluate(() => { const sm = [...document.querySelectorAll('#cOut .cd-r, #cOut .cm')].filter(e => e.scrollWidth > e.clientWidth + 1).length; return { h: document.documentElement.scrollWidth - document.documentElement.clientWidth, cut: sm, bad: /undefined|NaN|\[object/.test(document.querySelector('#cOut').innerText) }; });
    const idleOk = String(sent.idle || '') === String(C.cases[cs].idle || ''), f = a.h > 0 || a.cut || a.bad || errs.length || !idleOk || !wOk; if (f) bad++;
    console.log((f ? '✗ ' : '✓ ') + role + ' ' + cs + ' ' + w + ' ' + theme, f ? JSON.stringify({ a, errs, idleOk, warn }) : '');
  } catch (e) { bad++; console.log('✗ ' + role + ' ' + cs + ' ' + w + ': ' + e.message.slice(0, 300)); }
  await ctx.close();
}
const L = [['логіст', 1536, 730, 'light', 'фрахт'], ['логіст', 1536, 730, 'dark', 'кругорейс'], ['логіст', 1536, 730, 'light', 'без-ціни'], ['логіст', 1536, 730, 'light', 'простій'], ['логіст', 1536, 730, 'light', 'україна'],
  ['керівник', 1536, 730, 'light', 'фрахт'], ['керівник', 1280, 600, 'light', 'кругорейс'], ['керівник', 1536, 730, 'dark', 'простій'], ['керівник', 390, 844, 'light', 'фрахт'], ['керівник', 390, 844, 'dark', 'без-ціни'], ['керівник', 1280, 600, 'light', 'україна'], ['керівник', 1280, 600, 'dark', 'один-без-ціни'], ['керівник', 1280, 600, 'light', 'фрахт'], ['логіст', 390, 844, 'light', 'фрахт']];
L.push(['логіст', 1536, 730, 'light', 'без-курсу'], ['логіст', 390, 844, 'light', 'без-долара'], ['логіст', 1536, 730, 'dark', 'без-курсу-ціна'], ['логіст', 1536, 730, 'light', 'без-долара'], ['керівник', 1280, 600, 'light', 'без-курсу'], ['керівник', 1536, 730, 'dark', 'без-долара'], ['керівник', 390, 844, 'light', 'без-курсу'], ['керівник', 390, 844, 'dark', 'без-курсу-ціна'], ['адмін', 1440, 790, 'light', 'без-курсу'], ['логіст', 1536, 730, 'light', 'без-курсу-старий']);
const Q = L.filter(x => !process.env.ONLY || process.env.ONLY.split(',').includes(x[0] + ':' + x[4]));
await Promise.all([0, 1, 2].map(async () => { while (Q.length) await run(...Q.shift()); }));   // по 3 сторінки одночасно
await browser.close(); s.close(); process.exit(bad ? 1 : 0);
