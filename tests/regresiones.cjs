// Casos mínimos de importación, cálculo y exportación. Ejecutar con node tests/regresiones.cjs.
"use strict";
const assert = require("node:assert/strict");
const L = require("../js/modelo.js"), D = require("../js/dibujo.js");
let ok = 0, errores = 0;
function prueba(nombre, comprobar) {
  const p = L.ejemplo(), m = p.elementos.find(x => x.codigo === "M-1");
  try { comprobar(p, m); ok++; }
  catch (error) { errores++; console.error(nombre, error.message.slice(0, 140)); }
}
const importar = p => L.deserializar(JSON.stringify(p));

prueba("OSL sin incertidumbre", (p, m) => {
  m.metodo = "OSL"; m.sigma = "";
  assert.ok(L.edadMuestra(m, 2026).error);
});
prueba("OSL incompleta no reutiliza límites de otro método", (p, m) => {
  m.metodo = "OSL"; m.sigma = "";
  assert.ok(!L.oxcal(p).texto.includes('Date("M-1"'));
});
prueba("OxCal conserva σ y edad subanuales", (p, m) => {
  m.sigma = 0.3; m.edad = 900.5;
  assert.ok(L.oxcal(p).texto.includes('R_Date("M-1",900.5,0.3)'));
});
prueba("OxCal, dos eventos deforman la misma unidad", p => {
  p.eventos[1].unidadInferior = p.eventos[0].unidadInferior;
  const t = L.oxcal(p).texto;
  assert.ok(t.indexOf('Date("E2")') < t.indexOf('Date("E1")'));
});
prueba("Figura sin recorte en 1950", (p, m) => {
  m.calMin = -60; m.calMax = -20;
  assert.ok(D.figura(p, { edades: true, escala: 20 }).includes("-60–-20 AP"));
});
prueba("CSV sin intervalo imposible", (p, m) => {
  m.calMin = 1800; m.calMax = 1900;
  assert.match(L.csvEventos(p).split("\n")[1], /^E1,U3,,,inconsistente,/);
});
prueba("SS sin enlace de desplazamiento", p => {
  p.tipoFalla = "SS";
  assert.equal(L.enlaceCalculadora(p, {que:"desplazamiento", d:0.7}), null);
});
prueba("CSV, proteger texto y mantener números negativos", (p, m) => {
  m.codigo = "=1+1"; m.material = "  @dato"; m.calMin = -50;
  p.unidades[2].codigo = "+A";
  assert.ok(L.csvMuestras(p).includes("'=1+1,14C,'  @dato,"));
  assert.ok(L.csvMuestras(p).includes(",-50,"));
  assert.ok(L.csvEventos(p).includes("E1,'+A,"));
});
prueba("Identificador fuera del formato de la aplicación", p => {
  p.elementos[0].id = "valor con ' y espacios";
  assert.throws(() => importar(p), /identificador/i);
});
prueba("Identificadores repetidos", p => {
  p.unidades[0].id = p.unidades[1].id;
  assert.throws(() => importar(p), /identificador/i);
});
for (const edad of ["1.200", "1200resto", "1 200", "1.200,5"]) prueba("Edad JSON " + edad, (p, m) => {
  m.edad = edad;
  assert.throws(() => importar(p), /edad/i);
});
prueba("Menos tipográfico y miles en campo y archivo", (p, m) => {
  m.calMin = "−1.200";
  assert.ok(Number.isNaN(L.leerCampo(m.calMin, true)));
  assert.throws(() => importar(p), /calMin/);
});
prueba("El enlace conserva un límite joven posterior a 1950", (p, m) => {
  assert.equal(L.leerEdad("−1.200"), null);
  m.calMin = L.leerCampo("−20", true);
  assert.equal(L.leerBase64url(L.enlaceCalculadora(p).split("#d=")[1]).d["e-edades"].split("\n")[0], "-20-1610");
});
prueba("Punto vacío en archivo", p => {
  p.elementos[0].puntos[0][0] = null;
  assert.throws(() => importar(p), /punto/i);
});
prueba("Coma decimal sin perder vértices", (p, m) => {
  m.puntos[0][0] = "7,4"; m.edad = "1200,5";
  const r = importar(p).elementos.find(x => x.id === m.id);
  assert.deepEqual([r.puntos[0][0], r.edad], [7.4, 1200.5]);
});
prueba("Rejilla excesiva", p => {
  p.rejilla.dx = 1e-9;
  assert.throws(() => importar(p), /rejilla/i);
});
prueba("Buzamiento imposible", p => {
  p.buzamiento = "95";
  assert.throws(() => importar(p), /buzamiento/i);
});
prueba("Sin respaldo de foto sola", () => {
  const p = L.proyectoNuevo(); p.foto = {clave:"foto"};
  assert.ok(L.respaldoPendiente(p));
});
prueba("Separación aún no introducida", p => {
  p.elementos = p.elementos.filter(x => x.tipo !== "separacion");
  p.elementos.push({ tipo:"separacion", unidad:p.unidades[2].id, sinUbicar:true, pendiente:true, puntos:[[0,0],[0,0]] });
  assert.equal(L.desplazamientoPorEvento(importar(p)).eventos[0].vertical, undefined);
});
prueba("Edad 1200abc con diagnóstico en el archivo", (p, m) => {
  m.edad = "1200abc";
  assert.throws(() => importar(p), /edad/);
});
prueba("Normalizar no guarda el prefijo de una edad", (p, m) => {
  m.edad = "1200abc";
  const avisos = [], q = L.normalizar(p, avisos);
  assert.equal(q.elementos.find(t => t.id === m.id).edad, "");
  assert.match(avisos.join(" "), /edad/);
});
prueba("La nota de muestra se exporta como texto", (p, m) => {
  for (const nota of ["=1+1", " +1", "-2+3", "@dato", "\t=1", "\r=1", "＝1+2"]) {
    m.nota = nota;
    assert.ok(L.csvMuestras(p).includes("'" + nota));
  }
  m.nota = "M. D'Elia, punto 1";
  assert.ok(L.csvMuestras(p).includes('"M. D\'Elia, punto 1"'));
});
prueba("Una envolvente menor de un año no se convierte en edad fija", (p, m) => {
  m.calMin = 1609.6; m.calMax = 1700;
  assert.equal(L.edadEvento(p, p.eventos[0]).texto, "1609.6-1610");
  assert.match(L.csvEventos(p), /1609\.6,1610/);
});
prueba("El enlace de desplazamiento no convierte un valor positivo en cero", p => {
  const url = L.enlaceCalculadora(p, { que:"desplazamiento", d:0.0004, s:0.0001 });
  const d = L.leerBase64url(url.split("#d=")[1]).d;
  assert.deepEqual([d["k-d"], d["k-d-s"]], ["0.0004","0.0001"]);
});
prueba("Proyecto v1 anterior a las fichas", (p, m) => {
  delete p.respaldo; delete m.sinUbicar;
  assert.equal(importar(p).elementos.length, p.elementos.length);
});
console.log(ok + " correctas, " + errores + " fallos");
if (errores) process.exitCode = 1;
