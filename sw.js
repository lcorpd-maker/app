// Офлайн-оболонка: екрани відкриваються навіть без зв'язку; дані завжди беруться з сервера.
const VERSION = 'v60.18';   // змінюйте при кожному оновленні вигляду — телефони підхоплять нову версію   // ⚠ разом з VERSION міняйте ?v= в SHELL нижче та в index.html
const SHELL = ['./', 'index.html', 'app.js?v=60.18', 'drive.js?v=60.18', 'train.js?v=60.18', 'style.css?v=60.18', 'config.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
// v57.0: оминаємо кеш браузера (GitHub Pages тримає файли 10 хв) — інакше нова версія ставала зі старим app.js.
// v58.6: коментар стояв посеред рядка й «з'їдав» закривальні дужки — файл не розбирався, і нова версія воркера не ставилась (з v57.0). Виправлено.
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' }))))); self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION && k !== 'rmpd-stale').map(k => caches.delete(k)))));
  self.clients.claim();
});
let slowUntil = 0;
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;   // запити до сервера — напряму
  // спершу мережа, але не довше 3 с: на слабкому зв'язку — збережена копія, а свіжа докачується у фоні (a11y-5)
  // 10.12: сторінку (index.html) — повз HTTP-кеш браузера (GitHub Pages тримає 10 хв), інакше після оновлення воркера могла відкритись стара сторінка зі старим app.js
  const net = fetch(e.request.mode === 'navigate' ? new Request(e.request.url, { cache: 'no-cache', credentials: 'same-origin' }) : e.request).then(r => { if (r.ok) { const copy = r.clone(); caches.open(VERSION).then(c => c.put(e.request.mode === 'navigate' && /(\/|index\.html)$/.test(u.pathname) ? './' : e.request, copy)); } return r; });
  e.respondWith(caches.match(e.request, { ignoreSearch: e.request.mode === 'navigate' }).then(cached => {
    if (!cached) return net.catch(() => caches.match('index.html'));
    if (Date.now() < slowUntil) return cached;   // мережа щойно зависала — решту оболонки одразу з кешу (a11y-5)
    const slow = new Promise(res => setTimeout(() => { slowUntil = Date.now() + 30000; res(cached); }, 3000));
    return Promise.race([net.catch(() => cached), slow]);
  }));
  e.waitUntil(net.catch(() => {}));
});
// Сповіщення (ADR-064): текст приходить зашифрованим від сервера через Cloudflare Worker.
self.addEventListener('push', e => {
  const at = String(Date.now()); let m = {}; try { m = e.data ? e.data.json() : {}; } catch (er) { m = { body: e.data && e.data.text() }; }
  if (m.tag) self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ws => ws.forEach(w => w.postMessage({ type: 'fresh', tag: m.tag, at }))).catch(() => {});
  // RMPD водія змінили: позначка на телефоні. Програму можуть відкрити вже без зв'язку — старе «можна їхати» про цей рейс не показуємо, доки не прийде свіжа відповідь (app.js, rmpdFlag)
  if (/^rmpd-/.test(m.tag || '')) e.waitUntil(caches.open('rmpd-stale').then(c => c.put('./rmpd-stale/' + encodeURIComponent(m.tag), new Response(at))).catch(() => {}));
  e.waitUntil(self.registration.showNotification(m.title || 'Л-КОРП', { body: m.body || '', tag: m.tag || undefined, renotify: !!m.tag, icon: 'icon-192.png', badge: 'icon-192.png', data: { url: m.url || './', tag: m.tag || '', trip: m.trip || '', title: m.title || '' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  // З-085: відкриваємо саме те, про що сповіщення: відкритій програмі — повідомлення, закритій — адреса з міткою й рейсом
  const d = e.notification.data || {}, u = new URL(d.url || './', self.registration.scope);
  const doc = u.searchParams.get('doc') || '';   // нагадування про документи: який саме (Docs.js, docsUrl_)
  if (d.tag) { u.searchParams.set('push', d.tag); if (d.trip) u.searchParams.set('trip', d.trip); if (/^docs-/.test(d.tag) && d.title) u.searchParams.set('say', d.title); }
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ws => { const w = ws.find(x => x.url.startsWith(self.registration.scope));
    if (!w) return self.clients.openWindow(u.href); w.postMessage({ type: 'push', tag: d.tag, trip: d.trip, title: d.title, doc }); return w.focus(); }));
});
