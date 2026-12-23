// З-099 (22.12): знімки картки водія на штучному сервері (harness/fixtures.json).
// Запуск: CHROME=/usr/bin/google-chrome ROLE=керівник node harness/dcard-shot.mjs [папка]
import { chromium } from 'playwright';
import { readFile, mkdir } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), out = process.argv[2] || join(root, 'harness', 'out');
const ROLE = process.env.ROLE || 'керівник';
const FX = JSON.parse(await readFile(join(root, 'harness', 'fixtures.json'), 'utf8')), R = FX.roles[ROLE];
if (process.env.PATCH) (await import(process.env.PATCH)).default(R['driver.card'], R);   // інші стани: функція, що міняє відповідь
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = await new Promise(res => { const s = createServer(async (q, r) => { const p = decodeURIComponent(q.url.split('?')[0]);
  try { const b = await readFile(join(root, p === '/' ? 'index.html' : p.slice(1))); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'text/html' }); r.end(b); } catch { r.writeHead(404); r.end(); } })
  .listen(0, '127.0.0.1', () => res({ url: 'http://127.0.0.1:' + s.address().port, close: () => s.close() })); });
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined });
const answer = d => { if (d.action === 'login.code' || d.action === 'me') return Object.assign({ token: 'mock' }, R.me); if (d.action === 'batch') return { ok: true, results: (d.calls || []).map(answer) };
  const k = d.action === 'list' ? 'list:' + d.sheet : d.action === 'hist' ? 'hist:' + (d.kind || 'truck') : d.action; return R[k] || (d.action === 'list' ? { ok: true, rows: [] } : { ok: true }); };
const shots = (process.env.SHOTS || '1536x730:light:full,1280x600:light:x,1440x790:dark:full,1920x950:light:x,390x844:light:full').split(',');
let bad = 0;
for (const s of shots) {
  const [wh, theme, kind] = s.split(':'), [w, h] = wh.split('x').map(Number);
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' });
  await ctx.addInitScript(([t, role]) => { localStorage.setItem('theme', t); localStorage.setItem('navhint_v47', '1'); localStorage.setItem('tour1_' + role, '1'); localStorage.setItem('tour2_' + role, '1');
    const o = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return /^news/i.test(k) ? '1' : o.call(this, k); }; }, [theme, ROLE]);
  await ctx.route(/script\.google\.com/, r => { let d = {}; try { d = JSON.parse(r.request().postData() || '{}'); } catch (e) {} r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(answer(d)) }); });
  const page = await ctx.newPage(), errs = []; page.setDefaultTimeout(8000); page.on('pageerror', e => errs.push(e.message));
  await page.goto(srv.url + '/', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#code', { state: 'visible' }); await page.fill('#code', '1234567890'); await page.press('#code', 'Enter');
  await page.waitForFunction(() => !!document.body.dataset.role, null, { timeout: 30000 });
  await page.waitForTimeout(800);
  const id = process.env.ID || 'D06';
  if (ROLE === 'механік') { await page.evaluate(() => document.querySelector('[data-nav="hist"]').click()); await page.waitForSelector('[data-hzk="driver"]'); await page.click('[data-hzk="driver"]'); }
  else { await page.evaluate(() => document.querySelector('[data-nav="drivers"]').click());
  await page.waitForSelector('.pk-i', { timeout: 20000 });
  await page.click('.pk-i[data-pko="' + id + '"]');
  await page.waitForSelector('#park [data-hsgo="driver"]'); await page.click('#park [data-hsgo="driver"]'); }
  await page.waitForSelector('#dcBody .dc-tr', { timeout: 20000 });
  const check = async name => { await page.waitForTimeout(300);
    const a = await page.evaluate(() => { const de = document.documentElement, o = [];
      document.querySelectorAll('#dcard .card').forEach(c => { const cr = c.getBoundingClientRect();
        c.querySelectorAll('*').forEach(el => { if (el.closest('.rt')) return; const r = el.getBoundingClientRect(); if (r.width > 1 && (r.right - cr.right > 2 || cr.left - r.left > 2)) o.push((el.className || el.tagName) + ''); }); });
      return { h: Math.max(0, de.scrollWidth - de.clientWidth), over: [...new Set(o)].slice(0, 5), H: de.scrollHeight }; });
    const f = join(out, 'картка-' + ROLE + '-' + w + '-' + theme + '-' + (process.env.TAG || '') + name + '.png');
    await page.screenshot({ path: f, fullPage: true });
    const fail = a.h > 0 || a.over.length || errs.length; if (fail) bad++;
    console.log((fail ? '✗ ' : '✓ ') + f.split('/').pop(), JSON.stringify({ hScroll: a.h, over: a.over, H: a.H, errs })); };
  await check('згорнуто');
  if (kind === 'full' && await page.$('[data-dc="open"]')) { await page.click('[data-dc="open"]'); await check('час'); 
    if (await page.$('[data-dc="marks"]')) { await page.click('[data-dc="marks"]'); await page.waitForTimeout(500); await check('відмітки'); await page.click('[data-dc="marks"]'); }
    if (await page.$('[data-dc="add"]')) { await page.click('[data-dc="add"]'); await page.waitForTimeout(500); const ok = await page.$('.tsheet'); console.log('  внести режим:', !!ok); await check('внести'); await page.keyboard.press('Escape'); await page.evaluate(() => { const t = document.querySelector('.tsheet'); if (t) t.remove(); }); }
    if (await page.$('[data-dc="send"]')) { await page.click('[data-dc="send"]'); await check('надіслати'); await page.click('.dc-send [data-a="0"]'); }
    if (await page.$('[data-dc="pay"]')) { await page.click('[data-dc="pay"]'); const v = await page.$('[data-dcpays]'); if (v) await v.click(); await check('нарахування'); } }
  await ctx.close();
}
await browser.close(); srv.close(); process.exit(bad ? 1 : 0);
