/* geo-nucleo 0.3.0 · Funciones comunes de las herramientas de geociencias. Sin dependencias.
   En el navegador queda en window.Nucleo; en Node se usa con require. */
(function (raiz, fabrica) {
  if (typeof module === "object" && module.exports) module.exports = fabrica();
  else raiz.Nucleo = fabrica();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var SIGNOS = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

  /** Texto seguro dentro de HTML o SVG, también en atributos con comilla simple o doble. */
  function esc(t) {
    return String(t === null || t === undefined ? "" : t).replace(/[&<>"']/g, function (c) { return SIGNOS[c]; });
  }

  /** Lee un número escrito a mano, con punto o coma decimal. Si sobra cualquier cosa («12abc», «1.200,5») da NaN:
      es preferible avisar que leer solo una parte. */
  function numero(t) {
    if (typeof t === "number") return Number.isFinite(t) ? t : NaN;
    if (typeof t !== "string") return NaN;
    t = t.trim().replace(/^[\u2212\u2013]/, "-");
    if (!/^[+-]?(\d+([.,]\d*)?|[.,]\d+)(e[+-]?\d+)?$/i.test(t)) return NaN;
    var n = Number(t.replace(",", "."));
    // Un valor no nulo demasiado pequeño para representarlo tampoco es una medida de cero.
    if (n === 0 && /[1-9]/.test(t.split(/[eE]/)[0])) return NaN;
    return Number.isFinite(n) ? n : NaN;
  }

  /** «1.200» y «1,200» pueden ser mil doscientos o 1,2. Quien lee los datos decide qué hacer; aquí solo se detecta. */
  function pareceMiles(t) { return /^[+\u2212\u2013-]?[1-9]\d{0,2}[.,]\d{3}$/.test(String(t).trim()); }

  // Una línea entera como «1.200,5» también podría ser dos columnas. Pedir un separador inequívoco.
  function mezclaMiles(t) {
    return /^[+\u2212\u2013-]?[1-9]\d{0,2}(?:(?:\.\d{3})+,\d+|(?:,\d{3})+\.\d+|(?:[\u00a0\u202f]\d{3})+(?:[.,]\d+)?)$/.test(t);
  }

  /** Separa las columnas de una línea pegada. Devuelve textos, o null si no se puede saber qué coma es decimal.
      Manda el primero que aparezca de: punto y coma, tabulador, coma, espacios. La coma es decimal si las columnas
      van separadas por otro signo («-0,51; -78,5; 2,5» o «-0,51 -78,5 2,5»). */
  function columnas(linea) {
    var original = String(linea === null || linea === undefined ? "" : linea), t = original.trim(), sep = /\s+/;
    if (!t) return [];
    if (/;/.test(t)) sep = /;/;
    else if (/\t/.test(original)) { sep = /\t/; t = original; }
    else if (mezclaMiles(t)) return null;
    else if (/,/.test(t)) {
      if (/,\s/.test(t) && /\d,\d/.test(t)) return null;                 // «0,5, 1,2»
      var trozos = t.split(/\s+/), conComa = trozos.filter(function (x) { return /,/.test(x); });
      if (trozos.length < 2 || !conComa.every(function (x) { return /,\d/.test(x) && Number.isFinite(numero(x)); })) sep = /,/;
    }
    var c = t.split(sep).map(function (x) { return x.trim(); });
    while (c.length > 1 && c[c.length - 1] === "") c.pop();              // separador sobrante al final
    return c;
  }

  /** Lista de números escrita en un campo: «2, 5, 10», «2 5 10», «0,5; 2» o «0,5 2». Lo que no se entiende da NaN. */
  function lista(texto) {
    var original = String(texto === null || texto === undefined ? "" : texto), t = original.trim(), c;
    if (!t) return [];
    if (/[;\r\n]/.test(t)) c = t.split(/;[ \t]*(?:\r\n?|\n)?|\r\n?|\n/);
    else if (/\t/.test(original)) c = original.split("\t");
    else if (mezclaMiles(t)) return [NaN];
    else if (/\d,\d/.test(t) && (/,\s/.test(t) || (/,$/.test(t) && /\s/.test(t)))) return [NaN];
    else if (/^[+\u2212\u2013-]?,\d/.test(t) && Number.isFinite(numero(t))) return [numero(t)];
    else if (/,(?:\s|$)/.test(t) || !/\s/.test(t)) {
      c = [];
      t.split(",").forEach(function (parte) {
        parte.trim().split(/\s+/).forEach(function (x) { c.push(x); });
      });
    } else c = t.split(/\s+/);
    // Se admite un separador final. Un hueco entre separadores debe seguir siendo visible.
    if (c[c.length - 1].trim() === "") c.pop();
    return c.map(numero);
  }

  function celda(v) {
    var s = v === null || v === undefined ? "" : String(v);
    // En Excel las comillas por sí solas no impiden el cálculo. Conservar los números con signo.
    var proteger = /^[\s\x00-\x1f]*[=+@＝＋－＠-]/.test(s) && !Number.isFinite(numero(s));
    if (proteger && s[0] !== "\t") s = "\t" + s;
    return /[",;\t\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  /** Filas a CSV separado por comas. */
  function csv(filas) { return filas.map(function (f) { return f.map(celda).join(","); }).join("\n") + "\n"; }

  function valorEnlace(clave, v) {
    if (typeof v === "number" && !Number.isFinite(v)) throw new RangeError("Número no finito en el enlace.");
    return v;
  }

  /** Estado a texto apto para un enlace (#d=…) y de vuelta. Compatible con los enlaces ya compartidos. */
  function codificar(o) {
    var bytes = new TextEncoder().encode(JSON.stringify(o, valorEnlace)), s = "";
    for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function decodificar(t) {
    var b = String(t).replace(/-/g, "+").replace(/_/g, "/"), s = atob(b);
    // atob ignora espacios y bits sobrantes. Se admite el relleno de los enlaces antiguos.
    if (btoa(s).replace(/=+$/, "") !== b.replace(/=+$/, "")) throw new Error("Enlace dañado.");
    var bytes = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) bytes[i] = s.charCodeAt(i);
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes), valorEnlace);
  }

  /** Descarga un texto o un Blob. */
  function descargar(nombre, contenido, tipo) {
    var b = contenido instanceof Blob ? contenido : new Blob([contenido], { type: tipo || "text/plain;charset=utf-8" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(b); a.download = nombre;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  }

  return { VERSION: "0.3.0", esc: esc, numero: numero, pareceMiles: pareceMiles, columnas: columnas, lista: lista, celda: celda, csv: csv,
    codificar: codificar, decodificar: decodificar, descargar: descargar };
});
