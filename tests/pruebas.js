/*
 * Pruebas del modelo y del dibujo. Ejecutar con: node tests/pruebas.js
 * Opcional: CALCULADORA=/ruta/a/calculadora-paleosismica compara el lector de edades
 * con el de la calculadora.
 */
"use strict";
const assert = require("assert");
const path = require("path");
const L = require("../js/modelo.js");
const D = require("../js/dibujo.js");

let ok = 0;
function cerca(a, b, tol, msg) { assert.ok(Math.abs(a - b) <= tol, `${msg}: obtenido ${a}, esperado ${b} ± ${tol}`); ok++; }
function igual(a, b, msg) { assert.deepStrictEqual(a, b, msg); ok++; }
function verdad(c, msg) { assert.ok(c, msg); ok++; }

// --- Normalización y archivos ---
const vacio = L.normalizar(null);
igual(vacio.formato, "log-trinchera", "formato");
igual(vacio.rejilla, { x0: 0, x1: 10, z0: 0, z1: 3, dx: 1, dz: 0.5 }, "rejilla por defecto");
const raro = L.normalizar({
  rejilla: { x0: 5, x1: 2, z0: 0, z1: 0, dx: -1, dz: "0,25" },
  unidades: [{ id: "u1", codigo: "U1", litologia: "nada", color: "rojo" }, null],
  eventos: [{ id: "e1", unidadInferior: "no-existe", evidencias: [{ tipo: "fisura", calidad: 9 }, { tipo: "x", calidad: "" }] }],
  elementos: [
    { tipo: "contacto", puntos: [[0, 0]] },                       // muy corto: se descarta
    { tipo: "contacto", puntos: [[0, 0], [1, "a"], [2, 1]] },      // punto malo: se quita
    { tipo: "hueco", puntos: [[0, 0], [1, 1]] },                   // tipo desconocido
    { tipo: "muestra", puntos: [[1, 1]], unidad: "u1", edad: "1200", sigma: "40", metodo: "C14" },
    { tipo: "horizonte", puntos: [[0, 0], [1, 1]], evento: "e9" }
  ]
});
igual(raro.rejilla, { x0: 5, x1: 15, z0: 0, z1: 3, dx: 1, dz: 0.25 }, "rejilla corregida y coma decimal");
igual(raro.unidades.length, 1, "unidad nula descartada");
igual(raro.unidades[0].litologia, "otra", "litología desconocida");
igual(raro.unidades[0].color, "#d9d2c3", "color inválido");
igual(raro.eventos[0].unidadInferior, "", "unidad inexistente en evento");
igual(raro.eventos[0].evidencias[0].calidad, 5, "calidad recortada a 5");
igual(raro.eventos[0].evidencias[1].tipo, "otra", "evidencia desconocida");
igual(raro.eventos[0].evidencias[1].calidad, null, "otra sin calidad");
igual(raro.elementos.length, 3, "elementos válidos");
igual(raro.elementos[0].puntos, [[0, 0], [2, 1]], "punto inválido quitado");
igual(raro.elementos[1].metodo, "14C", "método desconocido → 14C");
igual(raro.elementos[1].edad, 1200, "edad como número");
igual(raro.elementos[2].evento, "", "evento inexistente en horizonte");

const ej = L.ejemplo();
const copia = L.deserializar(L.serializar(ej));
igual(copia, L.normalizar(ej), "serializar y deserializar");
assert.throws(() => L.deserializar("{\"formato\":\"otro\"}"), /no es un log/); ok++;
assert.throws(() => L.deserializar(JSON.stringify({ formato: "log-trinchera", v: 99 })), /más nueva/); ok++;
igual(L.normalizar(L.normalizar(ej)), L.normalizar(ej), "normalizar es idempotente");

