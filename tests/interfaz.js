/*
 * Pruebas de la interfaz en un Chrome sin ventana, con pantalla y toques de celular.
 * Necesita puppeteer (npm i puppeteer en otra carpeta y NODE_PATH apuntando a ella)
 * y la página servida por http:
 *   npx http-server -p 8123 .            (este repositorio)
 *   npx http-server -p 8124 ../calculadora-paleosismica   (opcional, prueba el enlace)
 *   node tests/interfaz.js
 */
"use strict";
const assert = require("assert");
const fs = require("fs"), os = require("os"), path = require("path");
const puppeteer = require("puppeteer");
const LOG = process.env.LOG_URL || "http://127.0.0.1:8123/";
const CALC = process.env.CALC_URL || "";
const espera = ms => new Promise(r => setTimeout(r, ms));
let ok = 0; const bien = (c, m) => { assert.ok(c, m); ok++; console.log("  ✓ " + m); };

(async () => {
  const nav = await puppeteer.launch({ args: ["--no-sandbox"] });
  const pg = await nav.newPage();
  const errores = [];
  pg.on("pageerror", e => errores.push(e.message));
  pg.on("console", m => { if (m.type() === "error") errores.push(m.text()); });
  await pg.emulate(puppeteer.KnownDevices["Pixel 5"]);
  const descargas = fs.mkdtempSync(path.join(os.tmpdir(), "lt-"));
  const cdp = await pg.createCDPSession();
  await cdp.send("Page.setDownloadBehavior", { behavior: "allow", downloadPath: descargas });
  await pg.goto(LOG, { waitUntil: "networkidle0" });
  await pg.waitForFunction(() => !!window.__lt?.p);

  const estado = () => pg.evaluate(() => JSON.parse(JSON.stringify({ p: window.__lt.p, sel: window.__lt.sel, panel: window.__lt.panel })));
  const clic = sel => pg.evaluate(s => document.querySelector(s).click(), sel);
  // Toque en coordenadas del log (m), convertidas a pantalla con la matriz del SVG.
  const aPantalla = (x, z) => pg.evaluate((x, z) => {
    const s = document.getElementById("lienzo"), p = s.createSVGPoint(); p.x = x * 100; p.y = -z * 100;
    const q = p.matrixTransform(s.getScreenCTM()); return [q.x, q.y];
  }, x, z);
  const tocar = async (x, z) => { const [a, b] = await aPantalla(x, z); await pg.touchscreen.tap(a, b); await espera(120); };

  // 1. Proyecto nuevo y rejilla.
  await clic("#b-proyectos"); await espera(200);
  const idAnterior = (await estado()).p.id;
  await clic("[data-accion='proy-nuevo']");
  await pg.waitForFunction(id => window.__lt.p.id !== id, {}, idAnterior);
  bien(await pg.evaluate(() => document.body.dataset.vista) === "inicio", "una trinchera nueva abre el inicio con sus fichas");
  await clic("[data-ficha='dibujo']"); await espera(300);

  // 2. Dibujar una unidad tocando vértices y cerrando en el primero.
  await clic(".herr[data-h='unidad']"); await espera(100);
  for (const [x, z] of [[1, 1], [4, 1], [4, 2], [1, 2], [1, 1]]) await tocar(x, z);
  let st = await estado();
  const pol = st.p.elementos.find(e => e.tipo === "unidad");
  bien(pol && pol.puntos.length === 4, "unidad cerrada con 4 vértices");
  bien(st.p.unidades.length === 1 && pol.unidad === st.p.unidades[0].id, "se creó la unidad U1 y se asignó");
  bien(Math.abs(pol.puntos[1][0] - 4) < 1e-9 && Math.abs(pol.puntos[1][1] - 1) < 1e-9, "el imán lleva los vértices a la rejilla");

  // 3. Contacto con Terminar; el primer vértice se pega al vértice de la unidad.
  await clic(".herr[data-h='contacto']"); await espera(100);
  await tocar(4.02, 2.01); await tocar(7, 2.5);
  await clic("#c-terminar"); await espera(150);
  st = await estado();
  const con = st.p.elementos.find(e => e.tipo === "contacto");
  bien(con && con.puntos[0][0] === 4 && con.puntos[0][1] === 2, "contacto pegado al vértice existente");

  // 4. Falla a mano alzada con el dedo.
  await clic(".herr[data-h='falla']"); await espera(100);
  await pg.evaluate(() => { const c = document.getElementById("o-mano"); c.checked = true; c.dispatchEvent(new Event("change", { bubbles: true })); });
  const [ax, ay] = await aPantalla(5, 0.2), [bx, by] = await aPantalla(5.8, 2.6);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: ax, y: ay }] });
  for (let i = 1; i <= 12; i++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: ax + (bx - ax) * i / 12 + (i % 2) * 0.4, y: ay + (by - ay) * i / 12 }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await espera(200);
  st = await estado();
  const falla = st.p.elementos.find(e => e.tipo === "falla");
  bien(falla && falla.puntos.length >= 2 && falla.puntos.length <= 4, "falla a mano alzada simplificada (" + (falla && falla.puntos.length) + " vértices)");

  // 5. Muestra dentro de la unidad: toma su unidad sola y abre el formulario.
  await clic(".herr[data-h='muestra']"); await espera(100);
  await tocar(2.5, 1.5); await espera(200);
  st = await estado();
  const m = st.p.elementos.find(e => e.tipo === "muestra");
  bien(m && m.unidad === pol.unidad && st.panel === "elemento" && st.sel === m.id, "muestra asignada a U1 y formulario abierto");
  await pg.evaluate(() => {
    const f = (c, v) => { const el = document.querySelector("[data-c='" + c + "']"); el.focus(); el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); };
    f("edad", "1650"); f("sigma", "35"); f("calMin", "1415"); f("calMax", "1610");
  });
  await espera(400);
  bien(/1415–1610 años AP/.test(await pg.$eval("[data-calc-muestra]", e => e.textContent)), "edad calibrada leída en el formulario");

  // 6. Deshacer y rehacer.
  const antes = (await estado()).p.elementos.length;
  await clic("[data-accion='elemento-borrar']"); await espera(150);
  bien((await estado()).p.elementos.length === antes - 1, "borrar elemento");
  await clic("#b-deshacer"); await espera(150);
  bien((await estado()).p.elementos.length === antes, "deshacer lo recupera");
  await clic("#b-rehacer"); await espera(150);
  bien((await estado()).p.elementos.length === antes - 1, "rehacer lo vuelve a borrar");
  await clic("#b-deshacer"); await espera(150);

  // 7. Elegir un elemento con un toque.
  await clic(".pestanas [data-panel='']");
  await clic(".herr[data-h='mover']"); await espera(100);
  await tocar(6, 2.36); await espera(200);
  st = await estado();
  bien(st.sel === con.id && st.panel === "elemento", "tocar el contacto lo selecciona");

  bien(await pg.evaluate(() => { const r = document.getElementById("panel").getBoundingClientRect(); return r.top > window.innerHeight * 0.4; }), "el editor ocupa solo la parte de abajo");
  await clic("[data-accion='cerrar']"); await espera(150);

  // 8. Pellizcar para acercar.
  const s0 = await pg.evaluate(() => window.__lt.vista.s);
  const [cx, cy] = await aPantalla(4, 1.5);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: cx - 30, y: cy, id: 1 }, { x: cx + 30, y: cy, id: 2 }] });
  for (let i = 1; i <= 8; i++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: cx - 30 - i * 8, y: cy, id: 1 }, { x: cx + 30 + i * 8, y: cy, id: 2 }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await espera(200);
  const s1 = await pg.evaluate(() => window.__lt.vista.s);
  bien(s1 > s0 * 1.8, "el pellizco acerca la vista (" + s0.toFixed(0) + " → " + s1.toFixed(0) + " px/m)");

  // 9. Persistencia: recargar conserva el proyecto.
  await espera(800);
  const id = (await estado()).p.id;
  await pg.reload({ waitUntil: "networkidle0" }); await espera(500);
  await pg.waitForFunction(() => !!window.__lt?.p);
  st = await estado();
  bien(st.p.id === id && st.p.elementos.length === antes, "al recargar sigue el mismo log");

  // 10. Ejemplo, eventos y enlace a la calculadora.
  bien(await pg.evaluate(() => document.body.dataset.vista) === "detalle", "y en la misma sección donde estaba");
  await clic("#v-inicio"); await espera(200); await clic("#b-proyectos"); await espera(300);
  await clic("[data-accion='proy-ejemplo']");
  await pg.waitForFunction(() => window.__lt.p.eventos.length === 2);
  await clic(".pestanas [data-panel='eventos']"); await espera(300);
  const txt = await pg.$eval("#resumen-calc pre", e => e.textContent);
  bien(txt === "795-1610\n2380-3824", "edades listas para la calculadora");
  const enlace = await pg.evaluate(() => window.Log.enlaceCalculadora(window.__lt.p));
  if (CALC) {
    const pc = await nav.newPage();
    await pc.goto(CALC + enlace.split("#")[1].replace(/^/, "#"), { waitUntil: "networkidle0" }); await espera(500);
    const v = await pc.$eval("#e-edades", e => e.value);
    bien(v === "795-1610\n2380-3824", "la calculadora recibe las edades en Recurrencia");
    const activo = await pc.evaluate(() => document.querySelector(".panel.activo").id);
    bien(activo === "recurrencia", "la calculadora abre la pestaña de recurrencia");
    const res = await pc.$eval("#e-res", e => e.textContent);
    bien(/eventos|simulaciones/i.test(res), "la calculadora calcula la recurrencia con esas edades");
    const enlace2 = await pg.evaluate(() => { const L = window.Log, r = L.desplazamientoPorEvento(window.__lt.p).eventos[1]; return L.enlaceCalculadora(window.__lt.p, { que: "desplazamiento", d: r.vertical, s: r.sigma }); });
    await pc.goto("about:blank");
    await pc.goto(CALC + "#" + enlace2.split("#")[1], { waitUntil: "networkidle0" }); await espera(500);
    const kd = await pc.evaluate(() => [document.getElementById("k-d").value, document.getElementById("k-d-s").value, document.getElementById("k-tipo").value]);
    bien(kd[0] === "0.7" && kd[1] === "0.071" && kd[2] === "N", "la calculadora recibe el desplazamiento de E2 (" + kd.join(", ") + ")");
    await pc.close();
  } else console.log("  (sin CALC_URL: no se probó la calculadora)");

  // 11. Exportar SVG, PNG, JSON y CSV.
  await clic(".pestanas [data-panel='exportar']"); await espera(200);
  bien(/Sin respaldo/.test(await pg.$eval("#panel", e => e.textContent)), "avisa que el log no tiene respaldo");
  for (const a of ["exp-svg", "exp-png", "exp-json", "exp-csv-e"]) { await clic("[data-accion='" + a + "']"); await espera(1500); }
  const archivos = fs.readdirSync(descargas);
  bien(/Este log está respaldado/.test(await pg.$eval("#panel", e => e.textContent)), "al exportar el .json queda respaldado");
  ["svg", "png", "json", "eventos.csv"].forEach(ext => bien(archivos.some(f => f.endsWith(ext)), "descarga ." + ext));
  const png = fs.readFileSync(path.join(descargas, archivos.find(f => f.endsWith(".png"))));
  const ancho = png.readUInt32BE(16), alto = png.readUInt32BE(20);
  bien(ancho * alto <= 16e6 && ancho > 3000, "PNG de " + ancho + " × " + alto + " px dentro del límite de iOS");

  // PDF: la página de impresión tiene el tamaño de la figura.
  await pg.evaluate(() => { window.print = () => {}; });
  await clic("[data-accion='exp-pdf']"); await espera(400);
  const pagina = await pg.evaluate(() => document.getElementById("estilo-pagina").textContent);
  const pdf = await pg.pdf({ preferCSSPageSize: true, printBackground: true });
  const anchoMM = +pagina.match(/size: (\d+)mm/)[1];
  const rutaPdf = path.join(descargas, "figura.pdf"); fs.writeFileSync(rutaPdf, pdf);
  let info = null;
  try { info = require("child_process").execFileSync("pdfinfo", [rutaPdf]).toString(); } catch (e) { console.log("  (sin pdfinfo: no se midió el PDF)"); }
  if (info) {
    const pts = info.match(/Page size:\s+([\d.]+) x ([\d.]+)/), paginas = +info.match(/Pages:\s+(\d+)/)[1];
    bien(Math.abs(+pts[1] / 72 * 25.4 - anchoMM) < 1.5, "PDF del tamaño de la figura (" + anchoMM + " mm de ancho)");
    bien(paginas === 1, "el PDF tiene una sola página");
  }

  // Foto de fondo: cargar y calibrar con dos puntos.
  await clic(".pestanas [data-panel='datos']"); await espera(200);
  const foto = await pg.$("#f-archivo");
  await foto.uploadFile(path.join(__dirname, "..", "img", "icono-512.png")); await espera(1500);
  st = await estado();
  bien(st.p.foto && st.p.foto.ancho === 512, "foto cargada");
  await clic("[data-accion='foto-calibrar']"); await espera(200);
  const T0 = st.p.foto.transform;
  const enFoto = (u, v) => [T0.a * u + T0.b * v + T0.tx, T0.a * (-v) + T0.b * u + T0.tz];
  for (const [u, v, x, z] of [[100, 400, 1, 1], [400, 100, 3, 3]]) {
    const q = enFoto(u, v); await tocar(q[0], q[1]);
    await pg.evaluate((x, z) => { document.getElementById("c-x").value = x; document.getElementById("c-z").value = z; document.getElementById("c-ok").click(); }, x, z);
    await espera(150);
  }
  st = await estado();
  const T = st.p.foto.transform, ap = (u, v) => [T.a * u - T.b * -v + T.tx, T.a * -v + T.b * u + T.tz];
  const p1 = ap(100, 400), p2 = ap(400, 100);
  bien(Math.hypot(p1[0] - 1, p1[1] - 1) < 0.03 && Math.hypot(p2[0] - 3, p2[1] - 3) < 0.03, "la calibración lleva los puntos de control a sus coordenadas");
  await pg.screenshot({ path: path.join(descargas, "foto.png") });

  // 12. Importar el .json como copia.
  const json = archivos.find(f => f.endsWith(".json"));
  await clic("#v-inicio"); await espera(200); await clic("#b-proyectos"); await espera(300);
  pg.once("dialog", d => d.dismiss());
  const input = await pg.$("#f-importar");
  await input.uploadFile(path.join(descargas, json)); await espera(800);
  st = await estado();
  bien(/importado/.test(st.p.nombre) && st.p.elementos.length > 20, "importar el .json lo abre como copia");

  // 13. Sin conexión: con el trabajador de servicio, la página carga sin red.
  await pg.evaluate(() => navigator.serviceWorker && navigator.serviceWorker.ready);
  await espera(500);
  await pg.setOfflineMode(true);
  await pg.reload({ waitUntil: "domcontentloaded" }); await espera(800);
  bien(await pg.evaluate(() => !!(window.Log && window.__lt && window.__lt.p)), "la página carga sin conexión");
  await pg.setOfflineMode(false);

  bien(errores.length === 0, "sin errores en la consola" + (errores.length ? ": " + errores.join(" | ") : ""));
  await pg.screenshot({ path: path.join(descargas, "final.png") });
  console.log(ok + " comprobaciones de interfaz OK");
  await nav.close();
})().catch(e => { console.error(e); process.exit(1); });
