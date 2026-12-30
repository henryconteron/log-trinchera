/* Log de trinchera: trabajador de servicio para usar la página sin conexión. */
"use strict";
// Las páginas del mismo dominio comparten el almacén de cachés: aquí solo se tocan las que empiezan por PREFIJO.
var PREFIJO = "log-trinchera-";
// «node tests/version.cjs --poner» escribe estas líneas. No se editan a mano.
/* lista */
var HUELLA = "2bb959be", VERSION = PREFIJO + "9032dc17", ARCHIVOS = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "css/estilo.css?v=2bb959be",
  "js/almacen.js?v=2bb959be",
  "js/app.js?v=2bb959be",
  "js/dibujo.js?v=2bb959be",
  "js/fichas.js?v=2bb959be",
  "js/informe.js?v=2bb959be",
  "js/metodo.js?v=2bb959be",
  "js/modelo.js?v=2bb959be",
  "js/secuencia.js?v=2bb959be",
  "vendor/nucleo/nucleo.js?v=2bb959be",
  "img/icono-192.png",
  "img/icono-512.png",
  "img/icono.svg",
  "vendor/letras/fredoka.woff2",
  "vendor/letras/nunito-sans.woff2"
];
/* fin de la lista */

// La copia se guarda entera o no se guarda. Si el servidor todavía entrega la portada anterior, se intenta en otra visita.
self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) {
    return c.addAll(ARCHIVOS.map(function (u) { return new Request(u, { cache: "no-cache" }); }))
      .then(function () { return c.match("index.html"); }).then(function (r) { return r.text(); })
      .then(function (t) { if (t.indexOf("?v=" + HUELLA) < 0) throw new Error("La portada es de otra versión."); });
  }).then(function () { return self.skipWaiting(); }, function (error) {
    return caches.delete(VERSION).then(function () { throw error; });
  }));
});
// Se conserva también la copia anterior: una pestaña abierta antes de actualizar todavía puede pedir sus archivos.
self.addEventListener("activate", function (e) {
  e.waitUntil(propias().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== VERSION; }).slice(0, -1).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
function propias() { return caches.keys().then(function (ks) { return ks.filter(function (k) { return k.indexOf(PREFIJO) === 0; }); }); }

function deLaCopia(peticion, opciones) { return caches.open(VERSION).then(function (c) { return c.match(peticion, opciones); }); }
// Un archivo con huella no cambia: se busca igual, letra por letra, en la copia actual y en la anterior.
function conHuella(peticion) {
  return propias().then(function (ks) {
    return ks.reduce(function (antes, k) {
      return antes.then(function (r) { return r || caches.open(k).then(function (c) { return c.match(peticion); }); });
    }, Promise.resolve());
  });
}
// La portada viene de la red. Si no hay conexión, o tarda más de 5 segundos, sale la copia, que es de una sola versión.
function portada(peticion, esLaPagina) {
  var copia = deLaCopia(esLaPagina ? "index.html" : peticion, { ignoreSearch: true });
  return new Promise(function (listo) {
    var espera = setTimeout(function () { copia.then(function (r) { if (r) listo(r); }); }, 5000);
    // Se pregunta siempre al servidor si la portada cambió, en vez de usar la que guardó el navegador.
    fetch(esLaPagina ? new Request(peticion.url, { cache: "no-cache", credentials: "same-origin" }) : peticion).then(function (r) {
      clearTimeout(espera);
      return r.status < 500 ? r : copia.then(function (c) { return c || r; });
    }, function () { clearTimeout(espera); return copia.then(function (c) { return c || Response.error(); }); }).then(listo);
  });
}
self.addEventListener("fetch", function (e) {
  var q = e.request, base = self.registration.scope;
  if (q.method !== "GET" || q.url.indexOf(base) !== 0) return;
  var ruta = q.url.slice(base.length).split("#")[0], nombre = ruta.split("?")[0];
  if (q.mode === "navigate") e.respondWith(portada(q, nombre === "" || nombre === "index.html"));
  else if (/\.(js|css)\?v=/.test(ruta)) e.respondWith(conHuella(q).then(function (r) { return r || fetch(q); }));
  else if (nombre.indexOf("vendor/") === 0) e.respondWith(deLaCopia(q).then(function (r) { return r || fetch(q); }));
  else e.respondWith(fetch(new Request(q, { cache: "no-cache" })).then(function (r) {
    return r.status < 500 ? r : deLaCopia(q, { ignoreSearch: true }).then(function (c) { return c || r; });
  }, function () { return deLaCopia(q, { ignoreSearch: true }).then(function (c) { return c || Response.error(); }); }));
});
