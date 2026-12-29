#!/usr/bin/env node
// Перевірка екранів сайту: кожна роль × кожен розділ меню × ширина × тема.
// Падає (код 1), якщо: сторінка гортається вбік; елемент виходить за межі своєї картки; контраст тексту < 3.
// Падає також, якщо офісна головна (від 1200 × 600) гортається вниз. Попереджає: контраст < 4,5.
// 15.12: падає лише на НОВИХ вадах — відомі лежать у harness/known-defects.json (оновити: KNOWN=update). Зіпсований fixtures.json — падіння (код 2).
// Знімки й звіт — у harness/out/ (не комітиться: там можуть бути справжні дані).
//
// Запуск (див. harness/README.md):
//   LCORP_CODES='логіст=1234567890,керівник=...' node harness/screens.mjs
// Необов'язково: SITE=http://localhost:8080 (за замовчуванням сайт піднімається з цієї папки),
//   STAGE=test|off (за замовчуванням test), ONLY=home,board (лише ці розділи), WIDTHS=390,1440, THEMES=dark
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

// 09.12 (фінансист): при виході фінансові дані стираються з пристрою. Коментар посеред рядка в logout() якось уже «з'їв» половину очищення —
// тож перевіряємо сам текст: кожне стирання стоїть у коді, а не після «//».
{
  const src = await readFile(join(root, 'app.js'), 'utf8');
  const code = src.split('\n').map(l => { const i = l.indexOf('//'); return i < 0 ? l : l.slice(0, i); }).join('\n');
  const miss = ["store.del('boss2_' + lg)", "store.del('k3_' + lg)", "store.del('l2_' + lg)", "store.del('homeL_' + lg)", "store.del('calcHist')", "boss2 = null", "board = null", "store.del('panel_' + lg)", "store.del('buh_' + lg)", "debts = null", "inv = null", "c2 = null", "pay = null", "bz = null", "trv = null", "ex = null", "bk = null", "cMktR = null", "calcInit = null"].filter(x => !code.includes(x));
  if (miss.length) { console.error('❌ logout(): не виконується стирання — ' + miss.join(', ')); process.exit(1); }
}
// 11.12 (оцінка кабінетів): кожен фільтр Дошки, на який веде кнопка (data-lact, openBoardF), є в BF — інакше Дошка мовчки показує всі машини
{
  const src = await readFile(join(root, 'app.js'), 'utf8'), i = src.indexOf('const BF = {'), blk = src.slice(i, src.indexOf('] };', i) + 4);
  const keys = new Set([...blk.matchAll(/(?:^|[\s,{])([a-z]\w*): \[/g)].map(m => m[1]).concat([...src.matchAll(/\bBF\.([a-z]\w*) = \[/g)].map(m => m[1])));   // і ті, що дописуються пізніше (BF.rmpd = …)
  const want = new Set([...src.matchAll(/data-lact="([a-z]+)"/g), ...src.matchAll(/openBoardF\('([a-z]+)'/g)].map(m => m[1]).filter(k => k !== 'dups'));
  const miss = [...want].filter(k => !keys.has(k));
  if (i < 0 || miss.length) { console.error('❌ фільтри Дошки без опису в BF: ' + (miss.join(', ') || 'не знайдено BF')); process.exit(1); }
}
const out = join(root, 'harness', 'out');
const SIZES = { 390: 844, 1280: 600, 1440: 790, 1441: 1000, 1536: 730, 1920: 950 };   // 1441 — це 1440×1000: високе вікно, де вмісту менше за екран (10.12, сірі зони)
const widths = (process.env.WIDTHS || Object.keys(SIZES).join(',')).split(',').map(Number);
const themes = (process.env.THEMES || 'light,dark').split(',');
const only = process.env.ONLY ? process.env.ONLY.split(',') : null;
const stage = process.env.STAGE || 'test';
const REDACT = !!process.env.REDACT && !(!(process.env.LCORP_CODES || '').trim() && process.env.MOCK !== '0');   // на штучних даних приховувати нічого   // у GitHub: без тексту з екрана і без знімків (репозиторій публічний)
const codes = (process.env.LCORP_CODES || '').split(',').map(s => s.trim()).filter(Boolean).map(s => s.split('='));
// Без кодів — штучний сервер: відповіді з harness/fixtures.json (їх рахує справжній код сервера на вигаданих даних,
// lcorp-server/tools/fake-server.js). Справжніх даних немає — тому знімки можна робити й у GitHub.
const MOCK = !codes.length && process.env.MOCK !== '0';
let FX = null;
const GHA = !!process.env.GITHUB_ACTIONS;
const ghEsc = s => String(s).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
// 15.12: зіпсовані відповіді — це вада, а не привід тихо перевірити лише вхід (так пройшов зеленим коміт із позначками конфлікту)
async function fatal(msg) {
  console.error('❌ ' + msg);
  if (GHA) console.log('::error title=Перевірка екранів не запустилась::' + ghEsc(msg));
  await mkdir(out, { recursive: true });
  await writeFile(join(out, 'report.md'), '# Перевірка екранів\n\n**Підсумок:** ❌ ' + msg + '\n');
  process.exit(2);
}
if (MOCK) {
  let txt = null;
  try { txt = await readFile(join(root, 'harness', 'fixtures.json'), 'utf8'); }
  catch (e) {
    if (process.env.CI) await fatal('Немає harness/fixtures.json — без нього перевіряється лише екран входу. Поверніть файл (node tools/fake-server.js у lcorp-server).');
    console.error('Немає harness/fixtures.json — перевіряю лише екран входу');
  }
  if (txt !== null) {
    const m = txt.split('\n').findIndex(l => /^(<{7}|>{7})( |$)/.test(l));
    if (m >= 0) await fatal('harness/fixtures.json містить позначки конфлікту злиття (рядок ' + (m + 1) + '). Перегенеруйте: node tools/fake-server.js > ../app/harness/fixtures.json');
    try { FX = JSON.parse(txt); } catch (e) { await fatal('harness/fixtures.json зіпсований — не розбирається як JSON: ' + e.message); }
    if (!FX || typeof FX.roles !== 'object' || !Object.keys(FX.roles).length) await fatal('harness/fixtures.json без ролей (немає FX.roles) — перевіряти нема чого.');
  }
}
// 15.12: відомі вади — список винятків harness/known-defects.json. Злиття блокують лише НОВІ вади:
// новий вид вади на екрані (роль × розділ × ширина × тема), якого немає у списку. Лише на штучному сервері (дані сталі).
// Оновити список після виправлень: KNOWN=update node harness/screens.mjs (переписує записи перевірених екранів).
const KNOWN_FILE = join(root, 'harness', 'known-defects.json');
const KNOWN_MODE = process.env.KNOWN || '';   // '' — звіряти; 'update' — переписати список; 'off' — без списку (усі вади блокують)
let KNOWN = {};
if (FX && KNOWN_MODE !== 'off') {
  let txt = null;
  try { txt = await readFile(KNOWN_FILE, 'utf8'); } catch (e) { if (KNOWN_MODE !== 'update') console.error('Немає harness/known-defects.json — усі вади вважаються новими'); }
  if (txt !== null) { try { KNOWN = JSON.parse(txt).defects || {}; } catch (e) { await fatal('harness/known-defects.json зіпсований — не розбирається як JSON: ' + e.message); } }
}
const KINDS = { hscroll: 'гортається вбік', overflow: 'за межами картки', contrast: 'контраст < 3', js: 'помилки JS', stuck: 'висить завантаження', raw: 'сира помилка на екрані', homescroll: 'головна гортається вниз', voids: 'пустоти', open: 'не відкрився' };
const kindsOf = r => [r.hScroll > 0 && 'hscroll', r.overflow?.length && 'overflow', r.low?.length && 'contrast', r.errors?.length && 'js', r.stuck && 'stuck', r.raw && 'raw', r.homeScroll && 'homescroll', r.voids?.length && 'voids'].filter(Boolean);
const keyOf = r => [r.role, r.sec, r.w, r.theme].join('|') + QTAG + (VIEWAS ? '|viewas' : '');
// QUERY=home=v2 — відкрити сайт з параметром (нова головна логіста); до назв знімків додається суфікс
const QUERY = process.env.QUERY || '', QTAG = QUERY ? '_' + QUERY.replace(/[^\p{L}\d]+/gu, '') : '';
const VIEWAS = !!process.env.VIEWAS;   // 15.12: перевірка «Подивитися як…» (кнопки змін видно, смуга вгорі вміщається)
const ONLY_ROLES = process.env.ROLES ? process.env.ROLES.split(',') : null;
async function mockRoute(ctx, role) {
  const R = FX.roles[role], miss = new Set();
  const answer = d => {
    if (d.action === 'login.code' || d.action === 'me') return Object.assign({ token: 'mock' }, R.me, VIEWAS && R.me.me ? { me: Object.assign({}, R.me.me, { viewAs: true, name: 'Власниця як ' + role }) } : {});   // VIEWAS=1 — «Подивитися як…»
    if (d.action === 'batch') return { ok: true, results: (d.calls || []).map(c => answer(c)) };
    if (d.action === 'list' && d.filter && R['list1:' + d.sheet + ':' + d.filter['Рейс ID']]) return R['list1:' + d.sheet + ':' + d.filter['Рейс ID']];   // 21.12: картка рейсу
    const key = d.action === 'list' ? 'list:' + d.sheet : d.action === 'unit' ? 'unit:' + (d.kind || 'truck') : d.action;
    if (R[key]) return R[key];
    miss.add(key); return d.action === 'list' ? { ok: true, rows: [] } : { ok: true };
  };
  await ctx.route(/script\.google\.com/, route => { let d = {}; try { d = JSON.parse(route.request().postData() || '{}'); } catch (e) {}
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(answer(d)) }); });
  return miss;
}

// --- маленький статичний сервер, щоб перевіряти саме цю версію коду, а не викладену
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
function serve() {
  return new Promise(res => {
    const s = createServer(async (q, r) => {
      const p = decodeURIComponent(q.url.split('?')[0]);
      try { const b = await readFile(join(root, p === '/' ? 'index.html' : p.slice(1))); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'text/html' }); r.end(b); }
      catch { r.writeHead(404); r.end(); }
    }).listen(0, '127.0.0.1', () => res({ url: 'http://127.0.0.1:' + s.address().port, close: () => s.close() }));
  });
}

