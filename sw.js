/* Log de trinchera: trabajador de servicio para usar la página sin conexión. */
// Las páginas del mismo dominio comparten el almacén de cachés: aquí solo se tocan las que empiezan por PREFIJO.
var PREFIJO = "log-trinchera-";
var VERSION = PREFIJO + "v6";
var ARCHIVOS = [
  "./", "index.html", "manifest.webmanifest", "css/estilo.css",
  "vendor/nucleo/nucleo.js", "js/modelo.js", "js/dibujo.js", "js/almacen.js", "js/metodo.js", "js/app.js",
  "img/icono.svg", "img/icono-192.png", "img/icono-512.png"
];
self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) { return c.addAll(ARCHIVOS); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k.indexOf(PREFIJO) === 0 && k !== VERSION; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
// Primero la red (para recibir versiones nuevas) y, sin conexión, la copia guardada.
self.addEventListener("fetch", function (e) {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(function (r) {
    if (r && r.ok) { var copia = r.clone(); caches.open(VERSION).then(function (c) { c.put(e.request, copia); }); }
    return r;
  }).catch(function () {
    return caches.match(e.request, { ignoreSearch: true }).then(function (r) { return r || caches.match("index.html"); });
  }));
});
