/* Arma en el log la trinchera Penrose Drive con sus muestras publicadas y devuelve el modelo de OxCal.
   modo: "fecha" (como sale de entrada) o "limite" (como la modelaron los autores; E1 enterró un suelo). */
"use strict";
var L = require("../js/modelo.js"), J = require("./penrose.json");
module.exports = function (modo) {
  var U = J.unidades_de_joven_a_antigua, id = function (c) { return "u" + U.indexOf(c); };
  var p = L.normalizar({
    nombre: "Penrose Drive", anioMuestreo: J.anioMuestreo,
    unidades: U.map(function (c) { return { id: id(c), codigo: c }; }),
    eventos: J.eventos.map(function (e, i) { return { id: "e" + i, unidadInferior: id(e.unidad), oxcal: modo === "limite" ? (i ? "limite" : "suelo") : "fecha" }; }),
    elementos: J.muestras.map(function (m) {
      return { id: "m" + m[0], tipo: "muestra", codigo: m[0], unidad: id(m[1]), metodo: m[2], edad: m[3], sigma: m[4], calMin: m[5] === undefined ? "" : m[5], calMax: m[6] === undefined ? "" : m[6], puntos: [[1, 1]] };
    })
  });
  return { proyecto: p, texto: L.oxcal(p).texto, avisos: L.oxcal(p).avisos, publicado: J.eventos };
};