// сторінка машини, причепа, водія, клієнта — як із посилання (data-hsgo)
const openUnit = ([kind, id]) => { const b = document.createElement('button'); b.dataset.hsgo = kind; b.dataset.hsid = id; document.querySelector('main').appendChild(b); b.click(); b.remove(); };
// --- перевірки, що виконуються в сторінці
function audit(redact) {
  const res = { hScroll: 0, vScroll: false, overflow: [], contrast: [], voids: [] };
  const de = document.documentElement;
  res.hScroll = Math.max(0, de.scrollWidth - de.clientWidth);
  res.vScroll = de.scrollHeight > de.clientHeight + 2;
  // 10.12: «без пустот» (вимога власниці №1) на головній керівника, коли нічого не розгорнуто: картки ряду однакової висоти, без щілин між блоками, без сірого під головною
  const k3 = document.getElementById('k3');
  if (k3 && innerWidth >= 1200 && !k3.classList.contains('l2-open') && k3.offsetParent) {
    const kids = el => [...el.children].filter(e => e.offsetHeight > 0 && getComputedStyle(e).display !== 'none');
    const top = k3.querySelector('.k3-top');
    if (top) { const hs = kids(top).map(e => e.getBoundingClientRect().height); if (hs.length > 1 && Math.max(...hs) - Math.min(...hs) > 8) res.voids.push('картки верхнього ряду різної висоти (' + Math.round(Math.max(...hs) - Math.min(...hs)) + ' px)'); }
    const ks = kids(k3);
    for (let i = 1; i < ks.length; i++) { const g = ks[i].getBoundingClientRect().top - ks[i - 1].getBoundingClientRect().bottom; if (g > 14) res.voids.push('щілина ' + Math.round(g) + ' px між блоками'); }
    const last = ks[ks.length - 1]; if (last && !res.vScroll) { const g = innerHeight - last.getBoundingClientRect().bottom; if (g > 24) res.voids.push('під головною пусто ' + Math.round(g) + ' px'); }
  }
  const vis = el => { const s = getComputedStyle(el); return s.display !== 'none' && s.visibility !== 'hidden' && +s.opacity > 0.05 && el.getClientRects().length; };
  const name = el => (el.id ? '#' + el.id : el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : '')) + (redact ? '' : ' «' + (el.textContent || '').trim().slice(0, 40) + '»');
  // елементи за межами картки (картка = .card, .w, section.card; беремо найближчий предок-картку)
  const cards = [...document.querySelectorAll('.card, [class*="card"], .w')].filter(vis);
  for (const c of cards) {
    const cs = getComputedStyle(c);
    if (/(auto|scroll)/.test(cs.overflowX)) continue;   // картка сама гортається — не вада
    const cr = c.getBoundingClientRect();
    for (const el of c.querySelectorAll('*')) {
      if (!vis(el) || el.closest('[hidden]')) continue;
      if (el.closest('.card, [class*="card"], .w') !== c) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) continue;
      const over = Math.round(Math.max(r.right - cr.right, cr.left - r.left));
      if (over > 2) { res.overflow.push({ el: name(el), card: name(c), px: over }); break; }
    }
  }
  // контраст тексту
  const rgb = s => { const m = s.match(/[\d.]+/g); const v = m ? m.map(Number) : [0, 0, 0, 0]; return /^color\(srgb/.test(s) ? v.map((x, i) => i < 3 ? x * 255 : x) : v; };   // color-mix() браузер віддає як color(srgb 0…1)
  const lum = ([r, g, b]) => { const f = v => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const bgOf = el => { for (let e = el; e; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if ((c[3] ?? 1) > 0.5) return c; if (getComputedStyle(e).backgroundImage !== 'none') return null; } return [255, 255, 255, 1]; };
  const seen = new Set();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const t = walker.currentNode; const el = t.parentElement;
    if (!t.textContent.trim() || !el || seen.has(el) || !vis(el) || el.closest('[hidden],[aria-hidden="true"],svg')) continue;
    seen.add(el);
    const s = getComputedStyle(el); const fg = rgb(s.color); const bg = bgOf(el);
    if (!bg || (fg[3] ?? 1) < 0.3) continue;
    const a = fg[3] ?? 1; const mix = fg.slice(0, 3).map((v, i) => v * a + bg[i] * (1 - a));
    const L1 = lum(mix), L2 = lum(bg); const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
    if (ratio < 4.5) res.contrast.push({ el: name(el), ratio: Math.round(ratio * 100) / 100 });
  }
  return res;
}

