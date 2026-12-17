// Кэш для работы при медленном/пропадающем интернете.
// index.html — однофайловая сборка (CSS и JS внутри), поэтому кэшируем только файлы, которые грузит сайт.
var C = 'proba-v13', FILES = ['./', 'index.html', 'manifest.json', 'icon.svg'];
self.addEventListener('install', function (e) {
  // каждый файл отдельно: если одного нет, остальные всё равно попадут в кэш
  e.waitUntil(caches.open(C).then(function (c) { return Promise.all(FILES.map(function (f) { return c.add(f).catch(function () {}); })); }));
  self.skipWaiting();
});
self.addEventListener('activate', function (e) { e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== C; }).map(function (k) { return caches.delete(k); })); })); });
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request).then(function (r) {
    var net = fetch(e.request).then(function (res) { var cp = res.clone(); caches.open(C).then(function (c) { c.put(e.request, cp); }); return res; }).catch(function () { return r; });
    return r || net;
  }));
});
