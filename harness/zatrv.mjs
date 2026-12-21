#!/usr/bin/env node
// 21.12: переходи «Заявки» → «Виїзди» бухгалтера (позначка «Маршрутний лист і наказ») на штучному сервері (вигадані дані).
// CHROME=/usr/bin/google-chrome node harness/zatrv.mjs /tmp/zatrv
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), out = process.argv[2] || join(root, 'harness', 'out');
const FX = JSON.parse(await readFile(join(root, 'harness', 'fixtures.json'), 'utf8'));
const SIZES = { 390: 844, 1280: 600, 1440: 790, 1536: 730, 1920: 950 };
const widths = (process.env.WIDTHS || '1536,1280,390').split(',').map(Number), themes = (process.env.THEMES || 'light').split(','), roles = (process.env.ROLES || 'керівник,механік').split(',');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = await new Promise(res => { const s = createServer(async (q, r) => { const p = decodeURIComponent(q.url.split('?')[0]);
  try { const b = await readFile(join(root, p === '/' ? 'index.html' : p.slice(1))); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'text/html' }); r.end(b); } catch { r.writeHead(404); r.end(); } })
  .listen(0, '127.0.0.1', () => res({ url: 'http://127.0.0.1:' + s.address().port, close: () => s.close() })); });
await mkdir(out, { recursive: true });
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}); let bad = 0;

