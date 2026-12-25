/* Pruebas del trabajador de servicio (sw.js) sin navegador. Uso: node tests/cache.js
   Todas las páginas de un mismo usuario de GitHub Pages comparten el almacén de cachés:
   al activarse, este trabajador solo puede borrar las suyas. */
"use strict";
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const manejadores = {};
let nombres = [];
const self = {
  addEventListener: (n, f) => { manejadores[n] = f; }, skipWaiting: () => Promise.resolve(),
  clients: { claim: () => Promise.resolve() }
};
const caches = {
  keys: () => Promise.resolve(nombres.slice()),
  delete: k => { nombres = nombres.filter(n => n !== k); return Promise.resolve(true); },
  open: () => Promise.resolve({ addAll: () => Promise.resolve() })
};
const ctx = vm.createContext({ self, caches, Promise, URL, location: { origin: "https://ejemplo.github.io" } });
vm.runInContext(fs.readFileSync(path.join(__dirname, "../sw.js"), "utf8"), ctx);
const actual = vm.runInContext("VERSION", ctx);

(async () => {
  const ajenas = ["estrato-/estrato-pwa/-v1.13.1", "estrato-aves-/estrato-aves/-v0.23.1", "mapa-sismos-v4", "mapa-sismos-teselas-v1"];
  nombres = ajenas.concat(["log-trinchera-v0", "log-trinchera-v1", actual]);
  let espera;
  manejadores.activate({ waitUntil: p => { espera = p; } });
  await espera;
  assert.deepStrictEqual(nombres.filter(n => ajenas.includes(n)), ajenas, "conserva las cachés de otras aplicaciones");
  assert.ok(nombres.includes(actual), "conserva la versión actual");
  assert.deepStrictEqual(nombres.filter(n => /^log-trinchera-/.test(n)), [actual], "borra las versiones anteriores propias");
  // La página pide exactamente los archivos que se guardan, con el número de esta versión.
  const raiz = path.join(__dirname, ".."), html = fs.readFileSync(path.join(raiz, "index.html"), "utf8"), v = actual.replace(/^.*-v/, "");
  const lista = Array.from(vm.runInContext("ARCHIVOS", ctx)), pide = [...html.matchAll(/<(?:script src|link rel="stylesheet" href)="([^"]+)"/g)].map(m => m[1]);
  assert.deepStrictEqual(pide.filter(u => !lista.includes(u)), [], "la copia sin conexión tiene todo lo que pide la página");
  assert.deepStrictEqual(lista.filter(u => /\.(js|css)\b/.test(u) && !u.endsWith("?v=" + v)), [], "mismo número de versión en sw.js e index.html");
  assert.deepStrictEqual(lista.filter(u => u !== "./" && !fs.existsSync(path.join(raiz, u.split("?")[0]))), [], "los archivos de la lista existen");
  console.log("6 comprobaciones de la caché OK");
})().catch(e => { console.error("FALLA:", e.message); process.exit(1); });