// --- Geometría ---
const cuadrado = [[0, 0], [1, 0], [1, 1], [0, 1]];
cerca(L.area(cuadrado), 1, 1e-12, "área del cuadrado");
igual(L.centroide(cuadrado), [0.5, 0.5], "centroide del cuadrado");
const tri = [[0, 0], [3, 0], [0, 3]];
igual(L.centroide(tri), [1, 1], "centroide del triángulo");
verdad(L.puntoEnPoligono([0.2, 0.2], cuadrado), "punto dentro");
verdad(!L.puntoEnPoligono([1.2, 0.2], cuadrado), "punto fuera");
const U = [[0, 0], [3, 0], [3, 3], [2, 3], [2, 1], [1, 1], [1, 3], [0, 3]]; // forma de U: el centroide cae en el hueco
verdad(!L.puntoEnPoligono(L.centroide(U), U), "centroide de la U fuera");
verdad(L.puntoEnPoligono(L.puntoEtiqueta(U), U), "etiqueta dentro de la U");
cerca(L.distPuntoSegmento([0.5, 1], [0, 0], [1, 0]), 1, 1e-12, "distancia a segmento");
cerca(L.distPuntoSegmento([2, 0], [0, 0], [1, 0]), 1, 1e-12, "distancia al extremo");
cerca(L.longitud([[0, 0], [3, 4], [3, 5]]), 6, 1e-12, "longitud");
igual(L.simplificar([[0, 0], [1, 0.001], [2, 0], [3, 0]], 0.01), [[0, 0], [3, 0]], "Douglas-Peucker quita colineales");
igual(L.simplificar([[0, 0], [1, 1], [2, 0]], 0.01).length, 3, "Douglas-Peucker conserva el vértice");
const els = [{ id: "a", tipo: "contacto", puntos: [[0, 0], [2, 0]] }];
igual(L.verticeCercano([2.05, 0.03], els, 0.1), [2, 0], "imán a vértice");
igual(L.verticeCercano([2.5, 0], els, 0.1), null, "sin vértice cerca");
igual(L.puntoSobreLinea([1, 0.05], els, 0.1), [1, 0], "imán a línea");
igual(L.ajustarRejilla([1.04, 0.47], { x0: 0, z0: 0, dx: 1, dz: 0.5 }, 0.1), [1, 0.5], "imán a la rejilla");
const elsSel = [{ id: "pol", tipo: "unidad", puntos: cuadrado }, { id: "lin", tipo: "contacto", puntos: [[0, 0.5], [1, 0.5]] }, { id: "m", tipo: "muestra", puntos: [[0.5, 0.52]] }];
igual(L.elementoEn([0.5, 0.51], elsSel, 0.05).id, "m", "prioridad: muestra");
igual(L.elementoEn([0.2, 0.51], elsSel, 0.05).id, "lin", "luego la línea");
igual(L.elementoEn([0.2, 0.8], elsSel, 0.05).id, "pol", "luego el polígono");

// --- Foto: semejanza con dos puntos ---
// Foto de 1000 × 500 px que cubre una pared de 10 × 5 m sin giro.
let t = L.semejanza([0, 0], [0, 5], [1000, 500], [10, 0]);
cerca(t.a, 0.01, 1e-12, "escala"); cerca(t.b, 0, 1e-12, "sin giro");
igual(L.aplicarSemejanza(t, 500, 250).map(v => +v.toFixed(9)), [5, 2.5], "centro de la foto");
// Foto girada 90°: la columna de píxeles (v) corre a lo largo de x.
t = L.semejanza([0, 0], [0, 0], [0, 100], [1, 0]);
igual(L.aplicarSemejanza(t, 0, 50).map(v => +v.toFixed(9)), [0.5, 0], "giro: punto medio");
igual(L.aplicarSemejanza(t, 100, 0).map(v => +v.toFixed(9)), [0, 1], "giro: eje u");
t = L.semejanza([120, 80], [1.2, 2.7], [910, 640], [6.4, 0.6]);
[[120, 80], [910, 640], [333, 444]].forEach(([u, v]) => {
  const q = L.aplicarSemejanza(t, u, v), w = L.invertirSemejanza(t, q[0], q[1]);
  cerca(w[0], u, 1e-9, "inversa u"); cerca(w[1], v, 1e-9, "inversa v");
  const m = L.matrizFotoSVG(t, 100);
  cerca(m[0] * u + m[2] * v + m[4], q[0] * 100, 1e-9, "matriz SVG x");
  cerca(m[1] * u + m[3] * v + m[5], -q[1] * 100, 1e-9, "matriz SVG y");
});
igual(L.semejanza([1, 1], [0, 0], [1, 1], [2, 2]), null, "puntos iguales");

// --- Edades de muestras ---
let e = L.edadMuestra({ metodo: "OSL", edad: 3400, sigma: 250 }, 2026);
cerca(e.centro, 3324, 1e-9, "OSL a años AP"); cerca(e.min, 2824, 1e-9, "OSL min"); cerca(e.max, 3824, 1e-9, "OSL max");
verdad(L.edadMuestra({ metodo: "14C", edad: 1650, sigma: 35, calMin: "", calMax: "" }).error, "14C sin calibrar");
e = L.edadMuestra({ metodo: "14C", edad: 1650, sigma: 35, calMin: 1610, calMax: 1415 });
igual([e.min, e.max], [1415, 1610], "rango calibrado ordenado");
verdad(L.edadMuestra({ metodo: "otro", calMin: "", calMax: "" }).error, "otro sin rango");