const ok = (c, m, x) => { if (!c) bad++; console.log((c ? '✓ ' : '✗ ') + m, c ? '' : x); };
const ctx = await browser.newContext({ viewport: { width: 1536, height: 730 }, serviceWorkers: 'block' });
await ctx.addInitScript(() => { try { const o = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return /^news|^tour|^navhint/i.test(k) ? '1' : o.call(this, k); }; } catch (e) {} });
const R = JSON.parse(JSON.stringify(FX.roles['бухгалтер'])); let slow = 0;
const ans = d => d.action === 'login.code' || d.action === 'me' ? Object.assign({ token: 'mock' }, R.me) : d.action === 'batch' ? { ok: true, results: (d.calls || []).map(ans) } : R[d.action === 'list' ? 'list:' + d.sheet : d.action] || (d.action === 'list' ? { ok: true, rows: [] } : { ok: true });
await ctx.route(/script\.google\.com/, async rt => { let d = {}; try { d = JSON.parse(rt.request().postData() || '{}'); } catch (e) {} if (slow && JSON.stringify(d).includes('trv.list')) await new Promise(r => setTimeout(r, slow)); await rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(ans(d)) }).catch(() => {}); });
const page = await ctx.newPage(), E = []; page.on('pageerror', e => E.push(e.message));
await page.goto(srv.url + '/', { waitUntil: 'domcontentloaded' }); await page.fill('#code', '1234567890'); await page.press('#code', 'Enter'); await page.waitForFunction(() => !!document.body.dataset.role); await page.waitForTimeout(1200);
const go = async id => { await page.locator('[data-nav="sheet:Заявки"]:visible').first().click(); await page.waitForTimeout(700); const o = page.locator('[data-zaall]'); if (!(await page.locator('[data-zatrv="' + id + '"]').count())) await o.click(); await page.click('[data-zatrv="' + id + '"]'); };
const right = async (ms = 800) => { await page.waitForTimeout(ms); return page.textContent('#tvR'); }, tab = () => page.locator('[data-tvt][aria-pressed="true"]').textContent();
await go('1909-100'); let t = await right(); ok(/BC1909AI/.test(t) && /Готові/.test(await tab()), 'оформлено → цей лист у «Готові»', t.slice(0, 90));
await go('2011-100'); t = await right(); ok(/BC2011AK/.test(t) && /Чернетки/.test(await tab()), 'чернетка → цей лист у «Чернетках»', t.slice(0, 90));
slow = 2500; await go('2314-100'); t = await right(300); ok(/2314-100/.test(t), 'не внесено: рейс праворуч одразу, ще до відповіді сервера', t.slice(0, 90));
await page.locator('.tv-pg.on [data-tvpend]').click(); await page.waitForTimeout(300); t = await page.textContent('.ask-wrap').catch(() => ''); const sel = await page.$$eval('.ask-wrap select', a => a.map(x => x.value + ' ' + (x.selectedOptions[0] || {}).textContent)).catch(() => []);
ok(sel.some(v => v.includes('2314')), '«Внести» — форма саме цієї машини (2314)', sel.concat(t.slice(0, 120)));
await page.keyboard.press('Escape'); await page.waitForTimeout(2600); slow = 0;
await page.locator('[data-nav="trv"]:visible').first().click(); t = await right(); ok(!(await page.locator('.tv-pg.on').count()) && !/не внесено в маршрутні/.test(t), 'з меню — звичайний вигляд, без підсвітки', t.slice(0, 90));
slow = 1500; await go('1909-100'); await page.waitForTimeout(200); await page.locator('#tvR button', { hasText: 'Наказ' }).first().click(); t = await right(1900); ok(/BC1909AI/.test(t), 'повторний вхід: «Наказ» до відповіді сервера — без помилки, лист той самий', t.slice(0, 90)); slow = 0;
R['trv.list'].exits = R['trv.list'].exits.filter(x => x.id !== 'TV1'); await page.locator('[data-nav="trv"]:visible').first().click(); await page.waitForTimeout(700); await go('1909-100'); t = await right(); ok(/1909-100/.test(t) && /не видно у «Виїздах»/.test(t), 'листа немає у «Виїздах» — пояснення, а не чужий лист', t.slice(0, 90));
await go('2314-100'); await right(); const T0 = R['trv.list']; R['trv.list'] = { ok: false, error: 'немає зв’язку' }; await page.click('#trvRefresh'); await page.waitForSelector('[data-retry]:visible', { timeout: 15000 }); R['trv.list'] = T0; await page.locator('[data-retry]:visible').click(); t = await right(); ok(/2314-100/.test(t), 'збій → «Спробувати ще» — той самий рейс', t.slice(0, 90));
await go('1909-100'); await right(); const X0 = R['trv.list'].exits; R['trv.list'].exits = JSON.parse(JSON.stringify(FX.roles['бухгалтер']['trv.list'].exits)); await page.click('#trvRefresh'); t = await right(); ok(/BC1909AI/.test(t), '«Оновити» лишає той самий лист, з яким прийшли', t.slice(0, 90)); R['trv.list'].exits = X0; await page.locator('[data-nav="trv"]:visible').first().click(); await page.waitForTimeout(700);
// збій і порожньо
const reopen = async () => { await page.locator('[data-nav="home"]:visible').first().click(); await page.waitForTimeout(300); await page.locator('[data-nav="sheet:Заявки"]:visible').first().click(); await page.waitForTimeout(1200); };
const Z = R['list:Заявки'], keep = [Z.trv, Z.trvN]; Z.trv = null; Z.trvN = null; await reopen(); t = await page.textContent('#count'); ok(/листів не завантажився/.test(t) && !/Потребують маршрутного/.test(t), 'збій читання листів — кажемо про це, без нуля', t);
[Z.trv, Z.trvN] = keep; await reopen(); await page.click('[data-zanotrv]'); await page.waitForTimeout(300); t = await page.textContent('#count') + await page.textContent('#table'); ok(/2 рейси потребують маршрутного листа: 1 не внесено, 1 чернетка/.test(t) && await page.locator('[data-zatrip]').count() === 2, 'фільтр — не внесені й чернетки', t.slice(0, 120));
Z.trv = { '1909-100': Z.trv['1909-100'] }; Z.trvN = { none: 0, draft: 0 }; await reopen(); t = await page.textContent('#table'); if (!(await page.locator('[data-zanotrv]').count())) ok(!/ще немає/.test(t), 'усе оформлено — кнопки фільтра немає', t.slice(0, 120)); else ok(/вже в оформлених/.test(t), 'усе оформлено — так і написано', t.slice(0, 120));
R['trv.list'].exits.push(...FX.roles['бухгалтер']['trv.list'].exits.filter(x => x.id === 'TV1').map(x => JSON.parse(JSON.stringify(x)))); slow = 1500; if (await page.locator('[data-zanotrv][aria-pressed="true"]').count()) await page.click('[data-zanotrv]'); await go('1909-100'); t = await right(300); ok(/Перевіряю/.test(t), 'листа ще немає в копії — «Перевіряю…», а не «давній»', t.slice(0, 90)); t = await right(1800); ok(/BC1909AI/.test(t), '…і відкриває його після відповіді', t.slice(0, 90)); slow = 0;
ok(!E.length, 'без помилок JS', E);
await browser.close(); srv.close(); process.exit(bad ? 1 : 0);
