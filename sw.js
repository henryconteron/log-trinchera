/* Log de trinchera: trabajador de servicio para usar la página sin conexión. */
// Las páginas del mismo dominio comparten el almacén de cachés: aquí solo se tocan las que empiezan por PREFIJO.
var PREFIJO = "log-trinchera-";
// Al publicar cambios se sube este número y el «?v=» de index.html y de la lista: así nadie mezcla archivos de dos versiones.
var VERSION = PREFIJO + "v7";
var ARCHIVOS = [
  "./", "index.html", "manifest.webmanifest", "css/estilo.css?v=7",
  "vendor/nucleo/nucleo.js?v=7", "js/modelo.js?v=7", "js/dibujo.js?v=7", "js/almacen.js?v=7", "js/metodo.js?v=7", "js/app.js?v=7", "js/informe.js?v=7", "js/fichas.js?v=7",
  "vendor/letras/fredoka.woff2", "vendor/letras/nunito-sans.woff2",
  "img/icono.svg", "img/icono-192.png", "img/icono-512.png"
];
self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) { return c.addAll(ARCHIVOS.map(function (u) { return new Request(u, { cache: "reload" }); })); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k.indexOf(PREFIJO) === 0 && k !== VERSION; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
// Primero la red y, sin conexión, la copia guardada. Se pregunta siempre al servidor si el archivo cambió:
// así no se mezclan archivos de dos versiones que el navegador tuviera guardados.
self.addEventListener("fetch", function (e) {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request.mode === "navigate" ? e.request : new Request(e.request, { cache: "no-cache" })).then(function (r) {
    if (r && r.ok) { var copia = r.clone(); caches.open(VERSION).then(function (c) { c.put(e.request, copia); }); }
    return r;
  }).catch(function () {
    return caches.match(e.request, { ignoreSearch: true }).then(function (r) { return r || caches.match("index.html"); });
  }));
});
