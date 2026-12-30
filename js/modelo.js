/*
 * Log de trinchera: modelo de datos y cálculos.
 * Funciones puras. Usa vendor/nucleo/nucleo.js. Navegador: window.Log. Node: module.exports.
 *
 * Coordenadas del log: x (m) a lo largo de la pared, z (m) hacia arriba.
 * Edades en años AP (antes de 1950), como la calculadora paleosísmica.
 * Orden estratigráfico: unidades[0] es la más joven (arriba); eventos E1 = el más reciente.
 */
(function (raiz, fabrica) {
  if (typeof module === "object" && module.exports) module.exports = fabrica(require("../vendor/nucleo/nucleo.js"));
  else raiz.Log = fabrica(raiz.Nucleo);
})(typeof self !== "undefined" ? self : this, function (N) {
  "use strict";

  var FORMATO = "log-trinchera", VERSION = 1;

  // ---------------------------------------------------------------- catálogos
  // Litologías: los tramados son propios, en el estilo de los patrones litológicos
  // de la norma FGDC-STD-013-2006 (sección 37), no copias de ellos.
  var LITOLOGIAS = [
    { id: "grava", nombre: "Grava", color: "#c9a27e" },
    { id: "arena", nombre: "Arena", color: "#e6cf8f" },
    { id: "limo", nombre: "Limo", color: "#c8b79a" },
    { id: "arcilla", nombre: "Arcilla", color: "#9fa8a3" },
    { id: "organico", nombre: "Turba / limo orgánico", color: "#6e5a4a" },
    { id: "suelo", nombre: "Suelo (horizonte A)", color: "#7a6250" },
    { id: "coluvion", nombre: "Coluvión", color: "#b98d6a" },
    { id: "tefra", nombre: "Tefra / ceniza", color: "#d8d4cc" },
    { id: "roca", nombre: "Roca / sustrato", color: "#8d8a86" },
    { id: "relleno", nombre: "Relleno antrópico", color: "#b3b3b3" },
    { id: "otra", nombre: "Otra", color: "#d9d2c3" }
  ];
  var TIPOS_UNIDAD = [
    { id: "deposito", nombre: "Depósito" },
    { id: "cuna", nombre: "Cuña coluvial" },
    { id: "fisura", nombre: "Relleno de fisura" },
    { id: "suelo", nombre: "Suelo" },
    { id: "licuefaccion", nombre: "Dique de arena / licuefacción" },
    { id: "sustrato", nombre: "Sustrato" }
  ];
  // Certeza de ubicación de líneas (FGDC-STD-013-2006): exacta = continua,
  // aproximada = trazos largos, inferida = trazos cortos, oculta = puntos.
  var CERTEZAS = [
    { id: "exacta", nombre: "Exacta" },
    { id: "aproximada", nombre: "Aproximada" },
    { id: "inferida", nombre: "Inferida" },
    { id: "oculta", nombre: "Oculta" }
  ];
  // Calidad de la evidencia de un evento, escala 0–5 de Scharer et al. (2014),
  // USGS OFR 2014-1002, tabla 1, basada en Scharer et al. (2007).
  var EVIDENCIAS = [
    { id: "punta-indistinta", calidad: 0, nombre: "Punta de falla sin terminación superior clara (estratigrafía poco clara)" },
    { id: "punta-menor", calidad: 1, nombre: "Punta de falla con desplazamiento menor" },
    { id: "punta-moderada", calidad: 2, nombre: "Punta de falla con desplazamiento moderado" },
    { id: "pliegue", calidad: 3, nombre: "Plegamiento o estratos de crecimiento sin falla causal, u horizonte difícil de distinguir" },
    { id: "punta-cuna", calidad: 4, nombre: "Punta de falla con cuña coluvial u otro cambio de espesor en capas depositadas poco después" },
    { id: "fisura", calidad: 5, nombre: "Fisura rellena claramente con material posterior al horizonte" },
    { id: "pliegue-relleno", calidad: 5, nombre: "Pliegue o estratos de crecimiento cuyo relieve se rellenó en un solo evento de sedimentación" },
    { id: "otra", calidad: null, nombre: "Otra (fuera de la tabla; tú asignas la calidad)" }
  ];
  var METODOS = [
    { id: "14C", nombre: "Radiocarbono" },
    { id: "OSL", nombre: "Luminiscencia (OSL/IRSL)" },
    { id: "otro", nombre: "Otro (rango calendario conocido)" }
  ];
  var TIPOS_ELEMENTO = ["contacto", "falla", "horizonte", "unidad", "muestra", "texto", "separacion"];

  function buscar(lista, id) { for (var i = 0; i < lista.length; i++) if (lista[i].id === id) return lista[i]; return null; }

  // ---------------------------------------------------------------- utilidades
  function nuevoId(prefijo) {
    return (prefijo || "x") + Date.now().toString(36) + Math.floor(Math.random() * 1e9).toString(36);
  }
  function num(v, defecto) { var n = typeof v === "string" ? parseFloat(v.replace(",", ".")) : v; return typeof n === "number" && isFinite(n) ? n : defecto; }
  /* Lo que se escribe en un campo numérico. Admite la unidad al final (45°, 2500 cal BP) y da NaN si solo se entiende
     una parte. En las edades «1.200» puede ser mil doscientos o 1,2 años: tampoco se adivina. */
  function leerCampo(texto, esEdad) {
    var t = String(texto == null ? "" : texto).trim().replace(esEdad ? /\s*(?:(?:cal\.?\s*)?(?:BP|AP)\.?|años?)$/i : /\s*[°º]$/, "");
    // Unificar los dos signos que admite N.numero antes de detectar miles.
    t = t.replace(/^[−–]/, "-");
    return esEdad && N.pareceMiles(t) ? NaN : N.numero(t);
  }
  function txt(v, defecto) { return typeof v === "string" ? v : (v == null ? (defecto || "") : String(v)); }
  function redondear(x, d) { var f = Math.pow(10, d || 0); return Math.round(x * f) / f; }

  // ---------------------------------------------------------------- proyecto
  function proyectoNuevo(datos) {
    datos = datos || {};
    var hoy = new Date();
    return normalizar({
      formato: FORMATO, v: VERSION, id: nuevoId("p"),
      nombre: datos.nombre || "Trinchera nueva", sitio: "", falla: "", pared: "", azimut: "",
      lat: "", lon: "", fecha: hoy.toISOString().slice(0, 10), autores: "", notas: "",
      anioMuestreo: hoy.getFullYear(),
      rejilla: { x0: 0, x1: 10, z0: 0, z1: 3, dx: 1, dz: 0.5 },
      tipoFalla: "N", buzamiento: "",
      unidades: [], eventos: [], elementos: [], foto: null,
      creado: hoy.toISOString(), modificado: hoy.toISOString()
    });
  }

  // Huella del contenido, sin las fechas de guardado: abrir un log no cuenta como cambiarlo.
  function huella(p) {
    var c = normalizar(JSON.parse(JSON.stringify(p))); c.modificado = ""; c.respaldo = null;
    c.eventos.forEach(function (e) { if (!e.oxcal) delete e.oxcal; }); // Sin elegir: la misma huella que antes de existir el campo.
    var t = JSON.stringify(c), h = 0x811c9dc5;
    for (var i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return t.length + "-" + h.toString(16);
  }
  function marcarRespaldo(p) { p.respaldo = { fecha: new Date().toISOString(), huella: huella(p) }; }
  // "" si no hace falta; si no, el texto que explica qué falta por respaldar.
  function respaldoPendiente(p) {
    if (!p.foto && !p.notas && !p.sitio && !p.falla && !p.lat && !p.lon && !(p.unidades || []).length && !(p.elementos || []).length && !(p.eventos || []).length) return "";
    if (!p.respaldo || !p.respaldo.huella) return "Sin respaldo";
    return p.respaldo.huella === huella(p) ? "" : "Cambios sin respaldar desde el " + new Date(p.respaldo.fecha).toLocaleDateString("es", { day: "numeric", month: "short", year: "numeric" });
  }

  function normalizarPuntos(p) {
    if (!Array.isArray(p)) return [];
    return p.filter(function (q) { return Array.isArray(q) && isFinite(q[0]) && isFinite(q[1]); })
      .map(function (q) { return [+q[0], +q[1]]; });
  }

  // Cómo entra un evento en el modelo de OxCal: qué se supone sobre la capa que deforma.
  // Sin elegir ("") sale como "fecha", con aviso: la elección puede mover la edad cientos de años.
  var MODELOS_OXCAL = [
    { id: "fecha", corto: "Entre las dos capas", nombre: "En algún momento entre las dos capas" },
    { id: "limite", corto: "Al terminar la capa", nombre: "Al terminar de formarse la capa que rompe" },
    { id: "suelo", corto: "Enterró el suelo", nombre: "Poco después de sus muestras: enterró el suelo" }
  ];

  // Completa campos que falten y descarta lo que no se pueda leer. No lanza errores.
  function normalizar(o, avisos) {
    o = o && typeof o === "object" ? o : {};
    var r = {
      formato: FORMATO, v: VERSION, id: txt(o.id) || nuevoId("p"),
      nombre: txt(o.nombre, "Trinchera"), sitio: txt(o.sitio), falla: txt(o.falla), pared: txt(o.pared),
      azimut: txt(o.azimut), lat: txt(o.lat), lon: txt(o.lon), fecha: txt(o.fecha), autores: txt(o.autores), notas: txt(o.notas),
      anioMuestreo: Math.round(num(o.anioMuestreo, new Date().getFullYear())),
      tipoFalla: ["N", "R", "SS", "ALL"].indexOf(o.tipoFalla) >= 0 ? o.tipoFalla : "N",
      buzamiento: txt(o.buzamiento),
      creado: txt(o.creado), modificado: txt(o.modificado),
      respaldo: o.respaldo && typeof o.respaldo === "object" ? { fecha: txt(o.respaldo.fecha), huella: txt(o.respaldo.huella) } : null
    };
    if (o.ejemplo === true || /^Ejemplo \(datos inventados\)/.test(r.nombre)) r.ejemplo = true;
    var g = o.rejilla || {};
    r.rejilla = { x0: num(g.x0, 0), x1: num(g.x1, 10), z0: num(g.z0, 0), z1: num(g.z1, 3), dx: num(g.dx, 1), dz: num(g.dz, 0.5) };
    if (!(r.rejilla.x1 > r.rejilla.x0)) r.rejilla.x1 = r.rejilla.x0 + 10;
    if (!(r.rejilla.z1 > r.rejilla.z0)) r.rejilla.z1 = r.rejilla.z0 + 3;
    if (!(r.rejilla.dx > 0)) r.rejilla.dx = 1;
    if (!(r.rejilla.dz > 0)) r.rejilla.dz = 0.5;

    r.unidades = (Array.isArray(o.unidades) ? o.unidades : []).filter(function (u) { return u && typeof u === "object"; }).map(function (u) {
      return {
        id: txt(u.id) || nuevoId("u"), codigo: txt(u.codigo, "U"), nombre: txt(u.nombre),
        litologia: buscar(LITOLOGIAS, u.litologia) ? u.litologia : "otra",
        tipo: buscar(TIPOS_UNIDAD, u.tipo) ? u.tipo : "deposito",
        color: /^#[0-9a-fA-F]{6}$/.test(u.color || "") ? u.color : (buscar(LITOLOGIAS, u.litologia) || LITOLOGIAS[LITOLOGIAS.length - 1]).color,
        munsell: txt(u.munsell), descripcion: txt(u.descripcion)
      };
    });
    var idsU = r.unidades.map(function (u) { return u.id; });

    r.eventos = (Array.isArray(o.eventos) ? o.eventos : []).filter(function (e) { return e && typeof e === "object"; }).map(function (e) {
      return {
        id: txt(e.id) || nuevoId("e"),
        unidadInferior: idsU.indexOf(e.unidadInferior) >= 0 ? e.unidadInferior : "",
        edadManual: txt(e.edadManual), nota: txt(e.nota), oxcal: buscar(MODELOS_OXCAL, e.oxcal) ? e.oxcal : "",
        evidencias: (Array.isArray(e.evidencias) ? e.evidencias : []).filter(Boolean).map(function (v) {
          var t = buscar(EVIDENCIAS, v.tipo) ? v.tipo : "otra";
          var c = v.calidad === null || v.calidad === "" || v.calidad === undefined ? buscar(EVIDENCIAS, t).calidad : num(v.calidad, null);
          if (c !== null) c = Math.max(0, Math.min(5, Math.round(c)));
          return { id: txt(v.id) || nuevoId("v"), tipo: t, calidad: c, elemento: txt(v.elemento), nota: txt(v.nota) };
        })
      };
    });
    var idsE = r.eventos.map(function (e) { return e.id; });

    r.elementos = (Array.isArray(o.elementos) ? o.elementos : []).filter(function (e) {
      return e && TIPOS_ELEMENTO.indexOf(e.tipo) >= 0;
    }).map(function (e) {
      var b = { id: txt(e.id) || nuevoId("l"), tipo: e.tipo, puntos: normalizarPuntos(e.puntos), nota: txt(e.nota) };
      if (e.tipo === "contacto" || e.tipo === "falla" || e.tipo === "horizonte") {
        b.certeza = buscar(CERTEZAS, e.certeza) ? e.certeza : "exacta";
        b.dudosa = !!e.dudosa;
      }
      if (e.tipo === "falla") { b.nombre = txt(e.nombre); b.terminacion = !!e.terminacion; }
      if (e.tipo === "horizonte") b.evento = idsE.indexOf(e.evento) >= 0 ? e.evento : "";
      if (e.tipo === "unidad") b.unidad = idsU.indexOf(e.unidad) >= 0 ? e.unidad : "";
      if (e.tipo === "texto") b.texto = txt(e.texto);
      if (e.tipo === "separacion") { b.unidad = idsU.indexOf(e.unidad) >= 0 ? e.unidad : ""; b.sigma = num(e.sigma, 0); if (e.pendiente && e.sinUbicar) b.pendiente = true; }
      if (e.tipo === "muestra") {
        b.codigo = txt(e.codigo, "M"); b.metodo = buscar(METODOS, e.metodo) ? e.metodo : "14C";
        b.material = txt(e.material); b.laboratorio = txt(e.laboratorio);
        ["edad", "sigma", "calMin", "calMax"].forEach(function (c) {
          var valor = e[c];
          if (typeof valor === "string" && valor !== "") valor = leerCampo(valor, true);
          b[c] = Number.isFinite(valor) ? valor : "";
          if (avisos && b[c] === "" && e[c] !== "" && e[c] != null) avisos.push(b.codigo + " tiene un valor no válido en " + c + ".");
        });
        b.unidad = idsU.indexOf(e.unidad) >= 0 ? e.unidad : "";
        b.excluir = !!e.excluir;
      }
      // Anotada en una ficha y todavía sin lugar en el dibujo. La clave solo existe si es cierta, para no cambiar la huella de los logs anteriores.
      if ((e.tipo === "muestra" || e.tipo === "separacion") && e.sinUbicar) b.sinUbicar = true;
      return b;
    }).filter(function (e) {
      var min = { contacto: 2, falla: 2, horizonte: 2, unidad: 3, muestra: 1, texto: 1, separacion: 2 }[e.tipo];
      return e.puntos.length >= min;
    });

    var f = o.foto;
    r.foto = f && typeof f === "object" && f.clave ? {
      clave: txt(f.clave), ancho: num(f.ancho, 0), alto: num(f.alto, 0),
      opacidad: Math.max(0, Math.min(1, num(f.opacidad, 0.7))), visible: f.visible !== false,
      transform: f.transform && isFinite(f.transform.a) ? { a: +f.transform.a, b: +f.transform.b, tx: +f.transform.tx, tz: +f.transform.tz } : null
    } : null;
    return r;
  }

  function ubicados(p) { return p.elementos.filter(function (e) { return !e.sinUbicar; }); }
  function serializar(p) { return JSON.stringify(normalizar(p), null, 1); }
  // Un fichero no se debe «reparar» en silencio. Se admiten campos opcionales
  // ausentes de versiones anteriores y números decimales con coma.
  function rejillaValida(g) {
    return ["x", "z"].every(function (eje) {
      var a = g[eje + "0"], b = g[eje + "1"], paso = g["d" + eje];
      return b > a && paso > 0 && a + paso > a && b - paso < b && (b - a) / paso <= 10000;
    });
  }
  function errorCampo(c, v, muestra) {
    if (c === "anioMuestreo" && (!Number.isInteger(v) || v < 1 || v > 9999)) return "Escribe el año de muestreo con números enteros.";
    if (v === "") return "";
    if (c === "buzamiento" && !(v > 0 && v <= 90)) return "El buzamiento debe ser mayor de 0° y como máximo 90°.";
    if (c === "lat" && Math.abs(v) > 90 || c === "lon" && Math.abs(v) > 180) return "Coordenada fuera de rango.";
    if (c === "azimut" && (v < 0 || v > 360)) return "El azimut debe estar entre 0° y 360°.";
    if (c === "sigma" && v < 0) return "La incertidumbre no puede ser negativa.";
    if (c === "edad" && muestra.metodo === "OSL" && v <= 0) return "La edad OSL debe ser positiva.";
    return "";
  }
  function validarArchivo(o) {
    function fallo(c) { throw new Error("Revisa " + c + " en el archivo."); }
    function lista(obj, c) {
      var a = obj[c] === undefined ? [] : obj[c];
      if (!Array.isArray(a)) fallo(c);
      var ids = new Set();
      a.forEach(function (x) {
        if (!x || typeof x !== "object" || Array.isArray(x)) fallo(c);
        if (x.id == null || x.id === "") return;
        if (typeof x.id !== "string" || !/^[\w.-]+$/.test(x.id) || x.id in Object.prototype || ids.has(x.id)) fallo("el identificador de " + c);
        ids.add(x.id);
      });
      return a;
    }
    function numero(x, c, edad, obligatorio) {
      var v = x[c];
      if (!obligatorio && (v == null || v === "")) return;
      var n = typeof v === "string" ? leerCampo(v, edad) : v;
      if (!Number.isFinite(n)) fallo(c + " (número no válido o ambiguo)");
      var error = errorCampo(c, n, x);
      if (error) throw new Error(error);
      x[c] = n;
    }
    lista({ proyecto: [o] }, "proyecto");
    ["anioMuestreo", "buzamiento", "lat", "lon", "azimut"].forEach(function (c) { numero(o, c); });
    if (o.tipoFalla && ["N", "R", "SS", "ALL"].indexOf(o.tipoFalla) < 0) fallo("el tipo de falla");
    if (o.rejilla) {
      var g = Object.assign({ x0: 0, x1: 10, z0: 0, z1: 3, dx: 1, dz: 0.5 }, o.rejilla);
      ["x0", "x1", "z0", "z1", "dx", "dz"].forEach(function (c) { numero(g, c, false, true); });
      if (!rejillaValida(g)) fallo("la rejilla (límites, paso o más de 10 000 divisiones por eje)");
      o.rejilla = g;
    }
    var unidades = lista(o, "unidades"), eventos = lista(o, "eventos");
    function referencia(id, elementos) { if (id && !buscar(elementos, id)) fallo("la referencia a " + id); }
    eventos.forEach(function (e) {
      referencia(e.unidadInferior, unidades);
      lista(e, "evidencias").forEach(function (v) {
        numero(v, "calidad");
        if (v.calidad != null && v.calidad !== "" && (!Number.isInteger(v.calidad) || v.calidad < 0 || v.calidad > 5)) fallo("la calidad de la evidencia");
      });
    });
    lista(o, "elementos").forEach(function (e) {
      if (TIPOS_ELEMENTO.indexOf(e.tipo) < 0) fallo("el tipo de elemento");
      var min = { contacto: 2, falla: 2, horizonte: 2, unidad: 3, muestra: 1, texto: 1, separacion: 2 }[e.tipo];
      if (!Array.isArray(e.puntos) || e.puntos.length < min) fallo("los puntos de " + e.tipo);
      e.puntos.forEach(function (q) {
        if (!Array.isArray(q)) fallo("un punto");
        for (var i = 0; i < 2; i++) {
          if (typeof q[i] === "string") q[i] = N.numero(q[i]);
          if (!Number.isFinite(q[i])) fallo("las coordenadas de un punto");
        }
      });
      referencia(e.unidad, unidades); referencia(e.evento, eventos);
      if (e.tipo === "muestra") {
        if (e.metodo && !buscar(METODOS, e.metodo)) fallo("el método de datación");
        ["edad", "sigma", "calMin", "calMax"].forEach(function (c) { numero(e, c, true); });
        if (e.excluir != null && typeof e.excluir !== "boolean") fallo("la exclusión de la muestra");
      }
      if (e.tipo === "separacion") numero(e, "sigma");
    });
    if (o.fotoDatos && (typeof o.fotoDatos !== "string" || !/^data:image\/(?:jpeg|png|webp);base64,/i.test(o.fotoDatos))) fallo("la foto incrustada");
  }
  function deserializar(texto) {
    var o = JSON.parse(texto);
    if (!o || o.formato !== FORMATO) throw new Error("El archivo no es un log de trinchera.");
    if (o.v > VERSION) throw new Error("El archivo es de una versión más nueva de la herramienta.");
    validarArchivo(o);
    return normalizar(o);
  }

  // ---------------------------------------------------------------- geometría
  function dist(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1]); }
  function distPuntoSegmento(p, a, b) {
    var dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz;
    if (l2 === 0) return dist(p, a);
    var t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l2));
    return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dz));
  }
  function distPuntoPolilinea(p, pts, cerrada) {
    if (pts.length === 1) return dist(p, pts[0]);
    var d = Infinity;
    for (var i = 1; i < pts.length; i++) d = Math.min(d, distPuntoSegmento(p, pts[i - 1], pts[i]));
    if (cerrada && pts.length > 2) d = Math.min(d, distPuntoSegmento(p, pts[pts.length - 1], pts[0]));
    return d;
  }
  function longitud(pts) { var s = 0; for (var i = 1; i < pts.length; i++) s += dist(pts[i - 1], pts[i]); return s; }
  function area(pts) {
    var s = 0;
    for (var i = 0, j = pts.length - 1; i < pts.length; j = i++) s += (pts[j][0] + pts[i][0]) * (pts[j][1] - pts[i][1]);
    return Math.abs(s) / 2;
  }
  function centroide(pts) {
    var a = 0, cx = 0, cz = 0;
    for (var i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      var f = pts[j][0] * pts[i][1] - pts[i][0] * pts[j][1];
      a += f; cx += (pts[j][0] + pts[i][0]) * f; cz += (pts[j][1] + pts[i][1]) * f;
    }
    if (Math.abs(a) < 1e-12) {
      var sx = 0, sz = 0; pts.forEach(function (p) { sx += p[0]; sz += p[1]; });
      return [sx / pts.length, sz / pts.length];
    }
    return [cx / (3 * a), cz / (3 * a)];
  }
  function puntoEnPoligono(p, pts) {
    var dentro = false;
    for (var i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      var xi = pts[i][0], zi = pts[i][1], xj = pts[j][0], zj = pts[j][1];
      if ((zi > p[1]) !== (zj > p[1]) && p[0] < (xj - xi) * (p[1] - zi) / (zj - zi) + xi) dentro = !dentro;
    }
    return dentro;
  }
  // Punto dentro de un polígono para poner su etiqueta: el centroide si cae dentro;
  // si no (polígonos cóncavos), el punto medio del tramo horizontal más ancho a la altura del centroide.
  function puntoEtiqueta(pts) {
    var c = centroide(pts);
    if (puntoEnPoligono(c, pts)) return c;
    var zs = [c[1]];
    var zmin = Infinity, zmax = -Infinity;
    pts.forEach(function (p) { zmin = Math.min(zmin, p[1]); zmax = Math.max(zmax, p[1]); });
    for (var k = 1; k < 10; k++) zs.push(zmin + (zmax - zmin) * k / 10);
    var mejor = null, ancho = -1;
    zs.forEach(function (z) {
      var xs = [];
      for (var i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        var a = pts[j], b = pts[i];
        if ((a[1] > z) !== (b[1] > z)) xs.push(a[0] + (z - a[1]) * (b[0] - a[0]) / (b[1] - a[1]));
      }
      xs.sort(function (u, v) { return u - v; });
      for (var m = 0; m + 1 < xs.length; m += 2) if (xs[m + 1] - xs[m] > ancho) { ancho = xs[m + 1] - xs[m]; mejor = [(xs[m] + xs[m + 1]) / 2, z]; }
    });
    return mejor || c;
  }
  // Douglas-Peucker: reduce los puntos de un trazo a mano alzada.
  function simplificar(pts, tol) {
    if (pts.length < 3) return pts.slice();
    var marcas = new Array(pts.length); marcas[0] = marcas[pts.length - 1] = true;
    var pila = [[0, pts.length - 1]];
    while (pila.length) {
      var s = pila.pop(), i0 = s[0], i1 = s[1], dmax = 0, imax = -1;
      for (var i = i0 + 1; i < i1; i++) { var d = distPuntoSegmento(pts[i], pts[i0], pts[i1]); if (d > dmax) { dmax = d; imax = i; } }
      if (dmax > tol) { marcas[imax] = true; pila.push([i0, imax], [imax, i1]); }
    }
    return pts.filter(function (p, i) { return marcas[i]; });
  }
  // Vértice existente más cercano (para que contactos y polígonos se toquen).
  function verticeCercano(p, elementos, tol, excluirId) {
    var mejor = null, dmin = tol;
    elementos.forEach(function (e) {
      if (e.id === excluirId || e.tipo === "texto" || e.tipo === "muestra") return;
      e.puntos.forEach(function (q) { var d = dist(p, q); if (d <= dmin) { dmin = d; mejor = q; } });
    });
    return mejor ? [mejor[0], mejor[1]] : null;
  }
  // Punto más cercano sobre cualquier línea (para empezar un contacto sobre otro).
  function puntoSobreLinea(p, elementos, tol, excluirId) {
    var mejor = null, dmin = tol;
    elementos.forEach(function (e) {
      if (e.id === excluirId || e.puntos.length < 2 || e.tipo === "separacion") return;
      var pts = e.tipo === "unidad" ? e.puntos.concat([e.puntos[0]]) : e.puntos;
      for (var i = 1; i < pts.length; i++) {
        var a = pts[i - 1], b = pts[i], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz;
        if (!l2) continue;
        var t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l2));
        var q = [a[0] + t * dx, a[1] + t * dz], d = dist(p, q);
        if (d <= dmin) { dmin = d; mejor = q; }
      }
    });
    return mejor;
  }
  function ajustarRejilla(p, rejilla, tol) {
    var x = Math.round((p[0] - rejilla.x0) / rejilla.dx) * rejilla.dx + rejilla.x0;
    var z = Math.round((p[1] - rejilla.z0) / rejilla.dz) * rejilla.dz + rejilla.z0;
    return dist(p, [x, z]) <= tol ? [x, z] : null;
  }
  // Elemento bajo un punto: primero puntos (muestras, textos), luego líneas, luego polígonos.
  function elementoEn(p, elementos, tol) {
    var cand = null, dmin = Infinity, prioridad = { muestra: 0, texto: 0, separacion: 1, falla: 1, horizonte: 1, contacto: 1, unidad: 2 };
    var mejorPri = 9;
    for (var i = elementos.length - 1; i >= 0; i--) {
      var e = elementos[i], d;
      if (e.tipo === "unidad") d = puntoEnPoligono(p, e.puntos) ? 0 : distPuntoPolilinea(p, e.puntos, true);
      else d = distPuntoPolilinea(p, e.puntos, false);
      if (d > tol && !(e.tipo === "unidad" && d === 0)) continue;
      var pri = prioridad[e.tipo];
      if (pri < mejorPri || (pri === mejorPri && d < dmin)) { cand = e; dmin = d; mejorPri = pri; }
    }
    return cand;
  }

  // Transformación de semejanza (escala, giro y traslación) que lleva píxeles de la
  // foto (u hacia la derecha, v hacia abajo) a coordenadas del log (x, z hacia arriba),
  // a partir de dos puntos de control. Con números complejos: w = u − i v; x + i z = A w + B.
  function semejanza(p1, q1, p2, q2) {
    var w1 = [p1[0], -p1[1]], w2 = [p2[0], -p2[1]];
    var dw = [w2[0] - w1[0], w2[1] - w1[1]], dq = [q2[0] - q1[0], q2[1] - q1[1]];
    var den = dw[0] * dw[0] + dw[1] * dw[1];
    if (!(den > 0) || (dq[0] === 0 && dq[1] === 0)) return null;
    var a = (dq[0] * dw[0] + dq[1] * dw[1]) / den, b = (dq[1] * dw[0] - dq[0] * dw[1]) / den;
    var tx = q1[0] - (a * w1[0] - b * w1[1]), tz = q1[1] - (a * w1[1] + b * w1[0]);
    return { a: a, b: b, tx: tx, tz: tz };
  }
  function invertirSemejanza(t, x, z) {
    var dx = x - t.tx, dz = z - t.tz, den = t.a * t.a + t.b * t.b;
    var w0 = (dx * t.a + dz * t.b) / den, w1 = (dz * t.a - dx * t.b) / den;
    return [w0, -w1];
  }
  function aplicarSemejanza(t, u, v) { var w0 = u, w1 = -v; return [t.a * w0 - t.b * w1 + t.tx, t.a * w1 + t.b * w0 + t.tz]; }
  // Matriz SVG (x, y = −z) equivalente, para dibujar la foto bajo el log.
  function matrizFotoSVG(t, k) {
    // x = a u + b v + tx ; y = −z = −(−a v + b u + tz) = −b u + a v − tz
    return [k * t.a, -k * t.b, k * t.b, k * t.a, k * t.tx, -k * t.tz];
  }

  // ---------------------------------------------------------------- orden y eventos
  function indiceUnidad(p, id) { for (var i = 0; i < p.unidades.length; i++) if (p.unidades[i].id === id) return i; return -1; }
  // Eventos ordenados del más reciente al más antiguo según la unidad más joven que deforman.
  function eventosOrdenados(p) {
    return p.eventos.map(function (e, i) { return { e: e, k: indiceUnidad(p, e.unidadInferior), i: i }; })
      .sort(function (a, b) { var ka = a.k < 0 ? 1e9 : a.k, kb = b.k < 0 ? 1e9 : b.k; return ka - kb || a.i - b.i; })
      .map(function (o) { return o.e; });
  }
  function codigosEventos(p) {
    var c = {}; eventosOrdenados(p).forEach(function (e, i) { c[e.id] = "E" + (i + 1); }); return c;
  }

  // Edad calendario (años AP) de una muestra: rango 2σ o el que dé el laboratorio.
  function edadMuestra(m, anioMuestreo) {
    var anio = num(anioMuestreo, new Date().getFullYear());
    if (m.metodo === "OSL") {
      if (!(m.edad > 0) || !Number.isFinite(m.sigma) || m.sigma < 0) return { error: "Faltan la edad o su σ" };
      var c = m.edad - (anio - 1950);
      return { min: c - 2 * m.sigma, max: c + 2 * m.sigma, centro: c, sigma: m.sigma, base: "OSL: edad − (" + anio + " − 1950), ± 2σ" };
    }
    if (m.calMin !== "" && m.calMax !== "" && isFinite(m.calMin) && isFinite(m.calMax)) {
      var a = Math.min(m.calMin, m.calMax), b = Math.max(m.calMin, m.calMax);
      return { min: a, max: b, centro: (a + b) / 2, base: "rango calibrado" };
    }
    if (m.metodo === "14C") return { error: "Edad 14C sin calibrar: escribe el rango calibrado 2σ (cal AP) o usa el modelo OxCal" };
    return { error: "Falta el rango de edad" };
  }

  // Leer una edad escrita a mano, con los mismos formatos que la calculadora.
  // 0 AP es 1950 y las edades negativas son posteriores (−50 = 2000).
  // Escala de una edad escrita a mano: años AP, años de calendario (d.C., AD, a.C., BC) o miles de años (ka).
  // No hay año 0: 1 d.C. es 1949 AP y 1 a.C. es 1950 AP.
  var DESPUES = "(?:d\\.?\\s?C\\.?|A\\.?D\\.?|C\\.?E\\.?)", ANTES = "(?:a\\.?\\s?C\\.?|B\\.?C\\.?(?:E\\.?)?)";
  function anioAP(d, antes) {
    function ap(v) { return antes ? 1949 + v : 1950 - v; }
    if (d.tipo === "fijo") return d.valor >= 1 && (antes || d.valor <= 2200) ? { tipo: "fijo", valor: ap(d.valor) } : null;
    if (d.tipo === "normal") return d.media >= 1 && (antes || d.media <= 2200) ? { tipo: "normal", media: ap(d.media), sigma: d.sigma } : null;
    return d.min >= 1 && (antes || d.max <= 2200) ? { tipo: "uniforme", min: Math.min(ap(d.min), ap(d.max)), max: Math.max(ap(d.min), ap(d.max)) } : null;
  }
  function deRango(a, b, modoRango) {
    if (a === b) return { tipo: "fijo", valor: a };
    return modoRango === "normal" ? { tipo: "normal", media: (a + b) / 2, sigma: Math.abs(b - a) / 4 } : { tipo: "uniforme", min: Math.min(a, b), max: Math.max(a, b) };
  }
  function leerEdad(txt, modoRango) {
    var t = String(txt == null ? "" : txt).replace(/\u2212/g, "-").trim(), m, d, k = 1;
    if (!t) return null;
    // De antes a después de Cristo: «100 a.C. - 50 d.C.».
    m = t.match(new RegExp("^(\\d+)\\s*" + ANTES + "\\s*(?:-|–|—|a)\\s*(\\d+)\\s*" + DESPUES + "$", "i"));
    if (m) return +m[1] >= 1 && +m[2] >= 1 && +m[2] <= 2200 ? deRango(1949 + +m[1], 1950 - +m[2], modoRango) : null;
    [[ANTES, true], [DESPUES, false]].some(function (q) {
      m = t.match(new RegExp("^(?:cal\\.?\\s*)?" + q[0] + "\\s*(\\d.*)$", "i")) || t.match(new RegExp("^(\\d.*?)\\s*(?:cal\\.?\\s*)?" + q[0] + "$", "i"));
      if (m) d = { interior: m[1], antes: q[1] };
      return !!m;
    });
    if (d) {
      var c = leerEdad(d.interior, "uniforme");
      c = c && /^[\d\s±+\/a–—-]+$/.test(d.interior) ? anioAP(c, d.antes) : null;
      return c && c.tipo === "uniforme" ? deRango(c.min, c.max, modoRango) : c;
    }
    // Miles de años: el punto y la coma son decimales («1.250 ka» son 1250 años).
    m = t.match(/^(\d.*?)\s*(?:cal\.?\s*)?ka$/i) || t.match(/^(\d.*?)\s*(?:cal\.?\s*ka\s*|ka\s*cal\.?\s*)(?:BP|AP)\.?$/i);
    if (m) { k = 1000; t = m[1].replace(/,/g, "."); }
    else {
      // «cal BP» o «cal AP» al final se acepta; «BP» solo no, porque suele ser radiocarbono sin calibrar.
      t = t.replace(/\s*cal\.?\s*(?:BP|AP)\.?$/i, "").replace(/\s*años$/i, "").trim();
      // «1.200» y «1,200» pueden ser mil doscientos o 1,2 años: no se adivina.
      if (/(?:^|[^\d.,])[1-9]\d{0,2}[.,]\d{3}(?!\d)/.test(t)) return null;
      t = t.replace(/(\d),(\d)/g, "$1.$2");
    }
    function num(v) { return +(+v * k).toPrecision(12); }
    m = t.match(/^([+-]?\d+(?:\.\d+)?)\s*(?:±|\+\/?-)\s*(\d+(?:\.\d+)?)$/);
    if (m) {
      var mu = num(m[1]), sd = num(m[2]);
      if (!Number.isFinite(mu) || !Number.isFinite(sd)) return null;
      return sd > 0 ? { tipo: "normal", media: mu, sigma: sd } : { tipo: "fijo", valor: mu };
    }
    m = t.match(/^([+-]?\d+(?:\.\d+)?)\s*(?:-|–|—|a)\s*([+-]?\d+(?:\.\d+)?)$/);
    if (m) return Number.isFinite(num(m[1])) && Number.isFinite(num(m[2])) ? deRango(num(m[1]), num(m[2]), modoRango) : null;
    return /^[+-]?\d+(?:\.\d+)?$/.test(t) && Number.isFinite(num(t)) ? { tipo: "fijo", valor: num(t) } : null;
  }

  // Edad de un evento acotada por las muestras: el evento es más joven que toda
  // muestra de la unidad que deforma o de unidades más antiguas, y más antiguo que
  // toda muestra de unidades más jóvenes. Con los rangos 2σ:
  //   límite antiguo = mín(edad máx. de las muestras de abajo)
  //   límite joven   = máx(edad mín. de las muestras de arriba)
  function edadEvento(p, evento) {
    var avisos = [];
    if (evento.edadManual) {
      var d = leerEdad(evento.edadManual, "uniforme");
      if (d) {
        var lo = d.tipo === "uniforme" ? d.min : d.tipo === "normal" ? d.media - 2 * d.sigma : d.valor;
        var hi = d.tipo === "uniforme" ? d.max : d.tipo === "normal" ? d.media + 2 * d.sigma : d.valor;
        return { fuente: "manual", texto: evento.edadManual.trim(), min: lo, max: hi, abajo: [], arriba: [], avisos: avisos };
      }
      avisos.push("No pude leer la edad escrita a mano; uso las muestras. Escribe años AP calibrados y los miles sin separador, por ejemplo 1200-1350 o 1280 ± 40.");
    }
    var k = indiceUnidad(p, evento.unidadInferior);
    if (k < 0) return { fuente: "ninguna", texto: "", abajo: [], arriba: [], avisos: avisos.concat(["Elige la unidad más joven que deforma el evento."]) };
    var abajo = [], arriba = [];
    p.elementos.forEach(function (m) {
      if (m.tipo !== "muestra" || m.excluir) return;
      var ku = indiceUnidad(p, m.unidad);
      if (ku < 0) return;
      var e = edadMuestra(m, p.anioMuestreo);
      if (e.error) { avisos.push(m.codigo + ": " + e.error.charAt(0).toLowerCase() + e.error.slice(1) + "."); return; }
      (ku >= k ? abajo : arriba).push({ muestra: m, edad: e });
    });
    var viejo = abajo.length ? Math.min.apply(null, abajo.map(function (o) { return o.edad.max; })) : null;
    var joven = arriba.length ? Math.max.apply(null, arriba.map(function (o) { return o.edad.min; })) : null;
    var r = { fuente: "muestras", abajo: abajo, arriba: arriba, avisos: avisos, min: joven, max: viejo, texto: "" };
    if (viejo === null && joven === null) { r.avisos.push("No hay muestras datadas que lo acoten."); return r; }
    if (viejo === null) { r.avisos.push("Solo hay edad mínima (muestras de arriba): el evento es anterior a " + cifra(joven) + " AP."); return r; }
    if (joven === null) { r.avisos.push("Solo hay edad máxima (muestras de abajo): el evento es posterior a " + cifra(viejo) + " AP."); return r; }
    if (joven >= viejo) {
      r.avisos.push("Las muestras de arriba son más antiguas que las de abajo (" + cifra(joven) + " ≥ " + cifra(viejo) +
        " AP). Puede haber carbón retrabajado o una unidad mal asignada; excluye la muestra dudosa o escribe la edad a mano.");
      r.inconsistente = true; return r;
    }
    if (joven < 0) r.avisos.push("El límite joven cae después de 1950 (" + cifra(joven) + " AP).");
    // El lector compartido rechaza «1.234» por ambiguo. «1.2340» expresa el mismo decimal.
    function limite(x) { var t = cifra(x); return N.pareceMiles(t) ? t + "0" : t; }
    r.texto = limite(joven) + "-" + limite(viejo);
    return r;
  }

  // Resumen de la evidencia de un evento (Scharer et al., 2007): número de
  // observaciones, suma, máximo y promedio de la calidad.
  function resumenEvidencias(evs) {
    var c = (evs || []).map(function (v) { return v.calidad; }).filter(function (x) { return typeof x === "number" && isFinite(x); });
    var s = c.reduce(function (a, b) { return a + b; }, 0);
    return { obs: (evs || []).length, conCalidad: c.length, rs: s, rm: c.length ? Math.max.apply(null, c) : null, ra: c.length ? s / c.length : null };
  }

  // Separación vertical aparente de un marcador desplazado por la falla, medida en la pared.
  function separacion(el) {
    var a = el.puntos[0], b = el.puntos[1];
    return { vertical: Math.abs(a[1] - b[1]), horizontal: Math.abs(a[0] - b[0]), sigma: num(el.sigma, 0) };
  }
  // Número de eventos que desplazan a una unidad: los que deforman esa unidad o una más joven.
  function eventosQueAfectan(p, idUnidad) {
    var ku = indiceUnidad(p, idUnidad);
    if (ku < 0) return null;
    return p.eventos.filter(function (e) { var k = indiceUnidad(p, e.unidadInferior); return k >= 0 && k <= ku; }).length;
  }
  // Desplazamiento por evento a partir de la separación acumulada de marcadores
  // de distinta edad: d(Ek) = S(k) − S(k − 1), donde S(k) es la separación de los
  // marcadores desplazados por los k eventos más recientes (S(0) = 0).
  function desplazamientoPorEvento(p) {
    var grupos = {}, avisos = [];
    p.elementos.forEach(function (el) {
      if (el.tipo !== "separacion") return;
      if (el.pendiente) { avisos.push("Falta escribir una separación en metros."); return; }
      var n = eventosQueAfectan(p, el.unidad);
      if (n === null) { avisos.push("Una separación no tiene unidad asignada."); return; }
      if (n === 0) { avisos.push("Hay una separación en una unidad que ningún evento desplaza."); return; }
      (grupos[n] = grupos[n] || []).push(separacion(el));
    });
    var S = { 0: { v: 0, s: 0 } };
    Object.keys(grupos).forEach(function (n) {
      var g = grupos[n], v = g.reduce(function (a, o) { return a + o.vertical; }, 0) / g.length;
      var s = Math.sqrt(g.reduce(function (a, o) { return a + o.sigma * o.sigma; }, 0)) / g.length;
      if (g.length > 1) {
        var sd = Math.sqrt(g.reduce(function (a, o) { return a + Math.pow(o.vertical - v, 2); }, 0) / (g.length - 1));
        s = Math.max(s, sd / Math.sqrt(g.length));
      }
      S[n] = { v: v, s: s, n: g.length };
    });
    var orden = eventosOrdenados(p), res = [];
    var dip = num(p.buzamiento, NaN), sen = dip > 0 && dip <= 90 ? Math.sin(dip * Math.PI / 180) : null;
    orden.forEach(function (e, i) {
      var k = i + 1, r = { evento: e.id, codigo: "E" + k, acumulada: S[k] ? S[k].v : null };
      if (S[k] && S[k - 1]) {
        r.vertical = S[k].v - S[k - 1].v; r.sigma = Math.sqrt(S[k].s * S[k].s + S[k - 1].s * S[k - 1].s);
        if (r.vertical < 0) r.aviso = "Sale negativo: el marcador más antiguo está menos desplazado que el más joven.";
        if (sen && p.tipoFalla !== "SS") { r.neto = r.vertical / sen; r.sigmaNeto = r.sigma / sen; }
      }
      res.push(r);
    });
    return { eventos: res, acumuladas: S, avisos: avisos };
  }

  // ---------------------------------------------------------------- enlace a la calculadora
  function base64url(o) {
    var json = JSON.stringify(o), b;
    if (typeof btoa === "function") b = btoa(unescape(encodeURIComponent(json)));
    else b = Buffer.from(json, "utf8").toString("base64");
    return b.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function leerBase64url(t) {
    var b = t.replace(/-/g, "+").replace(/_/g, "/");
    while (b.length % 4) b += "=";
    var json = typeof atob === "function" ? decodeURIComponent(escape(atob(b))) : Buffer.from(b, "base64").toString("utf8");
    return JSON.parse(json);
  }
  var CALCULADORA = "https://henryconteron.github.io/calculadora-paleosismica/";
  // Edades de los eventos con datación completa, del más reciente al más antiguo.
  function edadesParaCalculadora(p) {
    var lineas = [], faltan = [], ilegibles = [];
    var cod = codigosEventos(p);
    eventosOrdenados(p).forEach(function (e) {
      var r = edadEvento(p, e);
      if (e.edadManual.trim() && r.fuente !== "manual") ilegibles.push(cod[e.id]);
      else if (r.texto) lineas.push(r.texto); else faltan.push(cod[e.id]);
    });
    // El receptor no puede distinguir una sustitución por muestras. No enviar
    // una serie incompleta ni cambiar de fuente sin que se corrija la entrada.
    if (ilegibles.length) return { lineas: [], faltan: faltan, ilegibles: ilegibles };
    return { lineas: lineas, faltan: faltan };
  }
  // opciones.que: "edades" (pestaña de recurrencia) o "desplazamiento" (trinchera).
  function enlaceCalculadora(p, opciones) {
    opciones = opciones || {};
    var base = (opciones.base || CALCULADORA).split("#")[0], d = {}, panel;
    if (opciones.que === "desplazamiento") {
      if (p.tipoFalla === "SS" || !(opciones.d > 0)) return null;
      d["k-d"] = cifra(metros(opciones.d));
      if (opciones.s > 0) d["k-d-s"] = cifra(metros(opciones.s));
      d["k-tipo"] = p.tipoFalla || "N";
      panel = "campo";
    } else {
      var e = edadesParaCalculadora(p);
      if (e.lineas.length < 2) return null;
      d["e-edades"] = e.lineas.join("\n");
      d["e-orden"] = "lista"; // el orden sale de la estratigrafía, no de las edades
      panel = "recurrencia";
    }
    return base + "#d=" + base64url({ v: 1, d: d, p: panel });
  }

  // ---------------------------------------------------------------- OxCal
  function nombreOxcal(s) { return String(s || "").replace(/["\\\r\n]/g, "").trim() || "sin nombre"; }
  function cifra(x) { return x.toLocaleString("en-US", { useGrouping: false, maximumSignificantDigits: 14 }); }
  function metros(x) { return redondear(x, 3) || x; }
  // Modelo de secuencia para OxCal (Bronk Ramsey, 2009; Lienkaemper y Bronk Ramsey, 2009):
  // unidades de la más antigua a la más joven, cada una como Phase con sus muestras,
  // y cada evento como Date() sin datar después de la unidad más joven que deforma. Si la persona
  // lo elige, como Boundary(), con Zero_Boundary() antes de un suelo enterrado (DuRoss et al., 2014).
  function oxcal(p) {
    var cod = codigosEventos(p), lineas = [], avisos = [], sinElegir = [];
    var porUnidad = {}; p.unidades.forEach(function (u) { porUnidad[u.id] = []; });
    p.elementos.forEach(function (m) {
      if (m.tipo !== "muestra") return;
      if (!porUnidad[m.unidad]) { avisos.push(m.codigo + " no tiene unidad y queda fuera del modelo."); return; }
      porUnidad[m.unidad].push(m);
    });
    var evPorUnidad = {};
    p.eventos.forEach(function (e) { if (e.unidadInferior) (evPorUnidad[e.unidadInferior] = evPorUnidad[e.unidadInferior] || []).push(e); else avisos.push("Un evento sin unidad queda fuera del modelo."); });
    lineas.push("/* " + nombreOxcal(p.nombre).replace(/\*\//g, "") + ". Generado por Log de trinchera, " + new Date().toISOString().slice(0, 10) + ".");
    lineas.push("   Unidades de la más antigua a la más joven. Revisa la curva de calibración en OxCal antes de correrlo. */");
    lineas.push("Plot()", "{", " Sequence(\"" + nombreOxcal(p.nombre) + "\")", " {", "  Boundary(\"Inicio\");");
    var datos = 0;
    for (var i = p.unidades.length - 1; i >= 0; i--) {
      var u = p.unidades[i], ms = porUnidad[u.id];
      var cuerpo = [];
      ms.forEach(function (m) {
        var n = nombreOxcal(m.codigo), pre = m.excluir ? "   // excluida: " : "   ";
        if (m.metodo === "14C" && m.edad > 0 && m.sigma > 0) cuerpo.push(pre + "R_Date(\"" + n + "\"," + cifra(m.edad) + "," + cifra(m.sigma) + ");");
        else if (m.metodo === "OSL" && m.edad > 0 && m.sigma > 0) cuerpo.push(pre + "C_Date(\"" + n + "\"," + cifra(p.anioMuestreo - m.edad) + "," + cifra(m.sigma) + ");");
        else if (m.metodo !== "OSL" && m.calMin !== "" && m.calMax !== "") {
          var a = 1950 - Math.max(m.calMin, m.calMax), b = 1950 - Math.min(m.calMin, m.calMax);
          cuerpo.push(pre + "Date(\"" + n + "\",U(" + cifra(a) + "," + cifra(b) + "));");
        } else { avisos.push(m.codigo + " no tiene edad y queda fuera del modelo."); return; }
        if (!m.excluir) datos++;
      });
      var activos = cuerpo.filter(function (l) { return l.indexOf("//") < 0; });
      // Si comparten unidad, E1 sigue siendo el más reciente y va al final.
      var evs = (evPorUnidad[u.id] || []).reverse();
      // Suelo enterrado: la densidad de muestras crece desde cero hasta el sismo que lo sepulta.
      if (activos.length && evs.length && evs[0].oxcal === "suelo") lineas.push("  Zero_Boundary(\"Inicio " + nombreOxcal(u.codigo) + "\");");
      if (activos.length) lineas.push("  Phase(\"" + nombreOxcal(u.codigo) + "\")", "  {");
      cuerpo.forEach(function (l) { lineas.push(activos.length ? l : l.replace(/^ {3}/, "  ")); });
      if (activos.length) lineas.push("  };");
      evs.forEach(function (e) {
        var q = buscar(MODELOS_OXCAL, e.oxcal);
        if (!q) sinElegir.push(cod[e.id]);
        lineas.push("  " + (e.oxcal === "limite" || e.oxcal === "suelo" ? "Boundary" : "Date") + "(\"" + cod[e.id] + "\"); // " + (q ? q.nombre : MODELOS_OXCAL[0].nombre + " (sin elegir)"));
      });
    }
    lineas.push("  Boundary(\"Fin\");", " };", "};");
    if (datos < 1) avisos.push("El modelo no tiene muestras datadas.");
    if (sinElegir.length) avisos.push("Falta decir cuándo ocurrió " + sinElegir.reverse().join(", ") + " respecto a la capa que rompe. Mientras tanto entra como «" + MODELOS_OXCAL[0].nombre.toLowerCase() + "». La elección puede mover la edad cientos de años.");
    return { texto: lineas.join("\n") + "\n", avisos: avisos };
  }

  // La misma secuencia que oxcal(), en piezas para js/secuencia.js. Las edades van calibradas, como rango 2σ.
  // supuesto: "fecha", "limite" o "suelo" para todos los sismos, o nada para usar lo elegido en cada uno.
  function piezasSecuencia(p, supuesto) {
    var cod = codigosEventos(p), l = [{ k: "limite", n: "Inicio" }], fuera = [];
    for (var i = p.unidades.length - 1; i >= 0; i--) {
      var u = p.unidades[i], m = [];
      p.elementos.forEach(function (x) {
        if (x.tipo !== "muestra" || x.excluir || x.unidad !== u.id) return;
        var e = edadMuestra(x, p.anioMuestreo);
        if (e.error || !(e.max > e.min)) { fuera.push(x.codigo); return; }
        m.push(x.metodo === "14C" || x.metodo === "OSL" ? { media: (e.min + e.max) / 2, sigma: (e.max - e.min) / 4 } : { min: e.min, max: e.max });
      });
      var evs = p.eventos.filter(function (e) { return e.unidadInferior === u.id; }).reverse(), como = function (e) { return supuesto || e.oxcal || "fecha"; };
      if (m.length && evs.length && como(evs[0]) === "suelo") l.push({ k: "cero", n: "Inicio " + u.codigo });
      if (m.length) l.push({ k: "grupo", m: m });
      evs.forEach(function (e) { l.push({ k: como(e) === "fecha" ? "fecha" : "limite", n: cod[e.id] }); });
    }
    l.push({ k: "limite", n: "Fin" });
    return { piezas: l, fuera: fuera };
  }

  // ---------------------------------------------------------------- CSV
  function csv(filas) {
    // Excel puede interpretar texto como fórmula incluso entre comillas CSV.
    return N.csv(filas.map(function (fila) {
      return fila.map(function (v) {
        return typeof v === "string" && /^\s*[=+@＝＋＠－-]/.test(v) ? "'" + v : v;
      });
    }));
  }
  function csvMuestras(p) {
    var u = {}; p.unidades.forEach(function (x) { u[x.id] = x.codigo; });
    var filas = [["codigo", "metodo", "material", "laboratorio", "unidad", "x_m", "z_m", "edad", "sigma", "cal_min_AP", "cal_max_AP", "excluida", "nota"]];
    p.elementos.forEach(function (m) {
      if (m.tipo !== "muestra") return;
      filas.push([m.codigo, m.metodo, m.material, m.laboratorio, u[m.unidad] || "", m.sinUbicar ? "" : redondear(m.puntos[0][0], 3), m.sinUbicar ? "" : redondear(m.puntos[0][1], 3),
        m.edad, m.sigma, m.calMin, m.calMax, m.excluir ? "si" : "", m.nota]);
    });
    return csv(filas);
  }
  function csvEventos(p) {
    var u = {}; p.unidades.forEach(function (x) { u[x.id] = x.codigo; });
    var cod = codigosEventos(p), des = desplazamientoPorEvento(p), dpe = {};
    des.eventos.forEach(function (r) { dpe[r.evento] = r; });
    var filas = [["evento", "unidad_mas_joven_deformada", "edad_min_AP", "edad_max_AP", "fuente_edad", "obs", "Rs", "Rm", "Ra", "sep_vertical_m", "sigma_m"]];
    eventosOrdenados(p).forEach(function (e) {
      var r = edadEvento(p, e), s = resumenEvidencias(e.evidencias), d = dpe[e.id] || {};
      var fuente = r.inconsistente ? "inconsistente" : r.fuente;
      if (e.edadManual.trim() && r.fuente !== "manual") fuente += "_manual_ilegible";
      filas.push([cod[e.id], u[e.unidadInferior] || "", !r.inconsistente && r.min != null ? +cifra(r.min) : "", !r.inconsistente && r.max != null ? +cifra(r.max) : "", fuente,
        s.obs, s.rs, s.rm == null ? "" : s.rm, s.ra == null ? "" : redondear(s.ra, 2),
        d.vertical != null ? metros(d.vertical) : "", d.sigma != null ? metros(d.sigma) : ""]);
    });
    return csv(filas);
  }

  // ---------------------------------------------------------------- ejemplo
  // Trinchera inventada para probar la herramienta (no son datos reales).
  function ejemplo() {
    var p = proyectoNuevo({ nombre: "Ejemplo (datos inventados)" });
    p.sitio = "Sitio de prueba"; p.falla = "Falla normal de ejemplo"; p.pared = "Norte"; p.azimut = "90";
    p.rejilla = { x0: 0, x1: 8, z0: 0, z1: 3, dx: 1, dz: 0.5 }; p.buzamiento = "63"; p.tipoFalla = "N";
    var U = function (codigo, nombre, lit, tipo) { return { id: nuevoId("u"), codigo: codigo, nombre: nombre, litologia: lit, tipo: tipo, color: buscar(LITOLOGIAS, lit).color, munsell: "", descripcion: "" }; };
    var u1 = U("U1", "Suelo actual", "suelo", "suelo"), u2 = U("U2", "Cuña coluvial joven", "coluvion", "cuna"),
      u3 = U("U3", "Limo arenoso", "limo", "deposito"), u4 = U("U4", "Cuña coluvial antigua", "coluvion", "cuna"),
      u5 = U("U5", "Arena con grava", "arena", "deposito"), u6 = U("U6", "Grava", "grava", "deposito");
    p.unidades = [u1, u2, u3, u4, u5, u6];
    var ev = function (u, lista) { return { id: nuevoId("e"), unidadInferior: u.id, edadManual: "", nota: "", oxcal: "fecha", evidencias: lista.map(function (t) { return { id: nuevoId("v"), tipo: t, calidad: buscar(EVIDENCIAS, t).calidad, elemento: "", nota: "" }; }) }; };
    var e1 = ev(u3, ["punta-cuna"]), e2 = ev(u5, ["punta-cuna", "punta-moderada"]);
    p.eventos = [e1, e2];
    var poli = function (u, pts) { return { id: nuevoId("l"), tipo: "unidad", unidad: u.id, puntos: pts }; };
    var lin = function (tipo, pts, extra) { var o = { id: nuevoId("l"), tipo: tipo, puntos: pts, certeza: "exacta" }; for (var k in extra) o[k] = extra[k]; return o; };
    // Falla normal que buza hacia la derecha: x = 4 + z/2. E2 desplazó 0.7 m y E1 0.5 m.
    p.elementos = [
      poli(u6, [[0, 0], [4, 0], [4.65, 1.3], [0, 1.3]]),
      poli(u5, [[0, 1.3], [4.65, 1.3], [4.95, 1.9], [0, 1.9]]),
      poli(u3, [[0, 1.9], [4.95, 1.9], [5.2, 2.4], [0, 2.4]]),
      poli(u6, [[4, 0], [8, 0], [8, 0.1], [4.05, 0.1]]),
      poli(u5, [[4.05, 0.1], [8, 0.1], [8, 0.7], [4.35, 0.7]]),
      poli(u4, [[4.35, 0.7], [8, 0.7], [8, 0.9], [6.5, 0.9], [4.7, 1.4]]),
      poli(u3, [[4.7, 1.4], [6.5, 0.9], [8, 0.9], [8, 1.9], [4.95, 1.9]]),
      poli(u2, [[4.95, 1.9], [8, 1.9], [8, 2.0], [6.8, 2.0], [5.2, 2.4]]),
      poli(u1, [[0, 2.4], [5.2, 2.4], [6.8, 2.0], [8, 2.0], [8, 2.35], [5.4, 2.75], [0, 2.8]]),
      lin("falla", [[4, 0], [5.2, 2.4]], { nombre: "Falla principal", terminacion: true }),
      lin("horizonte", [[3, 2.4], [5.2, 2.4]], { evento: e1.id }),
      lin("horizonte", [[4.95, 1.9], [7, 1.9]], { evento: e1.id }),
      lin("horizonte", [[3.7, 1.9], [4.95, 1.9]], { evento: e2.id }),
      lin("horizonte", [[4.35, 0.7], [7, 0.7]], { evento: e2.id }),
      lin("contacto", [[0, 2.8], [5.4, 2.75], [8, 2.35]], { certeza: "exacta" })
    ];
    var M = function (codigo, metodo, u, x, z, extra) { var o = { id: nuevoId("l"), tipo: "muestra", codigo: codigo, metodo: metodo, unidad: u.id, puntos: [[x, z]], material: "", laboratorio: "", edad: "", sigma: "", calMin: "", calMax: "", excluir: false }; for (var k in extra) o[k] = extra[k]; return o; };
    p.elementos.push(
      M("M-1", "14C", u2, 7.4, 1.95, { material: "carbón", edad: 980, sigma: 30, calMin: 795, calMax: 935 }),
      M("M-2", "14C", u3, 1.2, 2.15, { material: "carbón", edad: 1650, sigma: 35, calMin: 1415, calMax: 1610 }),
      M("M-3", "14C", u4, 5.6, 1.0, { material: "carbón", edad: 2480, sigma: 40, calMin: 2380, calMax: 2720 }),
      M("M-4", "OSL", u5, 1.2, 1.6, { material: "arena", edad: 3400, sigma: 250 })
    );
    p.elementos.push({ id: nuevoId("l"), tipo: "separacion", unidad: u3.id, puntos: [[4.95, 1.9], [4.7, 1.4]], sigma: 0.05 });
    p.elementos.push({ id: nuevoId("l"), tipo: "separacion", unidad: u5.id, puntos: [[4.65, 1.3], [4.05, 0.1]], sigma: 0.05 });
    return normalizar(p);
  }

  return {
    FORMATO: FORMATO, VERSION: VERSION, CALCULADORA: CALCULADORA,
    LITOLOGIAS: LITOLOGIAS, TIPOS_UNIDAD: TIPOS_UNIDAD, CERTEZAS: CERTEZAS, EVIDENCIAS: EVIDENCIAS, METODOS: METODOS, MODELOS_OXCAL: MODELOS_OXCAL,
    ubicados: ubicados, buscar: buscar, nuevoId: nuevoId, num: num, redondear: redondear,
    rejillaValida: rejillaValida, errorCampo: errorCampo, cifra: cifra, metros: metros,
    proyectoNuevo: proyectoNuevo, normalizar: normalizar, serializar: serializar, deserializar: deserializar, ejemplo: ejemplo,
    dist: dist, distPuntoSegmento: distPuntoSegmento, distPuntoPolilinea: distPuntoPolilinea, longitud: longitud, area: area,
    centroide: centroide, puntoEnPoligono: puntoEnPoligono, puntoEtiqueta: puntoEtiqueta, simplificar: simplificar,
    verticeCercano: verticeCercano, puntoSobreLinea: puntoSobreLinea, ajustarRejilla: ajustarRejilla, elementoEn: elementoEn,
    semejanza: semejanza, aplicarSemejanza: aplicarSemejanza, invertirSemejanza: invertirSemejanza, matrizFotoSVG: matrizFotoSVG,
    indiceUnidad: indiceUnidad, eventosOrdenados: eventosOrdenados, codigosEventos: codigosEventos,
    edadMuestra: edadMuestra, leerEdad: leerEdad, leerCampo: leerCampo, huella: huella, marcarRespaldo: marcarRespaldo, respaldoPendiente: respaldoPendiente, edadEvento: edadEvento, resumenEvidencias: resumenEvidencias,
    separacion: separacion, eventosQueAfectan: eventosQueAfectan, desplazamientoPorEvento: desplazamientoPorEvento,
    base64url: base64url, leerBase64url: leerBase64url, edadesParaCalculadora: edadesParaCalculadora, enlaceCalculadora: enlaceCalculadora,
    oxcal: oxcal, piezasSecuencia: piezasSecuencia, csvMuestras: csvMuestras, csvEventos: csvEventos
  };
});