// Lector de edades: mismos formatos que la calculadora.
igual(L.leerEdad("1250 ± 50"), { tipo: "normal", media: 1250, sigma: 50 }, "±");
igual(L.leerEdad("1250+/-50"), { tipo: "normal", media: 1250, sigma: 50 }, "+/-");
igual(L.leerEdad("1350-1200"), { tipo: "uniforme", min: 1200, max: 1350 }, "rango");
igual(L.leerEdad("1200 a 1350", "normal"), { tipo: "normal", media: 1275, sigma: 37.5 }, "rango normal");
igual(L.leerEdad("1300"), { tipo: "fijo", valor: 1300 }, "fijo");
igual(L.leerEdad("hola"), null, "texto");
igual(L.leerEdad("0"), { tipo: "fijo", valor: 0 }, "0 AP es 1950");
igual(L.leerEdad("-50"), { tipo: "fijo", valor: -50 }, "edad posterior a 1950");
igual(L.leerEdad("-20-150"), { tipo: "uniforme", min: -20, max: 150 }, "rango que cruza 1950");
igual(L.leerEdad("1200-1350 cal BP"), { tipo: "uniforme", min: 1200, max: 1350 }, "cal BP");
["1.200", "1.200 ± 50", "1.200-1.350", "12.500", "1,200", "1650 ± 30 BP", "1250 BP", "0.8 ka BP", "0 d.C.", "1.797 d.C.", "1250 AP"].forEach(t => igual(L.leerEdad(t), null, "no se adivina «" + t + "»"));
// Años de calendario (no hay año 0: 1 d.C. es 1949 AP y 1 a.C. es 1950 AP) y miles de años.
[["1797 d.C.", 153], ["AD 1797", 153], ["1797 AD", 153], ["1797 CE", 153], ["2016 d.C.", -66], ["1 d.C.", 1949], ["1 a.C.", 1950], ["500 BC", 2449], ["500 BCE", 2449], ["0,8 ka", 800], ["1.250 ka", 1250], ["1.2 cal ka BP", 1200], ["1200,5", 1200.5], ["1200 años", 1200]]
  .forEach(q => igual(L.leerEdad(q[0]), { tipo: "fijo", valor: q[1] }, q[0]));
igual(L.leerEdad("cal AD 1200-1300"), { tipo: "uniforme", min: 650, max: 750 }, "rango de calendario");
igual(L.leerEdad("1200-1300 d.C.", "normal"), { tipo: "normal", media: 700, sigma: 25 }, "rango de calendario como normal");
igual(L.leerEdad("1500 ± 20 d.C."), { tipo: "normal", media: 450, sigma: 20 }, "año de calendario con error");
igual(L.leerEdad("800-500 a.C."), { tipo: "uniforme", min: 2449, max: 2749 }, "rango antes de Cristo");
igual(L.leerEdad("100 a.C. - 50 d.C."), { tipo: "uniforme", min: 1900, max: 2049 }, "de antes a después de Cristo");
igual(L.leerEdad("1,2 ± 0,1 ka"), { tipo: "normal", media: 1200, sigma: 100 }, "miles de años con error");
const rutaCalc = process.env.CALCULADORA;
if (rutaCalc) {
  const P = require(path.resolve(rutaCalc, "js/calc.js"));
  ["1250 ± 50", "1250+-50", "1350–1200", "1200 a 1350", "1300", "0", "x", "12.5", "100-100", "5 ± 0", "-50", "-20-150", "−30", "1.200", "1.200 ± 50", "1200 cal BP", "1200-1350 cal AP", "1650 ± 30 BP", "1200,5", "AD 1797", ""].forEach(s => {
    ["uniforme", "normal"].forEach(m => igual(L.leerEdad(s, m), P.leerEdad(s, m), "igual que la calculadora: " + s));
  });
  console.log("Comparado con la calculadora en " + rutaCalc);
}

