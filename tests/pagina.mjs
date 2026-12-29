// Prueba de la página completa en Chrome sin ventana. No necesita instalar nada: solo Node 22 y Chrome.
// Uso: node tests/pagina.mjs   (CHROME=/ruta/al/navegador si no lo encuentra)
// Recorre todas las secciones, las fichas y el informe en escritorio y en celular y falla si hay errores de JavaScript, archivos
// propios que no cargan, bloqueos de la política de seguridad o contenido más ancho que la pantalla.
// Los servicios externos (mapas de fondo, USGS…) pueden fallar sin que falle la prueba.
import { createServer } from "node:http";
import { readFile, mkdtemp, rm } from "node:fs/promises";
import { existsSync } from "node:fs";
import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
import { join, extname, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = fileURLToPath(new URL("..", import.meta.url));
const TIPOS = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".geojson": "application/geo+json", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json" };
const servidor = createServer(async (req, res) => {
  let ruta = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)).replace(/^([/\\]|\.\.)+/, "");
  if (!ruta || /[/\\]$/.test(ruta)) ruta += "index.html";
  if (ruta === "favicon.ico") { res.writeHead(204); return res.end(); }
  try {
    const datos = await readFile(join(raiz, ruta));
    res.writeHead(200, { "content-type": TIPOS[extname(ruta)] || "application/octet-stream" }); res.end(datos);
  } catch { res.writeHead(404); res.end(); }
});
await new Promise((ok) => servidor.listen(0, "127.0.0.1", ok));
const base = "http://127.0.0.1:" + servidor.address().port + "/";

const candidatos = [process.env.CHROME, "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe"];
const chrome = candidatos.find((c) => c && existsSync(c));
if (!chrome) { console.error("No encontré Chrome. Indica su ruta en la variable CHROME."); process.exit(2); }
const perfil = await mkdtemp(join(tmpdir(), "pagina-"));
const proceso = spawn(chrome, ["--headless=new", "--no-sandbox", "--disable-gpu", "--no-first-run", "--remote-debugging-port=0",
  "--user-data-dir=" + perfil, "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
const direccion = await new Promise((ok, mal) => {
  let texto = "";
  proceso.stderr.on("data", (d) => { texto += d; const m = /ws:\/\/\S+/.exec(texto); if (m) ok(m[0]); });
  proceso.on("exit", () => mal(new Error("Chrome se cerró al iniciar")));
  setTimeout(() => mal(new Error("Chrome no respondió")), 30000).unref();
});
const ws = new WebSocket(direccion);
await new Promise((ok, mal) => { ws.onopen = ok; ws.onerror = mal; });
let numero = 0; const espera = new Map(), oyentes = [];
ws.onmessage = ({ data }) => {
  const m = JSON.parse(data);
  if (m.id) { const p = espera.get(m.id); espera.delete(m.id); m.error ? p[1](new Error(m.error.message)) : p[0](m.result); }
  else oyentes.forEach((f) => f(m));
};
const pedir = (method, params = {}, sessionId) => new Promise((ok, mal) => { espera.set(++numero, [ok, mal]); ws.send(JSON.stringify({ id: numero, method, params, sessionId })); });
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));

