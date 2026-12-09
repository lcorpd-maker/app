/* Л-КОРП — оболонка програми (етап 2): вхід, кабінет ролі, перегляд даних, видача кодів. */
(() => {
  const CFG = window.APP_CONFIG || {};
  const $ = id => document.getElementById(id);
  const store = {
    get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} },
    del: k => { try { localStorage.removeItem(k); } catch (e) {} }
  };
  let me = null, sheets = [], current = null;

  /* ── Розділи кабінету за ролями. sheet — аркуш бази; soon — етап, коли з'явиться повноцінний екран. ── */
  const T = (title, hint, sheet, soon) => ({ title, hint, sheet, soon });
  const TILES = {
    'адмін': [{ title: 'Дошка машин', hint: 'де кожна машина зараз', action: 'board' }, { title: 'Калькулятор', hint: 'чи вигідна заявка', action: 'calc' }, { title: 'Витрати водіїв', hint: 'чеки, перевірка', action: 'exp' }, { title: 'Здоров\'я програми', hint: 'збої, швидкість, нічні роботи', action: 'health' }, T('Рейси', 'усі машини', 'Рейси'), T('Кругорейси', '', 'Кругорейси'), T('Заявки', 'актуальні', 'Заявки'),
      T('Рухи коштів', 'аванси, витрати', 'Рухи коштів'), T('Нарахування', 'зарплата за рейси', 'Нарахування'),
      T('Клієнти', '', 'Клієнти'), T('Авто', '', 'Авто'), T('Працівники', '', 'Працівники'),
      { title: 'Документи', hint: 'що спливає', action: 'docs' }, { title: 'Боржники', hint: 'без позначки оплати', action: 'debts' }, { title: 'До виставлення', hint: 'рахунки для BAS', action: 'inv' }, { title: 'Проблеми водіїв', hint: 'історія й відповіді', action: 'probs' }, T('Користувачі', 'хто має доступ', 'Користувачі'),
      T('Журнал змін', 'хто що змінив', 'Журнал змін'), { title: 'Видати код', hint: 'вхід для водія', action: 'codes' }, { title: 'Сповіщення на телефон', hint: 'проблеми водіїв одразу', action: 'push' }],
    'керівник': [{ title: 'Дошка машин', hint: 'де кожна машина зараз', action: 'board' }, { title: 'Калькулятор', hint: 'чи вигідна заявка', action: 'calc' }, { title: 'Витрати водіїв', hint: 'чеки, перевірка', action: 'exp' }, { title: 'Здоров\'я програми', hint: 'збої, швидкість, нічні роботи', action: 'health' }, T('Рейси', 'усі машини', 'Рейси'), T('Кругорейси', '', 'Кругорейси'), T('Нарахування', 'зарплата', 'Нарахування'),
      T('Виплати й доплати', '', 'Виплати й доплати'), T('Рухи коштів', '', 'Рухи коштів'), T('Клієнти', '', 'Клієнти'),
      { title: 'Документи', hint: 'що спливає', action: 'docs' }, { title: 'Боржники', hint: 'без позначки оплати', action: 'debts' }, { title: 'До виставлення', hint: 'рахунки для BAS', action: 'inv' }, { title: 'Проблеми водіїв', hint: 'історія й відповіді', action: 'probs' }, T('Журнал змін', '', 'Журнал змін'), { title: 'Видати код', hint: 'вхід для водія', action: 'codes' }, { title: 'Сповіщення на телефон', hint: 'проблеми водіїв одразу', action: 'push' }],
    'логіст': [{ title: 'Дошка машин', hint: 'де кожна машина зараз', action: 'board' }, { title: 'Калькулятор', hint: 'чи вигідна заявка', action: 'calc' }, { title: 'Витрати водіїв', hint: 'чеки, перевірка', action: 'exp' }, T('Рейси', 'усі машини', 'Рейси'), T('Заявки', 'актуальні', 'Заявки'), T('Кругорейси', '', 'Кругорейси'),
      T('Клієнти', '', 'Клієнти'), T('Водій на авто', 'хто на якій машині', 'Водій на авто'), T('Відстані', '', 'Відстані'), { title: 'Документи', hint: 'що спливає', action: 'docs' }, { title: 'Боржники', hint: 'без позначки оплати', action: 'debts' }, { title: 'Проблеми водіїв', hint: 'історія й відповіді', action: 'probs' }, { title: 'Сповіщення на телефон', hint: 'проблеми водіїв одразу', action: 'push' }],
    'бухгалтер': [{ title: 'Витрати водіїв', hint: 'чеки, перевірка', action: 'exp' }, { title: 'Боржники', hint: 'хто не оплатив', action: 'debts' }, { title: 'До виставлення', hint: 'рахунки для BAS', action: 'inv' }, T('Рейси', 'оплати клієнтів', 'Рейси'), T('Рухи коштів', '', 'Рухи коштів'), T('Виплати й доплати', '', 'Виплати й доплати'),
      T('Готівка від клієнтів', '', 'Готівка від клієнтів'), T('Клієнти', '', 'Клієнти')],
    'механік': [{ title: 'Дошка машин', hint: 'машини, документи, GPS', action: 'board' }, T('Авто', '', 'Авто'), T('Причепи', '', 'Причепи'), { title: 'Документи', hint: 'що спливає', action: 'docs' },
      T('Спідометр і пальне', '', 'Спідометр і пальне')],
    'водій': [{ title: 'Моя машина', hint: 'прийняти / здати · моя робота', action: 'truck' }, { title: 'Мої рейси', hint: 'історія · скільки нараховано', action: 'mytrips' }, { title: 'Гроші', hint: 'витрата, обмін, від клієнта', action: 'exp' },
      { title: 'Моя зарплата', hint: 'нараховано · виплати · до виплати', action: 'mypay' }]
  };
  const HINT = {
    'адмін': 'Повний доступ. Таблиці поки лише для перегляду — змінювати їх можна буде згодом.',
    'керівник': 'Дошка, калькулятор і документи працюють. Таблиці поки лише для перегляду.',
    'логіст': 'Машини зараз — головне. Кроки від водіїв видно в списку машин і в картці рейсу.',
    'бухгалтер': 'Зробити: нагадування про строки, рейси без рахунку і картка для рахунку. Пошук угорі знайде будь-який рейс.',
    'механік': 'Дошка машин і документи працюють. Облік ремонтів і ТО з\'явиться згодом.',
    'водій': 'Почніть з «Моя машина»: відмітьте, яку машину ви прийняли. Тут же ваші рейси, витрати й зарплата.'
  };

  /* ── Сервер ── */
  const perfQ = [];
  // скільки чекати відповіді (ADR-019, Водій.md §9): довше — вважаємо, що зв'язку немає, і запис лишається в черзі на телефоні
  const WAIT = { 'home.v2': 45000, 'home.boss3': 45000, 'np.recipients': 150000, 'np.import': 90000, 'expense.add': 45000, 'tripdoc.add': 45000, 'rmpd.file': 60000, 'report.submit': 30000, 'login.code': 30000, 'login.google': 30000, 'batch': 25000 };
  /* «Подивитися як…» (v48): лише читання; ті самі дії, що в білому списку сервера (VIEW.READ) */
  const VIEW_RO = ['trv.list', 'trv.cfg', 'np.info', 'np.city', 'np.wh', 'me', 'logout', 'batch', 'list', 'board', 'truck.state', 'trip.status', 'problems', 'tacho', 'inv', 'bas.status', 'panel', 'trip.journal', 'dups', 'health', 'expense', 'expense.photo',
    'tripdoc', 'tripdoc.photo', 'rmpd.file', 'debts', 'my.pay', 'report', 'tacho.odo', 'calc.init', 'calc', 'home.logist', 'home.v2', 'home.boss2', 'home.boss3', 'push.key', 'ech.prep', 'ech.workload', 'board.moves', 'park', 'park.file', 'trip.folder', 'home.extra'];
  function viewErr() { const e = new Error('Режим перегляду — зміни вимкнено. Щоб змінювати, поверніться до свого входу.'); e.code = 'viewonly'; return e; }
  /* 02.12 (швидкість): однакові запити на читання, надіслані одночасно, йдуть на сервер один раз.
     Головна керівника при відкритті питала «дошку», «панель» і «головну» по 2–3 рази — кожен зайвий запит це 2–8 с сервера. */
  const apiFly = {};
  function api(action, data = {}) {
    if (VIEW_RO.indexOf(action) < 0 || action === 'batch' || action === 'logout') return apiRaw(action, data);
    let k; try { k = action + '|' + JSON.stringify(data); } catch (e) { return apiRaw(action, data); }
    if (apiFly[k]) return apiFly[k].then(r => JSON.parse(JSON.stringify(r)));   // кожному — своя копія відповіді
    const p = apiRaw(action, data); apiFly[k] = p;
    const done = () => { if (apiFly[k] === p) delete apiFly[k]; }; p.then(done, done);
    return p;
  }
  async function apiRaw(action, data = {}) {
    if (me && me.viewAs && VIEW_RO.indexOf(action) < 0) { if (action === 'client.err') return { ok: true }; throw viewErr(); }
    if (!CFG.API_URL) throw new Error('Програму ще не підключено до сервера (немає API_URL у config.js)');
    // кожне «Зберегти» має свій opId: якщо зв'язок обірвався і запит повторено, сервер не створить дубль (ADR-038)
    const ONCE = action === 'save' || action === 'truck.take' || action === 'truck.give' || action === 'trip.status.add' || action === 'tacho.add' || action === 'tripdoc.add' || action === 'report.submit' || action === 'pay.ask';
    if (ONCE && !data.opId) data = { ...data, opId: newId() };
    const perf = perfQ.splice(0, 10), t0 = performance.now();
    const body = JSON.stringify({ action, token: store.get('token'), ...data, ...(perf.length ? { perf } : {}) });
    const send = () => { const ac = window.AbortController ? new AbortController() : null, tm = ac ? setTimeout(() => ac.abort(), WAIT[action] || 20000) : 0;
      return fetch(CFG.API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body, ...(ac ? { signal: ac.signal } : {}) }).finally(() => clearTimeout(tm)); };
    let res, lastErr;
    try { res = await send(); }
    catch (e) {
      lastErr = e;
      if (ONCE && e.name !== 'AbortError') { try { await new Promise(r => setTimeout(r, 1500)); res = await send(); } catch (e2) { res = null; lastErr = e2; } }   // повтор — той самий opId
      // З-025 (07.12): довга відповідь сервера — це не «немає зв'язку»: плашку офлайну показуємо лише коли мережі справді немає
      const slow = !!(lastErr && lastErr.name === 'AbortError') && navigator.onLine !== false;
      if (!res) { if (!slow) $('offline').hidden = false; const er = new Error(slow ? 'Сервер довго не відповідає (понад ' + Math.round((WAIT[action] || 20000) / 1000) + ' с). Спробуйте ще раз за хвилину.' : 'Немає зв\'язку з сервером'); er.net = true; er.timeout = !!(lastErr && lastErr.name === 'AbortError'); throw er; }
    }
    $('offline').hidden = true;
    let out;
    try { out = await res.json(); } catch (e) { const er = new Error('Сервер тимчасово не відповідає (' + res.status + ') — спробуємо ще'); er.code = 'server'; throw er; }   // HTML 500 від Google
    if (action !== 'login.code' && action !== 'login.google') perfQ.push({ a: action === 'batch' ? 'batch:' + (data.calls || []).map(c => c.action).join('+') : action, ms: Math.round(performance.now() - t0), at: Date.now() });
    if (!out.ok) {
      if (out.code === 'auth' && action !== 'login.code' && action !== 'login.google') { logout(true); }
      const err = new Error(out.error || 'Помилка'); err.code = out.code; err.current = out.current; err.twin = out.twin; throw err;
    }
    try { apiNorm(action, out); } catch (e) {}
    return out;
  }
  /* ── Помилки на телефоні → сервер («Здоров'я програми» → «Найчастіші помилки»), ADR-086. Не більше 5 за сеанс, лише після входу ── */
  let errSent = 0;
  /** Схоже на номер закордонного паспорта (FX123456) — у звіт про помилку не йде (v49.1). */
  const scrubPass = t => String(t == null ? '' : t).replace(/(^|[^A-Za-zА-Яа-яІіЇїЄєҐґ0-9])([A-Za-zА-ЯІЇЄ]{2})\s?(\d{6,9})(?!\d)/g, '$1[паспорт]')
    .replace(/(паспорт\S*|passport)(\s*[:№#-]?\s*)\d{9}(?!\d)/gi, '$1$2[паспорт]');   // як scrubPass_ на сервері (API.js)
  /* 08.12 (огляд вкладок): людина не бачить англійської помилки програміста — показуємо зрозумілий текст і «Спробувати ще», а саму помилку шлемо в «Здоров'я програми» */
  const TECH_ERR = /Cannot read|Cannot set|undefined|is not a function|is not defined|is not iterable|TypeError|ReferenceError|SyntaxError|Invalid time value|Unexpected token|Maximum call stack/;
  function errT(e) { const m = String((e && e.message) || e || ''); if ((e && (e instanceof TypeError || e instanceof ReferenceError || e instanceof SyntaxError || e instanceof RangeError)) || TECH_ERR.test(m)) { reportErr(m, e && e.stack, 'показано людині'); return 'Не вдалося показати ці дані — це збій програми, ми його вже бачимо. Спробуйте ще раз.'; } return m; }
  function errBox(e) { return '<p class="msg err-box">' + esc(errT(e)) + ' <button type="button" class="btn small" data-retry>Спробувати ще</button></p>'; }
  let lastNav = 'home';
  document.addEventListener('click', ev => { const b = ev.target.closest && ev.target.closest('[data-retry]'); if (!b) return; ev.preventDefault(); navGo(lastNav); });
  function reportErr(msg, stack, where) {
    try {
      msg = String(msg || ''); if (!me || errSent >= 5 || !navigator.onLine || !msg || /^Script error\.?$|ResizeObserver loop/i.test(msg)) return;
      errSent++;
      const scr = document.querySelector('main > section:not([hidden])');
      api('client.err', { msg: scrubPass(msg).slice(0, 300), stack: scrubPass(String(stack || '')).slice(0, 1200), where: (scr ? scr.id : '') + (where ? ' · ' + where : ''), ver: 'v51' }).catch(() => {});
    } catch (e) {}
  }
  window.addEventListener('error', e => reportErr(e.message, e.error && e.error.stack, e.filename ? String(e.filename).split('/').pop() + ':' + e.lineno : ''));
  window.addEventListener('unhandledrejection', e => { const r = e.reason || {}; if (r.net || r.code || r.name === 'AbortError') return; reportErr('Promise: ' + (r.message || r), r.stack); });

  /* ── Сховище телефона для черги й фото: IndexedDB (сотні МБ), а не localStorage (≈5 МБ — влазило лише ~20 фото). QA-1, UX-Б3 ── */
  const IDB = (() => {
    let dbp = null;
    const open = () => dbp || (dbp = new Promise((ok, bad) => {
      if (!window.indexedDB) return bad(new Error('no idb'));
      const r = indexedDB.open('lcorp', 1);
      r.onupgradeneeded = () => { const db = r.result; if (!db.objectStoreNames.contains('ob')) db.createObjectStore('ob', { keyPath: 'id' }); if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv'); };
      r.onsuccess = () => ok(r.result); r.onerror = () => bad(r.error || new Error('idb')); r.onblocked = () => bad(new Error('idb blocked'));
    }));
    const tx = (st, mode, fn) => open().then(db => new Promise((ok, bad) => {
      const t = db.transaction(st, mode), rq = fn(t.objectStore(st)); let out;
      if (rq) rq.onsuccess = () => { out = rq.result; };
      t.oncomplete = () => ok(out); t.onerror = () => bad(t.error || new Error('idb')); t.onabort = () => bad(t.error || new Error('Пам\'ять заповнена'));
    }));
    return { put: (st, v, k) => tx(st, 'readwrite', s => k === undefined ? s.put(v) : s.put(v, k)), del: (st, k) => tx(st, 'readwrite', s => s.delete(k)),
      all: st => tx(st, 'readonly', s => s.getAll()), get: (st, k) => tx(st, 'readonly', s => s.get(k)), ok: () => open().then(() => true, () => false) };
  })();
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {}   // просимо Android не чистити дані програми
  const kvGet = async k => { try { return await IDB.get('kv', k); } catch (e) { try { return JSON.parse(store.get('kv_' + k) || 'null'); } catch (e2) { return null; } } };
  const kvSet = async (k, v) => { try { await IDB.put('kv', v, k); } catch (e) { try { localStorage.setItem('kv_' + k, JSON.stringify(v)); } catch (e2) {} } };
  const kvDel = async k => { try { await IDB.del('kv', k); } catch (e) {} store.del('kv_' + k); };
  /* Останні відповіді екранів водія — щоб без зв'язку форми відкривались (критик У1, UX-Б1, QA-4). Без фото. */
  let SCR = {}, RMPD_MEM = null;
  async function scrLoad() { if (!me) return; SCR = (await kvGet('scr_' + me.login)) || {}; try { RMPD_MEM = await kvGet('rmpd'); } catch (e) {} }
  let keepT = 0;
  const draftSave = (k, v) => { if (!me) return; v ? kvSet('draft_' + k + '_' + me.login, Object.assign({}, v, { _at: Date.now() })) : kvDel('draft_' + k + '_' + me.login); };
  const draftGet = async k => { if (!me) return null; const v = await kvGet('draft_' + k + '_' + me.login); return v && Date.now() - (v._at || 0) < 2 * 86400000 ? v : null; };
  const smooth = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
  function scrSet(k, v) { if (!me || !v) return; SCR[k] = v; kvSet('scr_' + me.login, SCR); }

  /* ── Черга записів без зв'язку (ADR-054, переписано 22.11): СПЕРШУ записати на телефон, ПОТІМ надсилати.
     Запис зникає з черги лише тоді, коли сервер його прийняв. Тимчасові збої (немає мережі, сервер не відповідає / перевантажений,
     сесія скінчилась) — лишається й надсилається пізніше. Відмову (наприклад, неправильна сума) — у список «Не прийнято» з кнопками, а не мовчки. ── */
  const newId = () => crypto.randomUUID ? crypto.randomUUID() : Date.now() + '-' + Math.random().toString(36).slice(2);
  const isNet = e => !!(e && (e.net || (!e.code && /зв'язку/.test(e.message || ''))));
  const isTemp = e => isNet(e) || ['error', 'server', 'auth', 'busy'].indexOf(e && e.code) >= 0;
  let OB = [], REJ = [], obReady = false, obIdb = true;
  const mine = it => !!(me && !me.viewAs && it.login && it.login === me.login);   // у «Подивитися як…» чужу чергу не чіпаємо (критик v48)   // записи без логіна не надсилаємо будь-кому (безпека Н1)
  const outbox = () => OB.filter(mine);
  const obSending = q => flushing && outbox()[0] === q;
  async function obLoad() {
    obIdb = await IDB.ok();
    try { OB = obIdb ? (await IDB.all('ob')) : JSON.parse(store.get('outbox2') || '[]'); } catch (e) { OB = []; }
    OB.sort((a, b) => a.at - b.at);
    // перенести стару чергу з localStorage (до 22.11)
    try { const old = JSON.parse(store.get('outbox') || '[]'); if (old.length) { for (const it of old) { it.id = it.data.opId; it.login = it.login || (me && me.login) || (() => { try { return JSON.parse(store.get('me') || 'null').login || ''; } catch (e) { return ''; } })(); if (!OB.some(x => x.id === it.id)) { OB.push(it); if (obIdb) await IDB.put('ob', it); } } if (!obIdb) store.set('outbox2', JSON.stringify(OB)); store.del('outbox'); } } catch (e) {}
    REJ = (await kvGet('rej')) || [];
    obReady = true; renderOutbox();
  }
  async function obPersistLS() { const s = JSON.stringify(OB); localStorage.setItem('outbox2', s); if (localStorage.getItem('outbox2').length !== s.length) throw new Error('quota'); }
  async function obAdd(it) {
    it.id = it.data.opId;
    try { if (obIdb) await IDB.put('ob', it); else { OB.push(it); await obPersistLS(); OB.pop(); } }
    catch (e) { const er = new Error('Пам\'ять телефона заповнена — запис НЕ збережено. Дочекайтесь зв\'язку, щоб надіслалось те, що чекає, і спробуйте ще раз.'); er.code = 'storage'; throw er; }
    OB.push(it); renderOutbox();
  }
  async function obDel(id) { OB = OB.filter(x => x.id !== id); try { if (obIdb) await IDB.del('ob', id); else localStorage.setItem('outbox2', JSON.stringify(OB)); } catch (e) {} renderOutbox(); }
  const outboxSet = q => { const keep = {}; q.forEach(x => keep[x.id || x.data.opId] = 1); outbox().filter(x => !keep[x.id]).forEach(x => obDel(x.id)); };   // для старих викликів «прибрати з черги»
  // хто чекає на відповідь (екран, який щойно записав): коротко чекаємо сервер, далі «збережено на телефоні»
  const waiters = {};
  const settle = (id, r, err) => { const w = waiters[id]; if (!w) return; delete waiters[id]; clearTimeout(w.t); err ? w.bad(err) : w.ok(r); };
  async function apiQ(action, data, label) {
    if (me && me.viewAs) throw viewErr();                                  // «Подивитися як…»: у чергу нічого не пишемо (v48)
    data = { ...data, clientAt: Date.now(), opId: data.opId || newId() };
    const it = { action, data, label, at: Date.now(), login: (me && me.login) || '' };
    await obAdd(it);                                                       // кидає 'storage', якщо записати не вдалося — екран покаже помилку і НЕ очистить форму
    const p = new Promise((ok, bad) => { waiters[data.opId] = { ok, bad, t: setTimeout(() => settle(data.opId, { queued: true, opId: data.opId }), 6000) }; });
    flushOutbox();
    return p;
  }
  let flushing = false, flushAt = 0;
  async function flushOutbox() {
    if (me && me.viewAs) return;                                          // перегляд — нічого не надсилаємо
    if (flushing && Date.now() - flushAt < 150000) return;               // завислий запит не блокує чергу назавжди (QA-7)
    if (!obReady) return;
    if (!store.get('token')) { outbox().forEach(it => settle(it.id, { queued: true, opId: it.id })); return; }
    flushing = true; flushAt = Date.now(); let sent = 0, bg = 0, rejNow = false;
    try {
      for (;;) {
        const it = outbox()[0]; if (!it) break;
        try {
          const r = await api(it.action, it.data); sent++; if (!waiters[it.id]) bg++;   // фонові — ті, на які людина вже не чекає на екрані
          if (it.action === 'tacho.add' && r && r.log) { tc = r; saveHomeTc(); } if (it.action === 'expense.add' && r && r.list) ex = r; if (it.action === 'tripdoc.add' && r && r.list) td = r;
          await obDel(it.id); settle(it.id, r);
        } catch (e) {
          const hard = e.code === 'error' && (it.tries = (it.tries || 0) + 1) >= 6;   // HTML 500 від Google (server) — завжди повторюємо (критик Д1)   // збій сервера 6 разів поспіль — у «Не прийнято», щоб не блокував чергу (критик Н5)
          if (isTemp(e) && !hard) { try { await IDB.put('ob', it); } catch (er) {} outbox().forEach(x => settle(x.id, { queued: true, opId: x.id })); break; }   // спробуємо пізніше, запис лишається
          await obDel(it.id);
          if (waiters[it.id]) settle(it.id, null, e);                   // людина ще на екрані — покаже помилку там
          else { REJ.push({ id: it.id, action: it.action, data: it.data, label: it.label, at: it.at, login: it.login, error: e.message, when: Date.now() }); await kvSet('rej', REJ); rejNow = true; }
        }
      }
    } finally { flushing = false; renderOutbox(); if (sent) { if (!$('exp').hidden) renderExp(); if (!$('tdoc').hidden) renderTdoc(); if (!$('tacho').hidden && !document.querySelector('.tsheet')) renderTacho(); } }
    if (rejNow && me && me.role === 'водій') { stCur = stripQ(stCur); if (!$('home').hidden) renderHome(); }   // відхилений крок не лишається «виконаним» на головній (критик Н6)
    if (bg && !outbox().length) { toast('✔ Надіслано все, що чекало зв\'язку (' + bg + ').'); if (me && me.role === 'водій' && !$('home').hidden) renderHome(); }
  }
  function renderOutbox() {
    const n = outbox().length, rj = REJ.filter(mine); let b = $('outboxBar');
    if (!n && !rj.length) { if (b) b.hidden = true; document.documentElement.style.setProperty('--obh', '0px'); return; }
    if (!b) { b = document.createElement('div'); b.id = 'outboxBar'; b.className = 'outbox'; b.setAttribute('role', 'status'); document.body.appendChild(b);
      try { new ResizeObserver(() => document.documentElement.style.setProperty('--obh', (b.hidden ? 0 : b.offsetHeight) + 'px')).observe(b); } catch (e) {} }   // висота смужки → відступ сторінки й тосту (дизайнер №3)
    b.hidden = false;
    b.innerHTML = (n ? '<span>📶 Чекають зв\'язку: <b>' + n + '</b><small class="obtail"> — збережено на телефоні, надішлеться само</small></span><button class="btn" data-ob="send">Надіслати зараз</button>' : '') +
      (rj.length ? '<span class="obrej">⚠ Не прийнято: <b>' + rj.length + '</b></span><button class="btn" data-ob="rej">Переглянути</button>' : '');
    if (n) $('offline').hidden = true;                                  // одна плашка замість двох суперечливих (UX-В1)
    b.querySelectorAll('[data-ob]').forEach(x => x.onclick = () => x.dataset.ob === 'send' ? flushOutbox() : showRejected());
  }
  function showRejected() {
    const rj = REJ.filter(mine), w = document.createElement('div'); w.className = 'ask-wrap';
    w.innerHTML = '<div class="ask" role="dialog" aria-modal="true" aria-labelledby="rjH"><h2 id="rjH">Не прийнято сервером</h2><p class="muted small">Ці записи сервер не прийняв. Можна спробувати ще раз (наприклад, коли логіст виправить рейс) або прибрати.</p>' +
      rj.map(x => '<div class="exitem"><div><b>' + esc(x.label || x.action) + '</b><small>' + new Date(x.at).toLocaleString('uk-UA', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) + ' · ' + esc(x.error) + '</small></div>' +
        '<div class="exact"><button class="btn" data-rr="' + esc(x.id) + '">Надіслати ще раз</button><button class="btn" data-rd="' + esc(x.id) + '">Прибрати</button></div></div>').join('') +
      '<div class="ask-btns"><button class="primary" data-a="0">Закрити</button></div></div>';
    document.body.appendChild(w);
    w.onclick = async e => {
      const rr = e.target.closest('[data-rr]'), rd = e.target.closest('[data-rd]');
      if (rr || rd) { const id = (rr || rd).dataset[rr ? 'rr' : 'rd'], x = REJ.find(y => y.id === id); REJ = REJ.filter(y => y.id !== id); await kvSet('rej', REJ);
        if (rr && x) { try { await obAdd({ action: x.action, data: x.data, label: x.label, at: x.at, login: x.login }); flushOutbox(); } catch (er) { toast(esc(er.message), 'err'); } }
        w.remove(); renderOutbox(); if (REJ.filter(mine).length) showRejected(); return; }
      if (e.target === w || e.target.closest('[data-a]')) w.remove();
    };
  }
  window.addEventListener('online', () => flushOutbox());
  window.addEventListener('popstate', () => {
    if (ignorePop) { ignorePop--; return; }
    const dlg = [...document.querySelectorAll('.ask-wrap')].pop();
    if (dlg) { dlgEntries = Math.max(0, dlgEntries - 1); popClosing = true; try { dlgClose(dlg); } finally { popClosing = false; } histOn = !!(history.state && history.state.s); return; }   // «Назад» закриває віконце (критик Н4)
    histOn = false;
    if (me && $('home').hidden && $('login').hidden) renderHome();
  });
  let hidAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hidAt = Date.now(); return; }
    flushOutbox();
    if (me && me.role === 'водій' && hidAt && Date.now() - hidAt > 5 * 60000 && !$('home').hidden && !document.querySelector('.ask-wrap')) renderHome();   // повернувся з фону — оновити рейс (QA-18)
  });
  setInterval(() => { if (outbox().length) flushOutbox(); }, 30000);
  function stripQ(sv) {
    if (!sv || !sv.steps || !sv.steps.some(x => String(x.id || '').startsWith('q:'))) return sv;
    const o = JSON.parse(JSON.stringify(sv)); o.steps.forEach(x => { if (String(x.id || '').startsWith('q:')) { x.at = ''; x.id = ''; } });
    const li = o.steps.reduce((m, x, i) => x.at ? i : m, -1); o.next = (o.steps[li + 1] || {}).step || ''; if (o.last && String(o.last.id || '').startsWith('q:')) o.last = null; return o;
  }
  /** Кроки, що ще чекають у черзі, показати поверх даних із сервера (щоб відмітка не «зникала»). */
  function applyOutbox(sv) {
    if (!sv || !sv.trip || !sv.steps) return sv;
    const q = outbox().filter(x => x.action === 'trip.status.add' && x.data.tripId === sv.trip.id && x.data.event !== 'проблема');
    if (!q.length) return sv;
    const o = JSON.parse(JSON.stringify(sv));
    q.forEach(x => { o.steps.forEach(st => { if (st.step === x.data.event && !st.at) { st.at = new Date(x.data.clientAt).toISOString(); st.id = 'q:' + x.data.opId; } }); });
    const li = o.steps.reduce((m, x, i) => x.at ? i : m, -1); o.next = (o.steps[li + 1] || {}).step || '';
    const lq = q[q.length - 1]; o.last = { event: lq.data.event, at: new Date(lq.data.clientAt).toISOString(), id: 'q:' + lq.data.opId, canUndo: !flushing };
    return o;
  }

  async function apiBatch(calls) {
    const out = await api('batch', { calls });
    return out.results.map(r => { if (!r.ok) { const e = new Error(r.error || 'Помилка'); e.code = r.code; return e; } return r; });
  }
  const busy = on => { $('busy').hidden = !on; };
  const vib = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} };
  /* Власне вікно-питання замість системного confirm(): великі кнопки, зрозумілі слова */
  function ask(title, text, ok, danger) {
    return new Promise(res => {
      const w = document.createElement('div'); w.className = 'ask-wrap';
      w.innerHTML = '<div class="ask" role="dialog" aria-modal="true"><h2></h2><p></p><div class="ask-btns"><button class="btn" data-a="0">Ні, назад</button><button class="primary' + (danger ? ' danger' : '') + '" data-a="1"></button></div></div>';
      w.querySelector('h2').textContent = title; w.querySelector('p').textContent = text || ''; w.querySelector('[data-a="1"]').textContent = ok || 'Так';
      const done = v => { w.remove(); res(v); };
      w.onclick = e => { if (e.target === w) done(false); const b = e.target.closest('[data-a]'); if (b) done(b.dataset.a === '1'); };
      dlgOpener = document.activeElement; document.body.appendChild(w); w.querySelector('[data-a="1"]').focus();
    });
  }
  /* Діалоги (ask, askText, tsheet, фото…): підпис із заголовка, Esc, фокус усередині, повернення фокусу (a11y-6) */
  document.addEventListener('keydown', e => { const l = e.target.closest && e.target.closest('label.phbtn'); if (l && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); l.click(); } });   // «Камера»/«Галерея» з клавіатури (a11y-12)
  function dlgClose(w) { const c = w.querySelector('[data-a="0"], [data-a="skip"]'); if (c) c.click(); if (w.isConnected) w.remove(); }   // лише «скасувати»; інакше просто закрити — не тиснути «Вимкнути» / «звичайний» (критик Н2)
  const dlgFocus = new WeakMap(); let dlgOpener = null;
  new MutationObserver(ms => ms.forEach(m => {
    m.addedNodes.forEach(n => { if (!(n instanceof HTMLElement) || !n.classList.contains('ask-wrap')) return;
      dlgFocus.set(n, dlgOpener && !n.contains(dlgOpener) ? dlgOpener : (n.contains(document.activeElement) ? null : document.activeElement)); dlgOpener = null;
      const mn = document.querySelector('main'); if (mn) mn.inert = true;
      try { history.pushState({ dlg: 1, s: history.state && history.state.s }, ''); n._h = true; dlgEntries++; } catch (e) {}
      const box = n.querySelector('[role="dialog"]') || n.firstElementChild, h = n.querySelector('h2');
      if (box && h && !box.getAttribute('aria-labelledby') && !box.getAttribute('aria-label')) { h.id = h.id || 'dlg' + Math.random().toString(36).slice(2, 8); box.setAttribute('aria-labelledby', h.id); }
      n.querySelectorAll('.msg').forEach(x => x.setAttribute('role', 'alert'));
      setTimeout(() => { if (n.isConnected && !n.contains(document.activeElement)) { const f = n.querySelector('input, textarea, [data-a="1"], button'); if (f) f.focus(); } }, 30);
      n.addEventListener('keydown', e => {
        if (e.key === 'Escape') { e.preventDefault(); dlgClose(n); return; }
        if (e.key !== 'Tab') return;
        const fs = [...n.querySelectorAll('button, input, textarea, select, a[href], [tabindex]:not([tabindex="-1"])')].filter(x => !x.disabled && x.offsetParent !== null); if (!fs.length) return;
        const a = fs[0], z = fs[fs.length - 1];
        if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
      }); });
    m.removedNodes.forEach(n => { if (n instanceof HTMLElement && n.classList.contains('ask-wrap') && n._h && !popClosing) setTimeout(() => { try { if (history.state && history.state.dlg && dlgEntries > document.querySelectorAll('.ask-wrap').length) { dlgEntries--; ignorePop++; history.back(); } } catch (e) {} }, 0);
      if (n instanceof HTMLElement && n.classList.contains('ask-wrap') && !document.querySelector('.ask-wrap')) { const mn = document.querySelector('main'); if (mn) mn.inert = false; } let f = n instanceof HTMLElement && dlgFocus.get(n); if (f && !f.isConnected && f.id) f = document.getElementById(f.id); if (f && f.isConnected && !document.querySelector('.ask-wrap')) try { f.focus(); } catch (e) {} });   // екран перемальовано — фокус на ту саму кнопку за id (a11y r3-6а)
  })).observe(document.body, { childList: true });
  /* Повідомлення вгорі екрана (замість alert і тексту внизу сторінки) */
  let toastT = null;
  (() => { const t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; t.hidden = true; t.setAttribute('role', 'status'); t.setAttribute('aria-live', 'polite'); document.body.appendChild(t); })();   // живий регіон існує до першого повідомлення
  function toast(html, kind, action) {
    let t = $('toast'); if (!t) { t = document.createElement('div'); t.id = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.className = 'toast ' + (kind || ''); t.innerHTML = '<span>' + html + '</span>' + (action ? '<button class="btn">' + esc(action.label) + '</button>' : '') + '<button class="toast-x" aria-label="Закрити">×</button>';
    t.hidden = false; if (kind === 'err') vib([120, 60, 120]);
    if (action) t.querySelector('.btn').onclick = () => { t.hidden = true; action.run(); };
    t.querySelector('.toast-x').onclick = () => { t.hidden = true; };
    clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, kind === 'err' ? 15000 : action ? 10000 : 5000);   // з кнопкою «Скасувати» — 10 с (a11y-15)
  }

  /* ── Екрани ── */
  let navSeq = 0, meFresh = false;   // кожен перехід між екранами; пізня відповідь сервера не перемикає екран, якщо людина вже пішла далі
  let histOn = false, ignorePop = 0, popClosing = false, dlgEntries = 0;
  function show(id) { navSeq++;
    { const t = $('toast'); if (t && !t.hidden && !t.classList.contains('err')) t.hidden = true; }   // тост не лишається над новим екраном (UX Н4)
    try { if (id !== 'login' && id !== 'home') { if (!histOn) { history.pushState({ s: id }, ''); histOn = true; } }
      else { if (histOn && history.state && history.state.s) { ignorePop++; history.back(); } histOn = false; } } catch (e) {}   // «‹ Назад» у програмі прибирає свій запис історії   // «Назад» Android — на головну, а не вихід (QA-12)
    ['login', 'home', 'view', 'codes', 'board', 'trip', 'docs', 'docs2', 'clients2', 'calc', 'truck', 'tacho', 'exp', 'health', 'tdoc', 'rpt', 'debts', 'bank', 'mypay', 'probs', 'inv', 'park', 'trv', 'result'].forEach(s => $(s) && ($(s).hidden = s !== id)); window.scrollTo(0, 0);
    document.body.classList.toggle('drvbar-on', id === 'home' && !!me && me.role === 'водій');   // місце під нижню стрічку водія (етап 1 дизайну)
    document.body.dataset.scr = id;   // ширина сторінки за екраном (дошка — на всю ширину, етап 2)
    if ($('bPanel') && !$('bPanel').hidden && (id !== 'board' || $('bPanel').closest('#home'))) { $('bPanel').hidden = true; $('bPanel').innerHTML = ''; document.body.classList.remove('bpanel-on', 'bpanel-full'); navAuto(); }
    if (id !== 'home') m51Close();   // v51: розгортка головної не лишається відкритою за іншим екраном
    if (id === 'login') navOff(); else { navMark(id); if (isOffice()) navAuto(); } }

  function showLogin(msg) {
    $('who').hidden = true; show('login'); $('loginMsg').textContent = msg || '';
    if (!msg && OB.length) $('loginMsg').textContent = 'На телефоні є записи, що ще не надіслані (' + OB.length + '). Увійдіть — вони надішлються.';   // критик У3
    if (CFG.GOOGLE_CLIENT_ID) loadGoogle();
  }

  function enter(out, quiet) {
    if (out.token) store.set('token', out.token);
    const was = JSON.stringify({ r: me && me.role, s: sheets.map(x => x.name) });
    me = out.me; sheets = out.sheets || [];
    store.set('me', JSON.stringify({ me, sheets }));
    viewBar();
    $('whoName').textContent = me.name; $('whoRole').textContent = me.role; try { $('hdrCall').href = 'tel:' + LOGIST_TEL; } catch (e) {} $('who').hidden = false; document.body.dataset.role = me.role;
    // quiet — уточнення від сервера після показу збереженого кабінету: не перемальовуємо й не повертаємо на головну,
    // хіба що змінилися роль чи доступи і людина досі на головній
    if (!quiet) { scrLoad(); setTimeout(flushOutbox, 500); }
    if (quiet && (was === JSON.stringify({ r: me.role, s: sheets.map(x => x.name) }) || $('home').hidden)) { if (isOffice()) { userRender(); navRender(); } return; }
    if (!isOffice()) navOff();
    renderHome();
    if (isOffice() && navHashPending) { const id = navHashPending; navHashPending = ''; clearHash(); navGo(id); window.scrollTo(0, 0); setTimeout(() => window.scrollTo(0, 0), 30); }
  }

  /* ── 07.12 НОВА ГОЛОВНА ЛОГІСТА — 08.12 стала головною за замовчуванням (рішення власниці: у програмі ще ніхто не працює, стара не потрібна).
     ?home=v1 — лише аварійний вхід у стару на цей один перегляд (нічого не зберігається); перемикача в меню більше немає.
     Дані — одна дія home.v2: сервер рахує все (Термінове, Шукати вантаж, Кордон, Борги, Конвеєр, Тиждень), сайт нічого не перераховує. ── */
  const L2K = 'homeV2';
  const K3WK = 'підтверджене · план логіста';   // підпис «Тижня» однаковий у логіста й керівника (нарада 08.12)
  let homeOldForced = false;   // 09.12: робочий сервер ще не знає home.boss3 / home.v2 (нові головні) — тоді сама показується попередня головна, а не «Невідома дія»
  const homeNoAction = e => /Невідома дія|Unknown action/i.test(String(e && e.message || e || ''));
  function l2Want() { if (homeOldForced) return false; let q = ''; try { q = new URLSearchParams(location.search).get('home') || ''; } catch (e) {}
    store.del(L2K); return q !== 'v1'; }
  const l2On = () => !!me && me.role === 'логіст' && l2Want();
  let l2 = null, l2At = 0, l2Err = '', l2Open = {};
  const l2Phone = () => window.innerWidth <= 760;
  const L2CUR = { EUR: '€', UAH: '₴', USD: '$', PLN: 'zł' };
  const l2Sum = o => Object.keys(o || {}).map(c => money(Math.round(o[c] * 100) / 100) + ' ' + (L2CUR[c] || c)).join(' + ');
  function l2Skel() {
    return '<div id="l2" class="l2"><header class="l2-hd"><h1 id="l2H">Головна</h1><p class="l2-sum" id="l2Sum"></p><span class="l2-eur" id="l2Eur"></span></header>' +
      '<div class="l2-top"><div class="l2-col l2-colL"><section class="l2-w l2-urg" id="l2Urg" aria-labelledby="l2UrgT"></section><section class="l2-w l2-srch" id="l2Srch" aria-labelledby="l2SrchT"></section></div>' +
      '<div class="l2-col l2-colR"><section class="l2-w l2-brd" id="l2Brd" aria-labelledby="l2BrdT"></section><section class="l2-w l2-debt" id="l2Debt" aria-labelledby="l2DebtT"></section></div></div>' +
      '<section class="l2-w l2-conv" id="l2Conv" aria-labelledby="l2ConvT"></section><section class="l2-w l2-week" id="l2Week" aria-labelledby="l2WeekT"></section></div>';
  }
  async function l2Load(force) {
    const nav = navSeq, login = me.login;
    if (!l2) { try { const c = JSON.parse(store.get('l2_' + login) || 'null'); if (c && c.v === 2) l2 = c; } catch (e) {} }
    l2Draw();
    try { const r = await api('home.v2', force ? { force: true } : {}); if (nav !== navSeq || !me || me.login !== login) return; l2 = r; l2At = Date.now(); l2Err = '';
      try { store.set('l2_' + login, JSON.stringify(r)); } catch (e) {} }
    catch (e) { if (homeNoAction(e)) { homeOldForced = true; l2 = null; try { store.del('l2_' + login); } catch (x) {} if (nav === navSeq) renderHome(); return; } l2Err = errT(e); }
    if (nav === navSeq && $('l2')) l2Draw();
  }
  setInterval(() => { if (me && $('l2') && !$('home').hidden && !document.hidden && Date.now() - l2At >= 5 * 60000) l2Load(); }, 30000);
  const l2H = (id, t, meta, link) => '<div class="l2-wh"><h2 id="' + id + '">' + esc(t) + '</h2>' + (meta ? '<span class="l2-m" title="' + esc(String(meta).replace(/<[^>]*>/g, '')) + '">' + meta + '</span>' : '') + (link || '') + '</div>';
  // i — порядковий номер дії; 0 — заповнена (головна) кнопка. Полірування 08.12: у «Терміновому» заповнена лише одна на машину — для найтерміновішої проблеми
  const l2EchL = a => a.a === 'ech' ? Object.assign({}, a, { l: !l2Phone() && window.innerWidth >= 1400 ? 'Зареєструвати в єЧергу' : 'єЧерга' }) : a;   // ясно, що реєструвати (нарада 08.12)
  const l2Btn = (a0, i, attrs) => { const a = l2EchL(a0); return l2Btn0(a, i, attrs); };
  const l2Btn0 = (a, i, attrs) => a.link && i ? '<button type="button" class="l2-lk" data-l2a="' + esc(a.a) + '"' + (a.trip ? ' data-trip="' + esc(a.trip) + '"' : '') + (a.truck ? ' data-truck="' + esc(a.truck) + '"' : '') + '>' + esc(a.l) + ' ›</button>' : a.a === 'tel' ? '<a class="l2-b' + (i ? '' : ' pri') + '" href="tel:' + esc(a.tel) + '">' + esc(a.l) + '</a>' : a.a === 'url' ? '<a class="l2-b' + (i ? '' : ' pri') + '" href="' + esc(a.url) + '" target="_blank" rel="noopener">' + esc(a.l) + '</a>'
    : '<button type="button" class="l2-b' + (i ? '' : ' pri') + '" data-l2a="' + esc(a.a) + '"' + (a.trip ? ' data-trip="' + esc(a.trip) + '"' : '') + (a.truck ? ' data-truck="' + esc(a.truck) + '"' : '') + (attrs || '') + '>' + esc(a.l) + '</button>';
  const l2More = (k, n, what) => n > 0 ? '<button type="button" class="l2-more" data-l2more="' + k + '" aria-expanded="' + !!l2Open[k] + '">' + (l2Open[k] ? 'згорнути' : 'ще ' + n + ' ' + what + ' ›') + '</button>' : '';
  function l2Draw() {
    const box = $('l2'); if (!box) return;
    const h = l2, ph = l2Phone();
    box.classList.toggle('l2-open', Object.keys(l2Open).some(k => l2Open[k]));
    if (!h) { ['l2Urg', 'l2Srch', 'l2Brd', 'l2Debt', 'l2Conv', 'l2Week'].forEach(id => { $(id).innerHTML = l2Err ? '<p class="msg">' + esc(l2Err) + '</p>' : hSk(2); }); $('l2Sum').textContent = l2Err ? '' : 'Завантажую дані…'; return; }
    const H = h.head;
    $('l2Sum').innerHTML = 'Мої ' + H.trucks + ' ' + plural(H.trucks, 'машина', 'машини', 'машин') + ' · ' + (H.urgent ? '<a href="#l2UrgT" class="l2-red" data-l2go="urg">' + H.urgent + ' ' + plural(H.urgent, 'потребує', 'потребують', 'потребують') + ' вас зараз</a>' : 'нагального немає') +
      ' · ' + H.search + ' ' + plural(H.search, 'шукає', 'шукають', 'шукають') + ' вантаж' + (l2Err ? ' · <span class="l2-red">' + esc(l2Err) + '</span>' : '');
    $('l2Eur').innerHTML = (H.eur ? '1 € = <b>' + String(H.eur.rate.toFixed(2)).replace('.', ',') + ' ₴</b>' + (H.eur.src === 'НБУ' ? ' (НБУ)' : ' (введено вручну)') + ' · ' : '') + esc(new Date().toLocaleDateString('uk-UA', { weekday: 'short' }) + ' ' + dd(h.today));
    $('l2Urg').innerHTML = l2UrgHtml(h, ph);
    $('l2Brd').innerHTML = l2BrdHtml(h);
    // телефон: Термінове й Кордон повністю, решта — рядками-посиланнями
    const row = (k, t, v, cls) => '<button type="button" class="l2-link" data-l2more="' + k + '" aria-expanded="' + !!l2Open[k] + '"><b>' + t + '</b><span class="' + (cls || '') + '">' + v + ' ›</span></button>';
    const D = h.debts, nD = D.clients.length, CN = h.conv.n || {}, nW = h.week.reduce((a, d) => a + d.items.length, 0);
    $('l2Srch').innerHTML = l2SrchHtml(h, ph);   // полірування 08.12: на телефоні «Шукати вантаж» розгорнутий і вище за «Кордон»
    $('l2Debt').innerHTML = ph && !l2Open.debt ? row('debt', 'Борги', nD ? nD + ' ' + plural(nD, 'клієнт прострочив', 'клієнти прострочили', 'клієнтів прострочили') : 'немає прострочених', nD ? 'l2-red' : '') : l2DebtHtml(h, ph);
    $('l2Conv').innerHTML = ph && !l2Open.conv ? l2ConvMini(h) : l2ConvHtml(h, ph);   // телефон: міні-конвеєр з фішками замість рядка тексту
    l2WkCap = 0;
    $('l2Week').innerHTML = ph && !l2Open.week ? row('week', 'Тиждень', nW + ' ' + plural(nW, 'подія', 'події', 'подій')) : l2WeekHtml(h, ph);
    ['l2Debt', 'l2Week'].forEach(id => $(id).classList.toggle('l2-row', ph && !l2Open[{ l2Debt: 'debt', l2Week: 'week' }[id]]));
    l2Fit();
  }
  function l2UrgHtml(h, ph) {
    const U = h.urgent;
    if (!U.length) return l2H('l2UrgT', 'Термінове', 'зараз нічого — усі рейси йдуть за планом');
    // нарада 08.12: у картці — 1–2 найгостріші проблеми + завжди документ водія (зупиняє рейс) і дія «сьогодні»; решта «ще N проблем ›» (телефон);
    // «Дзвонити водію» — одна на картку, у заголовку
    const telOf = u => u.items.flatMap(i => i.act || []).find(a => a.a === 'tel');
    const keep = (u, i, k) => k < 1 || i.k === 'drvdoc' || i.today;   // телефон: найгостріша + код 95 + дія «сьогодні»
    const cardItems = u => ph && !l2Open['u:' + u.truck] ? u.items.filter((i, k) => keep(u, i, k)) : u.items;
    const cardMore = u => ph && !l2Open['u:' + u.truck] ? u.items.length - cardItems(u).length : 0;
    const card = u => '<article class="l2-c ' + (u.items.some(i => i.lvl === 'super') ? 'l2-super' : u.lvl === 'bad' ? 'l2-bad' : 'l2-warn') + '" data-fit-i>' +
      '<div class="l2-ch"><span class="l2-n" aria-label="' + u.n + '-а за терміновістю">' + u.n + '</span><button type="button" class="l2-tk" data-l2truck="' + esc(u.truck) + '" title="Машина ' + esc(u.truck) + ' — панель на дошці">' + esc(u.truck) + '</button>' +
      (telOf(u) && !ph ? '<a class="l2-b l2-tel" href="tel:' + esc(telOf(u).tel) + '">Дзвонити водію</a>' : '') +
      (u.trip ? '<button type="button" class="l2-cx" data-l2trip="' + esc(u.trip) + '" title="' + esc(u.ctx + ' — відкрити рейс ' + u.trip) + '">' + esc(u.ctx) + '</button>' : '<span class="l2-cx">' + esc(u.ctx) + '</span>') + '</div>' +
      // полірування 08.12: рядок у два яруси — суть угорі, подробиці меншим сірим другим рядком (обрізається — з підказкою)
      cardItems(u).map((i, ii) => '<div class="l2-ci"><span class="l2-ct" title="' + esc(i.t + (i.s ? ' · ' + i.s : '')) + '"><b class="l2-t1 ' + (i.lvl === 'warn' ? 'l2-amb' : 'l2-red') + '">' + esc(i.t) + '</b>' + (i.s || i.src ? '<span class="l2-s l2-t2' + (i.s && i.s.length <= 20 && !i.src ? ' l2-t2s' : '') + '">' + esc(i.s || '') +
        (i.src ? ' <button type="button" class="l2-ed" data-l2plan="' + esc(i.src.trip) + '" data-iso="' + esc(i.src.plan) + '" title="' + esc('День на кордоні: ' + i.src.why + (i.src.q ? ' · черга зараз ' + i.src.q : '') + (i.src.grow ? ' (' + i.src.grow + ')' : '') + ' — змінити') + '" aria-label="Змінити день на кордоні">✎</button>' : '') + '</span>' : '') +
        (i.src ? '<small class="l2-why">' + esc((i.src.planSrc === 'логіст' ? 'день вказали ви' : 'прогноз: ' + i.src.why) + (i.src.grow ? ' · черга ' + i.src.grow : '')) + '</small>' : '') + '</span>' +
        '<span class="l2-ca">' + (i.act || []).filter(a => a.a !== 'tel').map((a, j) => l2Btn(a, ii || j ? 1 : 0)).join('') + '</span></div>').join('') +
      (cardMore(u) || (ph && telOf(u)) ? '<div class="l2-cft">' + (cardMore(u) ? '<button type="button" class="l2-more l2-cmore" data-l2more="u:' + esc(u.truck) + '">ще ' + cardMore(u) + ' ' + plural(cardMore(u), 'проблема', 'проблеми', 'проблем') + ' ›</button>' : '') +
        (ph && telOf(u) ? '<a class="l2-b l2-tel" href="tel:' + esc(telOf(u).tel) + '">Дзвонити водію</a>' : '') + '</div>' : '') + '</article>';
    // нарада 08.12: числа шапки = видиме — перші 2 машини повними картками, решта компактними рядками (номер · головна проблема · одна кнопка)
    const lvlC = u => u.items.some(i => i.lvl === 'super') ? 'l2-super' : u.lvl === 'bad' ? 'l2-bad' : 'l2-warn';
    const line = u => { const i = u.items[0], a = (i.act || [])[0], dd = u.items.find((x, k) => k && x.k === 'drvdoc'), td = u.items.find((x, k) => k && x.today), more = u.items.length - 1 - (dd ? 1 : 0);
      return '<div class="l2-ur ' + lvlC(u) + '" data-fit-i><button type="button" class="l2-tk" data-l2truck="' + esc(u.truck) + '" title="' + esc('Машина ' + u.truck + ' — ' + u.ctx) + '">' + esc(u.truck) + '</button>' +
        '<span class="l2-ct" title="' + esc(u.items.map(x => x.t + (x.s ? ' · ' + x.s : '')).join('\n')) + '"><b class="l2-t1 ' + (i.lvl === 'warn' ? 'l2-amb' : 'l2-red') + '">' + esc(i.short || i.t) + '</b>' + (dd ? '<span class="l2-t2 l2-red l2-dd" title="' + esc(dd.t + (dd.s ? ' · ' + dd.s : '')) + '">' + esc('· ' + (dd.short || dd.t.replace(/^Водій [^—]+— /, 'водій: '))) + '</span>' : '') + '<span class="l2-s l2-t2">' + esc((i.s || '') + (more ? ' · ще ' + more + ' ' + plural(more, 'проблема', 'проблеми', 'проблем') : '')) + '</span></span>' +
        '<span class="l2-ca">' + (a ? l2Btn(a, 0) : '') + (td && td.act && td.act[0] ? l2Btn(td.act[0], 1) : '') + '</span></div>'; };   // друга коротка кнопка — дія з терміном «сьогодні»
    return l2H('l2UrgT', 'Термінове', U.length + ' ' + plural(U.length, 'машина', 'машини', 'машин') + ' · за терміновістю', ph ? (U.length > 3 ? l2More('urg', U.length - 3, plural(U.length - 3, 'машина', 'машини', 'машин')) : '') : '<span class="l2-mf" data-fitm="urg"></span>') + '<div class="l2-cards' + '" data-fit="urg">' + (ph && !l2Open.urg ? U.slice(0, 3) : U).map((u, k) => k < (ph ? 1 : window.innerWidth < 1200 ? 2 : window.innerHeight < 800 ? 0 : 2) ? card(u) : line(u)).join('')   /* ноутбук (до 800 px заввишки): усі машини короткими рядками (номер · проблема · кнопка) — щоб «Шукати вантаж» влізло повністю і видно було «Закрити рейс»; повні картки — від 800 px */ + '</div>';
  }
  const l2Cc = c => c === 'EU' ? 'ЄС' : c === 'UA' ? 'Україна' : c;   // одне поняття — одне слово (редактор 08.12)
  function l2SrchHtml(h, ph) {
    const S = h.search;
    const rows = S.map(s => '<div class="l2-sr" data-fit-i><button type="button" class="l2-tk" data-l2truck="' + esc(s.truck) + '">' + esc(s.truck) + '</button>' +
      '<span class="l2-sl"' + (ph && canTrip() && !me.viewAs ? ' role="button" tabindex="0" data-l2new="' + esc(s.truck) + '"' : '') + ' title="' + esc((ph && canTrip() ? 'Торкніться — новий рейс. ' : '') + 'Потрібен ' + s.need + ' · ' + s.when + ' · ' + s.where + (s.cc ? ', ' + l2Cc(s.cc) : '') + (s.trailer ? ' · ' + s.trailer : '')) + '"><span class="l2-t1">потрібен <b>' + esc(s.need) + '</b> · ' + (s.lvl === 'bad' ? '<b class="l2-red">' + esc(s.when) + '</b>' : esc(s.when)) + '</span><span class="l2-s l2-t2">' + esc(s.where || '?') + (s.cc ? ', ' + esc(l2Cc(s.cc)) : '') + (s.trailer ? ' · ' + esc(s.trailer) : '') + (s.ab ? ' · ' + esc(s.ab) : '') + '</span></span>' +
      '<span class="l2-sa"><button type="button" class="l2-b pri" data-l2calc="' + esc(s.truck) + '">Калькулятор</button>' + (canTrip() && !me.viewAs && !ph ? '<button type="button" class="l2-b" data-l2new="' + esc(s.truck) + '">Новий рейс</button>' : '') + '</span></div>').join('');
    return l2H('l2SrchT', 'Шукати вантаж', S.length ? (window.innerWidth < 1400 ? 'без рейсу до 3 діб' : 'без рейсу зараз або на найближчі 3 доби · довше без рейсу — вище') : 'усі машини мають рейс на найближчі 3 доби', ph ? '' : '<span class="l2-mf" data-fitm="srch"></span>') + (S.length ? '<div class="l2-srs" data-fit="srch">' + rows + '</div>' : '');
  }
  /* КОРДОН (полірування 08.12) — справжня таблиця: пункт · черга · ↑↓ · мої машини фішками, як у конвеєрі, без переносу посеред рядка.
     Що не влазить у рядок — «+N» з підказкою. Телефон — по рядку на пункт («Краковець 3,1 дн ↑ · 2 мої ›»), торкання розгортає фішки. */
  function l2BrdHtml(h) {
    const B = h.border, R = B.rows, ph = l2Phone();
    const ar = t => t === 'up' ? '<span class="l2-up" title="черга зросла за добу" aria-label="зросла">↑</span>' : t === 'down' ? '<span class="l2-down" title="черга зменшилась за добу" aria-label="зменшилась">↓</span>' : t === 'flat' ? '<span class="l2-flat" title="майже без змін за добу" aria-label="без змін">→</span>' : '';
    const mcap = ph ? 99 : window.innerWidth < 1400 ? 2 : 3;
    // «план» (пунктир) — машина ще не біля кордону: перетин запланований (сервер: plan)
    const mk = m => l2Chip({ truck: m.truck }, m.imp ? 'imp' : 'exp', '', { txt: ph ? m.txt : '' }).replace('title="', 'title="' + esc((m.plan ? 'план: ' : '') + (m.txt ? m.txt + ' · ' : ''))).replace('class="l2-cv ', 'class="l2-cv' + (m.plan ? ' plan' : '') + ' ');
    const mineH = r => r.mine.length ? r.mine.slice(0, mcap).map(mk).join('') + (r.mine.length > mcap ? '<span class="l2-cv l2-cvm" tabindex="0" title="' + esc(r.mine.slice(mcap).map(m => m.truck + (m.txt ? ' ' + m.txt : '')).join(' · ')) + '">+' + (r.mine.length - mcap) + '</span>' : '') : '<span class="l2-s">—</span>';
    const link = B.url ? '<a class="l2-hl" href="' + esc(B.url) + '" target="_blank" rel="noopener">єЧерга ›</a>' : '';
    if (!R.length) return l2H('l2BrdT', 'Кордон', 'немає даних черг — відкрийте «Черга зараз» у розширенні єЧерги', link);
    const meta = (window.innerWidth < 1400 ? 'черга' + (B.at ? ' · ' + esc(B.at) : '') : 'черга на виїзд' + (B.at ? ' · оновлено ' + esc(B.at) : '')) + (B.stale ? ' · <span class="l2-amb">дані давні</span>' : '');
    if (ph) return l2H('l2BrdT', 'Кордон', meta, link) + '<div class="l2-bp">' + R.map(r => { const k = 'brd:' + r.key, open = !!l2Open[k];
      return '<div class="l2-bpr"><button type="button" class="l2-bpb" data-l2more="' + esc(k) + '" aria-expanded="' + open + '"' + (r.mine.length ? '' : ' disabled') + '><b>' + esc(r.name) + (r.best ? ' <small class="l2-best">найкоротша черга</small>' : '') + '</b><span class="tnum">' + (r.out ? esc(r.out.txt) + ' ' + ar(r.out.trend) : '—') + '</span>' +
        '<span class="l2-s">' + (r.mine.length ? r.mine.length + ' ' + plural(r.mine.length, 'моя', 'мої', 'моїх') + (open ? ' ⌃' : ' ›') : 'моїх немає') + '</span></button>' + (open ? '<div class="l2-bpm">' + mineH(r) + '</div>' : '') + '</div>'; }).join('') + '</div>';
    return l2H('l2BrdT', 'Кордон', meta, '<span class="l2-mf" data-fitm="brd"></span>' + link) +
      '<table class="l2-bt" data-fit="brd"><thead><tr><th scope="col">пункт</th><th scope="col" class="tr">черга</th><th scope="col"><span class="sr">за добу</span></th><th scope="col">мої машини <span class="l2-s" title="пунктир — перетин за планом, машина ще не біля кордону">(пунктир — план)</span></th></tr></thead><tbody>' +
      R.map(r => '<tr data-fit-i><th scope="row">' + esc(r.name) + (r.best ? ' <small class="l2-best" title="найкоротша черга серед пунктів">найкоротша черга</small>' : '') + '</th><td class="tnum tr">' + (r.out ? '<b>' + esc(r.out.txt) + '</b>' : '—') + '</td><td class="l2-ar">' + (r.out ? ar(r.out.trend) : '') + '</td><td class="l2-bm">' + mineH(r) + '</td></tr>').join('') + '</tbody></table>';
  }
  function l2DebtHtml(h, ph) {
    const D = h.debts, L = D.clients;
    if (!L.length) return l2H('l2DebtT', 'Борги моїх клієнтів', 'прострочених немає');
    return l2H('l2DebtT', 'Борги моїх клієнтів', 'прострочені' + (D.allMode ? ' · усі рейси' : ''), (ph ? '' : '<span class="l2-mf" data-fitm="debt"></span>') + '<button type="button" class="l2-hl" data-l2go="clients">Клієнти ›</button>') + '<div class="l2-dl" data-fit="debt">' +
      L.map((g, i) => '<div class="l2-dr" data-fit-i><button type="button" class="l2-dn" data-l2cl="' + esc(g.clientId || g.client) + '" title="' + esc(g.client + ' — рейси: ' + g.trips.map(t => t.trip).join(', ')) + '">' + esc(g.client) + '</button><span class="l2-ds" title="' + esc(l2Sum(g.cur) + ' · прострочено ' + g.maxLate + ' дн · рейси: ' + g.trips.map(t => t.trip + ' ' + t.route).join(', ')) + '"><b class="l2-red tnum">' + esc(l2Sum(g.cur)) + '</b><span class="l2-s l2-t2">прострочено ' + g.maxLate + ' ' + plural(g.maxLate, 'день', 'дні', 'днів') + (g.bucket === 'old' ? ' · <span class="l2-amb" title="понад 60 днів — звірте з банком, можливо, вже оплачено">давній</span>' : '') + '</span>' + (g.rem ? '<span class="l2-s l2-t3">нагадано ' + esc(g.rem.dd) + '</span>' : '') + '</span>' +
        (me.viewAs ? '' : g.rem ? '<button type="button" class="l2-b" data-l2rem="' + i + '" title="' + esc('Нагадано ' + g.rem.dd + (g.rem.by ? ', ' + g.rem.by : '')) + '">Нагадати ще раз</button>' : '<button type="button" class="l2-b pri" data-l2rem="' + i + '">Нагадати</button>') + '</div>').join('') + '</div>' + (D.totalCur && Object.keys(D.totalCur).length ? '<p class="l2-dt">усього прострочено: <b class="tnum">' + esc(Object.keys(D.totalCur).map(c => money(D.totalCur[c]) + ' ' + (L2CUR[c] || c)).join(' · ')) + '</b></p>' : '');
  }
  /* КОНВЕЄР — вигляд «до полірування» (рішення власниці 08.12), нове — тихо: фішка ~18 px, бліда заливка й тонка рамка лише за напрямком;
     одна ознака стану — крапка 6 px перед номером (машина в «Терміновому», лише в логіста); значок кузова 12 px приглушений (title — тип), «M» — мега (title);
     «2 дні» — лише простій понад норму (сервер: stay/stayLvl), «≈ ср» — звільниться за 3 доби (сервер: soon). Кордон — жирний заголовок і лінія 2 px.
     «Україна» — своя шкала етапів, фішка без значка напрямку. «Не в рейсі» — простим списком. Усі ознаки рахує сервер; сайт лише показує. */
  const L2W = '<circle cx="5" cy="10.3" r="1.1"/><circle cx="12" cy="10.3" r="1.1"/>';
  const L2BODY = { 'тент': '<path d="M1.5 8.6V5Q1.5 1.6 5 1.6h6.5Q15 1.6 15 5v3.6z"/>' + L2W,
    'контейнер': '<path d="M1.5 1.8h13.5v6.8H1.5z"/><path d="M4.6 3.2v4M7.3 3.2v4M10 3.2v4M12.7 3.2v4" stroke-width="1"/>' + L2W,
    'реф': '<path d="M4.2 1.8H15v6.8H4.2z"/><path d="M1 3h2.2v4.4H1z" fill="currentColor"/><path d="M9.6 3v4.4M7.7 4.1l3.8 2.2M11.5 4.1 7.7 6.3" stroke-width="1"/>' + L2W };
  const l2Body = c => !c.body ? '' : '<svg class="l2-ico" viewBox="0 0 16 12" role="img" aria-label="' + esc(c.body) + '" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" stroke-linecap="round"><title>' + esc(c.body) + '</title>' + (L2BODY[c.body] || '<path d="M1.5 1.8h13.5v6.8H1.5z"/>' + L2W) + '</svg>';
  // o.hot — показувати крапку «у Терміновому» (логіст так, керівник ні); o.bare — міні-конвеєр телефона (без стрілок і значка); o.txt — підпис у фішці
  function l2Chip(c, lane, col, o) {
    o = o || {}; const cls = lane === 'imp' ? 'imp' : lane === 'dom' ? 'dom' : 'exp', bare = !!o.bare, hot = o.hot && c.hot;
    const tip = c.truck + (c.body ? ' · ' + c.body + (c.mega ? ', мега' : '') : c.mega ? ' · мега' : '') + (c.done ? ' — розвантажено' : c.est ? ' — оцінка: GPS мовчить, водій не відмічав' : c.guess ? ' — етап за GPS (водій не відмітив)' : ' — етап відмітив водій') +
      (c.sub ? ' · ' + c.sub : '') + (c.stay ? ' · стоїть на етапі ' + c.stay + ' (понад норму)' : '') + (c.soon && o.hot ? ' · вільна ' + c.soon + ', наступного рейсу немає' : '') + (hot ? ' · у «Терміновому»' : '') + (col ? ' · ' + col : '');
    const lab = (hot ? '<span class="l2-dot" aria-label="у Терміновому"></span>' : '') + (c.est ? '≈ ' : '') + (bare ? '' : lane === 'imp' ? '◀ ' : '')   /* «Україна» — без значка ↔ (власниця 08.12) */ + '<b>' + esc(c.truck) + '</b>' +
      (bare || o.ico === false ? '' : l2Body(c)) + (c.mega && !bare ? '<span class="l2-mega" title="мега">M</span>' : '') + (lane === 'exp' && !bare ? ' ▶' : '') + (c.done ? ' ✓' : '') +
      (c.stay ? '<span class="l2-stay ' + (c.stayLvl === 'bad' ? 'bad' : 'warn') + '"> ' + esc(c.stay) + '</span>' : '');
    // підпис етапу («· дорога») — перед «≈ ср», щоб на вузькій колонці обрізалось менш важливе
    const extra = (o.txt ? '<span class="l2-cvx"> · ' + esc(o.txt) + '</span>' : '') + (c.soon && o.hot && !o.soonOff ? '<span class="l2-cvx"> вільна ' + esc(c.soon) + '</span>' : '');
    return '<button type="button" class="l2-cv ' + cls + (c.est ? ' est' : '') + (c.done ? ' done' : '') + '" data-l2truck="' + esc(c.truck) + '" title="' + esc(tip) + '">' + lab + extra + '</button>';
  }
  // легенда — лише ті позначки, що зараз є на фішках
  function l2Legend(C, hotOn) {
    const nar = window.innerWidth < 1400 && window.innerWidth > 760;   // ноутбук: короткі формулювання, щоб легенда не обрізалась
    const all = C.rows.flatMap(r => Object.keys(r.cells).flatMap(k => r.cells[k]));
    const has = f => all.some(f), L = ['<span class="l2-exp">▶ експорт</span>', '<span class="l2-imp">◀ імпорт</span>'];
    if (hotOn && (has(c => c.hot) || (C.free || []).some(f => f.hot))) L.push('<span class="l2-dot"></span> ' + (nar ? 'Термінове' : 'у Терміновому'));
    if (has(c => c.est)) L.push('≈ оцінка'); if (has(c => c.done)) L.push(nar ? '✓ розвант.' : '✓ розвантажено'); if (has(c => c.mega)) L.push('M мега');
    if (hotOn && has(c => c.soon)) L.push(nar ? 'вільна ср — без рейсу' : 'вільна ср — звільниться без рейсу'); if (has(c => c.stay)) L.push(nar ? '2 дні — понад норму' : '2 дні — стоїть на етапі понад норму');
    return L.join(' · ');
  }
  /* «Україна» (власниця 08.12: «1505 невідомо куди їде») — власна шкала етапів на всю ширину: Завантаження → [Розмитнення — лише коли в рядку є контейнеровоз]
     → Дорога → Розвантаження; фішка — у колонці свого етапу (етап рахує сервер: tripStage_ → sub), маршрут — на фішці («Київ → Одеса» / «→ Одеса»). */
  const L2UA = [['завантаження', 'Завантаження', 'Завант.'], ['розмитнення', 'Розмитнення', 'Розмитн.'], ['дорога', 'Дорога', 'Дорога'], ['розвантаження', 'Розвантаження', 'Розвант.']];
  const l2Lab = r => r.lane === 'dom' ? 'Україна' : r.label;   // підпис рядка без «↔»
  function l2UaStages(r) {
    const all = Object.keys(r.cells).flatMap(k => r.cells[k].map(c => Object.assign({ _c: k }, c)));
    const subOf = c => c.sub || (c.done ? 'розвантаження' : c._c === 'cUA' ? 'розмитнення' : c._c === 'rUA' ? 'дорога' : 'завантаження');
    const cont = all.some(c => c.body === 'контейнер' || subOf(c) === 'розмитнення');
    return L2UA.filter(st => st[0] !== 'розмитнення' || cont).map(st => ({ k: st[0], l: st[1], sh: st[2], L: all.filter(c => subOf(c) === st[0]) }));
  }
  function l2ConvHtml(h, ph, title, hotOn) {
    hotOn = hotOn !== false;
    const C = h.conv, cols = C.cols, nar = window.innerWidth < 1400;
    const cls = lane => lane === 'imp' ? 'imp' : lane === 'dom' ? 'dom' : 'exp';
    const DSH = { 'завантаження': 'завант.', 'розмитнення': 'розмитн.', 'дорога': 'дор.', 'розвантаження': 'розвант.' };   // вузький екран: коротко, повна назва — у title
    const chip = (c, lane, col, multi) => l2Chip(c, lane, col, { hot: hotOn, ico: !multi, soonOff: lane === 'dom' && !ph, txt: lane === 'dom' && c.sub ? (nar && !ph && DSH[c.sub] ? DSH[c.sub] : c.sub) + (c.to ? ' → ' + c.to : '') : ph && col ? col : '' });
    const freeH = (C.free || []).map(f => '<button type="button" class="l2-fr" data-l2truck="' + esc(f.truck) + '" title="' + esc(f.truck + ' — ' + f.why + (f.body ? ' · ' + f.body : '')) + '">' + (hotOn && f.hot ? '<span class="l2-dot"></span>' : '') + '<b>' + esc(f.truck) + '</b> <span class="l2-s">' + esc(f.why) + '</span></button>').join('');
    const freeAll = freeH || '<span class="l2-s">усі в рейсі</span>';
    const top = l2H('l2ConvT', title || 'Конвеєр', l2Legend(C, hotOn), '<button type="button" class="l2-hl" data-l2go="board">Дошка машин ›</button>');
    if (ph) return top + C.rows.map(r => '<div class="l2-cvp"><b class="l2-cvl ' + r.lane + '">' + esc(l2Lab(r)) + '</b>' + cols.filter(c => (r.cells[c.k] || []).length).map(c => r.cells[c.k].map(x => chip(x, r.lane, c.l)).join('')).join('') + '</div>').join('') +
      '<div class="l2-cvp"><b>Не в рейсі</b>' + freeAll + '</div>';
    const cap = l2Open.conv || window.innerHeight >= 760 ? 99 : nar ? 1 : 2;
    const cell = (L, lane, col) => L.slice(0, cap).map(x => chip(x, lane, col, L.length > 1)).join('')   /* кілька фішок у клітинці — без значка кузова (він у підказці), щоб не обрізати номер */ + (L.length > cap ? '<button type="button" class="l2-cv ' + cls(lane) + ' l2-cvm" data-l2more="conv" title="' + esc('ще ' + L.slice(cap).map(x => x.truck).join(', ') + ' · ' + col) + '">+' + (L.length - cap) + '</button>' : '');
    const full = cols.map(c => C.rows.some(r => r.lane !== 'dom' && (r.cells[c.k] || []).length));   // «Україна» має свою шкалу — на ширину міжнародних колонок не впливає
    const gtc = '84px ' + cols.map((c, i) => 'minmax(0, ' + (full[i] || c.k === 'brd' ? 1 : .45) + 'fr)').join(' ') + ' minmax(150px, .9fr)';
    const SHORT = { cUA: 'Митн. UA', cEU: 'Митн. ЄС' };
    const head = '<div class="l2-cvh"><span></span>' + cols.map(c => '<span class="' + (c.k === 'brd' ? 'brd' : '') + '" title="' + esc(c.l) + '">' + esc(nar && SHORT[c.k] ? SHORT[c.k] : c.l) + '</span>').join('') + '<span>Не в рейсі</span></div>';
    const wide = window.innerWidth >= 1400, capU = l2Open.conv ? 99 : wide ? 3 : 2;
    const uaChip = (c, st) => l2Chip(Object.assign({}, c, { sub: st.l.toLowerCase() }), 'dom', 'Україна · ' + st.l + (c.from || c.to ? ' · ' + [c.from, c.to].filter(Boolean).join(' → ') : ''), { hot: hotOn, soonOff: true, ico: true,
      txt: c.to ? (wide && c.from ? c.from + ' → ' + c.to : '→ ' + c.to) : '' }).replace('<span class="l2-cvx"> · ', '<span class="l2-cvx l2-rt"> ');
    const uaRow = r => { const S = l2UaStages(r);
      return '<span class="l2-ua" style="grid-column: 2 / span ' + cols.length + '; grid-template-columns: ' + S.map(st => st.L.length ? 'minmax(0, ' + (1 + Math.min(st.L.length, capU) * .6) + 'fr)' : 'minmax(76px, .45fr)').join(' ') + '">' +
        S.map((st, j) => '<span class="l2-uas' + (st.L.length ? '' : ' emp') + '"><small title="' + esc(st.l + (st.k === 'розмитнення' ? ' (лише контейнеровози)' : '')) + '">' + (j ? '<i aria-hidden="true">→</i> ' : '') + esc(wide ? st.l : st.sh) + '</small><span class="l2-uac">' +
          st.L.slice(0, capU).map(c => uaChip(c, st)).join('') + (st.L.length > capU ? '<button type="button" class="l2-cv dom l2-cvm" data-l2more="conv" title="' + esc('ще ' + st.L.slice(capU).map(c => c.truck + (c.to ? ' → ' + c.to : '')).join(', ')) + '">+' + (st.L.length - capU) + '</button>' : '') + '</span></span>').join('') + '</span>'; };
    const rows = C.rows.map((r, i) => '<div class="l2-cvr"><span class="l2-cvl ' + r.lane + '">' + esc(l2Lab(r)) + '</span>' + (r.lane === 'dom' ? uaRow(r) : cols.map(c => '<span class="l2-cvc' + (c.k === 'brd' ? ' brd' : '') + '">' + cell(r.cells[c.k] || [], r.lane, c.l) + '</span>').join('')) +
      (i === 0 ? '<span class="l2-cvf" style="grid-row: 2 / span ' + C.rows.length + '">' + freeAll + '</span>' : '') + '</div>').join('');
    return top + '<div class="l2-cvg" style="grid-template-columns: ' + gtc + '">' + head + rows + '</div>';
  }
  /* телефон логіста: міні-конвеєр — до кордону | кордон | після; «Україна» — фішки з етапом; нижче — «Не в рейсі». Торкання — повний конвеєр. */
  function l2ConvMini(h, title) {
    const C = h.conv, cols = C.cols, bi = cols.findIndex(c => c.k === 'brd');
    const side = (r, a, b) => cols.slice(a, b).map(c => (r.cells[c.k] || []).map(x => l2Chip(x, r.lane, c.l, { bare: true, hot: true })).join('')).join('');
    const rows = C.rows.map(r => (r.lane === 'dom' ? '<span class="l2-mn-ul">по Україні</span>' : '<span class="l2-cvl ' + r.lane + '" aria-label="' + esc(r.label) + '">' + esc(r.label.split(' ').pop()) + '</span>') + (r.lane === 'dom'
      ? '<span class="l2-mn-d">' + l2UaStages(r).map(st => '<span class="l2-mns' + (st.L.length ? '' : ' emp') + '"><small>' + esc(st.sh) + '</small>' + st.L.map(x => l2Chip(x, 'dom', 'Україна · ' + st.l, { bare: true, hot: true, soonOff: true, txt: x.to ? '→ ' + x.to : '' }).replace('<span class="l2-cvx"> · ', '<span class="l2-cvx"> ')).join('') + '</span>').join('') + '</span>'
      : '<span class="l2-mn-a">' + side(r, 0, bi) + '</span><span class="l2-mn-b">' + side(r, bi, bi + 1) + '</span><span class="l2-mn-c">' + side(r, bi + 1, cols.length) + '</span>')).join('');
    const park = (C.free || []).length ? '<div class="l2-mn-p"><span class="l2-s">не в рейсі</span>' + C.free.map(f => '<button type="button" class="l2-cv free" data-l2truck="' + esc(f.truck) + '" title="' + esc(f.truck + ' — ' + f.why) + '">' + (f.hot ? '<span class="l2-dot"></span>' : '') + '<b>' + esc(f.truck) + '</b></button>').join('') + '</div>' : '';
    return '<div class="l2-wh"><h2 id="l2ConvT">' + esc(title || 'Конвеєр') + '</h2><button type="button" class="l2-q l2-qt" popovertarget="l2Leg" title="Що означають позначки">? Позначки</button><div id="l2Leg" class="l2-legp" popover>' + l2Legend(C, true).split(' · ').map(x => '<div>' + x + '</div>').join('') + '</div><button type="button" class="l2-hl" data-l2more="conv" aria-expanded="false">усі етапи ›</button></div>' +
      '<div class="l2-mini"><span></span><span class="l2-mn-h">до кордону</span><span class="l2-mn-h brd">кордон</span><span class="l2-mn-h">після</span>' + rows + '</div>' + park;
  }
  // скільки подій дня видно без розгортання: на ноутбуці «Тиждень» забирає залишок висоти (l2Fit рахує l2WkCap), інакше — 3
  let l2WkCap = 0;
  const l2Big = () => !l2Phone() && window.innerWidth >= 1200 && window.innerHeight >= 560 && !Object.keys(l2Open).some(k => l2Open[k]);
  const l2WkN = () => l2WkCap || (l2Big() ? 1 : 3);
  function l2WeekHtml(h, ph, sub) {
    const W = h.week;
    const wc = i => i.k === 'ban' ? ' ban' : i.lvl === 'warn' ? ' l2-amb' : '';
    const it = i => (i.truck ? '<button type="button" class="l2-wi' + wc(i) + '" data-l2truck="' + esc(i.truck) + '"' : '<span class="l2-wi' + wc(i) + '"') + ' title="' + esc((i.full || i.t) + (i.est ? ' (день на кордоні — прогноз)' : '')) + '">' + esc(i.t) + (i.truck ? '</button>' : '</span>');
    return '<div class="l2-wk"><div class="l2-wkh">' + l2H('l2WeekT', 'Тиждень', sub || K3WK) + '</div>' +
      // порожній день (нарада 08.12) — вузька колонка лише з датою; сьогодні — рамка й на вузькій
      W.map(d => !d.items.length && !ph ? '<div class="l2-wd emp' + (d.today ? ' now' : '') + '" title="' + esc(d.dow + ' ' + d.dd + (d.today ? ' · сьогодні' : '') + ' — подій немає') + '"><b>' + esc(d.dow) + '</b><span>' + esc(d.dd) + '</span></div>' :
        '<div class="l2-wd' + (d.today ? ' now' : '') + (d.items.length ? '' : ' emp') + '"><b>' + esc(d.dow + ' ' + d.dd) + (d.today && d.items.length ? '<span class="l2-tdy"> · сьогодні</span>' : '') + (l2WkN() === 1 && !ph && !l2Open.week && d.items.length > 1 ? ' <button type="button" class="l2-more" data-l2more="week" title="' + esc(d.items.slice(1).map(i => i.t).join(' · ')) + '">+' + (d.items.length - 1) + '</button>' : '') + '</b>' + (d.items.length ? d.items.slice(0, l2Open.week || ph ? 99 : l2WkN()).map(it).join('') + (d.items.length > l2WkN() && l2WkN() > 1 && !(l2Open.week || ph) ? '<button type="button" class="l2-more" data-l2more="week" title="' + esc(d.items.slice(l2WkN()).map(i => i.t).join(' · ')) + '">ще ' + (d.items.length - l2WkN()) + ' ›</button>' : '') : (d.today ? '<span class="l2-tdy l2-s">сьогодні</span>' : '<span class="l2-s">—</span>')) + '</div>').join('') + '</div>';
  }
  /* «Без прихованого переповнення» (правило 3): на ноутбуці головна — на один екран; що не влізло в блок — «ще N ›» (розгортає, тоді гортання дозволене) */
  function l2Fit() {
    const box = $('l2'); if (!box) return;
    const ph = l2Phone(), big = !ph && window.innerWidth >= 1200 && window.innerHeight >= 560 && !box.classList.contains('l2-open');
    box.style.height = big ? Math.max(520, window.innerHeight - box.getBoundingClientRect().top - window.scrollY - 12) + 'px' : '';
    box.classList.toggle('l2-fix', big); box.classList.remove('l2-wk1'); const tp = box.querySelector('.l2-top'); if (tp) tp.style.flex = ''; const wk0 = $('l2Week'); if (wk0) wk0.classList.remove('l2-grow'); const db0 = $('l2Brd'); if (db0) db0.classList.remove('l2-grow');
    const h0 = () => !!l2;
    const G = {}; box.querySelectorAll('[data-fit]').forEach(list => { const k = list.dataset.fit, items = [...list.querySelectorAll('[data-fit-i]')], m = box.querySelector('[data-fitm="' + k + '"]');
      items.forEach(e => { e.hidden = false; e.classList.remove('l2-wide'); }); if (m) m.innerHTML = l2Open[k] ? l2More(k, 1, '') : ''; G[k] = { items, m, n: items.length }; });
    if (!big) return;
    const word = (k, n) => k === 'debt' ? plural(n, 'клієнт', 'клієнти', 'клієнтів') : k === 'brd' ? plural(n, 'пункт', 'пункти', 'пунктів') : plural(n, 'машина', 'машини', 'машин');
    const wide = () => { if (G.urg) G.urg.items.forEach((e, i) => e.classList.toggle('l2-wide', G.urg.n === 1 && i === 0)); };   // одна картка — на всю ширину, без пустоти поруч
    // заповнюємо блоки по черзі: [блок, скільки показати, обов'язково]. Обов'язкове — 1 картка Термінового, 1 рядок «Шукати вантаж», 1 пункт кордону, 1 борг;
    // далі — другий рядок пошуку, усе Термінове, решта пошуку; що не влізло — «ще N ›». Невдалий крок не зупиняє наступні.
    const PLAN = [['.l2-colL', window.innerWidth >= 1400 ? [['urg', 1, 1], ['srch', 99, 1], ['urg', 99, 0]] : [['urg', 1, 1], ['srch', 1, 1], ['urg', 99, 0], ['srch', 99, 0]]], ['.l2-colR', [['brd', 1, 1], ['debt', 1, 1], ['debt', 99, 0], ['brd', 99, 0]]]];
    let bad = false;
    PLAN.forEach(([sel, steps]) => { const col = box.querySelector(sel); if (!col) return; const over = () => col.scrollHeight > col.clientHeight + 1;
      const ks = [...new Set(steps.map(x => x[0]))].filter(k => G[k] && !l2Open[k]); ks.forEach(k => { G[k].items.forEach(e => e.hidden = true); G[k].n = 0; }); wide();
      const mark = () => ks.forEach(k => { const g = G[k], hid = g.items.length - g.n; if (g.m) g.m.innerHTML = l2More(k, hid, word(k, hid)); });   // «ще N ›» у заголовку — міряємо разом з ним
      mark();
      steps.forEach(([k, tgt, must]) => { const g = G[k]; if (!g || l2Open[k]) return;
        while (g.n < Math.min(tgt, g.items.length)) { g.items[g.n].hidden = false; g.n++; wide(); mark(); if (!must && over()) { g.items[--g.n].hidden = true; wide(); mark(); break; } } });
      if (over()) bad = true; });
    // без пустот: верхня частина — за вмістом колонок, залишок віддаємо «Тижню» (більше подій на день)
    if (!bad) { const top = box.querySelector('.l2-top'), need = Math.max(...[...box.querySelectorAll('.l2-col')].map(c => [...c.children].filter(e => !e.hidden).reduce((a, e) => a + e.offsetHeight, 0) + 12 * Math.max(0, [...c.children].filter(e => !e.hidden).length - 1)));
      if (top && need < top.clientHeight - 4) { top.style.flex = '0 0 ' + need + 'px'; const wk = $('l2Week'), wd = wk && wk.querySelector('.l2-wd');
        if (wk && wd && h0()) { const free = wk.parentNode.clientHeight - [...box.children].reduce((a, e) => a + e.offsetHeight, 0) - 10 * (box.children.length - 1); const line = 17, most = Math.max(1, ...l2.week.map(d => d.items.length)), cap = Math.min(most, Math.max(1, Math.floor((wd.clientHeight + free - 26) / line)));
          if (cap > 1) { l2WkCap = cap; wk.innerHTML = l2WeekHtml(l2, false);   // без l2-grow: «Тиждень» за вмістом (нарада 08.12)
            // події можуть займати 2 рядки — зменшуємо, доки жоден день не переповнений (без прихованого переповнення)
            const ovr = () => [...wk.querySelectorAll('.l2-wd')].some(e => e.scrollHeight > e.clientHeight + 1);
            while (l2WkCap > 1 && ovr()) { l2WkCap--; wk.innerHTML = l2WeekHtml(l2, false); } } } } }
    if (!bad) { const wk = $('l2Week'); while (wk && l2WkCap > 1 && box.scrollHeight > box.clientHeight + 1) { l2WkCap--; wk.innerHTML = l2WeekHtml(l2, false); }
      // залишок висоти — Термінове/Шукати вантаж отримують верх (top flex 1), а не пустота під «Тижнем»
      const tp = box.querySelector('.l2-top'), used = [...box.children].reduce((a, e) => a + e.offsetHeight, 0) + 10 * (box.children.length - 1);
      if (tp && used < box.clientHeight - 4) { tp.style.flex = '0 0 ' + (tp.offsetHeight + box.clientHeight - used - 2) + 'px';
        // у звільнене місце — ще машини Термінового / Шукати вантаж, поки колонка не переповнена
        const colL = box.querySelector('.l2-colL'), ov = () => colL.scrollHeight > colL.clientHeight + 1;
        const fill = () => ['urg', 'srch'].forEach(k => { const g = G[k]; if (!g || l2Open[k]) return; while (g.n < g.items.length) { g.items[g.n].hidden = false; g.n++; if (ov()) { g.items[--g.n].hidden = true; break; } }
          const hid = g.items.length - g.n; if (g.m) g.m.innerHTML = l2More(k, hid, word(k, hid)); });
        fill(); } }
    // нарада 08.12: машини Термінового й «Шукати вантаж» важливіші за подробиці Тижня — якщо не всі влізли, події Тижня в один рядок, місце — їм
    const hidU = g => g && g.n < g.items.length;
    if (!bad && ((G.urg && !l2Open.urg && hidU(G.urg)) || (G.srch && !l2Open.srch && hidU(G.srch))) && !box.classList.contains('l2-wk1')) {
      const tp = box.querySelector('.l2-top'), wk = $('l2Week'), h0w = wk.offsetHeight; box.classList.add('l2-wk1'); const gain = h0w - wk.offsetHeight;
      const n0 = G.urg.n + (G.srch ? G.srch.n : 0), f0 = tp ? tp.style.flex : '';
      if (tp && gain > 0) { tp.style.flex = '0 0 ' + (tp.offsetHeight + gain) + 'px'; const colL = box.querySelector('.l2-colL'), g = G.urg;
        [G.urg, G.srch].forEach((g, j) => { if (!g || l2Open[j ? 'srch' : 'urg']) return; const k = j ? 'srch' : 'urg';
          while (g.n < g.items.length) { g.items[g.n].hidden = false; g.n++; if (colL.scrollHeight > colL.clientHeight + 1) { g.items[--g.n].hidden = true; break; } }
          if (g.m) g.m.innerHTML = l2More(k, g.items.length - g.n, word(k, g.items.length - g.n)); }); }
      // запобіжник: верх не більший, ніж дозволяє висота (без прихованого переповнення) — інакше прибираємо останні додані рядки
      if (tp && box.scrollHeight > box.clientHeight + 1) { tp.style.flex = '0 0 ' + (tp.offsetHeight - (box.scrollHeight - box.clientHeight) - 1) + 'px'; const colL = box.querySelector('.l2-colL');
        [G.srch, G.urg].forEach((g, j) => { if (!g) return; const k = j ? 'urg' : 'srch'; while (g.n > 1 && colL.scrollHeight > colL.clientHeight + 1) { g.items[--g.n].hidden = true; } if (g.m) g.m.innerHTML = l2More(k, g.items.length - g.n, word(k, g.items.length - g.n)); }); }
      if (G.urg.n + (G.srch ? G.srch.n : 0) === n0) { box.classList.remove('l2-wk1'); if (tp) tp.style.flex = f0; } }   // не допомогло — Тиждень як був
    // полірування 08.12: «Борги» — за висотою вмісту (підсумок одразу під рядками); залишок правої колонки — «Кордону» (рядки таблиці рівномірно)
    if (!bad) { const brd = $('l2Brd'); if (brd) brd.classList.add('l2-grow'); }
    // і так не влазить (дуже багато на малому екрані) — не обрізаємо, а дозволяємо гортати сторінку
    if (bad) { box.classList.remove('l2-fix'); box.style.height = ''; Object.keys(G).forEach(k => { const g = G[k]; g.items.forEach(e => { e.hidden = false; e.classList.remove('l2-wide'); }); if (g.m) g.m.innerHTML = ''; }); }
  }
  window.addEventListener('resize', () => { if ($('l2') && !$('home').hidden) { clearTimeout(l2Fit.t); l2Fit.t = setTimeout(l2Draw, 150); } });
  function l2Calc(truck) {
    const s = l2 && l2.search.find(x => x.truck === truck), c = s && s.calc; if (!c) return navGo('calc');
    cTrips = [Object.assign(newTrip(), { from: c.from || '', type: s.need === 'по Україні' ? 'По Україні' : 'Міжнародний' })];
    $('cDate').value = cDateShow(c.date || ''); $('cTruck').value = ''; $('cTruck').dataset.want = c.truck || '';
    navGo('calc');
  }
  async function l2Plan(trip, iso) {
    const it = l2 && l2.urgent.flatMap(u => u.items).find(i => i.src && i.src.trip === trip), src = it && it.src;
    const v = await askForm('День на кордоні · ' + trip, [{ id: 'd', label: 'Коли машина має бути на кордоні (ДД.ММ.РРРР)', value: dd(iso) + '.' + String(iso).slice(0, 4) }], 'Зберегти',
      src ? (src.planSrc === 'логіст' ? 'Зараз — день, який вказали ви. Порожнє поле — повернути прогноз програми.' : 'Прогноз програми: ' + src.why + '.') + (src.q ? ' Черга зараз ' + src.q + (src.grow ? ' (' + src.grow + ')' : '') + ' — від цього дня програма рахує, коли реєструвати в єЧергу.' : '') : '');
    if (!v) return;
    const m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(String(v.d || '').trim()), d = m ? m[3] + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0') : '';
    if (String(v.d || '').trim() && !d) return toast('Дата — у форматі ДД.ММ.РРРР', 'err');
    busy(true); try { await api('trip.border', { trip, date: d, opId: newId() }); toast(d ? '✔ День на кордоні — ' + dd(d) : '✔ Повернуто прогноз програми'); await l2Load(true); } catch (e) { toast(esc(errT(e)), 'err'); } finally { busy(false); }
  }
  function l2Remind(i) {
    const g = l2 && l2.debts.clients[i]; if (!g) return;
    const w = document.createElement('div'); w.className = 'ask-wrap';
    w.innerHTML = '<div class="ask l2-rm" role="dialog" aria-modal="true" aria-labelledby="l2RmT"><h2 id="l2RmT">Нагадати: ' + esc(g.client) + '</h2><p class="muted small">Текст можна підправити. Програма нічого не надсилає сама — відкрийте месенджер чи пошту або скопіюйте.' + (g.rem ? ' Уже нагадано ' + esc(g.rem.dd) + (g.rem.by ? ' (' + esc(g.rem.by) + ')' : '') + '.' : '') + '</p>' +
      '<label class="sr" for="l2RmTx">Текст нагадування</label><textarea id="l2RmTx" rows="9"></textarea><div class="ask-btns l2-rmb"><button type="button" class="primary" data-rm="copy">Копіювати</button><button type="button" data-rm="tg">Telegram</button><button type="button" data-rm="viber">Viber</button><button type="button" data-rm="mail">Пошта</button><button type="button" data-rm="close">Закрити</button></div></div>';
    document.body.appendChild(w); const tx = w.querySelector('textarea'); tx.value = g.text; tx.focus();
    const mark = async () => { try { const r = await api('debt.remind', { trips: g.ids, opId: newId() }); g.rem = { at: r.at, dd: dd(String(r.at).slice(0, 10)), by: r.by }; try { store.set('l2_' + me.login, JSON.stringify(l2)); } catch (e) {} l2Draw(); } catch (e) { toast(esc(errT(e)), 'err'); } };
    w.addEventListener('keydown', e => { if (e.key === 'Escape') w.remove(); });
    w.onclick = async e => { const b = e.target.closest('[data-rm]'); if (!b && e.target !== w) return; const a = b ? b.dataset.rm : 'close', t = tx.value;
      if (a === 'close') return w.remove();
      if (a === 'copy') { try { await navigator.clipboard.writeText(t); toast('Текст скопійовано — вставте клієнту в месенджер чи лист.'); } catch (er) { tx.select(); toast('Виділено — скопіюйте вручну (Ctrl+C)'); return; } }
      else if (a === 'tg') window.open('https://t.me/share/url?url=' + encodeURIComponent(' ') + '&text=' + encodeURIComponent(t), '_blank', 'noopener');
      else if (a === 'viber') location.href = 'viber://forward?text=' + encodeURIComponent(t);
      else if (a === 'mail') location.href = 'mailto:?subject=' + encodeURIComponent('Нагадування про оплату') + '&body=' + encodeURIComponent(t);
      w.remove(); mark(); };
  }
  function l2Bind() {
    const box = $('l2'); if (!box) return;
    box.onclick = e => {
      const t = e.target.closest('[data-l2a],[data-l2truck],[data-l2trip],[data-l2plan],[data-l2calc],[data-l2new],[data-l2rem],[data-l2more],[data-l2go],[data-l2cl]'); if (!t) return;
      const d = t.dataset; if (t.tagName === 'A' && !d.l2go) return;
      e.preventDefault();
      if (d.l2more) { l2Open[d.l2more] = !l2Open[d.l2more]; l2Draw(); const s = $({ urg: 'l2Urg', srch: 'l2Srch', debt: 'l2Debt', conv: 'l2Conv', week: 'l2Week' }[d.l2more]); if (s && l2Open[d.l2more]) s.scrollIntoView({ block: 'nearest', behavior: smooth() }); return; }
      if (d.l2plan) return l2Plan(d.l2plan, d.iso);
      if (d.l2calc) return l2Calc(d.l2calc);
      if (d.l2new) return tripForm(null, { truck: d.l2new });
      // «Можливий рейс» з'явиться разом із нотатками (З-016)
      if (d.l2rem != null) return l2Remind(+d.l2rem);
      if (d.l2cl) { c2F = 'debt'; store.set('c2F', 'debt'); c2Open = d.l2cl; if ($('c2Search')) $('c2Search').value = ''; return navGo('clients'); }   // відкривається саме цей клієнт
      if (d.l2go === 'urg') { const u = $('l2Urg'); if (u) u.scrollIntoView({ block: 'nearest', behavior: smooth() }); return; }
      if (d.l2go === 'clients') { c2F = 'debt'; store.set('c2F', 'debt'); return navGo('clients'); }
      if (d.l2go) return navGo(d.l2go);
      if (d.l2a === 'ech') return echPrepOpen(d.trip);
      if (d.l2a === 'trip' || d.l2a === 'np' || d.l2trip) return openTrip(d.trip || d.l2trip, 'home');   // «Нова пошта» — пакет документів у картці рейсу
      if (d.l2a === 'docs') return navGo('docs');
      if (d.l2a === 'truck' || d.l2truck) return boardTruck(d.truck || d.l2truck);
    };
  }
  /* ── 08.12 НОВА ГОЛОВНА КЕРІВНИКА Й АДМІНА — головна за замовчуванням (рішення власниці: у програмі ще ніхто не працює; макет design4 Main/Phone).
     ?home=v1 — лише аварійний вхід у стару на цей один перегляд (нічого не зберігається). Дані — одна дія home.boss3 (BossV3.gs): сервер рахує все,
     сайт нічого не перераховує. Конвеєр і Тиждень — ті самі компоненти, що в логіста (l2ConvHtml, l2WeekHtml), стан розгортання — l2Open. ── */
  const k3On = () => !!me && KA.indexOf(me.role) >= 0 && l2Want();
  let k3 = null, k3At = 0, k3Err = '';
  const K3CUR = { EUR: '€', UAH: '₴', USD: '$', PLN: 'zł' };
  const k3M = (v, c) => (v < 0 ? '−' : '') + money0(Math.abs(v)) + ' ' + (K3CUR[c] || c);
  const k3Km = (v, c) => (c === 'EUR' ? Number(v).toFixed(2).replace('.', ',') : money0(v)) + ' ' + (K3CUR[c] || c);
  function k3Skel() {
    return '<div id="k3" class="l2 k3"><header class="l2-hd"><h1 id="k3H">Головна</h1><p class="l2-sum" id="k3Sum"></p></header>' +
      '<div class="k3-top"><section class="l2-w k3-need" id="k3Need" aria-labelledby="k3NeedT"></section><section class="l2-w k3-price" id="k3Price" aria-labelledby="k3PriceT"></section></div>' +
      '<section class="l2-w l2-conv" id="k3Conv" aria-labelledby="l2ConvT"></section><section class="l2-w l2-week" id="k3Week" aria-labelledby="l2WeekT"></section>' +
      '<div class="k3-bot" id="k3Bot"></div></div>';
  }
  async function k3Load(force) {
    const nav = navSeq, login = me.login;
    if (!k3) { try { const c = JSON.parse(store.get('k3_' + login) || 'null'); if (c && c.v === 3) k3 = c; } catch (e) {} }
    k3Draw();
    try { const r = await api('home.boss3', force ? { force: true } : {}); if (nav !== navSeq || !me || me.login !== login) return; k3 = r; k3At = Date.now(); k3Err = '';
      try { store.set('k3_' + login, JSON.stringify(r)); } catch (e) {} }
    catch (e) { if (homeNoAction(e)) { homeOldForced = true; k3 = null; try { store.del('k3_' + login); } catch (x) {} if (nav === navSeq) renderHome(); return; } k3Err = errT(e); }
    if (nav === navSeq && $('k3')) k3Draw();
  }
  setInterval(() => { if (me && $('k3') && !$('home').hidden && !document.hidden && Date.now() - k3At >= 5 * 60000) k3Load(); }, 30000);
  // розбивка парку — одна функція для шапки і рядка конвеєра на телефоні (нарада 08.12): «у рейсі · по Україні · не в рейсі»
  const k3Split = (H, f) => (f || (n => n))(H.trip) + ' у рейсі · ' + (f || (n => n))(H.dom) + ' по Україні · ' + (f || (n => n))(H.free) + ' не в рейсі';
  function k3Draw() {
    const box = $('k3'); if (!box) return;
    const h = k3, ph = l2Phone();
    box.classList.toggle('l2-open', Object.keys(l2Open).some(k => l2Open[k]));
    if (!h) { ['k3Need', 'k3Price', 'k3Conv', 'k3Week'].forEach(id => { $(id).innerHTML = k3Err ? '<p class="msg">' + esc(k3Err) + '</p>' : hSk(2); }); $('k3Sum').textContent = k3Err ? '' : 'Завантажую дані…'; $('k3Bot').innerHTML = ''; return; }
    const H = h.head, lnk = (k, n, t, cls) => '<a href="#board" class="' + (cls || '') + '" data-k3b="' + k + '" title="' + esc('Дошка машин: ' + t) + '">' + n + ' ' + t + '</a>';
    const needL = H.need ? '<a href="#k3NeedT" class="l2-red" data-k3go="need">' + H.need + ' ' + plural(H.need, 'справа потребує', 'справи потребують', 'справ потребують') + ' вас</a>' : 'нагального немає';
    $('k3Sum').innerHTML = ph ? lnk('all', H.trucks, plural(H.trucks, 'машина', 'машини', 'машин'), 'k3-hl0') + ' · ' + needL
      : lnk('all', H.trucks, plural(H.trucks, 'машина', 'машини', 'машин'), 'k3-hl0') + ': ' + lnk('trip', H.trip, 'у рейсі') + ', ' + lnk('dom', H.dom, 'по Україні') + ', ' + lnk('free', H.free, 'не в рейсі') + ' · ' + needL + (k3Err ? ' · <span class="l2-red">' + esc(k3Err) + '</span>' : '');
    $('k3Need').innerHTML = k3NeedHtml(h, ph);
    const row = (k, t, v, cls, go) => '<button type="button" class="l2-link"' + (go ? ' data-k3go="' + go + '"' : ' data-l2more="' + k + '" aria-expanded="' + !!l2Open[k] + '"') + '><b>' + t + '</b><span class="' + (cls || '') + '">' + v + ' ›</span></button>';
    const CN = (h.conv && h.conv.n) || {}, nW = (h.week || []).reduce((a, d) => a + d.items.length, 0), PR = h.price || {}, nT = ((PR.intl || {}).rows || []).length + ((PR.ua || {}).rows || []).length, M = h.money;
    const r0 = ((PR.intl || {}).rows || [])[0] || ((PR.ua || {}).rows || [])[0], c0 = r0 && (((PR.intl || {}).rows || [])[0] ? PR.intl.cur : PR.ua.cur);
    $('k3Price').innerHTML = ph && !l2Open.price ? row('price', 'Ціна за км', r0 ? esc(r0.type.toLowerCase() + ' ' + (r0.est ? '≈ ' : '') + k3Km(r0.avg, c0) + '/км') : 'немає рейсів') : k3PriceHtml(h, ph);   // телефон: «тент ≈ 1,27 €/км ›»
    // керівник (нарада 08.12): без крапки «у Терміновому» і без «≈ ср» (справи логіста); телефон — рядок-підсумок «7 у рейсі · 1 на кордоні · 2 не в рейсі ›»
    $('k3Conv').innerHTML = ph && !l2Open.conv ? row('conv', 'Конвеєр парку', k3Split(H)) : l2ConvHtml(h, ph, 'Конвеєр парку', false);
    l2WkCap = 0;
    $('k3Week').innerHTML = ph && !l2Open.week ? row('week', 'Тиждень', nW + ' ' + plural(nW, 'подія', 'події', 'подій')) : l2WeekHtml(h, ph, K3WK);
    ['k3Price', 'k3Conv', 'k3Week'].forEach(id => $(id).classList.toggle('l2-row', ph && !l2Open[{ k3Price: 'price', k3Conv: 'conv', k3Week: 'week' }[id]]));
    // нижній рядок: гроші одним рядком і свіжість даних
    const F = h.fresh || { ok: true, list: [] };
    const ov = M && M.overdue ? Object.keys(M.overdue).filter(c => M.overdue[c]).sort((a, b) => (a === 'EUR' ? -1 : b === 'EUR' ? 1 : 0)) : [];
    const ovH = ov.length ? ov.map(c => '<b class="l2-red tnum">' + esc(k3M(M.overdue[c], c)) + '</b>').join(' · ') : '<b>немає</b>';
    const fr = F.ok ? 'Дані свіжі' : 'Застарілі дані: <span class="l2-amb">' + esc(F.list.map(x => x.t).join(' · ')) + '</span>';   // редактор 08.12
    if (ph) { $('k3Bot').innerHTML = row('', 'Гроші', ov.length ? 'прострочено ' + ov.map(c => k3M(M.overdue[c], c)).join(' · ') : 'немає прострочених', ov.length ? 'l2-red' : '', 'money') +
      '<button type="button" class="k3-fr' + (F.ok ? '' : ' l2-amb') + '" data-k3go="health" title="' + esc(F.rules || '') + '">' + (F.ok ? 'Дані свіжі' : 'Застарілі дані: ' + esc(F.list.map(x => x.t).join(' · '))) + ' ›</button>'; }
    else $('k3Bot').innerHTML = '<span class="k3-mon" title="' + esc(M ? 'Гроші: прострочено ' + (ov.length ? ov.map(c => k3M(M.overdue[c], c)).join(' · ') : 'немає') + ' · понад 60 днів — ' + (M.old.clients || 'немає') + ' · без рахунку ' + (M.inv.trips || 0) : '') + '">' + (M ? '<a href="#debts" data-k3go="money" title="' + esc((M.labels && M.labels.overdue) || 'прострочено') + ' — «Боржники»">Прострочено ' + ovH + '</a> · <a href="#debts" data-k3go="money" title="' + esc((M.labels && M.labels.old) || '') + '">' + (M.old.clients ? 'понад 60 днів — ' + M.old.clients + ' ' + plural(M.old.clients, 'клієнт', 'клієнти', 'клієнтів') : 'давніх боргів (понад 60 днів) немає') + '</a> · ' +
        '<a href="#inv" data-k3go="inv">' + (M.inv.trips ? M.inv.trips + ' ' + plural(M.inv.trips, 'рейс', 'рейси', 'рейсів') + ' без рахунку' : 'рахунки виставлено на всі рейси') + ' ›</a>' : 'Гроші: немає даних') + '</span>' +
      '<a href="#health" class="k3-fr" data-k3go="health" title="' + esc((F.ok ? 'Дані свіжі' : F.list.map(x => x.t).join(' · ')) + ' — ' + (F.rules || '')) + '">' + fr + ' ›</a>';
    k3Fit();
  }
  /* «Потребує мене» (полірування 08.12): фон рядка нейтральний, стан — смуга зліва й колір заголовка; категорія — тихий тег у стилі фішок конвеєра
     (обведення, значок, однакова ширина); головна дія одна — весь рядок відкриває справу; «Доручити» — мала вторинна кнопка. Текст у два яруси. */
  const K3TAG = { driver: ['Водій', '<circle cx="10" cy="6" r="3"/><path d="M4 17c.8-3.4 3.2-5 6-5s5.2 1.6 6 5"/>'], probs: ['Проблема', '<path d="M10 3 2.5 16.5h15z"/><path d="M10 8v4M10 14.2v.1"/>'],
    debtor: ['Боржник', '<circle cx="10" cy="10" r="7"/><path d="M7.5 8.2h5M7.5 11.2h5M11 6.5c-2.6 0-3 1.4-3 3.5s.4 3.5 3 3.5"/>'], trip: ['Рейс', '<path d="M2 13V6h10v7M12 9h3.5l2.5 2.5V13"/><circle cx="6" cy="14.5" r="1.5"/><circle cx="14.5" cy="14.5" r="1.5"/>'],
    truck: ['Машина', '<path d="M2 13V6h10v7M12 9h3.5l2.5 2.5V13"/><circle cx="6" cy="14.5" r="1.5"/><circle cx="14.5" cy="14.5" r="1.5"/>'], report: ['Звіт', '<path d="M5 2.5h7l3 3v12H5z"/><path d="M8 9h5M8 12h5"/>'] };
  const k3Tag = a => { const T = K3TAG[a && a.a] || [(a && a.l) || 'Справа', '<circle cx="10" cy="10" r="6"/>'];
    return '<span class="k3-tag"><svg viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' + T[1] + '</svg>' + esc(T[0]) + '</span>'; };
  function k3NeedHtml(h, ph) {
    const N = h.need || [];
    if (!N.length) return l2H('k3NeedT', 'Потребує мене', 'нічого — логісти, бухгалтер і механік справляються самі');
    const r = (n, i) => { const tip = n.t + (n.s ? ' · ' + n.s : '') + (n.assigned ? ' · доручено ' + n.assigned.dd + (n.assigned.text ? ': ' + n.assigned.text : '') : '') + ' — відкрити';
      const as = n.assigned ? '<span class="k3-as" title="' + esc('Доручено ' + n.assigned.dd + (n.assigned.by ? ' (' + n.assigned.by + ')' : '') + ': ' + n.assigned.text) + '">доручено ' + esc(n.assigned.dd) + '</span> · ' : '';
      return '<div class="k3-r ' + (n.lvl === 'bad' ? 'k3-bad' : 'k3-warn') + '" data-fit-i>' +
        '<button type="button" class="k3-rt" data-k3act="' + i + '" title="' + esc(tip) + '">' + k3Tag(n.act) + '<span class="k3-tx"><b class="l2-t1">' + esc(n.t) + '</b><span class="l2-s l2-t2">' + as + esc(n.s || '') + '</span></span></button>' +
        (me.viewAs ? '' : '<button type="button" class="k3-asb" data-k3as="' + i + '" title="Доручити справу логісту з коментарем">Доручити</button>') + '</div>'; };
    return l2H('k3NeedT', 'Потребує мене', 'що інші не вирішать самі · найтерміновіше вгорі', '<span class="l2-mf" data-fitm="need"></span>') + '<div class="k3-rs" data-fit="need">' + N.map(r).join('') + '</div>';
  }
  function k3PriceHtml(h, ph) {
    const P = h.price;
    if (!P || P.error) return l2H('k3PriceT', 'Ціна за км', P && P.error ? esc(P.error) : 'немає даних');
    // нарада 08.12: у кожної групи — заголовки колонок; прибуток — «за 30 днів · на 1 кругорейс · кругорейсів»; виноски видимі
    const hd = (title, a, b, c, tip) => '<span class="k3-ph"' + (tip ? ' title="' + esc(tip) + '"' : '') + '>' + esc(title) + '</span><span class="k3-ch">' + a + '</span><span class="k3-ch">' + b + '</span><span class="k3-ch">' + c + '</span>';
    let hd1 = false;   // заголовки колонок — лише в першої групи цін; наступна — підзаголовок на всю ширину
    const grp = (G, title, k) => !G || !G.rows.length ? '' : (hd1 ? '<span class="k3-ph k3-pw">' + esc(title) + '</span>' : (hd1 = true, hd(title, 'середня', 'від–до', 'рейсів'))) + G.rows.map(r => '<button type="button" class="k3-pt" data-k3res="' + k + '|' + esc(r.type) + '" title="' + esc(r.type + ': ' + r.n + ' ' + plural(r.n, 'рейс', 'рейси', 'рейсів') + ', ' + money0(r.km) + ' км' + (r.est ? ' · ≈ частина км — оцінка (немає GPS чи «Км» рейсу)' : '') + (r.conv ? ' · ' + r.conv + ' — фрахт в іншій валюті, за курсом НБУ' : '') + ' — у «Результат»') + '">' + esc(r.type) + '</button>' +
      '<b class="tnum k3-pa">' + (r.est ? '≈ ' : '') + esc(k3Km(r.avg, G.cur)) + '</b><span class="tnum l2-s"' + (r.n < 3 ? ' title="діапазон — від 3 рейсів">' : '>' + esc(k3Km(r.lo, G.cur).replace(/ [^ ]+$/, '') + '–' + k3Km(r.hi, G.cur).replace(/ [^ ]+$/, ''))) + '</span><span class="tnum l2-s" title="рейсів">' + r.n + '</span>').join('');
    const body = grp(P.intl, 'Міжнародні, €/км', 'intl') + grp(P.ua, 'Україна, ₴/км, без ПДВ', 'ua');
    const PF = P.profit || {}, pc = Object.keys(PF).sort((a, b) => (a === 'EUR' ? -1 : 1));
    const F = P.facts || {}, ftip = (P.rates && P.rates.now ? 'Курс — поточний НБУ (на дату рейсу в базі немає). ' : '') + 'Україна — без ПДВ. Калькулятор рейсу на кожен кругорейс за 30 днів (з простоєм після нього). Факт: паливо (GPS) — ' + (F.fuel || 0) + ' з ' + (F.trips || 0) + ' рейсів, зарплата — ' + (F.salary || 0) + ' з ' + (F.trips || 0) + '; дороги — оцінка калькулятора.';
    // прибуток — рядками тієї ж сітки: група · сума за 30 дн · на кругорейс · скільки кругорейсів
    const prof = pc.length ? hd('Прибуток ≈', 'за ' + P.days + ' ' + plural(P.days, 'день', 'дні', 'днів'), window.innerWidth < 1400 ? '<span title="на 1 кругорейс">на 1 кругор.</span>' : 'на 1 кругорейс', window.innerWidth < 1400 ? '<span title="кругорейсів">кругор.</span>' : 'кругорейсів', ftip) + pc.map(c => '<span class="k3-pt0" title="' + esc(ftip) + '">' + (c === 'EUR' ? 'Міжнародні' : 'Україна') + '' + '</span>' +
      '<b class="tnum k3-pa' + (PF[c].sum < 0 ? ' k3-loss" title="збиток' : '') + '">' + '≈ ' + esc(k3M(PF[c].sum, c)) + '</b><span class="tnum l2-s">' + (PF[c].avg != null ? esc(k3M(PF[c].avg, c)) : '—') + '</span><span class="tnum l2-s" title="' + esc(PF[c].circles + ' ' + plural(PF[c].circles, 'кругорейс', 'кругорейси', 'кругорейсів') + (PF[c].partial ? ', з них неповних: ' + PF[c].partial + ' (частина рейсів поза 30 днями або випала з розрахунку — без км, фрахту чи з невідомою валютою)' : '')) + '">' + PF[c].circles + (PF[c].partial ? '*' : '') + '</span>').join('') : '';
    const anyEst = [].concat((P.intl || {}).rows || [], (P.ua || {}).rows || []).some(r => r.est) || pc.some(c => PF[c].est), anyPart = pc.some(c => PF[c].partial);
    return l2H('k3PriceT', 'Ціна за км', P.empty != null ? 'порожній пробіг ' + P.empty + ' %' : '', '<button type="button" class="l2-hl" data-k3res="" title="' + esc(P.days + ' днів · кругорейс на всі км, разом із порожніми · без рейсів до ' + P.minKm + ' км') + '">Результат ›</button>') + (body || prof ? '<div class="k3-pg">' + body + prof + '</div>' : '<p class="l2-s">За 30 днів немає рейсів понад ' + P.minKm + ' км з км і фрахтом.</p>') +
      // коли є місце (k3Fit) — подробиці розрахунку, щоб картка не мала порожнього низу
      (anyEst || anyPart ? '<p class="k3-fn l2-s">' + [anyEst ? '≈ — км частково оцінені' : '', anyPart ? '* частина рейсів поза ' + P.days + ' днями' : ''].filter(Boolean).join(' · ') + '</p>' : '') +
      [['У розрахунку ' + P.n + ' ' + plural(P.n, 'рейс', 'рейси', 'рейсів') + (P.short ? ' · до ' + P.minKm + ' км — ' + P.short : '') + (P.noKm ? ' · без км — ' + P.noKm : '') + (P.badCur ? ' · невідома валюта — ' + P.badCur : ''), (P.badCurIds || []).join(', ')],
        ['Факт: паливо (GPS) — ' + (F.fuel || 0) + ' з ' + (F.trips || 0) + ', зарплата — ' + (F.salary || 0) + ' з ' + (F.trips || 0) + '; дороги — оцінка'],
        [P.rates && P.rates.now ? 'Курс — поточний НБУ (на дату рейсу немає)' : 'Курс НБУ — на дату рейсу']].map(x => '<p class="k3-px l2-s" title="' + esc(x[1] || x[0]) + '">' + esc(x[0]) + '</p>').join('') +
      (P.badCur ? '<p class="k3-pl l2-s"><span class="l2-amb" title="' + esc((P.badCurIds || []).join(', ')) + '">невідома валюта в ' + P.badCur + ' ' + plural(P.badCur, 'рейсі', 'рейсах', 'рейсах') + ' — не враховано</span></p>' : '') +
      '<p class="k3-pf l2-s"><span class="k3-pm">' + P.days + ' днів · кругорейс на всі км, разом із порожніми · без рейсів до ' + P.minKm + ' км</span></p>';
  }
  /* один екран від 1200 × 600: «Потребує мене» — скільки влізе, решта «ще N ›»; залишок висоти — «Тижню» (без пустот) */
  function k3Fit() {
    const box = $('k3'); if (!box) return;
    const ph = l2Phone(), big = !ph && window.innerWidth >= 1200 && window.innerHeight >= 560 && !box.classList.contains('l2-open');
    box.style.height = big ? Math.max(520, window.innerHeight - box.getBoundingClientRect().top - window.scrollY - 12) + 'px' : '';
    box.classList.toggle('l2-fix', big); box.classList.remove('k3-tight');
    const top = box.querySelector('.k3-top'); if (top) { top.style.flex = ''; top.classList.remove('k3-al'); } if ($('k3Week')) $('k3Week').classList.remove('l2-grow');
    const list = box.querySelector('[data-fit="need"]'), m = box.querySelector('[data-fitm="need"]'), items = list ? [...list.querySelectorAll('[data-fit-i]')] : [];
    const pr = $('k3Price'), pxs = pr ? [...pr.querySelectorAll('.k3-px')] : [];
    items.forEach(e => e.hidden = false); pxs.forEach(e => e.hidden = !!big); if (m) m.innerHTML = l2Open.need ? l2More('need', 1, '') : '';
    // телефон (полірування 08.12): 5 справ і «ще N ›»
    if (ph && !l2Open.need && items.length > 5) { items.slice(5).forEach(e => e.hidden = true); if (m) m.innerHTML = l2More('need', items.length - 5, plural(items.length - 5, 'справа', 'справи', 'справ')); }
    if (!big || !top || !pr) return;
    const prOver = () => pr.scrollHeight > pr.clientHeight + 1 || top.scrollHeight > top.clientHeight + 1;   // «Ціна» за вмістом (k3-al) може вилізти за верхній ряд — теж переповнення
    if (pr.scrollHeight > pr.clientHeight + 1) box.classList.add('k3-tight');   // мало висоти: щільніше (без підпису методики), але всі числа видно
    const sec = $('k3Need'), over = () => sec.scrollHeight > sec.clientHeight + 1 || top.scrollHeight > top.clientHeight + 1;
    if (!l2Open.need && items.length) { items.forEach(e => e.hidden = true); let n = 0;
      const mark = () => { if (m) m.innerHTML = l2More('need', items.length - n, plural(items.length - n, 'справа', 'справи', 'справ')); };
      while (n < items.length) { items[n].hidden = false; n++; mark(); if (n > 1 && over()) { items[--n].hidden = true; mark(); break; } } }
    // верх — за вмістом вищого з двох блоків; у «Ціні» залишок висоти — подробиці розрахунку
    const nat = el => { const ch = [...el.children].filter(e => !e.hidden); return ch.reduce((a, e) => a + e.offsetHeight, 0) + 6 * Math.max(0, ch.length - 1) + 22; };
    const need = Math.max(nat(sec), nat(pr));
    if (need < top.clientHeight - 4) { top.style.flex = '0 0 ' + need + 'px'; top.classList.add('k3-al'); }   // верхній ряд — за вмістом; нижчий блок не тягнеться до вищого
    for (const e of pxs) { e.hidden = false; if (prOver()) e.hidden = true; }   // кожен рядок подробиць — якщо влазить (довший може не влізти, коротший далі — так)
    // «Тиждень» — стільки подій на день, скільки є і скільки влазить; без високих порожніх клітинок
    const used = () => [...box.children].reduce((a, e) => a + e.offsetHeight, 0) + 8 * (box.children.length - 1);
    const wk = $('k3Week'), wd = wk && wk.querySelector('.l2-wd'), most = Math.max(1, ...((k3 && k3.week) || []).map(d => d.items.length));
    if (wk && wd && k3) { const free = box.clientHeight - used(), capF = Math.max(1, Math.floor((wd.clientHeight + free - 26) / 17)), cap = Math.min(most, capF);
      if (cap > 1) { l2WkCap = cap; wk.innerHTML = l2WeekHtml(k3, false, K3WK); while (l2WkCap > 1 && used() > box.clientHeight) { l2WkCap--; wk.innerHTML = l2WeekHtml(k3, false, K3WK); } } }   // без l2-grow: клітинки — за подіями, не розтягуються
    if (used() < box.clientHeight - 4) box.style.height = 'auto';   // місця більше, ніж вмісту, — висота за вмістом
    if (box.scrollHeight > box.clientHeight + 2 || prOver()) { box.classList.remove('l2-fix', 'k3-tight'); box.style.height = ''; top.style.flex = ''; items.forEach(e => e.hidden = false); pxs.forEach(e => e.hidden = false); if (m) m.innerHTML = ''; }   // і так не влазить — не обрізаємо, гортаємо сторінку
  }
  window.addEventListener('resize', () => { if ($('k3') && !$('home').hidden) { clearTimeout(k3Fit.t); k3Fit.t = setTimeout(k3Draw, 150); } });
  /** Число в шапці → Дошка машин саме з цими машинами (ID від сервера — ті самі, що в Конвеєрі). */
  function k3Board(k) {
    const H = k3 && k3.head; if (!H) return navGo('board');
    if (k === 'all') { bFilter = 'all'; store.set('bFilter', 'all'); return navGo('board'); }
    const L = { trip: 'у рейсі', dom: 'по Україні', free: 'не в рейсі' }; bIds = new Set((H.ids && H.ids[k]) || []); BF.ids[0] = L[k] || 'вибрані'; bFilter = 'ids'; $('bSearch').value = ''; openBoard();
  }
  async function k3Assign(i) {
    const n = k3 && k3.need[i]; if (!n) return;
    const v = await askForm('Доручити логісту', [{ id: 't', label: 'Що зробити (логіст побачить у «Журналі змін»)', value: '', req: true }], 'Доручити', n.t + (n.s ? ' · ' + n.s : ''));
    if (!v || !v.t) return;
    busy(true); try { const r = await api('boss.assign', { key: n.key, text: v.t, opId: newId() }); n.assigned = { dd: r.dd, by: r.by, text: v.t }; try { store.set('k3_' + me.login, JSON.stringify(k3)); } catch (e) {} k3Draw(); toast('✔ Доручено — записано в «Журнал змін»'); }
    catch (e) { toast(esc(errT(e)), 'err'); } finally { busy(false); }
  }
  function k3Act(i) {
    const n = k3 && k3.need[i], a = n && n.act; if (!a) return;
    if (a.a === 'trip' && a.trip) return openTrip(a.trip, 'home');
    if (a.a === 'truck' && a.truck) return boardTruck(a.truck);
    if (a.a === 'driver') return openPark('drivers');
    if (a.a === 'probs') return openProbs();
    if (a.a === 'report') return openSheetQ('Кругорейси', a.circle || '');
    if (a.a === 'debtor') { const c = a.name || a.client; dbOld = true; return openDebts().then(() => { if ($('dbSearch')) { $('dbSearch').value = c; if (debts) renderDebts(); } }); }
  }
  function k3Bind() {
    const box = $('k3'); if (!box) return;
    box.onclick = e => {
      const t = e.target.closest('[data-k3act],[data-k3as],[data-k3b],[data-k3go],[data-k3res],[data-l2more],[data-l2truck],[data-l2go]'); if (!t) return;
      const d = t.dataset; e.preventDefault();
      if (d.l2more) { l2Open[d.l2more] = !l2Open[d.l2more]; k3Draw(); const s = $({ need: 'k3Need', price: 'k3Price', conv: 'k3Conv', week: 'k3Week' }[d.l2more]); if (s && l2Open[d.l2more]) s.scrollIntoView({ block: 'nearest', behavior: smooth() }); return; }
      if (d.k3act != null) return k3Act(+d.k3act);
      if (d.k3as != null) return k3Assign(+d.k3as);
      if (d.k3b) return k3Board(d.k3b);
      if (d.k3res != null) return openResult(d.k3res);
      if (d.k3go === 'need') { const u = $('k3Need'); if (u) u.scrollIntoView({ block: 'nearest', behavior: smooth() }); return; }
      if (d.k3go === 'money') return navGo('debts');
      if (d.k3go) return navGo(d.k3go);
      if (d.l2go) return navGo(d.l2go);
      if (d.l2truck) return boardTruck(d.l2truck);
    };
  }
  /** «Результат» з фільтром типу (з «Ціни за км»). Деталізацію за рейсами буде зроблено окремо — поки ті самі числа, що на головній. */
  function openResult(f) {
    show('result'); const P = k3 && k3.price, [g, type] = String(f || '').split('|');
    $('resTitle').textContent = 'Результат' + (type ? ' · ' + type + (g === 'ua' ? ', Україна' : ', міжнародні') : '');
    if (!P) { $('resBody').innerHTML = '<p class="muted">Немає даних — відкрийте головну.</p>'; return; }
    const G = [['intl', 'Міжнародні, € за км'], ['ua', 'Україна, ₴ за км']].filter(([k]) => !g || k === g);
    $('resBody').innerHTML = '<p class="muted small">' + P.days + ' днів (' + dd(P.from) + '–' + dd(P.today) + ') · кругорейс на всі км, разом із порожніми · без рейсів до ' + P.minKm + ' км. Деталізація за рейсами — наступним кроком.</p>' +
      G.map(([k, t]) => { const R = (P[k] || { rows: [] }).rows.filter(r => !type || r.type === type), cur = (P[k] || {}).cur;
        return '<section class="card"><h2>' + esc(t) + '</h2>' + (R.length ? '<table class="res-t"><thead><tr><th scope="col">Тип</th><th scope="col">Середня</th><th scope="col">Від–до</th><th scope="col">Рейсів</th><th scope="col">Км</th></tr></thead><tbody>' +
          R.map(r => '<tr><th scope="row">' + esc(r.type) + '</th><td class="tnum">' + (r.est ? '≈ ' : '') + esc(k3Km(r.avg, cur)) + '</td><td class="tnum">' + esc(k3Km(r.lo, cur) + ' – ' + k3Km(r.hi, cur)) + '</td><td class="tnum">' + r.n + '</td><td class="tnum">' + money0(r.km) + '</td></tr>').join('') + '</tbody></table>' : '<p class="muted">Рейсів немає.</p>') + '</section>'; }).join('');
  }
  function renderHome() {
    bpRescue();   // v51: панель рейсу могла бути в правій колонці головної — повернути на дошку до перемальовування
    const office = isOffice(), m51 = !!me && me.role === 'логіст';
    if (office) { document.body.classList.add('nav-on'); userRender(); navRender(); }
    $('homeTitle').textContent = me.role === 'бухгалтер' ? 'Зробити' : m51 || (office && KA.indexOf(me.role) >= 0) ? 'Головна' : office ? hGreet() : 'Кабінет: ' + me.role;   // 02.12 (власниця): керівнику без «Добрий день»
    $('homeHint').textContent = m51 || me.role === 'бухгалтер' ? '' : office ? hDateLine() : HINT[me.role] || '';
    const can = new Set(sheets.map(s => s.name));
    const box = $('tiles'); box.innerHTML = '';
    (office ? [] : TILES[me.role] || []).forEach(t => {   // плитки-розділи лишились лише у водія (у нього вони сховані за нижньою стрічкою); офіс — меню (v47)
      const b = document.createElement('button'); b.className = 'tile';
      const ok = t.action || (t.sheet && can.has(t.sheet));
      if (!ok) b.classList.add('soon');
      b.innerHTML = '<b></b><span></span>';
      b.querySelector('b').textContent = t.title;
      b.querySelector('span').textContent = ok ? (t.hint || '') : 'скоро';
      if (ok) b.onclick = () => t.action === 'truck' ? openTruck() : t.action === 'exp' ? openExp() : t.action === 'mypay' ? openPay('pay') : t.action === 'mytrips' ? openPay('trips') : openSheet(t);
      box.appendChild(b);
    });
    $('homeWork').innerHTML = ''; $('tiles').hidden = office; hHome = false; if ($('drvOutBox')) $('drvOutBox').innerHTML = ''; drvBar(false);
    if (me.role === 'водій') {
      $('homeTitle').textContent = 'Мій рейс'; $('homeHint').textContent = ''; $('tiles').hidden = true; drvBar(true);
      // один запит паралельно з другим і один показ екрана: без проміжних «Завантаження…» → картка → «Мій рейс»
      let cache = null; try { cache = JSON.parse(store.get('homeDrv') || 'null'); } catch (e) {}
      if (cache && cache.login === me.login) drawDriverHome(cache.st, cache.sv); else $('homeWork').innerHTML = '<div class="card tkwork"><p class="muted">Завантажую ваш рейс…</p></div>';
      const nav = navSeq + 1;   // show('home') нижче
      if (!tc) { try { tc = JSON.parse(store.get('tacho_' + me.login) || 'null'); } catch (e) {} }
      const calls = [{ action: 'truck.state' }, { action: 'trip.status' }, { action: 'tacho' }]; if (!meFresh) calls.push({ action: 'me' });
      apiBatch(calls).then(([st, sv, tr, mr]) => {
        if (st instanceof Error) throw st; if (sv instanceof Error) sv = null;
        if (tr && !(tr instanceof Error)) { tc = tr; saveHomeTc(); if (nav === navSeq) renderTimeBox(); }
        if (mr && !(mr instanceof Error)) { meFresh = true; enter(mr, true); }
        const fresh = JSON.stringify({ login: me.login, st, sv });
        if (store.get('homeDrv') !== fresh) { store.set('homeDrv', fresh); if (nav === navSeq) drawDriverHome(st, sv); }
        else { tk = st; stCur = sv; }
      }).catch(e => { if (nav === navSeq && !cache) $('homeWork').innerHTML = errBox(e); });
    }
    show('home'); setTimeout(tour, 700);
    const v2 = m51 && l2On();   // 07.12: нова головна логіста — за перемикачем
    const v3 = k3On();          // 08.12: нова головна керівника й адміна — за замовчуванням (?home=v1 — стара)
    if (office) { $('homeWork').innerHTML = v3 ? k3Skel() : v2 ? l2Skel() : m51 ? lhSkel() : (KA.indexOf(me.role) >= 0 ? '<div id="pnlBox"></div>' : '') + (hRole() ? '<div id="hwBox"></div>' : ''); if (v3) k3Bind(); else if (v2) l2Bind(); else if (m51) { mDropId = ''; lhBind(); navAuto(); } homeExtras(); }
    if (v3) k3Load(); else if (me.role === 'керівник' || me.role === 'адмін') { panelLoad(); bossLoad(); }
    if (v2) l2Load(); else if (!v3 && hRole()) logLoad();   // логіст; керівник і адмін — ті самі віджети під «Панеллю дня» (v48)
  }
  function hGreet() { const h = new Date().getHours(); return h < 5 ? 'Добрий вечір' : h < 12 ? 'Доброго ранку' : h < 18 ? 'Добрий день' : 'Добрий вечір'; }
  function hDateLine() { const d = new Date(); return me.name + ' · ' + d.toLocaleDateString('uk-UA', { weekday: 'long', day: 'numeric', month: 'long' }) + ' · тиждень ' + isoWeek(d).w; }
  /** Разова підказка «Розділи тепер у меню» і (бухгалтер, механік) закріплене — швидкими кнопками на головній. */
  function homeExtras() {
    const w = $('homeWork'), old = document.querySelector('.navhint'); if (old) old.remove();
    if (!store.get('navhint_v47')) {
      const c = document.createElement('div'); c.className = 'navhint'; c.setAttribute('role', 'note');
      c.innerHTML = '<span class="nh-ar" aria-hidden="true">' + ico(window.innerWidth >= 768 ? 'left' : 'menu') + '</span><p><b>Розділи тепер у меню ' + (window.innerWidth >= 1280 ? 'ліворуч' : window.innerWidth >= 768 ? 'ліворуч (значки) — ☰ відкриває весь список' : '☰ угорі') + '.</b> Зірочкою закріпіть до 4 найпотрібніших. Пошук угорі (клавіша /) знайде машину, рейс, водія чи розділ.</p><button type="button" class="btn small" id="navHintOk">Зрозуміло</button>';
      w.before(c); $('navHintOk').onclick = () => { store.set('navhint_v47', '1'); c.remove(); };
    }
    if (me.role === 'бухгалтер') { w.onclick = null; bzLoad(); return; }   // v59: «Зробити» бухгалтера
    if (me.role === 'механік') {
      const items = navItems(), pins = navPins().map(id => items.find(n => n.id === id)).filter(Boolean);
      // 3-тє коло: «Закріплене» дублювало меню — прибрано, місце віддано документам
      w.innerHTML = '<div id="mechBox"><section class="card"><p class="muted">Завантажую строки документів…</p></section></div>';
      w.onclick = e => { const a = e.target.closest('a[data-nav]'); if (a && !(e.ctrlKey || e.metaKey || e.shiftKey)) { e.preventDefault(); navGo(a.dataset.nav); return; }
        const b = e.target.closest('[data-hgo]'); if (b) { e.preventDefault(); if (b.dataset.grp) { d2K = b.dataset.grp; store.set('d2K', d2K); } navGo(b.dataset.hgo); } };   // рядок відкриває «Документи» на своїй групі
      mechLoad();
    }
  }
  /** З-025 (07.12): головна механіка — строки документів тягачів, причепів і водіїв з «Парку» (ті самі дані й правила, що в «Парку» і «Документах»).
   *  Механіку важливий 30-денний коридор: частина продовжень потребує, щоб машина була на місці (рішення власниці 30.11). */
  async function mechLoad() {
    const nav = navSeq, box = () => $('mechBox');
    let pk = null; try { pk = JSON.parse(store.get('mech_' + me.login) || 'null'); } catch (e) {}
    if (pk) mechDraw(pk);
    try { pk = await api('park'); try { store.set('mech_' + me.login, JSON.stringify({ trucks: pk.trucks, trailers: pk.trailers, drivers: pk.drivers })); } catch (e) {} if (nav === navSeq && box()) mechDraw(pk); }
    catch (e) { if (nav === navSeq && box() && !pk) box().innerHTML = '<section class="card"><p class="msg">' + esc(errT(e)) + '</p></section>'; }
  }
  function mechDraw(pk) {
    const L = [].concat(
      (pk.trucks || []).filter(t => t.active).flatMap(t => (t.docs || []).map(d => Object.assign({}, d, { who: t.id, kind: 'truck', go: 'docs', grp: 'trucks' }))),
      (pk.trailers || []).filter(t => t.active).flatMap(t => (t.docs || []).map(d => Object.assign({}, d, { who: t.plate || t.id, kind: 'trailer', go: 'docs', grp: 'trailers' }))),
      (pk.drivers || []).flatMap(w => (w.docs || []).map(d => Object.assign({}, d, { who: w.name, kind: 'driver', go: 'docs', grp: 'drivers' }))));
    docNorm(L);
    const live = L.filter(d => !d.missing && !d.abroad && d.left != null);
    // правило 1: стан — від сервера (docState_); «16–30 днів» — лише ширший коридор механіка поверх стану «ok» (шкала власниці 30.11)
    const st = d => { const s0 = d.state || (d.odd ? 'odd' : d.left < 0 ? 'over' : d.left <= 15 ? 'soon' : 'ok'); return s0 === 'ok' && d.left <= 30 ? 'near' : s0; };
    const cnt = k => live.filter(d => st(d) === k).length, miss = L.filter(d => d.missing).length;
    const RK = { over: 0, soon: 1, near: 2, odd: 3 }, list = live.filter(d => st(d) !== 'ok').sort((a, b) => RK[st(a)] - RK[st(b)] || a.left - b.left);
    const MAX = Math.max(3, Math.min(12, Math.floor((innerHeight - 340) / 41))), top = list.slice(0, MAX), KIND = { truck: 'тягач', trailer: 'причіп', driver: 'водій' };   // крок 3: головна механіка — в один екран (1536×730 → 6 рядків)
    const PK = { over: 'pk-x', soon: 'pk-r', near: 'pk-a', odd: 'pk-a' };
    const when = d => st(d) === 'odd' ? 'перевірте дату' : d.left < 0 ? 'прострочено ' + (-d.left) + ' дн' : d.left === 0 ? 'сьогодні' : d.left + ' дн';
    const chip = (n, t, cls, go) => '<button type="button" class="b2r ' + (n ? cls : 'zero') + '" data-hgo="' + (go || 'docs') + '"><b class="tnum">' + n + '</b> ' + t + '</button>';
    const head = '<p class="b2rn">' + chip(cnt('over'), 'прострочено', 'bad') + chip(cnt('soon'), 'до 15 дн', 'soonr') + chip(cnt('near'), '16–30 дн', 'near') +
      (cnt('odd') ? chip(cnt('odd'), 'перевірте дату', '') : '') + (miss ? '<button type="button" class="b2r b2q" data-hgo="docs" title="документи без дати «дійсний до» — у «Документах»">' + miss + ' без дати ›</button>' : '') + '</p>';
    const rows = top.length ? '<ul class="b2rl">' + top.map(d => '<li><button type="button" class="b2rb" data-hgo="' + d.go + '" data-grp="' + d.grp + '" title="' + esc(d.who + ' (' + KIND[d.kind] + ') · ' + d.type) + '"><span>' + (d.kind === 'truck' ? mPlate(d.who, 'pl-s') : '<b>' + esc(d.who) + '</b> <span class="muted">' + KIND[d.kind] + '</span>') + ' · ' + esc(d.type) + '</span><span class="pk-c ' + PK[st(d)] + '">' + esc(when(d)) + '</span></button></li>').join('') + '</ul>'
      : '<p class="hcalm">' + svgI(ST_ICO.ok) + ' Документи — нічого не спливає за 30 днів</p>';
    const more = list.length > MAX ? '<p class="mech-more"><button type="button" class="link" data-hgo="docs">ще ' + (list.length - MAX) + ' — у «Документах» ›</button></p>' : '';
    $('mechBox').innerHTML = '<section class="hw bw mech' + (cnt('over') ? ' bw-alert' : '') + '" aria-labelledby="mechT"><div class="hw-h"><h2 id="mechT"><span class="hw-ttl">' + svgI(PROB.doc) + 'Документи · 30 днів</span></h2>' +
      '<span class="hw-meta" title="тягачі, причепи, водії">тягачі, причепи, водії</span></div><div class="hw-b">' + head + rows + more + '</div></section>';
  }

  /** Вихід / водій: прибрати меню, пошук, ім'я ▾. */
  function navOff() {
    document.body.classList.remove('nav-on', 'nav-mini', 'nav-open', 'gs-open'); navOpenNow = false;
    ['nav', 'navRail', 'navScrim', 'navBtn', 'gs', 'gsBtn', 'umenu'].forEach(i => { if ($(i)) $(i).hidden = true; });
    const n = document.querySelector('.navhint'); if (n) n.remove();
  }
  /* ── «Панель дня» керівника й адміна (ідея власниці №1, ADR-088): машини, розрахунки з водіями, нагальне ── */
  let panel = null;
  async function panelLoad() {
    try { const c = JSON.parse(store.get('panel_' + me.login) || 'null'); if (c && !panel) panel = c; } catch (e) {}
    const pb = () => $('pnlBox') || $('homeWork');
    if (panel) panelDraw(); else pb().innerHTML = '<div class="card pnl"><p class="muted">Завантажую панель дня…</p></div>';
    const nav = navSeq;
    try { panel = await api('panel'); try { store.set('panel_' + me.login, JSON.stringify(panel)); } catch (e) {} if (nav === navSeq && !$('home').hidden) panelDraw(); }
    catch (e) { if (!panel) pb().innerHTML = errBox(e); }
  }
  const pnlSums = o => Object.keys(o || {}).filter(k => o[k]).map(k => money(Math.round(o[k])) + ' ' + k).join(' + ');
  function panelDraw() {
    const p = panel, t = p.trucks || {}, pr = p.problems || {}, q = p.payq || {}, ex = p.exp || {}, dc = p.docs || {}, db = p.debts || {};
    const seg = (n, cls, label) => n ? '<span class="pseg ' + cls + '" style="flex:' + n + '" title="' + esc(label + ': ' + n) + '"></span>' : '';
    const lg = (n, cls, label) => '<span class="plg"><i class="' + cls + '"></i>' + esc(label) + ' <b>' + (n || 0) + '</b></span>';
    // Машини: сегментна смуга + 4 плитки з великими числами (нулі приглушені); тривоги — чипами (дизайн 23.11, «тут треба попрацювати над візуалізацією»)
    const tile = (n, cls, label, act) => '<button type="button" class="ptile' + (n ? '' : ' zero') + '" data-pact="' + act + '"><span class="ptn tnum"><i class="' + cls + '"></i>' + (n || 0) + '</span><span class="ptl">' + esc(label) + '</span></button>';
    const trucks = t.error ? '<p class="muted small">Машини: ' + esc(t.error) + '</p>' :
      '<div class="pbar" role="img" aria-label="' + esc('Машини: у рейсі ' + t.trip + ', вільні до 3 днів ' + t.free + ', вільні понад 3 дні ' + t.idle + ', без рейсів ' + t.none) + '">' + seg(t.trip, 'p-trip', 'у рейсі') + seg(t.free, 'p-free', 'вільні до 3 дн') + seg(t.idle, 'p-idle', 'вільні понад 3 дн') + seg(t.none, 'p-none', 'без рейсів') + '</div>' +
      '<div class="ptiles">' + tile(t.trip, 'p-trip', 'у рейсі', 'board') + tile(t.free, 'p-free', 'вільні до 3 днів', 'board') + tile(t.idle, 'p-idle', 'стоять понад 3 дні', 'board') + tile(t.none, 'p-none', 'без рейсів', 'board') + '</div>' +
      (t.urgent || t.gps ? '<div class="pchips">' + (t.urgent ? '<button type="button" class="pchip bad" data-pact="board">⚠ Термінове: <b>' + t.urgent + '</b></button>' : '') + (t.gps ? '<button type="button" class="pchip warn" data-pact="board">GPS бачить невідмічений крок: <b>' + t.gps + '</b></button>' : '') + '</div>' : '');
    // v51.1: колишній блок «Розрахунки з водіями» (кільце з p.circles) прибрано — одне джерело правди: віджет «Звіти водіїв і розрахунок» (home.boss2);
    // «розраховано N з M» перенесено туди рядком у розгорнуту версію. p.circles сервер ще віддає (сумісність зі старими клієнтами), тут не показуємо.
    const row = (n, lvl, label, sub, act) => !n && me && (me.role === 'керівник' || me.role === 'адмін') ? '' : '<button class="prow' + (n ? ' p-' + lvl : '') + '" data-pact="' + act + '"><span class="pn">' + (n || 0) + '</span><span><b>' + esc(label) + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</span></button>';
    const urgent = [
      row(pr.fresh, 'bad', 'Нові проблеми водіїв', pr.boss ? 'керівника: ' + pr.boss + (pr.top && pr.top[0] ? ' · ' + esc(pr.top[0].truck + ' ' + pr.top[0].text) : '') : (pr.top && pr.top[0] ? esc(pr.top[0].truck + ' ' + pr.top[0].text) : ''), 'probs'),
      row(q.open, 'warn', 'Питання по зарплаті', q.open ? 'без відповіді — відповісти тут' : '', 'payq'),
      row(ex.fresh, 'warn', 'Витрати водіїв на перевірку', ex.ask ? 'з питанням: ' + ex.ask : '', 'exp'),
      '',   // 03.12 (власниця): документи — у картці «Документи» поруч, тут не дублюємо   // аналітик: прострочені — і тут; ті, що спливають, — лише у віджеті
      ''].join('');   // 03.12: борги — у картці «Гроші» поруч (там борг без давніх непозначених)
    const rpt = pnlRpt();
    const pBox = $('pnlBox') || $('homeWork');
    // v51: дві колонки, як у макеті v0.3 — ліворуч «Нагальне», «Звіти водіїв і розрахунок», «Прострочені борги»; праворуч RMPD (якщо є дані), «Машини»
    pBox.innerHTML = '<div class="pnl pnl-b"><div class="pcol pcol-l"><section class="card pcard pwide' + (urgent || rpt ? '' : ' p-calm') + '"><h2>' + svgI(ST_ICO.alert || ST_ICO.warn) + 'Нагальне<span class="pn-upd">' + esc(tkTime(p.at) || '') + ' · <button type="button" class="link" data-pact="reload">оновити</button></span></h2><div class="prows" data-fit="1">' + (urgent + '<div id="pnlRpt" class="prows-in">' + rpt + '</div>') + '<p class="hcalm" id="pnlCalm"' + (urgent || rpt ? ' hidden' : '') + '>' + pnlCalmTxt(dc) + '</p><div id="pnlMore" class="prows-in">' + pnlMore() + '</div></div></section>' +
      '<div class="bw-slot" id="bwL"></div></div><div class="pcol pcol-r"><div class="bw-slot" id="bwR"></div>' +
      '</div></div>';   // 02.12: «Машини» прибрано — це є в «Плані», «Календарі парку» й «Конвеєрі»
    pBox.onclick = e => {
      if (bossClick(e)) return;
      const b = e.target.closest('[data-pact]'); if (!b) return; const a = b.dataset.pact;
      if (a === 'board') openBoard(); else if (a === 'probs') openProbs(); else if (a === 'exp') openExp(); else if (a === 'docs') openDocs(); else if (a === 'debts') openDebts(); else if (a === 'reload') { panelLoad(); bossLoad(true); } else if (a === 'payq') payqOpen(); };
    bossDraw();
    navBadges();
  }

  /* ── v51 (макет v0.3, «Зміни v0.2 → v0.3» п. 1–2): віджети головної керівника й адміна — «Звіти водіїв і розрахунок», «Найбільші прострочені борги»
     (дія home.boss2, BossHome.gs, кеш сервера 5 хв) і «RMPD перед кордоном» з даних дошки (та сама розгортка, що на головній логіста).
     Коротко / розгорнуто — як віджети v50 (hw, ключі lcorp.w.boss.*). Дії ведуть у наявні екрани: кругорейс — аркуш «Кругорейси» з пошуком, борги — «Боржники». ── */
  let boss2 = null, boss2Err = '', boss2At = 0;
  const B2_ST = { noreport: ['bad', 'чекають звіту', 'кругорейс закрито'], review: ['go', 'звіт надіслано', 'на перевірці'], question: ['warn', 'питання водію', ''], accepted: ['vi', 'прийнято', 'чекають розрахунку'], done: ['ok', 'пораховано', ''] };
  const B2_ACT = { remind: ['Нагадати', ''], check: ['Перевірити', ''], open: ['Відкрити', ''], calc: ['Розрахувати', 'primary'] };
  function bossLoad(force) {
    if (!me || KA.indexOf(me.role) < 0) return;
    const login = me.login, nav = navSeq;
    if (!boss2) { try { const c = JSON.parse(store.get('boss2_' + login) || 'null'); if (c) boss2 = c; } catch (e) {} }
    return api('home.boss2', force ? { force: true } : {}).then(r => { boss2 = r; boss2Err = ''; boss2At = Date.now(); try { store.set('boss2_' + login, JSON.stringify(r)); } catch (e) {} if (nav === navSeq && me && me.login === login && !$('home').hidden) bossDraw(); })
      .catch(e => { boss2Err = errT(e); if (nav === navSeq && !$('home').hidden) bossDraw(); });
  }
  const b2Sum = o => { const k = Object.keys(o || {}).filter(c => o[c]); k.sort((a, b) => (a === 'UAH' ? -1 : b === 'UAH' ? 1 : 0)); return k.length ? k.map(c => money(Math.round(o[c])) + ' ' + (DBCUR[c] || c)).join(' + ') : '—'; };
  const b2Bar = (st, tot) => '<div class="b2bar" role="img" aria-label="' + esc(st.map(x => B2_ST[x.key][1] + ' ' + x.n).join(', ')) + '">' + st.filter(x => x.n).map(x => '<i class="b2-' + B2_ST[x.key][0] + '" style="flex:' + x.n + '"></i>').join('') + (tot ? '' : '<i class="b2-none" style="flex:1"></i>') + '</div>';
  /** 02.12 (власниця): «Звіти водіїв» — рядками в «Нагальному» замість окремого віджета. */
  /** 03.12 (власниця: без пустот): коли нагального мало, картка добирає наступне за важливістю — спокійні рядки про сьогодні. Кожен веде в потрібне місце. */
  /** Правило 5 (З-020): «Нагального немає» — лише коли з цим згодні всі віджети. Інакше — точно, про що саме нічого нового, і що лишається. */
  function pnlCalmTxt(dc) {
    const T = board ? board.trucks.filter(x => x.active !== false) : [], free = T.filter(x => x.status === 'free').length, over = dc && dc.over || 0;
    const dO = boss2 && boss2.money && boss2.money.sum ? boss2.money.sum.overdue.clients : 0;
    const left = [over ? '<button type="button" class="link" data-bact="docs">прострочено документів ' + over + '</button>' : '', free ? '<button type="button" class="link" data-bact="free">без рейсу ' + free + ' ' + plural(free, 'машина', 'машини', 'машин') + '</button>' : '',
      dO ? '<button type="button" class="link" data-bact="debts">клієнтів з простроченням ' + dO + '</button>' : ''].filter(Boolean);
    return left.length ? '<span class="pn-q">Від водіїв і по зарплаті нового немає.</span> <span class="pn-l">Але: ' + left.join(' · ') + '</span>' : svgI(ST_ICO.ok) + ' Нагального немає';
  }
  function pnlMore() {
    if (!board) return '';
    const T = board.trucks.filter(x => x.active !== false), td = isoDay(new Date()), tr = x => x.trip && !x.trip.order ? x.trip : null;
    const r = (n, label, sub, act) => '<button type="button" class="prow p-info" data-bact="' + act + '"><span class="pn">' + n + '</span><span><b>' + esc(label) + '</b>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</span><span class="hgo" aria-hidden="true">›</span></button>';
    const ld = T.filter(x => (tr(x) && tr(x).load === td) || (x.next && x.next.load === td)), un = T.filter(x => tr(x) && tr(x).unload === td);
    const noNext = T.filter(x => tr(x) && !x.next), free = T.filter(x => x.status === 'free');
    const ids = L => L.slice(0, 6).map(x => x.id).join(', ') + (L.length > 6 ? ' …' : '');
    const R = boss2 && boss2.reports && !boss2.reports.error ? boss2.reports : null, done = R ? ((R.stages || []).find(x => x.key === 'done') || {}).n || 0 : 0;
    return [free.length ? r(free.length, 'Стоять без рейсу', ids(free), 'board') : '', r(ld.length, 'Сьогодні вантажаться', ids(ld) || 'завантажень на сьогодні не вписано', 'board'), r(un.length, 'Сьогодні розвантажуються', ids(un) || 'розвантажень на сьогодні не вписано', 'board'),
      noNext.length ? r(noNext.length, 'У рейсі без наступного рейсу', ids(noNext), 'board') : '', R && R.total ? r(done + '/' + R.total, 'Звіти водіїв закрито', 'кругорейси за ' + (R.days || 45) + ' днів', 'circles') : ''].join('');
  }
  function pnlRpt() {
    const R = boss2 && boss2.reports; if (!R || R.error || !R.total) return '';
    const N = {}; (R.stages || []).forEach(x => N[x.key] = x.n); const W = R.wait || [], w0 = W[0];
    const r = (n, lvl, label, sub) => n ? '<button type="button" class="prow p-' + lvl + '" data-bact="circles"><span class="pn">' + n + '</span><span><b>' + esc(label) + '</b>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</span><span class="hgo" aria-hidden="true">›</span></button>' : '';
    const long = k => { const w = W.find(x => x.stage === k); return w ? 'найдовше: ' + w.circle + ' ' + (w.driver || '') + ' — ' + w.days + ' дн' : ''; };
    return r(N.accepted, (w0 && w0.days > 30) ? 'bad' : 'warn', 'Звіти прийнято — розрахунок ще не зроблено', long('accepted')) + r(N.review, 'warn', 'Звіти водіїв на перевірці', long('review')) + r(N.question, 'warn', 'Питання водію по звіту', long('question')) + r(N.none, 'warn', 'Рейс завершено — водій не здав звіт', long('none'));
  }
  function bwRpt() {
    const R = boss2 && boss2.reports;
    const act = '<button type="button" class="link hw-lnk" data-bact="circles">Усі звіти</button>';
    if (!R) return hw('rpt', 'Звіти водіїв і розрахунок', boss2Err ? '<p class="msg">' + esc(boss2Err) + '</p>' : hSk(3), { cls: 'bw', act });
    if (R.error) return hw('rpt', 'Звіти водіїв і розрахунок', '<p class="msg">Звіти не зібрались: ' + esc(R.error) + '</p>', { cls: 'bw', act });
    const st = R.stages || [], N = {}; st.forEach(x => N[x.key] = x.n);
    const meta = 'кругорейси, закриті за ' + (R.days || 45) + ' дн · <b class="tnum">' + (R.total || 0) + '</b>';
    if (!R.total) { const calm = '<p class="hcalm">' + svgI(ST_ICO.ok) + ' За ' + (R.days || 45) + ' днів закритих кругорейсів немає</p>'; return hw('rpt', 'Звіти водіїв і розрахунок', calm, { cls: 'bw', meta, act }); }
    const W = R.wait || [], w0 = W[0];
    const dm = v => v ? v.slice(8, 10) + '.' + v.slice(5, 7) : '';
    const stLab = w => w.stage === 'accepted' ? 'прийнято' + (w.since ? ' ' + dm(w.since) : '') : w.stage === 'review' ? 'на перевірці' + (w.since ? ' з ' + dm(w.since) : '') : w.stage === 'question' ? 'питання водію' : 'звіту немає';
    const lvl = d => d > 30 ? 'bad' : d > 14 ? 'warn' : '';
    const longest = w0 ? '<p class="hs-line b2-long">найдовше: <button type="button" class="linkbtn" data-bcirc="' + esc(w0.circle) + '" data-bdo="' + esc(w0.action) + '">' + esc(w0.circle) + ' ' + esc(w0.driver || '') + '</button> — ' + esc(w0.stage === 'accepted' ? 'прийнято, не пораховано' : stLab(w0)) + ' <b class="tnum ' + lvl(w0.days) + '">' + w0.days + ' дн</b></p>' : '';
    const short = '<div class="b2nums">' + st.map(x => '<button type="button" class="b2n b2-' + B2_ST[x.key][0] + (x.n ? '' : ' zero') + '" data-bact="circles" title="' + esc(B2_ST[x.key][1] + (B2_ST[x.key][2] ? ' — ' + B2_ST[x.key][2] : '')) + '"><b class="tnum">' + x.n + '</b> ' + esc(B2_ST[x.key][1]) + '</button>').join('') + '</div>' + b2Bar(st, R.total) + longest;
    const flow = '<div class="b2flow">' + st.map(x => '<button type="button" class="b2t b2-' + B2_ST[x.key][0] + (x.n ? '' : ' zero') + '" data-bact="circles"><b class="tnum">' + x.n + '</b><span>' + esc(B2_ST[x.key][1]) + (B2_ST[x.key][2] ? ' — ' + esc(B2_ST[x.key][2]) : '') + '</span></button>').join('') + '</div>';
    const badge = w => '<span class="badge b2b-' + B2_ST[w.stage][0] + '">' + esc(stLab(w)) + '</span>';
    const table = W.length ? '<div class="tscroll"><table class="b2tab"><thead><tr><th scope="col">Найдовше чекають</th><th scope="col">Водій</th><th scope="col">Де застрягло</th><th scope="col" class="r">Днів</th><th scope="col"><span class="sr">Дія</span></th></tr></thead><tbody>' +
      W.map(w => '<tr><td><button type="button" class="linkbtn t1" data-bcirc="' + esc(w.circle) + '" data-bdo="open">' + esc(w.circle) + '</button></td><td>' + esc(w.driver || '—') + '</td><td>' + badge(w) + '</td><td class="r tnum b2d ' + lvl(w.days) + '">' + w.days + '</td>' +
        '<td class="r"><button type="button" class="btn small' + (B2_ACT[w.action] && B2_ACT[w.action][1] ? ' b2go' : '') + '" data-bcirc="' + esc(w.circle) + '" data-bdo="' + esc(w.action) + '">' + esc((B2_ACT[w.action] || ['Відкрити'])[0]) + '</button></td></tr>').join('') + '</tbody></table></div>'
      : '<p class="hcalm">' + svgI(ST_ICO.ok) + ' Усі закриті кругорейси пораховано</p>';
    const pc = Math.round((N.done || 0) / R.total * 100);
    const paid = '<p class="hs-line b2-paid">Розраховано <b class="tnum">' + (N.done || 0) + '</b> з <b class="tnum">' + R.total + '</b> кругорейсів (' + pc + '%) за ' + (R.days || 45) + ' днів</p>';   // v51.1: з колишнього блоку «Розрахунки з водіями»
    const body = flow + b2Bar(st, R.total) + paid + table + '<p class="muted small">Рахуємо від закриття кругорейсу. Звіт — «Звіти кругорейсів» (надіслано → прийнято / питання); «пораховано» — є нарахування керівника. Дії відкривають кругорейс; нагадування водію — поки вручну.</p>';
    return hw('rpt', 'Звіти водіїв і розрахунок', body, { cls: 'bw', short, meta, act });
  }
  function bwDebt() {
    const act = '<button type="button" class="link hw-lnk" data-bact="debts">Боржники</button>';
    if (!boss2) return hw('debt', 'Гроші', boss2Err ? '<p class="msg">' + esc(boss2Err) + '</p>' : hSk(2), { cls: 'bw', act });
    if (boss2.debtsError) return hw('debt', 'Гроші', '<p class="msg">Борги не зібрались: ' + esc(boss2.debtsError) + '</p>', { cls: 'bw', act });
    const L = boss2.debts || [], n = boss2.debtsTotal || 0;
    const meta = '<b class="tnum">' + n + '</b> ' + plural(n, 'клієнт', 'клієнти', 'клієнтів') + '<span class="fit-x"> з простроченням</span>';
    const late = d => d > 3650 ? '<span class="tag bad" title="Строк оплати в рейсі схожий на помилку дати — перевірте в «Боржниках»">дата?</span>' : '<span class="tag ' + (d > 30 ? 'bad' : 'warn') + '">' + d + ' дн</span>';   // десятки тисяч днів — помилкова дата в рейсі, не борг
    const t0 = L[0] || null;
    const M = boss2.money, mt = (k, lab, cls, tip) => { const o = M[k], has = o && Object.keys(o).some(c => o[c]); return '<span class="mn-t ' + cls + (has ? '' : ' zero') + '" title="' + esc(tip) + '"><small>' + lab + '</small><b class="tnum">' + esc(b2Sum(o)).split(' + ').join('<br>') + '</b>' + (has && M.uah && M.uah[k] && Object.keys(o).filter(c => o[c]).length > 1 ? '<em>≈ ' + money(M.uah[k]) + ' грн за курсом</em>' : '') + '</span>'; };
    // 03.12 (фінансист): «давні без позначки» — не борг, а записи для звірки; підтверджені боржники — окремо
    let mon = M ? '<div class="mn' + (M.flag ? ' mn4' : '') + '">' + (M.flag ? mt('flag', 'клієнти зі списку боржників', 'bad', 'Рейси з позначкою «боржник» — підтверджений борг будь-якої давності') : '') + mt('late', 'прострочено до ' + (M.lateDays || 60) + ' днів', 'warn', 'Строк оплати минув нещодавно — нагадати клієнту') + mt('soon', 'мають оплатити за ' + (M.soonDays || 7) + ' днів · ще не борг', 'ok', 'Строк оплати настає найближчими днями — це ще не борг') + mt('old', 'давні, понад ' + (M.lateDays || 60) + ' днів — можливо, вже оплачені', 'old', 'Давні рейси без позначки «Оплачено» — можуть бути вже оплачені, звірити з банком') + '</div>' + (M.all && Object.keys(M.all).length ? '<p class="hs-line mn-all">Нам винні разом (без давніх): <b class="tnum">' + esc(b2Sum(M.all)) + '</b>' + (M.notDue && Object.keys(M.notDue).length ? ' · з них строк ще не настав: <b class="tnum">' + esc(b2Sum(M.notDue)) + '</b>' : '') + '</p>' : '') + (M.note ? '<p class="muted small mn-n">' + 'Оплату відмічають вручну, тож частина давніх може бути вже оплачена — звірте з банком.' + (M.guessed ? ' Серед прострочених строк за оцінкою (розвантаження + відстрочка, типово 14 днів): ' + M.guessed + ' ' + plural(M.guessed, 'рейс', 'рейси', 'рейсів') + '.' : '') + ' Рейси без дати розвантаження не враховано.' + '</p>' : '') : '';
    const mln = v => v >= 1e6 ? (Math.round(v / 1e5) / 10).toLocaleString('uk-UA') + ' млн грн' : money(Math.round(v / 1000)) + ' тис. грн';
    const mrow = (k, lab, cls) => { const o = M && M[k], has = o && Object.keys(o).some(c => o[c]); return has ? '<li class="mn-r ' + cls + '" title="' + esc(b2Sum(o)) + '"><span>' + lab + '</span><b class="tnum">' + (M.uah && M.uah[k] ? '≈ ' + mln(M.uah[k]) : esc(b2Sum(o))) + '</b></li>' : ''; };
    const monS = M ? '<ul class="mn-l">' + mrow('flag', 'боржники зі списку', 'bad') + mrow('late', 'прострочено до ' + (M.lateDays || 60) + ' дн', 'warn') + mrow('soon', 'оплата за ' + (M.soonDays || 7) + ' дн', 'ok') + mrow('old', 'давні — звірити', 'old') + '</ul>' : '';
    // 03.12 (власниця: «пусто — або додати інфо, або стиснути»): згорнуто — ще «нам винні разом» і три найбільші боржники
    const allU = M && M.uah ? (M.uah.flag || 0) + (M.uah.late || 0) + (M.uah.soon || 0) : 0;
    let short = monS + (M && M.all && Object.keys(M.all).length ? '<p class="mn-tot" title="' + esc(b2Sum(M.all)) + '"><span>нам винні разом</span><b class="tnum">' + esc(b2Sum(M.all)).split(' + ').join(' · ') + '</b></p>' : '') +
      (L.length ? '<h3 class="l4-sh mn-h">Найбільші боржники</h3><ul class="mn-top mn-top3" data-fit="1">' + L.slice(0, 10).map(x => '<li><div class="mn-c"><button type="button" class="linkbtn t1" data-bdebt="' + esc(x.client) + '">' + esc(x.client) + '</button><b class="tnum">' + esc(b2Sum(x.sum)) + '</b></div><div class="mn-g muted small">' + x.trips + ' ' + plural(x.trips, 'рейс', 'рейси', 'рейсів') + ' · найдовше ' + (x.maxLate > 3650 ? 'дата?' : x.maxLate + ' дн') + (x.flagged ? ' · у списку боржників' : '') + '</div></li>').join('') + '</ul>' : '<p class="hcalm">' + svgI(ST_ICO.ok) + ' Прострочених боргів немає</p>');
    // правило 1 (04.12, З-025): усі суми — з одного підсумку сервера (money.sum = debtSummary_), «нам винні разом» = сума рядків над ним,
    // «оплатити за 7 дн» — не в боргах, а підрядком «строк ще не настав»; суми в ≈ грн, розбивка за валютами — при наведенні
    const S = M && M.sum;
    if (S) {
      const LB = S.labels || {}, has = k => S[k] && S[k].trips > 0;
      const row = (k, cls, sub) => '<li class="mn-r ' + cls + (has(k) ? '' : ' zero') + '"><button type="button" class="mn-rb" data-bact="debts" title="' + esc(b2Sum(S[k].cur)) + '"><span>' + esc(LB[k] || k) + '</span><b class="tnum">' + (has(k) ? '≈ ' + mln(S[k].uah) : '0') + '</b></button>' +
        (sub && has(sub) ? '<small class="mn-sub" title="' + esc(b2Sum(S[sub].cur)) + '">' + esc(LB[sub] || sub) + ' ≈ ' + mln(S[sub].uah) + '</small>' : '') + '</li>';
      const rows = '<ul class="mn-l mn-l1">' + row('overdue', 'bad', 'flag') + row('notdue', 'ok', 'soon') +
        '<li class="mn-r mn-sum"><button type="button" class="mn-rb" data-bact="debts" title="' + esc(b2Sum(S.owed.cur)) + '"><span>' + esc(LB.owed || 'нам винні разом') + '</span><b class="tnum">≈ ' + mln(S.owed.uah) + '</b></button></li>' +
        (has('old') ? row('old', 'old') : '') + '</ul>' +
        (S.noRate && S.noRate.length ? '<p class="muted small">Немає курсу для ' + esc(S.noRate.join(', ')) + ' — ці суми не ввійшли в ≈ грн.</p>' : '');
      mon = rows; short = rows + (L.length ? '<h3 class="l4-sh mn-h">Найбільші боржники</h3><ul class="mn-top mn-top3" data-fit="1">' + L.slice(0, 10).map(x => '<li><div class="mn-c"><button type="button" class="linkbtn t1" data-bdebt="' + esc(x.client) + '">' + esc(x.client) + '</button><b class="tnum">' + esc(b2Sum(x.sum)) + '</b></div><div class="mn-g muted small">' + x.trips + ' ' + plural(x.trips, 'рейс', 'рейси', 'рейсів') + ' · найдовше ' + (x.maxLate > 3650 ? 'дата?' : x.maxLate + ' дн') + '</div></li>').join('') + '</ul>' : '<p class="hcalm">' + svgI(ST_ICO.ok) + ' Прострочених боргів немає</p>');
    }
    // 03.12 (фінансист): сума — під назвою клієнта, щоб її було видно без прокрутки вбік
    const body = mon + (L.length ? '<h3 class="l4-sh">Найбільші прострочені борги</h3><ul class="mn-top">' +
      L.map(x => '<li><div class="mn-c"><button type="button" class="linkbtn t1" data-bdebt="' + esc(x.client) + '">' + esc(x.client) + '</button>' + late(x.maxLate) + '</div><div class="mn-s"><b class="tnum">' + esc(b2Sum(x.sum)) + '</b> <span class="muted small">' + x.trips + ' ' + plural(x.trips, 'рейс', 'рейси', 'рейсів') + '</span></div>' + (x.flagged || x.oldTrips ? '<div class="mn-g">' + (x.flagged ? '<span class="tag bad">у списку боржників</span>' : '') + (x.oldTrips ? ' <span class="tag" title="Рейси понад 60 днів без позначки оплати — можуть бути вже оплачені, звірте з банком">ще ' + x.oldTrips + ' ' + plural(x.oldTrips, 'давній рейс', 'давні рейси', 'давніх рейсів') + ' — звірити</span>' : '') + '</div>' : '') + '</li>').join('') +
      '</ul><p class="muted small">Порядок — за сумою в гривнях (курс ' + esc((boss2.rates && boss2.rates.src) || 'параметри') + '). Рейси й нагадування клієнту — у «Боржниках».</p>' : '<p class="hcalm">' + svgI(ST_ICO.ok) + ' Прострочених боргів немає</p>');
    return hw('debt', 'Гроші', body, { ico: PROB.debt, cls: 'bw', short, meta, act });
  }
  /** RMPD — лише коли дошка вже з даними RMPD (поле rmpd у рейсах); розгорнуто — та сама розгортка, що на головній логіста (mRmpdDrop). */
  /** v53: документи ≤15 днів і прострочені — для керівника коротко (принцип 16). */
  function bwDocs() {
    const L = boss2 && Array.isArray(boss2.docsHot) ? boss2.docsHot : null; if (!L || !L.length) return '';
    // правило 1 (З-025): стан документа — від сервера (docState_): давня дата («805 дн») — «перевірте дату», не «прострочено»; «≤15 днів» — справді ≤15
    const stOf = d => d.state || (d.odd ? 'odd' : d.left < 0 ? 'over' : d.left <= 15 ? 'soon' : 'ok');
    const over = L.filter(d => !d.abroad && stOf(d) === 'over').length, soon = L.filter(d => !d.abroad && stOf(d) === 'soon').length, odd = L.filter(d => stOf(d) === 'odd').length;
    const RK = { over: 0, soon: 1, odd: 2 }, rk = d => RK[stOf(d)] != null ? RK[stOf(d)] : 3, top = L.slice().sort((a, b) => rk(a) - rk(b) || a.left - b.left).slice(0, 14);
    const short = '<p class="b2rn"><span class="b2r ' + (over ? 'bad' : 'zero') + '"><b class="tnum">' + over + '</b> прострочено</span><span class="b2r ' + (soon ? 'warn' : 'zero') + '"><b class="tnum">' + soon + '</b> ≤15 днів</span>' + (odd ? '<span class="b2r" title="Дата понад рік тому — схоже на помилку в «Термінах документів»"><b class="tnum">' + odd + '</b> перевірте дату</span>' : '') + '</p>' +
      '<ul class="b2rl" data-fit="1">' + top.map(d => '<li><button type="button" class="b2rb" data-bact="' + (d.kind === 'driver' || (!d.kind && !/^\d{4}$/.test(String(d.who))) ? 'drivers' : 'park') + '"><span>' + esc(d.who) + ' · ' + esc(d.type) + '</span><span class="pk-c ' + (stOf(d) === 'odd' ? 'pk-a' : d.lvl === 'x' ? 'pk-x' : 'pk-r') + '">' + esc(d.abroad ? 'лишилось ' + Math.max(d.left, 0) : stOf(d) === 'odd' ? 'перевірте дату' : d.left < 0 ? 'прострочено ' + (-d.left) + ' дн' : d.left === 0 ? 'сьогодні' : d.left + ' дн') + '</span></button></li>').join('') + '</ul>';
    return hw('bdocs', 'Документи', docsHotHtml(L), { ico: PROB.doc, cls: 'bw' + (over ? ' bw-alert' : ''), short, meta: 'прострочено ' + over + ' · 15 днів і менше ' + soon + (odd ? ' · перевірте дату ' + odd : ''), smeta: L.length + ' ' + plural(L.length, 'документ', 'документи', 'документів'),
      act: '<button type="button" class="link hw-lnk" data-bact="park">Парк</button> <button type="button" class="link hw-lnk" data-bact="drivers">Водії</button>' });
  }
  /** Правило 1 (З-025): «на кордоні», «їдуть до кордону», «у черзі єЧерги» — ОДНЕ визначення для «Кордону», «Календаря» і «Конвеєра».
   *  Беремо етап mRow (той самий, що малює конвеєр): brd — на кордоні; tob (з замитненням) — до кордону. «У черзі єЧерги» — лише з тих, хто на кордоні,
   *  і лише коли черга стосується цього рейсу (не після кордону, не стара черга порожнього виїзду). Віджети лише показують ці числа. */
  function brdStat(trucks) {
    const R = (trucks || []).filter(x => x.status === 'trip' && x.trip && !x.trip.order && tKind(x) === 'i').map(x => ({ x, r: mRow(x) }));
    const at = R.filter(o => o.r.st === 'brd'), to = R.filter(o => o.r.st === 'tob');
    const inQ = at.filter(o => { const e = qE(o.x); return !!(e && (e.waited || /черз/.test(e.state || '') || (/виклик|готуйт/.test(e.state || '') && (!e.call || Date.now() - Date.parse(e.call) < 864e5)))); });   // виклик, старший за добу, — уже не черга
    const cust = to.filter(o => { const ev = (o.x.trip.st && o.x.trip.st.event) || '', dk = o.x.dist && !o.x.dist.route && !o.x.dist.off ? o.x.dist.key : ''; return ev === 'замитнення' || dk === 'cust'; });   // як у конвеєрі
    return { at, to, inQ, cust, ids: { at: at.map(o => o.x.id), to: to.map(o => o.x.id) } };
  }
  /** 02.12 (власниця): керівнику потрібна інформація про кордон — пункти (єЧерга), наші в черзі, заміни тягача й RMPD перед кордоном одним віджетом. */
  /** 03.12–04.12: наші машини на кордоні й перед ним — список, що заповнює картку «Кордон» (керівник і логіст). attr — data-htruck / data-msel. */
  function brdNear(attr) {
    const S = brdStat(board.trucks.filter(kAct)), near = S.at.concat(S.to);   // правило 1: без машин зі старою чергою, що вже за кордоном чи розвантажені (4969)
    const li = near.sort((a, b) => (a.r.st === 'brd' ? 0 : 1) - (b.r.st === 'brd' ? 0 : 1)).map(o => { const q = o.x.ech || {}, t = o.x.trip || {}; const st = o.r.st === 'brd' ? (q.state || (q.pos ? 'у черзі ' + q.pos : 'на кордоні')) : 'їде до кордону' + (o.x.dist && o.x.dist.km ? ' · ' + o.x.dist.km + ' км' : '');
      return '<li><button type="button" class="b2rb" ' + attr + '="' + esc(o.x.id) + '"><span><b class="tnum">' + esc(o.x.id) + '</b> ' + esc(q.checkpoint || t.cross || '') + '</span><span class="' + (/виклик/.test(st) ? 'l4-bad' : 'muted') + '">' + esc(st) + '</span></button></li>'; }).join('');
    return { n: near.length, at: S.at.length, q: S.inQ.length, cust: S.cust.length, html: li ? '<ul class="b2rl bb-near" data-fit="1">' + li + '</ul>' : '' };
  }
  function bwBrd() {
    if (!board) return hw('bbrd', 'Кордон', hSk(3), { cls: 'bw' });
    const B = brdHtml(board.trucks.filter(kAct)), R = hwBody(() => bwRmpd(true));
    const html = B.html.replace(/data-msel=/g, 'data-htruck=');
    const body = html + (R.body ? '<h3 class="l4-sh bb-h">RMPD перед кордоном</h3>' + R.body.replace(/<p class="muted small">[^]*?<\/p>$/, '') : '');   // без внутрішньої примітки внизу
    const sw = board.trucks.filter(x => x.holdFor);   // критик: заміна тягача — найгостріше, і в згорнутому вигляді
    const swH = sw.map(x => '<button type="button" class="l4-swap" data-htruck="' + esc(x.holdFor) + '">⇄ <b>' + esc(x.id) + ' → ' + esc(x.holdFor) + '</b> · заміна тягача' + (x.ech && /виклик/.test(x.ech.state || '') ? ' — <b class="l4-bad">викликано!</b>' : '') + '</button>').join('');
    // 03.12 (власниця: без пустот, усе клікабельне): наші машини на кордоні й перед ним — списком, що заповнює картку
    const NR = brdNear('data-htruck');
    const short = swH + '<p class="b2rn"><span class="b2r ' + (NR.at ? '' : 'zero') + '"><b class="tnum">' + NR.at + '</b> на кордоні' + (NR.q ? ' <small>(у черзі єЧерги ' + NR.q + ')</small>' : '') + '</span><span class="b2r ' + (NR.n - NR.at ? '' : 'zero') + '"><b class="tnum">' + (NR.n - NR.at) + '</b> їдуть до кордону' + (NR.cust ? ' <small>(з них замитнення ' + NR.cust + ')</small>' : '') + '</span></p>' + (R.short ? '<div class="bb-rs"><span class="cf-st">RMPD перед кордоном</span>' + R.short + '</div>' : '') + NR.html;
    return hw('bbrd', 'Кордон', body, { ico: PROB.tir, cls: 'bw', short, meta: B.meta, smeta: B.meta, act: '<button type="button" class="link hw-lnk" data-bact="board">Дошка</button>' });
  }
  function bwRmpd(noQ) {
    if (!board || !board.trucks.some(x => x.trip && x.trip.rmpd)) return '';
    const T = board.trucks, r = mRmpdDrop(T, noQ);
    const cand = T.filter(x => x.status === 'trip' && x.trip && !x.trip.order && x.trip.rmpd && tKind(x) === 'i' && !(x.trip.st && M_AFTER.indexOf(x.trip.st.event) >= 0));   // v53.2: x.trip.rmpd ставить сервер лише там, де RMPD потрібен (через Польщу)
    const n = s => cand.filter(x => s.indexOf(x.trip.rmpd || '') >= 0).length;
    const rows = cand.map(mRow).filter(q => q.t && (q.t.rmpd === 'none' || q.t.rmpd === 'warn')).sort((a, b) => (b.nearB - a.nearB) || a.x.id.localeCompare(b.x.id));
    const num = (v, cls, l) => '<span class="b2r ' + (v ? cls : 'zero') + '"><b class="tnum">' + v + '</b> ' + l + '</span>';
    const short = '<p class="b2rn">' + num(cand.length, '', 'потрібно') + num(n(['none']), 'bad', 'не надіслано') + num(n(['wait', 'ai']), '', 'на перевірці') + num(n(['warn']), 'warn', 'розбіжн.') + num(n(['ok']), 'ok', 'звірено') + '</p>' +
      (rows.length ? '<ul class="b2rl">' + rows.slice(0, 2).map(q => '<li><button type="button" class="b2rr ' + (q.t.rmpd === 'none' && q.nearB ? 'hot' : '') + '" data-mrmpd="' + esc(q.x.id) + '">' + mPlate(q.x.id) + '<span><b>' + esc(q.who || '—') + '</b> · ' + (q.t.rmpd === 'warn' ? 'розбіжність з CMR' : q.nearB ? 'біля кордону без RMPD' : 'не надіслано') + (q.at && q.at !== '—' ? ' · ' + esc(q.at) : '') + '</span></button></li>').join('') + '</ul>' : '');
    return hw('rmpd', 'RMPD перед кордоном', '<div class="m51 b2rm">' + r.body + '</div><p class="muted small">' + r.foot.replace(/<\/?span>/g, '') + '</p>',
      { cls: 'bw' + (r.lv === 'bad' ? ' bw-alert' : ''), short, meta: esc(r.meta), smeta: cand.length + ' ' + plural(cand.length, 'рейс', 'рейси', 'рейсів'), act: '<button type="button" class="link hw-lnk" data-bact="board">Деталі</button>' });
  }
  /** 03.12 (власниця): головна керівника на один екран — сітка на висоту вікна, картки заповнені; список у картці показує стільки рядків, скільки вміщається, далі «ще N».
   *  Діє на широкому екрані, поки жоден віджет не розгорнуто і не натиснуто «ще N» (тоді сторінка гортається, як раніше). */
  let fitOff = false, fitT = 0;
  const fitBoss = () => !!me && KA.indexOf(me.role) >= 0 && !!$('hwBox') && !document.querySelector('#homeWork .hw:not(.is-short)');
  const fitLog = () => !!me && !!$('lh') && $('lh').classList.contains('lh64') && store.get('lhCv') !== '1' && lhPlanM() === 'k' && lhPlanOpen.day == null;
  const fitOk = () => !fitOff && window.innerWidth >= 1200 && window.innerHeight >= 600 && !$('home').hidden && (fitBoss() || fitLog());
  function fitSoon() { clearTimeout(fitT); fitT = setTimeout(homeFit, 0); }
  function homeFit() {
    const W = $('lh') || $('homeWork'); if (!W) return; const on = fitOk();
    $('home').classList.toggle('fit1', on); W.classList.toggle('fit', on);
    W.querySelectorAll('.fit-more').forEach(e => e.remove()); W.querySelectorAll('.fit-hide').forEach(e => e.classList.remove('fit-hide'));
    if (!on) { W.style.height = ''; return; }
    let H = Math.max(420, window.innerHeight - W.getBoundingClientRect().top - window.scrollY - 16); W.style.height = H + 'px';
    const over = document.documentElement.scrollHeight - window.innerHeight; if (over > 0) { H = Math.max(420, H - over); W.style.height = H + 'px'; }   // нижні відступи сторінки
    W.querySelectorAll('[data-fit]').forEach(C => { const card = C.tagName === 'BUTTON' ? C : C.closest('.hw, .pcard, .lw4'); if (!card) return;
      const items = []; (function walk(el) { [...el.children].forEach(ch => { if (getComputedStyle(ch).display === 'contents') walk(ch); else if (ch.offsetHeight > 0) items.push(ch); }); })(C);
      if (!items.length) return;
      const lim = card.getBoundingClientRect().bottom - (parseFloat(getComputedStyle(card).paddingBottom) || 0);
      let hid = 0, i = items.length - 1; const bot = el => el.getBoundingClientRect().bottom;
      const keep = C.tagName === 'BUTTON' ? 2 : 0;   // у дні календаря дату й лічильники не ховаємо; у списку можна сховати й перший рядок — тоді лишиться «ще N» (правило 3)
      if (bot(items[i]) > lim + 0.5) { for (; i >= keep && bot(items[i]) > lim - 22; i--) { items[i].classList.add('fit-hide'); hid++; } }   // не вміщається — ховаємо з кінця, лишаючи місце на «ще N»
      if (hid) { const b = document.createElement(C.tagName === 'BUTTON' ? 'span' : 'button'); if (b.tagName === 'BUTTON') { b.type = 'button'; b.dataset.fitmore = '1'; b.title = 'Показати все (сторінка стане довшою)'; } b.className = 'fit-more link'; b.textContent = 'ще ' + hid + ' ›'; C.appendChild(b); } });
  }
  window.addEventListener('resize', fitSoon);
  document.addEventListener('click', e => { if (e.target.closest && e.target.closest('[data-fitmore]')) { fitOff = true; homeFit(); } });
  function bossDraw() {
    if (!me || KA.indexOf(me.role) < 0 || !$('bwL')) return;
    const ae = document.activeElement, box = $('pnlBox'), fk = ae && box && box.contains(ae) && ae.closest('.bw') ? ['data-wtg', 'data-wtt'].map(a => ae.getAttribute(a) ? '[' + a + '="' + ae.getAttribute(a) + '"]' : '').find(Boolean) : '';
    $('bwL').innerHTML = bwDocs(); { const pw = document.querySelector('#pnlBox .pwide'); if (pw) pw.closest('.pnl').classList.toggle('pnl-4', !!$('bwL').innerHTML); }
    if ($('pnlRpt')) { const h = pnlRpt(); $('pnlRpt').innerHTML = h; if (h && $('pnlCalm')) $('pnlCalm').hidden = true; }
    if ($('pnlCalm') && panel) $('pnlCalm').innerHTML = pnlCalmTxt(panel.docs || {});   // правило 5: дошка й «Гроші» прийшли пізніше — перевіряємо «Нагального немає» ще раз
    if ($('pnlMore')) $('pnlMore').innerHTML = pnlMore();
    $('bwR').innerHTML = bwBrd() + bwDebt();   // 03.12 (дизайнер): «Гроші» — у праву колонку під «Кордон», без порожньої зони
    wallSync();
    if (fk) { const f = box.querySelector(fk); if (f) f.focus({ preventScroll: true }); }
    fitSoon();
  }
  /** Кліки віджетів v51 у «Панелі дня»; true — оброблено. */
  function bossClick(e) {
    const t = e.target.closest('#bwL [data-wtg], #bwL [data-wtt], #bwR [data-wtg], #bwR [data-wtt], [data-bact], [data-bcirc], [data-bdebt], #bwR [data-mrmpd], #bwR [data-htruck], #bwR [data-hgo]'); if (!t) return false;
    const d = t.dataset;
    if (d.wtg || d.wtt) { const k = d.wtg || d.wtt; wSet(k, !wOpen(k)); bossDraw(); }
    else if (d.bact === 'circles') openSheetQ('Кругорейси', '');
    else if (d.bact === 'debts') openDebts();
    else if (d.bact === 'park' || d.bact === 'drivers') openPark(d.bact);   // v53
    else if (d.bact === 'board') openBoardF('rmpd');
    else if (d.bact === 'docs') openDocs();   // правило 5: «Нагальне» → прострочені документи
    else if (d.bact === 'free') openBoardF('free');
    else if (d.bcirc) { if (d.bdo === 'remind') toast('Автоматичного нагадування водію ще немає — напишіть йому самі. Відкрито кругорейс ' + esc(d.bcirc) + '.'); openSheetQ('Кругорейси', d.bcirc); }
    else if (d.bdebt) { const c = d.bdebt; dbOld = true; openDebts().then(() => { if ($('dbSearch')) { $('dbSearch').value = c; if (debts) renderDebts(); } }); }
    else if (d.mrmpd) { const x = board && board.trucks.find(y => y.id === d.mrmpd); if (x && x.trip) openTrip(x.trip.id, 'home'); }
    else if (d.htruck) boardTruck(d.htruck);
    else if (d.hgo === 'park' || d.hgo === 'drivers') openPark(d.hgo);
    return true;
  }
  /** Відповіді на «Є питання» водіїв — тут, а не в таблиці. */
  function payqOpen() {
    const list = (panel && panel.payq && panel.payq.list) || [];
    const w = document.createElement('div'); w.className = 'ask-wrap';
    const body = () => list.length ? list.map((x, i) => '<div class="dupg"><p><b>' + esc(x.name || x.worker) + '</b> <span class="muted small">' + esc(x.at ? tkTime(x.at) : '') + (x.circle ? ' · кругорейс ' + esc(x.circle) : '') + '</span></p><p>' + esc(x.text) + '</p><button class="primary small" data-pqa="' + i + '">Відповісти…</button></div>').join('') : '<p class="muted">Питань без відповіді немає.</p>';
    w.innerHTML = '<div class="ask tsheet" role="dialog" aria-modal="true"><h2>Питання по зарплаті</h2><p class="muted small">Відповідь водій побачить у «Моя зарплата» → «Мої питання» і отримає сповіщення.</p><div id="pqBody">' + body() + '</div><div class="ask-btns"><button class="btn" data-a="0">Закрити</button></div></div>';
    w.onclick = async e => {
      if (e.target === w || e.target.closest('[data-a="0"]')) { w.remove(); return; }
      const b = e.target.closest('[data-pqa]'); if (!b) return; const x = list[+b.dataset.pqa];
      const text = await askText('Відповідь: ' + (x.name || x.worker), 'Напр.: допомогу в рейсі 231 враховано, доплата у наступній виплаті', 'Надіслати'); if (!text) return;
      busy(true); try { await api('pay.answer', { id: x.id, text }); list.splice(+b.dataset.pqa, 1); panel.payq.open = list.length; w.querySelector('#pqBody').innerHTML = body(); (w.querySelector('[data-pqa]') || w.querySelector('[data-a="0"]')).focus(); panelDraw(); toast('Відповідь надіслано водію.'); }
      catch (er) { toast(esc(er.message), 'err'); } finally { busy(false); }
    };
    dlgOpener = document.activeElement; document.body.appendChild(w);
  }
  function drawDriverHome(st, sv) {
    sv = applyOutbox(sv); tk = st; stCur = sv;
    const has = st && st.planned && st.planned.length;
    const prof = '<div class="profile"><span>' + esc(me.name) + '</span><button class="btn" id="pushBtn">🔔 Сповіщення</button><button class="link" id="drvOut">Вийти з програми</button></div>';
    if ($('drvOutBox')) $('drvOutBox').innerHTML = '';
    if (has && sv && sv.trip) { $('homeWork').innerHTML = '<div id="stBox"></div><div id="timeBox"></div>' + prof; renderTimeBox(); $('tiles').hidden = true; renderStatus(); $('drvOut').onclick = askLogout; $('pushBtn').onclick = openPush; return; }
    // немає поточного рейсу — коротка картка роботи (або «поки немає») і звичайні плитки
    $('homeWork').innerHTML = '<div id="timeBox"></div>' + (has ? '<div id="homeWorkCard">' + workHtml(st.planned, true) + '</div>' : '<div class="card tkwork"><b>Запланованої роботи поки немає.</b><div class="muted small">Щойно логіст призначить рейс — він з\'явиться тут.</div></div>');
    $('homeWork').insertAdjacentHTML('beforeend', docsAlert(st && st.docs)); $('homeWork').querySelectorAll('.docalert').forEach(b => b.onclick = () => openTruck());
    $('tiles').hidden = true; bindWork(); renderTimeBox();   // плитки водія дублювали нижню стрічку — прибрано (етап 1 дизайну)
    if (!$('drvOutBox')) { const d = document.createElement('div'); d.id = 'drvOutBox'; $('tiles').after(d); }
    $('drvOutBox').innerHTML = prof; $('drvOut').onclick = askLogout; $('pushBtn').onclick = openPush;
  }
  /* «На вас запланована робота» — поточний і наступні рейси водія (без фрахту й клієнта) */
  function workHtml(list, compact) {
    if (!list || !list.length) return compact ? '' : '<div class="card tkwork"><b>Запланованої роботи поки немає.</b><div class="muted small">Щойно логіст призначить рейс — він з\'явиться тут.</div></div>';
    const one = w => '<div class="wrow"><span class="pill ' + (w.state === 'зараз' ? 'st-trip' : 'st-free') + '">' + (w.state === 'зараз' ? 'зараз' : w.order ? 'заявка' : 'далі') + '</span>' +
      '<div><b>' + esc(w.from) + ' → ' + esc(w.to) + '</b><div class="muted small">машина ' + esc(w.truck) + ' · завантаження ' + (dd(w.load) || '?') + (w.unload ? ' · розвантаження ' + dd(w.unload) : '') +
      (w.cargo ? ' · ' + esc(w.cargo) : '') + (w.crossing ? ' · перехід ' + esc(w.crossing) : '') + (w.adr ? ' · <b>АДР</b>' : '') + '</div></div></div>';
    return '<div class="card tkwork' + (compact ? ' tkclick' : '') + '"><div class="tkwhead">На вас запланована робота</div>' + (compact ? one(list[0]) + (list.length > 1 ? '<div class="muted small">і ще ' + (list.length - 1) + ' →</div>' : '') : list.map(one).join('')) + '</div>';
  }
  /* ── Статуси рейсу (етап 3): водій натискає крок — логіст бачить на дошці й у картці рейсу ── */
  let stCur = null, stPending = false, stLock = 0;
  const ST_LABEL = { 'на завантаженні': 'Я на завантаженні', 'завантажено': 'Завантажився', 'замитнення': 'Замитнився', 'на кордоні': 'Я на кордоні / в черзі',
    'кордон пройдено': 'Перетнув кордон', 'розмитнення': 'Розмитнився', 'на розвантаженні': 'Я на розвантаженні', 'розвантажено': 'Розвантажився' };
  async function loadStatus(msg) {
    try { stCur = await api('trip.status'); renderStatus(msg); } catch (e) { if ($('stBox')) $('stBox').innerHTML = errBox(e); }
  }
  const ST_HINT = { 'на завантаженні': 'Натисніть, коли приїдете на склад завантаження. Час зафіксується сам.', 'завантажено': 'Натисніть, коли машину завантажили.',
    'замитнення': 'Натисніть, коли пройшли митне оформлення.', 'на кордоні': 'Натисніть, коли стали в чергу або під\'їхали до кордону.', 'кордон пройдено': 'Натисніть, коли перетнули кордон.',
    'розмитнення': 'Натисніть, коли пройшли розмитнення.', 'на розвантаженні': 'Натисніть, коли приїдете на склад розвантаження.', 'розвантажено': 'Натисніть, коли машину розвантажили.' };
  // ADR-065: на головній — лише 4 кнопки (за звітами водіїв-тестувальників і побажанням власниці): заправки йдуть картками UTA, «Спідометр» — у «Моя машина»
  const LOGIST_TEL = CFG.LOGIST_TEL || '';   // «Подзвонити логісту» — номер у config.js (критик У6)
  const QUICK = [['Машина', 'truck', 'M3 16V7a1 1 0 011-1h10v10M14 9h4l3 3v4h-7M6.5 18.5a1.5 1.5 0 100-3 1.5 1.5 0 000 3zm11 0a1.5 1.5 0 100-3 1.5 1.5 0 000 3z'],
    ['Гроші', 'exp', 'M3 7h18v10H3zM12 15a3 3 0 100-6 3 3 0 000 6zM6 10v4M18 10v4'], ['Фото', 'tdoc', 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h7'], ['Зарплата', 'pay', 'M4 19V5M4 19h16M8 15l3-4 3 2 5-6'], ['Проблема', 'problem', 'M12 4l9 16H3zM12 10v4M12 17h.01']];
  // етап 1 дизайну (23.11): розділи водія — у закріпленій нижній стрічці; на кнопці — коротке слово, у aria-label — повна назва (містить видиме слово)
  const QUICK_ARIA = { truck: 'Моя машина', exp: 'Гроші', tdoc: 'Фото документів', pay: 'Рейси й зарплата', problem: 'Проблема — повідомити логіста' };
  const svgI = d => '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + d + '"/></svg>';
  /** Нижня стрічка водія (етап 1 дизайну, 23.11): 5 розділів з підписами, видно на головній і з рейсом, і без нього. */
  function drvBar(on) {
    const n = $('drvBar'); if (!n) return;
    if (!on) { n.hidden = true; return; }
    if (!n.dataset.ready) {
      n.innerHTML = QUICK.map(q => '<button type="button" class="q' + (q[1] === 'problem' ? ' problem' : '') + '" data-q="' + q[1] + '" aria-label="' + esc(QUICK_ARIA[q[1]] || q[0]) + '">' + svgI(q[2]) + '<span>' + esc(q[0]) + '</span></button>').join('');
      n.onclick = e => { const b = e.target.closest('[data-q]'); if (!b) return; const q = b.dataset.q;
        if (q === 'truck') openTruck(); else if (q === 'exp') openExp(); else if (q === 'tdoc') openTdoc(); else if (q === 'pay') openPay('pay'); else if (q === 'problem') drvProblem(); };
      n.dataset.ready = '1';
    }
    n.hidden = false;
  }
  // відкрита клавіатура (поле вводу у фокусі) — нижню стрічку ховаємо, щоб не лягала на поле
  document.addEventListener('focusin', e => { if (e.target.matches && e.target.matches('textarea, select, input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]):not([type=file])')) document.body.classList.add('kbd'); });
  document.addEventListener('focusout', () => document.body.classList.remove('kbd'));
  /** «Проблема» зі стрічки: та сама форма на головній, з прокруткою до неї; без поточного рейсу — дзвінок логісту. */
  async function drvProblem() {
    const box = $('stProbBox');
    if (!box) { if (await ask('Проблема', 'Зараз у вас немає поточного рейсу — повідомлення нема до чого прив\'язати. Подзвоніть логісту, він допоможе.', '📞 Подзвонити логісту') && LOGIST_TEL) location.href = 'tel:' + LOGIST_TEL; return; }
    if (!box.hidden) { const r = box.getBoundingClientRect(); if (r.top >= 0 && r.top < innerHeight * .6) { box.hidden = true; return; } }   // уже перед очима — друге натискання ховає
    box.hidden = false; box.scrollIntoView({ block: 'start', behavior: smooth() });
    const f = box.querySelector('.probone'); if (f) try { f.focus({ preventScroll: true }); } catch (e) {}
  }
  const dayName = iso => { if (!iso) return ''; const d = new Date(iso + 'T12:00:00'); return isNaN(d) ? '' : dd(iso) + ', ' + d.toLocaleDateString('uk-UA', { weekday: 'long' }); };
  function renderStatus(msg) {
    const box = $('stBox'); if (!box) return;
    const v = stCur; if (!v || !v.trip) { box.innerHTML = ''; return; }
    const p = ((tk && tk.planned) || []).find(x => x.id === v.trip.id) || {};
    const doneN = v.steps.filter(x => x.at).length, loaded = stepDoneF(v)('завантажено');   // крок 3: пропущене «завантажено» перед «на кордоні» — уже розвантаження
    const pct = Math.round(doneN / v.steps.length * 100);
    const lastIdx = v.steps.reduce((m, x, i) => x.at ? i : m, -1), nextIdx = v.steps.findIndex(x => x.step === v.next);
    const ahead = nextIdx >= 0 ? v.steps.slice(nextIdx + 1).map(x => x.step) : [];
    const chip = v.last ? v.last.event : (p.state === 'зараз' ? 'в роботі' : 'заплановано');
    const facts = ['машина ' + esc(v.trip.truck), p.cargo ? esc(p.cargo) : '', v.trip.crossing ? 'перехід ' + esc(v.trip.crossing) : '', p.adr ? '<b>АДР</b>' : ''].filter(Boolean).join(' · ');
    // підказка за GPS (Hints.gs): «Схоже, ви на кордоні — підтвердіть»; «Ні, ще не там» — ховаємо на 3 год для цього кроку
    const hk = v.hint ? 'hint_' + v.trip.id + '_' + v.hint.step : '', snoozed = hk && +(store.get(hk) || 0) > Date.now();
    let h = v.hint && !snoozed && !stPending ? '<section class="hintcard" role="status"><b>📍 ' + esc(v.hint.text) + '?</b><span>' + (v.hint.stoppedMin ? 'Машина стоїть тут ' + (v.hint.stoppedMin >= 60 ? Math.floor(v.hint.stoppedMin / 60) + ' год ' : '') + (v.hint.stoppedMin % 60) + ' хв. ' : 'Так показує GPS. ') + 'Якщо так — підтвердіть.</span>' +
      '<div class="ask-btns"><button class="btn" id="hintNo">Ні, ще не там</button><button class="primary" id="hintYes">Так, підтверджую</button></div></section>' : '';
    h += '<article class="hero">' +
      '<div class="meta"><span>Рейс ' + esc(v.trip.id) + '</span><span class="st">' + esc(chip) + '</span></div>' +
      '<div><div class="to">' + (loaded ? 'Розвантаження' : 'Завантаження') + '</div><div class="city">' + esc(loaded ? v.trip.to : v.trip.from) + '</div>' +
      '<div class="when">' + (loaded ? (p.unload ? dayName(p.unload) : 'дату уточнить логіст') : (p.load ? dayName(p.load) : '')) + '</div></div>' +
      '<div><div class="road" style="--p:' + pct + '%"><i></i><b></b></div><div class="ends"><span>' + esc(v.trip.from) + (p.load ? ', ' + dd(p.load) : '') + '</span><span>' + esc(v.trip.to) + '</span></div></div>' +
      '<div class="facts">' + facts + '</div></article>' + routeCard(v);   // актуальна адреса за статусом (рішення власниці 23.11)
    // етап 1 дизайну (23.11): картка рейсу → «Зараз — …» з адресою → документ / RMPD → кнопка кроку; розділи — у нижній стрічці (drvBarInit)
    h += docsAlert(tk && tk.docs);
    if (v.rmpd && v.rmpd.file && !store.get('rmpdSeen_' + v.rmpd.ver)) h += '<button class="docalert rmpdalert st-' + (v.rmpd.state === 'ok' ? 'ok' : 'soon') + '" data-rmpd="' + esc(v.trip.id) + '" data-ver="' + esc(v.rmpd.ver) + '">📄 RMPD готовий' + (v.rmpd.state === 'ok' ? ' · ✓ перевірено' : ' · ще перевіряється') + ' — відкрити ›</button>';
    if (v.rmpd && v.rmpd.file && store.get('rmpdSeen_' + v.rmpd.ver)) h += '<button class="docalert rmpdbtn st-' + (v.rmpd.state === 'ok' ? 'ok' : 'soon') + '" data-rmpd="' + esc(v.trip.id) + '" data-ver="' + esc(v.rmpd.ver) + '">📄 RMPD' + (v.rmpd.state === 'ok' ? ' · ✓ перевірено' : ' · ще перевіряється') + (rmpdCached(v.rmpd.ver) ? ' · є на телефоні' : '') + ' — відкрити ›</button>';   // переглянутий RMPD — рядком на головній (у нижній стрічці лише 5 розділів, етап 1 дизайну 23.11)
    h += '<div id="tbPre"></div><div class="next-action">' + (v.next ? '<button class="primary stgo" data-st="' + esc(v.next) + '"' + (stPending ? ' disabled' : '') + '>' + svgI('M5 12l5 5L20 7') + esc(ST_LABEL[v.next] || v.next) + '</button><p>' + esc(ST_HINT[v.next] || '') + '</p>' + (ahead.length ? '<p><button class="link" id="stAhead">Пропустити крок</button></p><div id="stAheadBox" class="stahead" hidden><p class="muted small">Попередні кроки лишаться невідміченими — їх можна дописати потім.</p>' + ahead.map(x => '<button class="btn" data-st="' + esc(x) + '">' + esc(ST_LABEL[x] || x) + '</button>').join('') + '</div>' : '')
      : '<div class="cinfo">Усі кроки рейсу відмічено. Дякуємо!</div>') + '</div>';
    if (v.last && v.last.canUndo) { const left = me.role === 'водій' ? (String(v.last.id).startsWith('q:') ? 0 : Math.max(1, 15 - Math.floor((Date.now() - new Date(v.last.at)) / 60000))) : 0;
      h += '<p class="undo-line"><button class="link" id="stUndo">' + svgI('M9 14L4 9l5-5M4 9h11a5 5 0 010 10h-3') + 'Скасувати «' + esc(v.last.event) + '»' + (left ? ' (ще ' + left + ' хв)' : '') + '</button></p>'; }
    if (msg) h += '<p class="stmsg" role="status">' + msg + '</p>';
    if (v.rmpd && v.rmpd.file) { const ver = v.rmpd.ver, tid = v.trip.id; setTimeout(() => { if (!rmpdCached(ver) && navigator.onLine) rmpdFetch(tid, ver).catch(() => {}); }, 1500); }   // на кордоні може не бути зв'язку — завантажуємо заздалегідь
    // «Проблема»: спершу великі готові причини — одне натискання й надіслано; свій текст — за бажанням (без автоматичної клавіатури)
    h += '<div class="stprob card" id="stProbBox" hidden><a class="btn calllog" href="tel:' + LOGIST_TEL + '">📞 Подзвонити логісту</a><b>Що сталося? Натисніть — логіст отримає одразу (поломка й ДТП — і керівник)</b><div class="probgrid">' + ['Довга черга', 'Поломка', 'Документи', 'Затримка на складі', 'ДТП'].map(c => '<button class="btn probone" data-pq="' + c + '">' + c + '</button>').join('') + '</div>' +
      '<details class="probown"><summary>Інше — написати своїми словами</summary><textarea id="stText" aria-label="Опис проблеми своїми словами" rows="3" placeholder="Коротко опишіть. Можна надиктувати — мікрофон на клавіатурі."></textarea><button class="primary" id="stProb">Надіслати логісту</button></details></div>';
    (v.problems || []).slice(-2).forEach(x => h += '<p class="cnote">Проблема ' + tkTime(x.at) + ': ' + esc(x.text) + (x.state === 'в роботі' ? '<br><b>Логіст узяв у роботу.</b>' : x.state === 'вирішено' ? '<br><b>✔ Вирішено.</b>' : '') + (x.answer ? ' ' + esc(x.answer) : '') + '</p>');   // водій бачить відповідь (логіст №3)
    h += '<details class="card ststeps"><summary>Усі кроки рейсу · ' + doneN + ' з ' + v.steps.length + '</summary><ol class="stlist">' + v.steps.map((x, i) => '<li class="' + (x.at ? 'done' : x.step === v.next ? 'next' : '') + '"><span>' + (x.at ? '✓' : '○') + '</span><b>' + esc(x.step) + '</b>' +
      (x.at ? '<em>' + tkTime(x.at) + '</em>' : (i < lastIdx ? '<button class="link stany" data-st="' + esc(x.step) + '">пропущено — відмітити</button>' : '')) + '</li>').join('') + '</ol></details>';
    const rest = ((tk && tk.planned) || []).filter(x => x.id !== v.trip.id);
    if (rest.length) h += '<section class="card stnext"><h2>Далі</h2>' + rest.map(w => '<div class="wrow"><span class="pill st-free">' + (w.order ? 'заявка' : 'далі') + '</span><div><b>' + esc(w.from) + ' → ' + esc(w.to) + '</b><div class="muted small">машина ' + esc(w.truck) + ' · завантаження ' + (dd(w.load) || '?') + (w.cargo ? ' · ' + esc(w.cargo) : '') + '</div></div></div>').join('') + '</section>';
    h += '<p class="msg" role="alert" id="stMsg"></p>';
    box.innerHTML = h; if (box.querySelector('#tbPre')) renderTimeBox();
    // 07.12 (власниця): кнопка кроку прилипає над нижньою стрічкою, коли нижче екрана; у прилиплому стані — лише кнопка (підказка не закриває адресу)
    try { if (renderStatus._io) renderStatus._io.disconnect(); const na = box.querySelector('.next-action');
      if (na && 'IntersectionObserver' in window) { const io = new IntersectionObserver(([e]) => na.classList.toggle('stuck', e.intersectionRatio < 1 && e.boundingClientRect.top > 0), { rootMargin: '0px 0px -77px 0px', threshold: [1] }); io.observe(na); renderStatus._io = io; } } catch (e) {}
    const send = async (event, text, fromHint) => {
      if (stPending || Date.now() < stLock) { toast('Зачекайте секунду — попередня відмітка ще зберігається.'); return; }   // QA Н5
      if (!fromHint && (event === 'розвантажено' || event === 'кордон пройдено') && !await ask(event === 'розвантажено' ? 'Машину розвантажили?' : 'Перетнули кордон?', 'Логіст побачить це одразу.', 'Так, ' + (event === 'розвантажено' ? 'розвантажився' : 'перетнув'))) return;
      stLock = Date.now() + 2000; vib(30);
      // одразу показуємо відмітку (сервер Google відповідає 3–5 с), надсилаємо у фоні; не прийняв — повертаємо як було
      const prev = stCur, now = new Date().toISOString(), o = JSON.parse(JSON.stringify(v));
      if (event === 'проблема') o.problems = (o.problems || []).concat([{ at: now, text }]);
      else { o.steps.forEach(x => { if (x.step === event) { x.at = now; x.id = 'new'; } });
        const li = o.steps.reduce((m, x, i) => x.at ? i : m, -1); o.next = (o.steps[li + 1] || {}).step || ''; o.last = { event, at: now, id: 'new', canUndo: false }; }
      stCur = o; stPending = true;
      renderStatus((event === 'проблема' ? '✔ Проблему записано' : '✔ Відмічено: <b>' + esc(event) + '</b>') + ' · <span class="muted">надсилаю логісту…</span>'); window.scrollTo(0, 0);
      apiQ('trip.status.add', { tripId: v.trip.id, event, text }, event === 'проблема' ? 'проблема' : event)
        .then(r => { stPending = false;
          if (r.queued) { if (event !== 'проблема') stCur.last = { event, at: now, id: 'q:' + r.opId, canUndo: true }; stCur.steps.forEach(x => { if (x.id === 'new') x.id = 'q:' + r.opId; });
            if ($('stBox')) renderStatus('✔ Відмічено: <b>' + esc(event) + '</b> · збережено на телефоні — <b>надішлеться само</b>, щойно з\'явиться зв\'язок.'); return; }
          stCur = r; if ($('stBox')) renderStatus(r.already ? 'Цей крок уже був відмічений.' : (event === 'проблема' ? '✔ Логіст отримав повідомлення про проблему.' : '✔ Відмічено: <b>' + esc(event) + '</b>. Логіст бачить.')); })
        .catch(e => { stPending = false; stCur = prev; if ($('stBox')) renderStatus();
          toast('<b>Не надіслано</b> «' + esc(event) + '»: ' + esc(errT(e)), 'err', { label: 'Спробувати ще раз', run: () => { stLock = 0; send(event, text); } }); });
    };
    box.querySelectorAll('[data-st]').forEach(b => b.onclick = e => { e.stopPropagation(); send(b.dataset.st); });
    box.querySelectorAll('.rmpdalert').forEach(b => b.onclick = () => { rmpdOpen(b.dataset.rmpd, b.dataset.ver); b.remove(); });
    box.querySelectorAll('.rmpdbtn').forEach(b => b.onclick = () => rmpdOpen(b.dataset.rmpd, b.dataset.ver));   // UX r2-Н1
    box.querySelectorAll('[data-q]').forEach(b => b.onclick = () => { if (b.dataset.q === 'truck') openTruck(); else if (b.dataset.q === 'exp') openExp(); else if (b.dataset.q === 'fuel') openExp('Пальне'); else if (b.dataset.q === 'tdoc') openTdoc(); else if (b.dataset.q === 'pay') openPay('pay'); else if (b.dataset.q === 'problem') drvProblem(); });
    box.querySelectorAll('[data-pq]').forEach(b => b.onclick = async () => { if (await ask('Надіслати логісту: «' + b.dataset.pq + '»?', navigator.onLine ? 'Логіст і керівник отримають повідомлення одразу.' : 'Зараз немає зв\'язку — повідомлення збережеться на телефоні й піде саме, щойно з\'явиться зв\'язок. Терміново — подзвоніть.', 'Так, надіслати')) { $('stProbBox').hidden = true; stLock = 0; send('проблема', b.dataset.pq); } });
    if ($('hintYes')) $('hintYes').onclick = () => { stLock = 0; send(v.hint.step, undefined, true); };
    if ($('hintNo')) $('hintNo').onclick = () => { store.set(hk, String(Date.now() + 3 * 3600000)); renderStatus(); };
    if ($('rAll')) $('rAll').onclick = routeAll;
    if ($('stAhead')) $('stAhead').onclick = () => { $('stAheadBox').hidden = !$('stAheadBox').hidden; };
    if ($('stUndo')) $('stUndo').onclick = () => {
      if (stPending) return;
      const prev = stCur, o = JSON.parse(JSON.stringify(v)), ev = v.last.event;
      o.steps.forEach(x => { if (x.id === v.last.id) { x.at = ''; x.id = ''; } });
      const li = o.steps.reduce((m, x, i) => x.at ? i : m, -1); o.next = (o.steps[li + 1] || {}).step || ''; o.last = null;
      if (String(v.last.id).startsWith('q:')) {   // ще не надіслано — прибираємо з черги, сервер нічого не дізнається
        const op = String(v.last.id).slice(2);
        if (flushing && outbox().some(x => x.data.opId === op && x === outbox()[0])) { renderStatus('Крок «' + esc(ev) + '» саме надсилається — зачекайте кілька секунд і скасуйте ще раз.'); return; }   // QA-11
        if (!outbox().some(x => x.data.opId === op)) { renderStatus('Крок «' + esc(ev) + '» уже надіслано — оновіть екран, щоб скасувати.'); return; }
        outboxSet(outbox().filter(x => x.data.opId !== op)); stCur = o; renderStatus('Крок «' + esc(ev) + '» скасовано (він ще не був надісланий).'); return;
      }
      stCur = o; stPending = true; renderStatus('Скасовано: <b>' + esc(ev) + '</b> · <span class="muted">надсилаю…</span>');
      api('trip.status.undo', { tripId: v.trip.id, id: v.last.id })
        .then(r => { stPending = false; stCur = r; if ($('stBox')) renderStatus('Крок «' + esc(ev) + '» скасовано.'); })
        .catch(e => { stPending = false; stCur = prev; if ($('stBox')) { renderStatus(); $('stMsg').textContent = 'Не скасовано: ' + errT(e); } });
    };
    box.querySelectorAll('[data-chip]').forEach(c => c.onclick = () => { const t = $('stText'); t.value = c.dataset.chip === 'Інше' ? t.value : c.dataset.chip + (t.value ? '. ' + t.value : '. '); t.focus(); box.querySelectorAll('.chip').forEach(x => x.classList.toggle('on', x === c)); });
    $('stProb').onclick = () => { const t = $('stText').value.trim(); if (!t) { $('stMsg').textContent = 'Опишіть проблему'; return; } send('проблема', t); };
    if ($('homeWorkCard')) $('homeWorkCard').hidden = true;
    try { if (me && me.role === 'водій' && tk) store.set('homeDrv', JSON.stringify({ login: me.login, st: tk, sv: stripQ(stCur) })); } catch (e) {}   // у кеш — без кроків з черги: їх щоразу накладає applyOutbox (критик Н6)
    if (me.role === 'водій' && $('tiles')) $('tiles').hidden = true;      // усе потрібне — у швидких кнопках «Мого рейсу»                 // рейс показано в «Мій рейс» — коротка картка роботи не потрібна
  }
  /* ── «Мій час» і ручний тахограф (ADR-058). Розрахунок — drive.js (той самий код, що на сервері), тож працює й без зв'язку ── */
  let tc = null, tcLocal = [];                 // tc — відповідь сервера 'tacho'; tcLocal — щойно натиснуте, ще без відповіді
  const TM = { drive: ['Керую', '', 'M12 3a9 9 0 100 18 9 9 0 000-18zm0 6a3 3 0 100 6 3 3 0 000-6zM3.5 10.5h5.6M14.9 10.5h5.6M12 15v6'],
    work: ['Інша робота', 'склад, митниця, огляд', 'M14 6l4 4M4 20l8-8M13 7l4 4 3-3-4-4z'],
    avail: ['Очікування', 'черга, готовність', 'M4 4h16v16H4zM4 20L20 4'],
    rest: ['Перерва / відпочинок', '', 'M3 18V8M3 14h18v4M21 14v-2a3 3 0 00-3-3h-7v5M7 12a2 2 0 100-4 2 2 0 000 4z'] };
  const CC = [['UA', 'Україна'], ['PL', 'Польща'], ['DE', 'Німеччина'], ['LT', 'Литва'], ['SK', 'Словаччина'], ['HU', 'Угорщина'], ['RO', 'Румунія'], ['CZ', 'Чехія']];
  const hm = ms => new Date(ms).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const fmtD = m => window.DRV ? DRV.fmtDur(m) : Math.round(m) + ' хв';
  /** Журнал: сервер + черга без зв'язку + щойно натиснуте. */
  function tcLog() {
    const base = (tc && tc.log) || [], seen = new Set(base.map(r => r.id + '|' + (r.saved || '')));
    const q = outbox().filter(x => x.action === 'tacho.add').map(x => Object.assign({}, x.data.op, { at: x.data.op.fix ? x.data.op.at : (x.data.op.at || x.data.clientAt), saved: x.data.clientAt, pending: true }));
    return base.concat(q, tcLocal).filter(r => r.pending || seen.has(r.id + '|' + (r.saved || '')));
  }
  function tcCalc() {
    if (!window.DRV || !tc) return null;
    const now = Date.now(), cur = tc.cur ? Object.assign({}, tc.cur, { stale: tc.cur.stale || now - tc.now > 40 * 60000 }) : null;
    const r = DRV.driverTime({ now, recs: tcLog(), rows: tc.rows || [], cur, dailyMovingSec: tc.daily || {} });
    r.text = DRV.shortText(r.ev, now, me && me.role === 'водій' ? 'driver' : 'logist'); r.now = now; return r;
  }
  const todayStarted = r => r.list.some(x => x.kind === 'dayStart' && new Date(x.at).toDateString() === new Date().toDateString()) || (r.ev.dayOpen && r.list.length && Date.now() - r.list[r.list.length - 1].at < 20 * 3600000);
  /** Блок «Мій час» на головній водія: 3 рядки і одна кнопка. */
  function renderTimeBox() {
    const box = $('timeBox'); if (!box) return;
    const r = tcCalc(); if (!r) { box.innerHTML = ''; return; }
    const x = r.text, started = todayStarted(r), m = r.ev.mode && started ? r.ev.mode : null;
    box.classList.toggle('urgent', started && (x.tone === 'red' || x.tone === 'soon'));   // попередження про час — нагору, над рейсом
    // день не почато: один тонкий рядок і кнопка-обведення — головна темна кнопка на екрані одна (крок рейсу).
    // Крок 3 вкладок (08.12): «Почати день» — одразу над кнопкою кроку (спершу день, потім крок), а не внизу сторінки; темна кнопка лишається одна
    const pre = $('tbPre'); if (pre) pre.innerHTML = '';
    if (!started && pre && $('stBox') && $('stBox').querySelector('.stgo')) {
      pre.innerHTML = '<div class="tb-pre"><span><b>Спершу — почати день</b><small>час і спідометр; програма підкаже перерви · <button class="link" id="tbOpen">Мій час ›</button></small></span><button class="btn tb-start" id="tbStart">Почати день</button></div>';
      box.innerHTML = '';   // 2-ге коло: «день не почато» — один раз, над кнопкою кроку
      $('tbOpen').onclick = () => openTacho(); $('tbStart').onclick = () => openTacho('dayStart'); return;
    }
    box.innerHTML = !started && $('stBox') ? '<section class="card timebox compact tone-grey"><div class="tb-head"><b>Мій час: день не почато</b><button class="link" id="tbOpen">Відкрити ›</button></div><button class="btn tb-start" id="tbStart">Почати день</button></section>'
      : '<section class="card timebox tone-' + x.tone + '"><div class="tb-head"><b>Мій час</b><button class="link" id="tbOpen">Відкрити ›</button></div>' +
      (started && m ? '<button class="btn tb-mode" id="tbMode">' + svgI(TM[m][2]) + '<span><b>' + esc(TM[m][0]) + '</b> · змінити</span></button>' : '<button class="primary tb-start" id="tbStart">Почати день</button>') +
      (started || r.ev.source !== 'gps' ? '<div class="tb-main"><span class="tb-ico" aria-hidden="true">' + esc(x.icon) + '</span>' + esc(x.main) + '</div>' + (x.sub ? '<div class="tb-sub">' + esc(x.sub) + '</div>' : '') : '<div class="tb-sub">Відмітьте час і спідометр — програма підкаже, коли перерва.</div>') + '</section>';
    $('tbOpen').onclick = () => openTacho();
    if ($('tbMode')) $('tbMode').onclick = () => openTacho();
    if ($('tbStart')) $('tbStart').onclick = () => openTacho('dayStart');
  }
  async function openTacho(then, who) {
    const office = me.role !== 'водій';
    if (office) { tc = null; $('tachoBack').textContent = '← Дошка'; $('tachoTitle').textContent = 'Час водія' + (who && who.name ? ' — ' + who.name : ''); }
    show('tacho'); const nav = navSeq;
    if (tc) renderTacho(); else $('tcBody').innerHTML = '<p class="muted">Завантажую…</p>';
    if (then) tachoDay(then);
    try { const r = await api('tacho', office ? { workerId: who.id, truck: who.truck } : {}); tc = r; if (nav === navSeq && !$('tacho').hidden && !document.querySelector('.tsheet')) renderTacho(); saveHomeTc(); }
    catch (e) { if (!tc) $('tcBody').innerHTML = errBox(e); }
  }
  const saveHomeTc = () => { if (me.role === 'водій') try { store.set('tacho_' + me.login, JSON.stringify(tc)); } catch (e) {} };
  /** Надіслати запис (через чергу без зв'язку). Час — натискання на телефоні. */
  function tachoSend(op, okText) {
    op = Object.assign({ id: 'TH-' + newId().slice(0, 18) }, op);
    const loc = Object.assign({}, op, { at: op.fix ? op.at : (op.at || Date.now()), saved: Date.now(), pending: true }); tcLocal.push(loc);
    vib(30); renderTacho(); renderTimeBox();
    const drop = () => { tcLocal = tcLocal.filter(x => x !== loc); };
    apiQ('tacho.add', { op, truck: (tc && tc.truck) || '', workerId: me.role === 'водій' ? undefined : tc.worker, opId: op.id }, op.fix ? 'виправлення в «Мій час»' : 'режим «' + (TM[op.mode] ? TM[op.mode][0] : op.kind) + '»')
      .then(r => { drop(); if (!r.queued) { tc = r; saveHomeTc(); } if (!$('tacho').hidden && !document.querySelector('.tsheet')) renderTacho(); renderTimeBox(); })
      .catch(e => { drop(); renderTacho(); renderTimeBox(); toast('<b>Не записано</b>: ' + esc(errT(e)), 'err'); });
    if (okText) toast(okText, '', op.fix || op.del ? null : { label: 'Скасувати', run: () => tachoUndo(op.id) });
    return op.id;
  }
  function tachoUndo(id) {
    const q = outbox().find(x => x.action === 'tacho.add' && x.data.op.id === id);
    if (q && obSending(q)) { toast('Запис саме надсилається — спробуйте «Скасувати» за кілька секунд.'); return; }   // критик Н3
    if (q) { outboxSet(outbox().filter(x => x !== q && x.data.opId !== q.data.opId)); renderTacho(); renderTimeBox(); toast('Скасовано.'); return; }
    tachoSend({ fix: id, del: true }, 'Запис прибрано.');
  }
  /** Екран «Мій час». */
  function renderTacho() {
    const b = $('tcBody'); if (!b) return;
    if (!window.DRV) { b.innerHTML = '<p class="msg">Оновіть програму (потягніть сторінку вниз).</p>'; return; }
    const r = tcCalc(); if (!r) return;
    const office = me.role !== 'водій', ev = r.ev, x = r.text, now = r.now, started = todayStarted(r) && !office, m = todayStarted(r) ? ev.mode : null;
    const moving = tc.cur && tc.cur.moving && !tc.cur.stale && (tc.cur.speed || 0) > 10;
    let h = '<div class="tc-top"><div class="tc-now">' + (m ? 'Зараз: <b>' + esc(TM[m][0]) + '</b> з ' + hm(ev.modeFrom) : office ? 'Водій не відмічав режими · цифри за GPS' : 'День ще не почато') + '</div>' +
      (office ? '<span class="muted small">' + (tc.truck ? 'машина ' + esc(tc.truck) : '') + '</span>' : started ? '<button class="btn" id="tcEnd"' + (moving ? ' disabled' : '') + '>Кінець дня</button>' : '<button class="primary" id="tcStart">Почати день</button>') + '</div>';
    h += '<section class="card timebox tone-' + x.tone + '"><div class="tb-main"><span class="tb-ico" aria-hidden="true">' + esc(x.icon) + '</span>' + esc(x.main) + '</div>' + (x.sub ? '<div class="tb-sub">' + esc(x.sub) + '</div>' : '') + '</section>';
    if (started) {
      h += '<p class="muted tc-hint">' + (moving ? 'Машина їде — доступні лише «Керую» і «Перерва». Виправлення — на стоянці.' : 'Змінився режим — натисніть один раз:') + '</p><div class="tc-modes">' +
        Object.keys(TM).filter(k => !moving || k === 'drive' || k === 'rest').map(k => '<button class="tc-mode' + (k === m ? ' on' : '') + '" data-mode="' + k + '">' + svgI(TM[k][2]) + '<b>' + esc(TM[k][0]) + '</b>' + (TM[k][1] ? '<small>' + esc(TM[k][1]) + '</small>' : '') + (k === m ? '<em>зараз</em>' : '') + '</button>').join('') + '</div>';
    }
    // GPS бачить інакше — одна підказка, найновіша, якщо водій її ще не закрив
    const dif = (ev.diffs || []).filter(d => !store.get('gpsAck_' + d.id)).pop();
    if (office) h += (ev.diffs || []).length ? '<section class="card tc-gps"><b>Відмітки водія і GPS розходяться</b>' + ev.diffs.map(d => '<p>' + hm(d.start) + '–' + hm(d.end) + ': водій — «' + esc(TM[d.mode][0]) + '», GPS — ' + d.gps + ' ' + fmtD(d.min) + '</p>').join('') + '<p class="muted small">Це не порушення: GPS не бачить завантаження, митницю, пором. Уточніть у водія, якщо важливо.</p></section>' : '';
    else if (dif && !moving) h += '<section class="card tc-gps"><b>GPS бачить інакше</b><p>' + hm(dif.start) + '–' + hm(dif.end) + ': у вас «' + esc(TM[dif.mode][0]) + '», а GPS ' + (dif.gps === 'рух' ? 'бачив рух ' + fmtD(dif.min) : 'бачив стоянку ' + fmtD(dif.min)) + '.</p>' +
      '<div class="ask-btns"><button class="btn" id="gpsOk">Усе правильно</button><button class="primary" id="gpsFix">Виправити</button></div></section>';
    // перевищення — червоним і словами «понад норму на …», а не тим самим жирним, що й норма (дизайн-огляд 21.11)
    const lim = (name, v, max, of) => { v = v || 0; const over = v > max; return '<div class="' + (over ? 'bad' : '') + '"><span>' + name + '</span><b>' + fmtD(v) + ' з ' + of + (over ? '<small>⚠ понад норму на ' + fmtD(v - max) + '</small>' : '') + '</b></div>'; };
    h += '<section class="card tc-nums"><h2>Орієнтовно на сьогодні</h2>' +
      lim('За кермом без перерви', ev.cont, 270, '4 год 30 хв') +
      lim('За кермом сьогодні', ev.day, ev.dayLimit > 540 ? 600 : 540, ev.dayLimit > 540 ? '9 (можна 10)' : '9') +
      lim('Цей тиждень', ev.week, 3360, '56 год') +
      lim('Два тижні', ev.twoWeek, 5400, '90 год') +
      (ev.source !== 'manual' ? '<p class="muted small">' + (ev.source === 'gps' ? 'Поки за GPS. Відмічайте режими — буде точніше.' : 'Частина часу — за GPS (схоже, режим не перемкнули).') + '</p>' : '') + '</section>';
    h += recordsHtml(r, now);
    h += '<details class="card tc-more"><summary>Показати весь день і тиждень</summary>' + sheetHtml(r, now) + weekHtml(r, now) + '</details>';
    h += '<p class="muted small tc-foot">' + (office ? 'Орієнтовно: відмітки водія, де їх немає — GPS. Остаточно — тахограф водія. Оцінка не є доказом проти водія.' : 'Це ваш облік і підказка, не штраф і не контроль. Числа приблизні. Офіційно рахує тахограф.') + '</p>';
    b.innerHTML = h;
    b.querySelectorAll('[data-mode]').forEach(e => e.onclick = () => {
      const k = e.dataset.mode; if (k === m) return;
      tachoSend({ kind: 'mode', mode: k }, '«' + esc(TM[k][0]) + '» з ' + hm(Date.now()) + ' записано');
    });
    if ($('tcStart')) $('tcStart').onclick = () => tachoDay('dayStart');
    if ($('tcEnd')) $('tcEnd').onclick = () => tachoDay('dayEnd');
    if ($('gpsOk')) $('gpsOk').onclick = () => { store.set('gpsAck_' + dif.id, '1'); renderTacho(); };
    if ($('gpsFix')) $('gpsFix').onclick = () => tachoEdit(r.list.find(y => y.id === dif.id), dif.gpsAt);
    b.querySelectorAll('[data-edit]').forEach(e => e.onclick = () => tachoEdit(r.list.find(y => y.id === e.dataset.edit)));
    if ($('tcAdd')) $('tcAdd').onclick = () => tachoEdit(null);
  }
  /** Стрічка доби «як на аркуші»: 4 доріжки ручних відміток + доріжка GPS. */
  function sheetHtml(r, now, day) {
    const d0 = new Date(day || now); d0.setHours(0, 0, 0, 0); const a = d0.getTime(), bnd = a + 86400000, pct = t => ((Math.min(Math.max(t, a), bnd) - a) / 864000).toFixed(2);
    const lane = (k, segs, cls) => '<div class="lane"><span>' + k + '</span><div class="track">' + segs.filter(s => s.end > a && s.start < bnd).map(s => '<i class="' + cls + '" style="left:' + pct(s.start) + '%;width:' + Math.max(0.3, pct(s.end) - pct(s.start)) + '%"></i>').join('') +
      (now >= a && now < bnd ? '<u style="left:' + pct(now) + '%"></u>' : '') + '</div></div>';
    const man = r.man, sums = window.DRV.daySums(man, a + 12 * 3600000, now);
    const names = { drive: 'Керую', work: 'Робота', avail: 'Чекаю', rest: 'Відпочинок' };
    return '<section class="card tc-sheet"><h2>Доба ' + d0.toLocaleDateString('uk-UA', { day: '2-digit', month: '2-digit' }) + ' — як на аркуші</h2><div class="hours">' + [0, 6, 12, 18, 24].map(h => '<span style="left:' + (h / 24 * 100) + '%">' + h + '</span>').join('') + '</div>' +
      Object.keys(names).map(k => lane(names[k] + ' <b>' + fmtD(sums[k]) + '</b>', man.filter(s => s.mode === k), 'm-' + k)).join('') +
      lane('GPS: рух', r.gps.filter(s => s.type === 'drive'), 'm-gps') + '</section>';
  }
  function recordsHtml(r, now) {
    const lim = now - ((tc && tc.editDays) || 2) * 86400000, from = now - 2 * 86400000;
    const list = r.list.filter(x => x.at >= from).slice().reverse();
    const nextAt = id => { const i = r.list.findIndex(y => y.id === id); return i >= 0 && i + 1 < r.list.length ? r.list[i + 1].at : now; };
    return '<section class="card tc-recs"><h2>' + (me.role !== 'водій' ? 'Відмітки водія (2 доби)' : 'Мої відмітки (2 доби)') + '</h2>' + (list.length ? list.map(x => {
      const mode = window.DRV.recMode(x), lab = x.kind === 'dayStart' ? 'Початок дня · ' + TM[mode][0] : x.kind === 'dayEnd' ? 'Кінець дня' : TM[mode][0];
      return '<div class="trec"><span class="tt">' + (new Date(x.at).toDateString() === new Date().toDateString() ? '' : new Date(x.at).toLocaleDateString('uk-UA', { day: '2-digit', month: '2-digit' }) + ' ') + hm(x.at) + '</span>' + svgI(TM[mode][2]) +
        '<div><b>' + esc(lab) + '</b><small>' + fmtD((nextAt(x.id) - x.at) / 60000) + [x.country, x.odo ? x.odo + ' км' : '', x.note].filter(Boolean).map(s => ' · ' + esc(s)).join('') + (x.edited ? ' · виправлено' : '') + (x.pending ? ' · ще на телефоні' : '') + '</small>' +
        (me.role !== 'водій' && x.hist && x.hist.length ? '<small class="thist">' + x.hist.map(hh => (hh.del ? 'видалено' : 'було ' + (hh.was.at ? hm(hh.was.at) : '?') + ' «' + esc(TM[window.DRV.recMode(hh.was)] ? TM[window.DRV.recMode(hh.was)][0] : '') + '»') + ' — змінено ' + new Date(hh.saved).toLocaleString('uk-UA', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) + (hh.by ? ' (' + esc(hh.by) + ')' : '')).join('; ') + '</small>' : '') + '</div>' +
        (x.at >= lim && !x.pending ? '<button class="btn icon" data-edit="' + esc(x.id) + '" aria-label="Виправити запис ' + hm(x.at) + '">' + svgI('M4 20h4L19 9l-4-4L4 16zM14 6l4 4') + '</button>' : '') + '</div>';
    }).join('') : '<p class="muted">Записів ще немає.</p>') + '<button class="link" id="tcAdd">' + (me.role !== 'водій' ? '+ Додати відмітку за водія' : '+ Забув відмітити — додати') + '</button>' +
      (me.role !== 'водій' ? '' : '<p class="muted small">Виправити можна записи за ' + ((tc && tc.editDays) || 2) + ' доби. Старші — попросіть логіста.</p>') + '</section>';
  }
  function weekHtml(r, now) {
    const ws = new Date(now); ws.setHours(0, 0, 0, 0); ws.setDate(ws.getDate() - ((ws.getDay() + 6) % 7));
    const days = []; for (let i = 0; i < 7; i++) { const a = ws.getTime() + i * 86400000; days.push({ a, d: 0 }); }
    (r.segs || []).forEach(s => { if (s.type !== 'drive') return; days.forEach(x => { const lo = Math.max(s.start, x.a), hi = Math.min(s.end, x.a + 86400000, now); if (hi > lo) x.d += (hi - lo) / 60000; }); });
    const dn = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'нд'];
    return '<section class="card tc-week"><h2>Тиждень · за кермом</h2><div class="wbars">' + days.map((x, i) => '<div class="wb' + (x.a > now ? ' fut' : '') + '"><i style="height:' + Math.min(100, x.d / 600 * 100).toFixed(1) + '%"></i><b>' + (x.d >= 6 ? (x.d / 60).toFixed(1).replace('.0', '').replace('.', ',') : '') + '</b><span>' + dn[i] + '</span></div>').join('') +
      '<div class="w9" title="9 год"></div></div><p class="muted small">Пунктир — 9 год на день. Тиждень ' + fmtD(r.ev.week || 0) + ' з 56 · два тижні ' + fmtD(r.ev.twoWeek || 0) + ' з 90.' + (r.ev.weeklyRestDue ? ' Тижневий відпочинок — почати до ≈ ' + window.DRV.kWhen(r.ev.weeklyRestDue, now) + '.' : '') + '</p></section>';
  }
  /** Нижній аркуш (вікно знизу) для виправлення / початку і кінця дня. */
  function tsheet(title, html, onSave, extra) {
    const w = document.createElement('div'); w.className = 'ask-wrap'; w.innerHTML = '<div class="ask tsheet" role="dialog" aria-modal="true"><h2></h2>' + html + '<p class="msg" role="alert" id="tsMsg"></p><div class="ask-btns"><button class="btn" data-a="0">Скасувати</button><button class="primary" data-a="1">Зберегти</button></div>' + (extra || '') + '</div>';
    w.querySelector('h2').textContent = title; dlgOpener = document.activeElement; document.body.appendChild(w);
    const more = w.querySelector('.ccmore'); if (more) more.onclick = e => { e.stopPropagation(); w.querySelectorAll('.ccx').forEach(x => x.hidden = false); more.remove(); };
    const close = () => { w.remove(); renderTacho(); };
    w.onclick = e => { if (e.target === w) close(); const b = e.target.closest('[data-a]'); if (!b) return; if (b.dataset.a === '0') close(); else { const err = onSave(w); if (err) w.querySelector('#tsMsg').textContent = err; else close(); } };
    return w;
  }
  const timeVal = ms => { const d = new Date(ms); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  function pickTime(w, dayOff) { const v = w.querySelector('#tsTime').value; if (!/^\d\d:\d\d$/.test(v)) return null; const d = new Date(); d.setDate(d.getDate() - (dayOff || 0)); d.setHours(+v.slice(0, 2), +v.slice(3), 0, 0); return d.getTime(); }
  const timeRow = ms => '<label for="tsTime">Час</label><div class="tsrow"><button class="btn" data-dt="-5">−5</button><input id="tsTime" type="time" value="' + timeVal(ms) + '"><button class="btn" data-dt="5">+5</button></div>';
  const bindTime = w => w.querySelectorAll('[data-dt]').forEach(b => b.onclick = e => { e.stopPropagation(); const i = w.querySelector('#tsTime'), [h, m] = i.value.split(':').map(Number), t = (h * 60 + m + +b.dataset.dt + 1440) % 1440; i.value = String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0');
    const raw = h * 60 + m + +b.dataset.dt, dc = w.querySelectorAll('[data-day]');   // через північ — перемкнути день (QA r2-Н6)
    if (dc.length && (raw < 0 || raw >= 1440)) { const cur = +chosen(w, '[data-day]', 'day') || 0, nx = Math.max(0, Math.min(dc.length - 1, cur + (raw < 0 ? 1 : -1))); dc.forEach(x => x.setAttribute('aria-pressed', String(+x.dataset.day === nx))); } });
  const chipsSel = (w, sel) => w.querySelectorAll(sel).forEach(c => c.onclick = e => { e.stopPropagation(); w.querySelectorAll(sel).forEach(x => x.setAttribute('aria-pressed', String(x === c))); });
  const chosen = (w, sel, attr) => { const c = w.querySelector(sel + '[aria-pressed="true"]'); return c ? c.dataset[attr] : ''; };
  function tachoDay(kind) {
    const r = tcCalc(), hint = (tc && tc.hint) || {}, start = kind === 'dayStart';
    const cc = hint.country || ((r && r.list.length && r.list[r.list.length - 1].country) || 'UA');
    const odoText = o => o.ft ? 'З трекера: ' + o.odo + ' км (на ' + hm(new Date(o.at).getTime()) + '). Перевірте з приладом — якщо інакше, виправте.' : null;
    const odoT = hint.odo ? odoText(hint.odo) || (hint.odo.gpsKm ? 'Підказка: ' + hint.odo.odo + ' км (' + esc(hint.odo.src) + ' ' + hint.odo.base + ' + ' + hint.odo.gpsKm + ' км за GPS). Перевірте з приладом.' : 'Останнє: ' + hint.odo.odo + ' км (' + esc(hint.odo.src) + '). Перевірте з приладом.') : 'Спідометр можна дописати пізніше.';
    const startRec = r && r.list.slice().reverse().find(x => x.kind === 'dayStart');
    const html = timeRow(Date.now()) +
      '<label id="lbg0">День</label><div role="group" aria-labelledby="lbg0" class="chips">' + ['Сьогодні', 'Вчора'].map((t, i) => '<button class="chip" data-day="' + i + '" aria-pressed="' + (i === 0) + '">' + t + '</button>').join('') + '</div>' +   // забув відмітити ввечері — можна вчора (QA-14)
      '<label id="lbg1">Країна</label><div role="group" aria-labelledby="lbg1" class="chips ccbox">' + CC.map(c => '<button class="chip' + (c[0] === cc ? '' : ' ccx') + '" data-cc="' + c[0] + '" aria-pressed="' + (c[0] === cc) + '"' + (c[0] === cc ? '' : ' hidden') + '>' + c[1] + '</button>').join('') + '<button class="link ccmore" type="button">інша країна</button></div>' +
      (hint.place ? '<p class="muted small">За GPS ви біля: ' + esc(hint.place) + '</p>' : '') +
      '<label for="tsOdo">Спідометр, км</label><input id="tsOdo" inputmode="numeric" value="' + (hint.odo ? hint.odo.odo : '') + '"><p class="muted small" id="tsOdoT">' + odoT + '</p>' +
      (start ? '<label id="lbg2">З чого починаєте</label><div role="group" aria-labelledby="lbg2" class="chips">' + ['work', 'drive'].map(k => '<button class="chip" data-fm="' + k + '" aria-pressed="' + (k === 'work') + '">' + TM[k][0] + '</button>').join('') + '</div>'
        : (r ? '<p class="muted">За день: за кермом ' + fmtD(r.ev.day || 0) + (startRec && startRec.odo ? ' · спідометр зранку ' + startRec.odo + ' км' : '') + '.</p><p class="muted small">Далі програма сама почне «Відпочинок» і покаже, коли можна їхати.</p>' : ''));
    const w = tsheet(start ? 'Початок дня' : 'Кінець дня', html, w => {
      const at = pickTime(w, +chosen(w, '[data-day]', 'day') || 0); if (!at) return 'Вкажіть час';
      if (at > Date.now() + 5 * 60000) return 'Час ще не настав';
      const odo = w.querySelector('#tsOdo').value.replace(/\s/g, '');
      if (odo && !/^\d{3,7}$/.test(odo)) return 'Спідометр — лише цифри';
      const op = { kind, at, country: chosen(w, '[data-cc]', 'cc'), odo: odo ? +odo : '', odoSrc: odo ? ow.src() : '' };
      if (start) op.mode = chosen(w, '[data-fm]', 'fm') || 'work';
      const yd = new Date(at).toDateString() !== new Date().toDateString() ? 'вчора ' : '';
      tachoSend(op, start ? 'День почато ' + yd + 'о ' + hm(at) : 'День закінчено ' + yd + 'о ' + hm(at) + '. Гарного відпочинку!');
    });
    bindTime(w); chipsSel(w, '[data-cc]'); chipsSel(w, '[data-fm]'); chipsSel(w, '[data-day]');   // «Вчора» перемикається (QA r2-14)
    const ow = odoWidget(w.querySelector('#tsOdo'), w.querySelector('#tsOdoT'), () => (tc && tc.truck) || '');
    w.querySelector('[data-a="1"]').textContent = start ? 'Почати день' : 'Закінчити день';
  }
  function tachoEdit(rec, gpsAt) {
    const r = tcCalc(), lim = Date.now() - ((tc && tc.editDays) || 2) * 86400000;
    const at0 = gpsAt || (rec ? rec.at : Date.now() - 30 * 60000), mode0 = rec ? window.DRV.recMode(rec) : 'drive';
    const dOff = Math.max(0, Math.round((new Date().setHours(0, 0, 0, 0) - new Date(at0).setHours(0, 0, 0, 0)) / 86400000));
    const html = '<label>Що робили</label><div class="tc-modes small">' + Object.keys(TM).map(k => '<button class="tc-mode" data-em="' + k + '" aria-pressed="' + (k === mode0) + '">' + svgI(TM[k][2]) + '<b>' + TM[k][0] + '</b></button>').join('') + '</div>' +
      '<label id="lbg0">День</label><div role="group" aria-labelledby="lbg0" class="chips">' + ['Сьогодні', 'Вчора', 'Позавчора'].slice(0, ((tc && tc.editDays) || 2) + 1).map((t, i) => '<button class="chip" data-day="' + i + '" aria-pressed="' + (i === Math.min(dOff, 2)) + '">' + t + '</button>').join('') + '</div>' +
      timeRow(at0).replace('>Час<', '>Почав о<') + (gpsAt ? '<p class="muted small">За GPS машина рушила о ' + hm(gpsAt) + '.</p>' : '') + '<p class="muted small">Закінчив — до наступного запису (сусідні записи зсунуться самі).</p>' +
      '<label for="tsNote">Примітка (можна не писати)</label><div class="chips">' + ['Завантаження', 'Розвантаження', 'Митниця', 'Огляд машини', 'Заправка', 'Черга на кордоні', 'Пором'].map(c => '<button class="chip" data-note="' + c + '">' + c + '</button>').join('') + '</div><input id="tsNote" value="' + esc((rec && rec.note) || '') + '">' +
      (rec && rec.hist && rec.hist.length ? '<p class="muted small">Виправлено ' + rec.hist.length + ' раз(и) — логіст бачить історію.</p>' : '');
    const w = tsheet(rec ? 'Виправити запис' : 'Додати пропущений запис', html, w => {
      const at = pickTime(w, +chosen(w, '[data-day]', 'day') || 0); if (!at) return 'Вкажіть час';
      if (at > Date.now() + 5 * 60000) return 'Час ще не настав'; if (at < lim) return 'Так давно — лише через логіста';
      const op = { at, mode: chosen(w, '[data-em]', 'em') || mode0, note: w.querySelector('#tsNote').value.trim() };
      if (rec) { op.fix = rec.id; op.kind = rec.kind === 'dayEnd' ? 'mode' : rec.kind; if (rec.kind === 'dayStart') { op.country = rec.country; op.odo = rec.odo; } }
      else op.kind = 'mode';
      tachoSend(op, rec ? 'Запис виправлено' : 'Запис додано');
    }, rec ? '<button class="link danger-link" id="tsDel">Видалити запис</button>' : '');
    bindTime(w); chipsSel(w, '[data-em]'); chipsSel(w, '[data-day]');
    w.querySelectorAll('[data-note]').forEach(c => c.onclick = e => { e.stopPropagation(); const i = w.querySelector('#tsNote'); i.value = c.dataset.note; });
    if (w.querySelector('#tsDel')) w.querySelector('#tsDel').onclick = e => { e.stopPropagation(); w.remove(); tachoSend({ fix: rec.id, del: true }, 'Запис видалено'); };
  }
  function bindWork() { const c = document.querySelector('#homeWork .tkclick'); if (c) c.onclick = () => openTruck(); }

  async function openSheet(t) {
    busy(true); const nav = navSeq;
    try {
      const out = await api('list', { sheet: t.sheet });
      if (nav !== navSeq) return;
      current = { title: t.title, sheet: t.sheet, columns: out.columns, rows: out.rows, pay: out.pay || null, rules: out.rules || null };
      $('viewTitle').textContent = t.title; if ($('viewSub')) { $('viewSub').hidden = true; $('viewSub').textContent = ''; } $('search').value = ''; if ($('viewNewTrip')) $('viewNewTrip').hidden = !(t.sheet === 'Рейси' && canTrip());
      renderTable(); show('view');
    } catch (e) { toast(esc(errT(e)), 'err'); } finally { busy(false); }
  }

  function fmt(v) {
    if (v === '' || v === null || v === undefined) return '';
    if (typeof v === 'boolean') return v ? '✓' : '';
    if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) { const [y, m, dd] = v.split('-'); return dd + '.' + m + '.' + y; }   // логіст №18г
    if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v)) { const [d] = v.split('T'); const [y, m, dd] = d.split('-'); return dd + '.' + m + '.' + y; }
    return String(v);
  }

  /* ── v57.1 «Рейси» (погоджено 30.11): активні й за 30 днів за датою, стан і оплата в рядку, «Повторити рейс», папка документів, однакові — групою; картки на телефоні ── */
  let trF = store.get('trF') || 'act';
  const trDay = v => tfDate(v), trToday = () => isoDay(new Date()), trDd = s => !s ? '' : s.slice(0, 4) === trToday().slice(0, 4) ? dd(s) : dd(s) + '.' + s.slice(2, 4);
  /** Чи завантажено в цієї машини пізніший рейс (до сьогодні включно) — тоді цей уже закінчився. Рахуємо з усіх рейсів, не з Дошки. */
  /** Напрям рейсу: вручну в рейсі, інакше — як визначила Дошка (RMPD, адреси, маршрут). */
  function tripDirV(r) {
    if (r['Напрям']) return String(r['Напрям']);
    const t = board && board.trucks ? board.trucks.map(x => x.trip).find(q => q && String(q.id) === String(r['Рейс ID'] || '')) : null;
    return t && t.dir && t.dir.v ? t.dir.v : '';
  }
  function trLater(r) {
    const rows = (current && current.rows) || [], t = trToday(), a = String(r['Авто ID'] || ''), l = trDay(r['Дата завантаження']);
    if (!trLater.m || trLater.k !== rows) { trLater.k = rows; trLater.m = {}; rows.forEach(x => { const d = trDay(x['Дата завантаження']); const k = String(x['Авто ID'] || ''); if (d && d <= t && (!trLater.m[k] || d > trLater.m[k])) trLater.m[k] = d; }); }
    const bt = board && board.trucks && board.trucks.find(x => x.id === a);   // фінальна перевірка 01.12: Дошка тримає цей рейс поточним — він не закінчений
    if (bt && bt.trip && String(bt.trip.id) === String(r['Рейс ID'] || '')) return false;
    return !!(a && l && trLater.m[a] && trLater.m[a] > l && trLater.m[a] < t);   // наступний рейс має початися раніше за сьогодні, а не бути запланованим на сьогодні
  }
  /** Межі «без дати розвантаження» — з сервера (BOARD у Board.js), щоб «Рейси» й Дошка не розходились; число в дужках — лише запас для старого сервера. */
  const trRule = (k, d) => current && current.rules && current.rules[k] > 0 ? current.rules[k] : d;
  function trState(r) {
    const u = trDay(r['Дата розвантаження']), l = trDay(r['Дата завантаження']), t = trToday();
    if (r['Отримано клієнтом']) return ['ok', 'документи отримано'];
    if (r['Пакет надіслано']) return ['neu', 'документи надіслано'];
    if (r['Акт і рахунок готові']) return ['neu', 'акт і рахунок готові'];
    if (r['Передано в бухгалтерію']) return ['neu', 'у бухгалтерії'];
    if (u && u <= t) return u >= PACK_FROM ? ['warn', 'розвантажено — передати'] : ['neu', 'розвантажено'];   // передача в бухгалтерію — з 28.11; давніші — просто «розвантажено»
    if (l && !u && trEnded(r)) return ['neu', 'розвантажено (дату не внесено)'];   // v57.1 (аналітик 01.12): на Дошці в машини вже пізніший рейс
    if (l && !u && l < isoDay(new Date(Date.now() - trRule('activeNoUnload', 21) * 864e5))) return ['neu', 'без дати розвантаження'];   // межа — з сервера (BOARD.ACTIVE_NO_UNLOAD), як на Дошці
    const bq = l && !u && l <= t && board && board.trucks ? board.trucks.find(x => String(x.id) === String(r['Авто ID'] || '')) : null;   // фінальна перевірка 01.12: одне правило з Дошкою
    if (bq && bq.trip && String(bq.trip.id) !== String(r['Рейс ID'] || '') && bq.trip.load && l > bq.trip.load) return ['plan', 'наступний — водій ще на ' + String(bq.trip.id).split('-').pop()];   // і всі пізніші за поточний рейс Дошки
    if (l && !u && l <= t && trLater(r)) return ['neu', 'закінчено · немає дати розвантаження'];   // 01.12 (аналітик): у машини вже завантажено пізніший рейс
    if (l && !u && l <= t) { const dom = /україн|внутр|переїзд|контейнер/i.test(String(r['Перехід'] || '') + ' ' + String(r['Тип'] || '')), age = (new Date(t) - new Date(l)) / 864e5;
      if (age > (dom ? trRule('checkDom', 3) : trRule('checkIntl', 10))) return ['warn', 'перевірте, чи закінчено'];   // по Україні — понад 3 дні, міжнародний — понад 10
    }
    if (l && l <= t) return ['go', 'в рейсі'];
    return ['plan', 'заплановано'];
  }
  /** Строк оплати. «Очікувана оплата» з роком < 2020 — це відстрочка, записана як дата (бот): строк = розвантаження + відстрочка, «≈». */
  function trDue(r) {
    const raw = trDay(r['Очікувана оплата']), u = trDay(r['Дата розвантаження']);
    if (raw && raw >= '2020') return { due: raw, est: false };
    let n = +String(r['Відстрочка, днів'] || '').replace(',', '.');
    if (!(n > 0) && raw && raw < '1901') n = Math.round((new Date(raw + 'T00:00:00') - new Date('1899-12-30T00:00:00')) / 864e5);
    if (u && n > 0 && n < 200) { const d = new Date(u + 'T00:00:00'); d.setDate(d.getDate() + n); return { due: isoDay(d), est: true }; }
    return { due: '', est: false, odd: !!raw };
  }
  function trPay(r) {
    if (r['Оплачено']) return ['ok', 'оплачено'];
    if (/^гот/i.test(String(r['Оплата'] || ''))) return ['neu', 'готівка'];
    const SP = current && current.pay;   // правило 1 (08.12): строк і прострочка — із сервера (debtTrip_), як у «Боржниках» і на головних
    const D = SP ? (SP[String(r['Рейс ID'] || '')] ? { due: SP[String(r['Рейс ID'])].due, est: SP[String(r['Рейс ID'])].est } : { due: '' }) : trDue(r); if (!D.due) return ['', ''];
    const d = SP ? SP[String(r['Рейс ID'])].late : Math.round((new Date(trToday() + 'T00:00:00') - new Date(D.due + 'T00:00:00')) / 864e5);
    return d > 0 ? ['bad', d + ' дн прострочки'] : ['neu', 'оплата до ' + (D.est ? '≈ ' : '') + dd(D.due)];   // без BAS — «не відмічено», а не «прострочено» (аналітик 01.12)
  }
  /** Етап пакета документів після розвантаження — як packStage_ на сервері (Pack.js). */
  function trPack(r) {
    const v = k => String(r[k] || '').trim(), day = x => String(x || '').slice(0, 10), age = x => x ? Math.round((new Date(trToday() + 'T00:00:00') - new Date(day(x) + 'T00:00:00')) / 864e5) : 0;
    if (v('Отримано клієнтом')) return { step: 'got', label: 'Клієнт отримав документи', lvl: '', since: day(v('Отримано клієнтом')) };
    if (v('Пакет надіслано')) return { step: 'sent', label: 'Надіслано клієнту' + (v('ТТН НП') ? ' · ТТН ' + v('ТТН НП') + (/авто/.test(v('Спосіб надсилання')) ? ' (знайдено автоматично)' : '') : v('Спосіб надсилання') ? ' · ' + v('Спосіб надсилання') : ''), lvl: '', since: day(v('Пакет надіслано')), np: v('Статус ТТН') };
    if (v('На перевірці в клієнта')) return { step: 'review', label: 'На перевірці в клієнта', lvl: age(v('На перевірці в клієнта')) > 3 ? 'warn' : '', since: day(v('На перевірці в клієнта')) };
    if (v('Акт і рахунок готові')) { const a = age(v('Акт і рахунок готові')); return { step: 'docs', label: 'Акт і рахунок готові — зібрати й надіслати', lvl: a > 5 ? 'bad' : 'warn', since: day(v('Акт і рахунок готові')) }; }
    if (v('Передано в бухгалтерію')) { const a = age(v('Передано в бухгалтерію')); return { step: 'handed', label: 'У бухгалтерії — акт і рахунок', lvl: a > 1 ? 'warn' : '', since: day(v('Передано в бухгалтерію')) }; }
    return { step: '', label: '', lvl: '', since: '' };
  }
  /** Рейс вніс бот «Заявки → рейси» (у коментарі — текст заявки). */
  const trBot = r => /Причіп у заявці|Заявка №|Договір-заявка/i.test(String(r['Коментар оплати'] || '') + ' ' + String(r['Примітки'] || ''));
  /** Коротка назва клієнта: без «ФОП/ТОВ», ІПН і ЄДРПОУ; ПІБ → «Прізвище І. Б.». */
  function trCl(c) {
    let x = String(c || '').replace(/,?\s*(ІПН|ЄДРПОУ|ЕДРПОУ)\s*\d+/gi, '').replace(/^(Фізична особа[- ]?підприємець|ФОП|ТОВ|ТзОВ|ПП|Товариство з обмеженою відповідальністю)\s*/i, '').replace(/[«»"]/g, '').trim();
    const m = x.match(/^([А-ЯІЇЄҐ][а-яіїєґ'’]+)\s+([А-ЯІЇЄҐ])[а-яіїєґ'’]+\s+([А-ЯІЇЄҐ])[а-яіїєґ'’]+$/); if (m) x = m[1] + ' ' + m[2] + '. ' + m[3] + '.';
    return x || String(c || '');
  }
  /** Закінчився без дати: на Дошці в цієї машини вже інший рейс, завантажений пізніше. */
  function trEnded(r) {
    if (!board || !board.trucks) return false;
    const id = String(r['Рейс ID'] || ''), x = board.trucks.find(y => String(y.id) === String(r['Авто ID'] || ''));
    if (!x || !x.trip || x.trip.id === id || (x.next && x.next.id === id)) return false;
    const l = trDay(r['Дата завантаження']); return !!(l && x.trip.load && x.trip.load > l);
  }
  function trRowHtml(r, sub) {
    const st = trState(r), pay = trPay(r), l = trDay(r['Дата завантаження']), u = trDay(r['Дата розвантаження']), id = String(r['Рейс ID'] || '');
    const fr = r['Фрахт'] !== '' && r['Фрахт'] != null ? money(r['Фрахт']) + ' ' + esc(CUR_S[r['Валюта']] || r['Валюта'] || '') : '';
    return '<div class="tr2' + (sub ? ' sub' : '') + '" data-trid="' + esc(id) + '" role="row" tabindex="0"><span class="c-m">' + mPlate(String(r['Авто ID'] || '—')) + '<small>' + esc(r['Водій (як записано)'] || '') + '</small></span>' +
      '<span class="c-r"><b>' + esc(r['Звідки'] || '?') + ' → ' + esc(r['Куди'] || '?') + '</b><small>' + esc(String(r['Клієнт (як записано)'] || '').split(',')[0]) + ' · <span class="muted">' + esc(id) + '</span></small></span>' +
      '<span class="c-d">' + (trDd(l) || '—') + ' → ' + (u ? trDd(u) : '<span class="muted">—</span>') + '<small>' + esc(r['Тип'] || '') + '</small></span>' +
      '<span class="c-s"><span class="tst ' + st[0] + '">' + st[1] + '</span>' + (pay[1] ? '<small class="tpay ' + pay[0] + '">' + pay[1] + '</small>' : '') + '</span>' +
      '<span class="c-f tnum">' + fr + '</span>' +
      '<span class="c-a"><button type="button" class="btn small" data-tfold="' + esc(id) + '" title="Папка з документами рейсу на Диску">📁 Папка</button>' + (canTrip() && !me.viewAs ? '<button type="button" class="btn small" data-trrep="' + esc(id) + '" title="Новий рейс з тими самими клієнтом, маршрутом і умовами">Повторити</button>' : '') + '</span></div>';
  }
  /* ── v57.1 · коло 1 (власниця 01.12): «Рейси» — історія й загальна картина. Угорі лише те, що чекає дії логіста;
       нижче всі рейси від нових до давніх, кнопки машин — як аркуші «Маршрутів», колонки в порядку аркуша. ── */
  let trTruck = store.get('trTruck') || '', trYear = store.get('trYear') || '', trMore = 0, trTabsAll = true, trUnpaid = false;
  const trAge = x => x ? Math.round((new Date(trToday() + 'T00:00:00') - new Date(String(x).slice(0, 10) + 'T00:00:00')) / 864e5) : 0;
  const trFr = r => r['Фрахт'] !== '' && r['Фрахт'] != null ? money(r['Фрахт']) + ' ' + esc(CUR_S[r['Валюта']] || r['Валюта'] || '') : '';
  /** Що чекає дії логіста: пакет документів, «після бота», фрахт, RMPD. Один пункт на рейс — найважливіший. */
  function trNeed(all) {
    const t = trToday(), from = isoDay(new Date(Date.now() - 120 * 864e5)), out = {};
    const put = (r, o) => { const id = String(r['Рейс ID']); if (!out[id] || (o.o || 0) < (out[id].o || 0)) out[id] = Object.assign({ r }, o); };
    const B = {}; if (board && board.trucks) board.trucks.forEach(x => [x.trip, x.next].forEach((y, i) => { if (y && y.id) B[y.id] = { y, cur: i === 0 }; }));
    all.forEach(r => {
      const l = trDay(r['Дата завантаження']), u = trDay(r['Дата розвантаження']), id = String(r['Рейс ID']); if (!l || l < from) return;
      const P = trPack(r), ended = u && u <= t;
      if (!P.step && ended && u >= PACK_FROM) put(r, { o: 0, lv: trAge(u) >= 3 ? 'bad' : 'warn', st: 'Передати в бухгалтерію', tx: 'розвантажено ' + dd(u) + (trAge(u) ? ' · ' + trAge(u) + ' дн тому' : ' сьогодні'), act: 'hand' });
      else if (P.step === 'docs') put(r, { o: 1, lv: P.lvl, st: 'Акт готовий', tx: 'зібрати пакет і надіслати' + (trAge(P.since) ? ' · готовий ' + trAge(P.since) + ' дн тому' : '') });
      else if (P.step === 'review' && P.lvl) put(r, { o: 2, lv: 'warn', st: 'У клієнта на перевірці', tx: trAge(P.since) + ' дн — нагадати' });
      else if (P.step === 'sent' && trAge(P.since) > 7 && !/отриман/i.test(P.np || '')) put(r, { o: 2, lv: 'warn', st: 'Пакет у дорозі', tx: P.label.replace('Надіслано клієнту · ', '') + ' · ' + trAge(P.since) + ' дн' });
      else if (P.step === 'got') { const p = trPay(r); if (p[0] === 'bad') put(r, { o: 3, lv: 'bad', st: 'Оплата', tx: p[1] }); }
      const b = B[id];
      if (b && !trFr(r) && !(b.y.freight)) put(r, { o: 5, lv: 'warn', st: 'Фрахт не вказано', tx: b.cur ? 'рейс уже йде' : 'наступний рейс' });
      const ret = trDay(r['Повернути до']); if (ret && !r['Повернення порожнього'] && ret <= isoDay(new Date(Date.now() + 864e5))) put(r, { o: 4, lv: ret < t ? 'bad' : 'warn', st: 'Повернути контейнер', tx: 'до ' + dd(ret) + (r['Контейнер'] ? ' · ' + String(r['Контейнер']) : '') });
      if (!String(r['Кругорейс ID'] || '').trim() && /імп/i.test(tripDirV(r)) && ((d0) => d0 > 7 && d0 <= 45)((new Date(trToday()) - new Date(trDay(r['Дата завантаження']))) / 864e5)) put(r, { o: 6, lv: 'warn', st: 'Кругорейс не вказано', tx: 'імпорт чекає експорт понад 7 дн — внесіть експорт або вкажіть номер' });   // аналітик 01.12
      if (trState(r)[1] === 'перевірте, чи закінчено' && (new Date(trToday()) - new Date(trDay(r['Дата завантаження']))) / 864e5 > trRule('noUnloadWarn', 14) && !trEnded(r)) put(r, { o: 5, lv: 'warn', st: 'Немає дати розвантаження', tx: 'понад ' + trRule('noUnloadWarn', 14) + ' дн — рейс закінчено?' });   // фінальна перевірка 01.12: як на Дошці (понад 14 днів)
      if (trState(r)[1].indexOf('закінчено') === 0) put(r, { o: 4, lv: 'warn', st: 'Поставте дату розвантаження', tx: 'у машини вже наступний рейс' });   // 01.12 (критик, тест-логіст)
      // 01.12 (власниця + критик): дата під сумнівом — проблема даних, не дія логіста: окрема група «Дати під сумнівом» унизу й таблиця «Проблеми з даними»
    });
    const w = { bad: 0, warn: 1, '': 2 };
    return Object.values(out).sort((a, b) => ((a.o || 0) - (b.o || 0)) || (w[a.lv] - w[b.lv]) || String(trDay(a.r['Дата розвантаження']) || trDay(a.r['Дата завантаження'])).localeCompare(String(trDay(b.r['Дата розвантаження']) || trDay(b.r['Дата завантаження']))));
  }
  function trNeedRow(o) {
    const r = o.r, id = String(r['Рейс ID']), l = trDay(r['Дата завантаження']), u = trDay(r['Дата розвантаження']), fr = trFr(r);
    return '<div class="tn" data-trid="' + esc(id) + '" role="row" tabindex="0"><span class="c-m">' + mPlate(String(r['Авто ID'] || '—')) + '<small>' + esc(r['Водій (як записано)'] || '') + '</small></span>' +
      '<span class="c-r"><b>' + esc(r['Звідки'] || '?') + ' → ' + esc(r['Куди'] || '?') + '</b><small>' + esc(trCl(r['Клієнт (як записано)'])) + ' · ' + esc(id) + (trBot(r) ? ' · <span class="tn-bot">вніс бот</span>' : '') + '</small></span>' +
      '<span class="c-d tnum">' + (trDd(l) || '—') + ' → ' + (u ? trDd(u) : '—') + '</span>' +
      '<span class="c-s"><span class="tst ' + (o.lv || 'neu') + '">' + esc(o.st) + '</span><small class="tpay ' + (o.lv || '') + '">' + esc(o.tx) + '</small></span>' +
      '<span class="c-f tnum">' + (fr || '<span class="tn-nof">фрахт не вказано</span>') + '</span>' +
      '<span class="c-a">' + (o.act === 'hand' && canTrip() && !me.viewAs ? '<button type="button" class="btn small primary" data-trhand="' + esc(id) + '">Передати</button>' : '') + '<span class="chev" aria-hidden="true">›</span></span></div>';
  }
  const TR_MON = ['січень', 'лютий', 'березень', 'квітень', 'травень', 'червень', 'липень', 'серпень', 'вересень', 'жовтень', 'листопад', 'грудень'];
  /** Рядок історії — колонки в порядку аркуша «Маршрутів»: № · Звідки · Завант. · Фрахт · Клієнт · Куди · [Вантаж · Перехід] · Розвант. · Стан · оплата. */
  /** Дата під сумнівом: завантаження далі ніж через 30 днів або розвантаження раніше завантаження. */
  const trOdd = r => { const l = trDay(r['Дата завантаження']), u = trDay(r['Дата розвантаження']); return l && (l > isoDay(new Date(Date.now() + 30 * 864e5)) || (u && u < l)) ? 1 : 0; };
  const trMk = r => trOdd(r) ? '~' : (trDay(r['Дата завантаження']) || '').slice(0, 7);
  const trMl = m => m === '~' ? 'Дати під сумнівом — перевірте' : m ? cap(TR_MON[+m.slice(5, 7) - 1]) + ' ' + m.slice(0, 4) : 'Без дати';
  /** 01.12 (власниця): активні рейси (заплановано, в рейсі) — чітко виділені, щоб логіст бачив, що вони актуальні й поки не потребують дій. */
  const trAct = st => st[0] === 'go' || st[0] === 'plan';
  function trHistRow(r, one, sub) {
    const id = String(r['Рейс ID']), l = trDay(r['Дата завантаження']), u = trDay(r['Дата розвантаження']), p = trPay(r), st = trState(r), P = trPack(r);
    const doc = P.step === 'got' ? 'документи отримано' : P.step === 'sent' ? 'пакет надіслано' : P.step === 'docs' ? 'акт готовий' : P.step === 'review' ? 'у клієнта на перевірці' : P.step === 'handed' ? 'у бухгалтерії' : st[1];
    const odd = l && (l > isoDay(new Date(Date.now() + 30 * 864e5)) || (u && u < l));
    const typ = /переїзд|україні|контейнер/i.test(String(r['Перехід'] || '') + ' ' + String(r['Тип'] || '')) ? (/контейнер/i.test(String(r['Перехід'] || '') + String(r['Тип'] || '')) ? 'контейнер' : /переїзд/i.test(String(r['Перехід'] || '')) ? 'переїзд' : 'по Україні') : String(r['Перехід'] || '').slice(0, 22);
    return '<tr class="' + (sub ? 'tt-sub ' : '') + (trAct(st) ? 'tt-act tt-' + st[0] + ' ' : '') + '" data-trid="' + esc(id) + '" tabindex="0">' + (one ? '' : '<td class="tt-m">' + mPlate(String(r['Авто ID'] || '—')) + '<small>' + esc(cap(String(r['Водій (як записано)'] || '').toLowerCase())) + '</small></td>') +
      '<td class="tt-n tnum">' + esc(r['Номер'] || id.split('-').pop()) + '</td><td class="tt-e">' + esc(r['Звідки'] || '') + '</td><td class="tnum">' + (l ? trDd(l) : esc(String(r['Дата завантаження'] || ''))) + (odd ? '<small class="tpay warn">перевірте дату</small>' : '') + '</td>' +
      '<td class="tt-f tnum">' + (trFr(r) || '<span class="muted">—</span>') + '</td><td class="tt-e">' + esc(trCl(r['Клієнт (як записано)'])) + (trBot(r) ? ' <span class="tn-bot" title="Рейс записав бот «Заявки → рейси»">бот</span>' : '') + '</td>' +
      '<td class="tt-e">' + esc(r['Куди'] || '') + '</td>' + (one ? '<td class="tt-e muted">' + esc(String(r['Вантаж'] || '').slice(0, 40)) + '</td><td class="muted tt-x">' + esc(typ) + '</td>' : '') +
      '<td class="tnum">' + (u ? trDd(u) : '<span class="muted">—</span>') + '</td><td class="tt-s">' + (trAct(st) ? '<span class="tt-stp ' + st[0] + '">' + esc(st[1]) + '</span>' : st[0] === 'warn' || /^закінчено/.test(st[1]) ? '<span class="tt-stp chk">' + esc(/^закінчено/.test(st[1]) ? 'закінчено · без дати' : st[1]) + '</span>' : '<span>' + esc(doc) + '</span>') + (p[1] ? '<small class="tpay ' + p[0] + '">' + esc(p[1]) + '</small>' : '') + '</td></tr>';
  }
  /** Телефон: той самий рейс карткою — знак, маршрут, дати, стан, фрахт. */
  function trHistCard(r) {
    const id = String(r['Рейс ID']), l = trDay(r['Дата завантаження']), u = trDay(r['Дата розвантаження']), p = trPay(r), P = trPack(r), st = trState(r);
    const doc = P.step === 'got' ? 'документи отримано' : P.step === 'sent' ? 'пакет надіслано' : P.step === 'docs' ? 'акт готовий' : P.step === 'handed' ? 'у бухгалтерії' : st[1];
    return '<div class="tc' + (trAct(st) ? ' tt-act tt-' + st[0] : '') + '" data-trid="' + esc(id) + '" tabindex="0"><div class="tc1">' + mPlate(String(r['Авто ID'] || '—')) + '<b>' + esc(r['Звідки'] || '?') + ' → ' + esc(r['Куди'] || '?') + '</b></div>' +
      '<div class="tc2"><span>' + (trDd(l) || '—') + ' → ' + (u ? trDd(u) : '—') + ' · ' + esc(trCl(r['Клієнт (як записано)'])) + '</span><b class="tnum">' + (trFr(r) || '—') + '</b></div>' +
      '<div class="tc3">' + (trAct(st) ? '<span class="tt-stp ' + st[0] + '">' + esc(st[1]) + '</span>' : '<span>' + esc(doc) + '</span>') + (p[1] ? '<span class="tpay ' + p[0] + '">' + esc(p[1]) + '</span>' : '') + '</div></div>';
  }
  function renderTrips2() {
    const q = $('search').value.trim().toLowerCase(), all = current.rows.filter(r => r['Рейс ID']);
    const yearOf = r => (trDay(r['Дата завантаження']) || trDay(r['Дата розвантаження']) || '').slice(0, 4);
    const years = [...new Set(all.map(yearOf).filter(y => y >= '2020'))].sort().reverse(), Y = years.indexOf(trYear) >= 0 ? trYear : years[0] || '';
    const inY = all.filter(r => yearOf(r) === Y), trucks = [...new Set(all.map(r => String(r['Авто ID'] || '')).filter(x => /^\d{3,4}$/.test(x)))].sort();
    if (trTruck && trucks.indexOf(trTruck) < 0) trTruck = '';
    let rows = q ? all.filter(r => [r['Рейс ID'], r['Авто ID'], r['Звідки'], r['Куди'], r['Клієнт (як записано)'], r['Водій (як записано)'], r['Вантаж'], r['ТТН НП']].join(' ').toLowerCase().indexOf(q) >= 0) : inY.filter(r => !trTruck || String(r['Авто ID']) === trTruck);
    if (q && trTruck) rows = rows.filter(r => String(r['Авто ID']) === trTruck);
    if (trUnpaid) rows = rows.filter(r => trPay(r)[0] === 'bad');
    rows.sort((a, b) => (trOdd(a) - trOdd(b)) || String(trDay(b['Дата завантаження']) || '').localeCompare(String(trDay(a['Дата завантаження']) || '')) || ((+b['Номер'] || 0) - (+a['Номер'] || 0)));   // 01.12: рейси з датою під сумнівом — окремо в кінці, не першими
    const need = q ? [] : trNeed(all), nB = need.filter(o => o.lv === 'bad').length;
    $('count').textContent = '';
    let gBtn = $('tGroupBtn'); if (gBtn) gBtn.hidden = true;
    const sub = ''; if ($('viewSub')) { $('viewSub').innerHTML = (Y ? 'Рейсів у ' + Y + ': <b>' + inY.length + '</b> · ' : '') + trucks.length + ' машин'; $('viewSub').hidden = false; }   // 01.12: підрядок — у шапці, над пошуком
    const needH = need.length ? '<h2 class="tt-h">Потребують дії зараз <small>' + need.length + '</small></h2><div class="tn-l" role="table">' + need.map(trNeedRow).join('') + '</div>'
      : q ? '' : '<p class="tt-calm">Зараз нічого не чекає вашої дії: усі розвантажені рейси передані, пакети в роботі.</p>';
    const yrs = years.length > 1 ? '<div class="seg" role="group" aria-label="Рік">' + years.slice(0, 3).map(y => '<button type="button" data-tryear="' + y + '" aria-pressed="' + (y === Y) + '">' + y + '</button>').join('') + '</div>' : '';
    const cnt = t => inY.filter(r => String(r['Авто ID']) === t).length;
    const topT = trucks.slice().sort((a, b) => cnt(b) - cnt(a) || a.localeCompare(b)).slice(0, 8), showT = trTabsAll ? trucks : trucks.filter(t => topT.indexOf(t) >= 0 || t === trTruck), restN = trucks.length - showT.length;
    const tabs = '<div class="tt-tabs" role="group" aria-label="Машина"><button type="button" data-trtk="" aria-pressed="' + !trTruck + '">Усі машини <small>' + inY.length + '</small></button>' + showT.map(t => '<button type="button" data-trtk="' + t + '" aria-pressed="' + (t === trTruck) + '">' + t + ' <small>' + cnt(t) + '</small></button>').join('') +
      (restN > 0 ? '<button type="button" class="tt-more" data-trtall>ще ' + restN + ' ▾</button>' : trTabsAll ? '<button type="button" class="tt-more" data-trtall>згорнути ▴</button>' : '') + '</div>' +
      '<label class="tt-unp"><input type="checkbox" id="trUnp"' + (trUnpaid ? ' checked' : '') + '> лише без відмітки оплати</label>';
    let strip = '';
    if (trTruck) { const x = board && board.trucks && board.trucks.find(y => String(y.id) === trTruck), mine = inY.filter(r => String(r['Авто ID']) === trTruck), m0 = trToday().slice(0, 7);
      const d90 = isoDay(new Date(Date.now() - 90 * 864e5)), nPay = mine.filter(r => trPay(r)[0] === 'bad' && (trDay(r['Дата розвантаження']) || '') >= d90).length, cur = x && x.trip;
      strip = '<div class="tt-strip">' + mPlate(trTruck) + '<span><b>' + esc(x && x.drivers && x.drivers[0] ? x.drivers[0].name : (mine[0] && mine[0]['Водій (як записано)']) || '—') + '</b><small>водій зараз</small></span><span><b>' + mine.length + '</b><small>рейсів у ' + Y + '</small></span>' +
        '<span><b>' + mine.filter(r => (trDay(r['Дата завантаження']) || '').slice(0, 7) === m0).length + '</b><small>цього місяця</small></span><span><b' + (nPay ? ' class="tb"' : '') + '>' + nPay + '</b><small>' + plural(nPay, 'рейс', 'рейси', 'рейсів') + ' без відмітки оплати · 90 дн</small></span>' +
        (cur ? '<span class="tt-cur" data-trid="' + esc(cur.id) + '"><b>' + esc(cur.id) + '</b><small>зараз: ' + esc((cur.from || '?') + ' → ' + (cur.to || '?')) + '</small></span>' : '') + '</div>'; }
    const one = !!trTruck, lim = 400 + trMore;
    const head = '<tr>' + (one ? '' : '<th>Машина</th>') + '<th>№</th><th>Звідки</th><th>Завант.</th><th class="r">Фрахт</th><th>Клієнт</th><th>Куди</th>' + (one ? '<th>Вантаж</th><th>Перехід · тип</th>' : '') + '<th>Розвант.</th><th>Стан · оплата</th></tr>';
    const ncol = one ? 10 : 9, list = rows.slice(0, lim), byM = {};
    list.forEach(r => { const m = trMk(r); (byM[m] = byM[m] || []).push(r); });
    let body = '', curM = null, prevC = null; trHistCard.m = null;
    const grp = {}; if (tGroupOn()) list.forEach(r => { const k = tripGroupKey(r); if (k) (grp[k] = grp[k] || []).push(r); });
    const seen = {};
    list.forEach(r => {
      const m = trMk(r);
      if (m !== curM) { curM = m; const g = byM[m], fr = {}; g.forEach(x => { const v = +String(x['Фрахт'] == null ? '' : x['Фрахт']).replace(/[\s ]/g, '').replace(',', '.'); if (v) { const c = x['Валюта'] || 'UAH'; fr[c] = (fr[c] || 0) + v; } });
        body += '<tr class="tt-mon' + (m === '~' ? ' tt-odd' : '') + '"><td colspan="' + ncol + '">' + trMl(m) + '<small>' + g.length + ' ' + plural(g.length, 'рейс', 'рейси', 'рейсів') + (Object.keys(fr).length ? ' · ' + Object.keys(fr).map(c => money(Math.round(fr[c])) + ' ' + (CUR_S[c] || c)).join(' · ') : '') + (g.filter(x => !trFr(x)).length ? ' · без фрахту ' + g.filter(x => !trFr(x)).length : '') + '</small></td></tr>'; prevC = null; }
      const k = tripGroupKey(r), g = k && grp[k];
      if (g && g.length > 1) { if (seen[k]) return; seen[k] = 1; const ds = [...new Set(g.map(x => trDay(x['Дата завантаження'])))].sort(), sum = {};
        g.forEach(x => { const v = +String(x['Фрахт'] == null ? '' : x['Фрахт']).replace(/[\s ]/g, '').replace(',', '.'); if (v) { const c = x['Валюта'] || 'UAH'; sum[c] = (sum[c] || 0) + v; } });
        body += '<tr class="tt-grp' + (tOpen[k] ? ' open' : '') + '" data-trg="' + esc(k) + '" tabindex="0"><td colspan="' + ncol + '"><span class="garr">' + (tOpen[k] ? '▾' : '▸') + '</span> ' + (one ? '' : mPlate(String(r['Авто ID'])) + ' ') + '<b>' + g.length + ' однакові · ' + esc(r['Звідки'] || '') + ' → ' + esc(r['Куди'] || '') + '</b> · ' + esc(trCl(r['Клієнт (як записано)'])) + ' · ' + esc(r['Тип'] || '') + ' · <span class="muted">' + ds.map(d => d.slice(8, 10)).join(' · ') + '.' + ds[0].slice(5, 7) + '</span>' + (Object.keys(sum).length ? ' · <b>' + Object.keys(sum).map(c => money(Math.round(sum[c])) + ' ' + (CUR_S[c] || c)).join(' + ') + '</b>' : '') + '</td></tr>';
        if (tOpen[k]) g.slice().sort((a, b) => String(trDay(a['Дата завантаження'])).localeCompare(String(trDay(b['Дата завантаження'])))).forEach(x => { body += trHistRow(x, one, true); });
        return; }
      const c = one && r['Кругорейс ID'] ? String(r['Кругорейс ID']) : null;
      body += c && prevC && c !== prevC ? trHistRow(r, one).replace('<tr class="', '<tr class="tt-rnd ') : trHistRow(r, one); if (c) prevC = c;
    });
    const histH = '<h2 class="tt-h">' + (q ? 'Знайдено ' + rows.length : 'Усі рейси — від нових до давніх') + '</h2><div class="tt-bar">' + yrs + tabs + '</div>' + strip +
      (list.length ? '<div class="tc-l">' + list.map(r => { const m = trMk(r); const hd = m !== trHistCard.m ? (trHistCard.m = m, '<h3 class="tc-m">' + trMl(m) + ' <small>' + (byM[m] || []).length + '</small></h3>') : ''; return hd + trHistCard(r); }).join('') + '</div>' + '<div class="tt-wrap"><table class="tt' + (one ? ' one' : '') + '"><thead>' + head + '</thead><tbody>' + body + '</tbody></table></div>' + (rows.length > lim ? '<p><button type="button" class="btn" data-trmore>Показати ще ' + Math.min(400, rows.length - lim) + '</button></p>' : '')
        : '<p class="hcalm">' + (q ? 'Нічого не знайдено — спробуйте номер машини, місто, клієнта чи ТТН' : 'Рейсів немає') + '</p>') +
      '<p class="tt-foot muted small"><label><input type="checkbox" id="trGrp"' + (tGroupOn() ? ' checked' : '') + '> однакові рейси по Україні й контейнеровоз — одним рядком</label> · <button type="button" class="linkbtn" id="trTable">усі колонки таблицею</button></p>';
    const payNote = /дн прострочки/.test(needH + histH) ? '<p class="muted small tt-paynote">«дн прострочки»: оплату відмічають вручну — звіряйте з банком.</p>' : '';   // 2-ге коло: один раз на сторінці
    $('trips2').innerHTML = sub + needH + histH + payNote;
    $('view').classList.add('trv'); $('search').placeholder = 'Клієнт, місто, № рейсу, ТТН';
  }
  $('trips2') && $('trips2').addEventListener('click', async e => {
    if (e.target.closest('#trTable')) { store.set('tView', 'table'); return renderTable(); }
    const y = e.target.closest('[data-tryear]'); if (y) { trYear = y.dataset.tryear; store.set('trYear', trYear); trMore = 0; return renderTrips2(); }
    const tk = e.target.closest('[data-trtk]'); if (tk) { trTruck = tk.dataset.trtk; store.set('trTruck', trTruck); trMore = 0; return renderTrips2(); }
    if (e.target.closest('[data-trmore]')) { trMore += 400; return renderTrips2(); }
    if (e.target.closest('[data-trtall]')) { trTabsAll = !trTabsAll; return renderTrips2(); }
    const h = e.target.closest('[data-trhand]'); if (h) { e.stopPropagation(); const id = h.dataset.trhand, now = new Date().toISOString();
      busy(true); try { await api('save', { sheet: 'Рейси', row: { 'Рейс ID': id, 'Передано в бухгалтерію': now, 'Передав у бухгалтерію': me.name } }); const r = current.rows.find(x => String(x['Рейс ID']) === id); if (r) { r['Передано в бухгалтерію'] = now; r['Передав у бухгалтерію'] = me.name; } toast('✔ Рейс ' + esc(id) + ' передано в бухгалтерію'); board = null; try { store.set('boardCache', ''); } catch (er) {} renderTrips2(); }
      catch (er) { toast(esc(er.message), 'err'); } finally { busy(false); } return; }
    const g = e.target.closest('[data-trg]'); if (g) { tOpen[g.dataset.trg] = !tOpen[g.dataset.trg]; return renderTrips2(); }
    const row = e.target.closest('[data-trid]'); if (row) openTrip(row.dataset.trid, 'view');
  });
  $('trips2') && $('trips2').addEventListener('change', e => { if (e.target.id === 'trGrp') { store.set('tGroup', e.target.checked ? '1' : '0'); renderTrips2(); } if (e.target.id === 'trUnp') { trUnpaid = e.target.checked; renderTrips2(); } });
  $('trips2') && $('trips2').addEventListener('keydown', e => { const r = e.target.closest('[data-trid],[data-trg]'); if (r && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); r.click(); } });
  function renderTable() {
    const t2 = current && current.sheet === 'Рейси' && store.get('tView') !== 'table';
    if ($('trips2')) { $('trips2').hidden = !t2; $('tableWrap').hidden = t2; }
    if (!t2) { $('view').classList.remove('trv'); $('search').placeholder = 'Пошук…'; }
    if (t2) return renderTrips2();
    if (current && current.sheet === 'Рейси' && !$('trBack')) { const b = document.createElement('button'); b.id = 'trBack'; b.className = 'linkbtn'; b.textContent = '← звичний вигляд «Рейсів»'; b.onclick = () => { store.set('tView', ''); renderTable(); }; $('count').after(b); }
    if ($('trBack')) $('trBack').hidden = !(current && current.sheet === 'Рейси');
    const q = $('search').value.trim().toLowerCase();
    const cols = current.columns;
    // нові записи зверху: у базі вони додаються в кінець
    let rows = current.rows.slice().reverse();
    if (q) rows = rows.filter(r => cols.some(c => fmt(r[c]).toLowerCase().includes(q)));
    $('count').textContent = rows.length + ' записів' + (rows.length > 300 ? ' (показано 300 — уточніть пошук)' : '');
    if (current.sheet === 'Заявки' && canTrip()) $('count').textContent += ' · натисніть заявку без рейсу, щоб створити рейс';
    const t = $('table'); t.innerHTML = '';
    const hr = t.createTHead().insertRow(); cols.forEach(c => { const th = document.createElement('th'); th.textContent = c; hr.appendChild(th); });
    const tb = t.createTBody();
    const isTrips = current.title && current.sheet === 'Рейси', isOrders = current.sheet === 'Заявки';
    // ADR-080: однакові рейси по Україні / контейнеровоз — одним рядком (машина + клієнт + маршрут + тип + тиждень)
    let gBtn = $('tGroupBtn');
    if (!gBtn) { gBtn = document.createElement('button'); gBtn.id = 'tGroupBtn'; gBtn.className = 'chip'; $('count').after(gBtn); gBtn.onclick = () => { store.set('tGroup', tGroupOn() ? '0' : '1'); renderTable(); }; }
    gBtn.hidden = current.sheet !== 'Рейси'; gBtn.setAttribute('aria-pressed', String(tGroupOn())); gBtn.textContent = 'Групувати однакові (Україна, контейнеровоз)';
    let list = rows.slice(0, 300).map(r => ({ r })), nGrp = 0;
    if (current.sheet === 'Рейси' && tGroupOn()) {
      const by = {}; list.forEach(x => { const k = tripGroupKey(x.r); if (k) (by[k] = by[k] || []).push(x.r); });
      const seen = {}; const out = [];
      list.forEach(x => { const k = tripGroupKey(x.r), g = k && by[k];
        if (!g || g.length < 2) { out.push(x); return; }
        if (seen[k]) return; seen[k] = 1; nGrp++;
        out.push({ g, k }); if (tOpen[k]) g.slice().sort((a, b) => String(a['Дата завантаження']).localeCompare(String(b['Дата завантаження']))).forEach(r => out.push({ r, sub: true })); });
      list = out;
    }
    if (nGrp) $('count').textContent += ' · згруповано ' + nGrp;
    list.forEach(({ r, g, k, sub }) => {
      if (g) { const tr = tb.insertRow(); tr.className = 'grow brow' + (tOpen[k] ? ' open' : ''); const td = tr.insertCell(); td.colSpan = cols.length; td.innerHTML = tripGroupHtml(g, k, cols); tr.title = 'Показати всі рейси групи'; tr.onclick = () => { tOpen[k] = !tOpen[k]; renderTable(); }; return; }
      const tr = tb.insertRow(); if (sub) tr.classList.add('gsub'); cols.forEach(c => { tr.insertCell().textContent = fmt(r[c]); });
      if (isTrips && r['Рейс ID']) { tr.classList.add('brow'); tr.title = 'Відкрити картку рейсу'; tr.onclick = () => openTrip(r['Рейс ID'], 'view'); }
      else if (isOrders && r['Рейс ID']) { tr.className = 'brow'; tr.title = 'Відкрити рейс ' + r['Рейс ID']; tr.onclick = () => openTrip(r['Рейс ID'], 'view'); }
      else if (isOrders && canTrip() && !/відмов/i.test(String(r['Статус'] || ''))) { tr.className = 'brow zrow'; tr.title = 'Створити рейс із цієї заявки'; tr.dataset.zid = r['Заявка ID']; tr.onclick = () => tripForm(null, { order: r }); } });
  }

  /* ── Групи однакових рейсів (ADR-080) ── */
  const tOpen = {};
  const tGroupOn = () => store.get('tGroup') !== '0';
  const REP_T = /^(по україні|контейнеровоз|ставка по україні)$/i;
  function isoWeek(d) { const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); const day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day); const y = t.getUTCFullYear(); return { y, w: Math.ceil(((t - Date.UTC(y, 0, 1)) / 864e5 + 1) / 7) }; }
  function tripGroupKey(r) {
    if (!REP_T.test(String(r['Тип'] || '').trim()) && !/переїзд|ставка по україні|контейнеровоз/i.test(String(r['Перехід'] || ''))) return '';   // коло 1: переїзди по Україні теж групуються
    const ds = tfDate(r['Дата завантаження']); if (!ds) return '';
    const wk = isoWeek(new Date(ds + 'T00:00:00')), n = x => String(x == null ? '' : x).trim().toLowerCase();
    return [n(r['Авто ID']), n(r['Клієнт ID']) || n(r['Клієнт (як записано)']), n(r['Звідки']), n(r['Куди']), n(r['Тип']), wk.y + '-' + wk.w].join('|');
  }
  function tripGroupHtml(g, k, cols) {
    const r0 = g[0], days = g.map(r => tfDate(r['Дата завантаження'])).sort(), d1 = new Date(days[0] + 'T00:00:00'), wk = isoWeek(d1);
    const mon = new Date(d1); mon.setDate(d1.getDate() - ((d1.getDay() + 6) % 7)); const sun = new Date(mon); sun.setDate(mon.getDate() + 6);
    const dm = d => String(d.getDate()).padStart(2, '0') + '.' + String(d.getMonth() + 1).padStart(2, '0');
    let money1 = '';
    if (cols.indexOf('Фрахт') >= 0) { const by = {}; g.forEach(r => { const v = +String(r['Фрахт'] == null ? '' : r['Фрахт']).replace(/[\s\u00a0]/g, '').replace(',', '.'); if (v) { const c = String(r['Валюта'] || ''); by[c] = (by[c] || 0) + v; } });
      money1 = Object.keys(by).map(c => money(Math.round(by[c] * 100) / 100) + '\u00a0' + c).join(' + '); }
    return '<span class="garr" aria-hidden="true">' + (tOpen[k] ? '▾' : '▸') + '</span> <b>' + g.length + ' однакових рейсів</b> · ' + esc(r0['Тип'] || '') + ' · ' + esc(String(r0['Авто ID'] || '')) + ' · ' + esc(r0['Клієнт (як записано)'] || r0['Клієнт ID'] || 'без клієнта') +
      ' · ' + esc([r0['Звідки'], r0['Куди']].filter(Boolean).join(' → ')) + ' <span class="muted">· тиждень ' + wk.w + ' (' + dm(mon) + '–' + dm(sun) + ') · дати: ' + days.map(d => d.slice(8, 10)).join(', ') + '.' + days[0].slice(5, 7) + '</span>' + (money1 ? ' · <b>разом ' + esc(money1) + '</b>' : '');
  }

  /* ── Дошка машин (етап 2, Board.gs) ── */
  let board = null, bFilter = store.get('bFilter') || 'all', bSortCan = !!store.get('bSortCan'), bIds = new Set();   // bIds — машини з числа в шапці головної керівника (k3Board)
  const dd = s => s ? s.slice(8, 10) + '.' + s.slice(5, 7) : '';
  const daysFrom = s => s ? Math.round((new Date(new Date().toDateString()) - new Date(s + 'T00:00:00')) / 864e5) : 0;
  // Проблеми й стани на дошці — лінійна іконка + слово (дизайн-система §5, правила доступності §5). Текст проблеми — з сервера, повністю.
  const PROB = { doc: 'M14 3H6a1 1 0 00-1 1v16a1 1 0 001 1h12a1 1 0 001-1V8zM14 3v5h5M9 13h6M9 17h4', tir: 'M4 21V4M4 4h11l-2 4 2 4H4',
    gps: 'M12 21s-7-6.2-7-11a7 7 0 0114 0c0 4.8-7 11-7 11zM12 12a2 2 0 100-4 2 2 0 000 4z', trip: 'M12 7v5l3 2M21 12a9 9 0 11-18 0 9 9 0 0118 0z',
    debt: 'M4 10h12M4 14h9M19 6a7.7 7.7 0 00-5.2-2A7.9 7.9 0 006 12c0 4.4 3.5 8 7.8 8 2 0 3.8-.8 5.2-2', drv: 'M12 4l9 16H3zM12 10v4M12 17h.01' };
  const flag = (k, text, urgent, old) => '<span class="flag ' + ((k === 'doc' || k === 'tir') && !/прострочено/.test(text || '') ? (urgent ? 's' : 'q') : urgent ? 'b' : 'w') + (old ? ' o' : '') + '">'   /* 08.12: строк документа — прострочено червоне, ≤15 бурштин, далі тихо */ + svgI(PROB[k] || PROB.drv) + '<span>' + (urgent ? '<span class="sr">Терміново: </span>' : '') + esc(text) + '</span></span>';
  const ST_GRP = { 'на завантаженні': 'go', 'завантажено': 'go', 'на розвантаженні': 'go', 'замитнення': 'wait', 'на кордоні': 'wait', 'кордон пройдено': 'wait', 'розмитнення': 'wait', 'розвантажено': 'ok' };
  const ST_ICO = { go: 'M3 16V7a1 1 0 011-1h10v10M14 9h4l3 3v4h-7M6.5 18.5a1.5 1.5 0 100-3 1.5 1.5 0 000 3zm11 0a1.5 1.5 0 100-3 1.5 1.5 0 000 3z', wait: PROB.tir, ok: 'M5 12l5 5L20 7', warn: PROB.trip, plan: 'M21 12a9 9 0 11-18 0 9 9 0 0118 0z' };
  const cap = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : '';
  const badge = (g, t) => '<span class="badge b-' + g + '">' + svgI(ST_ICO[g]) + esc(t) + '</span>';
  /** Стан машини: крок рейсу від водія (x.trip.st) або «В рейсі»; вільна понад 3 дні — «увага». */
  function badgeOf(x) {
    if (x.status === 'trip') { const ev = x.trip.st && x.trip.st.event; return badge(ST_GRP[ev] || 'go', ev ? cap(ev) : 'В рейсі'); }
    if (x.status === 'free') return badge(daysFrom(x.since) > 3 ? 'warn' : 'ok', 'Вільна');
    return badge('plan', 'Немає рейсів');
  }
  /* ── Можливі дублі рейсів (логіст №9, ADR-087): та сама машина, дата завантаження і «Звідки» під різними номерами ── */
  let dups = null, dupsAt = 0;
  async function dupsCheck(force) {
    if (!me || ['адмін', 'керівник', 'логіст'].indexOf(me.role) < 0) return;
    if (!force && Date.now() - dupsAt < 5 * 60000 && dups) return dupsBar();
    try { dups = (await api('dups')).list; dupsAt = Date.now(); dupsBar(); } catch (e) {}
  }
  function dupsBar() {
    const b = $('dupBar'); if (!b) return; b.hidden = !(dups && dups.length);
    if (b.hidden) return;
    b.innerHTML = '<button type="button" class="dupchip" id="dupOpen"><span aria-hidden="true">⚠</span> Можливі дублі рейсів <b>' + dups.length + '</b> <span class="dupgo">›</span></button>';
    $('dupOpen').onclick = dupsOpen;
  }
  function dupsOpen() {
    const w = document.createElement('div'); w.className = 'ask-wrap';
    const body = () => (dups.length ? dups.map((g, i) => '<div class="dupg"><p><b>' + esc(g.truck) + '</b> · завантаження ' + esc(ddmm(g.day)) + ' · ' + esc(g.from) + '</p>' +
      g.trips.map(t => '<a href="#" class="drow" data-dupt="' + esc(t.id) + '"><div class="dmain"><b>' + esc(t.id) + '</b> → ' + esc(t.to || '?') + '<div class="muted small">' + esc([t.driver, t.client, t.freight ? t.freight + ' ' + t.cur : '', t.src].filter(Boolean).join(' · ')) + '</div></div></a>').join('') +
      '<button class="btn small" data-dupok="' + i + '">Не дубль — це різні рейси</button></div>').join('') : '<p class="muted">Дублів немає.</p>');
    w.innerHTML = '<div class="ask tsheet" role="dialog" aria-modal="true"><h2>Можливі дублі рейсів</h2><p class="muted small">Та сама машина, дата завантаження і «Звідки» під різними номерами — найчастіше рейс від бота чи з програми і той самий з «Маршрутів». Відкрийте рейс і виправте в «Маршрутах» (поки вони головні) або позначте «Не дубль». Програма нічого не видаляє сама.</p><div id="dupBody">' + body() + '</div><div class="ask-btns"><button class="btn" data-a="0">Закрити</button></div></div>';
    w.onclick = async e => {
      if (e.target === w || e.target.closest('[data-a="0"]')) { w.remove(); return; }
      const a = e.target.closest('[data-dupt]'); if (a) { e.preventDefault(); w.remove(); openTrip(a.dataset.dupt, 'board'); return; }
      const ok = e.target.closest('[data-dupok]'); if (ok) { const g = dups[+ok.dataset.dupok]; busy(true);
        try { await api('dups.ok', { key: g.key }); dups = dups.filter(x => x !== g); dupsBar(); w.querySelector('#dupBody').innerHTML = body(); (w.querySelector('[data-dupok]') || w.querySelector('[data-a="0"]')).focus(); toast('Позначено: не дубль.'); } catch (er) { toast(esc(er.message), 'err'); } finally { busy(false); } }
    };
    dlgOpener = document.activeElement; document.body.appendChild(w);
  }
  async function openBoard(force) {
    show('board'); const nav = navSeq; if ($('bNewTrip')) $('bNewTrip').hidden = !canTrip();
    dupsCheck(force);
    // одразу — збережена дошка (з позначкою, коли оновлено), свіжа — у фоні
    if (!board) { try { const c = JSON.parse(store.get('boardCache') || 'null'); if (c && c.login === me.login) board = c.b; } catch (e) {} }
    if (board) renderBoard(); else $('bRows').innerHTML = '<tr><td colspan="7" class="muted">Завантажую дошку…</td></tr>';
    $('bRefresh').disabled = true; $('bRefresh').textContent = '↻ Оновлюю…';
    try { const b = await api('board', force ? { force: true } : {}); board = b; rmpdNorm(b); try { store.set('boardCache', JSON.stringify({ login: me.login, b })); } catch (e) {} if (nav === navSeq) renderBoard(); }
    catch (e) { if (!board) $('bRows').innerHTML = '<tr><td colspan="7">' + errBox(e) + '</td></tr>'; else toast(esc(errT(e)), 'err', { label: 'Спробувати ще раз', run: () => openBoard(true) }); }
    finally { $('bRefresh').disabled = false; $('bRefresh').textContent = '↻ Оновити'; }
  }
  function tripText(t) { return t ? esc(t.from || '?') + ' → ' + esc(t.to || '?') : ''; }
  function stateOf(x) {
    if (x.status === 'trip') return { cls: 'st-trip', t: 'в рейсі' + (x.trip.unload ? ' до ' + dd(x.trip.unload) : '') };
    if (x.status === 'free') { const n = daysFrom(x.since); return { cls: n > 3 ? 'st-idle' : 'st-free', t: 'вільна з ' + dd(x.since) + (n > 0 ? ' · ' + n + ' дн' : '') }; }
    return { cls: 'st-none', t: 'немає рейсів' };
  }
  /** Де машина зараз (Freetrack, Track.gs): «📍 Мостиська, UA · їде 53 км/год» / «стоїть з 14:20». */
  function posHtml(id, short) {
    const P = board && board.pos, p = P && P.trucks && P.trucks[id]; if (!p) return '';
    const since = p.since ? (new Date(p.since).toDateString() === new Date().toDateString() ? tkTime(p.since).split(', ').pop() : tkTime(p.since)) : '';
    const what = p.moving ? 'їде' + (p.speed ? ' ' + p.speed + ' км/год' : '') : (since ? 'стоїть з ' + since : esc(p.text || ''));
    const link = 'https://www.google.com/maps?q=' + p.lat + ',' + p.lon;
    return '<div class="pos' + (P.stale ? ' stale' : '') + '"><a href="' + link + '" target="_blank" rel="noopener" title="Відкрити на карті">' + svgI(PROB.gps) + esc(p.place || 'на карті') + '</a> · ' + what +
      (short ? (P.stale ? ' · дані давні' : '') : '<div class="muted small">оновлено ' + tkTime(P.at).split(', ').pop() + (P.stale ? ' — давно: вночі місце не оновлюється' : '') + '</div>') + '</div>';
  }
  /** Час водія (Tacho.gs): з відміток водія, де їх немає — за GPS. Колір — не єдиний носій: є значок і слова. */
  function driveHtml(x) {
    const d = x.drive; if (!d) return '';
    const sm = /сьогодні (.+?) з (\d+)/.exec(d.sub || ''), sub = sm ? 'за кермом ' + (sm[1] === '0 хв' ? '0' : sm[1]) + ' з ' + sm[2] + ' год' : d.sub;   // 2-ге коло: коротко, повний текст — у title
    return '<div class="bdrive tone-' + esc(d.tone) + '"' + (d.sub ? ' title="' + esc(d.sub) + '"' : '') + '><b>' + esc(d.icon) + ' ' + esc(/^немає даних/i.test(d.main || '') ? 'Час водія: немає даних' : d.main) + '</b>' + (sub ? '<small>' + esc(sub) + '</small>' : '') +
      '<small>' + (d.src === 'manual' ? 'за відмітками водія' : d.src === 'mixed' ? 'відмітки водія + GPS' : 'орієнтовно за GPS') + (d.diffs ? ' · розбіжностей з GPS: ' + d.diffs : '') + '</small></div>';
  }
  function gpsText(g) {
    if (!g) return '—';
    if (g.standSince) return 'стоїть з ' + dd(g.standSince);
    return (daysFrom(g.day) <= 1 ? 'вчора' : dd(g.day)) + ' ' + g.km + ' км';
  }
  /* ── Дошка: зведення-фільтри, компактна таблиця «спершу термінове», бокова панель рейсу (етап 2 дизайну, 23.11) ── */
  const bIdle = x => x.status === 'free' && daysFrom(x.since) > 3;
  const bUrg = x => x.problems.some(p => p.urgent);
  const bDrv = x => x.problems.some(p => p.k === 'drv');
  const bNoUnl = x => x.status === 'trip' && x.trip && !x.trip.unload && !x.trip.order;
  const bProbs = x => x.problems.filter(p => p.k !== 'gps');                       // відсутність GPS — не «проблема», її видно в «Де зараз»
  const BF = {
    drv: ['проблема водія', bDrv, 'bad'], urg: ['з терміновим', x => mRow(x).lvl === 'bad', 'bad'], att: ['потребують уваги', x => mRow(x).lvl === 'warn', 'warn'], idle: ['простій > 3 дн', bIdle, 'warn'],   // v56: лічильники — за тими ж трьома рівнями, що в рядках
    trip: ['в рейсі', x => x.status === 'trip'], free: ['вільні', x => x.status === 'free'], all: ['усі', () => true],
    nounl: ['Без дати розвантаження', bNoUnl], addr: ['Без адрес для водія', x => x.problems.some(p => p.k === 'addr')],
    nostep: ['Водій не відмічає кроки', x => x.status === 'trip' && !!x.trip && !x.trip.order && !(x.trip.st && x.trip.st.event)],   // v57.1: у «Спільному»
    can: ['Можуть їхати зараз', x => !!(x.drive && x.drive.canNow && !x.drive.moving)],
    soon: ['Скоро перерва', x => !!(x.drive && (x.drive.tone === 'soon' || x.drive.tone === 'red'))],
    rest: ['Перерва / відпочинок', x => !!(x.drive && x.drive.tone === 'rest' && !x.drive.canNow)],
    ids: ['вибрані', x => bIds.has(x.id)] };   // 08.12: з шапки головної керівника — ті самі машини, що в Конвеєрі
  const BF_TOP = ['urg', 'att', 'trip', 'free', 'all'];
  const bRank = x => x.rank != null ? x.rank : bDrv(x) && bUrg(x) ? 0 : bUrg(x) ? 1 : x.status === 'trip' ? 2 : bIdle(x) ? 3 : x.status === 'free' ? 4 : 5;
  const bStripe = x => bUrg(x) ? 'urg' : bDrv(x) ? 'work' : x.status === 'trip' ? 'trip' : bIdle(x) ? 'idle' : 'free';
  /** Стан машини одним рядком: крапка + слово (колір — не єдиний носій). */
  function bStateHtml(x) {
    if (x.status === 'trip') { const s = x.trip.st; return '<span class="bdot d-trip" aria-hidden="true"></span><b>' + esc(s && s.event ? cap(s.event) : 'В рейсі') + '</b>' + (s && s.at ? ' <span class="muted">' + esc(tkTime(s.at).split(', ').pop()) + '</span>' : ''); }
    if (x.status === 'free') { const n = daysFrom(x.since); return n > 3 ? '<span class="bdot d-idle" aria-hidden="true"></span><b class="tidle">Простій ' + n + ' дн</b>' : '<span class="bdot d-free" aria-hidden="true"></span><b>Вільна</b>' + (x.since ? ' <span class="muted">з ' + dd(x.since) + '</span>' : ''); }
    return '<span class="bdot d-none" aria-hidden="true"></span><span class="muted">Немає рейсів</span>';
  }
  /** Проблеми значками: одна група — один значок з лічильником; повний текст — у title і aria-label. */
  function bIcons(x) {
    const g = {}; bProbs(x).forEach(p => { (g[p.k] = g[p.k] || []).push(p); });
    const NM = { drv: 'водій', doc: 'документи', tir: 'ТІР', trip: 'без дати розвантаження', addr: 'адреси', debt: 'оплата' };
    return Object.keys(g).sort((a, b) => (g[b].some(p => p.urgent) - g[a].some(p => p.urgent)) || (a === 'drv' ? -1 : b === 'drv' ? 1 : 0)).map(k => {
      const l = g[k], u = l.some(p => p.urgent), old = !u && l.every(p => p.old), txt = l.map(p => p.t).join('; ');
      return '<span class="pi ' + (u ? 'pu' : old ? 'po' : 'pw') + '" role="img" title="' + esc(txt) + '" aria-label="' + esc((u ? 'Терміново: ' : '') + (NM[k] || k) + ' — ' + txt) + '">' + svgI(PROB[k] || PROB.drv) + (l.length > 1 ? '<b>' + l.length + '</b>' : '') + '</span>';
    }).join('');
  }
  /** v57.1 (01.12, ідея власниці): відстань до наступної точки рейсу — орієнтовно (сервер: Dist.gs). */
  const bExact = {};   // точні км і прибуття з панелі (dist.exact) — щоб на дошці була та сама цифра
  const etaTxt = iso => { const d = new Date(iso), now = new Date(), days = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5);
    return (days === 0 ? 'сьогодні' : days === 1 ? 'завтра' : ['нд', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'][d.getDay()] + ' ' + String(d.getDate()).padStart(2, '0') + '.' + String(d.getMonth() + 1).padStart(2, '0')) + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  function bDistHtml(x, row) {
    const d = x.dist; if (!d) return '';
    if (d.route) return '<div class="bdist miss">перевірте маршрут — обидва пункти в Україні</div>';
    if (d.off) return '<div class="bdist miss">машина далеко від свого рейсу — чи внесено новий рейс?</div>';
    if (d.check) return '<div class="bdist miss">перевірте етап — машина вже в ' + esc(d.cc) + '</div>';
    const ex = bExact[x.id]; if (ex && ex.key === d.key && ex.km) return '<div class="bdist"><b>' + ex.km.toLocaleString('uk-UA') + ' км</b> до ' + esc(d.to) + (d.name ? ' · ' + esc(d.name) : '') + (ex.eta ? ' · прибуде ≈ ' + esc(etaTxt(ex.eta)) : '') + '</div>';
    if (d.miss && d.nf) return row ? '' : '<div class="bdist miss">не знайшли на мапі «' + esc(d.name) + '» (' + esc(d.to) + ')</div>';
    if (d.miss) return '';   // «бракує адрес» — уже в «Чого бракує»
    if (d.at) return '<div class="bdist at">' + esc(d.at) + (d.name ? ' · ' + esc(d.name) : '') + '</div>';
    return '<div class="bdist" title="Орієнтовно: пряма × 1,25. Точні км дорогою — у панелі машини"><b>≈ ' + d.km.toLocaleString('uk-UA') + ' км</b> до ' + esc(d.to) + (d.name ? ' · ' + esc(d.name) : '') + (d.next ? ' <span class="muted">(наступний рейс)</span>' : '') + '</div>';
  }
  /* 08.12 (крок 2 вкладок): технічні «немає даних» (трек мовчить, місто не знайдено на мапі, час водія невідомий) — не текстом у кожному рядку,
     а одним тихим значком з підказкою; повний текст — у title і в панелі машини. */
  const bRowLv = R => { const M = R.miss.filter(q => !bCommon(q)); return M.some(q => q.lv === 'bad' && q.due !== 'r') ? 'urg' : M.some(q => q.due === 'r' || q.lv === 'warn') ? 'work' : 'none'; };
  // час водія в рядку — лише коли щось каже: перерва скоро / за кермом із уже використаним часом (повні «≈ 4 год 30 хв» без різниці не повторюємо)
  const bDrvShow = x => { const d = x.drive; if (!d || bDrvNo(x)) return false; if (d.tone === 'soon' || d.tone === 'red') return true; return !!d.moving && !/4 год 30 хв/.test(d.main || ''); };
  const bDrvNo = x => !!(x.drive && x.drive.tone === 'grey' && !x.drive.canNow && /^немає даних/i.test(x.drive.main || ''));
  function bNoise(x) {
    const d = x.dist, L = [];
    if (d && d.miss && d.nf) L.push('не знайшли на мапі «' + d.name + '» (' + d.to + ')');
    x.problems.filter(p => p.k === 'gps').forEach(p => L.push(/мовчить з/.test(p.t) ? 'немає даних треку з ' + String(p.t).split('з ').pop() : 'немає даних треку'));
    if (bDrvNo(x)) L.push('Час водія: немає даних');
    return L;
  }
  const bNzHtml = x => { const L = bNoise(x); if (!L.length) return '';
    return '<span class="bnz" role="img" tabindex="0" title="' + esc((L.length > 1 ? 'Бракує даних — ' + L.length + ':\n' : 'Бракує даних:\n') + L.map(t => '· ' + t).join('\n')) + '" aria-label="' + esc('Бракує даних: ' + L.join('; ')) + '"><i aria-hidden="true">i</i>' + (L.length > 1 ? '<b>' + L.length + ' без даних</b>' : '<b>без даних</b>') + '</span>'; };
  function bPosText(x) {
    const P = board && board.pos, p = P && P.trucks && P.trucks[x.id];
    if (p) return '<span title="' + esc((p.place || '') + (P.stale ? ' · дані давні' : '')) + '">' + esc(p.place || 'на карті') + ' · ' + (p.moving ? 'їде' : 'стоїть') + '</span>';
    if (x.drive && !bDrvNo(x)) return '<span class="tone-' + esc(x.drive.tone) + '" title="' + esc(x.drive.main + (x.drive.sub ? ' · ' + x.drive.sub : '')) + '">' + esc(x.drive.icon) + ' ' + esc(x.drive.main) + '</span>';
    if (x.gps) return '<span class="muted">' + esc(gpsText(x.gps)) + '</span>';
    return '<span class="muted" title="немає GPS-даних">—</span>';
  }
  /** Відповідь на проблему водія з картки (Дошка, «Проблеми водіїв»): data-cpa = стан, data-pid, data-trip → trip.problem.answer. */
  async function cpaAnswer(bt, after) {
    const state = bt.dataset.cpa; let text = '';
    if (state === 'вирішено') { text = await askText('Як вирішили?', 'Напр. EX передали, митниця пропустила', 'Закрити'); if (!text) return; }
    busy(true); try { await api('trip.problem.answer', { tripId: bt.dataset.trip, problemId: bt.dataset.pid, state, text, opId: 'PA-' + newId().slice(0, 16) });
      toast(state === 'вирішено' ? '✔ Проблему закрито — водій бачить відповідь.' : '✔ Водій бачить, що проблема в роботі.'); busy(false); if (after) await after(); }
    catch (er) { toast(esc(er.message), 'err'); } finally { busy(false); }
  }
  function renderBoard() {
    const b = board, q = $('bSearch').value.trim().toLowerCase();
    $('bSub').textContent = 'Сьогодні ' + dd(b.today) + (/^\d\d:\d\d$/.test(b.updated || '') ? ' · оновлено о ' + b.updated : '') + (b.pos && b.pos.at ? ' · місце машин на ' + tkTime(b.pos.at).split(', ').pop() + (b.pos.stale ? ' (давно: вночі не оновлюється)' : '') : '') + (b.gpsError ? ' · GPS тимчасово недоступний' : '');
    // крок 4: «Оновити» — окремою кнопкою праворуч у шапці, як у «Боржниках» (не посиланням у підрядку)
    $('bSub').title = b.gpsError ? 'Технічно: ' + b.gpsError : '';
    if (bFilter === 'prob') bFilter = 'urg';                                          // старий фільтр «З проблемами»
    if (!BF[bFilter] || (bFilter === 'ids' && !bIds.size)) bFilter = 'all';
    const setF = k => { bFilter = bFilter === k && k !== 'all' ? 'all' : k; store.set('bFilter', bFilter); renderBoard(); };
    $('bSum').innerHTML = BF_TOP.map(k => { const n = b.trucks.filter(BF[k][1]).length;
      return '<button type="button" class="bs' + (BF[k][2] && n ? ' bs-' + BF[k][2] : '') + (n ? '' : ' bs-zero') + '" data-bf="' + k + '" aria-pressed="' + (bFilter === k) + '"><b>' + n + '</b> ' + esc(k === 'urg' ? plural(n, 'машина', 'машини', 'машин') + ' з терміновим' : k === 'att' ? plural(n, 'машина', 'машини', 'машин') + ' — увага' : BF[k][0]) + '</button>'; }).join('');   // 08.12: це машини, а не справи — інше число, ніж «справи» на головних, тому й підпис інший
    $('bSum').querySelectorAll('[data-bf]').forEach(c => c.onclick = () => setF(c.dataset.bf));
    $('bChips').innerHTML = '';
    if (bFilter === 'ids') { const c = document.createElement('button'); c.type = 'button'; c.className = 'chip bchip'; c.setAttribute('aria-pressed', 'true'); c.innerHTML = 'З головної: ' + esc(BF.ids[0]) + ' <small>' + b.trucks.filter(BF.ids[1]).length + '</small> ✕'; c.title = 'Показати всі машини'; c.onclick = () => setF('all'); $('bChips').appendChild(c); }
    const nOf = k => b.trucks.filter(BF[k][1]).length;
    // v57.1: «Спільне» — те, що стосується багатьох машин, одним рядком (у рядках не повторюємо); клік — показати ці машини
    const cm = ['nounl', 'addr'].filter(k => nOf(k) || bFilter === k);
    if (cm.length) { const g = document.createElement('div'); g.className = 'bcommon'; g.innerHTML = '' + cm.map(k => '<button type="button" class="bcm" data-bcm="' + k + '" aria-pressed="' + (bFilter === k) + '">' + esc(BF[k][0].toLowerCase()) + ' — ' + nOf(k) + '</button>' +
        (k === 'nounl' && canTrip() ? '<button type="button" class="bcm-go" data-bunlall title="Оцінки дат уже вписано — перевірте й збережіть">Вказати дату ›</button>' : '')).join('');
      g.querySelectorAll('[data-bcm]').forEach(c => c.onclick = () => setF(c.dataset.bcm)); const ua = g.querySelector('[data-bunlall]'); if (ua) ua.onclick = () => unlMass(); $('bChips').appendChild(g); }
    // v57.1 (аналіз 01.12): дошка — два рядки: зведення + «Фільтр» + пошук; під ними один рядок «потребує уваги» (дублі, дати, адреси, RMPD)
    const pop = $('bFiltPop'); pop.innerHTML = '<b class="bclab">Час водія</b>';
    ['rmpd', 'stale', 'can', 'soon', 'rest'].forEach(k => {
      const n = nOf(k); if (!n && bFilter !== k) return;   // нулі не показуємо — менше шуму (власниця: «виглядає лячно»)
      const c = document.createElement('button'); c.type = 'button'; c.setAttribute('aria-pressed', String(bFilter === k));
      c.className = 'chip bchip' + (['rmpd', 'stale'].indexOf(k) >= 0 ? ' bchip-w' : ''); c.innerHTML = esc(BF[k][0]) + ' <small>' + n + '</small>'; c.onclick = () => { setF(k); $('bFilt').open = false; };
      (['rmpd', 'stale'].indexOf(k) >= 0 ? $('bChips') : pop).appendChild(c);
    });
    const tf = ['can', 'soon', 'rest'].indexOf(bFilter) >= 0;
    $('bFiltS').textContent = tf ? 'Фільтр: ' + BF[bFilter][0] : bSortCan ? 'Фільтр: хто раніше' : 'Фільтр'; $('bFiltS').classList.toggle('on', tf || bSortCan);
    const nUnl = b.trucks.filter(bNoUnl).length; $('bUnlBtn').hidden = true; $('bUnlBtn').textContent = 'Поставити дати розвантаження (' + nUnl + ')'; $('bUnlBtn').onclick = unlMass;   // масова дія — у фільтрі «Без дати розвантаження»
    const hay = x => [x.id, x.plate, x.trailer, ...x.drivers.map(d => d.name), ...[x.trip, x.next, x.last].filter(Boolean).flatMap(t => [t.id, t.from, t.to, t.client || ''])].join(' ').toLowerCase();
    const list = b.trucks.filter(BF[bFilter][1]).filter(x => !q || hay(x).includes(q));
    const RR = {}; list.forEach(x => RR[x.id] = mRow(x));
    list.sort((a, c) => mScore(RR[c.id]) - mScore(RR[a.id]) || bRank(a) - bRank(c));   // v56: спершу Термінове, далі Звернути увагу; всередині — порядок сервера
    if (bSortCan) { const k = x => !x.drive ? 9e15 : x.drive.moving ? 8e15 : x.drive.canNow ? 0 : (x.drive.canAt || 7e15); list.sort((a, c) => k(a) - k(c)); }
    const sb = document.createElement('button'); sb.className = 'chip bsort'; sb.setAttribute('aria-pressed', String(bSortCan));
    sb.textContent = (bSortCan ? '✓ ' : '↑ ') + 'Хто раніше може їхати'; sb.onclick = () => { bSortCan = !bSortCan; store.set('bSortCan', bSortCan ? '1' : ''); $('bFilt').open = false; renderBoard(); }; pop.appendChild(document.createElement('hr')); pop.appendChild(sb);
    if (canQueue() && !(b.queue || []).length && !(b.queueDone || []).length) { const qa = document.createElement('button'); qa.type = 'button'; qa.className = 'chip bsort'; qa.textContent = '+ Записати причіп у чергу'; qa.onclick = () => { $('bFilt').open = false; $('bQueueAdd').click(); }; pop.appendChild(qa); }   // 2-ге коло: порожню «Причепи в черзі» сховано — запис лишається тут
    $('bEmpty').hidden = list.length > 0;
    $('bEmptyT').textContent = q ? 'Нічого не знайдено' : bFilter === 'urg' || bFilter === 'drv' ? 'Термінового немає' : 'Тут поки немає машин';
    $('bEmptyH').textContent = q ? 'Спробуйте номер машини або прізвище водія.' : 'Зміниться після наступного оновлення дошки.';
    $('bReset').hidden = !q && bFilter === 'all';
    const tb = $('bRows'); tb.innerHTML = ''; const cards = $('bCards'); cards.innerHTML = '';
    list.forEach(x => {
      const t = x.trip || x.last, s = x.trip && x.trip.st, nd = daysFrom(x.since), pr = bProbs(x), mv = bMove(x), R = RR[x.id];   // v54: та сама логіка рядка, що й на головній
      const drv = x.drivers.length ? x.drivers.map(d => '<b>' + esc(d.name) + '</b>' + (d.fromTrip ? ' <span class="muted">(за рейсом)</span>' : '') + (d.fromApp ? ' <span class="ok-mark">✓ прийняв' + (d.since ? ' ' + dd(d.since) : '') + '</span>' : '')).join(', ') : '<span class="muted">водія не вказано</span>';
      const flags = pr.map(p => flag(p.k, p.t, p.urgent, p.old)).join('');
      const route = t ? '<div class="broute">' + tripText(t) + '</div><div class="bsub bcl">' + esc(t.id) + (t.client ? ' · ' + esc(t.client) : '') + (x.trip ? '' : ' · останній') + '</div>' : '<span class="muted">немає рейсу</span>';
      const stSub = x.trip ? (s && s.at ? (s.event ? cap(s.event) + ' ' : '') + 'з ' + tkTime(s.at) : s && s.event ? cap(s.event) : 'кроків від водія ще немає') : x.status === 'free' ? 'з ' + dd(x.since) + (nd > 0 ? ' · ' + nd + ' дн' : '') : '';
      // компактний рядок для комп'ютера: один рядок, повний текст — у title
      const dName = x.drivers.map(d => d.name).join(', ');
      const tr = tb.insertRow(); tr.className = 'brow s-' + bRowLv(R);   // 2-ге коло: смуга — лише за найгіршим станом (червона — прострочене/терміново, бурштин — скоро, інакше без смуги) tr.dataset.truck = x.id;   // v56: смужка — за найвищим рівнем сигналу
      tr.innerHTML = '<td class="c-car"><button type="button" class="bopen" aria-expanded="false" aria-label="Машина ' + esc(x.id) + (dName ? ', ' + esc(dName) : '') + ': деталі"><span class="plate ua">' + esc(x.id) + '</span></button></td>' +
        '<td class="c-drv" title="' + esc((dName || 'водія не вказано') + (x.trailer ? ' · причіп ' + x.trailer : '')) + '">' + (x.trailer ? '<span class="t1">' : '') + (dName ? esc(dName) : '<span class="muted">—</span>') + (x.drivers.some(d => d.fromApp) ? ' <span class="ok-mark" title="прийняв машину в програмі">✓</span>' : '') +
          (x.trailer ? '</span><span class="t2 trl2">причіп ' + esc(trlShort(x.trailer)) + '</span>' : '') + '</td>' +   // v51: причіп під водієм — як у макеті («П 4417»)
        '<td class="c-trip"' + (t ? ' title="' + esc((tripText(t) + ' · ' + bPosText(x) + ' · ' + bDistHtml(x)).replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, ' ').trim()) + '"' : '') + '>' + (t ? '<div class="broute">' + tripText(t) + '</div>' + '<div class="bdist-alt"><div class="bpos-alt">' + bPosText(x) + bNzHtml(x) + '</div>' + bDistHtml(x, 1) + '</div>' + '<div class="bsub">' + esc(t.id) + (t.dir && t.dir.v ? ' · ' + esc(t.dir.v) : '') + (x.trip ? ' · <abbr title="розвантаження">розвант.</abbr> ' + (x.trip.unload ? dd(x.trip.unload) : x.trip.order ? '—' : '<button type="button" class="bunl" data-bunl="' + esc(x.id) + '" title="' + esc(cap(bEstWhy(x.trip))) + '. Натисніть, щоб поставити дату">≈ ' + dd(bUnlEst(x)) + '</button>') : ' · останній') + '</div>' : '<span class="muted">немає рейсу</span>') + '</td>' +
        '<td class="c-st">' + badgeOf(x) + (R.t ? bProg(R) : '') + '<div class="bsub bstep">' + (x.trip ? (s && s.event ? 'водій: ' + esc(s.event) + (s.at ? ' · ' + esc(durTxt(STEP_AGE(x) * 60)) + ' тому' : '') : '') : esc(stSub || '')) + '</div></td>' +
        '<td class="c-pos"><div class="bpos1">' + bPosText(x) + bNzHtml(x) + (x.drive && x.drive.worker && !bDrvNo(x) ? '<button type="button" class="bday" data-bday="' + esc(x.id) + '" aria-expanded="false">час водія <span aria-hidden="true">›</span></button>' : '') + '</div>' + bDistHtml(x, 1) + bQHtml(x) + (x.drive && bPosHas(x) && bDrvShow(x) ? driveHtml(x) : '') + '</td>' +
        '<td class="c-prob">' + sigHtml(R.miss.filter(q => !bCommon(q) && q.key !== 'gps')) + '</td>';   // 08.12: «немає даних треку» — значком у «Де зараз», не в «Чого бракує»
      const det = tb.insertRow(); det.className = 'bdet'; det.hidden = true;
      det.innerHTML = '<td colspan="6"><div class="bdaybox" data-bdaybox="' + esc(x.id) + '"></div></td>';   // v54: розгортка «рух і стоянки» (lt.png)
      const ob = tr.querySelector('.bopen');
      tr.onclick = e => { if (e.target.closest('a')) return; if (e.target.closest('[data-bunl]')) { e.stopPropagation(); unlMass(x.id); return; } const dy = e.target.closest('[data-bday]'); if (dy) { e.stopPropagation(); bPanelOpen(x, ob).then(() => { const sec = document.querySelector('#bPanel details[data-bpk="drv"]'); if (sec) { sec.open = true; sec.scrollIntoView({ block: 'start' }); } }); return; } bPanelOpen(x, ob); };   // v50: ≥ 1200 — панель у сітці; вужче — на весь екран із «‹ Дошка»
      const c = document.createElement('details'); c.className = 'bcard';
      c.innerHTML = '<summary><div class="bc1"><span class="plate ua">' + esc(x.id) + '</span><span class="bwho">' + drv + '</span>' + badgeOf(x) + '</div>' +
        route + (x.trip && x.trip.unload ? '<div class="bsub">розвантаження ' + dd(x.trip.unload) + '</div>' : '') + (stSub ? '<div class="bsub bst">' + esc(stSub) + '</div>' : '') +
        (mv && !mv.stale ? '<div class="bsub bmv">' + esc(cap(mv.text)) + (mv.place ? ' · ' + esc(mv.place) : '') + bNzHtml(x) + '</div>' : posHtml(x.id, true) + (bNoise(x).length ? '<div class="bsub bmv">' + bNzHtml(x) + '</div>' : '')) + bDistHtml(x, 1) + (bDrvShow(x) ? driveHtml(x) : '') + (bQHtml(x) || (x.ech ? '<div class="bsub bech">' + esc(echShort(x.ech)) + '</div>' : '')) + (x.gpsHint ? '<div class="bhint">' + svgI(PROB.gps) + esc(x.gpsHint.text) + '</div>' : '') +
        (R.miss.some(q => q.key !== 'gps') ? '<div class="sgs">' + sigHtml(R.miss.filter(q => q.key !== 'gps'), 1, 0) + '</div>' : '') +   // 01.12: на картці один сигнал + «+N» (решта — у панелі); v56: ті самі три рівні, що в рядку
        (canTrip() ? x.problems.filter(p => p.k === 'drv' && p.pid).map(p => '<div class="bc-ans">' + (p.urgent ? '<button type="button" class="btn small" data-cpa="в роботі" data-pid="' + esc(p.pid) + '" data-trip="' + esc(p.trip) + '">Взяти в роботу</button>' : '') +
          '<button type="button" class="btn small" data-cpa="вирішено" data-pid="' + esc(p.pid) + '" data-trip="' + esc(p.trip) + '">Закрити…</button></div>').join('') : '') +   // телефон: відповісти водію прямо з картки (логісти 23.11)
        '<span class="bmore"><span class="m1">Деталі</span><span class="m2">Згорнути</span></span></summary>' + detail(x);
      c.querySelectorAll('[data-cpa]').forEach(bt => bt.onclick = e => { e.preventDefault(); e.stopPropagation(); cpaAnswer(bt, () => openBoard(true)); });
      c.querySelector('summary').addEventListener('click', e => { if (e.target.closest('a,button')) return; e.preventDefault(); bPanelOpen(x, c.querySelector('summary')); });   // v50: рейс на весь екран
      cards.appendChild(c);
    });
    if (bPanelX && !$('bPanel').hidden) { const nx = list.find(x => x.id === bPanelX.id); if (nx) { bPanelX = nx; markPanelRow(); } else bPanelClose(); }   // машина пішла з фільтра — панель закривається
    renderQueue(b);
    // «Заявки без машини» — клік відкриває «Новий рейс» із заявки (UX P1-5)
    const w = b.waiting || []; $('bWait').hidden = !w.length; $('bWaitN').textContent = w.length;
    $('bWaitList').innerHTML = w.map(z => '<button type="button" class="wrow wbtn" data-zord="' + esc(z.id) + '"><b>' + tripText(z) + '</b> <span class="muted">' + (z.load ? 'завантаження ' + dd(z.load) : '') + (z.client ? ' · ' + esc(z.client) : '') + ' · ' + esc(z.status || 'нова') + '</span>' + (canTrip() ? '<span class="wgo">Створити рейс ›</span>' : '') + '</button>').join('');
    $('bWaitList').querySelectorAll('[data-zord]').forEach(bt => bt.onclick = () => orderToTrip(bt.dataset.zord));
  }
  /** v54: прогрес етапу лінією з точками, як у прототипі дошки (l.png). */
  /** v57.1: оцінка дня розвантаження для рядка без дати — ISO; та сама оцінка, що в плані (mEst). Поки модель за історією рейсів не готова — за етапом. */
  function bUnlEst(x) { const t = x.trip; if (!t || t.unload || t.order) return ''; const r = mRow(x), n = mEst(r, t, true), d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n);
    return isoDay(d); }   // v57.1: mEst — оцінка сервера за історією рейсів (рік), але не раніше, ніж дозволяє етап
  /** Пояснення оцінки — у підказці й у вікні дати. */
  const bEstWhy = t => t && t.est ? 'оцінка за ' + t.est.n + ' ' + plural(t.est.n, 'рейсом', 'рейсами', 'рейсами') + ' (' + t.est.by + '), зазвичай ' + t.est.med + ' дн' + (t.est.from && t.est.from !== t.load ? ' від ' + dd(t.est.from) + ' — після вкладеного рейсу' : '') : 'оцінка за етапом рейсу — історії подібних рейсів замало';
  function bProg(r) {
    const st = r.k === 'i' ? ['load', 'tob', 'brd', 'tou', 'unl'] : ['load', 'dmov', 'unl'], ci = Math.max(0, st.indexOf(r.st)), p = Math.round(ci / (st.length - 1) * 100);
    return '<span class="bprog' + (r.lvl ? ' ' + r.lvl : '') + '" role="img" aria-label="етап ' + (ci + 1) + ' з ' + st.length + ': ' + esc(M_STN[r.st] || '') + '"><i style="width:' + p + '%"></i><b style="left:' + p + '%"></b></span>';
  }
  const bPosHas = x => { const P = board && board.pos; return !!(P && P.trucks && P.trucks[x.id]); };   // місце є окремо — тоді час водія блоком під ним
  /** v54: розгортка рядка «рух і стоянки» за сьогодні + 4 картки (прототип «логіст — час водія»). Один розгорнутий рядок за раз. */
  async function bDayToggle(x, tr, det, btn) {
    const open = det.hidden;
    document.querySelectorAll('#bRows tr.bdet').forEach(r => { r.hidden = true; }); document.querySelectorAll('#bRows [data-bday]').forEach(b => b.setAttribute('aria-expanded', 'false'));
    document.querySelectorAll('#bRows tr.brow.dayon').forEach(r => r.classList.remove('dayon'));
    if (!open) return;
    det.hidden = false; tr.classList.add('dayon'); btn.setAttribute('aria-expanded', 'true');
    const box = det.querySelector('.bdaybox'); box.innerHTML = '<p class="muted">Завантажую рух і стоянки…</p>';
    try {
      const r = await api('tacho', { workerId: x.drive.worker, truck: x.id });
      box.innerHTML = bDayHtml(r, x);
    } catch (e) { box.innerHTML = errBox(e); }
  }
  /* ── 01.12 (власниця + логісти + критик): «Час водія» — розділ панелі машини, без окремої сторінки ── */
  const DRV_SRC = { manual: 'за відмітками водія', mixed: 'відмітки водія + GPS', gps: 'за GPS' };
  function bpDrvSum(x) {
    const d = x.drive; if (!d) return '';
    const left = d.dayLeft != null ? ' · сьогодні лишилось за кермом ' + hTxt(Math.max(0, d.dayLeft - (d.dayLeft > 540 ? 60 : 0))) : '';
    return esc(d.main + left) + ' · <span class="muted">' + esc(DRV_SRC[d.src] || 'за GPS') + '</span>';
  }
  function bpDrvSec(x) {
    if (!x.drive) return '';
    const crew = x.drive.crew === 2, names = (x.drivers || []).map(q => q.name).join(', ');
    const body = crew ? '<p class="small">Екіпаж: ' + esc(names) + '. Час кожного водія — за його тахографом; програма показує лише рух машини.</p>'
      : '<div id="bpDrvB" data-w="' + esc(x.drive.worker) + '"><p class="muted small">Завантажую…</p></div>';
    return bpSecC('drv', 'Час водія' + (crew ? ' <span class="bp-cap">екіпаж</span>' : ''), body, ' id="bpDrvSec"', bpDrvSum(x), false);
  }
  function bpDrvBody(T, x) {
    if (!window.DRV) return '<p class="msg">Оновіть програму.</p>';
    const now = Date.now(), cur = T.cur ? Object.assign({}, T.cur, { stale: T.cur.stale || now - T.now > 40 * 60000 }) : null;
    const R = DRV.driverTime({ now, recs: T.log || [], rows: T.rows || [], cur, dailyMovingSec: T.daily || {} }), ev = R.ev, tx = DRV.shortText(ev, now, 'logist');
    { const bx = $('bpDrvB'); if (bx) bx._sum = ev.status === 'nodata' ? esc(tx.main) + ' · <span class="muted">за GPS</span>' : esc(tx.main) + ' · сьогодні лишилось за кермом ' + hTxt(Math.max(0, 540 - (ev.day || 0))) + ' · <span class="muted">' + esc(DRV_SRC[ev.source] || 'за GPS') + '</span>'; }   // один стан для згорнутого й розгорнутого
    const src = ' <span class="bp-src">' + esc(DRV_SRC[ev.source] || 'за GPS') + '</span>';
    const dl = ev.dayLimit > 540 ? 600 : 540, d0 = new Date(now); d0.setHours(0, 0, 0, 0);
    const row = (k, v, sub) => '<div class="kv"><span>' + k + '</span><b>' + v + (sub ? '<small>' + sub + '</small>' : '') + '</b></div>';
    const wk = ev.weeklyRestDue ? new Date(ev.weeklyRestDue).toLocaleDateString('uk-UA', { weekday: 'short', day: '2-digit', month: '2-digit' }) + ' ' + hm(ev.weeklyRestDue) : '—';
    const nod = ev.status === 'nodata';   // GPS замовк — цифри «станом на …», без смуги й без «може їхати»
    let h = '<div class="bp-drv1"><b>' + esc(tx.main) + '</b>' + (tx.sub && !nod ? '<small>' + esc(tx.sub) + '</small>' : '') + src + '</div>' + (nod ? '<p class="muted small">Нижче — станом на останні дані; що зараз — невідомо.</p><div class="bp-drv-nod">' : bDayBar(R, ev, now)) +
      row('За кермом сьогодні', hTxt(ev.day || 0) + ' з 9 год' + (dl > 540 ? ' (можна 10)' : ''), 'лишилось ' + hTxt(Math.max(0, 540 - (ev.day || 0))) + (dl > 540 ? ', з подовженням ' + hTxt(Math.max(0, 600 - (ev.day || 0))) : '')) +
      (ev.dayStart ? row('Зміна', 'почалась о ' + hm(ev.dayStart), ev.restDeadline ? 'відпочити треба з ' + hm(ev.restDeadline) + ' (робота й стоянки — теж зміна)' : '') : '') +
      row('Без перерви', hTxt(ev.cont || 0) + ' з 4 год 30 хв', ev.contLeft != null ? 'до перерви ' + hTxt(ev.contLeft) : '') +
      row('Довгий відпочинок (45 год)', ev.weeklyRestDue ? 'до ' + esc(wk) : '—') +
      row('Цей тиждень', hTxt(ev.week || 0) + ' з 56 год', 'лишилось ' + hTxt(Math.max(0, ev.weekLeft != null ? ev.weekLeft : 3360 - (ev.week || 0)))) +
      row('Подовжень до 10 год', (ev.extendedUsed || 0) + ' з 2 цього тижня') +
      row('Скорочених відпочинків (9 год)', (ev.reducedUsed || 0) + ' з 3') + (nod ? '</div>' : '');
    const recs = (T.log || []).filter(q => q.at >= now - 2 * 864e5).slice(-8).reverse();
    h += '<details class="bp-fold"><summary>Докладніше: 2 тижні, відмітки водія, аркуш доби</summary>' +
      row('Два тижні', hTxt(ev.twoWeek || 0) + ' з 90 год') +
      '<h4 class="bp-h">Відмітки водія за 2 доби</h4>' + (recs.length ? '<ul class="bp-list">' + recs.map(q => '<li><span class="bp-m">·</span><span>' + esc(whenTxt(q.at)) + ' — ' + esc(q.mode || q.event || '') + (q.fix ? ' <span class="muted">(виправлено' + (q.by ? ' · ' + esc(q.by) : '') + ')</span>' : '') + '</span></li>').join('') + '</ul>' : '<p class="muted small">Водій ще не відмічав режими — цифри за GPS.</p>') +
      '<div class="bp-drvact">' + (x.drive.worker ? '<button type="button" class="btn small tdrv" data-tdrv="' + esc(x.drive.worker) + '" data-truck="' + esc(x.id) + '" data-name="' + esc((x.drivers || []).map(q => q.name).join(', ')) + '" data-full="1">Виправити за водія · аркуш доби</button>' : '') +
      ((x.drivers || []).find(q => q.phone) ? '<a class="btn small" href="tel:' + esc((x.drivers.find(q => q.phone).phone || '').replace(/[^\d+]/g, '')) + '">' + svgI(BP_ICO.phone) + 'Подзвонити водію</a>' : '') + '</div></details>' +
      '<p class="bdnote muted small">Орієнтовно: стоянка не завжди відпочинок; GPS оновлюється раз на 15 хв. Остаточно — тахограф водія.</p>';
    return h;
  }
  function bpDrvBind(x) {
    const ds = document.querySelector('#bPanel details[data-bpk="drv"]'), box = $('bpDrvB'); if (!ds || !box) return;
    const load = async () => { if (box._ld) return; box._ld = 1; try { const T = await api('tacho', { workerId: box.dataset.w, truck: x.id }); box.innerHTML = bpDrvBody(T, x); const sm = ds.querySelector('summary .bp-sum'); if (sm && box._sum) sm.innerHTML = box._sum; } catch (e) { box._ld = 0; box.innerHTML = errBox(e); } };
    ds.addEventListener('toggle', () => { if (ds.open) load(); }); if (ds.open) load();
  }
  /** Смуга дня (їхав / перерва / відпочинок / ще треба відпочити) — спільна для розгортки й панелі. */
  function bDayBar(R, ev, now) {
    const d0 = new Date(now); d0.setHours(0, 0, 0, 0); const a = d0.getTime(), b = a + 864e5, pct = t => ((Math.min(Math.max(t, a), b) - a) / 864e3).toFixed(2);
    const segs = R.gps.filter(g => g.end > a && g.start < b);
    const cls = g => g.type === 'drive' ? 'dr' : g.type === 'gap' ? 'gp' : (g.end - g.start) >= 45 * 60000 && (g.end - g.start) < 3 * 3600e3 ? 'br' : (g.end - g.start) >= 3 * 3600e3 ? 'rs' : 'st';
    const canAt = ev.canStart && !ev.canStartNow ? ev.canStart : null;
    return '<div class="bdbar">' + segs.map(g => '<i class="' + cls(g) + '" style="left:' + pct(g.start) + '%;width:' + Math.max(0.3, pct(g.end) - pct(g.start)) + '%"></i>').join('') +
      (canAt && canAt < b ? '<i class="nd" style="left:' + pct(now) + '%;width:' + Math.max(0.3, pct(canAt) - pct(now)) + '%"></i><u class="st" style="left:' + pct(canAt) + '%"><span>старт ≈ ' + esc(hm(canAt)) + '</span></u>' : '') +
      '<u class="now" style="left:' + pct(now) + '%"><span>зараз ' + esc(hm(now)) + '</span></u></div>' +
      '<div class="bdhrs"><span>00:00</span><span>06:00</span><span>12:00</span><span>18:00</span><span>24:00</span></div>' +
      '<div class="bdleg"><span><i class="dr"></i>їхав</span><span><i class="br"></i>перерва</span><span><i class="st"></i>зупинка</span><span><i class="rs"></i>відпочинок</span></div>';
  }
  function bDayHtml(T, x) {
    if (!window.DRV) return '<p class="msg">Оновіть програму.</p>';
    const now = Date.now(), cur = T.cur ? Object.assign({}, T.cur, { stale: T.cur.stale || now - T.now > 40 * 60000 }) : null;
    const R = DRV.driverTime({ now, recs: T.log || [], rows: T.rows || [], cur, dailyMovingSec: T.daily || {} }), ev = R.ev, tx = DRV.shortText(ev, now, 'logist');
    const d0 = new Date(now); d0.setHours(0, 0, 0, 0); const a = d0.getTime(), b = a + 864e5, pct = t => ((Math.min(Math.max(t, a), b) - a) / 864e3).toFixed(2);
    const segs = R.gps.filter(g => g.end > a && g.start < b);
    const cls = g => g.type === 'drive' ? 'dr' : g.type === 'gap' ? 'gp' : (g.end - g.start) >= 45 * 60000 && (g.end - g.start) < 3 * 3600e3 ? 'br' : (g.end - g.start) >= 3 * 3600e3 ? 'rs' : 'st';
    const canAt = ev.canStart && !ev.canStartNow ? ev.canStart : null;
    const bar = '<div class="bdbar">' + segs.map(g => '<i class="' + cls(g) + '" style="left:' + pct(g.start) + '%;width:' + Math.max(0.3, pct(g.end) - pct(g.start)) + '%"></i>').join('') +
      (canAt && canAt < b ? '<i class="nd" style="left:' + pct(now) + '%;width:' + Math.max(0.3, pct(canAt) - pct(now)) + '%"></i><u class="st" style="left:' + pct(canAt) + '%"><span>старт ≈ ' + esc(hm(canAt)) + '</span></u>' : '') +
      '<u class="now" style="left:' + pct(now) + '%"><span>зараз ' + esc(hm(now)) + '</span></u></div>' +
      '<div class="bdhrs"><span>00:00</span><span>06:00</span><span>12:00</span><span>18:00</span><span>24:00</span></div>' +
      '<div class="bdleg"><span><i class="dr"></i>їхав</span><span><i class="br"></i>перерва</span><span><i class="st"></i>коротка зупинка</span><span><i class="rs"></i>відпочинок</span><span><i class="nd"></i>ще треба відпочити</span><span><i class="gp"></i>немає даних</span></div>';
    const list = segs.filter(g => g.type !== 'gap').slice(-8).map(g => '<li>' + esc(hm(g.start)) + ' – ' + (g.end >= now - 60000 ? 'зараз' : esc(hm(g.end))) + ' · ' + (g.type === 'drive' ? 'їхав ' + esc(durTxt((g.end - g.start) / 60000)) + (g.km ? ' (' + Math.round(g.km) + ' км)' : '') : 'стоїть ' + esc(durTxt((g.end - g.start) / 60000)) + (g.place ? ' · ' + esc(g.place) : '')) + '</li>').join('');
    const card = (h, big, sub, prog) => '<div class="bdc"><span>' + h + '</span><b>' + big + '</b>' + (prog != null ? '<div class="bdp"><i style="width:' + Math.min(100, Math.round(prog * 100)) + '%"></i></div>' : '') + (sub ? '<small>' + sub + '</small>' : '') + '</div>';
    const dl = ev.dayLimit > 540 ? 600 : 540;
    return '<div class="bday-in"><div><h3>Сьогодні, ' + esc(dd(new Date(now).toISOString().slice(0, 10))) + ' — рух і стоянки</h3>' + bar +
      (list ? '<details class="bdlist"><summary>Список руху і стоянок</summary><ol>' + list + '</ol></details>' : '') + '</div>' +
      '<div class="bdcards">' + card('Може їхати', esc(tx.main), esc(tx.sub || '')) +
        card('За кермом за зміну', esc(hTxt(ev.day || 0)) + ' <small>з ' + (dl / 60) + '</small>', '10 год можна 2 рази на тиждень', (ev.day || 0) / dl) +
        card('За кермом цього тижня', esc(hTxt(ev.week || 0)) + ' <small>з 56</small>', 'за 2 тижні: ' + esc(hTxt(ev.twoWeek || 0)) + ' з 90', (ev.week || 0) / 3360) +
        card('Довгий відпочинок (45 год)', ev.weeklyRestDue ? 'до ' + esc(new Date(ev.weeklyRestDue).toLocaleDateString('uk-UA', { weekday: 'short', day: '2-digit', month: '2-digit' })) : '—', '') + '</div></div>' +
      '<p class="bdnote muted small">Приблизно: стоянка не завжди відпочинок (може бути склад чи ремонт); GPS оновлюється раз на 15 хв. Орієнтовно за GPS — остаточно за тахографом водія. <button type="button" class="linkbtn tdrv" data-tdrv="' + esc(x.drive.worker) + '" data-truck="' + esc(x.id) + '" data-name="' + esc((x.drivers[0] || {}).name || '') + '">Аркуш доби докладно</button></p>';
  }
  /** v51: коротко причіп для рядка дошки: «АО4417ХР» → «4417»; без 3–5 цифр — як є. */
  const trlShort = v => { const m = String(v || '').replace(/\s+/g, '').match(/\d{3,5}/); return m ? m[0] : String(v || ''); };
  /* ── v50 (П1): «Причепи в черзі» — картки; ручні записи (аркуш бази) разом із реєстром бота; «Призначити тягач» → форма рейсу ── */
  const canQueue = () => !!me && !me.viewAs && ['адмін', 'керівник', 'логіст'].indexOf(me.role) >= 0;   // v51: «Подивитися як…» — без «Записати причіп» / «Прибрати» / «Призначити тягач»
  function renderQueue(b) {
    const qu = b.queue || [], dn = b.queueDone || [], cq = canQueue();
    $('bQueue').hidden = !qu.length && !dn.length && !b.queueError; $('bQueueN').textContent = qu.length; $('bQueueN').hidden = !qu.length;
    $('bQueueAdd').hidden = !cq;
    const card = (z, done) => '<div class="qcard' + (done ? ' qdone' : '') + '"><div class="qtop"><span class="plate trl">' + esc(z.trailer || '?') + '</span>' +
      (done ? '<span class="qwait ok">' + svgI(BP_ICO.ok) + 'призначено</span>' : z.waitDays != null ? '<span class="qwait' + (z.waitDays > 2 ? ' long' : '') + '">' + svgI(BP_ICO.clock) + (z.waitDays ? 'чекає ' + z.waitDays + ' дн' : 'сьогодні') + '</span>' : '') + '</div>' +
      '<p><b>' + tripText(z) + '</b><br><span class="muted">' + [z.load && 'завантажено ' + dd(z.load), z.client && esc(z.client), z.cargo && esc(z.cargo), z.adr && 'АДР', z.border && esc(z.border)].filter(Boolean).join(' · ') + '</span>' +
      (z.note ? '<br><span class="muted small">' + esc(z.note) + '</span>' : '') + (done ? '<br><span class="small">рейс ' + tripLink({ id: z.tripId }) + (z.truck ? ' · тягач ' + esc(z.truck) : '') + '</span>' : !done && z.truck ? '<br><span class="muted small">у боті: тягач ' + esc(z.truck) + ', ще не внесено</span>' : '') + '</p>' +
      '<div class="qrow2"><span class="qsrc"' + (z.by ? ' title="' + esc(z.by + (z.at ? ', ' + tkTime(z.at) : '')) + '"' : '') + '>' + esc(z.src || 'бот') + '</span>' +
      (!done && cq ? '<button type="button" class="linkbtn small qdel" data-qdel="' + esc(z.id) + '" aria-label="Прибрати причіп ' + esc(z.trailer || '') + ' з черги">Прибрати</button><button type="button" class="btn small" data-qas="' + esc(z.id) + '">Призначити тягач</button>' : '') + '</div></div>';
    $('bQueueList').innerHTML = (b.queueError ? '<p class="msg small">Реєстр бота недоступний: ' + esc(b.queueError) + '</p>' : '') +
      (qu.length || dn.length ? '<div class="queue">' + qu.map(z => card(z)).join('') + dn.map(z => card(z, true)).join('') + '</div>' : '');
    $('bQueueList').querySelectorAll('[data-qas]').forEach(bt => bt.onclick = () => queueAssign(qu.find(z => z.id === bt.dataset.qas)));
    // критик v50: «прибрати з черги» (помилковий запис / причіп поїхав повз програму) — queue.set «скасовано» з причиною
    $('bQueueList').querySelectorAll('[data-qdel]').forEach(bt => bt.onclick = async () => {
      const z = qu.find(y => y.id === bt.dataset.qdel); if (!z) return;
      const why = await askText('Прибрати причіп ' + (z.trailer || '') + ' з черги?', 'Чому: напр. записали помилково, забрав чужий тягач', 'Прибрати'); if (!why) return;   // «Скасувати» повертає '' — без причини не прибираємо
      busy(true); try { await api('queue.set', { id: z.id, state: 'скасовано', note: why, opId: 'QC-' + newId().slice(0, 16) }); toast('✔ Причіп ' + esc(z.trailer || '') + ' прибрано з черги.'); board = null; try { store.set('boardCache', ''); } catch (e) {} await openBoard(true); }
      catch (e) { toast(esc(errT(e)), 'err'); } finally { busy(false); } });
  }
  function queueAssign(z, truck) {
    if (!z) return;
    const preset = { ...(truck ? { 'Авто ID': truck } : {}), 'Звідки': z.from || '', 'Куди': z.to || '', 'Дата завантаження': z.load || '', 'Клієнт (як записано)': z.client || '', 'Вантаж': z.cargo || '', 'Перехід': z.border || '', 'АДР': z.adr ? 'так' : '',
      'Примітки': 'Причіп ' + (z.trailer || '?') + ' з черги' + (z.src === 'бот' ? ' (бот)' : '') + (z.note ? ' · ' + z.note : '') };
    if (z.freight && z.src === 'бот') { preset['Фрахт'] = String(z.freight).replace(/[^\d.,]/g, ''); if (z.currency) preset['Валюта'] = z.currency; }
    tripForm(null, { preset, queue: z, onSaved: async tid => {
      try { await api('queue.set', { id: z.id, state: 'призначено', tripId: tid, opId: 'QS-' + newId().slice(0, 16) }); toast('✔ Рейс ' + esc(tid) + ' створено, причіп ' + esc(z.trailer) + ' — «призначено».'); }
      catch (e) { toast('Рейс ' + esc(tid) + ' створено, але причіп у черзі не позначено: ' + esc(errT(e)), 'err'); }
      board = null; try { store.set('boardCache', ''); } catch (e) {} } });
  }
  function queueAddOpen() {
    if (!canQueue()) return;
    const tr = (board && board.trailers) || [], today = isoDay(new Date());
    const w = document.createElement('div'); w.className = 'ask-wrap';
    const f = (id, label, inp, cls) => '<div class="field' + (cls ? ' ' + cls : '') + '"><label for="' + id + '">' + label + '</label>' + inp + '</div>';
    w.innerHTML = '<div class="ask tsheet qsheet" role="dialog" aria-modal="true" aria-labelledby="qdT"><h2 id="qdT">Записати причіп у чергу</h2>' +
      '<p class="note small">Для причепів, яких немає в реєстрі бота «Заявки → рейси». Запис іде в аркуш бази «Причепи в черзі»; на дошці — разом із ботовими.</p><div class="qgrid">' +
      f('q1', 'Причіп', '<input id="q1" list="q1l" autocomplete="off" placeholder="номер причепа"><datalist id="q1l">' + tr.map(p => '<option value="' + esc(p.plate || p.id) + '">' + esc([p.id !== p.plate ? p.id : '', p.type].filter(Boolean).join(' · ')) + '</option>').join('') + '</datalist>') +
      f('q2', 'Завантажено', '<input id="q2" type="date" value="' + today + '" max="' + today + '">') +
      f('q3', 'Звідки', '<input id="q3" placeholder="місто завантаження">') + f('q4', 'Куди', '<input id="q4" placeholder="місто, країна">') +
      (board && board.money !== false ? f('q5', 'Клієнт', '<input id="q5" list="q5l" autocomplete="off"><datalist id="q5l">' + [...new Set((board.trucks || []).flatMap(x => [x.trip, x.next, x.last]).filter(Boolean).map(t => t.client).filter(Boolean))].map(c => '<option value="' + esc(c) + '">').join('') + '</datalist>') : '') +
      f('q6', 'Вантаж', '<input id="q6" placeholder="напр. хімія, 16 т">') + f('q7', 'Перехід', '<input id="q7" placeholder="Ягодин, Устилуг…">') +
      '<div class="field qadr"><label class="tfchk"><input type="checkbox" id="q8"> АДР</label></div>' +
      f('q9', 'Примітка', '<input id="q9" placeholder="напр. вивантажити до 27.11, контакт на складі">', 'span2') + '</div>' +
      '<p class="msg" role="alert" id="qMsg"></p><div class="ask-btns"><button class="btn" data-a="0">Скасувати</button><button class="primary" data-a="1">Записати в чергу</button></div></div>';
    const q = s2 => w.querySelector(s2), close = () => w.remove();
    w.onclick = async e => {
      if (e.target === w || e.target.closest('[data-a="0"]')) return close();
      if (!e.target.closest('[data-a="1"]')) return;
      const v = id => (q('#' + id) ? q('#' + id).value.trim() : '');
      const rec = { trailer: v('q1'), load: v('q2'), from: v('q3'), to: v('q4'), client: v('q5'), cargo: v('q6'), cross: v('q7'), adr: q('#q8').checked, note: v('q9') };
      const miss = [!rec.trailer && 'причіп', !rec.load && 'дата завантаження', !rec.from && 'звідки', !rec.to && 'куди'].filter(Boolean);
      if (miss.length) { q('#qMsg').textContent = 'Заповніть: ' + miss.join(', '); return; }
      const bt = q('[data-a="1"]'); bt.disabled = true; busy(true);
      try { await api('queue.add', { rec, opId: 'QA-' + newId().slice(0, 16) }); close(); toast('✔ Причіп ' + esc(rec.trailer) + ' записано в чергу.'); board = null; try { store.set('boardCache', ''); } catch (er) {} openBoard(true); }
      catch (er) { q('#qMsg').textContent = er.message; bt.disabled = false; } finally { busy(false); }
    };
    w.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } });
    dlgOpener = document.activeElement; document.body.appendChild(w); q('#q1').focus();
  }
  /* ── Меню розділів замість плиток (ідея власниці №8, v47): групи, закріплене, бейджі; ≥1280 — постійне ліворуч, 768–1279 — значки + шухляда, телефон — ☰ ── */
  const NAV_G = [['Перевезення', 'truck'], ['Водії', 'user'], ['Гроші', 'money'], ['Техніка', 'wrench'], ['Довідники', 'book'], ['Керування', 'shield']];
  const NAV_FOLD = { 4: true };   // «Довідники» згорнуті за замовчуванням
  const OFF = ['адмін', 'керівник', 'логіст', 'бухгалтер', 'механік'], LKA = ['адмін', 'керівник', 'логіст'], KA = ['адмін', 'керівник'];
  const NAV = [
    { id: 'home', t: 'Головна', ico: 'home', roles: OFF },
    { id: 'board', t: 'Дошка машин', g: 0, ico: 'board', roles: ['адмін', 'керівник', 'механік', 'логіст'] },   // v54: дошка повертається логісту за прототипом (рішення 27.11)   // v52: у логіста дошка = головна «Машини зараз» (рішення власниці 27.11)
    { id: 'sheet:Заявки', t: 'Заявки', g: 0, sheet: 'Заявки', ico: 'inbox', roles: LKA, hideFor: ['логіст'] },   // v57.1 (власниця 30.11): окремої вкладки не треба — заявки вносяться в рейси, файли — у папці рейсу
    { id: 'sheet:Рейси', t: 'Рейси', g: 0, sheet: 'Рейси', ico: 'route', roles: ['адмін', 'керівник', 'логіст'] },
    { id: 'sheet:Кругорейси', t: 'Кругорейси', g: 0, sheet: 'Кругорейси', ico: 'loop', roles: KA },   // v53: у логіста кругорейс — у рейсі (автономер), окремої вкладки немає
    { id: 'calc', t: 'Калькулятор', g: 0, ico: 'calc', roles: LKA },
    { id: 'trv', t: 'Виїзди', g: 0, ico: 'route', roles: ['адмін', 'бухгалтер'] },   // v58.12: маршрутні листи й накази (власниця 04.12)
    { id: 'probs', t: 'Проблеми водіїв', g: 1, ico: 'alert', roles: LKA, hideFor: ['логіст'] },   // v57.1 (власниця 30.11): у логіста — не в меню, архів (пошук); проблеми — на дошці й у панелі
    { id: 'exp', t: 'Витрати водіїв', g: 1, ico: 'receipt', roles: ['адмін', 'керівник'] },   // v54: у логіста поки сховано (рішення 28.11)
    { id: 'drivers', t: 'Водії', g: 1, gL: 1, ico: 'user', roles: ['адмін', 'керівник', 'логіст', 'механік'] },   // v53: документи водіїв, дні за кордоном 90/180
    { id: 'sheet:Водій на авто', t: 'Водій на авто', g: 1, sheet: 'Водій на авто', ico: 'user', roles: ['логіст'], hideFor: ['логіст'] },   // v57.1: історія «хто на якій машині» — у картці водія / машини
    { id: 'clients', t: 'Клієнти', g: 4, gL: 2, ico: 'money', roles: ['логіст'] },   // v57.1: Клієнти + фільтр «з боргом» замість окремих «Боржників»
    { id: 'debts', t: 'Боржники', g: 2, gL: 2, hideFor: ['логіст'], sub: 'c', ico: 'money', roles: ['адмін', 'керівник', 'логіст'] },
    { id: 'inv', t: 'До виставлення', g: 2, sub: 'c', ico: 'doc', roles: ['адмін', 'керівник', 'бухгалтер'], hideFor: ['бухгалтер'] },
    { id: 'sheet:Готівка від клієнтів', t: 'Готівка від клієнтів', g: 2, sub: 'c', sheet: 'Готівка від клієнтів', ico: 'money', roles: ['бухгалтер'], hideFor: ['бухгалтер'] },
    { id: 'sheet:Нарахування', t: 'Нарахування', g: 2, sub: 'w', sheet: 'Нарахування', ico: 'table', roles: KA },
    { id: 'sheet:Виплати й доплати', t: 'Виплати й доплати', g: 2, sub: 'w', sheet: 'Виплати й доплати', ico: 'table', roles: ['адмін', 'керівник', 'бухгалтер'], hideFor: ['бухгалтер'] },
    { id: 'sheet:Рухи коштів', t: 'Рухи коштів', g: 2, sub: 'k', sheet: 'Рухи коштів', ico: 'table', roles: ['адмін', 'керівник', 'бухгалтер'], hideFor: ['бухгалтер'] },
    { id: 'park', t: 'Парк', g: 3, gL: 1, ico: 'truck', roles: ['адмін', 'керівник', 'логіст', 'механік'] },   // v53: тягачі й причепи — характеристики й документи
    { id: 'docs', t: 'Документи', g: 3, gL: 1, ico: 'doc', roles: ['адмін', 'керівник', 'механік', 'логіст'] },   // v57.1: і в логіста — матриця як «зелена карта» (власниця 30.11)   // v53: у логіста — «Парк» і «Водії»
    { id: 'sheet:Авто', t: 'Авто', g: 3, sheet: 'Авто', ico: 'truck', roles: ['адмін', 'механік'] },
    { id: 'sheet:Причепи', t: 'Причепи', g: 3, sheet: 'Причепи', ico: 'table', roles: ['механік'] },
    { id: 'sheet:Спідометр і пальне', t: 'Спідометр і пальне', g: 3, sheet: 'Спідометр і пальне', ico: 'table', roles: ['механік'] },
    { id: 'sheet:Клієнти', t: 'Клієнти', g: 4, gL: 2, ordL: -1, hideFor: ['логіст', 'бухгалтер'], sheet: 'Клієнти', ico: 'table', roles: ['адмін', 'керівник', 'логіст', 'бухгалтер'] },

    { id: 'sheet:Працівники', t: 'Працівники', g: 4, sheet: 'Працівники', ico: 'table', roles: ['адмін'] },
    { id: 'sheet:Користувачі', t: 'Користувачі', g: 4, sheet: 'Користувачі', ico: 'table', roles: ['адмін'] },
    { id: 'codes', t: 'Видати код', g: 5, ico: 'key', roles: KA },
    { id: 'sheet:Журнал змін', t: 'Журнал змін', g: 5, sheet: 'Журнал змін', ico: 'table', roles: KA },
    { id: 'health', t: 'Здоров\'я програми', g: 5, ico: 'pulse', roles: KA }
  ];
  const PINS_DEF = { 'логіст': ['board', 'sheet:Рейси', 'calc', 'clients'],   /* v52: дошка в логіста = головна */ 'керівник': ['board', 'probs', 'exp', 'debts'], 'адмін': ['health', 'board', 'codes', 'sheet:Журнал змін'], 'бухгалтер': [], 'механік': ['board', 'docs'] };
  const ICO = { home: 'M3 11l9-7 9 7M5 10v10h5v-6h4v6h5V10', board: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', inbox: 'M3 13l3-8h12l3 8v6H3zM3 13h5l1 3h6l1-3h5',
    route: 'M6 20a2 2 0 100-4 2 2 0 000 4zM18 8a2 2 0 100-4 2 2 0 000 4zM6 16V9a3 3 0 013-3h7M18 8v7a3 3 0 01-3 3H8', loop: 'M4 12a8 8 0 0114-5.3M20 12a8 8 0 01-14 5.3M18 3v4h-4M6 21v-4h4',
    calc: 'M6 3h12a1 1 0 011 1v16a1 1 0 01-1 1H6a1 1 0 01-1-1V4a1 1 0 011-1zM8 7h8M8 12h.01M12 12h.01M16 12h.01M8 16h.01M12 16h.01M16 16h.01', alert: 'M12 4l9 16H3zM12 10v4M12 17h.01',
    receipt: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6M9 16h3', user: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21a8 8 0 0116 0', money: 'M3 6h18v12H3zM12 15a3 3 0 100-6 3 3 0 000 6zM6 9v.01M18 15v.01',
    doc: 'M14 3H6a1 1 0 00-1 1v16a1 1 0 001 1h12a1 1 0 001-1V8zM14 3v5h5M9 13h6M9 17h4', truck: 'M3 16V7a1 1 0 011-1h10v10M14 9h4l3 3v4h-7M6.5 18.5a1.5 1.5 0 100-3 1.5 1.5 0 000 3zm11 0a1.5 1.5 0 100-3 1.5 1.5 0 000 3z',
    table: 'M4 5h16v14H4zM4 10h16M4 15h16M10 5v14', wrench: 'M14.7 6.3a1 1 0 000 1.4l1.6 1.6a1 1 0 001.4 0l3.8-3.8a6 6 0 01-7.9 7.9l-6.9 6.9a2.1 2.1 0 01-3-3l6.9-6.9a6 6 0 017.9-7.9z', book: 'M4 19.5A2.5 2.5 0 016.5 17H20V2H6.5A2.5 2.5 0 004 4.5zM4 19.5A2.5 2.5 0 006.5 22H20v-5',
    shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z', key: 'M8 15a4 4 0 110-8 4 4 0 010 8zM12 11h9M18 11v3M21 11v3', pulse: 'M3 12h4l2-5 4 10 2-5h6',
    star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z', menu: 'M4 6h16M4 12h16M4 18h16', left: 'M15 6l-6 6 6 6', right: 'M9 6l6 6-6 6', x: 'M6 6l12 12M18 6L6 18' };
  const ico = k => '<svg class="nico" viewBox="0 0 24 24" aria-hidden="true"><path d="' + (ICO[k] || ICO.table) + '"/></svg>';
  let navCur = 'home', navOpenNow = false, navOpener = null, navBadge = {}, navGOpen = {};
  const isOffice = () => !!me && me.role !== 'водій' && OFF.indexOf(me.role) >= 0;
  const navItems = () => { const can = new Set(sheets.map(s => s.name)); return NAV.filter(n => n.roles.indexOf(me.role) >= 0 && (!n.sheet || can.has(n.sheet))).map(n => n.id === 'home' && me.role === 'бухгалтер' ? { ...n, t: 'Зробити' } : n); };
  const navHref = id => '#' + (id.indexOf('sheet:') === 0 ? 'sheet/' + encodeURIComponent(id.slice(6)) : id);
  const navPins = () => { let p = null; try { p = JSON.parse(store.get('pins_' + me.login) || 'null'); } catch (e) {} const ok = new Set(navItems().filter(n => (n.hideFor || []).indexOf(me.role) < 0).map(n => n.id)); return (p || PINS_DEF[me.role] || []).filter(id => ok.has(id) && id !== 'home').slice(0, 4); };
  const navDocked = () => window.innerWidth >= 1280 && !document.body.classList.contains('nav-mini');
  const navDrawerMode = () => !navDocked();
  /** Згорнути до значків: людина вибрала, або відкрита бокова панель рейсу на екрані < 1440 px. */
  function navAuto() {
    if (!isOffice()) return;
    const mini = store.get('navMini') === '1' || (document.body.classList.contains('bpanel-on') && window.innerWidth < 1440) ||
      (store.get('navMini') !== '0' && !!me && me.role === 'логіст' && !!$('m51') && !$('home').hidden && window.innerWidth < 1680);   // v51 (макет v0.5): на головній логіста меню — значками, статуси на всю сторінку
    document.body.classList.toggle('nav-mini', mini);
    if (navOpenNow && navDocked()) navClose(true);
    const n = $('nav'); if (!navOpenNow) { if (navDrawerMode()) { n.removeAttribute('role'); n.removeAttribute('aria-modal'); n.setAttribute('aria-hidden', 'true'); n.inert = true; } else { n.removeAttribute('aria-hidden'); n.inert = false; } }
  }
  function navBadgeHtml(id, rail) {
    const b = navBadge[id]; if (!b || !b.n) return '';
    return rail ? '<span class="nbdot ' + (b.bad ? 'bad' : '') + '" aria-hidden="true"></span>' : '<span class="nbadge' + (b.bad ? ' bad' : '') + '" aria-hidden="true">' + b.n + '</span>';
  }
  const navLabel = n => n.t + (navBadge[n.id] && navBadge[n.id].n ? ', ' + navBadge[n.id].label : '');
  function navLink(n, pinned) {
    const on = navCur === n.id;
    return '<li class="nav-li"><a class="nav-a' + (on ? ' on' : '') + '" href="' + navHref(n.id) + '" data-nav="' + esc(n.id) + '"' + (on && !pinned ? ' aria-current="page"' : '') + ' aria-label="' + esc(navLabel(n)) + '">' + ico(n.ico) + '<span class="nav-t">' + esc(n.t) + '</span>' + navBadgeHtml(n.id) + (n.sheet ? '<span class="nav-sh" aria-hidden="true" title="таблиця">▦</span>' : '') + '</a>' +
      (n.id !== 'home' ? '<button type="button" class="nav-pin" data-pin="' + esc(n.id) + '" aria-pressed="' + (navPins().indexOf(n.id) >= 0) + '" aria-label="' + (navPins().indexOf(n.id) >= 0 ? 'Відкріпити ' : 'Закріпити ') + esc(n.t) + '" title="' + (navPins().indexOf(n.id) >= 0 ? 'Відкріпити' : 'Закріпити вгорі') + '">' + ico('star') + '</button>' : '') + '</li>';
  }
  /* v57.1 (власниця 30.11): меню логіста — Перевезення (Дошка → Заявки → Рейси → Калькулятор) · Водії й парк · Клієнти й боржники */
  const NAV_GL = [['Перевезення', 'truck'], ['Водії й парк', 'user'], ['Клієнти', 'money']];
  const navLg = () => !!me && me.role === 'логіст';
  const navGs = () => navLg() ? NAV_GL : NAV_G, gOf = n => navLg() ? (n.gL != null ? n.gL : n.g === 0 ? 0 : -1) : n.g;
  function navRender() {
    if (!isOffice()) return;
    const NAV_G = navGs();
    const items = navItems().filter(n => (n.hideFor || []).indexOf(me.role) < 0).sort((a, b) => navLg() ? (a.ordL || 0) - (b.ordL || 0) : 0), pins = navPins(), home = items.find(n => n.id === 'home');
    let h = '<div class="nav-dh"><span class="logo" aria-hidden="true"></span><b>Розділи</b><button type="button" class="nav-x" id="navX" aria-label="Закрити меню (Esc)">' + ico('x') + '</button></div><div class="nav-sc">';
    h += '<ul class="nav-ul">' + navLink(home) + '</ul>';
    // v48: розгорнуте меню — одна стабільна мапа без дублів; закріплене (зірочка) — у смузі значків і на головній бухгалтера/механіка
    NAV_G.forEach((g, gi) => {
      const l = items.filter(n => gOf(n) === gi); if (!l.length) return;
      if (l.length === 1) { h += '<div class="nav-g nav-one" data-g="' + gi + '"><h2 class="nav-gh nav-gs" id="navG' + gi + '" aria-label="' + esc(g[0]) + '">' + ico(g[1]) + '<span aria-hidden="true">' + esc(g[0].toLocaleUpperCase('uk')) + '</span></h2><ul class="nav-ul nav-flat" aria-labelledby="navG' + gi + '">' + navLink(l[0]) + '</ul></div>'; return; }   // група з одним пунктом — маленький заголовок без згортання (v48)
      const open = navGOpen[gi] != null ? navGOpen[gi] : !NAV_FOLD[gi] || l.some(n => n.id === navCur);
      let prev = null; const lis = l.map(n => { const sep = prev && n.sub && prev.sub && n.sub !== prev.sub; prev = n; return (sep ? '<li class="nav-sep" role="presentation"></li>' : '') + navLink(n); }).join('');
      h += '<div class="nav-g" data-g="' + gi + '"><h2 class="nav-gh"><button type="button" class="nav-gb" id="navG' + gi + '" aria-expanded="' + open + '" aria-controls="navGL' + gi + '" aria-label="' + esc(g[0]) + '">' + ico(g[1]) + '<span aria-hidden="true">' + esc(g[0].toLocaleUpperCase('uk')) + '</span><svg class="nav-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button></h2>' +
        '<ul class="nav-ul" id="navGL' + gi + '" aria-labelledby="navG' + gi + '"' + (open ? '' : ' hidden') + '>' + lis + '</ul></div>';
    });
    h += '</div><button type="button" class="nav-mini-b" id="navMiniB" aria-label="Згорнути меню до значків">' + ico('left') + '<span>Згорнути меню</span></button>';
    $('nav').innerHTML = h;
    // смуга значків: Головна, закріплене, групи
    let r = '<button type="button" class="rail-b rail-open" id="railOpen" aria-label="Усі розділи" title="Усі розділи" aria-expanded="false" aria-controls="nav">' + ico('menu') + '</button>';
    r += [home].concat(pins.map(id => items.find(n => n.id === id))).map(n => '<a class="rail-b' + (navCur === n.id ? ' on' : '') + '" href="' + navHref(n.id) + '" data-nav="' + esc(n.id) + '"' + (navCur === n.id ? ' aria-current="page"' : '') + ' aria-label="' + esc(navLabel(n)) + '" title="' + esc(n.t) + '">' + ico(n.ico) + navBadgeHtml(n.id, true) + '</a>').join('');
    r += '<span class="rail-sep" aria-hidden="true"></span>' + NAV_G.map((g, gi) => items.some(n => gOf(n) === gi) ? '<button type="button" class="rail-b' + (items.some(n => gOf(n) === gi && n.id === navCur) ? ' on' : '') + '" data-railg="' + gi + '" aria-label="' + esc(g[0]) + '" title="' + esc(g[0]) + '">' + ico(g[1]) + '</button>' : '').join('');
    $('navRail').innerHTML = r;
    $('nav').hidden = false; $('navRail').hidden = false; $('navBtn').hidden = false; navAuto();
  }
  /** Перехід у розділ з меню, пошуку чи #адреси. */
  function navGo(id) {
    if (!me) return;
    lastNav = id;
    navClose(); closeUser();
    const it = NAV.find(n => n.id === id);
    if (!it || navItems().indexOf(it) < 0) { if (id !== 'home') toast('Розділу «' + esc(it ? it.t : id) + '» у вашій ролі немає.'); return renderHome(); }
    if (it.sheet) return openSheet({ title: it.t, sheet: it.sheet }).then(navFocusH1);
    const go = { home: renderHome, board: () => openBoard(), calc: openCalc, probs: openProbs, exp: () => openExp(), debts: () => openDebts(), inv: () => openInv(), trv: () => openTrv(), docs: () => openDocs2(), clients: () => openClients2(), park: () => openPark('park'), drivers: () => openPark('drivers'), codes: openCodes, health: openHealth }[id];
    const r = go ? go() : renderHome(); navFocusH1(); return r;
  }
  function navFocusH1() { setTimeout(() => { if (document.querySelector('.ask-wrap')) return; const s = document.querySelector('main > section:not([hidden])'), h = s && s.querySelector('h1'); if (h && !h.contains(document.activeElement) && (!document.activeElement || document.activeElement === document.body || $('nav').contains(document.activeElement) || $('navRail').contains(document.activeElement) || $('gs').contains(document.activeElement))) { h.tabIndex = -1; h.focus({ preventScroll: true }); } }, 60); }
  const SCR_NAV = { home: 'home', board: 'board', calc: 'calc', probs: 'probs', exp: 'exp', debts: 'debts', clients2: 'clients', bank: 'debts', inv: 'inv', trv: 'trv', docs: 'docs', docs2: 'docs', codes: 'codes', health: 'health', park: 'park' };
  /** Поточний пункт: aria-current + маркер; вкладені екрани (рейс, виписка банку) — батьківський пункт. */
  function navMark(scr) {
    if (!isOffice()) return;
    let id = SCR_NAV[scr]; if (scr === 'view' && current) id = 'sheet:' + current.sheet; if (!id) id = navCur;
    const it = NAV.find(n => n.id === id); $('scrName').textContent = it ? it.t : (scr === 'trip' ? 'Рейс' : '');
    if (id === navCur && $('nav').innerHTML) return; navCur = id;
    document.querySelectorAll('#nav [data-nav], #navRail [data-nav]').forEach(a => { const on = a.dataset.nav === id; a.classList.toggle('on', on); if (on && !a.closest('.nav-pins')) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    document.querySelectorAll('#navRail [data-railg]').forEach(b => b.classList.toggle('on', !!(it && it.g === +b.dataset.railg)));
    if (it && it.g != null && $('navGL' + it.g) && $('navGL' + it.g).hidden) { navGOpen[it.g] = true; $('navGL' + it.g).hidden = false; $('navG' + it.g).setAttribute('aria-expanded', 'true'); }
  }
  function navOpen(g) {
    if (!isOffice()) return;
    if (navDocked()) { const a = $('nav').querySelector('[aria-current="page"]') || $('nav').querySelector('a'); if (a) a.focus(); return; }
    navOpener = document.activeElement; navOpenNow = true;
    const n = $('nav'); n.classList.add('open'); n.inert = false; n.removeAttribute('aria-hidden'); n.setAttribute('role', 'dialog'); n.setAttribute('aria-modal', 'true');
    $('navScrim').hidden = false; document.body.classList.add('nav-open'); $('navBtn').setAttribute('aria-expanded', 'true'); if ($('railOpen')) $('railOpen').setAttribute('aria-expanded', 'true');
    const mn = document.querySelector('main'); if (mn) mn.inert = true; document.querySelector('header.top').inert = true; $('navRail').inert = true;
    let f = null;
    if (g != null && $('navGL' + g)) { navGOpen[g] = true; $('navGL' + g).hidden = false; $('navG' + g).setAttribute('aria-expanded', 'true'); f = $('navGL' + g).querySelector('a'); $('navG' + g).scrollIntoView({ block: 'nearest' }); }
    f = f || n.querySelector('[aria-current="page"]') || n.querySelector('a');
    const fo = () => { if (f && navOpenNow && !n.contains(document.activeElement)) f.focus(); }; setTimeout(fo, 20); setTimeout(fo, 240);
  }
  function navClose(silent) {
    if (!navOpenNow) return; navOpenNow = false;
    const n = $('nav'); n.classList.remove('open'); n.removeAttribute('role'); n.removeAttribute('aria-modal');
    $('navScrim').hidden = true; document.body.classList.remove('nav-open'); $('navBtn').setAttribute('aria-expanded', 'false'); if ($('railOpen')) $('railOpen').setAttribute('aria-expanded', 'false');
    const mn = document.querySelector('main'); if (mn && !document.querySelector('.ask-wrap')) mn.inert = false; document.querySelector('header.top').inert = false; $('navRail').inert = false;
    navAuto();
    if (!silent && navOpener && navOpener.isConnected) try { navOpener.focus(); } catch (e) {}
  }
  function navPinToggle(id) {
    let p = navPins(); const it = NAV.find(n => n.id === id);
    if (p.indexOf(id) >= 0) p = p.filter(x => x !== id); else { if (p.length >= 4) { toast('Закріпити можна до 4 розділів — спершу відкріпіть один.'); return; } p.push(id); }
    store.set('pins_' + me.login, JSON.stringify(p));
    const wasOpen = navOpenNow; navRender(); if (wasOpen) { navOpenNow = false; navOpen(); }
    const b = $('nav').querySelector('.nav-g [data-pin="' + id + '"], .nav-flat [data-pin="' + id + '"], .nav-ul:not(.nav-pins) [data-pin="' + id + '"]'); if (b) b.focus();
    toast(p.indexOf(id) >= 0 ? '«' + esc(it.t) + '» закріплено вгорі меню.' : '«' + esc(it.t) + '» відкріплено.');
  }
  /** Бейджі: лише «хтось чекає на мою дію», з даних, що головна вже має (дошка / панель дня). */
  function navBadges() {
    if (!isOffice()) return; const nb = {};
    const T = board && board.trucks ? board.trucks : null;
    if (T && LKA.indexOf(me.role) >= 0) {
      const n = T.reduce((a, x) => a + x.problems.filter(p => p.k === 'drv' && p.urgent).length, 0); nb.probs = { n, bad: true, label: n + ' ' + plural(n, 'нова', 'нові', 'нових') };
      const pkX = pk ? (pk.docs && pk.docs.over != null ? pk.docs.over : [].concat(pk.trucks.filter(t => t.active), pk.trailers || [], pk.drivers).reduce((a, x) => a + (x.docs || []).filter(d => !d.missing && !d.odd && d.left != null && d.left < 0).length, 0)) : null;   // правило 1 (08.12): серверне число з причепами — як у «Документах» і на головних
      if (pkX == null && !navBadges._pk) { navBadges._pk = 1; api('park').then(r => { if (!pk) { pk = pkNorm(r); pk._at = Date.now(); } navBadges(); }).catch(() => {}); }   // фінальна перевірка 01.12: одне джерело — «Парк» (машини + водії), на будь-якій вкладці
      const dh = pkX;   // v57.1: одне джерело — як на головній і в «Документах» (машини + водії)
      if (dh != null) nb.docs = { n: dh, bad: true, label: 'прострочено документів: ' + dh };   // v57.1 (01.12): без «запасного» підрахунку з дошки — він давав 1 замість 6 на вкладках, відкритих не з головної
      else if (!navBadges._f) { navBadges._f = 1; let c = null; try { c = JSON.parse(store.get('homeL_' + me.login) || 'null'); } catch (e) {} if (c && !homeL) { homeL = c; if (c.docsHot) docNorm(c.docsHot); return navBadges(); } hHomeFetch(false, () => false).then(navBadges); }
    }
    if (panel && KA.indexOf(me.role) >= 0) {
      const p = panel; if (p.problems && !p.problems.error) nb.probs = { n: p.problems.fresh, bad: true, label: p.problems.fresh + ' ' + plural(p.problems.fresh, 'нова', 'нові', 'нових') };
      if (p.exp && !p.exp.error) nb.exp = { n: p.exp.fresh, label: p.exp.fresh + ' на перевірку' };
      if (p.docs && !p.docs.error) nb.docs = { n: p.docs.over, bad: true, label: 'прострочено: ' + p.docs.over };
      if (p.debts && !p.debts.error && me.role === 'керівник') nb.debts = { n: p.debts.clients, label: p.debts.clients + ' ' + plural(p.debts.clients, 'клієнт', 'клієнти', 'клієнтів') + ' з простроченням' };
    }
    if (JSON.stringify(nb) === JSON.stringify(navBadge)) return; navBadge = nb; if (!navOpenNow) navRender();
  }
  const plural = (n, a, b, c) => { const m = n % 10, h = n % 100; return m === 1 && h !== 11 ? a : m >= 2 && m <= 4 && (h < 10 || h >= 20) ? b : c; };
  $('nav').addEventListener('click', e => {
    const pb = e.target.closest('[data-pin]'); if (pb) { e.preventDefault(); navPinToggle(pb.dataset.pin); return; }
    const gb = e.target.closest('button.nav-gb'); if (gb) { const gi = +gb.closest('.nav-g').dataset.g, ul = $('navGL' + gi), open = ul.hidden; ul.hidden = !open; gb.setAttribute('aria-expanded', String(open)); navGOpen[gi] = open; return; }
    if (e.target.closest('#navX')) { navClose(); return; }
    if (e.target.closest('#navMiniB')) { store.set('navMini', '1'); navAuto(); const r = $('railOpen'); if (r) r.focus(); return; }
    const a = e.target.closest('a[data-nav]'); if (a && !(e.ctrlKey || e.metaKey || e.shiftKey || e.button === 1)) { e.preventDefault(); navGo(a.dataset.nav); }
  });
  $('navRail').addEventListener('click', e => {
    if (e.target.closest('#railOpen')) { if (window.innerWidth >= 1280) { store.set('navMini', '0'); document.body.classList.remove('nav-mini'); navAuto(); if (!navDocked()) navOpen(); else { const a = $('nav').querySelector('a'); if (a) a.focus(); } } else navOpen(); return; }
    const g = e.target.closest('[data-railg]'); if (g) { navOpen(+g.dataset.railg); return; }
    const a = e.target.closest('a[data-nav]'); if (a && !(e.ctrlKey || e.metaKey || e.shiftKey)) { e.preventDefault(); navGo(a.dataset.nav); }
  });
  $('navBtn').onclick = () => navOpenNow ? navClose() : navOpen();
  $('navScrim').onclick = () => navClose();
  $('brand').addEventListener('click', e => { e.preventDefault(); if (me && !(e.ctrlKey || e.metaKey)) { if (isOffice()) navGo('home'); else renderHome(); } });
  $('nav').addEventListener('keydown', e => {
    if (!navOpenNow || e.key !== 'Tab') return;
    const fs = [...$('nav').querySelectorAll('a[href], button')].filter(x => x.offsetParent !== null && !x.closest('[hidden]')); if (!fs.length) return;
    const a = fs[0], z = fs[fs.length - 1];
    if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
  });
  // #адреса (Ctrl+клік по пункту меню → нова вкладка): після входу відкрити той розділ
  const hashId = () => { const h = decodeURIComponent((location.hash || '').slice(1)); if (!h) return ''; if (h.indexOf('sheet/') === 0) return 'sheet:' + h.slice(6); return NAV.some(n => n.id === h) ? h : ''; };
  let navHashPending = hashId();
  const clearHash = () => { try { if (location.hash) history.replaceState(history.state, '', location.pathname + location.search); } catch (e) {} };
  window.addEventListener('hashchange', () => { const id = hashId(); if (!id || !isOffice()) return; clearHash(); navGo(id); window.scrollTo(0, 0); setTimeout(() => window.scrollTo(0, 0), 30); });   // 01.12: #home/#board збігаються з id розділів — браузер прокручував до них
  window.addEventListener('resize', () => { if (isOffice()) { navAuto(); if (hHome && !$('home').hidden && hRole() && hPhoneWas !== hPhone()) logDraw(); } });

  /* ── Ім'я ▾: розмір тексту й тема, сповіщення, вийти ── */
  function closeUser(focus) { const p = $('userPop'); if (p.hidden) return; p.hidden = true; $('userBtn').setAttribute('aria-expanded', 'false'); if (focus) $('userBtn').focus(); }
  $('userBtn').onclick = () => { const p = $('userPop'), open = p.hidden; p.hidden = !open; $('userBtn').setAttribute('aria-expanded', String(open)); if (open) { const f = p.querySelector('button'); if (f) f.focus(); } };
  $('userPop').addEventListener('click', e => { const b = e.target.closest('[data-um]'); if (!b) return; const a = b.dataset.um; closeUser();
    if (a === 'viewas') return viewAsOpen();
    if (a === 'viewback') return viewBack();
    if (a === 'home2') { if (l2Want()) store.del(L2K); else store.set(L2K, '1'); try { const u = new URL(location.href); if (u.searchParams.has('home')) { u.searchParams.delete('home'); history.replaceState(null, '', u.pathname + u.search + u.hash); } } catch (e) {} userRender(); toast(l2Want() ? 'Увімкнено нову головну. Повернути звичну — у цьому ж меню.' : 'Повернуто звичну головну.'); return navGo('home'); }
    if (a === 'viewswitch') { store.set('vaReopen', '1'); return viewBack(); }   // з перегляду — одразу інша роль (власниця 23.11)
    if (a === 'view') $('fontBtn').onclick(); else if (a === 'push') openPush(); else if (a === 'logout') askLogout(); else if (a === 'logoutAll') $('logoutAll').onclick(); else if (a === 'tour') { store.del('tour1_' + me.role); tour(); } });
  $('userPop').addEventListener('keydown', e => { const bs = [...$('userPop').querySelectorAll('button')].filter(b => !b.hidden), i = bs.indexOf(document.activeElement);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); bs[(i + (e.key === 'ArrowDown' ? 1 : -1) + bs.length) % bs.length].focus(); } });
  document.addEventListener('click', e => { if (!$('umenu').contains(e.target)) closeUser(); if (!$('gs').contains(e.target) && e.target !== $('gsBtn') && !$('gsBtn').contains(e.target)) gsHide(); });
  function userRender() {
    if (!isOffice()) { $('umenu').hidden = true; return; }
    $('umenu').hidden = false; $('uName').textContent = me.name; $('uAva').textContent = String(me.name || '?').trim().charAt(0).toUpperCase(); $('uPopName').textContent = me.name; $('uPopRole').textContent = me.role;
    $('umPush').hidden = KA.concat(['логіст']).indexOf(me.role) < 0 || !!me.viewAs;
    $('umViewAs').hidden = me.role !== 'адмін' || !!me.viewAs;
    $('umHome2').hidden = true;
    $('umViewSw').hidden = $('umViewBack').hidden = !me.viewAs; $('umLogout').hidden = $('umLogoutAll').hidden = !!me.viewAs;
    if (me.role === 'адмін' && !me.viewAs && store.get('vaReopen')) { store.del('vaReopen'); setTimeout(viewAsOpen, 300); }
    $('gs').hidden = false; $('gsBtn').hidden = false;
  }

  /* ── Пошук у шапці: лише по даних дошки на пристрої + назви розділів; «Шукати в усіх рейсах…» — аркуш «Рейси» з пошуком ── */
  let gsRes = [], gsAct = -1;
  const gsNorm = s => String(s || '').toLowerCase().replace(/[\s\-]+/g, '');
  function gsFind(q) {
    const out = [], nq = gsNorm(q), lq = q.trim().toLowerCase(); if (!lq) return out;
    const has = s => s && (String(s).toLowerCase().indexOf(lq) >= 0 || (nq.length >= 3 && gsNorm(s).indexOf(nq) >= 0));
    if (!board && isOffice()) { try { const c = JSON.parse(store.get('boardCache') || 'null'); if (c && c.login === me.login) board = c.b; } catch (e) {} }
    const T = board && board.trucks ? board.trucks : [], seenT = {}, seenD = {}, seenC = {};
    T.forEach(x => { if (has(x.id) || has(x.plate) || has(x.trailer)) { seenT[x.id] = 1; out.push({ g: 'Машини', t: x.id + (x.plate ? ' · ' + x.plate : ''), s: [x.drivers.map(d => d.name).join(', '), x.trip ? tripTextP(x.trip) : 'вільна'].filter(Boolean).join(' · '), run: () => boardTruck(x.id) }); } });
    T.forEach(x => [x.trip, x.next, x.last].filter(Boolean).forEach(t => { if (t.order || seenT['r' + t.id]) return; if (has(t.id) || has(t.from) || has(t.to)) { seenT['r' + t.id] = 1; out.push({ g: 'Рейси', t: t.id + ' · ' + tripTextP(t), s: x.id + (t.load ? ' · завантаження ' + dd(t.load) : ''), run: () => openTrip(t.id, 'board') }); } }));
    T.forEach(x => x.drivers.forEach(d => { if (has(d.name) && !seenD[d.name]) { seenD[d.name] = 1; out.push({ g: 'Водії', t: d.name, s: 'машина ' + x.id, run: () => { bFilter = 'all'; store.set('bFilter', 'all'); $('bSearch').value = d.name; openBoard(); } }); } }));
    T.forEach(x => [x.trip, x.next, x.last].filter(Boolean).forEach(t => { if (t.client && has(t.client) && !seenC[t.client]) { seenC[t.client] = 1; out.push({ g: 'Клієнти', t: t.client, s: 'рейси клієнта', run: () => openSheetQ('Рейси', t.client) }); } }));
    ((board && board.waiting) || []).forEach(z => { if (has(z.id) || has(z.from) || has(z.to) || has(z.client)) out.push({ g: 'Заявки без машини', t: tripTextP(z) + (z.load ? ' · ' + dd(z.load) : ''), s: [z.id, z.client, z.status || 'нова'].filter(Boolean).join(' · '), run: () => canTrip() ? orderToTrip(z.id) : openSheetQ('Заявки', z.id) }); });   // v48
    navItems().forEach(n => { if (has(n.t)) out.push({ g: 'Розділи', t: n.t, s: n.sheet ? 'таблиця' : '', run: () => navGo(n.id) }); });
    const lim = {}; const res = out.filter(r => (lim[r.g] = (lim[r.g] || 0) + 1) <= 5);
    if (sheets.some(s => s.name === 'Рейси')) res.push({ g: '', t: 'Шукати «' + q.trim() + '» в усіх рейсах…', s: '', all: true, run: () => openSheetQ('Рейси', q.trim()) });
    return res;
  }
  const tripTextP = t => (t.from || '?') + ' → ' + (t.to || '?');
  async function openSheetQ(sheet, q) { const it = NAV.find(n => n.sheet === sheet); await openSheet({ title: it ? it.t : sheet, sheet }); if (current && current.sheet === sheet) { $('search').value = q; renderTable(); } }
  function gsDraw() {
    const q = $('gsIn').value, L = $('gsList');
    gsRes = gsFind(q); gsAct = gsRes.length ? 0 : -1;
    if (!q.trim()) { L.hidden = true; $('gsIn').setAttribute('aria-expanded', 'false'); $('gsIn').removeAttribute('aria-activedescendant'); $('gsLive').textContent = ''; return; }
    let g = null, h = '';
    gsRes.forEach((r, i) => { if (r.g !== g && r.g) h += '<div class="gs-g" role="presentation">' + esc(r.g) + (r.g === 'Машини' ? ' <span>серед поточних машин і рейсів</span>' : '') + '</div>'; g = r.g;
      h += '<div class="gs-o' + (r.all ? ' all' : '') + '" role="option" id="gso' + i + '" data-gs="' + i + '" aria-selected="' + (i === gsAct) + '"><b>' + esc(r.t) + '</b>' + (r.s ? '<small>' + esc(r.s) + '</small>' : '') + '</div>'; });
    const n = gsRes.filter(r => !r.all).length;
    L.innerHTML = (n ? '' : '<div class="gs-empty">Серед поточних машин і розділів нічого — шукайте в усіх рейсах.</div>') + h; L.hidden = false; $('gsIn').setAttribute('aria-expanded', 'true');
    if (gsAct >= 0) $('gsIn').setAttribute('aria-activedescendant', 'gso' + gsAct);
    $('gsLive').textContent = n ? 'Знайдено: ' + n : 'Нічого не знайдено';
  }
  function gsMove(d) { if (!gsRes.length) return; gsAct = (gsAct + d + gsRes.length) % gsRes.length; $('gsList').querySelectorAll('[role="option"]').forEach((o, i) => o.setAttribute('aria-selected', String(i === gsAct))); const o = $('gso' + gsAct); if (o) { o.scrollIntoView({ block: 'nearest' }); $('gsIn').setAttribute('aria-activedescendant', o.id); } }
  function gsPick(i) { const r = gsRes[i]; if (!r) return; gsHide(true); $('gsIn').value = ''; navClose(); r.run(); }
  function gsHide(keep) { $('gsList').hidden = true; $('gsIn').setAttribute('aria-expanded', 'false'); if (!keep && document.body.classList.contains('gs-open') && !$('gs').contains(document.activeElement)) document.body.classList.remove('gs-open'); }
  function gsOpen() { if (!isOffice()) return; document.body.classList.add('gs-open'); $('gsIn').focus(); if ($('gsIn').value) gsDraw(); }
  $('gsIn').addEventListener('input', gsDraw);
  $('gsIn').addEventListener('focus', () => { if ($('gsIn').value.trim()) gsDraw(); });
  $('gsIn').addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); if ($('gsList').hidden) gsDraw(); else gsMove(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); gsMove(-1); }
    else if (e.key === 'Enter') { e.preventDefault(); if (gsAct >= 0) gsPick(gsAct); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (!$('gsList').hidden && $('gsIn').value) { $('gsIn').value = ''; gsHide(true); } else { gsHide(true); document.body.classList.remove('gs-open'); $('gsIn').blur(); if (window.innerWidth < 768) $('gsBtn').focus(); } }
  });
  $('gsList').addEventListener('mousedown', e => e.preventDefault());
  $('gsList').addEventListener('click', e => { const o = e.target.closest('[data-gs]'); if (o) gsPick(+o.dataset.gs); });
  $('gsBtn').onclick = gsOpen;
  $('gsClose').onclick = () => { $('gsIn').value = ''; gsHide(true); document.body.classList.remove('gs-open'); $('gsBtn').focus(); };
  document.addEventListener('keydown', e => {
    if (!isOffice() || document.querySelector('.ask-wrap')) return;
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable;
    if ((e.key === 'k' || e.key === 'K' || e.key === 'л' || e.key === 'Л') && (e.ctrlKey || e.metaKey)) { e.preventDefault(); gsOpen(); return; }
    if (e.key === '/' && !typing) { e.preventDefault(); gsOpen(); return; }
    if (e.key === 'Escape') {   // Esc: діалог (свій обробник) → бокова панель рейсу (свій) → меню ім'я / шухляда
      if (!$('userPop').hidden) { e.preventDefault(); closeUser(true); return; }
      if (navOpenNow) { e.preventDefault(); navClose(); }
    }
  });
  /** Машина з віджета чи пошуку: дошка + бокова панель (широкий екран) або пошук на дошці (телефон). */
  function boardTruck(id) {
    bFilter = 'all'; store.set('bFilter', 'all'); $('bSearch').value = ''; openBoard();
    const x = board && board.trucks.find(y => y.id === id); if (x) bPanelOpen(x, null);
  }

  /* ── Головна з віджетами (ідея власниці №9). v47 — логіст; v48 — після оцінки трьох логістів, і ті самі віджети під «Панеллю дня» керівника й адміна.
     Дошка (кеш на пристрої, оновлення кожні 5 хв, поки вкладка видима) + одна дія home.logist (кеш сервера 10 хв); кожен віджет малюється, щойно є його дані ── */
  let logRmpd = new Set(), logDups = null, homeL = null, homeLErr = '', hKind = store.get('hKind') || 'all', hOpen = {}, hHome = false, hPhoneWas = null, boardAt = 0, homeLAt = 0;
  BF.rmpd = ['RMPD не перевірено', x => logRmpd.has(x.id)];
  const STEP_AGE = x => { const t = x.trip; if (!t) return 0; const at = t.st && t.st.at ? new Date(t.st.at).getTime() : (t.load ? new Date(t.load + 'T08:00:00').getTime() : 0); return at ? Math.max(0, (Date.now() - at) / 36e5) : 0; };
  BF.stale = ['Немає відмітки водія > 12 год', () => false];   // v57.1 (власниця 30.11): «без кроку» логістам не підсвічуємо — водіїв вчити довго; етап — за GPS
  const openBoardF = k => { bFilter = k; store.set('bFilter', k); $('bSearch').value = ''; openBoard(); };   // v53.2: у логіста дошки немає — фільтр на головній
  const hPhone = () => window.innerWidth < 768;
  const hRole = () => !!me && (me.role === 'логіст' || KA.indexOf(me.role) >= 0);
  const hKindC = (type, cross) => /україн|контейнер/i.test(type || '') || /україн|контейнер|переїзд|ставка/i.test(cross || '') ? 'd' : (/між/i.test(type || '') || String(cross || '').trim()) ? 'i' : 'd';   // v53.2: без типу й пункту — по Україні (8233 Мостиська → Львів), а не міжнародний
  const tHas = t => !!(t && (t.type || t.cross));
  const tKind = x => { const t = [x.trip, x.next, x.last].find(tHas); if (t) return hKindC(t.type, t.cross); const r = homeL && homeL.cal && homeL.cal.rows.find(y => y.id === x.id); return r ? r.kind : 'i'; };
  const kWant = () => hKind === 'intl' ? 'i' : 'd';
  const kOk = x => hKind === 'all' || tKind(x) === kWant();
  // «Потребує дії»: фільтр лише там, де тип рейсу відомий; машину без жодного рейсу з типом — не ховаємо
  const kAct = x => hKind === 'all' || ![x.trip, x.next, x.last].some(tHas) || kOk(x);
  const kOrd = z => hKind === 'all' || !tHas(z) || hKindC(z.type, z.cross) === kWant();
  const hNum = v => v == null ? '—' : Number(v).toLocaleString('uk-UA', { maximumFractionDigits: 1 });
  const pad2 = n => String(n).padStart(2, '0');
  const isoDay = d => d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  const DOWS = ['нд', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
  const rmpdNorm = b => (b && b.trucks || []).forEach(x => [x.trip, x.next].forEach(t => { if (t && t.rmpd === 'maybe') { t.rmpdMaybe = true; delete t.rmpd; } }));
  const rmpdCalc = b => { const after = ['кордон пройдено', 'розмитнення', 'на розвантаженні', 'розвантажено'];
    // З-012 (02.12): «maybe» — маршрут не визначено; не тривога, не в лічильниках — лише м'яка позначка в панелі
    rmpdNorm(b);
    const cand = b.trucks.filter(x => x.status === 'trip' && x.trip && !x.trip.order && !(x.trip.st && after.indexOf(x.trip.st.event) >= 0) && !/україн/i.test(x.trip.cross || '') && !/україн/i.test(x.trip.type || ''));
    logRmpd = new Set(cand.filter(x => x.trip.rmpd && x.trip.rmpd !== 'ok').map(x => x.id)); };
  const hLive = (nav, login) => () => nav === navSeq && !$('home').hidden && me && me.login === login && hRole();
  function hBoardFetch(force, live) {
    const login = me.login;
    return api('board', force ? { force: true } : {}).then(b => { board = b; boardAt = Date.now(); try { store.set('boardCache', JSON.stringify({ login, b, at: boardAt })); } catch (e) {} rmpdCalc(b); navBadges(); if (live()) logDraw(); })
      .catch(e => { if (live() && !board) { homeLErr = homeLErr || e.message; logDraw(); } else if (live() && force) toast(esc(errT(e)), 'err'); });
  }
  function hHomeFetch(force, live) {
    const login = me.login;
    return api('home.logist', force ? { force: true } : {}).then(h => { homeL = h; if (h && h.docsHot) { docNorm(h.docsHot); h.docsHot.forEach(d => { if (d.odd) d.lvl = 'a'; }); } homeLErr = ''; homeLAt = Date.now(); try { store.set('homeL_' + login, JSON.stringify(h)); } catch (e) {} navBadges(); if (live()) logDraw(); })
      .catch(e => { homeLErr = errT(e); if (live()) logDraw(); });
  }
  async function logLoad(force) {
    const nav = navSeq, login = me.login; hHome = true;
    if (!board) { try { const c = JSON.parse(store.get('boardCache') || 'null'); if (c && c.login === login) { board = c.b; boardAt = c.at || 0; } } catch (e) {} }
    if (board) rmpdCalc(board);
    if (!homeL) { try { const c = JSON.parse(store.get('homeL_' + login) || 'null'); if (c) { homeL = c; if (c.docsHot) docNorm(c.docsHot); } } catch (e) {} }
    logDraw();
    const live = hLive(nav, login);
    const pB = hBoardFetch(force, live);
    if (me.role === 'логіст' || me.role === 'керівник' || me.role === 'адмін') echWFetch(live);   // «Черги зараз» (v49); 02.12 — і керівнику («Кордон»)
    if (me.role === 'логіст') api('dups').then(dp => { if (dp && dp.list) { dups = dp.list; dupsAt = Date.now(); logDups = dups.length; if (live()) logDraw(); } }).catch(() => {});
    hHomeFetch(force, live);
    return pB;
  }
  // «Оновлено N хв тому» і автооновлення дошки раз на 5 хв, поки головна відкрита й вкладка видима (home.logist — раз на 10 хв, з кешу сервера)
  const hAgo = () => { if (!boardAt) return 'дошка зі збереженої копії'; const m = Math.floor((Date.now() - boardAt) / 60000); return 'оновлено ' + (m < 1 ? 'щойно' : m + ' хв тому'); };
  function hTick() {
    if (!hHome || !hRole() || $('home').hidden || document.hidden || !$('hAgo')) return;
    $('hAgo').textContent = hAgo();
    const live = hLive(navSeq, me.login);
    if (Date.now() - boardAt >= 5 * 60000) hBoardFetch(false, live);
    if (Date.now() - homeLAt >= 10 * 60000) hHomeFetch(false, live);
    if (KA.indexOf(me.role) >= 0 && Date.now() - boss2At >= 10 * 60000) { boss2At = Date.now(); bossLoad(); }   // v51: home.boss2 — кеш сервера 5 хв
    if ((me.role === 'логіст' || me.role === 'керівник' || me.role === 'адмін') && Date.now() - echWAt >= 5 * 60000) echWFetch(live);
  }
  setInterval(hTick, 30000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(hTick, 300); });

  const hSk = n => '<div class="hsk" aria-hidden="true">' + '<i></i>'.repeat(n || 3) + '</div><p class="sr">Завантажую…</p>';
  /* v50 (П2, дизайн v0.4): у кожного віджета — коротка і розгорнута версія. За замовчуванням коротко; стан кожного віджета —
     у localStorage (lcorp.w.<сторінка>.<віджет>, через store — у try/catch); «Згорнути все / Розгорнути все» над сіткою.
     Розгорнута = як було у v49; критичне червоне видно і в короткій. */
  const wPage = () => me && me.role === 'логіст' ? 'logist' : 'boss';
  const wKey = k => 'lcorp.w.' + wPage() + '.' + k;
  const wMem = {};   // сховище недоступне (приватне вікно) — стан живе до перезавантаження сторінки
  const wOpen = k => { const v = wKey(k) in wMem ? wMem[wKey(k)] : store.get(wKey(k)); return v === '1' ? true : v === '0' ? false : store.get('lcorp.w.default') === 'open'; };
  const wSet = (k, on) => { wMem[wKey(k)] = on ? '1' : '0'; store.set(wKey(k), on ? '1' : '0'); };
  const W_CHEV = '<svg class="nav-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
  /** Оболонка віджета: o.short — коротка версія (без неї коротка = скелет / повідомлення); o.scls — ширина в сітці, коли коротко. */
  function hw(key, title, body, o) {
    o = o || {}; if (hwRaw) return { key, title, body, meta: o.meta || '', short: o.short, smeta: o.smeta };   // v51: розгортка на головній логіста — лише розгорнутий вміст
    const open = wOpen(key), sh = o.short != null ? o.short : body, lab = (open ? 'Згорнути' : 'Розгорнути');
    return '<section class="hw ' + (o.cls || '') + (open ? ' is-open' : ' is-short ' + (o.scls || '')) + '" id="hw-' + key + '" data-w="' + key + '" aria-labelledby="hwt-' + key + '">' +
      '<div class="hw-h"><h2 id="hwt-' + key + '"><button type="button" class="hw-ttl" data-wtg="' + key + '" aria-expanded="' + open + '" aria-controls="hwb-' + key + '" title="' + lab + '">' + (o.ico ? svgI(o.ico) : '') + esc(title) + '</button></h2>' +
      ((open || o.smeta == null ? o.meta : o.smeta) ? '<span class="hw-meta">' + (open || o.smeta == null ? o.meta : o.smeta) + '</span>' : '') + (o.act && open ? o.act : '') + (o.seg ? '<span class="hw-seg">' + o.seg + '</span>' : '') +
      '<button type="button" class="hw-wt" data-wtt="' + key + '" aria-expanded="' + open + '" aria-controls="hwb-' + key + '" aria-label="' + lab + ': ' + esc(title) + '"><span class="hw-wtl">' + lab + '</span>' + W_CHEV + '</button></div>' +
      '<div class="hw-b" id="hwb-' + key + '">' + (open ? body : sh) + '</div></section>';
  }
  /** Міні-графік: 8 повних тижнів + (необов'язково) поточний неповний — порожнистою точкою. Значення — при наведенні на точку (title),
   *  при фокусі графіка — підписи першого, найбільшого й останнього; повний ряд — у aria-label для читача екрана. */
  function spark(vals, label, unit, weeks, partial) {
    const v = vals.map(x => x == null ? null : +x), ok = v.filter(x => x != null); if (ok.length < 2) return '';
    const W = 156, H = 46, P = 5, T = 12, mx = Math.max.apply(null, ok), mn = Math.min(0, Math.min.apply(null, ok)), rg = mx - mn || 1;
    const X = i => P + i * (W - 2 * P) / (v.length - 1), Y = x => H - P - (x - mn) / rg * (H - P - T);
    const pts = v.map((x, i) => x == null ? null : { i, x, px: X(i), py: Y(x) }).filter(Boolean), full = partial ? pts.slice(0, -1) : pts;
    const f1 = n => n.toFixed(1), wl = i => weeks && weeks[i] ? 'тиждень з ' + dd(weeks[i]) + (partial && i === v.length - 1 ? ' (поки)' : '') : '';
    const line = full.map((p, k) => (k ? 'L' : 'M') + f1(p.px) + ' ' + f1(p.py)).join(' '), last = pts[pts.length - 1], pre = full[full.length - 1];
    const area = line + ' L' + f1(pre.px) + ' ' + (H - P) + ' L' + f1(full[0].px) + ' ' + (H - P) + ' Z';
    const iMax = full.reduce((m, p) => p.x > m.x ? p : m, full[0]);
    const lab = (p, cls) => '<text class="sp-v ' + (cls || '') + '" x="' + f1(Math.min(W - 2, Math.max(2, p.px))) + '" y="' + f1(Math.max(9, p.py - 5)) + '" text-anchor="' + (p.px < 20 ? 'start' : p.px > W - 20 ? 'end' : 'middle') + '">' + esc(hNum(p.x)) + '</text>';
    const txt = label + ' за тижнями: ' + pts.map(p => (wl(p.i) || '') + ' — ' + hNum(p.x) + (unit || '')).join('; ');
    return '<svg class="spark" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" tabindex="0" role="img" aria-label="' + esc(txt) + '"><path class="sp-a" d="' + area + '"/><path class="sp-l" d="' + line + '"/>' +
      (partial ? '<path class="sp-d" d="M' + f1(pre.px) + ' ' + f1(pre.py) + ' L' + f1(last.px) + ' ' + f1(last.py) + '"/>' : '') +
      pts.map(p => '<g class="sp-pt"><circle class="sp-hit" cx="' + f1(p.px) + '" cy="' + f1(p.py) + '" r="7"/><circle class="' + (partial && p === last ? 'sp-now' : 'sp-p') + '" cx="' + f1(p.px) + '" cy="' + f1(p.py) + '" r="' + (p === pre || p === last ? 3 : 2) + '"/><title>' + esc((wl(p.i) ? wl(p.i) + ': ' : '') + hNum(p.x) + (unit || '')) + '</title>' + lab(p, 'pt') + '</g>').join('') +
      '<g class="sp-fl">' + [full[0], iMax, pre].filter((p, k, a) => a.indexOf(p) === k).map(p => lab(p)).join('') + '</g></svg>';
  }
  const hDelta = (a, b, unit, pp, what) => { if (a == null || b == null) return ''; const d = Math.round((a - b) * 10) / 10;
    return '<span class="wm-d">' + (d === 0 ? '= як ' + (what || 'минулого') : (d > 0 ? '↑ ' : '↓ ') + hNum(Math.abs(d)) + (pp ? ' п.п.' : unit || '') + ' <span>до ' + (what || 'минулого') + '</span>') + '</span>'; };

  // 1. Потребує дії (логіст): на телефоні — компактні чипи «число + 2–3 слова», видно щонайменше три
  function hwAct() {
    if (!board) return hw('act', 'Потрібна дія', hSk(3), { cls: 'hw-act lpnl s12' });
    const T = board.trucks.filter(kAct), ids = l => l.slice(0, 5).map(x => x.id).join(', ') + (l.length > 5 ? ' і ще ' + (l.length - 5) : '');
    const drvN = T.reduce((a, x) => a + x.problems.filter(p => p.k === 'drv' && p.urgent).length, 0), drvW = T.reduce((a, x) => a + x.problems.filter(p => p.k === 'drv' && !p.urgent).length, 0);
    const urgT = T.filter(bUrg), nounl = T.filter(bNoUnl), addr = T.filter(x => x.problems.some(p => p.k === 'addr')), stale = T.filter(BF.stale[1]), rm = [...logRmpd].filter(id => T.some(x => x.id === id));
    const chip = (n, lvl, label, short, sub, act) => n ? '<button type="button" class="prow hchip p-' + lvl + '" data-lact="' + act + '" title="' + esc(label + (sub ? ' — ' + sub : '')) + '"><span class="pn">' + n + '</span><span class="hc-tx"><b class="hc-l">' + esc(label) + '</b><b class="hc-s" aria-hidden="true">' + esc(short) + '</b>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</span></button>' : '';
    const chips = [
      chip(drvN + drvW, drvN ? 'bad' : 'mute', 'Проблеми водіїв', drvN ? 'Проблеми' : 'В роботі', drvN + ' ' + plural(drvN, 'нова', 'нові', 'нових') + ' · ' + drvW + ' в роботі', 'drv'),
      chip(urgT.length, 'bad', 'Термінове', 'Термінове', ids(urgT), 'urg'),
      chip(rm.length, 'warn', 'RMPD перед кордоном не перевірено', 'RMPD', rm.slice(0, 5).join(', '), 'rmpd'),
      chip(stale.length, 'warn', 'Давно немає відмітки водія', 'Без відмітки', 'понад 12 год у рейсі: ' + ids(stale), 'stale'),
      chip(addr.length, 'warn', 'Рейси без адрес для водія', 'Без адрес', ids(addr), 'addr'),
      chip(nounl.length, 'warn', 'Без дати розвантаження', 'Без дати розв.', 'через це «Звільняються» і простій неточні', 'nounl'),
      chip(logDups, 'warn', 'Можливі дублі рейсів', 'Дублі', 'та сама машина, дата і «Звідки»', 'dups')].join('');
    // коротко: 3 найважливіші пункти рядками (червоні — першими) + «ще: …» одним рядком
    const L = [[drvN + drvW, drvN ? 'bad' : 'mute', 'Проблеми водіїв', 'проблеми водіїв', drvN + ' ' + plural(drvN, 'нова', 'нові', 'нових') + ' · ' + drvW + ' в роботі', 'drv'], [urgT.length, 'bad', 'Термінове', 'термінове', ids(urgT), 'urg'],
      [stale.length, stale.some(x => STEP_AGE(x) > 24) ? 'bad' : 'warn', 'Без кроку водія > 12 год', 'без кроку', ids(stale), 'stale'], [rm.length, 'warn', 'RMPD не перевірено', 'RMPD', rm.slice(0, 5).join(', '), 'rmpd'],
      [addr.length, 'warn', 'Без адрес для водія', 'без адрес', ids(addr), 'addr'], [nounl.length, 'warn', 'Без дати розвантаження', 'без дати', ids(nounl), 'nounl'], [logDups || 0, 'warn', 'Можливі дублі', 'можливі дублі', '', 'dups']].filter(r => r[0]);
    L.sort((a, b) => (a[1] === 'bad' ? 0 : 1) - (b[1] === 'bad' ? 0 : 1));
    const top = L.slice(0, 3), rest = L.slice(3), tot = L.reduce((a, r) => a + r[0], 0);
    const short = L.length ? '<ul class="hs-act">' + top.map(r => '<li><button type="button" class="prow hs-r p-' + r[1] + '" data-lact="' + r[5] + '"><span class="pn tnum">' + r[0] + '</span><b>' + esc(r[2]) + '</b><small>' + esc(r[4]) + '</small></button></li>').join('') + '</ul>' +
      (rest.length ? '<p class="hs-more">ще: ' + rest.map(r => '<button type="button" class="linkbtn" data-lact="' + r[5] + '"><b class="tnum">' + r[0] + '</b> ' + esc(r[3]) + '</button>').join(' · ') + '</p>' : '') : '<p class="hcalm">' + svgI(ST_ICO.ok) + ' Термінового немає</p>';
    return hw('act', 'Потрібна дія', chips ? '<div class="hchips">' + chips + '</div>' : '<p class="hcalm">' + svgI(ST_ICO.ok) + ' Термінового немає</p>', { cls: 'hw-act lpnl s12', scls: 'ss6', short, meta: tot ? '<b class="tnum">' + L.length + '</b>' : '' });
  }
  // 2. Звільняються за 72 год + прогрес дня. На < 1440 — на всю ширину
  function hwFree() {
    if (!board) return hw('free', 'Звільняються за 72 год', hSk(3), { cls: 's7 w14 o2' });
    const today = new Date(new Date().toDateString()), di = s => s ? Math.round((new Date(s + 'T00:00:00') - today) / 864e5) : null, todayS = isoDay(today);
    const T = board.trucks.filter(kOk), cols = [[], [], []];
    T.forEach(x => { if (x.status !== 'trip' || !x.trip || x.trip.order) return; let d = di(x.trip.unload); if (x.trip.st && x.trip.st.event === 'розвантажено') d = 0; if (d == null || d > 2) return; cols[Math.max(0, d)].push(x); });
    const nUnl = T.filter(bNoUnl).length, n = cols[0].length + cols[1].length + cols[2].length;
    // прогрес дня: розвантажено сьогодні з запланованих на сьогодні
    const plan = T.filter(x => (x.trip && !x.trip.order && x.trip.unload === todayS) || (x.status !== 'trip' && x.last && x.last.unload === todayS));
    const done = plan.filter(x => x.status !== 'trip' || (x.trip.st && x.trip.st.event === 'розвантажено'));
    const prog = plan.length ? '<div class="dprog"><div class="dprog-t">Сьогодні розвантажено <b class="tnum">' + done.length + ' з ' + plan.length + '</b> ' + plural(plan.length, 'запланованого', 'запланованих', 'запланованих') + '</div><div class="pprog" role="progressbar" aria-label="Розвантажено сьогодні" aria-valuemin="0" aria-valuemax="' + plan.length + '" aria-valuenow="' + done.length + '"><span style="width:' + Math.round(done.length / plan.length * 100) + '%"></span></div></div>'
      : '<div class="dprog"><div class="dprog-t muted">Сьогодні розвантажень за датами немає</div></div>';
    const item = (x, d) => { const nx = x.next, alarm = !nx && d <= 1, dr = x.drive;
      const can = dr && dr.canNow ? 'водій може їхати зараз' : dr && dr.canAt && dr.canAt > Date.now() ? 'може їхати з ' + tkTime(new Date(dr.canAt).toISOString()) : '';
      const nxT = nx ? 'Далі: ' + dd(nx.load) + ' ' + (nx.from || '?') + ' → ' + (nx.to || '?') + (nx.order ? ' (заявка)' : '') : 'Немає наступного рейсу чи заявки' + (alarm ? ' — звільняється до 48 год' : '');
      return '<li><button type="button" class="fr-it' + (alarm ? ' bad' : !nx ? ' warn' : '') + '" data-htruck="' + esc(x.id) + '" title="' + esc(x.id + ' → ' + (x.trip.to || '?') + ' · ' + nxT) + '"><span class="fr-1"><span class="plate ua">' + esc(x.id) + '</span><span class="fr-to">' + esc(x.trip.to || '?') + '</span></span>' +
        (can ? '<small>' + esc(can) + '</small>' : '') + '<small class="fr-nx">' + (nx ? svgI(ST_ICO.ok) + '<span>далі ' + dd(nx.load) + ' ' + esc(nx.from || '?') + '</span>' : svgI(PROB.drv) + '<span>немає далі</span><span class="sr"> — ' + esc(nxT) + '</span>') + '</small></button></li>'; };
    const lab = ['Сьогодні', 'Завтра', 'Післязавтра'];
    const W = (board.waiting || []).filter(kOrd), Q = board.queue || [];
    const body = prog + '<div class="fr-cols">' + cols.map((l, i) => { const d = new Date(today); d.setDate(d.getDate() + i);
      return '<div class="fr-col' + (l.length ? '' : ' empty') + '"><div class="fr-h"><b>' + lab[i] + '</b><span>' + DOWS[d.getDay()] + ' ' + dd(isoDay(d)) + '</span><span class="fr-n tnum">' + l.length + '</span></div>' + (l.length ? '<ul class="fr-l">' + l.map(x => item(x, i)).join('') + '</ul>' : '<p class="fr-none">—</p>') + '</div>'; }).join('') + '</div>' +
      '<div class="fr-foot"><button type="button" class="hcount" data-hgo="wait"><b class="tnum">' + W.length + '</b> ' + plural(W.length, 'заявка', 'заявки', 'заявок') + ' без машини</button>' +
      '<button type="button" class="hcount" data-hgo="queue"><b class="tnum">' + Q.length + '</b> ' + plural(Q.length, 'причіп', 'причепи', 'причепів') + ' у черзі' + (Q.some(z => z.waitDays) ? ' <small>найдовше ' + Math.max.apply(null, Q.map(z => z.waitDays || 0)) + ' дн</small>' : '') + '</button></div>' +
      (nUnl ? '<p class="hnote">' + svgI(PROB.trip) + '<span>Ще ' + nUnl + ' ' + plural(nUnl, 'машина', 'машини', 'машин') + ' в рейсі без дати розвантаження — тут їх не видно. <button type="button" class="link" data-lact="nounl">Поставити дати</button></span></p>' : '');
    const noNx = cols.reduce((a, l) => a + l.filter(x => !x.next).length, 0);
    const short = '<p class="hs-line"><b class="tnum">' + n + '</b> ' + plural(n, 'машина', 'машини', 'машин') + (noNx ? ' <span class="hs-bad"><b class="tnum">' + noNx + '</b> без наступного рейсу</span>' : '') + '</p>' +
      '<div class="hs-days">' + cols.map((l, i) => { const d = new Date(today); d.setDate(d.getDate() + i); const nn = l.filter(x => !x.next).length;
        return '<div class="hs-day"><span>' + (i === 0 ? 'сьогодні' : i === 1 ? 'завтра' : DOWS[d.getDay()] + ' ' + dd(isoDay(d))) + '</span><b class="tnum">' + l.length + '</b>' + (nn ? '<small class="hs-bad">' + nn + ' без далі</small>' : '') + '</div>'; }).join('') + '</div>' +
      (W.length ? '<button type="button" class="link" data-hgo="wait">' + W.length + ' ' + plural(W.length, 'заявка', 'заявки', 'заявок') + ' без машини</button>' : '');
    return hw('free', 'Звільняються за 72 год', body, { cls: 's7 w14 o2', scls: 'ss3', short, meta: n ? n + ' ' + plural(n, 'машина', 'машини', 'машин') : 'нікого за датами', smeta: '' });
  }
  // 3. Конвеєр рейсів. Машина, що сьогодні (чи пізніше) завантажується без жодного кроку водія, — «Чекаємо крок», а не «в дорозі»
  const CV = [['Чекаємо крок', []], ['На завантаженні', ['на завантаженні']], ['Завантажено', ['завантажено']], ['Митниця й кордон', ['замитнення', 'на кордоні', 'розмитнення']], ['В дорозі', ['кордон пройдено', '']], ['Розвантаження', ['на розвантаженні']], ['Вільні', ['розвантажено']]];
  /** 02.12 (власниця): «Конвеєр» лишається — важливо бачити, хто де. Новий вигляд: етапи рейсу як доріжка, у кожному етапі машини
   *  з тим, що попереду (км до точки за GPS). Етап від водія — суцільна картка; припущення за GPS — пунктир і «≈» (водії ще вчаться ставити статуси). */
  const CV2 = [['load', 'Завантаження'], ['tob', 'До кордону'], ['brd', 'Кордон'], ['tou', 'Після кордону'], ['dmov', 'По Україні'], ['unl', 'Розвантаження'], ['free', 'Вільні']];
  const CV2_PT = { load: 'завантаження', cust: 'замитнення', cross: 'кордону', uncust: 'розмитнення', unload: 'розвантаження' };
  let cvMini = '';
  const lhConvBody = C => C.body;
  function hwConv() {
    if (!board) return hw('conv', 'Конвеєр рейсів', hSk(2), { cls: 's12 o4' });
    const T = board.trucks.filter(kOk), R = T.map(mRow);
    const moving = R.filter(r => r.t && !r.t.order && r.st !== 'free' && r.st !== 'idle').length, conf = R.filter(r => r.t && !r.t.order && r.t.st && r.t.st.event).length, gs = R.filter(r => r.guess).length, inTrip = R.filter(r => r.t && !r.t.order).length;
    const nxt = x => { const d = x.dist; if (!d || d.route || d.off) return ''; if (d.at) return 'на місці · ' + (CV2_PT[d.key] || ''); return d.km > 0 ? Math.round(d.km) + ' км до ' + (CV2_PT[d.key] || 'точки') : ''; };
    const card = (r, full) => { const x = r.x, t = r.t, h = t && !t.order ? STEP_AGE(x) : 0, ev = t && t.st && t.st.event;
      const old = ev && h > 24 ? 'bad' : ev && h > 12 ? 'warn' : '';
      const q = qE(x), qs = q && r.st === 'brd' ? (/виклик|готуйт/.test(q.state || '') ? q.state : 'у черзі' + (q.waited ? ' ' + Math.round(q.waited) + ' год' : '')) + (q.checkpoint ? ' · ' + q.checkpoint : '') : '';
      const qi = !qs && t && !t.order && (r.st === 'tob' || r.st === 'brd') ? qInfo(x) : null, qs2 = qi ? 'єЧерга: ' + qi.short : '', qneed = !!(qi && qi.need);
      const sub = qs ? qs : qs2 ? qs2 : r.st === 'free' || r.st === 'idle' ? (x.next ? 'далі ' + dd(x.next.load) : x.since ? 'вільна з ' + dd(x.since) : 'без рейсу') : nxt(x) || (t && t.to ? '→ ' + String(t.to).split(',')[0] : '');
      const tip = x.id + ' · ' + (t ? tripTextP(t) + ' · ' : '') + (ev ? 'водій: ' + ev + ' ' + Math.round(h) + ' год тому' : r.guess ? 'етап за GPS (водій не відмітив)' : r.st === 'free' || r.st === 'idle' ? 'вільна' : 'водій ще нічого не відмічав');
      const oldT = old ? 'без кроку ' + (h >= 48 ? Math.floor(h / 24) + ' дн' : Math.round(h) + ' год') : '';
      const sub2 = [oldT, t && t.dir && t.dir.conflict ? 'напрям під питанням' : '', (r.guess ? '≈ за GPS' : '') + (r.guess && sub ? ' · ' : '') + sub].filter(Boolean).join(' · ');
      return '<button type="button" class="cv2-c' + (qneed ? ' qneed' : '') + (t && !t.order && !ev ? ' g' : '') + (old ? ' ' + old : '') + (r.st === 'idle' ? ' idle' : '') + '" data-htruck="' + esc(x.id) + '" title="' + esc(tip) + '" aria-label="' + esc(tip) + '"><span class="cv2-p">' + mPlate(x.id, 's') + (full && r.who ? '<span class="cv2-w">' + esc(r.who) + '</span>' : '') + '</span>' + (full && sub2 ? '<small>' + (oldT ? '<b class="cv2-o">' + esc(oldT) + '</b>' + (sub2.length > oldT.length ? ' · ' : '') + esc(sub2.slice(oldT.length + (sub2.length > oldT.length ? 3 : 0))) : esc(sub2)) + '</small>' : '') + '</button>'; };
    // 02.12 (власниця): «після кордону» без напряму незрозуміло — окремі доріжки для експорту, імпорту й внутрішніх, етапи названо країною
    const P = board.pos && board.pos.trucks || {};
    const dirOf = r => { const t = r.t, v = t && t.dir && t.dir.v; if (v === 'експорт' || v === 'імпорт') return v; const cc = (P[r.x.id] && P[r.x.id].cc) || '';
      if (r.st === 'tob') return cc && cc !== 'UA' ? 'імпорт' : 'експорт'; if (r.st === 'tou') return cc === 'UA' ? 'імпорт' : 'експорт'; return 'експорт'; };
    // 02.12 (власниця): бракувало замитнення й розмитнення — етапи міжнародного рейсу повністю, з країною
    const LANES = [['exp', 'Експорт', [['load', 'Завантаження · UA'], ['cust', 'Замитнення · UA'], ['tob', 'До кордону'], ['brd', 'Кордон'], ['unc', 'Розмитнення · ЄС'], ['unl', 'Розвантаження · ЄС']]],
      ['imp', 'Імпорт', [['load', 'Завантаження · ЄС'], ['cust', 'Замитнення · ЄС'], ['tob', 'До кордону'], ['brd', 'Кордон'], ['unc', 'Розмитнення · UA'], ['unl', 'Розвантаження · UA']]],
      ['dom', 'По Україні', [['load', 'Завантаження'], ['dmov', 'В дорозі'], ['unl', 'Розвантаження']]],
      ['free', 'Без рейсу', [['free', 'Вільні']]]];
    const lg = { exp: [], imp: [], dom: [], free: [] };
    R.forEach(r => { if (r.st === 'free' || r.st === 'idle' || !r.t || r.t.order) lg.free.push(r); else if (r.k !== 'i') lg.dom.push(r); else lg[dirOf(r) === 'імпорт' ? 'imp' : 'exp'].push(r); });
    // етап міжнародного рейсу: крок водія → наступна точка за GPS (x.dist.key) → грубий етап mRow
    const cvStage = r => { const ev = (r.t.st && r.t.st.event) || '', dk = r.x.dist && !r.x.dist.route && !r.x.dist.off ? r.x.dist.key : '';
      if (ev === 'на розвантаженні' || ev === 'розвантажено' || r.st === 'unl') return 'unl';
      if (r.st === 'brd') return 'brd';   // правило 1: «Кордон» — рівно ті, кого brdStat рахує «на кордоні»
      if (ev === 'розмитнення') return 'unc'; if (ev === 'замитнення') return 'cust';
      if (r.st === 'load') return 'load';
      if (r.st === 'tob') return dk === 'cust' ? 'cust' : 'tob';
      return dk === 'unload' ? 'unl' : 'unc'; };
    const tot = T.length || 1;
    const lane = full => LANES.filter(([key]) => lg[key].length).map(([key, name, stg]) => {
      const C = {}; stg.forEach(([k]) => C[k] = []); lg[key].forEach(r => { const k = key === 'free' ? 'free' : key === 'dom' ? (C[r.st] ? r.st : 'dmov') : cvStage(r); C[k].push(r); });
      const gcols = stg.map(([k]) => C[k].length ? 'minmax(0, ' + C[k].length + 'fr)' : 'max-content').join(' ');   // З-024: ширина — за кількістю машин, порожні етапи вузькі
      return '<div class="cv2-ln cv2-ln-' + key + '"><div class="cv2-lt"><b>' + name + '</b><span class="tnum">' + lg[key].length + '</span></div><ol class="cv2' + (full ? ' full' : '') + '" style="grid-template-columns:' + gcols + '">' + stg.map(([k, l]) => { const L = C[k].sort((a, b) => ((a.x.dist && a.x.dist.km) || 9e9) - ((b.x.dist && b.x.dist.km) || 9e9)), lim = full ? 99 : 8;
        return '<li class="cv2-st cv2-' + k + (L.length ? '' : ' zero') + '"><div class="cv2-h"><span class="cv2-t" title="' + l + '">' + (L.length ? l : l.replace(/ · .*$/, '').replace('Завантаження', 'Завант.').replace('Замитнення', 'Замитн.').replace('Розмитнення', 'Розмитн.').replace('Розвантаження', 'Розвант.').replace('До кордону', 'До корд.')) + '</span><b class="tnum">' + L.length + '</b></div><div class="cv2-cs">' + L.slice(0, lim).map(r => card(r, full)).join('') + (L.length > lim ? '<span class="cv-more">+' + (L.length - lim) + '</span>' : '') + '</div></li>'; }).join('') + '</ol></div>'; }).join('');
    const stuck = R.filter(r => r.t && !r.t.order && r.t.st && r.t.st.event && STEP_AGE(r.x) > 12).length;
    // З-024: легенда = рамки. Суцільна — етап відмітив водій; пунктир — водій не відмічав (етап за GPS, єЧергою чи датами)
    const noStep = inTrip - conf;
    const sumL = '<p class="cv2-sum" title="км — до наступної точки за GPS · натисніть машину — рейс збоку"><span><i class="lg-cv2"></i>етап відмітив водій <b class="tnum">' + conf + '</b></span>' + (noStep ? '<span><i class="lg-cv2 g"></i>водій не відмічав — етап за GPS, єЧергою чи датами <b class="tnum">' + noStep + '</b></span>' : '') + (stuck ? '<span class="w"><i class="lg-cv2 warn"></i>без кроку &gt; 12 год <b class="tnum">' + stuck + '</b></span>' : '') + '</p>';
    const leg = '';
    // 03.12 (власниця): на головній логіста конвеєр згорнутий «із короткою інформацією» — рядок на напрям, лише етапи, де є машини
    cvMini = '<span class="cvm">' + LANES.filter(([key]) => lg[key].length).map(([key, name, stg]) => { const C = {}; stg.forEach(([k]) => C[k] = 0); lg[key].forEach(r => { const k = key === 'free' ? 'free' : key === 'dom' ? (C[r.st] != null ? r.st : 'dmov') : cvStage(r); C[k] = (C[k] || 0) + 1; });
      return '<span class="cvm-r"><b>' + name + '</b><span class="cvm-n tnum">' + lg[key].length + '</span>' + (key === 'free' ? '<span class="cvm-c need">' + esc(lg[key].map(r => r.x.id).join(', ')) + '</span>' : stg.filter(([k]) => C[k]).map(([k, l]) => '<span class="cvm-c' + (k === 'brd' ? ' brd' : '') + '">' + esc(l.replace(/ · .*$/, '').toLowerCase().replace('завантаження', 'завант.').replace('замитнення', 'замитн.').replace('розмитнення', 'розмитн.').replace('розвантаження', 'розвант.')) + ' <b class="tnum">' + C[k] + '</b></span>').join('')) + '</span>'; }).join('') + '' + '</span>';
    return hw('conv', 'Конвеєр рейсів', lane(false) + sumL + leg, { ico: PROB.gps, cls: 's12 o4', short: '', smeta: cvMini,   // 03.12 (власниця): згорнуто — зведення прямо в рядку заголовка; розгорнуто — доріжки
       meta: 'у рейсі <b class="tnum">' + moving + '</b> з ' + T.length + (inTrip ? ' · <span class="cv2-m">етап відмітили ' + conf + ' з ' + inTrip + ' водіїв</span>' : '') });
  }
  function hwConvOld() {
    if (!board) return hw('conv', 'Конвеєр рейсів', hSk(2), { cls: 's12 o4' });
    const T = board.trucks.filter(kOk), st = CV.map(() => []), todayS = isoDay(new Date()), FREE = CV.length - 1;
    T.forEach(x => { if (x.status === 'trip' && x.trip && !x.trip.order) { const ev = (x.trip.st && x.trip.st.event) || ''; let i = ev ? CV.findIndex(c => c[1].indexOf(ev) >= 0) : (x.trip.load && x.trip.load >= todayS ? 0 : 4); if (i < 0) i = 4; st[i].push(x); } else st[FREE].push(x); });
    const moving = T.length - st[FREE].length;
    const chip = (x, i) => { if (i === FREE) return '<button type="button" class="cv-c free" data-htruck="' + esc(x.id) + '" title="' + esc(x.id + ' · ' + (x.status === 'free' ? 'вільна з ' + dd(x.since) : 'немає рейсів')) + '">' + esc(x.id) + '</button>';
      if (i === 0) return '<button type="button" class="cv-c nost" data-htruck="' + esc(x.id) + '" title="' + esc(x.id + ' · завантаження ' + dd(x.trip.load) + ' · ' + tripTextP(x.trip) + ' · чекаємо першого кроку водія') + '">' + esc(x.id) + '</button>';
      const h = STEP_AGE(x), noSt = !(x.trip.st && x.trip.st.at), lvl = h > 24 ? 'bad' : h > 12 ? 'warn' : '';
      const tip = x.id + ' · ' + tripTextP(x.trip) + ' · ' + (noSt ? 'водій ще нічого не відмічав' : cap(x.trip.st.event) + ' ' + Math.round(h) + ' год тому');
      return '<button type="button" class="cv-c' + (lvl ? ' ' + lvl : '') + (noSt ? ' nost' : '') + '" data-htruck="' + esc(x.id) + '" title="' + esc(tip) + '" aria-label="' + esc(tip) + '">' + esc(x.id) + (lvl ? '<span class="sr"> (' + (lvl === 'bad' ? 'понад добу без відмітки' : 'понад 12 год без відмітки') + ')</span>' : '') + '</button>'; };
    const lim = i => i === FREE ? 10 : 12;
    const bar = '<div class="cv-bar" aria-hidden="true">' + st.map((l, i) => l.length ? '<span class="cv-s' + i + '" style="flex:' + l.length + '"></span>' : '').join('') + '</div>';
    const body = bar + '<ol class="cv">' + st.map((l, i) => '<li class="cv-st' + (i === FREE ? ' cv-free' : '') + (l.length ? '' : ' zero') + '"><div class="cv-h"><span class="cv-n tnum">' + l.length + '</span><span class="cv-t">' + CV[i][0] + '</span></div><div class="cv-cs">' + l.slice(0, lim(i)).map(x => chip(x, i)).join('') + (l.length > lim(i) ? '<span class="cv-more">+' + (l.length - lim(i)) + '</span>' : '') + '</div></li>').join('') + '</ol>' +
      '<p class="hleg"><span class="lg-c warn"></span>крок не оновлювався &gt; 12 год <span class="lg-c bad"></span>&gt; 24 год <span class="lg-c nost"></span>водій ще нічого не відмічав · натисніть машину — рейс збоку</p>';
    const stuck = st.slice(1, FREE).flatMap((l, k) => l.map(x => [x, k + 1])).filter(([x]) => STEP_AGE(x) > 12).sort((a, b) => STEP_AGE(b[0]) - STEP_AGE(a[0]));
    const short = bar + '<p class="hs-cv">' + st.map((l, i) => '<span' + (l.length ? '' : ' class="zero"') + '><b class="tnum">' + l.length + '</b> ' + esc(CV[i][0].toLowerCase()) + '</span>').join('') + '</p>' +
      (stuck.length ? '<div class="cv-cs hs-stuck">' + stuck.slice(0, 8).map(([x, i]) => chip(x, i)).join('') + (stuck.length > 8 ? '<span class="cv-more">+' + (stuck.length - 8) + '</span>' : '') + '<small class="muted">без кроку водія &gt; 12 год</small></div>' : '');
    return hw('conv', 'Конвеєр рейсів', body, { cls: 's12 o4', short, meta: 'у русі <b class="tnum">' + moving + '</b> з ' + T.length });
  }
  const hKey = () => hKind === 'intl' ? 'intl' : hKind === 'dom' ? 'dom' : 'all';
  const frTxt = fr => { const k = Object.keys(fr || {}).sort((a, b) => fr[b] - fr[a]); return k.length ? k.map(c => hNum(Math.round(fr[c])) + ' ' + c).join(' + ') : 'фрахту немає'; };
  // 4. Тиждень у цифрах. У понеділок і вівторок (поточний тиждень < 2 повних днів) головні числа — минулий повний тиждень
  function hwWeek() {
    const cls = (hKind === 'dom' || !hShowBorder() ? 's12' : 's7') + ' o3';
    if (!homeL) return hw('week', 'Тиждень у цифрах', homeLErr ? '<p class="msg small">' + esc(homeLErr) + '</p>' : hSk(4), { cls });
    const K = homeL.kinds[hKey()], W = K.weeks, wk = W.map(w => w.from), lastMode = homeL.dow <= 2;
    const c = lastMode ? W[W.length - 2] : K.toDate.cur, p = lastMode ? W[W.length - 3] : K.toDate.prev, cmp = lastMode ? 'позаминулого' : 'минулого';
    const ser = f => lastMode ? W.slice(0, -1).map(f) : W.map(f), wks = lastMode ? wk.slice(0, -1) : wk;
    const m = (label, v, pv, series, unit, note, big) => '<div class="wm' + (big ? ' wm-big' : '') + '"><div class="wm-l">' + label + '</div><div class="wm-v tnum">' + v + '</div>' + (pv || '') + (series ? spark(series, label, unit, wks, !lastMode) : '') + (note ? '<div class="wm-n">' + note + '</div>' : '') + '</div>';
    const frK = Object.keys(c.fr).concat(Object.keys(p.fr)).filter((x, i, a) => a.indexOf(x) === i).sort((a, b) => (c.fr[b] || 0) - (c.fr[a] || 0));
    const frBody = frK.length ? frK.map(k => '<div class="wm-fr"><b class="tnum">' + hNum(Math.round(c.fr[k] || 0)) + '</b> ' + k + ' <small>було ' + hNum(Math.round(p.fr[k] || 0)) + '</small></div>').join('') : '<div class="wm-v tnum">—</div><div class="wm-n">фрахту немає</div>';
    const cur = K.toDate.cur;
    const sub = lastMode ? '<p class="wk-cur">Цей тиждень поки (' + (homeL.dow === 1 ? 'сьогодні' : 'пн–вт') + '): <b class="tnum">' + cur.unl + '</b> ' + plural(cur.unl, 'розвантаження', 'розвантаження', 'розвантажень') + ' · <b class="tnum">' + cur.load + '</b> ' + plural(cur.load, 'завантаження', 'завантаження', 'завантажень') + ' · <b class="tnum">' + hNum(cur.km) + '</b> км</p>' : '';
    const body = sub + '<div class="wms">' +
      m('Розвантажень', hNum(c.unl), hDelta(c.unl, p.unl, '', false, cmp), ser(w => w.unl), '', '', true) +
      m('Завантажень', hNum(c.load), hDelta(c.load, p.load, '', false, cmp), ser(w => w.load)) +
      m('Км', hNum(c.km), hDelta(c.km, p.km, ' км', false, cmp), ser(w => w.km), ' км', c.unl && c.kmTrips < c.unl ? 'км відомі для ' + c.kmTrips + ' з ' + c.unl : '') +
      (lastMode ? m('Рейсів на машину', hNum(c.perTruck), hDelta(c.perTruck, p.perTruck, '', false, cmp), W.slice(0, -1).map(w => w.perTruck)) : '') +
      '<div class="wm wm-frw"><div class="wm-l">Фрахт розвантажених <small>за валютами, без курсу</small></div>' + frBody + '</div></div>' +
      (homeL.mine && me.role === 'логіст' ? '<p class="wk-mine">' + svgI(ST_ICO.ok) + '<span>Ви завели в програмі <b>' + homeL.mine.cur + '</b> ' + plural(homeL.mine.cur, 'рейс', 'рейси', 'рейсів') + ' цього тижня' + (homeL.mine.prev ? ' (минулого на цей день — ' + homeL.mine.prev + ')' : '') + '</span></p>' : '');
    const lw = W[W.length - 2], sun = new Date(lw.from + 'T00:00:00'); sun.setDate(sun.getDate() + 6);
    const sm = (l, v, d) => '<span class="hs-m">' + l + ' <b class="tnum">' + v + '</b> ' + d + '</span>';
    const short = '<p class="hs-ms">' + sm('Розвантажень', hNum(c.unl), hDelta(c.unl, p.unl, '', false, cmp)) + sm('Завантажень', hNum(c.load), hDelta(c.load, p.load, '', false, cmp)) + sm('Км', hNum(c.km), hDelta(c.km, p.km, '', false, cmp)) +
      (lastMode ? sm('Рейсів на машину', hNum(c.perTruck), hDelta(c.perTruck, p.perTruck, '', false, cmp)) : '') + '</p><p class="hs-line">Фрахт <b class="tnum">' + esc(frTxt(c.fr)) + '</b></p>';
    return hw('week', lastMode ? 'Минулий тиждень у цифрах' : 'Тиждень у цифрах', body, { cls, scls: 'ss8', short, smeta: lastMode ? dd(lw.from) + ' – ' + dd(isoDay(sun)) : 'з пн ' + dd(homeL.weekStart), meta: lastMode ? dd(lw.from) + ' – ' + dd(isoDay(sun)) + ' · порівняння з позаминулим тижнем' : 'пн ' + dd(homeL.weekStart) + ' – сьогодні · порівняння з тими ж днями минулого тижня' });
  }
  // 5. Завантаженість парку
  function hwUtil() {
    if (!homeL) return hw('util', 'Завантаженість парку', homeLErr ? '<p class="msg small">' + esc(homeLErr) + '</p>' : hSk(3), { cls: 's5 w14 o5' });
    const K = homeL.kinds[hKey()], c = K.toDate.cur, p = K.toDate.prev, W = K.weeks;
    const seg = (n, cls, l) => n ? '<span class="ut-' + cls + '" style="flex:' + n + '" title="' + esc(l + ': ' + n) + '"></span>' : '';
    const T = board ? board.trucks.filter(kOk) : [], fr = T.filter(x => x.status === 'free'), real = fr.filter(x => daysFrom(x.since) <= 14), chk = hCheckList(T);
    const md = real.reduce((a, x) => a + Math.max(0, daysFrom(x.since)), 0);
    const body = '<div class="ut-top"><div><div class="ut-big tnum">' + (c.util == null ? '—' : c.util + '<small>%</small>') + '</div><div class="ut-sub">машино-днів у рейсі цього тижня' + (c.util != null && p.util != null ? '<br>' + hDelta(c.util, p.util, '', true) : '') + '</div></div>' + spark(W.map(w => w.util), 'Завантаженість', '%', W.map(w => w.from), true) + '</div>' +
      '<div class="ut-bar" role="img" aria-label="' + esc('Машино-дні цього тижня: у рейсі ' + c.trip + ', у рейсі без дати розвантаження ' + c.nodata + ', простій ' + c.idle + ', перевірити ' + c.check) + '">' + seg(c.trip, 'trip', 'у рейсі') + seg(c.nodata, 'nod', 'у рейсі, без дати розвантаження') + seg(c.idle, 'idle', 'простій') + seg(c.check, 'chk', 'перевірити') + '</div>' +
      '<div class="plgs ut-lg"><span class="plg"><i class="ut-trip"></i>у рейсі <b>' + c.trip + '</b></span>' + (c.nodata ? '<span class="plg"><i class="ut-nod"></i>у рейсі без дати розвант. <b>' + c.nodata + '</b></span>' : '') + '<span class="plg"><i class="ut-idle"></i>простій <b>' + c.idle + '</b></span>' + (c.check ? '<span class="plg"><i class="ut-chk"></i>перевірити <b>' + c.check + '</b> <small>простій &gt; 14 дн</small></span>' : '') + '</div>' +
      (board ? '<div class="ut-rows"><button type="button" class="hrow" data-lact="free"><span>Стоять зараз: <b>' + real.length + ' ' + plural(real.length, 'машина', 'машини', 'машин') + '</b>' + (real.length ? ', разом ' + md + ' машино-' + plural(md, 'день', 'дні', 'днів') : '') + '</span><span class="hgo" aria-hidden="true">›</span></button>' +
        (chk.length ? hCheckRow(chk) : '') + '</div>' : '');
    const short = '<div class="ut-top"><div class="ut-big tnum">' + (c.util == null ? '—' : c.util + '<small>%</small>') + '</div><div class="ut-sub">цей тиждень' + (c.util != null && p.util != null ? '<br>' + hDelta(c.util, p.util, '', true) : '') + '</div></div>' +
      '<div class="ut-bar" aria-hidden="true">' + seg(c.trip, 'trip', 'у рейсі') + seg(c.nodata, 'nod', 'у рейсі, без дати розвантаження') + seg(c.idle, 'idle', 'простій') + seg(c.check, 'chk', 'перевірити') + '</div>' +
      '<div class="plgs ut-lg"><span class="plg"><i class="ut-trip"></i>у рейсі <b>' + c.trip + '</b></span><span class="plg"><i class="ut-idle"></i>простій <b>' + c.idle + '</b></span>' + (board ? '<span class="plg">вільні зараз <b>' + real.length + '</b></span>' : '') + '</div>';
    return hw('util', 'Завантаженість парку', body, { cls: 's5 w14 o5', scls: 'ss3', short, smeta: '', sum: c.util == null ? '' : c.util + '% цього тижня', meta: K.trucks + ' ' + plural(K.trucks, 'машина', 'машини', 'машин') });
  }
  /** v57 «Минулий місяць · факт» (керівник): машино-дні в рейсі й простої з причиною за минулий місяць, порівняння з двома попередніми; по машинах — найменш завантажені вгорі. */
  const MF_K = [['trip', 'у рейсі', 'mf-trip'], ['nodata', 'у рейсі без дати розвант.', 'mf-nod'], ['rp', 'ремонт', 'mf-rp'], ['vc', 'відпустка водія', 'mf-vc'], ['idle', 'без вантажу', 'mf-idle'], ['check', 'не ясно: стоїть понад 14 днів — чи внесено рейси?', 'mf-chk']];
  /** 02.12 (власниця): у керівника «Календар парку» і «Звільняються за 72 год» — одним віджетом, щоб не засмічувати сторінку. */
  function hwCalFree() {
    const F = hwBody(hwFree), C = hwBody(hwCal);
    const short = '<div class="cf-s"><div class="cf-sf"><span class="cf-st">Звільняються за 72 год</span>' + (F.short != null ? F.short : '') + '</div><div class="cf-sc"><span class="cf-st">Вільних машин по днях</span>' + (C.short != null ? C.short : '') + '</div></div>';
    const body = '<h3 class="l4-sh">Звільняються за 72 год' + (F.meta ? ' · ' + F.meta : '') + '</h3>' + F.body + '<h3 class="l4-sh cf-h2">Календар · 7 днів назад і 7 уперед</h3>' + C.body;
    return hw('calfree', 'Календар парку', body, { cls: 's12 o3', short, smeta: F.meta || '', meta: C.meta || '' });
  }
  /** 02.12: «Результат» керівника — тиждень (завантаженість + цифри тижня) або минулий місяць (факт) одним віджетом із перемикачем. */
  function hwResB() {
    const m = store.get('bRes') === 'm';
    const seg = '<span class="l4-pm" role="group" aria-label="Період">' + [['w', 'Тиждень'], ['m', 'Минулий місяць']].map(([k, l]) => '<button type="button" data-bres="' + k + '" aria-pressed="' + ((k === 'm') === m) + '">' + l + '</button>').join('') + '</span>';
    if (m) { const M = hwBody(hwMonthF);
      return hw('bres', 'Результат', M.body, { ico: ST_ICO.plan, cls: 's12 o3', seg, short: (M.short != null ? M.short : M.body), meta: M.meta, smeta: M.meta }); }
    const U = hwBody(hwUtil), W = hwBody(hwWeek);
    const two = (a, b) => '<div class="rb-g"><div>' + a + '</div><div>' + b + '</div></div>';
    // 03.12 (власниця: «недоречного розміру блоки»): згорнуто — один рядок: завантаженість, смуга, головні цифри тижня
    let short = '';
    if (homeL && homeL.kinds) { const K = homeL.kinds[hKey()], c = K.toDate.cur, p = K.toDate.prev, sg = (n, cls, l) => n ? '<span class="ut-' + cls + '" style="flex:' + n + '" title="' + esc(l + ': ' + n + ' машино-днів') + '"></span>' : '';
      const frK = Object.keys(c.fr || {}).filter(k => c.fr[k]).sort((x, y) => (c.fr[y] || 0) - (c.fr[x] || 0));
      short = '<span class="rb-1 rb-in"><span class="rb-u"><b class="tnum">' + (c.util == null ? '—' : c.util + '%') + '</b><small>завантаженість цього тижня' + (c.util != null && p.util != null ? ' · ' + hDelta(c.util, p.util, '', true) : '') + '</small></span>' +
        '<span class="rb-b"><span class="ut-bar" aria-hidden="true">' + sg(c.trip, 'trip', 'у рейсі') + sg(c.nodata, 'nod', 'у рейсі, без дати розвантаження') + sg(c.idle, 'idle', 'простій') + sg(c.check, 'chk', 'перевірити') + '</span><small>машино-дні: у рейсі <b>' + (c.trip + (c.nodata || 0)) + '</b>' + (c.nodata ? ' (з них ' + c.nodata + ' без дати розвантаження)' : '') + ' · простій <b>' + c.idle + '</b></small></span>' +
        '<span class="rb-n">розвантажень <b class="tnum">' + hNum(c.unl) + '</b> ' + hDelta(c.unl, p.unl, '', false, 'минулого') + '</span><span class="rb-n">завантажень <b class="tnum">' + hNum(c.load) + '</b> ' + hDelta(c.load, p.load, '', false, 'минулого') + '</span>' +
        (c.km > 0 ? '<span class="rb-n">км <b class="tnum">' + hNum(c.km) + '</b></span>' : '') + (frK.length ? '<span class="rb-n">фрахт <b class="tnum">' + frK.map(k => hNum(Math.round(c.fr[k])) + ' ' + (DBCUR[k] || k)).join(' + ') + '</b></span>' : '') + '</span>'; }
    return hw('bres', 'Результат', two('<h3 class="l4-sh">Завантаженість парку</h3>' + U.body, '<h3 class="l4-sh">' + esc(W.title || 'Тиждень у цифрах') + '</h3>' + W.body),
      { ico: ST_ICO.plan, cls: 's12 o3', seg, short: short ? '' : two('<span class="cf-st">Завантаженість парку</span>' + (U.short != null ? U.short : ''), '<span class="cf-st">' + esc(W.title || 'Тиждень у цифрах') + '</span>' + (W.short != null ? W.short : '')), meta: W.meta, smeta: short || W.smeta || '' });
  }
  /** 02.12 (власниця): ціна за км — найбільша й найменша за типом перевезень, видно який саме рейс (клік відкриває рейс). */
  function hwPriceB() {
    if (!homeL) return hw('bprice', 'Ціна за км', hSk(3), { cls: 's12 o3' });
    const PR = homeL.price; if (!PR) return '';
    const cur = store.get('bPkm') === 'c', M = cur ? PR.cur : PR.prev, T = M.t || {};
    const seg = '<span class="l4-pm" role="group" aria-label="Період">' + [['p', cap(PR.prev.name)], ['c', cap(PR.cur.name) + ' (триває)']].map(([k, l]) => '<button type="button" data-bpkm="' + k + '" aria-pressed="' + ((k === 'c') === cur) + '">' + esc(l) + '</button>').join('') + '</span>';
    const f = (v, u) => u === 'EUR' ? String(v.toFixed(2)).replace('.', ',') + ' €/км' : String(v.toFixed(1)).replace('.', ',') + ' грн/км';
    const tr = (x, cls, u) => '<button type="button" class="ppk-t ' + cls + '" data-ptrip="' + esc(x.id) + '" title="Відкрити рейс ' + esc(x.id) + '"><b class="tnum">' + f(x.p, u) + '</b><span>' + esc(x.id) + ' · ' + esc(String(x.from || '?').split(',')[0]) + ' → ' + esc(String(x.to || '?').split(',')[0]) + '</span><small class="tnum">' + hNum(x.fr) + ' ' + esc(x.cur) + ' · ' + (x.kmE ? '≈ ' : '') + hNum(x.km) + ' км</small></button>';
    const col = (tp, full) => { const o = T[tp]; if (!o || !o.all) return '';   // типу без рейсів не показуємо (власниця 02.12)
      const u = o.unit;
      const why = o.noFr != null ? [o.noFr ? 'у ' + o.noFr + ' не вписано фрахт' : '', o.noKm ? 'для ' + o.noKm + ' немає км' : ''].filter(Boolean).join(', ') : 'без фрахту чи км';
      if (!o.n) return '<div class="ppk-c zero"><h3 class="l4-sh">' + esc(o.name) + ' · ' + o.all + ' ' + plural(o.all, 'рейс', 'рейси', 'рейсів') + '</h3><p class="muted small">порахувати не можна: ' + why + '</p></div>';
      return '<div class="ppk-c"><h3 class="l4-sh">' + esc(o.name) + ' · ' + o.n + ' ' + plural(o.n, 'рейс', 'рейси', 'рейсів') + (o.all > o.n ? ' <span class="ppk-miss" title="рейси без фрахту або км не враховано">(ще ' + (o.all - o.n) + ' не враховано: ' + why + ')</span>' : '') + (o.est ? ' <span class="ppk-miss" title="Кілометрів немає ні в рейсі, ні у «Відстанях» — узято пряму між містами × 1,25">· км за оцінкою в ' + o.est + '</span>' : '') + '</h3>' +
        '<div class="ppk-avg">середня <b class="tnum">' + f(o.avg, u) + '</b></div>' +
        '<div class="ppk-2"><div><span class="ppk-l up">найбільша</span>' + (full ? o.top : [o.max]).map(x => tr(x, 'up', u)).join('') + '</div><div><span class="ppk-l dn">найменша</span>' + (o.n > 1 ? (full ? o.low : [o.min]).map(x => tr(x, 'dn', u)).join('') : '<p class="muted small">лише один рейс</p>') + '</div></div></div>'; };
    const grid = full => '<div class="ppk-g">' + ['i', 'u', 'c'].map(tp => col(tp, full)).join('') + '</div>';
    // згорнуто — рядок на тип: середня, найбільша, найменша (клік відкриває рейс)
    const lnk = (x, u) => '<button type="button" class="linkbtn" data-ptrip="' + esc(x.id) + '" title="' + esc(x.id + ' · ' + String(x.from || '?').split(',')[0] + ' → ' + String(x.to || '?').split(',')[0] + ' · ' + hNum(x.fr) + ' ' + x.cur + ' · ' + (x.kmE ? '≈ ' : '') + hNum(x.km) + ' км') + '">' + f(x.p, u) + '</button>';
    const line = tp => { const o = T[tp]; if (!o || !o.all) return ''; const why = o.noFr != null ? [o.noFr ? 'без фрахту ' + o.noFr : '', o.noKm ? 'без км ' + o.noKm : ''].filter(Boolean).join(', ') : '';
      return '<div class="ppk-1"><b>' + esc(o.name) + '</b>' + (o.n ? '<span>середня <b class="tnum">' + f(o.avg, o.unit) + '</b></span>' + (o.n > 1 ? '<span>▲ ' + lnk(o.max, o.unit) + '</span><span>▼ ' + lnk(o.min, o.unit) + '</span>' : '') + '<small>' + o.n + ' з ' + o.all + ' ' + plural(o.all, 'рейсу', 'рейсів', 'рейсів') + (why ? ' · ' + why : '') + '</small>' : '<small>' + o.all + ' ' + plural(o.all, 'рейс', 'рейси', 'рейсів') + ' — порахувати не можна' + (why ? ': ' + why : '') + '</small>') + '</div>'; };
    const R = PR.rates || {};
    return hw('bprice', 'Ціна за км', grid(true) + '<p class="l4-note">Фрахт ÷ км рейсу; міжнародні — у євро, решта — у гривні, за курсом НБУ' + (R.EUR ? ' (€ ' + String(R.EUR).replace('.', ',') + ')' : '') + '. Рейс належить місяцю завантаження; переїзди не рахуються. «≈ км» — кілометрів немає в рейсі й у «Відстанях», узято пряму між містами × 1,25.</p>', { ico: PROB.debt, cls: 's12 o3', seg, short: '', meta: 'за ' + esc(M.name), smeta: '<span class="ppk-s ppk-in">' + ['i', 'u', 'c'].map(line).join('').replace(/<div class="ppk-1">/g, '<span class="ppk-1">').replace(/<\/div>/g, '</span>') + '</span>' });
  }
  let mfAll = false;
  function hwMonthF() {
    if (!homeL) return hw('mfact', 'Минулий місяць · факт', homeLErr ? '<p class="msg small">' + esc(homeLErr) + '</p>' : hSk(4), { cls: 's12 o1' });
    const M = homeL.months || []; if (!M.length) return '';
    const k = hKey(), L = M[M.length - 1], c = L[k], prev = M.slice(0, -1);
    const busy = o => o.trip + o.nodata, idle = o => o.rp + o.vc + o.idle + o.check, avail = o => busy(o) + o.vc + o.idle;
    const bar = o => { const tot = busy(o) + idle(o); return '<div class="mf-bar" role="img" aria-label="' + esc(MF_K.filter(x => o[x[0]]).map(x => x[1] + ' ' + o[x[0]]).join(', ')) + '">' + MF_K.filter(x => o[x[0]]).map(x => '<i class="' + x[2] + '" style="flex:' + o[x[0]] + '" title="' + esc(x[1] + ': ' + o[x[0]] + ' ' + plural(o[x[0]], 'день', 'дні', 'днів')) + '"></i>').join('') + '</div>' + (tot ? '' : ''); };
    const unc = o => { const t = busy(o) + idle(o); return t ? Math.round(o.check / t * 100) : 0; };
    const cmp = prev.map(m => '<span class="mf-pm"><b class="tnum">' + (m[k].util == null || unc(m[k]) >= 50 ? '—' : m[k].util + '%') + '</b> ' + esc(m.name) + (unc(m[k]) >= 50 ? ' <small class="mf-unc">дані неповні</small>' : unc(m[k]) >= 10 ? ' <small class="mf-unc">не ясно ' + unc(m[k]) + '%</small>' : '') + '</span>').join('');
    const totD = avail(c), estP = totD ? Math.round(c.nodata / totD * 100) : 0, asOf = homeL.at ? ' · станом на ' + dd(String(homeL.at).slice(0, 10)) : '';
    const sub = 'машино-днів у рейсі за ' + esc(L.name) + (estP ? ', з них ' + estP + '% — рейси без дати розвантаження' : '');
    const T = (L.trucks || []).filter(o => k === 'all' || (k === 'intl' ? o.kind !== 'd' : o.kind === 'd')).slice().sort((a, b) => (b.idle - a.idle) || (b.rp + b.vc - a.rp - a.vc) || ((a.util || 0) - (b.util || 0)));   // критик: угорі — підтверджений простій «без вантажу», не прогалини в даних
    const why = o => { const p = []; if (o.rp) p.push('ремонт ' + o.rp); if (o.vc) p.push('відпустка ' + o.vc); if (o.idle) p.push('без вантажу ' + o.idle + (o.idleE ? ' (≈' + o.idleE + ')' : '')); if (o.check) p.push('не ясно ' + o.check); return p.join(' · ') || 'без простоїв'; };
    const rows = (mfAll ? T : T.slice(0, 8)).map(o => '<button type="button" class="mf-r" data-htruck="' + esc(o.id) + '"><span class="mf-id">' + esc(o.id) + '</span><span class="mf-u tnum' + (o.util != null && o.util < 60 ? ' low' : '') + '">' + (o.util == null ? '—' : o.util + '%') + '</span>' + bar(o) + '<small>' + esc(why(o)) + '</small></button>').join('');
    const idleT = c.rp + c.vc + c.idle;   // «не ясно» — не простій (критик)
    const body = '<div class="mf-g"><div><div class="mf-top"><div><div class="ut-big tnum">' + (c.util == null ? '—' : c.util + '<small>%</small>') + '</div><div class="ut-sub">' + sub + '</div></div><div class="mf-cmp"><small>раніше</small>' + cmp + '</div></div>' + bar(c) +
      '<div class="plgs ut-lg">' + MF_K.filter(x => c[x[0]]).map(x => '<span class="plg"><i class="' + x[2] + '"></i>' + x[1] + ' <b>' + c[x[0]] + '</b></span>').join('') + '</div>' +
      (c.check > (c.trucks * L.days) * 0.1 ? '<p class="mf-warn">' + svgI(PROB.trip) + '<span><b>' + c.check + ' ' + plural(c.check, 'машино-день', 'машино-дні', 'машино-днів') + ' не ясні</b> — машини стоять понад 14 днів без рейсу. Поки логісти не внесуть рейси, відсоток неточний.</span></p>' : '') +
      '<p class="mf-sum">Простоїв <b>' + idleT + ' ' + plural(idleT, 'машино-день', 'машино-дні', 'машино-днів') + '</b>' + (idleT ? ': ' + [c.rp ? 'ремонт ' + c.rp : '', c.vc ? 'відпустки ' + c.vc : '', c.idle ? 'без вантажу ' + c.idle : ''].filter(Boolean).join(', ') : '') + (c.check ? ' · не ясно ще ' + c.check : '') + ' · рейсів завантажено ' + c.trips + (Object.keys(c.fr || {}).length ? ' · фрахт розвантажених ' + b2Sum(c.fr) : '') + (c.idleE ? '. «Без вантажу» включає ' + c.idleE + ' днів за оцінкою — рейси без дати розвантаження після очікуваного кінця' : '') + '.' + (c.rp ? ' Дні ремонту й «не ясні» у відсоток не входять.' : ' «Не ясні» дні у відсоток не входять.') + '</p>' +
      (homeL.bench && (c.idle || c.rp || c.vc) ? '<div class="mf-lost"><div class="mf-lost-t">Недоотримано ≈ <b class="tnum">' + b2Sum({ UAH: c.idle * homeL.bench }) + '</b> <span class="mf-beta">оцінка, перевіряємо</span></div>' +
        '<small>без вантажу ' + c.idle + ' дн × ' + b2Sum({ UAH: homeL.bench }) + ' — середній прибуток машини за день' + (c.idleE ? ' (з них ' + c.idleE + ' дн за оцінкою кінця рейсу)' : '') +
        (c.rp + c.vc ? '. Окремо ремонти й відпустки: ' + (c.rp + c.vc) + ' дн ≈ ' + b2Sum({ UAH: (c.rp + c.vc) * homeL.bench }) : '') + (c.check ? '. «Не ясні» ' + c.check + ' дн не враховано' : '') + '.</small></div>' : '') +
      '</div><div>' + (rows ? '<h3 class="l4-sh">По машинах · найдовший простій без вантажу вгорі</h3><div class="mf-list">' + rows + (T.length > 8 ? '<button type="button" class="link mf-more" data-mfall="1">' + (mfAll ? 'Згорнути' : 'Ще ' + (T.length - 8) + ' ›') + '</button>' : '') + '</div>' : '') + '</div></div>' +
      '<p class="l4-note">Ремонти й відпустки — з «Відсутностей» (вносить логіст на головній). Простій без запису — «без вантажу».</p>';
    const short = '<div class="mf-top"><div><div class="ut-big tnum">' + (c.util == null ? '—' : c.util + '<small>%</small>') + '</div><div class="ut-sub">' + sub + '</div></div><div class="mf-cmp"><small>раніше</small>' + cmp + '</div></div>' + bar(c) + '<p class="mf-sum">Простоїв <b>' + idleT + '</b> машино-днів' + (c.check ? ', не ясно ' + c.check : '') + (c.rp + c.vc ? ', з них ремонт і відпустки ' + (c.rp + c.vc) : '') + '</p>';
    return hw('mfact', 'Минулий місяць · факт', body, { cls: 's12 o1', short, smeta: '', meta: c.trucks + ' ' + plural(c.trucks, 'машина', 'машини', 'машин') + ' · ' + L.days + ' днів' + asOf, sum: c.util == null ? '' : c.util + '% за ' + L.name });
  }
  /** v57: план на 14 днів і для керівника — той самий, що в логіста. */
  /** 03.12 (власниця: «замінюй одним»): керівнику — той самий «Календар перевезень», що в логіста. Згорнуто — сім днів (кожен розгортається), розгорнуто — машини × дні на 7 / 14 днів. */
  function hwCalB() {
    if (!board) return hw('calp', 'Календар перевезень', hSk(5), { cls: 's12 o2' });
    if (!lhAbs && !hwCalB._ab) { hwCalB._ab = 1; api('list', { sheet: 'Відсутності' }).then(r => { lhAbs = (r.rows || []).filter(o => o['З']); if (!$('home').hidden) logDraw(); }).catch(() => { lhAbs = []; }); }
    lhXFetch(() => !$('home').hidden);
    const all = board.trucks.filter(kAct), t0 = new Date(new Date().toDateString()), di = s => s ? Math.round((new Date(s + 'T00:00:00') - t0) / 864e5) : null, RX = {}, R = all.map(x => (RX[x.id] = mRow(x)));
    const freeD = x => { const t = x.trip && !x.trip.order ? x.trip : null; if (x.next) return 99; if (!t) return 0; if (t.st && t.st.event === 'розвантажено') return 0; return t.unload ? Math.max(0, di(t.unload)) : mEst(RX[x.id], t, true); };
    const dayL = n => { const d = new Date(t0); d.setDate(d.getDate() + n); return d.toLocaleDateString('uk-UA', { weekday: 'short' }) + ' ' + pad2(d.getDate()); };
    const pn = store.get('bPlanN') === '14' ? 14 : 7, fix = h => String(h).replace(/data-msel=/g, 'data-htruck=').replace(/<button type="button" class="link[^"]*" data-labs="1">[^<]*<\/button>/g, '');
    const seg = '<span class="l4-pm" role="group" aria-label="Період">' + [7, 14].map(n => '<button type="button" data-bpn="' + n + '" aria-pressed="' + (pn === n) + '">' + n + ' днів</button>').join('') + '</span>';
    const body = '<div class="p14-n' + pn + '">' + fix(lhPlan14(all, freeD, di, dayL, t0, pn)) + '</div>';
    return hw('calp', 'Календар перевезень', body, { ico: PROB.trip, cls: 's12 o2', seg: wOpen('calp') ? seg : '', short: fix(lhCalShort(all, R, RX, di, dayL, t0)), smeta: 'коротко · розгорніть — машини по днях', meta: all.length + ' ' + plural(all.length, 'машина', 'машини', 'машин') });
  }
  function hwPlanB() {
    if (!board) return hw('plan14', 'План · 14 днів', hSk(5), { cls: 's12 o2' });
    if (!lhAbs && !hwPlanB._ab) { hwPlanB._ab = 1; api('list', { sheet: 'Відсутності' }).then(r => { lhAbs = (r.rows || []).filter(o => o['З']); if (!$('home').hidden) logDraw(); }).catch(() => { lhAbs = []; }); }
    const all = board.trucks.filter(kAct), t0 = new Date(new Date().toDateString()), di = s => s ? Math.round((new Date(s + 'T00:00:00') - t0) / 864e5) : null, RX = {}; all.forEach(x => RX[x.id] = mRow(x));
    const freeD = x => { const t = x.trip && !x.trip.order ? x.trip : null; if (x.next) return 99; if (!t) return 0; if (t.st && t.st.event === 'розвантажено') return 0; return t.unload ? Math.max(0, di(t.unload)) : mEst(RX[x.id], t, true); };
    const dayL = n => { const d = new Date(t0); d.setDate(d.getDate() + n); return d.toLocaleDateString('uk-UA', { weekday: 'short' }) + ' ' + pad2(d.getDate()); };
    const pn = store.get('bPlanN') === '14' ? 14 : 7;   // 02.12 власниця: звично 7 днів, розгортається на 14
    const seg = '<span class="l4-pm" role="group" aria-label="Період плану">' + [7, 14].map(n => '<button type="button" data-bpn="' + n + '" aria-pressed="' + (pn === n) + '">' + n + ' днів</button>').join('') + '</span>';
    const body = '<div class="mf-pnh">' + seg + '</div>' + '<div class="p14-n' + pn + '">' + lhPlan14(all, freeD, di, dayL, t0, pn).replace(/data-msel=/g, 'data-htruck=') + '</div>', nF = all.filter(x => freeD(x) <= 0).length;
    return hw('plan14', 'План · ' + pn + ' днів', body, { cls: 's12 o2', short: '<p class="muted small">Вільні зараз: <b>' + nF + '</b>. Розгорніть — машини по днях на 7 днів (можна 14), ремонти й відпустки.</p>', smeta: '', meta: all.length + ' ' + plural(all.length, 'машина', 'машини', 'машин') });
  }
  /** «Перевірити, чи внесено рейс» — однаково в логіста й керівника: вільна понад 14 днів або без жодного рейсу. */
  const hCheckList = T => T.filter(x => (x.status === 'free' && daysFrom(x.since) > 14) || x.status === 'none');
  const hCheckRow = chk => '<button type="button" class="hrow hchk" data-lact="idle"><span>' + svgI(PROB.trip) + 'Перевірити, чи внесено рейс: <b>' + chk.map(x => esc(x.id)).slice(0, 6).join(', ') + (chk.length > 6 ? '…' : '') + '</b><small>«простій» понад 14 днів — найчастіше рейс просто не внесли</small></span><span class="hgo" aria-hidden="true">›</span></button>';
  // 6. Календар парку −7…+7. Після сьогодні в машини в рейсі без дати розвантаження — «невідомо», не «вільно»
  function hwCal() {
    if (!homeL) return hw('cal', 'Календар парку', homeLErr ? '<p class="msg small">' + esc(homeLErr) + '</p>' : hSk(5), { cls: 's12 o6' });
    const C = homeL.cal, N = C.days, rows = C.rows.filter(r => hKind === 'all' || r.kind === kWant());
    const d0 = new Date(C.from + 'T00:00:00'), day = i => { const d = new Date(d0); d.setDate(d.getDate() + i); return d; };
    const pc = i => 'calc(' + i + ' * 100% / ' + N + ')';
    let holes = 0;
    const runs = (s, ch) => { const o = []; let i = 0; while (i < s.length) { if (s[i] !== ch) { i++; continue; } let j = i; while (j < s.length && s[j] === ch) j++; o.push([i, j - 1]); i = j; } return o; };
    const head = '<div class="cal-r cal-hd" aria-hidden="true"><span class="cal-k"></span><div class="cal-t">' + Array.from({ length: N }, (_, i) => { const d = day(i), we = d.getDay() === 0 || d.getDay() === 6;
      return '<span class="cal-d' + (i === C.today ? ' now' : '') + (we ? ' we' : '') + '" style="left:' + pc(i) + ';width:' + pc(1) + '">' + DOWS[d.getDay()] + '<b>' + d.getDate() + '</b></span>'; }).join('') + '</div></div>';
    const body = rows.map(r => {
      // кілька рейсів, що перекриваються в днях (контейнеровоз: 2–3 за день), — однією смугою «N рейсів», без налізлих підписів (v48)
      const segs = []; r.segs.map(s => { const a = Math.max(0, s.a); let b = s.b == null ? (() => { let j = a; while (j + 1 < N && r.days[j + 1] === 'u') j++; return j; })() : s.b; b = Math.min(N - 1, b); return Object.assign({}, s, { ca: a, cb: b }); })
        .filter(s => s.cb >= s.ca).sort((x, y) => x.ca - y.ca || x.cb - y.cb).forEach(s => { const g = segs[segs.length - 1]; if (g && s.ca <= g.cb) { g.list.push(s); g.cb = Math.max(g.cb, s.cb); } else segs.push({ ca: s.ca, cb: s.cb, list: [s] }); });
      const bars = segs.map(g => { const s = g.list.length === 1 ? g.list[0] : Object.assign({}, g.list[0], { b: g.list.some(x => x.b == null) ? null : g.cb, t: g.list.length + ' ' + plural(g.list.length, 'рейс', 'рейси', 'рейсів') + ': ' + g.list.map(x => x.t).join('; '), id: g.list.map(x => x.id).join(', '), adr: g.list.some(x => x.adr), k: g.list.some(x => x.k === 'i') ? 'i' : 'd' });
        const a = g.ca, b = g.cb;
        const len = b - a + 1, tip = s.id + ' · ' + s.t + (s.b == null ? ' · без дати розвантаження' : '') + (s.adr ? ' · АДР' : '') + ' — натисніть: рейс збоку';
        return '<button type="button" class="cal-bar k-' + s.k + (s.b == null ? ' open' : '') + (s.adr ? ' adr' : '') + (len < 2 ? ' short' : '') + (s.a < 0 ? ' cut-l' : '') + (s.b != null && s.b > N - 1 ? ' cut-r' : '') + '" style="left:' + pc(a) + ';width:' + pc(len) + '" data-htruck="' + esc(r.id) + '" data-htripid="' + esc(s.id) + '" title="' + esc(tip) + '" aria-label="' + esc(r.id + ': ' + tip) + '">' + (len < 2 ? (g.list.length > 1 ? '<b class="cal-n">' + g.list.length + '</b>' : '') : '<span>' + esc(g.list.length > 1 ? g.list.length + ' ' + plural(g.list.length, 'рейс', 'рейси', 'рейсів') + ' · ' + g.list[0].t : s.t) + '</span>') + '</button>'; }).join('');
      const fut = runs(r.days, '_').filter(([a, b]) => a > C.today && b - a + 1 >= 3); holes += fut.length;
      const lbl = (cls, a, b, t) => '<span class="cal-gap ' + cls + '" style="left:' + pc(a) + ';width:' + pc(b - a + 1) + '">' + t + '</span>';
      const gaps = runs(r.days, '.').filter(([a, b]) => b - a + 1 >= 2).map(([a, b]) => lbl('', a, b, (b - a + 1) + ' дн')).join('') +
        runs(r.days, '?').map(([a, b]) => lbl('cq', a, b, b - a + 1 >= 4 ? 'перевірити, чи внесено рейс' : '?')).join('') +
        runs(r.days, 'n').map(([a, b]) => lbl('cn', a, b, b - a + 1 >= 4 ? 'невідомо — немає дати розвантаження' : '?')).join('') +
        fut.map(([a, b]) => '<button type="button" class="cal-hole" style="left:' + pc(a) + ';width:' + pc(b - a + 1) + '"' + (canTrip() ? ' data-hnew="' + esc(r.id) + '"' : ' disabled') + ' aria-label="' + esc(r.id + ': вільно ' + (b - a + 1) + ' дн з ' + dd(isoDay(day(a))) + (canTrip() ? ' — новий рейс' : '')) + '">вільно ' + (b - a + 1) + (b === N - 1 ? '+' : '') + ' дн</button>').join('');
      return '<div class="cal-r" role="listitem"><span class="cal-k"><span class="plate ua">' + esc(r.id) + '</span></span><div class="cal-t">' + gaps + bars + '<span class="cal-now" style="left:' + pc(C.today) + ';width:' + pc(1) + '" aria-hidden="true"></span></div></div>';
    }).join('');
    const leg = '<p class="hleg"><span class="lg-b k-i"></span>міжнародний <span class="lg-b k-d"></span>внутрішній <span class="lg-b adr"></span>АДР <span class="lg-b lg-short"></span>рейс на 1 день <span class="lg-b open"></span>без дати розвантаження <span class="lg-b cn"></span>невідомо, коли звільниться <span class="lg-b hole"></span>вільно попереду ≥ 3 дн <span class="lg-b cq"></span>перевірити, чи внесено рейс</p>';
    const fd = []; for (let i = C.today; i < Math.min(N, C.today + 8); i++) fd.push([i, rows.filter(r => '_.?'.indexOf(r.days[i]) >= 0).length]);
    const noUnl = rows.filter(r => r.days.slice(C.today + 1).indexOf('n') >= 0).map(r => r.id), chkL = board ? hCheckList(board.trucks.filter(kOk)) : [];
    const short = '<div class="hs-cal" role="list" aria-label="Вільних машин по днях">' + fd.map(([i, v]) => { const d = day(i);
        return '<div class="hs-cd' + (i === C.today ? ' now' : '') + '" role="listitem"><span>' + (i === C.today ? 'сьогодні' : DOWS[d.getDay()]) + '</span><small>' + dd(isoDay(d)) + '</small><b class="tnum">' + v + '</b><span class="sr"> ' + plural(v, 'вільна', 'вільні', 'вільних') + '</span></div>'; }).join('') + '</div>' +
      ((noUnl.length || chkL.length) ? '<p class="hs-tags">' + (noUnl.length ? '<button type="button" class="tag warn" data-lact="nounl">' + svgI(PROB.drv) + esc(noUnl.slice(0, 4).join(', ') + (noUnl.length > 4 ? '…' : '')) + ' — немає дати розвантаження</button>' : '') +
        chkL.slice(0, 2).map(x => '<button type="button" class="tag warn" data-htruck="' + esc(x.id) + '">' + svgI(PROB.trip) + esc(x.id) + (x.status === 'free' ? ' простій ' + daysFrom(x.since) + ' дн' : ' без рейсів') + '</button>').join('') + '</p>' : '');
    return hw('cal', 'Календар парку', '<div class="cal-sc"><div class="cal" role="list" aria-label="Календар парку: 7 днів назад і 7 уперед">' + head + body + '</div></div>' + leg,
      { cls: 's12 o6', scls: 'ss6', short, smeta: 'вільних машин по днях', meta: dd(C.from) + ' – ' + dd(isoDay(day(N - 1))) + ' · сьогодні виділено' + (holes ? ' · <b>дірок попереду: ' + holes + '</b>' : '') });
  }
  // 7. Кордон і документи (логіст, міжнародні): прострочене — окремим рядком, як у «Панелі дня» керівника
  const RMPD_L = { ok: ['ok', 'RMPD ✓'], ai: ['warn', 'RMPD: глянути'], wait: ['warn', 'RMPD: чекає'], warn: ['bad', 'RMPD: розбіжність'], none: ['bad', 'RMPD немає'] };
  const hShowBorder = () => me && me.role === 'логіст' && hKind !== 'dom';
  function hwBorder() {
    if (!hShowBorder()) return '';
    if (!board) return hw('border', 'Кордон і документи', hSk(3), { cls: 's5 o7' });
    const T = board.trucks.filter(kOk), wait = ['замитнення', 'на кордоні', 'розмитнення'];
    const near = T.filter(x => x.ech || (x.status === 'trip' && x.trip && x.trip.st && wait.indexOf(x.trip.st.event) >= 0));
    const docs = [], over = []; T.forEach(x => x.problems.filter(p => p.k === 'doc' || p.k === 'tir').forEach(p => (/простроч/.test(p.t) ? over : docs).push({ x, p })));
    docs.sort((a, b) => b.p.urgent - a.p.urgent);
    const rm = x => { const r = x.trip && !x.trip.order && x.trip.rmpd && RMPD_L[x.trip.rmpd]; return r ? '<span class="tag ' + r[0] + '">' + r[1] + '</span>' : ''; };
    const rmIds = [...logRmpd].filter(id => T.some(x => x.id === id));
    const overM = {}; over.forEach(o => overM[o.x.id] = 1);
    const body = echQueueHtml(T) + '<h3 class="hw-h3">Біля кордону й у черзі <span class="tnum">' + near.length + '</span></h3>' + (near.length ? '<ul class="hl">' + near.map(x => '<li><button type="button" class="hrow" data-htruck="' + esc(x.id) + '" title="' + esc(x.ech ? echShort(x.ech) : cap(x.trip.st.event) + (x.trip.cross ? ' · ' + x.trip.cross : '')) + '"><span class="plate ua">' + esc(x.id) + '</span><span class="hl-t">' + esc(x.ech ? echShort(x.ech) : cap(x.trip.st.event) + (x.trip.cross ? ' · ' + x.trip.cross : '') + ' · ' + tkTime(x.trip.st.at)) + '</span>' + rm(x) + '</button></li>').join('') + '</ul>' : '<p class="muted small">Зараз ніхто не стоїть на кордоні (за кроками водіїв і листами єЧерги).</p>') +
      (rmIds.length ? '<button type="button" class="hrow hchk" data-lact="rmpd"><span>RMPD перед кордоном не перевірено: <b>' + rmIds.join(', ') + '</b></span><span class="hgo" aria-hidden="true">›</span></button>' : '') +
      '<h3 class="hw-h3">Документи й TIR</h3>' +
      (over.length ? '<button type="button" class="hrow hbad" data-hgo="docs"><span><b>Прострочено: ' + over.length + '</b> <small>' + Object.keys(overM).slice(0, 6).join(', ') + (Object.keys(overM).length > 6 ? '…' : '') + '</small></span><span class="hgo" aria-hidden="true">›</span></button>' : '') +
      '<p class="hl-sub">Спливають за 30 днів: <b class="tnum">' + docs.length + '</b></p>' +
      (docs.length ? '<ul class="hl">' + docs.slice(0, 3).map(({ x, p }) => '<li class="hl-doc' + (p.urgent ? ' bad' : '') + '"><span class="plate ua">' + esc(x.id) + '</span><span class="hl-t" title="' + esc(p.t) + '">' + (p.urgent ? '<span class="sr">Терміново: </span>' : '') + esc(p.t) + '</span></li>').join('') + '</ul>' : '') +
      '<button type="button" class="link" data-hgo="docs">Усі документи →</button>';
    const short = '<p class="hs-line"><b class="tnum">' + near.length + '</b> біля кордону й у черзі</p>' +
      (rmIds.length ? '<button type="button" class="hrow hbad" data-lact="rmpd"><span>RMPD не перевірено: <b>' + rmIds.slice(0, 5).join(', ') + '</b></span><span class="hgo" aria-hidden="true">›</span></button>' : '') +
      (over.length ? '<button type="button" class="hrow hbad" data-hgo="docs"><span>Прострочено <b>' + over.length + '</b> · спливає ' + docs.length + '</span><span class="hgo" aria-hidden="true">›</span></button>' : '<p class="hs-line">Документи: спливає за 30 днів <b class="tnum">' + docs.length + '</b></p>');
    return hw('border', 'Кордон і документи', body, { cls: 's5 o7', scls: 'ss4', short, sum: near.length + ' біля кордону · ' + (over.length ? 'прострочено ' + over.length : docs.length + ' докум.') });
  }
  function logDraw() {
    if (hRole() && $('lh')) return lhDraw();   // v57: головна логіста — віджети
    if (hRole() && $('m51')) return mDraw();   // v51: головна логіста — «Машини зараз»
    if (!hRole() || !$('hwBox')) return;
    hPhoneWas = hPhone();
    const box = $('hwBox'), ae = document.activeElement, fk = ae && box.contains(ae) ? ['data-wtg', 'data-wtt', 'data-wall', 'data-lact', 'data-hk', 'data-htg', 'data-htruck', 'data-hgo', 'data-ckday', 'data-bpn', 'data-bres', 'data-bpkm'].map(a => ae.getAttribute(a) ? '[' + a + '="' + ae.getAttribute(a) + '"]' : '').find(Boolean) : '';
    const seg = '<div class="seg" role="group" aria-label="Які рейси показувати">' + [['all', 'Усі'], ['dom', 'Внутрішні'], ['intl', 'Міжнародні']].map(k => '<button type="button" data-hk="' + k[0] + '" aria-pressed="' + (hKind === k[0]) + '">' + k[1] + '</button>').join('') + '</div>';
    const boss = me.role !== 'логіст';
    const grid = '<div class="hgrid' + (boss ? ' hgrid-boss' : '') + '">' + (boss ? '' : hwAct()) + (boss ? hwCalB() + hwConv() + hwResB() + hwPriceB() :   // 03.12: один календар; конвеєр — одразу під ним
       hwFree() + hwUtil() + hwConv() + hwWeek() + hwBorder() + hwCal()) + '</div>';
    const ks = (grid.match(/data-w="[^"]+"/g) || []).map(x => x.slice(8, -1)).concat(wExtra()), nOpen = ks.filter(wOpen).length;
    const wall = '<span class="hwall"><button type="button" class="btn small" data-wall="short"' + (nOpen ? '' : ' disabled') + '>Згорнути все</button><button type="button" class="btn small" data-wall="open"' + (nOpen === ks.length ? ' disabled' : '') + '>Розгорнути все</button></span>';
    if (boss) fitSoon();
    box.innerHTML = '<div class="hbar">' + (boss ? '<h2 class="hbar-h">Парк і рейси</h2>' : '') + seg + '<span class="muted small hupd"><span id="hAgo">' + esc(hAgo()) + '</span> · <button type="button" class="link" data-hgo="reload">оновити</button></span>' + wall + '</div>' + grid;
    if (fk) { const f = box.querySelector(fk); if (f) f.focus({ preventScroll: true }); }
    if (boss && $('bwL')) bossDraw();   // дошка прийшла — RMPD у «Панелі дня» (v51)
  }
  /** v51: ключі віджетів «Панелі дня» (bwL / bwR), щоб «Згорнути все / Розгорнути все» охоплювали і їх. */
  const wExtra = () => [...document.querySelectorAll('#bwL .hw[data-w], #bwR .hw[data-w]')].map(w => w.dataset.w);
  function wallSync() {
    const ks = [...document.querySelectorAll('#hwBox .hw[data-w], #bwL .hw[data-w], #bwR .hw[data-w]')].map(w => w.dataset.w), n = ks.filter(wOpen).length;
    const a = document.querySelector('#hwBox [data-wall="short"]'), b = document.querySelector('#hwBox [data-wall="open"]');
    if (a) a.disabled = !n; if (b) b.disabled = n === ks.length;
  }
  $('homeWork').addEventListener('click', e => {
    if (!hRole() || $('home').hidden) return;
    const t = e.target.closest('[data-wtg],[data-wtt],[data-wall],[data-lact],[data-hk],[data-htg],[data-htruck],[data-hnew],[data-hgo],[data-mfall],[data-bpn],[data-bres],[data-bpkm],[data-ptrip],[data-ckday]'); if (!t || !t.closest('#hwBox, #m51Drop')) return;
    if (t.dataset.ckday != null && !t.dataset.htruck) { const n = +t.dataset.ckday; lhPlanOpen.day = lhPlanOpen.day === n ? null : n; logDraw(); const xx = document.getElementById('ckX'); if (xx) xx.scrollIntoView({ block: 'nearest' }); return; }
    const d = t.dataset;
    if (d.mfall) { mfAll = !mfAll; return logDraw(); }
    if (d.bpn) { store.set('bPlanN', d.bpn); return logDraw(); }
    if (d.bres) { store.set('bRes', d.bres); return logDraw(); }
    if (d.bpkm) { store.set('bPkm', d.bpkm); return logDraw(); }
    if (d.ptrip) return openTrip(d.ptrip, 'home');
    if (d.wtg || d.wtt) { const k = d.wtg || d.wtt; wSet(k, !wOpen(k)); logDraw(); }
    else if (d.wall) { $('homeWork').querySelectorAll('#hwBox .hw[data-w], #bwL .hw[data-w], #bwR .hw[data-w]').forEach(w => wSet(w.dataset.w, d.wall === 'open')); if ($('bwL')) bossDraw(); logDraw(); const b = $('hwBox').querySelector('[data-wall="' + (d.wall === 'open' ? 'short' : 'open') + '"]'); if (b) b.focus(); }
    else if (d.lact) { if (d.lact === 'dups') { if (dups && dups.length) dupsOpen(); else openBoardF('all'); } else openBoardF(d.lact); }
    else if (d.hk) { hKind = d.hk; store.set('hKind', hKind); logDraw(); }
    else if (d.htg) { hOpen[d.htg] = !hOpen[d.htg]; logDraw(); }
    else if (d.htruck) { if (mOn()) mSelect(d.htruck, t); else boardTruck(d.htruck); }
    else if (d.hnew) tripForm(null, { truck: d.hnew });
    else if (d.hgo === 'reload') logLoad(true);
    else if (d.hgo === 'docs') openDocs();
    else if (d.hgo === 'park' || d.hgo === 'drivers') openPark(d.hgo);   // v53
    else if (d.hgo === 'echx') echExtOpen();
    else if (d.hgo === 'wait' || d.hgo === 'queue') { openBoardF('all'); setTimeout(() => { const s = $(d.hgo === 'wait' ? 'bWait' : 'bQueue'); if (s && !s.hidden) { s.scrollIntoView({ behavior: smooth(), block: 'start' }); const h = s.querySelector('h2'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } } else toast(d.hgo === 'wait' ? 'Заявок без машини зараз немає.' : 'Причепів у черзі зараз немає.'); }, 120); }
  });

  /* ── v51 (ADR-096, макет v0.5): головна логіста = «Машини зараз». Уся сторінка — статуси машин (Хто · Рейс і етап · Де зараз ·
     Чого чекає / чого бракує), групи, пошук, порядок, «Усі / ЄС / Україна», «Мої машини»; рядок етапів — фільтр (колишній конвеєр);
     праворуч — та сама панель рейсу, що на дошці (bPanelOpen), без вибору — «Парк зараз»; решта віджетів — чипи-розгортки зверху
     (вміст — розгорнуті віджети v50 через hwRaw). Дані — ті самі board + home.logist, нових запитів немає (крім truck.logist). ── */
  const M_ST = [['load', 'Завантаження'], ['tob', 'До кордону'], ['brd', 'Кордон'], ['tou', 'Після кордону'], ['dmov', 'По Україні'], ['unl', 'Розвантаження'], ['free', 'Вільні'], ['idle', 'Простій']];
  const PACK_FROM = '2026-12-05';   // власниця 05.12: рахуємо від сьогодні (до того рахунки були, але не записані) — та сама дата, що на сервері (Pack.gs PACK_FROM)
  const PACK_FROM_OLD = '2026-11-28';   // v56: «передати в бухгалтерію» — для рейсів, розвантажених від запуску пакетів (старі не «кричать»)
  const M_STN = {}; M_ST.forEach(s => M_STN[s[0]] = s[1]);
  const M_AFTER = ['кордон пройдено', 'розмитнення', 'на розвантаженні', 'розвантажено'];
  const mKey = k => 'lcorp.h51.' + k, mMem = {};   // сховище недоступне (приватне вікно) — вибір живе до перезавантаження
  const mGet = k => k in mMem ? mMem[k] : store.get(mKey(k)), mSet = (k, v) => { mMem[k] = v; store.set(mKey(k), v); };
  const mOn = () => !!me && me.role === 'логіст' && !!$('m51') && !$('home').hidden;
  /** Причіп із черги, що підходить вільній машині: те саме місто (де стоїть за GPS або куди привіз останній рейс). Відстаней немає — лише збіг міста. */
  const mCity = s => String(s || '').toLowerCase().replace(/^≈\s*/, '').split(/[,(·]/)[0].replace(/\s+/g, ' ').trim();
  function mFit(x) {
    if (x.status === 'trip' || x.next || !board || !(board.queue || []).length) return null;
    const mv = bMove(x), here = [mv && mv.place, x.last && x.last.to].map(mCity).filter(Boolean);
    return (board.queue || []).find(z => here.indexOf(mCity(z.from)) >= 0) || null;
  }
  /** Модель рядка: етап, «де», «чого чекає», «чого бракує» (ті самі пункти, що в «Що не закрито» панелі й у розгортках). */
  /** v56.6: черга єЧерги, що стосується рейсу цієї машини: власна, або та, яку для неї тримає інша; у «тримача» — жодної. */
  const qE = x => x.holdFor ? null : (x.ech || (x.heldBy && x.heldBy.ech) || null);
  function mRow(x) {
    const t = x.status === 'trip' && x.trip ? x.trip : null, real = !!t && !t.order, ev = (real && t.st && t.st.event) || '', k = t ? tKind(x) : (x.status === 'free' && daysFrom(x.since) <= 3 ? 'free' : 'idle');
    let st = k, guess = false;
    if (t) {
      if (k === 'i') st = !ev || ev === 'на завантаженні' ? 'load' : ev === 'завантажено' || ev === 'замитнення' ? 'tob' : ev === 'на кордоні' ? 'brd' : ev === 'кордон пройдено' || ev === 'розмитнення' ? 'tou' : 'unl';
      else st = !ev || ev === 'на завантаженні' ? 'load' : ev === 'на розвантаженні' || ev === 'розвантажено' ? 'unl' : 'dmov';
      if (k === 'i' && qE(x) && /черз|готуйт|виклик/.test(qE(x).state || '') && (st === 'load' || st === 'tob')) st = 'brd';
      // З-025 (1951: «48 год у черзі», а машина вже під Львовом): за GPS кордон позаду — наступна точка розмитнення / розвантаження і країна вже «з того боку» — не «на кордоні»
      if (k === 'i' && ev !== 'на кордоні' && (st === 'load' || st === 'tob' || st === 'brd') && x.dist && !x.dist.off && !x.dist.next && /^(uncust|unload)$/.test(x.dist.key || '')) {
        const P0 = board && board.pos && board.pos.trucks, cc0 = (P0 && P0[x.id] && P0[x.id].cc) || '', imp0 = t.dir && t.dir.v === 'імпорт', exp0 = t.dir && t.dir.v === 'експорт';
        if (!cc0 || (imp0 && cc0 === 'UA') || (exp0 && cc0 !== 'UA') || (!imp0 && !exp0)) { st = 'tou'; guess = true; } }
      // v57.1: водій кроків не відмічає (більшість рейсів), а завантаження вже минуло — етап за GPS (позначено «≈»), а не «завантаження» тижнями
      if (!ev && st === 'load' && t.load && daysFrom(t.load) >= 1) { const P = board && board.pos, p = P && P.trucks && P.trucks[x.id], cc = p && (p.cc || '');
        if (k !== 'i') { st = 'dmov'; guess = true; }
        else if (cc) { const out = t.dir && t.dir.v === 'імпорт' ? cc !== 'UA' : cc === 'UA'; st = out ? 'tob' : 'tou'; guess = true; } }
    }
    // v56 (рішення 28.11): три рівні — 'bad' Термінове · 'warn' Звернути увагу · 'info' Інформація (у lvl не рахується)
    const miss = [], add = (lv, tx, act, key) => miss.push({ lv, tx, act: act || 'Відкрити', key: key || '' });
    const passed = t && M_AFTER.indexOf(ev) >= 0, nearB = st === 'brd' || !!(qE(x) && /черз|готуйт|виклик/.test(qE(x).state || '')) || !!(x.gpsHint && /кордон/.test(x.gpsHint.step || ''));
    const echCall = !!(qE(x) && /готуйт|виклик/.test(qE(x).state || '')), inQ = !!(qE(x) && /черз/.test(qE(x).state || '')), imp = !!(t && t.dir && t.dir.v === 'імпорт'), loaded = !!ev && ev !== 'на завантаженні';
    if (t && t.order) { const d = t.load ? daysFrom(t.load) : -9; add(d >= -1 ? 'bad' : 'warn', d >= -1 ? 'Створити рейс — завантаження ' + (d >= 0 ? 'сьогодні' : 'завтра') : 'Заявка без рейсу', 'Відкрити'); }
    if (real && k === 'i' && !passed && t.rmpd === 'none' && (echCall || inQ || (imp && loaded))) add('bad', echCall ? 'Немає RMPD — виклик на кордон' : inQ ? 'Немає RMPD — машина в черзі на кордон' : 'Немає RMPD — імпорт завантажено', 'Відкрити', 'rmpd');
    if (real && k === 'i' && !passed && t.rmpd === 'warn') add(echCall || inQ || nearB ? 'bad' : 'warn', 'RMPD ≠ CMR', 'Звірити', 'rmpd');
    if (real && t.qh && t.qh.lvl) add(t.qh.lvl === 'bad' ? 'bad' : 'warn', t.qh.text, 'Відкрити', 'q');
    x.problems.filter(p => p.k === 'drv').forEach(p => add(p.urgent ? 'bad' : 'warn', p.urgent ? 'Нова проблема водія' : 'Проблема водія в роботі', 'Відкрити'));
    if (false && real && t.st && t.st.at) { const h = STEP_AGE(x); if (h > 12)   // v57.1: вимкнено (власниця 30.11)
        // v56.3: лише коли водій уже веде кроки в цьому рейсі; без жодного кроку — це видно в «Статусі», не тривога
      add(h > 24 ? 'bad' : 'warn', 'Без кроку водія ' + (h >= 48 ? Math.floor(h / 24) + ' дн' : h >= 24 ? '1 дн ' + Math.round(h - 24) + ' год' : Math.round(h) + ' год'), 'Відкрити'); }
    x.problems.filter(p => p.k === 'addr').forEach(p => add(p.urgent ? 'bad' : 'warn', p.urgent ? 'Немає адрес' + (t && t.load ? ' · завантаження ' + dd(t.load) : ' · завантаження скоро') : 'Бракує адрес водію', 'Вписати'));
    x.problems.filter(p => p.k === 'doc' || p.k === 'tir').forEach(p => { add(p.urgent ? 'bad' : 'warn', String(p.t).replace(' — прострочено з ', ' прострочено з ').replace(' — до ', ' до ').replace(/(\d\d\.\d\d)\.\d{4}/, '$1'), 'Відкрити', 'doc');
      const hasL = typeof p.left === 'number' && !p.odd, mi = miss[miss.length - 1]; if (hasL) mi.left = p.left;   // сервер дає left (дні); стара версія — за текстом
      mi.due = (hasL ? p.left < 0 : /прострочено/.test(p.t || '')) ? 'x' : p.urgent ? 'r' : 'a'; });   // крок 2 вкладок (08.12): один набір кольорів строку — прострочено червоне, ≤15 бурштин, 16–30 тихий текст
    if (t && !x.next && t.unload) { const d = daysFrom(t.unload); if (d >= -2) add(d >= -1 ? 'bad' : 'warn', 'Немає наступного рейсу · ' + (d > 0 || ev === 'розвантажено' ? 'вільна з ' + dd(t.unload) : 'звільняється ' + (d === 0 ? 'сьогодні' : d === -1 ? 'завтра' : dd(t.unload))), 'Відкрити', 'next'); }
    const nou = x.problems.some(p => p.k === 'trip');
    if (nou) add('warn', 'Рейс понад 14 дн без дати розвантаження — закрити?', 'Поставити');
    else if (real && !t.unload) add('info', 'без дати розвантаження', 'Поставити');
    // пакет документів і розвантаження (v56.2): поточний/останній рейс і попередній, якщо вже почався новий
    [t || x.last, x.prev].forEach(pt => { if (!pt || pt.order) return; const pk = pt.pack, sfx = pt === x.prev ? ' · рейс ' + String(pt.id).replace(/^\d+-/, '№') : '';   // З-021: номер машини вже стоїть поруч — без «4969 … · 4969-219»
      if (pk && pk.step === 'docs') { const n = Math.max(0, daysFrom(pk.since)); add(n > 5 ? 'bad' : 'warn', 'Акт готовий — надіслати пакет' + (n ? ' · ' + n + ' дн' : '') + sfx, 'Відкрити', 'pack'); }
      else if (pk && pk.step === 'review') add(pk.lvl ? 'warn' : 'info', 'на перевірці в клієнта' + (pk.since ? ' з ' + dd(pk.since) : '') + sfx, 'Відкрити', 'pack');
      else if (pk && pk.step === 'handed') add('info', 'передано, акта ще немає' + sfx, 'Відкрити', 'pack');
      else if (!pk && !pt.handoff && (pt.unload || isoDay(new Date())) >= PACK_FROM) {
        if (bpDrvUnl(pt)) add('warn', 'Водій розвантажився — підтвердіть' + sfx, 'Підтвердити', 'unl');
        else if (bpUnloaded(pt)) add('warn', 'Розвантажено · не передано в бухгалтерію' + sfx, 'Відкрити', 'pack');
      } });
    if (t && t.cont && t.cont.by) { const dl = -daysFrom(t.cont.by); if (dl <= 3) add(dl <= 1 ? 'bad' : 'warn', 'Повернути контейнер ' + (dl < 0 ? '— строк минув ' + dd(t.cont.by) : 'до ' + dd(t.cont.by)) + (t.cont.ret ? ' · ' + t.cont.ret : ''), 'Відкрити', 'cont'); }   // v57.1: лише контейнерні рейси
    x.problems.filter(p => p.k === 'debt').forEach(() => add('info', 'немає позначки оплати', 'Відкрити'));
    const fit = mFit(x);
    if (!t && !x.next) {
      if (x.status === 'none') add('info', 'рейсів немає понад 30 дн', 'Новий рейс');
      else { const n = Math.max(0, daysFrom(x.since)); add(n > 3 ? 'warn' : 'info', 'вільна з ' + dd(x.since) + (n ? ' · ' + n + ' дн' : ''), fit ? 'Призначити' : 'Новий рейс', 'idle'); }
    }
    x.problems.filter(p => p.k === 'gps').forEach(p => add('info', /мовчить з/.test(p.t) ? 'немає даних треку з ' + String(p.t).split('з ').pop() : 'немає даних треку', 'Відкрити', 'gps'));
    // v56.6: тримає чергу для іншої машини (заміна тягача) — у тримача лише інформація, у тієї, що поїде, — «замінити тягач»
    if (x.holdFor) add('info', 'тримає чергу для ' + x.holdFor + (x.ech && x.ech.queue ? ' · №' + x.ech.queue : '') + (x.ech && x.ech.waited ? ' · у черзі ' + Math.round(x.ech.waited) + ' год' : ''), 'Відкрити', 'hold');
    if (x.heldBy) { const hc = !!(x.heldBy.ech && /готуйт|виклик/.test(x.heldBy.ech.state || '')); add(hc ? 'bad' : 'warn', 'Замінити тягач в єЧерзі: ' + x.heldBy.by + ' → ' + x.id, 'Відкрити', 'hold'); }
    const LV = { bad: 0, warn: 1, info: 2 };
    const PRI = { rmpd: 0, q: 0, hold: 0 };   // v56.6: в межах рівня — кордон (RMPD, черга, заміна тягача) першим
    miss.sort((a, b) => LV[a.lv] - LV[b.lv] || (b.due === 'x') - (a.due === 'x') || (a.key in PRI ? 0 : 1) - (b.key in PRI ? 0 : 1) || (a.left != null && b.left != null ? a.left - b.left : 0));   // документи — за left: прострочені, далі ближчий строк   // 08.12: прострочене — першим (найгостріше), далі кордон
    const lvl = miss.some(m => m.lv === 'bad') ? 'bad' : miss.some(m => m.lv === 'warn') ? 'warn' : '';
    // де зараз
    const mv = bMove(x), at = mv ? mv.place || 'на карті' : x.gps ? '—' : '—';
    const mvT = mv ? (mv.moving ? 'їде' : 'стоїть') + (mv.min != null && mv.min >= 0 ? ' ' + durTxt(mv.min) : '') + (mv.stale ? ' · дані давні' : '') : x.drive ? x.drive.main : x.gps ? gpsText(x.gps) : 'немає GPS';
    // чого чекає: єЧерга → план рейсу → наступний рейс → причіп з черги
    let nx = '';
    if (real && !passed && t.qh && !echCall) nx = t.qh.line;
    else if (x.ech && real && !passed && k === 'i') nx = echTxt(x.ech);   // v53.2: зрозуміло і коротко, без номера заявки єЧерги
    else if (t) nx = st === 'load' && t.load && daysFrom(t.load) <= 0 ? 'Завантаження ' + (daysFrom(t.load) === 0 ? 'сьогодні' : dd(t.load)) + ' · ' + (t.from || '?') : t.unload ? 'Розвантаження ' + (daysFrom(t.unload) === 0 ? 'сьогодні' : dd(t.unload)) + ' · ' + (t.to || '?') : 'Розвантаження не вказано · ' + (t.to || '?');
    else if (x.next) nx = 'Далі ' + dd(x.next.load) + ' · ' + (x.next.from || '?') + ' → ' + (x.next.to || '?') + (x.next.order ? ' (заявка)' : '');
    else if (fit) nx = 'Підходить причіп ' + (fit.trailer || '?') + ' · ' + (fit.from || '');
    else nx = k === 'idle' && daysFrom(x.since) > 14 ? 'Чи внесено рейс?' : 'Немає заявки';
    const stage = !t ? (k === 'free' ? 'Вільна з ' + dd(x.since) : x.status === 'none' ? 'Немає рейсів' : 'Простій з ' + dd(x.since) + ' · ' + daysFrom(x.since) + ' дн')
      : (st === 'tob' && t.cross ? 'До МП ' + t.cross : st === 'brd' && t.cross ? 'Кордон · ' + t.cross : M_STN[st]) ;
    return { x, t, k, st, guess, miss, lvl, at, mvT, go: !!(mv && mv.moving), nx, stage, fit, nearB,
      route: t ? (t.from || '?') + ' → ' + (t.to || '?') : 'Без рейсу', who: x.drivers.map(d => d.name).join(', ') };
  }
  /** v57.1: однакове для багатьох машин («без дати розвантаження», «бракує адрес» не термінове) — у смузі «Спільне» над дошкою, не в кожному рядку. */
  const bCommon = q => q.lv !== 'bad' && /^(без дати розвантаження|Бракує адрес водію)$/.test(q.tx);
  const mScore = r => (r.lvl === 'bad' ? 100 : r.lvl === 'warn' ? 40 : 0) + r.miss.filter(m => m.lv === 'warn').length * 5 + r.miss.filter(m => m.lv === 'bad').length * 10;
  /** v56: колонка «Чого бракує» — до 2 плашок (Термінове — червона з «!», Звернути увагу — бурштиновий контур) + 1 рядок інформації, решта «+N». */
  function sigHtml(m, nP, nI) {
    const P = m.filter(q => q.lv !== 'info'), I = m.filter(q => q.lv === 'info'), sp = P.slice(0, nP == null ? 2 : nP), si = I.slice(0, nI == null ? 1 : nI), rest = m.length - sp.length - si.length;
    // 08.12 (крок 2 вкладок): строк документа — той самий набір, що на головних: прострочено — червона плашка, ≤15 — бурштин, 16–30 — тихий текст
    const cl = q => q.due === 'x' ? 'sg-b' : q.due === 'r' ? 'sg-s' : q.due === 'a' ? 'sg-q' : q.lv === 'bad' ? 'sg-b' : 'sg-w';
    return sp.map(q => '<span class="sg ' + cl(q) + '">' + (cl(q) === 'sg-b' ? '<i aria-hidden="true">!</i>' : '') + '<span>' + esc(cap(q.tx)) + '</span></span>').join('') +
      si.map(q => '<span class="sg-i"><i aria-hidden="true">i</i>' + esc(q.tx) + '</span>').join('') +
      (rest > 0 ? '<span class="sg-n" title="' + esc(m.slice(sp.length).filter(q => si.indexOf(q) < 0).map(q => cap(q.tx)).join('\n')) + '">ще ' + rest + '</span>' : '');
  }
  const mSort = () => { const v = mGet('sort'); return v === 'stage' || v === 'plate' ? v : 'prob'; };
  /* «Мої машини» / «Закріпити…» — лише коли в даних дошки більше одного логіста (поки логісти заходять одним спільним входом — сховано,
     а збережений вибір «Мої» ігнорується — показуємо «Усі») */
  const lgMany = () => ((board && board.logists) || []).length > 1;
  const mMine = () => lgMany() && mGet('mine') === '1';
  const mIsMine = x => !!me && !!me.name && (x.logist === me.name || x.lead === me.name);
  const M = { stage: '', q: '', bf: '' };   // v53.2: bf — фільтр з «Потребує дії» (ключ BF), у логіста замість переходу на дошку   // фільтр етапу (рядок етапів) і пошук — до перезавантаження сторінки
  var mDropId = '';                  // відкрита розгортка (одна за раз)
  function mVisible(rows) {
    const q = M.q.trim().toLowerCase(), mine = mMine();
    return rows.filter(r => {
      if (!kOk(r.x)) return false;
      if (mine && !mIsMine(r.x)) return false;
      if (M.stage && r.st !== M.stage) return false;
      if (M.bf && BF[M.bf] && !BF[M.bf][1](r.x)) return false;
      if (q && [r.x.id, r.who, r.x.trailer, r.at, r.route, r.t && r.t.cross, r.x.plate].join(' ').toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
  }
  const mPlate = (id, cls) => '<span class="plate ua' + (cls ? ' ' + cls : '') + '">' + esc(id) + '</span>';
  function mPipe(r) {
    if (!r.t) return '';
    const s = r.k === 'i' ? ['load', 'tob', 'brd', 'tou', 'unl'] : ['load', 'dmov', 'unl'], ci = s.indexOf(r.st);
    return '<span class="pp' + (r.k === 'i' ? '' : ' dom') + '" aria-hidden="true">' + s.map((k, i) => '<i class="' + (i < ci ? 'done' : i === ci ? 'cur ' + r.lvl : '') + '"></i>').join('') + '</span>';
  }
  function mRowHtml(r) {
    const x = r.x, sel = bPanelX && bPanelX.id === x.id && !$('bPanel').hidden, m = r.miss;
    const mt = m.length ? m.slice(0, 2).map(q => q.tx).join(' · ') + (m.length > 2 ? ' · +' + (m.length - 2) : '') : '';
    const st2 = !r.t ? '<span class="l2 ' + (r.k === 'free' ? 'free' : 'w') + '">' + esc(r.stage) + '</span>' : '<span class="ppt">' + mPipe(r) + '<span class="tx">' + esc(r.stage) + '</span></span>';
    const qa = r.lvl ? (me.viewAs && m[0].act !== 'Відкрити' ? 'Відкрити' : m[0].act) : '';   // v56: кнопка дії — лише для Термінового / Звернути увагу
    const lab = x.id + (r.who ? ', ' + r.who : '') + '. ' + r.route + ', ' + r.stage + '. ' + r.at + ', ' + r.mvT + '. ' + r.nx + (mt ? '. Бракує: ' + m.map(q => q.tx).join(', ') : '. Усе є');
    return '<div class="m51-rw" role="listitem"><div class="m51-r' + (r.lvl ? ' ' + r.lvl : '') + '" role="button" tabindex="0" data-mid="' + esc(x.id) + '" aria-pressed="' + sel + '" aria-label="' + esc(lab) + '">' +
      '<div class="ca"><span class="p">' + mPlate(x.id) + '<b>' + esc(r.who || '—') + '</b></span><span class="l2">' + (x.trailer ? 'причіп ' + esc(x.trailer) : 'без причепа') + '</span></div>' +
      '<div class="cb"><span class="l1">' + esc(r.route) + (r.t && r.t.dir && r.t.dir.v ? '<span class="dirx"> · ' + esc(r.t.dir.v) + '</span>' : '') + '</span>' + st2 + '</div>' +
      '<div class="cc"><span class="l1">' + esc(r.at) + '</span><span class="l2"><span class="' + (r.go ? 'go' : 'stop') + '" aria-hidden="true"></span>' + esc(r.mvT) + '</span></div>' +
      '<div class="cd"><span class="l1">' + esc(r.nx) + '</span>' + (mt ? '<span class="l2 sgl">' + sigHtml(m, 1, 1) + '</span>' : '<span class="l2 ok">усе є</span>') + '</div></div>' +
      (qa ? '<span class="qa"><button type="button" class="btn small" tabindex="-1" data-mqa="' + esc(x.id) + '" aria-label="' + esc(qa + ': ' + x.id) + '">' + esc(qa) + '</button></span>' : '') + '</div>';
  }
  function mListHtml(rows) {
    const l = mVisible(rows), s = mSort(); let g;
    if (s === 'prob') {
      g = [['Потрібна дія зараз', 'bad', l.filter(r => r.lvl === 'bad')], ['Варто глянути', '', l.filter(r => r.lvl === 'warn' && r.t)], ['У дорозі за планом', '', l.filter(r => !r.lvl && r.t)], ['Вільні й простій', '', l.filter(r => !r.t && r.lvl !== 'bad')]];
      g.forEach(x => x[2].sort((a, b) => mScore(b) - mScore(a) || a.x.id.localeCompare(b.x.id)));
    } else if (s === 'stage') g = M_ST.map(st => [st[1], '', l.filter(r => r.st === st[0]).sort((a, b) => mScore(b) - mScore(a))]);
    else g = [['', '', l.slice().sort((a, b) => a.x.id.localeCompare(b.x.id))]];
    const body = g.filter(x => x[2].length).map(x => (x[0] ? '<div class="gh ' + x[1] + '" role="presentation"><h3>' + esc(x[0]) + ' <span class="c">' + x[2].length + '</span></h3></div>' : '') + x[2].map(mRowHtml).join('')).join('');
    return '<div class="lh" aria-hidden="true"><span>Хто</span><span>Рейс і етап</span><span>Де зараз</span><span>Чого чекає · чого бракує</span></div>' +
      (body || '<div class="nores">' + (mMine() && !rows.some(r => mIsMine(r.x)) ? 'За вами ще немає машин. Закріпіть машину в її панелі («Закріпити за мною») або вимкніть «Мої машини».' : 'Нічого не знайдено. Шукайте за знаком, прізвищем, причепом або містом.') + '</div>');
  }
  function mFlowHtml(rows) {
    rows = rows.filter(r => kOk(r.x));
    return M_ST.map((s, i) => { const l = rows.filter(r => r.st === s[0]), hot = l.some(r => r.lvl === 'bad');
      if (!l.length && M.stage !== s[0]) return '';   // v52 (принцип 5): етап без машин мовчить
      return '<button type="button" data-mst="' + s[0] + '" aria-pressed="' + (M.stage === s[0]) + '"' + (hot ? ' class="hot"' : '') + ' aria-label="' + esc(s[1] + ': ' + l.length + (hot ? ', є потрібна дія' : '') + ' — показати лише цей етап') + '">' + s[1] + '<b>' + l.length + '</b></button>'; }).join('');
  }

  /* ── v52: «План роботи · 14 днів» (рішення власниці 27.11): поточний рейс з етапом, наступний, порожні дні — «без роботи» ── */
  const PL_D = 14;
  /** v53.2 оцінка кінця рейсу без дати розвантаження — за етапом і типом (днів від сьогодні); v57 — і для «Звільняються». */
  function mEst(r, t, cur) { const v = mEst0(r, t, cur); if (!cur || !t.est || !t.est.d) return v;   // v57.1: оцінка сервера за історією — не раніше, ніж дозволяє етап
    const t0 = new Date(); t0.setHours(0, 0, 0, 0); return Math.max(v, Math.round((new Date(t.est.d + 'T00:00:00') - t0) / 864e5)); }
  function mEst0(r, t, cur) { const t0 = new Date(); t0.setHours(0, 0, 0, 0); const ix = iso => { if (!iso) return null; const d = new Date(iso + 'T00:00:00'); return Math.round((d - t0) / 864e5); };
    const l = ix(t.load) == null ? 0 : ix(t.load), dom = hKindC(t.type, t.cross) === 'd';
        if (cur && r.st === 'unl') return 0;
        if (cur && (r.st === 'tou' || r.st === 'dmov')) return Math.max(0, 1);
        if (cur && r.st === 'brd') return Math.max(1, dom ? 1 : (t.dir && t.dir.v === 'експорт' ? 4 : 2));
        return Math.max(cur ? 1 : l + 1, l + (dom ? 1 : 6)); }
  function mPlanHtml(rows) {
    const t0 = new Date(); t0.setHours(0, 0, 0, 0);
    const ix = iso => { if (!iso) return null; const d = new Date(iso + 'T00:00:00'); return Math.round((d - t0) / 864e5); };
    const cl = n => Math.max(0, Math.min(PL_D, n)), dl = n => { const d = new Date(t0); d.setDate(d.getDate() + n); return dd(isoDay(d)); };
    let win = 0;
    const L = rows.filter(r => kOk(r.x)).slice().sort((a, b) => a.x.id.localeCompare(b.x.id)).map(r => {
      const segs = []; let after = 0;   // after — перший вільний день після попереднього рейсу
      // v53.2 (власниця: «план не інформаційний» — у більшості рейсів немає дати розвантаження): без дати — ОЦІНКА за етапом і типом, позначена «≈»
      const est = (t, cur) => mEst(r, t, cur);
      const add = (t, lab, kind, cur) => { const a = cl(Math.max(after, ix(t.load) == null ? 0 : ix(t.load))), u = ix(t.unload), e = u == null ? est(t, cur) : u;
        const b = cl(e + 1); after = b;
        if (b > a) segs.push({ a, b, lab: lab + (u == null ? ' · ≈ до ' + dl(e) + ' (оцінка — немає дати розвантаження)' : ' · до ' + dl(u)), kind: kind + (u == null ? ' unk' : '') }); };
      if (r.t) add(r.t, (r.t.from || '?') + ' → ' + (r.t.to || '?') + ' · ' + String(M_STN[r.st] || '').toLowerCase(), 'trip' + (r.t.order ? ' ord' : ''), true);
      if (r.x.next) add(r.x.next, (r.x.next.from || '?') + ' → ' + (r.x.next.to || '?') + (r.x.next.order ? ' (заявка)' : ''), 'trip' + (r.x.next.order ? ' ord' : ''), false);
      const busy = Array(PL_D).fill(false); segs.forEach(g => { for (let i = g.a; i < g.b; i++) busy[i] = true; });
      const gaps = []; for (let i = 0; i < PL_D;) { if (busy[i]) { i++; continue; } let j = i; while (j < PL_D && !busy[j]) j++; gaps.push({ a: i, b: j }); i = j; }
      if (gaps.some(g => g.a < 7)) win++;
      return { r, segs, gaps };
    });
    const head = Array.from({ length: PL_D }, (_, i) => { const d = new Date(t0); d.setDate(d.getDate() + i); const we = d.getDay() === 0 || d.getDay() === 6;
      return '<span class="' + (i === 0 ? 'td' : '') + (we ? ' we' : '') + '">' + (i === 0 ? 'сьогодні' : dl(i)) + '</span>'; }).join('');
    const bar = (g, lab, cls) => '<span class="pb ' + cls + '" style="grid-column:' + (g.a + 1) + '/' + (g.b + 1) + '" title="' + esc(lab) + '">' + esc(lab) + '</span>';
    const rowsH = L.map(o => '<div class="pl-r"><button type="button" class="pl-w" data-msel="' + esc(o.r.x.id) + '">' + mPlate(o.r.x.id) + '<span>' + esc((o.r.who || '').split(',')[0]) + '</span></button><div class="pl-g">' +
      o.segs.map(g => bar(g, g.lab, g.kind)).join('') + o.gaps.map(g => bar(g, (g.a === 0 ? 'вільна зараз' : (o.segs.some(x => x.b === g.a && /unk/.test(x.kind)) ? '≈ ' : '') + 'без роботи з ' + dl(g.a)) + ' · ' + (g.b - g.a) + ' дн', 'gap')).join('') + '</div></div>').join('');
    // телефон (принцип 11): замість смуг — коли кожна машина звільняється
    const ph = L.filter(o => o.gaps.length).sort((a, b) => a.gaps[0].a - b.gaps[0].a).map(o => '<li><button type="button" class="linkbtn" data-msel="' + esc(o.r.x.id) + '">' + mPlate(o.r.x.id) + '</button><span>' + esc((o.r.who || '').split(',')[0]) + '</span><b>' + (o.gaps[0].a === 0 ? 'вільна зараз' : 'вільна з ' + dl(o.gaps[0].a)) + '</b></li>').join('');
    return { sum: win ? '<b>' + win + ' ' + plural(win, 'машина має', 'машини мають', 'машин мають') + ' вільні дні цього тижня</b> · пунктир — шукати вантаж · штриховка — кінець рейсу за оцінкою (немає дати розвантаження)' : 'усі машини зайняті на тиждень вперед',
      body: '<div class="pl-desk"><div class="pl-r pl-hd"><span></span><div class="pl-g">' + head + '</div></div>' + rowsH + '</div>' + (ph ? '<ul class="pl-ph">' + ph + '</ul>' : '') };
  }
  /* ── v57 · Головна логіста — віджети (концепція v2, погоджена командою і власницею 27–28.11) ──
     Ряд A «Результат тижня» (згортається) · ряд B «Що зробити зараз» + «Кордон зараз» · ряд C «Звільняються ≤72 год» + «Машини зараз» + «Документи»
     · ряд D «План на 14 днів». Дані — board + home.logist, нових запитів немає. Сигнали — ті самі три рівні, що на дошці (mRow). */
  const lhOn = () => !!me && me.role === 'логіст' && !!$('lh') && !$('home').hidden;
  function lhSkel0() {
    return '<div id="lh" class="lh">' +
      '<div class="lh-top"><span class="lh-sub" id="lhSub"></span><span class="lh-acts">' +
        '<div class="seg" role="group" aria-label="Які рейси">' + [['all', 'Усі'], ['intl', 'ЄС'], ['dom', 'Україна']].map(k => '<button type="button" data-hk="' + k[0] + '" aria-pressed="false">' + k[1] + '</button>').join('') + '</div>' +
        '<button type="button" class="btn small" data-lgo="board">Дошка машин</button>' +
        (canTrip() && !me.viewAs ? '<button type="button" class="primary small" data-lgo="new">+ Новий рейс</button>' : '') + '</span></div>' +
      '<section class="lh-a" id="lhA" aria-label="Результат тижня"></section>' +
      '<div class="lh-row lh-b"><section class="lw lw-do" id="lhDo" aria-labelledby="lhDoT"></section><section class="lw lw-brd" id="lhBrd" aria-labelledby="lhBrdT"></section></div>' +
      '<div class="lh-row lh-c"><section class="lw lw-free" id="lhFree" aria-labelledby="lhFreeT"></section><section class="lw lw-now" id="lhNow" aria-labelledby="lhNowT"></section><section class="lw lw-doc" id="lhDoc" aria-labelledby="lhDocT"></section></div>' +
      '<section class="lw lw-plan card" id="lhPlan" aria-labelledby="lhPlanT"></section></div>';
  }
  const lhH = (id, t, meta) => '<div class="lw-h"><h2 id="' + id + '">' + esc(t) + '</h2>' + (meta ? '<span class="lw-m">' + meta + '</span>' : '') + '</div>';
  const lhAgoM = at => { if (!at) return ''; const m = Math.floor((Date.now() - at) / 60000); return m < 1 ? 'щойно' : m < 60 ? m + ' хв тому' : Math.floor(m / 60) + ' год тому'; };
  const lhDays = n => hNum(n) + ' ' + plural(Math.round(n), 'машино-день', 'машино-дні', 'машино-днів');
  /** Ряд A: 4 плитки тижня (пн — сьогодні) проти минулого тижня за ті самі дні; міні-графік — 8 тижнів + поточний. */
  function lhStats() {
    const open = store.get('lhA') !== '0', K = homeL && homeL.kinds && homeL.kinds[hKind === 'intl' ? 'intl' : hKind === 'dom' ? 'dom' : 'all'];
    const head = '<div class="lw-h lh-ah"><h2>Результат тижня</h2><span class="lw-m">з понеділка' + (homeLAt ? ' · ' + lhAgoM(homeLAt) : '') + '</span><button type="button" class="hw-wt" data-lgo="statsTg" aria-expanded="' + open + '"><span class="hw-wtl">' + (open ? 'Згорнути' : 'Розгорнути') + '</span>' + W_CHEV + '</button></div>';
    if (!K) return head + (open ? '<div class="lh-tiles">' + hSk(4) + '</div>' : '');
    const c = K.toDate.cur, p = K.toDate.prev, W = K.weeks, wk = W.map(w => w.from), S = (f, u) => spark(W.map(f), u.l, u.u, wk, true);
    const freeNow = board ? board.trucks.filter(x => kOk(x) && !x.trip && !x.next).length : null;
    const noLoad = c.idle + (c.check || 0);
    const tile = (cls, ttl, big, sub, extra, sp) => '<div class="lt ' + cls + '"><span class="lt-t">' + ttl + '</span><b class="lt-v tnum">' + big + '</b><span class="lt-s">' + sub + '</span>' + (extra || '') + (sp || '') + '</div>';
    const u = c.util == null ? null : c.util;
    const tiles = [
      tile('lt-idle', 'Простій', lhDays(noLoad), (freeNow != null ? 'зараз без вантажу: <b>' + freeNow + '</b> ' + plural(freeNow, 'машина', 'машини', 'машин') : '') + ' ' + hDelta(noLoad, p.idle + (p.check || 0), ' дн', false, 'мин. тижня'), '', S(w => w.idle + (w.check || 0), { l: 'Простій', u: ' машино-днів' })),
      tile('lt-util', 'Завантаженість', u == null ? '—' : u + '%', u == null ? '' : u >= 100 ? 'мета 100% — досягнуто' : 'до 100%: ' + lhDays(noLoad) + ' без вантажу' + (c.check ? ' (з них ' + c.check + ' — перевірити, чи внесено рейс)' : ''),
        '<span class="lt-bar" role="img" aria-label="' + (u || 0) + '% з 100%"><i style="width:' + Math.min(100, u || 0) + '%"></i></span>' + (c.nodata ? '<span class="lt-n">' + lhDays(c.nodata) + ' — рейси без дати розвантаження, рахуємо як у рейсі</span>' : ''), S(w => w.util, { l: 'Завантаженість', u: '%' })),
      tile('lt-trips', 'Рейси тижня', c.unl + ' <small>розвант.</small> · ' + c.load + ' <small>заван.</small>', 'минулого тижня за ті самі дні: ' + p.unl + ' · ' + p.load, '', S(w => w.unl, { l: 'Розвантажено', u: ' рейсів' })),
      tile('lt-gap', 'Розрив між рейсами', c.gap == null ? '—' : (c.gap < 1 ? 'той самий день' : hNum(c.gap) + ' ' + plural(Math.round(c.gap), 'день', 'дні', 'днів')),
        c.gap == null ? (c.gapN === 0 ? 'цього тижня ще ніхто не розвантажився' : 'з’явиться після оновлення сервера') : 'від розвантаження до наступного завантаження · ' + c.gapN + ' ' + plural(c.gapN, 'рейс', 'рейси', 'рейсів') + (c.gapOpen ? ', ' + c.gapOpen + ' ще без наступного' : '') + (p.gap != null ? ' ' + hDelta(c.gap, p.gap, ' дн', false, 'мин. тижня') : ''), '', W.some(w => w.gap != null) ? S(w => w.gap, { l: 'Розрив', u: ' дн' }) : '')];
    if (!open) return head + '<p class="lh-ashort">Простій <b>' + lhDays(noLoad) + '</b> · завантаженість <b>' + (u == null ? '—' : u + '%') + '</b> · рейсів <b>' + c.unl + ' / ' + c.load + '</b>' + (c.gap != null ? ' · розрив <b>' + hNum(c.gap) + ' дн</b>' : '') + '</p>';
    return head + '<div class="lh-tiles">' + tiles.join('') + '</div>';
  }
  /* ── 04.12: Нова пошта — ТТН у рейси. Накладна, що підходить до кількох рейсів клієнта, чекає вибору логіста (np.pending); у «Надіслано» — свіжі накладні клієнту (np.recent) ── */
  let npPend = null, npPendAt = 0;
  function npPendLoad(force) {
    if (!me || me.viewAs || (!force && Date.now() - npPendAt < 300000)) return; npPendAt = Date.now();
    api('np.pending', {}).then(r => { const was = JSON.stringify(npPend); npPend = r.items || []; if (JSON.stringify(npPend) !== was && lhOn()) lhDraw(); }).catch(() => {});
  }
  function npPendAsk(p) {
    const w = document.createElement('div'); w.className = 'ask-wrap';
    const pre = (npPend || []).filter(x => x.client === p.client).length <= 1;   // кілька накладних тому самому клієнту — можливо, окремі конверти: галочок наперед не ставимо
    w.innerHTML = '<div class="ask" role="dialog" aria-modal="true" aria-labelledby="npAskH"><h2 id="npAskH">ТТН ' + esc(p.ttn) + '</h2><p class="muted small">' + esc([p.clientName, p.date && dd(p.date), p.city].filter(Boolean).join(' · ')) + '</p>' +
      '<p>' + (pre ? 'Документи за які рейси в цьому конверті? Позначено всі, що чекають відправки — зніміть зайве.' : 'Цьому клієнту кілька накладних — позначте рейси саме цього конверта.') + '</p>' +
      p.trips.map(t => '<label class="np-row"><input type="checkbox" value="' + esc(t.id) + '"' + (pre ? ' checked' : '') + '><span><b>' + esc(t.id) + '</b> ' + mPlate(t.truck) + '<small>' + esc([t.route, t.unload && 'розвантажено ' + dd(t.unload)].filter(Boolean).join(' · ')) + '</small></span></label>').join('') +
      '<div class="ask-btns"><button class="linkbtn" data-a="skip">Не стосується рейсів</button><button class="btn" data-a="x">Пізніше</button><button class="primary" data-a="ok">Прив\'язати</button></div></div>';
    document.body.appendChild(w); npEsc(w);
    w.onclick = async e => { const b = e.target.closest('[data-a]'); if (!b && e.target !== w) return; const a = b ? b.dataset.a : 'x';
      if (a === 'x') return w.remove();
      busy(true); try {
        if (a === 'skip') { await api('np.skip', { ttn: p.ttn }); toast('Більше не пропонуватиму цю накладну'); }
        else { const trips = [...w.querySelectorAll('input:checked')].map(i => i.value); if (!trips.length) { busy(false); return toast('Позначте хоча б один рейс', 'err'); }
          const r = await api('np.link', { ttn: p.ttn, trips }); toast('✔ ТТН прив\'язано до ' + r.n + ' ' + plural(r.n, 'рейсу', 'рейсів', 'рейсів') + ' — статус підтягнеться сам'); board = null; try { store.set('boardCache', ''); } catch (er) {} }
        w.remove(); npPendLoad(true);
      } catch (er) { toast(esc(er.message), 'err'); } finally { busy(false); } };
  }
  document.addEventListener('click', e => { const b = e.target.closest('[data-npp]'); if (!b) return; e.preventDefault(); e.stopPropagation(); document.querySelectorAll('.ask-wrap').forEach(x => { if (x.querySelector('.np-pick')) x.remove(); }); const p = (npPend || [])[+b.dataset.npp]; if (p) npPendAsk(p); }, true);
  /** Esc закриває вікно. */
  function npEsc(w) { const k = e => { if (e.key === 'Escape') { w.remove(); document.removeEventListener('keydown', k); } }; document.addEventListener('keydown', k); const f = w.querySelector('input,button'); if (f) f.focus(); }
  /** Рядок у «Що зробити зараз»: накладні, які чекають вибору рейсів (один рядок, щоб головна лишалась на один екран). */
  function npLine() {
    const L = npPend || []; if (!L.length) return '';
    return '<button type="button" class="l4-docl" ' + (L.length === 1 ? 'data-npp="0"' : 'data-npl="1"') + '>' + svgI(PROB.doc || ST_ICO.alert) + '<span>Нова пошта: <b>' + L.length + ' ' + plural(L.length, 'накладна', 'накладні', 'накладних') + '</b> — вибрати, за які рейси' + (L.length === 1 ? ' (' + esc(L[0].clientName) + ')' : '') + '</span><span class="l4-go" aria-hidden="true">›</span></button>';
  }
  document.addEventListener('click', e => { const b = e.target.closest('[data-npl]'); if (!b) return; e.preventDefault(); e.stopPropagation();
    const w = document.createElement('div'); w.className = 'ask-wrap';
    w.innerHTML = '<div class="ask" role="dialog" aria-modal="true" aria-labelledby="npListH"><h2 id="npListH">Накладні — за які рейси?</h2>' + (npPend || []).map((p, i) => '<button type="button" class="np-li np-pick" data-npp="' + i + '"><b>ТТН ' + esc(p.ttn) + ' · ' + esc(p.clientName) + '</b><small>' + esc([p.date && dd(p.date), p.trips.length + ' ' + plural(p.trips.length, 'рейс чекає', 'рейси чекають', 'рейсів чекають') + ' відправки'].filter(Boolean).join(' · ')) + '</small></button>').join('') + '<div class="ask-btns"><button class="btn" data-a="x">Закрити</button></div></div>';
    document.body.appendChild(w); npEsc(w); w.addEventListener('click', ev => { if (ev.target === w || ev.target.closest('[data-a]') || ev.target.closest('[data-npp]')) w.remove(); }); }, true);
  /** Свіжі накладні клієнту рейсу — під полем ТТН у «Надіслано»: клік вписує номер. */
  async function npChips(inputId, tid) {
    const inp = $(inputId); if (!inp || inp.dataset.npc) return; inp.dataset.npc = '1';
    const box = document.createElement('div'); box.className = 'npch'; box.innerHTML = '<span class="muted small">шукаю накладні в кабінеті…</span>';
    (inp.closest('label') || inp).after(box);
    try { const r = await api('np.recent', { trip: tid });
      box.innerHTML = r.items.length ? '<span class="muted small">Накладні цьому клієнту за 2 тижні:</span>' + r.items.map(x => '<button type="button" class="c2npo" data-ttn="' + esc(x.ttn) + '">' + esc(x.ttn) + '<small>' + esc([x.date && dd(x.date), x.city, x.trips && x.trips.length ? 'уже в рейсі ' + x.trips.join(', ') : ''].filter(Boolean).join(' · ')) + '</small></button>').join('') : (r.nokey ? '' : '<span class="muted small">Свіжих накладних цьому клієнту в кабінеті немає — впишіть номер.</span>');
      box.onclick = e => { const b = e.target.closest('[data-ttn]'); if (b) { inp.value = b.dataset.ttn; const sec = inp.closest('.pksend, #tpSend'), rd = sec && sec.querySelector('input[type=radio][value="Нова пошта"]'); if (rd) rd.checked = true; box.querySelectorAll('[data-ttn]').forEach(x => x.classList.toggle('on', x === b)); } };
    } catch (e) { box.innerHTML = ''; }
  }
  function lhDraw0() {
    if (!lhOn()) return;
    const box = $('lh'), all = board ? board.trucks.filter(kAct) : [], R = all.map(mRow), now = new Date();
    document.querySelectorAll('#lh [data-hk]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.hk === hKind)));
    $('lhSub').innerHTML = esc(now.toLocaleDateString('uk-UA', { weekday: 'long', day: 'numeric', month: 'long' })) + (board ? ' · ' + all.length + ' ' + plural(all.length, 'машина', 'машини', 'машин') + ' · ' + all.filter(x => x.trip && !x.trip.order).length + ' у рейсі' : '') +
      ' · <span id="hAgo">' + esc(hAgo()) + '</span> <button type="button" class="m51-ref" data-lgo="ref" aria-label="Оновити дані" title="Оновити зараз">↻</button>';
    $('lhA').innerHTML = lhStats();
    // B1 · Що зробити зараз — лише Термінове і Звернути увагу, спершу Термінове
    const todo = []; ['bad', 'warn'].forEach(lv => R.forEach(r => r.miss.filter(m => m.lv === lv).forEach(m => todo.push({ r, m }))));
    const nB = todo.filter(o => o.m.lv === 'bad').length, intl = all.some(x => tKind(x) === 'i');
    const brdL = all.filter(x => qE(x) || x.holdFor);
    const doMax = 7;
    $('lhDo').innerHTML = lhH('lhDoT', 'Що зробити зараз', board ? (nB ? '<b class="lw-bad">' + nB + ' термінових</b> · ' : '') + (todo.length - nB) + ' звернути увагу' : '') +
      (!board ? hSk(4) : todo.length ? '<ul class="lw-l lw-todo">' + todo.slice(0, doMax).map(o => '<li><button type="button" class="lw-r t-' + o.m.lv + '" data-msel="' + esc(o.r.x.id) + '">' + (o.m.lv === 'bad' ? '<i class="sgx" aria-label="Термінове">!</i>' : '<i class="lw-dot" aria-label="Звернути увагу"></i>') +
        mPlate(o.r.x.id) + '<span class="lw-tx"><b>' + esc(cap(o.m.tx)) + '</b><small>' + esc(o.r.route || '') + '</small></span><span class="lw-go" aria-hidden="true">' + esc(o.m.act) + ' ›</span></button></li>').join('') + '</ul>' +
        (todo.length > doMax ? '<button type="button" class="linkbtn lw-more" data-lgo="' + (nB > doMax ? 'urg' : 'att') + '">ще ' + (todo.length - doMax) + ' — на дошці ›</button>' : '')
        : '<p class="hcalm">' + svgI(ST_ICO.ok) + ' Термінового немає — усе під контролем</p>');
    // B2 · Кордон зараз (лише коли є міжнародні)
    $('lhBrd').hidden = !intl; $('lhDo').classList.toggle('lw-full', !intl);
    if (intl) $('lhBrd').innerHTML = lhH('lhBrdT', 'Кордон зараз', 'єЧерга' + (boardAt ? ' · ' + lhAgoM(boardAt) : '')) + (!board ? hSk(3) : brdL.length ? '<ul class="lw-l">' + brdL.map(x => { const e = x.holdFor ? x.ech : qE(x), call = e && /виклик|готуйт/.test(e.state || '');
        return '<li><button type="button" class="lw-r' + (call ? ' t-bad' : '') + '" data-msel="' + esc(x.id) + '">' + mPlate(x.id) + '<span class="lw-tx"><b>' + esc(String(echShort(e)).replace(/^єЧерга:\s*/, '')) + '</b><small>' +
          (x.holdFor ? 'тримає чергу для ' + esc(x.holdFor) : x.heldBy ? 'чергу тримає ' + esc(x.heldBy.by) + ' — замінити тягач' : esc((x.trip && x.trip.cross) || (e && e.checkpoint) || '')) + '</small></span></button></li>'; }).join('') + '</ul>'
        : '<p class="hcalm">Зараз жодна машина не стоїть у черзі</p>');
    // C1 · Звільняються ≤72 год — спершу без наступного вантажу
    const di = s => s ? Math.round((new Date(s + 'T00:00:00') - new Date(now.toDateString())) / 864e5) : null;
    const RX = {}; R.forEach(r => RX[r.x.id] = r);
    const frAll = all.map(x => { const t = x.trip && !x.trip.order ? x.trip : null; let d = null, city = '', est = false;
      if (t) { if (t.st && t.st.event === 'розвантажено') d = 0; else if (t.unload) d = di(t.unload); else { d = mEst(RX[x.id], t, true); est = true; } city = t.to || ''; }
      else if (!x.next && x.status !== 'none') { d = Math.min(0, di(x.since) || 0); city = (x.last && x.last.to) || ''; }
      return d != null ? { x, d, city, nx: x.next, est } : null; }).filter(Boolean);
    const fr = frAll.filter(o => o.d <= 3).sort((a, b) => (a.nx ? 1 : 0) - (b.nx ? 1 : 0) || a.d - b.d);
    // правило висоти (дизайнер): поки є місце — доповнюємо найближчими, що звільняються пізніше
    const frLater = frAll.filter(o => o.d > 3).sort((a, b) => a.d - b.d).slice(0, Math.max(0, 7 - fr.length));
    const frNo = fr.filter(o => !o.nx && !o.est), frYes = fr.filter(o => o.nx);
    const frLi = (o, hot) => '<li><button type="button" class="lw-r' + (hot && !o.nx ? (o.d <= 1 && !o.est ? ' t-bad' : ' t-warn') : '')   /* оцінка — не тривога */ + '" data-msel="' + esc(o.x.id) + '">' + mPlate(o.x.id) + '<span class="lw-tx"><b>' + esc(o.city || '—') + ' · ' + (o.est ? '≈ ' : '') + esc(whenT(o)) + '</b><small>' +
      (o.nx ? '<span class="lw-ok">далі: ' + esc((o.nx.from || '?') + ' → ' + (o.nx.to || '?')) + '</span>' : 'немає наступного рейсу') + (o.est ? ' · дата за оцінкою' : '') + '</small></span></button></li>';
    const whenT = o => o.d < 0 ? 'вільна з ' + dd(o.x.since) : o.d === 0 ? 'сьогодні' : o.d === 1 ? 'завтра' : dd(isoDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() + o.d)));
    $('lhFree').innerHTML = lhH('lhFreeT', 'Звільняються ≤72 год', board ? ((frNo.length ? '<b class="lw-bad">' + frNo.length + ' без вантажу</b>' : '') + (fr.some(o => !o.nx && o.est) ? (frNo.length ? ' · ' : '') + '≈ ' + fr.filter(o => !o.nx && o.est).length + ' за оцінкою' : '') || 'усі з вантажем') : '') + (!board ? hSk(3) : fr.length ? '<ul class="lw-l">' +
      fr.slice(0, 7).map(o => frLi(o, true)).join('') + '</ul>' + (fr.length > 7 ? '<p class="muted small">ще ' + (fr.length - 7) + '</p>' : '') : '<p class="hcalm">Найближчі 3 дні ніхто не звільняється</p>') +
      (frLater.length ? '<p class="lw-sep">далі — пізніше 72 год</p><ul class="lw-l lw-tight">' + frLater.map(o => frLi(o, false)).join('') + '</ul>' : '');
    // C2 · Машини зараз — крок водія і де; найстаріший крок угорі
    const nowL = all.filter(x => x.trip && !x.trip.order).map(x => ({ x, h: x.trip.st && x.trip.st.at ? STEP_AGE(x) : -1 })).sort((a, b) => b.h - a.h);
    const ageT = h => h < 1 ? 'щойно' : h < 24 ? Math.round(h) + ' год тому' : Math.floor(h / 24) + ' дн тому';
    $('lhNow').innerHTML = lhH('lhNowT', 'Машини в рейсі', board && board.pos && board.pos.at ? 'GPS ' + esc(hhmm(board.pos.at)) : '') + (!board ? hSk(4) : nowL.length ? '<ul class="lw-l lw-tight">' + nowL.slice(0, 9).map(o => { const st = o.x.trip.st, pos = bPosText(o.x) || '';
        return '<li><button type="button" class="lw-r" data-msel="' + esc(o.x.id) + '">' + mPlate(o.x.id) + '<span class="lw-tx"><b>' + esc(cap(String(pos).replace(/<[^>]+>/g, '')) || (o.x.trip.from || '?') + ' → ' + (o.x.trip.to || '?')) + '</b><small>' + esc((o.x.trip.from || '?') + ' → ' + (o.x.trip.to || '?')) + ' · ' + (st && st.event ? 'водій: ' + esc(st.event) + ' · <span class="' + (o.h > 24 ? 'lw-badt' : '') + '">' + ageT(o.h) + '</span>' : 'кроків від водія немає') + '</small></span></button></li>'; }).join('') + '</ul>' + (nowL.length > 9 ? '<button type="button" class="linkbtn lw-more" data-lgo="trip">усі ' + nowL.length + ' — на дошці ›</button>' : '')
      : '<p class="hcalm">Зараз немає машин у рейсі</p>');
    // C3 · Документи ≤15 днів і прострочені (машини, причепи, водії) + дні за кордоном
    const dh = (homeL && homeL.docsHot) || null;
    const docs = dh ? dh.slice().sort((a, b) => a.left - b.left) : [];
    $('lhDoc').innerHTML = lhH('lhDocT', 'Документи', dh ? docs.filter(d => d.left < 0).length + ' прострочено' : '') + (!dh ? hSk(3) : docs.length ? '<ul class="lw-l lw-tight">' + docs.slice(0, 8).map(d => '<li><span class="lw-r lw-st ' + (d.left < 0 || d.left <= 5 ? 't-bad' : 't-warn') + '"><span class="lw-tx"><b>' + esc(d.type) + '</b><small>' + esc(d.who || d.id) + ' · ' +
        (d.left < 0 ? (d.abroad ? 'перевищено на ' + (-d.left) + ' дн' : 'прострочено ' + (-d.left > 60 ? 'понад 2 міс.' : (-d.left) + ' дн')) : d.abroad ? 'лишилось ' + d.left + ' дн' : 'до кінця ' + d.left + ' дн') + '</small></span></span></li>').join('') + '</ul>' +
        '<button type="button" class="linkbtn lw-more" data-lgo="park">' + (docs.length > 8 ? 'ще ' + (docs.length - 8) + ' — ' : '') + 'Парк і водії ›</button>' : '<p class="hcalm">' + svgI(ST_ICO.ok) + ' Документи в порядку</p>');
    // D · План на 14 днів (оцінка кінця рейсу — штриховкою)
    const pl = board ? mPlanHtml(R) : null;
    $('lhPlan').innerHTML = lhH('lhPlanT', 'План на 14 днів', pl ? pl.sum : '') + (pl ? pl.body : hSk(5));
  }
  function lhBind0() {
    $('lh').addEventListener('click', e => {
      const t = e.target.closest('[data-msel],[data-lgo],[data-hk]'); if (!t) return;
      if (t.dataset.msel) return boardTruck(t.dataset.msel);
      if (t.dataset.hk) { hKind = t.dataset.hk; store.set('hKind', hKind); return lhDraw(); }
      const g = t.dataset.lgo;
      if (g === 'statsTg') { store.set('lhA', store.get('lhA') === '0' ? '1' : '0'); $('lhA').innerHTML = lhStats(); const b = $('lhA').querySelector('[data-lgo="statsTg"]'); if (b) b.focus(); }
      else if (g === 'ref') logLoad(true);
      else if (g === 'board') openBoardF('all');
      else if (g === 'new') tripForm(null, {});
      else if (g === 'park') navGo('park');
      else if (g === 'handoff') navGo('sheet:Рейси');
      else openBoardF(g);
    });
  }
  /* ── v57.1 · Головна логіста за погодженим v64 (власниця 28–30.11): верхня смуга (тиждень згорнутий, курс, паливо) ·
       Що зробити зараз · Кордон · Парк зараз · План 7 днів · Заборони руху · Документи. Кожен віджет веде у свою вкладку. ── */
  let lhX = null, lhXAt = 0, lhFuelUA = null;
  function lhXFetch(live) { if (Date.now() - lhXAt < 30 * 60000) return; lhXAt = Date.now();
    api('home.extra').then(r => { lhX = r; if (live()) logDraw(); }).catch(() => { lhXAt = 0; });
    if (!lhFuelUA) api('calc.init').then(c => { if (c && c.params) { lhFuelUA = { v: c.params.fuel, at: c.params.updated, stale: c.params.stale }; if (live()) logDraw(); } }).catch(() => {});
    nbuFetch(); }
  function lhSkel() {
    return '<div id="lh" class="lh lh64">' +
      '<div class="lh-top"><span class="lh-sub" id="lhSub"></span><span class="lh-acts">' +
        '<div class="seg" role="group" aria-label="Які рейси">' + [['all', 'Усі'], ['intl', 'ЄС'], ['dom', 'Україна']].map(k => '<button type="button" data-hk="' + k[0] + '" aria-pressed="false">' + k[1] + '</button>').join('') + '</div>' +
        '<button type="button" class="btn small" data-lgo="board">Дошка машин</button>' +
        (canTrip() && !me.viewAs ? '<button type="button" class="primary small" data-lgo="new">+ Новий рейс</button>' : '') + '</span></div>' +
      '<section class="lw4 l4-strip" id="lhS" aria-label="Тиждень, курс і паливо"></section><section class="lh-a" id="lhA" aria-label="Результат тижня" hidden></section>' +
      '<div class="l4-r1 l4-r1d"><section class="lw4 l4-do" id="lhDo" aria-labelledby="lhDoT"></section><section class="lw4 l4-brd" id="lhBrd" aria-labelledby="lhBrdT"></section><section class="lw4 l4-doc" id="lhDoc" aria-labelledby="lhDocT"></section></div>' +
      '<section class="lw4 l4-park l4-cv l4-cvw" id="lhPark" aria-labelledby="lhParkT"></section>' +
      '<div class="l4-r2 l4-r2k"><section class="lw4 l4-plan" id="lhPlan" aria-labelledby="lhPlanT"></section><section class="lw4 l4-bans" id="lhBans" aria-labelledby="lhBansT" hidden></section></div></div>';
  }
  const l4H = (id, t, ico, go, right) => '<div class="l4-h"><h2 id="' + id + '">' + (ico ? svgI(ico) : '') + esc(t) + '</h2>' + (go ? '<button type="button" class="l4-go" data-lgo="' + go[0] + '">' + esc(go[1]) + ' ›</button>' : '') + (right ? '<span class="l4-m">' + right + '</span>' : '') + '</div>';
  const l4D = (d, good) => { if (d == null || !isFinite(d) || Math.abs(d) < 0.05) return ''; const up = d > 0, ok = good === 'up' ? up : !up; return '<i class="l4-d ' + (ok ? 'ok' : 'bad') + '">' + (up ? '↑' : '↓') + hNum(Math.abs(Math.round(d * 10) / 10)) + '</i>'; };
  function lhStrip() {
    const K = homeL && homeL.kinds && homeL.kinds[hKind === 'intl' ? 'intl' : hKind === 'dom' ? 'dom' : 'all'], open = store.get('lhA') === '1';
    let wk = '<button type="button" class="l4-wk" data-lgo="statsTg" aria-expanded="' + open + '">Тиждень ' + W_CHEV + '</button>';
    if (K) { const c = K.toDate.cur, p = K.toDate.prev, freeNow = board ? board.trucks.filter(x => kOk(x) && !x.trip && !x.next).length : null;
      const r = nbuR || {}, fr = c.fr ? Object.keys(c.fr).reduce((a, k) => a + (k === 'EUR' ? c.fr[k] : r[k] && r.EUR ? c.fr[k] * (k === 'UAH' ? 1 : r[k]) / r.EUR : 0), 0) : null;
      wk += '<span>стоять <b>' + (freeNow == null ? '—' : freeNow) + '</b> <small>(' + hNum(c.idle + (c.check || 0)) + ' дн)</small></span>' +
        '<span class="' + (c.util != null && c.util < 90 ? 'l4-warn' : '') + '">завантаженість <b>' + (c.util == null ? '—' : c.util + '%') + '</b>' + l4D(c.util != null && p.util != null ? c.util - p.util : null, 'up') + '</span>' +
        (c.gap != null ? '<span>розрив <b>' + hNum(c.gap) + ' дн</b>' + l4D(p.gap != null ? c.gap - p.gap : null, 'down') + '</span>' : '') +
        '<span>завантажено <b>' + c.load + '</b>' + l4D(c.load - p.load, 'up') + '</span>' + (c.fr && Object.keys(c.fr).some(k => c.fr[k]) ? '<span>фрахт <b>' + Object.keys(c.fr).filter(k => c.fr[k]).sort((a, b) => a === 'UAH' ? -1 : b === 'UAH' ? 1 : 0).map(k => hNum(Math.round(c.fr[k])) + ' ' + (DBCUR[k] || k)).join(' + ') + '</b></span>' : ''); }
    const R = nbuR, fx = R ? ['EUR', 'USD', 'PLN'].filter(k => R[k]).map(k => '<span class="l4-fx">' + ({ EUR: '€', USD: '$', PLN: 'zł' })[k] + ' <b>' + Number(R[k]).toLocaleString('uk-UA', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '</b></span>').join('') + '<small>НБУ' + (R.date ? ' · ' + esc(R.date.slice(0, 5)) : '') + '</small>' : '<small>курс — завантажую</small>';
    const F = lhX && lhX.fuel, pick = cc => F && (F.list.find(q => q[0] === cc) || [])[1];
    const fuel = (lhFuelUA && lhFuelUA.v ? '<span class="l4-fx">UA <b>' + lhFuelUA.v.toFixed(2) + '</b> грн/л' + (lhFuelUA.stale ? ' <small class="l4-warn">' + esc(lhFuelUA.at ? new Date(lhFuelUA.at).toLocaleDateString('uk-UA').slice(0, 5) : 'старі') + '</small>' : '') + '</span>' : '') +
      (F ? ['PL', 'DE'].filter(pick).map(cc => '<span class="l4-fx">' + cc + ' <b>' + pick(cc).toFixed(2) + '</b> €</span>').join('') + '<small title="' + esc(F.src) + '">ЄС · ' + esc(dd(F.at)) + '</small>' : '');
    return '<div class="l4-wkl">' + wk + '</div><div class="l4-mk"><span class="l4-lab">Курс</span>' + fx + '<span class="l4-lab">Дизель</span>' + (fuel || '<small>—</small>') + '</div>';
  }
  const L4_CAT = [['Документи', m => /карт|серт|техогляд|страх|Код 95|ліценз|ТІР|паспорт|посвід|автоцив|прострочено|до \d\d\.\d\d/i.test(m.tx) && !/контейнер/i.test(m.tx)], ['Адреси водію', m => /адрес/i.test(m.tx)], ['Кордон і черги', m => ['rmpd', 'q', 'hold'].indexOf(m.key) >= 0],
    ['Простій і наступний рейс', m => ['idle', 'next'].indexOf(m.key) >= 0], ['Розвантаження й документи', m => ['pack', 'unl', 'cont'].indexOf(m.key) >= 0]];
  // З-006 (02.12): кожна категорія «Що зробити зараз» — фільтр Дошки, що показує саме ці машини
  L4_CAT.forEach((c, i) => { BF['c' + i] = [c[0], x => mRow(x).miss.some(m => m.lv !== 'info' && !bCommon(m) && c[1](m)), 'warn']; });
  const L4_DOC = L4_CAT[0][1];
  /** Пункт як дія з дієсловом і строком («Продовжити Код 95 — прострочено з 28.09», «Знайти наступний рейс · вільна з 03.12»). */
  function l4Act(m) {
    const tx = String(m.tx || '');
    if (L4_DOC(m)) { const g = tx.match(/^(.+?)\s+(прострочено з .+|до \d\d\.\d\d.*)$/); return g ? 'Продовжити ' + g[1] + ' — ' + g[2] : 'Продовжити: ' + tx; }
    if (m.key === 'next') return 'Знайти наступний рейс · ' + tx.replace(/^Немає наступного рейсу · /, '');
    if (m.key === 'idle') return 'Знайти рейс · ' + tx;
    if (m.key === 'rmpd') return 'Звірити RMPD з CMR';
    if (/^Немає RMPD/.test(tx)) return 'Отримати RMPD від водія' + tx.replace(/^Немає RMPD/, '');
    if (/^Рейс понад 14 дн/.test(tx)) return 'Поставити дату розвантаження — рейс понад 14 дн';
    return cap(tx);
  }
  /** Кордон: пункти (єЧерга) і наші в черзі — однаково в логіста й керівника (02.12: керівнику потрібна інформація про кордон). */
  /** З-007 (02.12): чому немає поточних черг і що зробити — дані надсилає розширення «Л-КОРП → єЧерга» зі сторінки «Завантаженість» (сервер сам до єЧерги не ходить). */
  function brdFeed(W) {
    const url = 'https://echerha.gov.ua/workload/truck/1', at = W && W.at ? Date.parse(W.at) : 0;
    const why = W && W.stale && at ? 'Черги на пунктах — станом на ' + tkTime(new Date(at).toISOString()) : 'Черги на пунктах зараз невідомі';
    const act = W && !W.linked ? '<button type="button" class="link" data-echext="1">підключити розширення</button>' : '<a href="' + url + '" target="_blank" rel="noopener" title="Щоб черги оновлювались самі: значок розширення → «Стежити за чергами» на комп’ютері, що працює весь день">оновити з єЧерги ↗</a>';
    return '<p class="l4-feed" title="Поточні черги надсилає розширення «Л-КОРП → єЧерга» зі сторінки «Завантаженість»; сервер сам до єЧерги не звертається">' + svgI(ST_ICO.alert || PROB.tir) + '<span><b>' + why + '</b> · ' + act + '</span></p>';
  }
  function brdHtml(all) {
    const PQ = board && board.pos && board.pos.trucks || {};
    // єЧерга — на виїзд з України: машина вже за кордоном — не в черзі; виклик, старший за добу, — уже не черга (4969 у Чехії)
    const inQ = brdStat(all).inQ.map(o => ({ x: o.x, e: qE(o.x) })).sort((a, b) => (b.e.waited || 0) - (a.e.waited || 0));   // правило 1: ті самі машини, що «на кордоні (у черзі єЧерги N)»
    const holds = all.filter(x => x.holdFor), W = echW, cps = W && W.linked && (W.rows || []).length ? W.rows : null, miss = W && W.missing || [];
    const typ = (miss.find(m => m.typical) || {}).typical, mxH = Math.max(typ ? typ.p75 : 0, ...inQ.map(o => o.e.waited || 0), 24);
    const cpH = cps ? cps.slice(0, 4).map(r => '<div class="l4-cp"><b>' + esc(cap(String(r.name || r.key || '').split(' – ')[0])) + '</b><span class="tnum">' + esc(r.wait || r.text || '') + '</span>' + (r.d24 != null ? l4D(r.d24, 'down') : '') + '</div>').join('')
      : miss.slice(0, 4).map(m => '<div class="l4-cp"><b>' + esc(cap(String(m.name).split(' – ')[0])) + '</b><span>' + (m.typical ? 'зазвичай ≈ ' + Math.round(m.typical.med / 24 * 10) / 10 + ' дн' : '') + '</span><small>наших за рік: ' + m.ours + '</small></div>').join('');
    const meta = inQ.length + ' у черзі' + (W && W.at && !W.stale ? ' · ' + esc(lhAgoM(Date.parse(W.at))) : '');
    const feed0 = !cps || (W && W.stale) ? brdFeed(W) : '';   // З-021: плашка «черги невідомі» — у лівій колонці, а не третім рядком сітки, що вилазив за картку
    const H0 =
      '<div class="l4-bgrid"><div><h3 class="l4-sh">Пункти' + (cps ? ' · зараз' : ' · за нашими рейсами') + '</h3>' + (cpH ? '<div class="l4-qs" data-fit="1">' + cpH + '</div>' : '') + (cpH ? '' : (feed0 ? '' : '<p class="l4-calm">Загальних черг на пунктах ще немає — праворуч лише наші машини</p>')) + feed0 + '</div>' +
      '<div><h3 class="l4-sh">Наші в черзі</h3>' + (inQ.length ? '<div class="l4-qs" data-fit="1">' + inQ.slice(0, 6).map(o => { const h = o.e.waited || 0, call = /виклик|готуйт/.test(o.e.state || '');
        return '<button type="button" class="l4-q' + (call ? ' call' : '') + '" data-msel="' + esc(o.x.id) + '"><span class="l4-ql">' + esc(o.x.id) + '</span><span class="l4-qb">' + (typ ? '<i class="band" style="left:' + (typ.p25 / mxH * 100) + '%;width:' + ((typ.p75 - typ.p25) / mxH * 100) + '%"></i>' : '') + '<i class="f" style="width:' + Math.min(100, h / mxH * 100) + '%"></i></span><small>' + (call ? 'виклик' : Math.round(h) + ' год') + '</small></button>'; }).join('') + (inQ.length > 6 ? '<p class="muted small">ще ' + (inQ.length - 6) + ' — на «Дошці машин»</p>' : '') + (typ ? '<p class="l4-note">смуга — тут зазвичай викликають (' + Math.round(typ.p25) + '–' + Math.round(typ.p75) + ' год)</p>' : '') + '</div>' : '<p class="l4-calm">Зараз ніхто не стоїть у черзі</p>') +
      holds.map(x => '<button type="button" class="l4-swap" data-msel="' + esc(x.holdFor) + '">⇄ <b>' + esc(x.id) + ' → ' + esc(x.holdFor) + '</b> · заміна тягача' + (x.ech && /виклик/.test(x.ech.state || '') ? ' — <b class="l4-bad">викликано!</b>' : '') + '</button>').join('') + '</div></div>';
    return { n: inQ.length, meta, html: H0 };
  }
  /** 03.12 (UX-розробник): після перемальовування повертаємо фокус клавіатури на той самий елемент. */
  function lhDraw() {
    const h = $('home'), ae = document.activeElement; let sel = '';
    if (h && ae && h.contains(ae)) for (const a of ['data-ckday', 'data-lpm', 'data-msel', 'data-lgo', 'data-hk', 'data-cktd']) { const v = ae.getAttribute && ae.getAttribute(a); if (v != null) { sel = '[' + a + '="' + String(v).replace(/"/g, '\\"') + '"]'; break; } }
    lhDrawIn(); fitSoon();
    if (sel) { const f = h.querySelector(sel); if (f) f.focus({ preventScroll: true }); }
  }
  function lhDrawIn() {
    if (!lhOn()) return;
    lhXFetch(hLive(navSeq, me.login));
    const all = board ? board.trucks.filter(kAct) : [], R = all.map(mRow), now = new Date();
    document.querySelectorAll('#lh [data-hk]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.hk === hKind)));
    $('lhSub').innerHTML = esc(now.toLocaleDateString('uk-UA', { weekday: 'long', day: 'numeric', month: 'long' })) + (board ? ' · ' + all.length + ' ' + plural(all.length, 'машина', 'машини', 'машин') + ' · ' + all.filter(x => x.trip && !x.trip.order).length + ' у рейсі' : '') +
      ' · <span id="hAgo">' + esc(hAgo()) + '</span> <button type="button" class="m51-ref" data-lgo="ref" aria-label="Оновити дані" title="Оновити зараз">↻</button>';
    $('lhS').innerHTML = lhStrip();
    const aOpen = store.get('lhA') === '1'; $('lhA').hidden = !aOpen; if (aOpen) $('lhA').innerHTML = lhStats();
    // ── Що зробити зараз
    npPendLoad();
    const sig = []; R.forEach(r => r.miss.filter(m => m.lv !== 'info' && !bCommon(m)).forEach(m => sig.push({ r, m })));
    const nB = sig.filter(o => o.m.lv === 'bad').length, nW = sig.length - nB, trucks = new Set(sig.map(o => o.r.x.id)).size;
    const mB = board ? board.trucks.filter(x => mRow(x).lvl === 'bad').length : 0, mW = board ? board.trucks.filter(x => mRow(x).lvl === 'warn').length : 0;   // 01.12: ті самі числа, що на Дошці («3 термінове · 11 звернути увагу») — машини, не сигнали
    // З-006: категорії рахують машини (як лічильники вгорі), кожна веде на Дошку з фільтром; документи — одним рядком, деталі у «Документах»
    const cats = L4_CAT.map((c, i) => { const l = sig.filter(o => c[1](o.m)), tB = new Set(l.filter(o => o.m.lv === 'bad').map(o => o.r.x.id)), tA = new Set(l.map(o => o.r.x.id));
      return { i, n: c[0], b: tB.size, w: tA.size - tB.size }; }).filter(c => c.b + c.w);
    const docC = cats.find(c => c.i === 0), opC = cats.filter(c => c.i !== 0);
    const mx = Math.max(1, ...opC.map(c => c.b + c.w));
    const topAll = R.filter(r => r.miss.some(m => m.lv !== 'info' && !bCommon(m) && !L4_DOC(m))).sort((a, b) => mScore(b) - mScore(a)), top = topAll.slice(0, 12);
    const act = r => r.miss.filter(m => m.lv !== 'info' && !bCommon(m) && !L4_DOC(m)).sort((a, b) => (b.lv === 'bad') - (a.lv === 'bad'));
    $('lhDo').innerHTML = l4H('lhDoT', 'Що зробити зараз', ST_ICO.alert || PROB.drv, ['urg', 'дошка']) + (!board ? hSk(4) :
      '<div class="l4-cnt"><button type="button" data-lgo="urg" title="Машини, де є хоч одна термінова справа — відкрити на Дошці"><b class="cb">' + mB + '</b><span>' + plural(mB, 'машина', 'машини', 'машин') + ' — термінове</span></button><button type="button" data-lgo="att" title="Машини, де справи не термінові — відкрити на Дошці"><b class="cw">' + mW + '</b><span>' + plural(mW, 'машина', 'машини', 'машин') + ' — звернути увагу</span></button></div>' +
      (opC.length ? '<div class="l4-cats">' + opC.map(c => '<button type="button" class="l4-cat" data-lgo="c' + c.i + '" title="Показати ці машини на Дошці"><span>' + esc(c.n) + '</span><span class="l4-bar"><i class="b" style="width:' + (c.b / mx * 100) + '%"></i><i class="w" style="width:' + (c.w / mx * 100) + '%"></i></span><b class="tnum">' + (c.b + c.w) + '</b><span class="l4-go" aria-hidden="true">›</span></button>').join('') + '</div>' : '') +
      (docC ? '<button type="button" class="l4-docl" data-lgo="docs">' + svgI(PROB.doc || ST_ICO.alert) + '<span>Документи: <b>' + (docC.b + docC.w) + ' ' + plural(docC.b + docC.w, 'машина', 'машини', 'машин') + '</b>' + (docC.b ? ', з них термінових — ' + docC.b : '') + ' — деталі у «Документах»</span><span class="l4-go" aria-hidden="true">›</span></button>' : '') +
      (board && board.hand && board.hand.n ? '<button type="button" class="l4-docl" data-lgo="handoff">' + svgI(PROB.doc || ST_ICO.alert) + '<span>Передати в бухгалтерію: <b>' + board.hand.n + ' ' + plural(board.hand.n, 'рейс', 'рейси', 'рейсів') + '</b> — у «Рейсах», «Потребують дії зараз»</span><span class="l4-go" aria-hidden="true">›</span></button>' : '') +   // правило 1 (05.12): те саме число, що в «Рейсах»
      npLine() +
      (top.length ? '<ul class="l4-top fit3" data-fit="1">' + top.map(r => { const s = act(r); return '<li><button type="button" data-msel="' + esc(r.x.id) + '">' + mPlate(r.x.id) + '<span><b>' + esc(l4Act(s[0])) + '</b>' + (s.length > 1 ? '<small>і ще: ' + esc(s.slice(1, 3).map(l4Act).join('; ')) + (s.length > 3 ? ' (+' + (s.length - 3) + ')' : '') + '</small>' : '') + '</span></button></li>'; }).join('') + '</ul>' + (topAll.length > 3 ? '<button type="button" class="link l4-more nofit" data-lgo="urg">ще ' + (topAll.length - 3) + ' ' + plural(topAll.length - 3, 'машина', 'машини', 'машин') + ' — на дошці ›</button>' : '') : '<p class="l4-calm">Термінового немає</p>'));
    // ── Кордон
    const BR = brdHtml(all);
    $('lhBrd').innerHTML = l4H('lhBrdT', 'Кордон', PROB.tir, ['q', 'єЧерга'], BR.meta) + (!board ? hSk(4) : BR.html + '<div class="onlyfit">' + brdNear('data-msel').html + '</div>');
    // ── Парк зараз: схема + смуга зон
    const P = board && board.pos && board.pos.trucks || {}, zone = x => { const p = P[x.id], r = mRow(x); if (!x.trip) return 'free'; if (r.st === 'brd' || qE(x)) return 'brd'; return p && p.cc && p.cc !== 'UA' ? 'eu' : 'ua'; };
    const Z = { brd: ['біля кордону', 'z-brd'], eu: ['ЄС', 'z-eu'], ua: ['UA', 'z-ua'], free: ['вільні', 'z-free'] }, zc = {}; all.forEach(x => { const z = zone(x); zc[z] = (zc[z] || 0) + 1; });
    const pt = all.filter(x => P[x.id] && P[x.id].lat), X = lon => (lon - 12) / (32 - 12) * 100, Y = lat => (54.5 - lat) / (54.5 - 46.5) * 100;
    // ── План 7 днів: групи за днем, коли машина вільна
    const t0 = new Date(now.toDateString()), di = s => s ? Math.round((new Date(s + 'T00:00:00') - t0) / 864e5) : null, RX = {}; R.forEach(r => RX[r.x.id] = r);
    const freeD = x => { const t = x.trip && !x.trip.order ? x.trip : null; if (x.next) return 99; if (!t) return 0; if (t.st && t.st.event === 'розвантажено') return 0; return t.unload ? Math.max(0, di(t.unload)) : mEst(RX[x.id], t, true); };
    const G = {}; all.forEach(x => { const d = freeD(x), k = d <= 0 ? 0 : d >= 7 ? 7 : d; (G[k] = G[k] || []).push({ x, d }); });
    const dayL = n => { const d = new Date(t0); d.setDate(d.getDate() + n); return d.toLocaleDateString('uk-UA', { weekday: 'short' }) + ' ' + pad2(d.getDate()); };
    const cnt = n => all.filter(x => freeD(x) <= n).length, gOpen = lhPlanOpen;
    // 02.12 (власниця): на місці «Вивільнення» — той самий «Конвеєр рейсів», що в керівника (доріжки Експорт / Імпорт / По Україні / Без рейсу)
    { const cvOpen = store.get('lhCv') === '1', C = board ? hwBody(hwConv) : null, fix = h => String(h || '').replace(/data-htruck=/g, 'data-msel=');
      $('lhPark').innerHTML = l4H('lhParkT', 'Конвеєр рейсів', PROB.gps, ['board', 'дошка'], C ? (cvOpen ? C.meta : fix(cvMini)) + ' <button type="button" class="link l4-cvt" data-lgo="cvTg" aria-expanded="' + cvOpen + '">' + (cvOpen ? 'згорнути' : 'розгорнути') + '</button>' : '') + (!C ? hSk(2) : cvOpen ? fix(lhConvBody(C)) : ''); $('lhPark').classList.toggle('cv-1', !cvOpen); }
    // 01.12 (власниця + команда): «7 днів · 14 днів · Місяць». 14 днів — «машина × день»; місяць — лише події з точною датою (документи, техогляди, свята, відпустки, ремонти)
    const pm = lhPlanM(), segH = '<span class="l4-pm" role="group" aria-label="Вигляд календаря">' + [['k', 'Коротко'], ['7', '7 днів'], ['14', '14 днів'], ['m', 'Місяць']].map(o => '<button type="button" data-lpm="' + o[0] + '" aria-pressed="' + (pm === o[0]) + '">' + o[1] + '</button>').join('') + '</span>';
    $('lhPlan').classList.toggle('wide', false);
    if (!lhAbs && !lhDraw._ab) { lhDraw._ab = 1; api('list', { sheet: 'Відсутності' }).then(r => { lhAbs = (r.rows || []).filter(o => o['З']); if (!$('home').hidden) lhDraw(); }).catch(() => { lhAbs = []; }); }
    const calT = 'Календар перевезень';
    if (pm === 'k') $('lhPlan').innerHTML = l4H('lhPlanT', calT, PROB.trip, ['board', 'дошка'], segH) + (!board ? hSk(5) : lhCalShort(all, R, RX, di, dayL, t0));
    else if (pm === '7') $('lhPlan').innerHTML = l4H('lhPlanT', calT, PROB.trip, ['board', 'дошка'], segH) + (!board ? hSk(5) : '<div class="p14-n7">' + lhPlan14(all, freeD, di, dayL, t0, 7) + '</div>');
    else if (pm === '14') $('lhPlan').innerHTML = l4H('lhPlanT', calT, PROB.trip, ['board', 'дошка'], segH) + (!board ? hSk(5) : lhPlan14(all, freeD, di, dayL, t0));
    else if (pm === 'm') $('lhPlan').innerHTML = l4H('lhPlanT', calT + ' · місяць', PROB.trip, null, segH) + lhMonth(t0, lhX && lhX.bans);
    // ── Заборони руху
    const B = lhX && lhX.bans, bOpen = store.get('lhBans') === '1';
    $('lhBans').innerHTML = l4H('lhBansT', 'Заборони руху', PROB.tir, null, B ? 'години місцеві' : '') + (!B ? hSk(4) : (() => {
      const dw = d => new Date(d + 'T12:00:00').toLocaleDateString('uk-UA', { weekday: 'short' }), cell = c => c ? '<i class="bn ' + c.k + '" title="' + esc((c.why || 'щотижня') + ' ' + c.t) + '">' + esc(c.t) + '</i>' : '<i class="bn"></i>';
      const row = r => '<div class="l4-br"><span class="l4-bc"><b>' + esc(r.name) + '</b><small>' + esc([r.ton, r.night || r.note].filter(Boolean).join(' · ')) + '</small></span>' + r.cells.map(cell).join('') + '</div>';
      const al = B.rows.filter(r => r.always), more = B.rows.filter(r => !r.always);
      return '<div class="l4-br l4-bh"><span></span>' + B.days.map(d => '<span>' + dw(d) + '<b>' + d.slice(8, 10) + '</b></span>').join('') + '</div>' + al.map(row).join('') +
        (bOpen ? more.map(row).join('') : '') + '<button type="button" class="linkbtn l4-bmore" data-lgo="bansTg" aria-expanded="' + bOpen + '">' + (bOpen ? 'Згорнути країни ▴' : 'Ще ' + more.length + ' країн: ' + esc(more.map(r => r.name).join(', ')) + ' ▾') + '</button>' +
        (B.next.length ? '<div class="l4-hol"><small>Далі:</small>' + B.next.map(h => '<span><b>' + esc(dd(h.d)) + '</b> ' + esc(h.cc.join(' ')) + '</span>').join('') + '</div>' : ''); })());
    // ── Документи
    // v57.1 (01.12): ті самі дані й правила, що в «Документах» і в меню (машини + водії, «перевірте дату» не рахуємо простроченим); поки «Парк» не підвантажився — з docsHot
    if (!pk && !lhDraw._ld) { lhDraw._ld = 1; api('park').then(r => { r._at = Date.now(); if (!pk) pk = r; navBadges(); if (!$('home').hidden) lhDraw(); }).catch(() => {}); }
    const fromPk = pk ? [].concat(pk.trucks.filter(t => t.active).flatMap(t => (t.docs || []).map(d => ({ who: t.id, type: d.type, left: d.left, odd: d.odd, missing: d.missing }))), pk.drivers.flatMap(w => (w.docs || []).map(d => ({ who: w.name, type: d.type, left: d.left, odd: d.odd, missing: d.missing })))).filter(d => !d.missing && d.left != null && d.left <= 30) : null;
    const dh = fromPk || (homeL && homeL.docsHot) || null, docs = dh ? dh.filter(d => !d.abroad).sort((a, b) => a.left - b.left) : [], dc = f => docs.filter(d => !d.odd).filter(f).length;   // дні за кордоном — сховано до перевірки
    $('lhDoc').innerHTML = l4H('lhDocT', 'Документи', PROB.doc, ['docs', 'усі']) + (!dh ? hSk(3) :
      '<div class="l4-dn"><button type="button" class="b" data-lgo="park"><b>' + dc(d => d.left < 0) + '</b><span>прострочено</span></button><button type="button" class="b" data-lgo="park"><b>' + dc(d => d.left >= 0 && d.left <= 15) + '</b><span>до 15 дн</span></button><button type="button" class="w" data-lgo="park"><b>' + dc(d => d.left > 15 && d.left <= 30) + '</b><span>16–30 дн</span></button></div>' +
      '<h3 class="l4-sh">Найближче</h3><ul class="l4-dl fit3" data-fit="1">' + docs.filter(d => d.left >= 0).slice(0, 14).map(d => '<li><button type="button" class="b2rb" data-lgo="park"><span><b>' + esc(d.who || d.owner || '') + '</b> ' + esc(d.type || d.t || '') + '</span><span class="' + (d.left <= 15 ? 'l4-bad' : 'muted') + '">' + (d.left === 0 ? 'сьогодні' : d.left + ' дн') + '</span></button></li>').join('') + '</ul>');
  }
  /** 02.12 (власниця + команда): згорнутий «Календар перевезень» замість «Плану» і «Заборон руху».
   *  Ліворуч — стан кожної машини сьогодні (одна машина — одна група). Праворуч — лише точні події наступних днів
   *  (З завантаження, Р вписане розвантаження, Ч виклик єЧерги, ! заборони й свята, Д документи, – ремонт/відпустка).
   *  Під ними — план: хто за оцінкою (≈) стане вільним, бурштином — без наступного рейсу. */
  function lhCalShort(all, R, RX, di, dayL, t0) {
    const N = 7, iso = n => { const d = new Date(t0); d.setDate(d.getDate() + n); return isoDay(d); }, today = iso(0), P = board.pos && board.pos.trucks || {};
    const G = { off: [], idle: [], done: [], load: [], brd: [], road: [] };
    const cur = x => x.trip && !x.trip.order ? x.trip : null, unl = t => !!(t && t.st && t.st.event === 'розвантажено');
    const BRD = brdStat(all).ids.at;   // правило 1: «на кордоні» — те саме число, що в «Кордоні» й «Конвеєрі»
    all.forEach(x => { const t = cur(x), r = RX[x.id];
      if (BRD.indexOf(x.id) >= 0) G.brd.push(x);
      else if (lhAbsOn(x, today).length) G.off.push(x);
      else if ((t && t.load === today && !(t.st && t.st.event && t.st.event !== 'на завантаженні')) || (!t && x.next && x.next.load === today)) G.load.push(x);
      else if (!t) G.idle.push(x);
      else if ((unl(t) || (t.unload && di(t.unload) <= 0 && r.st === 'unl')) && !x.next) G.done.push(x);
      else G.road.push(x); });
    const city = s => String(s || '').split(',')[0], pl = L => L.slice(0, 6).map(x => '<button type="button" class="ck-p" data-msel="' + esc(x.id) + '"><b class="ck-id tnum">' + esc(x.id) + '</b></button>').join('') + (L.length > 6 ? '<span class="cv-more">+' + (L.length - 6) + '</span>' : '');
    const eu = G.road.filter(x => P[x.id] && P[x.id].cc && P[x.id].cc !== 'UA').length;
    // 02.12 (власниця: «блок сьогодні куценький»): у кожній групі — рядок на машину: номер, водій, де, що далі
    const dn = x => (x.drivers || []).map(d => String(d.name || '').split(' ')[0]).join(', ') || '—';
    const isoD = n => { const d = new Date(t0); d.setDate(d.getDate() + n); return isoDay(d); };
    const nxt = x => { const nx = x.next; if (!nx) return ''; const ld = nx.load || nx.plan || '', old = ld && di(ld) < 0; return old ? '⚠ дата ' + dd(ld) + ' минула · далі ' + city(nx.from) + ' → ' + city(nx.to) : 'далі ' + city(nx.from) + ' → ' + city(nx.to) + (ld ? ' · завант. ' + dd(ld) : ''); };
    const D = {
      idle: x => { const mv = bMove(x), pc = city((mv && mv.place) || (x.last && x.last.to)); return [pc + (x.since ? ' · з ' + dd(x.since) : ''), nxt(x) || 'рейсу немає', !x.next]; },
      done: x => [city(cur(x).to) + ' · розвантажено', 'далі рейсу немає', true],
      load: x => { const t = cur(x) || x.next; return [city(t.from) + ' → ' + city(t.to), t.order ? 'заявка' : '', false]; },
      brd: x => { const q = qE(x), t = cur(x); return [(q && q.checkpoint ? q.checkpoint : 'кордон') + (q && q.state ? ' · ' + q.state : q && q.pos ? ' · у черзі ' + q.pos : ''), t ? '→ ' + city(t.to) : '', false]; },
      road: x => { const t = cur(x), bz = lhBusy(x, di), z = lhZone(x); return ['→ ' + city(t.to) + (z ? ' (' + z + ')' : ''), 'розвант. ' + (bz && bz.min ? 'не раніше ' : bz && bz.est ? '≈ ' : '') + dd(isoD(bz ? bz.cur : 0)) + (x.next ? ' · ' + nxt(x) : ' · наступного рейсу немає'), !x.next && !(bz && bz.est)]; },
      off: x => [lhAbsOn(x, today).map(a => String(a['Тип'] || '').toLowerCase() + (a['До'] ? ' до ' + dd(String(a['До']).slice(0, 10)) : '')).join(', '), '', false] };
    if (G.road.length) G.road.sort((p, q) => { const a1 = lhBusy(p, di), b1 = lhBusy(q, di); return (a1 ? a1.cur : 0) - (b1 ? b1.cur : 0); });
    const MAXR = 7, opened = lhPlanOpen.td || {};
    const ln = (x, d) => '<button type="button" class="ck-l" data-msel="' + esc(x.id) + '"><b class="ck-id tnum">' + esc(x.id) + '</b><span class="ck-w">' + esc(dn(x)) + '</span><span class="ck-a" title="' + esc(d[0]) + '">' + esc(d[0]) + '</span><span class="ck-b' + (/^⚠/.test(d[1]) ? ' bad' : d[2] ? ' need' : '') + '" title="' + esc(d[1]) + '">' + esc(d[1]) + '</span></button>';
    const grp = (name, items, cls) => items.length ? '<div class="ck-g ' + (cls || '') + '"><div class="ck-gh"><b class="ck-n tnum">' + items.length + '</b><span>' + name + '</span></div>' + items.join('') + '</div>' : '';
    const row = (k, name, cls) => grp(name, G[k].map(x => ln(x, D[k](x))), cls);
    // 02.12 (власниця): «Сьогодні» не виділяємо — сім звичайних днів, кожен розгортається
    const B = lhX && lhX.bans, ev = Array.from({ length: N }, () => []), add = (n, k, l, h, id) => { if (n >= 0 && n < N) ev[n].push({ k, l, h, id }); };
    const LD = Array.from({ length: N }, () => []), UN = Array.from({ length: N }, () => []), ES = Array.from({ length: N }, () => []), put = (A, n, x, d) => { if (n >= 0 && n < N) A[n].push({ x, d }); };
    all.forEach(x => { const t = cur(x), nx = x.next;
      if (t && t.load && di(t.load) >= 0) { add(di(t.load), 'ld', 'З', '<b>' + esc(x.id) + '</b> ' + esc(city(t.from) + ' → ' + city(t.to)), x.id); put(LD, di(t.load), x, [city(t.from) + ' → ' + city(t.to), '', false]); }
      if (nx && nx.load && di(nx.load) >= 0) { add(di(nx.load), 'ld', 'З', '<b>' + esc(x.id) + '</b> ' + esc(city(nx.from) + ' → ' + city(nx.to)) + (nx.order ? ' <small>заявка</small>' : ''), x.id); put(LD, di(nx.load), x, [city(nx.from) + ' → ' + city(nx.to), nx.order ? 'заявка' : 'наступний рейс', false]); }
      if (t && t.unload && !unl(t) && di(t.unload) >= 0) { add(di(t.unload), 'un', 'Р', '<b>' + esc(x.id) + '</b> ' + esc(city(t.to)), x.id); put(UN, di(t.unload), x, [city(t.to) + ' · дата вписана', nxt(x) || 'наступного рейсу немає', !nx]); }
      const bz = lhBusy(x, di); if (bz && bz.est) put(ES, bz.cur, x, ['→ ' + city(bz.t.to) + (lhZone(x) ? ' (' + lhZone(x) + ')' : '') + '', nxt(x) || 'наступного рейсу немає', false]);
      const q = qE(x); if (q && q.call) { const n = di(String(q.call).slice(0, 10)); add(n, 'q', 'Ч', '<b>' + esc(x.id) + '</b> виклик' + (q.checkpoint ? ' · ' + esc(q.checkpoint) : ''), x.id); } });
    (lhAbs || []).forEach(a => { const who = String(a['Авто ID'] || '') || 'водій', tp = /відпуст/i.test(a['Тип'] || '') ? 'відпустка' : String(a['Тип'] || 'ремонт').toLowerCase(), f = di(String(a['З']).slice(0, 10)), to = a['До'] ? di(String(a['До']).slice(0, 10)) : null;
      add(f, 'off', '–', '<b>' + esc(who) + '</b> ' + esc(tp) + (a['До'] ? ' до ' + dd(String(a['До']).slice(0, 10)) : '')); if (to != null && to !== f) add(to + 1, 'off', '–', '<b>' + esc(who) + '</b> знову в роботі'); });
    const dh = pk ? [].concat(pk.trucks.filter(t => t.active).flatMap(t => (t.docs || []).map(d => ({ who: t.id, type: d.type, left: d.left, odd: d.odd, missing: d.missing }))), pk.drivers.flatMap(w => (w.docs || []).map(d => ({ who: w.name, type: d.type, left: d.left, odd: d.odd, missing: d.missing })))) : (homeL && homeL.docsHot) || [];
    dh.filter(d => !d.missing && !d.odd && !d.abroad && d.left >= 0 && d.left < N).forEach(d => add(d.left, 'doc', 'Д', '<b>' + esc(d.who || '') + '</b> ' + esc(String(d.type || '').toLowerCase())));
    if (B) B.days.forEach(d => { const n = di(d), L = B.rows.map(r => { const c = r.cells[B.days.indexOf(d)]; return c ? [r.name, c.t] : null; }).filter(Boolean); if (L.length) add(n, 'ban', '!', esc(L.map(x => (BAN_CC[x[0]] || x[0]) + ' ' + x[1]).join(', '))); });
    if (B && B.next) B.next.forEach(h => { if (B.days.indexOf(h.d) < 0) add(di(h.d), 'ban', '!', esc(h.cc.join(', ')) + ' — свято, заборона руху'); });
    // без рейсу цього дня: стоять зараз або поточний рейс закінчиться раніше, а наступного немає
    const IDL = n => n === 0 ? G.idle.concat(G.done) : all.filter(x => lhIdleOn(x, di, n, iso(n)));
    const ord = { q: 0, ld: 1, un: 2, doc: 3, off: 4, ban: 5 }; ev.forEach(L => L.sort((a, b) => ord[a.k] - ord[b.k]));
    const evH = (e, btn) => '<' + (btn && e.id ? 'button type="button" data-msel="' + esc(e.id) + '"' : 'span') + ' class="ck-e ' + e.k + '"><i>' + e.l + '</i><span>' + e.h + '</span></' + (btn && e.id ? 'button' : 'span') + '>';
    const op = lhPlanOpen.day == null ? -1 : lhPlanOpen.day;
    const stat = n => (n === 0 ? [[G.idle.length + G.done.length, 'без рейсу', 1], [G.load.length, 'вантажаться'], [G.brd.length, 'на кордоні'], [G.road.length, 'в дорозі'], [G.off.length, 'не їдуть']] : (() => { const I = IDL(n), ex = I.filter(x => lhIdleOn(x, di, n, iso(n)) === 1).length; return [[I.length, 'без рейсу' + (I.length > ex ? ' <small>' + ex + ' вже стоять + ' + (I.length - ex) + ' за оцінкою</small>' : ''), 1], [ES[n].length, 'розвантажаться (оцінка)']]; })()).filter(a => a[0]).map(a => '<span class="ck-s' + (a[2] ? (n > 1 ? ' est' : ' need') : '') + '"><b class="tnum">' + a[0] + '</b> ' + a[1] + '</span>').join('');
    const days0 = '<div class="ck-wk ck-wk7">' + ev.map((L, n) => { const d = new Date(t0); d.setDate(d.getDate() + n); const we = d.getDay() === 0 || d.getDay() === 6, E = L.filter(e => n > 0 || e.k !== 'ld');
      return '<button type="button" class="ck-d' + (we ? ' we' : '') + (op === n ? ' on' : '') + '" data-ckday="' + n + '" data-fit="1" aria-expanded="' + (op === n) + '" aria-controls="ckX"><b class="ck-dh">' + dayL(n) + (n === 0 ? ' <small>сьогодні</small>' : '') + '<span class="ck-chev" aria-hidden="true">' + (op === n ? '▴' : '▾') + '</span></b><span class="ck-ss">' + stat(n) + '</span>' + E.slice(0, 3).map(e => evH(e)).join('') + (E.length > 3 ? '<small class="ck-more">ще ' + (E.length - 3) + '</small>' : '') + '</button>'; }).join('') + '</div>';
    let open = '';
    if (op >= 0) { const n = op, oth = ev[n].filter(e => e.k !== 'ld' && e.k !== 'un');
      const body = n === 0
        ? '<div>' + row('idle', 'Стоять без рейсу', 'need') + row('done', 'Розвантажились — наступного рейсу немає', 'need') + row('load', 'Сьогодні вантажаться') + row('brd', 'На кордоні / в черзі') + row('off', 'Не їдуть', 'off') + '</div><div>' + row('road', 'В дорозі <small>' + eu + ' у ЄС · ' + (G.road.length - eu) + ' в Україні · спершу ті, хто розвантажиться раніше</small>') + '</div>'
        : '<div>' + grp('Завантаження', LD[n].map(o => ln(o.x, o.d))) + grp('Розвантаження — дата вписана', UN[n].map(o => ln(o.x, o.d))) + grp('Розвантаження (дата за оцінкою)', ES[n].map(o => ln(o.x, o.d))) + '</div><div>' + grp('Без рейсу цього дня', IDL(n).map(x => { const t = cur(x), bz = lhBusy(x, di); return ln(x, t ? [city(t.to) + (lhZone(x) ? ' (' + lhZone(x) + ')' : ''), 'після розвант. ' + (bz.est ? '≈ ' : '') + dayL(bz.cur), !bz.est] : D.idle(x)); }), 'need') + '</div>';
      open = '<div class="ck-x" id="ckX" role="region" aria-label="' + esc(dayL(n)) + '"><h3>' + dayL(n) + (n === 0 ? ' · сьогодні' : '') + ' <small>' + all.length + ' машин' + (n > 0 ? ' · ще ' + Math.max(0, all.length - LD[n].length - UN[n].length - ES[n].length - IDL(n).length) + ' їдуть далі' : '') + '</small><button type="button" class="link" data-ckday="' + n + '">згорнути ▴</button></h3>' + (oth.length ? '<div class="ck-xe">' + oth.map(e => evH(e, true)).join('') + '</div>' : '') + '<div class="ck-gs">' + body + '</div></div>'; }
    const leg = '<p class="ck-leg">' + [['ld', 'З', 'завантаження'], ['un', 'Р', 'розвантаження — дата вписана'], ['q', 'Ч', 'виклик єЧерги'], ['ban', '!', 'заборона руху / свято'], ['doc', 'Д', 'документ — останній день'], ['off', '–', 'ремонт / відпустка']].filter(e => ev.some(L => L.some(o => o.k === e[0]))).map(e => '<span class="ck-e ' + e[0] + '"><i>' + e[1] + '</i>' + e[2] + '</span>').join('') + '<button type="button" class="link" data-labs="1">+ відпустка / ремонт</button></p>';
    return '<div class="ck ck2 ck3"><div>' + days0 + open + leg + '</div></div>';
  }
  const lhPlanOpen = {};
  let lhAbs = null;   // «Відсутності»: відпустки водіїв і ремонти
  const lhPlanM = () => { const v = store.get('lhPlanM'); if ((v === '7' || v === '14') && window.innerWidth <= 760) return 'k'; return v === '14' || v === 'm' || v === '7' ? v : 'k'; };   // 03.12 (UX): на телефоні сітки «машини × дні» немає — показуємо «Коротко»   // 02.12: звично — «Коротко» (календар перевезень)
  const ABS_T = { 'відпустка': 'відпустка водія', 'ремонт': 'ремонт', 'техогляд': 'техогляд' };
  /** Відсутності на день iso (ремонт / відпустка) для машини x. */
  function lhAbsOn(x, iso) {
    return (lhAbs || []).filter(a => { const f = String(a['З']).slice(0, 10), t = String(a['До'] || a['З']).slice(0, 10); if (iso < f || iso > t) return false;
      return String(a['Авто ID'] || '') === String(x.id) || (a['Водій ID'] && (x.drivers || []).some(d => String(d.id) === String(a['Водій ID']))); });
  }
  /** План на 14 днів: рядок — машина, клітинка — день. Поточний рейс до дати розвантаження (немає — до оцінки, штриховкою «≈»), наступний рейс — контуром, ремонт і відпустка — позначкою. */
  /** 02.12: одна оцінка для всіх режимів календаря — останній день поточного рейсу (cur) і чи це оцінка (est). Наступний рейс на оцінку не впливає. */
  function lhBusy(x, di) {
    const t = x.trip && !x.trip.order ? x.trip : null; if (!t) return null;
    if (t.st && t.st.event === 'розвантажено') return { t, cur: 0, est: false, done: true };
    const est = !t.unload; let cur = t.unload ? Math.max(0, di(t.unload)) : Math.max(0, mEst(mRow(x), t, true));
    if (est && x.dist && x.dist.km > 0 && /^(cust|cross|uncust|unload)$/.test(x.dist.key)) cur = Math.max(cur, Math.ceil(x.dist.km / 600) + (x.dist.key === 'unload' ? 0 : 1));   // від місця за GPS (≈600 км за день)
    if (est && tKind(x) === 'i') { const r = mRow(x), ev = (t.st && t.st.event) || '', after = r.st === 'unl' || /розмитн|розвантаж/.test(ev) || (x.dist && /^(uncust|unload)$/.test(x.dist.key || ''));
      const before = r.st === 'load' || r.st === 'tob' || r.st === 'brd';   // як у конвеєрі: лише до кордону й на кордоні
      if (before && !after) { const m = r.st === 'brd' ? 2 : 3; if (cur < m) return { t, cur: m, est, min: true }; } }   // 03.12 (критик): до кордону ще черга й дорога — розвантаження не завтра
    return { t, cur, est };
  }
  /** 03.12 (тест-логіст): одне правило для «Коротко» і для шапки «7 / 14 днів» — машина без рейсу в день n, якщо поточний рейс закінчився раніше (або його немає), а наступний ще не почався або його дата вже минула. */
  const lhIdleOn = (x, di, n, isoN) => { if (lhAbsOn(x, isoN).some(a => /ремонт|техогляд|відпуст/i.test(a['Тип'] || ''))) return 0; const bz = lhBusy(x, di); if (bz && !bz.done && bz.cur >= n) return 0;
    const nx = x.next, nl = nx && nx.load ? di(nx.load) : null; if (nx && (nl == null || (nl >= 0 && nl <= n))) return 0; return bz && bz.est ? 2 : 1; };   // 1 — точно, 2 — за оцінкою
  const lhNxOk = (x, di) => !!x.next && !(x.next.load && di(x.next.load) < 0);   // наступний рейс із минулою датою завантаження — не «далі», а питання
  const BAN_CC = { 'Польща': 'PL', 'Німеччина': 'DE', 'Австрія': 'AT', 'Франція': 'FR', 'Чехія': 'CZ', 'Словаччина': 'SK', 'Угорщина': 'HU', 'Бельгія': 'BE', 'Нідерланди': 'NL', 'Італія': 'IT', 'Румунія': 'RO' };
  // 03.12 (критик, тест-логіст): зона — де машина стане порожньою. Латиниця в назві → за кордоном; кирилиця + напрям «експорт» суперечать одне одному → не вгадуємо.
  const lhZone = x => { const t = x.trip && !x.trip.order ? x.trip : null; if (!t) return ''; if (tKind(x) !== 'i') return 'UA';
    const to = String(t.to || ''), lat = /[A-Za-z]/.test(to) && !/[А-Яа-яІіЇїЄєҐґ]/.test(to), v = t.dir && !t.dir.conflict && t.dir.v;
    if (lat) return v === 'імпорт' ? '' : 'ЄС'; return v === 'імпорт' ? 'UA' : ''; };
  const lhDirOk = x => { const t = x.trip && !x.trip.order ? x.trip : null; if (!t || tKind(x) !== 'i') return true; const v = t.dir && !t.dir.conflict && t.dir.v; return !!v && lhZone(x) === (v === 'експорт' ? 'ЄС' : 'UA'); };
  const lhBlock = x => x.problems.filter(p => (p.k === 'doc' || p.k === 'tir') && /простроч/.test(p.t)).map(p => String(p.t).split(' — ')[0].replace(/\s*прострочено.*$/, '')).join(', ');
  function lhPlan14(all, freeD, di, dayL, t0, N0) {
    const N = N0 || 14, isoN = n => { const d = new Date(t0); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); };
    const wk = n => { const d = new Date(t0); d.setDate(d.getDate() + n); return d.getDay() === 0 || d.getDay() === 6; };
    const rows = all.map(x => {
      const bz = lhBusy(x, di), t = bz ? bz.t : null, est = !!(bz && bz.est);
      const nx = x.next && !x.next.order ? x.next : null, nl = nx ? di(nx.load || nx.plan) : null, nu = nx ? (nx.unload ? di(nx.unload) : nl != null ? nl + 3 : null) : null;
      const cur = bz ? bz.cur : 0;
      x._p14 = { cur, est: !!est };
      const cells = Array.from({ length: N }, (_, n) => {
        const ab = lhAbsOn(x, isoN(n)), rp = ab.find(a => /ремонт|техогляд/.test(a['Тип'])), vc = ab.find(a => /відпуст/.test(a['Тип']));
        let c = '', tt = '';
        if (t && n <= cur) { c = est && n >= Math.max(0, cur - 1) ? 'bz est' : 'bz'; tt = (t.from || '') + ' → ' + (t.to || '') + (est ? ' · розвантаження ≈ ' + dd(isoN(cur)) : ''); }
        else if (nx && nl != null && n >= nl && n <= nu) { c = 'nx' + (nx.unload ? '' : ' est'); tt = 'далі: ' + (nx.from || '') + ' → ' + (nx.to || ''); }
        if (rp) { c = 'rp'; tt = (rp['Тип'] || 'ремонт') + (rp['Примітка'] ? ' · ' + rp['Примітка'] : ''); } else if (vc) { c += ' vc'; tt = (tt ? tt + ' · ' : '') + 'відпустка: ' + (vc['Водій (як записано)'] || ''); }
        return '<i class="' + c + (wk(n) ? ' we' : '') + (n === 0 ? ' td' : '') + '"' + (tt ? ' title="' + esc(tt) + '"' : '') + '>' + (c.indexOf('est') >= 0 && n === cur ? '≈' : rp ? 'Р' : vc && c.indexOf('vc') >= 0 && !t ? 'В' : '') + '</i>';
      }).join('');
      const z = lhZone(x), blk = lhBlock(x), city = s0 => String(s0 || '').split(',')[0];
      const end = (t ? '→ ' + city(t.to) + (z ? ' (' + z + ')' : '') + ' · розвант. ' + (t.unload ? '' : '≈ ') + dd(isoN(cur)) : 'стоїть без рейсу' + (x.since ? ' з ' + dd(x.since) : '')) + (nx ? ' · далі ' + dd(nx.load || nx.plan || '') + ' ' + city(nx.from) + ' → ' + city(nx.to) : t ? ' · далі рейсу немає' : '') + (blk ? ' · ⚠ ' + blk + ' прострочено' : '');
      const dn = (x.drivers || []).map(d => String(d.name || '').split(' ')[0]).join(', ');
      // 02.12 (власниця: варіант А): смуги з підписами замість клітинок
      const seg = (f, to, cls, txt, full) => f > to || f >= N ? '' : '<span class="pa-b ' + cls + '" style="grid-column:' + (Math.max(0, f) + 1) + ' / ' + (Math.min(N - 1, to) + 2) + '" title="' + esc(full || txt) + '"><em>' + esc(txt) + '</em></span>';
      const wd = n => dayL(n), ab = (lhAbs || []).filter(a => String(a['Авто ID'] || '') === String(x.id) || (a['Водій ID'] && (x.drivers || []).some(d => String(d.id) === String(a['Водій ID']))));
      let bars = '', busyTo = -1;
      if (t) { busyTo = Math.min(cur, N - 1); bars += seg(0, cur, 'bz' + (est ? ' est' : ''), N > 7 && cur < 3 ? '→ ' + city(t.to) : '→ ' + city(t.to) + ' · розв. ' + (bz.min ? 'не раніше ' : est ? '≈ ' : '') + wd(cur), '→ ' + city(t.to) + ' · розвантаження ' + (bz.min ? 'не раніше ' : est ? '≈ ' : '') + wd(cur)); }
      if (nx && nl != null && nl < N) { const f = Math.max(nl, busyTo + 1), lateL = nl < 0;   // 03.12 (тест-логіст): дата завантаження наступного рейсу вже минула — це сигнал, а не спокійне «далі»
        bars += seg(f, lateL ? Math.min(f + 2, N - 1) : nu != null ? Math.max(nu, f) : N - 1, lateL ? 'nx late' : 'nx', lateL ? '⚠ дата ' + dd(nx.load) + ' минула · далі ' + city(nx.from) + ' → ' + city(nx.to) : 'далі: ' + city(nx.from) + ' → ' + city(nx.to) + ' · завант. ' + wd(nl), lateL ? 'Наступний рейс ' + city(nx.from) + ' → ' + city(nx.to) + ': завантаження мало бути ' + dd(nx.load) + ' — перевірте дату або чи рейс уже їде' : '');
        if (f > busyTo + 1 && t) bars += seg(busyTo + 1, f - 1, 'fr', 'без рейсу ' + (f - busyTo - 1) + ' дн' + (city(t.to) ? ' · ' + city(t.to) : '')); }
      else { const place = t ? city(t.to) : city((bMove(x) && bMove(x).place) || (x.last && x.last.to)); bars += seg(busyTo + 1, N - 1, 'fr', (t ? 'без рейсу з ' + (est ? '≈ ' : '') + wd(cur + 1) + (nx && nl != null && nl >= N ? ' до ' + wd(nl) : '') : 'стоїть без рейсу' + (x.since ? ' з ' + dd(x.since) : '')) + (place ? ' · ' + place + (z ? ' (' + z + ')' : '') : '') + (blk ? ' · ⚠ ' + blk + ' прострочено' : '')); }
      ab.forEach(a => { const f = di(String(a['З']).slice(0, 10)), to = di(String(a['До'] || a['З']).slice(0, 10)); if (to < 0 || f >= N) return; const vc = /відпуст/i.test(a['Тип'] || ''); bars += seg(Math.max(0, f), to, vc ? 'vc' : 'rp', (vc ? 'відпустка водія' : String(a['Тип'] || 'ремонт').toLowerCase()) + ' ' + wd(Math.max(0, f)) + (to > f ? ' – ' + (to < N ? wd(to) : dd(String(a['До']).slice(0, 10))) : '')); });
      const v = t && t.dir && !t.dir.conflict && t.dir.v, grp = !t ? 'z' : tKind(x) !== 'i' ? 'u' : (t.dir && t.dir.v) === 'імпорт' ? 'i' : 'e';   // як у конвеєрі; зону біля міста показуємо лише коли певні
      return { x, grp, cur: t ? cur : -1, h: '<button type="button" class="p14-r pa-r" data-msel="' + esc(x.id) + '" title="' + esc(end) + '"><span class="p14-n">' + mPlate(x.id) + '<b class="pa-w">' + esc(dn || '—') + '</b></span><span class="pa-t" style="--n:' + N + '">' + bars + '</span></button>' };
    }).sort((a, b) => a.cur - b.cur);
    const okF = (x, n) => { const p = x._p14 || {}, fd = freeD(x); return fd !== 99 && (x.trip && !x.trip.order ? p.cur < n || (p.cur <= n && !p.est) : true) && !lhAbsOn(x, isoN(n)).some(a => /ремонт|техогляд/.test(a['Тип'])); };
    const free = n => { const L = all.map(x => lhIdleOn(x, di, n, isoN(n))), a = L.filter(v => v === 1).length, e = L.filter(v => v === 2).length; return a + (e ? ' + ' + e + ' ≈' : ''); };   // «точно + за оцінкою»; критик: це «рейс не внесено», а не «вільні напевно»
    return '<p class="p14-top">Числа над днями — скільки машин <b>без рейсу</b>: ті, що вже стоять, + ті, що звільняться за оцінкою (≈). Жовта позначка — машині треба шукати вантаж.</p><div class="p14"><div class="p14-r p14-h"><span class="p14-n p14-hl">без рейсу в цей день<small>точно + за оцінкою</small></span><span class="p14-c">' + Array.from({ length: N }, (_, n) => '<span class="' + (wk(n) ? 'we' : '') + '"><b>' + dayL(n) + '</b><small>' + free(n) + '</small></span>').join('') + '</span></div>' +
      (() => { const B = lhX && lhX.bans; if (!B) return ''; const cellB = n => { const k = B.days.indexOf(isoN(n)); if (k < 0) { const h = (B.next || []).find(o => o.d === isoN(n)); return h ? '<b class="p14-ban h" title="Свято: заборона руху вантажівок, години уточніть">' + esc(h.cc.join(', ')) + ' свято</b>' : ''; } return B.rows.map(r => { const c = r.cells[k]; return c ? '<b class="p14-ban' + (c.k === 'hol' || c.why ? ' h' : '') + '" title="' + esc(r.name + ' ' + c.t + (c.why ? ' · ' + c.why : '')) + '">' + esc((BAN_CC[r.name] || r.name.slice(0, 3)) + ' ' + c.t) + '</b>' : ''; }).join(''); };
        return '<div class="p14-r p14-x"><span class="p14-n p14-hl">Заборони руху<small>години місцеві</small></span><span class="p14-c">' + Array.from({ length: N }, (_, n) => '<span class="' + (wk(n) ? 'we' : '') + '">' + cellB(n) + '</span>').join('') + '</span></div>'; })() +
      (() => { const dh = pk ? [].concat(pk.trucks.filter(t => t.active).flatMap(t => (t.docs || []).map(d => ({ who: t.id, type: d.type, left: d.left, odd: d.odd, missing: d.missing }))), pk.drivers.flatMap(w => (w.docs || []).map(d => ({ who: w.name, type: d.type, left: d.left, odd: d.odd, missing: d.missing })))) : (homeL && homeL.docsHot) || [];
        const L = dh.filter(d => !d.missing && !d.odd && !d.abroad && d.left >= 0 && d.left < N); if (!L.length) return '';
        return '<div class="p14-r p14-x"><span class="p14-n p14-hl">Документи й техогляди<small>останній день</small></span><span class="p14-c">' + Array.from({ length: N }, (_, n) => '<span class="' + (wk(n) ? 'we' : '') + '">' + L.filter(d => d.left === n).slice(0, 2).map(d => '<b class="p14-doc" title="' + esc(d.who + ' · ' + d.type) + '">' + esc(String(d.who).split(' ')[0]) + '</b>').join('') + '</span>').join('') + '</span></div>'; })() +
      [['e', 'Експорт'], ['i', 'Імпорт'], ['q', 'Міжнародні · напрям перевірте (тип рейсу не збігається з маршрутом)'], ['u', 'По Україні'], ['z', 'Без рейсу']].map(g => { const L = rows.filter(r => r.grp === g[0]); return L.length ? '<div class="pa-g">' + g[1] + ' <small>' + L.length + '</small></div>' + L.map(r => r.h).join('') : ''; }).join('') + '</div>' +
      '<div class="p14-leg"><span><i class="bz"></i>у рейсі, дата розвантаження вписана</span><span><i class="bz est"></i>у рейсі, кінець ≈ за оцінкою</span><span><i class="nx"></i>наступний рейс</span><span><i class="fr"></i>без рейсу — шукати вантаж</span><span><i class="lt"></i>наступний рейс — дата завантаження минула</span><span><i class="rp"></i>ремонт / техогляд</span><span><i class="vc"></i>відпустка водія</span><button type="button" class="linkbtn" data-labs>+ Відпустка або ремонт</button></div>' +
      '<p class="l4-note">Без дати розвантаження — оцінка за схожими рейсами й відстанню за GPS.</p>';
  }
  /** Місяць: календар подій із точною датою — документи (термін), техогляд, свята й заборони, відпустки, ремонти. */
  function lhMonth(t0, B) {
    const start = new Date(t0); start.setDate(start.getDate() - ((start.getDay() + 6) % 7)); const days = 35;
    const iso = d => d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
    const ev = {}; const add = (d, h, k) => { (ev[d] = ev[d] || []).push({ h, k }); };
    const docs = pk ? [].concat(pk.trucks.filter(t => t.active).flatMap(t => (t.docs || []).map(d => ({ who: t.id, type: d.type, left: d.left, odd: d.odd }))), pk.drivers.flatMap(w => (w.docs || []).map(d => ({ who: w.name, type: d.type, left: d.left, odd: d.odd })))) : [];
    docs.filter(d => !d.odd && d.left != null && d.left < 0).forEach(d => add(iso(t0), '<b>' + esc(d.who) + '</b> ' + esc(d.type) + ' — прострочено', 'dc ov'));   // внутрішній логіст: прострочене — на сьогодні
    docs.filter(d => !d.odd && d.left != null && d.left >= 0 && d.left < days).forEach(d => { const x = new Date(t0); x.setDate(x.getDate() + d.left); add(iso(x), '<b>' + esc(d.who) + '</b> ' + esc(d.type), d.left <= 15 ? 'dc bad' : d.left <= 30 ? 'dc' : 'dc far'); });   // та сама шкала, що в «Документах»
    (B && B.next || []).forEach(h => { const cc = h.cc || []; add(h.d, '<span title="' + esc(cc.join(' ')) + '">свято ' + esc(cc.slice(0, 3).join(' ')) + (cc.length > 3 ? ' +' + (cc.length - 3) : '') + '</span>', 'hol'); });
    (lhAbs || []).forEach(a => { const f = new Date(String(a['З']).slice(0, 10) + 'T00:00:00'), t = new Date(String(a['До'] || a['З']).slice(0, 10) + 'T00:00:00');
      for (let d = new Date(f); d <= t; d.setDate(d.getDate() + 1)) add(iso(d), esc(ABS_T[a['Тип']] || a['Тип']) + ' <b>' + esc(a['Авто ID'] || a['Водій (як записано)'] || '') + '</b>', /відпуст/.test(a['Тип']) ? 'vc' : 'rp'); });
    const today = iso(t0), cells = Array.from({ length: days }, (_, n) => { const d = new Date(start); d.setDate(d.getDate() + n); const k = iso(d), L = ev[k] || [];
      return '<div class="pm-d' + (k === today ? ' td' : '') + (k < today ? ' past' : '') + (d.getDay() === 0 || d.getDay() === 6 ? ' we' : '') + '"><span class="pm-n">' + d.getDate() + (d.getDate() === 1 || n === 0 ? ' ' + d.toLocaleDateString('uk-UA', { month: 'short' }) : '') + '</span>' +
        L.slice(0, 3).map(e => '<span class="pm-e ' + e.k + '">' + e.h + '</span>').join('') + (L.length > 3 ? '<span class="pm-more">ще ' + (L.length - 3) + '</span>' : '') + '</div>'; }).join('');
    const list = Object.keys(ev).filter(k => k >= today).sort().slice(0, 20).map(k => '<li><b>' + esc(dd(k)) + '</b> ' + ev[k].map(e => '<span class="pm-e ' + e.k + '">' + e.h + '</span>').join(' ') + '</li>').join('');
    return '<div class="pm-wd">' + ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'нд'].map(w => '<span>' + w + '</span>').join('') + '</div><div class="pm-g">' + cells + '</div>' +
      '<ul class="pm-list">' + (list || '<li class="muted">Подій із датою на місяць немає</li>') + '</ul>' +
      '<div class="p14-leg"><span><i class="dc"></i>документ спливає</span><span><i class="hol"></i>свято / заборона</span><span><i class="vc"></i>відпустка</span><span><i class="rp"></i>ремонт / техогляд</span><button type="button" class="linkbtn" data-labs>+ Відпустка або ремонт</button></div>' +
      (pk ? '' : '<p class="l4-note">Документи підвантажуються…</p>');
  }
  async function lhAbsAdd() {
    const trucks = (board && board.trucks || []).map(x => x.id), drv = [].concat(...(board && board.trucks || []).map(x => (x.drivers || []).map(d => [d.id, d.name])));
    const v = await askForm('Відпустка або ремонт', [
      { id: 't', label: 'Що', opts: [['відпустка', 'Відпустка водія'], ['ремонт', 'Ремонт машини'], ['техогляд', 'Техогляд']] },
      { id: 'a', label: 'Машина (для ремонту й техогляду)', opts: [['', '—']].concat(trucks.map(t => [t, t])) },
      { id: 'w', label: 'Водій (для відпустки)', opts: [['', '—']].concat(drv) },
      { id: 'f', label: 'З', type: 'date', req: true }, { id: 'u', label: 'До (якщо кілька днів)', type: 'date' }, { id: 'n', label: 'Примітка', ph: 'напр. СТО на Городоцькій' }], 'Зберегти');
    if (!v) return;
    if (v.t === 'відпустка' && !v.w) return toast('Оберіть водія для відпустки', 'err');
    if (v.t !== 'відпустка' && !v.a) return toast('Оберіть машину', 'err');
    const wn = (drv.find(d => String(d[0]) === String(v.w)) || [])[1] || '';
    busy(true); try { await api('save', { sheet: 'Відсутності', row: { 'Тип': v.t, 'Авто ID': v.a, 'Водій ID': v.w, 'Водій (як записано)': wn, 'З': v.f, 'До': v.u || v.f, 'Примітка': v.n } });
      lhAbs = null; lhDraw._ab = 0; toast('✔ Записано: ' + esc(ABS_T[v.t] || v.t) + ' ' + esc(v.a || wn) + ' з ' + esc(dd(v.f))); lhDraw(); } catch (e) { toast(esc(errT(e)), 'err'); } finally { busy(false); }
  }
  function lhBind() {
    $('lh').addEventListener('click', e => {
      const pg = e.target.closest('[data-lpg]'); if (pg) { lhPlanOpen[pg.dataset.lpg] = !lhPlanOpen[pg.dataset.lpg]; return lhDraw(); }
      const ckd = e.target.closest('[data-ckday]'); if (ckd) { const n = +ckd.dataset.ckday; lhPlanOpen.day = lhPlanOpen.day === n ? null : n; lhDraw(); const xx = document.getElementById('ckX'); if (xx) xx.scrollIntoView({ block: 'nearest' }); else { const b0 = document.querySelector('.ck-d[data-ckday="' + n + '"]'); if (b0) b0.focus({ preventScroll: true }); } return; }
      const ctd = e.target.closest('[data-cktd]'); if (ctd) { (lhPlanOpen.td = lhPlanOpen.td || {})[ctd.dataset.cktd] = 1; return lhDraw(); }
      const pmb = e.target.closest('[data-lpm]'); if (pmb) { store.set('lhPlanM', pmb.dataset.lpm); lhPlanOpen.day = null; return lhDraw(); }
      if (e.target.closest('[data-labs]')) return lhAbsAdd();
      const vd = e.target.closest('[data-lvd]'); if (vd) { const v = vd.dataset.lvd; store.set('lhVd', store.get('lhVd') === v && v !== '-1' ? '-1' : v); return lhDraw(); }
      const t = e.target.closest('[data-msel],[data-lgo],[data-hk]'); if (!t) return;
      if (t.dataset.msel) return boardTruck(t.dataset.msel);
      if (t.dataset.hk) { hKind = t.dataset.hk; store.set('hKind', hKind); return lhDraw(); }
      const g = t.dataset.lgo;
      if (g === 'cvTg') { store.set('lhCv', store.get('lhCv') === '1' ? '0' : '1'); lhDraw(); }
      else if (g === 'statsTg') { store.set('lhA', store.get('lhA') === '1' ? '0' : '1'); lhDraw(); }
      else if (g === 'bansTg') { store.set('lhBans', store.get('lhBans') === '1' ? '0' : '1'); lhDraw(); }
      else if (g === 'ref') logLoad(true);
      else if (g === 'board' || /^z-/.test(g)) openBoardF(g === 'z-free' ? 'free' : g === 'z-brd' ? 'all' : 'all');
      else if (g === 'new') tripForm(null, {});
      else if (g === 'park' || g === 'docs') navGo('docs');
      else if (g === 'q') openBoardF('all');
      else openBoardF(g);
    });
  }
  /* ── v52 · крок 3: віджети внизу на всю ширину (рішення 27.11): черги на виїзд, курс НБУ, RMPD ── */
  let nbuR = null, nbuTry = 0;
  function nbuFetch() { if (nbuR || Date.now() - nbuTry < 10 * 60000) return; nbuTry = Date.now();
    api('nbu').then(r => { if (r && r.rates) { nbuR = r.rates; if (mOn()) mDraw(); } }).catch(() => {}); }
  function mWgHtml(rows) {
    const T = board ? board.trucks.filter(kOk) : [];
    const card = (cls, h) => '<section class="card wg ' + cls + '">' + h + '</section>';
    const q = card('wg-q', echQueueHtml(T).replace('Черги зараз', 'Черги на виїзд'));
    const n = nbuR ? card('wg-nbu', '<h3 class="hw-h3">Курс НБУ <span class="ech-upd">' + esc(nbuR.date ? 'на ' + nbuR.date.slice(0, 5) : '') + (nbuR.src && nbuR.src !== 'НБУ' ? ' · з параметрів' : '') + '</span></h3><div class="wg-fx">' +
      ['EUR', 'PLN', 'USD'].filter(k => nbuR[k]).map(k => { const p = nbuR.prev && nbuR.prev[k], d = p ? Math.round((nbuR[k] - p) * 100) / 100 : null;
        return '<div><span>' + k + '</span><b class="tnum">' + Number(nbuR[k]).toLocaleString('uk-UA', { minimumFractionDigits: 2, maximumFractionDigits: 4 }) + '</b>' +
          (d ? '<i class="wg-d ' + (d > 0 ? 'up' : 'dn') + '">' + (d > 0 ? '↑ ' : '↓ ') + Math.abs(d).toLocaleString('uk-UA', { minimumFractionDigits: 2 }) + '</i>' : d === 0 ? '<i class="wg-d">без змін</i>' : '') + '</div>'; }).join('') + '</div>') : card('wg-nbu', '<h3 class="hw-h3">Курс НБУ</h3>' + hSk(3));
    const A = rows.filter(r => r.t && !r.t.order && r.k === 'i' && kOk(r.x)), c = s => A.filter(r => s.indexOf(r.t.rmpd || '') >= 0);
    const ok = c(['ok']), wt = c(['wait', 'ai']), wr = c(['warn']), no = A.filter(r => r.miss.some(m => m.key === 'rmpd' && /RMPD немає/.test(m.tx)));
    const todo = wr.map(r => [r, 'RMPD ≠ CMR', 'Звірити']).concat(no.map(r => [r, r.miss.find(m => m.key === 'rmpd' && /RMPD немає/.test(m.tx)).tx, 'Відкрити']));
    const rm = card('wg-rmpd', '<h3 class="hw-h3">RMPD <span class="ech-upd">активні міжнародні рейси</span></h3>' +
      '<div class="wg-n"><div><b>' + ok.length + '</b><span>перевірено</span></div><div class="' + (wt.length ? 'w' : '') + '"><b>' + wt.length + '</b><span>чекає перевірки</span></div><div class="' + (wr.length ? 'b' : '') + '"><b>' + wr.length + '</b><span>розбіжність з CMR</span></div></div>' +
      (todo.length ? '<ul class="wg-l">' + todo.slice(0, 4).map(o => '<li><span>' + mPlate(o[0].x.id) + ' ' + esc(o[1]) + '</span><button type="button" class="btn small" data-mrmpd="' + esc(o[0].x.id) + '">' + o[2] + '</button></li>').join('') + '</ul>' : '<p class="hcalm">' + svgI(ST_ICO.ok) + ' Дій з RMPD зараз немає</p>'));
    return q + rm + n;   // черги — ліворуч на всю висоту; праворуч RMPD і курс одне під одним (без порожніх карток)
  }
  function mTagsHtml() {
    const t = []; const kn = { intl: 'ЄС', dom: 'Україна' }[hKind];
    if (kn) t.push(['hk', kn]); if (mSort() !== 'prob') t.push(['sort', mSort() === 'stage' ? 'за етапом' : 'за знаком']); if (M.stage) t.push(['st', M_STN[M.stage] || '']); if (M.bf && BF[M.bf]) t.push(['bf', BF[M.bf][0]]);
    return t.map(x => '<button type="button" class="tag-x" data-mtag="' + x[0] + '" aria-label="Прибрати: ' + esc(x[1]) + '">' + esc(x[1]) + ' ×</button>').join('') + (mSort() === 'prob' ? '<span class="m51-ord">спершу термінові</span>' : '');
  }

  /* ── розгортки ── */
  var hwRaw = false;
  const hwBody = fn => { hwRaw = true; try { const o = fn(); return o && typeof o === 'object' ? o : { body: o || '', meta: '' }; } finally { hwRaw = false; } };
  function mRmpdDrop(T, noQ) {
    const cand = T.filter(x => x.status === 'trip' && x.trip && !x.trip.order && x.trip.rmpd && tKind(x) === 'i' && !(x.trip.st && M_AFTER.indexOf(x.trip.st.event) >= 0));   // v53.2: x.trip.rmpd ставить сервер лише там, де RMPD потрібен (через Польщу)
    const n = s => cand.filter(x => s.indexOf(x.trip.rmpd || '') >= 0).length;
    const rows = cand.map(mRow).filter(r => r.t && (r.t.rmpd === 'none' || r.t.rmpd === 'warn')).sort((a, b) => (b.nearB - a.nearB) || ((a.t.rmpd === 'none' ? 0 : 1) - (b.t.rmpd === 'none' ? 0 : 1)) || a.x.id.localeCompare(b.x.id));
    const bad = rows.some(r => r.t.rmpd === 'none' && r.nearB);
    const li = r => '<li><span class="who">' + mPlate(r.x.id) + '<span>' + esc(r.who || '—') + '</span></span><div><div class="t ' + (r.t.rmpd === 'none' && r.nearB ? 'b' : 'w') + '">' +
      (r.t.rmpd === 'warn' ? 'Розбіжність з CMR' : r.nearB ? 'Біля кордону без RMPD' : 'Не надіслано') + '</div><div class="s">' + esc([r.at, r.mvT, r.x.ech ? echShort(r.x.ech) : r.t.cross ? 'перехід ' + r.t.cross : ''].filter(Boolean).join(' · ')) + '</div></div>' +
      '<div class="acts"><button type="button" class="btn small" data-mrmpd="' + esc(r.x.id) + '">' + (r.t.rmpd === 'warn' ? 'Звірити' : 'Відкрити') + '</button></div></li>';
    // v53.2: праворуч — лише живі черги єЧерги (чекає / готуйтесь / викликано за добу); сервер старіше не віддає
    const Q = T.filter(x => x.ech && ['у черзі', 'готуйтесь', 'викликано'].indexOf(x.ech.state) >= 0).sort((a, b) => (b.ech.waited || 0) - (a.ech.waited || 0));
    const qs = e => e.state === 'у черзі' ? 'чекає ' + hrs(e.waited) + (e.typical ? ' <span class="s">зазвичай ' + hrs(e.typical.med) + '</span>' : '') : e.state === 'готуйтесь' ? '<b class="tw">готуйтесь</b>' + (e.eta ? ' ' + esc(e.eta) : '') : '<b>викликано</b> ' + esc(tm(e.call));
    const bp = Q.length ? '<table class="eqt"><tbody>' + Q.map(x => '<tr><td><button type="button" class="linkbtn" data-htruck="' + esc(x.id) + '">' + esc(x.id) + '</button></td><td>' + esc(x.ech.checkpoint || (x.trip && x.trip.cross) || '—') + '</td><td>' + qs(x.ech) + '</td></tr>').join('') + '</tbody></table>'
      : '<p class="muted small">Зараз у черзі єЧерги нікого немає.</p>';
    const body = '<div class="dcols"><div><div class="nums"><div><b>' + cand.length + '</b><span>потрібно</span></div><div class="' + (n(['none']) ? 'b' : '') + '"><b>' + n(['none']) + '</b><span>не надіслано</span></div>' +
      '<div><b>' + n(['wait', 'ai']) + '</b><span>на перевірці</span></div><div class="' + (n(['warn']) ? 'w' : '') + '"><b>' + n(['warn']) + '</b><span>розбіжність</span></div><div><b>' + n(['ok']) + '</b><span>звірено</span></div></div>' +
      (rows.length ? '<ul class="ilist">' + rows.map(li).join('') + '</ul>' : '<p class="hcalm">' + svgI(ST_ICO.ok) + ' Усі RMPD перед кордоном надіслано</p>') + '</div>' +
      (noQ ? '' : '<div><div class="dsub">У черзі єЧерги зараз</div>' + bp + '</div>') + '</div>';   // noQ: у «Кордоні» керівника черга вже є вгорі
    return { n: rows.length, lv: bad ? 'bad' : rows.length ? 'warn' : '', body, meta: 'міжнародні рейси через Польщу, ще до кордону: ' + cand.length,
      foot: '<span>«Відкрити» — картка рейсу з файлом RMPD. Кому нагадувати автоматично — ще не вирішено, тож поки нагадуйте водієві самі.</span>' };
  }
  function mQueueDrop() {
    const qu = (board && board.queue) || [], cq = canQueue(), T = board ? board.trucks : [];
    const fitOf = z => T.filter(x => x.status !== 'trip' && !x.next).map(mRow).find(r => r.fit && r.fit.id === z.id) || null;
    const card = z => { const f = fitOf(z);
      return '<div class="qc"><div class="top2"><span class="plate trl">' + esc(z.trailer || '?') + '</span><span class="' + (z.waitDays > 2 ? 'long' : '') + '">' + (z.waitDays ? 'чекає ' + z.waitDays + ' дн' : 'сьогодні') + '</span></div>' +
        '<p><b>' + tripText(z) + '</b><br><span class="muted">' + [z.load && 'завантажено ' + dd(z.load), z.client && esc(z.client), z.cargo && esc(z.cargo), z.adr && 'АДР', z.border && esc(z.border)].filter(Boolean).join(' · ') + '</span></p>' +
        '<div class="fit"><span class="l">Підходить</span>' + (f ? '<span class="row1">' + mPlate(f.x.id) + '<span>' + esc(f.who || '') + '</span></span>' + (cq ? '<button type="button" class="btn small" data-mqas="' + esc(z.id) + '" data-truck="' + esc(f.x.id) + '">Призначити</button>' : '<span></span>') +
          '<span class="muted" style="grid-column:1/-1">' + esc(f.at || '') + ' — те саме місто</span>' : '<span class="muted" style="grid-column:1/-1">вільної машини в цьому місті немає</span>') + '</div></div>'; };
    const long = qu.filter(z => (z.waitDays || 0) > 2);
    return { n: qu.length, lv: long.length ? 'warn' : '', meta: 'завантажені, чекають тягач · підказка — вільна машина в тому самому місті',
      body: qu.length ? '<div class="qgrid">' + qu.map(card).join('') + '</div>' : '<p class="hcalm">' + svgI(ST_ICO.ok) + ' Причепів у черзі немає</p>',
      foot: (cq ? '<button type="button" class="btn small" data-mqadd="1">+ Записати причіп</button>' : '') + (long.length ? '<span>Бурштинова крапка — причіп чекає довше 2 дн (' + esc(long.map(z => z.trailer).join(', ')) + ')</span>' : '') };
  }
  /** v53: документи ≤15 днів і прострочені (сервер — parkHot_ у home.logist / home.boss2) — машини, причепи, водії, дні за кордоном. */
  function docsHotHtml(L, more) {
    const lvC = { x: 'pk-x', r: 'pk-r' }, when = d => d.abroad ? 'лишилось ' + Math.max(d.left, 0) + ' з 90 днів' : d.odd || d.state === 'odd' ? 'перевірте дату' : d.left < 0 ? 'прострочено ' + (-d.left) + ' дн' : d.left === 0 ? 'сьогодні' : d.left + ' дн';
    return L.length ? '<ul class="ilist">' + L.map(d => '<li><span class="who">' + (d.kind === 'truck' ? mPlate(d.who) : '<b>' + esc(d.who) + '</b>') + '<span>' + (d.kind === 'driver' ? 'водій' : d.kind === 'trailer' ? 'причіп' : 'тягач') + '</span></span><div><div class="t">' + esc(d.type) + '</div><div class="s"><span class="pk-c ' + (d.odd || d.state === 'odd' ? 'pk-a' : lvC[d.lvl] || '') + '">' + esc(when(d)) + '</span></div></div>' +
      '<div class="acts"><button type="button" class="btn small" data-hgo="' + (d.kind === 'driver' ? 'drivers' : 'park') + '">Відкрити</button></div></li>').join('') + '</ul>' : '<p class="hcalm">' + svgI(ST_ICO.ok) + ' Документи — нічого не спливає за 15 днів</p>';
  }
  function mDocsDrop(T) {
    if (homeL && Array.isArray(homeL.docsHot)) {   // v53: одне джерело — те саме, що в «Парку» і «Водіях»
      const L = homeL.docsHot, stOf = d => d.state || (d.odd ? 'odd' : d.left < 0 ? 'over' : d.left <= 15 ? 'soon' : 'ok'), over = L.filter(d => !d.abroad && stOf(d) === 'over').length, soon = L.filter(d => !d.abroad && stOf(d) === 'soon').length, odd = L.filter(d => stOf(d) === 'odd').length;   // правило 1
      return { n: L.length, lv: over ? 'bad' : L.length ? 'warn' : '', meta: 'прострочено ' + over + ' · 15 днів і менше ' + soon + (odd ? ' · перевірте дату ' + odd : ''), body: docsHotHtml(L),
        foot: '<button type="button" class="link" data-hgo="park">Парк →</button> <button type="button" class="link" data-hgo="drivers">Водії →</button>' };
    }
    const l = []; T.forEach(x => x.problems.filter(p => p.k === 'doc' || p.k === 'tir').forEach(p => l.push({ x, p, lv: p.urgent && x.status === 'trip' ? 'b' : p.urgent || /простроч/.test(p.t) ? 'w' : '' })));
    l.sort((a, b) => (a.lv === 'b' ? 0 : a.lv === 'w' ? 1 : 2) - (b.lv === 'b' ? 0 : b.lv === 'w' ? 1 : 2));
    const over = l.filter(o => /простроч/.test(o.p.t)).length, wr = !me.viewAs;
    return { n: l.length, lv: l.some(o => o.lv === 'b') ? 'bad' : l.some(o => o.lv) ? 'warn' : '', meta: 'прострочено ' + over + ' · спливає за 30 дн ' + (l.length - over) + ' · червоне — машина в рейсі',
      body: l.length ? '<ul class="ilist">' + l.map(o => '<li><span class="who">' + mPlate(o.x.id) + '<span>' + esc(o.x.drivers.map(d => d.name).join(', ') || '—') + '</span></span><div><div class="t ' + o.lv + '">' + esc(String(o.p.t).split(' — ')[0]) + '</div><div class="s">' + esc(String(o.p.t).split(' — ').slice(1).join(' — ')) + (o.p.old ? ' · давно, машина ' + (o.x.status === 'trip' ? 'в рейсі' : 'на базі') : '') + '</div></div>' +
        '<div class="acts"><button type="button" class="btn small" data-hgo="docs">' + (wr ? 'Оновити' : 'Відкрити') + '</button></div></li>').join('') + '</ul>' : '<p class="hcalm">' + svgI(ST_ICO.ok) + ' Документи — без зауважень на 30 днів</p>',
      foot: '<button type="button" class="link" data-hgo="docs">Усі документи →</button>' };
  }
  function mDrops() {
    const T = board ? board.trucks.filter(kOk) : [], D = [];
    const sk = { n: '', lv: '', body: hSk(3), meta: '' };
    D.push(Object.assign({ id: 'rmpd', t: 'RMPD', ttl: 'RMPD перед кордоном' }, board ? mRmpdDrop(T) : sk));
    if (board) { const Q = T.map(mRow).filter(r => r.t && r.t.qh && r.t.qh.lvl).sort((a, b) => (b.t.qh.lvl === 'bad') - (a.t.qh.lvl === 'bad'));
      D.push({ id: 'expq', t: 'Експорт: черга', ttl: 'Черга на експорт — коли реєструвати', n: Q.length, lv: Q.some(r => r.t.qh.lvl === 'bad') ? 'bad' : Q.length ? 'warn' : '',
        meta: 'черга зараз і як росте — проти дня виїзду', body: Q.length ? '<ul class="wg-l">' + Q.map(r => '<li><span>' + mPlate(r.x.id) + ' ' + esc(r.t.qh.line) + ' · <b class="' + (r.t.qh.lvl === 'bad' ? 'tb' : 'tw') + '">' + esc(r.t.qh.text) + '</b></span><button type="button" class="btn small" data-msel="' + esc(r.x.id) + '">Відкрити</button></li>').join('') + '</ul>' : '<p class="hcalm">' + svgI(ST_ICO.ok) + ' Реєструвати зараз нікого не треба</p>' }); }
    const a = hwBody(hwAct), an = +(String(a.meta || '').match(/\d+/) || [0])[0];
    D.push({ id: 'act', t: 'Потрібна дія', ttl: 'Потрібна дія', n: board ? an : '', lv: /p-bad/.test(a.body) ? 'bad' : an ? 'warn' : '', body: a.body, meta: 'усе, що зручно зробити пакетом; окремі машини вже стоять першими у списку' });
    D.push(Object.assign({ id: 'trl', t: 'Причепи в черзі', ttl: 'Причепи в черзі' }, board ? mQueueDrop() : sk));
    const f = hwBody(hwFree);
    D.push({ id: 'free', t: 'Звільняються', ttl: 'Звільняються за 72 год', n: board ? +(String(f.meta || '').match(/\d+/) || [0])[0] : '', lv: /fr-it (bad|warn)/.test(f.body) ? 'warn' : '', body: f.body, meta: f.meta && /\d/.test(f.meta) ? f.meta : '' });
    D.push(Object.assign({ id: 'docs', t: 'Документи й TIR', ttl: 'Документи й TIR' }, board ? mDocsDrop(T) : sk));
    const u = hwBody(hwUtil), w = hwBody(hwWeek), cl = hwBody(hwCal);
    D.push({ id: 'stats', t: 'Показники', ttl: 'Показники парку', n: '', lv: '', quiet: true, meta: '',
      body: '<h3 class="drop-sub">Завантаженість</h3>' + u.body + '<h3 class="drop-sub">' + (homeL && homeL.dow <= 2 ? 'Минулий тиждень у цифрах' : 'Тиждень у цифрах') + '</h3>' + w.body + '<h3 class="drop-sub">Календар парку</h3>' + cl.body });
    // v52 (принцип 5): розгортка з нулем мовчить, крім відкритої зараз
    D.forEach(d => { if (d.id === 'trl' && !d.n && canQueue()) { d.n = ''; d.quiet = true; } });   // причепів 0 — тиха кнопка без нуля: звідси записують новий причіп
    return D.filter(d => !(d.n === 0 || d.n === '0') || d.id === mDropId);
  }
  function mChipsHtml(D) {
    return D.map(d => '<button type="button" class="dchip' + (d.lv === 'bad' ? ' bad' : '') + (d.quiet ? ' quiet' : '') + '" data-mdrop="' + d.id + '" aria-expanded="' + (mDropId === d.id) + '" aria-controls="m51Drop"' +
      ' aria-label="' + esc(d.ttl + (d.n !== '' && d.n != null ? ': ' + d.n + (d.u || '') : '') + (d.lv === 'bad' ? ' — потрібна дія' : d.lv === 'warn' ? ' — варто глянути' : '')) + '">' +
      (d.lv ? '<i class="sig" aria-hidden="true"></i>' : '') + esc(d.t) + (d.n !== '' && d.n != null ? ' <span class="n">' + esc(d.n) + (d.u ? '<small>' + esc(d.u) + '</small>' : '') + '</span>' : '') + '</button>').join('');
  }
  function mDropDraw(D) {
    const dp = $('m51Drop'); if (!dp) return;
    const d = mDropId ? (D || mDrops()).find(x => x.id === mDropId) : null;
    document.querySelectorAll('#m51Chips .dchip').forEach(c => c.setAttribute('aria-expanded', String(!!d && c.dataset.mdrop === d.id)));
    if (!d) { dp.hidden = true; dp.innerHTML = ''; document.body.classList.remove('m51-drop-on'); return; }
    dp.innerHTML = '<div class="drop-h"><h2 id="m51DropT">' + esc(d.ttl) + '</h2>' + (d.meta ? '<span class="meta">' + d.meta + '</span>' : '') + '<button type="button" class="bp-x m51-dx" aria-label="Закрити (Esc)">' + svgI(BP_ICO.x) + '</button></div>' +
      '<div class="drop-b">' + d.body + '</div>' + (d.foot ? '<div class="drop-f">' + d.foot + '</div>' : '');
    dp.setAttribute('aria-labelledby', 'm51DropT'); dp.hidden = false; document.body.classList.add('m51-drop-on');
  }
  function mDropOpen(id, focus) {
    mDropId = id || ''; mDropDraw();
    if (mDropId && focus) { const h = $('m51Drop').querySelector('.drop-b button, .drop-b a, .m51-dx'); if (h) h.focus({ preventScroll: true }); }
  }
  function m51Close() { if (mDropId) { mDropId = ''; mDropDraw(); } }

  /* ── праворуч без вибору: «Парк зараз» (варіант Б) ── */
  function mSumHtml(rows) {
    const T = rows.filter(r => kOk(r.x)), nBad = T.filter(r => r.lvl === 'bad').length, nTrip = T.filter(r => r.t).length, nFree = T.filter(r => r.k === 'free' && !r.t).length, nIdle = T.filter(r => r.k === 'idle' && !r.t).length;
    // v56: «Що зробити зараз» — лише Термінове й Звернути увагу з рядків (та сама класифікація), спершу Термінове
    const first = [];
    ['bad', 'warn'].forEach(lv => T.forEach(r => r.miss.filter(m => m.lv === lv).forEach(m => first.push([r.x.id + ' · ' + m.tx, r.route, m.act, 'data-msel="' + esc(r.x.id) + '"', lv]))));
    // найближчі події сьогодні / завтра: виклик єЧерги, розвантаження, завантаження наступного рейсу
    const today = isoDay(new Date()), tmr = isoDay(new Date(Date.now() + 864e5)), ev = [];
    T.forEach(r => { const x = r.x;
      if (x.ech && x.ech.call) { const d = isoDay(new Date(x.ech.call)); if (d === today || d === tmr) ev.push([d, hhmm(x.ech.call), x.id, 'єЧерга ' + ((x.ech.checkpoint || (r.t && r.t.cross)) || '') + (r.t && r.t.rmpd === 'none' ? ' · без RMPD' : ''), r.t && r.t.rmpd === 'none']); }
      if (r.t && (r.t.unload === today || r.t.unload === tmr)) ev.push([r.t.unload, 'день', x.id, 'розвант. ' + (r.t.to || '?') + (x.next ? '' : ' · далі немає'), false]);
      if (r.t && (r.t.load === today || r.t.load === tmr) && r.st === 'load') ev.push([r.t.load, 'день', x.id, 'завант. ' + (r.t.from || '?'), false]);
      if (x.next && (x.next.load === today || x.next.load === tmr)) ev.push([x.next.load, 'день', x.id, (x.next.from || '?') + ' → ' + (x.next.to || '?'), false]); });
    ev.sort((a, b) => a[0].localeCompare(b[0]) || (a[1] === 'день') - (b[1] === 'день') || a[1].localeCompare(b[1]));
    const evH = d => { const l = ev.filter(e => e[0] === d).slice(0, 6); return l.length ? '<li class="day">' + (d === today ? 'Сьогодні' : 'Завтра, ' + dd(d)) + '</li>' + l.map(e => '<li><span class="tm">' + esc(e[1]) + '</span><button type="button" class="linkbtn" data-msel="' + esc(e[2]) + '">' + mPlate(e[2]) + '</button><span class="tx' + (e[4] ? ' b' : '') + '">' + esc(e[3]) + '</span></li>').join('') : ''; };
    const now = new Date();
    return '<section class="bp-sec"><div class="bp-ttl"><h2 id="m51SumT">Парк зараз</h2><span class="bp-cap">' + DOWS[now.getDay()] + ' ' + dd(isoDay(now)) + ' · ' + hhmm(now.toISOString()) + '</span></div>' +
      '<div class="sum4"><div class="' + (nBad ? 'b' : '') + '"><b>' + nBad + '</b><span>потребують дії</span></div><div><b>' + nTrip + '</b><span>у рейсі</span></div><div><b>' + nFree + '</b><span>вільні</span></div><div class="' + (nIdle ? 'w' : '') + '"><b>' + nIdle + '</b><span>простій</span></div></div></section>' +
      '<section class="bp-sec"><h3>Що зробити зараз</h3>' + (first.length ? '<ol class="first">' + first.slice(0, 5).map(f => '<li class="f-' + f[4] + '"><span>' + (f[4] === 'bad' ? '<i class="sgx" aria-label="Термінове">!</i>' : '') + esc(f[0]) + '<span class="s">' + esc(f[1]) + '</span></span><button type="button" class="btn small" ' + f[3] + '>' + esc(f[2]) + '</button></li>').join('') + '</ol>' + (first.length > 5 ? '<p class="muted small">Ще ' + (first.length - 5) + ' — у рядках дошки</p>' : '') : '<p class="hcalm">' + svgI(ST_ICO.ok) + ' Термінового немає</p>') + '</section>' +
      '<section class="bp-sec"><h3>Найближчі події по парку</h3>' + (ev.length ? '<ul class="agenda">' + evH(today) + evH(tmr) + '</ul>' : '<p class="muted small">На сьогодні й завтра подій за датами немає.</p>') + '</section>' +
      '<section class="bp-sec"><p class="hint5">' + svgI(BP_ICO.clock).replace('class="ico"', 'class="ico" aria-hidden="true"') + '<span>Клік по машині — тут її рейс. <kbd>↑</kbd> <kbd>↓</kbd> — по списку, <kbd>/</kbd> — пошук.</span></p></section>';
  }

  /* ── малювання ── */
  function m51Side() { const box = $('m51'); if (!box) return; const open = !$('bPanel').hidden && $('bPanel').parentNode === $('m51Side');
    box.classList.toggle('side-off', !open); if ($('m51Sum')) { $('m51Sum').hidden = true; $('m51Sum').innerHTML = ''; } }
  let mRows = [];
  function mDraw() {
    const box = $('m51'); if (!box) return;
    hPhoneWas = hPhone();
    const ae = document.activeElement, fk = ae && box.contains(ae) ? (ae.dataset.mid ? '[data-mid="' + ae.dataset.mid + '"]' : ae.dataset.mdrop ? '[data-mdrop="' + ae.dataset.mdrop + '"]' : ae.dataset.mst ? '[data-mst="' + ae.dataset.mst + '"]' : '') : '';
    mRows = board ? board.trucks.map(mRow) : [];
    const D = mDrops();
    $('m51Chips').innerHTML = mChipsHtml(D);
    if (mDropId) mDropDraw(D);
    const vis = mVisible(mRows), all = mRows.filter(r => kOk(r.x));
    $('m51Flow').innerHTML = board ? mFlowHtml(mRows) : '';
    if (board) { const P = mPlanHtml(mVisible(mRows)); $('m51PlanSum').innerHTML = P.sum; $('m51PlanB').innerHTML = P.body; $('m51Plan').hidden = false; } else $('m51Plan').hidden = true;
    $('m51Tags').innerHTML = mTagsHtml();
    if (board) { $('m51Wg').innerHTML = mWgHtml(mRows); nbuFetch(); }
    $('m51List').innerHTML = board ? mListHtml(mRows) : (homeLErr && !board ? '<p class="msg">' + esc(homeLErr) + '</p>' : hSk(6));
    $('m51Cnt').textContent = board ? (vis.length === all.length ? all.length + ' ' + plural(all.length, 'машина', 'машини', 'машин') : vis.length + ' з ' + all.length) : '';
    const now = new Date();
    $('m51Sub').innerHTML = esc(now.toLocaleDateString('uk-UA', { weekday: 'long', day: 'numeric', month: 'long' })) + (board ? ' · ' + all.length + ' ' + plural(all.length, 'машина', 'машини', 'машин') + ' · ' + all.filter(r => r.t).length + ' у рейсі' : '') + ' · <span id="hAgo">' + esc(hAgo()) + '</span>' + (board && board.pos && board.pos.at ? ', GPS ' + esc(hhmm(board.pos.at)) : '');
    document.querySelectorAll('#m51 [data-msort]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.msort === mSort())));
    document.querySelectorAll('#m51 [data-hk]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.hk === hKind)));
    { const n = (hKind !== 'all' ? 1 : 0) + (mSort() !== 'prob' ? 1 : 0) + (M.stage ? 1 : 0); $('m51Flt').innerHTML = 'Фільтр' + (n ? ' <small>' + n + '</small>' : ''); }
    $('m51Mine').setAttribute('aria-pressed', String(mMine())); $('m51Mine').hidden = !lgMany();
    m51Side();   // v52: «Парк зараз» прибрано (рішення 27.11) — праворуч лише рейс вибраної машини, без вибору список на всю ширину
    if (fk) { const f = box.querySelector(fk); if (f) f.focus({ preventScroll: true }); }
  }
  /** Каркас головної логіста — один раз на показ; далі mDraw лише перемальовує частини (панель машини не скидається). */
  function mSkel() {
    return '<div id="m51" class="m51">' +
      '<div class="m51-hd"><span class="m51-meta"><span class="m51-sub" id="m51Sub"></span><button type="button" class="m51-ref" id="m51Ref" title="Оновити зараз" aria-label="Оновити дані">↻</button></span><span class="m51-acts">' +
        (canTrip() && !me.viewAs ? '<button type="button" class="primary small" id="m51New">+ Новий рейс</button>' : '') + '</span></div>' +
      '<div class="m51-drops"><div class="dbar" id="m51Chips" role="toolbar" aria-label="Розгортки: RMPD, справи, причепи, документи, показники"></div><div class="drop" id="m51Drop" role="region" hidden></div></div>' +
      '<div class="m51-work"><div class="m51-l">' +
        '<div class="lbar"><label class="m51-q"><span class="sr">Знайти машину</span><input id="m51Q" type="search" placeholder="Знак, водій, місто" autocomplete="off" enterkeyhint="search"><kbd aria-hidden="true">/</kbd></label>' +
          '<button type="button" class="btn small m51-flt" id="m51Flt" aria-expanded="false" aria-controls="m51FltP">Фільтр</button><span class="m51-tags" id="m51Tags"></span>' +   // v52 (принцип 2): на виду пошук і один «Фільтр»
          '<button type="button" class="btn small m51-mine" id="m51Mine" aria-pressed="false" hidden title="Машини, чий рейс ви ведете, і закріплені за вами">Мої машини</button>' +
          '<span class="m51-cnt" id="m51Cnt" role="status"></span></div>' +
        '<div class="m51-fltp card" id="m51FltP" hidden><div class="fg"><span class="fl">Порядок</span><div class="seg" role="group" aria-label="Порядок">' + [['prob', 'Спершу дія'], ['stage', 'За етапом'], ['plate', 'За знаком']].map(s => '<button type="button" data-msort="' + s[0] + '" aria-pressed="false">' + s[1] + '</button>').join('') + '</div></div>' +
          '<div class="fg"><span class="fl">Які рейси</span><div class="seg" role="group" aria-label="Які рейси">' + [['all', 'Усі'], ['intl', 'ЄС'], ['dom', 'Україна']].map(k => '<button type="button" data-hk="' + k[0] + '" aria-pressed="false">' + k[1] + '</button>').join('') + '</div></div>' +
          '<p class="muted small">Етап — кнопками над «Планом роботи».</p></div>' +
        '<div class="m51-list" id="m51List" role="list" aria-label="Статуси машин"></div>' +
        '<section class="card m51-plan" id="m51Plan" aria-labelledby="m51PlanT"><div class="pl-h"><h2 id="m51PlanT">План роботи · 14 днів</h2><span class="pl-sum" id="m51PlanSum"></span></div>' +
          '<div class="flow" id="m51Flow" role="group" aria-label="Етапи зараз: клік — показати лише цей етап"></div><div id="m51PlanB"></div></section>' +
      '</div><aside class="m51-side" id="m51Side" aria-label="Вибрана машина або парк зараз"><div class="card m51-sum" id="m51Sum" aria-labelledby="m51SumT"></div></aside></div>' +
      '<div class="m51-wg" id="m51Wg" aria-label="Довідкове: черги, курс, RMPD"></div></div>';
  }
  /** Панель рейсу (bPanelOpen) живе на дошці; на головній логіста її вузол переїжджає в праву колонку. */
  function bpRescue() { const p = $('bPanel'), w = document.querySelector('#board .bwork'); if (p && w && p.parentNode !== w) { p.hidden = true; p.innerHTML = ''; w.appendChild(p); document.body.classList.remove('bpanel-on', 'bpanel-full'); bPanelX = null; } }
  function mSelect(id, from) {
    const x = board && board.trucks.find(y => y.id === id); if (!x) return;
    m51Close(); bPanelOpen(x, from || document.querySelector('#m51List [data-mid="' + id + '"]'));
  }
  function mMove(d) {
    const ids = [...document.querySelectorAll('#m51List [data-mid]')].map(r => r.dataset.mid); if (!ids.length) return;
    const i = bPanelX && !$('bPanel').hidden ? ids.indexOf(bPanelX.id) : -1, id = ids[Math.max(0, Math.min(ids.length - 1, i < 0 ? 0 : i + d))];
    mSelect(id); const r = document.querySelector('#m51List [data-mid="' + id + '"]'); if (r) { r.focus({ preventScroll: true }); r.scrollIntoView({ block: 'nearest' }); }
  }
  function mBind() {
    const box = $('m51');
    $('m51Q').value = M.q;
    $('m51Q').addEventListener('input', () => { M.q = $('m51Q').value; mDraw(); const v = mVisible(mRows); if (v.length === 1 && M.q.trim().length >= 3 && bWide()) mSelect(v[0].x.id, $('m51Q')); });
    $('m51Q').addEventListener('keydown', e => { if (e.key === 'Escape' && $('m51Q').value && !mDropId) { e.preventDefault(); e.stopPropagation(); $('m51Q').value = ''; M.q = ''; mDraw(); } });
    $('m51Ref').onclick = () => logLoad(true);
    if ($('m51New')) $('m51New').onclick = () => tripForm(null, {});
    box.addEventListener('click', e => {
      const c = e.target.closest('[data-mdrop]'); if (c) { mDropOpen(mDropId === c.dataset.mdrop && c.closest('#m51Chips') ? '' : c.dataset.mdrop, !c.closest('#m51Chips')); return; }
      if (e.target.closest('.m51-dx')) { const id = mDropId; m51Close(); const ch = document.querySelector('#m51Chips [data-mdrop="' + id + '"]'); if (ch) ch.focus(); return; }
      const so = e.target.closest('[data-msort]'); if (so) { mSet('sort', so.dataset.msort); mDraw(); return; }
      const hk = e.target.closest('#m51 [data-hk]'); if (hk) { hKind = hk.dataset.hk; store.set('hKind', hKind); mDraw(); return; }
      if (e.target.closest('#m51More')) { const on = !box.classList.contains('kind-on'); box.classList.toggle('kind-on', on); $('m51More').setAttribute('aria-expanded', String(on)); if (on) { const b = box.querySelector('#m51Kind [aria-pressed="true"]') || box.querySelector('#m51Kind button'); if (b) b.focus(); } return; }
      if (e.target.closest('#m51Flt')) { const p = $('m51FltP'), on = p.hidden; p.hidden = !on; $('m51Flt').setAttribute('aria-expanded', String(on)); if (on) { const b = p.querySelector('[aria-pressed="true"]'); if (b) b.focus(); } return; }
      const tg = e.target.closest('[data-mtag]'); if (tg) { const k = tg.dataset.mtag; if (k === 'hk') { hKind = 'all'; store.set('hKind', 'all'); } else if (k === 'sort') mSet('sort', 'prob'); else if (k === 'bf') M.bf = ''; else M.stage = ''; mDraw(); return; }
      if (e.target.closest('#m51Mine')) { mSet('mine', mMine() ? '0' : '1'); mDraw(); return; }
      const fs = e.target.closest('[data-mst]'); if (fs) { M.stage = M.stage === fs.dataset.mst ? '' : fs.dataset.mst; mDraw(); return; }
      const rm = e.target.closest('[data-mrmpd]'); if (rm) { const x = board.trucks.find(y => y.id === rm.dataset.mrmpd); m51Close(); if (x && x.trip) openTrip(x.trip.id, 'home'); return; }
      const qs = e.target.closest('[data-mqas]'); if (qs) { const z = ((board && board.queue) || []).find(q => q.id === qs.dataset.mqas); m51Close(); queueAssign(z, qs.dataset.truck); return; }
      if (e.target.closest('[data-mqadd]')) { m51Close(); queueAddOpen(); return; }
      const qa = e.target.closest('[data-mqa]'); if (qa) { const r = mRows.find(y => y.x.id === qa.dataset.mqa); if (r && r.miss[0] && r.miss[0].key === 'rmpd' && r.t) openTrip(r.t.id, 'home'); else mSelect(qa.dataset.mqa); return; }
      const ms = e.target.closest('[data-msel]'); if (ms) { mSelect(ms.dataset.msel, ms); return; }
      const r = e.target.closest('[data-mid]'); if (r && !(bPanelX && bPanelX.id === r.dataset.mid && !$('bPanel').hidden)) mSelect(r.dataset.mid, r);
    });
    box.addEventListener('keydown', e => { const r = e.target.closest('[data-mid]'); if (r && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); mSelect(r.dataset.mid, r); } });
  }
  // Esc / «/» / ↑↓ і клік поза розгорткою — раніше за загальні обробники (пошук у шапці, панель рейсу)
  document.addEventListener('keydown', e => {
    if (!mOn() || document.querySelector('.ask-wrap')) return;
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable;
    if (e.key === 'Escape' && mDropId) { e.preventDefault(); e.stopImmediatePropagation(); const id = mDropId; m51Close(); const ch = document.querySelector('#m51Chips [data-mdrop="' + id + '"]'); if (ch) ch.focus(); return; }
    if (e.key === '/' && !typing && !e.ctrlKey && !e.metaKey && !(bPanelX && !$('bPanel').hidden && !bWide())) { e.preventDefault(); e.stopImmediatePropagation(); $('m51Q').focus(); $('m51Q').select(); return; }
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !typing && !e.altKey && !mDropId && bWide() && !(e.target.closest && e.target.closest('#bPanel, #nav, #navRail, .dbar, .flow, .seg'))) { e.preventDefault(); mMove(e.key === 'ArrowDown' ? 1 : -1); }
  }, true);
  document.addEventListener('click', e => {
    if (!mDropId || !mOn() || document.querySelector('.ask-wrap')) return;
    if (e.target.closest('#m51Drop, #m51Chips')) return;
    m51Close();   // v51.1: клік поза розгорткою закриває її і далі робить своє (меню, машина, кнопка) — з першого разу
  }, true);
  /* «Закріпити за мною / Відкріпити» (панель машини): логіст — за собою, керівник / адмін — за будь-ким; у «Подивитися як…» кнопок немає */
  const mLgCan = () => !!me && !me.viewAs && LKA.indexOf(me.role) >= 0;
  function bpLgHtml(x) {
    const pin = x.logist || '', lead = x.lead || '', boss = KA.indexOf(me.role) >= 0, mine = pin && pin === me.name;
    const txt = pin ? 'Закріплено за <b>' + esc(pin) + '</b>' + (mine ? ' (ви)' : '') : 'Не закріплено';
    const by = lead && lead !== pin ? '<span class="muted"> · рейс веде ' + esc(lead) + (lead === me.name ? ' (ви)' : '') + '</span>' : '';
    let b = '';
    if (mLgCan()) {
      if (boss) b = '<button type="button" class="linkbtn" data-bplg="pick">' + (pin ? 'Змінити' : 'Закріпити за…') + '</button>' + (pin ? ' · <button type="button" class="linkbtn" data-bplg="">Відкріпити</button>' : '');
      else if (mine) b = '<button type="button" class="linkbtn" data-bplg="">Відкріпити</button>';
      else if (!pin) b = '<button type="button" class="btn small" data-bplg="me">Закріпити за мною</button>';
    }
    return '<span class="bp-lgt">' + txt + by + '</span>' + (b ? '<span class="bp-lgb">' + b + '</span>' : '');
  }
  function pickLogist(x) {
    return new Promise(res => {
      const names = ((board && board.logists) || []).slice(); if (me.role === 'логіст' && names.indexOf(me.name) < 0) names.unshift(me.name);
      const w = document.createElement('div'); w.className = 'ask-wrap';
      w.innerHTML = '<div class="ask" role="dialog" aria-modal="true" aria-labelledby="plgT"><h2 id="plgT">Закріпити ' + esc(x.id) + ' за логістом</h2><p class="muted small">Машина з\'явиться в нього у «Мої машини».</p>' +
        (names.length ? '<div class="plg-l">' + names.map(n => '<button type="button" class="btn" data-plg="' + esc(n) + '"' + (n === x.logist ? ' aria-current="true"' : '') + '>' + esc(n) + '</button>').join('') + '</div>' : '') +
        '<label for="plgIn">Інше ім\'я</label><input id="plgIn" maxlength="60" placeholder="як у «Користувачах», напр. Олена К."><div class="ask-btns"><button class="btn" data-a="0">Скасувати</button><button class="primary" data-a="1">Закріпити</button></div></div>';
      const done = v => { w.remove(); res(v); };
      w.onclick = e => { const p = e.target.closest('[data-plg]'); if (p) return done(p.dataset.plg); const b = e.target.closest('[data-a]'); if (b) done(b.dataset.a === '1' ? w.querySelector('#plgIn').value.trim() || null : null); else if (e.target === w) done(null); };
      w.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); done(null); } if (e.key === 'Enter' && e.target.id === 'plgIn') { e.preventDefault(); done(e.target.value.trim() || null); } });
      dlgOpener = document.activeElement; document.body.appendChild(w); (w.querySelector('[data-plg]') || w.querySelector('#plgIn')).focus();
    });
  }
  /** v56.6 (власниця 28.11): машина тримає місце в єЧерзі для іншої — реєструють за декларацією, тож тягач потім міняють. */
  function bpHoldHtml(x) {
    const lg = !!me && TLOG_R.indexOf(me.role) >= 0 && !me.viewAs, li = (t, b) => '<li class="bp-hold"><span class="bp-m" aria-hidden="true">⇄</span><span>' + t + '</span>' + (b || '') + '</li>';
    if (x.holdFor) return li('Тримає чергу для <b>' + esc(x.holdFor) + '</b> — RMPD і чергу перевіряємо в ' + esc(x.holdFor), lg ? '<button type="button" class="linkbtn" data-hold="">Зняти</button>' : '');
    if (x.heldBy) return li('Чергу для цієї машини тримає <b>' + esc(x.heldBy.by) + '</b>' + (x.heldBy.ech && x.heldBy.ech.queue ? ' (№' + esc(x.heldBy.ech.queue) + ')' : '') + ' — замініть тягач в єЧерзі до виклику');
    if (!lg || !x.ech || !x.ech.queue || !board) return '';
    return li('Ця черга — для іншої машини?', '<select class="bp-sel" data-holdsel aria-label="Тримає чергу для"><option value="">тримає чергу для…</option>' + board.trucks.filter(z => z.id !== x.id).map(z => '<option>' + esc(z.id) + '</option>').join('') + '</select>');
  }
  const TLOG_R = ['адмін', 'керівник', 'логіст'];
  async function bpHoldSet(x, forId) {
    if (!forId && !await ask('Зняти позначку?', x.id + ' знову вважатиметься машиною, що сама стоїть у черзі.', 'Зняти')) return;
    busy(true);
    try { await api('truck.hold', { truck: x.id, for: forId, opId: 'TH-' + newId().slice(0, 16) });
      toast(forId ? '✔ ' + esc(x.id) + ' тримає чергу для ' + esc(forId) : '✔ Позначку знято'); if (mOn()) logLoad(true); else openBoard(true); }
    catch (e) { toast(esc(errT(e)), 'err'); } finally { busy(false); }
  }
  async function bpLgSet(x, how) {
    let name = how === 'me' ? me.name : how === 'pick' ? await pickLogist(x) : '';
    if (name == null) return;
    if (!name && how === '' && !await ask('Відкріпити ' + x.id + '?', 'Машина зникне з «Мої машини» у ' + (x.logist || 'логіста') + ' (якщо він не веде її рейс).', 'Відкріпити')) return;
    busy(true);
    try { const r = await api('truck.logist', { truck: x.id, logist: name, opId: 'TL-' + newId().slice(0, 16) });
      x.logist = r.logist || ''; const y = board && board.trucks.find(z => z.id === x.id); if (y) y.logist = x.logist;
      if (board && x.logist && (board.logists = board.logists || []).indexOf(x.logist) < 0) board.logists.push(x.logist);
      try { store.set('boardCache', JSON.stringify({ login: me.login, b: board, at: boardAt })); } catch (e) {}
      toast(x.logist ? '✔ ' + esc(x.id) + ' закріплено за ' + esc(x.logist) + '.' : '✔ ' + esc(x.id) + ' відкріплено.');
      const lg = $('bpLg'); if (lg) lg.innerHTML = bpLgHtml(x); if (mOn()) mDraw(); else if (!$('board').hidden) renderBoard();
      const f = $('bpLg') && $('bpLg').querySelector('button'); if (f) f.focus(); }
    catch (e) { toast(esc(errT(e)), 'err'); } finally { busy(false); }
  }

  /* ── v58.12 · «Виїзди» бухгалтера (власниця 04.12): маршрутний лист і наказ на відрядження. Дані — trv.list (Trv.gs); правки — trv.save. ── */
  let trv = null, trvCur = null, trvView = 'fuel', trvTab = 'todo';
  const tvD = iso => iso ? iso.slice(8, 10) + '.' + iso.slice(5, 7) : '', tvDY = iso => iso ? tvD(iso) + '.' + iso.slice(0, 4) : '', tvYY = iso => iso ? tvD(iso) + '.' + iso.slice(2, 4) : '';
  const tvF2 = v => (Math.round(v * 100) / 100).toLocaleString('uk-UA', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), tvI = v => Number(v).toLocaleString('uk-UA');
  const tvDays = (a, b) => Math.round((new Date(b + 'T12:00:00Z') - new Date(a + 'T12:00:00Z')) / 864e5) + 1;
  const tvMON = ['січня', 'лютого', 'березня', 'квітня', 'травня', 'червня', 'липня', 'серпня', 'вересня', 'жовтня', 'листопада', 'грудня'];
  const tvLong = iso => iso.slice(8, 10) + ' ' + tvMON[+iso.slice(5, 7) - 1] + ' ' + iso.slice(0, 4) + ' року';
  const tvM = v => String(v || '').replace(/(^|[\s(])м\.(?=\S)/g, '$1м. ');   // «м.Мостиська» з даних → «м. Мостиська» (лише показ)
  const tvPl = n => { const a = n % 10, b = n % 100; return a === 1 && b !== 11 ? 'день' : a >= 2 && a <= 4 && (b < 12 || b > 14) ? 'дні' : 'днів'; };
  const tvKm = l => { const v = Number(String(l.km == null ? '' : l.km).replace(/\s/g, '').replace(',', '.')); return String(l.km == null ? '' : l.km).trim() === '' || !isFinite(v) ? null : v; };
  /** Списання: переїзди накопичуються й ідуть в акт наступного рейсу; повернення на базу — окремо. */
  function tvCalc(L, norm) { let carry = 0; L.forEach(l => { const km = tvKm(l) || 0; l._fu = km * norm; l._off = null; if (l.rel) carry += km; else { l._off = (carry + km) * norm; carry = 0; } }); return carry; }
  function tvAbroad(e, L) { let n = 0, out = (e.splitFrom || (e.start && String(e.start).toLowerCase() !== String(trv.cfg.base).toLowerCase())) && L.length && !L.some(l => l.x === 'out' && l.bd && l.bd <= (L.find(m => m.x === 'in') || {}).bd) ? e.from : null; L.filter(l => l.x && l.bd).forEach(l => { if (l.x === 'out') out = l.bd; else if (out) { n += tvDays(out, l.bd) - 1; out = null; } }); if (out && e.to) n += tvDays(out, e.to); return n; }
  async function openTrv(force) {
    show('trv'); if (!trv || force) $('trvBody').innerHTML = '<p class="muted">Завантажую виїзди водіїв…</p>';
    try { trv = await api('trv.list'); } catch (e) { $('trvBody').innerHTML = errBox(e); return; }
    if (!trvCur || !trv.exits.find(x => x.id === trvCur.id)) { if (!trv.exits.some(x => x.status === trvTab)) trvTab = trv.exits.some(x => x.status === 'todo') ? 'todo' : 'sug'; const f = trv.exits.find(x => x.status === trvTab); trvCur = f ? tvPrep(f) : null; } else trvCur = tvPrep(trv.exits.find(x => x.id === trvCur.id));
    trvRender();
  }
  function tvPrep(e) { const c = JSON.parse(JSON.stringify(e)); if (c.saved && Array.isArray(c.saved.L)) c.L = c.saved.L; c.no = (c.saved && c.saved.no) || (c.from ? c.from.slice(8, 10) + '/' + c.from.slice(5, 7) : ''); c.gen = (c.saved && c.saved.gen) || ''; c.dirty = false; return c; }
  var tvPendAll = false, tvGOpen = {};
  // 2-ге коло: пропозиції — групами за машиною («1303 · 3 пропозиції ›»); група з вибраним виїздом розгорнута
  function tvList(list, rowF) {
    if (trvTab !== 'sug' && list.length <= 6) return list.map(rowF).join('');   // 3-тє коло: довгий список будь-якої вкладки — групами за машиною
    const G = [], K = {}; list.forEach(x => { const k = x.truckId || '—'; if (!K[k]) { K[k] = { k, L: [] }; G.push(K[k]); } K[k].L.push(x); });
    return G.map(g => { if (g.L.length < 2) return rowF(g.L[0]); const op = tvGOpen[g.k] || (trvCur && g.L.some(x => x.id === trvCur.id));
      return '<button type="button" class="tv-grp" data-tvg="' + esc(g.k) + '" aria-expanded="' + !!op + '">' + (g.k !== '—' ? mPlate(g.k, 'pl-s') : '—') + ' <span>' + g.L.length + ' ' + (trvTab === 'sug' ? plural(g.L.length, 'пропозиція', 'пропозиції', 'пропозицій') : plural(g.L.length, 'виїзд', 'виїзди', 'виїздів')) + '</span><span class="tv-gc" aria-hidden="true">' + (op ? '⌃' : '›') + '</span></button>' + (op ? '<div class="tv-gl">' + g.L.map(rowF).join('') + '</div>' : ''); }).join('');
  }
  function trvRender() {
    const X = trv.exits, n = { todo: X.filter(x => x.status === 'todo').length, sug: X.filter(x => x.status === 'sug').length, done: X.filter(x => x.status === 'done').length };
    const list = X.filter(x => x.status === trvTab);
    const PG = tvPendG();   // 05.12 (власниця): рейси за останній місяць, ще не внесені в жоден маршрутний лист
    const pendH = PG.length ? '<div class="tv-pend"><h3>Не внесено в маршрутні листи <span class="bz-c">' + PG.reduce((a, g) => a + g.trips.length, 0) + '</span></h3><p class="muted small tv-pn">рейси, розвантажені за останній місяць</p>' +
      // крок 3 вкладок (08.12): не обрізаємо прокруткою посеред рядка — перші 4, решта «ще N ›»; номери рейсів — у підказці
      (tvPendAll ? PG : PG.slice(0, 4)).map((g, i) => '<div class="tv-pg" title="' + esc('Рейси: ' + g.trips.map(t => t.id).join(', ')) + '"><span><b>' + mPlate(g.truck, 'pl-s') + ' ' + esc(g.drv || '—') + '</b><small>' + g.trips.length + ' ' + plural(g.trips.length, 'рейс', 'рейси', 'рейсів') + ' · ' + esc(tvD(g.from)) + ' → ' + esc(tvDY(g.to)) + '</small></span>' +
        (trv.canEdit ? '<button type="button" class="btn small" data-tvpend="' + i + '">Внести</button>' : '') + '</div>').join('') + (PG.length > 4 ? '<button type="button" class="link small tv-pmore" data-tvpall>' + (tvPendAll ? 'згорнути ⌃' : 'ще ' + (PG.length - 4) + ' ' + plural(PG.length - 4, 'машина', 'машини', 'машин') + ' ›') + '</button>' : '') + '</div>' : '';
    $('trvBody').innerHTML = '<div class="tv-wk"><section class="card tv-l"><div class="tv-tabs">' + [['todo', 'Чернетки'], ['sug', 'Пропозиції'], ['done', 'Готові']].map(t => '<button type="button" class="chip" data-tvt="' + t[0] + '" aria-pressed="' + (trvTab === t[0]) + '">' + t[1] + ' <small>' + n[t[0]] + '</small></button>').join('') + '</div>' + pendH +
      (list.length ? tvList(list, x => '<button type="button" class="tv-x' + (trvCur && trvCur.id === x.id ? ' on' : '') + '" data-tvx="' + esc(x.id) + '"><b>' + (x.truckId ? mPlate(x.truckId, 'pl-s') + ' ' : '') + esc(x.drv) + '</b><small>' + esc(tvD(x.from)) + ' → ' + (x.to ? esc(tvDY(x.to)) : 'у дорозі') + ' · ' + x.L.length + ' ' + plural(x.L.length, 'рядок', 'рядки', 'рядків') + (x.split || x.splitFrom || x.handover ? ' · розділено' : '') + (x.long ? ' · <b>понад 45 днів</b>' : '') + '</small></button>') : '<p class="muted small">Немає.</p>') +
      '<button type="button" class="btn small" id="tvNew">+ Додати маршрутний лист</button>' + (trvTab === 'sug' ? '<p class="muted small">Пропозиції зібрано з рейсів «Маршрутів», дати приблизні. Натисніть «Взяти в роботу» й уточніть їх.</p>' : '') + '<button type="button" class="link small" id="tvCfg">⚙ Налаштування</button></section><section class="card tv-r" id="tvR"></section></div>';
    $('trvBody').querySelectorAll('[data-tvt]').forEach(b => b.onclick = () => { trvTab = b.dataset.tvt; const f = trv.exits.find(x => x.status === trvTab); trvCur = f ? tvPrep(f) : null; trvView = 'fuel'; trvRender(); });
    $('trvBody').querySelectorAll('[data-tvx]').forEach(b => b.onclick = async () => { if (trvCur && trvCur.dirty && !await ask('Є незбережені правки', 'Перейти без збереження?', 'Перейти')) return; trvCur = tvPrep(trv.exits.find(x => x.id === b.dataset.tvx)); trvView = 'fuel'; trvRender(); });
    $('tvCfg').onclick = trvCfgOpen; $('tvNew').onclick = () => tvPeriod(null);
    $('trvBody').querySelectorAll('[data-tvg]').forEach(b => b.onclick = () => { tvGOpen[b.dataset.tvg] = b.getAttribute('aria-expanded') !== 'true'; if (!tvGOpen[b.dataset.tvg] && trvCur && trvCur.truckId === b.dataset.tvg) trvCur = null; trvRender(); });
    { const pa = $('trvBody').querySelector('[data-tvpall]'); if (pa) pa.onclick = () => { tvPendAll = !tvPendAll; trvRender(); }; }
    $('trvBody').querySelectorAll('[data-tvpend]').forEach(b => b.onclick = () => { const g = tvPendG()[+b.dataset.tvpend]; if (g) tvPeriod({ worker: g.worker, truckId: g.truck, from: g.from, to: g.to }); });
    tvRight();
  }
  /** Не внесені рейси → групи «машина + водій»: поспіль рейси одного водія (перерва > 3 дн — нова група), щоб «Внести» відкривало готовий період. */
  function tvPendG() {
    const P = (trv && trv.pending) || [], G = [];
    const K = {};   // 05.12 (живі дані): водії на одній машині перемежовуються — групуємо «машина + водій» за весь місяць, період бухгалтер уточнить
    P.forEach(t => { const k = t.truck + '|' + t.worker, g = K[k] || (K[k] = G[G.push({ truck: t.truck, worker: t.worker, drv: t.drv, from: t.ld, to: t.ud, trips: [] }) - 1]);
      g.trips.push(t); if (t.ld < g.from) g.from = t.ld; if (t.ud > g.to) g.to = t.ud; });
    return G.sort((a, b) => a.truck.localeCompare(b.truck) || a.from.localeCompare(b.from));
  }
  function tvChecks(e) {
    const C = [], L = e.L, sum = L.reduce((a, l) => a + (tvKm(l) || 0), 0);
    L.forEach((l, i) => { const r = (i + 1) + ': ' + tvM(l.f) + ' → ' + tvM(l.t);
      if (l.x && (l.bq || !l.bd)) C.push('Уточніть дату кордону — рядок ' + r);
      if (tvKm(l) == null) C.push('Немає км — рядок ' + r);
      if (!l.rel && !l.base && !l.who) C.push('Немає контрагента — рядок ' + r); });
    const tail = tvCalc(L, trv.cfg.norm); if (tail) C.push('Переїзд у кінці без рейсу (' + tvI(tail) + ' км) — позначте як «на базу» або додайте рейс');
    return { C, sum };
  }
  function tvRight() {
    const box = $('tvR'), e = trvCur; if (!box) return;
    if (!e) { box.innerHTML = '<p class="muted">Виберіть виїзд ліворуч.</p>'; return; }
    const { C, sum } = tvChecks(e), cfg = trv.cfg, ed = trv.canEdit && e.status === 'todo';
    box.innerHTML = '<div class="tv-h"><div><h2>' + esc(e.drv) + ' · ' + esc(e.make + ' ' + e.plate) + '</h2><p class="muted small">' + esc(tvDY(e.from)) + ' → ' + (e.to ? esc(tvDY(e.to)) + ' · ' + tvDays(e.from, e.to) + ' дн' : 'у дорозі') +
        ' · ' + tvI(sum) + ' км · ' + tvF2(sum * cfg.norm) + ' л' + (e.tr.length ? ' · причепи: ' + esc(e.tr.map(t => t[0]).join(', ')) : '') + (e.split ? ' · далі машину веде ' + esc(e.split) : '') + (e.splitFrom ? ' · перебрав машину від ' + esc(e.splitFrom) : '') + '</p></div>' +
      (e.status === 'sug' && trv.canEdit ? '<button type="button" class="btn small primary" id="tvTake">Взяти в роботу</button>' : e.status === 'todo' && trv.canEdit ? '<button type="button" class="btn small" id="tvPer">Період і водій</button>' : '') + '</div>' +
      (e.status === 'sug' ? '<div class="tv-iss neu"><span>Пропозиція з рейсів «Маршрутів»' + (e.long ? ' — <b>понад 45 днів</b>, схоже, водій між рейсами їздив додому' : '') + '. Перевірте період і візьміть у роботу.</span></div>' : '') +
      (C.length && trvView !== 'rows' ? '<div class="tv-iss"><span><b>' + C.length + ' ' + (C.length === 1 ? 'питання' : C.length < 5 ? 'питання' : 'питань') + '</b> · ' + esc(C[0]) + (C.length > 1 ? ' …' : '') + '</span>' + (ed ? '<button type="button" class="btn small" data-tvv="rows">Виправити</button>' : '') + '</div>' : '') +
      '<div class="tv-bar"><button type="button" class="chip" data-tvv="fuel" aria-pressed="' + (trvView === 'fuel') + '">Розрахунок пального</button><button type="button" class="chip" data-tvv="ord" aria-pressed="' + (trvView === 'ord') + '">Наказ</button>' +
        (ed && trvView !== 'rows' && !C.length ? '<button type="button" class="btn small" data-tvv="rows">Виправити</button>' : '') +
        '<span class="tv-sp"></span>' + (e.dirty ? '<button type="button" class="btn small primary" id="tvSave">Зберегти правки</button>' : '') +
        '<button type="button" class="btn small" id="tvPrint"' + (C.length ? ' disabled title="спершу закрийте питання"' : '') + '>Друкувати / PDF</button>' +
        (ed ? '<button type="button" class="btn small' + (e.status === 'done' ? '' : ' primary') + '" id="tvDone"' + (C.length && e.status !== 'done' ? ' disabled' : '') + '>' + (e.status === 'done' ? 'Повернути в «Оформити»' : 'Оформлено') + '</button>' : '') + '</div>' +
      '<div id="tvDoc"></div>';
    box.querySelectorAll('[data-tvv]').forEach(b => b.onclick = () => { trvView = b.dataset.tvv; tvRight(); });
    if ($('tvTake')) $('tvTake').onclick = () => tvPeriod(e); if ($('tvPer')) $('tvPer').onclick = () => tvPeriod(e, true);
    if ($('tvSave')) $('tvSave').onclick = () => tvSave({});
    $('tvPrint').onclick = tvPrint;
    if ($('tvDone')) $('tvDone').onclick = () => tvSave({ done: e.status !== 'done' }, true);
    const doc = $('tvDoc');
    if (trvView === 'rows') tvRows(doc, C); else doc.innerHTML = '<div class="tv-a4">' + (trvView === 'ord' ? tvOrd(e) : tvFuel(e)) + '</div>';
    if (trvView === 'ord' && ed) { const no = $('tvNo'), gen = $('tvGen'); if (no) no.oninput = () => { e.no = no.value; e.dirty = true; }; if (gen) gen.oninput = () => { e.gen = gen.value; e.dirty = true; }; }
  }
  function tvFuel(e) {
    const L = e.L, cfg = trv.cfg; tvCalc(L, cfg.norm); const km = L.reduce((a, l) => a + (tvKm(l) || 0), 0), miss = L.some(l => tvKm(l) == null), pl = [e.plate].concat(e.tr.map(t => t[0])).join('/');
    return '<h4>ТОВ "Л-КОРП"</h4><h4>Розрахунок</h4><h4>Використання пального за ' + esc(tvDY(e.from)) + ' – ' + esc(tvDY(e.to || '')) + '</h4>' +
      '<div class="tv-hd"><table><tr><td>Водій</td><td colspan="3">' + esc(e.drv) + '</td></tr><tr><td>№ 1</td><td>Дата</td><td>Спідометр</td><td>Паливо</td></tr><tr><td>Виїзд</td><td>' + esc(tvDY(e.from)) + '</td><td></td><td></td></tr><tr><td>Заїзд</td><td>' + esc(tvDY(e.to || '')) + '</td><td></td><td></td></tr><tr><td>Разом:</td><td></td><td class="n">пробіг ' + tvI(km) + ' км' + (miss ? ' (неповне)' : '') + '</td><td class="n">' + tvF2(km * cfg.norm) + '</td></tr></table>' +
      '<table><tr><td>Марка авто</td><td>Реєстраційний номер</td></tr><tr><td>' + esc(e.make) + '</td><td>' + esc(pl) + '</td></tr></table></div>' +
      '<table class="tv-ft"><tr><th>Дата</th><th>Звідки</th><th>Куди</th><th>Пробіг</th><th>Акт</th><th>Норма витрат</th><th>Витрати ДП</th><th>Назва контрагента</th><th>Списано за актом</th></tr>' +
      L.map(l => '<tr><td>' + esc(tvD(l.d)) + '</td><td>' + esc(tvM(l.f)) + '</td><td>' + esc(tvM(l.t)) + (l.act && !l.rel && !l.base ? ' ' + esc(tvYY(l.act)) : '') + (l.x && l.bd ? ' (паспорт ' + esc(tvYY(l.bd)) + ')' : '') + '</td><td class="n">' + (tvKm(l) == null ? '<span class="tv-nokm">немає км</span>' : tvI(tvKm(l))) + '</td><td>' + (l.rel || l.base ? '' : esc(tvD(l.act))) + '</td><td class="n">' + String(cfg.norm).replace('.', ',') + '</td><td class="n">' + tvF2(l._fu) + '</td><td>' + (l.rel ? '' : l.base ? 'повернення на базу' : esc(l.who || '')) + '</td><td class="n">' + (l._off == null ? '' : tvF2(l._off)) + '</td></tr>').join('') +
      '<tr><td colspan="3" class="n">Разом' + (miss ? ' (неповне)' : '') + '</td><td class="n">' + tvI(km) + '</td><td></td><td></td><td class="n">' + tvF2(km * cfg.norm) + '</td><td></td><td class="n">' + tvF2(L.reduce((a, l) => a + (l._off || 0), 0)) + '</td></tr></table>';
  }
  function tvOrd(e) {
    const cfg = trv.cfg, all = e.to ? tvDays(e.from, e.to) : 0, ab = tvAbroad(e, e.L), pl = [e.plate].concat(e.tr.map(t => t[0])).join('/'), ed = trv.canEdit && e.status !== 'road';
    const P = []; e.L.forEach((l, i) => { if (i === 0 && l.rel && l.f.toLowerCase() === String(cfg.base).toLowerCase()) return; if (!P.length) P.push(tvM(l.f).replace(/ \((.*)\)$/, '($1)')); if (l.base) return; P.push(tvM(l.t).replace(/ \((.*)\)$/, '($1)') + (l.rel ? '' : '(' + (l.who || '') + ')')); });
    const gen = e.gen || String(e.drv || '').toUpperCase();
    return '<h4 class="tv-big">' + esc(cfg.company) + '</h4><h4>(ЄДРПОУ ' + esc(cfg.edrpou) + ')</h4><p class="tv-c">адреса: ' + esc(cfg.address) + '</p><h4 class="tv-nk">Н А К А З</h4>' +
      '<div class="tv-row"><span>' + esc(tvDY(e.from)) + '</span><span>' + esc(cfg.city) + '</span><span>№' + (ed ? '<input id="tvNo" class="tv-in" value="' + esc(e.no) + '" aria-label="Номер наказу">' : esc(e.no)) + '</span></div>' +
      '<p><b>Про направлення у відрядження<br>' + esc(e.drv) + '</b></p><p>НАКАЗУЮ:</p>' +
      '<p>1. Відрядити водія ' + (ed ? '<input id="tvGen" class="tv-in tv-gen" value="' + esc(gen) + '" aria-label="Водій у родовому відмінку" title="ПІБ у родовому відмінку — запам’ятається">' : esc(gen)) + ' у відрядження автомобілем ' + esc(e.make + ' ' + pl) + ' до ' + esc(P.join('-')) + ' для виконання умов договору, для перевезення вантажу.</p>' +
      '<p>2. Строк відрядження на ' + all + ' ' + tvPl(all) + ', з ' + esc(tvLong(e.from)) + ' по ' + esc(e.to ? tvLong(e.to) : '…') + ' з урахуванням часу перебування у дорозі.</p>' +
      '<p>3. Встановити добові — ' + cfg.dobUa + ' грн за кожен день відрядження по Україні.<br>4. Встановити добові — ' + cfg.dobAb + ' грн за кожен день відрядження за кордоном.<br>5. Остаточний розрахунок — після повернення з відрядження.</p>' +
      '<div class="tv-row tv-sig"><span>Директор</span><span>____________________ ' + esc(cfg.director) + '</span></div><div class="tv-row tv-sig"><span>З наказом ознайомлений</span><span>____________________ ' + esc(e.drv) + '</span></div>' +
      '<p class="tv-np">Добові (не друкується): за кордоном ' + ab + ' дн · по Україні ' + (all - ab) + ' дн · разом ' + tvI((all - ab) * cfg.dobUa + ab * cfg.dobAb) + ' грн. День в’їзду — український. ПІБ у родовому відмінку перевірте — запам’ятається.</p>';
  }
  function tvRows(box, C) {
    const e = trvCur, L = e.L; tvCalc(L, trv.cfg.norm);
    const inp = (i, k, w, v) => '<input data-tvi="' + i + '" data-tvk="' + k + '" value="' + esc(v == null ? '' : v) + '" style="width:' + w + '">';
    box.innerHTML = '<div class="tv-ed"><table class="tv-et"><thead><tr><th>Дата</th><th>Звідки</th><th>Куди</th><th>Тип</th><th>Кордон</th><th class="n">Км</th><th>Акт</th><th>Контрагент</th><th class="n">Списано</th><th></th></tr></thead><tbody>' +
      L.map((l, i) => '<tr class="' + (l.rel || l.base ? 'rel' : '') + '"><td><input type="date" data-tvi="' + i + '" data-tvk="d" value="' + esc(l.d || '') + '" style="width:136px"></td><td>' + inp(i, 'f', '100%', l.f) + '</td><td>' + inp(i, 't', '100%', l.t) + '</td>' +
        '<td><select data-tvi="' + i + '" data-tvty="1"><option value="trip"' + (!l.rel && !l.base ? ' selected' : '') + '>рейс</option><option value="rel"' + (l.rel ? ' selected' : '') + '>переїзд</option><option value="base"' + (l.base ? ' selected' : '') + '>на базу</option></select></td>' +
        '<td>' + (l.rel || l.base ? '<select data-tvi="' + i + '" data-tvk="x"><option value=""' + (!l.x ? ' selected' : '') + '>—</option><option value="out"' + (l.x === 'out' ? ' selected' : '') + '>виїзд</option><option value="in"' + (l.x === 'in' ? ' selected' : '') + '>в’їзд</option></select>' : '<select data-tvi="' + i + '" data-tvk="x"><option value=""' + (!l.x ? ' selected' : '') + '>—</option><option value="out"' + (l.x === 'out' ? ' selected' : '') + '>виїзд</option><option value="in"' + (l.x === 'in' ? ' selected' : '') + '>в’їзд</option></select>') +
          (l.x ? ' <input type="date" data-tvi="' + i + '" data-tvk="bd" value="' + esc(l.bd || '') + '" class="' + (l.bq || !l.bd ? 'tv-q' : '') + '">' + (l.bs ? '<small class="muted">' + esc(l.bs) + '</small>' : '') : '') + '</td>' +
        '<td class="n">' + inp(i, 'km', '70px', l.km) + '</td><td>' + (l.rel || l.base ? '' : '<input type="date" data-tvi="' + i + '" data-tvk="act" value="' + esc(l.act || '') + '">') + '</td>' +
        '<td>' + (l.rel ? '' : l.base ? '<span class="muted small">на базу</span>' : inp(i, 'who', '100%', l.who)) + '</td><td class="n">' + (l._off == null ? '' : tvF2(l._off)) + '</td>' +
        '<td class="tv-a"><button type="button" class="link" data-tvins="' + i + '" title="Вставити рядок нижче">＋</button><button type="button" class="link" data-tvdel="' + i + '" title="Прибрати рядок">×</button></td></tr>').join('') +
      '</tbody></table><div class="tv-eb"><button type="button" class="btn small" data-tvins="' + (L.length - 1) + '">+ рядок</button><button type="button" class="btn small primary" id="tvEdOk">Готово</button></div>' +
      (C.length ? '<ul class="tv-chk">' + C.map(c => '<li>' + esc(c) + '</li>').join('') + '</ul>' : '<p class="muted small">Усе знайдено.</p>') + '</div>';
    const touch = () => { e.dirty = true; };
    box.querySelectorAll('[data-tvk]').forEach(el => el.addEventListener('change', () => { const l = L[+el.dataset.tvi], k = el.dataset.tvk; l[k] = el.value; if (k === 'bd') l.bq = el.value ? 0 : 1; if (k === 'x' && !el.value) { delete l.bd; delete l.bq; } touch(); tvRight(); }));
    box.querySelectorAll('[data-tvty]').forEach(el => el.onchange = () => { const l = L[+el.dataset.tvi]; l.rel = el.value === 'rel' ? 1 : 0; l.base = el.value === 'base' ? 1 : 0; touch(); tvRight(); });
    box.querySelectorAll('[data-tvins]').forEach(b => b.onclick = () => { const i = +b.dataset.tvins, p = L[i] || {}; L.splice(i + 1, 0, { d: p.act || p.d || '', f: p.t || '', t: '', km: '', rel: 1 }); touch(); tvRight(); });
    box.querySelectorAll('[data-tvdel]').forEach(b => b.onclick = () => { L.splice(+b.dataset.tvdel, 1); touch(); tvRight(); });
    $('tvEdOk').onclick = () => { trvView = 'fuel'; tvRight(); };
  }
  /** Новий маршрутний лист / взяти пропозицію / змінити період: водій, машина, з, по, звідки починав, передав машину в дорозі. */
  async function tvPeriod(e, edit) {
    const v = await askForm(edit ? 'Період і водій' : e ? 'Взяти в роботу' : 'Новий маршрутний лист', [
      { id: 'worker', label: 'Водій', opts: [['', '— оберіть —']].concat(trv.drivers || []), value: e ? e.worker : '', req: true },
      { id: 'truck', label: 'Машина', opts: [['', '— оберіть —']].concat(trv.fleet || []), value: e ? e.truckId : '', req: true },
      { id: 'from', label: 'Виїзд (з)', type: 'date', value: e ? e.from : '', req: true }, { id: 'to', label: 'Повернення / передача машини (по)', type: 'date', value: e ? e.to : '' },
      { id: 'start', label: 'Звідки починав (якщо не з бази — місце, де перебрав машину)', value: e ? (e.start || (e.splitFrom && e.L[0] ? e.L[0].f : '')) : '' },
      { id: 'handover', label: 'Передав машину в дорозі (без повернення на базу)', opts: [['', 'ні'], ['1', 'так']], value: e && (e.handover || e.split) ? '1' : '' }],
      edit ? 'Зберегти' : 'Створити', 'Рядки збираються з рейсів машини, завантажених у цей період. Без «по» — виїзд ще триває.');
    if (!v) return; if (v.to && v.to < v.from) return toast('«По» раніше за «з»', 'err');
    const id = edit ? e.id : v.worker + '|' + v.truck + '|' + v.from;
    busy(true); try { await api('trv.save', { id, from: v.from, to: v.to || '', start: v.start, handover: !!v.handover }); toast(edit ? '✔ Збережено' : '✔ У роботі — «Оформити»'); trvTab = 'todo'; trvCur = { id }; await openTrv(true); }
    catch (er) { toast(esc(er.message), 'err'); } finally { busy(false); }
  }
  async function tvSave(extra, reload) {
    const e = trvCur; busy(true);
    try { await api('trv.save', { id: e.id, L: e.L, no: e.no, gen: e.gen, ...extra }); e.dirty = false; toast(extra.done != null ? (extra.done ? '✔ Оформлено' : 'Повернуто в «Оформити»') : '✔ Збережено'); if (reload || extra.done != null) { trvCur = null; await openTrv(true); } else tvRight(); }
    catch (er) { toast(esc(er.message), 'err'); } finally { busy(false); }
  }
  function tvPrint() {
    const e = trvCur, w = window.open('', '_blank'); if (!w) return toast('Браузер заблокував вікно друку — дозвольте спливні вікна', 'err');
    const css = 'body{font-family:"Times New Roman",serif;font-size:12.5px;color:#000;margin:14mm}h4{text-align:center;margin:0;font-weight:400;font-size:14px}.tv-big{font-size:16px}table{border-collapse:collapse}td,th{border:1px solid #000;padding:2px 5px;vertical-align:top;font-weight:400}.n{text-align:right}.tv-hd{display:flex;justify-content:space-between;gap:20px;margin:12px 0}.tv-ft{width:100%;font-size:11.5px}.tv-c{text-align:center}.tv-nk{margin-top:18px;letter-spacing:4px;font-weight:700}.tv-row{display:flex;justify-content:space-between;margin:10px 0}.tv-sig{margin-top:22px}.tv-np{display:none}.pb{page-break-after:always}input{border:0;font:inherit;width:auto}';
    const ordH = tvOrd(e).replace(/<input[^>]*id="tvNo"[^>]*value="([^"]*)"[^>]*>/, '$1').replace(/<input[^>]*id="tvGen"[^>]*value="([^"]*)"[^>]*>/, '$1');
    w.document.write('<!doctype html><html><head><meta charset="utf-8"><title>' + esc(e.drv + ' ' + e.from) + '</title><style>' + css + '</style></head><body><div class="pb">' + tvFuel(e) + '</div><div>' + ordH + '</div></body></html>');
    w.document.close(); setTimeout(() => { try { w.focus(); w.print(); } catch (er) {} }, 300);
  }
  async function trvCfgOpen() {
    const c = trv.cfg; if (!trv.canEdit) return toast('Налаштування змінює бухгалтер');
    const v = await askForm('Налаштування маршрутних листів', [{ id: 'norm', label: 'Норма пального, л/км', value: String(c.norm) }, { id: 'dobUa', label: 'Добові по Україні, грн', value: String(c.dobUa) }, { id: 'dobAb', label: 'Добові за кордоном, грн', value: String(c.dobAb) },
      { id: 'director', label: 'Директор (підпис)', value: c.director }, { id: 'base', label: 'База (звідки виїзд / куди повернення)', value: c.base }, { id: 'city', label: 'Місто в наказі', value: c.city }, { id: 'company', label: 'Назва фірми', value: c.company }, { id: 'edrpou', label: 'ЄДРПОУ', value: c.edrpou }, { id: 'address', label: 'Адреса фірми', value: c.address }]);
    if (!v) return; busy(true); try { const r = await api('trv.cfg', { cfg: v }); trv.cfg = r.cfg; toast('✔ Налаштування збережено'); tvRight(); } catch (er) { toast(esc(er.message), 'err'); } finally { busy(false); }
  }
  /* ── v59 · Кабінет бухгалтера «Зробити» (власниця 04.12): календар-нагадування + черга рахунків + картка рейсу. Без нових дій сервера: inv, pack.list, inv.mark, pack.file.add, save. ── */
  let bz = null, bzSel = '';
  /** Нагадування на 35 днів: ПН і звіти — на наступний робочий день (ПКУ 49.20), сплати — на попередній (раніше не штрафують), аванс 15–16 і залишок 30–31 — правило власниці (вихідні → наступні робочі дні). Чиста. */
  function bzCal(today) {
    const T = new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())), END = new Date(T.getTime() + 35 * 864e5), out = [];
    const wd = d => [0, 6].indexOf(d.getUTCDay()) < 0, mv = (d, s) => { d = new Date(d); while (!wd(d)) d.setUTCDate(d.getUTCDate() + s); return d; };
    const MN = ['січень', 'лютий', 'березень', 'квітень', 'травень', 'червень', 'липень', 'серпень', 'вересень', 'жовтень', 'листопад', 'грудень'], last = (y, m) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    for (let k = -1; k <= 1; k++) {
      const y = T.getUTCFullYear(), m = T.getUTCMonth() + k, D = d => new Date(Date.UTC(y, m, d)), pm = new Date(Date.UTC(y, m - 1, 1)), pmn = MN[pm.getUTCMonth()], L = last(y, m), pL = last(pm.getUTCFullYear(), pm.getUTCMonth());
      out.push([mv(D(15), 1), 'tx', 'Реєстрація ПН', 'складені 16–' + pL + ' (' + pmn + ')'], [mv(D(L), 1), 'tx', 'Реєстрація ПН', 'складені 01–15 (' + MN[new Date(Date.UTC(y, m, 1)).getUTCMonth()] + ')'],
        [mv(D(20), 1), 'tx', 'Декларація з ПДВ', 'за ' + pmn], [mv(D(20), -1), 'tx', 'ЄСВ — сплата', 'за ' + pmn], [mv(D(30 > L ? L : 30), -1), 'tx', 'ПДВ — сплата', 'за ' + pmn],
        [mv(D(15), 1), 'pay', 'Аванс водіям', '15–16 · ПДФО і ВЗ — у день виплати'], [mv(D(30 > L ? L : 30), 1), 'pay', 'Залишок зарплати', '30–31 · ПДФО і ВЗ — у день виплати']);
    }
    return out.filter(e => e[0] >= T && e[0] <= END).sort((a, b) => a[0] - b[0] || (a[1] === 'tx' ? -1 : 1)).map(e => ({ d: e[0], kind: e[1], t: e[2], s: e[3], n: Math.round((e[0] - T) / 864e5) }));
  }
  function bzCalHtml(side) {
    const WD = ['нд', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'], E0 = bzCal(new Date()), first = E0.find(e => e.kind === 'tx');
    // крок 3 вкладок (08.12): стрічка не обрізається справа — скільки влізе, решта «ще N ›» (розгортає всі з переносом)
    const cap = Math.max(2, Math.floor((window.innerWidth - (window.innerWidth >= 1280 ? 330 : 40)) / 190) - 1), E = side || bzCalAll || E0.length <= cap + 1 ? E0 : E0.slice(0, cap);
    if (side) return '<section class="card bz-side"><h3>Строки за календарем <span class="muted small">звіряйте в BAS</span></h3><div class="bz-cal side">' + E.map(e => '<div class="bz-ev ' + e.kind + (e.n <= 3 ? ' d3' : e.n <= 7 ? ' d7' : '') + '" title="' + esc(e.s) + '"><b>' + esc(e.t) + '</b><span>' + WD[e.d.getUTCDay()] + ' ' + String(e.d.getUTCDate()).padStart(2, '0') + '.' + String(e.d.getUTCMonth() + 1).padStart(2, '0') + ' · ' + (e.n ? 'через ' + e.n + ' дн' : 'сьогодні') + '</span></div>').join('') + '</div></section>';
    return '<div class="bz-cal' + (bzCalAll ? ' all' : '') + '" aria-label="Нагадування за календарем — звіряйте в BAS">' + E.map(e => '<div class="bz-ev ' + e.kind + (e.n <= 3 ? ' d3' : e.n <= 7 ? ' d7' : '') + '" title="нагадування за календарем — звіряйте в BAS"><span>' + WD[e.d.getUTCDay()] + ' ' + String(e.d.getUTCDate()).padStart(2, '0') + '.' + String(e.d.getUTCMonth() + 1).padStart(2, '0') + ' · ' + (e.n ? 'через ' + e.n + ' дн' : 'сьогодні') + '</span><b>' + esc(e.t) + '</b><span>' + esc(e.s) + '</span></div>').join('') + (E.length < E0.length ? '<button type="button" class="bz-more" data-bzcal>ще ' + (E0.length - E.length) + ' ›</button>' : bzCalAll ? '<button type="button" class="bz-more" data-bzcal>згорнути ⌃</button>' : '') + '</div>';
  }
  var bzCalAll = false;
  document.addEventListener('click', e => { const b = e.target.closest('[data-bzcal]'); if (!b) return; bzCalAll = !bzCalAll; const c = b.closest('.bz-cal'); if (c) c.outerHTML = bzCalHtml(); });
  async function bzLoad() {
    const w = $('homeWork'); if (!w) return; const nav = navSeq;
    // 3-тє коло: на широкому екрані календар строків — під лівою карткою (замість порожнечі), на вузькому — стрічкою вгорі
    w.innerHTML = '<div class="bz-top">' + bzCalHtml() + '</div><div class="bz-wk"><div class="bz-lcol"><section class="card bz-tl" id="bzTl"><p class="muted">Завантажую рейси…</p></section>' + bzCalHtml(true) + '</div><section class="card bz-rc" id="bzRc"></section></div>';
    let I, P; try { [I, P] = await Promise.all([api('inv'), api('pack.list').catch(() => ({ list: [] }))]); } catch (e) { $('bzTl').innerHTML = errBox(e); return; }
    if (nav !== navSeq || $('home').hidden) return;
    const pk = {}; (P.list || []).forEach(t => pk[t.id] = t);
    bz = { todo: I.todo || [], work: I.work || [], closed: I.closed || [], cert: I.cert || { todo: [], done: [] }, from: I.accFrom || '', pk, canMark: !!I.canMark };
    if (!bzSel || !bz.todo.find(t => t.id === bzSel)) { const h = bz.todo.filter(t => pk[t.id]); bzSel = (h[0] || bz.todo[0] || {}).id || ''; }
    bzRender();
  }
  const bzAge = s => { if (!s) return ''; const n = Math.floor((Date.now() - new Date(String(s).slice(0, 10)).getTime()) / 864e5); return !(n < 366) ? '' : n <= 0 ? 'сьогодні' : n + ' дн'; };
  const bzSum = t => (typeof t.sum === 'number' ? money(t.sum) : String(t.sum || '—')) + ' ' + (CUR_S[t.cur] || t.cur || '');
  function bzRender() {
    const H = bz.todo.filter(t => bz.pk[t.id]).sort((a, b) => String(bz.pk[a.id].since).localeCompare(String(bz.pk[b.id].since))), O = bz.todo.filter(t => !bz.pk[t.id]);
    const it = (t, tag) => '<div class="bz-it' + (t.id === bzSel ? ' on' : '') + '" data-bz="' + esc(t.id) + '" role="button" tabindex="0"><span><b>' + esc(t.id) + '</b> · ' + esc(t.client || '— без клієнта —') + '<small>' + esc((t.from || '?') + ' → ' + (t.to || '?')) + ' · ' + esc(bzSum(t)) + '</small></span>' + tag + '</div>';
    // Рішення власниці 05.12: лише робота бухгалтера і лише рейси від bz.from: потребує рахунку й акта → в роботі → закрито (оплачено); довідки для митниці — де позначив логіст
    const N = H.concat(O), fromT = bz.from ? ' <span class="muted small">від ' + esc(ddmm(bz.from)) + '</span>' : '';
    const wk = t => '<div class="bz-it bz-w"><span><a href="#" class="tlink" data-trip="' + esc(t.id) + '"><b>' + esc(t.id) + '</b></a> · ' + esc(t.client || '—') + '<small>' + esc(t.label || '') + (t.num ? ' · рахунок № ' + esc(t.num) : '') + ' · ' + esc(bzSum(t)) + '</small></span><span class="muted small">' + esc(t.paid ? ddmm(t.paid) : bzAge(t.since)) + '</span></div>';
    const ct = t => '<div class="bz-it bz-w"><span><a href="#" class="tlink" data-trip="' + esc(t.id) + '"><b>' + esc(t.id) + '</b></a> · ' + esc(t.client || '—') + '<small>' + esc((t.from || '?') + ' → ' + (t.to || '?')) + (t.cross ? ' · ' + esc(t.cross) : '') + '</small></span>' + (bz.canMark ? '<button type="button" class="btn small" data-bzcert="' + esc(t.id) + '">Видано</button>' : '') + '</div>';
    $('bzTl').innerHTML =
      '<h3>Потребують рахунку й акта <span class="bz-c">' + N.length + '</span>' + fromT + '</h3>' + (N.length ? N.slice(0, 60).map(t => it(t, bz.pk[t.id] ? '<span class="tag' + (parseInt(bzAge(bz.pk[t.id].since)) >= 2 ? ' warn' : '') + '" title="логіст передав ' + esc(ddmm(bz.pk[t.id].since)) + '">передано' + (bzAge(bz.pk[t.id].since) ? ' · ' + esc(bzAge(bz.pk[t.id].since)) : '') + '</span>' : /ЄДРПОУ|код/i.test(t.check || '') ? '<span class="tag bad">немає коду</span>' : '<span class="muted small">' + esc(ddmm(t.day)) + '</span>')).join('') : '<p class="hcalm">Нових рейсів без рахунку немає.</p>') +
      (bz.cert.todo.length ? '<h3>Довідки для митниці <span class="bz-c">' + bz.cert.todo.length + '</span></h3>' + bz.cert.todo.map(ct).join('') : '') +
      (bz.work.length ? '<details class="bz-g" open><summary><h3>В роботі <span class="bz-c">' + bz.work.length + '</span> <span class="muted small">рахунок є — перевірка, надсилання, чекаємо оплату</span></h3></summary>' + bz.work.map(wk).join('') + '</details>' : '') +
      (bz.closed.length ? '<details class="bz-g"><summary><h3>Закрито — оплачено <span class="bz-c">' + bz.closed.length + '</span></h3></summary>' + bz.closed.map(wk).join('') + '</details>' : '') +
      (bz.cert.done.length ? '<details class="bz-g"><summary><h3>Довідки видано <span class="bz-c">' + bz.cert.done.length + '</span></h3></summary>' + bz.cert.done.map(t => '<div class="bz-it bz-w"><span><b>' + esc(t.id) + '</b> · ' + esc(t.client || '—') + '</span><span class="muted small">' + esc(ddmm(t.done)) + '</span></div>').join('') + '</details>' : '');
    $('bzTl').querySelectorAll('[data-bzcert]').forEach(b => b.onclick = async () => { busy(true); try { await api('save', { sheet: 'Рейси', row: { 'Рейс ID': b.dataset.bzcert, 'Довідка видана': new Date().toISOString().slice(0, 10) } }); toast('✔ Довідку позначено виданою'); bzLoad(); } catch (er) { toast(esc(er.message), 'err'); } finally { busy(false); } });
    $('bzTl').querySelectorAll('[data-bz]').forEach(x => { x.onclick = () => { bzSel = x.dataset.bz; bzRender(); }; x.onkeydown = e => { if (e.key === 'Enter') x.click(); }; });
    bzCard();
  }
  function bzCard() {
    const box = $('bzRc'), t = bz.todo.find(x => x.id === bzSel); if (!t) { box.innerHTML = '<p class="muted">Виберіть рейс ліворуч.</p>'; return; }
    const P = bz.pk[t.id], files = (P && P.files) || [], hasPdf = files.length > 0, block = /ЄДРПОУ|код/i.test(t.check || '');
    box.innerHTML = '<div class="hw-h"><h2>' + esc(t.id) + ' · ' + esc((t.from || '?') + ' → ' + (t.to || '?')) + '</h2><a href="#" class="small" id="bzTrip">картка рейсу ›</a></div>' +
      (t.check ? '<div class="bz-red">' + esc(t.check) + '</div>' : '') +
      '<div class="bz-sec"><h3>Клієнт <button type="button" class="btn small" id="bzReq">виправити реквізити</button></h3><dl class="bz-kv"><dt>Назва</dt><dd>' + esc(t.full || t.client || '—') + '</dd><dt>Код</dt><dd>' + (t.code ? esc(t.code) : '<b class="bad-t">немає — рахунок не виставити</b>') + '</dd></dl></div>' +
      '<div class="bz-sec"><h3>Послуга <button type="button" class="btn small" id="bzCopy">копіювати</button></h3><div class="bz-tx">' + esc(t.text || '') + '</div>' +
      '<p class="bz-sum">' + esc(ddmm(t.day)) + (t.rate ? ' · ПДВ ' + esc(String(t.rate).replace(/(\d)%/, '$1 %')) : '') + (typeof t.net === 'number' ? ' · ' + esc(money(t.net)) + ' + ' + esc(money(t.vat || 0)) + ' = ' : ' · ') + '<b>' + esc(bzSum(t)) + '</b></p></div>' +
      '<div class="bz-sec"><h3>Рахунок з BAS</h3><div class="bz-bas"><input id="bzNo" placeholder="№ рахунку" aria-label="№ рахунку з BAS"' + (bz.canMark ? '' : ' disabled') + '><input id="bzDt" type="date" value="' + new Date().toISOString().slice(0, 10) + '" aria-label="Дата рахунку"><label class="btn small">' + (hasPdf ? '✓ ' + esc(files[files.length - 1].name) : '+ PDF акта й рахунку') + '<input type="file" accept="application/pdf,image/*" id="bzUp" hidden></label></div></div>' +
      '<div class="bz-acts"><button type="button" class="btn primary" id="bzDone">Готово → логісту</button><span class="muted small" id="bzGh"></span></div>';
    const gate = () => { const n = $('bzNo').value.trim(), miss = [block && 'код клієнта', !n && '№ з BAS', !hasPdf && 'PDF'].filter(Boolean); $('bzDone').disabled = !!miss.length || !bz.canMark; $('bzGh').textContent = miss.length ? 'бракує: ' + miss.join(' · ') : (P ? 'логіст побачить акт і рахунок у рейсі' : 'рейс позначиться виставленим'); };
    $('bzNo').oninput = gate; gate();
    $('bzTrip').onclick = e => { e.preventDefault(); openTrip(t.id, 'home'); };
    $('bzReq').onclick = () => openSheetQ('Клієнти', t.client || t.code || '');
    $('bzCopy').onclick = async () => { try { await navigator.clipboard.writeText(t.text || ''); toast('Текст послуги скопійовано.'); } catch (er) { toast('Не вдалося скопіювати — виділіть текст вручну', 'err'); } };
    $('bzUp').onchange = e => packFileUp(t.id, e.target.files[0], bzLoad);
    $('bzDone').onclick = async () => {
      const num = $('bzNo').value.trim(), date = $('bzDt').value; if (!num || !date) return;
      busy(true); try {
        await api('inv.mark', { tripId: t.id, num, date });
        if (P) await api('save', { sheet: 'Рейси', row: { 'Рейс ID': t.id, 'Акт і рахунок готові': new Date().toISOString(), 'Затвердив акт': me.name } });
        toast('✔ ' + esc(t.id) + ': рахунок № ' + esc(num) + (P ? ' — логіст бачить' : '')); bzSel = ''; await bzLoad();
      } catch (er) { toast(esc(er.message), 'err'); } finally { busy(false); }
    };
  }
  /* ── Головна бухгалтера (v48): невеликий дашборд з дій, що вже є для ролі (inv, debts, expense) — без нових прав ── */
  /** v55: у бухгалтера — «Передано від логістів: зробити акт і рахунок». */
  async function packBoxLoad() {
    const box = $('packBox'); if (!box) return; const nav = navSeq;
    box.innerHTML = '<section class="hw pkq"><div class="hw-h"><h2>Передано від логістів — акт і рахунок</h2></div><p class="muted small">Завантажую…</p></section>';
    let r; try { r = await api('pack.list'); } catch (e) { box.innerHTML = '<section class="hw pkq"><div class="hw-h"><h2>Передано від логістів</h2></div><p class="msg">' + esc(errT(e)) + '</p></section>'; return; }
    if (nav !== navSeq || $('home').hidden) return;
    const L = r.list || [];
    box.innerHTML = '<section class="hw pkq"><div class="hw-h"><h2>Передано від логістів — акт і рахунок <span class="count-pill">' + L.length + '</span></h2></div>' + (L.length ? '<ul class="pkql">' + L.map(t => '<li class="' + (t.lvl || '') + '"><div><b>' + esc(t.id) + '</b> ' + esc((t.from || '?') + ' → ' + (t.to || '?')) + '<div class="muted small">' + esc([t.client, t.unload ? 'розвантажено ' + dd(t.unload) : '', 'передав ' + (t.by || '—') + (t.since ? ' ' + dd(t.since) : '')].filter(Boolean).join(' · ')) + '</div>' +
      (t.files.length ? '<div class="small">' + t.files.map(f => '<button type="button" class="pk-num" data-pkfl="' + esc(f.id) + '" data-pkt="' + esc(t.id) + '" data-pkn="' + esc(f.name) + '">' + esc(f.name) + '</button>').join(' · ') + '</div>' : '') + '</div>' +
      '<div class="pka"><label class="btn small pkup">Прикріпити файл<input type="file" accept="application/pdf,image/*" data-pkup="' + esc(t.id) + '" hidden></label><button type="button" class="btn small primary" data-pkdone="' + esc(t.id) + '">Акт і рахунок готові</button></div></li>').join('') + '</ul>' : '<p class="hcalm">Усе зроблено — нових рейсів від логістів немає.</p>') + '</section>';
    box.querySelectorAll('[data-pkup]').forEach(inp => inp.onchange = () => packFileUp(inp.dataset.pkup, inp.files[0], packBoxLoad));
    box.querySelectorAll('[data-pkfl]').forEach(b => b.onclick = () => packFileGet(b.dataset.pkt, b.dataset.pkfl, b.dataset.pkn));
    box.querySelectorAll('[data-pkdone]').forEach(b => b.onclick = async () => { busy(true); try { await api('save', { sheet: 'Рейси', row: { 'Рейс ID': b.dataset.pkdone, 'Акт і рахунок готові': new Date().toISOString(), 'Затвердив акт': me.name } }); toast('✔ Акт і рахунок готові — логіст бачить'); packBoxLoad(); } catch (e) { toast(esc(errT(e)), 'err'); } finally { busy(false); } });
  }
  async function buhLoad() {
    const box = $('buhBox'); if (!box) return; const nav = navSeq;
    let c = null; try { c = JSON.parse(store.get('buh_' + me.login) || 'null'); } catch (e) {}
    const draw = (v, loading) => {
      const card = (key, title, go, body) => '<button type="button" class="hw bcard2" data-buh="' + go + '" aria-labelledby="bk-' + key + '"><span class="hw-h"><span class="bk-h" id="bk-' + key + '">' + esc(title) + '</span><span class="hgo" aria-hidden="true">›</span></span>' + body + '</button>';
      const sk = '<span class="hsk" aria-hidden="true"><i></i><i></i></span>';
      const inv = v && v.inv, db = v && v.debts, ex = v && v.exp;
      box.innerHTML = '<div class="buhg">' +
        card('inv', 'До виставлення', 'inv', inv ? '<span class="bk-n tnum">' + inv.n + '</span><span class="bk-s">' + plural(inv.n, 'рейс', 'рейси', 'рейсів') + ' без рахунку</span>' + (inv.blocked ? '<span class="tag warn">заблоковано: ' + inv.blocked + '</span>' : inv.n ? '<span class="tag ok">усі можна виставити</span>' : '') : (loading ? sk : '<span class="muted small">немає даних</span>')) +
        card('debts', 'Боржники', 'debts', db ? '<span class="bk-n tnum">' + db.clients + '</span><span class="bk-s">' + plural(db.clients, 'клієнт', 'клієнти', 'клієнтів') + ' з простроченням</span><span class="bk-m">' + esc(frTxt(db.sum)) + '</span>' : (loading ? sk : '<span class="muted small">немає даних</span>')) +
        card('exp', 'Витрати водіїв', 'exp', ex ? '<span class="bk-n tnum">' + ex.fresh + '</span><span class="bk-s">на перевірку</span>' + (ex.ask ? '<span class="tag warn">з питанням: ' + ex.ask + '</span>' : '') : (loading ? sk : '<span class="muted small">немає даних</span>')) + '</div>';
    };
    draw(c, true);
    const [inv, db, ex] = await Promise.all([api('inv').catch(() => null), api('debts').catch(() => null), api('expense', { days: 31 }).catch(() => null)]);
    if (nav !== navSeq || $('home').hidden) return;
    const v = { inv: inv && inv.todo ? { n: inv.todo.length, blocked: inv.todo.filter(x => x.check).length } : null,
      debts: db && db.clients ? { clients: db.clients.filter(g => Object.keys(g.recent || {}).length).length, sum: (db.total && db.total.recent) || {} } : null,
      exp: ex && ex.list ? { fresh: ex.list.filter(x => !x.status || x.status === 'нова').length, ask: ex.list.filter(x => x.status === 'питання').length } : null };
    try { store.set('buh_' + me.login, JSON.stringify(v)); } catch (e) {}
    draw(v, false);
  }
  $('homeWork').addEventListener('click', e => { const b = e.target.closest('[data-buh]'); if (!b || !me || me.role !== 'бухгалтер') return; const a = b.dataset.buh; if (a === 'inv') openInv(); else if (a === 'debts') openDebts(); else openExp(); });
  /** Рейс із заявки: повний рядок заявки → та сама форма «Новий рейс», що з таблиці заявок. */
  async function orderToTrip(zid) {
    if (!canTrip()) return toast('Створювати рейси можуть логіст, керівник і бухгалтер.');
    busy(true); let z = null;
    try { const r = await api('list', { sheet: 'Заявки', filter: { 'Заявка ID': zid } }); z = r && r.rows && r.rows[0]; } catch (e) { toast(esc(errT(e)), 'err'); } finally { busy(false); }
    if (!z) return toast('Заявку ' + esc(zid) + ' не знайдено — оновіть дошку.', 'err');
    tripForm(null, { order: z });
  }
  /* Журнал змін рейсу (етап 2 дизайну): хто, коли, що було → що стало. Логісту — без зарплатних полів (сервер). */
  async function jrnLoad(tid, box) {
    box.innerHTML = '<p class="muted small">Завантажую…</p>';
    try {
      const r = await api('trip.journal', { tripId: tid }), l = r.list || [];
      if (!l.length) { box.innerHTML = '<p class="muted small">Змін через програму ще не було.</p>'; return; }
      const row = j => '<li><span class="jr-at">' + esc(tkTime(j.at)) + '</span> <b>' + esc(j.who.replace(/ \([^)]*\)$/, '')) + '</b> · ' + esc(j.col) +
        (j.was || j.now ? ': <span class="jr-was">' + esc(j.was || '—') + '</span> → ' + esc(j.now || '—') : '') + '</li>';
      box.innerHTML = '<ul class="jr-list">' + l.slice(0, 15).map(row).join('') + '</ul>' + (l.length > 15 ? '<button type="button" class="btn small" id="jrMore">Ще ' + (l.length - 15) + '</button>' : '');
      const m = box.querySelector('#jrMore'); if (m) m.onclick = () => { box.querySelector('.jr-list').innerHTML = l.map(row).join(''); m.remove(); };
    } catch (e) { box.innerHTML = errBox(e); }
  }
  /* ── Бокова панель рейсу (P2): клік по рядку на широкому екрані — деталі справа, дошка лишається на місці ── */
  let bPanelX = null, bPanelFrom = null, bPanelSeq = 0;
  const bWide = () => window.innerWidth >= 1200;
  /** З-009 (02.12): бічна панель «sticky» мала висоту на весь екран від своєї верхньої точки — на короткій сторінці (1 рядок на Дошці)
   *  низ панелі виходив за край вікна і до нього не догорнути. Висота = від верху панелі до низу вікна, з відступом. */
  function bpFit() {
    const p = $('bPanel'); if (!p || p.hidden || !bWide()) { if (p) p.style.maxHeight = ''; return; }
    const top = Math.max(0, p.getBoundingClientRect().top); p.style.maxHeight = Math.max(320, innerHeight - top - 12) + 'px';
  }
  document.addEventListener('click', e => { if (e.target.closest('[data-echext]')) { e.preventDefault(); echExtOpen(); } });
  addEventListener('resize', () => bpFit()); addEventListener('scroll', () => bpFit(), { passive: true });
  function markPanelRow() { document.querySelectorAll('#m51List [data-mid]').forEach(r => r.setAttribute('aria-pressed', String(!$('bPanel').hidden && !!bPanelX && r.dataset.mid === bPanelX.id)));
    m51Side();
    document.querySelectorAll('#bRows tr.brow').forEach(r => { const on = !$('bPanel').hidden && bPanelX && r.dataset.truck === bPanelX.id; r.classList.toggle('sel', on); const o = r.querySelector('.bopen'); if (o) o.setAttribute('aria-expanded', String(on)); }); }
  function bPanelClose() {
    const p = $('bPanel'); if (p.hidden) return; p.hidden = true; p.innerHTML = ''; document.body.classList.remove('bpanel-on', 'bpanel-full'); navAuto(); markPanelRow();
    const f = bPanelX && document.querySelector('#bRows tr[data-truck="' + bPanelX.id + '"] .bopen, #m51List [data-mid="' + bPanelX.id + '"]'); bPanelX = null; if (f) f.focus(); else if (bPanelFrom) try { bPanelFrom.focus(); } catch (e) {}
  }
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !e.defaultPrevented && !$('bPanel').hidden && !document.querySelector('.ask-wrap') && !navOpenNow && $('userPop').hidden && !$('gs').contains(e.target)) { e.preventDefault(); e.stopImmediatePropagation(); bPanelClose(); } });
  /* ── v50 (П1, дизайн v0.3): панель рейсу як у прототипі — шапка, «Рух зараз», «Що не закрито», хронологія статусів ── */
  const hTxt = min => { min = Math.max(0, Math.round(min)); const h = Math.floor(min / 60), m = min % 60; return h ? h + ' год' + (m ? ' ' + String(m).padStart(2, '0') + ' хв' : '') : m + ' хв'; };   // v57.1: час за кермом — завжди годинами («44 год 47 хв з 90», не «1 дн з 90»)
  const durTxt = min => { min = Math.max(0, Math.round(min)); if (min < 60) return min + ' хв'; if (min < 1440) { const h = Math.floor(min / 60), m = min % 60; return h >= 10 || !m ? h + ' год' : h + ' год ' + String(m).padStart(2, '0') + ' хв'; } return Math.floor(min / 1440) + ' дн'; };
  const hhmm = iso => { const d = new Date(iso); return isNaN(d) ? '' : pad2(d.getHours()) + ':' + pad2(d.getMinutes()); };
  const whenTxt = iso => { const d = new Date(iso); if (isNaN(d)) return ''; return d.toDateString() === new Date().toDateString() ? hhmm(iso) : tkTime(iso); };
  /** Рух машини зараз (Freetrack, FT_POS): «їде 2 год 10 хв» / «стоїть 1 год 07 хв». Без позиції — null (не вигадуємо). */
  function bMove(x) {
    const P = board && board.pos, p = P && P.trucks && P.trucks[x.id]; if (!p) return null;
    const from = p.moving ? p.moveFrom : p.since, min = from ? (Date.now() - new Date(from)) / 60000 : null;
    return { moving: !!p.moving, min, place: String(p.place || '').replace(/^≈ /, ''), stale: !!P.stale, at: P.at, speed: p.speed, lat: p.lat, lon: p.lon,
      text: (p.moving ? 'їде' : 'стоїть') + (min != null && min >= 0 ? ' ' + durTxt(min) : '') };
  }
  const BP_ICO = { go: ST_ICO.go, stop: PROB.trip, file: PROB.doc, alert: PROB.drv, pin: PROB.gps, clock: PROB.trip, ok: 'M5 12l5 5L20 7', back: 'M15 6l-6 6 6 6', x: 'M6 6l12 12M18 6L6 18', plus: 'M12 5v14M5 12h14', folder: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z', phone: 'M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2' };
  const CUR_S = { EUR: '€', USD: '$', PLN: 'zł', UAH: 'грн' };
  const money0 = n => Math.round(n).toLocaleString('uk-UA').replace(/ /g, ' ');
  function bFreight(t) {
    if (!t.freight) return '';
    const cur = t.cur || 'EUR', r = board && board.rates && board.rates[cur];
    return '<span class="num">' + money0(t.freight) + ' ' + esc(CUR_S[cur] || cur) + '</span>' + (cur !== 'UAH' && r ? ' <span class="muted" title="курс НБУ' + (board.rates.date ? ' на ' + esc(board.rates.date) : '') + ': ' + esc(String(r)) + '">= ' + money0(t.freight * r) + ' грн</span>' : '');
  }
  const bpSec = (h, body, attrs) => '<section class="bp-sec"' + (attrs || '') + '>' + (h ? '<h3>' + h + '</h3>' : '') + body + '</section>';
  /** v53.2: розділ, що згортається (власниця: усе, що довше 2 рядків, — згортати); стан пам'ятаємо. sum — коротко в заголовку, коли згорнуто. */
  const bpOpen = (k, def) => { const v = store.get('bpo_' + k); return v ? v === '1' : !!def; };
  const bpSecC = (k, h, body, attrs, sum, def) => '<details class="bp-sec bp-col" data-bpk="' + k + '"' + (attrs || '') + (bpOpen(k, def) ? ' open' : '') + '><summary><h3>' + h + '</h3>' + (sum ? '<span class="bp-sum">' + sum + '</span>' : '') + '</summary>' + body + '</details>';
  /** v53.2: стан важливого одним рядком значків — видно з першого погляду (водій, черга, RMPD, адреси, дата розвантаження, документи). */
  /** v57.1: папка з документами рейсу на Диску (бот «Заявки → рейси» кладе туди заявку й файли). Вікно відкриваємо одразу — інакше браузер заблокує. */
  async function tripFolderOpen(tid) {
    const w = window.open('', '_blank'); if (w) try { w.document.write('<p style="font:16px system-ui;padding:24px">Шукаю папку рейсу ' + esc(tid) + '…</p>'); } catch (e) {}
    try { const r = await api('trip.folder', { tripId: tid });
      if (r.url) { if (w) w.location.href = r.url; else location.href = r.url; } else { if (w) w.close(); toast(esc(r.hint || 'Папку рейсу не знайдено'), 'err'); } }
    catch (e) { if (w) w.close(); toast(esc(errT(e)), 'err'); }
  }
  /** v57.1: шапка панелі — номер машини великим, причіп, водій, телефон (або «додати»), дзвінок. */
  function bpWho(x, dName, ph, xBtn) {
    const tel = ph ? ph.replace(/[^\d+]/g, '') : '';
    return '<div class="bp-who2"><span class="plate ua big">' + esc(x.id) + '</span>' + (x.trailer ? '<span class="plate trl" title="причіп">' + esc(x.trailer) + '</span>' : '') +
      '<b class="bp-wname">' + (dName ? esc(dName) : 'водія не вказано') + '</b>' +
      (tel ? '<a class="btn small bp-call" href="tel:' + esc(tel) + '" aria-label="Зателефонувати водію">' + svgI(BP_ICO.phone) + '</a>' : '') + xBtn + '</div>' +
      '<div class="bp-wsub">' + (ph ? '<a class="link link-quiet" href="tel:' + esc(tel) + '">' + esc(ph) + '</a>' : 'телефону немає' + (isOffice() ? ' · <a href="#" class="link" data-bpph>додати</a>' : '')) + '</div>';
  }
  /** v57.1: етапи рейсу смужкою (ті ж, що на дошці): завантаження з датою · кордон · розвантаження з датою або «≈ оцінка». */
  function bpStages(x, t, ct) {
    const r = mRow(x), S = r.k === 'i' ? [['load', 'Завант.'], ['tob', 'До кордону'], ['brd', 'Кордон'], ['tou', 'Після'], ['unl', 'Розвант.']] : [['load', 'Завантаження'], ['dmov', 'В дорозі'], ['unl', 'Розвантаження']];
    const ci = Math.max(0, S.findIndex(q => q[0] === r.st)), est = !t.unload ? bUnlEst(x) : '';
    const sub = (k, i) => k === 'load' ? dd(t.load) : k === 'brd' ? esc(t.cross || '') : k === 'unl' ? (t.unload ? dd(t.unload) : ct ? '<button type="button" class="bunl" data-bpo2="unl" title="Оцінка — дати розвантаження немає">≈ ' + dd(est) + '</button>' : '≈ ' + dd(est)) : i === ci && r.guess ? '≈ за GPS' : i === ci && r.at ? esc(r.at.split(',')[0]) : '';
    return '<ol class="bp-stg' + (r.lvl ? ' ' + r.lvl : '') + '" aria-label="Етап: ' + esc(M_STN[r.st] || '') + '">' + S.map((q, i) => '<li class="' + (i < ci ? 'done' : i === ci ? 'cur' : '') + '"><span>' + q[1] + '</span><em>' + sub(q[0], i) + '</em></li>').join('') + '</ol>';
  }
  /** 05.12 (власниця): логіст позначає, що для рейсу потрібна довідка про транспортні витрати для митниці (до і після кордону) — бухгалтер бачить її у «Зробити». */
  function bpCertKv(t, can) {
    if (!t || t.order || hKindC(t.type, t.cross) !== 'i') return '';   // міжнародний — і коли пункт пропуску ще не вписано
    const st = t.certDone ? '<span class="tok">видано ' + esc(dd(t.certDone)) + '</span>' : t.cert ? '<span>потрібна — у бухгалтера</span>' : '<span class="muted">не потрібна</span>';
    return bpKv('Довідка для митниці', st + (can && !t.certDone ? ' <button type="button" class="bp-a linkbtn" data-bpcert="' + esc(t.id) + '" data-on="' + (t.cert ? '' : '1') + '">' + (t.cert ? 'не потрібна' : 'потрібна') + '</button>' : ''));
  }
  document.addEventListener('click', async e => { const b = e.target.closest && e.target.closest('[data-bpcert]'); if (!b) return; e.preventDefault();
    const on = !!b.dataset.on, id = b.dataset.bpcert; busy(true);
    try { await api('save', { sheet: 'Рейси', row: { 'Рейс ID': id, 'Довідка для митниці': on ? new Date().toISOString().slice(0, 10) : '' } });
      (board && board.trucks || []).forEach(x => [x.trip, x.next].forEach(t => { if (t && t.id === id) t.cert = on ? new Date().toISOString().slice(0, 10) : ''; }));
      toast(on ? '✔ Бухгалтер побачить: потрібна довідка для митниці' : 'Довідку знято'); const kv = b.closest('div, dd'); if (kv) b.outerHTML = on ? '<span class="tok">позначено</span>' : '<span class="muted">знято</span>'; }
    catch (er) { toast(esc(er.message), 'err'); } finally { busy(false); } });
  /** З-023: рядок «Черга» в картці рейсу. */
  function bpQKv(x, can) {
    const q = qInfo(x); if (!q) return '';
    const cls = q.lvl === 'warn' ? 'tw' : q.lvl === 'ok' ? 'tok' : '';
    return bpKv('Черга', '<span class="' + cls + '">' + esc(q.long) + '</span> <span class="muted small">· ' + esc(q.src) + '</span>' +
      (q.link ? ' <a class="bp-a" target="_blank" rel="noopener" href="' + esc(q.link) + '">Черга ↗</a>' : ''));
  }
  function bpStrip(x, t) {
    const c = (lv, sym, txt, tip) => '<span class="bps ' + lv + '"' + (tip ? ' title="' + esc(tip) + '"' : '') + '><i aria-hidden="true">' + sym + '</i>' + txt + '</span>';
    const out = [], age = STEP_AGE(x), intl = hKindC(t.type, t.cross) === 'i';
    out.push(t.st && t.st.event ? c(age > 24 ? 'bad' : age > 12 ? 'warn' : 'ok', '●', 'Водій: ' + esc(t.st.event) + ' <small>' + esc(durTxt(age * 60)) + ' тому</small>', 'Останній крок водія')
      : c('warn', '○', 'Водій: кроків ще немає', 'Водій не відмічав кроки в програмі'));
    if (intl && qE(x)) out.push(c(qE(x).state === 'викликано' ? 'ok' : 'neu', '⏳', esc(echTxt(qE(x))) + (x.heldBy ? ' · тримає ' + esc(x.heldBy.by) : ''), 'єЧерга'));
    else { const qi = qInfo(x); if (qi && qi.need && qNear(x)) out.push(c('warn', '⏳', 'у черзі не зареєстровано', 'єЧерга: листів про реєстрацію немає')); else if (qi && !qi.need) out.push(c('neu', '⏳', 'Черга: ' + esc(qi.short), qi.src)); }
    if (!t.rmpd && t.rmpdMaybe && intl) out.push(c('neu', '?', 'RMPD: перевірте, чи потрібен', 'Маршрут не визначено — RMPD потрібен лише через Польщу'));
    if (t.rmpd) out.push(t.rmpd === 'ok' ? c('ok', '✓', 'RMPD') : t.rmpd === 'warn' ? c('warn', '≠', 'RMPD ≠ CMR') : t.rmpd === 'none' ? c('bad', '✕', 'RMPD немає') : c('neu', '…', 'RMPD перевіряється'));
    const P = bProbs(x);
    if (P.some(q => q.k === 'addr')) out.push(c('bad', '✕', 'адрес немає', 'Рейс без адрес для водія'));
    if (!t.unload) out.push(c('warn', '✕', 'дата розвантаження'));
    if (bpUnloaded(t) && !t.pack && !t.handoff && !t.order) out.push(c('warn', '!', 'не передано в бухгалтерію'));
    else if (t.pack && t.pack.step !== 'got') out.push(c(t.pack.lvl || 'neu', '▤', esc(t.pack.label.split(' — ')[0])));
    const dn = P.filter(q => q.k === 'doc' || q.k === 'tir'); if (dn.length) out.push(c(dn.some(q => q.urgent) ? 'bad' : 'warn', '!', 'документи ' + dn.length, dn.map(q => q.t).join('; ')));
    return '<div class="bp-strip">' + out.join('') + '</div>';
  }
  const bpKv = (k, v) => v ? '<dt>' + esc(k) + '</dt><dd>' + v + '</dd>' : '';
  /* v52 (рішення 27.11): напрям визначає програма — у панелі тихо; кнопки вибору лише коли джерела розходяться або напрям невідомий */
  const DIR_SRC = { 'логіст': 'вказав логіст', 'RMPD': 'з RMPD', 'адреса замитнення': 'за адресою замитнення', 'адреса розмитнення': 'за адресою розмитнення', 'маршрут': 'за маршрутом' };
  function bpDirKv(t, wr) {
    const d = t && t.dir; if (!d) return '';
    const btns = wr && d.conflict ? ' <span class="bp-dirb">' + ['експорт', 'імпорт'].map(v => '<button type="button" class="btn small" data-bpdir="' + v + '">' + cap(v) + '</button>').join('') + '</span>' : '';
    return bpKv('Напрям', (d.v ? esc(d.v) + ' <span class="muted">· ' + esc(DIR_SRC[d.src] || d.src) + (d.ok ? ', збігається з ' + esc(d.ok) : '') + '</span>' : '') +
      (d.conflict ? '<span class="bp-dirw">' + esc(d.conflict) + '</span>' + btns : ''));
  }
  /** v53: кругорейс рейсу — тихо; номер ставить сервер (експорт — новий, імпорт/переїзд — поточний), по Україні — логіст сам. */
  function bpCircKv(t, wr, truck) {
    if (!t || t.order) return '';
    const c = t.circle || '', f = wr ? '<span class="bp-circf" hidden><input id="bpCirc" value="' + esc(c) + '" placeholder="напр. ' + esc((truck || '0000') + '-…') + '" size="10"> <button type="button" class="btn small" id="bpCircSave">Зберегти</button></span>' : '';
    if (!c && !wr) return '';
    return bpKv('Кругорейс', (c ? esc(c) : '<span class="muted">' + (t.dir && t.dir.v === 'імпорт' ? 'чекає експорт — з\'явиться, коли його внесуть' : 'не вказано') + '</span>') + (wr ? ' <button type="button" class="linkbtn" id="bpCircEd">' + (c ? 'змінити' : 'вказати') + '</button>' + f : ''));
  }
  function bpQueueSec(t, wr) {
    if (!t || !t.dir || t.dir.v !== 'експорт' || !t.qh) return '';
    const h = t.qh, reg = /зареєстр/i.test(t.q || ''), dis = wr ? '' : ' disabled';
    return bpSecC('q', 'Черга на експорт', '<p class="bp-qh ' + (h.lvl === 'bad' ? 'tb' : h.lvl === 'warn' ? 'tw' : '') + '">' + esc(h.line) + '<br><b>' + esc(h.text) + '</b></p>' +
      '<div class="bp-qf"><label>День виїзду<input type="date" id="bpQPlan" value="' + esc(t.plan || '') + '"' + dis + '></label>' +
      '<label class="ck"><input type="checkbox" id="bpQAgr"' + (t.agreed ? ' checked' : '') + dis + '> погоджено з керівником</label>' +
      '<label>Черга<select id="bpQSt"' + dis + '><option value="">не зареєстровано</option><option value="зареєстровано"' + (reg ? ' selected' : '') + '>зареєстровано</option></select></label>' +
      '<label id="bpQAtL"' + (reg ? '' : ' hidden') + '>Дата реєстрації<input type="date" id="bpQAt" value="' + esc(t.qAt || '') + '"' + dis + '></label>' +
      (wr ? '<button type="button" class="btn small" id="bpQSave">Зберегти</button>' : '') + '</div>', '', esc(h.text), true);
  }
  /** v55: шлях рейсу після розвантаження — пакет документів (рішення 28.11): передано → акт і рахунок → [перевірка клієнтом] → надіслано (НП/email) → отримано (ТТН сама). */
  /* v56.2 (власниця 28.11): розвантажено = логіст підтвердив «розвантажено» водія, або дата розвантаження вже настала (логіст поставив дату — рахується як розвантажено).
     Сам крок водія без підтвердження — «Водій розвантажився — підтвердіть». */
  const bpUnloaded = t => !!t && !t.order && (!!t.unlOk || (!!t.unload && t.unload <= isoDay(new Date())));
  const bpDrvUnl = t => !!t && !t.order && !bpUnloaded(t) && /розвантажено/i.test((t.st && t.st.event) || '');
  const PK_STEPS = [['handed', 'Передано'], ['docs', 'Акт і рахунок'], ['review', 'Перевірка клієнтом'], ['sent', 'Надіслано'], ['got', 'Отримано']];
  let bpSendOpen = false;
  function bpHandoff(t, tid) {
    if (!t || t.order || !me) return '';
    const P = t.pack || (t.handoff ? { step: 'handed', label: 'У бухгалтерії — акт і рахунок', since: String(t.handoff).slice(0, 10) } : null);
    const lg = ['адмін', 'керівник', 'логіст'].indexOf(me.role) >= 0 && !me.viewAs, bh = ['адмін', 'керівник', 'бухгалтер'].indexOf(me.role) >= 0 && !me.viewAs;
    const at = ' data-pktid="' + esc(tid || t.id) + '"';
    if (!P && bpDrvUnl(t)) return lg ? '<section class="bp-sec bp-ho"' + at + '><span>Водій відмітив «розвантажено»' + (t.st.at ? ' ' + esc(tkTime(t.st.at)) : '') + ' — підтвердіть</span><button type="button" class="btn small primary" data-pka="unlok">Підтвердити розвантаження</button></section>' : '<section class="bp-sec bp-ho"' + at + '><span>Водій відмітив «розвантажено» — чекає підтвердження логіста</span></section>';
    if (!P) return bpUnloaded(t) && lg ? '<section class="bp-sec bp-ho"' + at + '><span>' + (bPanelX && bPanelX.trip && (tid || t.id) !== bPanelX.trip.id ? '<b>Попередній рейс ' + esc(tid || t.id) + '</b> · ' : '') + 'Розвантажено' + (t.unlOk ? ' · підтвердив ' + esc(t.unlBy || 'логіст') : t.unload ? ' ' + esc(dd(t.unload)) : '') + ' — передайте бухгалтеру для акту й рахунку</span><button type="button" class="btn small primary" data-pka="hand">Передати в бухгалтерію</button></section>' : '';
    const ci = PK_STEPS.findIndex(x => x[0] === P.step);
    const steps = '<ol class="pks">' + PK_STEPS.map((x, i) => '<li class="' + (i < ci || (P.step === 'sent' && x[0] === 'review') ? 'done' : i === ci ? 'cur' + (P.lvl ? ' ' + P.lvl : '') : '') + (x[0] === 'review' ? ' opt' : '') + '">' + esc(x[1]) + '</li>').join('') + '</ol>';
    const files = (P.files || []).length ? '<p class="pkf">' + P.files.map(f => '<button type="button" class="pk-num" data-pkfl="' + esc(f.id) + '" data-pkn="' + esc(f.name) + '">' + esc(f.name) + '</button>').join(' · ') + '</p>' : '';
    const A = [];
    if (P.step === 'handed') { if (bh) A.push('<button type="button" class="btn small primary" data-pka="docs">Акт і рахунок готові</button>', '<label class="btn small pkup">Прикріпити файл<input type="file" accept="application/pdf,image/*" data-pkup hidden></label>'); if (lg) A.push('<button type="button" class="linkbtn" data-pka="unhand">Скасувати передачу</button>'); }
    if (P.step === 'docs') { if (lg) A.push('<button type="button" class="btn small" data-pka="review">На перевірку клієнту</button>', '<button type="button" class="btn small primary" data-pka="send">Надіслано клієнту…</button>'); if (bh) A.push('<label class="btn small pkup">Прикріпити файл<input type="file" accept="application/pdf,image/*" data-pkup hidden></label>'); }
    if (P.step === 'review' && lg) A.push('<button type="button" class="btn small primary" data-pka="send">Клієнт погодив — надіслано…</button>', '<button type="button" class="btn small" data-pka="fix">Правки — назад бухгалтеру</button>');
    if (P.step === 'sent' && lg) A.push('<button type="button" class="btn small" data-pka="fix">Клієнт знайшов помилку</button>');
    const send = bpSendOpen && (P.step === 'docs' || P.step === 'review') ? '<div class="pksend"><label><input type="radio" name="pkHow" value="Нова пошта" checked> Нова пошта</label><label><input type="radio" name="pkHow" value="email"> email</label>' +
      '<label class="pkttn">ТТН<input id="pkTtn" inputmode="numeric" placeholder="20450000000000" maxlength="20"></label><button type="button" class="btn small primary" data-pka="sent">Зберегти</button><button type="button" class="linkbtn" data-pka="sendx">Скасувати</button></div>' : '';
    const sub = P.step === 'sent' && P.np ? ' · НП: ' + esc(P.np) : P.since ? ' · з ' + esc(dd(P.since)) : '';
    return '<section class="bp-sec bp-pack" data-pktid="' + esc(tid || t.id) + '"><h3>Документи для оплати' + (tid && tid !== (bPanelX && bPanelX.trip && bPanelX.trip.id) ? ' · рейс ' + esc(tid) : '') + '</h3>' + steps + '<p class="pkl' + (P.lvl ? ' ' + P.lvl : '') + '">' + esc(P.label) + sub + '</p>' + files + (A.length ? '<div class="pka">' + A.join('') + '</div>' : '') + send + '</section>';
  }
  async function packAct(tid, a, t) {
    const now = new Date().toISOString(), F = {
      hand: [{ 'Передано в бухгалтерію': now, 'Передав у бухгалтерію': me.name }, '✔ Рейс ' + tid + ' передано в бухгалтерію'],
      unhand: [{ 'Передано в бухгалтерію': '', 'Передав у бухгалтерію': '' }, 'Передачу скасовано'],
      docs: [{ 'Акт і рахунок готові': now, 'Затвердив акт': me.name }, '✔ Акт і рахунок готові — логіст бачить'],
      review: [{ 'На перевірці в клієнта': now }, '✔ Позначено: на перевірці в клієнта'],
      fix: [{ 'Акт і рахунок готові': '', 'Затвердив акт': '', 'На перевірці в клієнта': '', 'Пакет надіслано': '', 'Спосіб надсилання': '', 'ТТН НП': '', 'Статус ТТН': '' }, 'Повернуто бухгалтеру на правки']
    };
    if (a === 'unlok') { const x = bPanelX, tt = t || (x && [x.trip, x.last, x.prev].find(y => y && y.id === tid)), at = tt && tt.st && tt.st.at;
      return bpTripSave(tid, { 'Розвантаження підтверджено': now, 'Підтвердив розвантаження': me.name, 'Дата розвантаження': at ? isoDay(new Date(at)) : isoDay(new Date()) }, '✔ Розвантаження підтверджено — можна передавати в бухгалтерію'); }
    if (a === 'send') { bpSendOpen = true; const x = bPanelX; if (x) bPanelOpen(x, null, tid); setTimeout(() => npChips('pkTtn', tid), 60); return; }
    if (a === 'sendx') { bpSendOpen = false; const x = bPanelX; if (x) bPanelOpen(x, null, tid); return; }
    if (a === 'sent') {
      const how = (document.querySelector('input[name="pkHow"]:checked') || {}).value || 'Нова пошта', ttn = ($('pkTtn') ? $('pkTtn').value : '').replace(/\D/g, '');
      if (how === 'Нова пошта' && !/^\d{14}$/.test(ttn)) return toast('ТТН Нової пошти — 14 цифр', 'err');
      bpSendOpen = false; return bpTripSave(tid, { 'Пакет надіслано': now, 'Спосіб надсилання': how, 'ТТН НП': how === 'Нова пошта' ? ttn : '' }, '✔ Надіслано' + (ttn ? ' · ТТН ' + ttn + ' — статус підтягнеться сам' : ''));
    }
    if (F[a]) return bpTripSave(tid, F[a][0], F[a][1]);
  }
  async function packFileUp(tid, file, after) {
    if (!file) return; if (file.size > 10 * 1024 * 1024) return toast('Файл завеликий — до 10 МБ', 'err');
    busy(true); try { const data = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = () => no(new Error('Не вдалося прочитати файл')); r.readAsDataURL(file); });
      await api('pack.file.add', { tripId: tid, name: file.name, mime: file.type || 'application/pdf', data }); toast('✔ Файл «' + esc(file.name) + '» прикріплено'); if (after) after(); }
    catch (e) { toast(esc(errT(e)), 'err'); } finally { busy(false); }
  }
  async function packFileGet(tid, fid, name) {
    busy(true); try { const r = await api('pack.file', { tripId: tid, fileId: fid });
      const bin = atob(r.data), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      const f = new File([u], r.name || name, { type: r.mime || 'application/pdf' });
      if (hPhone() && navigator.canShare && navigator.canShare({ files: [f] })) { busy(false); try { await navigator.share({ files: [f], title: name }); } catch (e) { if (e.name === 'NotAllowedError') toast('Файл готовий — натисніть ще раз, щоб надіслати'); } return; }
      const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 5000);
    } catch (e) { toast(esc(errT(e)), 'err'); } finally { busy(false); }
  }
  async function bpTripSave(tid, row, okMsg) {
    try { busy(true); await api('save', { sheet: 'Рейси', row: Object.assign({ 'Рейс ID': tid }, row) }); toast(okMsg || '✔ Збережено');
      if (mOn()) logLoad(true); else openBoard(true); }
    catch (e) { toast(esc(errT(e)), 'err'); } finally { busy(false); }
  }
  /** «Рух зараз»: одразу з позиції дошки; «Було» і км — після board.moves. */
  function bpMoveHtml(x, mv, mvx) {
    const cur = mv || null, km = mvx && mvx.km;
    if (!cur) return '<p class="muted bp-nodata">Немає даних Freetrack про цю машину' + (x.gps ? ' · ' + esc(gpsText(x.gps)) : '') + '.</p>';
    const link = cur.lat != null ? 'https://www.google.com/maps?q=' + cur.lat + ',' + cur.lon : '';
    return '<div class="bp-move"><span class="bp-mi ' + (cur.moving ? 'go' : 'stop') + '">' + svgI(cur.moving ? BP_ICO.go : BP_ICO.clock) + '</span><div><div class="m1">' + esc(cap(cur.text)) + (cur.moving && cur.speed ? ' <span class="muted">· ' + esc(cur.speed) + ' км/год</span>' : '') + '</div>' +
      '<div class="m2">' + (link ? '<a class="link link-quiet" target="_blank" rel="noopener" href="' + link + '" title="Відкрити на карті">' + esc(cur.place || 'на карті') + '</a>' : esc(cur.place)) + (cur.stale ? ' · <span class="bpw">дані давні (вночі не оновлюється)</span>' : '') + '</div></div>' +
      (km ? '<span class="bp-km">проїхала ' + (km.today ? 'сьогодні' : 'вчора') + '<br><b>' + esc(km.km) + ' км</b></span>' : '') + '</div>';
  }
  const MV_T = { drive: 'В дорозі', stop: 'Стоянка', short: 'Зупинка', rest: 'Відпочинок', cust: 'Митниця' };
  function bpHistHtml(segs) {
    return '<ul class="bp-mh">' + segs.map(s => '<li><span class="tm">' + esc(whenTxt(s.from)) + (s.ongoing ? ' → зараз' : '–' + esc(hhmm(s.to))) + '</span><i class="k ' + esc(s.type) + '" aria-hidden="true"></i><span><b>' + esc(MV_T[s.type] || s.type) + ' ' + esc(durTxt(s.min)) + '</b>' +
      (s.place ? ' · ' + esc(s.place) : '') + (s.step ? ' <span class="sub">— крок водія «' + esc(s.step) + '»</span>' : '') + '</span></li>').join('') + '</ul>';
  }
  /** Сітка/панель: на ≥ 1200 — картка праворуч у сітці дошки; вужче — на весь екран із «‹ Дошка». */
  async function bPanelOpen(x, from) {
    if (!bPanelX || bPanelX.id !== x.id) bpSendOpen = false;
    const p = $('bPanel'), seq = ++bPanelSeq; bPanelX = x; bPanelFrom = from || null;
    const onHome = !$('home').hidden && !!$('m51Side'), host = onHome ? $('m51Side') : document.querySelector('#board .bwork');   // v51: та сама панель — і на головній логіста
    if (host && p.parentNode !== host) host.appendChild(p);
    const t = x.trip, tid = t && !t.order ? t.id : '', office = ['адмін', 'керівник', 'логіст'].indexOf(me.role) >= 0, ro = !!me.viewAs, wr = office && !ro, ct = canTrip() && !ro;   // v51: у «Подивитися як…» — без кнопок змін
    const dName = x.drivers.map(d => d.name).join(', '), ph = (x.drivers.find(d => d.phone) || {}).phone || '';
    const mv = bMove(x);
    const back = '<div class="bp-mback"><button type="button" class="bp-back">' + svgI(BP_ICO.back) + (onHome ? 'Машини' : 'Дошка') + '</button></div>';
    const lgH = LKA.indexOf(me.role) >= 0 && lgMany() ? '<div class="bp-lg" id="bpLg">' + bpLgHtml(x) + '</div>' : '';   // v51: «Мої машини» — закріплення
    const fit = !tid && typeof mFit === 'function' ? mFit(x) : null;
    const fitH = fit ? bpSec('Що далі', '<div class="qc bp-fit"><div class="top2"><span>Підходить <span class="plate trl">' + esc(fit.trailer || '?') + '</span></span><span>' + (fit.waitDays ? 'чекає ' + fit.waitDays + ' дн' : 'сьогодні') + '</span></div><p><b>' + tripText(fit) + '</b><br><span class="muted">' + esc([fit.load && 'завантажено ' + dd(fit.load), fit.cargo].filter(Boolean).join(' · ')) + '</span></p>' +
      '<div class="row1"><span class="muted small">те саме місто: ' + esc(fit.from || '') + '</span>' + (canQueue() ? '<button type="button" class="btn small primary" data-bpfit="' + esc(fit.id) + '">Призначити</button>' : '') + '</div></div>') : '';
    const xBtn = '<button type="button" class="bp-x" aria-label="Закрити панель (Esc)">' + svgI(BP_ICO.x) + '</button>';
    const plates = '<div class="bp-plates"><span class="plate ua">' + esc(x.id) + '</span>' + (x.trailer ? '<span class="plate trl" title="причіп">' + esc(x.trailer) + '</span>' : '') +
      (dName ? '<span class="bp-who">' + esc(dName) + '</span>' : '<span class="muted">водія не вказано</span>') + (ph ? ' · <a class="link link-quiet" href="tel:' + esc(ph.replace(/[^\d+]/g, '')) + '">' + esc(ph) + '</a>' : '') + '</div>';
    const docs = bProbs(x).filter(q => q.k === 'doc' || q.k === 'tir');
    const freeAt = tid && !x.next ? (t.unload || bUnlEst(x)) : '';   // v57.1: «Далі» без наступного рейсу — коли й де звільниться
    const nextH = x.next ? bpSec('Далі', '<div class="bp-next"><b>' + dd(x.next.load) + ' ' + tripText(x.next) + '</b> <span class="muted">' + (x.next.order ? 'заявка ' + esc(x.next.id) + (x.next.status ? ' · ' + esc(x.next.status) : '') : esc(x.next.id)) + '</span>' +
      (x.next.order && ct ? '<div><button type="button" class="btn small" data-bpz="' + esc(x.next.id) + '">Створити рейс із заявки</button></div>' : !x.next.order ? '<div><a href="#" class="tlink" data-trip="' + esc(x.next.id) + '">Відкрити ' + esc(x.next.id) + '</a></div>' : '') + '</div>') : '';
    const nextNo = !x.next && tid ? bpSec('Далі', '<div class="bp-next bp-none"><span><b>Немає наступного рейсу</b><br><span class="muted">звільняється ' + (t.unload ? '' : '≈ ') + esc(dd(freeAt)) + (t.to ? ' · ' + esc(t.to) : '') + '</span></span>' + (ct ? '<button type="button" class="btn small" data-bpnew="' + esc(x.id) + '">+ Наступний рейс</button>' : '') + '</div>') : '';
    const docH = docs.map(q => '<li class="' + (q.urgent ? 'bad' : 'warn') + '"><span class="bp-m" aria-hidden="true">✕</span><span>' + esc(q.t) + '</span></li>').join('');
    const echH = '<li><span class="bp-m" aria-hidden="true">·</span><span>' + (x.ech ? esc(echShort(x.ech).replace(/^єЧерга:\s*/, 'єЧерга: ')) : (() => { const qi = qInfo(x); return qi ? 'єЧерга: ' + esc(qi.long) : 'єЧерга: листів немає'; })()) + '</span>' + (() => { const pl = (x.ech && x.ech.plate) || echLatin(x.plate); return pl ? '<a class="bp-a" target="_blank" rel="noopener" href="https://echerha.gov.ua?plate_number=' + encodeURIComponent(pl) + '">Черга ↗</a>' : ''; })() + '</li>';
    const holdH = bpHoldHtml(x);   // v56.6: «тримає чергу для…»
    const drvH = x.dist ? '<div class="bp-dist" id="bpDist">' + bDistHtml(x) + '</div>' : '';   // 01.12: час водія — окремим розділом «Час водія» (bpDrvSec), не тут
    if (x.dist && x.dist.km > 0) setTimeout(async () => {   // v57.1: точні км дорогою за Google (сервер кешує 15 хв)
      try { const r = await api('dist.exact', { truck: x.id }); const el = $('bpDist'); if (r && r.km) { bExact[x.id] = { key: x.dist.key, km: r.km, eta: r.eta }; document.querySelectorAll('#bRows tr[data-truck="' + x.id + '"] .bdist').forEach(b => b.outerHTML = bDistHtml(x)); } if (seq !== bPanelSeq || !el || r.none || !r.km) return;
        const h = Math.floor(r.min / 60), m = r.min % 60;
        el.innerHTML = '<div class="bdist"><b>' + r.km.toLocaleString('uk-UA') + ' км</b> дорогою до ' + esc(r.to) + (r.name ? ' · ' + esc(r.name) : '') + (x.dist.next ? ' <span class="muted">(наступний рейс)</span>' : '') + '</div>' + (r.eta ? '<div class="bp-eta">прибуде ≈ <b>' + esc(etaTxt(r.eta)) + '</b>' + (r.eta10 ? ' <span class="muted">· з подовженою зміною 10 год ≈ ' + esc(etaTxt(r.eta10)) + '</span>' : '') + '</div><div class="muted small">' + (h ? h + ' год ' : '') + m + ' хв за кермом за Google + перерви й відпочинок водія; без черги на кордоні, заборон руху у вихідні й годин роботи складу</div>' : '<div class="muted small">≈ ' + (h ? h + ' год ' : '') + m + ' хв за кермом за Google, без перерв і відпочинку водія</div>');
      } catch (e) {} }, 50);
    const drvBtn = x.drive && x.drive.worker ? '<button class="btn tdrv" data-tdrv="' + esc(x.drive.worker) + '" data-truck="' + esc(x.id) + '" data-name="' + esc(dName) + '">Час водія</button>' : '';
    p.hidden = false; document.body.classList.add('bpanel-on'); document.body.classList.toggle('bpanel-full', !bWide()); navAuto(); markPanelRow();
    bpFit();
    if (!tid) {   // без поточного рейсу: машина, останній рейс, «Далі», документи
      const l = x.last;
      p.innerHTML = back + '<section class="bp-sec bp-top"><div class="bp-ttl"><h2 id="bpTitle">Машина ' + esc(x.id) + '</h2>' + badgeOf(x) + xBtn + '</div>' + plates +
        '<div class="bp-big">' + bStateHtml(x) + '</div>' + (l ? '<div class="bp-sub">останній рейс ' + tripLink(l) + ' · ' + tripText(l) + (l.unload ? ' · розвантаження ' + dd(l.unload) : '') + '</div>' : '') + lgH + '</section>' +
        (l ? bpHandoff(l, l.id) : '') +   // v56.2: пакет і «підтвердити розвантаження» для останнього рейсу
        bpSec('Рух зараз' + (mv && mv.at ? ' <span class="bp-cap">GPS ' + esc(hhmm(mv.at)) + '</span>' : ''), bpMoveHtml(x, mv) + drvH) + bpDrvSec(x) + fitH + nextH +
        bpSec('Документи і черга', '<ul class="bp-list">' + (docH || '<li><span class="bp-m">✓</span><span>Документи — без зауважень</span></li>') + echH + holdH + '</ul>') +
        '<div class="bp-act">' + (ct ? '<button type="button" class="primary" data-bpnew="' + esc(x.id) + '">+ Новий рейс для ' + esc(x.id) + '</button>' : '') + drvBtn + '</div>';
      bindPanel(x, null); p.scrollTop = 0; p.focus({ preventScroll: true }); return;
    }
    const ev = t.st && t.st.event, intl = !!t.cross && echIntl(t.type, t.cross);
    p.innerHTML = back + '<section class="bp-sec bp-top">' + bpWho(x, dName, ph, xBtn) +   // v57.1: спершу машина, водій і зв'язок; рейс — маршрутом, номер дрібно
      '<h2 id="bpTitle" class="bp-rt"><span class="sr">Рейс ' + esc(tid) + ': </span>' + esc(t.from || '?') + ' → ' + esc(t.to || '?') + '</h2>' +
      '<div class="bp-rsub">' + [t.client ? esc(String(t.client).split(',')[0]) : '', t.freight ? bFreight(t).replace(/ <span class="muted"[^]*$/, '') : '', '<span class="muted">' + esc(tid) + '</span>'].filter(Boolean).join(' · ') + '</div>' + bpStages(x, t, ct) +
      '<details class="bp-col bp-kvd" data-bpk="kv"' + (bpOpen('kv', false) ? ' open' : '') + '><summary><span class="bp-sum">' + esc([t.type, t.cross, t.dir && t.dir.v].filter(Boolean).join(' · ')) + '</span><span class="bp-more">деталі рейсу</span></summary>' +
      '<dl class="bp-kv">' + bpKv('Клієнт', esc(t.client || '')) + bpKv('Тип', esc([t.type, t.adr ? 'АДР' : ''].filter(Boolean).join(', '))) + bpKv('Перехід', esc(t.cross || '')) + bpQKv(x, office && !ro) + bpCertKv(t, ct && !ro) + bpDirKv(t, wr) + bpCircKv(t, wr, x.id) + bpKv('Фрахт', bFreight(t)) + (t.cont ? bpKv('Контейнер', esc([t.cont.n, t.cont.term && 'термінал ' + t.cont.term, t.cont.ret && 'повернути: ' + t.cont.ret + (t.cont.by ? ' до ' + dd(t.cont.by) : '')].filter(Boolean).join(' · '))) : '') +
        bpKv('Дати', 'завантаження ' + (dd(t.load) || '?') + ' · розвантаження ' + (t.unload ? dd(t.unload) : '<span class="bpr">не вказано</span>' + (ct ? ' <button type="button" class="bp-a linkbtn" data-bpo2="unl">поставити</button>' : ''))) + '</dl></details>' + lgH + '</section>' + bpHandoff(t, tid) +
      bpSecC('mv', 'Рух зараз' + (mv && mv.at ? ' <span class="bp-cap">GPS ' + esc(hhmm(mv.at)) + '</span>' : ''), '<div id="bpMoveNow">' + bpMoveHtml(x, mv) + '</div>' + drvH, ' id="bpMoveSec"', esc(mv ? (mv.moving ? 'їде' : 'стоїть') + (mv.min != null && mv.min >= 0 ? ' ' + durTxt(mv.min) : '') + (mv.place ? ' · ' + mv.place : '') : 'немає GPS'), true) +
      bpDrvSec(x) + '<section class="bp-sec"><details class="bp-fold" id="bpMv" open><summary>План до розвантаження · рух і зупинки</summary><div id="bpMvBody"><p class="muted small">Завантажую…</p></div></details></section>' + bpQueueSec(t, wr) +
      bpSecC('open', 'Що зробити <span class="count-pill" id="bpOpenN">…</span>', '<ul class="bp-open" id="bpProb"><li class="muted"><span></span><span>Перевіряю RMPD, адреси, проблеми…</span></li></ul>', ' id="bpOpenSec"', '', true) +
      (x.prev ? bpHandoff(x.prev, x.prev.id) : '') +   // v57.1: попередній рейс — після «Що зробити», з номером
      bpSecC('st', 'Статуси водія', '<ol class="bp-tl2" id="bpSteps"></ol><div id="bpMark"></div>', '', esc(t.st && t.st.event ? cap(t.st.event) + ' · ' + durTxt(STEP_AGE(x) * 60) + ' тому' : ''), false) + (nextH || nextNo) +
      '<section class="bp-sec"><details class="bp-fold" id="bpMore"><summary>Документи · RMPD · адреси · історія змін</summary><h4 class="bp-h">Перед кордоном</h4><ul class="bp-list" id="bpBorder"><li class="muted"><span class="bp-m">…</span><span>Перевіряю RMPD і адреси…</span></li>' + docH + echH + holdH + '</ul>' +
        '<h4 class="bp-h">Історія змін</h4><div id="bpJrn"><button type="button" class="btn small" id="bpJrnB">Хто і що змінював</button></div></details></section>' +
      ((office && echIntl(t.type, t.cross) && t.dir && t.dir.v === 'експорт') || drvBtn ? '<section class="bp-sec bp-more">' + (office && echIntl(t.type, t.cross) && t.dir && t.dir.v === 'експорт' ? '<button type="button" class="btn small" id="bpEch">Підготувати реєстрацію в єЧергу</button>' : '') + (drvBtn ? drvBtn.replace('class="btn tdrv"', 'class="btn small tdrv"') : '') + '</section>' : '') +
      '<div class="bp-act">' + (ct ? '<button type="button" class="btn" id="bpEdit">' + svgI('M4 20h4L19 9l-4-4L4 16zM14 6l4 4') + 'Виправити</button>' : '') + '<button type="button" class="btn" data-tfold="' + esc(tid) + '">' + svgI(BP_ICO.folder) + 'Документи рейсу</button><button type="button" class="linkbtn bp-fullk" id="bpFull">Повна картка ↗</button>' +
'</div>';
    bindPanel(x, tid); p.scrollTop = 0; p.focus({ preventScroll: true });   // v51: на головній сторінка не стрибає
    $('bpJrnB').onclick = () => jrnLoad(tid, $('bpJrn'));
    let st = null, td = null, mvx = null;
    try { [st, td, mvx] = await apiBatch([{ action: 'trip.status', tripId: tid, who: true }, { action: 'tripdoc', tripId: tid }, { action: 'board.moves', truck: x.id, tripId: tid }]); } catch (e) { st = e; }
    if (seq !== bPanelSeq || p.hidden) return;
    if (st instanceof Error || !st) { $('bpProb').innerHTML = '<li class="bad"><span></span><span>' + esc((st && st.message) || 'Не вдалося завантажити') + '</span></li>'; $('bpOpenN').textContent = '?'; return; }
    if (td instanceof Error) td = null; if (mvx instanceof Error) mvx = null;
    const reload = async () => { if (onHome) await hBoardFetch(true, hLive(navSeq, me.login)); else await openBoard(true); const nx = board && board.trucks.find(y => y.id === x.id); if (nx) bPanelOpen(nx, bPanelFrom); };
    const steps = st.steps || [], last = steps.map(s => !!s.at).lastIndexOf(true), done = k => steps.some(s => s.step === k && s.at);
    const passed = last >= 0 && ['кордон пройдено', 'розмитнення', 'на розвантаженні', 'розвантажено'].indexOf(steps[last].step) >= 0;
    const r = (td && td.rmpd) || st.rmpd, a = (td && td.addr) || st.addr || {}, need = (td && td.need) || [];
    // «Рух зараз» — поточний відрізок і «Було» / «План»
    if (mvx && mvx.km) $('bpMoveNow').innerHTML = bpMoveHtml(x, mv, mvx);
    const e = x.ech, plan = [], passedG = passed || !!(intl && x.dist && /^(uncust|unload)$/.test(x.dist.key));   // v57.1: кордон позаду за GPS — пройдені точки не червоним
    const aTxt = k => a[k] ? '<a class="link link-quiet" target="_blank" rel="noopener" href="' + esc(mapsUrl(a[k])) + '">' + esc(a[k]) + '</a>' : '<span class="bpr">адреса не вписана</span>' + (wr ? ' <button type="button" class="bp-a linkbtn" data-bpa>вписати</button>' : '');   // 01.12 (власниця): вписати адресу просто з плану
    if (intl && !passedG && !done('замитнення') && last < steps.findIndex(s => s.step === 'замитнення')) plan.push(['—', 'Замитнення', aTxt('cOut')]);
    if (intl && !done('на кордоні') && !passedG) plan.push([e && e.call ? '≈ ' + whenTxt(e.call) : e && e.eta ? esc(e.eta) : '—', 'Кордон ' + esc(t.cross), e ? '<span class="sub">єЧерга' + (e.queue ? ' №' + esc(e.queue) : '') + ' · ' + esc(e.state) + (e.call ? ', виклик о ' + esc(hhmm(e.call)) : '') + '</span>' : '<span class="sub">єЧерга: листів немає</span>']);
    const atNow = k => !!(x.dist && x.dist.key === k && x.dist.km === 0);   // З-022: машина вже в точці за GPS — «зараз», а не оцінка від хибних км
    if (intl && !done('розмитнення') && !(x.dist && x.dist.key === 'unload')) plan.push([atNow('uncust') ? 'зараз' : '—', 'Розмитнення', (atNow('uncust') ? '<span class="tok">машина на місці</span> · ' : '') + aTxt('cIn')]);
    if (!done('на розвантаженні') && !done('розвантажено')) plan.push([atNow('unload') ? 'зараз' : t.unload ? dd(t.unload) : '≈ ' + dd(bUnlEst(x)), 'Розвантаження', (atNow('unload') ? '<span class="tok">машина на місці</span> · ' : '') + esc(t.to || '') + ' · ' + aTxt('unload')]);
    const segs = (mvx && mvx.segs) || [];
    $('bpMvBody').innerHTML = (plan.length ? '<div class="mh-h">План</div><ul class="bp-mh">' + plan.map(q => '<li><span class="tm">' + q[0] + '</span><i class="k plan" title="заплановано" aria-hidden="true"></i><span><b>' + q[1] + '</b> · ' + q[2] + '</span></li>').join('') + '</ul>' : '') +
      (segs.length ? '<div class="mh-h">Було (Freetrack)</div>' + bpHistHtml(segs.slice(0, 4)) + (segs.length > 4 ? '<details class="bp-fold"><summary>ще ' + (segs.length - 4) + ' відрізків</summary>' + bpHistHtml(segs.slice(4)) + '</details>' : '') : '<p class="muted small">Відрізків руху Freetrack за останню добу немає.</p>');
    // «Що не закрито»: що блокує кордон — першим
    const open = [];
    const row = (cls, ico, txt, sub, act) => open.push('<li><span class="' + cls + '">' + svgI(ico) + '</span><span>' + txt + (sub ? '<span class="s">' + sub + '</span>' : '') + '</span>' + (act || '<span></span>') + '</li>');
    const nearB = !!(e && /черз|готуйт|виклик/.test(e.state)) || !!(x.gpsHint && /кордон/.test(x.gpsHint.step || ''));
    if (r && !passed && r.state === 'none') row('bpr', BP_ICO.file, 'RMPD не надіслано', nearB ? 'біля кордону — першим' : 'потрібен до кордону · надішліть у бот RMPD', '<button type="button" class="btn small" data-bpo="rmpd">Відкрити</button>');
    if (r && !passed && r.state === 'warn') row('bpr', BP_ICO.file, 'RMPD: ' + esc(r.label), 'розбіжність із CMR', '<button type="button" class="btn small" data-bpo="rmpd">Звірити</button>');
    const probs = (st.problems || []).filter(q => q.state !== 'вирішено'), canAns = q => me.role !== 'логіст' || q.owner !== 'керівник';
    probs.forEach(q => {
      const main = q.state !== 'в роботі' ? ['в роботі', 'Взяти в роботу'] : canAns(q) ? ['вирішено', 'Закрити…'] : null;
      const more = [q.state !== 'в роботі' && canAns(q) ? ['вирішено', 'вирішено…'] : null, me.role === 'логіст' && q.owner !== 'керівник' ? ['керівнику', 'керівнику…'] : null].filter(Boolean);
      row('bpr', BP_ICO.alert, esc(q.text), 'проблема водія · ' + esc(whenTxt(q.at)) + ' · ' + esc(q.state || 'нова') + (q.owner === 'керівник' ? ' · вирішує керівник' : '') + (q.answer ? ' · відповідь: ' + esc(q.answer) : '') +
        (wr ? more.map(m => ' · <button type="button" class="linkbtn" data-bpa="' + m[0] + '" data-pid="' + esc(q.id) + '">' + m[1] + '</button>').join('') : ''),
        wr && main ? '<button type="button" class="btn small" data-bpa="' + main[0] + '" data-pid="' + esc(q.id) + '">' + main[1] + '</button>' : '');
    });
    const miss = Object.keys(ADDR_L).filter(k => need.indexOf(k) >= 0 && !a[k]);
    if (miss.length) row('bpw', BP_ICO.pin, 'Адреси: бракує ' + miss.length, esc(miss.map(k => ADDR_L[k].toLowerCase()).join(', ')), wr ? '<button type="button" class="btn small" data-bpo="addr">Вписати</button>' : '');
    if (!t.unload) row('bpw', BP_ICO.clock, 'Дата розвантаження не вказана', '≈ ' + esc(dd(bUnlEst(x))) + ' · ' + esc(bEstWhy(t)), ct ? '<button type="button" class="btn small" data-bpo="unl">Поставити</button>' : '');
    docs.forEach(q => row(q.urgent ? 'bpr' : 'bpw', BP_ICO.file, esc(cap(String(q.t).replace(/(\d\d\.\d\d)\.\d{4}/, '$1'))), q.k === 'tir' ? 'ТІР' : 'документ машини', ''));   // v57.1: документи — тут, а не лише в «Перед кордоном»
    $('bpOpenN').textContent = open.length; $('bpOpenN').className = 'count-pill' + (open.length ? ' bad' : ' ok');
    { const sec = $('bpOpenSec'); if (sec) sec.hidden = !open.length; }   // v55: нуль мовчить (дизайнер, 2-й раунд)
    $('bpProb').innerHTML = open.length ? open.join('') : '<li class="bp-allok"><span class="bpg">' + svgI(BP_ICO.ok) + '</span><span>Усе закрито</span><span></span></li>';
    // v51: на телефоні червоне (RMPD біля кордону, проблема водія) — вище за «Рух зараз»
    if (window.innerWidth < 768 && open.some(h => h.indexOf('<span class="bpr">') === 4)) { const ms = $('bpMoveSec'), os = $('bpOpenSec'); if (ms && os) { ms.parentNode.insertBefore(os, ms); os.classList.add('bp-first'); } }
    // «Статуси» — вертикальна хронологія: хто (водій / офіс за водія · ім'я), поточний — «N год тому», майбутні — план
    const who = s => s.by === 'водій' ? 'водій' : s.by === 'офіс' ? 'офіс за водія' + (s.name ? ' · ' + esc(s.name) : '') : '';
    const planOf = s => s.step === 'на кордоні' && e && (e.call || e.eta) ? 'план ' + (e.call ? whenTxt(e.call) : esc(e.eta)) : s.step === 'на розвантаженні' ? 'план ' + (t.unload ? dd(t.unload) : 'не вказано') : '';
    const li = [];
    if (st.planned) li.push('<li class="done"><span class="dot"></span><span class="nm">Заплановано</span><small>' + esc(tkTime(st.planned.at)) + '<span class="wh">офіс' + (st.planned.name ? ' · ' + esc(st.planned.name) : '') + '</span></small></li>');
    steps.forEach((s, i) => {
      const nm = '<span class="nm">' + esc(cap(s.step)) + '</span>';
      if (i === last) li.push('<li class="now" aria-current="step"><span class="dot"></span>' + nm + '<small><b>' + esc(tkTime(s.at)) + '</b><span class="wh">' + [who(s), durTxt((Date.now() - new Date(s.at)) / 60000) + ' тому'].filter(Boolean).join(' · ') + '</span></small></li>');
      else if (i < last) li.push('<li class="' + (s.at ? 'done' : 'skp') + '"><span class="dot"></span>' + nm + '<small>' + (s.at ? esc(tkTime(s.at)) + '<span class="wh">' + who(s) + '</span>' : 'пропущено') + '</small></li>');
      else { const pl = planOf(s), g = x.gpsHint && x.gpsHint.step === s.step ? 'GPS: ' + esc(x.gpsHint.text.replace(/^за GPS — /, '')) : '';
        li.push('<li class="todo"><span class="dot"></span>' + nm + '<small>' + (pl || '—') + (g ? '<span class="wh">' + g + '</span>' : '') + '</small></li>'); }
    });
    $('bpSteps').innerHTML = li.join(''); $('bpSteps').setAttribute('aria-label', 'Кроки рейсу: ' + (last + 1) + ' з ' + steps.length);
    // «Перед кордоном» (у згортці): RMPD, усі адреси з картою, документи, єЧерга
    const bl = (cls, m, txt, act) => '<li class="' + cls + '"><span class="bp-m" aria-hidden="true">' + m + '</span><span>' + txt + '</span>' + (act || '') + '</li>';
    let bh = r ? bl(r.state === 'ok' ? 'ok' : r.state === 'warn' || r.state === 'none' ? 'bad' : 'warn', r.state === 'ok' ? '✓' : r.state === 'none' ? '✕' : '!', 'RMPD: ' + esc(r.label) + (passed ? ' <span class="muted">(кордон пройдено)</span>' : ''), r.file ? '<button type="button" class="bp-a linkbtn" data-rmpd="' + esc(tid) + '" data-ver="' + esc(r.ver) + '">Відкрити</button>' : '') : bl('', '·', 'RMPD: для цього рейсу не потрібен');
    Object.keys(ADDR_L).forEach(k => { if (a[k]) bh += bl('ok', '✓', ADDR_L[k] + ': ' + esc(a[k]), '<a class="bp-a" target="_blank" rel="noopener" href="' + esc(mapsUrl(a[k])) + '">Карта ↗</a>');
      else if (need.indexOf(k) >= 0) bh += bl('bad', '✕', ADDR_L[k] + (k === 'load' || k === 'unload' ? ' — водій бачить лише місто' : ' — водій не бачить нічого'), wr ? '<button type="button" class="bp-a linkbtn" data-bpad="' + k + '">Вписати</button>' : ''); });
    $('bpBorder').innerHTML = bh + docH + echH + bpHoldHtml(x);
    $('bpBorder').querySelectorAll('[data-rmpd]').forEach(b => b.onclick = () => rmpdOpen(b.dataset.rmpd, b.dataset.ver));
    const addrSave = async ks => {
      const v = await askForm(ks.length > 1 ? 'Адреси для водія' : ADDR_L[ks[0]] + ': точна адреса', ks.map(k => ({ id: k, label: ADDR_L[k], ph: 'вулиця, місто, індекс — або посилання з карти' })), 'Зберегти', 'Порожні поля не змінюються. Водій побачить адреси в «Навігації».');
      if (!v || !ks.some(k => v[k])) return;
      const addr = {}; Object.keys(ADDR_L).forEach(j => addr[j] = (v[j] || a[j] || '').trim());
      busy(true); try { await api('trip.addr', { tripId: tid, addr }); toast('✔ Адресу збережено — водій бачить «Навігацію».'); board = null; try { store.set('boardCache', ''); } catch (er) {} await reload(); }
      catch (er) { toast(esc(er.message), 'err'); } finally { busy(false); } };
    $('bpBorder').querySelectorAll('[data-bpad]').forEach(b => b.onclick = () => addrSave([b.dataset.bpad]));
    $('bpProb').querySelectorAll('[data-bpo]').forEach(b => b.onclick = async () => {
      const k = b.dataset.bpo;
      if (k === 'addr') return addrSave(miss);
      if (k === 'rmpd') { if (r && r.file) return rmpdOpen(tid, r.ver); bPanelClose(); return openTrip(tid, onHome ? 'home' : 'board'); }
      if (k === 'unl') { const v = await askForm('Дата розвантаження · ' + tid, [{ id: 'd', label: 'Розвантаження', type: 'date', req: true, value: bUnlEst(x) }], 'Поставити', 'Вписано ' + bEstWhy(t) + '. Змініть, якщо знаєте точну.'); if (!v || !v.d) return;
        busy(true); try { await api('save', { sheet: 'Рейси', row: { 'Рейс ID': tid, 'Дата розвантаження': v.d }, opId: 'UNL-' + newId().slice(0, 16) }); toast('✔ Дату розвантаження поставлено.'); board = null; try { store.set('boardCache', ''); } catch (er) {} await reload(); }
        catch (er) { toast(esc(er.message), 'err'); } finally { busy(false); } }
    });
    p.querySelectorAll('[data-bpa]').forEach(b => b.onclick = () => addrSave(miss));
    p.querySelectorAll('[data-bpo2="unl"]').forEach(b => b.onclick = () => { const o = $('bpProb').querySelector('[data-bpo="unl"]'); if (o) o.click(); });   // v57.1: «≈ дата» у смужці етапів
    if (wr && st.next) { $('bpMark').innerHTML = '<button type="button" class="btn small bp-mark" id="bpMarkB">Відмітити за водія: «' + esc(ST_LABEL[st.next] || cap(st.next)) + '»</button>';
      $('bpMarkB').onclick = async () => { if (!await ask('Відмітити за водія «' + (ST_LABEL[st.next] || st.next) + '»?', 'У кроці буде позначка «офіс за водія».', 'Відмітити')) return;
        busy(true); try { await api('trip.status.add', { tripId: tid, event: st.next, opId: 'OM-' + newId().slice(0, 16) }); await reload(); } catch (er) { toast(esc(er.message), 'err'); } finally { busy(false); } }; }
    if (document.documentElement.dataset.mvOpen) $('bpMv').open = true;
    $('bpProb').querySelectorAll('[data-bpa]').forEach(b => b.onclick = async () => {
      const state = b.dataset.bpa; let text = '';
      if (state === 'вирішено') { text = await askText('Як вирішили?', 'Напр. EX передали, митниця пропустила', 'Вирішено'); if (!text) return; }
      if (state === 'керівнику') { text = await askText('Що потрібно від керівника?', 'Напр. ремонт за рахунок фірми? клієнт вимагає штраф', 'Передати'); if (text === null || text === undefined) return; }
      busy(true); try { await api('trip.problem.answer', { tripId: tid, problemId: b.dataset.pid, state, text, opId: 'PA-' + newId().slice(0, 16) });
        toast(state === 'вирішено' ? '✔ Проблему закрито — водій бачить відповідь.' : state === 'керівнику' ? '✔ Передано керівнику.' : '✔ Водій бачить, що проблема в роботі.');
        await reload(); }
      catch (er) { toast(esc(er.message), 'err'); } finally { busy(false); } });
  }
  document.addEventListener('toggle', e => { const d = e.target; if (d && d.dataset && d.dataset.bpk) store.set('bpo_' + d.dataset.bpk, d.open ? '1' : '0'); }, true);   // v53.2: пам'ятаємо згорнуте/розгорнуте
  const b2t = (el, tid) => { const h = el.closest('[data-pktid]'); return h ? h.dataset.pktid : tid; };
  function bindPanel(x, tid) {
    try { bpDrvBind(x); } catch (e) {}
    { const p = $('bPanel'); if (p && !p._hold) { p._hold = 1;   // делегування: блок черги домальовується пізніше (bpBorder)
      p.addEventListener('click', e => { const b = e.target.closest('[data-hold]'); if (b && bPanelX) bpHoldSet(bPanelX, b.dataset.hold); });
      p.addEventListener('change', e => { const sl = e.target.closest('[data-holdsel]'); if (sl && sl.value && bPanelX) bpHoldSet(bPanelX, sl.value); }); } }
    { const p = $('bPanel');   // v52: напрям при розбіжності; «Черга на експорт»
      p.querySelectorAll('[data-bpdir]').forEach(b => b.onclick = () => bpTripSave(tid, { 'Напрям': b.dataset.bpdir }, '✔ Напрям: ' + b.dataset.bpdir));
      p.querySelectorAll('[data-pka]').forEach(b => b.onclick = () => packAct(b2t(b, tid), b.dataset.pka));   // v55: пакет документів
      p.querySelectorAll('[data-pkup]').forEach(inp => inp.onchange = () => packFileUp(b2t(inp, tid), inp.files[0], () => { if (mOn()) logLoad(true); else openBoard(true); }));
      p.querySelectorAll('[data-pkfl]').forEach(b => b.onclick = () => packFileGet(b2t(b, tid), b.dataset.pkfl, b.dataset.pkn));
      const ce = p.querySelector('#bpCircEd'); if (ce) ce.onclick = () => { const f = p.querySelector('.bp-circf'); f.hidden = !f.hidden; if (!f.hidden) p.querySelector('#bpCirc').focus(); };
      const cs = p.querySelector('#bpCircSave'); if (cs) cs.onclick = () => { const v = p.querySelector('#bpCirc').value.trim(); bpTripSave(tid, { 'Кругорейс ID': v }, v ? '✔ Кругорейс: ' + v : '✔ Кругорейс прибрано'); };
      if ($('bpQSt')) $('bpQSt').onchange = () => { $('bpQAtL').hidden = !$('bpQSt').value; if ($('bpQSt').value && !$('bpQAt').value) $('bpQAt').value = isoDay(new Date()); };
      if ($('bpQSave')) $('bpQSave').onclick = () => bpTripSave(tid, { 'Дата виїзду': $('bpQPlan').value, 'Виїзд погоджено': $('bpQAgr').checked ? 'так' : '', 'Черга': $('bpQSt').value, 'Дата реєстрації в черзі': $('bpQSt').value ? $('bpQAt').value : '' }, '✔ Чергу збережено'); }
    const p = $('bPanel');
    p.querySelector('.bp-x').onclick = bPanelClose; p.querySelectorAll('.bp-back').forEach(b => b.onclick = bPanelClose);
    p.querySelectorAll('[data-bpz]').forEach(b => b.onclick = () => orderToTrip(b.dataset.bpz));
    p.querySelectorAll('[data-bpnew]').forEach(b => b.onclick = () => tripForm(null, { truck: b.dataset.bpnew }));
    p.querySelectorAll('[data-tfold]').forEach(b => b.onclick = () => tripFolderOpen(b.dataset.tfold));
    p.querySelectorAll('[data-bpph]').forEach(b => b.onclick = e => { e.preventDefault(); bPanelClose(); location.hash = '#drivers'; toast('Телефон водія вписується в картці водія'); });
    const from = p.closest('#home') ? 'home' : 'board';
    if ($('bpFull')) $('bpFull').onclick = () => { bPanelClose(); openTrip(tid, from); };
    p.querySelectorAll('[data-bplg]').forEach(b => b.onclick = () => bpLgSet(x, b.dataset.bplg));   // v51: «Закріпити за мною / Відкріпити»
    p.querySelectorAll('[data-bpfit]').forEach(b => b.onclick = () => queueAssign(((board && board.queue) || []).find(z => z.id === b.dataset.bpfit), x.id));
    if ($('bpEch')) $('bpEch').onclick = () => echPrepOpen(tid);
    if ($('bpEdit')) $('bpEdit').onclick = async () => { busy(true); let r = null; try { const l = await api('list', { sheet: 'Рейси', filter: { 'Рейс ID': tid } }); r = l && l.rows && l.rows[0]; } catch (e) { toast(esc(errT(e)), 'err'); } finally { busy(false); }
      if (r) tripForm(r); };
  }
  /* ── Масово: дати розвантаження для рейсів без них (P2) ── */
  function unlMass(first) {
    const l = (board ? board.trucks : []).filter(bNoUnl); if (!l.length) return;
    if (first) l.sort((a, c) => (c.id === first) - (a.id === first));
    const today = new Date(); const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const w = document.createElement('div'); w.className = 'ask-wrap';
    w.innerHTML = '<div class="ask tsheet unlsheet" role="dialog" aria-modal="true" aria-labelledby="unlT"><h2 id="unlT">Дати розвантаження</h2><p class="muted small">Рейси на дошці без дати розвантаження. Впишіть дату там, де знаєте, — порожні не змінюються. Коли водій відмітив «розвантажено», дату підставлено.</p>' +
      l.map((x, i) => { const s = x.trip.st, pre = s && s.event === 'розвантажено' && s.at ? iso(new Date(s.at)) : (first && x.id !== first ? '' : bUnlEst(x));   // v57.1: оцінку вписано — логіст лише перевіряє
        return '<div class="unlrow"><label for="unl' + i + '"><span class="plate ua">' + esc(x.id) + '</span> <b>' + tripText(x.trip) + '</b> <span class="muted">' + esc(x.trip.id) + ' · завантаження ' + dd(x.trip.load) + '</span></label><input type="date" id="unl' + i + '" data-unl="' + esc(x.trip.id) + '" min="' + esc(x.trip.load || '') + '" max="' + iso(new Date(today.getTime() + 60 * 864e5)) + '" value="' + pre + '"></div>'; }).join('') +
      '<p class="msg" role="alert" id="unlMsg"></p><div class="ask-btns"><button class="btn" data-a="0">Скасувати</button><button class="primary" data-a="1">Зберегти</button></div></div>';
    const close = () => { w.remove(); try { $('bUnlBtn').focus(); } catch (e) {} };
    w.onclick = async e => {
      if (e.target === w || e.target.closest('[data-a="0"]')) return close();
      if (!e.target.closest('[data-a="1"]')) return;
      const todo = [...w.querySelectorAll('[data-unl]')].filter(i => i.value); if (!todo.length) { $('unlMsg').textContent = 'Не вписано жодної дати.'; return; }
      busy(true); let ok = 0; const bad = [];
      for (const i of todo) { try { await api('save', { sheet: 'Рейси', row: { 'Рейс ID': i.dataset.unl, 'Дата розвантаження': i.value }, opId: 'UNL-' + newId().slice(0, 16) }); ok++; i.closest('.unlrow').classList.add('done'); i.disabled = true; } catch (er) { bad.push(i.dataset.unl + ': ' + er.message); } }
      busy(false);
      if (bad.length) { $('unlMsg').textContent = 'Не збережено: ' + bad.join('; '); } else close();
      toast('✔ Дати розвантаження: збережено ' + ok + (bad.length ? ', не вдалося ' + bad.length : '') + '.'); board = null; try { store.set('boardCache', ''); } catch (e) {} openBoard(true);
    };
    w.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } });
    dlgOpener = document.activeElement; document.body.appendChild(w); const f = w.querySelector('input'); if (f) f.focus();
  }
  /* єЧерга (листи єЧерги → Echerha.gs): короткий стан і посилання на сторінку черги за номером */
  function echLatin(p) { const m = { 'А': 'A', 'В': 'B', 'С': 'C', 'Е': 'E', 'Н': 'H', 'І': 'I', 'К': 'K', 'М': 'M', 'О': 'O', 'Р': 'P', 'Т': 'T', 'Х': 'X', 'У': 'Y' }; return String(p || '').toUpperCase().replace(/[\s-]/g, '').replace(/[АВСЕНІКМОРТХУ]/g, c => m[c]); }
  function hrs(h) { if (h == null || h === '') return ''; const d = Math.floor(h / 24), r = Math.round(h - d * 24); return d ? d + ' д ' + r + ' год' : r + ' год'; }
  function tm(iso) { if (!iso) return ''; const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleString('uk-UA', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); }
  /** v53.2: черга одним коротким рядком для рядка й панелі: «Черга: чекає 2 д 4 год» / «Черга: викликано 22:10» / «Черга: готуйтесь». */
  function echTxt(e) {
    if (!e) return '';
    return e.state === 'у черзі' ? 'Черга: чекає ' + hrs(e.waited) : e.state === 'готуйтесь' ? 'Черга: готуйтесь' + (e.eta ? ' · ' + e.eta : '') : e.state === 'викликано' ? 'Черга: викликано ' + tm(e.call) : 'Черга: скасовано';
  }
  function echShort(e) {
    if (!e) return '';
    if (e.state === 'у черзі') return 'єЧерга: чекає ' + hrs(e.waited) + (e.typical ? ' (зазвичай ' + hrs(e.typical.med) + ')' : '');
    if (e.state === 'готуйтесь') return 'єЧерга: готуйтесь' + (e.eta ? ', ' + e.eta : '');
    if (e.state === 'викликано') return 'єЧерга: викликано ' + tm(e.call) + (e.checkpoint ? ' · ' + e.checkpoint : '');
    return 'єЧерга: скасовано ' + tm(e.cancel);
  }
  function echRow(x) {
    const e = x.ech, plate = (e && e.plate) || echLatin(x.plate);
    const link = plate ? ' <a href="https://echerha.gov.ua?plate_number=' + encodeURIComponent(plate) + '" target="_blank" rel="noopener">Черга ↗</a>' : '';
    if (!e) return link ? '<div><span class="muted">єЧерга:</span> листів за 2 тижні немає ·' + link + '</div>' : '';
    const parts = [esc(e.state)];
    if (e.checkpoint || e.typicalAt) parts.push(esc(e.checkpoint || e.typicalAt));
    if (e.reg) parts.push('зареєстровано ' + tm(e.reg));
    if (e.state === 'у черзі') parts.push('чекає ' + hrs(e.waited) + (e.typical ? ' · зазвичай ' + hrs(e.typical.p25) + '–' + hrs(e.typical.p75) + ' (' + e.typical.n + ' записів)' : ''));
    if (e.call) parts.push('викликано ' + tm(e.call));
    if (e.eta) parts.push('орієнтовно ' + esc(e.eta));
    if (e.cancel) parts.push('скасовано ' + tm(e.cancel) + (e.reason ? ' (' + esc(e.reason) + ')' : ''));
    return '<div><span class="muted">єЧерга:</span> ' + parts.join(' · ') + ' ·' + link + '</div>';
  }
  /** З-023 (власниця 04.12): стан черги єЧерги для рейсу — у картці рейсу, на Дошці й у Конвеєрі.
   *  Є листи єЧерги → їхній стан; кордон уже позаду → нічого; позначка логіста «зареєстровано» → вона; експорт без реєстрації → «не зареєстровано». */
  function qInfo(x) {
    const t = x && x.status === 'trip' && x.trip && !x.trip.order ? x.trip : null;
    if (!t || !echIntl(t.type, t.cross)) return null;
    const e = qE(x), r = mRow(x), after = r.st === 'tou' || r.st === 'unl' || !!(x.dist && /^(uncust|unload)$/.test(x.dist.key || ''));
    const plate = (e && e.plate) || echLatin(x.plate), link = plate ? 'https://echerha.gov.ua?plate_number=' + encodeURIComponent(plate) : '';
    if (after || (t.dir && t.dir.v === 'імпорт' && r.st !== 'load')) return null;   // імпорт після завантаження: черга в листах — від порожнього виїзду, вже не про цей рейс
    if (e) {
      const cp = e.checkpoint || e.typicalAt || t.cross || '';
      const short = e.state === 'у черзі' ? ['у черзі', hrs(e.waited), cp].filter(Boolean).join(' · ') : e.state === 'готуйтесь' ? 'готуйтесь' + (e.eta ? ' · в\'їзд ≈ ' + e.eta : '') : e.state === 'викликано' ? 'викликано ' + tm(e.call) + (cp ? ' · ' + cp : '') : e.state === 'скасовано' ? 'скасовано ' + tm(e.cancel) : String(e.state || '');
      const parts = [e.state, cp];
      if (e.reg) parts.push('зареєстровано ' + tm(e.reg));
      if (e.state === 'у черзі' && e.waited != null && e.waited !== '') parts.push('чекає ' + hrs(e.waited) + (e.typical ? ' (зазвичай ' + hrs(e.typical.p25) + '–' + hrs(e.typical.p75) + ')' : ''));
      if (e.eta) parts.push('в\'їзд ≈ ' + e.eta);
      if (e.call) parts.push('викликано ' + tm(e.call));
      if (e.cancel) parts.push('скасовано ' + tm(e.cancel) + (e.reason ? ' (' + e.reason + ')' : ''));
      return { lvl: e.state === 'скасовано' ? 'warn' : e.state === 'викликано' ? 'ok' : 'neu', need: e.state === 'скасовано' && !!t.dir && t.dir.v === 'експорт', short, long: parts.filter(Boolean).join(' · '), link, src: 'за листами єЧерги' };
    }
    if (/зареєстр/i.test(t.q || '')) return { lvl: 'neu', short: 'зареєстровано' + (t.qAt ? ' ' + dd(t.qAt) : ''), long: 'зареєстровано' + (t.qAt ? ' ' + dd(t.qAt) : '') + ' · позначка логіста, листа єЧерги ще немає', link, src: 'позначка логіста' };
    if (t.dir && t.dir.v === 'експорт') return { lvl: 'warn', need: true, short: 'не зареєстровано', long: 'у черзі не зареєстровано · листів єЧерги немає', link, src: 'за листами єЧерги' };
    return null;
  }
  const qNear = x => { const st = mRow(x).st; return st === 'tob' || st === 'brd'; };
  function bQHtml(x) {
    const q = qInfo(x); if (!q) return '';
    if (q.need && !qNear(x)) return '';
    return '<div class="bsub bech q23' + (q.need ? ' need' : '') + '">єЧерга: ' + esc(q.short) + '</div>';
  }
  /* ── єЧерга для логістів (ідея власниці №10, v49): підготовка реєстрації (ech.prep — лише читання), ключ розширення Chrome, «Черги зараз» ── */
  const ECH_URL = { login: 'https://echerha.gov.ua/login', workload: 'https://echerha.gov.ua/workload/truck/1' };
  const echOffice = () => !!me && ['адмін', 'керівник', 'логіст'].indexOf(me.role) >= 0;
  const echIntl = (type, cross) => !!String(cross || '').trim() && !(/україн|контейнер/i.test(type || '') || /україн|контейнер|переїзд|ставка/i.test(cross || ''));
  /** Копіювання в обробнику кліку: буфер обміну → запасний варіант (тимчасове поле + copy) → виділити текст, щоб людина натиснула Ctrl+C. */
  async function copyTxt(text, sel) {
    try { if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(text); return true; } } catch (e) {}
    const back = document.activeElement;
    try { const ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0';
      (document.querySelector('.ask-wrap:last-of-type') || document.body).appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); try { back && back.focus(); } catch (e) {} if (ok) return true; } catch (e) {}
    if (sel) { try { const r = document.createRange(); r.selectNodeContents(sel); const s = getSelection(); s.removeAllRanges(); s.addRange(r); } catch (e) {} }
    return false;
  }
  function copyBtnDone(b, ok) {
    const t0 = b.dataset.t0 || b.textContent; b.dataset.t0 = t0;
    b.textContent = ok ? '✓ Скопійовано' : 'Виділено — Ctrl+C'; b.classList.toggle('done', ok);
    clearTimeout(b._t); b._t = setTimeout(() => { b.textContent = t0; b.classList.remove('done'); }, 1800);
    const live = document.getElementById('ecLive'); if (live) live.textContent = ok ? 'Скопійовано' : 'Не вдалося скопіювати — текст виділено, натисніть Ctrl+C';
  }
  /* v49.1: паспорт водія — перевірка як на сервері (EchQueue.js echqPassCheck_), строк дії */
  const fdt = iso => { const d = new Date(iso); return isNaN(d) ? '' : String(d.getDate()).padStart(2, '0') + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.' + d.getFullYear(); };
  const ymdDot = v => { const m = String(v || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? m[3] + '.' + m[2] + '.' + m[1] : ''; };
  function passState(v) {
    const m = String(v || '').match(/^(\d{4})-(\d{2})-(\d{2})$/); if (!m) return '';
    const d = new Date(+m[1], +m[2] - 1, +m[3]), t = new Date(); t.setHours(0, 0, 0, 0); const soon = new Date(t.getFullYear(), t.getMonth() + 6, t.getDate());
    return d < t ? 'expired' : d < soon ? 'soon' : '';
  }
  const passWarnTxt = d => d.passState === 'expired' ? 'Паспорт прострочений (дійсний до ' + ymdDot(d.passValidTo) + ') — з ним не пропустять через кордон.' : d.passState === 'soon' ? 'Паспорт спливає менш ніж за 6 місяців (' + ymdDot(d.passValidTo) + ') — частина країн не впускає з таким строком.' : '';
  const passSub = d => (d.passValidTo ? 'дійсний до ' + ymdDot(d.passValidTo) : 'строк дії не вказано') + (d.passState ? ' — ' + (d.passState === 'expired' ? 'прострочений' : 'спливає < 6 міс') : '');
  function passCheck(v) {
    const bad = [], pass = String(v.passport || '').trim().toUpperCase(), cit = String(v.citizenship || '').replace(/\s+/g, ' ').trim() || 'Україна', mail = String(v.email || '').trim().toLowerCase(), valid = String(v.validTo || '').trim();
    if (pass) { if (/\s/.test(pass)) bad.push(['pass', 'номер паспорта — без пробілів']); else if (/[А-ЯІЇЄҐ]/.test(pass)) bad.push(['pass', 'літери в номері — латиницею, не кирилицею']); else if (/[^A-Z0-9]/.test(pass)) bad.push(['pass', 'номер — лише латинські літери й цифри']); else if (pass.length < 6 || pass.length > 12) bad.push(['pass', 'номер — від 6 до 12 символів']); }
    if (valid && !/^\d{4}-\d{2}-\d{2}$/.test(valid)) bad.push(['valid', '«Дійсний до» — дата']);
    if (cit.length > 60 || !/^[A-Za-zА-Яа-яІіЇїЄєҐґ'’ʼ .\-()]+$/.test(cit)) bad.push(['cit', 'громадянство — назва країни']);
    if (mail && !/^[^\s@<>"'=+][^\s@<>"'=]{0,63}@[a-z0-9.-]+\.[a-z]{2,}$/.test(mail)) bad.push(['mail', 'неправильна пошта']);
    if (!pass && !valid && !mail) bad.push(['pass', 'впишіть номер паспорта']);
    return { bad, val: { citizenship: cit, passport: pass, validTo: valid, email: mail } };
  }
  /** Дані для розширення «Л-КОРП → єЧерга»: лише те, що вписується у форму. Паспорт і пошта — лише якщо збережені (v49.1). */
  function echFillJson(p) {
    return JSON.stringify({ lcorp: 'ech-fill', v: 1, trip: p.tripId, at: new Date().toISOString(),
      checkpoint: { name: p.checkpoint.name, queue: p.checkpoint.queueText || '' },
      drivers: p.drivers.map(d => Object.assign({ citizenship: d.citizenship, first: d.first, last: d.last, firstLat: d.firstLat, lastLat: d.lastLat, phone: d.phone, phoneCode: d.phoneCode, phoneLocal: d.phoneLocal },
        d.passport ? { passport: d.passport } : {}, d.email ? { email: d.email } : {})),
      truck: { country: p.truck.country, type: p.truck.type, brand: p.truck.brand, plate: p.truck.plate },
      trailer: { has: p.trailer.has, country: p.trailer.country, plate: p.trailer.plate },
      cargo: { has: p.cargo.has, docType: p.cargo.docType, docNo: p.cargo.docNo } });
  }
  async function echPrepOpen(tid) {
    if (!echOffice()) return;
    busy(true); let p = null;
    try { p = await api('ech.prep', { tripId: tid }); } catch (e) { toast(esc(errT(e)), 'err'); } finally { busy(false); }
    if (!p) return;
    let n = 0, editing = -1, formMsg = null;
    const F = (label, val, o) => { o = o || {}; const id = 'ecv' + (++n), v = val == null ? '' : String(val);
      return '<div class="ef' + (o.todo || !v ? ' ef-todo' : '') + '"><span class="ef-l">' + esc(label) + (o.sub ? '<small>' + esc(o.sub) + '</small>' : '') + '</span>' +
        (v && !o.todo ? '<span class="ef-v" id="' + id + '">' + esc(v) + '</span><button type="button" class="btn small ef-c" data-ecopy="' + id + '" aria-label="Копіювати: ' + esc(label) + '">Копіювати</button>'
          : '<span class="ef-v ef-w">' + esc(o.todo || 'вписати') + '</span><span class="tag warn">впишіть вручну</span>') + '</div>'; };
    const yn = v => v === true ? 'Так' : v === false ? 'Ні' : '';
    const cp = p.checkpoint, ds = p.drivers.length ? p.drivers : [{ citizenship: 'Україна', first: '', last: '', phone: '', firstHint: 'водія не знайдено' }];
    const canPass = !me.viewAs;
    const passRow = (d, i) => {
      if (editing === i) return passForm(d, i);
      const msg = formMsg && formMsg.i === i ? '<p class="pf-msg ' + formMsg.kind + '" role="status" tabindex="-1" data-pmsg="' + i + '">' + esc(formMsg.text) + '</p>' : '';
      const st = d.passport && d.passState ? '<span class="tag ' + (d.passState === 'expired' ? 'bad' : 'warn') + '">' + (d.passState === 'expired' ? 'прострочений' : 'спливає < 6 міс') + '</span>' : '';
      const btn = canPass && d.id ? '<button type="button" class="btn small" data-epass="' + i + '">' + (d.passSaved ? 'Змінити паспорт' : 'Зберегти для цього водія') + '</button>' : '';
      const who = d.passSaved && d.passUpdated ? '<span class="muted small">оновлено ' + esc(fdt(d.passUpdated)) + (d.passWho ? ' · ' + esc(d.passWho) : '') + '</span>' : (canPass || !d.id ? '' : '<span class="muted small">режим перегляду — лише читання</span>');
      return st || btn || who || msg ? '<div class="ef-pass">' + st + who + btn + '</div>' + msg : '';
    };
    const passForm = (d, i) => { const id = 'pf' + i;
      return '<form class="ef-form" data-pform="' + i + '" novalidate aria-label="Паспорт водія ' + esc(d.last || '') + '">' +
        '<div><label for="' + id + 'c">Громадянство</label><input id="' + id + 'c" name="cit" value="' + esc(d.citizenship || 'Україна') + '" autocomplete="off" maxlength="60"></div>' +
        '<div><label for="' + id + 'p">Серія і номер закордонного паспорта</label><input id="' + id + 'p" name="pass" value="' + esc(d.passport || '') + '" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="14" placeholder="FX123456" aria-describedby="' + id + 'ph"><small class="pf-h" id="' + id + 'ph">латиницею, 6–12 символів, без пробілів</small></div>' +
        '<div><label for="' + id + 'v">Дійсний до</label><input id="' + id + 'v" name="valid" type="date" value="' + esc(d.passValidTo || '') + '" aria-describedby="' + id + 'vh"><small class="pf-date' + (d.passState ? ' ' + (d.passState === 'expired' ? 'bad' : 'warn') : '') + '" id="' + id + 'vh" aria-live="polite">' + esc(passWarnTxt(d)) + '</small></div>' +
        '<div><label for="' + id + 'm">Пошта для єЧерги</label><input id="' + id + 'm" name="mail" type="email" value="' + esc(d.email || '') + '" autocomplete="off" placeholder="пошта водія або фірми"></div>' +
        '<p class="pf-msg" role="alert"></p>' +
        '<div class="pf-btns">' + (d.passSaved && ['адмін', 'керівник'].indexOf(me.role) >= 0 ? '<button type="button" class="btn danger pf-del" data-pdel="' + i + '">Видалити паспорт</button>' : '') + '<button type="button" class="btn" data-pcancel="1">Скасувати</button><button type="submit" class="primary">Зберегти</button></div>' +
        '<p class="muted small pf-note">Бачать лише логіст, керівник і адмін. У журналі змін — лише перші й останні 2 знаки.</p></form>'; };
    const drvH = () => ds.map((d, i) => (ds.length > 1 ? '<h4 class="ef-h4">Водій ' + (i + 1) + (i ? ' <small>у формі — «Ще один водій»</small>' : '') + '</h4>' : '') +
      F('Громадянство', d.citizenship) + F('Ім\'я', d.first, { todo: d.first ? '' : (d.firstHint || 'вписати') }) + F('Прізвище', d.last) +
      (d.lastLat ? F('Латиницею (як у паспорті)', [d.firstLat, d.lastLat].filter(Boolean).join(' '), { sub: 'якщо форма просить латиницю — звірте з паспортом' }) : '') +
      F('Серія та номер закордонного паспорта', d.passport, { todo: d.passport ? '' : 'з паспорта водія — у програмі ще немає', sub: d.passport ? passSub(d) : '' }) +
      passRow(d, i) +
      F('Електронна пошта', d.email, { todo: d.email ? '' : 'пошта водія або фірми' }) +
      F('Код країни', d.phoneCode || (d.phone ? '' : '+380'), { todo: d.phone && !d.phoneCode ? 'див. номер нижче' : '' }) +
      F('Номер телефону', d.phoneLocal || d.phone, { todo: d.phone ? '' : 'телефону водія в базі немає', sub: d.phoneLocal ? 'без коду країни; повністю ' + d.phone : '' })).join('');
    const tr = p.trailer, cg = p.cargo;
    const body = () => '<p class="muted small">Форма <b>echerha.gov.ua</b> → «Стати в чергу»: після старту є 30 хв на заповнення — підготуйте дані тут. Кнопку «Стати в чергу» натискаєте ви, програма й розширення — ніколи.</p>' +
      '<div class="ec-top"><a class="primary ec-go" href="' + ECH_URL.login + '" target="_blank" rel="noopener">Відкрити єЧергу ↗</a><button type="button" class="btn" id="ecAll">Скопіювати все для розширення</button><button type="button" class="link" id="ecExt">Підключити розширення</button></div>' +
      (p.warn && p.warn.length ? '<ul class="ec-warn">' + p.warn.map(w => '<li>' + esc(w) + '</li>').join('') + '</ul>' : '') +
      '<section class="ec-b" aria-labelledby="ecb1"><h3 id="ecb1"><span class="ec-n">1</span>Пункт пропуску</h3>' +
        F('Пункт пропуску', cp.name, { sub: cp.cross && cp.cross !== cp.name ? '«Перехід» у рейсі: ' + cp.cross : '' }) +
        F('Черга', cp.queueText, { todo: cp.queueText ? '' : 'оберіть: «для вантажівок ≥ 7,5 тонн» або «для порожніх вантажівок ≥ 7,5 тонн»' }) +
        '<p class="ec-hint">' + esc(cp.hint) + '</p></section>' +
      '<section class="ec-b" aria-labelledby="ecb2"><h3 id="ecb2"><span class="ec-n">2</span>Водій' + (ds.length > 1 ? 'і' : '') + '</h3>' + drvH() + '</section>' +
      '<section class="ec-b" aria-labelledby="ecb3"><h3 id="ecb3"><span class="ec-n">3</span>Транспорт</h3>' +
        F('Країна реєстрації', p.truck.country) + F('Тип ТЗ', p.truck.type, { todo: p.truck.type ? '' : 'оберіть у формі (тягач)' }) + F('Марка', p.truck.brand, { todo: p.truck.brand ? '' : 'марки в базі немає' }) +
        F('Номер', p.truck.plate, { todo: p.truck.plate ? '' : 'держномера в базі немає', sub: p.truck.plateRaw && p.truck.plateRaw !== p.truck.plate ? 'латиницею; у базі ' + p.truck.plateRaw : 'латиницею' }) +
        F('VIN-код', '', { todo: 'лише якщо форма вимагає' }) +
        F('Їдемо з напівпричепом?', yn(tr.has), { todo: tr.has == null ? 'уточніть (у базі причепа немає)' : '' }) +
        (tr.has ? F('Країна реєстрації напівпричепа', tr.country) + F('Номер напівпричепа', tr.plate, { todo: tr.plate ? '' : 'вписати', sub: tr.src }) : '') + '</section>' +
      '<section class="ec-b" aria-labelledby="ecb4"><h3 id="ecb4"><span class="ec-n">4</span>Вантаж</h3>' +
        F('Їдете з вантажем?', yn(cg.has), { todo: cg.has == null ? 'уточніть' : '' }) +
        (cg.has !== false ? F('Тип митного документа', cg.docType, { todo: cg.docType ? '' : 'Митна декларація/МД-2, Транзитна декларація/Т1, Carnet TIR/МДП або Інший' }) +
          F('Номер документа', cg.docNo, { todo: cg.docNo ? '' : 'номер з документа', sub: cg.src }) : '') + '</section>' +
      '<section class="ec-b ec-last"><h3><span class="ec-n">5</span>Підтвердження</h3><p class="ec-hint">Перевірте все на сторінці «Підтвердження» і натисніть «Стати в чергу» самі. Після реєстрації лист єЧерги підтягнеться в програму (стан машини на дошці).</p></section>' +
      '<p class="sr" aria-live="polite" id="ecLive"></p>';
    const w = document.createElement('div'); w.className = 'ask-wrap';
    const draw = () => { n = 0; w.innerHTML = '<div class="ask tsheet echsheet" role="dialog" aria-modal="true" aria-labelledby="ecT"><h2 id="ecT">Реєстрація в єЧергу · <span class="nw">' + esc(p.tripId) + '</span></h2>' + body() +
      '<div class="ask-btns one"><button class="btn" data-a="0">Закрити</button></div></div>'; };
    draw();
    /* v49.1: паспорт водія — «Зберегти для цього водія» / «Змінити» (ech.pass.save; у «Журнал змін» — лише маска) */
    w.addEventListener('submit', async e => {
      const f = e.target.closest('[data-pform]'); if (!f) return; e.preventDefault();
      const i = +f.dataset.pform, d = ds[i], val = { citizenship: f.querySelector('[name=cit]').value, passport: f.querySelector('[name=pass]').value, validTo: f.querySelector('[name=valid]').value, email: f.querySelector('[name=mail]').value };
      const chk = passCheck(val);
      f.querySelectorAll('[aria-invalid]').forEach(x => x.removeAttribute('aria-invalid'));
      if (chk.bad.length) { chk.bad.forEach(([k]) => { const x = f.querySelector('[name=' + k + ']'); if (x) x.setAttribute('aria-invalid', 'true'); });
        const m = f.querySelector('.pf-msg'); m.className = 'pf-msg bad'; m.textContent = 'Перевірте: ' + chk.bad.map(b => b[1]).join('; ');
        const x0 = f.querySelector('[aria-invalid]'); if (x0) x0.focus(); return; }
      const sb = f.querySelector('[type=submit]'); sb.disabled = true; busy(true); let r = null;
      try { r = await api('ech.pass.save', Object.assign({ workerId: d.id }, chk.val)); }
      catch (er) { const m = f.querySelector('.pf-msg'); m.className = 'pf-msg bad'; m.textContent = er.message || 'Не вдалося зберегти'; }
      finally { busy(false); sb.disabled = false; }
      if (!r) return;
      ['citizenship', 'passport', 'passValidTo', 'passState', 'email', 'passSaved', 'passUpdated', 'passWho'].forEach(k => { if (r[k] !== undefined) d[k] = r[k]; });
      editing = -1; formMsg = { i, kind: d.passState ? 'warn' : 'ok', text: (r.saved ? 'Збережено для ' + (d.last || 'водія') + '.' : 'Без змін.') + (d.passState ? ' ' + passWarnTxt(d) : '') };
      draw(); const c = w.querySelector('[data-pmsg="' + i + '"]'); if (c) c.focus();
    });
    w.addEventListener('input', e => { const f = e.target.closest('[data-pform]'); if (!f) return;
      if (e.target.getAttribute('aria-invalid')) { e.target.removeAttribute('aria-invalid'); const m = f.querySelector('.pf-msg'); if (m && /bad/.test(m.className)) { m.textContent = ''; m.className = 'pf-msg'; } }
      if (e.target.name === 'pass') { const st = e.target.selectionStart, v = e.target.value.toUpperCase(); if (v !== e.target.value) { e.target.value = v; try { e.target.setSelectionRange(st, st); } catch (er) {} } }
      if (e.target.name === 'valid') { const m = f.querySelector('.pf-date'), st = passState(e.target.value); m.textContent = st ? passWarnTxt({ passState: st, passValidTo: e.target.value }) : ''; m.className = 'pf-date' + (st ? ' ' + (st === 'expired' ? 'bad' : 'warn') : ''); }
    });
    w.onclick = async e => {
      if (e.target === w || e.target.closest('[data-a="0"]')) { w.remove(); return; }
      const pe = e.target.closest('[data-epass]'); if (pe) { editing = +pe.dataset.epass; formMsg = null; draw(); const x = w.querySelector('[data-pform] [name=pass]'); if (x) x.focus(); return; }
      const pd = e.target.closest('[data-pdel]'); if (pd) { const i = +pd.dataset.pdel, d = ds[i];
        if (!await ask('Видалити паспорт водія ' + (d.last || '') + '?', 'Номер, строк дії і пошту буде прибрано з програми. У журналі змін залишиться лише запис «видалено» з маскою номера.', 'Видалити', true)) return;
        busy(true); let r = null; try { r = await api('ech.pass.del', { workerId: d.id }); } catch (er) { toast(esc(er.message), 'err'); } finally { busy(false); }
        if (!r) return;
        ['citizenship', 'passport', 'passValidTo', 'passState', 'email', 'passSaved', 'passUpdated', 'passWho'].forEach(k => { if (r[k] !== undefined) d[k] = r[k]; });
        editing = -1; formMsg = { i, kind: 'ok', text: 'Паспорт видалено.' }; draw(); const c = w.querySelector('[data-pmsg="' + i + '"]'); if (c) c.focus(); return; }
      if (e.target.closest('[data-pcancel]')) { const i = editing; editing = -1; draw(); const b = w.querySelector('[data-epass="' + i + '"]'); if (b) b.focus(); return; }
      if (e.target.closest('#ecExt')) { w.remove(); echExtOpen(); return; }
      const c = e.target.closest('[data-ecopy]'); if (c) { const el = $(c.dataset.ecopy); copyBtnDone(c, await copyTxt(el.textContent, el)); return; }
      if (e.target.closest('#ecAll')) { const b = $('ecAll'); copyBtnDone(b, await copyTxt(echFillJson(p))); if (b.classList.contains('done')) toast('Скопійовано. На сторінці форми єЧерги: плашка «Заповнити з Л-КОРП» → Ctrl+V. Розширення лише заповнює поля — «Продовжити» й «Стати в чергу» натискаєте ви.' + (p.drivers.some(d => d.passport) ? '<br><b>У буфері обміну — паспорт водія.</b> Після вставки скопіюйте щось інше.' : '')); }
    };
    dlgOpener = document.activeElement; document.body.appendChild(w); setTimeout(() => { const f = w.querySelector('.ec-go'); if (f) f.focus(); }, 40);
  }
  /** «Підключити розширення»: окремий ключ (лише для надсилання часу черг), код-рядок для вставки в налаштування розширення. */
  async function echExtOpen() {
    if (!echOffice()) return;
    if (me.viewAs) return toast('Режим перегляду — підключити розширення може лише сам працівник.', 'err');
    if (!await ask('Підключити розширення «Л-КОРП → єЧерга»?', 'Програма покаже код для налаштувань розширення. Новий код вимикає попередній (якщо підключали раніше на іншому комп\'ютері).', 'Показати код')) return;
    busy(true); let r = null; try { r = await api('ech.ext.link'); } catch (e) { toast(esc(errT(e)), 'err'); } finally { busy(false); }
    if (!r || !r.token) return;
    const code = 'LKORP-ECH1|' + CFG.API_URL + '|' + r.token;
    const w = document.createElement('div'); w.className = 'ask-wrap';
    w.innerHTML = '<div class="ask tsheet" role="dialog" aria-modal="true" aria-labelledby="ecCodeT" aria-describedby="ecCodeD"><h2 id="ecCodeT">Код для розширення</h2><ol class="ec-steps"><li>Chrome → значок розширення «Л-КОРП → єЧерга» → <b>Налаштування</b>.</li><li>Вставте код у поле «Код з програми» → <b>Зберегти</b>.</li><li>Відкрийте «Черга зараз» (або «Стежити за чергами» в розширенні) — раз на 10 хв час черг буде на головній.</li></ol>' +
      '<div class="ec-code" id="ecCode" tabindex="0">' + esc(code) + '</div><p class="muted small" id="ecCodeD">Код — як пароль: лише для цього розширення, ним можна тільки надсилати час черг. Не пересилайте його.</p><p class="sr" aria-live="polite" id="ecLive"></p>' +
      '<div class="ask-btns"><button class="btn" data-a="0">Закрити</button><button class="primary" id="ecCopy">Копіювати код</button></div></div>';
    w.onclick = async e => { if (e.target === w || e.target.closest('[data-a="0"]')) { w.remove(); return; } if (e.target.closest('#ecCopy')) copyBtnDone($('ecCopy'), await copyTxt(code, $('ecCode'))); };
    dlgOpener = document.activeElement; document.body.appendChild(w); $('ecCopy').focus();
  }
  /* «Черги зараз» (віджет «Кордон і документи»): знімок від розширення + «наші: зазвичай» з листів + наші машини в черзі */
  let echW = null, echWAt = 0;
  function echWFetch(live) { return api('ech.workload').then(r => { echW = r; echWAt = Date.now(); if (live()) logDraw(); }).catch(() => {}); }
  const echK = s => String(s || '').toLowerCase().replace(/[«»"'’]/g, '').replace(/^(ммпп|мапп|пп)\s+/, '').trim().slice(0, 5);
  function minTxt(m) { if (m == null || m === '') return '—'; const d = Math.floor(m / 1440), h = Math.floor(m % 1440 / 60), mm = Math.round(m % 60); return d ? d + ' д ' + h + ' год' : h ? h + ' год' + (mm ? ' ' + mm + ' хв' : '') : mm + ' хв'; }
  function echQueueHtml(T) {
    const w = echW; if (!w) return '<h3 class="hw-h3">Черги зараз</h3>' + hSk(2);
    const age = w.at ? Math.max(0, Math.floor((Date.now() - Date.parse(w.at)) / 60000)) : null, stale = age === null || age > 30;
    const inQ = T.filter(x => x.ech && (x.ech.state === 'у черзі' || x.ech.state === 'готуйтесь'));
    const used = {};
    const mine = r => inQ.filter(x => { if (used[x.id]) return false; const k = echK(x.ech.checkpoint || x.ech.typicalAt || (x.trip && x.trip.cross)); const hit = k && r.key && r.key.slice(0, 5) === k; if (hit) used[x.id] = 1; return hit; });   // машина — під першим (головним) рядком свого пункту
    const truckLi = x => '<li class="ech-tr"><button type="button" class="hrow" data-htruck="' + esc(x.id) + '"><span class="plate ua">' + esc(x.id) + '</span><span class="hl-t">' + (x.ech.state === 'готуйтесь' ? 'готуйтесь' : 'чекає ' + esc(hrs(x.ech.waited))) + (x.ech.eta ? ' · в\'їзд ≈ ' + esc(x.ech.eta) : '') + '</span></button></li>';
    const typ = t => t ? '<span class="ech-us">наші: зазвичай ' + esc(hrs(t.med)) + '</span>' : '';
    const rowH = r => '<li class="ech-r' + (r.ours ? ' ours' : '') + '"><div class="ech-l"><b>' + esc(r.name) + '</b>' + (r.queue ? '<small>' + esc(r.queue) + '</small>' : '') + '</div>' +
      '<div class="ech-m"><span class="ech-w tnum" title="Час очікування">' + esc(minTxt(r.waitMin)) + '</span>' + (r.d24 != null && Math.abs(r.d24) >= 30 ? '<i class="wg-d ' + (r.d24 > 0 ? 'up' : 'dn') + '" title="зміна за добу">' + (r.d24 > 0 ? '↑ +' : '↓ −') + esc(minTxt(Math.abs(r.d24))) + ' за добу</i>' : r.d24 != null ? '<i class="wg-d" title="зміна за добу">без змін</i>' : '') + '<span class="ech-sp"></span><span class="ech-c tnum">' + (r.cars == null ? '' : esc(r.cars) + ' авто') + '</span>' + typ(r.typical) + '</div>' +
      ((m => m.length ? '<ul class="hl ech-trs">' + m.map(truckLi).join('') + '</ul>' : '')(mine(r))) + '</li>';
    const rows = (w.rows || []), top = rows.filter(r => r.ours).concat(rows.filter(r => !r.ours)).slice(0, Math.max(4, rows.filter(r => r.ours).length));
    const miss = (w.missing || []).slice(0, 2).map(m => '<li class="ech-r ours none"><div class="ech-l"><b>' + esc(m.name) + '</b><small>немає в знімку</small></div><div class="ech-m">' + typ(m.typical) + '</div>' + ((q => q.length ? '<ul class="hl ech-trs">' + q.map(truckLi).join('') + '</ul>' : '')(mine(m))) + '</li>').join('');
    const rest = () => inQ.filter(x => !w.at || !used[x.id]);
    const upd = w.at ? '<span class="ech-upd' + (stale ? ' stale' : '') + '">оновлено ' + (age < 1 ? 'щойно' : age < 120 ? age + ' хв тому' : tm(w.at)) + '</span>' : '<span class="ech-upd stale">даних ще немає</span>';
    return '<h3 class="hw-h3">Черги зараз ' + upd + '</h3>' +
      '<div class="ech-box' + (stale ? ' stale' : '') + '">' +
      (w.at && (top.length || miss) ? '<ul class="ech-list">' + top.map(rowH).join('') + miss + '</ul>' : '<p class="muted small">Час черг ще не надходив. Встановіть розширення «Л-КОРП → єЧерга» в Chrome і підключіть його — тоді, поки відкрита сторінка «Черга зараз», час оновлюється раз на 10 хв.</p>') +
      (w.at && stale ? '<p class="muted small ech-old">Дані старші 30 хв — відкрийте «Черга зараз» у Chrome з розширенням.</p>' : '') +
      (rest().length ? '<p class="hl-sub">Наші машини в черзі</p><ul class="hl ech-trs">' + rest().map(x => truckLi(x).replace('</span></button>', (x.ech.checkpoint ? ' · ' + esc(x.ech.checkpoint) : '') + '</span></button>')).join('') + '</ul>' : '') +
      '<p class="ech-foot"><a href="' + esc(w.url || ECH_URL.workload) + '" target="_blank" rel="noopener">Черга зараз ↗</a>' + (w.linked ? '' : ' · <button type="button" class="link" data-hgo="echx">Підключити розширення</button>') + '</p></div>';
  }
  function detail(x) {
    const row = (k, v) => v ? '<div><span class="muted">' + k + '</span> ' + v + '</div>' : '';
    const t = x.trip || x.last;
    return '<div class="bdetail">' +
      row(x.trip ? 'Поточний рейс:' : 'Останній рейс:', t ? tripLink(t) + ' · ' + tripText(t) + ' · завантаження ' + dd(t.load) + (t.unload ? ', розвантаження ' + dd(t.unload) : ', дата розвантаження не вказана') + (t.client ? ' · ' + esc(t.client) : '') : '') +
      row('Далі:', x.next ? tripLink(x.next) + ' · ' + tripText(x.next) + ' · ' + dd(x.next.load) + (x.next.order ? ' (заявка' + (x.next.status ? ': ' + esc(x.next.status) : '') + ')' : '') : '') +
      row('Кругорейс:', x.circle ? esc(x.circle.id) + (x.circle.status ? ' · ' + esc(x.circle.status) : '') : '') +
      row('Держномер:', esc(x.plate)) + echRow(x) +
      (x.drive && x.drive.worker ? '<div><button class="btn tdrv" data-tdrv="' + esc(x.drive.worker) + '" data-truck="' + esc(x.id) + '" data-name="' + esc((x.drivers[0] || {}).name || '') + '">Час водія докладно — аркуш доби, відмітки, GPS</button></div>' : '') +
      (!x.gps ? '<div><span class="muted">GPS:</span> немає даних про пробіг</div>' : '') +
      (bProbs(x).length ? '<div class="flags">' + bProbs(x).map(p => flag(p.k, p.t, p.urgent, p.old)).join('') + '</div>' : '<div class="muted">Проблем не знайдено.</div>') +
      '</div>';
  }

  /* ── Картка рейсу (етап 2): перегляд одного рейсу з усім, що до нього прив'язано ── */
  let tripFrom = 'board';
  function tripLink(t) {
    if (t.order) return esc(t.id);
    return '<a href="#" class="tlink" data-trip="' + esc(t.id) + '">' + esc(t.id) + '</a>';
  }
  document.addEventListener('click', e => {
    const t = e.target.closest && e.target.closest('[data-tdrv]');
    if (t) { e.preventDefault(); e.stopPropagation();
      const sec = document.querySelector('#bPanel:not([hidden]) details[data-bpk="drv"]');   // 01.12: логіст — розділ у панелі, без переходу; «аркуш доби» — окремо
      if (sec && !t.dataset.full && isOffice()) { sec.open = true; sec.scrollIntoView({ block: 'start', behavior: 'smooth' }); return; }
      openTacho(null, { id: t.dataset.tdrv, truck: t.dataset.truck, name: t.dataset.name }); return; }
    const a = e.target.closest && e.target.closest('[data-trip]');
    if (a) { e.preventDefault(); e.stopPropagation(); openTrip(a.dataset.trip, 'board'); }
  }, true);
  const money = v => (v === '' || v == null) ? '' : (typeof v === 'number' ? v.toLocaleString('uk-UA', { maximumFractionDigits: 2 }) : String(v));
  /* ── Логіст: новий рейс і виправлення в програмі (ADR-072, пілот логістів) ──
     Зберігає звичайний 'save' (журнал змін, захист від одночасних змін, причина зміни фрахту). Тип рахується сам — як у нічному перенесенні. */
  const TF_ROLES = ['адмін', 'керівник', 'логіст', 'бухгалтер'];
  const canTrip = () => me && TF_ROLES.indexOf(me.role) >= 0;
  let tfLists = null;
  async function tfLoad() {
    if (tfLists) return tfLists;
    const [a, w, c, t] = await apiBatch([{ action: 'list', sheet: 'Авто' }, { action: 'list', sheet: 'Працівники' }, { action: 'list', sheet: 'Клієнти' }, { action: 'list', sheet: 'Рейси', filter: { 'Рейс ID': '—' } }]);
    if (a instanceof Error) throw a;
    tfLists = { trucks: a.rows.filter(x => x['Активне'] !== false).map(x => String(x['Авто ID'])).sort(),
      drivers: w instanceof Error ? [] : w.rows.filter(x => /водій/i.test(x['Посада'] || '') && x['Працює'] !== false).map(x => ({ id: String(x['Працівник ID']), name: String(x['Прізвище'] || '') })).sort((x, y) => x.name.localeCompare(y.name, 'uk')),
      clients: c instanceof Error ? [] : [...new Set(c.rows.map(x => String(x['Назва'] || '').trim()).filter(Boolean))].slice(0, 600),
      cl: c instanceof Error ? [] : c.rows.filter(x => String(x['Назва'] || '').trim()).map(x => ({ id: String(x['Клієнт ID'] || ''), name: String(x['Назва']).trim(), code: String(x['Код (ЄДРПОУ / РНОКПП / VAT)'] || '').trim(), terms: x['Відстрочка, днів'] })),
      cols: t instanceof Error ? null : t.columns };
    return tfLists;
  }
  // «Оплата» — лише зі списку (логіст №3: у базі 25 написань); старі значення показуються як «(як було записано)»
  const TF_PAY = ['безгот', 'готівка', 'безгот + готівка', 'карта', 'безгот на розв', 'готівка на розв'];
  const tfType = (cross, adr) => { const j = String(cross || '').trim().toLowerCase(); return j === 'контейнеровоз' ? 'Контейнеровоз' : j === 'ставка по україні' ? 'Ставка по Україні' : adr ? 'АДР' : j === 'по україні' ? 'По Україні' : 'Міжнародка'; };
  const tfDate = v => { if (!v) return ''; const s = String(v); if (/^\d{4}-\d{2}-\d{2}/.test(s)) { const d = new Date(s); return isNaN(d) ? s.slice(0, 10) : d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); } return ''; };
  /** r — рядок рейсу (виправлення) або null (новий). opts.truck — машина для нового. */
  async function tripForm(r, opts) {
    opts = opts || {}; busy(true);
    let L, TPL = []; try { L = await tfLoad(); if (!r && !opts.order) { try { TPL = (await api('list', { sheet: 'Шаблони рейсів' })).rows.filter(x => x['Назва']).sort((a, b) => (+b['Використано'] || 0) - (+a['Використано'] || 0)); } catch (e) {} } }
    catch (e) { toast(esc(errT(e)), 'err'); return; } finally { busy(false); }
    const isNew = !r, z = opts.order || null;
    const TPL_F = ['Клієнт ID', 'Клієнт (як записано)', 'Звідки', 'Куди', 'Перехід', 'Вантаж', 'АДР', 'Фрахт', 'Валюта', 'Сума для рахунку', 'Готівкою', 'Оплата', 'Відстрочка, днів', 'Контакт клієнта', 'Адреса завантаження', 'Адреса розвантаження', 'Замитнення', 'Розмитнення', 'Примітки'];
    // ADR-075: рейс із заявки — поля підставляються з заявки, логіст лише перевіряє
    const zNum = z ? (String(z['Номер рейсу'] || '').match(/^\d+$/) ? String(z['Номер рейсу']) : ((String(z['Заявка ID'] || '').match(/-(\d+)$/) || [])[1] || '')) : '';   // номер із заявки Z-1105-302 → 302 (логіст №1)
    const fromZ = z ? { 'Авто ID': String(z['Авто ID'] || ''), 'Номер': zNum, 'Звідки': z['Звідки'] || '', 'Дата завантаження': z['Дата завантаження'] || '', 'Куди': z['Куди'] || '', 'Дата розвантаження': z['Дата розвантаження'] || '',
      'Фрахт': z['Фрахт'] == null ? '' : z['Фрахт'], 'Валюта': z['Валюта'] || 'EUR', 'Клієнт (як записано)': z['Клієнт (як записано)'] || '', 'Вантаж': z['Вантаж'] || '', 'Перехід': z['Перехід'] || '', 'Оплата': z['Оплата'] || 'безгот' } : null;
    const v = r || fromZ || Object.assign({ 'Авто ID': opts.truck || '', 'Валюта': 'EUR', 'Оплата': 'безгот' }, opts.preset || {});   // v50: preset — з «Причепи в черзі»
    const has = c => !L.cols || L.cols.indexOf(c) >= 0;
    // id поля з назви колонки: кирилиця раніше зникала (\W), і всі підписи вказували на одне id «tf_» — тепер кожен label[for] веде на своє поле
    const tfId = c => 'tf_' + Array.from(c).map(ch => /\w/.test(ch) ? ch : ch.codePointAt(0).toString(36)).join('');
    const inpR = (c, extra, type) => has(c) ? '<label for="' + tfId(c) + '">' + esc(c.replace(' (як записано)', '')) + '</label><input id="' + tfId(c) + '" data-c="' + esc(c) + '"' + (type ? ' type="' + type + '"' : '') + ' value="' + esc(type === 'date' ? tfDate(v[c]) : (v[c] == null ? '' : v[c])) + '"' + (extra || '') + '>' : '';
    const selR = (c, list, empty) => has(c) ? '<label for="' + tfId(c) + '">' + esc(c) + '</label><select id="' + tfId(c) + '" data-c="' + esc(c) + '">' + (empty ? '<option value="">' + empty + '</option>' : '') + list.map(o => '<option value="' + esc(o[0]) + '"' + (String(v[c] || '') === o[0] ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('') + '</select>' : '';
    // підпис і поле — одна комірка сітки .tfgrid (інакше на ширині ≥ 900 px підписи стояли над чужими полями)
    const cell = h => h ? '<div class="tff">' + h + '</div>' : '';
    const inp = (c, extra, type) => cell(inpR(c, extra, type)), sel = (c, list, empty) => cell(selR(c, list, empty));
    const truckOpts = L.trucks.concat(v['Авто ID'] && L.trucks.indexOf(String(v['Авто ID'])) < 0 ? [String(v['Авто ID'])] : []).map(t => [t, t]);
    const drvOpts = L.drivers.map(d => [d.id, d.name + ' · ' + d.id]);
    const html = '<div class="tform">' +
      (opts.queue ? '<p class="muted small">З черги причепів: <b>' + esc(opts.queue.trailer || '') + '</b>' + (opts.queue.load ? ', завантажено ' + esc(dd(opts.queue.load)) : '') + '. Оберіть машину (тягач), номер і водія — після створення запис у черзі стане «призначено» з номером рейсу.</p>' : '') +
      (z ? '<p class="muted small">З заявки <b>' + esc(z['Заявка ID']) + '</b>: перевірте поля й оберіть водія. Після створення заявка отримає позначку «рейс створено».</p>' : '') + (isNew ? '' : '<p class="muted small">Рейс <b>' + esc(v['Рейс ID']) + '</b>. Під час пілоту головні — «Маршрути»: зміну внесіть і там, інакше нічне перенесення збереже обидві версії (програма не затре вашу правку).</p>') +
      (isNew && !z && canTrip() ? '<fieldset class="tftpl"><legend>Шаблон</legend>' + (TPL.length ? '<label for="tfTpl">Із шаблону (постійні клієнти без заявок)</label><select id="tfTpl"><option value="">— заповнити вручну —</option>' + TPL.map((t, i) => '<option value="' + i + '">' + esc(t['Назва']) + (+t['Використано'] ? ' · ' + t['Використано'] + '×' : '') + '</option>').join('') + '</select>' : '<p class="muted small">Шаблонів ще немає. Заповніть рейс вручну — програма запропонує зберегти його як шаблон.</p>') +
        '<label class="tfchk" id="tfSaveTplW" hidden><input type="checkbox" id="tfSaveTpl"> Зберегти як шаблон:</label><input id="tfTplName" hidden placeholder="назва шаблону"></fieldset>' : '') +
      '<fieldset><legend>Машина і водій</legend><div class="tfgrid">' + (isNew ? sel('Авто ID', truckOpts, '— оберіть —') + inp('Номер', ' inputmode="numeric" placeholder="номер рейсу машини"') : sel('Авто ID', truckOpts, '— оберіть —')) + sel('Водій ID', drvOpts, '— ще не вирішили —') + '</div></fieldset>' +
      '<fieldset><legend>Маршрут</legend><div class="tfgrid">' + inp('Звідки', ' placeholder="місто завантаження"') + inp('Дата завантаження', '', 'date') + inp('Куди', ' placeholder="місто розвантаження"') + inp('Дата розвантаження', '', 'date') +
        inp('Перехід', ' list="tfCross" placeholder="Краківець, Шегині, по Україні…"') + inp('Вантаж') + '</div>' +
        (has('АДР') ? '<label class="tfchk"><input type="checkbox" id="tf_adr"' + (v['АДР'] ? ' checked' : '') + '> АДР (небезпечний вантаж)</label>' : '') + '<p class="muted small" id="tfType"></p>' +
        (has('Напрям') ? '<details class="tf-dir"' + (v['Напрям'] ? ' open' : '') + '><summary>Напрям: ' + (v['Напрям'] ? esc(v['Напрям']) + ' (вказано вручну)' : 'програма визначить сама') + '</summary>' +   // v52: зазвичай не потрібно — напрям визначається з RMPD, заявки, маршруту
          '<div class="tfgrid">' + sel('Напрям', [['експорт', 'експорт'], ['імпорт', 'імпорт']], 'визначити автоматично') + '</div><p class="muted small">Міняйте, лише якщо програма помилилась: тоді вона більше не перезапише напрям сама.</p></details>' : '') +
        (isNew && !z ? '<div id="tfMoreW" hidden><label for="tfMore">Ще такі самі рейси — дати завантаження</label><input id="tfMore" placeholder="напр. 26.11, 27.11, 29.11" autocomplete="off"><p class="muted small">Кожна дата — окремий рейс з наступним номером; маршрут, клієнт, фрахт — однакові. У переліку рейсів вони покажуться одним рядком.</p></div>' : '') + '</fieldset>' +
        (has('Контейнер') ? '<fieldset id="tfCont" hidden><legend>Контейнер</legend><div class="tfgrid">' + inp('Контейнер', ' placeholder="напр. MSKU 123456-7" autocomplete="off"') + inp('Термінал', ' placeholder="де забрати"') + inp('Повернення порожнього', ' placeholder="куди повернути"') + inp('Повернути до', '', 'date') + '</div></fieldset>' : '') +   // v57.1 (власниця 30.11): лише для контейнерних рейсів
      (has('Фрахт') ? '<fieldset><legend>Клієнт і оплата</legend><div class="tfgrid">' + '<div class="tff tfcl">' + inpR('Клієнт (як записано)', ' list="tfClients" autocomplete="off" placeholder="почніть вводити назву"') + (has('Клієнт ID') ? '<input type="hidden" data-c="Клієнт ID" value="' + esc(v['Клієнт ID'] || '') + '">' : '') +
        '<p class="muted small tfclhint" id="tfClHint"></p><button type="button" class="btn small" id="tfNewCl">+ Новий клієнт</button></div>' + inp('Фрахт', ' inputmode="decimal"') + sel('Валюта', ['EUR', 'UAH', 'USD', 'PLN'].map(x => [x, x])) +
        inp('Сума для рахунку', ' inputmode="decimal" placeholder="порожньо — як фрахт"') + inp('Причина різниці', ' placeholder="напр. повернення клієнту за…"') +
        sel('Оплата', TF_PAY.concat(v['Оплата'] && TF_PAY.indexOf(String(v['Оплата'])) < 0 ? [String(v['Оплата'])] : []).map(x => [x, TF_PAY.indexOf(x) < 0 ? x + ' (як було записано)' : x]), '— оберіть —') + '<div class="tff tfcash" id="tfCashW">' + inpR('Готівкою', ' inputmode="decimal" placeholder="скільки клієнт платить готівкою"') + '</div>' + inp('Відстрочка, днів', ' inputmode="numeric"') + inp('Контакт клієнта') + '</div>' +
        (has('Сума для рахунку') ? '<p class="muted small" id="tfInv"></p>' : '') + '<p class="muted small">Зарплата водію рахується від фрахту. Рахунок клієнту — на «Суму для рахунку» (більша, коли є повернення). Оплата «безгот + готівка» — вкажіть, скільки готівкою; рахунок — на решту.</p></fieldset>' : '') +
      '<fieldset><legend>Примітки</legend>' + (has('Примітки') ? '<textarea data-c="Примітки" rows="3">' + esc(v['Примітки'] || '') + '</textarea>' : '') + '</fieldset>' +
      (has('Простій, днів') ? '<fieldset><legend>Для зарплати водія</legend><p class="muted small">Факт фіксує логіст, скільки з цього водію — вирішує керівник.</p>' +
        inp('Простій, днів', ' inputmode="decimal" placeholder="0"') + sel('Причина простою', ['черга на кордоні', 'клієнт / склад', 'митниця', 'поломка', 'інше'].map(x => [x, x]), '—') +
        sel('Відмова / недовантаження', [['відмова', 'відмова (не завантажили)'], ['недовантаження', 'недовантаження'], ['перевантаження', 'перевантаження']], '— ні —') +
        sel('Допомагав', (() => { const o = L.drivers.map(d => { const sn = String(d.name || '').split(' ')[0]; return [sn, d.name]; }); const cur = String(v['Допомагав'] || ''); if (cur && !o.some(x => x[0] === cur)) o.unshift([cur, cur]); return o; })(), '— ніхто —') + inp('Допомога, грн', ' inputmode="numeric" placeholder="2000"') + '</fieldset>' : '') +
      '<datalist id="tfCross">' + ['Краківець', 'Шегині', 'Ягодин', 'Рава-Руська', 'Устилуг', 'Переїзд на експорт', 'Контейнеровоз', 'по Україні', 'Ставка по Україні'].map(x => '<option value="' + x + '">').join('') + '</datalist>' +
      '<datalist id="tfClients">' + L.cl.map(x => '<option value="' + esc(x.name) + '"' + (x.code ? ' label="' + esc(x.name + ' · ' + x.code) + '"' : '') + '>').join('') + '</datalist>' +
      '<p class="msg" role="alert" id="tfMsg"></p></div>';
    const w = document.createElement('div'); w.className = 'ask-wrap';
    w.innerHTML = '<div class="ask tsheet tfsheet" role="dialog" aria-modal="true"><h2>' + (isNew ? 'Новий рейс' : 'Виправити рейс') + '</h2>' + html + '<div class="ask-btns"><button class="btn" data-a="0">Скасувати</button><button class="primary" data-a="1">' + (isNew ? 'Створити рейс' : 'Зберегти зміни') + '</button></div></div>';
    document.body.appendChild(w);
    const q = s => w.querySelector(s), typeUpd = () => { if (q('#tfType')) q('#tfType').textContent = 'Тип рейсу: ' + tfType(q('[data-c="Перехід"]') ? q('[data-c="Перехід"]').value : v['Перехід'], q('#tf_adr') && q('#tf_adr').checked) + ' (рахується сам — для зарплати водія)'; };
    const moreUpd = () => { const tp = tfType(q('[data-c="Перехід"]') ? q('[data-c="Перехід"]').value : '', q('#tf_adr') && q('#tf_adr').checked), m = q('#tfMoreW'); if (m) m.hidden = !REP_T.test(tp); const c = q('#tfCont'); if (c) c.hidden = tp !== 'Контейнеровоз'; };
    typeUpd(); moreUpd(); w.querySelectorAll('[data-c="Перехід"], #tf_adr').forEach(e => e.oninput = e.onchange = () => { typeUpd(); moreUpd(); });
    // ADR-073: дві суми — фрахт (від нього зарплата водію) і сума для рахунку (більша, коли є повернення клієнту)
    const tfNum = x => { const t = String(x == null ? '' : x).replace(/[\s\u00a0]/g, '').replace(',', '.'); return t === '' ? null : +t; };
    // ADR-078: «безгот + готівка» — поле «Готівкою»; рахунок — на решту
    const isMix = () => { const p = q('[data-c="Оплата"]'); return !!p && /безгот/i.test(p.value) && /готів/i.test(p.value); };
    const cashOf = () => { const c = q('[data-c="Готівкою"]'); return c && isMix() ? (tfNum(c.value) || 0) : 0; };
    const invUpd = () => { if (q('#tfCashW')) q('#tfCashW').hidden = !isMix() && !tfNum(q('[data-c="Готівкою"]') && q('[data-c="Готівкою"]').value);
      const el = q('#tfInv'); if (!el) return; const fr = tfNum(q('[data-c="Фрахт"]') && q('[data-c="Фрахт"]').value), iv = tfNum(q('[data-c="Сума для рахунку"]').value), cash = cashOf();
      el.className = 'muted small'; if (fr == null || isNaN(fr)) { el.textContent = ''; return; }
      const bill = iv == null || isNaN(iv) ? Math.round((fr - cash) * 100) / 100 : iv, diff = Math.round((bill + cash - fr) * 100) / 100;
      if (iv == null) { el.textContent = cash ? 'Готівкою ' + money(cash) + ', рахунок буде на ' + money(bill) + '.' : 'Рахунок буде на суму фрахту.'; return; }
      if (!diff) { el.textContent = cash ? 'Готівкою ' + money(cash) + ' + рахунок ' + money(bill) + ' = фрахт.' : ''; return; }
      if (diff > 0) el.textContent = 'Повернення клієнту: ' + money(diff) + '. Вкажіть причину різниці.';
      else { el.textContent = '⚠ Рахунок' + (cash ? ' + готівка' : '') + ' менші за фрахт на ' + money(-diff) + '. Якщо частину платять готівкою — оберіть оплату «безгот + готівка».'; el.className = 'small bad'; } };
    invUpd(); w.querySelectorAll('[data-c="Фрахт"], [data-c="Сума для рахунку"], [data-c="Готівкою"], [data-c="Оплата"]').forEach(e => e.addEventListener('input', invUpd));
    // ADR-079: шаблони рейсів
    const tplSel = q('#tfTpl'), tplName = () => { const g = c => (q('[data-c="' + c + '"]') || {}).value || ''; return [g('Клієнт (як записано)'), [g('Звідки'), g('Куди')].filter(Boolean).join(' → ')].filter(Boolean).join(' · '); };
    const tplUpd = () => { const w0 = q('#tfSaveTplW'); if (!w0) return; const cl = ((q('[data-c="Клієнт (як записано)"]') || {}).value || '').trim(); const on = !(tplSel && tplSel.value) && !!cl;
      w0.hidden = q('#tfTplName').hidden = !on; if (on && !q('#tfTplName').dataset.touched) q('#tfTplName').value = tplName(); };
    if (tplSel) tplSel.onchange = () => { const t = TPL[+tplSel.value]; if (t) TPL_F.forEach(c => { const e = q('[data-c="' + c + '"]'); if (e && t[c] != null && String(t[c]) !== '') e.value = String(t[c]); if (c === 'АДР' && q('#tf_adr')) q('#tf_adr').checked = !!t['АДР']; }); typeUpd(); invUpd(); tplUpd(); clUpd(); };
    // клієнт — з довідника «Клієнти» (логіст №3): Клієнт ID і ЄДРПОУ для рахунку; немає — «+ Новий клієнт»
    const clIn = q('[data-c="Клієнт (як записано)"]'), clId = q('[data-c="Клієнт ID"]');
    const clFind = n => { n = String(n || '').trim().toLowerCase(); return n ? L.cl.find(x => x.name.toLowerCase() === n) : null; };
    function clUpd() {
      if (!clIn) return; const c = clFind(clIn.value), h = q('#tfClHint');
      if (c) { if (clIn.value !== c.name) clIn.value = c.name; if (clId) clId.value = c.id;
        const tr = q('[data-c="Відстрочка, днів"]'); if (tr && !tr.value && c.terms !== '' && c.terms != null) tr.value = c.terms;
        h.textContent = '✓ з довідника' + (c.code ? ' · код ' + c.code : ' · ⚠ без ЄДРПОУ — рахунок не виставиться, допишіть у «Клієнти»'); h.className = 'muted small tfclhint'; }
      else { if (clId) clId.value = ''; h.textContent = clIn.value.trim() ? '⚠ Такого клієнта немає в довіднику — оберіть зі списку або «+ Новий клієнт»' : ''; h.className = 'small tfclhint warn'; }
    }
    if (clIn) { clIn.addEventListener('input', clUpd); clIn.addEventListener('change', clUpd); clUpd(); if (!isNew && !clFind(clIn.value)) q('#tfClHint').textContent = clIn.value.trim() ? 'Клієнт записаний як «' + clIn.value.trim() + '» — немає в довіднику. Можна лишити або вибрати зі списку.' : ''; }
    if (q('#tfNewCl')) q('#tfNewCl').onclick = async () => {
      const f = await askForm('Новий клієнт', [{ id: 'name', label: 'Назва (як називаєте)', value: clIn ? clIn.value.trim() : '', req: true }, { id: 'code', label: 'ЄДРПОУ / РНОКПП / VAT', mode: 'numeric', ph: 'для рахунку' }, { id: 'full', label: 'Повна назва (для рахунку)', ph: 'ТОВ «…»' }, { id: 'terms', label: 'Відстрочка оплати, днів', mode: 'numeric', ph: 'напр. 14' }], 'Додати клієнта', 'Клієнт з\'явиться в довіднику «Клієнти» для всіх.');
      if (!f) return;
      const ex = clFind(f.name); if (ex) { clIn.value = ex.name; clUpd(); toast('Такий клієнт уже є — вибрано його.'); return; }
      if (f.terms && !/^\d+$/.test(f.terms)) { toast('Відстрочка — числом днів', 'err'); return; }
      const row = { 'Назва': f.name }; if (f.code) row['Код (ЄДРПОУ / РНОКПП / VAT)'] = f.code; if (f.full) row['Повна назва'] = f.full; if (f.terms) row['Відстрочка, днів'] = f.terms;
      busy(true); try { const out = await api('save', { sheet: 'Клієнти', row }); const c = { id: String(out.row['Клієнт ID']), name: f.name, code: f.code, terms: f.terms };
        L.cl.push(c); const o = document.createElement('option'); o.value = c.name; q('#tfClients').appendChild(o); clIn.value = c.name; clUpd(); toast('Клієнта «' + esc(c.name) + '» додано.'); }
      catch (e) { toast(esc(errT(e)), 'err'); } finally { busy(false); }
    };
    if (q('#tfTplName')) { q('#tfTplName').oninput = e => e.target.dataset.touched = '1'; w.querySelectorAll('[data-c="Клієнт (як записано)"], [data-c="Звідки"], [data-c="Куди"]').forEach(e => e.addEventListener('input', tplUpd)); tplUpd(); }
    // новий рейс: номер — наступний для машини (як у «Маршрутах»), можна виправити
    const truckHint = () => {   // логіст №8, №9: хто зараз на машині і чи вона ще в рейсі — з дошки (без заборони)
      const t = q('[data-c="Авто ID"]') && q('[data-c="Авто ID"]').value, bt = t && board && board.trucks ? board.trucks.find(x => x.id === t) : null; let h = '';
      if (bt && q('[data-c="Водій ID"]') && !q('[data-c="Водій ID"]').value && bt.drivers && bt.drivers[0] && bt.drivers[0].id && [...q('[data-c="Водій ID"]').options].some(o => o.value === bt.drivers[0].id)) { q('[data-c="Водій ID"]').value = bt.drivers[0].id; h += 'Водій — ' + esc(bt.drivers[0].name) + ' (зараз на машині). '; }
      if (bt && bt.trip && (!v || bt.trip.id !== v['Рейс ID'])) { const ld = q('[data-c="Дата завантаження"]') && q('[data-c="Дата завантаження"]').value; if (!bt.trip.unload || (ld && bt.trip.unload > ld)) h += '⚠ ' + esc(t) + ' ще в рейсі ' + esc(bt.trip.id) + ' (' + esc(bt.trip.from || '') + ' → ' + esc(bt.trip.to || '?') + (bt.trip.unload ? ', розвантаження ' + dd(bt.trip.unload) : ', розвантаження не вказане') + ') — це вкладений рейс?'; }
      if (q('#tfMsg') && (h || q('#tfMsg').dataset.hint)) { q('#tfMsg').innerHTML = h; q('#tfMsg').dataset.hint = h ? '1' : ''; } };
    w.querySelectorAll('[data-c="Авто ID"], [data-c="Дата завантаження"]').forEach(e => e.addEventListener('change', truckHint));
    if (board) setTimeout(truckHint, 50); else api('board').then(b => { if (!board) board = b; if (w.isConnected) truckHint(); }).catch(() => {});   // дошку ще не відкривали (шлях «Заявки → + рейс») — підтягуємо (логіст r2-3)
    if (!isNew && q('[data-c="Авто ID"]')) q('[data-c="Авто ID"]').addEventListener('change', e => { if (e.target.value !== String(v['Авто ID'] || '')) q('#tfMsg').innerHTML = '⚠ Рейс лишиться з номером ' + esc(v['Рейс ID']) + '. Поки головні — «Маршрути»: перенесіть там рядок на аркуш ' + esc(e.target.value) + ' з тим самим номером, інакше вночі з\'явиться дубль.'; });
    const sugg = async () => { const t = q('[data-c="Авто ID"]') && q('[data-c="Авто ID"]').value; if (!t || !q('[data-c="Номер"]') || q('[data-c="Номер"]').dataset.touched) return;
      try { const o = await api('list', { sheet: 'Рейси', filter: { 'Авто ID': t } }); const idn = x => +((String(x['Рейс ID'] || '').match(/-(\d+)$/) || [])[1] || 0);   // номер беремо й з «Рейс ID»: у рейсів від бота поле «Номер» буває порожнім (логіст №1)
        const n = Math.max(0, ...o.rows.map(x => Math.max(+x['Номер'] || 0, idn(x)))) + 1; if (!q('[data-c="Номер"]').dataset.touched) q('[data-c="Номер"]').value = n; } catch (e) {} };
    if (isNew) { if (q('[data-c="Номер"]')) { q('[data-c="Номер"]').oninput = e => e.target.dataset.touched = '1'; if (fromZ && /^\d+$/.test(String(fromZ['Номер']))) q('[data-c="Номер"]').dataset.touched = '1'; } if (q('[data-c="Авто ID"]')) q('[data-c="Авто ID"]').onchange = sugg; sugg(); }
    const close = () => w.remove();
    const save = async reason => {
      const row = {}; w.querySelectorAll('[data-c]').forEach(e => { const c = e.dataset.c; let val = e.value.trim(); if (c === 'Фрахт' || c === 'Сума для рахунку' || c === 'Готівкою' || c === 'Відстрочка, днів' || c === 'Номер' || c === 'Простій, днів' || c === 'Допомога, грн') val = val.replace(/\s/g, '').replace(',', '.');
        const old = c in v ? (e.type === 'date' ? tfDate(v[c]) : String(v[c] == null ? '' : v[c])) : ''; if (isNew || val !== old) row[c] = val; });
      if (q('#tf_adr')) { const a = q('#tf_adr').checked ? 'так' : ''; if (isNew || a !== String(v['АДР'] || '')) row['АДР'] = a; }
      const cross = 'Перехід' in row ? row['Перехід'] : v['Перехід'], adr = 'АДР' in row ? row['АДР'] : v['АДР'], tp = tfType(cross, adr);
      if (has('Тип') && (isNew || tp !== String(v['Тип'] || ''))) row['Тип'] = tp;
      if ('Водій ID' in row) { const d = L.drivers.find(x => x.id === row['Водій ID']); if (has('Водій (як записано)')) row['Водій (як записано)'] = d ? d.name : ''; }
      { const g = c => c in row ? row[c] : (v[c] == null ? '' : String(v[c])), fr = tfNum(g('Фрахт')), iv = tfNum(g('Сума для рахунку')), mix = /безгот/i.test(g('Оплата')) && /готів/i.test(g('Оплата')), cash = tfNum(g('Готівкою'));
        if (iv != null && (isNaN(iv) || iv < 0)) { q('#tfMsg').textContent = 'Сума для рахунку — числом'; return; }
        if (cash != null && (isNaN(cash) || cash < 0)) { q('#tfMsg').textContent = '«Готівкою» — числом'; return; }
        if (mix && !(cash > 0)) { q('#tfMsg').textContent = 'Оплата «безгот + готівка» — вкажіть, скільки готівкою'; return; }
        if (mix && fr != null && cash >= fr) { q('#tfMsg').textContent = 'Готівкою не може бути весь фрахт — тоді оберіть оплату «готівка»'; return; }
        if (!mix && cash > 0) row['Готівкою'] = '';
        const c0 = mix ? cash : 0;
        if (iv != null && fr != null && Math.abs(iv + c0 - fr) > 0.009 && !String(g('Причина різниці')).trim()) { q('#tfMsg').textContent = 'Рахунок' + (c0 ? ' + готівка' : '') + ' не дорівнює фрахту — вкажіть причину різниці'; return; } }
      if (clIn && 'Клієнт (як записано)' in row && row['Клієнт (як записано)'] && !clFind(row['Клієнт (як записано)'])) { q('#tfMsg').textContent = 'Клієнта «' + row['Клієнт (як записано)'] + '» немає в довіднику — оберіть зі списку або «+ Новий клієнт»'; return; }
      if (isNew && has('Оплата') && !row['Оплата']) { q('#tfMsg').textContent = 'Оберіть оплату'; return; }
      if (isNew) {
        if (!row['Авто ID']) { q('#tfMsg').textContent = 'Оберіть машину'; return; }
        if (!/^\d+$/.test(row['Номер'] || '')) { q('#tfMsg').textContent = 'Номер рейсу — цифрами'; return; }
        if (!row['Звідки'] || !row['Куди'] || !row['Дата завантаження']) { q('#tfMsg').textContent = 'Заповніть: звідки, куди, дата завантаження'; return; }
        var extra = [];
        if (q('#tfMoreW') && !q('#tfMoreW').hidden && q('#tfMore').value.trim()) {
          const y0 = +row['Дата завантаження'].slice(0, 4), bad = [];
          q('#tfMore').value.split(/[,;\s]+/).filter(Boolean).forEach(t => { const m = t.match(/^(\d{1,2})\.(\d{1,2})(?:\.(\d{2,4}))?$/); if (!m) { bad.push(t); return; }
            const y = m[3] ? (m[3].length === 2 ? 2000 + +m[3] : +m[3]) : y0; const d = y + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0'); if (isNaN(new Date(d + 'T00:00:00'))) bad.push(t); else if (d !== row['Дата завантаження'] && extra.indexOf(d) < 0) extra.push(d); });
          if (bad.length) { q('#tfMsg').textContent = 'Не зрозуміла дати: ' + bad.join(', ') + ' — пишіть як 26.11'; return; }
          if (extra.length > 20) { q('#tfMsg').textContent = 'За раз — до 20 додаткових рейсів'; return; }
          extra.sort();
        }
        if (has('Джерело')) row['Джерело'] = 'програма (логіст ' + (me.name || me.login) + ')' + (z ? ' · заявка ' + z['Заявка ID'] : '');
        Object.keys(row).forEach(k => { if (row[k] === '') delete row[k]; });
      } else { if (!Object.keys(row).length) { close(); toast('Без змін.'); return; } row['Рейс ID'] = v['Рейс ID']; }
      const b = q('[data-a="1"]'); b.disabled = true; busy(true);
      try {
        const out = await api('save', { sheet: 'Рейси', row, ifHash: isNew ? undefined : v._h, reason });
        close(); board = null; try { store.set('boardCache', ''); } catch (e) {}
        if (isNew && opts.onSaved) { try { await opts.onSaved(out.row['Рейс ID']); } catch (e) {} }
        if (z && isNew) { try { await api('save', { sheet: 'Заявки', row: { 'Заявка ID': z['Заявка ID'], 'Рейс ID': out.row['Рейс ID'], 'Статус': 'рейс створено' }, ifHash: z._h }); z['Рейс ID'] = out.row['Рейс ID']; z['Статус'] = 'рейс створено'; } catch (e) { toast('Рейс створено, але заявку не позначено: ' + esc(errT(e)), 'err'); } }
        let tplMsg = '';
        // ADR-080: ще такі самі рейси на інші дати — наступні номери
        if (isNew && typeof extra !== 'undefined' && extra.length) {
          const made = [], shift = row['Дата розвантаження'] ? Math.round((new Date(row['Дата розвантаження'] + 'T00:00:00') - new Date(row['Дата завантаження'] + 'T00:00:00')) / 864e5) : null;
          let num = +row['Номер'];
          for (const d of extra) {
            const r2 = Object.assign({}, row); num++; r2['Номер'] = String(num); r2['Дата завантаження'] = d;
            if (shift != null) { const u = new Date(d + 'T00:00:00'); u.setDate(u.getDate() + shift); r2['Дата розвантаження'] = u.getFullYear() + '-' + String(u.getMonth() + 1).padStart(2, '0') + '-' + String(u.getDate()).padStart(2, '0'); }
            try { const o2 = await api('save', { sheet: 'Рейси', row: r2 }); made.push(o2.row['Рейс ID']); }
            catch (e) { tplMsg += ' Рейс на ' + d.split('-').reverse().join('.') + ' не створено: ' + esc(errT(e)) + '.'; break; }
          }
          if (made.length) tplMsg = ' І ще ' + made.length + ': ' + made.map(esc).join(', ') + '.' + tplMsg;
        }
        if (isNew && !z && q('#tfSaveTplW')) {
          try {
            const used = tplSel && tplSel.value !== '' ? TPL[+tplSel.value] : null;
            if (used) await api('save', { sheet: 'Шаблони рейсів', row: { 'Шаблон ID': used['Шаблон ID'], 'Використано': (+used['Використано'] || 0) + 1, 'Останнє використання': new Date().toISOString().slice(0, 10) }, ifHash: used._h });
            else if (!q('#tfSaveTplW').hidden && q('#tfSaveTpl').checked) {
              const name = (q('#tfTplName').value || tplName()).trim(), same = TPL.find(t => String(t['Назва']).toLowerCase() === name.toLowerCase());
              const tr = { 'Назва': name, 'Використано': 1, 'Останнє використання': new Date().toISOString().slice(0, 10), 'Хто створив': me.name || me.login };
              TPL_F.forEach(c => { if (row[c] != null && row[c] !== '') tr[c] = row[c]; });
              if (same) { tr['Шаблон ID'] = same['Шаблон ID']; tr['Використано'] = (+same['Використано'] || 0) + 1; }
              await api('save', { sheet: 'Шаблони рейсів', row: tr, ifHash: same ? same._h : undefined }); tplMsg += ' Шаблон «' + esc(name) + '» ' + (same ? 'оновлено' : 'збережено') + '.';
            }
          } catch (e) { tplMsg += ' Шаблон не збережено: ' + esc(errT(e)); }
        }
        const cm = isNew && out.circle ? (out.circle.pending ? ' Кругорейс — коли внесуть експорт перед ним.' : out.circle.id ? ' Кругорейс ' + esc(out.circle.id) + '.' + (out.circle.relinked && out.circle.relinked.length ? ' До нього перенесено пізніші: ' + out.circle.relinked.map(esc).join(', ') + '.' : '') : '') : '';   // 01.12: рейси не по черзі
        const rl = isNew && out.circle && out.circle.relinked && out.circle.relinked.length ? out.circle.relinked : null;   // тест-логіст 01.12: перенесення можна скасувати
        toast((isNew ? '✔ Рейс <b>' + esc(out.row['Рейс ID']) + '</b> створено.' : (out.saved ? '✔ Зміни збережено.' : 'Без змін.')) + cm + tplMsg, '', rl ? { label: 'Скасувати перенесення', run: async () => {
          busy(true); try { for (const id of rl) await api('save', { sheet: 'Рейси', row: { 'Рейс ID': id, 'Кругорейс ID': '' } }); toast('Перенесення скасовано: ' + rl.map(esc).join(', ') + ' — знову без кругорейсу.'); } catch (e) { toast(esc(errT(e)), 'err'); } finally { busy(false); } } } : null);
        if (isNew && opts.onSaved) openBoard(true); else openTrip(out.row['Рейс ID'], z ? 'view' : tripFrom);   // v50: з «Причепи в черзі» — назад на дошку, запис «призначено»
      } catch (e) {
        b.disabled = false;
        if (e.code === 'reason') { const m = String(e.message || ''), both = /Фрахт/.test(m) && /Сума для рахунку/.test(m); const why = /Авто ID/.test(m) && !/Фрахт|Сума для рахунку|Готівкою/.test(m) ? await askText('Чому рейс переходить на іншу машину?', 'Напр. 1105 зламалась — завантажує 1951') : await askText('Чому змінюється ' + (both ? 'фрахт і сума для рахунку' : /Сума для рахунку/.test(m) ? 'сума для рахунку' : 'фрахт') + '?', 'Напр. клієнт погодив доплату за простій'); if (why) return save(why); q('#tfMsg').textContent = 'Без причини змінити суму не можна.'; }
        else if (e.code === 'dup') { if (await ask('Схоже, такий рейс уже є', e.message + '. Якщо це справді окремий рейс — створіть.', 'Так, окремий рейс')) return save('окремий рейс'); if (e.twin) { close(); openTrip(e.twin, tripFrom); } }   // логіст №1
        else if (e.code === 'conflict') { q('#tfMsg').textContent = 'Поки ви редагували, рейс змінив хтось інший. Закрийте вікно й відкрийте рейс заново.'; }
        else q('#tfMsg').textContent = errT(e);
      } finally { busy(false); }
    };
    w.onclick = e => { const bt = e.target.closest('[data-a]'); if (!bt) return; if (bt.dataset.a === '0') close(); else save(); };
  }
  /** Коротке текстове питання (причина зміни). */
  function askText(title, ph, okText) {
    return new Promise(res => {
      const w = document.createElement('div'); w.className = 'ask-wrap';
      w.innerHTML = '<div class="ask" role="dialog" aria-modal="true"><h2></h2><textarea id="atx" rows="3" placeholder=""></textarea><div class="ask-btns"><button class="btn" data-a="0">Скасувати</button><button class="primary" data-a="1"></button></div></div>';
      w.querySelector('h2').textContent = title; w.querySelector('#atx').placeholder = ph || ''; w.querySelector('[data-a="1"]').textContent = okText || 'Зберегти';
      const hid = 'askT' + Date.now(); w.querySelector('h2').id = hid; w.querySelector('.ask').setAttribute('aria-labelledby', hid); w.querySelector('#atx').setAttribute('aria-labelledby', hid);
      w.querySelector('#atx').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); done(w.querySelector('#atx').value.trim()); } };
      const done = v => { w.remove(); res(v); };
      w.onclick = e => { const b = e.target.closest('[data-a]'); if (b) done(b.dataset.a === '1' ? w.querySelector('#atx').value.trim() : ''); };
      dlgOpener = document.activeElement; document.body.appendChild(w); w.querySelector('#atx').focus();
    });
  }

  /** Віконце з кількома полями: fields — [{id, label, type, value, ph, req}]. Повертає {id: значення} або null. */
  function askForm(title, fields, okText, note) {
    return new Promise(res => {
      const w = document.createElement('div'); w.className = 'ask-wrap';
      w.innerHTML = '<div class="ask" role="dialog" aria-modal="true"><h2></h2>' + (note ? '<p class="muted small">' + esc(note) + '</p>' : '') + fields.map(f => '<label for="af_' + f.id + '">' + esc(f.label) + '</label>' + (f.opts ? '<select id="af_' + f.id + '">' + f.opts.map(o => '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(f.value || '') ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('') + '</select>' : '<input id="af_' + f.id + '" type="' + (f.type || 'text') + '" value="' + esc(f.value || '') + '" placeholder="' + esc(f.ph || '') + '"' + (f.mode ? ' inputmode="' + f.mode + '"' : '') + '>')).join('') +
        '<p class="msg" id="afMsg"></p><div class="ask-btns"><button class="btn" data-a="0">Скасувати</button><button class="primary" data-a="1"></button></div></div>';
      w.querySelector('h2').textContent = title; w.querySelector('[data-a="1"]').textContent = okText || 'Зберегти';
      const val = () => fields.reduce((o, f) => (o[f.id] = w.querySelector('#af_' + f.id).value.trim(), o), {});
      const done = v => { w.remove(); res(v); };
      w.onclick = e => { const b = e.target.closest('[data-a]'); if (!b) return; if (b.dataset.a !== '1') return done(null); const v = val(); const miss = fields.find(f => f.req && !v[f.id]); if (miss) { w.querySelector('#afMsg').textContent = 'Заповніть: ' + miss.label; return; } done(v); };
      w.querySelectorAll('input').forEach(i => i.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); w.querySelector('[data-a="1"]').click(); } });
      dlgOpener = document.activeElement; document.body.appendChild(w); w.querySelector('input,select').focus();
    });
  }
  /** Завантажити текст файлом на пристрій (CSV для BAS). */
  function saveFile(name, text, type) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: type || 'text/csv;charset=utf-8' })); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  /* ── RMPD рейсу (з бота RMPD) і адреси рейсу (ADR-070) ── */
  const mapsUrl = q => 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(q);
  const ADDR_L = { load: 'Завантаження', cOut: 'Замитнення', cIn: 'Розмитнення', unload: 'Розвантаження' };
  const rmpdMark = st => st === 'ok' ? '✓' : st === 'none' ? '—' : st === 'warn' ? '⚠' : '⏳';
  /** RMPD-файл: спершу з телефона (працює без інтернету на кордоні), інакше — з сервера, і зберігаємо на телефоні. */
  // файл RMPD — у сховищі IndexedDB (не забирає місце в черги); лише один, останній (QA-5)
  function rmpdCached(ver) { const c = RMPD_MEM; return c && (!ver || c.ver === ver) ? c : null; }
  async function rmpdFetch(tripId, ver) {
    const hit = rmpdCached(ver); if (hit) return hit;
    const r = await api('rmpd.file', { tripId });
    RMPD_MEM = { ver: r.ver, name: r.name, mime: r.mime, data: r.data, trip: tripId }; kvSet('rmpd', RMPD_MEM); store.del('rmpdFile');
    return r;
  }
  async function rmpdOpen(tripId, ver) {
    busy(true);
    try {
      const r = await rmpdFetch(tripId, ver); try { store.set('rmpdSeen_' + ver, '1'); } catch (e) {}
      if (/^image\//.test(r.mime)) {
        const w = document.createElement('div'); w.className = 'ask-wrap'; w.innerHTML = '<div class="ask exphotobox" role="dialog" aria-modal="true" aria-label="RMPD"><img alt="RMPD" src="data:' + esc(r.mime) + ';base64,' + r.data + '"><div class="ask-btns"><button class="primary">Закрити</button></div></div>';
        document.body.appendChild(w); w.querySelector('button').onclick = () => w.remove(); return;
      }
      const bin = atob(r.data), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      const url = URL.createObjectURL(new Blob([u], { type: r.mime || 'application/pdf' }));
      const a = document.createElement('a'); a.href = url; a.target = '_blank'; a.rel = 'noopener'; if (/iP(hone|ad)/.test(navigator.userAgent)) a.download = r.name || 'RMPD.pdf';
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (e) { toast('<b>RMPD не відкрився</b>: ' + esc(errT(e)) + (navigator.onLine ? '' : ' Немає зв\'язку — відкрийте, коли з\'явиться інтернет.'), 'err'); }
    finally { busy(false); }
  }
  function rmpdCard(r, tripId, office) {
    if (!r) return '';
    return '<section class="card rmpdc st-' + r.state + '"><div class="rmpdh"><b>RMPD</b><span>' + rmpdMark(r.state) + ' ' + esc(r.label) + '</span></div>' +
      (r.state === 'ok' && r.who ? '<p class="muted small">' + esc(r.who) + (r.when ? ', ' + esc(r.when) : '') + '</p>' : '') +
      (office && r.issues ? '<p class="cnote">' + esc(r.issues) + '</p>' : '') +
      (r.file ? '<button class="' + (office ? 'btn' : 'primary') + ' rmpdgo" data-rmpd="' + esc(tripId) + '" data-ver="' + esc(r.ver) + '">' + (office ? '' : '📄 ') + 'Відкрити RMPD</button>' : (r.state !== 'none' && !office ? '<p class="muted small">Файл з\'явиться тут, щойно логіст надішле його боту.</p>' : '')) + '</section>';
  }
  const bindRmpd = box => box.querySelectorAll('[data-rmpd]').forEach(b => b.onclick = () => rmpdOpen(b.dataset.rmpd, b.dataset.ver));
  /** Логіст: адреси рейсу (з заявки — бот; немає — вписати). */
  function addrCard(a, tripId, canEdit, need) {
    a = a || {}; const has = Object.keys(ADDR_L).some(k => a[k]);
    // ідея власниці №5: логіст бачить, яких адрес бракує водію (лише точки, що ще попереду)
    const miss = (need || []).filter(k => !a[k]).map(k => ADDR_L[k].toLowerCase());
    const drv = canEdit && need ? (miss.length ? '<p class="addrwarn">⚠ Водію бракує точних адрес: <b>' + esc(miss.join(', ')) + '</b>. Зараз водій бачить лише ' + (miss.some(m => /завант|розвант/.test(m)) ? 'місто' : 'назву переходу') + '.</p>' : '<p class="addrok">✓ Водій бачить усі адреси, що попереду.</p>') : '';
    // згортається (власниця 23.11: «тут треба мати можливість згорнути»); стан пам'ятаємо на пристрої
    const nHas = Object.keys(ADDR_L).filter(k => a[k]).length, openA = store.get('addrOpen') === '1';
    const sumTxt = miss.length ? '<span class="adsum bad">бракує водію: ' + esc(miss.join(', ')) + '</span>' : nHas ? '<span class="adsum ok">вписано ' + nHas + ' з ' + Object.keys(ADDR_L).length + '</span>' : '<span class="adsum">не вписано</span>';
    return '<details class="card addrc"' + (openA ? ' open' : '') + ' ontoggle="try{localStorage.setItem(\'addrOpen\',this.open?\'1\':\'\')}catch(e){}"><summary><h2>Адреси</h2>' + sumTxt + '<span class="adtog" aria-hidden="true"></span></summary>' + drv + Object.keys(ADDR_L).map(k => canEdit
      ? '<label for="ad_' + k + '">' + ADDR_L[k] + '</label><div class="adrow"><input id="ad_' + k + '" data-ad="' + k + '" value="' + esc(a[k] || '') + '" placeholder="вулиця, місто, індекс — або посилання з карти">' + (a[k] ? '<a class="btn" target="_blank" rel="noopener" href="' + esc(mapsUrl(a[k])) + '">Карта</a>' : '') + '</div>'
      : (a[k] ? '<div class="kv"><span>' + ADDR_L[k] + '</span><b><a target="_blank" rel="noopener" href="' + esc(mapsUrl(a[k])) + '">' + esc(a[k]) + '</a></b></div>' : '')).join('') +
      (canEdit ? '<p class="msg" role="alert" id="adMsg"></p><button class="primary" id="adSave" data-adtrip="' + esc(tripId) + '">Зберегти адреси</button><p class="muted small">Водій побачить кнопку «Навігація». З заявки адреси підтягує бот; чого немає — впишіть тут.</p>' : (has ? '' : '<p class="muted">Адрес ще немає.</p>')) + '</details>';
  }
  function bindAddr(box) {
    const b = box.querySelector('#adSave'); if (!b) return;
    b.onclick = async () => {
      const addr = {}; box.querySelectorAll('[data-ad]').forEach(i => addr[i.dataset.ad] = i.value.trim());
      b.disabled = true; busy(true);
      try { const r = await api('trip.addr', { tripId: b.dataset.adtrip, addr }); box.innerHTML = addrCard(r.addr, b.dataset.adtrip, true, box._need); bindAddr(box); toast(r.changed ? '✔ Адреси збережено.' : 'Без змін.'); }
      catch (e) { $('adMsg').textContent = errT(e); b.disabled = false; }
      finally { busy(false); }
    };
  }
  /** Водій: наступна точка за кроками рейсу. */
  /** Крок 3 вкладок (08.12): водій міг пропустити крок («завантажено») і відмітити пізніший («на кордоні») — тоді все до останнього відміченого вважаємо пройденим,
      щоб «Зараз — …» збігалося з головною кнопкою (сервер рахує next від останнього відміченого). */
  const stepDoneF = v => { const S = v.steps || [], last = S.reduce((m, x, i) => x.at ? i : m, -1); return s => S.some((x, i) => x.step === s && (x.at || i <= last)); };
  function navPoint(v) {
    const a = v.addr || {}, done = stepDoneF(v), has = s => v.steps.some(x => x.step === s);
    let k = 'load';
    if (done('завантажено')) k = has('замитнення') && !done('замитнення') && a.cOut ? 'cOut' : has('розмитнення') && done('кордон пройдено') && !done('розмитнення') && a.cIn ? 'cIn' : 'unload';
    const q = a[k] || (k === 'load' ? v.trip.from : k === 'unload' ? v.trip.to : '');
    return q ? { k, q, exact: !!a[k] } : null;
  }
  /** Водій: усі точки рейсу (ідея власниці №5) — завантаження, замитнення, перехід, розмитнення, розвантаження; пройдені позначені. */
  function routePoints(v) {
    const a = v.addr || {}, done = stepDoneF(v), has = s => v.steps.some(x => x.step === s), out = [];
    const add = (k, label, step, exact, city) => out.push({ k, label, q: exact || city || '', exact: exact || '', city: city || '', done: done(step) });
    add('load', 'Завантаження', 'завантажено', a.load, v.trip.from);
    if (has('замитнення')) add('cOut', 'Замитнення', 'замитнення', a.cOut, '');
    if (has('кордон пройдено') && v.trip.crossing) add('cross', 'Перехід', 'кордон пройдено', '', 'пункт пропуску ' + v.trip.crossing);
    if (has('розмитнення')) add('cIn', 'Розмитнення', 'розмитнення', a.cIn, '');
    add('unload', 'Розвантаження', 'розвантажено', a.unload, v.trip.to);
    return out;
  }
  const rptAddr = (p, v) => p.exact ? esc(p.exact) : p.k === 'cross' ? esc(v.trip.crossing) : p.city ? esc(p.city) + ' <span class="rwarn">· точну адресу уточнює логіст</span>' : '<span class="rwarn">адресу ще не надано — уточніть у логіста</span>';
  const rptNav = (p, cls) => p.q ? '<a class="' + cls + ' rnav" target="_blank" rel="noopener" href="' + esc(mapsUrl(p.q)) + '">' + svgI('M12 2l7 19-7-4-7 4z') + 'Навігація</a>' : '';
  /** На головній — лише актуальна адреса за статусом рейсу; «Усі адреси» — окремим віконцем (рішення власниці 23.11). */
  function routeCard(v) {
    const all = routePoints(v), p = all.find(x => !x.done); if (!p) return '';
    return '<section class="card drvroute" aria-label="Куди їхати зараз"><div class="rlab rnow">Зараз — ' + esc(p.label.toLowerCase()) + '</div><div class="raddr rbig">' + rptAddr(p, v) + '</div>' +
      '<div class="rbtns">' + rptNav(p, 'primary') + '<button class="btn" id="rAll" aria-label="Усі адреси (' + all.length + ')">Усі <span class="rlong">адреси </span>· ' + all.length + '</button></div></section>';
  }
  function routeAll() {
    const v = stCur; if (!v || !v.trip) return; const all = routePoints(v), cur = all.find(x => !x.done);
    const w = document.createElement('div'); w.className = 'ask-wrap';
    w.innerHTML = '<div class="ask tsheet" role="dialog" aria-modal="true"><h2>Усі адреси рейсу ' + esc(v.trip.id) + '</h2>' + all.map(p => '<div class="rpt' + (p === cur ? ' rnext' : '') + (p.done ? ' rdone' : '') + '"><div class="rlab">' + (p.done ? '✓ ' : '') + esc(p.label) + (p === cur ? ' · зараз' : '') + '</div><div class="raddr">' + rptAddr(p, v) + '</div>' + rptNav(p, p === cur ? 'primary' : 'btn') + '</div>').join('') +
      '<div class="ask-btns"><button class="btn" data-a="0">Закрити</button></div></div>';
    const from = document.activeElement, close = () => { w.remove(); if (from && from.isConnected) try { from.focus(); } catch (e) {} };   // фокус — назад на «Усі адреси»
    w.onclick = e => { if (e.target === w || e.target.closest('[data-a="0"]')) close(); };
    w.onkeydown = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } };
    document.body.appendChild(w); w.querySelector('[data-a="0"]').focus();
  }
  async function openTrip(id, from) {
    tripFrom = from || 'board'; $('tripBackT').textContent = tripFrom === 'view' ? (current && current.sheet === 'Рейси' ? 'Рейси' : 'Таблиця') : tripFrom === 'debts' ? 'Боржники' : tripFrom === 'inv' ? 'До виставлення' : tripFrom === 'mypay' ? 'Мої рейси' : tripFrom === 'probs' ? 'Проблеми водіїв' : tripFrom === 'home' ? 'Головна' : board ? 'Дошка' : 'Назад';
    show('trip'); const nav = navSeq; $('tripBody').innerHTML = '<p class="muted">Завантажую рейс ' + esc(id) + '…</p>';
    const can = new Set(sheets.map(s => s.name));
    const getRows = (sheet, filter) => can.has(sheet) ? api('list', { sheet, filter }).catch(() => null) : Promise.resolve(null);
    try {
      const [tr, zv, mv, jr] = await Promise.all([getRows('Рейси', { 'Рейс ID': id }), getRows('Заявки', { 'Рейс ID': id }),
        getRows('Рухи коштів', { 'Рейс ID': id }), getRows('Журнал змін', { 'Запис ID': id })]);
      if (nav !== navSeq) return;
      const r = tr && tr.rows[0];
      if (!r) { $('tripBody').innerHTML = '<p class="msg">Рейс ' + esc(id) + ' не знайдено.</p>'; return; }
      const own = (x, k) => x && x.rows ? x.rows.filter(z => String(z[k] == null ? '' : z[k]).trim() === String(id)) : null;
      $('tripBody').innerHTML = tripHtml(r, tr.columns, own(zv, 'Рейс ID'), own(mv, 'Рейс ID'), own(jr, 'Запис ID'));
      if ($('tripEdit')) $('tripEdit').onclick = () => tripForm(r);
      if ($('tripRep')) $('tripRep').onclick = () => { const keep = ['Тип', 'Клієнт ID', 'Клієнт (як записано)', 'Звідки', 'Куди', 'Перехід', 'Вантаж', 'АДР', 'Фрахт', 'Валюта', 'Оплата', 'Відстрочка, днів', 'Контакт клієнта', 'Адреса завантаження', 'Адреса розвантаження', 'Термінал'];
        const pre = {}; keep.forEach(k => { if (r[k] !== '' && r[k] != null) pre[k] = r[k]; }); tripForm(null, { truck: String(r['Авто ID'] || ''), preset: pre }); };
      $('tripBody').querySelectorAll('[data-tfold]').forEach(b => b.onclick = () => tripFolderOpen(b.dataset.tfold));
      $('tripBody').querySelectorAll('[data-tpa]').forEach(b => b.onclick = () => trPackDo(r, b.dataset.tpa));
      if ($('tripEch')) $('tripEch').onclick = () => echPrepOpen(id);
      if (r['Водій ID'] && can.has('Працівники') && me.role !== 'водій') getRows('Працівники', { 'Працівник ID': r['Водій ID'] }).then(p => {   // телефон водія — одним натиском (логіст №5)
        const tel = p && p.rows[0] && String(p.rows[0]['Телефон'] || '').trim(); if (!tel || nav !== navSeq || !$('tripCall')) return;
        $('tripCall').innerHTML = '<a class="btn calldrv" href="tel:' + esc(tel.replace(/[^\d+]/g, '')) + '">📞 Водій: ' + esc(tel) + '</a>'; });
      api('trip.status', { tripId: id }).then(v => { if (!v || !v.trip || !$('tripSt') || nav !== navSeq) return;
        const any = v.steps.some(x => x.at) || (v.problems || []).length, last = v.steps.map(x => !!x.at).lastIndexOf(true);
        if (last >= 0 && $('tripBadge')) { const ev = v.steps[last].step; $('tripBadge').innerHTML = badge(ST_GRP[ev] || 'go', cap(ev)); }
        const office = ['адмін', 'керівник', 'логіст'].indexOf(me.role) >= 0 && !me.viewAs, ST_W = { 'нова': 'нова', 'в роботі': 'в роботі', 'вирішено': 'вирішено' };   // v51: перегляд — без «Відмітити за водія» / відповідей
        const canAns = p => me.role !== 'логіст' || p.owner !== 'керівник';
        const probH = p => '<div class="cnote prob-' + (p.state === 'вирішено' ? 'done' : p.state === 'в роботі' ? 'work' : 'new') + '"><b>Проблема ' + tkTime(p.at) + ' · ' + esc(ST_W[p.state] || 'нова') + ' · ' + (p.owner === 'керівник' ? 'керівника' : 'логіста') + '</b><br>' + esc(p.text) +
          (p.answer ? '<br><span class="muted small">Відповідь (' + [esc(p.answerWho || ''), p.answerAt ? tkTime(p.answerAt) : ''].filter(Boolean).join(', ') + '): </span>' + esc(p.answer) : '') +
          (office && p.state !== 'вирішено' ? '<div class="probact">' + (p.state !== 'в роботі' ? '<button class="btn" data-pa="в роботі" data-pid="' + esc(p.id) + '">Взяти в роботу</button>' : '') + (canAns(p) ? '<button class="btn" data-pa="вирішено" data-pid="' + esc(p.id) + '">Закрити…</button>' : '<span class="muted small">Вирішує керівник</span>') + (me.role === 'логіст' && p.owner !== 'керівник' ? '<button class="btn" data-pa="керівнику" data-pid="' + esc(p.id) + '">Передати керівнику…</button>' : '') + '</div>' : '') + '</div>';
        const unlSt = v.steps.find(x => x.step === 'розвантажено' && x.at), unlD = unlSt ? new Date(unlSt.at) : null, unlIso = unlD ? unlD.getFullYear() + '-' + String(unlD.getMonth() + 1).padStart(2, '0') + '-' + String(unlD.getDate()).padStart(2, '0') : '';
        const unlBtn = office && unlSt && !r['Дата розвантаження'] && canTrip() ? '<p><button class="btn" id="tripUnl">Поставити дату розвантаження: ' + esc(unlIso.split('-').reverse().join('.')) + '</button></p>' : '';   // логіст №12
        const done0 = !!r['Дата розвантаження'] || trEnded(r), markBtn = (office && v.next && !done0 ? '<p><button class="btn" id="tripMark">Відмітити за водія: «' + esc(ST_LABEL[v.next] || cap(v.next)) + '»</button></p>' : '') + unlBtn;   // логіст №11
        if (!any && done0) { $('tripSt').innerHTML = ''; return; }   // закритий рейс без кроків — без порожнього блоку
        $('tripSt').innerHTML = '<section class="card tsteps"><h2>Кроки рейсу від водія</h2>' + (any ? '<ol class="tl">' + v.steps.map((x, i) => '<li class="' + (i === last ? 'now' : x.at ? 'done' : 'todo') + '"><span class="dot" aria-hidden="true"></span><span class="tl-t">' + esc(cap(x.step)) + (i === last ? '<span class="sr"> — зараз</span>' : '') + '</span>' + (x.at ? '<small>' + tkTime(x.at) + '</small>' : i < last ? '<small>пропущено</small>' : '') + '</li>').join('') + '</ol>' +
          (v.problems || []).map(probH).join('') : '<p class="muted">Водій ще нічого не відмітив.</p>') + markBtn + '</section>';
        $('tripSt').querySelectorAll('[data-pa]').forEach(b => b.onclick = async () => {   // логіст №3: відповідь водію
          const state = b.dataset.pa; let text = '';
          if (state === 'вирішено') { text = await askText('Як вирішили?', 'Напр. EX передали, митниця пропустила', 'Вирішено'); if (!text) return; }
          if (state === 'керівнику') { text = await askText('Що потрібно від керівника?', 'Напр. ремонт за рахунок фірми? клієнт вимагає штраф', 'Передати'); if (text === null || text === undefined) return; }
          busy(true); try { await api('trip.problem.answer', { tripId: id, problemId: b.dataset.pid, state, text, opId: 'PA-' + newId().slice(0, 16) }); board = null; try { store.set('boardCache', ''); } catch (e) {} toast(state === 'вирішено' ? '✔ Проблему закрито — водій бачить відповідь.' : state === 'керівнику' ? '✔ Передано керівнику — він отримав сповіщення.' : '✔ Водій бачить, що проблема в роботі.'); openTrip(id, tripFrom); }
          catch (e) { toast(esc(errT(e)), 'err'); } finally { busy(false); } });
        if ($('tripUnl')) $('tripUnl').onclick = async () => { busy(true); try { await api('save', { sheet: 'Рейси', row: { 'Рейс ID': id, 'Дата розвантаження': unlIso }, ifHash: r._h }); board = null; try { store.set('boardCache', ''); } catch (e) {} toast('✔ Дату розвантаження поставлено.'); openTrip(id, tripFrom); } catch (e) { toast(esc(errT(e)), 'err'); } finally { busy(false); } };
        if ($('tripMark')) $('tripMark').onclick = async () => { if (!await ask('Відмітити за водія «' + (ST_LABEL[v.next] || v.next) + '»?', 'У кроці буде позначка «офіс».', 'Відмітити')) return;
          busy(true); try { await api('trip.status.add', { tripId: id, event: v.next, opId: 'OM-' + newId().slice(0, 16) }); board = null; try { store.set('boardCache', ''); } catch (e) {} openTrip(id, tripFrom); } catch (e) { toast(esc(errT(e)), 'err'); } finally { busy(false); } };
      }).catch(() => {});
      api('tripdoc', { tripId: id }).then(v => { if (!v || nav !== navSeq || !$('tripDocs')) return;
        const edit = ['адмін', 'керівник', 'логіст'].indexOf(me.role) >= 0;
        if (r['Дата розвантаження'] || trEnded(r)) v.need = [];
        const shut = !!(r['Дата розвантаження'] || trEnded(r)), hasA = v.addr && Object.keys(v.addr).some(k => v.addr[k]);
        $('tripDocs').innerHTML = rmpdCard(v.rmpd, id, true) + (shut && !hasA ? '' : '<div id="tripAddr">' + addrCard(v.addr, id, edit, v.need) + '</div>') + (shut && !(v.list || []).length ? '' : tdocCard(v.list, true));
        bindTdocList($('tripDocs')); bindRmpd($('tripDocs')); if ($('tripAddr')) { $('tripAddr')._need = v.need; bindAddr($('tripAddr')); } }).catch(() => {});   // адреси для закритого рейсу — без «бракує» (нижче)
    } catch (e) { if (nav === navSeq) $('tripBody').innerHTML = errBox(e); }
  }
  /** v57.1 (коло 1, 01.12): ланцюжок документів після розвантаження в картці рейсу — передано → акт і рахунок → [перевірка] → надіслано (ТТН) → отримано. */
  function trPackCard(r) {
    const u = trDay(r['Дата розвантаження']), P = trPack(r), lg = ['адмін', 'керівник', 'логіст'].indexOf(me.role) >= 0 && !me.viewAs, bh = ['адмін', 'керівник', 'бухгалтер'].indexOf(me.role) >= 0 && !me.viewAs;
    if (!u || u > trToday() || (!P.step && u < PACK_FROM)) return '';   // пакети ведемо з 28.11 — давні рейси не тягнемо
    const ci = P.step ? PK_STEPS.findIndex(x => x[0] === P.step) : -1;
    const steps = '<ol class="pks">' + PK_STEPS.map((x, i) => '<li class="' + (i < ci || (P.step === 'sent' && x[0] === 'review') || (P.step === 'got' && i <= ci) ? 'done' : i === ci ? 'cur' + (P.lvl ? ' ' + P.lvl : '') : '') + (x[0] === 'review' ? ' opt' : '') + '">' + esc(x[1]) + '</li>').join('') + '</ol>';
    const A = [];
    if (!P.step && lg) A.push('<button type="button" class="primary" data-tpa="hand">Передати в бухгалтерію</button>');
    if (P.step === 'handed') { if (bh) A.push('<button type="button" class="primary" data-tpa="docs">Акт і рахунок готові</button>'); if (lg) A.push('<button type="button" class="linkbtn" data-tpa="unhand">Скасувати передачу</button>'); }
    if (P.step === 'docs' && lg) A.push('<button type="button" class="btn" data-tpa="review">На перевірку клієнту</button>', '<button type="button" class="primary" data-tpa="send">Надіслано клієнту…</button>');
    if (P.step === 'review' && lg) A.push('<button type="button" class="primary" data-tpa="send">Клієнт погодив — надіслано…</button>', '<button type="button" class="btn" data-tpa="fix">Правки — назад бухгалтеру</button>');
    if (P.step === 'sent' && lg) A.push('<button type="button" class="btn" data-tpa="got">Клієнт отримав</button>', '<button type="button" class="linkbtn" data-tpa="fix">Клієнт знайшов помилку</button>');
    const send = '<div class="pksend" id="tpSend" hidden><label><input type="radio" name="tpHow" value="Нова пошта" checked> Нова пошта</label><label><input type="radio" name="tpHow" value="email"> email</label>' +
      '<label class="pkttn">ТТН<input id="tpTtn" inputmode="numeric" placeholder="20450000000000" maxlength="20"></label><button type="button" class="btn small primary" data-tpa="sent">Зберегти</button></div>';
    const lab = P.step ? P.label + (P.step === 'sent' && P.np ? ' · НП: ' + P.np : P.since ? ' · з ' + dd(P.since) : '') : 'Розвантажено ' + dd(u) + ' — передайте в бухгалтерію';
    return '<section class="card tpack"><h2>Документи для оплати</h2>' + steps + '<p class="pkl' + (P.lvl ? ' ' + P.lvl : !P.step ? ' warn' : '') + '">' + esc(lab) + '</p>' + (A.length ? '<div class="tp-acts">' + A.join('') + '</div>' + send : '') + '</section>';
  }
  async function trPackDo(r, a) {
    const id = String(r['Рейс ID']), now = new Date().toISOString(), F = {
      hand: { 'Передано в бухгалтерію': now, 'Передав у бухгалтерію': me.name }, unhand: { 'Передано в бухгалтерію': '', 'Передав у бухгалтерію': '' },
      docs: { 'Акт і рахунок готові': now, 'Затвердив акт': me.name }, review: { 'На перевірці в клієнта': now }, got: { 'Отримано клієнтом': now },
      fix: { 'Акт і рахунок готові': '', 'Затвердив акт': '', 'На перевірці в клієнта': '', 'Пакет надіслано': '', 'Спосіб надсилання': '', 'ТТН НП': '', 'Статус ТТН': '' } };
    let row = F[a];
    if (a === 'send') { const b = $('tpSend'); if (b) { b.hidden = !b.hidden; if (!b.hidden) npChips('tpTtn', id); } return; }
    if (a === 'sent') { const how = (document.querySelector('input[name="tpHow"]:checked') || {}).value || 'Нова пошта', ttn = ($('tpTtn') ? $('tpTtn').value : '').replace(/\D/g, '');
      if (how === 'Нова пошта' && !/^\d{14}$/.test(ttn)) return toast('ТТН Нової пошти — 14 цифр', 'err');
      row = { 'Пакет надіслано': now, 'Спосіб надсилання': how, 'ТТН НП': how === 'Нова пошта' ? ttn : '' }; }
    if (!row) return;
    busy(true); try { await api('save', { sheet: 'Рейси', row: Object.assign({ 'Рейс ID': id }, row) }); toast('✔ Збережено'); board = null; try { store.set('boardCache', ''); } catch (e) {} openTrip(id, tripFrom); }
    catch (e) { toast(esc(errT(e)), 'err'); } finally { busy(false); }
  }
  function tripHtml(r, cols, orders, moves, journal) {
    const has = c => cols.indexOf(c) >= 0 && r[c] !== '' && r[c] !== null && r[c] !== undefined && !(r[c] === 0 && c !== 'Фрахт');   // нулі мовчать (аналітик 01.12)
    const invKv = r => { if (cols.indexOf('Сума для рахунку') < 0 || !has('Фрахт')) return ''; const n = x => { const t = String(x == null ? '' : x).replace(/[\s ]/g, '').replace(',', '.'); return t === '' ? null : +t; };
      const fr = n(r['Фрахт']), iv0 = n(r['Сума для рахунку']), cash = n(r['Готівкою']) || 0, cur = ({ EUR: '€', PLN: 'zł', USD: '$', UAH: 'грн' })[String(r['Валюта'] || '').toUpperCase()] || r['Валюта'] || '';
      const mm = x => esc(money(Math.round(x * 100) / 100)) + ' ' + esc(cur);
      let h = cash ? '<div class="kv"><span>Готівкою</span><b>' + mm(cash) + '</b></div>' : '';
      if ((iv0 == null || isNaN(iv0)) && !cash) return '';   // «як фрахт» — зайве (критик 01.12)
      const iv = iv0 == null || isNaN(iv0) ? (fr || 0) - cash : iv0;
      h += '<div class="kv"><span>Сума для рахунку</span><b>' + mm(iv) + (iv0 == null ? ' <span class="muted small">(фрахт − готівка)</span>' : '') + '</b></div>';
      const diff = fr != null && !isNaN(fr) ? Math.round((iv + cash - fr) * 100) / 100 : 0;
      if (diff) h += '<div class="kv' + (diff < 0 ? ' bad' : '') + '"><span>' + (diff > 0 ? 'Повернення клієнту' : 'Рахунок' + (cash ? ' + готівка' : '') + ' менші за фрахт') + '</span><b>' + mm(Math.abs(diff)) + '</b></div>';
      if (r['Причина різниці']) h += '<div class="kv"><span>Причина різниці</span><b>' + esc(r['Причина різниці']) + '</b></div>';
      return h; };
    const f = (label, c, cls) => has(c) ? '<div class="kv' + (cls ? ' ' + cls : '') + '"><span>' + esc(label) + '</span><b>' + esc(fmt(typeof r[c] === 'number' ? money(r[c]) : r[c])) + '</b></div>' : '';
    const realDate = x => { if (x == null || x === '' || typeof x !== 'string' && !(x instanceof Date)) return false; const d = new Date(x); return !isNaN(d) && d.getFullYear() >= 2000; };   // 0/1 з таблиці — не дата («27.01.1900», етап 1 дизайну)
    const unl = r['Дата розвантаження'], due = realDate(r['Очікувана оплата']) ? r['Очікувана оплата'] : '';
    const late = due && !r['Оплачено'] && new Date(due) < new Date(new Date().toDateString());
    let h = '<div class="thead"><div class="ttl"><h1>Рейс ' + esc(r['Рейс ID']) + '</h1><span id="tripBadge"></span>' + (canTrip() && !me.viewAs ? '<button class="' + (trPack(r).step === 'got' || !r['Дата розвантаження'] || trDay(r['Дата розвантаження']) < PACK_FROM ? 'primary' : 'btn') + '" id="tripRep">Повторити рейс</button>' : '') + (canTrip() ? '<button class="btn" id="tripEdit">Виправити</button>' : '') + '<button class="btn" data-tfold="' + esc(r['Рейс ID']) + '">Документи рейсу</button>' + (echOffice() && echIntl(r['Тип'], r['Перехід']) && !r['Дата розвантаження'] && !/імп/i.test(tripDirV(r)) ? '<button class="btn" id="tripEch">Підготувати реєстрацію в єЧергу</button>' : '') + '<span id="tripCall"></span></div>' +
      '<p class="tplates">' + [r['Авто ID'] && '<span class="plate ua">' + esc(r['Авто ID']) + '</span>', r['Водій (як записано)'] && esc(r['Водій (як записано)']), r['Тип'] && esc(r['Тип']), r['АДР'] && '<span class="badge b-warn">' + svgI(PROB.drv) + 'АДР</span>', r['Кругорейс ID'] && 'кругорейс ' + esc(r['Кругорейс ID']), trBot(r) && '<span class="tn-bot" title="Рейс записав бот «Заявки → рейси» — перевірте строк оплати, фрахт і клієнта">вніс бот</span>'].filter(Boolean).join(' · ') + '</p></div>';
    h += '<div class="tlay"><div class="tmain"><div class="route card"><div><span class="muted small">Завантаження</span><b>' + esc(r['Звідки'] || '—') + '</b><span>' + (trDay(r['Дата завантаження']) ? trDd(trDay(r['Дата завантаження'])) : esc(fmt(r['Дата завантаження']))) + '</span></div>' +
      '<div class="arrow">→</div><div><span class="muted small">Розвантаження</span><b>' + esc(r['Куди'] || '—') + '</b><span>' + (unl ? (trDay(unl) ? trDd(trDay(unl)) : esc(fmt(unl))) : '<span class="muted">дата не вказана</span>') + '</span></div></div><div id="tripSt"></div>';   // v57.1: картка = розгорнута бічна панель — ліворуч рейс, праворуч «Що зробити» й документи
    const cargo = [f('Контейнер', 'Контейнер'), f('Термінал', 'Термінал'), f('Повернути порожній до', 'Повернути до'), f('Повернуто', 'Повернення порожнього'), f('Вантаж', 'Вантаж'), f('Тонн', 'Тонн'), f('Перехід', 'Перехід'), f('Км', 'Км'), f('Пальне, л', 'Пальне, л'), f('Допомагав вантажити', 'Допомагав'), f('ТТН документів', 'ТТН документів')].join('');
    const pay = [f('Клієнт', 'Клієнт (як записано)'), f('Клієнт ID', 'Клієнт ID'), f('Контакт клієнта', 'Контакт клієнта'), (has('Фрахт') ? '<div class="kv big"><span>Фрахт</span><b>' + esc(money(r['Фрахт'])) + '\u00a0' + esc(({ EUR: '€', PLN: 'zł', USD: '$', UAH: 'грн' })[String(r['Валюта'] || '').toUpperCase()] || r['Валюта'] || '') + '</b></div>' : ''), invKv(r), f('Оплата', 'Оплата'),
      f('Відстрочка, днів', 'Відстрочка, днів'), (due ? f('Очікувана оплата', 'Очікувана оплата', late ? 'bad' : '') : ''), f('Оплачено', 'Оплачено', 'ok'), f(trBot(r) ? 'Умови заявки' : 'Коментар оплати', 'Коментар оплати')].join('');
    const sal = [f('Зарплата (Аналітика)', 'Зарплата (Аналітика)'), f('Зарплата (нова)', 'Зарплата (нова)'), f('Особлива ставка', 'Особлива ставка'), f('Як порахована', 'Як порахована')].join('');
    const todo = [late && '<div class="ttodo bad"><b>Оплату не відмічено</b><small>Строк був ' + esc(fmt(due)) + ', позначки «Оплачено» немає' + (r['Коментар оплати'] ? ' · ' + esc(r['Коментар оплати']) : '') + '</small></div>',
      !unl && '<div class="ttodo warn"><b>Немає дати розвантаження</b><small>Поставте, щойно водій розвантажиться</small></div>'].filter(Boolean).join('');
    const side = '<aside class="tside">' + trPackCard(r) + (todo ? '<section class="card"><h2>Що зробити</h2>' + todo + '</section>' : '') + '<div id="tripDocs"></div></aside>';
    h += '<div class="tgrid">';
    if (cargo) h += '<section class="card"><h2>Вантаж і дорога</h2>' + cargo + '</section>';
    if (pay) h += '<section class="card"><h2>Клієнт і оплата</h2>' + pay + '</section>';
    if (sal) h += '<section class="card"><h2>Зарплата водія</h2>' + sal + '</section>';
    const ucond = String((trBot(r) ? r['Коментар оплати'] : '') || '').trim(), unote = String(r['Примітки'] || '').trim();   // фінальна перевірка 01.12: умови не повторюємо в «Примітках»
    if (has('Примітки') && !(ucond && (unote === ucond || unote.indexOf(ucond) >= 0 || ucond.indexOf(unote) >= 0))) h += '<section class="card"><h2>Примітки</h2><p>' + esc(r['Примітки']) + '</p></section>';
    { const pz = []; if (r['Простій, днів']) pz.push('Простій: ' + esc(r['Простій, днів']) + ' дн.' + (r['Причина простою'] ? ' (' + esc(r['Причина простою']) + ')' : '')); if (r['Відмова / недовантаження']) pz.push(esc(cap(r['Відмова / недовантаження'])));
      if (r['Допомагав'] || r['Допомога, грн']) pz.push('Допомога з вантаженням: ' + esc(r['Допомагав'] || '') + (r['Допомога, грн'] ? ' · ' + esc(money(r['Допомога, грн'])) + ' грн' : ''));
      if (pz.length) h += '<section class="card"><h2>Для зарплати водія</h2><p>' + pz.join('<br>') + '</p><p class="muted small">Факт від логіста; скільки з цього водію — вирішує керівник.</p></section>'; }
    if (orders && orders.length) h += '<section class="card"><h2>Заявка</h2>' + orders.map(z => '<div class="kv"><span>' + esc(z['Заявка ID']) + '</span><b>' + esc(z['Статус'] || '') + (z['Джерело'] ? ' · ' + esc(z['Джерело']) : '') + '</b></div>').join('') + '</section>';
    const quiet = [];
    if (moves) {
      const live = moves.filter(m => !m['Скасовано']);
      if (!live.length) quiet.push('грошей водію по рейсу не видавали'); else h += '<section class="card wide"><h2>Гроші водія по рейсу <span class="count">' + live.length + '</span></h2>' + (live.length ?
        '<div class="tablewrap"><table><thead><tr><th>Дата</th><th>Тип</th><th>Сума</th><th>Опис</th></tr></thead><tbody>' +
        live.map(m => '<tr><td>' + esc(fmt(m['Дата'])) + '</td><td>' + esc(m['Тип'] || '') + '</td><td>' + esc(money(m['Сума'])) + ' ' + esc(m['Валюта'] || '') + '</td><td>' + esc(m['Опис'] || '') + '</td></tr>').join('') +
        '</tbody></table></div>' : '') + '</section>';
    }
    if (journal && !journal.length) quiet.push('змін через програму не було');
    else if (journal) h += '<details class="card wide tjour"><summary><h2>Хто що змінював <span class="count">' + journal.length + '</span></h2></summary>' + (journal.length ?
      journal.slice().reverse().slice(0, 50).map(j => '<div class="jrow"><span class="muted small">' + esc(fmt(j['Коли'])) + ' · ' + esc(j['Хто'] || '') + '</span> ' + esc(j['Колонка'] || '') + ': <s>' + esc(String(j['Було'] || '').slice(0, 80)) + '</s> → ' + esc(String(j['Стало'] || '').slice(0, 80)) + '</div>').join('')
      : '') + '</details>';
    h += '</div></div>' + side + '</div><p class="muted small">' + [quiet.length ? cap(quiet.join(', ')) : '', r['Джерело'] ? 'Джерело: ' + esc(r['Джерело']) : ''].filter(Boolean).join(' · ') + '</p>';
    return h;
  }

  /* ── «Здоров'я програми» (ADR-061): адмін і керівник ── */
  /* 3-тє коло: як виправити червоне. Функції — з сервера (lcorp-server/src): кожна заново ставить свій тригер (installBackup, installNightly, installGps, trackInstall, odoInstall, installMonitoring) */
  const HL_FN = [[/резервна копія/i, 'installBackup'], [/нічне перенесення|нічна перевірка/i, 'installNightly'], [/gps-дні/i, 'installGps'], [/де машина зараз/i, 'trackInstall'], [/спідометр/i, 'odoInstall'], [/сигнал про збої|пробне відновлення/i, 'installMonitoring']];
  function hlFix(L) {
    const fns = [...new Set(L.map(x => (HL_FN.find(f => f[0].test(x.label)) || [])[1]).filter(Boolean))];
    if (fns.length && L.every(x => /нічні роботи|запуски/i.test(x.group))) return (L.some(x => /запуски/i.test(x.group)) ? 'увімкнути тригери: ' : 'нічна робота стартує після тригера: ') + 'редактор Apps Script → виберіть функцію ' + fns.join(', ') + ' → «Виконати» (по черзі), потім «Перевірити ще раз»';
    if (L.some(x => /помилки/i.test(x.group))) return 'відкрийте аркуш помилок і найчастішу — нижче в «Найчастіші помилки»';
    return '';
  }
  async function openHealth() {
    show('health'); const nav = navSeq; $('hlBody').innerHTML = '<p class="muted">Перевіряю…</p>';
    try { const r = await api('health'); if (nav !== navSeq) return;
      const ico = { ok: '●', warn: '▲', bad: '■' }, word = { ok: 'гаразд', warn: 'подивитись', bad: 'потрібна дія' }, groups = {};
      r.items.forEach(x => (groups[x.group] = groups[x.group] || []).push(x));
      const hlNoun = g => /запуск/i.test(g) ? ['запуск', 'запуски', 'запусків'] : /нічні роботи/i.test(g) ? ['робота', 'роботи', 'робіт'] : /використання/i.test(g) ? ['група', 'групи', 'груп'] : ['пункт', 'пункти', 'пунктів'];
      const hlAgree = (t, n) => n > 1 ? String(t).replace(/ло(сь)?$/, (m0, m1) => 'ли' + (m1 || '')) : t;   // «4 роботи ще не запускались»
      const worst = r.items.some(x => x.level === 'bad') ? 'bad' : r.items.some(x => x.level === 'warn') ? 'warn' : 'ok';
      let h = '<div class="hl-sum lv-' + worst + '">' + ico[worst] + ' ' + (worst === 'ok' ? 'Усе працює' : worst === 'warn' ? 'Працює, є що переглянути' : (g => g + ' ' + plural(g, 'проблема', 'проблеми', 'проблем') + ' — нижче, у «Зробити зараз»')(new Set(r.items.filter(x => x.level === 'bad').map(x => x.group + '|' + String(x.text).toLowerCase())).size)) + ' <small>перевірено ' + tkTime(r.at) + '</small></div>';
      // крок 3 вкладок (08.12): угорі «Зробити зараз» — лише червоні пункти; групи — сіткою карток; однакові стани в групі (≥3) згорнуто; ключі — секцією «Підключення»
      const row = x => '<div class="hl-row lv-' + x.level + '"><span class="hl-dot" aria-label="' + word[x.level] + '">' + ico[x.level] + '</span><div><b>' + esc(x.label) + '</b><small>' + esc(x.text) + '</small></div></div>';
      const bad = r.items.filter(x => x.level === 'bad');
      const badG = []; bad.forEach(x => { const k = x.group + '|' + String(x.text).toLowerCase(), g = badG.find(y => y.k === k); if (g) g.L.push(x); else badG.push({ k, L: [x] }); });   // однакові — одним рядком
      if (bad.length) h += '<section class="card hl-now"><h2 id="hlNowT">Зробити зараз <span class="hl-c">' + bad.length + '</span></h2>' + badG.map(g => { const x = g.L[0], n = g.L.length;
        const fx = hlFix(g.L); return '<div class="hl-row lv-bad"><span class="hl-dot" aria-hidden="true">' + ico.bad + '</span><div><b>' + (n > 1 ? esc(x.group) + ': ' + n + ' ' + plural(n, hlNoun(x.group)[0], hlNoun(x.group)[1], hlNoun(x.group)[2]) + ' ' + esc(hlAgree(String(x.text).toLowerCase(), n)) : esc(x.label)) + '</b><small>' + (n > 1 ? esc(g.L.map(y => y.label).join(' · ')) : esc(x.group) + ' · ' + esc(x.text)) + '</small>' + (fx ? '<small class="hl-fix">Як: ' + esc(fx) + '</small>' : '') + '</div></div>'; }).join('') + '</section>';
      h += '<div class="hl-grid">';
      // 2-ге коло: червоне — лише в «Зробити зараз»; у картці замість нього один рядок-посилання вгору (без дублювання)
      Object.keys(groups).forEach(g => { const nb = groups[g].filter(x => x.level === 'bad').length, L = groups[g].filter(x => x.level !== 'bad'), by = {}; L.forEach(x => { const k = x.level + '|' + String(x.text).toLowerCase(); (by[k] = by[k] || []).push(x); });
        const done = new Set(); let b = '';
        L.forEach(x => { const k = x.level + '|' + String(x.text).toLowerCase(); if (done.has(k)) return; const same = by[k];
          if (same.length >= 3) { done.add(k); const w = hlNoun(g), short = String(x.text).length <= 24;
            b += '<details class="hl-fold"><summary class="hl-row lv-' + x.level + '"><span class="hl-dot" aria-label="' + word[x.level] + '">' + ico[x.level] + '</span><div><b>' + same.length + ' ' + plural(same.length, w[0], w[1], w[2]) + (short ? ' ' + esc(hlAgree(String(x.text).toLowerCase(), same.length)) : ': ' + esc(same.map(y => y.label).join(', '))) + '</b><small>' + esc(short ? same.map(y => y.label).join(' · ') : x.text) + '</small></div></summary>' + same.map(row).join('') + '</details>'; }
          else b += row(x); });
        if (nb) b = '<a class="hl-row lv-bad hl-up" href="#hlNowT"><span class="hl-dot" aria-hidden="true">' + ico.bad + '</span><div><b>' + nb + ' ' + plural(nb, hlNoun(g)[0], hlNoun(g)[1], hlNoun(g)[2]) + ' — у «Зробити зараз» ↑</b></div></a>' + b;
        if (!b) b = '<div class="hl-row lv-ok"><span class="hl-dot" aria-label="гаразд">' + ico.ok + '</span><div><b>Усе гаразд</b></div></div>';
        h += '<section class="card hl-group"><h2>' + esc(g) + '</h2>' + b + '</section>'; });
      if (r.errTop.length) h += '<section class="card hl-group"><h2>Найчастіші помилки (7 днів)</h2>' + r.errTop.map(e => '<div class="hl-row"><span class="hl-n">' + e.n + '×</span><div>' + esc(e.text) + '<small>останній раз ' + esc(e.last) + '</small></div></div>').join('') + '</section>';
      if (r.speed.length) h += '<section class="card hl-group"><h2>Швидкість на телефоні (3 дні)</h2><table class="hl-tab"><tr><th>Дія</th><th>Зазвичай</th><th>У гірших випадках</th><th>Замірів</th></tr>' + r.speed.map(s => '<tr><td>' + esc(s.action) + '</td><td>' + (s.p50 / 1000).toFixed(1) + ' с</td><td>' + (s.p95 / 1000).toFixed(1) + ' с</td><td>' + s.n + '</td></tr>').join('') + '</table></section>';
      if (r.people && r.people.length) h += '<section class="card hl-group"><h2>Хто працює в програмі (7 днів)</h2><div class="use-wrap"><table class="hl-tab use-tab"><tr><th>Хто</th><th>Днів</th><th>Дій</th><th>Змін</th><th>Востаннє</th></tr>' +
        r.people.map(p => '<tr><td>' + esc(p.who) + '<small>' + esc([p.role].concat(p.top).join(' · ')) + '</small></td><td>' + p.days + '</td><td>' + p.actions + '</td><td>' + p.changes + '</td><td>' + (p.last ? esc(tkTime(p.last).split(',')[0]) : '—') + '</td></tr>').join('') +
        '</table></div><p class="muted small">Дія — будь-яке звернення до сервера (відкрити екран, зберегти). Зміна — запис у базі через програму. Хто є в довіднику, але не заходив, — у рядках вище «з N».</p></section>';
      h += '</div><h2 class="hl-sec">Підключення</h2><div class="hl-grid hl-keys"><section class="card hl-group" id="hlNp"><h2>Нова пошта</h2><p class="muted small">Перевіряю ключ…</p></section>';
      if (['адмін', 'керівник'].indexOf(me.role) >= 0 && !me.viewAs) h += '<section class="card hl-group" id="hlSw"><h2>Митниця · Єдине вікно</h2><p class="muted small">Перевіряю…</p></section>';
      h += '</div><button class="btn" id="hlAgain">Перевірити ще раз</button>';
      $('hlBody').classList.remove('narrow'); $('hlBody').classList.add('hl-wide'); $('hlBody').innerHTML = h; $('hlAgain').onclick = openHealth; hlNpDraw(); hlSwDraw();
    } catch (e) { if (nav === navSeq) $('hlBody').innerHTML = errBox(e); }
  }

  /* ── 04.12: ключ Нової пошти задається тут (сервер тримає його у властивостях бази, назад не віддає) + перегляд, що є в кабінеті НП ── */
  async function hlNpDraw() {
    const box = $('hlNp'); if (!box) return;
    let info = null; try { info = await api('np.info', {}); } catch (e) { box.innerHTML = '<h2>Нова пошта</h2><p class="msg">' + esc(errT(e)) + '</p>'; return; }
    box.innerHTML = '<h2>Нова пошта</h2><div class="hl-row lv-' + (info.set ? 'ok' : 'warn') + '"><span class="hl-dot">' + (info.set ? '●' : '▲') + '</span><div><b>Ключ Нової пошти ' + (info.set ? 'вказано' : 'не вказано') + '</b><small>' + (info.set ? 'статуси ТТН оновлюються раз на 3 год' + (info.last ? ' · востаннє ' + esc(tkTime(info.last)) : '') : 'без ключа статуси ТТН і довідник відділень не працюють') + '</small></div></div>' +
      '<div class="hl-npf"><input id="hlNpKey" type="password" autocomplete="off" placeholder="' + (info.set ? 'новий ключ — щоб замінити' : 'вставте ключ з кабінету Нової пошти') + '" aria-label="Ключ API Нової пошти"><button class="primary" id="hlNpSave">Зберегти ключ</button></div>' +
      (info.set ? '<button class="btn" id="hlNpRec">Що є в кабінеті Нової пошти</button><div id="hlNpOut"></div>' : '');
    $('hlNpSave').onclick = async () => { const k = $('hlNpKey').value.trim(); if (!k) return toast('Вставте ключ', 'err'); busy(true); try { await api('np.key', { key: k }); $('hlNpKey').value = ''; toast('✔ Ключ збережено'); hlNpDraw(); } catch (e) { toast(esc(errT(e)), 'err'); } finally { busy(false); } };
    if ($('hlNpRec')) $('hlNpRec').onclick = hlNpRec;
  }
  /* ── 04.12: «Єдине вікно» митниці — токен API (сервер тримає у властивостях, назад не віддає) + перевірка, чи бачимо МД наших рейсів ── */
  async function hlSwDraw() {
    const box = $('hlSw'); if (!box) return;
    let i = null; try { i = await api('sw.info', {}); } catch (e) { box.innerHTML = '<h2>Митниця · Єдине вікно</h2><p class="msg">' + esc(errT(e)) + '</p>'; return; }
    box.innerHTML = '<h2>Митниця · Єдине вікно</h2><div class="hl-row lv-' + (i.set && i.code ? 'ok' : 'warn') + '"><span class="hl-dot">' + (i.set && i.code ? '●' : '▲') + '</span><div><b>Токен Єдиного вікна ' + (i.set ? 'вказано' : 'не вказано') + (i.code ? ' · ЄДРПОУ ' + esc(i.code) : '') + '</b><small>' +
      (i.last ? 'API відповів ' + esc(tkTime(i.last)) : 'токен — у кабінеті cabinet.customs.gov.ua: «Бізнесу» → «Моя акредитація»') + '</small></div></div>' +
      '<div class="hl-npf"><input id="hlSwCode" inputmode="numeric" autocomplete="off" placeholder="ЄДРПОУ" aria-label="ЄДРПОУ підприємства" value="' + esc(i.code || '') + '" style="max-width:9em"><input id="hlSwTok" type="password" autocomplete="off" placeholder="' + (i.set ? 'новий токен — щоб замінити' : 'вставте токен з кабінету') + '" aria-label="Токен API Єдиного вікна"><button class="primary" id="hlSwSave">Зберегти</button></div>' +
      (i.set && i.code ? '<div class="hl-row lv-' + (i.err ? 'bad' : i.sync ? 'ok' : 'warn') + '"><span class="hl-dot">' + (i.err ? '✕' : i.sync ? '●' : '▲') + '</span><div><b>МД → рейси: ' + (i.sync ? 'увімкнено' : 'вимкнено') + '</b><small>' +
        (i.err ? 'остання помилка: ' + esc(i.err) : i.sync ? 'машини, що чекають експортну МД, — раз на 5 хв, інакше раз на 30 хв · у журналі МД: ' + (i.total || 0) : 'номер МД сам потрапить у рейс і у форму єЧерги') + '</small></div></div>' +
        (i.sync ? '' : '<button class="primary" id="hlSwOn">Увімкнути автоматичне отримання МД</button>') +
        ((i.open || []).length ? '<details><summary class="muted small">Не прив\'язано до рейсу: ' + i.open.length + '</summary>' + i.open.map(o => '<div class="np-li"><b>' + esc(o.mrn + ' · ' + o.truck) + '</b><small>' + esc((o.date || '').slice(0, 10) + ' · ' + o.how) + '</small></div>').join('') + '</details>' : '') +
        '<button class="btn" id="hlSwTest">Перевірити API (МД за 30 днів)</button><div id="hlSwOut"></div>' +
        '<div class="hl-npf"><input id="hlSwMrn" autocomplete="off" placeholder="номер МД, напр. 26UA100000321285U5" aria-label="Номер МД"><button class="btn" id="hlSwOne">Показати МД</button></div><div id="hlSwOneOut"></div>' : '');
    $('hlSwSave').onclick = async () => { const t = $('hlSwTok').value.trim(), c = $('hlSwCode').value.trim(); if (!t && !c) return toast('Вставте токен', 'err');
      busy(true); try { const q = { code: c }; if (t) q.swToken = t; await api('sw.key', q); $('hlSwTok').value = ''; toast('✔ Збережено'); hlSwDraw(); } catch (e) { toast(esc(errT(e)), 'err'); } finally { busy(false); } };
    if ($('hlSwTest')) $('hlSwTest').onclick = hlSwTest;
    if ($('hlSwOne')) $('hlSwOne').onclick = async () => { const m = $('hlSwMrn').value.trim(), o = $('hlSwOneOut'); if (!m) return toast('Впишіть номер МД', 'err');
      o.innerHTML = '<p class="muted small">Питаю митницю…</p>';
      try { const r = await api('sw.one', { mrn: m }); o.innerHTML = '<p class="muted small">HTTP ' + r.http + (r.unpacked ? ' · розпаковано з архіву' : '') + '</p><pre style="white-space:pre-wrap;word-break:break-all;max-height:28em;overflow:auto;font-size:12px">' + esc(r.text || '(порожньо)') + '</pre>'; }
      catch (e) { o.innerHTML = errBox(e); } };
    if ($('hlSwOn')) $('hlSwOn').onclick = async () => { busy(true); try { const r = await api('sw.install', {}); toast('✔ Увімкнено · ' + esc(r.result || '')); hlSwDraw(); } catch (e) { toast(esc(errT(e)), 'err'); } finally { busy(false); } };
  }
  async function hlSwTest() {
    const o = $('hlSwOut'); o.innerHTML = '<p class="muted small">Питаю митницю (до хвилини)…</p>';
    try { const r = await api('sw.test', { days: 30 }); let h = '';
      if (r.works) {
        h += '<p><b>✔ API працює.</b> Декларацій за ' + r.days + ' днів: ' + r.total + (r.total > r.items.length ? ' (показано ' + r.items.length + ')' : '') + '</p>';
        if (!r.total) h += '<p class="muted small">Порожньо: схоже, API бачить лише декларації, де Л-КОРП — декларант. Тоді МД наших рейсів беремо з Telegram-бота митниці.</p>';
        else h += '<div class="use-wrap"><table class="hl-tab"><tr><th>MRN / номер</th><th>Дата</th><th>Статус</th><th>Тип</th><th>Транспорт</th></tr>' + r.items.map(x => '<tr><td>' + esc(x.mrn || x.num) + (x.mrn && x.num ? '<small>' + esc(x.num) + '</small>' : '') + '</td><td>' + esc(x.date) + '</td><td>' + esc(x.status) + '</td><td>' + esc(x.type) + '</td><td>' + esc(x.transport || '—') + '</td></tr>').join('') + '</table></div>' +
          (r.total > 100 ? '<p class="muted small">Номер авто митниця віддає, лише коли записів до 100 — для звірки з рейсами беремо коротші періоди.</p>' : '');
      } else h += '<p class="msg">Митниця не дала зрозумілої відповіді. Нижче — що саме відповів сервер; перешліть це Claude.</p>';
      h += '<details' + (r.works ? '' : ' open') + '><summary class="muted small">Технічно: спроби (' + r.tries.length + ')</summary>' + r.tries.map(t => '<div class="np-li"><b>' + esc(t.host + ' · ' + t.fmt + ' · HTTP ' + t.http) + '</b><small style="white-space:pre-wrap;word-break:break-all">' + esc(t.text || '(порожньо)') + '</small></div>').join('') + '</details>';
      o.innerHTML = h;
    } catch (e) { o.innerHTML = errBox(e); }
  }
  let hlNpProp = [];
  async function hlNpRec() {
    const o = $('hlNpOut'); o.innerHTML = '<p class="muted small">Читаю кабінет Нової пошти за рік (до 2 хвилин)…</p>';
    try { const r = await api('np.recipients', {}), R = r.recipients || { n: 0, sample: [] }, D = r.docs || { n: 0, perClient: [], unmatched: [] };
      hlNpProp = r.proposals || [];
      const li = (b, sub) => '<div class="np-li"><b>' + b + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</div>';
      let h = (r.errors || []).length ? '<p class="msg">' + esc(r.errors.join(' · ')) + '</p>' : '';
      h += '<p><b>Отримувачі в кабінеті:</b> ' + R.n + ' (організацій ' + (R.orgs || 0) + '), збігаються з нашими клієнтами: ' + (R.matched || 0) + '</p>';
      h += '<p><b>Відправлення за рік:</b> ' + D.n + ', з них нашим клієнтам: ' + (D.matched || 0) + ' (клієнтів: ' + (D.clients || 0) + ')</p>';
      // що можна заповнити
      if (hlNpProp.length) {
        h += '<div class="np-imp"><h3>Можна заповнити ' + hlNpProp.length + ' ' + plural(hlNpProp.length, 'клієнту', 'клієнтам', 'клієнтам') + '</h3><p class="muted small">З останнього відправлення кожному. Лише порожні поля — уже вписане не змінюється. Зніміть позначку, де збіг сумнівний (особливо «за назвою»).</p>' +
          '<label class="np-all"><input type="checkbox" id="hlNpAll" checked> вибрати всі</label>' +
          hlNpProp.map((p, i) => { const c = p.changes, w = [c['НП місто'], c['НП відділення']].filter(Boolean).join(', '), who = [c['НП контактна особа'], c['НП телефон']].filter(Boolean).join(' · ');
            return '<label class="np-row"><input type="checkbox" data-npi="' + i + '" checked><span><b>' + esc(p.id + ' · ' + p.name) + '</b>' + (p.how ? ' <span class="pill ' + (p.how === 'ЄДРПОУ' ? 'st-none' : 'st-warn') + '">' + (p.how === 'ЄДРПОУ' ? 'за ЄДРПОУ' : 'за назвою') + '</span>' : '') +
              (w ? '<small>' + esc(w) + '</small>' : '') + (who ? '<small>' + esc(who) + '</small>' : '') + (c['Код (ЄДРПОУ / РНОКПП / VAT)'] ? '<small>+ ЄДРПОУ ' + esc(c['Код (ЄДРПОУ / РНОКПП / VAT)']) + '</small>' : '') + '</span></label>'; }).join('') +
          '<button class="primary" id="hlNpImp">Записати вибране</button></div>';
      } else h += '<p class="muted small">Заповнювати нічого: у всіх зіставлених клієнтів поля Нової пошти вже є.</p>';
      if (D.unmatched.length) h += '<details class="np-det"><summary>Кому слали, але не зіставлено з нашими клієнтами (' + D.unmatched.length + ')</summary>' + D.unmatched.map(u => li(esc(u.recipient), esc([u.code && 'ЄДРПОУ ' + u.code, u.city, u.n + ' ' + plural(u.n, 'відправлення', 'відправлення', 'відправлень')].filter(Boolean).join(' · ')))).join('') + '<p class="muted small">Якщо хтось із них — наш клієнт під іншою назвою, допишіть йому ЄДРПОУ в «Клієнтах», і наступного разу він зіставиться.</p></details>';
      if (R.sample.length) h += '<details class="np-det"><summary>Отримувачі з кабінету (перші ' + R.sample.length + ')</summary>' + R.sample.map(x => li(esc(x.name), esc([x.code && 'ЄДРПОУ ' + x.code, x.client && 'наш: ' + x.client + (x.how === 'ЄДРПОУ' ? ' (за ЄДРПОУ)' : ' (за назвою)'), x.contacts && x.contacts.length && x.contacts.map(c => c.name + (c.phone ? ' ' + c.phone : '')).join('; ')].filter(Boolean).join(' · ')))).join('') + '</details>';
      o.innerHTML = h;
      if ($('hlNpAll')) $('hlNpAll').onchange = e => o.querySelectorAll('[data-npi]').forEach(c => c.checked = e.target.checked);
      if ($('hlNpImp')) $('hlNpImp').onclick = async () => {
        const ids = [...o.querySelectorAll('[data-npi]:checked')].map(c => hlNpProp[+c.dataset.npi].id); if (!ids.length) return toast('Нічого не вибрано', 'err');
        busy(true); try { const x = await api('np.import', { ids }); toast('✔ Заповнено клієнтів: ' + x.n); o.innerHTML = '<p>✔ Заповнено клієнтів: ' + x.n + '. Перевірити можна в «Клієнтах» — блок «Нова пошта». Кожен запис є в «Журналі змін».</p>'; }
        catch (e) { toast(esc(errT(e)), 'err'); } finally { busy(false); }
      };
    } catch (e) { o.innerHTML = errBox(e); }
  }

  /* ── «Витрата за 10 секунд» (ADR-060): тип → сума → валюта → фото чека → Зберегти. Без зв'язку — у чергу, фото теж ── */
  let ex = null, exDraft = null;
  // коротші підписи для водія (дизайн-огляд 21.11); у базу йде повна назва, як і раніше
  const EX_LBL = { 'Завантаження / розвантаження': 'Склад (вантаж)', 'Копії / друк': 'Друк', 'Отримав під звіт': 'Мені дали гроші', 'Від клієнта': 'Гроші від клієнта' };
  const EX_ICO = { 'Пальне': 'M4 20V5a1 1 0 011-1h7a1 1 0 011 1v15M4 11h9M13 8h2l3 3v6a1.5 1.5 0 003 0V9l-3-3', 'AdBlue': 'M12 3c3 4 6 7 6 11a6 6 0 01-12 0c0-4 3-7 6-11z',
    'Дорога / віньєтка': 'M8 3L4 21M16 3l4 18M12 5v3M12 11v3M12 17v3', 'Стоянка': 'M6 21V3h7a5 5 0 010 10H6', 'Мийка': 'M5 13h14l-1.5 6h-11zM8 9c0-2 1-3 2-4M12 9c0-2 1-3 2-4M16 9c0-2 1-3 2-4',
    'Ремонт / запчастини': 'M14 6l4 4M4 20l8-8M13 7l4 4 3-3-4-4z', 'Митниця / документи': 'M6 3h9l4 4v14H6zM9 12h7M9 16h7', 'Обмін валюти': 'M4 8h13l-3-3M20 16H7l3 3', 'Інше': 'M5 12h.01M12 12h.01M19 12h.01' };
  Object.assign(EX_ICO, { 'Парковка': EX_ICO['Стоянка'], 'Кордон': 'M4 21V4M4 4h12l-2 4 2 4H4', 'Зв\'язок': 'M8 3h8a1 1 0 011 1v16a1 1 0 01-1 1H8a1 1 0 01-1-1V4a1 1 0 011-1zM11 18h2',
    'Копії / друк': 'M7 8V3h10v5M6 17H4v-7h16v7h-2M7 14h10v7H7z', 'Завантаження / розвантаження': 'M3 17V7h11v10M14 10h4l3 3v4h-7M7 12h4M9 10v4', 'Митниця': EX_ICO['Митниця / документи'],
    'Ремонт / мийка': EX_ICO['Ремонт / запчастини'], 'Від клієнта': 'M12 3v12M7 10l5 5 5-5M4 21h16' });
  const PH_CAM = 'M4 8h3l2-2h6l2 2h3v11H4zM12 16a3 3 0 100-6 3 3 0 000 6z', PH_GAL = 'M4 5h16v14H4zM4 15l5-5 4 4 3-3 4 4M15 9h.01';
  /** Одна тонка смуга «Камера · Галерея» (побажання власниці: фото — в одному місці, не на пів екрана). */
  const photoStrip = (id, n, multi) => '<div class="phstrip"><span>' + (n ? '📎 ' + n + ' фото' : 'Фото') + '</span><label class="phbtn" tabindex="0" role="button" for="' + id + 'C">' + svgI(PH_CAM) + 'Камера</label><input id="' + id + 'C" type="file" accept="image/*" capture="environment" hidden>' +
    '<label class="phbtn" tabindex="0" role="button" for="' + id + 'G">' + svgI(PH_GAL) + 'Галерея</label><input id="' + id + 'G" type="file" accept="image/*"' + (multi ? ' multiple' : '') + ' hidden></div>';
  const CC_CUR = { PL: 'PLN', UA: 'UAH', HU: 'HUF', CZ: 'CZK', RO: 'RON' };
  const fmtSum = (s, c) => Number(s).toLocaleString('uk-UA', { maximumFractionDigits: 2 }) + '\u00a0' + (({ EUR: '€', PLN: 'zł', USD: '$', UAH: 'грн' })[c] || c);   // крок 4: валюти символами, як скрізь
  const exOffice = () => me && me.role !== 'водій';
  const EXP_DEF = { types: ['Парковка', 'Кордон', 'Зв\'язок', 'Копії / друк', 'Завантаження / розвантаження', 'Митниця', 'Ремонт / мийка', 'Інше'], typesMore: ['Пальне', 'AdBlue', 'Дорога / віньєтка', 'Харчування', 'Штраф'],
    pay: ['Готівка', 'Картка фірми'], cur: ['UAH', 'EUR', 'PLN'], curMore: ['USD', 'HUF', 'CZK', 'RON'], last: {}, list: [], undoMin: 15 };
  async function openExp(type) {
    show('exp'); const nav = navSeq;
    exDraft = { mode: 'exp', type: type || '', sum: '', cur: '', pay: '', liters: '', odo: '', note: '', photo: '', uah: '', more: false };
    if (!exOffice() && !type) draftGet('exp').then(dr => { if (dr && (dr.sum || dr.photo || dr.note) && nav === navSeq) { exDraft = dr; if (ex) renderExp('Відновлено незбережений запис — перевірте й натисніть «Записати».'); } });
    $('expTitle').textContent = exOffice() ? 'Витрати водіїв за 31 день' : 'Гроші';
    if (!ex && !exOffice()) ex = SCR.exp || null;
    if (!ex) $('expBody').innerHTML = '<p class="muted">Завантажую…</p>'; else renderExp();
    try { ex = await api('expense', exOffice() ? { days: 31 } : {}); if (!exOffice()) scrSet('exp', ex); if (nav === navSeq) renderExp(); }
    catch (e) {
      if (exOffice()) { if (!ex) $('expBody').innerHTML = errBox(e); return; }
      if (!ex) ex = EXP_DEF;                                         // без зв'язку й без збереженого — форма все одно працює
      if (nav === navSeq && isNet(e)) ($('offline').hidden = true, renderExp)('<b>Немає зв\'язку.</b> Показую збережене на телефоні. Нові записи збережуться тут і надішлються самі.'); else if (nav === navSeq) renderExp('<b>Не оновилось:</b> ' + esc(errT(e)));
    }
  }
  /** Фото → JPEG до 1280 px, ≈150–250 КБ (щоб влізло в чергу без зв'язку). */
  async function shrinkPhoto(file) {
    const img = await new Promise((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = bad; i.src = URL.createObjectURL(file); });
    const k = Math.min(1, 1280 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(img.src);
    let q = 0.62, d = c.toDataURL('image/jpeg', q); while (d.length > 420000 && q > 0.3) { q -= 0.1; d = c.toDataURL('image/jpeg', q); }
    return d.split(',')[1];
  }
  function expPending() {
    return outbox().filter(x => x.action === 'expense.add').map(x => Object.assign({}, x.data.op, { at: x.data.clientAt, pending: true, photo: !!x.data.op.photo, status: 'нова' }));
  }
  var exQ = '';
  function renderExp(msg) {
    if (!ex) return;
    const b = $('expBody'), d = exDraft, office = exOffice();
    let h = msg ? '<div class="cinfo">' + msg + '</div>' : '';
    if (!office) h += '<p><button class="btn rptlink" id="exRpt">' + svgI('M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h4') + 'Здати звіт за поїздку ›</button></p>';   // угорі, а не під списком (UX-В7)
    if (!office) {
      // ADR-065: «Гроші» — три дії вгорі; витрати — 8 кнопок за реальними даними (парковка, кордон, зв'язок…); валюти UAH/EUR/PLN, решта — «ще»; оплата — готівка (не питаємо)
      const types = ex.types || [], more = ex.typesMore || [], curs = (ex.cur || ['UAH', 'EUR', 'PLN']), curMore = ex.curMore || [];
      if (!d.cur) d.cur = d.mode === 'xch' ? 'EUR' : (ex.last.cur && curs.concat(curMore).indexOf(ex.last.cur) >= 0 ? ex.last.cur : 'UAH');
      if (d.mode === 'xch' && d.cur === 'UAH') d.cur = 'EUR';
      const curChips = list => '<div class="chips" role="group" aria-label="Валюта">' + list.filter(c => !(d.mode === 'xch' && c === 'UAH')).map(c => '<button class="chip" data-ec="' + c + '" aria-pressed="' + (c === d.cur) + '">' + c + '</button>').join('') +
        (curMore.length && !d.curAll && curMore.indexOf(d.cur) < 0 ? '<button class="chip chipmore" data-ecm>ще…</button>' : curMore.map(c => '<button class="chip" data-ec="' + c + '" aria-pressed="' + (c === d.cur) + '">' + c + '</button>').join('')) + '</div>';
      h += '<div class="seg" role="tablist">' + [['exp', 'Витрата'], ['got', 'Мені дали гроші'], ['xch', 'Обмін валюти'], ['cli', 'Гроші від клієнта']].map(m => '<button role="tab" data-em="' + m[0] + '" aria-selected="' + (d.mode === m[0]) + '">' + m[1] + '</button>').join('') + '</div>';
      h += '<section class="card exform">';
      if (d.mode === 'exp') {
        const showMore = d.more || more.indexOf(d.type) >= 0, fuel = d.type === 'Пальне' || d.type === 'AdBlue';
        h += '<div class="extypes">' + types.concat(showMore ? more : []).map(t => '<button class="extype" data-et="' + esc(t) + '" aria-pressed="' + (t === d.type) + '">' + svgI(EX_ICO[t] || EX_ICO['Інше']) + '<span>' + esc(EX_LBL[t] || t) + '</span></button>').join('') + '</div>' +
          (showMore ? '' : '<button class="link exmore" data-emore>Пальне, AdBlue, дорога, харчування, штраф…</button>') +
          '<label for="exSum">Скільки заплатили</label><input id="exSum" class="exsum" inputmode="decimal" autocomplete="off" value="' + esc(d.sum) + '">' + curChips(curs) +
          (fuel ? '<label for="exLit">Літри</label><input id="exLit" inputmode="decimal" value="' + esc(d.liters) + '">' : '') +
          // ADR-067: картка фірми — теж записуємо (є у звіті), але вона не зменшує готівку під звіт
          '<label>Чим платили</label><div class="chips" role="group" aria-label="Чим платили">' + ['Готівка', 'Картка фірми'].map(p => '<button class="chip" data-ep="' + p + '" aria-pressed="' + (p === (d.pay || 'Готівка')) + '">' + p + '</button>').join('') + '</div>';
      } else if (d.mode === 'got') {
        h += '<p class="muted small">Скільки грошей вам видали під звіт (або аванс). Офіс затвердить — і сума піде у звіт кругорейсу.</p>' +
          '<label for="exSum">Отримав</label><input id="exSum" class="exsum" inputmode="decimal" autocomplete="off" value="' + esc(d.sum) + '">' + curChips(curs);
      } else if (d.mode === 'xch') {
        h += '<label for="exSum">Купив валюти</label><input id="exSum" class="exsum" inputmode="decimal" autocomplete="off" value="' + esc(d.sum) + '">' + curChips(curs) +
          '<label for="exUah">Віддав гривень</label><input id="exUah" class="exsum" inputmode="decimal" autocomplete="off" value="' + esc(d.uah) + '">' +
          '<p class="muted small" id="exRate">' + (+d.sum > 0 && +d.uah > 0 ? 'Курс: ' + (d.uah / d.sum).toFixed(2).replace('.', ',') + ' грн за 1 ' + d.cur : 'Курс порахується сам.') + '</p>';
      } else {
        h += '<p class="muted small">Готівка, яку ви взяли в клієнта (експедиційні, оплата за рейс). Офіс побачить і внесе в розрахунок.</p>' +
          '<label for="exSum">Скільки взяли</label><input id="exSum" class="exsum" inputmode="decimal" autocomplete="off" value="' + esc(d.sum) + '">' + curChips(curs.concat(['USD'].filter(c => curs.indexOf(c) < 0)));
      }
      h += photoStrip('exF', d.photo ? 1 : 0, false) + (d.photo ? '<div class="tdthumbs"><span><img class="exthumb" alt="Фото чека" src="data:image/jpeg;base64,' + d.photo + '"><button class="link" data-exdel>прибрати</button></span></div>' : '') +
        '<label for="exNote">Примітка (можна не писати)</label><input id="exNote" value="' + esc(d.note) + '" placeholder="' + ({ cli: 'від кого, за який рейс', got: 'хто видав, на яку поїздку', xch: 'де міняли' }[d.mode] || 'напр. стоянка біля кордону') + '">' +
        '<p class="msg" role="alert" id="exMsg"></p><button class="primary" id="exSave">' + (d.mode === 'xch' ? 'Записати обмін' : d.mode === 'cli' ? 'Записати гроші від клієнта' : d.mode === 'got' ? 'Записати — офіс затвердить' : 'Записати витрату') + '</button></section>';
    }
    const list = (office ? [] : expPending()).concat(ex.list);
    const flt = office ? (store.get('exFlt') || 'нова') : 'all';
    if (office) h += '<div class="chips exflt">' + [['нова', 'Нові'], ['питання', 'Питання'], ['all', 'Усі']].map(([k, t]) => '<button class="chip" data-ef="' + k + '" aria-pressed="' + (flt === k) + '">' + t + ' <small>' + (k === 'all' ? ex.list.length : ex.list.filter(x => x.status === k).length) + '</small></button>').join('') + '</div>';
    // 2-ге коло: фільтр за водієм чи машиною — по вже отриманому списку (не метрика); підсумок — за вибраною вкладкою й фільтром
    const eq = office ? exQ.trim().toLowerCase() : '', exHit = x => !eq || [x.name, x.worker, x.truck].join(' ').toLowerCase().indexOf(eq) >= 0;
    const shown = list.filter(x => (flt === 'all' || x.status === flt) && exHit(x));
    const bulk = office && flt === 'нова' && !me.viewAs ? shown.filter(x => x.status === 'нова' && x.type !== 'Отримав під звіт' && !x.pending) : [];   // 3-тє коло: «Підтвердити всі» на «Нових»
    if (office) h += '<div class="toolbar exq"><input id="exQ" type="search" placeholder="Водій або машина" aria-label="Фільтр за водієм або машиною" value="' + esc(exQ) + '">' + (bulk.length > 1 ? '<button type="button" class="btn" id="exAllOk">Підтвердити всі · ' + bulk.length + '</button>' : '') + '</div>';
    b.classList.toggle('narrow', !office); b.classList.toggle('ex-off', office);   // крок 3 вкладок (08.12): офіс — таблиця на всю ширину, водій — вузька колонка, як було
    const wk = Date.now() - (office ? 31 : 7) * 86400000, sums = {}, NOTEXP = ['Обмін валюти', 'Від клієнта', 'Отримав під звіт'];
    const sumL = (office ? shown : list).filter(x => x.at >= wk && NOTEXP.indexOf(x.type) < 0 && (!x.pay || x.pay === 'Готівка')); sumL.forEach(x => { sums[x.cur] = (sums[x.cur] || 0) + x.sum; });   // лише витрати готівкою (UX-В2, QA-21)
    const fltW = { 'нова': 'нових', 'питання': 'з питанням', all: '' }[flt] || '';
    h += '<section class="card exlist">' + (office ? '' : '<h2>Мої гроші за 31 день</h2>') + (Object.keys(sums).length ? '<p class="muted">' + (office ? 'Готівкою — ' + sumL.length + ' ' + (fltW ? fltW + ' ' : '') + plural(sumL.length, 'витрата', 'витрати', 'витрат') + (eq ? ' за фільтром' : '') + ': ' : 'Витрачено готівкою за 7 днів: ') + Object.keys(sums).map(c => fmtSum(sums[c], c)).join(' · ') + '</p>' : '') +
      (shown.length ? shown.map(x => {
        const gotT = x.type === 'Отримав під звіт';
        const st = x.pending ? '<span class="exst pend">ще на телефоні</span>' : x.status === 'перевірено' ? '<span class="exst ok">✓ ' + (gotT ? 'затверджено' : 'перевірено') + '</span>' : gotT && x.status === 'нова' ? '<span class="exst new">чекає затвердження</span>' : x.status === 'питання' ? '<span class="exst q">? питання' + (x.statusNote ? ': ' + esc(x.statusNote) : '') + '</span>' : (office && flt === 'нова' ? '' : '<span class="exst new">нова</span>');
        const canUndo = !office && (x.pending || (x.status === 'нова' && Date.now() - (x.saved || x.at) < (ex.undoMin || 15) * 60000));   // у черзі — теж можна скасувати (UX Д3)
        return '<div class="exitem"><div class="exmain">' + svgI(EX_ICO[x.type] || EX_ICO['Інше']) + '<div><b>' + esc(fmtSum(x.sum, x.cur)) + '</b> · ' + esc(x.type === 'Обмін валюти' ? 'купив валюту' + (x.uah ? ' за ' + fmtSum(x.uah, 'UAH') : '') : EX_LBL[x.type] || x.type) + (x.liters ? ' · ' + x.liters + ' л' : '') + ' ' + st +
          '<small>' + (office ? esc(x.name || x.worker) + ' · ' : '') + new Date(x.at).toLocaleString('uk-UA', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) + (x.truck ? ' · ' + (office ? mPlate(x.truck, 'pl-s') : esc(x.truck)) : '') + (x.pay && x.pay !== 'Готівка' ? ' · ' + esc(x.pay) : '') + (x.note ? ' · ' + esc(x.note) : '') + '</small></div></div>' +
          '<div class="exact">' + (x.photo && !x.pending ? (office ? '<button class="linkbtn" data-eph="' + esc(x.id) + '" aria-label="Показати чек">📷 Чек</button>' : '<button class="btn" data-eph="' + esc(x.id) + '">Показати чек</button>') : '') + (canUndo ? '<button class="btn" data-eun="' + esc(x.id) + '">Скасувати</button>' : '') +
          (office && x.status !== 'перевірено' ? '<button class="primary small" data-eok="' + esc(x.id) + '">' + (gotT ? 'Затвердити' : 'Підтвердити') + '</button>' : '') + (office && x.status !== 'питання' ? '<button class="linkbtn" data-eq="' + esc(x.id) + '">Запитати водія</button>' : '') + '</div></div>';
      }).join('') : '<p class="muted">' + (office ? 'Тут порожньо.' : 'Записів за 31 день ще немає.') + '</p>') +
      '</section>';
    b.innerHTML = h;
    // форма водія
    const keep = () => { if ($('exSum')) d.sum = $('exSum').value; if ($('exNote')) d.note = $('exNote').value; if ($('exLit')) d.liters = $('exLit').value; if ($('exUah')) d.uah = $('exUah').value; if (!office) draftSave('exp', d); };
    b.querySelectorAll('#exSum, #exNote, #exLit, #exUah').forEach(i => { i.addEventListener('change', keep); i.addEventListener('input', () => { clearTimeout(keepT); keepT = setTimeout(keep, 400); }); });
    b.querySelectorAll('[data-em]').forEach(e => e.onclick = () => { keep(); d.mode = e.dataset.em; d.cur = ''; d.type = ''; renderExp(); });
    b.querySelectorAll('[data-ep]').forEach(e => e.onclick = () => { keep(); d.pay = e.dataset.ep; renderExp(); });
    b.querySelectorAll('[data-et]').forEach(e => e.onclick = () => { keep(); if (d.type !== e.dataset.et) d.liters = ''; d.type = e.dataset.et; renderExp(); $('exSum').focus(); });
    b.querySelectorAll('[data-ec]').forEach(e => e.onclick = () => { keep(); d.cur = e.dataset.ec; renderExp(); });
    if ($('exRpt')) $('exRpt').onclick = () => openRpt();
    if ($('exAllOk')) $('exAllOk').onclick = async () => {
      const ids = bulk.map(x => x.id); if (!await ask('Підтвердити ' + ids.length + ' ' + plural(ids.length, 'витрату', 'витрати', 'витрат') + '?', 'Кожна позначиться «перевірено». Ті, що потребують питання до водія, спершу відкрийте окремо.', 'Підтвердити всі')) return;
      busy(true); let ok = 0;
      try { for (const id of ids) { toast('Підтверджую ' + (ok + 1) + ' з ' + ids.length + '…'); ex = await api('expense.status', { id, status: 'перевірено', note: '', opId: 'EXS-' + newId().slice(0, 16) }); ok++; } toast('Підтверджено: ' + ok + ' ' + plural(ok, 'витрата', 'витрати', 'витрат') + '.'); }
      catch (er) { toast('<b>Підтверджено ' + ok + ' з ' + ids.length + '</b>: ' + esc(errT(er)), 'err'); }
      finally { busy(false); renderExp(); } };
    if ($('exQ')) $('exQ').oninput = e => { exQ = e.target.value; const pos = e.target.selectionStart; renderExp(); const q2 = $('exQ'); if (q2) { q2.focus(); try { q2.setSelectionRange(pos, pos); } catch (er) {} } };
    if (b.querySelector('[data-ecm]')) b.querySelector('[data-ecm]').onclick = () => { keep(); d.curAll = true; renderExp(); };
    if (b.querySelector('[data-emore]')) b.querySelector('[data-emore]').onclick = () => { keep(); d.more = true; renderExp(); };
    if (b.querySelector('[data-exdel]')) b.querySelector('[data-exdel]').onclick = () => { keep(); d.photo = ''; renderExp(); };
    const rateUpd = () => { if (!$('exRate')) return; const a = +String($('exSum').value).replace(/\s/g, '').replace(',', '.'), u = +String($('exUah').value).replace(/\s/g, '').replace(',', '.'); $('exRate').textContent = a > 0 && u > 0 ? 'Курс: ' + (u / a).toFixed(2).replace('.', ',') + ' грн за 1 ' + d.cur : 'Курс порахується сам.'; };
    if ($('exUah')) { $('exUah').oninput = rateUpd; $('exSum').oninput = rateUpd; }
    const exPick = async e => { const f = e.target.files[0]; if (!f) return; keep(); try { d.photo = await shrinkPhoto(f); } catch (er) { toast('Не вдалося прочитати фото — спробуйте ще раз', 'err'); } renderExp(); };
    if ($('exFC')) $('exFC').onchange = exPick; if ($('exFG')) $('exFG').onchange = exPick;
    if ($('exSave')) $('exSave').onclick = async () => {
      keep(); const num = v => String(v).replace(/\s/g, '').replace(',', '.'), sum = num(d.sum), uah = num(d.uah);
      const type = d.mode === 'xch' ? 'Обмін валюти' : d.mode === 'cli' ? 'Від клієнта' : d.mode === 'got' ? 'Отримав під звіт' : d.type;
      if (!type) { $('exMsg').textContent = 'Оберіть, на що витрата'; return; }
      if (!/^\d+(\.\d{1,2})?$/.test(sum) || +sum <= 0) { $('exMsg').textContent = d.mode === 'xch' ? 'Скільки валюти купили — цифрами' : 'Вкажіть суму цифрами'; $('exSum').focus(); return; }
      if (d.mode === 'xch' && (!/^\d+(\.\d{1,2})?$/.test(uah) || +uah <= 0)) { $('exMsg').textContent = 'Скільки гривень віддали — цифрами'; $('exUah').focus(); return; }
      if (+sum >= 1e7) { $('exMsg').textContent = 'Завелика сума — перевірте'; $('exSum').focus(); return; }
      const lit = String(d.liters).replace(',', '.'); if (!$('exLit')) d.liters = '';   // поле літрів лише для пального (QA r2-Н2)
      else if (lit && !(+lit > 0 && +lit < 2000)) { $('exMsg').textContent = 'Літри — лише число до 2000'; return; }
      const BIG = { UAH: 20000, EUR: 500, PLN: 2000, USD: 500, HUF: 200000, CZK: 12000, RON: 2500 };   // незвично велика сума — перепитати (QA-16, критик В6)
      if (+sum >= (BIG[d.cur] || 1e6) && !await ask('Сума ' + fmtSum(+sum, d.cur) + ' — усе правильно?', 'Перевірте валюту й кількість нулів.', 'Так, ' + fmtSum(+sum, d.cur))) return;
      const op = { id: 'EX-' + newId().slice(0, 18), type, sum: +sum, cur: d.cur, pay: d.mode === 'exp' ? (d.pay || 'Готівка') : 'Готівка', liters: String(d.liters).replace(',', '.'), odo: '', note: d.note.trim(), photo: d.photo, uah: d.mode === 'xch' ? +uah : '',
        country: (tc && tc.hint && tc.hint.country) || '' };
      vib(30); const label = (d.mode === 'xch' ? 'обмін ' : d.mode === 'cli' ? 'від клієнта ' : d.mode === 'got' ? 'отримав під звіт ' : '') + fmtSum(op.sum, op.cur);
      const btn = $('exSave'); btn.disabled = true; btn.textContent = 'Записую…';
      let r;
      try { r = await apiQ('expense.add', { op, trip: (stCur && stCur.trip && stCur.trip.id) || '', opId: op.id }, label); }
      catch (e) { btn.disabled = false; renderExp(); $('exMsg').textContent = 'Не записано: ' + e.message; return; }   // форму НЕ стираємо (QA-17)
      if (!r.queued) ex = r;
      exDraft = { mode: d.mode, type: '', sum: '', cur: d.cur, pay: d.pay, liters: '', odo: '', note: '', photo: '', uah: '', more: false }; draftSave('exp', null);
      if (!$('exp').hidden) renderExp();
      toast((r.queued ? 'Збережено на телефоні: <b>' + esc(label) + '</b> — надішлеться само.' : '✔ Записано: ' + esc(label) + (d.mode === 'exp' ? ' · ' + esc(op.type) : '')), '', { label: 'Скасувати', run: () => expUndo(op.id) });
      const nl = document.querySelector('.exlist'); if (nl) nl.scrollIntoView({ block: 'start', behavior: smooth() });
    };
    // список
    b.querySelectorAll('[data-eun]').forEach(e => e.onclick = () => expUndo(e.dataset.eun));
    b.querySelectorAll('[data-eph]').forEach(e => e.onclick = () => expShowPhoto(e.dataset.eph));
    b.querySelectorAll('[data-ef]').forEach(e => e.onclick = () => { store.set('exFlt', e.dataset.ef); renderExp(); });
    b.querySelectorAll('[data-eok]').forEach(e => e.onclick = () => expSet(e.dataset.eok, 'перевірено'));
    b.querySelectorAll('[data-eq]').forEach(e => e.onclick = () => {
      const row = e.closest('.exitem'); if (row.querySelector('.exqbox')) return;
      const box = document.createElement('div'); box.className = 'exqbox'; box.innerHTML = '<input placeholder="Що уточнити у водія? напр. немає чека"><button class="primary">Надіслати питання</button>';
      row.appendChild(box); box.querySelector('input').focus(); box.querySelector('button').onclick = () => expSet(e.dataset.eq, 'питання', box.querySelector('input').value);
    });
  }
  async function expUndo(id) {
    const q = outbox().find(x => x.action === 'expense.add' && x.data.op.id === id);
    if (q && obSending(q)) { toast('Запис саме надсилається — спробуйте «Скасувати» за кілька секунд.'); return; }   // критик Н3
    if (q) { outboxSet(outbox().filter(x => x !== q)); renderOutbox(); renderExp(); toast('Скасовано.'); return; }
    try { ex = await api('expense.status', { id, status: 'скасовано', opId: 'EXU-' + newId().slice(0, 16) }); renderExp(); toast('Витрату скасовано.'); }
    catch (e) { toast('<b>Не скасовано</b>: ' + esc(errT(e)), 'err'); }
  }
  async function expSet(id, status, note) {
    busy(true);
    try { ex = await api('expense.status', { id, status, note: note || '', opId: 'EXS-' + newId().slice(0, 16) }); renderExp(); toast(status === 'перевірено' ? 'Позначено: перевірено.' : 'Питання записано — водій побачить у «Мої витрати».'); }
    catch (e) { toast('<b>Не збережено</b>: ' + esc(errT(e)), 'err'); } finally { busy(false); }
  }
  async function expShowPhoto(id) {
    busy(true);
    try {
      const r = await api('expense.photo', { id });
      const w = document.createElement('div'); w.className = 'ask-wrap'; w.innerHTML = '<div class="ask exphotobox" role="dialog" aria-modal="true" aria-label="Фото чека"><img alt="Фото чека" src="data:' + esc(r.mime) + ';base64,' + r.data + '"><div class="ask-btns"><button class="primary">Закрити</button></div></div>';
      document.body.appendChild(w); w.onclick = e => { if (e.target === w || e.target.closest('button')) w.remove(); };
    } catch (e) { toast('<b>Фото не відкрилось</b>: ' + esc(errT(e)), 'err'); } finally { busy(false); }
  }

  /* ── Фото документів рейсу (ADR-063): вид → фото → Зберегти. Без зв'язку — у чергу. Офіс бачить у картці рейсу ── */
  let td = null, tdDraft = null;
  const TD_ICO = { 'CMR': 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h7', 'Пломба': 'M12 3a4 4 0 014 4v3H8V7a4 4 0 014-4zM6 10h12v11H6z', 'Пошкодження': 'M12 4l9 16H3zM12 10v4M12 17h.01' };
  const TD_KINDS = ['CMR', 'Накладна / ТТН', 'Митні (T1 / EX / TIR)', 'Вантаж', 'Пошкодження', 'Інше'];
  const tdIco = k => TD_ICO[k] || 'M4 8h3l2-2h6l2 2h3v11H4zM12 16a3 3 0 100-6 3 3 0 000 6z';
  async function openTdoc() {
    show('tdoc'); const nav = navSeq; tdDraft = { kind: 'CMR', note: '', photos: [] };
    draftGet('tdoc').then(dr => { if (dr && dr.photos && dr.photos.length && nav === navSeq && !tdDraft.photos.length) { tdDraft = { kind: dr.kind || 'CMR', note: dr.note || '', photos: dr.photos }; if (td) { renderTdoc(); $('tdMsg').textContent = 'Відновлено незаписані фото (' + dr.photos.length + ') — натисніть «Записати».'; } } });   // QA r2-Н3
    const curTrip = stCur && stCur.trip;
    if (!td || (curTrip && td.trip && td.trip.id !== curTrip.id)) td = SCR.tdoc && (!curTrip || (SCR.tdoc.trip && SCR.tdoc.trip.id === curTrip.id)) ? SCR.tdoc : null;
    if (!td) $('tdBody').innerHTML = '<p class="muted">Завантажую…</p>'; else renderTdoc();
    try { td = await api('tripdoc', {}); scrSet('tdoc', td); if (nav === navSeq) renderTdoc(); }
    catch (e) {
      if (!td && curTrip) td = { trip: { id: curTrip.id, truck: curTrip.truck, from: curTrip.from, to: curTrip.to }, list: [], kinds: TD_KINDS, undoMin: 15, rmpd: stCur.rmpd || null };
      if (!td) { $('tdBody').innerHTML = errBox(e); return; }
      if (nav === navSeq) (isNet(e) && ($('offline').hidden = true), renderTdoc)(isNet(e) ? '<b>Немає зв\'язку.</b> Показую збережене на телефоні. Нові записи збережуться тут і надішлються самі.' : '<b>Не оновилось:</b> ' + esc(errT(e)));
    }
  }
  function tdPending() {
    return outbox().filter(x => x.action === 'tripdoc.add').map(x => ({ id: x.data.op.id, kind: x.data.op.kind, note: x.data.op.note, at: x.data.clientAt, pending: true, thumb: x.data.op.photo }));
  }
  const tdWhen = t => new Date(t).toLocaleString('uk-UA', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  function tdocCard(list, office) {
    return '<section class="card tdlist"><h2>Документи рейсу ' + (list.length ? '<span class="count">' + list.length + '</span>' : '') + '<span hidden>' + list.length + '</span></h2>' + (list.length ? list.map(x => {
      const canUndo = x.pending || office || (me && x.who === me.login && Date.now() - x.at < ((td && td.undoMin) || 15) * 60000);
      return '<div class="exitem"><div class="exmain">' + svgI(tdIco(x.kind)) + '<div><b>' + esc(x.kind) + '</b><small>' + tdWhen(x.at) + (x.note ? ' · ' + esc(x.note) : '') + '</small>' +
        (x.pending ? '<span class="exst pend">ще на телефоні</span>' : '') + '</div></div><div class="exact">' + (x.photo && !x.pending ? '<button class="btn" data-tph="' + esc(x.id) + '">Фото</button>' : '') +
        (canUndo ? '<button class="btn" data-tun="' + esc(x.id) + '">' + (office ? 'Прибрати' : 'Скасувати') + '</button>' : '') + '</div></div>';
    }).join('') : '<p class="muted">' + (office ? 'Водій ще не надсилав фото документів.' : 'Ще немає фото документів цього рейсу.') + '</p>') + '</section>';
  }
  function bindTdocList(box) {
    box.querySelectorAll('[data-tph]').forEach(e => e.onclick = () => tdShowPhoto(e.dataset.tph));
    box.querySelectorAll('[data-tun]').forEach(e => e.onclick = () => tdUndo(e.dataset.tun, box));
  }
  function renderTdoc(msg) {
    if (!td) return;
    const b = $('tdBody'), d = tdDraft || (tdDraft = { kind: 'CMR', note: '', photos: [] });
    draftSave('tdoc', d.photos.length ? d : null);
    let h = msg ? '<div class="cinfo">' + msg + '</div>' : '';
    if (!td.trip) { b.innerHTML = h + '<section class="card"><p>Зараз немає поточного рейсу. Коли логіст призначить рейс, тут можна буде сфотографувати CMR та інші документи.</p></section>'; return; }
    h += '<p class="muted">Рейс <b>' + esc(td.trip.id) + '</b>' + (td.trip.from || td.trip.to ? ' · ' + esc(td.trip.from || '—') + ' → ' + esc(td.trip.to || '—') : '') + '</p>';
    h += rmpdCard(td.rmpd, td.trip.id, false);
    h += '<section class="card exform"><h2>Що фотографуєте?</h2><div class="extypes">' + td.kinds.map(k => '<button class="extype" data-tk="' + esc(k) + '" aria-pressed="' + (k === d.kind) + '">' + svgI(tdIco(k)) + '<span>' + esc(k) + '</span></button>').join('') + '</div>' +
      photoStrip('td', d.photos.length, true) +
      (d.photos.length ? '<div class="tdthumbs">' + d.photos.map((p, i) => '<span><img class="exthumb" alt="Сторінка ' + (i + 1) + '" src="data:image/jpeg;base64,' + p + '"><button class="link" data-tdel="' + i + '">прибрати</button></span>').join('') + '</div>' : '') +
      '<label for="tdNote">Примітка (можна не писати)</label><input id="tdNote" value="' + esc(d.note) + '" placeholder="напр. CMR з печаткою отримувача">' +
      '<p class="msg" role="alert" id="tdMsg"></p><button class="primary' + (d.photos.length ? '' : ' dim') + '" id="tdSave">' + (d.photos.length > 1 ? 'Записати (' + d.photos.length + ' фото)' : 'Записати фото') + '</button></section>';
    const list = tdPending().map(x => Object.assign(x, { photo: false })).concat(td.list);
    h += tdocCard(list, false);
    b.innerHTML = h;
    const keep = () => { if ($('tdNote')) d.note = $('tdNote').value; };
    b.querySelectorAll('[data-tk]').forEach(e => e.onclick = () => { keep(); d.kind = e.dataset.tk; renderTdoc(); });
    b.querySelectorAll('[data-tdel]').forEach(e => e.onclick = () => { keep(); d.photos.splice(+e.dataset.tdel, 1); renderTdoc(); });
    const tdPick = async e => { const fs = [...e.target.files].slice(0, 10); if (!fs.length) return; keep(); let bad = 0; if ($('tdSave')) { $('tdSave').disabled = true; $('tdSave').textContent = 'Обробляю фото…'; }
      for (let i = 0; i < fs.length; i++) {   // по одному з показом ходу — екран не «завмирає» на 10 сторінках (a11y-8)
        if ($('tdMsg')) { $('tdMsg').setAttribute('role', 'status'); $('tdMsg').textContent = 'Обробляю фото ' + (i + 1) + ' з ' + fs.length + '…'; }
        await new Promise(r => setTimeout(r, 30));
        try { d.photos.push(await shrinkPhoto(fs[i])); } catch (er) { bad++; } }
      if (bad) toast('Не вдалося прочитати ' + bad + ' фото — спробуйте ще раз', 'err'); renderTdoc(); };
    $('tdC').onchange = tdPick; $('tdG').onchange = tdPick;
    $('tdSave').onclick = async () => {
      keep();
      if (!d.kind) { $('tdMsg').textContent = 'Оберіть, що за документ'; return; }
      if (!d.photos.length) { $('tdMsg').textContent = 'Сфотографуйте документ'; return; }
      if (!td.trip || !td.trip.id) { $('tdMsg').textContent = 'Немає поточного рейсу — фото не до чого прив\'язати'; return; }
      vib(30); const n = d.photos.length, kind = d.kind, tripId = td.trip.id, btn = $('tdSave');
      btn.disabled = true; let ok = 0, queued = 0, err = '';
      for (let i = 0; i < n; i++) {   // по черзі: кожне фото спершу зберігається на телефоні (QA-1)
        btn.textContent = 'Зберігаю ' + (i + 1) + ' з ' + n + '…';
        const op = { id: 'TD-' + newId().slice(0, 18), kind, note: (d.note.trim() + (n > 1 ? ' (стор. ' + (i + 1) + ' з ' + n + ')' : '')).trim(), photo: d.photos[0] };
        try { const r = await apiQ('tripdoc.add', { op, tripId, opId: op.id }, kind + (n > 1 ? ' стор. ' + (i + 1) : ''));
          if (r.queued) queued++; else td = r; ok++; d.photos.shift(); }
        catch (e) { err = e.message; break; }
      }
      if (err) { renderTdoc(); $('tdMsg').textContent = (ok ? 'Збережено ' + ok + ' з ' + n + '. ' : '') + 'Не записано: ' + err + ' — фото, що лишились, на екрані; спробуйте ще раз.'; return; }
      toast((queued ? 'Збережено на телефоні: ' : '✔ Записано: ') + esc(kind) + (n > 1 ? ' · ' + n + ' фото' : '') + (queued ? ' — надішлеться само.' : ''));
      tdDraft = { kind: 'CMR', note: '', photos: [] }; draftSave('tdoc', null); if (!$('tdoc').hidden) renderTdoc();
    };
    bindTdocList(b); bindRmpd(b);
  }
  async function tdUndo(id, box) {
    const q = outbox().find(x => x.action === 'tripdoc.add' && x.data.op.id === id);
    if (q && obSending(q)) { toast('Запис саме надсилається — спробуйте «Скасувати» за кілька секунд.'); return; }   // критик Н3
    if (q) { outboxSet(outbox().filter(x => x !== q)); renderOutbox(); renderTdoc(); toast('Скасовано.'); return; }
    busy(true);
    try { const r = await api('tripdoc.undo', { id, opId: 'TDU-' + newId().slice(0, 16) });
      if (box && box.id === 'tripDocs') { box.innerHTML = tdocCard(r.list, true); bindTdocList(box); } else { td = r; renderTdoc(); }
      toast('Фото прибрано з рейсу.'); }
    catch (e) { toast('<b>Не скасовано</b>: ' + esc(errT(e)), 'err'); } finally { busy(false); }
  }
  async function tdShowPhoto(id) {
    busy(true);
    try {
      const r = await api('tripdoc.photo', { id });
      const w = document.createElement('div'); w.className = 'ask-wrap'; w.innerHTML = '<div class="ask exphotobox" role="dialog" aria-modal="true" aria-label="Фото документа"><img alt="Фото документа" src="data:' + esc(r.mime) + ';base64,' + r.data + '"><div class="ask-btns"><button class="primary">Закрити</button></div></div>';
      document.body.appendChild(w); w.onclick = e => { if (e.target === w || e.target.closest('button')) w.remove(); };
    } catch (e) { toast('<b>Фото не відкрилось</b>: ' + esc(errT(e)), 'err'); } finally { busy(false); }
  }

  /* ── Звіт кругорейсу (ADR-066): усе вже внесено по ходу — водій перевіряє, вписує фактичний залишок і надсилає ── */
  let rp = null, rpSent = false;
  const sums = m => { const k = Object.keys(m || {}).filter(c => m[c]); return k.length ? k.map(c => fmtSum(m[c], c)).join(' · ') : '—'; };
  async function openRpt() {
    show('rpt'); const nav = navSeq; rpSent = false;
    if (SCR.rpt) { rp = SCR.rpt; renderRpt(); } else $('rpBody').innerHTML = '<p class="muted">Завантажую звіт…</p>';
    try { rp = await api('report', {}); scrSet('rpt', rp); if (nav === navSeq) renderRpt(); }
    catch (e) { if (nav !== navSeq) return; if (rp && rp.draft) renderRpt(isNet(e) ? '<b>Немає зв\'язку.</b> Показано звіт, збережений на телефоні' + (rp.draft.to ? ' (на ' + new Date(rp.draft.to).toLocaleString('uk-UA', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) + ')' : '') + '. Надіслати можна — звіт піде, щойно з\'явиться зв\'язок, після всіх записів, що чекають.' : esc(errT(e))); else $('rpBody').innerHTML = errBox(e); }
  }
  /** До чернетки звіту додати витрати, що ще чекають зв'язку (сервер їх ще не бачив) — та сама логіка, що Report.gs. */
  function rptPending(d0) {
    const q = outbox().filter(x => x.action === 'expense.add' && x.data && x.data.op); if (!q.length) return d0;
    const d = JSON.parse(JSON.stringify(d0)), add = (m, c, v) => { m[c] = Math.round(((m[c] || 0) + v) * 100) / 100; };
    d.client = d.client || {}; d.card = d.card || {};
    q.forEach(x => { const o = x.data.op, sum = +o.sum || 0, cur = o.cur || 'UAH';
      if (o.type === 'Обмін валюти') { add(d.xch, cur, sum); add(d.xch, 'UAH', -(+o.uah || 0)); add(d.calc, cur, sum); add(d.calc, 'UAH', -(+o.uah || 0)); }
      else if (o.type === 'Від клієнта') add(d.client, cur, sum);
      else if (o.type === 'Отримав під звіт') { add(d.got, cur, sum); add(d.calc, cur, sum); }
      else if (o.pay === 'Картка фірми' || o.pay === 'Паливна картка') add(d.card, cur, sum);
      else { add(d.spent, cur, sum); add(d.calc, cur, -sum); }
      d.items.unshift({ at: x.at || Date.now(), kind: 'ще на телефоні', text: o.type + (o.note ? ' · ' + o.note : ''), sum, cur, uah: o.uah || null }); });
    return d;
  }
  function renderRpt(msg) {
    const d = rp && rp.draft && rptPending(rp.draft); if (!d) return;
    const dt = t => new Date(t).toLocaleDateString('uk-UA', { day: '2-digit', month: '2-digit' });
    const curs = Array.from(new Set(['UAH'].concat(Object.keys(d.calc), Object.keys(d.open), Object.keys(d.client || {})))).filter(c => c === 'UAH' || d.calc[c] || d.open[c] || (d.client && d.client[c]));   // і валюти грошей клієнта (критик Н1)
    let h = msg ? '<div class="cinfo">' + msg + '</div>' : '';
    h += '<p class="muted">З ' + dt(d.from) + ' по сьогодні' + (d.truck ? ' · машина ' + esc(d.truck) : '') + (d.circle ? ' · кругорейс ' + esc(d.circle) : '') + '</p>';
    h += '<section class="card rpsum"><h2>Гроші</h2>' +
      '<div class="kv"><span>Залишок на початок</span><b>' + sums(d.open) + '</b></div>' +
      '<div class="kv"><span>Отримав під звіт / аванс</span><b>' + sums(d.got) + '</b></div>' +
      '<div class="kv"><span>Витратив готівкою</span><b>' + sums(d.spent) + '</b></div>' +
      (d.card && Object.keys(d.card).length ? '<div class="kv"><span>Оплачено карткою фірми (не з готівки)</span><b>' + sums(d.card) + '</b></div>' : '') +
      (Object.keys(d.xch).length ? '<div class="kv"><span>Обмін валюти</span><b>' + Object.keys(d.xch).map(c => (d.xch[c] > 0 ? '+' : '') + fmtSum(d.xch[c], c)).join(' · ') + '</b></div>' : '') +
      '<div class="kv big"><span>Має лишитись (гроші під звіт)</span><b>' + sums(d.calc) + '</b></div>' +
      (Object.keys(d.client).length ? (() => { const all = Object.assign({}, d.calc); Object.keys(d.client).forEach(c => all[c] = Math.round(((all[c] || 0) + d.client[c]) * 100) / 100);
        return '<div class="kv"><span>+ гроші від клієнта (передати в офіс)</span><b>' + sums(d.client) + '</b></div><div class="kv big"><span>Разом на руках має бути</span><b>' + sums(all) + '</b></div>'; })() : '') + '</section>';
    if (rpSent) { h += '<section class="card"><p><b>' + (outbox().some(x => x.action === 'report.submit') ? '📶 Звіт збережено на телефоні — чекає зв\'язку, потім перевірки офісу.' : '✔ Звіт надіслано — чекає перевірки офісу.') + '</b></p><p class="muted small">Новий звіт почнеться з цих залишків. Якщо офіс матиме питання — побачите тут.</p></section>'; }
    else h += '<section class="card exform"><h2>Скільки готівки у вас зараз</h2><p class="muted small">Порахуйте гроші на руках і впишіть по кожній валюті (0 — якщо немає). Під полем — скільки має бути за розрахунком.</p>' +
      curs.map(c => '<label for="rpF_' + c + '">' + c + '</label><input id="rpF_' + c + '" class="exsum" inputmode="decimal" placeholder="порахуйте" value="" aria-describedby="rpH_' + c + '"><p class="muted small" id="rpH_' + c + '">За розрахунком: ' + fmtSum(Math.round(((d.calc[c] || 0) + ((d.client || {})[c] || 0)) * 100) / 100, c) + '</p>').join('') +
      '<h2 style="margin-top:14px">Спідометр</h2><p class="muted small">На початку: <b>' + (d.odoA ? Number(d.odoA).toLocaleString('uk-UA') + ' км' : 'немає даних') + '</b></p>' +
      '<label for="rpOdo">Зараз, км (обов\'язково)</label><input id="rpOdo" inputmode="numeric" value="' + (d.odoB || '') + '">' +
      '<label for="rpNote">Коментар (можна не писати)</label><input id="rpNote" placeholder="напр. допомагав вантажити, відміна рейсу">' +
      '<p class="msg" role="alert" id="rpMsg"></p><button class="primary" id="rpSend">Підтвердити й надіслати звіт</button></section>';
    h += '<details class="card"><summary>Що увійшло у звіт (' + d.items.length + ')</summary>' + (d.items.length ? d.items.map(x => '<div class="kv"><span>' + dt(x.at) + ' · ' + esc(x.kind) + ' · ' + esc(x.text) + '</span><b>' + fmtSum(x.sum, x.cur) + (x.uah ? ' за ' + fmtSum(x.uah, 'UAH') : '') + '</b></div>').join('') : '<p class="muted">Записів ще немає.</p>') +
      (d.trips.length ? '<p class="muted small">Рейси: ' + d.trips.map(t => esc(t.id) + ' ' + esc(t.from) + '→' + esc(t.to)).join('; ') + '</p>' : '') + '</details>';
    if (rp.list && rp.list.length) h += '<section class="card"><h2>Попередні звіти</h2>' + rp.list.map(r => '<div class="kv"><span>' + dt(r.from) + '–' + dt(r.to) + (r.status === 'питання' ? ' · <b>питання: ' + esc(r.statusNote || '') + '</b>' : '') + '</span><b>' + esc(r.status) + '</b></div>').join('') + '</section>';
    $('rpBody').innerHTML = h;
    if ($('rpSend')) {   // чернетка звіту переживає перезавантаження (QA r3)
      const ids = curs.map(c => 'rpF_' + c).concat(['rpOdo', 'rpNote']);
      draftGet('rpt').then(dr => { if (!dr || !$('rpSend')) return; ids.forEach(i => { if ($(i) && dr[i] != null && dr[i] !== '' && !$(i).value) $(i).value = dr[i]; }); });
      ids.forEach(i => $(i) && $(i).addEventListener('input', () => { const v = {}; ids.forEach(k => { if ($(k)) v[k] = $(k).value; }); draftSave('rpt', v); }));
    }
    if ($('rpSend')) $('rpSend').onclick = async () => {
      const fact = {};
      for (const c of curs) { const v = String($('rpF_' + c).value).replace(/\s/g, '').replace(',', '.'); if (v === '') { $('rpMsg').textContent = 'Впишіть, скільки ' + c + ' у вас зараз (0 — якщо немає)'; $('rpF_' + c).focus(); return; }
        if (!/^\d+(\.\d{1,2})?$/.test(v)) { $('rpMsg').textContent = 'Залишок ' + c + ' — лише цифри'; return; } fact[c] = +v; }
      const odo = String($('rpOdo').value).replace(/\s/g, '');
      if (!/^\d+$/.test(odo)) { $('rpMsg').textContent = 'Впишіть спідометр — лише цифри, км'; $('rpOdo').focus(); return; }
      if (d.odoA && +odo < d.odoA) { $('rpMsg').textContent = 'Спідометр менший, ніж на початку (' + d.odoA + ') — перевірте'; return; }
      const pend = outbox().filter(x => x.action !== 'report.submit').length;
      if (!await ask('Надіслати звіт?', (pend ? 'На телефоні ще ' + pend + ' записів чекають зв\'язку — звіт піде після них і врахує їх. ' : '') + 'Після цього новий звіт почнеться з цих залишків.', 'Так, надіслати')) return;
      const b = $('rpSend'); b.disabled = true;
      try { const r = await apiQ('report.submit', { fact, odoB: odo, note: $('rpNote').value.trim(), opId: 'RP-' + newId().slice(0, 16) }, 'звіт кругорейсу');
        rpSent = true; draftSave('rpt', null);
        if (r.queued) renderRpt('✔ Звіт збережено на телефоні — <b>надішлеться сам</b>, щойно з\'явиться зв\'язок.');
        else { rp = r; const df = r.diff || {}; renderRpt(r.already ? 'Звіт уже надіслано щойно.' : '✔ Звіт надіслано.' + (Object.keys(df).length ? ' Різниця з розрахунком: ' + Object.keys(df).map(c => (df[c] > 0 ? '+' : '') + fmtSum(df[c], c)).join(' · ') + ' — офіс уточнить.' : ' Усе зійшлося.')); }
        window.scrollTo(0, 0); }
      catch (e) { b.disabled = false; $('rpMsg').textContent = errT(e); }
    };
  }

  /* ── Сповіщення на телефон (ADR-064): підписка цього телефона, пробне, вимкнути ── */
  const b64ToU8 = s => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return Uint8Array.from(atob(s), c => c.charCodeAt(0)); };
  async function openPush() {
    const ios = /iPhone|iPad/.test(navigator.userAgent), installed = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    const can = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
    const w = document.createElement('div'); w.className = 'ask-wrap'; document.body.appendChild(w);
    const draw = (txt, btns) => { w.innerHTML = '<div class="ask" role="dialog" aria-modal="true" aria-label="Сповіщення"><h2>Сповіщення на телефон</h2><p>' + txt + '</p><div class="ask-btns' + (btns.length === 1 ? ' one' : '') + '">' + btns.map((b, i) => '<button class="' + (b[2] ? 'primary' : 'btn') + '" data-pb="' + i + '">' + b[0] + '</button>').join('') + '</div></div>';
      w.querySelectorAll('[data-pb]').forEach(e => e.onclick = () => btns[+e.dataset.pb][1]()); };
    const close = () => w.remove(); w.onclick = e => { if (e.target === w) close(); };
    if (!can || (ios && !installed)) return draw(ios && !installed ? 'На iPhone сповіщення працюють, коли програма додана на головний екран: у Safari натисніть «Поділитися» → «На початковий екран», відкрийте програму звідти й увімкніть тут.' : 'Цей браузер не вміє сповіщення. Відкрийте програму в Chrome (Android) або додайте на головний екран (iPhone).', [['Зрозуміло', close, 1]]);
    draw('Перевіряю…', [['Закрити', close]]);
    let k; try { k = await api('push.key'); } catch (e) { return draw(esc(errT(e)), [['Закрити', close]]); }
    if (!k.on) return draw('Сповіщення ще налаштовуються. Спробуйте трохи згодом.', [['Зрозуміло', close, 1]]);
    const reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription();
    const enable = async () => {
      draw('Телефон зараз спитає дозвіл — натисніть «Дозволити».', [['Закрити', close]]);
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') return draw('Дозволу немає. Увімкнути можна в налаштуваннях телефона: Сповіщення → браузер / «Л-КОРП».', [['Зрозуміло', close, 1]]);
      try { const ns = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToU8(k.key) });
        await api('push.sub', { sub: ns.toJSON(), device: (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '' }); await api('push.test');
        draw('Готово ✓ Зараз прийде пробне сповіщення. Вночі (22:00–7:00) програма мовчить, крім термінового.', [['Добре', close, 1]]);
      } catch (e) { draw('Не вдалося увімкнути: ' + esc(errT(e)), [['Закрити', close]]); }
    };
    if (sub && Notification.permission === 'granted') draw((me.role === 'водій' ? 'Увімкнено ✓ Ви отримуєте: нова робота, питання щодо витрат.' : 'Увімкнено ✓ Ви отримуєте: проблеми в рейсах від водіїв.') + ' Вночі програма мовчить, крім термінового.',
      [['Вимкнути', async () => { try { await api('push.unsub', { endpoint: sub.endpoint }); await sub.unsubscribe(); } catch (e) {} draw('Сповіщення вимкнено на цьому телефоні.', [['Добре', close, 1]]); }], ['Надіслати пробне', async () => { try { await api('push.test'); toast('Пробне надіслано.'); } catch (e) { toast(esc(errT(e)), 'err'); } close(); }, 1]]);
    else draw(me.role === 'водій' ? 'Програма повідомить, коли на вас призначать рейс або логіст спитає про витрату. Мало й по ділу, вночі — ні.' : 'Ви одразу дізнаєтесь, коли водій натисне «Проблема».', [['Не зараз', close], ['Увімкнути', enable, 1]]);
  }

  /* ── Спідометр з Freetrack (ADR-058): знімки на 06:00 і 20:00, «Оновити зараз», або з приладу вручну ── */
  function odoWidget(input, info, truckFn) {
    let src = '', last = null, typed = false;
    const when = iso => { const d = new Date(iso), t = d.toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' }); return d.toDateString() === new Date().toDateString() ? 'сьогодні ' + t : d.toLocaleDateString('uk-UA', { day: '2-digit', month: '2-digit' }) + ' ' + t; };
    const render = note => {
      const r = last, o = r && r.odo;
      info.innerHTML = (o ? 'Трекер: <b>' + Number(o.odo).toLocaleString('uk-UA') + ' км</b> (на ' + when(o.at) + ').' : truckFn() ? 'У Freetrack ще немає показань цієї машини.' : '') +
        (r && r.next ? ' Наступне автоматичне оновлення — ' + when(r.next) + '.' : '') + (note ? ' <b>' + esc(note) + '</b>' : '') +
        (truckFn() ? ' <button class="link odo-live" type="button">Взяти з трекера</button>' : '') + '<br>Якщо на приладі інакше — впишіть з приладу.';
      const b = info.querySelector('.odo-live'); if (b) b.onclick = () => load(true);
    };
    async function load(live) {
      const truck = truckFn(); if (!truck) { last = null; render(); return; }
      if (live) render('Запитую…');
      try {
        const r = await api('tacho.odo', { truck, live: live ? 1 : '' }); last = r;
        if (r.odo && (live || (!typed && !input.value))) { input.value = r.odo.odo; src = 'ft'; typed = false; }
        render(r.busy ? 'Трекер зайнятий — спробуйте через ' + Math.max(1, Math.ceil(r.busy / 60)) + ' хв або впишіть з приладу.' : live && r.odo ? 'Оновлено.' : '');
      } catch (e) { render(live ? 'Немає зв\'язку — впишіть з приладу.' : ''); }
    }
    input.addEventListener('input', () => { typed = true; src = 'manual'; });
    load(false);
    return { src: () => (input.value ? src || 'manual' : ''), reload: () => { typed = false; load(false); } };
  }

  /* ── Моя машина (етап 3): прийняти / здати ── */
  let tk = null, tkMode = '';
  const tkTime = iso => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleString('uk-UA', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); };
  /* ── Документи машини й водія за терміном дії (ADR-069): статус рахується сам від дати «Діє до» ── */
  const dmy = iso => String(iso || '').slice(0, 10).split('-').reverse().join('.');
  const docLeft = d => d.left < 0 ? 'прострочено з ' + dmy(d.until) : d.left === 0 ? 'сьогодні останній день' : d.left <= 30 ? 'ще ' + d.left + ' дн. · до ' + dmy(d.until) : 'до ' + dmy(d.until);
  function docsCard(list) {
    if (!list || !list.length) return '';
    const row = d => '<div class="dcrow st-' + d.state + '"><span class="dcmark" aria-hidden="true">' + (d.state === 'over' ? '✗' : d.state === 'soon' ? '⚠' : '✓') + '</span><span><b>' + esc(d.type) + '</b><small>' + esc(docLeft(d)) + '</small></span></div>';
    const tr = list.filter(d => d.kind === 'truck'), me_ = list.filter(d => d.kind === 'driver');
    return '<section class="card dcard"><h2>Документи</h2>' + (tr.length ? '<h3>Машина</h3>' + tr.map(row).join('') : '') + (me_.length ? '<h3>Мої</h3>' + me_.map(row).join('') : '') +
      (list.some(d => d.state !== 'ok') ? '<p class="muted small">Строк спливає — повідомте логіста. Дати оновлює офіс.</p>' : '') + '</section>';
  }
  /** На головній — один рядок, лише якщо щось прострочено або спливає за 14 днів. */
  function docsAlert(list) {
    const bad = (list || []).filter(d => d.left <= 14).sort((a, b) => a.left - b.left); if (!bad.length) return '';
    const d = bad[0];
    return '<button class="docalert st-' + d.state + '" data-q="truck">' + (d.state === 'over' ? '✗ ' : '⚠ ') + esc(d.type) + ' ' + esc(d.left < 0 ? 'прострочено' : d.left === 0 ? '— сьогодні останній день' : '— ще ' + d.left + ' дн') + (bad.length > 1 ? ' · і ще ' + (bad.length - 1) : '') + ' ›</button>';
  }
  async function openTruck(msg) {
    show('truck'); tkMode = '';
    if (!tk) { try { const c = JSON.parse(store.get('homeDrv') || 'null'); if (c && me && c.login === me.login) tk = c.st; } catch (e) {} }
    if (!tk) $('tkBody').innerHTML = '<p class="muted">Завантажую…</p>'; else renderTruck(msg);
    const nav = navSeq;
    try { tk = await api('truck.state'); if (nav === navSeq) renderTruck(msg); }
    catch (e) { if (nav !== navSeq) return; if (tk) (isNet(e) && ($('offline').hidden = true), renderTruck)(isNet(e) ? '<b>Немає зв\'язку.</b> Показую збережене на телефоні. Нові записи збережуться тут і надішлються самі.' : '<b>Не оновилось:</b> ' + esc(errT(e))); else $('tkBody').innerHTML = errBox(e); }
  }
  function renderTruck(msg) {
    const c = tk.current, T = {}; tk.trucks.forEach(t => T[t.id] = t);
    let h = (msg ? '<div class="cinfo">' + msg + '</div>' : '') + workHtml(tk.planned, false);
    if (c && tkMode !== 'take') {
      const t = T[c.truck] || {};
      h += '<div class="card tkcur"><div class="muted small">Ви зараз на машині</div><div class="tkbig"><span class="plate">' + esc(c.truck) + '</span> ' + esc(t.plate || '') + '</div>' +
        '<div class="muted">' + (c.trailer ? 'причіп ' + esc(c.trailer) + ' · ' : '') + 'прийняли ' + tkTime(c.at) + (c.odo ? ' · спідометр ' + Number(c.odo).toLocaleString('uk-UA') : '') + '</div>' +
        '<label for="tkOdo">Спідометр при здачі, км</label><input id="tkOdo" inputmode="numeric" placeholder="напр. 512 340"><p class="muted small odo-info" id="tkOdoI"></p>' +
        '<label for="tkNote">Примітка (необов\'язково)</label><input id="tkNote" placeholder="напр. залишив на стоянці в Стрию">' +
        '<button class="primary" id="tkGive">Здати машину</button>' +
        '<button class="link" id="tkSwitch" style="margin-top:14px">Пересісти на іншу машину</button><p class="msg" role="alert" id="tkMsg"></p></div>';
    } else {
      const sel = (c && c.truck) || tk.guess || '';
      h += '<div class="card"><p class="muted" style="margin-top:0">' + (c ? 'Попередню машину ' + esc(c.truck) + ' програма здасть автоматично.' : 'Відмітьте машину, на яку ви сіли. Логіст і керівник одразу побачать це на дошці.') + '</p>' +
        '<label for="tkTruck">Машина</label><select id="tkTruck"><option value="">— оберіть —</option>' +
        tk.trucks.map(t => '<option value="' + esc(t.id) + '"' + (t.id === sel && !(c && c.truck === t.id) ? ' selected' : '') + '>' + esc(t.id) + (t.plate ? ' · ' + esc(t.plate) : '') + (t.holder ? ' (зараз: ' + esc(t.holder) + ')' : '') + '</option>').join('') + '</select>' +
        '<p class="cnote" id="tkWarn" hidden></p>' +
        '<label for="tkTrailer">Причіп (якщо знаєте)</label><select id="tkTrailer"><option value="">—</option>' + tk.trailers.map(p => '<option value="' + esc(p.id) + '">' + esc(p.id) + (p.plate && p.plate !== p.id ? ' · ' + esc(p.plate) : '') + '</option>').join('') + '</select>' +
        '<label for="tkOdo">Спідометр, км</label><input id="tkOdo" inputmode="numeric" placeholder="напр. 512 000"><p class="muted small odo-info" id="tkOdoI"></p>' +
        '<button class="primary" id="tkTake">Прийняти машину</button>' + (c ? '<button class="link" id="tkCancel" style="margin-top:14px">Скасувати</button>' : '') + '<p class="msg" role="alert" id="tkMsg"></p></div>';
    }
    h += docsCard(tk.docs);
    h += '<p class="muted small">Якщо помилились — просто прийміть правильну машину: попередня здасться сама. Логіст бачить усі зміни.</p>';
    $('tkBody').innerHTML = h;
    const warn = () => { const t = T[$('tkTruck').value]; $('tkWarn').hidden = !(t && t.holder); if (t && t.holder) $('tkWarn').textContent = 'За програмою на цій машині зараз ' + t.holder + '. Якщо ви її справді прийняли — продовжуйте, логіст перевірить.'; };
    const ow = odoWidget($('tkOdo'), $('tkOdoI'), () => $('tkTruck') ? $('tkTruck').value : (c && c.truck) || '');
    if ($('tkTruck')) { $('tkTruck').onchange = () => { warn(); ow.reload(); }; warn(); }
    if ($('tkSwitch')) $('tkSwitch').onclick = () => { tkMode = 'take'; renderTruck(); };
    if ($('tkCancel')) $('tkCancel').onclick = () => { tkMode = ''; renderTruck(); };
    const odo = () => String($('tkOdo').value || '').replace(/[\s ]/g, '');
    if ($('tkTake')) $('tkTake').onclick = async () => {
      const truck = $('tkTruck').value; if (!truck) { $('tkMsg').textContent = 'Оберіть машину'; return; }
      if (odo() && !/^\d{1,7}$/.test(odo())) { $('tkMsg').textContent = 'Спідометр — лише цифри'; return; }
      $('tkTake').disabled = true; busy(true);
      try { const r = await apiQ('truck.take', { truck, trailer: $('tkTrailer').value, odo: odo(), odoSrc: ow.src() }, 'прийняти машину ' + truck);
        if (r.queued) { tkMode = ''; renderTruck('✔ Збережено на телефоні: прийняти машину <b>' + esc(truck) + '</b>. Надішлеться само, щойно з\'явиться зв\'язок.'); return; }
        tk = r.state; tkMode = '';
        renderTruck(r.already ? 'Ви вже на цій машині.' : '✔ Машину <b>' + esc(truck) + '</b> прийнято.' + (r.checks && r.checks.length ? ' Логіст перевірить: ' + esc(r.checks.join('; ')) : '')); }
      catch (e) { $('tkMsg').textContent = errT(e); $('tkTake').disabled = false; }
      finally { busy(false); }
    };
    if ($('tkGive')) $('tkGive').onclick = async () => {
      if (!await ask('Здати машину?', 'Логіст побачить, що ви більше не на цій машині.', 'Так, здати')) return;
      if (odo() && !/^\d{1,7}$/.test(odo())) { $('tkMsg').textContent = 'Спідометр — лише цифри'; return; }
      $('tkGive').disabled = true; busy(true);
      try { const r = await apiQ('truck.give', { odo: odo(), odoSrc: ow.src(), note: $('tkNote').value }, 'здати машину');
        if (r.queued) { renderTruck('✔ Збережено на телефоні: здати машину. Надішлеться само, щойно з\'явиться зв\'язок.'); return; }
        tk = r.state; renderTruck('✔ Машину здано.' + (r.checks && r.checks.length ? ' Логіст перевірить: ' + esc(r.checks.join('; ')) : '')); }
      catch (e) { $('tkMsg').textContent = errT(e); $('tkGive').disabled = false; }
      finally { busy(false); }
    };
  }

  /* ── Документи й терміни (етап 2): що спливає по машинах, водіях і ТІР ── */
  let docs = null, dKind = store.get('dKind') || 'all', dHorizon = store.get('dHorizon') || '30';
  /* ── v53.1: «Парк» і «Водії», версія 2 (поради UX-розробника й дизайнера, погоджено 27.11): рядок = один сигнал, групи за терміновістю,
     панель праворуч, документи групами, копіювання — клік по номеру або «⧉», ТІР — у вкладці «Дозволи». Дані — дія park (Park.gs).
     Терміни: ≤45 ледь жовтий · ≤30 бурштиновий · ≤15 майже червоний · прострочено — червоний. ── */
  let pk = null, pkMode = 'park', pkKind = 'trucks', pkOpen = '', pkEd = '', pkChar = false, pkMore = false, pkFiles = {}, pkEmpty = false, pkMiss = false;   // 08.12: розгорнуто «ще N без даних» / «ще N не внесено»
  const PK_LV = { y: 'pk-y', a: 'pk-a', r: 'pk-r', x: 'pk-x' }, PK_RANK = { x: 0, r: 1, a: 2, y: 3 };
  const PK_CP = '<svg class="pk-ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a1 1 0 011-1h10"/></svg>';
  const pkD = iso => iso ? iso.slice(8, 10) + '.' + iso.slice(5, 7) + '.' + iso.slice(0, 4) : '';
  const pkDs = iso => iso ? iso.slice(8, 10) + '.' + iso.slice(5, 7) : '';
  const pkDays = n => n + ' дн';   // крок 4: «дн» скрізь
  /** v57.1 (01.12): дні рахуємо в браузері від дати (сервер рахує вночі — на день «відставав»); прострочено понад рік у працюючого — майже напевно стара дата в аркуші: бурштин «перевірте дату», не червоний. */
  const docOdd = d => d && d.left != null && d.left < -365;
  function docNorm(list) { const t0 = new Date(new Date().toDateString()); (list || []).forEach(d => { if (!d || d.missing) return; if (d.until) d.left = Math.round((new Date(String(d.until).slice(0, 10) + 'T00:00:00') - t0) / 864e5); if (d.left != null) d.lvl = d.left < 0 ? 'x' : d.left <= 15 ? 'r' : d.left <= 30 ? 'a' : (d.lvl === 'y' ? 'y' : '');   /* шкала власниці 30.11: прострочено / ≤15 / 16–30 — однаково скрізь */ if (docOdd(d)) { d.odd = true; d.lvl = 'a'; } }); return list; }
  function pkNorm(r) { if (!r) return r; [].concat(r.trucks || [], r.drivers || [], r.trailers || []).forEach(x => docNorm(x.docs)); docNorm(r.tir); return r; }
  /** v57.1 (01.12): одне правило для всіх вкладок — документ «прострочений» понад рік тому в працюючого = стара дата в аркуші → «перевірте дату» (бурштин), не рахується як прострочений. */
  function apiNorm(action, out) {
    if (action === 'park') pkNorm(out);
    else if (action === 'home.logist' && out.docsHot) docNorm(out.docsHot);
    else if (action === 'board' && out.trucks) out.trucks.forEach(t => (t.problems || []).forEach(p => { if (p.k !== 'doc') return; const m = /прострочено з (\d\d)\.(\d\d)\.(\d{4})/.exec(p.t || ''); if (!m) return;
      const ago = (Date.now() - new Date(+m[3], +m[2] - 1, +m[1])) / 864e5;
      if (ago > 365) { p.t = p.t.replace(m[0], 'дата ' + m[1] + '.' + m[2] + '.' + m[3] + ' — перевірте'); p.odd = true; p.urgent = false; p.old = true; }
      else { p.urgent = true; p.old = false; } }));   // прострочено менше року — «терміново», як у «Водіях» (сервер DOC_OLD 365)
  }
  const pkWhen = d => d.odd ? 'дата ' + pkD(d.until) + ' — перевірте' : d.left < 0 ? 'прострочено ' + pkDays(-d.left) : d.left === 0 ? 'сьогодні останній день' : pkDays(d.left);
  const pkChip = (lvl, txt) => '<span class="pk-c ' + (PK_LV[lvl] || '') + '">' + esc(txt) + '</span>';
  const pkWide = () => window.innerWidth >= 1024;
  /** Усі сигнали об'єкта: документи, ТІР на руках, дні за кордоном → [{lvl, left, t}] від найгіршого. */
  function pkSig(it) {
    const s = (it.docs || []).filter(d => d.lvl && d.lvl !== 'y').map(d => ({ lvl: d.lvl, left: d.left, t: d.type + ' · ' + pkWhen(d), until: d.until, odd: !!d.odd }));
    (it.tir || []).filter(d => d.lvl && d.lvl !== 'y').forEach(d => s.push({ lvl: d.lvl, left: d.left, t: 'ТІР ' + d.num + ' · ' + pkWhen(d), until: d.until }));
    if (it.abroad && it.abroad.lvl) s.push({ lvl: it.abroad.lvl, left: it.abroad.left, t: 'за кордоном · лишилось ' + pkDays(Math.max(it.abroad.left, 0)) + ' з 90' });
    return s.sort((a, b) => (PK_RANK[a.lvl] - PK_RANK[b.lvl]) || (a.left - b.left));
  }
  const pkGrp = it => { const w = pkSig(it)[0]; return !w ? 'ok' : w.lvl === 'x' || w.lvl === 'r' ? 'bad' : 'warn'; };
  const pkList = () => !pk ? [] : pkMode === 'drivers' ? pk.drivers : pkKind === 'trailers' ? pk.trailers : pkKind === 'tir' ? (pk.tir || []) : pk.trucks.filter(t => t.active);
  const pkIdOf = it => pkKind === 'tir' && pkMode === 'park' ? it.num : it.id;
  async function openPark(mode, force) {
    pkMode = mode === 'drivers' ? 'drivers' : 'park'; SCR_NAV.park = pkMode;
    if (!force) { pkOpen = ''; pkEd = ''; pkChar = false; pkMore = false; pkDraw._closed = false; }
    show('park'); $('pkH').textContent = pkMode === 'drivers' ? 'Водії' : 'Парк';
    if (!pk || force) $('pkList').innerHTML = hSk(5);
    pkDraw();
    if (!pk || force || Date.now() - (pk._at || 0) > 120000) await pkLoad(force);
  }
  async function pkLoad(force) {
    try { const r = pkNorm(await api('park', force ? { force: true } : {})); r._at = Date.now(); pk = r; pkDraw(); navBadges(); }
    catch (e) { if (!pk) $('pkList').innerHTML = errBox(e); else toast(esc(errT(e)), 'err'); }
  }
  function pkDraw() {
    if ($('park').hidden) return;
    $('pkSearch').placeholder = pkMode === 'drivers' ? 'Прізвище, машина, документ' : pkKind === 'tir' ? 'Номер карнета, водій, машина' : 'Машина, держномер, водій, документ';
    const seg = pkMode === 'park' ? [['trucks', 'Тягачі'], ['trailers', 'Причепи'], ['tir', 'Дозволи']] : [];
    $('pkSeg').innerHTML = seg.map(k => '<button type="button" data-pkk="' + k[0] + '" aria-pressed="' + (pkKind === k[0]) + '">' + esc(k[1]) + '</button>').join(''); $('pkSeg').hidden = !seg.length;
    $('pkFlt').hidden = true; $('pkFoot').innerHTML = ''; if ($('pkRefresh')) { $('pkRefresh').hidden = false; $('pkRefresh').onclick = () => openPark(pkMode, true); }
    if (!pk) return;
    const all = pkList(), tirMode = pkMode === 'park' && pkKind === 'tir';
    const sig = all.map(pkSig), x = sig.filter(s => s[0] && s[0].lvl === 'x').length, r = sig.filter(s => s[0] && s[0].lvl === 'r').length, a30 = sig.filter(s => s[0] && s[0].lvl === 'a' && !s[0].odd).length, oddN = sig.filter(s => s[0] && s[0].odd).length;
    const ago = Math.round((Date.now() - pk._at) / 60000), what = pkMode === 'drivers' ? [all.length, 'водій', 'водії', 'водіїв'] : tirMode ? [all.length, 'карнет', 'карнети', 'карнетів'] : pkKind === 'trailers' ? [all.length, 'причіп', 'причепи', 'причепів'] : [all.length, 'тягач', 'тягачі', 'тягачів'];
    $('pkSub').innerHTML = what[0] + ' ' + plural(what[0], what[1], what[2], what[3]) + (x ? ' · <b class="tb">' + x + ' з простроченням</b>' : '') + (r ? ' · у ' + r + ' спливає до 15 дн' : '') + (a30 ? ' · у ' + a30 + ' — за 16–30 дн' : '') + (oddN ? ' · у ' + oddN + ' дата понад рік тому — перевірте' : '') +
      ' · оновлено ' + (ago < 1 ? 'щойно' : ago + ' хв тому');
    const q = $('pkSearch').value.trim().toLowerCase();
    const items = all.filter(it => !q || [it.id, it.num, it.plate, it.name, it.model, it.truck, it.type, it.workerName].concat(it.drivers || [], (it.docs || []).map(d => d.type + ' ' + (d.num || ''))).join(' ').toLowerCase().indexOf(q) >= 0);
    if (!pkOpen && pkWide() && !tirMode && !pkDraw._closed && items.length) {   // v57.1: як на Дошці — праворуч завжди картка; спершу найтерміновіша
      const top = items.slice().sort((p, q2) => { const s1 = pkSig(p)[0], s2 = pkSig(q2)[0]; return s1 && s2 ? (PK_RANK[s1.lvl] - PK_RANK[s2.lvl]) || (s1.left - s2.left) : s1 ? -1 : s2 ? 1 : 0; })[0];
      pkOpen = pkIdOf(top); }
    const open = pkOpen ? all.find(it => pkIdOf(it) === pkOpen) : null;
    let list;
    if (tirMode) list = items.length ? '<div class="pk-list">' + items.sort((a, b) => (a.left == null ? 1e4 : a.left) - (b.left == null ? 1e4 : b.left)).map(pkTirRow).join('') + '</div>' : '<p class="hcalm">' + (all.length ? 'Нічого не знайдено.' : 'Карнетів і дозволів поки немає. ЄКМТ, коли з’являться, теж будуть тут.') + '</p>';
    else {
      const G = { bad: [], warn: [], ok: [] }; items.forEach(it => G[pkGrp(it)].push(it));
      const srt = a => a.sort((p, q2) => { const s1 = pkSig(p)[0], s2 = pkSig(q2)[0]; return s1 && s2 ? (PK_RANK[s1.lvl] - PK_RANK[s2.lvl]) || (s1.left - s2.left) : String(p.name || p.plate || p.id).localeCompare(String(q2.name || q2.plate || q2.id), 'uk'); });
      // 08.12 (крок 2 вкладок): у «Без термінових» ті, де жодного терміну не внесено, — одним рядком «ще N без даних ›», що розгортається
      const pkNone = it => !pkSig(it).length && !(it.docs || []).some(d => d.until);
      const emp = q ? [] : G.ok.filter(pkNone); if (emp.length) G.ok = G.ok.filter(it => !pkNone(it));
      const empW = pkMode === 'drivers' ? ['водій', 'водії', 'водіїв'] : pkKind === 'trailers' ? ['причіп', 'причепи', 'причепів'] : ['машина', 'машини', 'машин'];
      const empH = emp.length ? (pkEmpty ? srt(emp).map(pkRow).join('') : '') + '<button type="button" class="pk-emp" data-pkemp aria-expanded="' + pkEmpty + '">' + (pkEmpty ? 'згорнути ' + emp.length + ' без даних ⌃' : 'ще ' + emp.length + ' ' + plural(emp.length, empW[0], empW[1], empW[2]) + ' без даних ›') + '<small>' + esc(pkEmpty ? '' : 'строків не внесено — ' + emp.map(pkLabel).join(', ')) + '</small></button>' : '';
      list = [['bad', 'Потрібна дія'], ['warn', 'Скоро строк'], ['ok', 'Строки не скоро']].filter(g => G[g[0]].length || (g[0] === 'ok' && emp.length)).map(g => '<h2 class="pk-g">' + g[1] + ' · ' + (G[g[0]].length + (g[0] === 'ok' ? emp.length : 0)) + '</h2><div class="pk-list">' + srt(G[g[0]]).map(pkRow).join('') + (g[0] === 'ok' ? empH : '') + '</div>').join('') || '<p class="hcalm">Нічого не знайдено.</p>';
    }
    const ae = document.activeElement, fk = ae && ae.dataset && ae.dataset.pko ? '[data-pko="' + ae.dataset.pko + '"]' : '';
    if (open && !tirMode) {
      const panel = '<aside class="pk-panel" aria-label="' + esc(pkLabel(open)) + '">' + pkPanel(open) + '</aside>';
      $('pkList').innerHTML = pkWide() ? '<div class="pk-wrap"><div>' + list + '</div>' + panel + '</div>' : '<button type="button" class="link back" data-pkback>← ' + (pkMode === 'drivers' ? 'Усі водії' : pkKind === 'trailers' ? 'Усі причепи' : 'Усі тягачі') + '</button>' + panel;
    } else $('pkList').innerHTML = list;
    if (fk) { const f = $('pkList').querySelector(fk); if (f) f.focus({ preventScroll: true }); }
  }
  const pkDims = p => [p.len && p.wid && p.hgt ? p.len + '×' + p.wid + '×' + p.hgt + ' м' : '', p.cap ? p.cap + ' т' : '', p.vol ? p.vol + ' м³' : '', p.pal ? p.pal + ' пал' : ''].filter(Boolean).join(' · ');
  const pkWho = it => pkMode === 'drivers' ? 'Працівник ' + it.id + ' ' + it.name : pkKind === 'trailers' ? 'Причіп ' + it.id : 'Авто ' + it.id;
  const pkLabel = it => pkMode === 'drivers' ? it.name : pkKind === 'trailers' ? (it.plate || it.id) : it.id;
  // 3-тє коло: «де зараз» — лише з уже завантаженої дошки (без нового запиту); інакше в картці — посилання «на дошці ›»
  const pkWhere = id => { const x = board && board.trucks && board.trucks.find(y => String(y.id) === String(id)); if (!x) return '';
    return x.status === 'trip' && x.trip ? 'в рейсі · ' + (x.trip.from || '?') + ' → ' + (x.trip.to || '?') : x.status === 'free' ? 'вільна' + (x.since ? ' з ' + dd(x.since) : '') : 'без рейсу'; };
  function pkRow(it) {
    const s = pkSig(it), w = s[0], miss = (it.docs || []).filter(d => d.missing).length, on = pkOpen === it.id;
    let who, sub;
    if (pkMode === 'drivers') { who = '<b>' + esc(it.name) + '</b>'; sub = it.truck ? 'на ' + mPlate(it.truck, 'pl-s') + (pkWhere(it.truck) ? ' · ' + esc(pkWhere(it.truck)) : '') : 'без машини'; }   // 08.12: машина — фішкою, як на головних
    else if (pkKind === 'trailers') { who = '<b>' + esc(it.plate || it.id) + '</b> <span class="pk-sm">' + esc([it.type, it.mega ? 'мега' : ''].filter(Boolean).join(', ')) + '</span>'; sub = esc(pkDims(it) || 'характеристики не внесено'); }
    else { who = '<span class="pk-l1">' + mPlate(it.id) + ' <b>' + esc((it.drivers || []).join(', ') || '—') + '</b></span>'; sub = esc([pkWhere(it.id) || [it.model, it.year].filter(Boolean).join(' · ') || it.plate].join('')); }
    const okUntil = (it.docs || []).filter(d => d.until && (!d.lvl || d.lvl === 'y')).map(d => d.until).sort()[0];
    const rest = [s.length > 1 ? 'ще ' + (s.length - 1) + ' ' + plural(s.length - 1, 'спливає', 'спливають', 'спливають') : '', miss ? miss + ' ' + plural(miss, 'документ', 'документи', 'документів') + ' не внесено' : ''].filter(Boolean).join(' · ');
    const sigH = w ? pkChip(w.lvl, w.t) + (rest ? '<span class="pk-sm">' + esc(rest) + '</span>' : '') : '<span class="pk-calm">' + (okUntil ? 'дійсні до' : 'строків немає') + (okUntil ? ' ' + esc(okUntil.slice(5, 7) + '.' + okUntil.slice(0, 4)) : '') + (miss ? ' · ' + miss + ' ' + plural(miss, 'документ', 'документи', 'документів') + ' не внесено' : '') + '</span>';
    return '<button type="button" class="pk-i' + (on ? ' on' : '') + (w && (w.lvl === 'x' || w.lvl === 'r') ? ' lv-' + w.lvl : '') + '" data-pko="' + esc(it.id) + '" aria-expanded="' + on + '"><span class="pk-who">' + who + '<span class="pk-sm">' + sub + '</span></span><span class="pk-sig">' + sigH + '</span><span class="pk-dt">' + (w && w.until ? esc(pkDs(w.until)) : '') + '</span><span class="pk-chev" aria-hidden="true">›</span></button>';
  }
  function pkPanel(it) {
    const ed = pk.can && pk.can.edit, docs = it.docs || [];
    let h = '<div class="pk-ph"><h2>' + (pkMode === 'drivers' ? esc(it.name) + (it.truck ? ' <span class="pk-sm">на ' + mPlate(it.truck, 'pl-s') + '</span>' : '') : pkKind === 'trailers' ? esc(it.plate || it.id) : mPlate(it.id) + ' ' + esc((it.drivers || []).join(', '))) + '</h2>' +
      ((pkKind !== 'trailers' || pkMode === 'drivers') && (pkMode === 'drivers' ? it.truck : it.id) ? '<button type="button" class="link small pk-onb" data-pkboard="' + esc(pkMode === 'drivers' ? it.truck : it.id) + '">' + esc(pkWhere(pkMode === 'drivers' ? it.truck : it.id) || 'на дошці') + ' ›</button>' : '') + '<button type="button" class="btn small" data-pkall>' + PK_CP + 'Копіювати всі дані</button>' + (pkWide() ? '<button type="button" class="bp-x" data-pkx aria-label="Закрити">' + svgI(BP_ICO.x) + '</button>' : '') + '</div>';
    if (pkMode === 'drivers') {
      if (!it.phone) h += '<p class="pk-tel pk-sm">Телефону немає в «Працівниках»</p>';
      if (it.phone) h += '<p class="pk-tel">' + (hPhone() ? '<a href="tel:' + esc(it.phone.replace(/[^\d+]/g, '')) + '">' + esc(it.phone) + '</a>' : '<button type="button" class="pk-num" data-pkcp="' + esc(it.phone) + '">' + esc(it.phone) + PK_CP + '</button>') + '</p>';
      if (!it.abroad && !it.eu) h += '<div class="pk-ab pk-ees"><div><b>EES · 90 з 180 дн</b> ' + pkChip(eesLv(it.ees) === 'ok' ? '' : eesLv(it.ees) === 'm' ? '' : eesLv(it.ees), eesTxt(it.ees)) +
        '<div class="pk-sm">офіційна перевірка ЄС; програма днів не рахує, поки не звірили розрахунок</div></div>' + (['адмін', 'керівник', 'логіст'].indexOf(me.role) >= 0 && !me.viewAs ? '<span class="pk-eesb"><button type="button" class="btn small" data-eesgo="' + esc(it.id) + '" data-eesn="' + esc(it.name) + '">Перевірити</button><button type="button" class="btn small" data-eesm="' + esc(it.id) + '" data-eesn="' + esc(it.name) + '">Вписати</button></span>' : '') + '</div>';
      else h += '<div class="pk-ab"><div><b>' + (it.eu ? 'Дні за кордоном не рахуємо' : it.abroad ? 'За кордоном ≈' + it.abroad.used + ' з 90 днів' : '—') + '</b>' + (it.abroad ? ' ' + (it.abroad.lvl ? pkChip(it.abroad.lvl, 'лишилось ' + pkDays(Math.max(it.abroad.left, 0))) : '<span class="pk-sm">лишилось ' + pkDays(it.abroad.left) + '</span>') : '') +
        '<div class="pk-sm">' + (it.eu ? 'має посвідку на проживання в ЄС' : 'орієнтовно, за рейсами водія за останні 180 днів') + '</div></div>' +
        (pk.can && pk.can.eu ? '<label class="ck"><input type="checkbox" data-pkeu' + (it.eu ? ' checked' : '') + '> посвідка ЄС</label>' : '') + '</div>';
    } else h += pkChars(it, ed);
    const tir = it.tir || [];
    if (tir.length) h += '<p class="pk-has">На руках: ' + tir.map(t => 'ТІР ' + esc(t.num) + (t.until ? ' до ' + esc(pkDs(t.until)) : '') + (t.lvl ? ' ' + pkChip(t.lvl, pkDays(Math.max(t.left, 0))) : '') + (pkMode === 'park' && /вод/i.test(t.where) ? ' · у водія ' + esc(t.workerName || '') : '')).join('; ') + ' <button type="button" class="link" data-pktirgo>Дозволи →</button></p>';
    const need = docs.filter(d => d.lvl).sort((a, b) => a.left - b.left), miss = docs.filter(d => d.missing), ok = docs.filter(d => !d.lvl && !d.missing);
    if (need.length) h += '<h3 class="pk-h3">Потрібна дія</h3>' + need.map(d => pkDocRow(it, d)).join('');
    // 08.12: кілька «Внести» підряд — перші два, решта за «ще N не внесено ›»
    const mShow = pkMiss || miss.length <= 3 ? miss : miss.slice(0, 2);
    if (miss.length) h += '<h3 class="pk-h3">Не внесено · ' + miss.length + '</h3>' + mShow.map(d => pkDocRow(it, d)).join('') + (mShow.length < miss.length ? '<button type="button" class="pk-more" data-pkmiss aria-expanded="false">▸ Ще ' + (miss.length - mShow.length) + ' ' + plural(miss.length - mShow.length, 'документ', 'документи', 'документів') + ' не внесено: ' + esc(miss.slice(mShow.length).map(d => d.type).join(', ')) + '</button>' : '');
    if (ok.length) h += '<button type="button" class="pk-more" data-pkmore aria-expanded="' + pkMore + '">' + (pkMore ? '▾' : '▸') + ' ' + (need.length || miss.length ? 'Ще ' : '') + ok.length + ' ' + plural(ok.length, 'документ', 'документи', 'документів') + ' у порядку</button>' + (pkMore ? ok.map(d => pkDocRow(it, d)).join('') : '');
    // v57.1 (власниця 30.11): «Водій на авто» — історією тут, а не окремою вкладкою
    const hs = (it.hist || []).filter(e => pkKind !== 'trailers' || pkMode === 'drivers');
    if (hs.length) h += '<details class="pk-hist"><summary>' + (pkMode === 'drivers' ? 'На яких машинах' : 'Хто їздив') + ' · ' + hs.length + '</summary><ul>' + hs.map(e => '<li>' + (pkMode === 'drivers' ? mPlate(e.truck) : '<b>' + esc(e.name) + '</b>') + ' <span class="pk-sm">' + (e.from ? 'з ' + esc(pkDs(e.from)) : '') + (e.to ? ' по ' + esc(pkDs(e.to)) : ' — досі') + '</span></li>').join('') + '</ul></details>';
    return h;
  }
  function pkChars(it, ed) {
    const truck = pkKind !== 'trailers';
    const F = truck ? [['Марка і модель', 'Марка', it.model], ['Рік', 'Рік', it.year], ['VIN', 'VIN', it.vin], ['Екоклас', 'Екоклас', it.eco]]
      : [['Тип', 'Тип', it.type], ['Довжина, м', 'Довжина, м', it.len], ['Ширина, м', 'Ширина, м', it.wid], ['Висота, м', 'Висота, м', it.hgt], ['Вантажопідйомність, т', 'Вантажопідйомність, т', it.cap], ['Об\'єм, м³', 'Об\'єм, м³', it.vol], ['Палети', 'Палети', it.pal]];
    if (pkChar && ed) return '<div class="pk-f" data-pksheet="' + (truck ? 'Авто' : 'Причепи') + '">' + F.map(f => '<label>' + esc(f[1]) + '<input data-pkfield="' + esc(f[0]) + '" value="' + esc(f[2] || '') + '"></label>').join('') +
      (truck ? '' : '<label class="ck"><input type="checkbox" data-pkfield="Мега"' + (it.mega ? ' checked' : '') + '> мега</label>') + '<button type="button" class="link" data-pkchar>Готово</button><span class="pk-sm">зберігається саме</span></div>';
    const dl = F.filter(f => f[2]).map(f => '<dt>' + esc(f[1]) + '</dt><dd>' + (f[0] === 'VIN' ? '<button type="button" class="pk-num" data-pkcp="' + esc(f[2]) + '">' + esc(f[2]) + PK_CP + '</button>' : esc(f[2])) + '</dd>').join('') + (!truck && it.mega ? '<dt>Мега</dt><dd>так</dd>' : '');
    return (dl ? '<dl class="pk-dl">' + dl + '</dl>' : '<p class="pk-sm">Характеристики ще не внесено.</p>') + (truck && it.plate ? '<p class="pk-sm">Держномер ' + esc(it.plate) + '</p>' : '') + (ed ? '<button type="button" class="link pk-chl" data-pkchar>' + (dl ? 'Змінити характеристики' : 'Внести характеристики') + '</button>' : '');
  }
  const pkDocTxt = (it, d) => pkLabel(it) + ' · ' + d.type + (d.num ? ': № ' + d.num : '') + (d.until ? ', діє до ' + pkD(d.until) : '');
  function pkDocRow(it, d) {
    const ed = pk.can && pk.can.edit && !d.pass, i = it.docs.indexOf(d), key = it.id + '|' + i;
    const shown = d.pass && d.num && d.num.length > 4 ? '•••' + d.num.slice(-3) : d.num;
    const term = d.missing ? '<span class="pk-c pk-m">не внесено</span>' : d.until ? (d.lvl ? pkChip(d.lvl, 'до ' + pkDs(d.until) + ' · ' + pkWhen(d)) : '<span class="pk-sm">до ' + esc(pkD(d.until)) + '</span>') : '<span class="pk-sm">без терміну</span>';
    let h = '<div class="pk-d"><span class="pk-dn">' + esc(d.type) + '</span><span>' + (d.missing ? '' : '<button type="button" class="pk-num" data-pkcd="' + i + '" title="Копіювати назву, номер і термін">' + (shown ? esc(shown) : '<span class="pk-sm">без номера</span>') + PK_CP + '</button>') + '</span>' + term +
      '<span class="pk-act">' + (d.file ? '<button type="button" class="btn small" data-pkfile="' + esc(d.id) + '" data-pkn="' + esc(pkLabel(it) + ' · ' + d.type) + '">Файл</button>' : '') +
      (ed ? '<button type="button" class="btn small" data-pked="' + i + '">' + (d.missing ? 'Внести' : 'Оновити') + '</button>' : d.pass ? '<span class="pk-sm" title="Паспорт змінюється в діалозі єЧерги">через єЧергу</span>' : '') + '</span></div>';
    if (pkEd === key) h += '<div class="pk-ed"><label>Номер<input id="pkEdNum" value="' + esc(d.num || '') + '"></label><label>Діє до<input type="date" id="pkEdUntil" value="' + esc(d.until || '') + '"></label>' +
      '<label>Файл (фото або PDF)<input type="file" id="pkEdFile" accept="image/*,application/pdf"></label><button type="button" class="primary small" data-pkdsave="' + i + '">Зберегти</button><button type="button" class="link" data-pkdx>Скасувати</button></div>';
    return h;
  }
  function pkTirRow(t) {
    const ed = pk.can && pk.can.edit, drv = /вод/i.test(t.where);
    const who = drv ? 'у водія ' + (t.workerName || '—') + (t.truck ? ' · ' + t.truck : '') : 'у машині' + (t.truck ? ' ' + t.truck : '');
    return '<div class="pk-t"><span class="pk-who"><b>ТІР ' + esc(t.num) + '</b><span class="pk-sm">карнет</span></span><span>' + (t.used ? esc(t.used) : '<span class="pk-sm">—</span>') + '</span>' +
      '<span>' + (t.until ? (t.lvl ? pkChip(t.lvl, 'до ' + pkDs(t.until) + ' · ' + pkWhen(t)) : '<span class="pk-sm">до ' + esc(pkD(t.until)) + '</span>') : '<span class="pk-sm">без терміну</span>') + '</span>' +
      (ed ? '<span></span>' : '<span>' + esc(who) + '</span>') + '<span class="pk-act">' + (ed ? '<select data-pktir="' + esc(t.num) + '" aria-label="Де карнет ' + esc(t.num) + '"><option value="у машині"' + (drv ? '' : ' selected') + '>у машині</option>' + pk.drivers.map(w => '<option value="' + esc(w.id) + '"' + (drv && t.worker === w.id ? ' selected' : '') + '>у водія ' + esc(w.name) + '</option>').join('') + '</select>' : '') + '</span></div>';
  }
  const pkFind = id => pkList().find(x => pkIdOf(x) === id);
  const pkB64 = file => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = () => no(new Error('Не вдалося прочитати файл')); r.readAsDataURL(file); });
  const pkCopy = (txt, what) => (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject(new Error('Копіювання недоступне на цьому пристрої'))).then(() => toast('✔ Скопійовано' + (what ? ': ' + esc(what) : '')), er => toast(esc(er.message), 'err'));
  async function pkSaveRow(sheet, row, msg) {
    busy(true); try { await api('save', { sheet, row }); toast(msg || '✔ Збережено'); await pkLoad(true); } catch (e) { toast(esc(errT(e)), 'err'); } finally { busy(false); }
  }
  async function pkDocSave(it, d) {
    const num = $('pkEdNum').value.trim(), until = $('pkEdUntil').value, file = $('pkEdFile').files[0];
    if (file && file.size > 10 * 1024 * 1024) return toast('Файл завеликий — до 10 МБ', 'err');
    if (d.missing && !num && !until && !file) return toast('Внесіть номер, дату або файл', 'err');
    busy(true);
    try {
      let id = d.id;
      if (!id || num !== (d.num || '') || until !== (d.until || '')) {
        const row = { 'Номер': num, 'Діє до': until };
        if (id) row['Документ ID'] = id; else { row['Чий'] = pkWho(it); row['Тип'] = d.type; }
        const r = await api('save', { sheet: 'Терміни документів', row }); id = (r.row && r.row['Документ ID']) || id;
      }
      if (file) await api('park.file.add', { docId: id, name: file.name, mime: file.type || 'application/octet-stream', data: await pkB64(file) });
      pkEd = ''; toast('✔ ' + esc(d.type) + ' збережено'); await pkLoad(true);
    } catch (e) { toast(esc(errT(e)), 'err'); } finally { busy(false); }
  }
  async function pkFile(id, label) {
    try {
      let f = pkFiles[id];
      if (!f) {
        busy(true); let r; try { r = await api('park.file', { docId: id }); } finally { busy(false); }
        if (r.url) { window.open(r.url, '_blank', 'noopener'); return; }
        const bin = atob(r.data), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
        f = pkFiles[id] = new File([u], r.name || label, { type: r.mime || 'application/octet-stream' });
      }
      if (hPhone() && navigator.canShare && navigator.canShare({ files: [f] })) {
        try { await navigator.share({ files: [f], title: label }); } catch (e) { if (e.name === 'NotAllowedError') toast('Файл готовий — натисніть «Файл» ще раз, щоб надіслати'); else if (e.name !== 'AbortError') throw e; }
        return;
      }
      const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 5000);
    } catch (e) { toast(esc(errT(e)), 'err'); }
  }
  $('park').addEventListener('click', e => {
    { const g = e.target.closest('[data-eesgo]'); if (g) { e.stopPropagation(); return eesCheck(g.dataset.eesgo, g.dataset.eesn); } const m = e.target.closest('[data-eesm]'); if (m) { e.stopPropagation(); return eesManual(m.dataset.eesm, m.dataset.eesn); } }
    const t = e.target.closest('[data-pkk],[data-pko],[data-pkx],[data-pkback],[data-pkre],[data-pkall],[data-pkcp],[data-pkcd],[data-pkfile],[data-pked],[data-pkdx],[data-pkdsave],[data-pkeu],[data-pkchar],[data-pkmore],[data-pktirgo],[data-pkemp],[data-pkmiss],[data-pkboard]'); if (!t) return;
    const d = t.dataset, it = pkOpen && pk ? pkFind(pkOpen) : null;
    if (d.pkk) { pkKind = d.pkk; pkOpen = ''; pkDraw._closed = false; pkEd = ''; pkChar = false; pkMore = false; pkDraw(); }
    else if (d.pko) { pkOpen = d.pko; pkEd = ''; pkChar = false; pkMore = false; pkMiss = false; pkDraw(); if (!pkWide()) window.scrollTo(0, 0); }
    else if ('pkx' in d || 'pkback' in d) { const was = pkOpen; pkDraw._closed = true; pkOpen = ''; pkEd = ''; pkChar = false; pkDraw(); const r = $('pkList').querySelector('[data-pko="' + was + '"]'); if (r) r.focus(); }
    else if ('pkre' in d) openPark(pkMode, true);
    else if ('pkchar' in d) { pkChar = !pkChar; pkDraw(); }
    else if ('pkmore' in d) { pkMore = !pkMore; pkDraw(); }
    else if ('pkemp' in d) { pkEmpty = !pkEmpty; pkDraw(); }
    else if (d.pkboard) { const id = d.pkboard; bFilter = 'all'; store.set('bFilter', 'all'); if ($('bSearch')) $('bSearch').value = ''; navMark('board'); openBoard().then(() => { const x = board && board.trucks.find(y => String(y.id) === String(id)); if (x) bPanelOpen(x, null); }); }
    else if ('pkmiss' in d) { pkMiss = true; pkDraw(); }
    else if ('pktirgo' in d) { pkMode = 'park'; SCR_NAV.park = 'park'; pkKind = 'tir'; pkOpen = ''; if ($('park').hidden) show('park'); $('pkH').textContent = 'Парк'; navMark('park'); pkDraw(); }
    else if (d.pkcp) pkCopy(d.pkcp, d.pkcp);
    else if (d.pkcd && it) { const x = it.docs[+d.pkcd]; pkCopy(pkDocTxt(it, x), x.type); }
    else if ('pkall' in d && it) {
      const lines = [pkMode === 'drivers' ? it.name + (it.truck ? ' (на ' + it.truck + ')' : '') : pkKind === 'trailers' ? 'Причіп ' + (it.plate || it.id) + (pkDims(it) ? ', ' + pkDims(it) : '') : 'Тягач ' + it.id + (it.plate ? ' (' + it.plate + ')' : '') + (it.model ? ', ' + it.model : '') + (it.year ? ' ' + it.year : '') + (it.vin ? ', VIN ' + it.vin : '')]
        .concat((it.docs || []).filter(x => !x.missing).map(x => x.type + (x.num ? ': № ' + x.num : '') + (x.until ? ', діє до ' + pkD(x.until) : '')));
      pkCopy(lines.join('\n'), 'усі дані ' + pkLabel(it));
    }
    else if (d.pkfile) pkFile(d.pkfile, d.pkn || 'документ');
    else if (d.pked && it) { pkEd = it.id + '|' + d.pked; pkDraw(); const n = $('pkEdNum'); if (n) n.focus(); }
    else if ('pkdx' in d) { pkEd = ''; pkDraw(); }
    else if (d.pkdsave && it) pkDocSave(it, it.docs[+d.pkdsave]);
    else if ('pkeu' in d && it) pkSaveRow('Працівники', { 'Працівник ID': it.id, 'Посвідка ЄС': t.checked }, t.checked ? '✔ ' + esc(it.name) + ': дні за кордоном не рахуємо' : '✔ ' + esc(it.name) + ': дні за кордоном рахуємо');
  });
  $('park').addEventListener('change', e => {
    const s = e.target.closest('[data-pktir]'), f = e.target.closest('[data-pkfield]');
    if (s && pk) { const inCar = s.value === 'у машині';
      pkSaveRow('ТІР карнети', { 'Карнет': s.dataset.pktir, 'Де': inCar ? 'у машині' : 'у водія', 'Водій ID': inCar ? '' : s.value }, '✔ ТІР ' + esc(s.dataset.pktir) + ': ' + (inCar ? 'у машині' : 'у водія')); }
    else if (f && pk && pkOpen) {   // принцип 14: збереження автоматичне — кожне поле окремо
      const it = pkFind(pkOpen), sheet = f.closest('[data-pksheet]').dataset.pksheet, row = { [sheet === 'Авто' ? 'Авто ID' : 'Причіп ID']: it.id, [f.dataset.pkfield]: f.type === 'checkbox' ? f.checked : f.value.trim() };
      busy(true); api('save', { sheet, row }).then(() => { toast('✔ ' + esc(f.dataset.pkfield) + ' збережено'); return pkLoad(true); }).catch(er => toast(esc(er.message), 'err')).finally(() => busy(false));
    }
  });
  $('pkSearch').addEventListener('input', () => pk && pkDraw());
  window.addEventListener('resize', () => { if (pk && pkOpen && !$('park').hidden) { const w = pkWide(); if (w !== pkDraw._w) { pkDraw._w = w; pkDraw(); } } });
  /* ── v57.1 · «Документи»: машини / водії — матриця «рядок = машина, колонка = документ, у клітинці — дійсний до» (як «зелена карта»), ТІР карнети — список.
       Кольори термінів — рішення 30.11: ≤30 бурштиновий, ≤15 майже червоний, прострочено — яскраво-червоний (45 прибрано). Дані — та сама дія 'park'. ── */
  let d2K = store.get('d2K') || 'trucks', d2Empty = false;   // 08.12: розгорнуто «ще N без даних»
  const D2_T = ['Зелена картка', 'Автоцивілка', 'Техогляд', 'Білий сертифікат', 'Митне свідоцтво', 'Легалізація тахографа', 'CMR-страхування', 'Ліцензійна картка', 'Техпаспорт'];
  const D2_P = ['Техогляд', 'Страхування', 'Техпаспорт'];   // 07.12: причепи — ті самі очікувані документи, що в «Парку» (PARK.TRAILER на сервері)
  const D2_W = ['Закордонний паспорт', 'Посвідчення водія', 'Код 95', 'Свідоцтво АДР', 'Страхування (закордон)'];
  const D2_SH = { 'Зелена картка': 'Зелена картка', 'Білий сертифікат': 'Білий сертифікат', 'Митне свідоцтво': 'Митне свід.', 'Легалізація тахографа': 'Тахограф', 'CMR-страхування': 'CMR-страх.', 'Закордонний паспорт': 'Закордонний паспорт', 'Посвідчення водія': 'Посвідчення', 'Свідоцтво АДР': 'АДР', 'Страхування (закордон)': 'Страх. закордон' };
  const d2Lv = d => d.missing ? 'm' : d.odd ? 'a' : d.left < 0 ? 'x' : d.left <= 15 ? 'r' : d.left <= 30 ? 'a' : 'ok';   // власниця 30.11: коридор 30 днів, 45 прибрано
  const d2Rank = l => ({ x: 0, r: 1, a: 2, y: 3, ok: 5, m: 6 })[l];
  /* v57.1 · EES (рішення 30.11): «Перевірити в EES» — дані для розширення в буфер (як для єЧерги) і відкрити офіційний інструмент; результат — від розширення або вручну. */
  const eesTxt = e => !e ? 'не перевірено' : (e.res === 'not OK' ? 'not OK' : 'OK' + (e.left != null ? ' · ' + e.left + ' дн' : '')) + ' · ' + dd(e.at);
  const eesLv = e => !e ? 'm' : e.lvl || (e.stale ? 'm' : 'ok');
  async function eesCheck(workerId, name, trip) {
    const t = trip || {}, intl = t.dir && t.dir.v, cc = (t.toCc || t.cc || 'PL');
    busy(true); let r = null; try { r = await api('ees.prep', { workerId, entry: t.load || '', exit: t.unload || '', cc }); } catch (e) { toast(esc(errT(e)), 'err'); } finally { busy(false); }
    if (!r) return; if (r.none) return toast(esc(r.hint), 'err');
    const ok = await copyTxt(JSON.stringify({ lcorp: 'ees-fill', v: 1, at: new Date().toISOString(), fill: r.fill }));
    window.open(r.url, '_blank', 'noopener');
    toast((ok ? 'Дані водія ' + esc(name || '') + ' скопійовано. ' : '') + 'На сторінці EES: плашка «Заповнити з Л-КОРП» → Ctrl+V → «я не робот» → Submit. Результат розширення запише саме.<br><b>У буфері — паспорт водія.</b> Після вставки скопіюйте щось інше.');
  }
  async function eesManual(workerId, name) {
    const v = await askForm('Результат EES · ' + (name || workerId), [{ id: 'result', label: 'Результат: OK або not OK', value: 'OK', req: true }, { id: 'left', label: 'Лишилось днів (з відповіді EES)', type: 'number', ph: 'напр. 47' }], 'Зберегти', 'Як показав інструмент EES «Check how long you can stay».');
    if (!v) return; busy(true); try { await api('ees.save', { workerId, result: v.result, left: v.left }); toast('Збережено.'); pk = null; openDocs2(true); } catch (e) { toast(esc(errT(e)), 'err'); } finally { busy(false); }
  }
  async function openDocs2(force) {
    show('docs2'); d2Draw(); if (!pk || force || Date.now() - (pk._at || 0) > 120000) { try { const r = pkNorm(await api('park', force ? { force: true } : {})); r._at = Date.now(); pk = r; navBadges(); } catch (e) { $('d2Body').innerHTML = errBox(e); return; } d2Draw(); }
  }
  function d2Draw() {
    if ($('docs2').hidden) return;
    if (!pk) { $('d2Body').innerHTML = hSk(6); return; }
    const q = $('d2Search').value.trim().toLowerCase(), K = { trucks: 'Машини', trailers: 'Причепи', drivers: 'Водії', tir: 'ТІР карнети' };
    const T = pk.trucks.filter(t => t.active), P = (pk.trailers || []).filter(t => t.active), W = pk.drivers, TIR = pk.tir || [];
    const cnt = (list, f) => list.reduce((a, x) => a + (x.docs || []).filter(d => !d.missing && f(d2Lv(d))).length, 0);
    $('d2Seg').innerHTML = Object.keys(K).map(k => { const n = k === 'tir' ? TIR.length : k === 'trucks' ? T.length : k === 'trailers' ? P.length : W.length, bad = k === 'tir' ? TIR.filter(t => t.left <= 15).length : cnt(k === 'trucks' ? T : k === 'trailers' ? P : W, l => l === 'x');   // 01.12: лише прострочені — те саме число, що в підрядку й у меню
      return '<button type="button" data-d2k="' + k + '" aria-pressed="' + (d2K === k) + '">' + K[k] + ' <small>' + n + '</small>' + (bad ? ' <i class="d2-n">' + bad + '</i>' : '') + '</button>'; }).join('');
    const L = d2K === 'drivers' ? W : d2K === 'trailers' ? P : T;
    const SD = pk.docs && pk.docs.overBy ? pk.docs : null;   // правило 1 (08.12): число з сервера (docSummary_) — те саме, що в меню й на головних
    const xT = SD ? SD.overBy.truck : cnt(T, l => l === 'x'), xP = SD ? SD.overBy.trailer : cnt(P, l => l === 'x'), xW = SD ? SD.overBy.driver : cnt(W, l => l === 'x'), xAll = SD ? SD.over : xT + xP + xW;
    $('d2Sub').textContent = xAll ? 'прострочено документів: ' + xAll + ' · машини ' + xT + (P.length ? ' · причепи ' + xP : '') + ' · водії ' + xW : 'прострочених документів немає';
    $('d2Sub').title = 'У клітинці — «дійсний до»; те, що спливає, — угорі';
    if (d2K !== 'tir') {
      const all = L.flatMap(x => (x.docs || []).filter(d => !d.missing)), c = l => all.filter(d => !d.odd && d2Lv(d) === l).length;
      $('d2Sum').innerHTML = [['x', ['прострочено', 'прострочено', 'прострочено']], ['r', ['спливає до 15 дн', 'спливають до 15 дн', 'спливають до 15 дн']], ['a', ['спливає за 16–30 дн', 'спливають за 16–30 дн', 'спливають за 16–30 дн']]].map(z => '<span class="d2c ' + z[0] + '"><b>' + c(z[0]) + '</b><span>&nbsp;' + plural(c(z[0]), 'документ', 'документи', 'документів') + ' ' + plural(c(z[0]), z[1][0], z[1][1], z[1][2]) + (d2K === 'drivers' ? ' у водіїв' : d2K === 'trailers' ? ' у причепів' : ' у машин') + '</span></span>').join('') + (all.some(d => d.odd) ? '<span class="d2c a"><b>' + all.filter(d => d.odd).length + '</b> з датою понад рік тому — перевірте</span>' : '') + '';
      const cols = d2K === 'drivers' ? D2_W : d2K === 'trailers' ? D2_P : D2_T, has = new Set(L.flatMap(x => (x.docs || []).filter(d => !d.missing).map(d => d.type))), C = cols.filter(t => has.has(t)), none = cols.filter(t => !has.has(t));   // колонки, де ще нічого не внесено, — не займають місце, а згадуються рядком
      const rows = L.filter(x => !q || [x.id, x.name, x.plate, x.truck, ...(x.drivers || []), ...(x.docs || []).map(d => d.type)].join(' ').toLowerCase().indexOf(q) >= 0)
        .map(x => { const ds = (x.docs || []).filter(d => !d.missing); return { x, w: Math.min(9, ...ds.map(d => d2Rank(d2Lv(d)))), m: Math.min(9999, ...ds.map(d => d.left)) }; }).sort((a, b) => (a.w <= 3 || b.w <= 3 ? a.m - b.m : 0) || a.w - b.w || String(a.x.id).localeCompare(String(b.x.id)));
      const cell = (x, t) => { const d = (x.docs || []).find(y => y.type === t); if (!d) return '<span class="d2x na" title="' + esc(t) + ' — не ведемо для цього"></span>'; const l = d2Lv(d);
        return '<span class="d2x ' + l + '" data-t="' + esc(D2_SH[t] || t) + '" title="' + esc(t + (d.missing ? ' — не внесено' : ' — до ' + dd(d.until) + '.' + String(d.until).slice(2, 4) + (d.left < 0 ? ', прострочено ' + (-d.left) + ' дн' : ', ' + d.left + ' дн'))) + '">' + (d.missing ? '<i>не внесено</i>' : dd(d.until) + '.' + String(d.until).slice(2, 4) + (l !== 'ok' ? '<em>' + (d.odd ? 'перевірте дату' : d.left < 0 ? 'прострочено' : d.left === 0 ? 'сьогодні' : d.left + ' дн') + '</em>' : '')) + '</span>'; };
      // 08.12 (крок 2 вкладок): рядки, де все «не внесено», — одним рядком «ще N без даних ›», що розгортається (під час пошуку — усі)
      const emp = q ? [] : rows.filter(o => !(o.x.docs || []).some(d => !d.missing));
      const vis = emp.length && !d2Empty ? rows.filter(o => emp.indexOf(o) < 0) : rows;
      const empW = d2K === 'drivers' ? ['водій', 'водії', 'водіїв'] : d2K === 'trailers' ? ['причіп', 'причепи', 'причепів'] : ['машина', 'машини', 'машин'];
      const empH = emp.length ? '<button type="button" class="d2-emp" data-d2emp aria-expanded="' + d2Empty + '">' + (d2Empty ? 'згорнути ' + emp.length + ' без даних ⌃' : 'ще ' + emp.length + ' ' + plural(emp.length, empW[0], empW[1], empW[2]) + ' без даних ›') +
        (d2Empty ? '' : '<small>' + esc(emp.map(o => d2K === 'drivers' ? o.x.name : d2K === 'trailers' ? o.x.plate || o.x.id : o.x.id).join(', ')) + '</small>') + '</button>' : '';
      const AB = d2K === 'drivers' && L.some(x => x.abroad || x.eu), EE = d2K === 'drivers';   // EES — завжди для водіїв   // дні за кордоном — лише коли сервер їх рахує (зараз вимкнено до перевірки)
      $('d2Body').innerHTML = '<div class="d2-mx" style="--n:' + C.length + ';--extra:' + ((AB ? 1 : 0) + (EE ? 1 : 0)) + '"><div class="d2-r d2-h"><span>' + (d2K === 'drivers' ? 'Водій' : d2K === 'trailers' ? 'Причіп' : 'Машина') + '</span>' + C.map(t => '<span title="' + esc(t) + '">' + esc(D2_SH[t] || t) + '</span>').join('') + (AB ? '<span>За кордоном</span>' : '') + (EE ? '<span title="Дні в ЄС за офіційним інструментом EES">Дні в ЄС (EES)</span>' : '') + '</div>' +
        vis.map(o => { const x = o.x; return '<button type="button" class="d2-r" data-d2o="' + esc(x.id) + '"><span class="d2-who">' + (d2K === 'drivers' ? '<b>' + esc(x.name) + '</b><small>' + (x.truck ? mPlate(x.truck, 'pl-s') : 'без машини') + '</small>' : d2K === 'trailers' ? '<b>' + esc(x.plate || x.id) + '</b><small>' + esc([x.type, x.mega ? 'мега' : ''].filter(Boolean).join(', ')) + '</small>' : mPlate(x.id) + '<small>' + esc((x.drivers || []).join(', ') || x.plate || '') + '</small>') + '</span>' +
          C.map(t => cell(x, t)).join('') + ((n, mi) => n || mi.length ? '<span class="d2-okn">' + [n ? (n === C.length ? 'усі ' + n + ' документів у порядку' : 'ще ' + n + ' у порядку') : '', mi.length ? 'не внесено: ' + mi.map(t => D2_SH[t] || t).join(', ') : ''].filter(Boolean).join(' · ') + '</span>' : '')(C.filter(t => { const d = (x.docs || []).find(y => y.type === t); return d && d2Lv(d) === 'ok'; }).length, C.filter(t => { const d = (x.docs || []).find(y => y.type === t); return d && d.missing; })) + (AB ? '<span class="d2x ' + (x.eu ? 'ok' : x.abroad ? ({ x: 'x', r: 'r', a: 'a', y: 'y' })[x.abroad.lvl] || 'ok' : 'na') + '">' + (x.eu ? 'посвідка ЄС' : x.abroad ? x.abroad.used + ' з 90' + (x.abroad.left < 0 ? '<em>перевищено</em>' : x.abroad.left <= 15 ? '<em>лишилось ' + x.abroad.left + '</em>' : '') : '—') + '</span>' : '') + (EE ? '<span class="d2x ' + eesLv(x.ees) + ' d2-ees" data-t="Дні в ЄС (EES)">' + esc(eesTxt(x.ees)) + (x.ees && x.ees.stale ? '<em>давно</em>' : '') + '<i class="d2-eb"><b data-eesgo="' + esc(x.id) + '" data-eesn="' + esc(x.name) + '" role="button" tabindex="0">перевірити</b> · <b data-eesm="' + esc(x.id) + '" data-eesn="' + esc(x.name) + '" role="button" tabindex="0">вписати</b></i></span>' : '') + '</button>'; }).join('') + '</div>' + empH + (none.length ? '<details class="muted small cfoot d2-none"><summary>Ще не внесено ні для кого: ' + none.length + ' ' + plural(none.length, 'документ', 'документи', 'документів') + '</summary>' + esc(none.join(', ')) + ' — колонка з’явиться, щойно внесете перший документ (у картці машини чи водія).</details>' : '');
    } else {
      $('d2Sum').innerHTML = '<span class="d2c ok"><b>' + TIR.filter(t => t.truck && !/вод/i.test(t.where)).length + '</b> у машинах</span><span class="d2c y"><b>' + TIR.filter(t => /вод/i.test(t.where)).length + '</b> у водіїв</span><span class="d2c m"><b>' + TIR.filter(t => !t.truck && !/вод/i.test(t.where)).length + '</b> вільні (в офісі)</span>' +
        (TIR.some(t => t.left <= 30) ? '<span class="d2c r"><b>' + TIR.filter(t => t.left <= 30).length + '</b> спливають ≤ 30 дн</span>' : '');
      const rows = TIR.filter(t => !q || [t.num, t.truck, t.workerName, t.where, t.used].join(' ').toLowerCase().indexOf(q) >= 0).slice().sort((a, b) => (a.truck ? 0 : 1) - (b.truck ? 0 : 1) || String(a.truck).localeCompare(String(b.truck)) || a.left - b.left);
      $('d2Body').innerHTML = '<div class="d2-tir"><div class="d2-t d2-h"><span>Карнет</span><span>Діє до</span><span>Де зараз</span><span>Використано</span><span></span></div>' + rows.map(t => '<div class="d2-t"><span><b class="tnum">' + esc(t.num) + '</b></span><span class="d2x ' + d2Lv(t) + '">' + dd(t.until) + '<small>.' + String(t.until).slice(2, 4) + '</small>' + (d2Lv(t) !== 'ok' ? '<em>' + t.left + ' дн</em>' : '') + '</span>' +
        '<span>' + (/вод/i.test(t.where) ? 'у водія <b>' + esc(t.workerName || '—') + '</b>' : t.truck ? 'у машині ' + mPlate(t.truck) : '<span class="muted">в офісі — вільний</span>') + '</span><span>' + esc(t.used || '—') + '</span><span>' + (t.truck ? '<button type="button" class="btn small" data-d2o="' + esc(t.truck) + '" data-d2tir="1">Машина</button>' : '') + '</span></div>').join('') + '</div>';
    }
  }
  $('d2Seg') && $('d2Seg').addEventListener('click', e => { const b = e.target.closest('[data-d2k]'); if (b) { d2K = b.dataset.d2k; store.set('d2K', d2K); d2Draw(); } });
  $('d2Search') && $('d2Search').addEventListener('input', d2Draw);
  $('d2Body') && $('d2Body').addEventListener('click', e => { if (e.target.closest('[data-d2emp]')) { d2Empty = !d2Empty; d2Draw(); return; } const g = e.target.closest('[data-eesgo]'); if (g) { e.stopPropagation(); return eesCheck(g.dataset.eesgo, g.dataset.eesn); } const m = e.target.closest('[data-eesm]'); if (m) { e.stopPropagation(); return eesManual(m.dataset.eesm, m.dataset.eesn); } const b = e.target.closest('[data-d2o]'); if (!b) return; const id = b.dataset.d2o; if (d2K === 'trailers' && !b.dataset.d2tir) pkKind = 'trailers'; else if (d2K !== 'drivers') pkKind = 'trucks'; openPark(d2K === 'drivers' ? 'drivers' : 'park').then(() => { pkOpen = id; pkDraw(); }); });
  async function openDocs(force) {
    show('docs'); if (!docs || force) $('dList').innerHTML = '<p class="muted">Завантажую…</p>';
    const can = new Set(sheets.map(s => s.name));
    const ask = sheet => can.has(sheet) ? api('list', { sheet }).then(o => o.rows).catch(() => []) : Promise.resolve([]);
    try {
      const [dd_, tir, trucks, onTruck, workers] = await Promise.all([ask('Терміни документів'), ask('ТІР карнети'), ask('Авто'), ask('Водій на авто'), ask('Працівники')]);
      const today = new Date(new Date().toDateString());
      const W = {}; workers.forEach(w => W[w['Працівник ID']] = w);
      const nowTruck = {}; onTruck.filter(o => (!o['З'] || new Date(o['З']) <= today) && (!o['По'] || new Date(o['По']) >= today)).forEach(o => nowTruck[o['Працівник ID']] = o['Авто ID']);
      const truckIds = trucks.filter(a => a['Активне'] !== false).map(a => String(a['Авто ID']));
      const items = [];
      dd_.forEach(d => {
        if (!d['Діє до']) return;
        const who = String(d['Чий'] || ''), until = new Date(String(d['Діє до']).slice(0, 10) + 'T00:00:00');
        const wm = who.match(/\bD\d+\b/), tm = who.match(/\d{4}/);
        let kind, owner, truck = '';
        if (wm) { const w = W[wm[0]]; if (w && w['Працює'] === false) return; kind = 'driver'; owner = (w ? w['Прізвище'] : who.replace(/^Працівник\s*/, '')); truck = nowTruck[wm[0]] || ''; }
        else { kind = 'truck'; truck = tm ? tm[0] : ''; owner = truck || who.replace(/^Авто\s*/, ''); if (truck && truckIds.length && truckIds.indexOf(truck) < 0) return; }
        items.push({ kind, owner, truck, type: String(d['Тип'] || 'документ'), num: d['Номер'] || '', until, left: Math.round((until - today) / 864e5) });
      });
      tir.forEach(t => {
        if (/здан/i.test(String(t['Статус'] || '') + String(t['Використано'] || '')) || !t['Діє до']) return;
        const until = new Date(String(t['Діє до']).slice(0, 10) + 'T00:00:00');
        items.push({ kind: 'tir', owner: String(t['Авто ID'] || '—'), truck: String(t['Авто ID'] || ''), type: 'ТІР карнет', num: t['Карнет'] || '', until, left: Math.round((until - today) / 864e5) });
      });
      docs = items.sort((a, b) => a.left - b.left);
      renderDocs();
    } catch (e) { $('dList').innerHTML = errBox(e); }
  }
  function renderDocs() {
    const q = $('dSearch').value.trim().toLowerCase();
    const K = { all: 'Усі', truck: 'Машини', driver: 'Водії', tir: 'ТІР' }, Hz = { '30': '≤ 30 днів', '90': '≤ 90 днів', 'all': 'усі терміни' };
    const inH = x => dHorizon === 'all' || x.left <= +dHorizon;
    $('dChips').innerHTML = '';
    const chip = (label, n, on, fn) => { const c = document.createElement('button'); c.className = 'chip'; c.setAttribute('aria-pressed', String(on)); c.innerHTML = esc(label) + (n != null ? ' <small>' + n + '</small>' : ''); c.onclick = fn; $('dChips').appendChild(c); };
    Object.keys(K).forEach(k => chip(K[k], docs.filter(x => (k === 'all' || x.kind === k) && inH(x)).length, dKind === k, () => { dKind = k; store.set('dKind', k); renderDocs(); }));
    Object.keys(Hz).forEach(h => chip(Hz[h], null, dHorizon === h, () => { dHorizon = h; store.set('dHorizon', h); renderDocs(); }));
    const list = docs.filter(x => (dKind === 'all' || x.kind === dKind) && inH(x) && (!q || [x.owner, x.truck, x.type, x.num].join(' ').toLowerCase().includes(q)));
    const over = docs.filter(x => x.left < 0).length, soon = docs.filter(x => x.left >= 0 && x.left <= 7).length;
    $('dSub').textContent = 'Прострочено: ' + over + ' · спливає за 7 днів: ' + soon;
    const groups = [['Прострочено', x => x.left < 0, 'bad'], ['Сьогодні – 7 днів', x => x.left >= 0 && x.left <= 7, 'warn'], ['8 – 30 днів', x => x.left > 7 && x.left <= 30, ''], ['31 – 90 днів', x => x.left > 30 && x.left <= 90, ''], ['Пізніше', x => x.left > 90, '']];
    const icon = { truck: '🚛', driver: '👤', tir: '🛃' };
    let h = '';
    groups.forEach(([title, f, cls]) => {
      const g = list.filter(f); if (!g.length) return;
      h += '<section class="card dgroup ' + cls + '"><h2>' + esc(title) + ' <span class="count">' + g.length + '</span></h2>' + g.map(x =>
        '<div class="drow"><span class="dico">' + icon[x.kind] + '</span><div class="dmain"><b>' + esc(x.type) + '</b>' + (x.num ? ' <span class="muted small">' + esc(x.num) + '</span>' : '') +
        '<div class="muted small">' + (x.kind === 'driver' ? esc(x.owner) + (x.truck ? ' · зараз на ' + esc(x.truck) : '') : 'авто ' + esc(x.owner)) + '</div></div>' +
        '<div class="dwhen"><b>' + x.until.toLocaleDateString('uk-UA') + '</b><span class="pill ' + (x.left < 0 ? 'st-bad' : x.left <= 7 ? 'st-idle' : x.left <= 30 ? 'st-trip' : 'st-none') + '">' +
        (x.left < 0 ? 'прострочено ' + (-x.left) + ' дн' : x.left === 0 ? 'сьогодні' : 'через ' + x.left + ' дн') + '</span></div></div>').join('') + '</section>';
    });
    $('dList').innerHTML = h || '<p class="muted">Нічого не знайдено.</p>';
  }

  /* ── Боржники (ADR-074): безготівкові рейси без позначки оплати, за клієнтом. Сума — «Сума для рахунку» (ADR-073) ── */
  let debts = null, dbOld = false;
  const DBCUR = { EUR: '€', PLN: 'zł', USD: '$', UAH: 'грн' };
  const dbSums = o => Object.keys(o || {}).map(c => Math.round(o[c]).toLocaleString('uk-UA') + ' ' + (DBCUR[c] || c)).join(' · ') || '—';
  /* Проблеми водіїв (рішення власниці 22.11): логіст — свої (черга, документи, склад…) і передає керівнику; керівник — поломка, ДТП, передані + історія всіх. */
  let probs = null, probOpen = true, probW = '';
  async function openProbs() {
    show('probs'); $('prList').innerHTML = '<p class="muted">Завантажую…</p>';
    try { probs = await api('problems', { open: false }); renderProbs(); } catch (e) { $('prList').innerHTML = '<p class="msg" role="alert">' + esc(errT(e)) + '</p>'; }
  }
  const dtm = v => { const d = new Date(v); return isNaN(d) ? '' : String(d.getDate()).padStart(2, '0') + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.' + d.getFullYear() + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  function renderProbs() {
    const d = probs, q = $('prSearch').value.trim().toLowerCase(), ST_W = { 'нова': 'нова', 'в роботі': 'в роботі', 'вирішено': 'вирішено' };
    $('prChips').innerHTML = ''; [['Відкриті', true], ['Усі' + (d.boss ? ' (історія)' : ' за 14 днів'), false]].forEach(([l, v]) => { const c = document.createElement('button'); c.className = 'chip'; c.setAttribute('aria-pressed', String(probOpen === v)); c.textContent = l; c.onclick = () => { probOpen = v; renderProbs(); }; $('prChips').appendChild(c); });
    const drivers = [...new Map(d.list.map(p => [p.worker, p.name])).entries()].filter(x => x[0]).sort((a, b) => String(a[1]).localeCompare(String(b[1]), 'uk'));
    $('prWorker').innerHTML = '<option value="">Усі водії</option>' + drivers.map(([w, n]) => '<option value="' + esc(w) + '"' + (w === probW ? ' selected' : '') + '>' + esc(n) + '</option>').join('');
    const rows = d.list.filter(p => (!probOpen || p.state !== 'вирішено') && (!probW || p.worker === probW) && (!q || (p.text + ' ' + p.trip + ' ' + p.truck + ' ' + p.name + ' ' + p.answer).toLowerCase().includes(q)));
    const open = d.list.filter(p => p.state !== 'вирішено'), mine = open.filter(p => p.owner === (me.role === 'логіст' ? 'логіст' : 'керівник'));
    $('prSub').textContent = 'Відкритих: ' + open.length + (mine.length ? ' · ваших: ' + mine.length : '');
    // крок 3 вкладок (08.12): нейтральна картка, смуга зліва — червона лише для справ керівника (поломка, ДТП — так позначає сервер), решта бурштин; позначки — плашками
    // 2-ге коло: формат як на головній керівника («не вирішено 30 год») — цілі години, до години — хвилини
    const prWait = p => { if (p.state === 'вирішено' || p.answerAt) return ''; const m = (Date.now() - new Date(p.at)) / 60000; return m < 30 ? '' : (m < 60 ? Math.round(m) + ' хв' : Math.floor(m / 60) + ' год') + ' без відповіді'; };
    $('prList').innerHTML = rows.length ? '<div class="prl">' + rows.map(p => { const w = prWait(p);
      const canA = !me.viewAs && ['адмін', 'керівник', 'логіст'].indexOf(me.role) >= 0 && p.state !== 'вирішено' && p.id, canClose = me.role !== 'логіст' || p.owner !== 'керівник';
      const acts = canA ? '<span class="practs">' + (p.state === 'нова' ? '<button type="button" class="btn small" data-cpa="в роботі" data-pid="' + esc(p.id) + '" data-trip="' + esc(p.trip) + '">Взяти в роботу</button>' : '') + (canClose ? '<button type="button" class="btn small" data-cpa="вирішено" data-pid="' + esc(p.id) + '" data-trip="' + esc(p.trip) + '">Закрити…</button>' : '') + '</span>' : '';
      return '<div class="card prrow ' + (p.state === 'вирішено' ? 'pr-done' : p.owner === 'керівник' ? 'pr-boss' : 'pr-lg') + '"><button type="button" class="prmain-b" data-prtrip="' + esc(p.trip) + '" aria-label="' + esc((p.name || '') + ', машина ' + p.truck + ', рейс ' + p.trip + ': ' + p.text + ' — відкрити рейс') + '"><span class="prmain"><span class="prhead">' + (p.truck ? mPlate(p.truck, 'pl-s') : '') + '<b>' + esc(p.name || p.worker || '—') + '</b><span class="muted">рейс ' + esc(p.trip) + '</span>' +
        '<span class="prtag pt-' + (p.state === 'нова' ? 'new' : p.state === 'в роботі' ? 'work' : 'ok') + '">' + esc(ST_W[p.state] || p.state) + '</span><span class="prtag pt-own">' + (p.owner === 'керівник' ? 'вирішує керівник' : 'вирішує логіст') + '</span></span>' +
        '<span class="prtx">' + esc(p.text) + '</span><span class="muted small">' + dtm(p.at) + (w ? ' · <b class="prwait' + (p.owner === 'керівник' ? ' bad' : '') + '">' + esc(w) + '</b>' : '') + (p.answer ? ' · відповідь (' + esc(p.answerWho) + '): ' + esc(p.answer) : '') + '</span></span><span class="prgo" aria-hidden="true">›</span></button>' + acts + '</div>'; }).join('') + '</div>' : '<p class="muted">Немає проблем за цим відбором.</p>';
    $('prList').querySelectorAll('[data-prtrip]').forEach(b => b.onclick = e => { e.stopPropagation(); openTrip(b.dataset.prtrip, 'probs'); });
    $('prList').querySelectorAll('[data-cpa]').forEach(bt => bt.onclick = e => { e.preventDefault(); e.stopPropagation(); cpaAnswer(bt, openProbs); });   // 3-тє коло: дії прямо в картці
  }
  $('prSearch').oninput = () => probs && renderProbs(); $('prWorker').onchange = e => { probW = e.target.value; renderProbs(); }; $('prRefresh').onclick = openProbs;
  /* ── «До виставлення» (ADR-087): бухгалтер позначає рахунки з BAS; адмін, керівник — перегляд ── */
  let inv = null, invTab = 'todo', basSt = null;
  async function openInv(force) {
    show('inv'); if (!inv || force) $('invList').innerHTML = '<p class="muted">Завантажую рейси до виставлення…</p>';
    try { inv = await api('inv'); renderInv(); } catch (e) { $('invList').innerHTML = errBox(e); }
  }
  const ddmm = s => s ? s.split('-').reverse().join('.') : '';
  // 3-тє коло: скільки днів тому розвантажено — лише показ різниці дат із відповіді inv (t.day), понад 5 дн — червоним
  const invAge = t => { if (invTab !== 'todo' || !t.day || t.num) return ''; const n = Math.round((new Date(isoDay(new Date()) + 'T00:00:00') - new Date(String(t.day).slice(0, 10) + 'T00:00:00')) / 864e5); if (!(n >= 0)) return '';
    return ' <span class="inv-age' + (n > 5 ? ' bad' : '') + '">' + (n === 0 ? 'розвантажено сьогодні' : 'розвантажено ' + n + ' дн тому') + '</span>'; };
  function renderInv() {
    const d = inv, q = $('invSearch').value.trim().toLowerCase(), warnN = d.todo.filter(t => t.check).length, noCode = d.todo.filter(t => /ЄДРПОУ/.test(t.check)).length;
    $('invSub').textContent = d.todo.length + ' ' + plural(d.todo.length, 'рейс', 'рейси', 'рейсів') + ' без рахунку з ' + ddmm(d.from) + (warnN ? ' · ⚠ не готові до виставлення: ' + warnN + (noCode ? ' (без ЄДРПОУ клієнта: ' + noCode + ')' : '') : '');
    $('invCsv').hidden = !d.todo.length;
    $('invChips').innerHTML = '';
    [['До виставлення · ' + d.todo.length, 'todo'], ['Виставлені нещодавно · ' + d.done.length, 'done'], ['Рахунки з BAS' + (basSt && basSt.unmatched && basSt.unmatched.length ? ' · без рейсу ' + basSt.unmatched.length : ''), 'bas']].forEach(([l, v]) => { const c = document.createElement('button'); c.className = 'chip'; c.setAttribute('aria-pressed', String(invTab === v)); c.textContent = l; c.onclick = () => { invTab = v; renderInv(); }; $('invChips').appendChild(c); });
    $('invNote').hidden = invTab === 'bas'; $('invSearch').placeholder = invTab === 'bas' ? 'Клієнт, №, рейс, машина' : 'Клієнт, ЄДРПОУ, рейс, машина';
    if (invTab === 'bas') { $('invCsv').hidden = true; return renderBas(); }
    const list = (invTab === 'todo' ? d.todo : d.done).filter(t => !q || (t.client + ' ' + t.code + ' ' + t.id + ' ' + t.from + ' ' + t.to + ' ' + t.truck + ' ' + t.num).toLowerCase().includes(q));
    const groups = []; const gi = {}; list.forEach(t => { const k = t.client || '— без клієнта —'; if (!(k in gi)) { gi[k] = groups.length; groups.push({ client: k, code: t.code, full: t.full, trips: [] }); } groups[gi[k]].trips.push(t); });
    const sums = ts => { const o = {}; ts.forEach(t => { if (typeof t.sum === 'number') o[t.cur] = (o[t.cur] || 0) + t.sum; }); return Object.keys(o).map(c => money(Math.round(o[c] * 100) / 100) + ' ' + (DBCUR[c] || c)).join(' · '); };
    let h = '';
    groups.forEach(g => {
      h += '<section class="card dgroup invg"><div class="dbhead"><div><h2>' + esc(g.client) + '</h2><p class="muted small">' + (g.code ? (/^\d{8}$/.test(String(g.code)) ? 'ЄДРПОУ ' : 'код ') + esc(g.code) : '⚠ немає ЄДРПОУ — допишіть у «Клієнти»') + (g.full ? ' · ' + esc(g.full) : '') + '</p></div>' +
        '<div class="dwhen"><b>' + esc(sums(g.trips)) + '</b><span class="muted small">' + g.trips.length + ' ' + plural(g.trips.length, 'рейс', 'рейси', 'рейсів') + '</span></div></div>' +
        g.trips.map(t => '<div class="drow invrow"><div class="dmain"><a href="#" data-itrip="' + esc(t.id) + '"><b>' + esc(t.id) + '</b></a> <span class="muted small">' + esc(ddmm(t.day)) + ' · ' + esc(t.from) + ' → ' + esc(t.to) + ' · ' + esc(t.truck) + (t.trailer ? '/' + esc(t.trailer) : '') + '</span>' + invAge(t) +
          '<div class="small invtext">' + esc(t.text) + '</div>' +
          (t.check ? '<div class="invchks">' + String(t.check).split(/;\s*/).filter(Boolean).map(c => '<span class="invchk">' + esc(c) + '</span>').join('') + '</div>' : '') +   // крок 3 вкладок: кожне попередження — окремою тихою плашкою
          (t.note ? '<div class="invchks">' + String(t.note).split(/;\s*/).filter(Boolean).map(c => '<span class="invnote">' + esc(c) + '</span>').join('') + '</div>' : '') +
          (t.num ? '<div class="small">✓ рахунок № <b>' + esc(t.num) + '</b>' + (t.date ? ' від ' + esc(ddmm(t.date)) : '') + '</div>' : '') + '</div>' +
          '<div class="dwhen"><b>' + esc(typeof t.sum === 'number' ? money(t.sum) : String(t.sum || '—')) + ' ' + esc(DBCUR[t.cur] || t.cur) + '</b>' + (typeof t.net === 'number' ? '<span class="muted small">без ПДВ ' + esc(money(t.net)) + ' ' + esc(DBCUR[t.cur] || t.cur) + ' · ПДВ ' + esc(String(t.rate || '').replace(/(\d)%/, '$1 %')) + '</span>' : '') +
          '<span class="row"><button class="btn small" data-icopy="' + esc(t.id) + '">Копіювати текст</button>' + (d.canMark ? (t.num ? '<button class="btn small" data-iundo="' + esc(t.id) + '">Зняти позначку</button>' : '<button class="primary small" data-imark="' + esc(t.id) + '">Позначити виставленим…</button>') : '') + '</span></div></div>').join('') + '</section>';
    });
    $('invList').innerHTML = h || '<p class="muted">' + (invTab === 'todo' ? 'Усі рейси виставлено.' : 'Ще нічого не позначено.') + '</p>';
  }
  /* ── «З BAS» (читання BAS, 04.12): що прийшло з бухгалтерії, що зіставлено з рейсами, стан оплат. Лише перегляд; «Оплачено» в рейсах не змінюється ── */
  async function renderBas(force) {
    const q = $('invSearch').value.trim().toLowerCase();
    if (!basSt || force) { $('invList').innerHTML = '<p class="muted">Читаю дані з BAS…</p>'; try { basSt = await api('bas.status', { limit: 200 }); } catch (e) { $('invList').innerHTML = errBox(e); return; } renderInv(); return; }
    const b = basSt, k = b.counts || {}, L = b.last;
    if (!L && !k.docs) { $('invSub').textContent = 'Дані з BAS ще не надходили'; $('invList').innerHTML = '<p class="muted">З BAS ще нічого не надходило. Дані з’являться після першої передачі зі скрипта на ноутбуці бухгалтера.</p>'; return; }
    const when = L && L.at ? new Date(L.at).toLocaleString('uk-UA', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—';
    $('invSub').textContent = 'Дані з BAS на ' + when + (L && L.env === 'test' ? ' · тестова база BAS' : '');
    const hit = s => !q || String(s).toLowerCase().includes(q);
    // стан оплати: зелений — лише підтверджене «оплачено»; припущення за сумою і все «перевірити» — не зелене (логіст, dataviz 07.12)
    const stateTag = t => {
      if (t.calc && /^(оплачено|частково)$/.test(t.state)) return '<span class="tag warn">' + (t.state === 'оплачено' ? 'схоже, оплачено' : 'схоже, частково') + ' — уточнити</span>';
      if (t.state === 'оплачено') return '<span class="tag ok">оплачено</span>';
      if (/перевірити|частково/.test(t.state)) return '<span class="tag warn">' + esc(t.state) + '</span>';
      return '<span class="tag">' + esc(t.state) + '</span>';
    };
    const sumLine = t => t.old ? 'рахунок ' + esc(t.dueText) + ' ' + esc(t.cur || '')   // рахунок раніший за вікно оплат: «0 з …» — не факт
      : /іншій валюті|немає суми/.test(t.state) ? (t.fx ? 'клієнт заплатив ' + esc(t.fx) + ' — бухгалтер звіряє' : '')
      : esc(t.paidText) + ' з ' + esc(t.dueText) + ' ' + esc(t.cur || '') + (t.fx ? ' · ще ' + esc(t.fx) : '');
    const docsNum = n => n + ' ' + plural(n, 'документ', 'документи', 'документів'), paysNum = n => n + ' ' + plural(n, 'оплата', 'оплати', 'оплат');
    let h = '<section class="card"><p class="small"><b>' + docsNum(k.docs || 0) + '</b>: з рейсом ' + (k.docsMatched || 0) + ', без рейсу ' + ((k.docs || 0) - (k.docsMatched || 0)) +
      ' · <b>' + paysNum(k.pays || 0) + '</b>: за угодою ' + (k.paysByDeal || 0) + ', за номером рахунку ' + (k.paysByPurpose || 0) + ', за сумою ' + (k.paysBySum || 0) + ', без рейсу ' + (k.paysNoTrip || 0) + '</p>' +
      '<details class="small muted"><summary>Як читати</summary><p>«Схоже, оплачено — уточнити»: в оплаті немає ні «Угоди», ні номера рахунку в призначенні, її прив’язано за клієнтом і сумою — це припущення. «Розходиться з рейсом» — у BAS стан інший, ніж позначка «Оплачено» в рейсі. «Оплата не завантажена» — рахунок старіший за початок вікна, з якого BAS передає оплати; такі рейси звіряйте з банком, а «у рейсі не позначено оплату» — найперші кандидати на борг. Взаємозаліки, коригування боргу й повернення поки не враховуються. Тут лише перегляд: позначку «Оплачено» в рейсах це не змінює.</p></details></section>';
    // звірка клієнтів з BAS (сервер BasClients.gs): однозначне вже записано, тут — лише те, що чекає рішення
    const cl = b.clients || null, cr = cl ? (cl.review || []).filter(x => hit(x.name + ' ' + x.bname + ' ' + x.bcode + ' ' + x.id)) : [];
    const isM = x => /^об'єднати/.test(x.action), isC = x => /інший код/.test(x.action);
    const clWhy = x => isM(x) ? 'Схоже, той самий клієнт, що «' + esc(x.otherName || x.other) + '»: у BAS у них один код. «Об’єднати» — рейси «' + esc(x.name || x.id) + '» перейдуть до «' + esc(x.otherName || x.other) + '».'
      : isC(x) ? 'У програмі код ' + esc(x.code0) + ', у BAS — ' + esc(x.bcode) + '. Програма сама його не змінює — за потреби виправте в картці клієнта.'
      : (/основний/.test(x.action) ? 'До цього клієнта пропонується приєднати дублікати (рядки «Об’єднати»). ' : 'Знайдено лише за ' + (x.docs === 1 ? '1 документом' : x.docs + ' документами') + ' BAS. ') + '«Записати» — у програмі клієнт називатиметься «' + esc(x.bname) + '», з’явиться код ' + esc(x.bcode) + '.';
    const clB = (x, ok, label) => '<button class="' + (ok ? 'primary' : 'btn') + '" data-bcl="' + (ok ? 1 : 0) + '" data-cid="' + esc(x.id) + '" data-code="' + esc(x.bcode) + '" data-what="' + esc(ok ? (isM(x) ? 'm' : 'w') : 'n') + '">' + label + '</button>';
    const clBtns = x => '<div class="dwhen">' + (isC(x) ? clB(x, false, 'Код виправлю сам') : clB(x, true, isM(x) ? 'Об’єднати' : 'Записати') + clB(x, false, 'Не пропонувати знову')) + '</div>';
    // кадровий план з BAS — угорі, над звіркою клієнтів (власниця 08.12 не знайшла під 30 рядками) (сервер BasBridge.gs): по посадах, без імен; запит виконує міст під час найближчої передачі
    const sf = b.staff || null;
    if (sf && !q) {
      const vnum = v => { const m = String(v || '').match(/v(\d+)\.(\d+)/); return m ? +m[1] * 1000 + +m[2] : 0; };
      const latest = sf.latest || 'v2.0', br = sf.bridge || {}, have = br.have, mt = sf.last && sf.last.month ? sf.last.month.split('-').reverse().join('.') : '';
      const hv = have ? (have.match(/v\d+\.\d+/) || [''])[0] : '', p2 = n => String(n).padStart(2, '0'), hhmm = s => { const d = new Date(s); return isNaN(d) ? '' : p2(d.getDate()) + '.' + p2(d.getMonth() + 1) + ' ' + p2(d.getHours()) + ':' + p2(d.getMinutes()); };
      // v2.0: міст на зв'язку кожні 15 хв — видно, коли востаннє, і його остання помилка
      const bridgeLine = !have ? '' : vnum(have) < vnum('v1.9') ? 'Міст на ноутбуці: ' + esc(hv) + ' — щоб він оновлювався сам і виконував запити, один раз поставте версію ' + esc(latest) + ' (файл на Диску)'
        : 'Міст на ноутбуці: ' + esc(hv) + (vnum(have) < vnum(latest) ? ' — оновиться сам до ' + esc(latest) : ', оновлюється сам') + (br.at ? ' · на зв\'язку ' + esc(hhmm(br.at)) : '') + (br.lastSync ? ' · передача з BAS ' + esc(hhmm(br.lastSync)) : '');
      const v2 = vnum(have) >= vnum('v2.0');
      h += '<section class="card dgroup"><div class="dbhead"><div><h2>Кадровий план з BAS' + (sf.total ? ' · ' + sf.total + ' ' + plural(sf.total, 'працівник', 'працівники', 'працівників') : '') + '</h2><p class="muted small">' +
        (sf.last ? 'На ' + esc(ddmm(sf.last.date)) + ' · зарплата — усі постійні місячні нарахування · нараховано до оподаткування за ' + esc(mt) + ' · без імен' : 'Ще не запитували') +
        (sf.pending && sf.pending.length ? '. Запит на ' + esc(ddmm(sf.pending[0].date)) + (v2 ? ' виконається протягом 15 хв, коли ноутбук бухгалтера увімкнений' : ' виконається під час найближчого оновлення з BAS (з 17:00, коли BAS закрито)') : '') + '</p>' +
        (bridgeLine ? '<p class="muted small">' + bridgeLine + '</p>' : '') +
        (br.err ? '<p class="small rwarn">Остання помилка моста' + (br.errAt ? ' (' + esc(hhmm(br.errAt)) + ')' : '') + ': ' + esc(br.err) + '</p>' : '') +
        (sf.reqErr && sf.reqErr.kind === 'staff' && !(sf.last && sf.last.at > sf.reqErr.at) ? '<p class="small rwarn">Кадровий план не отримано: ' + esc(sf.reqErr.error) + '</p>' : '') +
        '</div><button class="btn" data-bstaff="1">Запросити на дату</button></div>' +
        (sf.rows || []).map(r => '<div class="drow"><div class="dmain"><b>' + esc(r.p) + '</b> <span class="muted small">' + esc([r.z, r.t].filter(Boolean).join(' · ')) + '</span></div>' +
          '<div class="dwhen"><b>' + r.n + ' ' + plural(r.n, 'особа', 'особи', 'осіб') + '</b><span class="muted small">' + (r.okl ? 'зарплата в середньому ' + esc(money(r.okl)) + ' грн · ' : '') + 'нараховано ' + esc(money(r.acc)) + ' грн</span></div></div>').join('') +
        // кожен працівник окремо (08.12: «треба кожному окремо») — розгортається кнопкою
        ((sf.persons || []).length ? '<div class="drow"><button class="btn" data-bpeople="1" aria-expanded="false">Кожен працівник окремо · ' + sf.persons.length + ' ›</button></div><div hidden data-bpeople-list="1">' +
          sf.persons.map(x => '<div class="drow"><div class="dmain"><b>' + x.i + '. ' + esc(x.p) + '</b> <span class="muted small">' + esc([x.z, x.t, x.sched].filter(Boolean).join(' · ')) + '</span>' +
            (x.plan ? '<div class="small muted">постійні: ' + esc(x.plan) + '</div>' : '') + (x.acc && /\+/.test(x.acc) ? '<div class="small muted">нараховано: ' + esc(x.acc) + '</div>' : '') +
            (x.flags ? '<div class="small rwarn">' + esc(x.flags) + '</div>' : '') + '</div>' +
            '<div class="dwhen"><b>' + (x.month ? 'зарплата ' + esc(money(x.month)) + ' грн/міс' : 'зарплата —') + '</b><span class="muted small">нараховано ' + esc(money(x.accSum)) + ' грн</span></div></div>').join('') + '</div>' : '') +
        '</section>';
    }
    if (cl && (cr.length || !q)) h += '<section class="card dgroup"><div class="dbhead"><div><h2>Клієнти: звірка з BAS' + (cr.length ? ' · ' + cr.length : '') + '</h2><p class="muted small">Код і офіційна назва з BAS уже є в ' +
      (cl.withCode || 0) + ' з ' + (cl.total || 0) + ' ' + plural(cl.total || 0, 'клієнта', 'клієнтів', 'клієнтів') + (cr.length ? '. Нижче — те, що треба вирішити; рішення застосовується одразу, повернути можна лише вручну в картці клієнта чи рейсі' : '. Рішень не чекає нічого') + '</p></div></div>' +
      cr.map(x => '<div class="drow"><div class="dmain"><b>' + esc(x.name || x.id) + '</b> <span class="muted small">' + esc(x.id) + '</span>' +
        '<div class="small">У BAS: ' + esc(x.bname) + ' · код ' + esc(x.bcode) + ' · ' + docsNum(x.docs) + '</div><div class="small invchk">' + clWhy(x) + '</div></div>' + clBtns(x) + '</div>').join('') + '</section>';
    const un = (b.unmatched || []).filter(d => hit(d.client + ' ' + d.num + ' ' + d.text));
    if (un.length) h += '<section class="card dgroup"><div class="dbhead"><div><h2>Без рейсу · ' + un.length + '</h2><p class="muted small">Рахунки й акти з BAS, для яких рейс не знайдено однозначно</p></div></div>' +
      un.map(d => '<div class="drow"><div class="dmain"><b>' + esc(d.kind) + ' №' + esc(d.num) + '</b> <span class="muted small">' + esc(ddmm(d.date)) + ' · ' + esc(d.client) + '</span>' +
        '<div class="small invtext">' + esc(d.text) + '</div><div class="small invchk">' + esc(d.how) + (d.options ? ': ' + d.options.split(', ').map(id => '<a href="#" data-btrip="' + esc(id) + '">' + esc(id) + '</a>').join(', ') : '') + '</div></div>' +
        '<div class="dwhen"><b>' + esc(money(d.sum)) + ' ' + esc(d.cur || 'UAH') + '</b></div></div>').join('') + '</section>';
    const pu = (b.paysUnmatched || []).filter(p => hit(p.client + ' ' + p.num));
    if (pu.length) h += '<section class="card dgroup"><div class="dbhead"><div><h2>Оплати без рейсу · ' + pu.length + '</h2><p class="muted small">Часткові оплати, передоплати або суми, що не збіглися з рахунками</p></div></div>' +
      pu.map(p => '<div class="drow"><div class="dmain"><b>' + (p.kind === 'каса' ? 'Каса' : 'Виписка') + ' №' + esc(p.num) + '</b> <span class="muted small">' + esc(ddmm(p.date)) + ' · ' + esc(p.client) + '</span><div class="small muted">' + esc(p.how) + '</div></div>' +
        '<div class="dwhen"><b>' + esc(money(p.sum)) + ' ' + esc(p.cur || 'UAH') + '</b></div></div>').join('') + '</section>';
    const tr = (b.trips || []).filter(t => hit(t.trip + ' ' + t.docs + ' ' + (t.info || '') + ' ' + (t.pays || '')));
    if (tr.length) h += '<section class="card dgroup"><div class="dbhead"><div><h2>Рейси з документами BAS · ' + tr.length + '</h2><p class="muted small">Спершу ті, що треба перевірити</p></div></div>' +
      tr.map(t => '<div class="drow"><div class="dmain"><a href="#" data-btrip="' + esc(t.trip) + '"><b>' + esc(t.trip) + '</b></a> <span class="muted small">' + esc(t.info || '') + '</span>' +
        '<div class="small">' + esc(t.docs) + '</div>' + (t.pays ? '<div class="small muted">Оплати: ' + esc(t.pays) + '</div>' : '') + '</div>' +
        '<div class="dwhen">' + stateTag(t) + (t.differs ? '<span class="tag warn">' + (t.old ? 'у рейсі не позначено оплату — звірити' : 'розходиться з рейсом') + '</span>' : '') + '<span class="muted small">' + sumLine(t) + '</span></div></div>').join('') + '</section>';
    if (q && !un.length && !pu.length && !tr.length) h += '<p class="muted">Нічого не знайдено.</p>';
    $('invList').innerHTML = h;
  }
  async function invMark(id, undo) {
    const t = inv.todo.concat(inv.done).find(x => x.id === id); if (!t) return;
    let v = { num: '', date: '' };
    if (!undo) { v = await askForm('Рахунок для рейсу ' + id, [{ id: 'num', label: '№ рахунку (з BAS)', ph: 'напр. 245', req: true }, { id: 'date', label: 'Дата рахунку', type: 'date', value: new Date().toISOString().slice(0, 10), req: true }], 'Позначити виставленим', t.client + ' · ' + (typeof t.sum === 'number' ? money(t.sum) : t.sum) + ' ' + t.cur); if (!v) return; }
    else if (!await ask('Зняти позначку?', 'Рейс ' + id + ' повернеться в «До виставлення».', 'Зняти')) return;
    busy(true); try { await api('inv.mark', { tripId: id, num: v.num, date: v.date, undo: !!undo }); toast(undo ? 'Позначку знято.' : 'Рейс ' + esc(id) + ' — виставлено.'); await openInv(); } catch (e) { toast(esc(errT(e)), 'err'); } finally { busy(false); }
  }
  $('invList').onclick = async e => {
    const a = e.target.closest('[data-itrip]'); if (a) { e.preventDefault(); openTrip(a.dataset.itrip, 'inv'); return; }
    const bt = e.target.closest('[data-btrip]'); if (bt) { e.preventDefault(); openTrip(bt.dataset.btrip, 'inv'); return; }
    const bp = e.target.closest('[data-bpeople]'); if (bp) {   // кадровий план: показати / сховати кожного працівника
      const l = bp.closest('section').querySelector('[data-bpeople-list]'); if (l) { l.hidden = !l.hidden; bp.setAttribute('aria-expanded', String(!l.hidden)); bp.textContent = l.hidden ? 'Кожен працівник окремо · ' + l.children.length + ' ›' : 'Згорнути ‹'; }
      return;
    }
    const bs = e.target.closest('[data-bstaff]'); if (bs) {   // кадровий план з BAS: дата → у чергу мосту
      const v = await askForm('Кадровий план з BAS', [{ id: 'date', label: 'На дату', type: 'date', value: new Date().toISOString().slice(0, 10), req: true }], 'Запросити',
        (basSt && basSt.staff && basSt.staff.bridge && /v([2-9]|\d{2,})\./.test(basSt.staff.bridge.have || '') ? 'Міст на ноутбуці бухгалтера виконає запит протягом 15 хв, коли ноутбук увімкнений.' : 'Міст на ноутбуці бухгалтера виконає запит під час найближчого оновлення (з 17:00, коли BAS закрито).') +
        ' Імен не буде — посади, кожен працівник окремо, зарплата (усі постійні нарахування) і нараховане.');
      if (!v) return;
      busy(true); try { const r = await api('bas.staffRequest', { date: v.date }); if (basSt) basSt.staff = r.staff; toast('Запит прийнято. Результат з’явиться тут, щойно міст його виконає.'); renderBas(); }
      catch (er) { toast(esc(er.message), 'err'); } finally { busy(false); } return; }
    const bc = e.target.closest('[data-bcl]'); if (bc) {   // звірка клієнтів з BAS: застосувати / ні
      busy(true); try { const r = await api('bas.clientsDecide', { id: bc.dataset.cid, bcode: bc.dataset.code, ok: bc.dataset.bcl === '1' });
        if (basSt) basSt.clients = r.clients; toast(bc.dataset.what === 'm' ? 'Об’єднано: рейси перенесено до основного клієнта.' : bc.dataset.what === 'w' ? 'Код і назву з BAS записано.' : 'Цей рядок більше не пропонуватиметься.'); renderBas(); }
      catch (er) { toast(esc(er.message), 'err'); } finally { busy(false); } return; }
    const m = e.target.closest('[data-imark]'); if (m) return invMark(m.dataset.imark);
    const u = e.target.closest('[data-iundo]'); if (u) return invMark(u.dataset.iundo, true);
    const c = e.target.closest('[data-icopy]'); if (c) { const t = inv.todo.concat(inv.done).find(x => x.id === c.dataset.icopy); try { await navigator.clipboard.writeText(t.text); toast('Текст послуги скопійовано.'); } catch (er) { toast('Не вдалося скопіювати — виділіть текст вручну.', 'err'); } }
  };
  $('invSearch').oninput = () => inv && renderInv();
  $('invRefresh').onclick = () => { basSt = null; return openInv(true); };
  $('trvRefresh').onclick = () => openTrv(true);
  $('invCsv').onclick = async () => { busy(true); try { const r = await api('inv.csv', {}); saveFile(r.name, r.csv); toast('Файл для BAS: ' + r.n + ' ' + plural(r.n, 'рейс', 'рейси', 'рейсів') + ' — ' + esc(r.name)); } catch (e) { toast(esc(errT(e)), 'err'); } finally { busy(false); } };

  /* ── v57.1 · «Клієнти» (логіст): рядок на клієнта — контакт, борг, найдовша прострочка; «з боргом» — колишні «Боржники»; клік — рейси й текст нагадування ── */
  let c2 = null, c2F = store.get('c2F') || 'debt', c2Open = '';
  async function openClients2(force) {
    show('clients2'); if (!c2 || force) $('c2Body').innerHTML = hSk(6);
    try { const [cl, db, rq] = await Promise.all([api('list', { sheet: 'Клієнти' }), api('debts', {}), api('clients.req', {}).catch(() => null)]); c2 = { rows: cl.rows || [], debts: db, req: (rq && rq.req) || null, merge: rq && rq.merge }; debts = db; c2Draw(); }
    catch (e) { $('c2Body').innerHTML = errBox(e); }
  }
  /** 01.12: у колонці «Контакт» рейсів трапляються номери причепів і довгі цифрові рядки (рахунок/картка) — це не контакт, не показуємо. */
  const c2Contact = v => { v = String(v || '').trim(); const dg = v.replace(/\D/g, ''); return !v || /причіп|причеп|напівпр/i.test(v) || (/^[\d\s+()-]+$/.test(v) && dg.length > 12) ? '' : v; };
  /** v57.1 (01.12, власниця): з даних клієнта формується рахунок — у розгорнутому клієнті реквізити й що бракує. Джерело — «Реквізити клієнтів» (з «База реквізитів клієнтів» на Диску). */
  /** Реквізити клієнта: за Клієнт ID, інакше за ЄДРПОУ. IBAN — лише UA + 27 цифр; старий номер рахунку позначаємо (банк його не прийме). */
  const c2R = x => { if (!c2.req) return null; let r = c2.req[x.id]; if (!r && x.code) r = Object.values(c2.req).find(v => v.code && v.code === String(x.code).trim()); if (!r) return null;
    const iban = String(r.iban || '').replace(/\s/g, ''), ok = /^UA\d{27}$/.test(iban), miss = r.missing.slice(); if (!ok) miss.push(iban ? 'IBAN (зараз старий номер рахунку)' : 'IBAN');
    return Object.assign({}, r, { ibanOk: ok, miss }); };
  function c2Req(x) {
    if (!c2.req) return '';
    const r = c2R(x), kv = (k, v, cp, warn) => v ? '<div class="kv' + (warn ? ' warn' : '') + '"><span>' + k + '</span><b>' + esc(v) + (cp ? ' <button type="button" class="linkbtn" data-c2cp="' + esc(v) + '">копіювати</button>' : '') + '</b></div>' : '';
    if (!r) return '<div class="c2-req miss"><b>Реквізити для рахунку</b><p class="small">Реквізитів немає — візьміть юр. назву, ЄДРПОУ, адресу й IBAN із заявки.</p></div>';
    const all = [r.legal, r.code && 'ЄДРПОУ ' + r.code, r.addr, r.ibanOk && 'IBAN ' + r.iban, r.bank].filter(Boolean).join('\n');
    return '<div class="c2-req' + (r.miss.length ? ' miss' : '') + '"><div class="c2-reqh"><b>Реквізити для рахунку</b>' + (all ? '<button type="button" class="btn" data-c2cp="' + esc(all) + '">Копіювати всі</button>' : '') + '</div>' + (r.miss.length ? '<p class="small">Бракує: ' + esc(r.miss.join(', ')) + ' — візьміть із заявки.</p>' : '') +
      kv('Юридична назва', r.legal) + kv('ЄДРПОУ / код', r.code) + kv('Юридична адреса', r.addr) + kv('Поштова адреса', r.post) + (r.ibanOk ? kv('IBAN', r.iban) : kv('Рахунок (не IBAN)', r.iban, 0, 1)) + kv('Банк', r.bank) + kv('Телефон', r.phone) + kv('Пошта', r.email) + '</div>';
  }
  /* ── 04.12 (власниця): куди слати оригінали Новою поштою — місто, відділення, контактна особа, телефон (колонки «НП …» у «Клієнтах»). Місто й відділення — з довідника НП, або вручну, якщо довідник недоступний. ── */
  const c2NpOf = r => ({ city: r['НП місто'] || '', wh: r['НП відділення'] || '', contact: r['НП контактна особа'] || '', phone: r['НП телефон'] || '', cref: r['НП ref міста'] || '', wref: r['НП ref відділення'] || '' });
  let c2Np = null, c2NpT = 0;
  const npPhoneOk = v => { let d = String(v || '').replace(/\D/g, ''); if (d.length === 10 && d[0] === '0') d = '38' + d; if (d.length === 9) d = '380' + d; return /^380\d{9}$/.test(d) ? d : ''; };
  function c2NpBlock(x) {
    if (!x.id) return '';
    const n = x.np || {}, ed = c2Np && c2Np.id === String(x.id);
    if (!ed) {
      const has = n.city || n.wh || n.contact || n.phone, kv = (k, v) => v ? '<div class="kv"><span>' + k + '</span><b>' + esc(v) + '</b></div>' : '';
      return '<div class="c2-req c2-np' + (has ? '' : ' miss') + '"><div class="c2-reqh"><b>Нова пошта — куди слати оригінали</b><button type="button" class="btn" data-c2np="' + esc(x.id) + '">' + (has ? 'Змінити' : 'Додати') + '</button></div>' +
        (has ? kv('Місто', n.city) + kv('Відділення', n.wh) + kv('Контактна особа', n.contact) + kv('Телефон', n.phone) : '<p class="small">Ще не вказано. Додайте, коли відправлятимете документи цьому клієнту.</p>') + '</div>';
    }
    const v = c2Np;
    return '<div class="c2-req c2-np c2-npe"><b>Нова пошта — куди слати оригінали</b>' +
      '<label class="c2npl">Місто<input id="c2npCity" autocomplete="off" value="' + esc(v.city) + '" placeholder="почніть вводити назву"></label><div id="c2npCityRes" class="c2npres"></div>' +
      '<label class="c2npl">Відділення або поштомат<input id="c2npWh" autocomplete="off" value="' + esc(v.wh) + '" placeholder="' + (v.cref ? 'номер або вулиця' : 'спершу виберіть місто зі списку') + '"></label><div id="c2npWhRes" class="c2npres"></div>' +
      '<label class="c2npl">Контактна особа (отримувач)<input id="c2npContact" value="' + esc(v.contact) + '" placeholder="Прізвище Ім\'я"></label>' +
      '<label class="c2npl">Телефон отримувача<input id="c2npPhone" inputmode="tel" value="' + esc(v.phone) + '" placeholder="067 123 45 67"></label>' +
      (v.msg ? '<p class="small muted">' + esc(v.msg) + '</p>' : '') +
      '<div class="ask-btns"><button type="button" class="btn" data-c2npx="1">Скасувати</button><button type="button" class="primary" data-c2nps="1">Зберегти</button></div></div>';
  }
  function c2NpRes(box, items, attr) { const b = $(box); if (b) b.innerHTML = items.map((it, i) => '<button type="button" class="c2npo" data-' + attr + '="' + i + '">' + esc(it.label) + '</button>').join(''); }
  async function c2NpCity(q) {
    try { const r = await api('np.city', { q }); if (!c2Np) return; c2Np.cities = r.items.map(c => ({ ref: c.ref, name: c.name, label: c.name + (c.area ? ' · ' + c.area + ' обл.' : '') })); c2NpRes('c2npCityRes', c2Np.cities, 'c2npc'); }
    catch (e) { if (c2Np && !c2Np.msg) { c2Np.msg = 'Довідник Нової пошти недоступний (' + e.message + ') — впишіть місто й відділення вручну.'; const b = $('c2npCityRes'); if (b) b.innerHTML = '<p class="small muted">' + esc(c2Np.msg) + '</p>'; } }
  }
  async function c2NpWh(q) {
    if (!c2Np || !c2Np.cref) return;
    try { const r = await api('np.wh', { city: c2Np.cref, q }); if (!c2Np) return; c2Np.whs = r.items.map(w => ({ ref: w.ref, name: w.name, label: w.name })); c2NpRes('c2npWhRes', c2Np.whs, 'c2npw'); }
    catch (e) { const b = $('c2npWhRes'); if (b) b.innerHTML = '<p class="small muted">' + esc(errT(e)) + '</p>'; }
  }
  $('c2Body') && $('c2Body').addEventListener('input', e => {
    if (!c2Np) return; const t = e.target;
    if (t.id === 'c2npCity') { c2Np.city = t.value; c2Np.cref = ''; c2Np.wref = ''; clearTimeout(c2NpT); const q = t.value.trim(); if (q.length >= 2) c2NpT = setTimeout(() => c2NpCity(q), 350); else c2NpRes('c2npCityRes', [], 'c2npc'); }
    else if (t.id === 'c2npWh') { c2Np.wh = t.value; c2Np.wref = ''; clearTimeout(c2NpT); c2NpT = setTimeout(() => c2NpWh(t.value.trim()), 350); }
    else if (t.id === 'c2npContact') c2Np.contact = t.value;
    else if (t.id === 'c2npPhone') c2Np.phone = t.value;
  });
  $('c2Body') && $('c2Body').addEventListener('focusin', e => { if (c2Np && e.target.id === 'c2npWh' && c2Np.cref && !(c2Np.whs || []).length) c2NpWh(''); });
  async function c2NpSave() {
    const v = c2Np, ph = v.phone.trim() ? npPhoneOk(v.phone) : '';
    if (v.phone.trim() && !ph) return toast('Телефон — 10 цифр, напр. 067 123 45 67', 'err');
    const row = { 'Клієнт ID': v.id, 'НП місто': v.city.trim(), 'НП відділення': v.wh.trim(), 'НП контактна особа': v.contact.trim(), 'НП телефон': ph, 'НП ref міста': v.cref, 'НП ref відділення': v.wref };
    busy(true); try { const out = await api('save', { sheet: 'Клієнти', row }); const r = c2.rows.find(x => String(x['Клієнт ID']) === String(v.id)); if (r) Object.assign(r, out.row || row); c2Np = null; c2Draw(); toast('✔ Збережено'); }
    catch (e) { toast(esc(errT(e)), 'err'); } finally { busy(false); }
  }
  function c2Draw() {
    if (!c2 || $('clients2').hidden) return;
    const q = $('c2Search').value.trim().toLowerCase(), D = c2.debts, R0 = D.recentDays, byId = {}, byName = {};
    D.clients.forEach((g, i) => { g._i = i; if (g.clientId) byId[g.clientId] = g; byName[String(g.client).toLowerCase()] = g; });
    const seen = new Set(), L = c2.rows.map(r => { const g = byId[r['Клієнт ID']] || byName[String(r['Назва'] || '').toLowerCase()]; if (g) seen.add(g); return { id: r['Клієнт ID'], name: r['Назва'] || '—', contact: [r['Контакт'], r['Телефон']].map(c2Contact).filter(Boolean).join(' · ') || (g && c2Contact(g.contact)) || '', dir: r['Напрямки'] || '', note: /з об.єднання написань/.test(r['Примітки'] || '') ? '' : (r['Примітки'] || ''), code: r['Код (ЄДРПОУ / РНОКПП / VAT)'] || '', delay: r['Відстрочка, днів'] || '', np: c2NpOf(r), g }; });
    D.clients.filter(g => !seen.has(g)).forEach(g => L.push({ id: g.clientId, name: g.client, contact: g.contact || '', dir: '', note: '', code: '', delay: '', g }));   // борг є, а в довіднику клієнта немає
    const late = x => x.g ? x.g.trips.filter(t => t.late > 0 && (t.late <= R0 || t.flagged)).length : 0, hasDebt = x => !!x.g && (x.g.overdue !== undefined ? x.g.overdue : late(x) > 0);   // правило 1: те саме «з простроченням», що в «Грошах» і меню (без «скоро строк»)
    const F = { debt: ['З простроченням', hasDebt], all: ['Усі', () => true] }; if (!F[c2F]) c2F = 'debt';
    $('c2Seg').innerHTML = Object.keys(F).map(k => '<button type="button" data-c2f="' + k + '" aria-pressed="' + (c2F === k) + '">' + F[k][0] + ' <small>' + L.filter(F[k][1]).length + '</small></button>').join('');
    $('c2Sub').hidden = !!q; $('c2Sub').textContent = D.summary ? D.summary.labels.overdue + ': ' + dbSums(D.summary.overdue.cur) + (D.summary.soon.trips ? ' · ' + (D.summary.labels.soonShort || 'скоро строк') + ': ' + dbSums(D.summary.soon.cur) : '') : 'прострочено: ' + dbSums(D.total.recent);   // правило 1 (08.12): ті самі числа й підписи, що в «Боржниках»
    const rows = L.filter(F[c2F][1]).filter(x => !q || [x.name, x.contact, x.code, x.dir, ...(x.g ? x.g.trips.map(t => t.trip + ' ' + t.truck + ' ' + t.route) : [])].join(' ').toLowerCase().indexOf(q) >= 0)
      .sort((a, b) => { const k = x => !x.g ? -1e9 : x.g.maxLate > 3650 ? -1 : x.g.maxLate; return k(b) - k(a) || String(a.name).localeCompare(String(b.name), 'uk'); }).slice(0, 300);
    const hasCt = rows.some(x => x.contact);   // 3-тє коло: жодного контакту — колонки немає
    $('c2Body').innerHTML = rows.length ? '<div class="c2-l' + (hasCt ? '' : ' noct') + '"><div class="c2-r th"><span>Клієнт</span>' + (hasCt ? '<span>Контакт</span>' : '') + '<span>Прострочено</span><span>Найбільша прострочка</span><span></span></div>' + rows.map(x => { const g = x.g, n = late(x), k = String(x.id || x.name), op = c2Open === k;
      return '<div class="c2-x' + (op ? ' open' : '') + '"><button type="button" class="c2-r" data-c2o="' + esc(k) + '" aria-expanded="' + op + '"><span><b>' + esc(x.name) + '</b>' + (g && g.flagged && c2F !== 'debt' ? ' <span class="badge b-bad">у списку боржників</span>' : '') + '<small>' + esc([x.dir && 'напрямки: ' + x.dir, x.code || ((c2R(x) || {}).code)].filter(Boolean).join(' · ')) + (c2.req && g && (() => { const rr = c2R(x); return !rr || rr.miss.length; })() ? (x.dir || x.code ? ' · ' : '') + '<span class="c2-nr" title="Розгорнути картку клієнта">' + (c2R(x) ? 'реквізити неповні' : 'реквізитів немає') + (op ? '' : ' ›') + '</span>' : '') + '</small></span>' +
        (hasCt ? '<span class="c2-ct' + (x.contact ? '' : ' c2-noct') + '">' + (x.contact ? esc(x.contact) : '<span class="muted" title="контакту немає">—</span>') + '</span>' : '') + '<span class="tnum">' + (n ? '<b>' + esc(dbSums(g.recent)) + '</b><small>' + n + ' ' + plural(n, 'рейс', 'рейси', 'рейсів') + '</small>' : g && Object.keys(g.soon || {}).length ? '<span class="muted">скоро строк: ' + esc(dbSums(g.soon)) + '</span>' : '<span class="muted">—</span>') + '</span>' +
        '<span>' + (n ? (g.maxLate > 3650 ? '<span class="pill st-warn" title="Строк оплати раніше 2016 року — у рейсі неправильна дата">перевірте дату оплати</span>' : '<span class="pill st-bad">' + g.maxLate + ' дн прострочки</span>') : '') + '</span><span class="c2-go" aria-hidden="true">' + (op ? '⌃' : '›') + '</span></button>' +
        (op ? '<div class="c2-d">' + c2Req(x) + c2NpBlock(x) + (x.note || x.delay ? '<p class="muted small">' + esc([x.delay ? 'відстрочка ' + x.delay + ' дн' : '', x.note].filter(Boolean).join(' · ')) + '</p>' : '') +
          (g ? g.trips.map(t => '<a href="#" class="drow dbrow" data-dtrip="' + esc(t.trip) + '"><div class="dmain"><b>' + esc(t.trip) + ' <span class="dgo" aria-hidden="true">›</span></b> <span class="muted small">' + esc(t.route) + '</span><div class="muted small">строк ' + esc(t.due.split('-').reverse().join('.')) + (t.guessed ? ' (розвантаження + відстрочка)' : '') + '</div></div><div class="dwhen"><b>' + esc(money(t.sum)) + ' ' + esc(DBCUR[t.cur] || t.cur) + '</b><span class="pill ' + (t.late > 0 ? 'st-bad' : t.late >= -D.soonDays ? 'st-idle' : 'st-none') + '">' + (t.late < 0 ? 'через ' + (-t.late) + ' дн' : t.late === 0 ? 'сьогодні' : t.late + ' дн прострочки') + '</span></div></a>').join('') + (n ? '<button type="button" class="btn small" data-c2rem="' + g._i + '">Текст нагадування</button>' : '') : '<p class="muted small">Боргів немає.</p>') + '</div>' : '') + '</div>'; }).join('') + '</div>'
      : '<p class="hcalm">' + (c2F === 'debt' && !q ? 'Боржників немає' : 'Нічого не знайдено') + '</p>';
  }
  $('c2Seg') && $('c2Seg').addEventListener('click', e => { const b = e.target.closest('[data-c2f]'); if (b) { c2F = b.dataset.c2f; store.set('c2F', c2F); c2Draw(); } });
  $('c2Search') && $('c2Search').addEventListener('input', c2Draw);
  $('c2Body') && $('c2Body').addEventListener('click', async e => {
    const a = e.target.closest('[data-dtrip]'); if (a) { e.preventDefault(); return openTrip(a.dataset.dtrip, 'debts'); }
    const rm = e.target.closest('[data-c2rem]'); if (rm) { const txt = remindText(c2.debts.clients[+rm.dataset.c2rem]); try { await navigator.clipboard.writeText(txt); toast('Текст скопійовано — вставте в лист чи месенджер клієнту.'); } catch (er) { const w = document.createElement('div'); w.className = 'ask-wrap'; w.innerHTML = '<div class="ask" role="dialog" aria-modal="true"><h2>Скопіюйте текст нагадування</h2><textarea rows="8" readonly style="width:100%"></textarea><div class="ask-btns"><button class="primary" data-a="1">Готово</button></div></div>'; w.querySelector('textarea').value = txt; document.body.appendChild(w); w.querySelector('textarea').select(); w.onclick = ev => { if (ev.target.closest('[data-a]')) w.remove(); }; } return; }
    const cp = e.target.closest('[data-c2cp]'); if (cp) { e.stopPropagation(); try { await navigator.clipboard.writeText(cp.dataset.c2cp); toast('Скопійовано'); } catch (er) {} return; }
    const ne = e.target.closest('[data-c2np]'); if (ne) { const r = c2.rows.find(x => String(x['Клієнт ID']) === ne.dataset.c2np) || {}; c2Np = Object.assign({ id: ne.dataset.c2np, cities: [], whs: [], msg: '' }, c2NpOf(r)); c2Draw(); const i = $('c2npCity'); if (i) i.focus(); return; }
    const nc = e.target.closest('[data-c2npc]'); if (nc && c2Np) { const c = c2Np.cities[+nc.dataset.c2npc]; c2Np.city = c.name; c2Np.cref = c.ref; c2Np.wh = ''; c2Np.wref = ''; c2Np.whs = []; $('c2npCity').value = c.name; $('c2npWh').value = ''; $('c2npWh').placeholder = 'номер або вулиця'; c2NpRes('c2npCityRes', [], 'c2npc'); $('c2npWh').focus(); return; }
    const nw = e.target.closest('[data-c2npw]'); if (nw && c2Np) { const w = c2Np.whs[+nw.dataset.c2npw]; c2Np.wh = w.name; c2Np.wref = w.ref; $('c2npWh').value = w.name; c2NpRes('c2npWhRes', [], 'c2npw'); return; }
    if (e.target.closest('[data-c2npx]')) { c2Np = null; c2Draw(); return; }
    if (e.target.closest('[data-c2nps]')) { if (c2Np) c2NpSave(); return; }
    const o = e.target.closest('[data-c2o]'); if (o) { c2Open = c2Open === o.dataset.c2o ? '' : o.dataset.c2o; if (c2Np && c2Np.id !== c2Open) c2Np = null; c2Draw(); }
  });
  async function openDebts(force) {
    show('debts'); $('dbBank').hidden = !me || ['адмін', 'керівник', 'бухгалтер'].indexOf(me.role) < 0; if (!debts || force) $('dbList').innerHTML = '<p class="muted">Завантажую…</p>';
    try { debts = await api('debts', {}); renderDebts(); } catch (e) { $('dbList').innerHTML = errBox(e); }
  }
  function remindText(g) {
    const tr = g.trips.filter(t => t.late > 0);
    return 'Добрий день! Нагадуємо про оплату за перевезення:\n' + tr.map(t => '• ' + t.route + (t.unload ? ', розвантаження ' + t.unload.split('-').reverse().join('.') : '') + ' — ' + money(t.sum) + ' ' + t.cur + ', строк оплати ' + t.due.split('-').reverse().join('.')).join('\n') +
      '\nЯкщо оплату вже здійснено — дякуємо, надішліть, будь ласка, платіжку.\nТОВ «Л-КОРП»';
  }
  var dbLater = false;
  /* 3-тє коло: «Оплачено» прямо в рядку (debt.paid; адмін, керівник, бухгалтер) — рядок зникає, «Скасувати» знімає позначку */
  const dbCanPaid = () => !!me && !me.viewAs && ['адмін', 'керівник', 'бухгалтер'].indexOf(me.role) >= 0;
  async function dbPaid(trip) {
    const v = await askForm('Оплату рейсу ' + trip + ' отримано', [{ id: 'date', label: 'Дата оплати', type: 'date', value: isoDay(new Date()), req: true }], 'Відмітити оплачено'); if (!v) return;
    busy(true);
    try { await api('debt.paid', { trip, date: v.date }); }
    catch (er) { busy(false); toast(esc(errT(er)), 'err'); return; }
    busy(false);
    if (debts) { debts.clients.forEach(g => { g.trips = g.trips.filter(t => t.trip !== trip); }); debts.clients = debts.clients.filter(g => g.trips.length); renderDebts(); }
    toast('Оплату відмічено · рейс ' + esc(trip), '', { label: 'Скасувати', run: async () => { busy(true); try { await api('debt.paid', { trip, undo: true }); toast('Позначку оплати знято'); } catch (er) { toast(esc(errT(er)), 'err'); } finally { busy(false); } dbReload(); } });
    dbReload();
  }
  async function dbReload() { try { debts = await api('debts', { force: true }); if (!$('debts').hidden) renderDebts(); } catch (er) {} }
  function renderDebts() {
    const d = debts, q = $('dbSearch').value.trim().toLowerCase(), R = d.recentDays;
    const S = d.summary;   // правило 1: ті самі підписи й числа, що в «Грошах»
    $('dbSub').textContent = S ? S.debtClients + ' ' + plural(S.debtClients, 'клієнт', 'клієнти', 'клієнтів') + ' з простроченням · ' + S.labels.overdue + ': ' + dbSums(S.overdue.cur) + (S.flag.trips ? ' (' + S.labels.flag + ': ' + dbSums(S.flag.cur) + ')' : '') + ' · ' + S.labels.notdue + ': ' + dbSums(S.notdue.cur) + ' · ' + S.labels.owed + ': ' + dbSums(S.owed.cur)
      : 'Прострочено (до ' + R + ' дн.): ' + dbSums(d.total.recent) + ' · строк за ' + d.soonDays + ' дн.: ' + dbSums(d.total.soon);
    // крок 3 вкладок (08.12): шапка — три плитки по валютах, числа з summary (сайт не рахує); у підрядку лишається кількість клієнтів
    if (S && $('dbTiles')) { const tile = (k, cls) => '<div class="db-tile ' + cls + '"><span class="db-tl">' + esc(S.labels[k]) + '</span>' + (Object.keys(S[k].cur || {}).length ? Object.keys(S[k].cur).map(c => '<b class="tnum">' + esc(dbSums({ [c]: S[k].cur[c] })) + '</b>').join('') : '<b class="tnum">—</b>') + '</div>';
      $('dbTiles').innerHTML = tile('overdue', Object.keys(S.overdue.cur || {}).length ? 'bad' : '') + tile('notdue', '') + tile('owed', 'sum'); $('dbTiles').hidden = false;
      $('dbSub').textContent = S.debtClients + ' ' + plural(S.debtClients, 'клієнт', 'клієнти', 'клієнтів') + ' з простроченням' + (S.flag.trips ? ' · ' + S.labels.flag + ': ' + dbSums(S.flag.cur) : ''); }
    $('dbChips').innerHTML = '';
    [['Актуальні', false], ['+ старіші за ' + R + ' дн', true]].forEach(([l, v]) => { const c = document.createElement('button'); c.className = 'chip'; c.setAttribute('aria-pressed', String(dbOld === v)); c.textContent = l; c.onclick = () => { dbOld = v; renderDebts(); }; $('dbChips').appendChild(c); });
    const vis = t => t.late < 0 || t.late <= R || t.flagged || dbOld;
    const list = d.clients.map(g => ({ ...g, show: g.trips.filter(vis) })).filter(g => g.show.length && (!q || (g.client + ' ' + g.trips.map(t => t.trip + ' ' + t.truck + ' ' + t.route).join(' ')).toLowerCase().includes(q)));
    let h = '';
    list.forEach((g, gi) => {
      const late = g.show.filter(t => t.late > 0).length, cls = g.flagged || late ? 'bad' : '';   // 08.12: прострочене — найсильніший колір (правило 2), «скоро» — лише значком
      h += '<section class="card dgroup dbg ' + cls + '"><div class="dbhead"><div><h2>' + esc(g.client) + (g.flagged ? ' <span class="badge b-bad">у списку боржників</span>' : '') + '</h2>' +
        '<p class="muted small">' + (late ? 'прострочено: ' + dbSums(g.recent) + (dbOld && Object.keys(g.old).length ? ' · старіші: ' + dbSums(g.old) : '') : '') + (Object.keys(g.soon).length ? (late ? ' · ' : '') + 'скоро строк: ' + dbSums(g.soon) : '') + (g.contact ? ' · ' + esc(g.contact) : '') + '</p></div>' +
        (late ? '<button class="btn" data-remind="' + gi + '">Копіювати нагадування</button>' : '') + '</div>' +
        g.show.map(t => '<div class="dbr-w"><a href="#" class="drow dbrow" data-dtrip="' + esc(t.trip) + '"><div class="dmain"><b>' + esc(t.trip) + ' <span class="dgo" aria-hidden="true">›</span></b> <span class="muted small">' + esc(t.route) + '</span>' +
          '<div class="muted small">строк ' + esc(t.due.split('-').reverse().join('.')) + (t.guessed ? ' (розвантаження + відстрочка)' : '') + (t.note && !t.flagged ? ' · ' + esc(t.note) : '') + '</div></div>' +
          '<div class="dwhen"><b>' + esc(money(t.sum)) + ' ' + esc(DBCUR[t.cur] || t.cur) + '</b><span class="pill ' + (t.late > 0 ? 'st-bad' : t.late >= -d.soonDays ? 'st-idle' : 'st-none') + '">' +
          (t.late < 0 ? 'через ' + (-t.late) + ' дн' : t.late === 0 ? 'сьогодні' : t.late + ' дн прострочки') + '</span></div></a>' + (dbCanPaid() ? '<button type="button" class="btn small dbpaid" data-dpaid="' + esc(t.trip) + '" aria-label="Відмітити оплату рейсу ' + esc(t.trip) + '">Оплачено</button>' : '') + '</div>').join('') + '</section>';
    });
    const LT = S && S.later && S.later.trips ? S.later : null;   // 08.12 (фінансист): рейси зі строком пізніше — одним рядком, щоб «строк ще не настав» у шапці сходився з видимим
    // 2-ге коло: «ще N рейсів зі строком пізніше» — кнопка, що розгортає summary.later.list (рядки як звичайні рейси, клік — у рейс)
    if (LT && !q) { const LL = LT.list || [], dRow = t => '<a href="#" class="drow dbrow" data-dtrip="' + esc(t.trip) + '"><div class="dmain"><b>' + esc(t.trip) + ' <span class="dgo" aria-hidden="true">›</span></b> <span class="muted small">' + esc(t.client || t.route || '') + '</span><div class="muted small">строк ' + esc(String(t.due || '').split('-').reverse().join('.')) + (t.guessed ? ' (розвантаження + відстрочка)' : '') + '</div></div><div class="dwhen"><b>' + esc(money(t.sum)) + ' ' + esc(DBCUR[t.cur] || t.cur) + '</b><span class="pill st-none">через ' + (-t.late) + ' дн</span></div></a>';
      const txt = 'ще ' + LT.trips + ' ' + plural(LT.trips, 'рейс', 'рейси', 'рейсів') + ' зі строком пізніше ' + (d.soonDays || 7) + ' дн · ' + dbSums(LT.cur);
      h += LL.length ? '<section class="card dgroup db-later' + (dbLater ? ' open' : '') + '"><button type="button" class="db-lb" data-dblater aria-expanded="' + dbLater + '">' + esc(txt) + ' <span aria-hidden="true">' + (dbLater ? '⌃' : '›') + '</span></button>' + (dbLater ? LL.map(dRow).join('') : '') + '</section>' : '<p class="muted small db-later">' + esc(txt) + '</p>'; }
    $('dbList').innerHTML = h || '<p class="muted">Боржників немає' + (dbOld ? '' : ' (за останні ' + R + ' днів)') + '.</p>';
    $('dbList').onclick = async e => {
      const a = e.target.closest('[data-dtrip]'); if (a) { e.preventDefault(); openTrip(a.dataset.dtrip, 'debts'); return; }
      if (e.target.closest('[data-dblater]')) { dbLater = !dbLater; renderDebts(); return; }
      const pd = e.target.closest('[data-dpaid]'); if (pd) { e.preventDefault(); return dbPaid(pd.dataset.dpaid); }
      const b = e.target.closest('[data-remind]'); if (!b) return;
      const txt = remindText(list[+b.dataset.remind]);
      try { await navigator.clipboard.writeText(txt); toast('Текст скопійовано — вставте в лист чи месенджер клієнту.'); }
      catch (err) { const w = document.createElement('div'); w.className = 'ask-wrap'; w.innerHTML = '<div class="ask" role="dialog" aria-modal="true"><h2>Скопіюйте текст нагадування</h2><textarea rows="8" readonly style="width:100%"></textarea><div class="ask-btns"><button class="primary" data-a="1">Готово</button></div></div>'; w.querySelector('textarea').value = txt; document.body.appendChild(w); w.querySelector('textarea').select(); w.onclick = ev => { if (ev.target.closest('[data-a]')) w.remove(); }; }
    };
  }

  /* ── Виписка банку → «Оплачено» (ADR-077). Файл читається тут, на сервер ідуть лише надходження ── */
  let bk = null;
  function openBank() { show('bank'); bk = null; $('bkFile').value = ''; $('bkMap').innerHTML = ''; $('bkList').innerHTML = ''; $('bkBar').hidden = true; }
  const bkNum = v => { if (typeof v === 'number') return v; let t = String(v == null ? '' : v).replace(/[\s ']/g, '').replace(/[^\d,.\-]/g, ''); if (!t) return NaN;
    const c = t.lastIndexOf(','), d = t.lastIndexOf('.'); if (c > d) t = t.replace(/\./g, '').replace(',', '.'); else t = t.replace(/,/g, ''); return +t; };
  const bkDate = v => { if (v instanceof Date && !isNaN(v)) return v.getFullYear() + '-' + String(v.getMonth() + 1).padStart(2, '0') + '-' + String(v.getDate()).padStart(2, '0');
    const t = String(v == null ? '' : v).trim(); let m = t.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})/); if (m) return (m[3].length === 2 ? '20' + m[3] : m[3]) + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0');
    m = t.match(/^(\d{4})-(\d{2})-(\d{2})/); if (m) return m[0]; if (/^\d{5}(\.\d+)?$/.test(t)) { const d = new Date(Math.round((+t - 25569) * 864e5)); return d.toISOString().slice(0, 10); } return ''; };
  function bkCsv(text) {
    const first = text.split(/\r?\n/).slice(0, 15).join('\n'), dl = [';', '\t', ','].sort((a, b) => first.split(b).length - first.split(a).length)[0];
    const rows = []; let row = [], cell = '', q = false;
    for (let i = 0; i < text.length; i++) { const ch = text[i];
      if (q) { if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') q = false; else cell += ch; }
      else if (ch === '"') q = true; else if (ch === dl) { row.push(cell); cell = ''; } else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; } else cell += ch; }
    if (cell || row.length) { row.push(cell); rows.push(row); } return rows;
  }
  const BKF = [['date', 'Дата', /дата/i], ['credit', 'Надходження (кредит)', /кредит|надходж|зарахов|credit|прихід/i], ['debit', 'Списання (дебет)', /дебет|списан|debit|витрат/i], ['amount', 'Сума (якщо одна колонка)', /^сума|сума операц|amount|сума в валют/i],
    ['cur', 'Валюта', /валют|currency/i], ['payer', 'Платник', /контрагент|платник|кореспондент|відправник|найменування|назва/i], ['code', 'Код платника', /єдрпоу|едрпоу|окпо|ідентиф|іпн|код/i], ['purpose', 'Призначення', /призначен|опис|деталі|коментар|purpose|description/i]];
  async function bankFile(f) {
    $('bkMap').innerHTML = '<p class="muted">Читаю файл…</p>'; $('bkList').innerHTML = ''; $('bkBar').hidden = true;
    try {
      let rows;
      if (/\.xlsx?$/i.test(f.name)) {
        if (!window.XLSX) await new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js'; sc.onload = res; sc.onerror = () => rej(new Error('Не вдалося завантажити читач Excel — збережіть виписку як CSV')); document.head.appendChild(sc); });
        const wb = XLSX.read(await f.arrayBuffer(), { type: 'array', cellDates: true }); rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: true, defval: '' });
      } else {
        const buf = await f.arrayBuffer(); let text = new TextDecoder('utf-8').decode(buf); if (/�/.test(text.slice(0, 2000))) text = new TextDecoder('windows-1251').decode(buf);
        rows = bkCsv(text.replace(/^﻿/, ''));
      }
      let hi = 0, best = 0; rows.slice(0, 40).forEach((r, i) => { const n = BKF.filter(([, , re]) => r.some(c => re.test(String(c)))).length; if (n > best) { best = n; hi = i; } });
      if (best < 2) throw new Error('Не знайшла рядок із заголовками (дата, сума, призначення…). Надішліть приклад виписки — налаштую під ваш банк.');
      const head = rows[hi].map(String), map = {};
      BKF.forEach(([k, , re]) => { const j = head.findIndex((h, jj) => re.test(h) && !Object.values(map).includes(jj) && !(k === 'code' && /рахун|iban/i.test(h))); if (j >= 0) map[k] = j; });
      bk = { name: f.name, head, rows: rows.slice(hi + 1).filter(r => r.some(c => String(c).trim())), map, cur: 'UAH' };
      bankMapUi();
    } catch (e) { $('bkMap').innerHTML = errBox(e); }
  }
  function bankMapUi() {
    const opt = (k, lbl) => '<label>' + esc(lbl) + '<select data-bk="' + k + '"><option value="">—</option>' + bk.head.map((h, j) => '<option value="' + j + '"' + (bk.map[k] === j ? ' selected' : '') + '>' + esc(h || ('колонка ' + (j + 1))) + '</option>').join('') + '</select></label>';
    $('bkMap').innerHTML = '<section class="card"><h2>' + esc(bk.name) + ' · ' + bk.rows.length + ' рядків</h2><p class="muted small">Перевірте, які колонки що означають.</p><div class="tfgrid">' + BKF.map(([k, l]) => opt(k, l)).join('') +
      '<label>Валюта, якщо колонки немає<select id="bkCur">' + ['UAH', 'EUR', 'USD', 'PLN'].map(c => '<option' + (c === bk.cur ? ' selected' : '') + '>' + c + '</option>').join('') + '</select></label></div>' +
      '<p class="row"><button class="primary" id="bkGo">Знайти оплачені рейси</button> <span class="muted small" id="bkCnt"></span></p></section>';
    $('bkMap').querySelectorAll('[data-bk]').forEach(s => s.onchange = () => { const v = s.value; if (v === '') delete bk.map[s.dataset.bk]; else bk.map[s.dataset.bk] = +v; bankCnt(); });
    $('bkCur').onchange = e => { bk.cur = e.target.value; }; $('bkGo').onclick = bankMatch; bankCnt();
  }
  function bankPays() {
    const m = bk.map, g = (r, k) => m[k] == null ? '' : r[m[k]];
    return bk.rows.map(r => { let a = NaN; if (m.credit != null) a = bkNum(g(r, 'credit')); if (!(a > 0) && m.credit == null && m.amount != null) a = bkNum(g(r, 'amount'));
      if (m.debit != null && bkNum(g(r, 'debit')) > 0 && !(m.credit != null && a > 0)) a = NaN;
      return { date: bkDate(g(r, 'date')), amount: Math.round(a * 100) / 100, cur: (String(g(r, 'cur')).trim().toUpperCase().replace('ГРН', 'UAH').replace('UAH.', 'UAH') || bk.cur).slice(0, 3), payer: String(g(r, 'payer')).trim(), code: String(g(r, 'code')).trim(), purpose: String(g(r, 'purpose')).trim() }; })
      .filter(p => p.amount > 0 && p.date);
  }
  function bankCnt() { const n = bankPays().length; $('bkCnt').textContent = n ? 'Надходжень: ' + n : 'Надходжень не знайдено — перевірте колонки дати й суми'; $('bkGo').disabled = !n; }
  async function bankMatch() {
    const pays = bankPays(); bk.cur = $('bkCur').value;
    $('bkList').innerHTML = '<p class="muted">Шукаю рейси…</p>';
    try { bk.res = await api('bank.match', { payments: pays }); bk.pick = {}; bk.res.payments.forEach(p => { if (p.cands[0] && p.cands[0].sure) bk.pick[p.i] = 0; }); bankRender(); }
    catch (e) { $('bkList').innerHTML = errBox(e); }
  }
  function bankRender() {
    const R = bk.res, P = R.payments, st = R.stats, fd = d => d ? d.split('-').reverse().join('.') : '';
    const card = p => { const sel = bk.pick[p.i];
      const head = '<div class="bkp"><b>' + esc(money(p.amount)) + ' ' + esc(p.cur) + '</b> · ' + esc(fd(p.date)) + ' · ' + esc(p.payer || 'платник не вказаний') + (p.code ? ' <span class="muted small">' + esc(p.code) + '</span>' : '') + '<div class="muted small bkpur">' + esc(p.purpose) + '</div></div>';
      if (p.done) return '<div class="bkrow done">' + head + '<p class="muted small">Уже розібрано раніше: ' + esc(p.done) + '</p></div>';
      const cs = p.cands.map((c, k) => '<label class="bkc"><input type="radio" name="bk' + p.i + '" value="' + k + '"' + (sel === k ? ' checked' : '') + '><span><b>' + c.trips.map(t => esc(t.trip)).join(' + ') + '</b> · ' + esc(c.trips[0].client || '') + (c.trips.length === 1 ? ' · ' + esc(c.trips[0].route || '') + (c.trips[0].unload ? ', розвант. ' + esc(fd(c.trips[0].unload)) : '') : ' · ' + c.trips.length + ' рейси') +
        ' <span class="pill ' + (c.sure ? 'st-ok' : 'st-idle') + '">' + (c.sure ? 'впевнено' : 'перевірте') + '</span></span></label>').join('');
      return '<div class="bkrow">' + head + (cs ? cs + '<label class="bkc"><input type="radio" name="bk' + p.i + '" value=""' + (sel == null ? ' checked' : '') + '><span class="muted">не цей / пропустити</span></label>' : '<p class="muted small">Рейс не знайдено — платіж лишиться нерозібраним.</p>') + '</div>'; };
    const sure = P.filter(p => !p.done && p.cands[0] && p.cands[0].sure), check = P.filter(p => !p.done && p.cands.length && !(p.cands[0].sure)), none = P.filter(p => !p.done && !p.cands.length), done = P.filter(p => p.done);
    const sec = (t, arr, open) => arr.length ? '<details class="card bksec"' + (open ? ' open' : '') + '><summary><h2>' + esc(t) + ' · ' + arr.length + '</h2></summary>' + arr.map(card).join('') + '</details>' : '';
    $('bkList').innerHTML = sec('Впевнено знайдено', sure, true) + sec('Перевірте — кілька варіантів або схожа сума', check, true) + sec('Рейс не знайдено', none, false) + sec('Уже розібрані раніше', done, false) +
      (P.length ? '' : '<p class="muted">Надходжень немає.</p>');
    $('bkList').onchange = e => { const r = e.target.closest('input[type=radio]'); if (!r) return; const i = +r.name.slice(2); if (r.value === '') delete bk.pick[i]; else bk.pick[i] = +r.value; bankSum(); };
    bankSum();
  }
  function bankSum() { const n = Object.keys(bk.pick).length, trips = Object.keys(bk.pick).reduce((a, i) => a + bk.res.payments[i].cands[bk.pick[i]].trips.length, 0);
    $('bkBar').hidden = !n; $('bkSum').textContent = n ? n + ' платежів → ' + trips + ' рейсів' : ''; }
  async function bankApply() {
    const items = Object.keys(bk.pick).map(i => { const p = bk.res.payments[i]; return { key: p.key, date: p.date, amount: p.amount, cur: p.cur, payer: p.payer, code: p.code, purpose: p.purpose, trips: p.cands[bk.pick[i]].trips.map(t => t.trip) }; });
    const n = items.reduce((a, x) => a + x.trips.length, 0);
    if (!await ask('Позначити оплаченими ' + n + ' рейсів?', 'У рейсах з\'явиться дата оплати й примітка «оплата за випискою». Зміни видно в журналі змін; помилкову позначку можна виправити в рейсі.', 'Так, позначити')) return;
    $('bkApply').disabled = true;
    try { const r = await api('bank.apply', { items }); toast('Позначено оплаченими: ' + r.paid + (r.skipped ? ', уже були розібрані: ' + r.skipped : '') + (r.errors && r.errors.length ? '. Не вдалося: ' + r.errors.join('; ') : ''), r.errors && r.errors.length ? 'err' : '');
      debts = null; board = null; try { store.set('boardCache', ''); } catch (e) {} openDebts(true); }
    catch (e) { toast(esc(errT(e)), 'err'); } finally { $('bkApply').disabled = false; }
  }

  /* ── Мої рейси й моя зарплата (ADR-081) — лише читання; «Є питання» — керівнику ── */
  let pay = null, payTab = 'pay';
  const pyUah = v => v == null || v === '' ? '—' : money(Math.round(v * 100) / 100) + ' грн';
  const pyD = d => d ? d.slice(8, 10) + '.' + d.slice(5, 7) + '.' + d.slice(0, 4) : '';
  const pyN = n => n + ' ' + (n % 10 === 1 && n % 100 !== 11 ? 'рейс' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? 'рейси' : 'рейсів');
  const MONTHS = ['січень', 'лютий', 'березень', 'квітень', 'травень', 'червень', 'липень', 'серпень', 'вересень', 'жовтень', 'листопад', 'грудень'];
  async function openPay(tab, force) {
    payTab = tab || payTab; show('mypay'); $('pyTitle').textContent = payTab === 'trips' ? 'Мої рейси' : 'Моя зарплата';
    if (!pay) pay = SCR.pay || null;
    if (!pay) $('pyBody').innerHTML = '<p class="muted">Завантажую…</p>'; else renderPay();
    try { pay = await api('my.pay', {}); scrSet('pay', pay); renderPay(); }
    catch (e) { if (pay) { renderPay(); toast(isNet(e) ? 'Немає зв\'язку — показано збережене на телефоні.' : esc(errT(e)), isNet(e) ? '' : 'err'); } else $('pyBody').innerHTML = errBox(e); }
  }
  function renderPay() {
    const d = pay, S = d.summary;
    $('pyTabs').innerHTML = '';
    [['pay', 'Зарплата'], ['trips', 'Рейси · ' + S.trips]].forEach(([k, l]) => { const b = document.createElement('button'); b.className = 'chip'; b.setAttribute('aria-pressed', String(payTab === k)); b.textContent = l; b.onclick = () => { payTab = k; $('pyTitle').textContent = k === 'trips' ? 'Мої рейси' : 'Моя зарплата'; renderPay(); }; $('pyTabs').appendChild(b); });
    const tripRow = t => '<a href="#" class="drow pyrow" data-ptrip="' + esc(t.id) + '"><div class="dmain"><b>' + esc([t.from, t.to].filter(Boolean).join(' → ') || t.id) + '</b>' +
      '<div class="muted small">' + esc(t.id) + (t.type ? ' · ' + esc(t.type) : '') + (t.load || t.unload ? ' · ' + [t.load, t.unload].filter(Boolean).map(pyD).map(esc).join('–') : '') + (t.cross ? ' · ' + esc(t.cross) : '') + '</div>' +
      (t.how ? '<div class="muted small">' + esc(t.how) + (t.special ? ' · ' + esc(t.special) : '') + '</div>' : '') + '</div>' +
      '<div class="dwhen"><b>' + (t.salary != null ? esc(pyUah(t.salary)) : '<span class="muted">ще не нараховано</span>') + '</b></div></a>';
    let h = '';
    if (payTab === 'trips') {
      const by = {}; d.trips.forEach(t => { const k = (t.load || t.unload || '').slice(0, 7) || '—'; (by[k] = by[k] || []).push(t); });
      Object.keys(by).sort().reverse().forEach(k => { const L = by[k], sum = L.reduce((a, t) => a + (t.salary || 0), 0), nm = k === '—' ? 'Без дати' : MONTHS[+k.slice(5, 7) - 1] + ' ' + k.slice(0, 4);
        h += '<section class="card dgroup"><div class="dbhead"><h2>' + esc(nm.charAt(0).toUpperCase() + nm.slice(1)) + '</h2><span class="muted small">' + pyN(L.length) + ' · нараховано ' + esc(pyUah(sum)) + '</span></div>' + L.map(tripRow).join('') + '</section>'; });
      $('pyBody').innerHTML = h || '<p class="muted">Рейсів ще немає.</p>';
    } else {
      const b = S.balance;
      h += '<section class="card pysum">' + (b ? '<div class="pybig ' + (b.sum < 0 ? 'neg' : '') + '"><span>До виплати на ' + esc(pyD(b.date)) + (b.approved === false ? ' · орієнтовно' : '') + '</span><b>' + esc(pyUah(b.sum)) + '</b></div>' +
          (b.approved === false ? '<p class="muted small">Орієнтовно: керівник ще не затвердив останній кругорейс — сума може змінитись.</p>' : '') +
          (b.sum < 0 ? '<p class="muted small">Мінус — аванси й виплати були більші за нараховане; закриється наступними рейсами.</p>' : '') : '<p class="muted">Розрахунку «до виплати» ще немає в програмі.</p>') +
        (S.fresh.sum ? '<div class="kv"><span>Нараховано за рейси ' + (S.fresh.since ? 'після ' + esc(pyD(S.fresh.since)) : '') + ' (' + pyN(S.fresh.trips) + ')</span><b>' + esc(pyUah(S.fresh.sum)) + '</b></div><p class="muted small">Увійде в наступний розрахунок керівника.</p>' : '') +
        '<div class="kv"><span>Нараховано за ' + esc(S.year) + ' рік</span><b>' + esc(pyUah(S.yearSum)) + '</b></div></section>';
      if (d.circles.length) h += '<h2 class="pyh">Кругорейси</h2>' + d.circles.map((c, i) => {
        const ts = d.trips.filter(t => c.trips.indexOf(t.id) >= 0);
        return '<details class="card pyc"' + (i === 0 ? ' open' : '') + '><summary><div><b>' + esc(pyD(c.from)) + (c.to ? ' – ' + esc(pyD(c.to)) : ' – триває') + '</b> <span class="muted small">· ' + esc(c.id) + ' · ' + pyN(ts.length) + '</span></div>' +
          '<div class="pycr"><b>' + esc(pyUah(c.salary)) + '</b>' + (c.settled ? '<span class="pill st-ok">розраховано</span>' : '') + '<span class="pill ' + (c.approved ? 'st-ok' : c.salary != null ? 'st-idle' : 'st-none') + '">' + (c.approved ? 'затверджено' : c.salary != null ? esc(c.status || 'пораховано') : 'ще не пораховано') + '</span></div></summary>' +
          (c.due ? '<div class="kv"><span>До виплати після кругорейсу (' + esc(pyD(c.due.date)) + ')</span><b>' + esc(pyUah(c.due.sum)) + '</b></div>' : '') +
          (ts.length ? ts.map(tripRow).join('') : '') +
          (c.pays.length ? '<h3>Виплати й утримання</h3>' + c.pays.map(p => '<div class="kv"><span>' + esc(pyD(p.date)) + ' · ' + esc(p.type) + (p.note ? ' — ' + esc(p.note) : '') + '</span><b>' + esc(money(p.sum)) + ' ' + esc(p.cur) + '</b></div>').join('') : '') +
          (c.text ? '<h3>Розрахунок керівника</h3><pre class="pytext">' + esc(c.text) + '</pre>' : '') +
          '<p><button class="btn" data-pask="' + esc(c.id) + '">Є питання по цьому розрахунку</button></p></details>'; }).join('');
      const other = d.pays.filter(p => !p.circle || !d.circles.some(c => c.id === p.circle));
      if (other.length) h += '<section class="card"><h2>Інші виплати, доплати, допомога</h2>' + other.slice(0, 60).map(p => '<div class="kv"><span>' + esc(pyD(p.date)) + ' · ' + esc(p.type) + (p.note ? ' — ' + esc(p.note) : '') + '</span><b>' + esc(money(p.sum)) + ' ' + esc(p.cur) + '</b></div>').join('') + '</section>';
      if (d.questions && d.questions.length) h += '<section class="card"><h2>Мої питання</h2>' + d.questions.map(q => '<div class="pyq"><div class="muted small">' + esc(pyD(q.date)) + (q.circle ? ' · ' + esc(q.circle) : '') + ' · ' + esc(q.answer ? 'є відповідь' : q.status) + '</div><p>' + esc(q.text) + '</p>' + (q.answer ? '<p class="pyans"><b>Відповідь:</b> ' + esc(q.answer) + '</p>' : '') + '</div>').join('') + '</section>';
      h += '<p class="muted small">' + esc(d.note) + '</p><p><button class="btn" data-pask="">Є питання по зарплаті</button></p>';
      $('pyBody').innerHTML = h;
    }
    $('pyBody').onclick = async e => {
      const a = e.target.closest('[data-ptrip]'); if (a) { e.preventDefault(); openTrip(a.dataset.ptrip, 'mypay'); return; }
      const q = e.target.closest('[data-pask]'); if (!q) return;
      const text = await askText(q.dataset.pask ? 'Питання по кругорейсу ' + q.dataset.pask : 'Питання по зарплаті', 'Що незрозуміло? Напр.: не врахована допомога в рейсі 231', 'Надіслати');
      if (!text) return;
      try { const r = await apiQ('pay.ask', { text, circle: q.dataset.pask, opId: 'PQ-' + newId().slice(0, 16) }, 'питання по зарплаті');
        if (r.queued) toast('Питання збережено на телефоні — надішлеться само, щойно буде зв\'язок.');
        else { if (r.questions && SCR.pay) { SCR.pay.questions = r.questions; scrSet('pay', SCR.pay); } toast('Питання надіслано керівнику. Відповідь з\'явиться тут, у «Мої питання».'); if (!$('mypay').hidden) renderPay(); } }
      catch (err) { toast(esc(err.message), 'err'); }
    };
  }

  /* ── Калькулятор рейсу / кругорейсу (Calc.gs): той самий розрахунок, що у файлі прибутковості v51 ── */
  let calcInit = null, cTrips = [];
  const CTYPES = ['Міжнародний', 'Україна', 'Україна: окремий рейс (км + дні)', 'Контейнеровоз'], CCURS = ['EUR', 'UAH', 'PLN', 'USD'];
  const grn = v => (v == null || v === '' || isNaN(v)) ? '—' : Math.round(v).toLocaleString('uk-UA') + ' грн';
  const sgn = v => (v > 0 ? '+' : '') + grn(v);
  const newTrip = () => ({ from: '', via: '', to: '', type: 'Міжнародний', freight: '', cur: 'EUR', t: '', cross: '', km: '', empty: '', queue: '', extra: '', extraCur: '', adr: false });
  /** 01.12 (команда): дата у форматі ДД.ММ.РРРР незалежно від мови браузера (поле type=date показувало mm/dd/yyyy). */
  const cDateIso = () => { const m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(String($('cDate').value).trim()); return m ? m[3] + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0') : ''; };
  const cDateShow = iso => /^\d{4}-\d\d-\d\d/.test(iso || '') ? iso.slice(8, 10) + '.' + iso.slice(5, 7) + '.' + iso.slice(0, 4) : (iso || '');
  function calcSave() { store.set('calcDraft', JSON.stringify({ trips: cTrips, truck: $('cTruck').value, date: cDateIso(), idle: $('cIdle').value })); }
  async function openCalc() {
    show('calc');
    if (!cTrips.length) { try { const d = JSON.parse(store.get('calcDraft') || 'null'); if (d && d.trips && d.trips.length) { cTrips = d.trips; $('cDate').value = cDateShow(d.date || ''); $('cIdle').value = d.idle || ''; $('cTruck').dataset.want = d.truck || ''; } } catch (e) {} }
    if (!cTrips.length) cTrips = [newTrip()];
    renderCTrips();
    if (!$('cOut').innerHTML.trim()) $('cOut').innerHTML = cEmpty();
    if (!calcInit) {
      $('cSub').textContent = 'Завантажую довідники…';
      try { calcInit = await api('calc.init'); } catch (e) { $('cSub').textContent = errT(e); return; }
    }
    const ci = calcInit, sel = $('cTruck'), want = sel.value || sel.dataset.want || '';
    sel.innerHTML = '<option value="">Середня по парку</option>' + ci.trucks.map(t => '<option value="' + esc(t.id) + '">' + esc(t.id) + (t.driver ? ' · ' + esc(t.driver) : '') + (t.pct ? ' · ' + Math.round(t.pct * 100) + '%' : '') + '</option>').join('');
    sel.value = want;
    $('cTCw').hidden = !ci.full; if (ci.params) { $('cFuelUA').placeholder = ci.params.fuel ? ci.params.fuel.toFixed(2).replace('.', ',') + ' (з параметрів)' : 'з параметрів'; $('cTarget').placeholder = '10 (за замовчуванням)'; if (ci.params.foreignFuel && ci.rates && ci.rates.EUR) $('cFuelEU').placeholder = (ci.params.foreignFuel / ci.rates.EUR).toFixed(2).replace('.', ',') + ' (з параметрів)'; if (ci.params.threshold) $('cTC').placeholder = Math.round(ci.params.threshold) + ' (парк)'; }
    $('cCities').innerHTML = ci.cities.map(c => '<option value="' + esc(c) + '">').join('');
    $('cCross').innerHTML = ci.crossings.map(c => '<option value="' + esc(c) + '">').join('');
    const r = ci.rates || {};
    const fx = v => v ? (+v).toFixed(2).replace('.', ',') : '?'; $('cSub').innerHTML = esc('Курс: 1 € = ' + fx(r.EUR) + ' грн · 1 zł = ' + fx(r.PLN) + ' грн · 1 $ = ' + fx(r.USD) + ' грн') + ' <span class="cs-src">' + esc(r.src === 'НБУ' ? 'НБУ' + (r.date ? ', ' + r.date : '') : 'курс із параметрів') + '</span>' +
      esc(' · паливо ' + (ci.params.fuel ? fx(ci.params.fuel) : '?') + ' грн/л після ПДВ · дані від ' + (ci.params.updated ? new Date(ci.params.updated).toLocaleDateString('uk-UA') : '?'));
  }
  function renderCTrips() {
    const box = $('cTrips');
    box.innerHTML = cTrips.map((t, i) => {
      const inp = (k, label, ph, extra) => '<div><label>' + label + '</label><input data-i="' + i + '" data-k="' + k + '" value="' + esc(t[k] == null ? '' : t[k]) + '" placeholder="' + esc(ph || '') + '"' + (extra || '') + '></div>';
      const sel = (k, opts) => '<select data-i="' + i + '" data-k="' + k + '">' + opts.map(o => '<option' + (t[k] === o ? ' selected' : '') + '>' + esc(o) + '</option>').join('') + '</select>';
      const more = t.via || t.cross || t.t || t.km || t.empty || t.queue || t.extra || t.adr || t.dur || t.sal || t.toll || t.noRet || t.exp;
      const shortT = t.type === 'Україна' || t.type === 'Контейнеровоз';
      return '<section class="card ctrip"><div class="ctop"><b>Рейс ' + (i + 1) + '</b>' + (t.type === 'Контейнеровоз' && cTrips.length < 12 ? '<span class="crep"><span class="small">Повторити ще</span><input data-rep-n="' + i + '" inputmode="numeric" value="1" aria-label="Скільки разів повторити рейс" maxlength="2"><span class="small">раз</span><button class="btn crep-b" data-rep="' + i + '">Додати</button></span>' : '') + (cTrips.length > 1 ? '<button class="link small" data-del="' + i + '">Прибрати</button>' : '') + '</div>' +
        '<div class="cgrid">' + inp('from', 'Звідки', 'місто завантаження', ' list="cCities" autocomplete="off"') + inp('to', 'Куди', 'місто розвантаження', ' list="cCities" autocomplete="off"') +
        '<div><label>Тип рейсу</label>' + sel('type', CTYPES) + '</div>' +
        '<div><label>Фрахт</label><div class="cfr"><input data-i="' + i + '" data-k="freight" inputmode="decimal" value="' + esc(t.freight) + '" placeholder="ставка клієнта" title="Порожньо — калькулятор підкаже, скільки назвати">' + sel('cur', CCURS) + '</div></div></div>' +
        '<details class="cmore"' + (more ? ' open' : '') + '><summary>Більше: км, черги, тривалість, зарплата, дороги, дозавантаження, АДР' + (shortT ? '' : ', перехід') + '</summary><div class="cgrid">' +
        inp('via', 'Дозавантаження', 'міста через ;', ' list="cCities"') + (shortT ? '' : inp('cross', 'Перехід (кордон)', 'найкоротший', ' list="cCross"')) +
        inp('km', 'Км (якщо знаєте точно)', 'з бібліотеки або Google', ' inputmode="decimal"') + inp('empty', 'Подача порожнем, км', i ? 'рахується сама' : 'до завантаження', ' inputmode="decimal"') +
        inp('queue', 'Черги / очікування, днів', 'типові для маршруту', ' inputmode="decimal"') + inp('t', 'Тонн', '18,7 (середнє)', ' inputmode="decimal"') +
        (shortT ? '<div><label>Дод. витрати, грн</label>' : '<div><label>Дод. витрати (TIR, T1…)</label>') + '<div class="cfr"><input data-i="' + i + '" data-k="extra" inputmode="decimal" value="' + esc(t.extra) + '" placeholder="0">' + sel('extraCur', [''].concat(CCURS)) + '</div></div>' +
        inp('dur', shortT ? 'Тривалість, годин' : 'Тривалість, днів', shortT ? 'з історії маршруту' : 'типова для маршруту', ' inputmode="decimal"') +
        inp('sal', 'Зарплата водія, грн', shortT && !t.exp ? 'ставка маршруту' : '17 % фрахту', ' inputmode="decimal"') + inp('toll', 'Дороги, грн', 'платні ділянки маршруту', ' inputmode="decimal"') +
        '<label class="cchk"><input type="checkbox" data-i="' + i + '" data-k="adr"' + (t.adr ? ' checked' : '') + '> АДР (+1 % водію)</label>' +
        (t.type === 'Контейнеровоз' ? '<label class="cchk"><input type="checkbox" data-i="' + i + '" data-k="noRet"' + (t.noRet ? ' checked' : '') + '> Без повернення порожнього контейнера</label>' : '') +
        (t.type === 'Україна' ? '<label class="cchk"><input type="checkbox" data-i="' + i + '" data-k="exp"' + (t.exp ? ' checked' : '') + '> Під експорт (зарплата 17 % фрахту)</label>' : '') + '</div></details></section>';
    }).join('');
  }
  const cEdit = e => {
    const el = e.target, i = +el.dataset.i, k = el.dataset.k; if (!k || isNaN(i) || !cTrips[i]) return;
    const val = el.type === 'checkbox' ? el.checked : el.value;
    if (cTrips[i][k] === val) return;
    cTrips[i][k] = val;
    if (k === 'type' && !cTrips[i].freight) cTrips[i].cur = val === 'Міжнародний' ? 'EUR' : 'UAH';
    if (k === 'type' || k === 'exp') renderCTrips();
    calcSave();
  };
  $('cTrips').addEventListener('input', cEdit);
  $('cTrips').addEventListener('change', cEdit);
  $('cTrips').addEventListener('click', e => { const rp = e.target.closest('[data-rep]'); if (rp) { const i = +rp.dataset.rep, n = Math.max(1, Math.min(12 - cTrips.length, (parseInt($('cTrips').querySelector('[data-rep-n="' + i + '"]').value, 10) || 1))); for (let k = 0; k < n; k++) cTrips.splice(i + 1, 0, Object.assign({}, cTrips[i])); renderCTrips(); calcSave(); return; } const d = e.target.closest('[data-del]'); if (d) { cTrips.splice(+d.dataset.del, 1); renderCTrips(); calcSave(); } });
  async function runCalc() {
    const trips = cTrips.filter(t => String(t.from).trim() && String(t.to).trim());
    if (!trips.length) { $('cOut').innerHTML = '<p class="msg">Заповніть хоча б один рейс: звідки і куди.</p>'; return; }
    busy(true); $('cGo').disabled = true;
    try {
      const r = await api('calc', { truck: $('cTruck').value, date: cDateIso(), idle: $('cIdle').value, trips, fuelUA: $('cFuelUA').value, fuelEU: (v => v > 0 && calcInit && calcInit.rates && calcInit.rates.EUR ? Math.round(v * calcInit.rates.EUR * 100) / 100 : '')(parseFloat(String($('cFuelEU').value).replace(',', '.'))), norm: $('cNorm').value, target: $('cTarget').value, perWeek: $('cPerWeek').value, tc: $('cTC').value });
      calcHistAdd(trips, r);
      $('cOut').innerHTML = calcHtml(r); if (innerWidth < 760) $('cOut').scrollIntoView({ behavior: 'smooth', block: 'start' });
      if ($('cMake')) $('cMake').onclick = () => { const t = trips[0], pre = { 'Звідки': t.from, 'Куди': t.to };
        if (cDateIso()) pre['Дата завантаження'] = cDateIso();
        if (t.freight) { pre['Фрахт'] = String(t.freight).replace(/[^\d.,]/g, ''); pre['Валюта'] = t.cur || 'EUR'; }
        else { const pp = r.price && r.price.trips && r.price.trips.find(x => x.n === 1); if (pp && pp.target) { pre['Фрахт'] = String(Math.round(pp.target)); pre['Валюта'] = pp.cur || 'EUR'; } }
        if (t.cross) pre['Перехід'] = t.cross; else if (t.type === 'Контейнеровоз') pre['Перехід'] = 'Контейнеровоз';
        if (t.via) pre['Звідки'] = t.from + ' → ' + t.via; if (t.t) pre['Тонн'] = t.t; if (t.adr) pre['АДР'] = 'так';
        tripForm(null, { truck: $('cTruck').value, preset: pre }); };
      if (innerWidth < 1100) $('cOut').scrollIntoView({ behavior: smooth(), block: 'start' });
    } catch (e) { $('cOut').innerHTML = errBox(e); }
    finally { busy(false); $('cGo').disabled = false; }
  }
  // v57.1: два стовпці — ліворуч що їдемо, праворуч великий результат; поки не пораховано — що тут буде
  // крок 3 вкладок (08.12): розрахунки на пристрої не зберігаються — замість великої порожньої картки компактна підказка, що ввести
  /* 3-тє коло: останні 5 розрахунків на пристрої (маршрут, км, ціна/км, результат; логісту — без прибутку), стираються при виході */
  const calcHistGet = () => { try { const a = JSON.parse(store.get('calcHist') || '[]'); return Array.isArray(a) && a.login === undefined ? a.filter(x => x && x.login === (me && me.login)) : []; } catch (e) { return []; } };
  function calcHistAdd(trips, r) {
    try {
      const pp = r.price && r.price.trips && r.price.trips.find(x => x.n === 1), cur = (pp && pp.cur) || trips[0].cur || 'EUR', km = typeof r.km === 'number' ? r.km : null;
      const price = trips[0].freight ? parseFloat(String(trips[0].freight).replace(/\s/g, '').replace(',', '.')) : pp && pp.target ? Math.round(pp.target) : null;
      const res = r.p1 === undefined ? '' : r.verdict && r.verdict.kind === 'price' ? 'ціна для клієнта' : r.result >= 0 ? 'вигідно' : r.verdict && r.verdict.kind === 'cover' ? 'не покриває витрат' : 'збитково';
      const e = { login: me && me.login, at: Date.now(), route: trips.map(t => t.from + ' → ' + t.to).join(' · '), km, price, cur, perKm: price && km ? Math.round(price / km * 100) / 100 : null, res,
        inp: { trips: trips.map(t => Object.assign({}, t)), truck: $('cTruck').value, date: cDateIso(), idle: $('cIdle').value } };
      const a = calcHistGet().filter(x => x.route !== e.route); a.unshift(e); store.set('calcHist', JSON.stringify(a.slice(0, 5)));
    } catch (er) {}
  }
  function calcHistHtml() {
    const H = calcHistGet(); if (!H.length) return '';
    const C = c => CUR_S[c] || c || '';
    return '<section class="card chist"><h2>Останні розрахунки</h2><ul>' + H.map((e, i) => '<li><button type="button" class="chist-r" data-chist="' + i + '" title="Відновити поля цього розрахунку"><b>' + esc(e.route) + '</b><small>' +
      esc([e.km ? e.km.toLocaleString('uk-UA') + ' км' : '', e.price ? Math.round(e.price).toLocaleString('uk-UA') + ' ' + C(e.cur) : '', e.perKm ? e.perKm.toLocaleString('uk-UA') + ' ' + C(e.cur) + '/км' : '', e.res, new Date(e.at).toLocaleDateString('uk-UA', { day: '2-digit', month: '2-digit' })].filter(Boolean).join(' · ')) + '</small></button></li>').join('') + '</ul></section>';
  }
  const cEmpty = () => calcHistHtml() || cEmpty0();
  const cEmpty0 = () => '<section class="card cempty"><h2>Результат з’явиться тут</h2><ol><li><b>Звідки й куди</b> — місто завантаження й розвантаження</li>' +
    '<li><b>Фрахт</b> — або залиште порожнім, і калькулятор назве ціну для клієнта</li><li>«<b>Порахувати</b>» — км, дні, черги, прибутковість і «Створити рейс з цього»</li></ol></section>';
  /** v57.1 (01.12, власниця): логісту не показуємо прибуток у гривнях — лише чи вигідно і умовний рівень рейсу (100 % = середнє фірми). */
  function calcHtmlL(r) {
    // 01.12 (власниця + команда): логісту — ціни у валюті рейсу, без прибутку й відсотків. «Назвати клієнту» / «не нижче»; якщо фрахт вписано — оцінка одним словом.
    const q = r.quote, C = q ? (CUR_S[q.cur] || q.cur) : '€', m = x => x == null ? '—' : Math.round(x).toLocaleString('uk-UA') + ' ' + C, pk = x => x == null ? '' : ' <small>≈ ' + x.toLocaleString('uk-UA', { maximumFractionDigits: 2 }) + ' ' + C + '/км</small>';
    const stale = r.params && r.params.stale ? '<span class="cstale">паливо й витрати від ' + esc(r.params.updated ? new Date(r.params.updated).toLocaleDateString('uk-UA') : '—') + ' — ціну перевірте</span>' : '';
    const pct = x => x == null ? '—' : (x * 100).toFixed(1).replace('.', ',') + ' %', pcl = x => x == null ? '' : x < 0 ? 'neg' : x < 0.05 ? 'low' : '';
    let h = '<section class="card cres cq">';
    // 01.12 (власниця): прибутковість у % — лише коли ставку клієнта вписано по всіх рейсах (команда: без фрахту % вводить в оману)
    const hasF = r.trips.every(t => t.freight > 0), many = r.trips.length > 1, uaV = r.trips.every(t => /Україна|Контейнер/.test(t.type || '')) ? ' (з ПДВ)' : r.trips.every(t => !/Україна|Контейнер/.test(t.type || '')) ? ' (без ПДВ)' : '', dc = x => String(x).replace('.', ',');
    if (hasF && r.margin != null) h += '<div class="cpm"><div class="cpm-main ' + pcl(r.margin) + '"><span>Прибутковість ' + (many ? 'кругорейсу' : 'рейсу') + '</span><b>' + pct(r.margin) + '</b><small>' + (r.target ? 'бажана ' + Math.round(r.target * 100) + ' % · ' : '') + 'з кожних 100 грн фрахту без ПДВ ' + (r.margin >= 0 ? 'лишається ' + Math.round(r.margin * 100) + ' грн' : 'бракує ' + Math.round(-r.margin * 100) + ' грн') + '</small></div></div>';
    const sec = hasF && r.margin != null ? ' sec' : '';
    if (!q) h += '<div class="cverdict">Не вдалося порахувати ціну — перевірте км і рейси</div>';
    else if (q.now == null) h += '<div class="cq-main' + sec + '"><span>Назвати клієнту' + uaV + '</span><b>' + m(q.ask) + '</b>' + pk(q.perKm.ask) + '</div>' +
      '<small class="cq-why">ставку клієнта не вписано — показано, скільки назвати (із запасом на торг) і нижче чого не опускатися</small>' + '<div class="cq-row"><span>Звичайна ціна</span><b>' + m(q.norm) + '</b></div><div class="cq-row min"><span>Не нижче</span><b>' + m(q.min) + '</b><small>це рейс «у нуль»: нижче — не покриває витрат фірми, лише з погодженням керівника</small></div>';
    else { const dn = q.now - q.norm, G = { good: ['good', dn ? 'на ' + m(dn) + ' вище звичайної ціни' : 'дорівнює звичайній ціні'], ok: ['ok', 'на ' + m(-dn) + ' нижче звичайної, але вище мінімуму'], low: ['low', 'нижче мінімуму на ' + m(q.min - q.now) + ' — брати лише з погодженням керівника'] }[q.grade];
      h += '<div class="cq-main ' + G[0] + sec + '"><span>' + (many ? 'Ставка клієнта разом' : 'Ставка клієнта') + uaV + '</span><b>' + m(q.now) + '</b>' + pk(q.perKm.now) + '<small>' + G[1] + '</small></div>' +
        '<div class="cq-row"><span>Звичайна ціна</span><b>' + m(q.norm) + '</b></div><div class="cq-row min"><span>Не нижче</span><b>' + m(q.min) + '</b></div>'; }
    if (r.week) h += '<div class="cweek"><b>Тиждень: ' + r.week.trips + ' ' + plural(r.week.trips, 'рейс', 'рейси', 'рейсів') + ' · прибутковість ' + pct(r.week.margin) + '</b><small>машина зайнята ' + String(r.week.busy).replace('.', ',') + ' дн. з 7, вільна ' + String(r.week.free).replace('.', ',') + ' дн. · за місяць ≈ ' + r.week.month.trips + ' ' + plural(r.week.month.trips, 'рейс', 'рейси', 'рейсів') + '<br>нижче, ніж у рейсу, бо враховано й вільні дні машини</small></div>';
    h += stale + '<p class="muted small">' + esc(r.route) + ' · ' + r.km.toLocaleString('uk-UA') + ' км · ' + (r.trips.every(t => t.hours != null) ? dc(r.trips.reduce((a, t) => a + t.hours, 0)) + ' год' : '≈ ' + dc(r.days.all) + ' дн. (дорога ' + dc(r.days.road) + (r.days.queue ? ' + черги ' + dc(r.days.queue) : '') + (r.days.idle ? ' + простій ' + dc(r.days.idle) : '') + ')') + '</p>' + (many ? '<div class="cpm cpm-legs"><b>По рейсах</b>' + r.trips.map(t => { const k = q && q.km ? t.km / q.km : 0, soft = t.margin < 0 && r.margin >= 0; return '<div class="cpm-row"><span>' + t.n + '. ' + esc(t.route) + '<small>' + (t.hours != null ? String(t.hours).replace('.', ',') + ' год' : String(t.days).replace('.', ',') + ' дн.' + (t.queue ? ' + черги ' + String(t.queue).replace('.', ',') : '')) + (t.empty ? ' + подача ' + t.empty + ' км' : '') + (t.freight > 0 ? ' · фрахт ' + grn(t.freight) : '') + (q ? ' · звичайна ' + m(q.norm * k) + ', не нижче ' + m(q.min * k) : '') + '</small></span>' + (hasF && t.margin != null ? '<b class="' + (soft ? '' : pcl(t.margin)) + '">' + pct(t.margin).replace('-', '−') + '</b>' : '') + '</div>'; }).join('') +
      (hasF && r.margin >= 0 && r.trips.some(t => t.margin < 0) ? '<small class="cq-why">Рейс у мінусі окремо, але кругорейс його перекриває — оцінюйте разом.</small>' : '') + (q ? '<small class="cq-why">Звичайна і «не нижче» по рейсах — розподіл за кілометрами, орієнтир.</small>' : '') + '</div>' : '');
    if (canTrip() && !me.viewAs) h += '<button class="primary cmk" id="cMake">Створити рейс з цього</button>';
    h += '</section>';
    (r.notes || []).forEach(n => h += '<p class="cnote">' + esc(n) + '</p>');
    if (r.exportNeed) h += '<div class="cinfo"><b>Експорт без зворотного рейсу.</b> Імпорт назад (≈ ' + r.exportNeed.km.toLocaleString('uk-UA') + ' км) має дати щонайменше <b>' + r.exportNeed.zero.toLocaleString('uk-UA') + ' €</b>, звично — <b>' + r.exportNeed.bench.toLocaleString('uk-UA') + ' €</b>.</div>';
    h += '<details class="cdet"><summary>Деталі розрахунку: км і дні по рейсах</summary><div class="tablewrap"><table class="ctable"><thead><tr><th>Рейс</th><th class="n">Км</th><th class="n">Днів</th></tr></thead><tbody>' +
      r.trips.map(t => '<tr><td>' + t.n + '. ' + esc(t.route) + '<div class="muted small">' + esc(t.type) + (t.kmSrc ? ' · км: ' + esc(t.kmSrc) : '') + '</div></td><td class="n">' + t.km.toLocaleString('uk-UA') + (t.empty ? '<div class="muted small">порожнем ' + t.empty + '</div>' : '') + '</td><td class="n">' + t.days + (t.queue ? ' + ' + t.queue + ' черги' : '') + '</td></tr>').join('') + '</tbody></table></div></details>';
    return h;
  }
  function calcHtml(r) {
    if (r.p1 === undefined) return calcHtmlL(r);   // 01.12: логіст — без сум прибутку
    const v = r.verdict || {}, ok = r.result >= 0, pct = x => (Math.round(x * 1000) / 10).toLocaleString('uk-UA') + ' %';
    const head = v.kind === 'price' ? 'Ціну для клієнта розраховано — дивіться нижче' : ok ? '✔ Вигідно. Запас ≈ ' + v.eur.toLocaleString('uk-UA') + ' € фрахту'
      : v.kind === 'cover' ? '◐ Повних витрат фірми не покриває (не вистачає ≈ ' + v.eur.toLocaleString('uk-UA') + ' €), але це краще, ніж машині стояти, на ' + grn(r.vsIdle)
      : '✖ Збитково. Щоб вийти в нуль, фрахт має бути більшим на ≈ ' + v.eur.toLocaleString('uk-UA') + ' €';
    const m = (label, val, sub, neg) => '<div class="cm' + (neg ? ' neg' : '') + '"><span>' + label + '</span><b>' + val + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</div>';
    const max = Math.max(r.bench * 1.4, r.perDay, r.threshold * 1.2, 1), pos = x => Math.max(0, Math.min(100, x / max * 100)).toFixed(1) + '%';
    let h = '<section class="card cres ' + (v.kind === 'price' ? '' : ok ? 'ok' : v.kind === 'cover' ? 'mid' : 'bad') + '"><div class="cverdict">' + head + '</div><div class="cmetrics">' +
      m('Прибуток після прямих витрат', grn(r.p1), (r.p1km || 0).toLocaleString('uk-UA') + ' грн/км', r.p1 < 0) +
      m('Утримання, амортизація й відсотки, черги, простій', grn(-r.other), r.days.all + ' дн. машини' + (r.queueMoney ? ' · з них паливо й витрати водія в черзі ' + grn(r.queueMoney) : ''), false) +
      m('Результат', grn(r.result), 'рентабельність ' + pct(r.margin) + ' · ' + (r.reskm || 0).toLocaleString('uk-UA') + ' грн/км', r.result < 0) +
      m('Прибуток на день машини', grn(r.perDay), 'поріг ' + grn(r.threshold) + ' · середнє фірми ' + grn(r.bench), r.perDay < r.threshold) + '</div>' +
      '<div class="cbar" title="Прибуток після прямих на день машини"><i style="width:' + pos(r.perDay) + '"></i><em style="left:' + pos(r.threshold) + '" data-l="поріг"></em><em' + (Math.abs(r.bench - r.threshold) < max * 0.15 ? ' class="up"' : '') + ' style="left:' + pos(r.bench) + '" data-l="середнє"></em></div>' +
      '<p class="muted small">' + esc(r.route) + ' · ' + r.km.toLocaleString('uk-UA') + ' км · ' + r.days.road + ' дн у дорозі + ' + r.days.queue + ' дн черг + ' + r.days.idle + ' дн простою · фрахт ' + grn(r.freight) + (r.vat ? ' (ПДВ ' + grn(r.vat) + ')' : '') + '</p>';
    if (r.range) h += '<p class="small">Звичайний розкид км на цих маршрутах (8 з 10 минулих рейсів): результат від <b>' + grn(r.range.lo) + '</b> до <b>' + grn(r.range.hi) + '</b>.</p>';
    if (r.worse != null && v.kind !== 'price') h += '<p class="small muted">Якщо піде гірше (км +15 %, на 2 дні довше, паливо +5 %, простій удвічі довший — так буває приблизно в 1 з 5 рейсів): ' + grn(r.worse) + '.</p>';
    if (r.week) h += '<div class="cweek"><b>Тиждень: ' + r.week.trips + ' ' + plural(r.week.trips, 'рейс', 'рейси', 'рейсів') + ' · результат ' + grn(r.week.res) + ' (' + (r.week.margin != null ? pct(r.week.margin) : '—') + ')</b><small>фрахт без ПДВ ' + grn(r.week.net) + ' · машина зайнята ' + String(r.week.busy).replace('.', ',') + ' дн. з 7, вільна ' + String(r.week.free).replace('.', ',') + ' дн. · за місяць ≈ ' + r.week.month.trips + ' ' + plural(r.week.month.trips, 'рейс', 'рейси', 'рейсів') + ', результат ' + grn(r.week.month.res) + '</small></div>';
    if (canTrip() && !me.viewAs) h += '<button class="primary cmk" id="cMake">Створити рейс з цього</button>';
    h += '</section>';
    (r.notes || []).forEach(n => h += '<p class="cnote">' + esc(n) + '</p>');
    if (r.params && r.params.stale) h += '<p class="cnote">Середні показники (паливо, утримання, норми) старші за 35 днів — результат може відставати від сьогоднішніх цін.</p>';
    if (r.price) {
      if (r.price.error) h += '<p class="cnote">Наша ціна: ' + esc(r.price.error) + '</p>';
      else h += '<div class="cinfo"><b>Наша ціна для клієнта</b> (прибутковість ' + Math.round(r.price.target * 100) + ' %): ' + r.price.trips.map(p => 'рейс ' + p.n + ' — <b>' + p.target.toLocaleString('uk-UA') + ' ' + esc(CUR_S[p.cur] || p.cur) + '</b> (у нуль ' + p.zero.toLocaleString('uk-UA') + ', мінімум, що покриває лише прямі витрати, ' + p.min.toLocaleString('uk-UA') + ')').join('; ') + ' · ' + r.price.perKm + ' грн/км.</div>';
    }
    if (r.exportNeed) h += '<div class="cinfo"><b>Експорт без зворотного рейсу.</b> Щоб кругорейс окупився, типовий імпорт назад (≈ ' + r.exportNeed.km.toLocaleString('uk-UA') + ' км, ' + r.exportNeed.days + ' дн.) має дати щонайменше <b>' + r.exportNeed.zero.toLocaleString('uk-UA') + ' €</b>; щоб вийти на середнє фірми — <b>' + r.exportNeed.bench.toLocaleString('uk-UA') + ' €</b>. Додайте імпорт «+ рейс», щоб порахувати точно.</div>';
    (r.uaVsEmpty || []).forEach(u => { if (u.gain > 0) h += '<div class="cinfo">Рейс ' + u.n + ' по Україні: якщо машині все одно треба туди доїхати, порожній переїзд тих самих ' + u.km.toLocaleString('uk-UA') + ' км коштував би ≈ ' + grn(u.empty) + ', тож цей рейс <b>на ' + grn(u.gain) + ' кращий</b>.</div>'; });
    if (v.kind !== 'price' && r.vsIdle != null && !ok) h += '<div class="cinfo">Проти простою: якщо не брати цей рейс і машина стоятиме ті самі ' + r.days.all + ' дн., фірма ' + (r.vsIdle > 0 ? 'втратить ще <b>' + grn(r.vsIdle) + '</b>' : 'втратить менше на <b>' + grn(-r.vsIdle) + '</b> — рейс гірший за простій') + '. Утримання й кредит платимо в обох випадках.</div>';
    const full = !!r.lines;
    h += '<div class="tablewrap"><table class="ctable"><thead><tr><th>Рейс</th><th class="n">Км</th><th class="n">Днів</th><th class="n">Фрахт</th>' + (full ? '<th class="n">Паливо</th><th class="n">Дороги</th><th class="n">ЗП водія</th>' : '') + '<th class="n">Результат</th></tr></thead><tbody>' +
      r.trips.map(t => '<tr><td>' + t.n + '. ' + esc(t.route) + '<div class="muted small">' + esc(t.type) + '</div></td><td class="n">' + t.km.toLocaleString('uk-UA') + (t.empty ? '<div class="muted small">порожнем ' + t.empty + '</div>' : '') + (t.kmSrc ? '<div class="muted small">' + esc(t.kmSrc) + '</div>' : '') + '</td><td class="n">' + String(t.days).replace('.', ',') + (t.queue ? ' + ' + String(t.queue).replace('.', ',') : '') + '</td><td class="n">' + grn(t.freight) + '</td>' +
        (full ? '<td class="n">' + grn(t.fuel) + '<div class="muted small">' + t.litres + ' л</div></td><td class="n">' + grn(t.tolls) + '</td><td class="n">' + grn(t.salary) + (t.pct ? '<div class="muted small">' + Math.round(t.pct * 1000) / 10 + ' %</div>' : '') + '</td>' : '') + '<td class="n"><b class="' + (t.res < 0 ? 'neg' : '') + '">' + (t.res != null ? grn(t.res) : '—') + '</b>' + (t.margin != null ? '<div class="muted small">' + pct(t.margin) + '</div>' : '') + (t.p1 != null ? '<div class="muted small">після прямих ' + grn(t.p1) + '</div>' : '') + (t.hours != null ? '<div class="muted small">' + String(t.hours).replace('.', ',') + ' год</div>' : '') + '</td></tr>').join('') + '</tbody></table></div>';
    if (full) {
      const L = r.lines, row = (k, v) => '<div class="kv"><span>' + k + '</span><b>' + sgn(v) + '</b></div>';
      h += '<div class="tgrid" style="margin-top:12px"><section class="card"><h2>Розшифровка (керівник)</h2>' +
        row('Фрахт', r.freight) + (r.vat ? row('− ПДВ з виручки (Україна, контейнери)', -r.vat) : '') + row('− Паливо (' + r.litres.toLocaleString('uk-UA') + ' л по ' + r.fuelPrice + ' грн/л, за кордоном ' + r.litresAbroad + ' л)', L.fuel) + row('− AdBlue', L.adblue) +
        row('− Дороги і збори', L.tolls) + row('− Зарплата водія', L.salary) + row('− Витрати водія в дорозі', L.driver) + row('− Запчастини, шини, ремонти', L.parts) +
        row('− Податок 1,2 %', L.tax) + row('− Необліковані (резерв)', L.unacc) + (L.extra ? row('− Дод. витрати', L.extra) : '') +
        '<div class="kv big"><span>Прибуток після прямих</span><b>' + sgn(r.p1) + '</b></div></section><section class="card"><h2>Час машини</h2>' +
        row('− Утримання й кредит за дні в дорозі (' + r.days.road + ' × ' + grn(r.tc) + ')', r.timeRoad) + row('− Черги (' + r.days.queue + ' дн.: утримання, паливо, витрати водія)', r.queueCost) +
        row('− Простій після (' + r.days.idle + ' дн.)', r.idleCost) + '<div class="kv big ' + (r.result >= 0 ? 'ok' : 'bad') + '"><span>Результат</span><b>' + sgn(r.result) + '</b></div>' +
        '<div class="kv"><span>Амортизація й відсотки — уже в утриманні за день (' + grn(r.tc) + '), тіло кредиту не рахується</span><b></b></div></section></div>';
    }
    return h;
  }
  $('cOut').addEventListener('click', e => { const b = e.target.closest('[data-chist]'); if (!b) return; const h = calcHistGet()[+b.dataset.chist]; if (!h || !h.inp) return;
    cTrips = h.inp.trips.map(t => Object.assign(newTrip(), t)); $('cDate').value = cDateShow(h.inp.date || ''); $('cIdle').value = h.inp.idle || ''; if (h.inp.truck != null) $('cTruck').value = h.inp.truck; renderCTrips(); calcSave(); toast('Поля відновлено — натисніть «Порахувати»'); });
  $('cAdd').onclick = () => { if (cTrips.length >= 12) return; const prev = cTrips[cTrips.length - 1]; const t = newTrip(); if (prev && prev.to) t.from = ''; cTrips.push(t); renderCTrips(); calcSave(); };
  $('cGo').onclick = runCalc;
  $('cClear').onclick = async () => { if (!await ask('Очистити калькулятор?', 'Усі введені рейси буде стерто.', 'Так, очистити', true)) return; cTrips = [newTrip()]; $('cIdle').value = ''; $('cDate').value = ''; $('cOut').innerHTML = ''; renderCTrips(); calcSave(); };
  ['cTruck', 'cDate', 'cIdle'].forEach(id => $(id).addEventListener('change', calcSave));
  $('cDate').addEventListener('input', e => { const d = e.target.value.replace(/\D/g, '').slice(0, 8); e.target.value = d.length > 4 ? d.slice(0, 2) + '.' + d.slice(2, 4) + '.' + d.slice(4) : d.length > 2 ? d.slice(0, 2) + '.' + d.slice(2) : d; });

  /* 3-тє коло: «Хто має доступ» (codes.people; адмін, керівник) — групи Офіс / Водії, клік підставляє людину в «Кому»; нижче — останні видачі */
  async function codesPeople() {
    const box = $('codesPeople'); if (!box) return;
    if (!me || ['адмін', 'керівник'].indexOf(me.role) < 0) { box.hidden = true; return; }
    box.hidden = false; box.innerHTML = '<h2>Хто має доступ</h2><p class="muted small">Завантажую…</p>';
    let r; try { r = await api('codes.people'); } catch (e) { box.innerHTML = '<h2>Хто має доступ</h2>' + errBox(e); return; }
    const P = r.people || [], L = (r.log || []).slice(0, 8);
    const row = x => '<button type="button" class="cp-r" data-cpw="' + esc(x.kind === 'driver' ? x.id + ' — ' + x.name : x.id) + '" title="Підставити в «Кому»"><span class="cp-n"><b>' + esc(x.name || x.id) + '</b><small>' + esc(x.role || (x.kind === 'driver' ? 'водій' : '')) + (x.kind === 'driver' ? ' · ' + esc(x.id) : '') + '</small></span>' +
      (x.perm ? '<span class="cp-tag">постійний код</span>' : '') + '<span class="cp-l">' + (x.last ? 'востаннє ' + esc(dd(String(x.last).slice(0, 10))) : 'ще не заходив') + '</span></button>';
    const grp = (k, t) => { const g = P.filter(x => x.kind === k); return g.length ? '<h3 class="cp-h">' + t + ' <span class="muted">' + g.length + '</span></h3><div class="cp-l0">' + g.map(row).join('') + '</div>' : ''; };
    box.innerHTML = '<h2>Хто має доступ</h2>' + (P.length ? grp('office', 'Офіс') + grp('driver', 'Водії') : '<p class="muted small">Поки нікого.</p>') +
      '<h3 class="cp-h">Останні видачі</h3>' + (L.length ? '<ul class="cp-log">' + L.map(e => '<li><span>' + esc(e.what || '') + ' · <b>' + esc(e.who || '') + '</b></span><small>' + esc(e.at ? tkTime(e.at) : '') + (e.by ? ' · ' + esc(e.by) : '') + '</small></li>').join('') + '</ul>' : '<p class="muted small">Ще не видавали.</p>');
    box.querySelectorAll('[data-cpw]').forEach(b => b.onclick = () => { $('worker').value = b.dataset.cpw; $('worker').focus(); });
  }
  async function openCodes() {
    show('codes'); codesPeople(); $('issued').hidden = true; $('issued').innerHTML = ''; $('worker').value = ''; if ($('permBox')) $('permBox').hidden = !(me && me.role === 'адмін');
    try {
      const out = await api('list', { sheet: 'Працівники' });
      $('workers').innerHTML = '';
      out.rows.filter(r => r['Працює'] !== false).forEach(r => {
        const o = document.createElement('option'); o.value = r['Працівник ID'] + ' — ' + r['Прізвище']; $('workers').appendChild(o);
      });
    } catch (e) { /* список не обов'язковий — можна вписати вручну */ }
    try {   // v56.3: офісні працівники (логісти, бухгалтер, керівник) — код за поштою; сервер це вміє з v4x, тепер видно у списку
      const u = await api('list', { sheet: 'Користувачі' });
      (u.rows || []).forEach(r => { const em = String(Object.values(r).find(v => /@/.test(String(v))) || '').trim(); if (!em) return;
        const o = document.createElement('option'); o.value = em; o.label = [r['Імʼя'] || r["Ім'я"] || r['Прізвище'] || '', r['Роль'] || ''].filter(Boolean).join(' · '); $('workers').appendChild(o); });
    } catch (e) { /* немає доступу до користувачів — пошту можна вписати вручну */ }
  }

  async function issue() {
    const v = $('worker').value.trim(); if (!v) return;
    const who = /@/.test(v) ? v : v.split(' ')[0];
    busy(true);
    try {
      const out = await api('issueCode', { workerId: who });
      $('issued').hidden = false;
      $('issued').innerHTML = '<div class="muted">Код для ' + esc(out.name) + ':</div><div class="big">' + out.code + '</div>' +
        '<div class="muted small">Одноразовий, діє ' + out.validHours + ' год. Вхід: app.lcorp.com.ua</div>';
    } catch (e) { toast(esc(errT(e)), 'err'); } finally { busy(false); }
  }
  /** 03.12 (власниця): постійний код офісному працівникові — видає й відкликає лише адмін. */
  async function issuePerm(mode) {
    const v = $('worker').value.trim(); if (!/@/.test(v)) { toast('Постійний код — лише офісному працівникові: оберіть або впишіть його пошту', 'err'); return; }
    if (mode === 'on' && !confirm('Видати постійний код для ' + v + '?\nЯкщо в людини вже був постійний код, він перестане діяти.')) return;
    if (mode === 'off' && !confirm('Відкликати постійний код ' + v + ' і закрити вхід на всіх пристроях?')) return;
    busy(true);
    try {
      const out = await api('issueCode', { workerId: v, perm: mode });
      $('issued').hidden = false;
      $('issued').innerHTML = mode === 'on'
        ? '<div class="muted">Постійний код для ' + esc(out.name) + ':</div><div class="big">' + esc(String(out.code).replace(/(\d{4})(\d{3})(\d{3})/, '$1 $2 $3')) + '</div><div class="muted small">Не згорає. Показується лише зараз — передайте людині особисто й не зберігайте в листуванні. Вхід: app.lcorp.com.ua' + (out.replaced ? ' · попередній код скасовано, вхід на всіх пристроях закрито (' + (out.closed || 0) + ')' : '') + '</div>'
        : '<div class="muted">' + esc(out.name) + ': ' + (out.revoked ? 'постійний код відкликано' : 'постійного коду не було') + ' · закрито сесій: ' + out.closed + '</div>';
    } catch (e) { toast(esc(errT(e)), 'err'); } finally { busy(false); }
  }
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ── Вхід ── */
  async function loginCode(e) {
    e.preventDefault();
    const code = $('code').value.replace(/\D/g, '');
    if (code.length !== 6 && code.length !== 10) { $('loginMsg').textContent = 'Код — 6 цифр (постійний — 10)'; return; }
    busy(true);
    try { enter(await api('login.code', { code })); $('code').value = ''; }
    catch (err) { $('loginMsg').textContent = err.message; } finally { busy(false); }
  }

  let googleLoaded = false;
  function loadGoogle() {
    $('googleBox').hidden = false;
    if (googleLoaded) return; googleLoaded = true;
    const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
    s.onload = () => {
      google.accounts.id.initialize({ client_id: CFG.GOOGLE_CLIENT_ID, callback: async r => {
        busy(true);
        try { enter(await api('login.google', { idToken: r.credential })); }
        catch (err) { $('loginMsg').textContent = err.message; } finally { busy(false); }
      } });
      google.accounts.id.renderButton($('googleBtn'), { theme: 'outline', size: 'large', text: 'signin_with', locale: 'uk', width: 300 });
    };
    document.head.appendChild(s);
  }

  async function logout(silent) {
    if (store.get('tokenAdmin') && !viewBacking) return viewBack();                     // у перегляді «Вийти» / сесія скінчилась — назад до входу адміна (v48)
    if (!silent) { let ep = ''; try { const reg = navigator.serviceWorker && await Promise.race([navigator.serviceWorker.ready, new Promise(r => setTimeout(r, 1500))]); const sub = reg && reg.pushManager && await reg.pushManager.getSubscription(); ep = sub ? sub.endpoint : ''; } catch (e) {}
      try { await api('logout', { endpoint: ep }); } catch (e) {} }   // вимкнути сповіщення лише цього телефона, не напарника (безпека-10)
    // черга НЕ стирається: записи прив'язані до входу й надішлються, коли ця людина увійде знову (критик У3, QA-8)
    const lg = me && me.login;
    // 3-тє коло: останні розрахунки — фінансові, не лишаємо після виходу
    store.del('token'); store.del('me'); store.del('homeDrv'); store.del('boardCache'); store.del('calcHist'); store.del('calcDraft'); if (lg) { store.del('homeL_' + lg); store.del('boss2_' + lg); store.del('k3_' + lg); store.del('l2_' + lg); } k3 = null; board = null; homeL = null; panel = null; boss2 = null; boss2Err = ''; boss2At = 0;   // v51: борги клієнтів (home.boss2) не лишаються на пристрої
    navBadge = {};
    if (lg) { store.del('tacho_' + lg); kvDel('scr_' + lg); kvDel('draft_exp_' + lg); kvDel('draft_tdoc_' + lg); kvDel('draft_rpt_' + lg); } kvDel('rmpd'); RMPD_MEM = null; store.del('rmpdFile');   // приватне — не лишаємо на телефоні (безпека-11)
    Object.keys(localStorage).filter(k => /^rmpdSeen_|^hint_/.test(k)).forEach(k => store.del(k));
    me = null; SCR = {};
    showLogin(silent ? 'Сесія завершилась — увійдіть ще раз.' + (OB.length ? ' На телефоні є не надіслані записи (' + OB.length + ') — після входу вони надішлються.' : '') : '');
  }

  /* ── Старт ── */
  $('codeForm').addEventListener('submit', loginCode);
  $('logout').onclick = () => askLogout();
  /* ── Розмір шрифту (UX P2): звичайний → великий → дуже великий; запам'ятовується на цьому пристрої ── */
  const ZOOMS = [['1', 'звичайний'], ['1.2', 'великий'], ['1.4', 'дуже великий']];
  function applyZoom(z) { const d = document.documentElement; if (z === '1') { d.style.removeProperty('--zoom'); delete d.dataset.zoom; } else { d.style.setProperty('--zoom', z); d.dataset.zoom = z; } }
  // «Аа» — одне велике вікно: розмір шрифту трьома кнопками (видно, який зараз) і тема. Замість дрібних «◐ Авто» й «Аа» в шапці.
  $('fontBtn').onclick = () => {
    const cur = store.get('fontScale') || '1', th = store.get('theme') || 'auto';
    const w = document.createElement('div'); w.className = 'ask-wrap'; w.innerHTML = '<div class="ask viewbox" role="dialog" aria-modal="true" aria-label="Вигляд"><h2>Розмір тексту</h2><div class="zgrid">' +
      ZOOMS.map((z, i) => '<button class="zbtn" data-z="' + z[0] + '" aria-pressed="' + (z[0] === cur) + '"><b style="font-size:' + (16 + i * 5) + 'px">Аа</b><span>' + z[1] + '</span></button>').join('') + '</div>' +
      '<h2>Кольори</h2><div class="zgrid">' + [['auto', 'Самі (день / ніч)'], ['light', 'Світлі'], ['dark', 'Темні']].map(t => '<button class="zbtn" data-th="' + t[0] + '" aria-pressed="' + (t[0] === th) + '"><span>' + t[1] + '</span></button>').join('') + '</div>' +
      '<div class="ask-btns one"><button class="primary" data-x>Готово</button></div></div>';
    document.body.appendChild(w);
    w.onclick = e => {
      if (e.target === w || e.target.closest('[data-x]')) return w.remove();
      const z = e.target.closest('[data-z]'), t = e.target.closest('[data-th]');
      if (z) { store.set('fontScale', z.dataset.z); applyZoom(z.dataset.z); w.querySelectorAll('[data-z]').forEach(x => x.setAttribute('aria-pressed', String(x === z))); }
      if (t) { store.set('theme', t.dataset.th); applyTheme(); w.querySelectorAll('[data-th]').forEach(x => x.setAttribute('aria-pressed', String(x === t))); }
    };
  };

  /* ── Підказки при першому вході (UX P2): 3 короткі картки, один раз на пристрої для кожної ролі ── */
  const TOURS = {
    'водій': [['Головна кнопка', 'Велика темна кнопка — це те, що сталося зараз: «Я на завантаженні», «Замитнився»… Натисніть, коли це сталося. Логіст побачить одразу.'],
      ['Без інтернету — не страшно', 'Якщо немає зв\'язку, програма збереже натискання на телефоні й надішле сама. Помилились — кнопка «Скасувати» під великою кнопкою.'],
      ['Моя машина і проблема', '«Моя машина» — коли сідаєте на машину або здаєте її. «Проблема» — якщо щось не так у дорозі. «📞 Логіст» угорі — дзвінок.'],
      ['Гроші й фото', '«Гроші» — витрати з фото чека, обмін, гроші від клієнта і звіт за поїздку. «Фото документів» — CMR та інші папери рейсу. Усе працює й без зв\'язку.'],
      ['Мій час', 'Унизу головної — «Мій час»: «Почати день», режими, «Кінець дня». Підказує перерви; тахограф не замінює.'],
      ['Рейси й зарплата', 'Ваші рейси, скільки нараховано і «до виплати». Незрозуміло — «Є питання».'],
      ['Зручніше', 'Додайте програму на головний екран телефону (меню ⋮ → «Встановити»). «Аа» вгорі — більший шрифт.']],
    'логіст': [['Машини зараз', 'Головна — статуси всіх машин: хто, рейс і етап, де зараз, чого чекає і чого бракує. Червона смуга — потрібна дія зараз. Клік по машині — її рейс праворуч. Зверху — розгортки: RMPD, справи, причепи, документи, показники. «Мої машини» — ті, що ви ведете або закріпили за собою.'],
      ['Меню і пошук', 'Усі розділи — у меню ліворуч (на телефоні — ☰ угорі). Зірочкою закріпіть до 4 найпотрібніших. Пошук угорі (Ctrl+K, а поза головною — клавіша /) знайде машину, рейс, водія чи розділ.'],
      ['Головна і дошка', 'На головній — що потребує дії, хто звільняється за 72 год, конвеєр рейсів і цифри тижня. Натисніть машину — відкриється дошка з рейсом збоку.'],
      ['Картка рейсу', 'Натисніть номер рейсу — побачите маршрут, дати, оплату, кроки водія.'],
      ['Калькулятор', 'Перед тим як погодити заявку — порахуйте рейс або кругорейс у «Калькуляторі». Більший шрифт і кольори — у меню вашого імені вгорі праворуч.'],
      ['Новий рейс', '«+ Новий рейс» на дошці — завести рейс вручну. У «Заявках» рядок «+ рейс» — створити рейс із заявки: поля підставляться самі, лишиться обрати водія. Постійні клієнти без заявок — «Із шаблону».']],
    'бухгалтер': [['Зробити', 'Угорі — нагадування про строки: реєстрація ПН, ПДВ, ЄСВ, аванс і залишок зарплати. Це лише календар — звіряйте в BAS.'],
      ['Рейси без рахунку', 'Ліворуч — рейси, які логісти передали після розвантаження, і давні без рахунку. Праворуч — усе для рахунку: клієнт, текст послуги (копіювати), суми.'],
      ['Готово → логісту', 'Внесіть № рахунку з BAS і прикріпіть PDF акта й рахунку — логіст побачить це в рейсі й збере пакет для клієнта.'],
      ['Пошук', 'Пошук угорі (клавіша /) знайде будь-який рейс чи клієнта. Реквізити клієнта — кнопка «виправити реквізити» в картці.']]
  };
  // «Що нового» — один раз на пристрої для тих, хто вже бачив підказки (ADR-076)
  const NEWS49 = { key: 'news_v49', roles: ['адмін', 'керівник', 'логіст'], title: 'Що нового: єЧерга',
    items: ['Рейс (бокова панель або повна картка) → «Підготувати реєстрацію в єЧергу»: усі дані для форми єЧерги в її порядку — пункт пропуску й черга, водії, тягач і причіп, вантаж. Кожне поле — кнопка «Копіювати». Закордонний паспорт водія можна зберегти один раз («Зберегти для цього водія») — далі він підставляється сам.',
      'Розширення Chrome «Л-КОРП → єЧерга»: на сторінці форми — плашка «Заповнити з Л-КОРП». Вставте те, що скопіювала кнопка «Скопіювати все для розширення», — поля поточного кроку заповняться. «Продовжити» і «Стати в чергу» натискаєте лише ви.',
      'Головна логіста → чип «RMPD» → «Черги зараз»: скільки чекають на пунктах, якими ми їздимо, поруч — скільки зазвичай чекаємо ми, і наші машини в черзі. Дані надсилає розширення, поки в Chrome відкрита сторінка «Черга зараз» (раз на 10 хв).'] };
  const NEWS = { key: 'news_v48', roles: ['адмін', 'керівник', 'логіст'], title: 'Що нового',
    items: ['«Звільняються за 72 год»: прогрес дня («розвантажено 2 з 4»), машини без наступного рейсу. У понеділок «Тиждень у цифрах» показує минулий повний тиждень.',
      'Календар парку: машина в рейсі без дати розвантаження — «невідомо», а не «вільно». Натисніть смугу — рейс відкриється збоку.',
      'Головна й дошка оновлюються самі кожні 5 хв; угорі видно, коли оновлено. Пошук знаходить і заявки без машини.',
      'Меню — без повторів: закріплене зірочкою — у смузі значків. Керівник і адмін: під «Панеллю дня» — ті самі віджети парку. Бухгалтер: на головній — до виставлення, боржники, витрати на перевірку.'],
    admin: 'Адміну: меню імені ▾ → «Подивитися як…» — програма очима логіста, керівника, бухгалтера, механіка чи конкретного водія, без кодів. Лише перегляд, «Повернутись» — одним натиском.' };
  function news() {
    if (!me || document.querySelector('.ask-wrap')) return;
    const N = [NEWS49, NEWS].find(n => n.roles.indexOf(me.role) >= 0 && !store.get(n.key)); if (!N) return;
    const latest = N === NEWS49;   // офісу — лише найновіше; минулі «Що нового» позначаємо переглянутими
    const w = document.createElement('div'); w.className = 'ask-wrap';
    w.innerHTML = '<div class="ask tour" role="dialog" aria-modal="true"><h2>' + esc(N.title) + '</h2><ul class="newsl">' + N.items.concat(me.role === 'адмін' && N.admin ? [N.admin] : []).map(x => '<li>' + esc(x) + '</li>').join('') + '</ul><div class="ask-btns"><button class="primary" data-a="ok">Зрозуміло</button></div></div>';
    w.querySelector('[data-a="ok"]').onclick = () => { store.set(N.key, '1'); if (latest) store.set(NEWS.key, '1'); w.remove(); };
    document.body.appendChild(w);
  }
  TOURS['керівник'] = TOURS['логіст'].slice(1); TOURS['адмін'] = TOURS['логіст'].slice(1);   // v51: крок «Машини зараз» — лише логісту
  function tour() {
    const steps = me && TOURS[me.role]; if (!steps) return;
    const key = (me.role === 'бухгалтер' ? 'tour2_' : 'tour1_') + me.role; if (store.get(key)) return news();
    let i = 0; const w = document.createElement('div'); w.className = 'ask-wrap';
    const draw = () => { const [t, x] = steps[i];
      w.innerHTML = '<div class="ask tour" role="dialog" aria-modal="true"><div class="tour-dots">' + steps.map((_, k) => '<i class="' + (k === i ? 'on' : '') + '"></i>').join('') + '</div><h2>' + esc(t) + '</h2><p>' + esc(x) + '</p><div class="ask-btns"><button class="btn" data-a="skip">Пропустити</button><button class="primary" data-a="next">' + (i < steps.length - 1 ? 'Далі' : 'Зрозуміло') + '</button></div></div>';
      w.querySelector('[data-a="next"]').onclick = () => { if (++i >= steps.length) close(); else draw(); };
      w.querySelector('[data-a="skip"]').onclick = close; };
    const close = () => { store.set(key, '1'); store.set(NEWS.key, '1'); store.set(NEWS49.key, '1'); w.remove(); };   // новачку «Що нового» не потрібне — підказки вже про все
    draw(); document.body.appendChild(w);
  }
  /* ── «Подивитися як…» для адміна (v48): окрема тимчасова сесія лише для читання; токен адміна зберігається окремо, «Повернутись» — без коду ── */
  const VIEW_KEYS = /^(me|boardCache|homeDrv|homeL_.*|panel_.*|boss2_.*|buh_.*|tacho_.*)$/;   // v51.1: boss2_* — головна керівника (звіти, борги), кешована під час перегляду
  function viewClear() { Object.keys(localStorage).filter(k => VIEW_KEYS.test(k)).forEach(k => store.del(k)); }
  function viewBar() {
    const on = !!(me && me.viewAs); document.body.classList.toggle('viewing', on); $('viewBar').hidden = !on;
    if (on) $('viewBarT').textContent = 'Ви дивитесь як ' + (String(me.name).split(' як ').slice(1).join(' як ') || me.role) + ' · лише перегляд';
  }
  async function viewAsOpen() {
    const w = document.createElement('div'); w.className = 'ask-wrap';
    w.innerHTML = '<div class="ask tsheet" role="dialog" aria-modal="true"><h2>Подивитися як…</h2><p class="muted small">Програма покаже, що бачить ця роль чи водій. Лише перегляд: змінювати нічого не можна. Діє до 12 год; «Повернутись» — до вашого входу без коду. Запис про перегляд іде в «Журнал змін».</p>' +
      '<div class="zgrid va-roles">' + [['логіст', 'Логіст'], ['керівник', 'Керівник'], ['бухгалтер', 'Бухгалтер'], ['механік', 'Механік']].map(r => '<button type="button" class="zbtn" data-va="' + r[0] + '"><span>' + r[1] + '</span></button>').join('') + '</div>' +
      '<label for="vaDrv">Або водій</label><div class="va-drv"><select id="vaDrv"><option value="">Завантажую водіїв…</option></select><button type="button" class="primary" id="vaDrvGo" disabled>Як водій</button></div>' +
      '<p class="msg" role="alert" id="vaMsg"></p><div class="ask-btns"><button class="btn" data-a="0">Скасувати</button></div></div>';
    const go = async (as, workerId) => { busy(true); try { const out = await api('view.as', { as, workerId }); store.set('tokenAdmin', store.get('token')); viewClear(); store.set('token', out.token); location.reload(); } catch (e) { $('vaMsg').textContent = errT(e); } finally { busy(false); } };
    w.onclick = e => { if (e.target === w || e.target.closest('[data-a="0"]')) { w.remove(); return; } const r = e.target.closest('[data-va]'); if (r) go(r.dataset.va); if (e.target.closest('#vaDrvGo') && $('vaDrv').value) go('водій', $('vaDrv').value); };
    dlgOpener = document.activeElement; document.body.appendChild(w);
    try { const l = await api('list', { sheet: 'Працівники' }), ds = (l.rows || []).filter(r => /водій/i.test(String(r['Посада'] || '')) && r['Працює'] !== false).sort((a, b) => String(a['Прізвище']).localeCompare(String(b['Прізвище']), 'uk'));
      if (!w.isConnected) return; $('vaDrv').innerHTML = '<option value="">— оберіть водія —</option>' + ds.map(r => '<option value="' + esc(r['Працівник ID']) + '">' + esc(r['Прізвище'] + ' (' + r['Працівник ID'] + ')') + '</option>').join('');
      $('vaDrv').onchange = () => { $('vaDrvGo').disabled = !$('vaDrv').value; }; }
    catch (e) { if (w.isConnected) { $('vaDrv').innerHTML = '<option value="">Список водіїв недоступний</option>'; $('vaMsg').textContent = errT(e); } }
  }
  let viewBacking = false;
  async function viewBack() {
    if (viewBacking) return; viewBacking = true;
    const t = store.get('tokenAdmin'); busy(true);
    try { await Promise.race([api('logout'), new Promise(r => setTimeout(r, 3000))]); } catch (e) {}
    viewClear(); store.del('tokenAdmin'); if (t) store.set('token', t); else store.del('token');
    location.reload();
  }
  $('viewBack').onclick = viewBack;
  async function askLogout() {
    const n = outbox().length;
    if (await ask('Вийти з програми?', (n ? '⚠ На телефоні є ' + n + ' не надісланих записів. Вони збережуться й надішлються, коли ви знову ввійдете. ' : '') + (me && me.role === 'водій' ? 'Щоб увійти знову, знадобиться новий код від керівника.' : 'Щоб увійти знову, знадобиться вхід через Google або код.'), 'Так, вийти', true)) logout(false);
  }
  $('logoutAll').onclick = async () => {
    if (!await ask('Вийти на всіх пристроях?', 'Знадобиться новий вхід (код або Google) на кожному телефоні й комп\'ютері. Робіть так, якщо загубили телефон.', 'Так, вийти всюди', true)) return;
    try { await api('logout.all'); } catch (e) {}
    logout(true);
  };

  /* ── Тема (ADR-024): «Авто» — світла вдень, темна після заходу сонця (Львів); або вручну світла/темна ── */
  function sunHours(d, lat, lon) {   // схід і захід сонця, години за місцевим часом пристрою (алгоритм NOAA, точність ±2 хв)
    const rad = Math.PI / 180, start = new Date(d.getFullYear(), 0, 0), day = Math.floor((d - start) / 864e5);
    const g = 2 * Math.PI / 365 * (day - 1);
    const eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
    const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g);
    const ha = Math.acos(Math.cos(90.833 * rad) / (Math.cos(lat * rad) * Math.cos(decl)) - Math.tan(lat * rad) * Math.tan(decl)) / rad;
    const tz = -d.getTimezoneOffset();
    return { rise: (720 - 4 * (lon + ha) - eq + tz) / 60, set: (720 - 4 * (lon - ha) - eq + tz) / 60 };
  }
  function applyTheme() {
    const mode = store.get('theme') || 'auto', root = document.documentElement;
    let t = mode;
    if (mode === 'auto') { const n = new Date(), h = n.getHours() + n.getMinutes() / 60, s = sunHours(n, 49.84, 24.03); t = (h >= s.rise && h < s.set) ? 'light' : 'dark'; }
    root.dataset.theme = t;
    $('theme').textContent = mode === 'auto' ? '◐ Авто' : (mode === 'light' ? '☀ Світла' : '☾ Темна');
    const meta = document.querySelector('meta[name="theme-color"]'); if (meta) meta.content = t === 'dark' ? '#070B20' : '#0C1333';
  }
  $('theme').onclick = () => { const m = store.get('theme') || 'auto'; store.set('theme', m === 'auto' ? 'light' : m === 'light' ? 'dark' : 'auto'); applyTheme(); };
  applyTheme(); setInterval(applyTheme, 5 * 60 * 1000);
  $('back').onclick = () => renderHome();
  document.querySelectorAll('[data-back]').forEach(b => b.onclick = () => renderHome());
  if ($('dbRefresh')) { $('dbRefresh').onclick = () => openDebts(true); $('dbSearch').oninput = () => debts && renderDebts(); }
  if ($('pyRefresh')) $('pyRefresh').onclick = () => openPay(null, true);
  if ($('dbBank')) { $('dbBank').onclick = openBank; $('bkBack').onclick = () => show('debts'); $('bkFile').onchange = e => e.target.files[0] && bankFile(e.target.files[0]); $('bkApply').onclick = bankApply; }
  $('tachoBack').onclick = () => me && me.role !== 'водій' ? openBoard() : renderHome();
  $('search').addEventListener('input', () => renderTable());
  $('bSearch').addEventListener('input', () => board && renderBoard());
  $('bReset').onclick = () => { $('bSearch').value = ''; bFilter = 'all'; store.set('bFilter', 'all'); if (board) renderBoard(); $('bSearch').focus(); };
  $('bRefresh').onclick = () => openBoard(true);
  $('bQueueAdd').onclick = queueAddOpen;   // v50: «Записати причіп»
  if ($('bNewTrip')) $('bNewTrip').onclick = () => tripForm(null);
  if ($('viewNewTrip')) $('viewNewTrip').onclick = () => tripForm(null);
  $('dRefresh').onclick = () => openDocs(true);
  $('dSearch').addEventListener('input', () => docs && renderDocs());
  $('tripBack').onclick = () => tripFrom === 'home' ? renderHome() : tripFrom === 'probs' ? openProbs() : tripFrom === 'mypay' ? show('mypay') : tripFrom === 'debts' ? show('debts') : tripFrom === 'inv' ? show('inv') : tripFrom === 'view' ? (show('view'), current && renderTable()) : (board ? (show('board')) : renderHome());
  $('issue').onclick = issue; if ($('issuePerm')) { $('issuePerm').onclick = () => issuePerm('on'); $('revokePerm').onclick = () => issuePerm('off'); }
  $('closeSes').onclick = async () => {   // утрачений телефон водія (безпека-10)
    const v = $('worker').value.trim(); if (!v) { toast('Оберіть, кому закрити вхід', 'err'); return; }
    const who = /@/.test(v) ? v : v.split(' ')[0];
    if (!await ask('Закрити вхід ' + v + '?', 'Людина вийде з програми на всіх телефонах. Для входу знову — новий код.', 'Закрити вхід', true)) return;
    busy(true); try { const r = await api('sessions.close', { login: who }); toast('Вхід закрито (' + r.closed + ' пристр.).'); } catch (e) { toast(esc(errT(e)), 'err'); } finally { busy(false); } };
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

  (async () => {
    if (!store.get('token')) { showLogin(); obLoad().then(() => { if (!$('login').hidden && !$('loginMsg').textContent && OB.length) $('loginMsg').textContent = 'На телефоні є записи, що ще не надіслані (' + OB.length + '). Увійдіть — вони надішлються.'; }); return; }   // критик У3
    // одразу показуємо збережений кабінет, потім уточнюємо в сервера
    try { const c = JSON.parse(store.get('me') || 'null'); if (c) enter(c); } catch (e) {}
    obLoad().then(() => { if (me && me.role === 'водій' && !$('home').hidden && tk) drawDriverHome(tk, stCur); setTimeout(flushOutbox, 800); });
    if (me && me.role === 'водій') return;   // «хто я» приходить у пакеті головної водія
    try { const r = await api('me'); meFresh = true; enter(r, !!me); }
    catch (e) { if (e.code !== 'auth' && me) return; if (!me) showLogin(e.code === 'auth' ? '' : e.message); }
  })();
})();