// --- Edad de los eventos (ejemplo, calculado a mano) ---
// E1 deforma U3. Abajo: M-2 (1415–1610), M-3 (2380–2720), M-4 OSL (2824–3824) → antiguo = 1610.
// Arriba: M-1 (795–935) → joven = 795.
// E2 deforma U5. Abajo: M-4 → antiguo = 3824. Arriba: M-1, M-2, M-3 → joven = máx(795, 1415, 2380) = 2380.
const cod = L.codigosEventos(ej);
const [E1, E2] = L.eventosOrdenados(ej);
igual([cod[E1.id], cod[E2.id]], ["E1", "E2"], "códigos por orden");
let r = L.edadEvento(ej, E1);
igual([r.min, r.max, r.texto], [795, 1610, "795-1610"], "edad E1");
igual(r.abajo.map(o => o.muestra.codigo).sort(), ["M-2", "M-3", "M-4"], "muestras de abajo de E1");
r = L.edadEvento(ej, E2);
igual([r.min, r.max, r.texto], [2380, 3824, "2380-3824"], "edad E2");
// Excluir una muestra cambia la cota.
const ej2 = JSON.parse(JSON.stringify(ej));
ej2.elementos.find(m => m.codigo === "M-3").excluir = true;
r = L.edadEvento(ej2, L.eventosOrdenados(ej2)[1]);
igual(r.texto, "1415-3824", "E2 sin M-3");
// Inversión: muestra de arriba más antigua que las de abajo.
ej2.elementos.find(m => m.codigo === "M-1").calMin = 1700; ej2.elementos.find(m => m.codigo === "M-1").calMax = 1800;
r = L.edadEvento(ej2, L.eventosOrdenados(ej2)[0]);
verdad(r.inconsistente && r.texto === "" && /retrabajado/.test(r.avisos.join(" ")), "inversión detectada");
// Solo un lado.
const ej3 = JSON.parse(JSON.stringify(ej));
ej3.elementos = ej3.elementos.filter(m => m.codigo !== "M-1");
r = L.edadEvento(ej3, L.eventosOrdenados(ej3)[0]);
verdad(r.texto === "" && r.max === 1610 && /Solo hay edad máxima/.test(r.avisos.join(" ")), "solo edad máxima");
// Edad escrita a mano.
ej3.eventos[0].edadManual = "1280 ± 40";
r = L.edadEvento(ej3, ej3.eventos[0]);
igual([r.fuente, r.min, r.max, r.texto], ["manual", 1200, 1360, "1280 ± 40"], "edad manual");
ej3.eventos[0].edadManual = "algo";
verdad(/No pude leer/.test(L.edadEvento(ej3, ej3.eventos[0]).avisos.join(" ")), "edad manual ilegible");
// Evento sin unidad.
verdad(/Elige la unidad/.test(L.edadEvento(ej, { id: "x", unidadInferior: "", edadManual: "", evidencias: [] }).avisos[0]), "sin unidad");

// --- Evidencias (Scharer et al., 2007; 2014) ---
igual(L.EVIDENCIAS.filter(v => v.calidad !== null).map(v => v.calidad), [0, 1, 2, 3, 4, 5, 5], "escala 0–5");
const s = L.resumenEvidencias([{ calidad: 4 }, { calidad: 5 }, { calidad: null }]);
igual([s.obs, s.conCalidad, s.rs, s.rm, s.ra], [3, 2, 9, 5, 4.5], "Obs, Rs, Rm, Ra");
igual(L.resumenEvidencias([]), { obs: 0, conCalidad: 0, rs: 0, rm: null, ra: null }, "sin evidencias");

// --- Desplazamiento por evento ---
// Separaciones del ejemplo: U3 (solo E1) = 0.5 m; U5 (E1 + E2) = 1.2 m → E1 0.5, E2 0.7.
const u3 = ej.unidades.find(u => u.codigo === "U3"), u5 = ej.unidades.find(u => u.codigo === "U5"), u1 = ej.unidades.find(u => u.codigo === "U1");
igual([L.eventosQueAfectan(ej, u3.id), L.eventosQueAfectan(ej, u5.id), L.eventosQueAfectan(ej, u1.id)], [1, 2, 0], "eventos que afectan");
const d = L.desplazamientoPorEvento(ej);
cerca(d.eventos[0].vertical, 0.5, 1e-9, "d E1"); cerca(d.eventos[1].vertical, 0.7, 1e-9, "d E2");
cerca(d.eventos[1].sigma, Math.hypot(0.05, 0.05), 1e-12, "σ en cuadratura");
cerca(d.eventos[0].neto, 0.5 / Math.sin(63 * Math.PI / 180), 1e-12, "neto con buzamiento");
// Dos medidas del mismo marcador: se promedian.
const ej4 = JSON.parse(JSON.stringify(ej));
ej4.elementos.push({ id: "s3", tipo: "separacion", unidad: u3.id, puntos: [[4, 2], [4.2, 1.4]], sigma: 0 });
cerca(L.desplazamientoPorEvento(ej4).eventos[0].vertical, 0.55, 1e-9, "promedio de dos medidas");
// Sin marcador para E1: E2 no se puede separar.
const ej5 = JSON.parse(JSON.stringify(ej));
ej5.elementos = ej5.elementos.filter(x => !(x.tipo === "separacion" && x.unidad === u3.id));
const d5 = L.desplazamientoPorEvento(ej5);
verdad(d5.eventos[0].vertical === undefined && d5.eventos[1].vertical === undefined && d5.eventos[1].acumulada > 1.19, "falta S(1)");
// Separación en una unidad que nada desplaza.
const ej6 = JSON.parse(JSON.stringify(ej));
ej6.elementos.push({ id: "s4", tipo: "separacion", unidad: u1.id, puntos: [[1, 2.6], [2, 2.6]], sigma: 0 });
verdad(/ningún evento/.test(L.desplazamientoPorEvento(ej6).avisos.join(" ")), "aviso sin eventos");

