/*
 * El informe de la trinchera. No calcula nada propio: ordena lo que ya da js/modelo.js.
 * Solo entra lo que escribió o dibujó la persona, así que sale igual con un dato que con todo.
 */
(function () {
  "use strict";
  var L = window.Log, D = window.Dibujo, T = window.Trinchera, esc = T.esc;
  function $(id) { return document.getElementById(id); }
  var COLOR = { dibujo: "#8fd3f4", capas: "#f7b63e", muestras: "#ff9fc0", sismos: "#ff8467", desplazamiento: "#c3e04f" };
  function miles(x) {
    var partes = L.cifra(x).split(".");
    partes[0] = partes[0].replace(/\B(?=(\d{3})+$)/g, "\u202f");
    return partes.join(",");
  }
  function m2(x) { return x && Math.abs(x) < 0.005 ? L.cifra(L.metros(x)).replace(".", ",") : (Math.round(x * 100) / 100).toLocaleString("es", { maximumFractionDigits: 2 }); }
  function unir(l) { return l.length > 1 ? l.slice(0, -1).join(", ") + " y " + l[l.length - 1] : l.join(""); }
  function plural(n, uno, varios) { return n + " " + (n === 1 ? uno : varios); }
  function fecha(t) { return new Date(t).toLocaleDateString("es", { year: "numeric", month: "long", day: "numeric" }); }

  // Edad de un evento en palabras. Con una sola muestra se conoce solo un límite.
  function edadTexto(r) {
    if (r.inconsistente) return { valor: "No cuadra", u: "" };
    if (r.min != null && r.max != null) return { valor: r.min === r.max ? miles(r.min) : miles(r.min) + " a " + miles(r.max), u: "años AP" };
    if (r.min != null) return { valor: "más de " + miles(r.min), u: "años AP" };
    if (r.max != null) return { valor: "menos de " + miles(r.max), u: "años AP" };
    return null;
  }
  // Las dos muestras que ponen los límites.
  function limites(r) {
    var ab = r.abajo.filter(function (o) { return o.edad.max === r.max; })[0], ar = r.arriba.filter(function (o) { return o.edad.min === r.min; })[0];
    return { abajo: ab ? ab.muestra.codigo : "", arriba: ar ? ar.muestra.codigo : "" };
  }
  function edadMuestra(m) { var e = L.edadMuestra(m, T.p().anioMuestreo); return e.error ? null : e; }

  function falla(p) { return !p.falla ? "" : /\bfalla\b/i.test(p.falla) ? p.falla.charAt(0).toUpperCase() + p.falla.slice(1) : "Falla " + p.falla; }
  function propio(p) { return p.nombre && !/^(Trinchera nueva|Trinchera)$/.test(p.nombre) ? p.nombre : ""; }
  function titulo() { var p = T.p(); return "Informe " + (falla(p) || propio(p) || p.sitio || "de trinchera"); }
  function hayDatos(p) { return !!(p.unidades.length || p.eventos.length || p.elementos.length); }

  function reunir() {
    var p = T.p(), cod = L.codigosEventos(p), des = L.desplazamientoPorEvento(p), dpe = {}, refs = {}, sup = [], falta = [], revisar = [];
    des.eventos.forEach(function (d) { dpe[d.evento] = d; });
    var muestras = p.elementos.filter(function (e) { return e.tipo === "muestra"; });
    var eventos = L.eventosOrdenados(p).map(function (e) {
      var r = L.edadEvento(p, e), t = edadTexto(r), u = T.unidad(e.unidadInferior), d = dpe[e.id] || {}, ev = L.resumenEvidencias(e.evidencias);
      return { e: e, cod: cod[e.id], r: r, t: t, u: u, d: d, ev: ev, color: D.colorEvento(p, e.id) };
    });
    var medidos = eventos.filter(function (x) { return x.d.vertical != null; }), netos = medidos.filter(function (x) { return x.d.neto != null; });

    if (eventos.length) refs.mc = 1;
    if (eventos.some(function (x) { return x.ev.obs; })) { refs.s07 = 1; refs.s14 = 1; }
    if (L.ubicados(p).some(function (e) { return e.certeza; })) refs.fgdc = 1;

    if (p.unidades.length > 1) sup.push("El orden de las capas es el correcto: la más joven arriba.");
    if (eventos.some(function (x) { return x.r.fuente === "muestras" && x.t && !x.r.inconsistente; })) {
      sup.push("Cada sismo es más joven que las muestras de la capa que rompe y de las de abajo, y más viejo que las de encima.");
      sup.push("Los límites usan los extremos de los rangos 2σ. No dicen en qué parte del intervalo cae el sismo.");
    }
    if (muestras.some(function (m) { return m.metodo === "14C" && !m.excluir && edadMuestra(m); })) sup.push("El material datado tiene la edad de su capa. Un carbón retrabajado puede ser más viejo.");
    if (muestras.some(function (m) { return m.metodo === "OSL" && edadMuestra(m); })) sup.push("Las edades de luminiscencia se pasaron a años AP con " + p.anioMuestreo + " como año de muestreo.");
    // Qué se le dijo a OxCal de cada sismo. Importa si la edad escrita a mano salió de ahí, o si se compararon los supuestos.
    var modelo = T.supuestos(), aMano = eventos.filter(function (x) { return x.r.fuente === "manual"; });
    L.MODELOS_OXCAL.forEach(function (m) {
      var l = eventos.filter(function (x) { return x.e.oxcal === m.id && (modelo || x.r.fuente === "manual"); }).map(function (x) { return x.cod; });
      if (l.length) sup.push("En el modelo de OxCal, " + unir(l) + (l.length > 1 ? " entran" : " entra") + " así: " + m.nombre.charAt(0).toLowerCase() + m.nombre.slice(1) + ".");
    });
    if (modelo) refs.br = 1;
    aMano = aMano.filter(function (x) { return !x.e.oxcal; }).map(function (x) { return x.cod; });
    if (aMano.length) falta.push("Si la edad de " + unir(aMano) + " salió de OxCal, elegir en su tarjeta qué se supuso sobre la capa que rompe. Puede moverla cientos de años.");
    if (medidos.length) sup.push("El desplazamiento de cada sismo es la diferencia entre lo que se separaron capas de distinta edad.");
    if (netos.length) sup.push("El deslizamiento neto usa un buzamiento de " + p.buzamiento + "°, movimiento solo hacia arriba o abajo y una pared perpendicular a la falla.");

    // Lo que no cuadra o falta.
    eventos.forEach(function (x) {
      if (x.r.inconsistente) revisar.push(x.cod + ": las muestras de encima son más viejas que las de abajo. Puede haber carbón retrabajado o una capa mal asignada.");
      if (x.d.aviso) revisar.push(x.cod + ": " + x.d.aviso.charAt(0).toLowerCase() + x.d.aviso.slice(1));
      if (!x.u && x.r.fuente !== "manual") falta.push(x.cod + ": elegir hasta qué capa rompió.");
      else if (!x.t) falta.push(x.cod + ": una muestra con edad que lo acote.");
      else if (!x.r.inconsistente && x.r.min == null) falta.push(x.cod + ": una muestra más joven, de una capa de encima.");
      else if (!x.r.inconsistente && x.r.max == null) falta.push(x.cod + ": una muestra más vieja, de la capa que rompe o de abajo.");
      if (x.r.fuente !== "manual" && x.e.edadManual.trim()) revisar.push(x.cod + ": no se pudo leer la edad escrita a mano. Los límites mostrados proceden de las muestras. Corrige o borra la entrada antes de enviar las edades.");
    });
    for (var i = 1; i < eventos.length; i++) {
      var a = eventos[i - 1].r, b = eventos[i].r;
      if (a.inconsistente || b.inconsistente) continue;
      if (a.min != null && b.max != null && a.min > b.max) revisar.push(eventos[i - 1].cod + " sale más viejo que " + eventos[i].cod + ", al revés de las capas.");
      else if (a.max != null && b.min != null && a.max > b.min) revisar.push("Los intervalos de " + eventos[i - 1].cod + " y " + eventos[i].cod + " se tocan: con estas edades no se separan bien en el tiempo.");
    }
    if (medidos.length && p.tipoFalla === "SS") revisar.push("La falla es de rumbo: la separación vertical no mide su desplazamiento.");
    des.avisos.forEach(function (t) { if (revisar.indexOf(t) < 0) revisar.push(t); });
    var sinEdad = muestras.filter(function (m) { return !edadMuestra(m); }), sinCapa = muestras.filter(function (m) { return !m.unidad && p.unidades.length; });
    if (sinEdad.length) falta.push("Edad de " + unir(sinEdad.map(function (m) { return m.codigo; })) + ".");
    if (sinCapa.length) falta.push("Capa de " + unir(sinCapa.map(function (m) { return m.codigo; })) + ".");
    return { p: p, eventos: eventos, medidos: medidos, muestras: muestras, sup: sup, falta: falta, revisar: revisar, refs: refs, calc: L.edadesParaCalculadora(p), modelo: modelo };
  }

  // Datos de cabecera que sí están.
  function cabecera(p) {
    return [["Origen", p.ejemplo ? "Ejemplo con datos inventados. No usar como mediciones de campo." : ""], ["Trinchera", falla(p) ? propio(p) : ""], ["Sitio", p.sitio], ["Pared", p.pared + (p.pared && p.azimut !== "" ? ", azimut " + p.azimut + "°" : p.azimut !== "" ? "azimut " + p.azimut + "°" : "")],
      ["Coordenadas", p.lat !== "" && p.lon !== "" ? p.lat + ", " + p.lon : ""], ["Tipo de falla", p.eventos.length || p.elementos.length ? { N: "Normal", R: "Inversa", SS: "De rumbo", ALL: "Sin definir" }[p.tipoFalla] : ""],
      ["Autores", p.autores], ["Fecha de campo", p.fecha ? fecha(p.fecha + "T12:00") : ""], ["Fecha del informe", fecha(Date.now())]].filter(function (z) { return z[1]; });
  }
  var REFS = {
    br: "Bronk Ramsey, C. (2009). Bayesian analysis of radiocarbon dates. Radiocarbon, 51(1), 337–360. doi:10.1017/S0033822200033865",
    fgdc: "Federal Geographic Data Committee (2006). FGDC Digital Cartographic Standard for Geologic Map Symbolization, FGDC-STD-013-2006. U.S. Geological Survey Techniques and Methods 11-A2.",
    mc: "McCalpin, J. P. (ed.) (2009). Paleoseismology, 2.ª ed. International Geophysics 95. Academic Press.",
    s07: "Scharer, K. M., Weldon, R. J., Fumal, T. E. y Biasi, G. P. (2007). Paleoearthquakes on the southern San Andreas Fault, Wrightwood, California, 3000 to 1500 B.C. Bulletin of the Seismological Society of America, 97(4), 1054–1093. doi:10.1785/0120060137",
    s14: "Scharer, K. M., Fumal, T. E., Weldon, R. J. y Streig, A. R. (2014). Photomosaics and event evidence from the Frazier Mountain paleoseismic site. U.S. Geological Survey Open-File Report 2014-1002."
  };

  // El dibujo a escala, con letras legibles al ancho en que se va a ver.
  function pared(p, ancho) {
    if (!L.ubicados(p).length) return "";
    var g = p.rejilla, K = 100, W = (g.x1 - g.x0) * K, H = (g.z1 - g.z0) * K, u = W / ancho * 1.15, m = 26 * u;
    return "<svg viewBox='" + [g.x0 * K - m, -g.z1 * K - 12 * u, W + m + 14 * u, H + 28 * u].map(function (x) { return +x.toFixed(2); }).join(" ") + "' role='img' aria-label='Dibujo de la pared a escala'><defs>" + D.patrones(u, "i-") + "</defs>" +
      D.contenido(p, { k: K, u: u, pre: "i-", foto: null, edades: false }) + "</svg>";
  }
  // Línea de tiempo en porcentajes: lo más joven a la izquierda.
  function tiempo(R) {
    var filas = [];
    R.eventos.forEach(function (x) { if (x.t && !x.r.inconsistente) filas.push({ et: x.cod, a: x.r.min, b: x.r.max, color: x.color, ev: true }); });
    R.muestras.forEach(function (m) { var e = !m.excluir && edadMuestra(m); if (e) filas.push({ et: m.codigo, a: e.min, b: e.max }); });
    if (filas.length < 2 || !R.eventos.length) return "";
    var min = Math.min(0, Math.min.apply(null, filas.map(function (z) { return Math.min(z.a || 0, z.b || 0); })));
    var max = Math.max(0, Math.max.apply(null, filas.map(function (z) { return Math.max(z.a || 0, z.b || 0); })));
    var ancho = max - min || 1;
    var paso = [50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000, 100000].filter(function (s) { return ancho / s <= 5; })[0] || Math.ceil(ancho / 5);
    var inicio = Math.floor(min / paso) * paso, fin = Math.ceil((max || 1) / paso) * paso, marcas = [];
    for (var t = inicio; t <= fin; t += paso) marcas.push(t);
    var x = function (v) { return (100 * ((v - inicio) / (fin - inicio))).toFixed(2); };
    return "<div class='cmp tiempo'>" + filas.map(function (z) {
      var a = x(z.a == null ? inicio : z.a), b = x(z.b == null ? fin : z.b), abierta = z.a == null ? " abre-a" : z.b == null ? " abre-b" : "";
      return "<div class='cmp-fila" + (z.ev ? " es-ev" : "") + "'><p>" + esc(z.et) + "</p><div class='cmp-eje'>" + marcas.map(function (q) { return "<s style='left:" + x(q) + "%'></s>"; }).join("") +
        "<i class='" + abierta + "' style='left:" + a + "%;right:" + (100 - b).toFixed(2) + "%" + (z.color ? ";--tono:" + z.color : "") + "'></i></div></div>";
    }).join("") + "<div class='cmp-num' aria-hidden='true'>" + marcas.map(function (q) { return "<span style='left:" + x(q) + "%'>" + miles(q) + "</span>"; }).join("") + "</div></div>" +
      "<p class='nota'>Años AP, con lo más joven a la izquierda. Las barras de color son el tiempo en que pudo ocurrir cada sismo; las grises, las edades de las muestras. Una barra que se desvanece no tiene límite por ese lado.</p>";
  }
  function lista(l) { return "<ul>" + l.map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("") + "</ul>"; }
  function seccion(t, html) { return html ? "<section><h3>" + t + "</h3>" + html + "</section>" : ""; }
  function res(que, como, valor, u, rango) {
    return "<div class='inf-res'><p>" + que + "<small>" + esc(como) + "</small></p><p class='inf-val'><b>" + valor + "</b>" + (u ? " " + u : "") + (rango ? "<small>" + rango + "</small>" : "") + "</p></div>";
  }
  function comoEdad(x) {
    if (x.r.fuente === "manual") return "Edad escrita a mano: " + x.r.texto;
    var l = limites(x.r);
    return l.abajo && l.arriba ? "Entre " + l.arriba + ", que quedó encima, y " + l.abajo + ", que ya estaba" : l.arriba ? "Anterior a " + l.arriba + ", que quedó encima" : "Posterior a " + l.abajo + ", que ya estaba";
  }
  function evidencia(x) {
    if (!x.ev.obs) return "";
    var mejor = x.e.evidencias.slice().sort(function (a, b) { return (b.calidad || 0) - (a.calidad || 0); })[0];
    return L.buscar(L.EVIDENCIAS, mejor.tipo).nombre + (x.ev.rm != null ? ". Calidad " + x.ev.rm + " de 5" : "") + (x.ev.obs > 1 ? ", " + x.ev.obs + " observaciones" : "");
  }

  function pintar(ancho) {
    var p = T.p(), h = $("hoja"), ok = hayDatos(p), R = reunir();
    ["n-pdf", "n-copiar"].forEach(function (id) { $(id).disabled = !ok; });
    $("n-calc").hidden = R.calc.lineas.length < 2;
    if (!ok) {
      h.innerHTML = "<h2 class='inf-tit'>" + esc(falla(p) || "Tu informe") + "</h2><p>Todavía no hay datos. Con uno solo ya sale el informe.</p><p><button type='button' class='boton' data-volver>Elegir qué tienes</button></p>";
      return false;
    }
    ancho = ancho || Math.max(560, h.clientWidth - 60);
    var conDesc = p.unidades.some(function (u) { return u.descripcion || u.munsell; });
    var cif = [], conEdad = R.eventos.filter(function (x) { return x.t && !x.r.inconsistente; }), vs = R.medidos.filter(function (x) { return x.d.vertical > 0; }).map(function (x) { return x.d.vertical; });
    if (p.unidades.length) cif.push(["capas", "Capas", p.unidades.length, ""]);
    if (R.eventos.length) cif.push(["sismos", "Sismos", R.eventos.length, ""]);
    if (conEdad.length) cif.push(["sismos", "El más reciente con edad, " + conEdad[0].cod, conEdad[0].t.valor, conEdad[0].t.u]);
    if (vs.length) { var a = m2(Math.min.apply(null, vs)), b = m2(Math.max.apply(null, vs)); cif.push(["desplazamiento", "Salto vertical por sismo", a === b ? a : a + " a " + b, "m"]); }
    if (!R.eventos.length && R.muestras.length) cif.push(["muestras", "Muestras", R.muestras.length, ""]);
    var fig = pared(p, ancho), corte = p.unidades.length ? D.corte(p, { w: 640, h: Math.min(420, 90 + 52 * p.unidades.length), u: 1.35 * Math.max(1, 640 / Math.max(280, h.clientWidth - 40) * 0.8), pre: "ic-", encaje: "xMidYMid meet" }) : "";
    h.innerHTML = "<header><p class='inf-sub'>Informe de trinchera</p><h2 class='inf-tit'>" + esc(falla(p) || propio(p) || p.sitio || "Trinchera sin nombre") + "</h2><dl class='inf-datos'>" +
      cabecera(p).map(function (z) { return "<div><dt>" + z[0] + "</dt><dd>" + esc(z[1]) + "</dd></div>"; }).join("") + "</dl></header>" +
      (cif.length ? "<div class='inf-cifras'>" + cif.map(function (z) { return "<div style='--tono:" + COLOR[z[0]] + "'><span>" + z[1] + "</span><b" + (String(z[2]).length > 7 ? " class='largo'" : "") + ">" + z[2] + (z[3] ? "<small> " + z[3] + "</small>" : "") + "</b></div>"; }).join("") + "</div>" : "") +
      seccion("La pared", fig ? "<div class='inf-figura pared' tabindex='0' role='group' aria-label='Dibujo de la pared, se desliza de lado'>" + fig + "</div><p class='nota'>A escala, en metros. La figura con leyenda y escala exacta sale en Exportar.</p>" : "") +
      seccion(p.eventos.length ? "Qué rompió cada sismo" : "Las capas en orden", corte ? "<div class='inf-figura corte'>" + corte + "</div><p class='nota'>Esquema sin escala: las capas tienen el mismo grosor.</p>" : "") +
      seccion("Cuándo", tiempo(R)) +
      seccion("Los sismos", R.eventos.map(function (x) {
        var med = [["Rompe hasta", x.u ? x.u.codigo + (x.u.nombre ? ", " + x.u.nombre : "") : ""], ["Evidencia", evidencia(x)]].filter(function (z) { return z[1]; });
        return "<div class='inf-bloque' style='--tono:" + x.color + "'><h4>" + x.cod + (x.cod === "E1" && R.eventos.length > 1 ? ", el más reciente" : "") + "</h4>" +
          (med.length ? "<dl class='inf-med'>" + med.map(function (z) { return "<div><dt>" + z[0] + "</dt><dd>" + esc(z[1]) + "</dd></div>"; }).join("") + "</dl>" : "") +
          (x.t ? res("Edad", x.r.inconsistente ? "Las muestras se contradicen" : comoEdad(x), x.t.valor, "", x.t.u) : "") +
          (x.d.vertical != null ? res("Salto vertical", "Separación de las capas a los dos lados de la falla", m2(x.d.vertical), "m", x.d.sigma > 0 ? "± " + m2(x.d.sigma) : "") : "") +
          (x.d.neto != null ? res("Deslizamiento neto", "Salto vertical / sen(buzamiento)", m2(x.d.neto), "m", x.d.sigmaNeto > 0 ? "± " + m2(x.d.sigmaNeto) : "") : "") +
          (x.d.vertical > 0 && p.tipoFalla !== "SS" ? "<p class='inf-ir'><button type='button' class='enlace' data-mag='" + esc(x.e.id) + "'>Magnitud con este desplazamiento</button></p>" : "") +
          (x.e.nota ? "<p class='nota'>" + esc(x.e.nota) + "</p>" : "") + "</div>";
      }).join("")) +
      seccion("Cuánto pesa lo que se supone", R.modelo ? T.tablaSupuestos(R.modelo) + "<p class='nota'>Años AP: valor central y rango del 90 %. Cada columna supone lo mismo para todos los sismos; en negrita, lo elegido. Cuenta aproximada con las edades calibradas como normales. " + T.fraseSupuestos(R.modelo) + "</p>" : "") +
      seccion("¿Cuadran los datos?", R.revisar.map(function (t) { return "<p class='aviso'>" + esc(t) + "</p>"; }).join("")) +
      seccion("Las capas", p.unidades.length ? "<table class='tabla'><thead><tr><th>Capa</th><th>Material</th>" + (conDesc ? "<th>Descripción</th>" : "") + "</tr></thead><tbody>" + p.unidades.map(function (u) {
        var t = L.buscar(L.TIPOS_UNIDAD, u.tipo).nombre, l = u.litologia === "otra" ? "" : L.buscar(L.LITOLOGIAS, u.litologia).nombre;
        return "<tr><td><i class='pinta' style='background:" + u.color + "'></i><b>" + esc(u.codigo) + "</b> " + esc(u.nombre) + "</td><td>" + esc([l, u.tipo !== "deposito" && l.toLowerCase().indexOf(t.toLowerCase()) !== 0 ? (l ? t.toLowerCase() : t) : ""].filter(Boolean).join(", ")) + "</td>" + (conDesc ? "<td>" + esc([u.descripcion, u.munsell].filter(Boolean).join(". ")) + "</td>" : "") + "</tr>";
      }).join("") + "</tbody></table>" : "") +
      seccion("Las muestras", R.muestras.length ? "<table class='tabla'><thead><tr><th>Muestra</th><th>Capa</th><th>Método</th><th>Años AP, 2σ</th></tr></thead><tbody>" + R.muestras.map(function (m) {
        var e = edadMuestra(m), u = T.unidad(m.unidad);
        return "<tr><td><b>" + esc(m.codigo) + "</b>" + (m.laboratorio ? "<small>" + esc(m.laboratorio) + "</small>" : "") + "</td><td>" + (u ? esc(u.codigo) : "Sin capa") + "</td><td>" + { "14C": "Radiocarbono", OSL: "Luminiscencia", otro: "Otro" }[m.metodo] + (m.material ? ", " + esc(m.material) : "") + "</td><td>" +
          (e ? miles(e.min) + " a " + miles(e.max) : "Sin edad") + (m.excluir ? "<small>Excluida</small>" : "") + "</td></tr>";
      }).join("") + "</tbody></table>" : "") +
      seccion("Notas", p.notas.trim() ? "<p class='inf-notas'>" + esc(p.notas.trim()) + "</p>" : "") +
      seccion("Qué se supuso", R.sup.length ? lista(R.sup) : "") + seccion("Qué falta", R.falta.length ? lista(R.falta) : "") +
      seccion("Referencias", Object.keys(R.refs).length ? "<ul class='referencias'>" + Object.keys(REFS).filter(function (k) { return R.refs[k]; }).map(function (k) { return "<li>" + esc(REFS[k]) + "</li>"; }).join("") + "</ul>" : "") +
      "<p class='inf-pie'>Hecho con Log de trinchera. Es una interpretación de campo: las edades son límites, no la fecha exacta de cada sismo.</p>";
    return true;
  }
  function comoTexto() {
    var R = reunir(), p = R.p, l = [titulo()].concat(cabecera(p).map(function (z) { return z[0] + ": " + z[1]; }));
    R.eventos.forEach(function (x) {
      l.push("", x.cod + (x.u ? ", rompe hasta " + x.u.codigo + (x.u.nombre ? " (" + x.u.nombre + ")" : "") : ""));
      if (x.ev.obs) l.push("Evidencia: " + evidencia(x));
      if (x.t) l.push("Edad: " + x.t.valor + (x.t.u ? " " + x.t.u : "") + (x.r.inconsistente ? "" : ". " + comoEdad(x)) + ".");
      if (x.d.vertical != null) l.push("Salto vertical: " + m2(x.d.vertical) + (x.d.sigma > 0 ? " ± " + m2(x.d.sigma) : "") + " m");
      if (x.d.neto != null) l.push("Deslizamiento neto: " + m2(x.d.neto) + (x.d.sigmaNeto > 0 ? " ± " + m2(x.d.sigmaNeto) : "") + " m");
    });
    if (R.modelo) l = l.concat(["", "CUÁNTO PESA LO QUE SE SUPONE, AÑOS AP"], R.modelo.map(function (x) { return x.cod + ": " + x.v.map(function (r, i) { return L.MODELOS_OXCAL[i].corto.toLowerCase() + " " + T.decenas(r.p50) + " (" + T.decenas(r.p5) + " a " + T.decenas(r.p95) + ")" + (x.elegido === L.MODELOS_OXCAL[i].id ? ", elegido" : ""); }).join("; ") + "."; }));
    if (p.unidades.length) l = l.concat(["", "CAPAS, DE LA MÁS JOVEN A LA MÁS ANTIGUA"], p.unidades.map(function (u) { return u.codigo + (u.nombre ? " " + u.nombre : "") + (u.litologia !== "otra" ? ": " + L.buscar(L.LITOLOGIAS, u.litologia).nombre.toLowerCase() : "") + (u.descripcion ? ". " + u.descripcion : ""); }));
    if (R.muestras.length) l = l.concat(["", "MUESTRAS, AÑOS AP A 2σ"], R.muestras.map(function (m) { var e = edadMuestra(m), u = T.unidad(m.unidad); return m.codigo + (u ? " en " + u.codigo : "") + ": " + (e ? miles(e.min) + " a " + miles(e.max) : "sin edad") + (m.excluir ? ", excluida" : ""); }));
    [["¿CUADRAN LOS DATOS?", R.revisar], ["NOTAS", p.notas.trim() ? [p.notas.trim()] : []], ["QUÉ SE SUPUSO", R.sup], ["QUÉ FALTA", R.falta], ["REFERENCIAS", Object.keys(REFS).filter(function (k) { return R.refs[k]; }).map(function (k) { return REFS[k]; })]].forEach(function (z) { if (z[1].length) l = l.concat(["", z[0]], z[1]); });
    return l.join("\n").replace(/\u202f|\u00a0/g, " ");
  }

  function abrir(sinPaso) { T.vista("informe", "informe", sinPaso); pintar(); }
  $("v-informe").addEventListener("click", function () { abrir(); });
  $("n-pdf").addEventListener("click", function () { T.toast("En el diálogo elige «Guardar como PDF».", 5000); setTimeout(function () { window.print(); }, 60); });
  $("n-copiar").addEventListener("click", function () { T.copiar(comoTexto(), "Informe copiado."); });
  $("n-calc").addEventListener("click", function () { T.accion("calc-edades"); });
  $("hoja").addEventListener("click", function (ev) {
    if (ev.target.closest("[data-volver]")) T.vista("inicio");
    var b = ev.target.closest("[data-mag]"); if (b) T.accion("calc-desp", b.dataset.mag);
  });
  document.addEventListener("cambio", function () { if (document.body.dataset.vista === "informe") pintar(); });
  // La figura a escala usa #impresion y su propio tamaño de página. Cualquier otra impresión es el informe, en la hoja del diálogo.
  var antes = null;
  window.addEventListener("beforeprint", function () {
    if ($("impresion").innerHTML || antes !== null) return;
    var e = $("estilo-pagina"); if (e) e.remove();
    if (!pintar(660)) return;
    antes = document.title; document.title = titulo(); document.body.classList.add("imprime");
  });
  window.addEventListener("afterprint", function () {
    if (antes === null) return;
    document.title = antes; antes = null; document.body.classList.remove("imprime");
    if (document.body.dataset.vista === "informe") pintar();
  });
  window.Informe = { abrir: abrir, pintar: pintar, titulo: titulo, texto: comoTexto, edadTexto: edadTexto, limites: limites, unir: unir, miles: miles, m2: m2, plural: plural, COLOR: COLOR, hayDatos: hayDatos };
})();