async function login(page, base, code) {
  await page.goto(base + (MOCK ? '/' + (QUERY ? '?' + QUERY : '') : '/?stage=' + stage + (QUERY ? '&' + QUERY : '')), { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#code', { state: 'visible', timeout: 20000 });
  await page.fill('#code', code);
  await page.press('#code', 'Enter');
  await page.waitForFunction(() => !!document.body.dataset.role, null, { timeout: 60000 });   // вхід завершено (на телефоні меню сховане — не чекаємо його)
}

async function settle(page) {
  await page.waitForLoadState('networkidle', { timeout: MOCK ? 3000 : 30000 }).catch(() => {});   // сайт сам періодично оновлює дані — повної тиші може не бути
  await page.waitForTimeout(MOCK ? 1200 : 800);
}

const main = async () => {
  await mkdir(out, { recursive: true });
  const srv = process.env.SITE ? { url: process.env.SITE, close() {} } : await serve();
  const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const rows = []; let fails = 0;
  const roles = codes.length ? codes : FX ? Object.keys(FX.roles).filter(r => !ONLY_ROLES || ONLY_ROLES.includes(r)).map(r => [r, r === 'водій' ? '123456' : '1234567890']) : [['без входу', '']];
  for (const [role, code] of roles) {
    for (const theme of themes) {
      for (const w of widths) {
        const ctx = await browser.newContext({ viewport: { width: w, height: SIZES[w] || 800 }, serviceWorkers: 'block' });
        await ctx.addInitScript(t => { try { localStorage.setItem('theme', t); } catch (e) {} }, theme);
        if (process.env.LS) await ctx.addInitScript(j => { try { const o = JSON.parse(j); Object.keys(o).forEach(k => localStorage.setItem(k, o[k])); } catch (e) {} }, process.env.LS);   // LS='{"bFilter":"trip"}' — стан фільтрів для знімка
        const miss = FX && !codes.length && code ? await mockRoute(ctx, role) : null;
        // разові підказки («Розділи в меню», вступні картки, «Що нового») не закривають екран на знімках
        await ctx.addInitScript(r => { try { localStorage.setItem('navhint_v47', '1'); ['tour1_', 'tour2_'].forEach(p => localStorage.setItem(p + r, '1'));
          const orig = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return /^news/i.test(k) ? '1' : orig.call(this, k); }; } catch (e) {} }, role);
        const page = await ctx.newPage();
        const errors = []; page.on('pageerror', e => errors.push(e.message));
        try {
          let sections = ['login'];
          if (code) {
            await login(page, srv.url, code);
            sections = await page.$$eval('#nav [data-nav], #navRail [data-nav]', as => [...new Set(as.map(a => a.dataset.nav))]);
            if (['адмін', 'керівник', 'логіст'].includes(role) && sections.includes('park')) sections.push('docs');   // «Документи парку»: у меню пункту немає, але це окремий екран
            if (!sections.includes('home')) sections.unshift('home');
          } else {
            await page.goto(srv.url + '/?stage=' + stage, { waitUntil: 'domcontentloaded' });
          }
          if (FX && FX.roles[role] && FX.roles[role]['driver.card'] && !codes.length) sections.push('dcard');   // З-099: картка водія — не пункт меню, відкриваємо як із посилання
          if (FX && FX.roles[role] && !codes.length) sections.push(...['truck', 'trailer', 'client'].filter(k => FX.roles[role]['unit:' + k]).map(k => 'unit-' + k));   // З-135: сторінки машини, причепа, клієнта
          if (FX && FX.roles[role] && FX.roles[role]['old.trips'] && !codes.length) sections.push('old');   // З-145: рейси минулих років
          if (only) sections = sections.filter(s => only.includes(s));
          for (const sec of sections) {
            if (/^unit-/.test(sec)) { const k = sec.slice(5); await page.evaluate(openUnit, [k, FX.roles[role]['unit:' + k].id]); await page.waitForSelector('#unit .hx-t', { timeout: 8000 }).catch(() => {}); }
            else if (sec === 'old') { await page.evaluate(() => { const b = document.createElement('button'); b.dataset.odopen = ''; document.body.appendChild(b); b.click(); b.remove(); }); await page.waitForSelector('#old .hx-t', { timeout: 8000 }).catch(() => {}); }
            else if (sec === 'dcard') { await page.evaluate(openUnit, ['driver', FX.roles[role]['driver.card'].id]);
              const more = await page.waitForSelector('#dcBody .hx-t', { timeout: 8000 }).then(() => page.$('#dcBody [data-dc="open"]')); if (more) await more.click(); }
            else if (code) { await page.evaluate(id => { location.hash = '#' + id; }, sec); }
            await settle(page);
            // 08.12: вкладка не має висіти на «Завантаження…» і не має показувати людині сиру помилку програміста
            const visTxt = () => page.evaluate(() => { const v = document.querySelector('main') || document.body; return [...v.querySelectorAll('*')].filter(e => e.children.length === 0 && e.offsetParent !== null).map(e => e.textContent.trim()).filter(Boolean).join('\n'); });
            let txt = await visTxt(), t0 = Date.now();
            const LOAD = /^(Завантаж|Збираю|Завантажую)[^\n]{0,40}…$/m;
            while (LOAD.test(txt) && Date.now() - t0 < 5000) { await page.waitForTimeout(500); txt = await visTxt(); }
            const stuck = LOAD.test(txt) ? (txt.match(LOAD) || [''])[0] : '';
            const raw = (txt.match(/[^\n]*(Cannot read|is not a function|is not defined|undefined \(reading|TypeError|Invalid time value|NaN)[^\n]*/) || [''])[0].slice(0, 90);
            const a = await page.evaluate(audit, REDACT);
            a.stuck = stuck; a.raw = raw;
            const file = [role, sec, w, theme].join('_').replace(/[^\p{L}\d_-]/gu, '') + QTAG + '.png';
            if (!REDACT) await page.screenshot({ path: join(out, file), fullPage: true });
            const low = a.contrast.filter(c => c.ratio < 3);
            const homeScroll = sec === 'home' && w >= 1200 && a.vScroll && role !== 'водій';   // 09.12: вимога власниці №2 «головна — на один екран» — вада, а не попередження
            const voids = sec === 'home' && (a.voids || []).length > 0;   // 10.12: пустоти на головній керівника — вада
            const fail = a.hScroll > 0 || a.overflow.length > 0 || low.length > 0 || errors.length > 0 || !!a.stuck || !!a.raw || homeScroll || voids;
            if (fail) fails++;
            rows.push({ role, sec, w, theme, file, ...a, low, errors: [...errors], fail, miss: miss ? [...miss] : [],
              homeScroll });   // водій працює з телефона — правило «один екран» для офісних головних
            errors.length = 0;
          }
        } catch (e) {
          fails++; rows.push({ role, sec: '—', w, theme, fail: true, errors: ['Не вдалося відкрити: ' + e.message.split('\n')[0]], overflow: [], contrast: [], low: [] });
        }
        await ctx.close();
      }
    }
  }
  await browser.close(); srv.close();

  // 15.12: звірка зі списком відомих вад — блокують лише нові
  const useKnown = !!FX && !codes.length && KNOWN_MODE !== 'off';
  let known = 0; const fixed = [];
  fails = 0;
  for (const r of rows) {
    r.kinds = !r.fail ? [] : r.sec === '—' ? ['open'] : kindsOf(r);
    if (r.fail && !r.kinds.length) r.kinds = ['open'];
    const k = KNOWN[keyOf(r)] || [];
    r.newKinds = useKnown && KNOWN_MODE !== 'update' ? r.kinds.filter(x => !k.includes(x)) : r.kinds;
    r.known = r.kinds.length > 0 && !r.newKinds.length;
    if (r.newKinds.length) fails++; else if (r.known) known++;
    if (useKnown) { const gone = k.filter(x => !r.kinds.includes(x)); if (gone.length) fixed.push(keyOf(r) + ': ' + gone.map(x => KINDS[x] || x).join(', ')); }
  }
  if (useKnown && KNOWN_MODE === 'update') {
    const next = Object.assign({}, KNOWN);
    for (const r of rows) { const key = keyOf(r); if (r.kinds.length) next[key] = r.kinds; else delete next[key]; }
    const sorted = Object.fromEntries(Object.keys(next).sort().map(k => [k, next[k]]));
    await writeFile(KNOWN_FILE, JSON.stringify({ note: 'Відомі вади екранів на штучному сервері (роль|розділ|ширина|тема → види вад). Злиття блокують лише вади, яких тут немає. Виправили — приберіть рядок або KNOWN=update node harness/screens.mjs. Нові записи сюди — лише свідомо, з поясненням у PR.', kinds: KINDS, defects: sorted }, null, 1) + '\n');
    console.log('Список відомих вад оновлено: ' + Object.keys(sorted).length + ' екранів · harness/known-defects.json');
    fails = 0; known = 0;
    for (const r of rows) { r.newKinds = []; r.known = r.kinds.length > 0; if (r.known) known++; }
  }

  // звіт
  const L = ['# Перевірка екранів · ' + new Date().toISOString().slice(0, 16).replace('T', ' '), '',
    'Сервер: ' + (MOCK && FX ? 'штучний (вигадані дані, ' + FX.today + ')' : stage === 'test' ? 'тестовий' : 'робочий') + ' · ролі: ' + roles.map(r => r[0]).join(', ') + ' · ширини: ' + widths.join(', ') + ' · теми: ' + themes.join(', '), '',
    '**Підсумок:** ' + (fails ? '❌ нових вад: ' + fails + ' з ' + rows.length : '✅ нових вад не знайдено (перевірено: ' + rows.length + ')')
      + (known ? ' · 🟡 відомих (у списку винятків harness/known-defects.json): ' + known : '')
      + (fixed.length ? ' · 🟢 виправлено, можна прибрати зі списку: ' + fixed.length : ''), '',
    ...(fixed.length ? ['<details><summary>Виправлені відомі вади (приберіть зі списку)</summary>', '', ...fixed.map(f => '- ' + f), '', '</details>', ''] : []),
    '| Роль | Розділ | Ширина | Тема | Стан | Що не так |', '|---|---|---|---|---|---|'];
  for (const r of rows) {
    const what = [];
    if (r.hScroll) what.push('гортається вбік на ' + r.hScroll + ' px');
    if (r.overflow?.length) what.push('за межами картки: ' + r.overflow.slice(0, 3).map(o => o.el + ' (+' + o.px + ' px)').join('; ') + (r.overflow.length > 3 ? ' і ще ' + (r.overflow.length - 3) : ''));
    if (r.low?.length) what.push('контраст < 3: ' + r.low.slice(0, 3).map(c => c.el + ' ' + c.ratio).join('; ') + (r.low.length > 3 ? ' і ще ' + (r.low.length - 3) : ''));
    const warn = (r.contrast?.length || 0) - (r.low?.length || 0);
    if (warn > 0) what.push('⚠ контраст 3–4,5: ' + warn + ' місць');
    if (r.homeScroll) what.push('головна гортається вниз (має бути один екран)');
    if (r.voids && r.voids.length) what.push('пустоти: ' + r.voids.join('; '));
    if (r.stuck) what.push('висить «' + r.stuck + '» довше 5 с');
    if (r.raw) what.push('сира помилка на екрані: «' + r.raw + '»');
    if (r.errors?.length) what.push('помилки JS: ' + r.errors.slice(0, 2).join('; '));
    if (r.miss?.length) what.push('ℹ немає штучної відповіді: ' + r.miss.join(', '));
    if (r.newKinds?.length && r.known === false && r.newKinds.length < r.kinds.length) what.unshift('НОВЕ: ' + r.newKinds.map(x => KINDS[x] || x).join(', '));
    L.push('| ' + [r.role, r.sec, r.w, r.theme, r.newKinds?.length ? '❌' : r.known ? '🟡 відома' : (what.length ? '⚠' : '✅'), what.join(' · ').replace(/\|/g, '/') || '—'].join(' | ') + ' |');
  }
  await writeFile(join(out, 'report.md'), L.join('\n') + '\n');
  await writeFile(join(out, 'report.json'), JSON.stringify(rows, null, 1));
  console.log(L.slice(0, 5).join('\n'));
  const fresh = rows.filter(r => r.newKinds?.length);
  if (fresh.length) {
    console.error('Нові вади (їх немає в harness/known-defects.json):\n' + fresh.map(r => '  ' + keyOf(r) + ' — ' + r.newKinds.map(x => KINDS[x] || x).join(', ')).join('\n'));
    // одна загальна позначка з повним списком (GitHub показує лише 10 позначок на крок) + перші окремо
    if (GHA) {
      console.log('::error title=Нові вади екранів (' + fresh.length + ')::' + ghEsc(fresh.map(r => keyOf(r) + ' — ' + r.newKinds.join(',')).join('\n')));
      for (const r of fresh.slice(0, 8)) console.log('::error title=Нова вада: ' + ghEsc(keyOf(r)) + '::' + ghEsc(r.newKinds.map(x => KINDS[x] || x).join(', ')));
    }
  }
  console.log('Звіт: harness/out/report.md · знімки: harness/out/*.png');
  process.exit(fails ? 1 : 0);
};
main().catch(e => { console.error(e); process.exit(2); });
