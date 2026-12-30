/*
 * Log de trinchera: interfaz. Dibujo táctil sobre una rejilla en metros,
 * paneles de unidades, eventos y muestras, exportación y enlace a la calculadora.
 */
(function () {
  "use strict";
  var L = window.Log, D = window.Dibujo, A = window.Almacen;
  var VERSION_JS = new URL(document.currentScript.src).search; // «?v=huella», también para js/secuencia.js
  var K = 100; // unidades SVG por metro en pantalla
  var $ = function (id) { return document.getElementById(id); };
  var svg = $("lienzo"), gCont = $("g-contenido"), gTemp = $("g-temporal"), cont = $("lienzo-cont");

  var E = {
    p: null, vista: { cx: 5, cz: 1.5, s: 80 }, herramienta: "mover", trazo: [], sel: null, panel: "",
    op: { certeza: "exacta", unidad: "", evento: "", metodo: "14C", manoAlzada: false, rejilla: true },
    deshacer: [], rehacer: [], fotoURL: null, fotoBlob: null, calib: null, hover: null
  };

  // ------------------------------------------------------------ utilidades
  function esc(s) { return D.esc(s); }
  function ap(x) { return L.cifra(x).replace(".", ","); }
  function n2(x, d) { if (d == null && x && Math.abs(x) < 0.005) return L.cifra(L.metros(x)).replace(".", ","); return x == null || !isFinite(x) ? "—" : (Math.round(x * Math.pow(10, d || 2)) / Math.pow(10, d || 2)).toLocaleString("es", { maximumFractionDigits: d == null ? 2 : d }); }
  var temporizadorToast = null;
  function toast(t, ms) {
    var el = $("toast"); el.textContent = t; el.classList.remove("oculto");
    clearTimeout(temporizadorToast); temporizadorToast = setTimeout(function () { el.classList.add("oculto"); }, ms || 2600);
  }
  var temporizadorAviso = null;
  function avisoLienzo(t) {
    var el = $("aviso-lienzo");
    if (!t) { el.classList.add("oculto"); return; }
    el.textContent = t; el.classList.remove("oculto");
    clearTimeout(temporizadorAviso);
  }
  function unidadPorId(id) { return E.p.unidades.filter(function (u) { return u.id === id; })[0] || null; }
  function eventoPorId(id) { return E.p.eventos.filter(function (e) { return e.id === id; })[0] || null; }
  function elementoPorId(id) { return E.p.elementos.filter(function (e) { return e.id === id; })[0] || null; }
  function opciones(lista, valor, vacio) {
    return (vacio != null ? "<option value=''>" + esc(vacio) + "</option>" : "") + lista.map(function (o) {
      return "<option value='" + esc(o.id) + "'" + (o.id === valor ? " selected" : "") + ">" + esc(o.nombre) + "</option>";
    }).join("");
  }
  function opcionesUnidades(valor, vacio) {
    return opciones(E.p.unidades.map(function (u) { return { id: u.id, nombre: u.codigo + (u.nombre ? " " + u.nombre : "") }; }), valor, vacio);
  }
  function opcionesEventos(valor, vacio) {
    var cod = L.codigosEventos(E.p);
    return opciones(L.eventosOrdenados(E.p).map(function (e) { var u = unidadPorId(e.unidadInferior); return { id: e.id, nombre: cod[e.id] + (u ? ", rompe hasta " + u.codigo : "") }; }), valor, vacio);
  }

  // ------------------------------------------------------------ deshacer y guardado
  function instantanea() { return JSON.stringify(E.p); }
  function confirmar(antes) {
    if (antes === instantanea()) return;
    E.deshacer.push(antes); if (E.deshacer.length > 80) E.deshacer.shift();
    E.rehacer = []; botonesDeshacer();
  }
  function botonesDeshacer() { $("b-deshacer").disabled = !E.deshacer.length; $("b-rehacer").disabled = !E.rehacer.length; }
  function restaurar(json) {
    E.p = L.normalizar(JSON.parse(json)); cargarFotoURL();
    if (E.sel && !elementoPorId(E.sel)) E.sel = null;
    tras({ panel: true });
  }
  $("b-deshacer").addEventListener("click", function () {
    if (!E.deshacer.length) return;
    E.rehacer.push(instantanea()); restaurar(E.deshacer.pop()); botonesDeshacer();
  });
  $("b-rehacer").addEventListener("click", function () {
    if (!E.rehacer.length) return;
    E.deshacer.push(instantanea()); restaurar(E.rehacer.pop()); botonesDeshacer();
  });
  var tGuardar = null, sesion = null;
  function guardarLuego() { clearTimeout(tGuardar); tGuardar = setTimeout(guardar, 500); }
  function guardar() {
    clearTimeout(tGuardar);
    if (!E.p) return Promise.resolve(false);
    var s = sesion;
    // Un guardado tardío nunca sustituye el estado de la siguiente trinchera.
    s.cola = s.cola.then(function () {
      if (s !== sesion) return false;
      var contenido = instantanea();
      if (contenido === s.guardado) return true;
      var copia = JSON.parse(contenido);
      copia.modificado = new Date().toISOString();
      copia.revision = L.nuevoId("r");
      var foto = copia.foto && s.fotos.get(copia.foto.clave);
      return A.guardarProyecto(copia, s.revision, foto).then(function () {
        if (s !== sesion) return false;
        s.revision = copia.revision;
        s.guardado = contenido;
        try { localStorage.setItem("lt-ultimo", copia.id); } catch (e) { /* nada */ }
        if (contenido !== instantanea()) return false;
        var h = new Date();
        $("t-estado").textContent = (A.esPersistente() ? "Guardado en este equipo, " : "Sin guardado permanente (modo privado), ") + h.toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" }) + (L.respaldoPendiente(E.p) ? ", sin copia" : "");
        return true;
      });
    }).catch(function (err) {
      if (s === sesion) {
        var aviso = "No se pudo guardar. " + (err && err.message || err) + " Exporta el JSON antes de cerrar.";
        $("t-estado").textContent = aviso; toast(aviso, 10000);
      }
      return false;
    });
    return s.cola;
  }
  function cambiarMetodo(m, metodo) {
    if (m.metodo === metodo) return;
    if ([m.edad, m.sigma, m.calMin, m.calMax].some(function (v) { return v !== ""; })) {
      m.edad = m.sigma = m.calMin = m.calMax = "";
      toast("El método cambió. Escribe las edades del nuevo método o usa Deshacer para recuperar las anteriores.", 6500);
    }
    m.metodo = metodo;
  }
  // Después de un cambio en el proyecto.
  function tras(o) {
    o = o || {};
    redibujar(); guardarLuego(); cabecera();
    if (o.panel && E.panel) renderPanel();
    document.dispatchEvent(new CustomEvent("cambio"));
  }
  function ponerTitulo() { $("t-nombre").textContent = document.body.dataset.vista === "inicio" ? "Log de trinchera" : E.p.falla || E.p.nombre || "Log de trinchera"; }
  function cabecera() {
    ponerTitulo();
    $("n-unidades").textContent = E.p.unidades.length ? E.p.unidades.length : "";
    $("n-eventos").textContent = E.p.eventos.length ? E.p.eventos.length : "";
    var nm = E.p.elementos.filter(function (e) { return e.tipo === "muestra"; }).length;
    $("n-muestras").textContent = nm ? nm : "";
  }

  // ------------------------------------------------------------ vista
  function tam() { var r = cont.getBoundingClientRect(); return { w: Math.max(1, r.width), h: Math.max(1, r.height) }; }
  function aplicarVista() {
    var t = tam(), sc = E.vista.s / K;
    var w = t.w / sc, h = t.h / sc;
    svg.setAttribute("viewBox", [E.vista.cx * K - w / 2, -E.vista.cz * K - h / 2, w, h].map(function (x) { return +x.toFixed(3); }).join(" "));
  }
  function upx() { return K / E.vista.s; }
  function encuadrar() {
    var g = E.p.rejilla, t = tam(), bajo = t.h < 300, margen = bajo ? 20 : 46, pie = bajo ? 0 : 60;
    var sx = (t.w - 2 * margen) / (g.x1 - g.x0), sz = (t.h - 2 * margen - pie) / (g.z1 - g.z0);
    E.vista.s = Math.max(5, Math.min(2000, Math.min(sx, sz)));
    E.vista.cx = (g.x0 + g.x1) / 2; E.vista.cz = (g.z0 + g.z1) / 2 - pie / 2 / E.vista.s;
    E.auto = true; E.sinEncuadre = t.w < 10; // el lienzo estaba oculto: se encuadra al abrirlo
    aplicarVista(); redibujar();
  }
  function zoomEn(factor, sx, sy) {
    var t = tam(); if (sx == null) { sx = t.w / 2; sy = t.h / 2; }
    E.auto = false;
    var s0 = E.vista.s, s1 = Math.max(5, Math.min(4000, s0 * factor));
    var wx = E.vista.cx + (sx - t.w / 2) / s0, wz = E.vista.cz - (sy - t.h / 2) / s0;
    E.vista.s = s1; E.vista.cx = wx - (sx - t.w / 2) / s1; E.vista.cz = wz + (sy - t.h / 2) / s1;
    aplicarVista(); redibujarLuego();
  }
  $("b-acercar").addEventListener("click", function () { zoomEn(1.4); });
  $("b-alejar").addEventListener("click", function () { zoomEn(1 / 1.4); });
  $("b-encuadrar").addEventListener("click", encuadrar);
  window.addEventListener("resize", function () { if (E.p && document.body.dataset.vista === "detalle" && E.auto) encuadrar(); else { aplicarVista(); redibujarLuego(); } });

  // ------------------------------------------------------------ dibujo
  var rafDibujo = null;
  function redibujarLuego() { if (!rafDibujo) rafDibujo = requestAnimationFrame(function () { rafDibujo = null; redibujar(); }); }
  function redibujar() {
    if (!E.p) return;
    gCont.innerHTML = D.contenido(E.p, {
      k: K, u: upx(), pre: "v-", foto: E.fotoURL ? { href: E.fotoURL } : null,
      seleccion: E.sel, manijas: E.herramienta === "mover", edades: false
    });
    dibujarTemporal();
  }
  function dibujarTemporal() {
    var u = upx(), h = [];
    var pts = E.trazo.slice();
    if (E.hover && pts.length && !E.op.manoAlzada) pts.push(E.hover);
    if (pts.length) {
      var d = pts.map(function (q, i) { return (i ? "L" : "M") + (q[0] * K).toFixed(2) + " " + (-q[1] * K).toFixed(2); }).join("");
      if (E.herramienta === "unidad" && pts.length > 2) d += "Z";
      var col = E.herramienta === "falla" ? "#b3261e" : E.herramienta === "horizonte" ? (E.op.evento ? D.colorEvento(E.p, E.op.evento) : "#d1495b") : E.herramienta === "separacion" ? "#1d5fa8" : "#0a6fd6";
      if (E.herramienta === "unidad") h.push("<path d='" + d + "' fill='" + ((unidadPorId(E.op.unidad) || {}).color || "#0a6fd6") + "' fill-opacity='.35' stroke='none'/>");
      h.push("<path d='" + d + "' fill='none' stroke='" + col + "' stroke-width='" + (2.2 * u).toFixed(2) + "' stroke-linecap='round' stroke-linejoin='round'/>");
      E.trazo.forEach(function (q, i) {
        h.push("<circle cx='" + (q[0] * K).toFixed(2) + "' cy='" + (-q[1] * K).toFixed(2) + "' r='" + ((i === 0 ? 5 : 3.5) * u).toFixed(2) + "' fill='#fff' stroke='" + col + "' stroke-width='" + (1.5 * u).toFixed(2) + "'/>");
      });
    }
    if (E.iman) h.push("<circle cx='" + (E.iman[0] * K).toFixed(2) + "' cy='" + (-E.iman[1] * K).toFixed(2) + "' r='" + (8 * u).toFixed(2) + "' fill='none' stroke='#0a6fd6' stroke-width='" + (1.5 * u).toFixed(2) + "' stroke-dasharray='" + (3 * u).toFixed(2) + "'/>");
    if (E.calib && E.calib.puntos) E.calib.puntos.forEach(function (c, i) {
      var q = L.aplicarSemejanza(E.p.foto.transform, c.px[0], c.px[1]);
      h.push("<circle cx='" + (q[0] * K).toFixed(2) + "' cy='" + (-q[1] * K).toFixed(2) + "' r='" + (7 * u).toFixed(2) + "' fill='none' stroke='#ff2d55' stroke-width='" + (2 * u).toFixed(2) + "'/><text x='" + (q[0] * K + 9 * u).toFixed(2) + "' y='" + (-q[1] * K - 9 * u).toFixed(2) + "' font-size='" + (13 * u).toFixed(2) + "' fill='#ff2d55' font-weight='700'>" + (i + 1) + "</text>");
    });
    gTemp.innerHTML = h.join("");
  }

  // ------------------------------------------------------------ coordenadas e imán
  function aMetros(cx, cy) {
    var pt = svg.createSVGPoint(); pt.x = cx; pt.y = cy;
    var q = pt.matrixTransform(svg.getScreenCTM().inverse());
    return [q.x / K, -q.y / K];
  }
  function iman(p, excluir) {
    var tol = 14 / E.vista.s;
    var ubicados = L.ubicados(E.p);
    var v = L.verticeCercano(p, ubicados, tol, excluir);
    if (v) return v;
    if (E.trazo.length >= 3 && E.herramienta === "unidad" && L.dist(p, E.trazo[0]) <= tol) return E.trazo[0].slice();
    var l = L.puntoSobreLinea(p, ubicados, tol * 0.8, excluir);
    if (l) return l;
    var g = E.p.rejilla;
    if (E.op.rejilla) { var r = L.ajustarRejilla(p, g, tol * 0.8); if (r) return r; }
    // Los bordes de la rejilla también atraen (paredes laterales y fondo).
    var b = p.slice(), ok = false;
    [["x0", 0], ["x1", 0], ["z0", 1], ["z1", 1]].forEach(function (c) { if (Math.abs(p[c[1]] - g[c[0]]) <= tol * 0.8) { b[c[1]] = g[c[0]]; ok = true; } });
    return ok ? b : null;
  }
  function coords(p) { $("coords").textContent = "x " + n2(p[0]) + " m · z " + n2(p[1]) + " m"; }

  // ------------------------------------------------------------ gestos
  var punteros = new Map(), gesto = null;
  function centroYDist() {
    var v = Array.from(punteros.values());
    return { x: (v[0].x + v[1].x) / 2, y: (v[0].y + v[1].y) / 2, d: Math.hypot(v[0].x - v[1].x, v[0].y - v[1].y) || 1 };
  }
  function relativo(ev) { var r = cont.getBoundingClientRect(); return { x: ev.clientX - r.left, y: ev.clientY - r.top }; }

  svg.addEventListener("pointerdown", function (ev) {
    if (ev.button > 0) return;
    svg.setPointerCapture(ev.pointerId);
    punteros.set(ev.pointerId, relativo(ev));
    if (punteros.size === 2) {
      if (gesto && gesto.tipo === "trazo") E.trazo = gesto.base;
      if (gesto && gesto.tipo === "vertice") { restaurar(gesto.antes); }
      var c = centroYDist(), t = tam();
      gesto = { tipo: "pinza", d0: c.d, s0: E.vista.s, wx: E.vista.cx + (c.x - t.w / 2) / E.vista.s, wz: E.vista.cz - (c.y - t.h / 2) / E.vista.s };
      E.iman = null; dibujarTemporal();
      return;
    }
    if (punteros.size > 2) return;
    var r = relativo(ev), p = aMetros(ev.clientX, ev.clientY);
    var manija = ev.target && ev.target.classList && ev.target.classList.contains("manija");
    if (E.herramienta === "mover" && manija && E.sel) {
      gesto = { tipo: "vertice", i: +ev.target.getAttribute("data-v"), antes: instantanea() };
    } else if (E.op.manoAlzada && ["contacto", "falla", "horizonte", "unidad"].indexOf(E.herramienta) >= 0 && !E.calib) {
      var q = iman(p) || p;
      gesto = { tipo: "trazo", base: E.trazo.slice(), crudo: [q], x0: r.x, y0: r.y };
      E.trazo = gesto.base.concat([q]);
    } else {
      gesto = { tipo: "toque", x0: r.x, y0: r.y, cx0: E.vista.cx, cz0: E.vista.cz, movido: false, t0: Date.now() };
    }
  });
  svg.addEventListener("pointermove", function (ev) {
    var r = relativo(ev), p = aMetros(ev.clientX, ev.clientY);
    coords(p);
    if (punteros.has(ev.pointerId)) punteros.set(ev.pointerId, r);
    if (!gesto) {
      // Ratón sin pulsar: línea elástica hasta el cursor y aviso del imán.
      if (ev.pointerType === "mouse" && E.trazo.length && !E.op.manoAlzada) { var m = iman(p); E.iman = m; E.hover = m || p; dibujarTemporal(); }
      else if (ev.pointerType === "mouse" && ["contacto", "falla", "horizonte", "unidad", "separacion", "muestra"].indexOf(E.herramienta) >= 0) { E.iman = iman(p); dibujarTemporal(); }
      return;
    }
    if (gesto.tipo === "pinza" && punteros.size >= 2) {
      var c = centroYDist(), t = tam();
      var s = Math.max(5, Math.min(4000, gesto.s0 * c.d / gesto.d0));
      E.auto = false; E.vista.s = s; E.vista.cx = gesto.wx - (c.x - t.w / 2) / s; E.vista.cz = gesto.wz + (c.y - t.h / 2) / s;
      aplicarVista(); redibujarLuego();
    } else if (gesto.tipo === "toque") {
      var dx = r.x - gesto.x0, dy = r.y - gesto.y0;
      if (!gesto.movido && Math.hypot(dx, dy) > 7) gesto.movido = true;
      if (gesto.movido) { E.auto = false; E.vista.cx = gesto.cx0 - dx / E.vista.s; E.vista.cz = gesto.cz0 + dy / E.vista.s; aplicarVista(); }
    } else if (gesto.tipo === "vertice") {
      var el = elementoPorId(E.sel); if (!el) return;
      var q = iman(p, el.id) || p; E.iman = q === p ? null : q;
      el.puntos[gesto.i] = [q[0], q[1]]; redibujarLuego();
    } else if (gesto.tipo === "trazo") {
      var ult = gesto.crudo[gesto.crudo.length - 1];
      if (L.dist(ult, p) * E.vista.s > 2) { gesto.crudo.push(p); E.trazo = gesto.base.concat(gesto.crudo); dibujarTemporal(); }
    }
  });
  function finGesto(ev) {
    if (!punteros.has(ev.pointerId)) return;
    punteros.delete(ev.pointerId);
    if (!gesto) return;
    if (gesto.tipo === "pinza") {
      if (punteros.size === 0) { gesto = null; redibujar(); }
      return;
    }
    if (punteros.size > 0) return;
    var g = gesto; gesto = null;
    if (ev.type === "pointercancel") { if (g.tipo === "trazo") E.trazo = g.base; if (g.tipo === "vertice") restaurar(g.antes); dibujarTemporal(); return; }
    var p = aMetros(ev.clientX, ev.clientY);
    if (g.tipo === "toque" && !g.movido) toque(p);
    else if (g.tipo === "toque") redibujar();
    else if (g.tipo === "vertice") { E.iman = null; confirmar(g.antes); tras(); if (E.panel === "elemento") renderPanel(); }
    else if (g.tipo === "trazo") {
      var q = iman(p); if (q) g.crudo.push(q);
      var simp = L.simplificar(g.crudo, 1.5 / E.vista.s);
      E.trazo = g.base.concat(simp);
      if (E.trazo.length >= (E.herramienta === "unidad" ? 3 : 2)) terminarTrazo();
      else { E.trazo = g.base; dibujarTemporal(); }
    }
  }
  svg.addEventListener("pointerup", finGesto);
  svg.addEventListener("pointercancel", finGesto);
  svg.addEventListener("pointerleave", function (ev) { if (ev.pointerType === "mouse" && !gesto) { E.hover = null; E.iman = null; dibujarTemporal(); } });
  svg.addEventListener("wheel", function (ev) {
    ev.preventDefault();
    var r = relativo(ev);
    if (ev.ctrlKey || Math.abs(ev.deltaY) > Math.abs(ev.deltaX)) zoomEn(Math.exp(-ev.deltaY * (ev.ctrlKey ? 0.01 : 0.0015)), r.x, r.y);
  }, { passive: false });
  // Safari: evita el zoom de la página con dos dedos sobre el lienzo.
  ["gesturestart", "gesturechange"].forEach(function (t) { cont.addEventListener(t, function (e) { e.preventDefault(); }); });

  // ------------------------------------------------------------ herramientas
  var NOMBRES_H = { mover: "Elegir", contacto: "Contacto", falla: "Falla", horizonte: "Horizonte de evento", unidad: "Unidad", muestra: "Muestra", separacion: "Separación", texto: "Texto" };
  var AYUDA_H = {
    mover: "Toca un elemento para editarlo. Arrastra para moverte; pellizca para acercar.",
    contacto: "Toca para poner vértices. Terminar cierra la línea.",
    falla: "Toca para poner vértices de la falla, de abajo hacia arriba.",
    horizonte: "Marca la superficie del terreno en el momento del evento.",
    unidad: "Rodea la unidad tocando sus vértices; toca el primero para cerrarla.",
    muestra: "Toca donde tomaste la muestra.",
    separacion: "Toca el marcador en el bloque levantado y luego el mismo marcador en el hundido.",
    texto: "Toca donde quieres la nota."
  };
  function elegirHerramienta(h) {
    if (E.trazo.length && h !== E.herramienta) { E.trazo = []; }
    E.herramienta = h; E.calib = null; E.hover = null; E.iman = null; E.ubicar = null;
    document.querySelectorAll(".herr").forEach(function (b) { b.classList.toggle("activa", b.getAttribute("data-h") === h); });
    if (h !== "mover" && E.panel === "elemento") cerrarPanel();
    if (h !== "mover") { E.sel = null; if (E.panel && window.innerWidth < 900) cerrarPanel(); }
    if ((h === "unidad" || h === "separacion") && !unidadPorId(E.op.unidad)) E.op.unidad = E.p.unidades.length ? E.p.unidades[0].id : "";
    if (h === "horizonte" && !eventoPorId(E.op.evento)) E.op.evento = E.p.eventos.length ? L.eventosOrdenados(E.p)[0].id : "";
    contexto(); redibujar();
    avisoLienzo(AYUDA_H[h]); clearTimeout(temporizadorAviso); temporizadorAviso = setTimeout(function () { avisoLienzo(""); }, 3500);
  }
  $("herramientas").addEventListener("click", function (ev) {
    var b = ev.target.closest(".herr"); if (b) elegirHerramienta(b.getAttribute("data-h"));
  });

  function contexto() {
    var c = $("contexto"), h = E.herramienta, html = [];
    if (E.calib) {
      html.push("<span class='nota' style='margin:0'>" + (E.calib.paso === "tocar" ? "Toca el punto " + (E.calib.puntos.length + 1) + " de 2 en la foto (un clavo o cruce de la rejilla)." : "Coordenadas reales del punto " + E.calib.puntos.length + ":") + "</span>");
      if (E.calib.paso === "coords") {
        var ult = E.calib.puntos[E.calib.puntos.length - 1];
        html.push("<input class='entrada' id='c-x' inputmode='decimal' style='width:80px' value='" + n2(ult.q[0]).replace(",", ".") + "' aria-label='x (m)'><input class='entrada' id='c-z' inputmode='decimal' style='width:80px' value='" + n2(ult.q[1]).replace(",", ".") + "' aria-label='z (m)'><button class='boton primario' id='c-ok' type='button'>Listo</button>");
      }
      html.push("<span class='sep'></span><button class='boton' id='c-cancelar' type='button'>Cancelar</button>");
    } else if (h === "mover") {
      c.hidden = true; c.innerHTML = ""; return;
    } else {
      if (h === "contacto" || h === "falla" || h === "horizonte") html.push("<select id='o-certeza' aria-label='Certeza'>" + opciones(L.CERTEZAS.map(function (x) { return { id: x.id, nombre: "Ubicación " + x.nombre.toLowerCase() }; }), E.op.certeza) + "</select>");
      if (h === "horizonte") html.push("<select id='o-evento' aria-label='Evento'>" + opcionesEventos(E.op.evento, E.p.eventos.length ? null : "Sin eventos") + "<option value='__nuevo'>+ Evento nuevo</option></select>");
      if (h === "unidad" || h === "separacion") html.push("<select id='o-unidad' aria-label='Unidad'>" + opcionesUnidades(E.op.unidad, E.p.unidades.length ? null : "Sin unidades") + "<option value='__nueva'>+ Unidad nueva</option></select>");
      if (h === "muestra") html.push("<select id='o-metodo' aria-label='Método'>" + opciones(L.METODOS, E.op.metodo) + "</select>");
      if (["contacto", "falla", "horizonte", "unidad"].indexOf(h) >= 0) html.push("<label class='interruptor'><input type='checkbox' id='o-mano'" + (E.op.manoAlzada ? " checked" : "") + ">A mano alzada</label>");
      html.push("<label class='interruptor'><input type='checkbox' id='o-rejilla'" + (E.op.rejilla ? " checked" : "") + ">Imán</label>");
      if (["contacto", "falla", "horizonte", "unidad", "separacion"].indexOf(h) >= 0) {
        var botones = (h === "separacion" ? "" : "<button class='boton primario' id='c-terminar' type='button'" + (E.trazo.length >= (h === "unidad" ? 3 : 2) ? "" : " disabled") + ">Terminar</button>") +
          "<button class='boton' id='c-quitar' type='button'" + (E.trazo.length ? "" : " disabled") + ">Quitar punto</button>";
        html.unshift(botones);
      }
    }
    c.innerHTML = html.join(""); c.hidden = false;
  }
  $("contexto").addEventListener("change", function (ev) {
    var t = ev.target;
    if (t.id === "o-certeza") E.op.certeza = t.value;
    if (t.id === "o-metodo") E.op.metodo = t.value;
    if (t.id === "o-mano") { E.op.manoAlzada = t.checked; }
    if (t.id === "o-rejilla") E.op.rejilla = t.checked;
    if (t.id === "o-evento") {
      if (t.value === "__nuevo") { var antes = instantanea(); var e = nuevoEvento(); confirmar(antes); E.op.evento = e.id; tras(); contexto(); toast("Evento creado. En «Los sismos» eliges la unidad que rompe."); }
      else E.op.evento = t.value;
      dibujarTemporal();
    }
    if (t.id === "o-unidad") {
      if (t.value === "__nueva") { var a2 = instantanea(); var u = nuevaUnidad(); confirmar(a2); E.op.unidad = u.id; tras(); contexto(); toast("Unidad " + u.codigo + " creada. Edítala en «Las capas»."); }
      else E.op.unidad = t.value;
    }
  });
  $("contexto").addEventListener("click", function (ev) {
    var t = ev.target.closest("button"); if (!t) return;
    if (t.id === "c-quitar") { E.trazo.pop(); dibujarTemporal(); contexto(); }
    if (t.id === "c-terminar") terminarTrazo();
    if (t.id === "c-cancelar") { E.calib = null; contexto(); dibujarTemporal(); avisoLienzo(""); }
    if (t.id === "c-ok") calibrarPunto();
  });

  function nuevaUnidad() {
    var n = E.p.unidades.length + 1, cods = E.p.unidades.map(function (u) { return u.codigo; });
    while (cods.indexOf("U" + n) >= 0) n++;
    var lit = L.LITOLOGIAS[(n - 1) % (L.LITOLOGIAS.length - 2)];
    var u = { id: L.nuevoId("u"), codigo: "U" + n, nombre: "", litologia: lit.id, tipo: "deposito", color: lit.color, munsell: "", descripcion: "" };
    E.p.unidades.push(u);
    return u;
  }
  function nuevoEvento() {
    var e = { id: L.nuevoId("e"), unidadInferior: "", edadManual: "", nota: "", evidencias: [] };
    E.p.eventos.push(e); return e;
  }

  // Sin tocar el dibujo no se sabe dónde se tomó: queda anotada y se ubica después.
  function nuevaMuestra(unidad) {
    var cods = E.p.elementos.map(function (e) { return e.codigo; }), n = 1;
    while (cods.indexOf("M-" + n) >= 0) n++;
    var m = { id: L.nuevoId("l"), tipo: "muestra", puntos: [[E.p.rejilla.x0, E.p.rejilla.z0]], sinUbicar: true, codigo: "M-" + n, metodo: "14C", material: "", laboratorio: "", edad: "", sigma: "", calMin: "", calMax: "", unidad: unidad || "", excluir: false, nota: "" };
    E.p.elementos.push(m); return m;
  }
  function toque(p) {
    if (E.calib) { tocarCalibracion(p); return; }
    var h = E.herramienta, antes;
    if (E.ubicar) {
      var mu = elementoPorId(E.ubicar); E.ubicar = null; avisoLienzo("");
      if (mu) {
        antes = instantanea(); mu.puntos = [iman(p) || p]; delete mu.sinUbicar; confirmar(antes);
        E.sel = mu.id; tras(); abrirPanel("elemento");
      }
      return;
    }
    if (h === "mover") {
      var el = L.elementoEn(p, L.ubicados(E.p), 12 / E.vista.s);
      E.sel = el ? el.id : null;
      redibujar();
      if (el) {
        abrirPanel("elemento");
        if (window.innerWidth < 900) {
          var t = tam(), yPant = t.h / 2 - (p[1] - E.vista.cz) * E.vista.s;
          if (yPant > t.h * 0.45) { E.vista.cz -= (yPant - t.h * 0.3) / E.vista.s; aplicarVista(); redibujar(); }
        }
      } else if (E.panel === "elemento") cerrarPanel();
      return;
    }
    if (h === "muestra" || h === "texto") {
      antes = instantanea();
      var q = iman(p) || p, el2;
      if (h === "muestra") {
        var poli = E.p.elementos.filter(function (e) { return e.tipo === "unidad" && L.puntoEnPoligono(q, e.puntos); }).pop();
        var n = E.p.elementos.filter(function (e) { return e.tipo === "muestra"; }).length + 1;
        el2 = { id: L.nuevoId("l"), tipo: "muestra", puntos: [q], codigo: "M-" + n, metodo: E.op.metodo, material: "", laboratorio: "", edad: "", sigma: "", calMin: "", calMax: "", unidad: poli ? poli.unidad : "", excluir: false, nota: "" };
      } else el2 = { id: L.nuevoId("l"), tipo: "texto", puntos: [q], texto: "Nota", nota: "" };
      E.p.elementos.push(el2); confirmar(antes);
      E.sel = el2.id; tras(); elegirHerramientaSilenciosa("mover"); abrirPanel("elemento");
      return;
    }
    var q2 = iman(p) || p;
    E.trazo.push(q2);
    if (h === "unidad" && E.trazo.length > 3 && L.dist(q2, E.trazo[0]) < 1e-9) { E.trazo.pop(); terminarTrazo(); return; }
    if (h === "separacion" && E.trazo.length === 2) { terminarTrazo(); return; }
    dibujarTemporal(); contexto();
  }
  function elegirHerramientaSilenciosa(h) {
    E.herramienta = h; E.trazo = [];
    document.querySelectorAll(".herr").forEach(function (b) { b.classList.toggle("activa", b.getAttribute("data-h") === h); });
    contexto(); redibujar();
  }
  function terminarTrazo() {
    var h = E.herramienta, pts = E.trazo.slice();
    if (pts.length < (h === "unidad" ? 3 : 2)) return;
    var antes = instantanea(), el = { id: L.nuevoId("l"), tipo: h, puntos: pts, nota: "" };
    if (h === "contacto" || h === "falla" || h === "horizonte") { el.certeza = E.op.certeza; el.dudosa = false; }
    if (h === "falla") { el.nombre = ""; el.terminacion = false; }
    if (h === "horizonte") {
      if (!eventoPorId(E.op.evento)) { var ev = nuevoEvento(); E.op.evento = ev.id; toast("Creé un evento nuevo. En «Los sismos» eliges qué unidad rompe."); }
      el.evento = E.op.evento;
    }
    if (h === "unidad" || h === "separacion") {
      if (!unidadPorId(E.op.unidad)) { var u = nuevaUnidad(); E.op.unidad = u.id; toast("Creé la unidad " + u.codigo + ". Edítala en «Las capas»."); }
      el.unidad = E.op.unidad;
      if (h === "separacion") el.sigma = 0;
    }
    if (h === "unidad" && L.area(pts) < 1e-6) { toast("La unidad no tiene área."); return; }
    E.p.elementos.push(el); E.trazo = []; E.iman = null; confirmar(antes);
    if (h === "separacion") {
      var s = L.separacion(el);
      toast("Separación vertical " + n2(s.vertical) + " m. Su unidad y su error se editan al tocarla.");
    } else toast(NOMBRES_H[h] + " guardado. Sigue dibujando o toca Elegir.", 1800);
    tras(); contexto();
  }

  // ------------------------------------------------------------ foto de la pared
  function cargarFotoURL() {
    if (E.fotoURL) { URL.revokeObjectURL(E.fotoURL); E.fotoURL = null; }
    E.fotoBlob = null;
    if (!E.p.foto) return Promise.resolve();
    var clave = E.p.foto.clave, s = sesion;
    return Promise.resolve(s.fotos.get(clave) || A.leerFoto(clave)).then(function (b) {
      if (s !== sesion || !E.p.foto || E.p.foto.clave !== clave) return;
      if (b) { s.fotos.set(clave, b); E.fotoBlob = b; E.fotoURL = URL.createObjectURL(b); }
      redibujar();
    });
  }
  function procesarFoto(archivo) {
    var url = URL.createObjectURL(archivo), img = new Image(), origen = sesion;
    img.onload = function () {
      var max = 2400, w = img.naturalWidth, h = img.naturalHeight, f = Math.min(1, max / Math.max(w, h));
      var c = document.createElement("canvas"); c.width = Math.round(w * f); c.height = Math.round(h * f);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      c.toBlob(function (blob) {
        if (!blob) { toast("No pude leer la foto."); return; }
        if (origen !== sesion) return;
        var clave = L.nuevoId("foto-"), g = E.p.rejilla;
        var s = Math.min((g.x1 - g.x0) / c.width, (g.z1 - g.z0) / c.height);
        sesion.fotos.set(clave, blob);
        Promise.resolve().then(function () {
          var antes = instantanea();
          E.p.foto = { clave: clave, ancho: c.width, alto: c.height, opacidad: 0.75, visible: true, transform: { a: s, b: 0, tx: g.x0, tz: g.z1 } };
          confirmar(antes); guardarLuego();
          return cargarFotoURL();
        }).then(function () { if (origen !== sesion) return; renderPanel(); toast("Foto cargada. Calíbrala con dos puntos de la rejilla para que quede a escala."); })
          .catch(function (e) { toast("No se pudo guardar la foto: " + (e && e.message || e)); });
      }, "image/jpeg", 0.85);
    };
    img.onerror = function () { URL.revokeObjectURL(url); toast("No pude abrir esa imagen."); };
    img.src = url;
  }
  function empezarCalibracion() {
    if (!E.p.foto) return;
    E.p.foto.visible = true;
    E.calib = { paso: "tocar", puntos: [], antes: instantanea() };
    if (window.innerWidth < 900) cerrarPanel();
    elegirHerramientaSilenciosa("mover"); E.calib = E.calib || null;
    E.calib = { paso: "tocar", puntos: [], antes: instantanea() };
    contexto(); avisoLienzo("Acerca la vista y toca un clavo o cruce de cuerdas que se vea en la foto.");
  }
  function tocarCalibracion(p) {
    if (E.calib.paso !== "tocar") return;
    var px = L.invertirSemejanza(E.p.foto.transform, p[0], p[1]);
    E.calib.puntos.push({ px: px, q: [Math.round(p[0] / 0.05) * 0.05, Math.round(p[1] / 0.05) * 0.05] });
    E.calib.paso = "coords"; contexto(); dibujarTemporal(); avisoLienzo("");
    var cx = $("c-x"); if (cx) cx.focus();
  }
  function calibrarPunto() {
    var x = L.leerCampo($("c-x").value), z = L.leerCampo($("c-z").value);
    if (!isFinite(x) || !isFinite(z)) { toast("Escribe x y z en metros."); return; }
    var c = E.calib, ult = c.puntos[c.puntos.length - 1]; ult.q = [x, z];
    if (c.puntos.length < 2) { c.paso = "tocar"; contexto(); avisoLienzo("Ahora un segundo punto, lo más lejos posible del primero."); return; }
    var t = L.semejanza(c.puntos[0].px, c.puntos[0].q, c.puntos[1].px, c.puntos[1].q);
    if (!t) { toast("Los dos puntos no pueden coincidir."); c.puntos.pop(); c.paso = "tocar"; contexto(); return; }
    E.p.foto.transform = t; confirmar(c.antes); E.calib = null;
    var giro = Math.atan2(t.b, t.a) * 180 / Math.PI, esc2 = 1 / Math.hypot(t.a, t.b);
    toast("Foto calibrada: " + Math.round(esc2) + " píxeles por metro, giro " + n2(giro, 1) + "°.", 4000);
    contexto(); tras(); avisoLienzo("");
  }

  // ------------------------------------------------------------ paneles
  document.querySelector(".pestanas").addEventListener("click", function (ev) {
    var b = ev.target.closest("button[data-panel]"); if (!b) return;
    var id = b.getAttribute("data-panel");
    if (!id) cerrarPanel(); else abrirPanel(id);
    vista("detalle", id || "log");
  });
  $("b-proyectos").addEventListener("click", function () { vista("detalle"); abrirPanel("proyectos"); });

  // Vistas: inicio, ficha, informe y detalle (el dibujo con sus secciones). El «#» guarda dónde está, y «atrás» vuelve.
  function vista(cual, ancla, sinPaso) {
    if (!E.p) return;
    var igual = document.body.dataset.vista === cual;
    document.body.dataset.vista = cual; E.ancla = ancla || cual;
    if (cual === "detalle") { if (E.sinEncuadre) encuadrar(); else { aplicarVista(); redibujar(); } }
    ponerTitulo();
    if (!sinPaso) {
      var h = "#" + E.ancla;
      if (location.hash !== h) { if (igual && cual === "detalle") history.replaceState(null, "", h); else history.pushState(null, "", h); }
      if (!(igual && cual === "detalle")) window.scrollTo(0, 0);
    }
    document.dispatchEvent(new CustomEvent("vista", { detail: cual }));
  }
  function abrirPanel(id) {
    if (!E.p) return;
    E.panel = id; $("panel").hidden = false; $("panel").classList.toggle("hoja", id === "elemento");
    document.querySelectorAll(".pestanas button").forEach(function (b) { b.classList.toggle("activa", b.getAttribute("data-panel") === id); });
    renderPanel(); $("panel").scrollTop = 0; mostrarPestana(); trasPanel();
  }
  function cerrarPanel() {
    E.panel = ""; $("panel").hidden = true; $("panel").innerHTML = ""; $("panel").classList.remove("hoja");
    document.querySelectorAll(".pestanas button").forEach(function (b) { b.classList.toggle("activa", b.getAttribute("data-panel") === ""); });
    mostrarPestana(); trasPanel();
  }
  // Si nadie movió la vista, el dibujo se vuelve a encuadrar cuando el panel le quita o le da espacio.
  function trasPanel() { setTimeout(function () { if (E.auto && E.panel !== "elemento") encuadrar(); else { aplicarVista(); redibujar(); } }, 0); }
  function mostrarPestana() {
    var b = document.querySelector(".pestanas .activa"), c = b && b.parentElement;
    if (c) c.scrollLeft = b.offsetLeft - c.offsetLeft - (c.clientWidth - b.offsetWidth) / 2;
    document.querySelectorAll(".pestanas button").forEach(function (x) { if (x === b) x.setAttribute("aria-current", "true"); else x.removeAttribute("aria-current"); });
  }
  function renderPanel() {
    var f = { unidades: panelUnidades, eventos: panelEventos, desplazamiento: panelDesplazamiento, muestras: panelMuestras, datos: panelDatos, exportar: panelExportar, metodo: panelMetodo, proyectos: panelProyectos, elemento: panelElemento }[E.panel];
    if (!f) return;
    $("panel").innerHTML = f(); $("panel").dataset.seccion = E.panel;
    enlazar($("panel"));
  }
  // Las secciones que tienen ficha abren con su color y pueden volver a ella con «Menos detalle».
  var FICHA = { unidades: "capas", muestras: "muestras", eventos: "sismos", desplazamiento: "desplazamiento" };
  var SECCIONES = ["unidades", "muestras", "eventos", "desplazamiento", "datos", "exportar", "metodo", "proyectos"];
  function cab(titulo, extra) { if (FICHA[E.panel]) extra = "<button class='boton chico' type='button' data-accion='menos'>Menos detalle</button>" + (extra || ""); return "<div class='cab-panel" + (FICHA[E.panel] ? " banda" : "") + "'><h2>" + titulo + "</h2><div class='fila'>" + (extra || "") + (FICHA[E.panel] ? "" : "<button class='boton chico' type='button' data-accion='cerrar'>Cerrar</button>") + "</div></div>"; }
  function campo(et, html, ancho) { return "<label class='campo" + (ancho ? " ancho" : "") + "'>" + esc(et) + html + "</label>"; }
  function inp(obj, c, valor, tipo, extra) {
    var t = tipo === "num" || tipo === "anios" ? " inputmode='decimal'" : "";
    return "<input data-o='" + obj + "' data-c='" + c + "' data-t='" + (tipo || "txt") + "' value='" + esc(valor == null ? "" : valor) + "'" + t + (extra || "") + ">";
  }
  function sel(obj, c, html, extra) { return "<select data-o='" + obj + "' data-c='" + c + "' data-t='txt'" + (extra || "") + ">" + html + "</select>"; }
  function area(obj, c, valor) { return "<textarea data-o='" + obj + "' data-c='" + c + "' data-t='txt'>" + esc(valor || "") + "</textarea>"; }
  function chk(obj, c, valor, et, extra) { return "<label class='marca'><input type='checkbox' data-o='" + obj + "' data-c='" + c + "' data-t='bool'" + (valor ? " checked" : "") + (extra || "") + ">" + esc(et) + "</label>"; }

  // Objeto al que apunta data-o: "p", "rej", "u:id", "e:id", "l:id", "v:idEvento:idEvidencia", "foto".
  function objeto(ruta) {
    var r = ruta.split(":");
    if (r[0] === "p") return E.p;
    if (r[0] === "rej") return E.p.rejilla;
    if (r[0] === "foto") return E.p.foto;
    if (r[0] === "u") return unidadPorId(r[1]);
    if (r[0] === "e") return eventoPorId(r[1]);
    if (r[0] === "l") return elementoPorId(r[1]);
    if (r[0] === "v") { var e = eventoPorId(r[1]); return e ? e.evidencias.filter(function (v) { return v.id === r[2]; })[0] : null; }
    return null;
  }
  var antesCampo = null;
  // Une los campos con data-o de una zona (el panel o una ficha) con el proyecto.
  function enlazar(raiz) {
    var esPanel = raiz === $("panel");
    raiz.querySelectorAll("[data-o]").forEach(function (el) {
      var dueño = objeto(el.getAttribute("data-o")), previo = dueño ? dueño[el.getAttribute("data-c")] : "";
      el.addEventListener("focus", function () { antesCampo = instantanea(); });
      var aplicar = function (final) {
        var o = objeto(el.getAttribute("data-o")); if (!o) return;
        var c = el.getAttribute("data-c"), t = el.getAttribute("data-t"), v;
        if (t === "bool") v = el.checked;
        else if (t === "num" || t === "anios") {
          v = el.value.trim() === "" ? "" : L.leerCampo(el.value, t === "anios");
          var motivo = v !== "" && !isFinite(v) ? (t === "anios" ? "Escribe la edad sin separador de miles." : "Escribe solo el número.") : L.errorCampo(c, v, o);
          if (o === E.p.rejilla && (v === "" || !L.rejillaValida(Object.assign({}, o, { [c]: v })))) motivo = "Revisa la rejilla, el paso y el máximo de 10 000 divisiones por eje.";
          if (motivo) {
            // No dejar el prefijo de una entrada incompleta en el autoguardado.
            if (final) {
              toast("No guardé «" + el.value.trim() + "». " + motivo, 6000);
              el.value = previo == null ? "" : previo;
            }
            v = previo;
          }
        }
        else if (t === "int") v = el.value === "" ? null : parseInt(el.value, 10);
        else v = el.value;
        if (c === "metodo" && o.tipo === "muestra") cambiarMetodo(o, v);
        else o[c] = v;
        redibujarLuego(); guardarLuego(); cabecera();
        if (final) {
          previo = v;
          if (antesCampo) { confirmar(antesCampo); antesCampo = instantanea(); }
          if (!esPanel) document.dispatchEvent(new CustomEvent("cambio", { detail: el.hasAttribute("data-rehacer") ? "" : "campo" }));
          else if (el.hasAttribute("data-rehacer")) renderPanelConservandoScroll();
          else actualizarCalculos();
        }
      };
      el.addEventListener("input", function () { aplicar(false); if (el.tagName !== "SELECT" && el.type !== "checkbox") actualizarCalculosLuego(); if (!esPanel) document.dispatchEvent(new CustomEvent("cambio", { detail: "campo" })); });
      el.addEventListener("change", function () { if (!antesCampo) antesCampo = instantanea(); aplicar(true); });
    });
  }
  function renderPanelConservandoScroll() { var y = $("panel").scrollTop; renderPanel(); $("panel").scrollTop = y; }
  var tCalc = null;
  function actualizarCalculosLuego() { clearTimeout(tCalc); tCalc = setTimeout(actualizarCalculos, 350); }
  function actualizarCalculos() {
    if (E.panel === "eventos") document.querySelectorAll("[data-calc-evento]").forEach(function (el) { var e = eventoPorId(el.getAttribute("data-calc-evento")); if (e) el.innerHTML = calculosEvento(e); });
    if (E.panel === "eventos") { var r = $("resumen-calc"); if (r) r.innerHTML = resumenCalculadora(); }
    if (E.panel === "desplazamiento" && $("tabla-desp")) $("tabla-desp").innerHTML = tablaDesplazamiento();
    if (E.panel === "muestras" || E.panel === "elemento") document.querySelectorAll("[data-calc-muestra]").forEach(function (el) { var m = elementoPorId(el.getAttribute("data-calc-muestra")); if (m) el.innerHTML = edadMuestraHTML(m); });
    if (E.panel === "elemento") document.querySelectorAll("[data-calc-sep]").forEach(function (el) { var s = elementoPorId(el.getAttribute("data-calc-sep")); if (s) el.innerHTML = sepHTML(s); });
  }

  // Acciones con data-accion dentro de los paneles.
  $("panel").addEventListener("click", function (ev) {
    var b = ev.target.closest("[data-accion]"); if (b) accion(b.getAttribute("data-accion"), b.getAttribute("data-id"), b);
  });
  function accion(a, id, b) {
    var antes = instantanea();
    var acciones = {
      menos: function () { window.Fichas.abrir(FICHA[E.panel]); },
      cerrar: function () { if (E.panel === "elemento") { E.sel = null; redibujar(); } cerrarPanel(); },
      "unidad-nueva": function () { nuevaUnidad(); confirmar(antes); tras({ panel: true }); },
      "unidad-subir": function () { mover(E.p.unidades, id, -1); confirmar(antes); tras({ panel: true }); },
      "unidad-bajar": function () { mover(E.p.unidades, id, 1); confirmar(antes); tras({ panel: true }); },
      "unidad-borrar": function () {
        var usos = E.p.elementos.filter(function (e) { return e.unidad === id; }).length + E.p.eventos.filter(function (e) { return e.unidadInferior === id; }).length;
        if (usos && !confirm("Esta unidad se usa en " + usos + " elementos o eventos. ¿Borrarla y quitar sus polígonos?")) return;
        E.p.unidades = E.p.unidades.filter(function (u) { return u.id !== id; });
        E.p.elementos = E.p.elementos.filter(function (e) { return !(e.tipo === "unidad" && e.unidad === id); });
        E.p.elementos.forEach(function (e) { if (e.unidad === id) e.unidad = ""; });
        E.p.eventos.forEach(function (e) { if (e.unidadInferior === id) e.unidadInferior = ""; });
        confirmar(antes); tras({ panel: true });
      },
      "sep-nueva": function () { nuevaSeparacion(); confirmar(antes); tras({ panel: true }); },
      "evento-nuevo": function () { nuevoEvento(); confirmar(antes); tras({ panel: true }); },
      "evento-borrar": function () {
        if (!confirm("¿Borrar este evento y sus horizontes dibujados?")) return;
        E.p.eventos = E.p.eventos.filter(function (e) { return e.id !== id; });
        E.p.elementos = E.p.elementos.filter(function (e) { return !(e.tipo === "horizonte" && e.evento === id); });
        confirmar(antes); tras({ panel: true });
      },
      "evid-nueva": function () { var e = eventoPorId(id); e.evidencias.push({ id: L.nuevoId("v"), tipo: "punta-moderada", calidad: 2, elemento: "", nota: "" }); confirmar(antes); tras({ panel: true }); },
      "evid-borrar": function () { var e = eventoPorId(id); e.evidencias = e.evidencias.filter(function (v) { return v.id !== b.getAttribute("data-v"); }); confirmar(antes); tras({ panel: true }); },
      "calc-edades": function () { var url = L.enlaceCalculadora(E.p, { que: "edades" }); if (url) window.open(url, "_blank", "noopener"); },
      "calc-copiar": function () { var url = L.enlaceCalculadora(E.p, { que: "edades" }); if (url) copiar(url, "Enlace copiado."); },
      "copia": function () { exportarJSON(); },
      "muestra-ubicar": function () {
        var m = elementoPorId(id); vista("detalle", "log"); elegirHerramientaSilenciosa("mover"); cerrarPanel(); E.ubicar = id;
        avisoLienzo("Toca donde tomaste " + m.codigo + ".");
      },
      "calc-desp": function () {
        var r = L.desplazamientoPorEvento(E.p).eventos.filter(function (x) { return x.evento === id; })[0];
        var usarNeto = E.neto && r.neto != null;
        var url = L.enlaceCalculadora(E.p, { que: "desplazamiento", d: usarNeto ? r.neto : r.vertical, s: usarNeto ? r.sigmaNeto : r.sigma });
        if (url) window.open(url, "_blank", "noopener");
      },
      "supuestos": function () { compararSupuestos(); },
      "oxcal-copiar": function () { copiar(L.oxcal(E.p).texto, "Modelo OxCal copiado. Pégalo en OxCal Online."); },
      "oxcal-bajar": function () { descargar(nombreArchivo("oxcal"), new Blob([L.oxcal(E.p).texto], { type: "text/plain" })); },
      "ir-elemento": function () { E.sel = id; elegirHerramientaSilenciosa("mover"); centrarEn(elementoPorId(id)); abrirPanel("elemento"); },
      "elemento-borrar": function () { E.p.elementos = E.p.elementos.filter(function (e) { return e.id !== id; }); E.sel = null; confirmar(antes); cerrarPanel(); tras(); },
      "elemento-quitar": function () { E.p.elementos = E.p.elementos.filter(function (e) { return e.id !== id; }); if (E.sel === id) E.sel = null; confirmar(antes); tras({ panel: true }); toast("Borrado. Puedes deshacerlo."); },
      "elemento-invertir": function () { var e = elementoPorId(id); e.puntos.reverse(); confirmar(antes); tras(); },
      "elemento-vertice": function () { var e = elementoPorId(id); var min = e.tipo === "unidad" ? 3 : 2; if (e.puntos.length > min) { e.puntos.pop(); confirmar(antes); tras(); } else toast("No puede tener menos de " + min + " vértices."); },
      "muestra-nueva-tabla": function () { nuevaMuestra(); confirmar(antes); tras({ panel: true }); },
      "gps": gps,
      "foto-elegir": function () { $("f-archivo").click(); },
      "foto-calibrar": empezarCalibracion,
      "foto-quitar": function () { if (!confirm("¿Quitar la foto de este log?")) return; E.p.foto = null; confirmar(antes); cargarFotoURL(); tras({ panel: true }); },
      "rejilla-a-dibujo": function () { ajustarRejillaAlDibujo(); confirmar(antes); tras({ panel: true }); encuadrar(); },
      "exp-svg": function () { exportar("svg"); }, "exp-png": function () { exportar("png"); }, "exp-pdf": function () { exportar("pdf"); },
      "exp-json": function () { exportarJSON(); }, "exp-csv-m": function () { descargar(nombreArchivo("muestras.csv"), new Blob(["\ufeff" + L.csvMuestras(E.p)], { type: "text/csv" })); },
      "exp-csv-e": function () { descargar(nombreArchivo("eventos.csv"), new Blob(["\ufeff" + L.csvEventos(E.p)], { type: "text/csv" })); },
      "exp-compartir": function () { compartirPNG(); },
      "proy-nuevo": function () { guardar().then(function (ok) { if (!ok) return; abrirProyecto(L.proyectoNuevo()); cerrarPanel(); vista("inicio"); toast("Trinchera nueva."); }); },
      "proy-ejemplo": function () { guardar().then(function (ok) { if (!ok) return; abrirProyecto(L.ejemplo()); cerrarPanel(); vista("inicio"); toast("Ejemplo con datos inventados."); }); },
      "proy-abrir": function () { guardar().then(function (ok) { return ok && A.leerProyecto(id); }).then(function (p) { if (p) { abrirProyecto(p, true); cerrarPanel(); vista("inicio"); } }); },
      "proy-duplicar": function () { A.leerProyecto(id).then(function (p) { var q = L.normalizar(p); q.id = L.nuevoId("p"); q.nombre += " (copia)"; q.respaldo = null; if (q.foto) q.foto = null; return A.guardarProyecto(q); }).then(renderPanel); },
      "proy-borrar": function () {
        if (!confirm("¿Borrar este proyecto de este equipo? No se puede deshacer.")) return;
        A.leerProyecto(id).then(function (p) { if (p && p.foto) A.borrarFoto(p.foto.clave); return A.borrarProyecto(id); }).then(function () {
          if (E.p && E.p.id === id) { abrirProyecto(L.proyectoNuevo()); }
          renderPanel();
        });
      },
      "proy-importar": function () { $("f-importar").click(); }
    };
    if (acciones[a]) acciones[a]();
  }
  function mover(lista, id, d) {
    var i = lista.findIndex(function (x) { return x.id === id; }), j = i + d;
    if (i < 0 || j < 0 || j >= lista.length) return;
    var t = lista[i]; lista[i] = lista[j]; lista[j] = t;
  }
  function centrarEn(el) {
    if (!el) return; var c = el.puntos.length > 2 ? L.centroide(el.puntos) : el.puntos[0];
    // Con la hoja del editor abierta en el celular, el elemento queda en la mitad de arriba.
    E.auto = false; var hoja = window.innerWidth < 900 ? tam().h * 0.25 / E.vista.s : 0;
    E.vista.cx = c[0]; E.vista.cz = c[1] - hoja; aplicarVista(); redibujar();
  }
  function copiar(texto, msj) {
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(texto).then(function () { toast(msj); }, function () { prompt("Copia el texto:", texto); });
    else prompt("Copia el texto:", texto);
  }
  function ajustarRejillaAlDibujo() {
    var xs = [], zs = []; L.ubicados(E.p).forEach(function (e) { e.puntos.forEach(function (q) { xs.push(q[0]); zs.push(q[1]); }); });
    if (!xs.length) return;
    var g = E.p.rejilla;
    g.x0 = Math.floor(Math.min.apply(null, xs) / g.dx) * g.dx; g.x1 = Math.ceil(Math.max.apply(null, xs) / g.dx) * g.dx;
    g.z0 = Math.floor(Math.min.apply(null, zs) / g.dz) * g.dz; g.z1 = Math.ceil(Math.max.apply(null, zs) / g.dz) * g.dz;
    if (g.x1 <= g.x0) g.x1 = g.x0 + g.dx; if (g.z1 <= g.z0) g.z1 = g.z0 + g.dz;
  }

  // --- Unidades
  function panelUnidades() {
    var h = [cab("Las capas", "<button class='boton chico primario' type='button' data-accion='unidad-nueva'>+ Unidad</button>")];
    h.push("<p class='intro'>En orden estratigráfico: la más joven arriba. El orden decide qué muestras acotan cada evento. Las flechas cambian el orden.</p>");
    if (!E.p.unidades.length) h.push("<div class='vacio'>Todavía no hay unidades. Crea una aquí o con la herramienta Unidad del dibujo.</div>");
    E.p.unidades.forEach(function (u, i) {
      var o = "u:" + u.id;
      h.push("<div class='tarjeta'><div class='fila'><span class='muestra-color' style='background:" + esc(u.color) + "'></span><span class='codigo crece'>" + esc(u.codigo) + (u.nombre ? " · " + esc(u.nombre) : "") + "</span>" +
        "<button class='boton chico' type='button' data-accion='unidad-subir' data-id='" + u.id + "' aria-label='Más joven'" + (i === 0 ? " disabled" : "") + ">↑</button>" +
        "<button class='boton chico' type='button' data-accion='unidad-bajar' data-id='" + u.id + "' aria-label='Más antigua'" + (i === E.p.unidades.length - 1 ? " disabled" : "") + ">↓</button></div>" +
        "<div class='rejilla-campos' style='margin-top:8px'>" +
        campo("Código", inp(o, "codigo", u.codigo, "txt", " data-rehacer")) + campo("Nombre", inp(o, "nombre", u.nombre)) +
        campo("Litología (tramado)", sel(o, "litologia", opciones(L.LITOLOGIAS, u.litologia))) + campo("Tipo", sel(o, "tipo", opciones(L.TIPOS_UNIDAD, u.tipo))) +
        campo("Color", "<input type='color' data-o='" + o + "' data-c='color' data-t='txt' data-rehacer value='" + esc(u.color) + "'>") + campo("Color Munsell", inp(o, "munsell", u.munsell, "txt", " placeholder='10YR 5/3'")) +
        campo("Descripción", area(o, "descripcion", u.descripcion), true) + "</div>" +
        "<div class='acciones'><button class='boton chico peligro' type='button' data-accion='unidad-borrar' data-id='" + u.id + "'>Borrar unidad</button></div></div>");
    });
    return h.join("");
  }

  // --- Eventos
  function calculosEvento(e) {
    var r = L.edadEvento(E.p, e), s = L.resumenEvidencias(e.evidencias), h = [];
    var d = L.desplazamientoPorEvento(E.p).eventos.filter(function (x) { return x.evento === e.id; })[0] || {};
    h.push("<div class='cifras'>" +
      "<div class='cifra'><span>Edad (años AP)</span><b>" + (r.inconsistente ? "No cuadra" : r.min != null && r.max != null ? ap(r.min) + "–" + ap(r.max) : r.min != null ? "más de " + ap(r.min) : r.max != null ? "menos de " + ap(r.max) : "—") + "</b></div>" +
      "<div class='cifra'><span>Obs · Rs</span><b>" + s.obs + " · " + s.rs + "</b></div>" +
      "<div class='cifra'><span>Rm · Ra</span><b>" + (s.rm == null ? "—" : s.rm) + " · " + (s.ra == null ? "—" : n2(s.ra, 1)) + "</b></div>" +
      "<div class='cifra'><span>Sep. vertical</span><b>" + (d.vertical != null ? n2(d.vertical) + " ± " + n2(d.sigma) + " m" : "—") + "</b></div>" +
      (d.neto != null ? "<div class='cifra'><span>Desliz. neto</span><b>" + n2(d.neto) + " m</b></div>" : "") + "</div>");
    if (r.fuente === "muestras") {
      var lista = function (arr) { return arr.map(function (o) { return esc(o.muestra.codigo) + " (" + ap(o.edad.min) + "–" + ap(o.edad.max) + ")"; }).join(", ") || "ninguna"; };
      h.push("<p class='nota'>Más antiguas que el evento (abajo): " + lista(r.abajo) + ". Más jóvenes (arriba): " + lista(r.arriba) + ".</p>");
    } else if (r.fuente === "manual") h.push("<p class='nota'>Edad escrita a mano: " + esc(r.texto) + ".</p>");
    r.avisos.forEach(function (a) { h.push("<p class='aviso'>" + esc(a) + "</p>"); });
    if (d.aviso) h.push("<p class='aviso'>" + esc(d.aviso) + "</p>");
    if (d.vertical > 0 && E.p.tipoFalla !== "SS") h.push("<div class='acciones'><button class='boton chico' type='button' data-accion='calc-desp' data-id='" + e.id + "'>Magnitud con este desplazamiento</button></div>");
    return h.join("");
  }
  function resumenCalculadora() {
    var e = L.edadesParaCalculadora(E.p), h = [];
    if (e.lineas.length >= 2) h.push("<p class='nota'>Edades que se envían, del evento más reciente al más antiguo:</p><pre class='codigo-bloque'>" + esc(e.lineas.join("\n")) + "</pre>");
    else if (e.ilegibles) h.push("<p class='aviso'>Corrige o borra la edad manual de " + e.ilegibles.join(", ") + " antes de enviar las edades. Si la borras, se usarán las muestras disponibles.</p>");
    else h.push("<p class='nota'>La recurrencia necesita al menos dos eventos con edad acotada por arriba y por abajo (o escrita a mano).</p>");
    if (e.faltan.length) h.push("<p class='aviso'>Sin edad completa: " + e.faltan.join(", ") + ". No se envían.</p>");
    h.push("<div class='acciones'><button class='boton chico primario' type='button' data-accion='calc-edades'" + (e.lineas.length >= 2 ? "" : " disabled") + ">Abrir en la calculadora</button>" +
      "<button class='boton chico' type='button' data-accion='calc-copiar'" + (e.lineas.length >= 2 ? "" : " disabled") + ">Copiar enlace</button></div>");
    return h.join("");
  }
  // Cuánto se mueve la edad de cada sismo según lo que se suponga de la capa que rompe. Se resuelve en segundo plano.
  var SUP = { clave: "", estado: "", res: null, w: null };
  function claveSupuestos() { return JSON.stringify([L.piezasSecuencia(E.p, "fecha"), L.piezasSecuencia(E.p, "suelo")]); }
  function compararSupuestos() {
    if (SUP.w) SUP.w.terminate();
    var clave = claveSupuestos(), w;
    function fin(res) { if (w) w.terminate(); if (SUP.clave !== clave) return; SUP.w = null; SUP.res = res; SUP.estado = res ? "listo" : "falla"; if (E.panel === "eventos") renderPanelConservandoScroll(); }
    SUP.clave = clave; SUP.estado = "calculando"; SUP.res = null;
    try { w = SUP.w = new Worker("js/secuencia.js" + VERSION_JS); } catch (e) { fin(null); return; }
    w.onmessage = function (ev) { fin(ev.data.res && ev.data.res.every(Boolean) ? ev.data.res : null); };
    w.onerror = function () { fin(null); };
    w.postMessage({ modelos: L.MODELOS_OXCAL.map(function (m) { return L.piezasSecuencia(E.p, m.id).piezas; }), op: { vueltas: 7000, quema: 2000 } });
    renderPanelConservandoScroll();
  }
  // Una fila por sismo: { cod, elegido, v: [{ p50, p5, p95 } por supuesto], dif }, o null si no hay cálculo para estos datos.
  function supuestos() {
    if (SUP.estado !== "listo" || SUP.clave !== claveSupuestos()) return null;
    var cod = L.codigosEventos(E.p);
    return L.eventosOrdenados(E.p).filter(function (e) { return SUP.res[0][cod[e.id]]; }).map(function (e) {
      var v = SUP.res.map(function (r) { return r[cod[e.id]]; }), m = v.map(function (x) { return x.p50; });
      return { cod: cod[e.id], elegido: e.oxcal, v: v, dif: Math.max.apply(null, m) - Math.min.apply(null, m) };
    });
  }
  function decenas(x) { return (Math.round(x / 10) * 10).toLocaleString("es", { useGrouping: "always" }); }
  function tablaSupuestos(l) {
    return "<table class='tabla supuestos'><thead><tr><th>Sismo</th>" + L.MODELOS_OXCAL.map(function (m) { return "<th>" + esc(m.corto) + "</th>"; }).join("") + "</tr></thead><tbody>" + l.map(function (x) {
      return "<tr><td>" + x.cod + "</td>" + x.v.map(function (r, i) { var si = x.elegido === L.MODELOS_OXCAL[i].id, t = decenas(r.p50); return "<td" + (si ? " class='elegida'" : "") + ">" + (si ? "<b>" + t + "</b>" : t) + "<small>" + decenas(r.p5) + " a " + decenas(r.p95) + "</small></td>"; }).join("") + "</tr>";
    }).join("") + "</tbody></table>";
  }
  function fraseSupuestos(l) {
    var m = l.slice().sort(function (a, b) { return b.dif - a.dif; })[0];
    return m.dif < 50 ? "Aquí casi da igual: ningún sismo se mueve más de 50 años." : "El que más se mueve es " + m.cod + ": " + decenas(m.dif) + " años entre un supuesto y otro. Decide por lo que viste en la pared y escríbelo en la nota del sismo.";
  }
  function supuestosHTML() {
    var z = L.piezasSecuencia(E.p, "fecha"), hay = z.piezas.some(function (q) { return q.k === "grupo"; }) && E.p.eventos.some(function (e) { return e.unidadInferior; });
    if (!hay) return "";
    var l = supuestos(), calc = SUP.estado === "calculando" && SUP.clave === claveSupuestos();
    return "<div id='supuestos' aria-live='polite'><h4>¿Cuánto pesa lo que supones?</h4>" +
      (l ? tablaSupuestos(l) + "<p class='nota'>Años AP: el valor central y, debajo, el rango del 90 %. Cada columna supone lo mismo para todos los sismos; en negrita, lo que elegiste. " + fraseSupuestos(l) + "</p><p class='nota'>Es una cuenta aproximada, con las edades calibradas como normales. El resultado que se publica es el de OxCal.</p>" :
        "<p class='nota'>Resuelve la secuencia con cada supuesto y compara la edad de los sismos." + (SUP.estado === "falla" && !calc ? " No se pudo calcular con estos datos." : "") + "</p><div class='acciones'><button class='boton chico' type='button' data-accion='supuestos'" + (calc ? " disabled" : "") + ">" + (calc ? "Calculando…" : "Comparar los tres supuestos") + "</button></div>") +
      (z.fuera.length ? "<p class='aviso'>No entran por falta de edad calibrada: " + esc(z.fuera.join(", ")) + ".</p>" : "") + "</div>";
  }
  function panelEventos() {
    var cod = L.codigosEventos(E.p), h = [cab("Los sismos", "<button class='boton chico primario' type='button' data-accion='evento-nuevo'>+ Evento</button>")];
    h.push("<p class='intro'>E1 es el más reciente. Cada evento queda definido por la unidad más joven que deforma; las muestras de esa unidad y de las más antiguas le dan la edad máxima, y las de unidades más jóvenes la mínima.</p>");
    if (!E.p.unidades.length) h.push("<p class='aviso'>Primero crea las unidades en orden estratigráfico.</p>");
    if (!E.p.eventos.length) h.push("<div class='vacio'>Sin eventos. Créalos aquí o dibujando un horizonte con la herramienta Evento.</div>");
    L.eventosOrdenados(E.p).forEach(function (e) {
      var o = "e:" + e.id;
      var evs = e.evidencias.map(function (v) {
        var ov = "v:" + e.id + ":" + v.id;
        return "<li><select data-o='" + ov + "' data-c='tipo' data-t='txt' data-rehacer data-evid='" + v.id + "' aria-label='Tipo de evidencia'>" + opciones(L.EVIDENCIAS, v.tipo) + "</select>" +
          "<select data-o='" + ov + "' data-c='calidad' data-t='int' aria-label='Calidad 0 a 5'>" + (v.calidad == null ? "<option value='' selected>?</option>" : "") + [0, 1, 2, 3, 4, 5].map(function (q) { return "<option value='" + q + "'" + (v.calidad === q ? " selected" : "") + ">" + q + "</option>"; }).join("") + "</select>" +
          "<button class='boton chico' type='button' data-accion='evid-borrar' data-id='" + e.id + "' data-v='" + v.id + "' aria-label='Quitar evidencia'>✕</button></li>";
      }).join("");
      var nh = E.p.elementos.filter(function (x) { return x.tipo === "horizonte" && x.evento === e.id; }).length;
      h.push("<div class='tarjeta'><div class='fila'><span class='muestra-color' style='background:" + D.colorEvento(E.p, e.id) + "'></span><span class='codigo crece'>" + cod[e.id] + "</span><span class='nota' style='margin:0'>" + nh + " horizonte" + (nh === 1 ? "" : "s") + " dibujado" + (nh === 1 ? "" : "s") + "</span></div>" +
        "<div class='rejilla-campos' style='margin-top:8px'>" +
        campo("Unidad más joven que rompe o deforma", sel(o, "unidadInferior", opcionesUnidades(e.unidadInferior, "Elegir…"), " data-rehacer"), true) +
        campo("Edad escrita a mano (opcional; p. ej. de OxCal)", inp(o, "edadManual", e.edadManual, "txt", " placeholder='1280 ± 40, 1797 d.C. o 0,8 ka'"), true) +
        campo("En el modelo OxCal, el sismo ocurrió", sel(o, "oxcal", opciones(L.MODELOS_OXCAL, e.oxcal, "Elegir…"), " data-rehacer"), true) + "</div>" +
        "<h3>Evidencias (calidad 0–5)</h3><ul class='lista-evid'>" + evs + "</ul>" +
        "<div class='acciones'><button class='boton chico' type='button' data-accion='evid-nueva' data-id='" + e.id + "'>+ Evidencia</button></div>" +
        "<div data-calc-evento='" + e.id + "'>" + calculosEvento(e) + "</div>" +
        campo("Nota", area(o, "nota", e.nota), true) +
        "<div class='acciones'><button class='boton chico peligro' type='button' data-accion='evento-borrar' data-id='" + e.id + "'>Borrar evento</button></div></div>");
    });
    h.push("<h3>Calculadora paleosísmica</h3><div id='resumen-calc'>" + resumenCalculadora() + "</div>");
    var ox = L.oxcal(E.p);
    h.push("<h3>Modelo bayesiano en OxCal</h3><p class='nota'>Secuencia con las unidades en orden y cada evento según lo que elijas en su tarjeta (Lienkaemper y Bronk Ramsey, 2009). Pégalo en OxCal Online, revisa la curva de calibración y luego copia las curvas de los eventos a la calculadora.</p>" +
      ox.avisos.map(function (a) { return "<p class='aviso'>" + esc(a) + "</p>"; }).join("") +
      supuestosHTML() + "<pre class='codigo-bloque' tabindex='0' role='region' aria-label='Código para OxCal'>" + esc(ox.texto) + "</pre><div class='acciones'><button class='boton chico' type='button' data-accion='oxcal-copiar'>Copiar</button><button class='boton chico' type='button' data-accion='oxcal-bajar'>Descargar .oxcal</button></div>");
    return h.join("");
  }

  // --- Desplazamiento
  function tablaDesplazamiento() {
    var r = L.desplazamientoPorEvento(E.p), h = [];
    r.eventos.forEach(function (d) {
      h.push("<div class='tarjeta'><div class='fila'><span class='muestra-color' style='background:" + D.colorEvento(E.p, d.evento) + "'></span><span class='codigo crece'>" + d.codigo + "</span></div>" +
        (d.vertical != null ? "<div class='cifras'><div class='cifra'><span>Separación vertical</span><b>" + n2(d.vertical) + " ± " + n2(d.sigma) + " m</b></div>" + (d.neto != null ? "<div class='cifra'><span>Desliz. neto</span><b>" + n2(d.neto) + " ± " + n2(d.sigmaNeto) + " m</b></div>" : "") + "</div>" :
          "<p class='nota'>Falta medir una unidad desplazada por " + (d.codigo === "E1" ? "este evento" : "este evento y otra desplazada solo por los más recientes") + ".</p>") +
        (d.aviso ? "<p class='aviso'>" + esc(d.aviso) + "</p>" : "") +
        (d.vertical > 0 && E.p.tipoFalla !== "SS" ? "<div class='acciones'><button class='boton chico' type='button' data-accion='calc-desp' data-id='" + d.evento + "'>Magnitud con este desplazamiento</button></div>" : "") + "</div>");
    });
    r.avisos.forEach(function (a) { h.push("<p class='aviso'>" + esc(a) + "</p>"); });
    return h.join("") || "<div class='vacio'>Primero define los sismos.</div>";
  }
  function panelDesplazamiento() {
    var h = [cab("El desplazamiento", "<button class='boton chico primario' type='button' data-accion='sep-nueva'>+ Separación</button>")];
    h.push("<p class='intro'>Mide cuánto se separó en vertical el mismo nivel de una unidad a los dos lados de la falla. El desplazamiento de cada evento es la diferencia entre unidades de distinta edad.</p>");
    var ss = E.p.elementos.filter(function (e) { return e.tipo === "separacion"; });
    if (!ss.length) h.push("<div class='vacio'>Sin separaciones. Añádelas aquí o con la herramienta Separación del dibujo.</div>");
    ss.forEach(function (s) {
      var o = "l:" + s.id, v = L.separacion(s).vertical;
      h.push("<div class='tarjeta'><div class='rejilla-campos'>" + campo("Marcador en la unidad", sel(o, "unidad", opcionesUnidades(s.unidad, "Elegir…"), " data-rehacer")) +
        (s.sinUbicar ? campo("Separación vertical (m)", "<input data-sep='" + s.id + "' inputmode='decimal' value='" + (s.pendiente ? "" : L.metros(v)) + "'>") : campo("Separación vertical (m)", "<input value='" + n2(v) + "' readonly title='Medida en el dibujo'>")) +
        campo("Error ± 1σ (m)", inp(o, "sigma", s.sigma, "num")) + "</div><div class='acciones'>" + (s.sinUbicar ? "" : "<button class='boton chico' type='button' data-accion='ir-elemento' data-id='" + s.id + "'>Ver en el dibujo</button>") +
        "<button class='boton chico peligro' type='button' data-accion='elemento-quitar' data-id='" + s.id + "'>Borrar</button></div></div>");
    });
    h.push("<h3>Por evento</h3><div id='tabla-desp'>" + tablaDesplazamiento() + "</div>");
    h.push("<h3>Tipo de falla y buzamiento</h3><div class='rejilla-campos'>" +
      campo("Tipo de falla", sel("p", "tipoFalla", opciones([{ id: "N", nombre: "Normal" }, { id: "R", nombre: "Inversa" }, { id: "SS", nombre: "Rumbo" }, { id: "ALL", nombre: "Todas" }], E.p.tipoFalla), " data-rehacer")) +
      campo("Buzamiento (°)", inp("p", "buzamiento", E.p.buzamiento, "num")) + "</div>" +
      "<label class='marca'><input type='checkbox' id='d-neto'" + (E.p.tipoFalla === "SS" ? " disabled" : E.neto ? " checked" : "") + ">Enviar deslizamiento neto (separación / sen buzamiento)</label>" +
      "<p class='nota'>El deslizamiento neto supone deslizamiento puro de buzamiento y una pared perpendicular al rumbo. Para fallas de rumbo la separación vertical no mide el desplazamiento.</p>");
    return h.join("");
  }
  $("panel").addEventListener("change", function (ev) {
    var t = ev.target;
    if (t.id === "d-neto") E.neto = t.checked;
    if (t.dataset.sep) {
      var v = L.leerCampo(t.value), s = elementoPorId(t.dataset.sep);
      if (!(v >= 0)) { toast("Escribe solo el número en metros, por ejemplo 0,8."); t.value = L.redondear(L.separacion(s).vertical, 3) || ""; return; }
      var antes = instantanea(); delete s.pendiente; s.puntos = [[E.p.rejilla.x0, E.p.rejilla.z0 + v], [E.p.rejilla.x0, E.p.rejilla.z0]]; confirmar(antes); tras({ panel: true });
    }
  });
  // Separación medida a mano: guarda el valor sin inventarle un lugar en la pared.
  function nuevaSeparacion(unidad, v, sigma) {
    var g = E.p.rejilla, s = { id: L.nuevoId("l"), tipo: "separacion", puntos: [[g.x0, g.z0 + (v || 0)], [g.x0, g.z0]], sinUbicar: true, unidad: unidad || "", sigma: sigma || 0, nota: "" };
    if (v == null) s.pendiente = true;
    E.p.elementos.push(s); return s;
  }

  // --- Muestras
  function edadMuestraHTML(m) {
    var e = L.edadMuestra(m, E.p.anioMuestreo);
    if (e.error) return "<p class='aviso'>" + esc(e.error) + ".</p>";
    return "<p class='nota'>Edad calendario usada: <b>" + ap(e.min) + "–" + ap(e.max) + " años AP</b> (" + esc(e.base) + ")." + (m.excluir ? " Excluida de los cálculos." : "") + "</p>";
  }
  function formMuestra(m) {
    var o = "l:" + m.id, osl = m.metodo === "OSL";
    return "<div class='rejilla-campos'>" +
      campo("Código", inp(o, "codigo", m.codigo, "txt", " data-rehacer")) + campo("Método", sel(o, "metodo", opciones(L.METODOS, m.metodo), " data-rehacer")) +
      campo("Unidad", sel(o, "unidad", opcionesUnidades(m.unidad, "Sin unidad"))) + campo("Material", inp(o, "material", m.material, "txt", " placeholder='carbón, suelo, arena…'")) +
      (m.metodo !== "otro" ? campo(osl ? "Edad (años antes del muestreo)" : "Edad 14C (años AP)", inp(o, "edad", m.edad, "anios")) + campo("± 1σ (años)", inp(o, "sigma", m.sigma, "anios")) : "") +
      (!osl ? campo("Calibrada 2σ: desde (cal AP)", inp(o, "calMin", m.calMin, "anios")) + campo("hasta (cal AP)", inp(o, "calMax", m.calMax, "anios")) : "") +
      campo("Laboratorio / n.º", inp(o, "laboratorio", m.laboratorio)) + "</div>" +
      chk(o, "excluir", m.excluir, "Excluir de los cálculos (p. ej. carbón retrabajado)") +
      "<div data-calc-muestra='" + m.id + "'>" + edadMuestraHTML(m) + "</div>" +
      campo("Nota", area(o, "nota", m.nota), true);
  }
  function panelMuestras() {
    var ms = E.p.elementos.filter(function (e) { return e.tipo === "muestra"; }), h = [cab("Las muestras", "<button class='boton chico primario' type='button' data-accion='muestra-nueva-tabla'>+ Muestra</button>")];
    h.push("<p class='intro'>Para radiocarbono escribe el rango calibrado 2σ (en años cal AP) o usa el modelo OxCal en «Los sismos». Las edades OSL se pasan a años AP restando " + (E.p.anioMuestreo - 1950) + " años (muestreo en " + E.p.anioMuestreo + ", lo cambias en «Datos y foto»).</p>");
    if (!ms.length) h.push("<div class='vacio'>Sin muestras. Añádelas aquí o con la herramienta Muestra del dibujo.</div>");
    ms.forEach(function (m) {
      var u = unidadPorId(m.unidad);
      h.push("<div class='tarjeta'><div class='fila'><span class='codigo crece'>" + esc(m.codigo) + (u ? " en " + esc(u.codigo) : "") + "</span>" + (m.sinUbicar ? "<button class='boton chico primario' type='button' data-accion='muestra-ubicar' data-id='" + m.id + "'>Ubicar en el dibujo</button>" : "<button class='boton chico' type='button' data-accion='ir-elemento' data-id='" + m.id + "'>Ver en el dibujo</button>") + "<button class='boton chico peligro' type='button' data-accion='elemento-quitar' data-id='" + m.id + "'>Borrar</button></div>" + formMuestra(m) + "</div>");
    });
    return h.join("");
  }

  // --- Elemento seleccionado
  function sepHTML(s) {
    var r = L.separacion(s), n = L.eventosQueAfectan(E.p, s.unidad);
    return "<div class='cifras'><div class='cifra'><span>Separación vertical</span><b>" + n2(r.vertical) + " m</b></div><div class='cifra'><span>Horizontal en la pared</span><b>" + n2(r.horizontal) + " m</b></div><div class='cifra'><span>Eventos que la desplazan</span><b>" + (n == null ? "—" : n) + "</b></div></div>";
  }
  function panelElemento() {
    var el = elementoPorId(E.sel);
    if (!el) return cab("Elemento") + "<div class='vacio'>Nada seleccionado.</div>";
    var o = "l:" + el.id, h = [], titulo = { contacto: "Contacto", falla: "Falla", horizonte: "Horizonte de evento", unidad: "Polígono de unidad", muestra: "Muestra", texto: "Texto", separacion: "Separación medida" }[el.tipo];
    h.push(cab(titulo));
    if (el.tipo === "contacto" || el.tipo === "falla" || el.tipo === "horizonte") {
      h.push("<div class='rejilla-campos'>" + campo("Certeza de ubicación", sel(o, "certeza", opciones(L.CERTEZAS, el.certeza))) +
        (el.tipo === "falla" ? campo("Nombre", inp(o, "nombre", el.nombre)) : "") +
        (el.tipo === "horizonte" ? campo("Evento", sel(o, "evento", opcionesEventos(el.evento, "Sin evento"))) : "") + "</div>" +
        chk(o, "dudosa", el.dudosa, "Identidad dudosa (se marca con ?)") +
        (el.tipo === "falla" ? chk(o, "terminacion", el.terminacion, "Terminación superior observada (barra en el extremo alto)") : ""));
      h.push("<p class='nota'>Longitud " + n2(L.longitud(el.puntos)) + " m · " + el.puntos.length + " vértices. Arrastra los círculos para mover vértices.</p>");
    }
    if (el.tipo === "unidad") {
      h.push("<div class='rejilla-campos'>" + campo("Unidad", sel(o, "unidad", opcionesUnidades(el.unidad, "Sin unidad"))) + "</div><p class='nota'>Área " + n2(L.area(el.puntos)) + " m² · " + el.puntos.length + " vértices.</p>");
    }
    if (el.tipo === "muestra") h.push(formMuestra(el));
    if (el.tipo === "texto") h.push(campo("Texto", inp(o, "texto", el.texto), true));
    if (el.tipo === "separacion") {
      h.push("<div class='rejilla-campos'>" + campo("Marcador en la unidad", sel(o, "unidad", opcionesUnidades(el.unidad, "Elegir…"))) + campo("Error ± 1σ (m)", inp(o, "sigma", el.sigma, "num")) + "</div>" +
        "<div data-calc-sep='" + el.id + "'>" + sepHTML(el) + "</div><p class='nota'>Marca el mismo nivel (techo o base de la unidad) a los dos lados de la falla. El desplazamiento por evento sale en «El desplazamiento» con todas las separaciones.</p>");
    }
    h.push("<div class='acciones'>" +
      (el.puntos.length > 1 && el.tipo !== "separacion" ? "<button class='boton chico' type='button' data-accion='elemento-vertice' data-id='" + el.id + "'>Quitar último vértice</button><button class='boton chico' type='button' data-accion='elemento-invertir' data-id='" + el.id + "'>Invertir sentido</button>" : "") +
      "<button class='boton chico peligro' type='button' data-accion='elemento-borrar' data-id='" + el.id + "'>Borrar</button></div>");
    return h.join("");
  }

  // --- Datos del proyecto
  function panelDatos() {
    var p = E.p, g = p.rejilla, h = [cab("Datos y foto")];
    h.push("<div class='rejilla-campos'>" +
      campo("Nombre del log", inp("p", "nombre", p.nombre), true) + campo("Sitio", inp("p", "sitio", p.sitio)) + campo("Falla", inp("p", "falla", p.falla)) +
      campo("Pared", inp("p", "pared", p.pared, "txt", " placeholder='Norte, T1E…'")) + campo("Azimut de la pared (°)", inp("p", "azimut", p.azimut, "num")) +
      campo("Fecha", "<input type='date' data-o='p' data-c='fecha' data-t='txt' value='" + esc(p.fecha) + "'>") + campo("Autores", inp("p", "autores", p.autores)) +
      campo("Latitud", inp("p", "lat", p.lat, "num")) + campo("Longitud", inp("p", "lon", p.lon, "num")) +
      campo("Año del muestreo (OSL)", inp("p", "anioMuestreo", p.anioMuestreo, "num")) + "</div>" +
      "<div class='acciones'><button class='boton chico' type='button' data-accion='gps'>Usar mi ubicación (GPS)</button></div>" +
      campo("Notas", area("p", "notas", p.notas), true));
    h.push("<h3>Rejilla (m)</h3><p class='nota'>x a lo largo de la pared, z hacia arriba. Las cuerdas suelen ir cada 1 m en horizontal y cada 0.5 m en vertical (Scharer et al., 2014).</p><div class='rejilla-campos'>" +
      campo("x desde", inp("rej", "x0", g.x0, "num")) + campo("x hasta", inp("rej", "x1", g.x1, "num")) + campo("z desde", inp("rej", "z0", g.z0, "num")) + campo("z hasta", inp("rej", "z1", g.z1, "num")) +
      campo("Paso en x", inp("rej", "dx", g.dx, "num")) + campo("Paso en z", inp("rej", "dz", g.dz, "num")) + "</div>" +
      "<div class='acciones'><button class='boton chico' type='button' data-accion='rejilla-a-dibujo'>Ajustar la rejilla al dibujo</button></div>");
    h.push("<h3>Foto de la pared</h3><p class='nota'>Sirve de fondo para calcar. Con dos puntos de control (clavos o cruces de la rejilla) queda a escala. Se guarda reducida a 2400 píxeles.</p>");
    if (p.foto) {
      h.push(chk("foto", "visible", p.foto.visible, "Mostrar la foto") + campo("Opacidad", "<input type='range' min='0.1' max='1' step='0.05' data-o='foto' data-c='opacidad' data-t='num' value='" + p.foto.opacidad + "'>") +
        "<div class='acciones'><button class='boton chico primario' type='button' data-accion='foto-calibrar'>Calibrar con 2 puntos</button><button class='boton chico' type='button' data-accion='foto-elegir'>Cambiar foto</button><button class='boton chico peligro' type='button' data-accion='foto-quitar'>Quitar foto</button></div>");
    } else h.push("<div class='acciones'><button class='boton chico primario' type='button' data-accion='foto-elegir'>Elegir o tomar foto</button></div>");
    return h.join("");
  }
  function gps() {
    if (!navigator.geolocation) { toast("Este navegador no da la ubicación."); return; }
    toast("Buscando la ubicación…", 6000);
    var origen = sesion;
    navigator.geolocation.getCurrentPosition(function (pos) {
      if (sesion !== origen) return;
      var antes = instantanea();
      E.p.lat = pos.coords.latitude.toFixed(6); E.p.lon = pos.coords.longitude.toFixed(6);
      confirmar(antes); tras({ panel: true }); toast("Ubicación guardada (± " + Math.round(pos.coords.accuracy) + " m).");
    }, function (err) { toast("No se pudo obtener la ubicación: " + err.message); }, { enableHighAccuracy: true, timeout: 20000 });
  }

  // --- Exportar
  function panelExportar() {
    var h = [cab("Exportar")];
    h.push("<h3>Figura del log</h3><div class='rejilla-campos'>" +
      campo("Escala", "<select id='x-escala'>" + [10, 20, 25, 50, 100].map(function (e) { return "<option value='" + e + "'" + (e === (E.exp.escala || 20) ? " selected" : "") + ">1:" + e + "</option>"; }).join("") + "</select>") +
      campo("Resolución PNG", "<select id='x-dpi'>" + [150, 300, 600].map(function (d) { return "<option value='" + d + "'" + (d === (E.exp.dpi || 300) ? " selected" : "") + ">" + d + " ppp</option>"; }).join("") + "</select>") + "</div>" +
      "<label class='marca'><input type='checkbox' id='x-edades'" + (E.exp.edades !== false ? " checked" : "") + ">Edades junto a las muestras</label>" +
      (E.p.foto ? "<label class='marca'><input type='checkbox' id='x-foto'" + (E.exp.foto ? " checked" : "") + ">Incluir la foto de fondo</label>" : "") +
      "<p class='nota' id='x-tam'>" + tamFigura() + "</p>" +
      "<div class='acciones'><button class='boton primario' type='button' data-accion='exp-pdf'>PDF (imprimir)</button><button class='boton' type='button' data-accion='exp-svg'>SVG</button><button class='boton' type='button' data-accion='exp-png'>PNG</button>" +
      (navigator.canShare ? "<button class='boton' type='button' data-accion='exp-compartir'>Compartir PNG</button>" : "") + "</div>" +
      "<p class='nota'>El PDF sale del diálogo de impresión del navegador (Guardar como PDF), con la página del tamaño de la figura para que conserve la escala. El SVG se edita en Inkscape o Illustrator.</p>");
    h.push("<h3>Datos</h3><div class='acciones'><button class='boton' type='button' data-accion='exp-json'>Proyecto (.json)</button><button class='boton' type='button' data-accion='exp-csv-m'>Muestras (.csv)</button><button class='boton' type='button' data-accion='exp-csv-e'>Eventos (.csv)</button><button class='boton' type='button' data-accion='oxcal-bajar'>OxCal (.oxcal)</button></div>" +
      "<p class='nota'>El .json guarda todo el log (con la foto, si hay) y se abre en otro equipo desde Mis trincheras › Importar. Sirve de respaldo.</p>" + (L.respaldoPendiente(E.p) ? "<p class='aviso'>" + esc(L.respaldoPendiente(E.p)) + ".</p>" : "<p class='nota'>Este log está respaldado.</p>"));
    return h.join("");
  }
  E.exp = { escala: 20, dpi: 300, edades: true, foto: false };
  function leerOpcionesExp() {
    if ($("x-escala")) E.exp.escala = +$("x-escala").value;
    if ($("x-dpi")) E.exp.dpi = +$("x-dpi").value;
    if ($("x-edades")) E.exp.edades = $("x-edades").checked;
    if ($("x-foto")) E.exp.foto = $("x-foto").checked;
  }
  function dimFigura(svgTxt) { var m = svgTxt.match(/width='([\d.]+)mm' height='([\d.]+)mm'/); return m ? { w: +m[1], h: +m[2] } : { w: 210, h: 297 }; }
  function tamFigura() { var d = dimFigura(D.figura(E.p, { escala: E.exp.escala })); return "Tamaño de la figura: " + Math.round(d.w) + " × " + Math.round(d.h) + " mm a 1:" + E.exp.escala + "."; }
  $("panel").addEventListener("change", function (ev) { if (/^x-/.test(ev.target.id || "")) { leerOpcionesExp(); var t = $("x-tam"); if (t) t.textContent = tamFigura(); } });
  function fotoDataURL() {
    return new Promise(function (ok) {
      if (!E.fotoBlob) { ok(null); return; }
      var r = new FileReader(); r.onload = function () { ok(r.result); }; r.onerror = function () { ok(null); }; r.readAsDataURL(E.fotoBlob);
    });
  }
  function nombreArchivo(ext) { return (E.p.nombre || "log").replace(/[^\wáéíóúñÁÉÍÓÚÑ.-]+/g, "_").slice(0, 60) + "." + ext; }
  function descargar(nombre, blob) {
    var a = document.createElement("a"), url = URL.createObjectURL(blob);
    a.href = url; a.download = nombre; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    toast("Descargado: " + nombre);
  }
  function figuraSVG() {
    leerOpcionesExp();
    return (E.exp.foto ? fotoDataURL() : Promise.resolve(null)).then(function (href) {
      return D.figura(E.p, { escala: E.exp.escala, edades: E.exp.edades, foto: href ? { href: href } : null });
    });
  }
  function aPNG(svgTxt, dpi) {
    return new Promise(function (ok, mal) {
      var d = dimFigura(svgTxt), max = 16e6; // límite de área de canvas de Safari en iOS
      var dp = dpi, w = Math.round(d.w / 25.4 * dp), h = Math.round(d.h / 25.4 * dp);
      if (w * h > max) { dp = Math.floor(dpi * Math.sqrt(max / (w * h))); w = Math.round(d.w / 25.4 * dp); h = Math.round(d.h / 25.4 * dp); }
      var img = new Image();
      img.onload = function () {
        var c = document.createElement("canvas"); c.width = w; c.height = h;
        var x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, w, h); x.drawImage(img, 0, 0, w, h);
        c.toBlob(function (b) { b ? ok({ blob: b, dpi: dp }) : mal(new Error("El navegador no pudo crear la imagen.")); }, "image/png");
      };
      img.onerror = function () { mal(new Error("No se pudo dibujar la figura.")); };
      img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svgTxt);
    });
  }
  function exportar(tipo) {
    figuraSVG().then(function (s) {
      if (tipo === "svg") { descargar(nombreArchivo("svg"), new Blob(["<?xml version='1.0' encoding='UTF-8'?>\n" + s], { type: "image/svg+xml" })); return; }
      if (tipo === "png") {
        toast("Preparando la imagen…", 8000);
        return aPNG(s, E.exp.dpi).then(function (r) {
          descargar(nombreArchivo("png"), r.blob);
          if (r.dpi < E.exp.dpi) toast("PNG a " + r.dpi + " ppp: a " + E.exp.dpi + " ppp superaba el límite de memoria del navegador.", 5000);
        });
      }
      if (tipo === "pdf") {
        var d = dimFigura(s), est = document.createElement("style");
        est.id = "estilo-pagina"; est.textContent = "@page { size: " + Math.ceil(d.w) + "mm " + Math.ceil(d.h) + "mm; margin: 0; }";
        var viejo = $("estilo-pagina"); if (viejo) viejo.remove();
        document.head.appendChild(est);
        $("impresion").innerHTML = s;
        setTimeout(function () { window.print(); }, 50);
      }
    }).catch(function (e) { toast("No se pudo exportar: " + e.message, 5000); });
  }
  window.addEventListener("afterprint", function () { $("impresion").innerHTML = ""; });
  function compartirPNG() {
    figuraSVG().then(function (s) { return aPNG(s, E.exp.dpi); }).then(function (r) {
      var f = new File([r.blob], nombreArchivo("png"), { type: "image/png" });
      if (navigator.canShare && navigator.canShare({ files: [f] })) return navigator.share({ files: [f], title: E.p.nombre });
      descargar(f.name, r.blob);
    }).catch(function (e) { if (e && e.name !== "AbortError") toast("No se pudo compartir: " + e.message); });
  }
  function exportarJSON() {
    var origen = sesion, foto = E.p.foto;
    fotoDataURL().then(function (href) {
      if (sesion !== origen || E.p.foto !== foto) { toast("El log cambió. Vuelve a guardar la copia."); return; }
      var completa = !E.p.foto || !!href;
      if (completa) L.marcarRespaldo(E.p);
      var o = L.normalizar(E.p);
      if (href && o.foto) o.fotoDatos = href;
      descargar(nombreArchivo("json"), new Blob([JSON.stringify(o, null, 1)], { type: "application/json" }));
      if (!completa) toast("El archivo salió sin la foto de fondo, que no se pudo leer. El log sigue sin respaldo completo.", 6000);
      guardar(); if (E.panel) renderPanel();
    });
  }
  $("panel").insertAdjacentHTML("afterend", "<input type='file' id='f-importar' accept='application/json,.json' hidden><input type='file' id='f-archivo' accept='image/*' hidden>");
  $("f-archivo").addEventListener("change", function () { var f = this.files[0]; this.value = ""; if (f) procesarFoto(f); });
  $("f-importar").addEventListener("change", function () {
    var f = this.files[0]; this.value = ""; if (!f) return;
    guardar().then(function (ok) {
      if (!ok) throw new Error("Quedan cambios sin guardar.");
      return f.text();
    }).then(function (t) {
      var crudo = JSON.parse(t), p = L.deserializar(t);
      var existe = null, foto = null;
      return A.leerProyecto(p.id).then(function (x) { existe = x; }).then(function () {
        if (existe && !confirm("Ya hay un proyecto con ese identificador en este equipo (" + existe.nombre + "). ¿Reemplazarlo? Cancelar lo importa como copia.")) { p.id = L.nuevoId("p"); p.nombre += " (importado)"; }
        if (crudo.fotoDatos && p.foto) {
          p.foto.clave = L.nuevoId("foto-");
          return fetch(crudo.fotoDatos).then(function (r) { return r.blob(); }).then(function (b) { foto = b; });
        } else if (p.foto) p.foto = null;
      }).then(function () {
        L.marcarRespaldo(p);
        p.revision = L.nuevoId("r");
        return A.guardarProyecto(p, existe && existe.id === p.id ? existe.revision || existe.modificado : null, foto);
      }).then(function () { abrirProyecto(p, true); cerrarPanel(); vista("inicio"); toast("Proyecto importado."); });
    }).catch(function (e) { toast("No se pudo importar: " + e.message, 5000); });
  });

  // --- Método
  function panelMetodo() { return cab("Cómo se calcula") + "<div class='texto-largo'>" + window.Metodo + "</div>"; }

  // --- Proyectos
  function panelProyectos() {
    var h = [cab("Mis trincheras", "<button class='boton chico primario' type='button' data-accion='proy-nuevo'>+ Nuevo</button>")];
    h.push("<p class='intro'>Los logs se guardan solo en este equipo y funcionan sin conexión. Exporta el .json como respaldo.</p><div id='lista-proy' class='vacio'>Cargando…</div>");
    h.push("<div class='acciones'><button class='boton chico' type='button' data-accion='proy-importar'>Importar .json</button><button class='boton chico' type='button' data-accion='proy-ejemplo'>Abrir ejemplo</button></div>");
    setTimeout(function () {
      A.listarProyectos().then(function (lista) {
        var el = $("lista-proy"); if (!el) return;
        if (E.p && !lista.some(function (x) { return x.id === E.p.id; })) lista.push(E.p);
        lista.sort(function (a, b) { return (b.modificado || "").localeCompare(a.modificado || ""); });
        el.className = ""; el.innerHTML = lista.map(function (p) {
          var n = (p.elementos || []).length, actual = E.p && p.id === E.p.id;
          return "<div class='tarjeta" + (actual ? " sel" : "") + "'><div class='fila'><div class='crece'><b>" + esc(p.nombre) + "</b><div class='nota' style='margin:0'>" + esc([p.sitio, p.fecha].filter(Boolean).join(" · ")) + " · " + n + " elementos" + (actual ? " · abierto" : "") + "</div></div></div>" +
            (L.respaldoPendiente(p) ? "<p class='aviso'>" + esc(L.respaldoPendiente(p)) + ". " + (actual ? "Exporta el .json para no perderlo." : "Ábrelo y exporta el .json.") + "</p>" : "") +
            "<div class='acciones'>" + (actual ? "" : "<button class='boton chico primario' type='button' data-accion='proy-abrir' data-id='" + p.id + "'>Abrir</button>") +
            "<button class='boton chico' type='button' data-accion='proy-duplicar' data-id='" + p.id + "'>Duplicar</button><button class='boton chico peligro' type='button' data-accion='proy-borrar' data-id='" + p.id + "'>Borrar</button></div></div>";
        }).join("") || "<div class='vacio'>No hay proyectos guardados.</div>";
      });
    }, 0);
    return h.join("");
  }

  // ------------------------------------------------------------ abrir proyecto e inicio
  function abrirProyecto(p, guardado) {
    clearTimeout(tGuardar); antesCampo = null; E.neto = false; E.ubicar = null;
    sesion = { revision: guardado ? p.revision || p.modificado : null, guardado: null, cola: Promise.resolve(), fotos: new Map() };
    var avisos = []; E.p = L.normalizar(p, avisos); if (avisos.length) toast(avisos.join(" "), 9000); E.sel = null; E.trazo = []; E.deshacer = []; E.rehacer = []; E.calib = null;
    E.op.unidad = E.p.unidades.length ? E.p.unidades[0].id : ""; E.op.evento = "";
    botonesDeshacer(); cabecera(); contexto();
    cargarFotoURL(); encuadrar();
    if (guardado) {
      sesion.guardado = instantanea();
      try { localStorage.setItem("lt-ultimo", E.p.id); } catch (e) { /* nada */ }
      $("t-estado").textContent = L.respaldoPendiente(E.p) || "Abierto en este equipo";
    } else guardarLuego();
  }
  document.addEventListener("keydown", function (ev) {
    if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "z") { ev.preventDefault(); $(ev.shiftKey ? "b-rehacer" : "b-deshacer").click(); }
    if (ev.key === "Enter" && E.trazo.length) terminarTrazo();
    if (ev.key === "Escape") { E.trazo = []; E.calib = null; contexto(); dibujarTemporal(); }
    if ((ev.key === "Delete" || ev.key === "Backspace") && E.sel && E.herramienta === "mover") { var antes = instantanea(); E.p.elementos = E.p.elementos.filter(function (e) { return e.id !== E.sel; }); E.sel = null; confirmar(antes); cerrarPanel(); tras(); }
  });
  function guardarAlSalir() {
    var campo = document.activeElement;
    if (campo && campo.matches("[data-sep-capa], [data-sig-capa], [data-sep]")) campo.blur();
    guardar();
  }
  document.addEventListener("visibilitychange", function () { if (document.visibilityState === "hidden") guardarAlSalir(); });
  window.addEventListener("pagehide", guardarAlSalir);

  // Las fichas y el informe se cargan después de este archivo: se espera a que estén antes de mostrar nada.
  var lista = new Promise(function (ok) { if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", ok); else ok(); });
  Promise.all([A.iniciar(), lista]).then(function () {
    A.pedirPersistencia();
    var ultimo = null; try { ultimo = localStorage.getItem("lt-ultimo"); } catch (e) { /* nada */ }
    return ultimo ? A.leerProyecto(ultimo) : null;
  }).then(function (p) {
    if (p) abrirProyecto(p, true);
    else abrirProyecto(L.proyectoNuevo());
    document.body.inert = false;
    ruta();
    if (p && L.respaldoPendiente(E.p)) toast(L.respaldoPendiente(E.p) + ". Usa «Guardar copia»: si se borran los datos del navegador, el log se pierde.", 7000);
    if (!A.esPersistente()) toast("Este navegador no deja guardar (modo privado): exporta el .json antes de cerrar.", 6000);
  }).catch(function (err) {
    // Un log dañado no debe dejar la página sin responder. No se borra: sigue en la lista de proyectos.
    abrirProyecto(L.proyectoNuevo());
    document.body.inert = false;
    ruta();
    toast("No se pudo abrir el último log: " + (err && err.message || err) + " Sigue guardado. Se abrió una trinchera nueva.", 10000);
  });

  if ("serviceWorker" in navigator && (location.protocol === "https:" || /^(localhost|127\.0\.0\.1)$/.test(location.hostname))) navigator.serviceWorker.register("sw.js").catch(function () { /* sin conexión no pasa nada */ });
  // El «#» de la dirección: #inicio, #ficha-capas, #informe, #log o una sección (#unidades, #exportar…).
  function ruta() {
    if (!E.p) return;
    var h = location.hash.slice(1), F = window.Fichas;
    if (/^ficha-/.test(h) && F.existe(h.slice(6))) F.abrir(h.slice(6), true);
    else if (h === "informe") window.Informe.abrir(true);
    else if (h === "log") { vista("detalle", "log", true); cerrarPanel(); }
    else if (SECCIONES.indexOf(h) >= 0) { vista("detalle", h, true); abrirPanel(h); }
    else vista("inicio", "inicio", true);
  }
  window.addEventListener("popstate", ruta);
  $("v-inicio").addEventListener("click", function () { vista("inicio"); });

  // Lo que usan las fichas y el informe.
  window.Trinchera = {
    p: function () { return E.p; }, vista: vista, accion: accion, toast: toast, copiar: copiar, esc: esc, n2: n2, opciones: opciones, enlazar: enlazar, gps: gps,
    abrirPanel: function (id) { vista("detalle", id || "log"); if (id) abrirPanel(id); else cerrarPanel(); },
    cambiar: function (fn) { var antes = instantanea(), r = fn(E.p); confirmar(antes); tras({ panel: true }); return r; },
    cambiarMetodo: cambiarMetodo, guardar: guardarLuego, instantanea: instantanea, confirmar: confirmar, refrescar: function () { redibujarLuego(); cabecera(); },
    nuevaUnidad: nuevaUnidad, nuevoEvento: nuevoEvento, nuevaMuestra: nuevaMuestra, nuevaSeparacion: nuevaSeparacion, mover: mover, unidad: unidadPorId, evento: eventoPorId, elemento: elementoPorId,
    foto: function () { return E.fotoURL; }, nombreArchivo: nombreArchivo,
    supuestos: supuestos, tablaSupuestos: tablaSupuestos, fraseSupuestos: fraseSupuestos, decenas: decenas
  };
  window.__lt = E; // para las pruebas de interfaz
})();
