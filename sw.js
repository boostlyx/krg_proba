// Кэш для работы при медленном/пропадающем интернете
var C = 'proba-v3', FILES = ['./', 'index.html', 'css/style.css', 'js/data.js', 'js/i18n.js', 'js/logic.js', 'js/app.js', 'manifest.json', 'icon.svg'];
self.addEventListener('install', function (e) { e.waitUntil(caches.open(C).then(function (c) { return c.addAll(FILES); })); self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== C; }).map(function (k) { return caches.delete(k); })); })); });
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request).then(function (r) {
    var net = fetch(e.request).then(function (res) { var cp = res.clone(); caches.open(C).then(function (c) { c.put(e.request, cp); }); return res; }).catch(function () { return r; });
    return r || net;
  }));
});
