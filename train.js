/* Навчальний рейс водія (п. 18, 26.12): той самий кабінет і ті самі кнопки, але на вигаданому рейсі.
 * Вмикається адресою ?train=1 і живе лише в цьому завантаженні сторінки:
 *   • сховище — у пам'яті (LTRAIN.ls), тож вхід, черга, чернетки й копії справжнього кабінету не чіпаються;
 *   • сервер — у пам'яті (LTRAIN.fetch): app.js у навчанні не має іншого fetch, тому жоден запит не виходить з телефона. Працює й без інтернету.
 * Усі люди, машини й адреси тут вигадані. app.js бере звідси ls і fetch та кличе bind(). Без ?train=1 файл нічого не робить. */
(() => {
  let on = false; try { on = new URLSearchParams(location.search).get('train') === '1'; } catch (e) {}
  if (!on) return;
  // «Назад» на телефоні після навчання не має вертати в нього: лишаємось у справжньому кабінеті
  try { const n = performance.getEntriesByType('navigation')[0]; if (n && n.type === 'back_forward') { location.replace('./'); } } catch (e) {}
  window.addEventListener('pageshow', e => { if (e.persisted) location.replace('./'); });
  const real = k => { try { return window.localStorage.getItem(k); } catch (e) { return null; } };
  const mem = {}, KEEP = ['theme', 'fontScale'];   // вигляд — той, до якого людина звикла; зміна його в навчанні лишається й потім
  Object.defineProperties(mem, {
    getItem: { value: k => Object.prototype.hasOwnProperty.call(mem, k) ? mem[k] : null },
    setItem: { value: (k, v) => { mem[k] = String(v); if (KEEP.indexOf(k) >= 0) try { window.localStorage.setItem(k, String(v)); } catch (e) {} } },
    removeItem: { value: k => { delete mem[k]; } }
  });
  KEEP.forEach(k => { const v = real(k); if (v != null) mem[k] = v; });

  /* ── Вигаданий рейс ── */
  const ID = '7001-1', TRUCK = '7001', STEPS = ['на завантаженні', 'завантажено', 'замитнення', 'на кордоні', 'кордон пройдено', 'розмитнення', 'на розвантаженні', 'розвантажено'];
  const DONE = [0, 5, 20, 40, 45, 60, 85, 90, 100], day = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const ME = { login: 'train', name: 'Навчання', role: 'водій', workerId: 'D00' }, now = () => new Date().toISOString();
  const S = { at: {}, ids: {}, how: {}, tick: 0, fixed: false, ord: [], docs: [], photos: {}, probs: [], exp: [], chg: null, chgSeen: false, take: true, trailer: 'ВС7002ХТ', cust: 0, n: 0, cmr: false };
  /* 02.01.2027: етапи записує програма, водій лише додає фото й виправляє. Чи ввімкнено — каже сервер при вході (me.autoStage); вимкнено — навчання з кнопками, як було */
  const AUTO = (() => { try { return !!JSON.parse(real('me') || '{}').me.autoStage; } catch (e) { return false; } })(), HOW = { 'на завантаженні': 'за GPS', 'на кордоні': 'за GPS', 'кордон пройдено': 'за GPS', 'на розвантаженні': 'за GPS' };
  const has = s => !!S.at[s], nextStep = () => STEPS[STEPS.reduce((m, s, i) => has(s) ? i : m, -1) + 1] || '';
  const papers = () => S.docs.filter(x => !/^(Вантаж|Пошкодження|Проблема|Причіп)$/.test(x.kind));
  const rmpd = () => has('на кордоні') || has('кордон пройдено') ? { state: 'ok', label: 'RMPD готовий, перевірено', hint: '', issues: '', file: true, ver: 'train-1' }
    : { state: 'none', label: 'RMPD ще готується', hint: 'Чекайте перед в\'їздом у Польщу. Якщо ви вже в Польщі — не їдьте.', issues: '' };
  const addr = () => ({ load: 'м. Стрий, вул. Навчальна 1, склад 3', cOut: 'м. Львів, митний термінал, вул. Прикладна 5', cIn: 'Poznań, urząd celny, ul. Przykładowa 2', unload: S.chg ? 'Poznań, ul. Nowa 9' : 'Poznań, ul. Szkolna 4' });
  const trip = () => ({ id: ID, truck: TRUCK, from: 'Стрий', to: 'Познань', crossing: 'Краківець' });
  function status() {
    const nx = nextStep(), l = S.ord[S.ord.length - 1];
    return { ok: true, trip: trip(), steps: STEPS.map(s => Object.assign({ step: s, at: S.at[s] || '', id: S.ids[s] || '' }, S.how[s] === 'fix' ? { fix: true } : S.how[s] ? { how: S.how[s] } : {})), planned: null, next: nx, problems: S.probs.slice(), done: DONE[STEPS.length - (nx ? STEPS.length - STEPS.indexOf(nx) : 0)], trailer: S.trailer,
      docsAsk: { after: 'замитнення', have: papers().length, need: has('замитнення') && !papers().length, must: ['CMR', 'інвойс', 'митна декларація'] },
      last: l ? { event: l, at: S.at[l], id: S.ids[l], who: ME.workerId, canUndo: !AUTO } : null,
      auto: AUTO ? { paper: nx === 'завантажено' || nx === 'розвантажено' ? { step: nx, doc: 'CMR' } : undefined, fix: true } : undefined, hint: null, addr: addr(), rmpd: rmpd(),
      cust: nx === 'замитнення' && has('завантажено') ? { place: 'Львів', since: new Date(S.cust).toISOString() } : undefined };
  }
  const truck = () => ({ ok: true, worker: ME.workerId, name: ME.name, logistTel: '', logistName: '', guess: TRUCK, current: S.take ? { truck: TRUCK, trailer: S.trailer, at: new Date(Date.now() - 864e5).toISOString(), odo: 512300 } : null,
    trucks: [{ id: TRUCK, plate: 'ВС7001АА', holder: S.take ? ME.name : '', lastOdo: 512300 }], trailers: [{ id: 'T1', plate: 'ВС7002ХТ' }, { id: 'T2', plate: 'ВС7003ХТ' }], docs: [], hov: [], gone: [], trlPh: {},
    planned: [{ id: ID, truck: TRUCK, from: 'Стрий', to: 'Познань', load: day(0), unload: day(2), cargo: 'палети, 20 т', crossing: 'Краківець', adr: false, state: 'зараз', order: false, loadTime: '09:00–12:00', ref: 'НАВЧ-01', contact: '', note: 'Це навчальний рейс. Їхати нікуди не треба.',
      chg: S.chg && !S.chgSeen ? S.chg : undefined }] });
  const docs = () => ({ ok: true, trip: trip(), trips: [{ id: ID, from: 'Стрий', to: 'Познань', now: true, unloaded: has('розвантажено') || undefined }], list: S.docs.slice().reverse(), kinds: ['CMR', 'Інвойс', 'Накладна / ТТН', 'Митні (T1 / EX / TIR)', 'Вантаж', 'Пошкодження', 'Інше'], undoMin: 15, rmpd: rmpd(), addr: addr(), road: null, border: null, sent: null, ask: { must: ['CMR', 'інвойс', 'митна декларація'] } });
  const exp = () => ({ ok: true, list: S.exp.slice().reverse(), types: ['Парковка', 'Кордон', 'Зв\'язок', 'Копії / друк', 'Завантаження / розвантаження', 'Митниця', 'Ремонт / мийка', 'Інше'], typesMore: ['Пальне', 'AdBlue', 'Дорога / віньєтка', 'Харчування', 'Штраф'],
    pay: ['Готівка', 'Картка фірми', 'Картка водія', 'Паливна картка'], cur: ['UAH', 'EUR', 'PLN'], curMore: ['USD', 'HUF', 'CZK', 'RON'], last: { cur: 'EUR', pay: 'Готівка' }, undoMin: 15 });
  const no = t => ({ ok: false, code: 'bad', error: t });
  function answer(d) {
    const a = d.action, at = new Date(+d.clientAt || Date.now()).toISOString();
    if (a === 'batch') return { ok: true, results: (d.calls || []).map(answer) };
    if (a === 'me') return { ok: true, me: ME, sheets: [] };
    if (a === 'truck.state') return truck();
    if (a === 'truck.take') { S.take = true; if (d.trailer != null) S.trailer = String(d.trailer) === 'без причепа' ? '' : String(d.trailer); return truck(); }
    if (a === 'truck.give') { S.take = false; return truck(); }
    if (a === 'trip.status') return status();
    if (a === 'trip.status.add') {
      if (d.event === 'проблема') { const id = 'NP-' + (++S.n); S.probs.push({ id, at, text: String(d.text || ''), photos: d.photo ? [id] : [], state: 'в роботі', owner: 'логіст', answer: 'У справжньому рейсі тут буде відповідь логіста.' }); return Object.assign(status(), { problemId: id }); }
      if (STEPS.indexOf(d.event) < 0) return no('У навчанні цього кроку немає');
      if (has(d.event)) return Object.assign(status(), { already: true });
      S.at[d.event] = at; S.ids[d.event] = 'NS-' + (++S.n); S.ord.push(d.event); S.ord.sort((x, y) => STEPS.indexOf(x) - STEPS.indexOf(y));
      if (d.doc) S.how[d.event] = 'за фото ' + (d.docKind || 'документів'); S.tick = Date.now();
      if (d.event === 'розвантажено' && d.doc) S.cmr = true;
      if (d.event === 'завантажено') S.cust = Date.now() - 12 * 60000;
      if (d.event === 'кордон пройдено' && !S.chg) { S.chg = { id: 'NC-1', at: now(), what: ['адреса розвантаження → Poznań · ul. Nowa 9'], by: 'таблиця «Маршрути»' }; setTimeout(() => hook && hook.refresh(), 900); }   // показати, як виглядає зміна рейсу
      return status();
    }
    if (a === 'trip.status.set') {
      const i = d.step ? STEPS.indexOf(d.step) : -1; if (d.step && i < 0) return no('У навчанні цього етапу немає'); S.fixed = true;
      STEPS.forEach((s, j) => { if (j > i && S.at[s]) { delete S.at[s]; delete S.ids[s]; delete S.how[s]; } });
      if (i >= 0 && (!S.at[d.step] || d.at)) { S.at[d.step] = new Date(+d.at || Date.now()).toISOString(); S.ids[d.step] = 'NS-' + (++S.n); S.how[d.step] = 'fix'; }
      S.ord = STEPS.filter(x => S.at[x]); if (d.step === 'завантажено') S.cust = Date.now() - 12 * 60000; S.tick = Date.now(); return status();
    }
    if (a === 'trip.status.undo') { const s = STEPS.find(x => S.ids[x] === d.id); if (!s) return no('Крок не знайдено'); delete S.at[s]; delete S.ids[s]; S.ord = S.ord.filter(x => x !== s); return status(); }
    if (a === 'trip.seen') { S.chgSeen = true; return { ok: true, n: 1 }; }
    if (a === 'tripdoc') return docs();
    if (a === 'tripdoc.add') { const o = d.op || {}; if (has('розвантажено')) S.cmr = true; S.photos[o.id] = o.photo; if (AUTO) S.back = true; S.docs.push({ id: o.id, kind: o.kind || 'Інше', note: o.note || '', at: Date.now(), who: ME.workerId, byDriver: true, photo: true }); return docs(); }
    if (a === 'tripdoc.undo') { S.docs = S.docs.filter(x => x.id !== d.id); return docs(); }
    if (a === 'tripdoc.photo' || a === 'expense.photo') return S.photos[d.id] ? { ok: true, id: d.id, mime: 'image/jpeg', data: S.photos[d.id] } : no('Фото не знайдено');
    if (a === 'tripdoc.seen') return { ok: true, seen: 0 };
    if (a === 'rmpd.file') return { ok: true, ver: 'train-1', name: 'RMPD-зразок.jpg', mime: 'image/jpeg', data: paper('RMPD', 'Зразок для навчання').toDataURL('image/jpeg', .8).split(',')[1] };
    if (a === 'expense') return exp();
    if (a === 'expense.add') { const o = d.op || {}; if (o.photo) S.photos[o.id] = o.photo; if (!S.exp.some(x => x.id === o.id)) S.exp.push(Object.assign({}, o, { worker: ME.workerId, truck: TRUCK, trip: ID, at: Date.parse(at), saved: Date.now(), photo: !!o.photo, status: 'нова' })); return exp(); }
    if (a === 'expense.status') { S.exp = S.exp.filter(x => x.id !== d.id); return exp(); }
    if (a === 'trailer.photos') return { ok: true, ph: null };
    if (a === 'push.key') return { ok: true, on: false };
    if (a === 'client.err' || a === 'logout') return { ok: true };
    return no('У навчальному рейсі це вимкнено. У справжньому кабінеті працює.');
  }
  const fetchT = (u, o) => new Promise(res => setTimeout(() => { let d = {}, r; try { d = JSON.parse((o && o.body) || '{}'); r = answer(d); } catch (e) { r = no('Не вийшло. Почніть навчання спочатку.'); } res(new Response(JSON.stringify(r), { status: 200, headers: { 'Content-Type': 'application/json' } })); }, 250));

  /** Намальований папір-зразок: щоб пройти крок із фото, не шукаючи справжнього документа. */
  function paper(h, sub) {
    const c = document.createElement('canvas'); c.width = 900; c.height = 1240; const g = c.getContext('2d');
    g.fillStyle = '#6E6A63'; g.fillRect(0, 0, 900, 1240); g.fillStyle = '#FBFAF5'; g.fillRect(45, 45, 810, 1150); g.fillStyle = '#1C2333'; g.font = 'bold 84px sans-serif'; g.fillText(h, 100, 170); g.font = '34px sans-serif'; g.fillText(sub, 100, 230);
    g.strokeStyle = '#8A90A0'; g.lineWidth = 2; for (let i = 0; i < 9; i++) { const y = 290 + i * 92; g.strokeRect(100, y, i % 3 ? 340 : 700, 72); if (i % 3) g.strokeRect(460, y, 340, 72); g.fillStyle = '#C9CDD6'; g.fillRect(116, y + 28, 150 + (i * 67) % 160, 14); }
    return c;
  }
  async function sample(input) {
    const dt = new DataTransfer(), nx = nextStep(), L = AUTO && nx === 'завантажено' ? [['CMR', 'Зразок для навчання']] : has('розвантажено') || (AUTO && nx === 'розвантажено') ? [['CMR', 'Підписана отримувачем, зразок']] : [['CMR', 'Зразок для навчання'], ['Інвойс', 'Зразок для навчання'], ['Декларація', 'Зразок для навчання']];
    for (const [h, s] of L) { const b = await new Promise(ok => paper(h, s).toBlob(ok, 'image/jpeg', .85)); dt.items.add(new File([b], h + '.jpg', { type: 'image/jpeg' })); }
    input.files = dt.files; input.dispatchEvent(new Event('change', { bubbles: true }));
  }

  /* ── Підказка вгорі: що зараз сталося й що натиснути ── */
  let hook = null, bar = null, was = '', mark = null, went = '';
  /** Програма «бачить» машину: за кілька секунд на головній записує приїзд чи кордон сама. */
  function autoStep() {
    if (!AUTO || !hook || !vis('home') || document.querySelector('.ask-wrap') || (S.chg && !S.chgSeen)) return; const nx = nextStep(); if (!HOW[nx] && nx !== 'розмитнення') return;
    if (nx === 'кордон пройдено' && !S.rmpdSeen) return; if (!S.tick) S.tick = Date.now(); if (Date.now() - S.tick < 6000) return;
    const step = nx === 'розмитнення' ? 'на розвантаженні' : nx; answer({ action: 'trip.status.add', event: step }); S.how[step] = HOW[step]; S.tick = Date.now(); hook.refresh(true);
  }
  const vis = id => { const e = document.getElementById(id); return !!e && !e.hidden; }, GO = '#stBox .stgo';
  function coach() {
    const nx = nextStep(), n = nx ? STEPS.indexOf(nx) + 1 : 9, x = nx ? n : 0;   // x: рейс уже пройдено — далі за бажанням, без номера кроку
    if (vis('tdoc')) {
      const ph = document.querySelector('#tdSave'), need = S.back && !ph ? false : nx === 'замитнення' || (!nx && !S.cmr) || (AUTO && (nx === 'завантажено' || nx === 'розвантажено')), did = { 'завантажено': 'Завантажився', 'розвантажено': 'Розвантажився' }[nx] || 'Замитнився', cmr = !nx || nx === 'розвантажено';
      if (need && ph) return [n, 'Фото вже тут', nx ? 'Перевірте їх і натисніть «' + did + ', надіслати».' : 'Перевірте й натисніть «Надіслати».', '#tdSave'];
      if (need && !document.getElementById('tdG')) return [n, 'Документи рейсу', 'Відкриваю…', ''];
      if (need) return [n, cmr ? 'Підписана CMR' : nx === 'завантажено' ? 'Фото CMR' : 'Фото паперів', 'Сфотографуйте будь-який папір або візьміть зразок.', '', 'sample'];
      return [n, S.docs.length ? 'Папери надіслано' : 'Документи рейсу', 'Поверніться до рейсу.', '', 'home'];
    }
    if (vis('exp')) return [x, 'Гроші', 'За що, сума, валюта, чим платили → «Записати». Спробуйте або поверніться до рейсу.', '', 'home'];
    S.back = false;
    if (!vis('home')) return [x, 'Подивіться, що тут є', vis('truck') ? 'Сіли на машину — «Прийняти машину». Поверніться до рейсу.' : 'Потім поверніться до рейсу.', '', 'home'];
    if (S.chg && !S.chgSeen && document.querySelector('[data-chgok]')) return [n, 'Рейс змінився', 'Нова адреса розвантаження — нижче. Прочитайте й натисніть «Зрозумів».', '[data-chgok]'];
    if (nx === 'кордон пройдено' && !S.rmpdSeen && document.querySelector('#stBox [data-rmpd]')) return [n, 'RMPD готовий', 'Ось зелене «перевірено». Натисніть і подивіться.', '#stBox [data-rmpd]'];
    if (AUTO) { const fix = S.fixed ? '' : ' Не збігається — «Змінити етап».', wait = 'Нічого не натискайте, зачекайте кілька секунд.', A = {
      'на завантаженні': [n, 'Ви їдете на склад', 'Приїзд програма запише сама за GPS. ' + wait, ''],
      'завантажено': [n, 'Приїзд записано', 'Вас завантажили — натисніть «Додати CMR».' + fix, GO],
      'замитнення': [n, 'Ви доїхали до митниці', 'Замитнились — натисніть «Додати документи».', GO],
      'на кордоні': [n, 'Ви їдете до кордону', 'Без зеленого RMPD в Польщу не їдьте. Чергу програма запише сама. ' + wait, ''],
      'кордон пройдено': [n, 'Тепер у Польщу можна', 'Кордон програма запише сама. ' + wait, ''],
      'розмитнення': [n, 'Ви в Польщі', 'Розмитнення підтвердить підписана CMR. Приїзд програма запише сама. ' + wait, ''],
      'на розвантаженні': [n, 'Ви їдете до отримувача', 'Приїзд програма запише сама. ' + wait, ''],
      'розвантажено': [n, 'Вас розвантажили', 'Натисніть «Додати підписану CMR». Вона закриє рейс.', GO] }[nx]; if (A) return A; }
    return { 'на завантаженні': [n, 'Ви приїхали на склад', 'Адреса — у картці нижче. Натисніть «Я на завантаженні».', GO],
      'завантажено': [n, 'Вас завантажили', '«Завантажився» — обов\'язково: тоді програма покаже, де замитнення. Помилились — «Скасувати».', GO],
      'замитнення': [n, 'Ви доїхали до митниці', 'Програма бачить, що ви тут. Замитнились — натисніть «Додати документи».', GO],
      'на кордоні': [n, 'Стали в чергу на кордоні', 'RMPD ще готується. Без нього в Польщу не їдьте. Натисніть «Я на кордоні / в черзі».', GO],
      'кордон пройдено': [n, 'Тепер у Польщу можна', 'RMPD завжди є в «Документах». Переїхали — «Перетнув кордон», потім «Так».', GO],
      'розмитнення': [n, 'Розмитнення закінчено', 'Натисніть «Розмитнився».', GO],
      'на розвантаженні': [n, 'Ви приїхали до отримувача', 'Натисніть «Я на розвантаженні».', GO],
      'розвантажено': [n, 'Вас розвантажили', 'Натисніть «Розвантажився», потім «Так».', GO] }[nx]
      || (S.cmr ? [0, 'Рейс закінчено!', 'Є хвилина — спробуйте внизу «Проблема» або «Гроші».', '', 'end'] : [9, 'Лишилась підписана CMR', 'Натисніть «Надіслати підписану CMR».', '#daEnd']);
  }
  const leave = () => location.replace('./'), esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function paint() {
    if (!bar || !hook) return; const c = coach(), k = JSON.stringify(c);
    let to = null; const m = c[3] ? document.querySelector(c[3]) : null; if (m !== mark) { if (mark) mark.classList.remove('train-hl'); if (m) m.classList.add('train-hl'); mark = m; if (m && c[3] !== GO) to = m; }
    document.body.classList.toggle('train-chg', c[3] === '[data-chgok]');
    if (k !== was) { was = k; say(c); if (m && c[3] === GO && m.getBoundingClientRect().top < bar.getBoundingClientRect().bottom) window.scrollTo(0, 0); }   // догортали нижче великої кнопки — повернути її на екран
    // показати не лише кнопку, а й те, що просимо прочитати: картку зміни, фото; початок — одразу під смужкою
    if (to && went !== c[3] + c[0]) { went = c[3] + c[0]; const x = c[3] === '#tdSave' ? document.querySelector('.tdthumbs') || to : to.closest('.chgcard') || to; x.style.scrollMarginTop = (document.querySelector('.top') || bar).offsetHeight + bar.offsetHeight + 12 + 'px'; x.scrollIntoView({ block: 'start' }); }
  }
  function say(c) {
    const B = { sample: 'Взяти зразок фото', home: 'До рейсу', end: 'Завершити навчання' }[c[4]];
    bar.querySelector('.tr-say').innerHTML = '<b>' + (c[0] ? c[0] + ' з 9 · ' : '') + esc(c[1]) + '</b><span>' + esc(c[2]) + '</span>' + (B ? '<button type="button" class="primary" data-tr="' + c[4] + '">' + B + '</button>' : '');
  }
  function finish() {
    const t = document.getElementById('toast'); if (t) t.hidden = true;
    const w = document.createElement('div'); w.className = 'ask-wrap';
    w.innerHTML = '<div class="ask tour" role="dialog" aria-modal="true" aria-labelledby="trH"><h2 id="trH">Рейс пройдено</h2><p>У роботі так само:</p><ul class="newsl">' + (AUTO ? '<li><b>Завантажили чи розвантажили</b> — одразу додайте фото CMR. Без нього етап не підтверджено.</li><li><b>Приїзд і кордон</b> програма записує сама. Помилилась — «Змінити етап».</li><li><b>Немає інтернету</b> — знімайте, як завжди. Надішлеться само.</li>' : '<li><b>Натискайте одразу</b>, коли це сталося. Логіст бачить і менше дзвонить.</li><li><b>Немає інтернету</b> — натискайте, як завжди. Надішлеться само.</li>') + '<li><b>Немає зеленого RMPD</b> — у Польщу не їдьте.</li><li><b>Щось не так</b> — «Проблема» або «Логіст».</li></ul><div class="ask-btns"><button type="button" class="btn" data-x="again">Пройти ще раз</button><button type="button" class="primary" data-x="go">До моєї роботи</button></div></div>';
    w.onclick = e => { const b = e.target.closest('[data-x]'); if (b) b.dataset.x === 'go' ? leave() : location.reload(); }; document.body.appendChild(w); w.querySelector('[data-x="go"]').focus();
  }
  function bind(h) {
    hook = h; document.body.classList.add('train-on'); bar = document.createElement('section'); bar.className = 'trainbar'; bar.setAttribute('aria-label', 'Навчальний рейс');
    bar.innerHTML = '<div class="tr-top"><span>Навчання. Рейс вигаданий</span><button type="button" class="link" data-tr="leave">Закрити</button></div><div class="tr-say" role="status"></div>';
    document.getElementById('main').before(bar);
    bar.onclick = e => { const b = e.target.closest('[data-tr]'), a = b && b.dataset.tr; if (!a) return;
      if (a === 'leave') leave(); else if (a === 'end') finish(); else if (a === 'home') h.home(); else if (a === 'sample') { const i = document.getElementById('tdG'); if (i) sample(i).catch(() => h.toast('Зразок не взявся. Сфотографуйте будь-який папір.', 'err')); } };
    // дзвінки й карти в навчанні нікуди не ведуть: рейс вигаданий, логіста не турбуємо
    document.addEventListener('click', e => { if (e.target.closest && e.target.closest('[data-rmpd]')) S.rmpdSeen = true; const l = e.target.closest && e.target.closest('a[href^="tel:"], a[href^="http"], a[href^="geo:"]'); if (l && !l.id.startsWith('brand')) { e.preventDefault(); e.stopPropagation(); h.toast(/^tel:/.test(l.getAttribute('href')) ? 'Це навчання, дзвінка немає. Щоб подзвонити, натисніть угорі «Закрити».' : 'У справжньому рейсі тут відкриється карта.', 'tr'); }
      const q = e.target.closest && e.target.closest('#drvBar [data-q="pay"]'); if (q) { e.preventDefault(); e.stopPropagation(); h.toast('У навчанні зарплати немає. У справжньому кабінеті тут ваші рейси й заробіток.', 'tr'); } }, true);
    const top = document.querySelector('.top'), fit = () => bar.style.setProperty('--train-top', (top ? top.offsetHeight : 0) + 'px'); fit(); window.addEventListener('resize', fit);
    paint(); setInterval(() => { fit(); autoStep(); paint(); }, 300);
  }
  mem.token = 'train'; mem.me = JSON.stringify({ me: ME, sheets: [] }); ['tour1_водій', 'navhint_v47'].forEach(k => { mem[k] = '1'; });
  window.LTRAIN = { ls: mem, fetch: fetchT, bind };
})();