// --- Enlace con la calculadora ---
const url = L.enlaceCalculadora(ej);
verdad(url.indexOf("https://henryconteron.github.io/calculadora-paleosismica/#d=") === 0, "base del enlace");
const carga = url.split("#d=")[1];
verdad(!/[+/=]/.test(carga), "base64url sin + / =");
igual(L.leerBase64url(carga), { v: 1, d: { "e-edades": "795-1610\n2380-3824", "e-orden": "lista" }, p: "recurrencia" }, "carga de edades, con el orden estratigráfico");
// Un evento que puede ser posterior a 1950 no se recorta a 0 AP.
const joven = L.normalizar(JSON.parse(JSON.stringify(ej)));
joven.elementos.filter(m => m.codigo === "M-1").forEach(m => { m.metodo = "14C"; m.calMin = -20; m.calMax = 60; });
igual(L.edadEvento(joven, L.eventosOrdenados(joven)[0]).texto, "-20-1610", "límite joven posterior a 1950");
// Respaldo: abrir y guardar no cuenta como cambio; editar sí.
const rs = L.normalizar(JSON.parse(JSON.stringify(ej)));
igual(L.respaldoPendiente(rs), "Sin respaldo", "log sin exportar");
igual(L.respaldoPendiente(L.proyectoNuevo()), "", "un log vacío no pide respaldo");
L.marcarRespaldo(rs); rs.modificado = "2030-01-01T00:00:00Z";
igual(L.respaldoPendiente(L.normalizar(JSON.parse(JSON.stringify(rs)))), "", "respaldado, aunque se vuelva a guardar");
rs.elementos[0].puntos ? rs.elementos[0].puntos[0][0] += 0.01 : rs.elementos[0].x += 0.01;
verdad(/^Cambios sin respaldar desde el /.test(L.respaldoPendiente(rs)), "un cambio de 1 cm pide respaldo");
const url2 = L.enlaceCalculadora(ej, { que: "desplazamiento", d: 0.70004, s: 0.0707107 });
igual(L.leerBase64url(url2.split("#d=")[1]), { v: 1, d: { "k-d": "0.7", "k-d-s": "0.071", "k-tipo": "N" }, p: "campo" }, "carga de desplazamiento");
igual(L.enlaceCalculadora(ej, { que: "desplazamiento", d: 0 }), null, "sin desplazamiento");
igual(L.enlaceCalculadora(ej3), null, "menos de dos eventos completos");
igual(L.leerBase64url(L.base64url({ t: "ñandú ± σ" })), { t: "ñandú ± σ" }, "UTF-8 ida y vuelta");
// Mismo algoritmo que la calculadora (btoa(unescape(encodeURIComponent(json))) con -, _ y sin =).
const json = JSON.stringify({ v: 1, d: { "e-edades": "1250 ± 50" }, p: "recurrencia" });
igual(L.base64url(JSON.parse(json)), btoa(unescape(encodeURIComponent(json))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""), "codificación de la calculadora");

// --- OxCal ---
const ox = L.oxcal(ej).texto;
verdad(/Sequence\("Ejemplo \(datos inventados\)"\)/.test(ox), "Sequence");
verdad(ox.indexOf('R_Date("M-1",980,30);') > 0, "R_Date");
verdad(ox.indexOf('C_Date("M-4",' + (ej.anioMuestreo - 3400) + ',250);') > 0, "C_Date de OSL en año calendario");
const pos = k => ox.indexOf(k);
verdad(pos('Phase("U5")') < pos('Date("E2")') && pos('Date("E2")') < pos('Phase("U4")'), "E2 entre U5 y U4");
verdad(pos('Phase("U3")') < pos('Date("E1")') && pos('Date("E1")') < pos('Phase("U2")'), "E1 entre U3 y U2");
verdad(pos('Boundary("Inicio")') < pos("Phase") && pos('Boundary("Fin")') > pos('Date("E1")'), "Boundary al inicio y al final");
igual((ox.match(/\{/g) || []).length, (ox.match(/\}/g) || []).length, "llaves balanceadas");
const ej7 = JSON.parse(JSON.stringify(ej));
ej7.elementos.find(m => m.codigo === "M-3").excluir = true;
ej7.elementos.find(m => m.codigo === "M-2").metodo = "otro"; ej7.elementos.find(m => m.codigo === "M-2").edad = "";
const ox7 = L.oxcal(L.normalizar(ej7)).texto;
verdad(ox7.indexOf('// excluida: R_Date("M-3"') > 0 && ox7.indexOf('Phase("U4")') < 0, "muestra excluida comentada y fase vacía omitida");
verdad(ox7.indexOf('Date("M-2",U(340,535));') > 0, "rango calendario como U() en d.C.");
verdad(L.oxcal(L.normalizar({ nombre: 'a"b', unidades: [], eventos: [], elementos: [] })).texto.indexOf('Sequence("ab")') > 0, "comillas fuera de los nombres");