const fallos = []; let pestanas = 0, fichas = 0;
async function revisar(nombre, ancho, alto, movil) {
  const { targetId } = await pedir("Target.createTarget", { url: "about:blank" });
  const { sessionId: s } = await pedir("Target.attachToTarget", { targetId, flatten: true });
  const oir = (m) => {
    if (m.sessionId !== s) return;
    if (m.method === "Runtime.exceptionThrown") { const e = m.params.exceptionDetails; fallos.push(nombre + ": " + (e.exception?.description || e.text).split("\n").slice(0, 2).join(" ")); }
    if (m.method === "Network.responseReceived" && m.params.response.url.startsWith(base) && m.params.response.status >= 400) fallos.push(nombre + ": " + m.params.response.status + " en " + m.params.response.url.slice(base.length));
    if (m.method === "Log.entryAdded" && /Content Security Policy/.test(m.params.entry.text)) fallos.push(nombre + ": " + m.params.entry.text.slice(0, 260));
  };
  oyentes.push(oir);
  for (const d of ["Page", "Runtime", "Network", "Log"]) await pedir(d + ".enable", {}, s);
  await pedir("Emulation.setDeviceMetricsOverride", { width: ancho, height: alto, deviceScaleFactor: 1, mobile: movil }, s);
  const evaluar = async (expression) => {
    const r = await pedir("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true }, s);
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  // IndexedDB puede tardar más que la carga HTML en un perfil recién creado.
  async function cargar(h) {
    await pedir("Page.navigate", { url: base + h }, s);
    for (let i = 0; i < 450; i++) {
      if (await evaluar("location.href === " + JSON.stringify(base + h) + " && document.readyState === 'complete' && !!window.__lt?.p")) return;
      await pausa(100);
    }
    throw new Error(nombre + ": no terminó de abrir el proyecto " + h);
  }
  await cargar("");
  const sobra = () => evaluar("document.documentElement.scrollWidth - document.documentElement.clientWidth");
  if (!(await evaluar("document.title"))) fallos.push(nombre + ": la página no tiene título");
  const botones = "[...document.querySelectorAll('[role=tab], .pestanas button')]", n = await evaluar(botones + ".length");
  for (let i = -1; i < n; i++) {
    let cual = "inicio";
    if (i >= 0) { cual = await evaluar(`(() => { const b = ${botones}[${i}]; b.click(); return b.textContent.trim(); })()`); await pausa(350); pestanas++; }
    const x = await sobra();
    if (x > 1) fallos.push(`${nombre}: «${cual}» se sale ${x} px de la pantalla`);
  }
  // Segunda visita, con un proyecto guardado: el inicio y una ficha enlazada se muestran.
  for (const [h, que] of [["", "[data-ficha]"], ["#ficha-sismos", "#vista-ficha .f-caja"], ["#informe", "#hoja *"]]) {
    await pedir("Page.navigate", { url: "about:blank" }, s); await pausa(150);
    await cargar(h);
    if (!(await evaluar(`document.querySelectorAll('${que}').length`))) fallos.push(`${nombre}: al volver, «${h || "inicio"}» sale vacío`);
  }
  await evaluar("Trinchera.vista('inicio')"); await pausa(200);
  // Mismo orden, nombre y color en las tarjetas y en el modo completo.
  const mismo = await evaluar(`(() => {
    const t = [...document.querySelectorAll('[data-ficha] .ficha-nombre')].map((x) => x.textContent), b = [...document.querySelectorAll('.pestanas button')].slice(0, t.length).map((x) => x.firstChild.textContent.trim());
    return t.length === 5 && t.join() === b.join() ? '' : t.join() + ' / ' + b.join();
  })()`);
  if (mismo) fallos.push(nombre + ": las fichas y las secciones no coinciden: " + mismo);
  // Recorrido desde cero, con toques reales en los botones: un dato, informe, todos los datos, ida y vuelta y «atrás».
  const mal = await evaluar(`(async () => {
    const e = (ms) => new Promise((x) => setTimeout(x, ms)), id = (x) => document.getElementById(x), v = id('vista-ficha'), malas = [], T = Trinchera;
    const vista = () => document.body.dataset.vista, valor = () => v.querySelector('.f-valor, .f-filas').textContent.replace(/\\s+/g, ' ').trim();
    const clic = async (s, r) => { const b = (r || document).querySelector(s); if (!b) throw new Error('falta ' + s); b.click(); await e(60); };
    const pon = async (s, x) => { const i = v.querySelector(s); if (!i) throw new Error('falta ' + s); i.value = x; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); await e(40); };
    const espero = (c, t) => { if (!c) malas.push(t); };
    const capa = (c) => clic('.f-chips.capas button:nth-child(' + c + ')', v);
    const abre = async (k) => { await clic('#v-inicio'); await clic('[data-ficha=' + k + ']'); await e(60); };
    const anterior = T.p().id;
    T.accion('proy-nuevo');
    for (let i = 0; i < 300 && T.p().id === anterior; i++) await e(100);
    espero(T.p().id !== anterior, 'no se creó la trinchera nueva');
    espero(vista() === 'inicio', 'una trinchera nueva abre el inicio');
    for (const k of Fichas.lista.slice(1)) { await abre(k); espero(document.documentElement.scrollWidth <= innerWidth + 1, 'la ficha vacía ' + k + ' se sale'); espero(/^(Aún sin|Sin)/.test(valor()), 'ficha vacía ' + k + ': ' + valor()); }
    Informe.abrir(); await e(60); espero(/Todavía no hay datos/.test(id('hoja').textContent) && id('n-pdf').disabled, 'informe sin datos');
    // Un solo dato: una muestra con edad, sin capas ni sismos.
    await abre('muestras'); await clic('[data-nuevo=muestra]', v); await pon('[data-c=calMin]', '1200'); await pon('[data-c=calMax]', '1300');
    espero(/1.?200 a 1.?300/.test(valor()), 'edad de la muestra: ' + valor());
    Informe.abrir(); await e(60); espero(!id('n-pdf').disabled && /M-1/.test(id('hoja').textContent) && /1.200 a 1.300/.test(Informe.texto()), 'informe con un solo dato');
    // Todo: tres capas, dos muestras, un sismo entre ellas y su separación.
    await abre('capas'); for (const m of ['suelo', 'limo', 'grava']) await clic('[data-material=' + m + ']', v);
    espero(/^3/.test(valor()), 'capas: ' + valor());
    await abre('muestras'); await capa(1); await clic('[data-nuevo=muestra]', v); await capa(2); await pon('[data-c=calMin]', '2100'); await pon('[data-c=calMax]', '2400');
    await clic('[data-sigue]', v); await clic('[data-nuevo=evento]', v); await capa(2);
    espero(/^1.?200 a 2.?400/.test(valor()), 'edad del sismo: ' + valor());
    await clic('[data-sigue]', v); await pon('[data-sep-capa]', '0,8'); await pon('[data-c=buzamiento]', '53,13');
    espero(/^0,8 m/.test(valor()) && /1 m/.test(v.querySelector('.f-nota').textContent), 'salto: ' + v.querySelector('.f-res').textContent);
    // Ida y vuelta con el mismo dato.
    await clic('[data-detalle]', v); espero(vista() === 'detalle' && id('panel').querySelector('[data-sep]').value.replace(',', '.') === '0.8', 'más detalle lleva el salto');
    await clic('[data-accion=menos]'); espero(vista() === 'ficha' && location.hash === '#ficha-desplazamiento', 'menos detalle vuelve a su ficha');
    history.back(); await e(250); espero(vista() === 'detalle', 'atrás vuelve al detalle'); history.back(); await e(250); espero(location.hash === '#ficha-desplazamiento', 'atrás vuelve a la ficha: ' + location.hash);
    history.back(); await e(250); espero(location.hash === '#ficha-sismos', 'atrás vuelve a los sismos: ' + location.hash);
    // Lo anotado en fichas no aparece dibujado.
    espero(!id('g-contenido').querySelector('[data-id]') && Log.ubicados(T.p()).length === 0, 'aparecen en el dibujo datos sin lugar');
    // Informe con todo y texto hostil.
    T.cambiar((p) => { p.falla = '<b id=malo>X'; p.notas = '<img src=x>'; p.unidades[0].nombre = '<i id=malo2>'; p.unidades[0].codigo = "U'<b>"; });
    Informe.abrir(); await e(80);
    const h = id('hoja').textContent, t = Informe.texto();
    espero(!id('malo') && !id('malo2') && !id('hoja').querySelector('img') && /<b id=malo>X/.test(h), 'el informe no escapa el texto');
    for (const x of ['0,8', 'Los sismos', 'Qué se supuso', 'Referencias']) espero(h.includes(x), 'el informe no dice «' + x + '»');
    espero(/0,8/.test(t) && !/undefined|NaN|null|\\[object/.test(t + h), 'texto del informe');
    espero(document.documentElement.scrollWidth <= innerWidth + 1, 'el informe se sale de la pantalla');
    dispatchEvent(new Event('beforeprint')); espero(document.body.classList.contains('imprime') && /^Informe/.test(document.title), 'impresión del informe'); dispatchEvent(new Event('afterprint')); espero(document.title === 'Log de trinchera', 'título tras imprimir: ' + document.title);
    await clic('#v-inicio'); espero(document.querySelectorAll('.ficha.lista').length === 4 && !id('malo'), 'marcas del inicio');
    return malas;
  })()`);
  mal.forEach((x) => fallos.push(nombre + ": " + x)); fichas += 5;
  oyentes.splice(oyentes.indexOf(oir), 1);
  await pedir("Target.closeTarget", { targetId });
}
try {
  await revisar("escritorio", 1366, 850, false);
  await revisar("celular", 360, 740, true);
} catch (e) { fallos.push(e.message); }
ws.close(); proceso.kill(); servidor.close(); servidor.closeAllConnections();
await new Promise((ok) => { if (proceso.exitCode !== null) ok(); else { proceso.on("exit", ok); setTimeout(ok, 3000).unref(); } });
await rm(perfil, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
[...new Set(fallos)].forEach((f) => console.log("FALLA " + f));
console.log(fallos.length ? fallos.length + " fallos" : `Página OK: ${pestanas} secciones y ${fichas} fichas revisadas en escritorio y celular`);
process.exit(fallos.length ? 1 : 0);
