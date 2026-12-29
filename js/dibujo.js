/*
 * Log de trinchera: dibujo SVG del log, en pantalla y como figura para exportar.
 * Funciones puras que devuelven texto SVG. Navegador: window.Dibujo. Node: module.exports.
 * Necesita el modelo (window.Log o require("./modelo.js")) y vendor/nucleo/nucleo.js.
 */
(function (raiz, fabrica) {
  if (typeof module === "object" && module.exports) module.exports = fabrica(require("./modelo.js"), require("../vendor/nucleo/nucleo.js"));
  else raiz.Dibujo = fabrica(raiz.Log, raiz.Nucleo);
})(typeof self !== "undefined" ? self : this, function (L, N) {
  "use strict";

  var COLORES_EVENTO = ["#d1495b", "#2e86ab", "#e09f3e", "#6a4c93", "#2a9d8f", "#c0397a", "#4c956c", "#8d6a9f"];
  var TINTA = "#262321", FALLA = "#b3261e";

  var esc = N.esc;
  function f(x) { return (Math.round(x * 100) / 100).toString(); }

  // Tramados litológicos propios (inspirados en FGDC-STD-013-2006, sección 37).
  function patrones(u, pre) {
    var T = 8 * u, s = "stroke='#3a2f28' stroke-opacity='.55' fill='none' stroke-width='" + f(0.6 * u) + "'";
    var punto = "fill='#3a2f28' fill-opacity='.55'";
    var c = {
      grava: "<circle cx='" + f(2 * u) + "' cy='" + f(2.2 * u) + "' r='" + f(1.3 * u) + "' " + s + "/><circle cx='" + f(6 * u) + "' cy='" + f(6 * u) + "' r='" + f(1.6 * u) + "' " + s + "/>",
      arena: "<circle cx='" + f(1.5 * u) + "' cy='" + f(1.5 * u) + "' r='" + f(0.45 * u) + "' " + punto + "/><circle cx='" + f(5.5 * u) + "' cy='" + f(3.5 * u) + "' r='" + f(0.45 * u) + "' " + punto + "/><circle cx='" + f(3 * u) + "' cy='" + f(6.5 * u) + "' r='" + f(0.45 * u) + "' " + punto + "/><circle cx='" + f(7 * u) + "' cy='" + f(7.2 * u) + "' r='" + f(0.45 * u) + "' " + punto + "/>",
      limo: "<path d='M" + f(1 * u) + " " + f(2 * u) + "h" + f(2.5 * u) + "M" + f(5 * u) + " " + f(6 * u) + "h" + f(2.5 * u) + "' " + s + "/>",
      arcilla: "<path d='M0 " + f(2 * u) + "H" + f(T) + "M0 " + f(6 * u) + "H" + f(T) + "' " + s + "/>",
      organico: "<path d='M0 " + f(3 * u) + "H" + f(T) + "M" + f(2 * u) + " " + f(6.5 * u) + "v" + f(-2 * u) + "M" + f(6 * u) + " " + f(6.5 * u) + "v" + f(-2 * u) + "' " + s + "/>",
      suelo: "<path d='M0 " + f(T) + "L" + f(T) + " 0' " + s + "/>",
      coluvion: "<path d='M" + f(1 * u) + " " + f(3.5 * u) + "l" + f(1.4 * u) + " " + f(-2 * u) + "l" + f(1.2 * u) + " " + f(2 * u) + "zM" + f(4.8 * u) + " " + f(7.2 * u) + "l" + f(1.6 * u) + " " + f(-1.8 * u) + "l" + f(0.8 * u) + " " + f(2.2 * u) + "z' " + s + "/>",
      tefra: "<path d='M" + f(1 * u) + " " + f(1.5 * u) + "l" + f(1.2 * u) + " " + f(2 * u) + "l" + f(1.2 * u) + " " + f(-2 * u) + "M" + f(5 * u) + " " + f(5.5 * u) + "l" + f(1.2 * u) + " " + f(2 * u) + "l" + f(1.2 * u) + " " + f(-2 * u) + "' " + s + "/>",
      roca: "<path d='M0 " + f(4 * u) + "H" + f(T) + "M0 " + f(T) + "H" + f(T) + "M" + f(4 * u) + " 0v" + f(4 * u) + "M0 " + f(4 * u) + "v" + f(4 * u) + "' " + s + "/>",
      relleno: "<path d='M0 0L" + f(T) + " " + f(T) + "M" + f(T) + " 0L0 " + f(T) + "' " + s + "/>"
    };
    var out = "";
    Object.keys(c).forEach(function (k) {
      out += "<pattern id='" + pre + "pt-" + k + "' patternUnits='userSpaceOnUse' width='" + f(T) + "' height='" + f(T) + "'>" + c[k] + "</pattern>";
    });
    return out;
  }

  function trazos(certeza, u) {
    if (certeza === "aproximada") return f(8 * u) + " " + f(3 * u);
    if (certeza === "inferida") return f(3 * u) + " " + f(3 * u);
    if (certeza === "oculta") return f(0.01 * u) + " " + f(2.6 * u);
    return "";
  }
  function camino(pts, k, cerrado) {
    return pts.map(function (p, i) { return (i ? "L" : "M") + f(p[0] * k) + " " + f(-p[1] * k); }).join("") + (cerrado ? "Z" : "");
  }
  function texto(x, y, t, tam, extra) {
    return "<text x='" + f(x) + "' y='" + f(y) + "' font-size='" + f(tam) + "' " + (extra || "") + ">" + esc(t) + "</text>";
  }
  function halo(u) { return "stroke='#fff' stroke-width='" + f(2.2 * u) + "' stroke-linejoin='round' paint-order='stroke'"; }
  function colorEvento(p, id) {
    var orden = L.eventosOrdenados(p);
    for (var i = 0; i < orden.length; i++) if (orden[i].id === id) return COLORES_EVENTO[i % COLORES_EVENTO.length];
    return "#777";
  }
  function simboloMuestra(m, x, y, u, color) {
    var r = 2.6 * u, relleno = m.excluir ? "#fff" : (color || TINTA), borde = "stroke='" + (color || TINTA) + "' stroke-width='" + f(0.7 * u) + "'";
    if (m.metodo === "OSL") return "<circle cx='" + f(x) + "' cy='" + f(y) + "' r='" + f(r) + "' fill='" + relleno + "' " + borde + "/>";
    if (m.metodo === "otro") return "<path d='M" + f(x) + " " + f(y - r * 1.2) + "L" + f(x + r * 1.1) + " " + f(y + r * 0.8) + "L" + f(x - r * 1.1) + " " + f(y + r * 0.8) + "Z' fill='" + relleno + "' " + borde + "/>";
    return "<rect x='" + f(x - r) + "' y='" + f(y - r) + "' width='" + f(2 * r) + "' height='" + f(2 * r) + "' fill='" + relleno + "' " + borde + "/>";
  }

  // Contenido del log en coordenadas de dibujo: x·k, −z·k.
  // op: { k, u (unidad de trazo), pre (prefijo de ids), foto: {href}, seleccion, manijas, rejilla (bool), etiquetasRejilla (bool) }
  function contenido(p, op) {
    if (!L.rejillaValida(p.rejilla)) return "";
    p = Object.assign({}, p, { elementos: L.ubicados(p) });
    var k = op.k, u = op.u, pre = op.pre || "", g = p.rejilla, out = [];
    var unidades = {}; p.unidades.forEach(function (x) { unidades[x.id] = x; });
    var cod = L.codigosEventos(p);
    out.push("<defs>" + patrones(u, pre) + "</defs>");
    var X0 = g.x0 * k, X1 = g.x1 * k, Y0 = -g.z1 * k, Y1 = -g.z0 * k;
    out.push("<rect x='" + f(X0) + "' y='" + f(Y0) + "' width='" + f(X1 - X0) + "' height='" + f(Y1 - Y0) + "' fill='#fffdf8'/>");
    if (op.foto && p.foto && p.foto.transform && p.foto.visible !== false) {
      var mtz = L.matrizFotoSVG(p.foto.transform, k).map(function (x) { return +x.toPrecision(8); }).join(" ");
      out.push("<image href='" + esc(op.foto.href) + "' width='" + p.foto.ancho + "' height='" + p.foto.alto + "' transform='matrix(" + mtz + ")' opacity='" + p.foto.opacidad + "' preserveAspectRatio='none'/>");
    }
    // Unidades: color y tramado.
    var orden = p.elementos.filter(function (e) { return e.tipo === "unidad"; });
    orden.forEach(function (e) {
      var un = unidades[e.unidad], d = camino(e.puntos, k, true), col = un ? un.color : "#e6e1d6";
      var op2 = op.foto && p.foto && p.foto.visible !== false ? ".55" : ".9";
      out.push("<path d='" + d + "' fill='" + col + "' fill-opacity='" + op2 + "' data-id='" + e.id + "'/>");
      if (un && un.litologia !== "otra") out.push("<path d='" + d + "' fill='url(#" + pre + "pt-" + un.litologia + ")' pointer-events='none'/>");
      out.push("<path d='" + d + "' fill='none' stroke='" + TINTA + "' stroke-opacity='.35' stroke-width='" + f(0.5 * u) + "' pointer-events='none'/>");
    });
    // Rejilla.
    if (op.rejilla !== false) {
      var lin = [];
      for (var x = g.x0; x <= g.x1 + 1e-9; x += g.dx) lin.push("M" + f(x * k) + " " + f(Y0) + "V" + f(Y1));
      for (var z = g.z0; z <= g.z1 + 1e-9; z += g.dz) lin.push("M" + f(X0) + " " + f(-z * k) + "H" + f(X1));
      out.push("<path d='" + lin.join("") + "' stroke='#7d8a96' stroke-opacity='.45' stroke-width='" + f(0.4 * u) + "' fill='none' pointer-events='none'/>");
      out.push("<rect x='" + f(X0) + "' y='" + f(Y0) + "' width='" + f(X1 - X0) + "' height='" + f(Y1 - Y0) + "' fill='none' stroke='" + TINTA + "' stroke-width='" + f(0.6 * u) + "'/>");
    }
    // Líneas: contactos, horizontes de evento y fallas (encima).
    ["contacto", "horizonte", "falla"].forEach(function (tipo) {
      p.elementos.forEach(function (e) {
        if (e.tipo !== tipo) return;
        var color = tipo === "falla" ? FALLA : tipo === "horizonte" ? colorEvento(p, e.evento) : TINTA;
        var ancho = tipo === "falla" ? 2.4 : tipo === "horizonte" ? 1.8 : 1.1;
        var da = trazos(e.certeza, u);
        out.push("<path d='" + camino(e.puntos, k) + "' fill='none' stroke='" + color + "' stroke-width='" + f(ancho * u) + "' stroke-linecap='round' stroke-linejoin='round'" +
          (da ? " stroke-dasharray='" + da + "'" : "") + " data-id='" + e.id + "'/>");
        var pts = e.puntos;
        if (tipo === "falla" && e.terminacion) {
          // Terminación superior: barra corta perpendicular en el extremo más alto.
          var a = pts[0][1] >= pts[pts.length - 1][1] ? pts[0] : pts[pts.length - 1], b = a === pts[0] ? pts[1] : pts[pts.length - 2];
          var dx = a[0] - b[0], dz = a[1] - b[1], l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l, h = 4 * u / k;
          out.push("<path d='" + camino([[a[0] + nx * h, a[1] + nz * h], [a[0] - nx * h, a[1] - nz * h]], k) + "' stroke='" + FALLA + "' stroke-width='" + f(2.4 * u) + "' stroke-linecap='round'/>");
        }
        if (e.dudosa) {
          var mid = pts[Math.floor(pts.length / 2)];
          out.push(texto(mid[0] * k + 3 * u, -mid[1] * k - 3 * u, "?", 12 * u, "fill='" + color + "' font-weight='700' " + halo(u)));
        }
        if (tipo === "horizonte" && cod[e.evento]) {
          var iz = pts[0][0] <= pts[pts.length - 1][0] ? pts[0] : pts[pts.length - 1];
          out.push(texto(iz[0] * k - 2 * u, -iz[1] * k - 2.5 * u, cod[e.evento], 10 * u, "fill='" + color + "' font-weight='700' text-anchor='end' " + halo(u)));
        }
        if (tipo === "falla" && e.nombre && op.nombresFalla !== false) {
          var alto = pts[0][1] >= pts[pts.length - 1][1] ? pts[0] : pts[pts.length - 1];
          out.push(texto(alto[0] * k + 4 * u, -alto[1] * k - 4 * u, e.nombre, 9 * u, "fill='" + FALLA + "' font-style='italic' " + halo(u)));
        }
      });
    });
    // Separaciones medidas.
    p.elementos.forEach(function (e) {
      if (e.tipo !== "separacion") return;
      var s = L.separacion(e), a = e.puntos[0], b = e.puntos[1];
      out.push("<path d='" + camino([a, [a[0], b[1]], b], k) + "' fill='none' stroke='#1d5fa8' stroke-width='" + f(0.8 * u) + "' stroke-dasharray='" + f(2 * u) + " " + f(1.5 * u) + "' data-id='" + e.id + "'/>");
      [a, b].forEach(function (q) { out.push("<circle cx='" + f(q[0] * k) + "' cy='" + f(-q[1] * k) + "' r='" + f(1.8 * u) + "' fill='#1d5fa8'/>"); });
      out.push(texto(a[0] * k + 2.5 * u, -(a[1] + b[1]) / 2 * k, "S = " + (s.vertical && s.vertical < 0.005 ? L.cifra(L.metros(s.vertical)) : s.vertical.toFixed(2)) + " m", 8.5 * u, "fill='#1d5fa8' " + halo(u)));
    });
    // Etiquetas de unidades.
    orden.forEach(function (e) {
      var un = unidades[e.unidad]; if (!un) return;
      if (L.area(e.puntos) * k * k < 90 * u * u) return;
      var c = L.puntoEtiqueta(e.puntos);
      out.push(texto(c[0] * k, -c[1] * k + 3.5 * u, un.codigo, 10 * u, "fill='" + TINTA + "' font-weight='600' text-anchor='middle' " + halo(u) + " pointer-events='none'"));
    });
    // Muestras y textos.
    p.elementos.forEach(function (e) {
      var q = e.puntos[0];
      if (e.tipo === "muestra") {
        out.push("<g data-id='" + e.id + "'>" + simboloMuestra(e, q[0] * k, -q[1] * k, u) + "</g>");
        var etq = e.codigo + (op.edades ? edadCorta(e, p) : "");
        out.push(texto(q[0] * k + 4 * u, -q[1] * k + 3 * u, etq, 8.5 * u, "fill='" + TINTA + "' " + halo(u)));
      } else if (e.tipo === "texto") {
        out.push(texto(q[0] * k, -q[1] * k, e.texto, 9 * u, "fill='" + TINTA + "' " + halo(u) + " data-id='" + e.id + "'"));
      }
    });
    // Etiquetas de la rejilla.
    if (op.etiquetasRejilla !== false) {
      var paso = Math.max(1, Math.round(1 / g.dx)) * g.dx;
      for (var xx = g.x0; xx <= g.x1 + 1e-9; xx += paso) out.push(texto(xx * k, Y1 + 9 * u, num2(xx), 8 * u, "fill='#55606b' text-anchor='middle'"));
      var pasoZ = g.dz < 0.5 ? Math.ceil(0.5 / g.dz) * g.dz : g.dz;
      for (var zz = g.z0; zz <= g.z1 + 1e-9; zz += pasoZ) out.push(texto(X0 - 3 * u, -zz * k + 3 * u, num2(zz), 8 * u, "fill='#55606b' text-anchor='end'"));
    }
    // Selección y manijas de vértices.
    if (op.seleccion) {
      var sel = null; p.elementos.forEach(function (e) { if (e.id === op.seleccion) sel = e; });
      if (sel) {
        var cerr = sel.tipo === "unidad";
        if (sel.puntos.length > 1) out.push("<path d='" + camino(sel.puntos, k, cerr) + "' fill='none' stroke='#0a84ff' stroke-opacity='.45' stroke-width='" + f(7 * u) + "' stroke-linejoin='round' stroke-linecap='round' pointer-events='none'/>");
        if (op.manijas) sel.puntos.forEach(function (q, i) {
          out.push("<circle class='manija' data-v='" + i + "' cx='" + f(q[0] * k) + "' cy='" + f(-q[1] * k) + "' r='" + f(5 * u) + "' fill='#fff' stroke='#0a84ff' stroke-width='" + f(1.6 * u) + "'/>");
        });
        else if (sel.puntos.length === 1) out.push("<circle cx='" + f(sel.puntos[0][0] * k) + "' cy='" + f(-sel.puntos[0][1] * k) + "' r='" + f(6 * u) + "' fill='none' stroke='#0a84ff' stroke-width='" + f(2 * u) + "'/>");
      }
    }
    return out.join("");
  }
  function num2(x) { var r = Math.round(x * 100) / 100; return String(r).replace(".", ","); }
  function edadCorta(m, p) {
    var e = L.edadMuestra(m, p.anioMuestreo);
    if (e.error) return m.metodo === "14C" && m.edad > 0 ? " (" + L.cifra(m.edad) + (m.sigma !== "" ? "±" + L.cifra(m.sigma) : "") + " ¹⁴C AP)" : "";
    return " (" + L.cifra(e.min) + "–" + L.cifra(e.max) + " AP)";
  }

  // Figura completa para exportar, en milímetros a la escala elegida.
  // op: { escala (p. ej. 20 para 1:20), foto: {href} o null, edades (bool) }
  function figura(p, op) {
    op = op || {};
    var escala = op.escala || 20, k = 1000 / escala, u = 0.25, g = p.rejilla;
    var W = (g.x1 - g.x0) * k, H = (g.z1 - g.z0) * k, m = 14, izq = m + 8;
    var titulo = 5.2, linea = 3.4;
    var y = m;
    var partes = [];
    var cab = [p.sitio, p.falla, p.pared ? "pared " + p.pared + (p.azimut !== "" ? " (az. " + p.azimut + "°)" : "") : "", p.fecha, p.autores].filter(Boolean).join(" · ");
    partes.push(texto(izq, y + titulo, p.nombre || "Log de trinchera", titulo, "font-weight='700' fill='" + TINTA + "'"));
    y += titulo + 2.5;
    if (cab) { partes.push(texto(izq, y + linea, cab, linea, "fill='#444'")); y += linea + 1.8; }
    partes.push(texto(izq, y + linea * 0.9, "Escala 1:" + escala + " · sin exageración vertical · rejilla " + num2(g.dx) + " × " + num2(g.dz) + " m · coordenadas en metros", linea * 0.9, "fill='#666'"));
    y += linea + 6;
    var ox = izq - g.x0 * k, oy = y + g.z1 * k;
    partes.push("<g transform='translate(" + f(ox) + " " + f(oy) + ")'>" + contenido(p, { k: k, u: u, pre: "f-", foto: op.foto, edades: op.edades, rejilla: true }) + "</g>");
    y += H + 8;
    // Barra de escala.
    var largo = [0.5, 1, 2, 5, 10].filter(function (v) { return v * k <= W * 0.5; }).pop() || 0.5;
    var bx = izq, bL = largo * k;
    partes.push("<rect x='" + f(bx) + "' y='" + f(y) + "' width='" + f(bL / 2) + "' height='1.4' fill='" + TINTA + "'/><rect x='" + f(bx + bL / 2) + "' y='" + f(y) + "' width='" + f(bL / 2) + "' height='1.4' fill='#fff' stroke='" + TINTA + "' stroke-width='.25'/>");
    partes.push("<rect x='" + f(bx) + "' y='" + f(y) + "' width='" + f(bL) + "' height='1.4' fill='none' stroke='" + TINTA + "' stroke-width='.25'/>");
    partes.push(texto(bx, y + 4.8, "0", 2.6, "fill='" + TINTA + "' text-anchor='middle'") + texto(bx + bL, y + 4.8, num2(largo) + " m", 2.6, "fill='" + TINTA + "' text-anchor='middle'"));
    y += 10;
    // Leyenda.
    var ley = leyenda(p, op), colW = 70, cols = Math.max(1, Math.floor((Math.max(W, 180)) / colW)), filas = Math.ceil(ley.length / cols);
    partes.push(texto(izq, y + 3.4, "Leyenda", 3.4, "font-weight='700' fill='" + TINTA + "'"));
    y += 6;
    ley.forEach(function (it, i) {
      var c = Math.floor(i / filas), r = i % filas, lx = izq + c * colW, ly = y + r * 6.2;
      partes.push("<g transform='translate(" + f(lx) + " " + f(ly) + ")'>" + it.svg + "</g>" + texto(lx + 12, ly + 3.4, it.texto, 2.8, "fill='" + TINTA + "'"));
    });
    y += filas * 6.2 + 2;
    var nota = "Muestras: edades calendario en años AP (antes de 1950), rangos 2σ. Calidad de la evidencia de eventos: escala 0–5 de Scharer et al. (2014).";
    partes.push(texto(izq, y + 3, nota, 2.4, "fill='#666'"));
    y += 6;
    var ancho = Math.max(izq + W + m, izq + Math.min(cols, ley.length || 1) * colW + m, 190), alto = y + m - 4;
    var defs = "<defs>" + patrones(u, "f-") + "</defs>";
    return "<svg xmlns='http://www.w3.org/2000/svg' xmlns:xlink='http://www.w3.org/1999/xlink' width='" + f(ancho) + "mm' height='" + f(alto) + "mm' viewBox='0 0 " + f(ancho) + " " + f(alto) + "' font-family='Helvetica, Arial, sans-serif'>" +
      defs + "<rect width='100%' height='100%' fill='#fff'/>" + partes.join("") + "</svg>";
  }

  // Elementos de la leyenda que aparecen en el log.
  function leyenda(p, op) {
    p = Object.assign({}, p, { elementos: L.ubicados(p) });
    var u = 0.25, items = [], usadas = {}, k = 1;
    p.elementos.forEach(function (e) { if (e.tipo === "unidad") usadas[e.unidad] = true; });
    p.unidades.forEach(function (un) {
      if (!usadas[un.id]) return;
      var lit = L.buscar(L.LITOLOGIAS, un.litologia), tipo = L.buscar(L.TIPOS_UNIDAD, un.tipo);
      var sw = "<rect width='10' height='5' fill='" + un.color + "' fill-opacity='.9'/>" + (un.litologia !== "otra" ? "<rect width='10' height='5' fill='url(#f-pt-" + un.litologia + ")'/>" : "") + "<rect width='10' height='5' fill='none' stroke='" + TINTA + "' stroke-width='.2'/>";
      var tn = tipo.nombre.toLowerCase(), conTipo = un.tipo !== "deposito" && (un.nombre || "").toLowerCase().indexOf(tn.split(" ")[0]) < 0;
      var t = un.codigo + (un.nombre ? " " + un.nombre : "") + (conTipo ? " (" + tn + ")" : "") + (un.munsell ? ", " + un.munsell : "");
      items.push({ svg: sw, texto: t.length > 46 ? t.slice(0, 45) + "…" : t });
      void lit;
    });
    var hay = function (tipo, prueba) { return p.elementos.some(function (e) { return e.tipo === tipo && (!prueba || prueba(e)); }); };
    var lineaL = function (color, ancho, da) { return "<path d='M0 2.5H10' stroke='" + color + "' stroke-width='" + f(ancho * u) + "' stroke-linecap='round'" + (da ? " stroke-dasharray='" + da + "'" : "") + "/>"; };
    L.CERTEZAS.forEach(function (c) {
      if (hay("contacto", function (e) { return e.certeza === c.id; })) items.push({ svg: lineaL(TINTA, 1.1, trazos(c.id, u)), texto: "Contacto, ubicación " + c.nombre.toLowerCase() });
    });
    L.CERTEZAS.forEach(function (c) {
      if (hay("falla", function (e) { return e.certeza === c.id; })) items.push({ svg: lineaL(FALLA, 2.4, trazos(c.id, u)), texto: "Falla, ubicación " + c.nombre.toLowerCase() });
    });
    if (hay("falla", function (e) { return e.terminacion; })) items.push({ svg: lineaL(FALLA, 2.4) + "<path d='M10 1V4' stroke='" + FALLA + "' stroke-width='.6'/>", texto: "Terminación superior de falla" });
    L.eventosOrdenados(p).forEach(function (e, i) {
      if (hay("horizonte", function (h) { return h.evento === e.id; })) items.push({ svg: lineaL(COLORES_EVENTO[i % COLORES_EVENTO.length], 1.8), texto: "Horizonte del evento E" + (i + 1) });
    });
    L.METODOS.forEach(function (mt) {
      if (hay("muestra", function (e) { return e.metodo === mt.id; })) items.push({ svg: simboloMuestra({ metodo: mt.id }, 5, 2.5, u), texto: "Muestra: " + mt.nombre.charAt(0).toLowerCase() + mt.nombre.slice(1) });
    });
    if (hay("muestra", function (e) { return e.excluir; })) items.push({ svg: simboloMuestra({ metodo: "14C", excluir: true }, 5, 2.5, u), texto: "Muestra excluida del cálculo" });
    if (hay("separacion")) items.push({ svg: "<path d='M2 0V5H8' fill='none' stroke='#1d5fa8' stroke-width='.2' stroke-dasharray='.5 .4'/>", texto: "Separación vertical medida (S)" });
    if (hay("contacto", function (e) { return e.dudosa; }) || hay("falla", function (e) { return e.dudosa; }) || hay("horizonte", function (e) { return e.dudosa; }))
      items.push({ svg: texto(3, 4.2, "?", 4.5, "font-weight='700' fill='" + TINTA + "'"), texto: "Identidad dudosa" });
    void k; void op;
    return items;
  }

  // ---------------------------------------------------------------- corte esquemático
  // Las unidades en orden, la falla hasta la unidad más joven que rompe cada evento y las muestras en su unidad.
  // No está a escala: los espesores son iguales y el salto solo cuenta cuántos eventos cortan cada unidad.
  // op: { w, h, u (tamaño del texto y los símbolos), pre, marcada (id de la unidad resaltada), tocable, muestra (id resaltada), eventos: false para ocultarlos }
  function corte(p, op) {
    var W = op.w || 360, H = op.h || 300, u = op.u || 1.5, pre = op.pre || "c-", n = p.unidades.length, out = [], cod = L.codigosEventos(p);
    var cielo = op.cielo == null ? H * 0.12 : op.cielo;
    if (!n) return "";
    var evs = L.eventosOrdenados(p).filter(function (e) { return L.indiceUnidad(p, e.unidadInferior) >= 0; });
    var veces = p.unidades.map(function (x) { return evs.length ? L.eventosQueAfectan(p, x.id) : 0; });
    var signo = p.tipoFalla === "R" ? -1 : p.tipoFalla === "SS" ? 0 : 1, total = veces[n - 1] || 0;
    var h0 = (H - cielo) / n, salto = Math.min(H * 0.075, h0 * 0.62 / Math.max(1, evs.length ? Math.max.apply(null, veces.map(function (v, i) { return v - (i ? veces[i - 1] : 0); })) : 1), H * 0.3 / Math.max(1, total));
    // Con falla inversa el bloque derecho sube: el corte baja un poco para que quepa.
    var y = []; for (var i = 0; i <= n; i++) y.push(cielo + i * h0);
    var d = function (i) { return i < n ? signo * salto * veces[i] : signo * salto * total; };
    var yd = y.map(function (v, i) { return i === n ? Math.max(H, v + d(i)) + 40 : v + d(i); });
    var yi = y.slice(); yi[n] = H + 40;
    var xf = function (v) { return W * 0.44 + (v - H * 0.5) * 0.36; };
    var pol = function (a, x) { return a.map(function (q) { return f(q[0]) + "," + f(q[1]); }).join(" "); };
    p.unidades.forEach(function (un, i) {
      var iz = pol([[-10, yi[i]], [xf(yi[i]), yi[i]], [xf(yi[i + 1]), yi[i + 1]], [-10, yi[i + 1]]]);
      var de = pol([[xf(yd[i]), yd[i]], [W + 10, yd[i]], [W + 10, yd[i + 1]], [xf(yd[i + 1]), yd[i + 1]]]);
      var forma = function (rel, extra) { return "<polygon points='" + iz + "' fill='" + rel + "' " + (extra || "") + "/><polygon points='" + de + "' fill='" + rel + "' " + (extra || "") + "/>"; };
      out.push("<g" + (op.tocable ? " data-capa='" + esc(un.id) + "' class='capa'" : "") + ">" + forma(un.color, "stroke='" + un.color + "' stroke-width='.6'") +
        (un.litologia !== "otra" ? forma("url(#" + pre + "pt-" + un.litologia + ")") : "") + "</g>");
    });
    // Contactos y unidad resaltada.
    p.unidades.forEach(function (un, i) {
      out.push("<path d='M-10 " + f(yi[i]) + "H" + f(xf(yi[i])) + "M" + f(xf(yd[i])) + " " + f(yd[i]) + "H" + f(W + 10) + "' fill='none' stroke='" + TINTA + "' stroke-width='" + f(0.9 * u) + "' pointer-events='none'/>");
      if (un.id === op.marcada) out.push("<g fill='none' stroke='#fff' stroke-width='" + f(3 * u) + "' stroke-linejoin='round' pointer-events='none'><polygon points='" + pol([[4, yi[i] + 3], [xf(yi[i]) - 4, yi[i] + 3], [xf(Math.min(H, yi[i + 1])) - 4, Math.min(H, yi[i + 1]) - 3], [4, Math.min(H, yi[i + 1]) - 3]]) + "'/><polygon points='" + pol([[xf(yd[i]) + 5, yd[i] + 3], [W - 4, yd[i] + 3], [W - 4, Math.min(H, yd[i + 1]) - 3], [xf(Math.min(H, yd[i + 1])) + 5, Math.min(H, yd[i + 1]) - 3]]) + "'/></g>");
    });
    if (evs.length) {
      var k = L.indiceUnidad(p, evs[0].unidadInferior), alto = Math.min(yi[k], yd[k]);
      out.push("<path d='M" + f(xf(alto)) + " " + f(alto) + "L" + f(xf(H + 20)) + " " + f(H + 20) + "' stroke='" + FALLA + "' stroke-width='" + f(3.2 * u) + "' stroke-linecap='round' fill='none' pointer-events='none'/>");
      if (op.eventos !== false) evs.forEach(function (e) {
        var i = L.indiceUnidad(p, e.unidadInferior), c = colorEvento(p, e.id), mismos = evs.filter(function (z) { return z.unidadInferior === e.unidadInferior; }).indexOf(e);
        out.push("<path d='M0 " + f(yi[i]) + "H" + f(xf(yi[i])) + "M" + f(xf(yd[i])) + " " + f(yd[i]) + "H" + f(W) + "' fill='none' stroke='" + c + "' stroke-width='" + f(2.6 * u) + "' pointer-events='none'/>" +
          "<g transform='translate(" + f(8 * u + mismos * 22 * u) + " " + f(yi[i]) + ")' pointer-events='none'><rect x='" + f(-2 * u) + "' y='" + f(-7 * u) + "' width='" + f(19 * u) + "' height='" + f(14 * u) + "' rx='" + f(7 * u) + "' fill='" + c + "' stroke='#fff' stroke-width='" + f(1.2 * u) + "'/><text x='" + f(7.5 * u) + "' y='" + f(3.6 * u) + "' font-size='" + f(10 * u) + "' font-weight='700' fill='#fff' text-anchor='middle'>" + cod[e.id] + "</text></g>");
      });
    }
    // Con muchas capas finas se rotulan las que caben sin encimarse; la resaltada, siempre.
    var ultimo = -1e9, im = p.unidades.map(function (x) { return x.id; }).indexOf(op.marcada), fija = im < 0 ? null : (yd[im] + Math.min(H, yd[im + 1])) / 2;
    function cabe(yc, un) {
      if (un.id !== op.marcada && (yc - ultimo < 12.5 * u || (fija != null && Math.abs(yc - fija) < 12.5 * u))) return false;
      ultimo = yc; return true;
    }
    // Código de cada unidad a la derecha y muestras en el bloque izquierdo.
    p.unidades.forEach(function (un, i) {
      var arr = yd[i], ab = Math.min(H, yd[i + 1]);
      // Si el bloque hundido la deja fuera del corte, el código va en el otro lado.
      if (ab - arr <= 9 * u) { var b2 = Math.min(H, yi[i + 1]); if (b2 - yi[i] > 9 * u) out.push(texto(xf((yi[i] + b2) / 2) - 9 * u, (yi[i] + b2) / 2 + 4 * u, un.codigo, 12 * u, "fill='" + TINTA + "' font-weight='700' text-anchor='end' " + halo(u * 1.3) + " pointer-events='none'")); }
      else if (cabe((arr + ab) / 2, un)) out.push(texto(W - 7 * u, (arr + ab) / 2 + 4 * u, un.codigo, 12 * u, "fill='" + TINTA + "' font-weight='700' text-anchor='end' " + halo(u * 1.3) + " pointer-events='none'"));
      var ms = p.elementos.filter(function (m) { return m.tipo === "muestra" && m.unidad === un.id; }), ym = (yi[i] + Math.min(H, yi[i + 1])) / 2 + (evs.some(function (e) { return e.unidadInferior === un.id; }) && op.eventos !== false ? 3 * u : 0);
      var x0 = 34 * u, sitio = Math.max(20, (xf(ym) - x0 - 8 * u) / Math.max(1, ms.length));
      ms.forEach(function (m, j) {
        var x = x0 + j * sitio;
        if (m.id === op.muestra) out.push("<circle cx='" + f(x) + "' cy='" + f(ym) + "' r='" + f(8 * u) + "' fill='#fff' pointer-events='none'/>");
        out.push("<g pointer-events='none'>" + simboloMuestra(m, x, ym, u * 1.5) + (sitio > 34 * u || ms.length === 1 ? texto(x + 9 * u, ym + 3.6 * u, m.codigo, 10 * u, "fill='" + TINTA + "' font-weight='600' " + halo(u * 1.2)) : "") + "</g>");
      });
    });
    return "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 " + W + " " + H + "' preserveAspectRatio='" + (op.encaje || "xMidYMid slice") + "' role='img' aria-label='Corte esquemático: " + n + (n === 1 ? " capa" : " capas") + ", " + evs.length + (evs.length === 1 ? " sismo" : " sismos") + "'><defs>" + patrones(u, pre) + "</defs>" + out.join("") + "</svg>";
  }

  return { corte: corte, contenido: contenido, figura: figura, leyenda: leyenda, patrones: patrones, esc: esc, COLORES_EVENTO: COLORES_EVENTO, colorEvento: colorEvento };
});