// --- Trinchera real: Penrose Drive, Utah (DuRoss et al., 2014) ---
const penrose = require("./penrose.js");
for (const modo of ["fecha", "limite"]) {
  const q = penrose(modo), t = q.texto, orden = ['Phase("2")', '"E7"', 'Phase("3")', '"E6"', 'Phase("S1")', '"E5"', 'Phase("5")', 'Phase("S2")', '"E4"', 'Phase("6a")', '"E3"', 'Phase("6b")', 'Phase("S3")', '"E2"', 'Phase("S4")', '"E1"', 'Phase("S5")'].map(k => t.indexOf(k));
  verdad(q.avisos.length === 0 && orden.every((v, i) => v > 0 && (!i || v > orden[i - 1])), "Penrose, " + modo + ": orden del modelo publicado");
  ["C_Date(\"L6\",-15760,340)", "C_Date(\"L5\",-14980,680)", "C_Date(\"Godsey\",-13619,1360)", "C_Date(\"L7\",-8940,600)", "C_Date(\"L8\",-5350,440)", "R_Date(\"R13\",10000,75)", "R_Date(\"R12\",495,30)"]
    .forEach(k => verdad(t.includes(k), "Penrose: " + k + " como en el apéndice E"));
  const n = r => (t.match(r) || []).length;
  igual([n(/ Date\("E/g), n(/ Boundary\("E/g), n(/Zero_Boundary\("Inicio S4"\);\n  Phase\("S4"\)/g)], modo === "fecha" ? [7, 0, 0] : [0, 7, 1], "Penrose, " + modo + ": eventos como fecha o como límite");
  q.publicado.forEach((e, i) => { const r = L.edadEvento(q.proyecto, q.proyecto.eventos[i]); verdad(!r.inconsistente && r.min <= e.publicado.media && e.publicado.media <= r.max, "Penrose: el rango simple de E" + (i + 1) + " (" + r.texto + ") contiene la edad publicada, " + e.publicado.media); });
}
{ // Tabla 3 del informe: separación acumulada (punto medio del rango) y desplazamiento de cada sismo.
  const q = penrose("fecha").proyecto, S = { S4: 1.4, S3: 2.4, "6a": 3.55, S2: 4.7, S1: 5.85, 3: 7.25 };
  for (const u in S) q.elementos.push({ id: "s" + u, tipo: "separacion", unidad: q.unidades.find(x => x.codigo === u).id, puntos: [[1, 0], [1.5, S[u]]], sigma: 0.1 });
  igual(L.desplazamientoPorEvento(q).eventos.slice(0, 6).map(r => +r.vertical.toFixed(2)), [1.4, 1, 1.15, 1.15, 1.15, 1.4], "Penrose: desplazamiento de cada sismo desde la separación acumulada");
}
igual(L.normalizar({ eventos: [{ oxcal: "otra cosa" }, { oxcal: "suelo" }] }).eventos.map(e => e.oxcal), ["", "suelo"], "modelo del evento desconocido queda sin elegir");
{ // Sin elegir qué supone cada sismo: el modelo es el de «entre las dos capas» y avisa.
  const q = penrose("fecha").proyecto, con = L.oxcal(q); q.eventos[1].oxcal = q.eventos[4].oxcal = ""; const sin = L.oxcal(q);
  const limpio = t => t.replace(/ \/\/ .*/g, "");
  igual(limpio(sin.texto), limpio(con.texto), "sin elegir: mismo modelo que «entre las dos capas»");
  verdad(sin.avisos.length === 1 && /E2, E5/.test(sin.avisos[0]) && /Date\("E2"\); \/\/ .*sin elegir/.test(sin.texto), "sin elegir: avisa cuáles");
  const h = L.huella(q); q.eventos.forEach(e => { if (!e.oxcal) delete e.oxcal; }); igual(L.huella(q), h, "el campo vacío no cuenta como cambio sin respaldar");
}
{ // La cuenta de la página contra las edades publicadas de Penrose Drive (tabla 5 y apéndice E del informe).
  const S = require("../js/secuencia.js"), q = penrose("limite"), z = L.piezasSecuencia(q.proyecto), r = S.resolver(z.piezas, { vueltas: 7000, quema: 2000 });
  // Mismo orden que el código para OxCal.
  const enTexto = [...q.texto.matchAll(/^ {2}(?:Zero_)?(Boundary|Date|Phase)\("([^"]+)"/gm)].map(m => m[1] === "Phase" ? "grupo" : m[2]);
  igual(z.piezas.map(x => x.k === "grupo" ? "grupo" : x.n), enTexto, "piezas en el mismo orden que el modelo de OxCal");
  igual(z.piezas.filter(x => x.k === "grupo").reduce((a, x) => a + x.m.length, 0), 20, "entran las 20 muestras");
  const dif = q.publicado.map((e, i) => Math.abs(r["E" + (i + 1)].media - e.publicado.media));
  verdad(dif.every(d => d < 260) && dif.filter(d => d < 110).length >= 6, "con lo que supusieron los autores, las medias publicadas (" + dif.map(Math.round).join(", ") + " años de diferencia)");
  verdad(q.publicado.every((e, i) => r["E" + (i + 1)].p5 < e.publicado.media && r["E" + (i + 1)].p95 > e.publicado.media), "y las siete caen dentro del rango del 90 %");
  const f = S.resolver(L.piezasSecuencia(q.proyecto, "fecha").piezas, {}); verdad(Math.abs(f.E6.p50 - r.E6.p50) > 800 && Math.abs(f.E5.p50 - r.E5.p50) < 60, "E6 depende del supuesto y E5 no");
  // Caso con solución exacta: un sismo entre una capa de 1000 y otra de 2000 AP cae en el medio.
  const m = v => ({ k: "grupo", m: [{ media: v, sigma: 1 }] }), x = S.resolver([{ k: "limite", n: "Inicio" }, m(2000), { k: "fecha", n: "E1" }, m(1000), { k: "limite", n: "Fin" }], { cadenas: 60 });
  verdad(Math.abs(x.E1.media - 1500) < 25 && Math.abs(x.E1.p5 - 1050) < 25 && Math.abs(x.E1.p95 - 1950) < 25, "un sismo sin más datos se reparte por igual entre las dos capas (" + Math.round(x.E1.media) + ")");
  igual(S.resolver([{ k: "limite", n: "Inicio" }, { k: "limite", n: "Fin" }]), null, "sin muestras no hay cuenta");
}

// --- CSV ---
const csvM = L.csvMuestras(ej).trim().split("\n");
igual(csvM.length, 5, "filas de muestras");
verdad(csvM[0].startsWith("codigo,metodo"), "cabecera de muestras");
const csvE = L.csvEventos(ej).trim().split("\n");
igual(csvE[1].split(",").slice(0, 5), ["E1", "U3", "795", "1610", "muestras"], "fila E1");
const ej8 = JSON.parse(JSON.stringify(ej)); ej8.elementos.find(m => m.codigo === "M-1").nota = 'dijo "hola", luego';
verdad(L.csvMuestras(L.normalizar(ej8)).indexOf('"dijo ""hola"", luego"') > 0, "comillas en CSV");

// --- Dibujo SVG ---
function bienFormado(xml) {
  const pila = [], re = /<(\/?)([a-zA-Z][\w:-]*)([^>]*?)(\/?)>/g;
  let m;
  while ((m = re.exec(xml))) {
    if (m[4] === "/") continue;
    if (m[1]) { if (pila.pop() !== m[2]) return false; } else pila.push(m[2]);
  }
  return pila.length === 0 && !/<[^>]*<|&(?!amp;|lt;|gt;|quot;|#)/.test(xml.replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, ""));
}
const fig = D.figura(ej, { escala: 20, edades: true });
verdad(bienFormado(fig), "figura bien formada");
const w = +fig.match(/width='([\d.]+)mm'/)[1];
verdad(w >= 8 * 50 + 22, "ancho: 8 m a 1:20 son 400 mm más márgenes");
verdad(/Escala 1:20/.test(fig) && /Horizonte del evento E2/.test(fig) && /Muestra: luminiscencia/.test(fig), "leyenda y escala");
verdad(/M-4 \(2824–3824 AP\)/.test(fig), "edad junto a la muestra");
verdad(fig.indexOf("Contacto, ubicación aproximada") < 0, "la leyenda solo lleva lo que hay");
const malo = L.normalizar(JSON.parse(JSON.stringify(ej))); malo.nombre = "<script>&\"x"; malo.unidades[0].codigo = "U<1>";
const fig2 = D.figura(malo, {});
verdad(fig2.indexOf("<script>") < 0 && fig2.indexOf("&lt;script&gt;&amp;&quot;x") > 0 && bienFormado(fig2), "texto escapado");
verdad(D.esc("M. D'Elia <b>&\"") === "M. D&#39;Elia &lt;b&gt;&amp;&quot;", "el apóstrofo no corta los campos");
const pant = D.contenido(ej, { k: 100, u: 1, seleccion: ej.elementos[0].id, manijas: true });
verdad((pant.match(/class='manija'/g) || []).length === ej.elementos[0].puntos.length, "manijas de vértices");
const fig50 = D.figura(ej, { escala: 50 });
verdad(+fig50.match(/width='([\d.]+)mm'/)[1] < w, "a 1:50 la figura es más chica");
verdad(bienFormado(D.figura(L.proyectoNuevo(), {})), "figura de proyecto vacío");

// ---------------------------------------------------------------- campos escritos a mano
[["1200", 1200], ["1200,5", 1200.5], ["2500 cal BP", 2500], ["2500 BP", 2500], ["-20", -20], ["0", 0]].forEach(function (c) { verdad(L.leerCampo(c[0], true) === c[1], "edad «" + c[0] + "»"); });
["1.200", "1,200", "1.200,5", "1 200", "2500 ± 30", "abc"].forEach(function (t) { verdad(isNaN(L.leerCampo(t, true)), "edad «" + t + "» no se adivina"); });
[["45°", 45], ["-1.072", -1.072], ["-77,803", -77.803]].forEach(function (c) { verdad(L.leerCampo(c[0]) === c[1], "campo «" + c[0] + "»"); });
["45-5", "5 m", "1.200,5"].forEach(function (t) { verdad(isNaN(L.leerCampo(t)), "campo «" + t + "» se rechaza"); });

// ---------------------------------------------------------------- fichas: datos sin lugar en el dibujo y corte
{
  const copia = () => JSON.parse(JSON.stringify(ej));
  verdad(L.serializar(ej).indexOf("sinUbicar") < 0, "los logs anteriores no cambian de forma ni de huella");
  const p = L.normalizar(copia()), m = p.elementos.find(e => e.tipo === "muestra" && e.codigo === "M-3"), s = p.elementos.find(e => e.tipo === "separacion");
  const antes = p.eventos.map(e => L.edadEvento(p, e)).map(r => [r.min, r.max]), d0 = L.desplazamientoPorEvento(p).eventos.map(d => d.vertical);
  m.sinUbicar = true; s.sinUbicar = true;
  const q = L.deserializar(L.serializar(p));
  verdad(q.elementos.filter(e => e.sinUbicar === true).length === 2, "«sin ubicar» se guarda y se lee");
  igual(q.eventos.map(e => L.edadEvento(q, e)).map(r => [r.min, r.max]), antes, "la edad de los eventos no depende de estar en el dibujo");
  igual(L.desplazamientoPorEvento(q).eventos.map(d => d.vertical), d0, "el desplazamiento tampoco");
  igual(L.ubicados(q).length, q.elementos.length - 2, "ubicados deja fuera las dos");
  const f2 = D.figura(q, { escala: 20 }); verdad(!/>M-3</.test(f2) && />M-4</.test(f2), "la figura no dibuja lo que no tiene lugar");
  const fila = L.csvMuestras(q).split(/\r?\n/).find(t => /M-3/.test(t)), sep = fila.indexOf(";") > 0 ? ";" : ",", cab = L.csvMuestras(q).split(/\r?\n/)[0].replace(/^\ufeff/, "").split(sep);
  igual([fila.split(sep)[cab.indexOf("x_m")], fila.split(sep)[cab.indexOf("z_m")]], ["", ""], "el CSV no inventa coordenadas");
  verdad(!L.normalizar({ elementos: [{ tipo: "contacto", puntos: [[0, 0], [1, 1]], sinUbicar: true }] }).elementos[0].sinUbicar, "un contacto siempre tiene lugar");

  igual(D.corte(L.proyectoNuevo(), {}), "", "sin capas no hay corte");
  const c = D.corte(ej, { tocable: true });
  verdad(bienFormado(c) && (c.match(/data-capa=/g) || []).length === ej.unidades.length, "corte bien formado con todas las capas");
  verdad(/6 capas, 2/.test(c), "el corte se describe en palabras");
  ej.unidades.forEach(u => verdad(c.indexOf(">" + u.codigo + "<") > 0, "el corte rotula " + u.codigo));
  // Salto según el tipo: en la normal el bloque derecho baja, en la inversa sube y en la de rumbo no se mueve en vertical.
  // Cada capa son dos polígonos; se compara el techo de la más vieja a los dos lados.
  const salto = (tipo) => { const x = L.normalizar(copia()); x.tipoFalla = tipo; const g = D.corte(x, { tocable: true, eventos: false }).split("data-capa=").pop().match(/points='[^']+'/g).map(t => +t.match(/,(-?[\d.]+)/)[1]); return g[1] - g[0]; };
  verdad(salto("N") > 0 && salto("R") < 0 && salto("SS") === 0, "sentido del salto en el corte: " + [salto("N"), salto("R"), salto("SS")]);
  const ss = L.normalizar(copia()); ss.tipoFalla = "SS"; verdad(L.desplazamientoPorEvento(ss).eventos.every(d => d.neto == null && d.vertical != null), "en una falla de rumbo no se calcula deslizamiento neto con la separación vertical");
  const solo = L.normalizar({ unidades: [{ id: "u1", codigo: "U<1>", litologia: "arena" }] });
  verdad(bienFormado(D.corte(solo, {})) && D.corte(solo, {}).indexOf("U<1>") < 0, "una sola capa, sin eventos y con texto escapado");
}

console.log(ok + " comprobaciones OK");
